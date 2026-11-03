import { db } from "../db/index.js";
import { favorites, items } from "../db/schema.js";
import { and, eq, desc, inArray } from "drizzle-orm";
import { visibleItemAccess } from "../lib/publicationQueries.js";

export async function addFavorite(userId: string, itemId: string) {
  await db.insert(favorites).values({ userId, itemId }).onConflictDoNothing();
}

export async function removeFavorite(userId: string, itemId: string) {
  await db.delete(favorites).where(and(eq(favorites.userId, userId), eq(favorites.itemId, itemId)));
}

export async function getFavorites(userId: string) {
  // A relational favorites.where would remap item columns onto the favorites
  // alias. Use an explicit join, then fetch only those visible saved items.
  const saved = await db.select({ id: favorites.id, userId: favorites.userId, itemId: favorites.itemId, createdAt: favorites.createdAt }).from(favorites)
    .innerJoin(items, eq(items.id, favorites.itemId)).where(and(eq(favorites.userId, userId), eq(items.status, "active"), visibleItemAccess)).orderBy(desc(favorites.createdAt));
  if (!saved.length) return [];
  const rows = await db.query.items.findMany({ where: and(inArray(items.id, saved.map(row => row.itemId)), eq(items.status, "active"), visibleItemAccess), with: { images: { orderBy: (i, { asc }) => asc(i.order), limit: 1 }, category: true } });
  const byId = new Map(rows.map(row => [row.id, row]));
  return saved.flatMap(row => { const item = byId.get(row.itemId); return item ? [{ ...row, item }] : []; });
}

export async function isFavorited(userId: string, itemId: string): Promise<boolean> {
  const fav = await db.query.favorites.findFirst({
    where: and(eq(favorites.userId, userId), eq(favorites.itemId, itemId)),
  });
  return !!fav;
}
