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

test("free articles support concurrent creation, category moves and reactivation without quotas", async () => {
  let userId: string | undefined;
  try {
    const registered = await request("/api/auth/register", undefined, {
      name: "Free article regression", email: `free-${randomUUID()}@example.invalid`, password: randomBytes(24).toString("base64url"),
    });
    userId = registered.data?.user?.id;
    assert.equal(registered.status, 201);
    assert.ok(userId);
    const rows = await db.query.categories.findMany();
    const free = rows.filter(row => !["vehicles", "real-estate"].includes(row.slug));
    assert.ok(free.length >= 2);
    const payload = { categoryId: free[0].id, title: "Free article fixture", price: 1, condition: "good", imageUrls: ["https://example.invalid/test.png"] };
    const created = await Promise.all(Array.from({ length: 4 }, () => request("/api/items", registered.cookie, payload)));
    assert.ok(created.every(row => row.status === 201 && row.data.status === "active"));
    const id = created[0].data.id;
    assert.equal((await request(`/api/items/${id}`, registered.cookie, { status: "draft" }, "PATCH")).status, 200);
    assert.equal((await request(`/api/items/${id}`, registered.cookie, { status: "active", categoryId: free[1].id }, "PATCH")).status, 200);
    const values = { userId, categoryId: free[0].id, title: "Free DB fixture", price: "1", condition: "good" as const };
    const inserts = await Promise.allSettled(Array.from({ length: 4 }, () => db.insert(items).values(values).returning()));
    assert.equal(inserts.filter(row => row.status === "fulfilled").length, 4);
  } finally {
    if (userId) await db.delete(users).where(eq(users.id, userId));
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
