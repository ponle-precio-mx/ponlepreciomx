import assert from "node:assert/strict";
import { randomBytes, createHash, randomUUID } from "node:crypto";
import test from "node:test";
import { SignJWT } from "jose";
import "dotenv/config";
import { eq } from "drizzle-orm";
import { db } from "../../db/index.js";
import { users, userVerificationTokens, categories, items } from "../../db/schema.js";

const api = process.env.TEST_API_URL ?? "http://localhost:4000";
if (!["localhost", "127.0.0.1", "[::1]"].includes(new URL(api).hostname)) {
  throw new Error("Integration tests must target a local API server.");
}

async function request(path: string, cookie?: string, body?: unknown, method = body === undefined ? "GET" : "POST") {
  const response = await fetch(`${api}${path}`, {
    method,
    headers: { ...(cookie ? { Cookie: cookie } : {}), ...(body === undefined ? {} : { "Content-Type": "application/json" }) },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(20000),
  });
  const text = await response.text();
  let data; try { data = JSON.parse(text); } catch { data = null; }
  return { status: response.status, data, cookie: response.headers.get("set-cookie")?.split(";")[0] };
}

test("password reset revokes every old session and allows a fresh login", async () => {
  const email = `security-${randomUUID()}@example.invalid`;
  const password = randomBytes(24).toString("base64url");
  let userId: string | undefined;
  try {
    const registered = await request("/api/auth/register", undefined, { name: "Security regression", email, password });
    userId = registered.data?.user?.id;
    assert.equal(registered.status, 201);
    assert.ok(userId);
    const second = await request("/api/auth/login", undefined, { email, password });
    assert.equal(second.status, 200);
    assert.equal((await request("/api/favorites", registered.cookie)).status, 200);
    const legacyToken = await new SignJWT({ id: userId, email, role: "user" })
      .setProtectedHeader({ alg: "HS256" }).setExpirationTime("7d")
      .sign(new TextEncoder().encode(process.env.JWT_SECRET!));
    const legacyCookie = `marketplace_token=${legacyToken}`;
    assert.equal((await request("/api/favorites", legacyCookie)).status, 200);

    // Seed a token to exercise reset consumption without sending email.
    const token = randomBytes(32).toString("base64url");
    await db.insert(userVerificationTokens).values({ userId, type: "password_reset", target: email,
      tokenHash: createHash("sha256").update(token).digest("hex"), expiresAt: new Date(Date.now() + 60000) });
    const newPassword = randomBytes(24).toString("base64url");
    assert.equal((await request("/api/auth/reset-password", registered.cookie, { token, password: newPassword })).status, 200);
    for (const cookie of [registered.cookie, second.cookie, legacyCookie]) {
      assert.equal((await request("/api/auth/me", cookie)).status, 401);
      assert.equal((await request("/api/favorites", cookie)).status, 401);
    }
    assert.equal((await request("/api/auth/login", undefined, { email, password })).status, 401);
    const fresh = await request("/api/auth/login", undefined, { email, password: newPassword });
    assert.equal(fresh.status, 200);
    assert.equal((await request("/api/auth/me", fresh.cookie)).status, 200);
    assert.equal((await request("/api/favorites", fresh.cookie)).status, 200);
    assert.equal((await request("/api/auth/reset-password", undefined, { token, password: newPassword })).status, 400);
  } finally {
    if (userId) await db.delete(users).where(eq(users.id, userId));
  }
});

