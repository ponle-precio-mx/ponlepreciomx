import assert from "node:assert/strict";
import test from "node:test";
import { adminCreateUserSchema, adminUserQuerySchema } from "../lib/adminValidators.js";

test("administrative account creation normalizes email and rejects privilege/password assignment", () => {
  assert.equal(adminCreateUserSchema.parse({ name: "Nombre", email: " USER@example.com " }).email, "user@example.com");
  for (const extra of [{ role: "admin" }, { password: "secret" }, { isActive: false }]) {
    assert.equal(adminCreateUserSchema.safeParse({ name: "Nombre", email: "user@example.com", ...extra }).success, false);
  }
  assert.equal(adminCreateUserSchema.safeParse({ name: "x", email: "invalid" }).success, false);
  assert.equal(adminUserQuerySchema.safeParse({ q: "x".repeat(101) }).success, false);
});
