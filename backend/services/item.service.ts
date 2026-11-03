import { db } from "../db/index.js";
import { items, itemImages, categories, categoryAccesses } from "../db/schema.js";
import { eq, and, lt, desc, count, gte, lte, ilike, or, ne, sql } from "drizzle-orm";
import type { CreateItemInput, UpdateItemInput, ItemFilters } from "../lib/validators.js";
import type { SQL } from "drizzle-orm";
import { decodeFeedCursor, encodeFeedCursor } from "../lib/feedCursor.js";
import { rethrowListingWriteError } from "../lib/listingErrors.js";
import { requiresApproval, publicationPhase } from "../lib/publicationPolicy.js";
import { retainedItem, visibleItemAccess } from "../lib/publicationQueries.js";

export async function checkListingLimit(userId: string, categoryId: string, excludeItemId?: string): Promise<void> {
  if (!await findCategorySlot(userId, categoryId, excludeItemId)) {
    const category = await db.query.categories.findFirst({ where: eq(categories.id, categoryId) });
    if (!category) throw new Error("Category not found");
    if (requiresApproval(category.slug)) throw new Error("Esta publicación requiere autorización vigente o un cupo disponible. Contacta al equipo.");
  }
}

async function findCategorySlot(userId: string, categoryId: string, excludeItemId?: string) {
  const category = await db.query.categories.findFirst({ where: eq(categories.id, categoryId) });
  if (!category) throw new Error("Category not found");
  if (!requiresApproval(category.slug)) return null;
  const access = await db.query.categoryAccesses.findFirst({ where: and(eq(categoryAccesses.userId, userId), eq(categoryAccesses.categoryId, categoryId), eq(categoryAccesses.paused, false), gte(categoryAccesses.expiresAt, new Date())) });
  if (!access) return null;
  const [{ value }] = await db
    .select({ value: count() })
    .from(items)
    .where(and(eq(items.categoryAccessId, access.id), eq(items.status, "active"),
      excludeItemId ? ne(items.id, excludeItemId) : undefined));
  return Number(value) < access.quantity ? access : null;
}

export async function createItem(userId: string, input: CreateItemInput) {
  const category = await db.query.categories.findFirst({ where: eq(categories.id, input.categoryId) });
  if (!category) throw new Error("Category not found");
  const access = await findCategorySlot(userId, input.categoryId);
  const [item] = await db.insert(items).values({
    userId,
    categoryId: input.categoryId,
    status: requiresApproval(category.slug) && !access ? "pending" : "active",
    publicationExpiresAt: access?.expiresAt ?? null,
    categoryAccessId: access?.id ?? null,
    title: input.title,
    description: input.description ?? null,
    price: String(input.price),
    priceType: input.priceType,
    condition: input.condition,
    location: input.location ?? null,
  }).returning().catch(rethrowListingWriteError);
  if (input.imageUrls.length > 0) {
    await db.insert(itemImages).values(
      input.imageUrls.map((url, i) => ({ itemId: item.id, url, order: i }))
    );
  }
  return item;
}

export async function getItems(filters: ItemFilters) {
  const conditions: SQL[] = [eq(items.status, "active"), visibleItemAccess];
  if (filters.minPrice !== undefined) conditions.push(gte(items.price, String(filters.minPrice)));
  if (filters.maxPrice !== undefined) conditions.push(lte(items.price, String(filters.maxPrice)));
  if (filters.condition) conditions.push(eq(items.condition, filters.condition));
  if (filters.cursor) {
    const cursor = decodeFeedCursor(filters.cursor);
    const cursorCondition = or(
      lt(items.createdAt, cursor.createdAt),
      and(eq(items.createdAt, cursor.createdAt), lt(items.id, cursor.id))
    );
    if (cursorCondition) conditions.push(cursorCondition);
  }
  if (filters.q) {
    const query = `%${filters.q}%`;
    const searchCondition = or(
      ilike(items.title, query),
      ilike(items.description, query)
    );
    if (searchCondition) conditions.push(searchCondition);
  }

  const categoryFilter = filters.categorySlug
    ? await db.query.categories.findFirst({ where: eq(categories.slug, filters.categorySlug) })
    : null;
  if (categoryFilter) conditions.push(eq(items.categoryId, categoryFilter.id));

  const rows = await db.query.items.findMany({
    where: and(...conditions),
    orderBy: [desc(items.createdAt), desc(items.id)],
    limit: filters.limit,
    with: { images: { orderBy: (img, { asc }) => asc(img.order), limit: 1 }, category: true },
  });
  const nextCursor = rows.length === filters.limit ? encodeFeedCursor(rows[rows.length - 1]) : null;
  return { items: rows, nextCursor };
}

