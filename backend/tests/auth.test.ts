import assert from "node:assert/strict";
import test from "node:test";
import { SignJWT } from "jose";

test("auth tokens round-trip expected user payload", async () => {
  process.env.JWT_SECRET = "test-secret-with-at-least-thirty-two-characters";
  const { signToken, verifyToken } = await import("../lib/auth.js");

  const token = await signToken({
    id: "11111111-1111-4111-8111-111111111111",
    email: "juan@example.com",
    role: "user",
    sessionVersion: 3,
  });

  const payload = await verifyToken(token);

  assert.equal(payload?.id, "11111111-1111-4111-8111-111111111111");
  assert.equal(payload?.email, "juan@example.com");
  assert.equal(payload?.role, "user");
  assert.equal(payload?.sessionVersion, 3);
});

test("auth token verification returns null for invalid tokens", async () => {
  process.env.JWT_SECRET = "test-secret-with-at-least-thirty-two-characters";
  const { verifyToken } = await import("../lib/auth.js");

  assert.equal(await verifyToken("not-a-real-token"), null);
});

test("legacy tokens default to version zero while malformed versions are rejected", async () => {
  process.env.JWT_SECRET = "test-secret-with-at-least-thirty-two-characters";
  const { verifyToken } = await import("../lib/auth.js");
  const key = new TextEncoder().encode(process.env.JWT_SECRET);
  const claims = { id: "11111111-1111-4111-8111-111111111111", email: "juan@example.com", role: "user" };
  const legacy = await new SignJWT(claims).setProtectedHeader({ alg: "HS256" }).setExpirationTime("7d").sign(key);
  assert.equal((await verifyToken(legacy))?.sessionVersion, 0);
  for (const sessionVersion of [-1, 0.5, "0", null]) {
    const token = await new SignJWT({ ...claims, sessionVersion }).setProtectedHeader({ alg: "HS256" }).setExpirationTime("7d").sign(key);
    assert.equal(await verifyToken(token), null);
  }
});
