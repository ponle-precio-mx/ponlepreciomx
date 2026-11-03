import assert from "node:assert/strict";
import test from "node:test";
import { appendListings, feedQuery, readFeedPage } from "../lib/feed.ts";

const item = (id) => ({ id, title: `Anuncio ${id}`, price: "25.00", priceType: "fixed", condition: "good", createdAt: "2026-10-03T12:00:00.000Z", images: [] });
const response = (data, status = 200) => new Response(JSON.stringify(data), { status });

test("every page preserves both filters and encodes the opaque cursor safely", () => {
  const filters = { category: "hogar", q: "mesa & sillas + café" };
  const cursor = "opaque+/=?cursor";
  const params = new URLSearchParams(feedQuery(filters, cursor));
  assert.equal(params.get("categorySlug"), "hogar");
  assert.equal(params.get("q"), filters.q);
  assert.equal(params.get("cursor"), cursor);
  assert.equal(new URLSearchParams(feedQuery(filters)).has("cursor"), false);
  assert.equal(feedQuery({}), "");
});

test("overlapping pages append only new IDs, in API order, without mutating existing cards", () => {
  const first = [item("a"), item("b")];
  const incoming = [item("b"), item("c"), item("c"), item("d")];
  const combined = appendListings(first, incoming);
  assert.deepEqual(combined.map(({ id }) => id), ["a", "b", "c", "d"]);
  assert.equal(combined[1], first[1]);
  assert.equal(first.length, 2);
  assert.equal(incoming.length, 4);
});

test("response retains nextCursor and deduplicates the first page", async () => {
  const result = await readFeedPage(response({ items: [item("a"), item("a")], nextCursor: "next" }));
  assert.deepEqual(result.items.map(({ id }) => id), ["a"]);
  assert.equal(result.nextCursor, "next");
});

test("a terminal empty page preserves existing cards and confirms exhaustion", async () => {
  const last = await readFeedPage(response({ items: [], nextCursor: null }));
  assert.equal(last.nextCursor, null);
  assert.deepEqual(appendListings([item("a")], last.items), [item("a")]);
});

test("HTTP and malformed responses reject; a retry can read the same cursor successfully", async () => {
  const previous = { items: [item("a")], nextCursor: "retry-this" };
  await assert.rejects(readFeedPage(response({ error: "Temporary failure" }, 503)));
  for (const invalid of [{ items: [] }, { items: [], nextCursor: "" }, { items: null, nextCursor: null }, { items: [{}], nextCursor: null }]) {
    await assert.rejects(readFeedPage(response(invalid)));
  }
  await assert.rejects(readFeedPage(new Response("not JSON")));
  assert.equal(previous.nextCursor, "retry-this");
  const next = await readFeedPage(response({ items: [item("b")], nextCursor: null }));
  assert.deepEqual(appendListings(previous.items, next.items).map(({ id }) => id), ["a", "b"]);
});
