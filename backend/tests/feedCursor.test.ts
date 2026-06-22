import assert from "node:assert/strict";
import test from "node:test";
import { decodeFeedCursor, encodeFeedCursor } from "../lib/feedCursor.js";

test("feed cursors round-trip createdAt and id", () => {
  const item = {
    createdAt: new Date("2026-06-12T12:00:00.000Z"),
    id: "11111111-1111-4111-8111-111111111111",
  };

  const cursor = encodeFeedCursor(item);
  const decoded = decodeFeedCursor(cursor);

  assert.equal(decoded.id, item.id);
  assert.equal(decoded.createdAt.toISOString(), item.createdAt.toISOString());
});

test("feed cursors reject malformed payloads", () => {
  assert.throws(() => decodeFeedCursor("not-a-cursor"), /Invalid cursor/);

  const invalidPayload = Buffer
    .from(JSON.stringify({ createdAt: "not-a-date", id: "11111111-1111-4111-8111-111111111111" }))
    .toString("base64url");

  assert.throws(() => decodeFeedCursor(invalidPayload), /Invalid cursor/);
});
