import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { once } from "node:events";
import { resolve } from "node:path";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { neonConfig } from "@neondatabase/serverless";

test("administrative publication lifecycle on isolated PostgreSQL, without external database access", async t => {
  process.env.DATABASE_URL = "postgresql://fixture:fixture@isolated.invalid/isolated";
  process.env.JWT_SECRET = "isolated-test-secret-never-used-outside-tests";
  process.env.NODE_ENV = "test";
  process.env.FRONTEND_URL = "http://localhost:3000";
  delete process.env.RESEND_API_KEY;
  delete process.env.RESEND_FROM_EMAIL;
  const pg = await PGlite.create();
  const legacy = { user: randomUUID(), item: randomUUID(), profile: randomUUID(), category: randomUUID() };
  const journal = JSON.parse(await readFile(resolve("db/migrations/meta/_journal.json"), "utf8"));
  for (const entry of journal.entries) {
    await pg.exec(await readFile(resolve(`db/migrations/${entry.tag}.sql`), "utf8"));
    if (entry.idx === 8) {
      await pg.query("INSERT INTO users(id,name,email,password_hash) VALUES ($1,'Perfil anterior','legacy@example.invalid','unused-fixture-hash')", [legacy.user]);
      await pg.query("INSERT INTO categories(id,name,slug,has_limit,free_limit) VALUES ($1,'Vehículos','vehicles',true,1)", [legacy.category]);
      await pg.query("INSERT INTO items(id,user_id,category_id,title,price,condition) VALUES ($1,$2,$3,'Vehículo anterior',1,'good')", [legacy.item, legacy.user, legacy.category]);
      await pg.query("INSERT INTO service_profiles(id,user_id,business_name,category,status) VALUES ($1,$2,'Negocio anterior','Servicio anterior','active')", [legacy.profile, legacy.user]);
    }
  }
  // Keep the real Neon/Drizzle code path; only its HTTP transport targets this
  // ephemeral PostgreSQL engine. No configured database URL can be used here.
  neonConfig.fetchFunction = async (_url: RequestInfo | URL, init?: RequestInit) => {
    const headers = new Headers(init?.headers);
    assert.ok(headers.get("Neon-Connection-String")?.includes("@isolated.invalid/"));
    const payload = JSON.parse(String(init?.body));
    const execute = async (target: { query: (sql: string, params?: unknown[]) => Promise<unknown> }, query: { query: string; params: unknown[] }) => {
      const result = await target.query(query.query, query.params) as { rows: Record<string, unknown>[]; fields: { name: string; dataTypeID: number }[]; affectedRows: number };
      const scalar = (value: unknown): unknown => value == null ? null : value instanceof Date ? value.toISOString() : typeof value === "object" ? JSON.stringify(value) : typeof value === "boolean" ? value ? "t" : "f" : String(value);
      return { fields: result.fields, rows: result.rows.map(row => result.fields.map(field => scalar(row[field.name]))), rowCount: result.affectedRows };
    };
    try {
      const result = payload.queries ? await pg.transaction(async tx => {
        const results = [];
        for (const query of payload.queries) results.push(await execute(tx, query));
        return { results };
      }) : await execute(pg, payload);
      return new Response(JSON.stringify(result));
    } catch (error) {
      const detail = error as { message: string; code: string; constraint: string };
      if (!["23514", "23505"].includes(detail.code)) console.error("Isolated SQL failure:", detail.message);
      return new Response(JSON.stringify({ message: detail.message, code: detail.code, constraint: detail.constraint }), { status: 400 });
    }
  };
  const { createApp } = await import("../../src/app.js");
  const server = createApp().listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const api = `http://127.0.0.1:${address.port}`;
  async function request(path: string, cookie?: string, body?: unknown, method = body === undefined ? "GET" : "POST", origin?: string) {
    const response = await fetch(api + path, { method, headers: { ...(cookie ? { Cookie: cookie } : {}), ...(body === undefined ? {} : { "Content-Type": "application/json" }), ...(origin ? { Origin: origin } : {}) }, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(15000) });
    const text = await response.text();
    let data;
    try { data = JSON.parse(text); } catch { throw new Error(`${path} returned ${response.status}: ${text.slice(0,1800)}`); }
    return { status: response.status, data, cookie: response.headers.get("set-cookie")?.split(";")[0], headers: response.headers };
  }
  const customer = async (name = "Cliente de prueba") => {
    const registered = await request("/api/auth/register", undefined, { name, email: `${randomUUID()}@example.invalid`, password: "isolated-passphrase-123" });
    assert.equal(registered.status, 201);
    return registered;
  };
  const admin = await customer("Administrativo de prueba");
  await pg.query("UPDATE users SET role = 'admin' WHERE id = $1", [admin.data.user.id]);
  const categoryIds = { vehicles: legacy.category, realEstate: randomUUID(), free: randomUUID() };
  for (const [name, slug, id] of [["Bienes raíces", "real-estate", categoryIds.realEstate], ["Artículos", "other", categoryIds.free]]) {
    await pg.query("INSERT INTO categories(id,name,slug,has_limit,free_limit) VALUES ($1,$2,$3,true,0)", [id, name, slug]);
  }
  const receipt = { expiresAt: new Date(Date.now() + 86400000).toISOString(), note: "Pago y autorización verificados", amountCents: 15000, paymentReference: "LOCAL-TEST" };
  const postListing = (cookie: string | undefined, categoryId = categoryIds.vehicles) => request("/api/items", cookie, { categoryId, title: "Anuncio de prueba", description: "Datos de la publicación", price: 50, condition: "good", imageUrls: ["https://example.invalid/fixture.png"] });
  const patch = (cookie: string | undefined, id: string, body: unknown) => request(`/api/items/${id}`, cookie, body, "PATCH");
  try {
    await t.test("migrations preserve legacy users, business profiles and publications without granting paid access", async () => {
      assert.equal((await pg.query("SELECT id FROM users WHERE id=$1", [legacy.user])).rows.length, 1);
      assert.equal((await pg.query("SELECT id FROM service_profiles WHERE id=$1", [legacy.profile])).rows.length, 1);
      assert.equal((await pg.query("SELECT id FROM items WHERE id=$1", [legacy.item])).rows.length, 1);
      assert.equal((await request(`/api/items/${legacy.item}`)).status, 404);
      assert.equal((await request(`/api/services/${legacy.profile}`)).status, 404);
      await pg.query("SELECT * FROM purge_expired_publications()");
      assert.equal((await pg.query("SELECT id FROM items WHERE id=$1", [legacy.item])).rows.length, 1);
    });
    await t.test("administrative authorization, account validation, origins, and sensitive data", async () => {
      const user = await customer();
      assert.equal((await request("/api/admin/overview")).status, 401);
      assert.equal((await request("/api/admin/overview", user.cookie)).status, 403);
      const overview = await request("/api/admin/overview", admin.cookie);
      assert.equal(overview.status, 200);
      assert.equal(overview.headers.get("cache-control"), "no-store");
      assert.equal(overview.data.categories.length, 2);
      assert.ok(overview.data.users.every((row: Record<string, unknown>) => !("passwordHash" in row) && !("sessionVersion" in row)));
      const data = { name: "Cuenta registrada por equipo", email: `${randomUUID()}@example.invalid` };
      assert.equal((await request("/api/admin/users", admin.cookie, data, "POST", "https://hostile.invalid")).status, 403);
      assert.equal((await request("/api/admin/users", admin.cookie, { ...data, role: "admin" })).status, 400);
      const created = await request("/api/admin/users", admin.cookie, data);
      assert.equal(created.status, 201);
      assert.equal(created.data.user.role, "user");
      assert.equal("passwordHash" in created.data.user, false);
      assert.equal((await request("/api/admin/users", admin.cookie, data)).status, 400);
      const detail = await request(`/api/admin/users/${created.data.user.id}`, admin.cookie);
      assert.equal(detail.data.history[0].action, "user.create");
      await pg.query("UPDATE users SET is_active = false WHERE id = $1", [user.data.user.id]);
      assert.equal((await request(`/api/admin/users/${user.data.user.id}/category-access`, admin.cookie, { ...receipt, categoryId: categoryIds.vehicles, quantity: 1 })).status, 400);
      // A database role change immediately removes rights from an old JWT.
      await pg.query("UPDATE users SET role = 'user' WHERE id = $1", [admin.data.user.id]);
      assert.equal((await request("/api/admin/overview", admin.cookie)).status, 403);
      await pg.query("UPDATE users SET role = 'admin' WHERE id = $1", [admin.data.user.id]);
    });
    await t.test("individual authorization, expiration, automatic recovery, sold and voluntary withdrawal", async () => {
      const user = await customer();
      const item = await postListing(user.cookie);
      assert.equal(item.status, 201);
      assert.equal(item.data.status, "pending");
      const id = item.data.id;
      assert.equal((await request(`/api/items/${id}`)).status, 404);
      assert.equal((await patch(user.cookie, id, { status: "active", publicationExpiresAt: receipt.expiresAt })).status, 400);
      assert.equal((await request(`/api/admin/items/${id}/authorize`, user.cookie, receipt)).status, 403);
      assert.equal((await request(`/api/admin/items/${id}/authorize`, admin.cookie, receipt)).status, 200);
      assert.equal((await request(`/api/items/${id}`)).status, 200);
      await pg.query("UPDATE items SET publication_expires_at = now() - interval '1 day', status = 'draft' WHERE id = $1", [id]);
      await pg.query("UPDATE items SET status = 'active', approval_paused = true WHERE id = $1", [id]);
      assert.equal((await request(`/api/items/${id}`)).status, 404);
      assert.equal((await request(`/api/items/${id}/manage`, user.cookie)).status, 200);
      await request("/api/favorites", user.cookie, { itemId: id });
      assert.equal((await request("/api/favorites", user.cookie)).data.length, 0);
      assert.equal((await request(`/api/users/${user.data.user.id}`)).data.items.length, 0);
      assert.equal((await request(`/api/admin/items/${id}/authorize`, admin.cookie, receipt)).status, 200);
      assert.equal((await request(`/api/items/${id}`)).status, 200);
      assert.equal((await patch(user.cookie, id, { status: "sold" })).status, 200);
      assert.equal((await request(`/api/admin/items/${id}/authorize`, admin.cookie, receipt)).status, 200);
      assert.equal((await request(`/api/items/${id}`)).status, 404);
      assert.equal((await request(`/api/items/${id}/manage`, user.cookie)).data.status, "sold");
      assert.equal((await patch(user.cookie, id, { status: "draft" })).status, 200);
      await request(`/api/admin/items/${id}/authorize`, admin.cookie, receipt);
      assert.equal((await request(`/api/items/${id}/manage`, user.cookie)).data.status, "draft");
    });
    await t.test("category quotas, independent authorizations, renewal, and database concurrency guard", async () => {
      const user = await customer();
      const grant = await request(`/api/admin/users/${user.data.user.id}/category-access`, admin.cookie, { ...receipt, categoryId: categoryIds.vehicles, quantity: 1 });
      assert.equal(grant.status, 200);
      const race = await Promise.all(Array.from({ length: 4 }, () => postListing(user.cookie)));
      const active = race.filter(row => row.status === 201 && row.data.status === "active");
      assert.equal(active.length, 1);
      assert.ok(race.every(row => row.status === 201 || row.status === 400));
      const pending = race.find(row => row.status === 201 && row.data.status === "pending") ?? await postListing(user.cookie);
      assert.equal(pending.data.status, "pending");
      assert.equal((await request(`/api/admin/items/${pending.data.id}/authorize`, admin.cookie, receipt)).status, 200);
      assert.equal((await postListing(user.cookie)).data.status, "pending");
      assert.equal((await request(`/api/admin/items/${active[0].data.id}/authorize`, admin.cookie, receipt)).status, 200);
      const extra = await postListing(user.cookie);
      assert.equal(extra.data.status, "active");
      assert.equal((await request(`/api/admin/users/${user.data.user.id}/category-access/pause`, admin.cookie, { categoryId: categoryIds.vehicles, paused: true, note: "Revisión del acceso" })).status, 200);
      assert.equal((await request(`/api/items/${extra.data.id}`)).status, 404);
      assert.equal((await request(`/api/items/${active[0].data.id}`)).status, 200);
      assert.equal((await request(`/api/admin/users/${user.data.user.id}/category-access`, admin.cookie, { ...receipt, categoryId: categoryIds.vehicles, quantity: 1 })).status, 200);
      assert.equal((await request(`/api/items/${extra.data.id}`)).status, 200);
      const access = (await request(`/api/admin/users/${user.data.user.id}`, admin.cookie)).data.accesses[0];
      const values = [user.data.user.id, categoryIds.vehicles, access.id, access.expiresAt];
      await assert.rejects(pg.query("INSERT INTO items(user_id,category_id,category_access_id,publication_expires_at,title,price,condition) VALUES ($1,$2,$3,$4,'Bypass',1,'good')", values));
      assert.equal((await request(`/api/admin/users/${user.data.user.id}/category-access`, admin.cookie, { ...receipt, categoryId: categoryIds.vehicles, quantity: 2 })).status, 200);
      assert.equal((await postListing(user.cookie)).data.status, "active");
      assert.equal((await request(`/api/admin/users/${user.data.user.id}/category-access`, admin.cookie, { ...receipt, categoryId: categoryIds.vehicles, quantity: 1 })).status, 400);
    });
    await t.test("real estate approval and all general articles remain unrestricted", async () => {
      const user = await customer();
      const home = await postListing(user.cookie, categoryIds.realEstate);
      assert.equal(home.data.status, "pending");
      assert.equal((await request(`/api/admin/items/${home.data.id}/authorize`, admin.cookie, receipt)).status, 200);
      const free = await Promise.all(Array.from({ length: 3 }, () => postListing(user.cookie, categoryIds.free)));
      assert.ok(free.every(row => row.status === 201 && row.data.status === "active"));
      assert.equal((await patch(user.cookie, free[0].data.id, { categoryId: categoryIds.realEstate })).status, 400);
      assert.equal((await patch(user.cookie, free[0].data.id, { categoryId: categoryIds.realEstate, status: "pending" })).status, 200);
      assert.equal((await request(`/api/admin/items/${free[0].data.id}/authorize`, admin.cookie, receipt)).status, 200);
      assert.equal((await patch(user.cookie, home.data.id, { categoryId: categoryIds.free })).status, 200);
      assert.equal((await request(`/api/items/${home.data.id}`)).data.publicationExpiresAt, null);
    });
    await t.test("service publication expiration preserves business profile and needs a new publication", async () => {
      const user = await customer();
      const prefix = `/api/admin/users/${user.data.user.id}`;
      const assigned = await request(prefix + "/service-profile", admin.cookie, { businessName: "Negocio permanente", category: "Plomería", note: "Proveedor aprobado" });
      assert.equal(assigned.status, 200);
      assert.equal((await request(prefix + "/service-profile", admin.cookie, { businessName: "Duplicado", category: "Plomería", note: "No duplicar" })).status, 400);
      assert.equal((await request(prefix + "/service/authorize", admin.cookie, receipt)).status, 200);
      let mine = await request("/api/services/me", user.cookie);
      const profileId = mine.data.id;
      const publicationId = mine.data.publication.id;
      assert.equal((await request(`/api/services/${profileId}`)).status, 200);
      assert.equal((await request("/api/services/me", user.cookie, { description: "Oferta de pago", skills: "Reparación\nInstalación" }, "PATCH")).status, 200);
      assert.equal((await request(`/api/services/${profileId}`)).data.description, "Oferta de pago");
      await pg.query("UPDATE service_publications SET expires_at = now() - interval '1 day' WHERE id = $1", [publicationId]);
      assert.equal((await request(`/api/services/${profileId}`)).status, 404);
      assert.equal((await request(prefix + "/service/authorize", admin.cookie, receipt)).status, 200);
      assert.equal((await request(`/api/services/${profileId}`)).status, 200);
      await request("/api/services/me/publication/withdraw", user.cookie, {});
      await request(prefix + "/service/authorize", admin.cookie, receipt);
      assert.equal((await request(`/api/services/${profileId}`)).status, 404);
      await pg.query("UPDATE service_publications SET expires_at = now() - interval '8 days' WHERE id = $1", [publicationId]);
      assert.equal((await request(prefix + "/service/authorize", admin.cookie, receipt)).status, 400);
      await pg.query("SELECT * FROM purge_expired_publications()");
      mine = await request("/api/services/me", user.cookie);
      assert.equal(mine.status, 200);
      assert.equal(mine.data.id, profileId);
      assert.equal(mine.data.businessName, "Negocio permanente");
      assert.equal(mine.data.publication, null);
      const newPub = await request("/api/services/me/publication", user.cookie, { businessName: "Negocio permanente", category: "Plomería", description: "Nueva publicación ingresada" });
      assert.equal(newPub.status, 201);
      assert.notEqual(newPub.data.publication.id, publicationId);
      assert.equal(newPub.data.publication.expiresAt, null);
      assert.equal((await request(`/api/services/${profileId}`)).status, 404);
      assert.equal((await request(prefix + "/service/authorize", admin.cookie, receipt)).status, 200);
      assert.equal((await request(`/api/services/${profileId}`)).data.description, "Nueva publicación ingresada");
      assert.equal((await request("/api/services?q=Nueva%20publicaci%C3%B3n&category=Plomer%C3%ADa")).data.services.some((service: { id: string }) => service.id === profileId), true);
      assert.equal((await request("/api/services?category=plomer%C3%ADa")).data.services.some((service: { id: string }) => service.id === profileId), true);
    });
    await t.test("expired paid listings are removed after grace while user data and free listings survive", async () => {
      const user = await customer();
      const item = await postListing(user.cookie);
      const free = await postListing(user.cookie, categoryIds.free);
      const id = item.data.id;
      await request(`/api/admin/items/${id}/authorize`, admin.cookie, receipt);
      await request("/api/favorites", user.cookie, { itemId: id });
      await pg.query("UPDATE items SET status = 'draft', publication_expires_at = now() - interval '8 days' WHERE id = $1", [id]);
      assert.equal((await request(`/api/items/${id}/manage`, user.cookie)).status, 404);
      assert.equal((await request(`/api/admin/items/${id}/authorize`, admin.cookie, receipt)).status, 400);
      await pg.query("SELECT * FROM purge_expired_publications()");
      assert.equal((await pg.query("SELECT id FROM items WHERE id = $1", [id])).rows.length, 0);
      assert.equal((await pg.query("SELECT id FROM item_images WHERE item_id = $1", [id])).rows.length, 0);
      assert.equal((await pg.query("SELECT id FROM favorites WHERE item_id = $1", [id])).rows.length, 0);
      assert.equal((await request(`/api/items/${free.data.id}`)).status, 200);
      assert.equal((await request("/api/auth/me", user.cookie)).status, 200);
      const history = (await request(`/api/admin/users/${user.data.user.id}`, admin.cookie)).data.history;
      assert.ok(history.some((entry: { action: string }) => entry.action === "publication.purge"));
    });
  } finally {
    await new Promise<void>((done, reject) => server.close(error => error ? reject(error) : done()));
    await pg.close();
  }
});
