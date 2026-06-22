import assert from "node:assert/strict";
import test from "node:test";

test("auth tokens round-trip expected user payload", async () => {
  process.env.JWT_SECRET = "test-secret-with-at-least-thirty-two-characters";
  const { signToken, verifyToken } = await import("../lib/auth.js");

  const token = await signToken({
    id: "11111111-1111-4111-8111-111111111111",
    email: "juan@example.com",
    role: "user",
  });

  const payload = await verifyToken(token);

  assert.equal(payload?.id, "11111111-1111-4111-8111-111111111111");
  assert.equal(payload?.email, "juan@example.com");
  assert.equal(payload?.role, "user");
});

test("auth token verification returns null for invalid tokens", async () => {
  process.env.JWT_SECRET = "test-secret-with-at-least-thirty-two-characters";
  const { verifyToken } = await import("../lib/auth.js");

  assert.equal(await verifyToken("not-a-real-token"), null);
});
