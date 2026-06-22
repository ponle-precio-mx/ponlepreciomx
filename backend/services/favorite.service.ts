import { db } from "../db/index.js";
import { favorites } from "../db/schema.js";
import { and, eq } from "drizzle-orm";

export async function addFavorite(userId: string, itemId: string) {
  await db.insert(favorites).values({ userId, itemId }).onConflictDoNothing();
}

export async function removeFavorite(userId: string, itemId: string) {
  await db.delete(favorites).where(and(eq(favorites.userId, userId), eq(favorites.itemId, itemId)));
}

export async function getFavorites(userId: string) {
  return db.query.favorites.findMany({
    where: eq(favorites.userId, userId),
    orderBy: (f, { desc }) => desc(f.createdAt),
    with: { item: { with: { images: { limit: 1 }, category: true } } },
  });
}

export async function isFavorited(userId: string, itemId: string): Promise<boolean> {
  const fav = await db.query.favorites.findFirst({
    where: and(eq(favorites.userId, userId), eq(favorites.itemId, itemId)),
  });
  return !!fav;
}
