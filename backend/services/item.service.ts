import { db } from "../db/index.js";
import { items, itemImages, categories } from "../db/schema.js";
import { eq, and, lt, desc, count, gte, lte, ilike, or, ne } from "drizzle-orm";
import type { CreateItemInput, UpdateItemInput, ItemFilters } from "../lib/validators.js";
import type { SQL } from "drizzle-orm";
import { decodeFeedCursor, encodeFeedCursor } from "../lib/feedCursor.js";
import { rethrowListingWriteError } from "../lib/listingErrors.js";

export async function checkListingLimit(userId: string, categoryId: string, excludeItemId?: string): Promise<void> {
  const category = await db.query.categories.findFirst({ where: eq(categories.id, categoryId) });
  if (!category) throw new Error("Category not found");
  if (!category.hasLimit || category.freeLimit === null) return;
  const [{ value }] = await db
    .select({ value: count() })
    .from(items)
    .where(and(eq(items.userId, userId), eq(items.categoryId, categoryId), eq(items.status, "active"),
      excludeItemId ? ne(items.id, excludeItemId) : undefined));
  if (Number(value) >= category.freeLimit) {
    throw new Error(`Free listing limit reached for ${category.name}.`);
  }
}

export async function createItem(userId: string, input: CreateItemInput) {
  await checkListingLimit(userId, input.categoryId);
  const [item] = await db.insert(items).values({
    userId,
    categoryId: input.categoryId,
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
  const conditions: SQL[] = [eq(items.status, "active")];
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
    where: eq(items.id, id),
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

export async function updateItem(userId: string, itemId: string, input: UpdateItemInput) {
  const item = await db.query.items.findFirst({ where: eq(items.id, itemId) });
  if (!item) throw new Error("Item not found");
  if (item.userId !== userId) throw new Error("Forbidden");
  const targetCategoryId = input.categoryId ?? item.categoryId;
  const targetStatus = input.status ?? item.status;
  if (targetStatus === "active" && (item.status !== "active" || targetCategoryId !== item.categoryId)) {
    await checkListingLimit(userId, targetCategoryId, itemId);
  }
  const [updated] = await db.update(items).set({
    ...(input.categoryId && { categoryId: input.categoryId }),
    ...(input.title && { title: input.title }),
    ...(input.description !== undefined && { description: input.description }),
    ...(input.price !== undefined && { price: String(input.price) }),
    ...(input.priceType && { priceType: input.priceType }),
    ...(input.condition && { condition: input.condition }),
    ...(input.status && { status: input.status }),
    ...(input.location !== undefined && { location: input.location }),
    updatedAt: new Date(),
  }).where(eq(items.id, itemId)).returning().catch(rethrowListingWriteError);
  if (input.imageUrls) {
    await db.delete(itemImages).where(eq(itemImages.itemId, itemId));
    if (input.imageUrls.length > 0) {
      await db.insert(itemImages).values(input.imageUrls.map((url, i) => ({ itemId, url, order: i })));
    }
  }
  return updated;
}

export async function deleteItem(userId: string, itemId: string) {
  const item = await db.query.items.findFirst({ where: eq(items.id, itemId) });
  if (!item) throw new Error("Item not found");
  if (item.userId !== userId) throw new Error("Forbidden");
  await db.update(items).set({ status: "deleted" }).where(eq(items.id, itemId));
}
