import assert from "node:assert/strict";
import test from "node:test";
import {
  createItemSchema,
  forgotPasswordSchema,
  itemFiltersSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  updateItemSchema,
} from "../lib/validators.js";

test("auth schemas accept valid credentials and reject weak passwords", () => {
  assert.equal(registerSchema.safeParse({
    name: "Juan Garcia",
    email: "juan@example.com",
    password: "password123",
    phone: "+52 55 0000 0000",
  }).success, true);

  assert.equal(registerSchema.safeParse({
    name: "Juan Garcia",
    email: "juan@example.com",
    password: "short",
  }).success, false);

  assert.equal(loginSchema.safeParse({
    email: "juan@example.com",
    password: "anything",
  }).success, true);

  assert.equal(forgotPasswordSchema.safeParse({ email: "juan@example.com" }).success, true);
  assert.equal(forgotPasswordSchema.safeParse({ email: "correo-invalido" }).success, false);
  assert.equal(resetPasswordSchema.safeParse({
    token: "a".repeat(32),
    password: "nueva-clave-123",
  }).success, true);
  assert.equal(resetPasswordSchema.safeParse({
    token: "short",
    password: "123",
  }).success, false);
});

test("item creation schema enforces required listing fields and image limits", () => {
  const categoryId = "11111111-1111-4111-8111-111111111111";
  const baseListing = {
    categoryId,
    title: "iPhone 14 Pro",
    price: 12000,
    condition: "good",
    imageUrls: ["https://example.com/photo.jpg"],
  };

  assert.equal(createItemSchema.safeParse(baseListing).success, true);
  assert.equal(createItemSchema.safeParse({ ...baseListing, imageUrls: [] }).success, false);
  assert.equal(createItemSchema.safeParse({ ...baseListing, imageUrls: Array(11).fill("https://example.com/photo.jpg") }).success, false);
});

test("item filter schema trims search and coerces pagination limits", () => {
  const parsed = itemFiltersSchema.parse({ q: "  bici  ", limit: "12" });

  assert.equal(parsed.q, "bici");
  assert.equal(parsed.limit, 12);
  assert.equal(itemFiltersSchema.safeParse({ limit: "51" }).success, false);
});

test("listing edits allow status-only updates but require one to ten photos when replacing them", () => {
  assert.equal(updateItemSchema.safeParse({ status: "sold" }).success, true);
  assert.equal(updateItemSchema.safeParse({ categoryId: "11111111-1111-4111-8111-111111111111" }).success, true);
  assert.equal(updateItemSchema.safeParse({ imageUrls: [] }).success, false);
  assert.equal(updateItemSchema.safeParse({ imageUrls: ["https://example.com/photo.jpg"] }).success, true);
  assert.equal(updateItemSchema.safeParse({ imageUrls: Array(11).fill("https://example.com/photo.jpg") }).success, false);
});