test("listing limits cover category moves, reactivation, zero slots, and concurrent writes", async () => {
  let userId: string | undefined;
  const categoryIds: string[] = [];
  try {
    const registered = await request("/api/auth/register", undefined, {
      name: "Listing limit regression", email: `limits-${randomUUID()}@example.invalid`, password: randomBytes(24).toString("base64url"),
    });
    userId = registered.data?.user?.id;
    assert.equal(registered.status, 201);
    assert.ok(userId);
    const marker = randomUUID();
    const fixtureCategories = await db.insert(categories).values([
      { name: `Limit ${marker}`, slug: `limit-${marker}`, hasLimit: true, freeLimit: 1 },
      { name: `Unlimited ${marker}`, slug: `unlimited-${marker}`, hasLimit: false },
      { name: `Zero ${marker}`, slug: `zero-${marker}`, hasLimit: true, freeLimit: 0 },
    ]).returning();
    categoryIds.push(...fixtureCategories.map(c => c.id));
    const [limited, unlimited, zero] = fixtureCategories;
    const payload = { categoryId: limited.id, title: "Limit regression fixture", price: 1, condition: "good", imageUrls: ["https://example.invalid/test.png"] };
    const create = (categoryId = limited.id) => request("/api/items", registered.cookie, { ...payload, categoryId });
    const patch = (id: string, body: unknown) => request(`/api/items/${id}`, registered.cookie, body, "PATCH");
    const first = await create();
    assert.equal(first.status, 201);
    assert.equal((await create()).status, 400);
    assert.equal((await patch(first.data.id, { price: 2 })).status, 200);
    assert.equal((await patch(first.data.id, { categoryId: limited.id })).status, 200);
    const other = await create(unlimited.id);
    assert.equal(other.status, 201);
    assert.equal((await patch(other.data.id, { categoryId: limited.id })).status, 400);
    assert.equal((await request(`/api/items/${other.data.id}`)).data.categoryId, unlimited.id);

    assert.equal((await patch(first.data.id, { status: "draft" })).status, 200);
    const second = await create();
    assert.equal(second.status, 201);
    assert.equal((await patch(first.data.id, { status: "active" })).status, 400);
    assert.equal((await patch(second.data.id, { status: "sold" })).status, 200);
    assert.equal((await patch(first.data.id, { status: "active" })).status, 200);
    assert.equal((await patch(first.data.id, { categoryId: unlimited.id })).status, 200);
    assert.equal((await patch(second.data.id, { status: "active" })).status, 200);
    assert.equal((await request(`/api/items/${first.data.id}`)).data.categoryId, unlimited.id);

    await db.delete(items).where(eq(items.userId, userId));
    const apiRace = await Promise.all(Array.from({ length: 4 }, () => create()));
    assert.equal(apiRace.filter(r => r.status === 201).length, 1);
    assert.equal(apiRace.filter(r => r.status === 400 && /listing limit/i.test(r.data.error)).length, 3);

    // Bypass service preflight to prove the database guard handles races itself.
    await db.delete(items).where(eq(items.userId, userId));
    const values = { userId, categoryId: limited.id, title: "Concurrent DB fixture", price: "1", condition: "good" as const };
    const inserts = await Promise.allSettled(Array.from({ length: 4 }, () => db.insert(items).values(values).returning()));
    assert.equal(inserts.filter(r => r.status === "fulfilled").length, 1);
    assert.equal(inserts.filter(r => r.status === "rejected").length, 3);
    await db.delete(items).where(eq(items.userId, userId));
    const drafts = await db.insert(items).values(Array.from({ length: 4 }, () => ({ ...values, status: "draft" as const }))).returning();
    const activations = await Promise.allSettled(drafts.map(item => db.update(items).set({ status: "active" }).where(eq(items.id, item.id)).returning()));
    assert.equal(activations.filter(r => r.status === "fulfilled").length, 1);
    assert.equal(activations.filter(r => r.status === "rejected").length, 3);
    await db.delete(items).where(eq(items.userId, userId));
    const movers = await db.insert(items).values(Array.from({ length: 4 }, () => ({ ...values, categoryId: unlimited.id }))).returning();
    const moves = await Promise.allSettled(movers.map(item => db.update(items).set({ categoryId: limited.id }).where(eq(items.id, item.id)).returning()));
    assert.equal(moves.filter(r => r.status === "fulfilled").length, 1);
    assert.equal(moves.filter(r => r.status === "rejected").length, 3);
    assert.equal((await create(zero.id)).status, 400);
    await assert.rejects(db.insert(items).values({ ...values, categoryId: zero.id }).returning());
  } finally {
    if (userId) await db.delete(users).where(eq(users.id, userId));
    for (const id of categoryIds) await db.delete(categories).where(eq(categories.id, id));
  }
});

test("inactive and deleted accounts cannot use protected APIs or view seller contacts", async () => {
  const email = `inactive-${randomUUID()}@example.invalid`;
  const password = randomBytes(24).toString("base64url");
  let userId: string | undefined;
  try {
    const registered = await request("/api/auth/register", undefined, { name: "Inactive regression", email, password, phone: "+520000000000" });
    userId = registered.data?.user?.id;
    assert.equal(registered.status, 201);
    assert.ok(userId);
    const category = await db.query.categories.findFirst({ where: eq(categories.hasLimit, false) });
    assert.ok(category);
    const created = await request("/api/items", registered.cookie, { categoryId: category.id, title: "Inactive account test", price: 1, condition: "good", imageUrls: ["https://example.invalid/test.png"] });
    assert.equal(created.status, 201);
    const path = `/api/items/${created.data.id}`;
    assert.equal((await request(path, registered.cookie)).data.user.email, email);

    await db.update(users).set({ isActive: false }).where(eq(users.id, userId));
    assert.equal((await request("/api/auth/login", undefined, { email, password })).status, 401);
    for (const endpoint of ["/api/auth/me", "/api/favorites", "/api/services/me"]) {
      assert.equal((await request(endpoint, registered.cookie)).status, 401);
    }
    for (const endpoint of ["/api/items", "/api/uploads", `/api/users/${userId}/follow`]) {
      assert.equal((await request(endpoint, registered.cookie, {})).status, 401);
    }
    assert.equal((await request(path, registered.cookie, { price: 2 }, "PATCH")).status, 401);
    assert.equal((await request(path, registered.cookie, undefined, "DELETE")).status, 401);
    const publicDetail = await request(path, registered.cookie);
    assert.equal(publicDetail.status, 200);
    assert.equal("email" in publicDetail.data.user, false);
    assert.equal("phone" in publicDetail.data.user, false);

    await db.delete(users).where(eq(users.id, userId));
    assert.equal((await request("/api/favorites", registered.cookie)).status, 401);
  } finally {
    if (userId) await db.delete(users).where(eq(users.id, userId));
  }
});
