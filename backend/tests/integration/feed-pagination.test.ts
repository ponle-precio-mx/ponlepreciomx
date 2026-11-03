import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import "dotenv/config";
import { eq } from "drizzle-orm";
import { db } from "../../db/index.js";
import { users, items } from "../../db/schema.js";

const api = process.env.TEST_API_URL ?? "http://localhost:4000";
const frontend = process.env.TEST_FRONTEND_URL ?? "http://localhost:3000";
for (const target of [api, frontend]) {
  if (!["localhost", "127.0.0.1", "[::1]"].includes(new URL(target).hostname)) throw new Error("Integration tests require local app servers.");
}

test("feed pages retain search/category across the frontend proxy and exhaust without missing tied timestamps", async () => {
  const userId = randomUUID();
  const query = `Pagination-${randomUUID()}`;
  try {
    const categoriesResponse = await fetch(`${api}/api/categories`, { signal: AbortSignal.timeout(20000) });
    assert.equal(categoriesResponse.status, 200);
    const categories = await categoriesResponse.json() as { id: string; slug: string; hasLimit: boolean }[];
    const normal = categories.filter(category => !category.hasLimit);
    assert.ok(normal.length >= 2);
    await db.insert(users).values({ id: userId, name: "Pagination regression", email: `${userId}@example.invalid`, passwordHash: "unused-test-account" });
    const createdAt = new Date();
    const fixtures = Array.from({ length: 27 }, (_, index) => ({
      id: randomUUID(), userId, categoryId: normal[0].id, title: `${query} ${index}`, price: "25.00", condition: "good" as const, createdAt,
    }));
    await db.insert(items).values([
      ...fixtures,
      { userId, categoryId: normal[1].id, title: `${query} wrong-category`, price: "25.00", condition: "good", createdAt },
      { userId, categoryId: normal[0].id, title: `Unrelated ${randomUUID()}`, price: "25.00", condition: "good", createdAt },
      { userId, categoryId: normal[0].id, title: `${query} sold`, price: "25.00", condition: "good", createdAt, status: "sold" },
    ]);
    const baseParams = new URLSearchParams({ q: query, categorySlug: normal[0].slug });
    async function read(cursor?: string) {
      const params = new URLSearchParams(baseParams);
      if (cursor) params.set("cursor", cursor);
      const res = await fetch(`${frontend}/api/items?${params}`, { signal: AbortSignal.timeout(20000), cache: "no-store" });
      assert.equal(res.status, 200);
      return res.json() as Promise<{ items: { id: string; title: string; categoryId: string }[]; nextCursor: string | null }>;
    }
    const first = await read();
    assert.equal(first.items.length, 24);
    assert.ok(first.nextCursor);
    const pageRes = await fetch(`${frontend}/?${new URLSearchParams({ q: query, category: normal[0].slug })}`, { signal: AbortSignal.timeout(45000) });
    assert.equal(pageRes.status, 200);
    const html = await pageRes.text();
    const main = html.match(/<main[^>]*>([\s\S]*?)<\/main>/)?.[1] ?? "";
    assert.ok(main.includes('id="feed-load-more"'));
    for (const row of first.items) assert.ok(main.includes(`id="listing-${row.id}"`));
    const second = await read(first.nextCursor);
    assert.equal(second.items.length, 3);
    assert.equal(second.nextCursor, null);
    const combined = [...first.items, ...second.items];
    assert.equal(new Set(combined.map(row => row.id)).size, 27);
    assert.deepEqual(combined.map(row => row.id), fixtures.map(row => row.id).sort().reverse());
    assert.ok(combined.every(row => row.categoryId === normal[0].id && row.title.startsWith(query)));
    const replay = await read(first.nextCursor);
    assert.deepEqual(replay, second);
    // A full final batch requires one more request to confirm exhaustion.
    const params = new URLSearchParams(baseParams);
    params.set("limit", "27");
    const full = await (await fetch(`${frontend}/api/items?${params}`, { signal: AbortSignal.timeout(20000) })).json();
    assert.ok(full.nextCursor);
    const terminal = await read(full.nextCursor);
    assert.deepEqual(terminal, { items: [], nextCursor: null });
    const emptyRes = await fetch(`${frontend}/?${new URLSearchParams({ q: `${query}-no-match`, category: normal[0].slug })}`, { signal: AbortSignal.timeout(45000) });
    const emptyMain = (await emptyRes.text()).match(/<main[^>]*>([\s\S]*?)<\/main>/)?.[1] ?? "";
    assert.ok(emptyMain.includes("No se encontraron anuncios"));
    assert.ok(!emptyMain.includes('id="feed-load-more"'));
    // A rejected first-page request must offer retry, rather than report no matches.
    const invalidRes = await fetch(`${frontend}/?${new URLSearchParams({ q: "x".repeat(101) })}`, { signal: AbortSignal.timeout(45000) });
    assert.equal(invalidRes.status, 200);
    const invalidMain = (await invalidRes.text()).match(/<main[^>]*>([\s\S]*?)<\/main>/)?.[1] ?? "";
    assert.ok(invalidMain.includes('role="alert"'));
    assert.ok(invalidMain.includes('id="feed-load-more"'));
    assert.ok(invalidMain.includes("Reintentar"));
    assert.ok(!invalidMain.includes("No se encontraron anuncios"));
  } finally {
    await db.delete(users).where(eq(users.id, userId));
  }
});
