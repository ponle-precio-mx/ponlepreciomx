import assert from "node:assert/strict";
import test from "node:test";
import { GRACE_MS, publicationPhase, requiresApproval } from "../lib/publicationPolicy.js";
import { adminItemApprovalSchema, adminCategoryAccessSchema } from "../lib/adminValidators.js";

test("only vehicles and real estate require approval; free articles have no free-tier quota", () => {
  assert.equal(requiresApproval("vehicles"), true);
  assert.equal(requiresApproval("real-estate"), true);
  for (const slug of ["electronics", "furniture", "other", "custom-category"]) assert.equal(requiresApproval(slug), false);
});
test("expiration is exclusive and grace lasts exactly seven 24-hour days", () => {
  const expiry = new Date("2026-10-03T12:00:00Z");
  assert.equal(publicationPhase(null, expiry), "pending");
  assert.equal(publicationPhase(expiry, new Date(expiry.getTime() - 1)), "current");
  assert.equal(publicationPhase(expiry, expiry), "grace");
  assert.equal(publicationPhase(expiry, new Date(expiry.getTime() + GRACE_MS - 1)), "grace");
  assert.equal(publicationPhase(expiry, new Date(expiry.getTime() + GRACE_MS)), "removed");
});
test("approvals reject past dates, fractional quantities, invalid amounts, and ownership overrides", () => {
  const input = { expiresAt: new Date(Date.now() + 86400000).toISOString(), note: "Pago verificado", amountCents: 100, paymentReference: "TRANSFER" };
  assert.equal(adminItemApprovalSchema.safeParse(input).success, true);
  assert.equal(adminItemApprovalSchema.safeParse({ ...input, expiresAt: new Date(0).toISOString() }).success, false);
  assert.equal(adminItemApprovalSchema.safeParse({ ...input, amountCents: -1 }).success, false);
  assert.equal(adminItemApprovalSchema.safeParse({ ...input, userId: "another" }).success, false);
  assert.equal(adminCategoryAccessSchema.safeParse({ ...input, categoryId: "00000000-0000-4000-8000-000000000001", quantity: 1.5 }).success, false);
});