export async function getItemById(id: string, viewerId?: string | null) {
  const item = await db.query.items.findFirst({
    where: and(eq(items.id, id), visibleItemAccess),
    with: {
      images: { orderBy: (img, { asc }) => asc(img.order) },
      category: true,
      user: {
        columns: {
          id: true, name: true, avatarUrl: true, createdAt: true,
          emailVerifiedAt: true,
          phoneVerifiedAt: true,
          phone: viewerId ? true : false,
          email: viewerId ? true : false,
          passwordHash: false, role: false, isActive: false, updatedAt: false,
        },
      },
    },
  });
  if (!item) return null;
  if (item.status !== "active") return null;
  await db.update(items).set({ views: (item.views ?? 0) + 1 }).where(eq(items.id, id));
  return {
    ...item,
    user: {
      ...item.user,
      emailVerified: Boolean(item.user.emailVerifiedAt),
      phoneVerified: Boolean(item.user.phoneVerifiedAt),
      emailVerifiedAt: undefined,
      phoneVerifiedAt: undefined,
    },
  };
}

export async function getMyItems(userId: string) {
  return db.query.items.findMany({
    where: and(eq(items.userId, userId), ne(items.status, "deleted"), retainedItem),
    orderBy: [desc(items.updatedAt), desc(items.id)],
    extras: { isPublic: sql<boolean>`(${visibleItemAccess}) AND ${items.status} = 'active'`.as("is_public") },
    with: { images: { orderBy: (image, { asc }) => asc(image.order), limit: 1 }, category: true },
  });
}

export async function getItemForManagement(userId: string, itemId: string) {
  const item = await db.query.items.findFirst({
    where: and(eq(items.id, itemId), ne(items.status, "deleted"), retainedItem),
    extras: { isPublic: sql<boolean>`(${visibleItemAccess}) AND ${items.status} = 'active'`.as("is_public") },
    with: { images: { orderBy: (image, { asc }) => asc(image.order) } },
  });
  if (!item) throw new Error("Item not found");
  if (item.userId !== userId) throw new Error("Forbidden");
  return item;
}

export async function updateItem(userId: string, itemId: string, input: UpdateItemInput) {
  const item = await db.query.items.findFirst({ where: eq(items.id, itemId) });
  if (!item || item.status === "deleted" || publicationPhase(item.publicationExpiresAt) === "removed") throw new Error("Item not found");
  if (item.userId !== userId) throw new Error("Forbidden");
  const targetCategoryId = input.categoryId ?? item.categoryId;
  const targetStatus = input.status ?? item.status;
  let accessUpdate = {};
  if (targetCategoryId !== item.categoryId) accessUpdate = { publicationExpiresAt: null, categoryAccessId: null, approvalPaused: false };
  if (targetStatus === "active" && (item.status !== "active" || targetCategoryId !== item.categoryId)) {
    const category = await db.query.categories.findFirst({ where: eq(categories.id, targetCategoryId) });
    if (!category) throw new Error("Category not found");
    const individualValid = targetCategoryId === item.categoryId && !item.categoryAccessId && !item.approvalPaused && publicationPhase(item.publicationExpiresAt) === "current";
    if (requiresApproval(category.slug) && !individualValid) {
      const access = await findCategorySlot(userId, targetCategoryId, itemId);
      if (!access) throw new Error("Esta publicación requiere autorización vigente o un cupo disponible. Contacta al equipo.");
      accessUpdate = { publicationExpiresAt: access.expiresAt, categoryAccessId: access.id, approvalPaused: false };
    }
  }
  const updateQuery = db.update(items).set({
    ...accessUpdate,
    ...(input.categoryId && { categoryId: input.categoryId }),
    ...(input.title && { title: input.title }),
    ...(input.description !== undefined && { description: input.description }),
    ...(input.price !== undefined && { price: String(input.price) }),
    ...(input.priceType && { priceType: input.priceType }),
    ...(input.condition && { condition: input.condition }),
    ...(input.status && { status: input.status }),
    ...(input.location !== undefined && { location: input.location }),
    updatedAt: new Date(),
  }).where(eq(items.id, itemId)).returning();
  if (!input.imageUrls) {
    const [updated] = await updateQuery.catch(rethrowListingWriteError);
    return updated;
  }
  // neon-http supports batch transactions, but not interactive db.transaction().
  // Save fields and replace photos together so a failed write preserves both.
  const [updatedRows] = await db.batch([
    updateQuery,
    db.delete(itemImages).where(eq(itemImages.itemId, itemId)),
    db.insert(itemImages).values(input.imageUrls.map((url, order) => ({ itemId, url, order }))),
  ]).catch(rethrowListingWriteError);
  return updatedRows[0];
}

export async function deleteItem(userId: string, itemId: string) {
  const item = await db.query.items.findFirst({ where: eq(items.id, itemId) });
  if (!item) throw new Error("Item not found");
  if (item.userId !== userId) throw new Error("Forbidden");
  await db.update(items).set({ status: "deleted" }).where(eq(items.id, itemId));
}
