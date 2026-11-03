import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import test from "node:test";
import "dotenv/config";
import { eq } from "drizzle-orm";
import { DeleteObjectCommand } from "@aws-sdk/client-s3";
import { db } from "../../db/index.js";
import { users } from "../../db/schema.js";
import { r2 } from "../../lib/r2.js";
import { updateItem } from "../../services/item.service.js";
import type { UpdateItemInput } from "../../lib/validators.js";

const api = process.env.TEST_API_URL ?? "http://localhost:4000";
const frontend = process.env.TEST_FRONTEND_URL ?? "http://localhost:3000";
for (const target of [api, frontend]) {
  if (!["localhost", "127.0.0.1", "[::1]"].includes(new URL(target).hostname)) throw new Error("Integration tests require local app servers.");
}

async function request(path: string, cookie?: string, body?: unknown, method = body === undefined ? "GET" : "POST") {
  const response = await fetch(`${api}${path}`, {
    method, headers: { ...(cookie ? { Cookie: cookie } : {}), ...(body === undefined ? {} : { "Content-Type": "application/json" }) },
    body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(20000),
  });
  const text = await response.text();
  let data; try { data = JSON.parse(text); } catch { data = null; }
  return { status: response.status, data, cookie: response.headers.get("set-cookie")?.split(";")[0], headers: response.headers };
}

async function page(path: string, cookie?: string) {
  const response = await fetch(`${frontend}${path}`, { headers: cookie ? { Cookie: cookie } : {}, redirect: "manual", signal: AbortSignal.timeout(45000) });
  const html = await response.text();
  return { status: response.status, html, location: response.headers.get("location"), main: html.match(/<main[^>]*>([\s\S]*?)<\/main>/)?.[1] ?? "" };
}

test("owner editor preserves fields/photos, handles all states, rejects other accounts, and deletes safely", async () => {
  const accountIds: string[] = [];
  const uploadKeys: string[] = [];
  try {
    const accounts = [];
    for (let i = 0; i < 2; i++) {
      const registered = await request("/api/auth/register", undefined, { name: "Listing editor regression", email: `editor-${randomUUID()}@example.invalid`, password: randomBytes(24).toString("base64url") });
      if (registered.data?.user?.id) accountIds.push(registered.data.user.id);
      assert.equal(registered.status, 201);
      accounts.push(registered);
    }
    const [owner, outsider] = accounts;
    const categoryRows = (await request("/api/categories")).data as { id: string; hasLimit: boolean }[];
    const normal = categoryRows.filter(category => !category.hasLimit);
    const limited = categoryRows.find(category => category.hasLimit);
    assert.ok(normal.length >= 2 && limited);
    const upload = await fetch(`${api}/api/uploads`, { method: "POST", headers: { Cookie: owner.cookie!, "Content-Type": "image/png" }, body: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jWZkAAAAASUVORK5CYII=", "base64"), signal: AbortSignal.timeout(20000) });
    const image = await upload.json();
    if (image.key) uploadKeys.push(image.key);
    assert.equal(upload.status, 200);
    const urls = [image.publicUrl, image.publicUrl + "?photo=second"];
    const title = `Editor ${randomUUID()}`;
    const created = await request("/api/items", owner.cookie, { categoryId: normal[0].id, title, description: "Prefilled description", price: 123.45, priceType: "negotiable", condition: "like_new", location: "Verification location", imageUrls: urls });
    assert.equal(created.status, 201);
    const id = created.data.id;
    const editPath = `/listings/${id}/edit`;
    const managePath = `/api/items/${id}/manage`;
    const read = () => request(managePath, owner.cookie);
    const patch = (body: unknown) => request(`/api/items/${id}`, owner.cookie, body, "PATCH");

    assert.equal((await request("/api/items/mine")).status, 401);
    assert.equal((await request(managePath)).status, 401);
    assert.equal((await request(managePath, outsider.cookie)).status, 403);
    assert.equal((await request("/api/items/not-a-uuid/manage", owner.cookie)).status, 400);
    assert.equal((await request(`/api/items/${randomUUID()}/manage`, owner.cookie)).status, 404);
    assert.equal((await request("/api/items/mine", outsider.cookie)).data.items.length, 0);
    const loaded = await read();
    assert.equal(loaded.headers.get("cache-control"), "no-store");
    assert.equal(loaded.data.views, 0);
    assert.deepEqual(loaded.data.images.map((image: { url: string }) => image.url), urls);
    const rendered = await page(editPath, owner.cookie);
    assert.equal(rendered.status, 200);
    for (const content of [title, "Prefilled description", "123.45", "Verification location", 'id="edit-listing-form"']) {
      assert.ok(rendered.main.includes(content), `Missing prefilled editor content: ${content}`);
    }
    assert.ok(rendered.main.includes('value="negotiable" selected=""'));
    assert.ok(rendered.main.includes('value="like_new" selected=""'));
    assert.ok(rendered.main.includes(image.publicUrl));
    assert.equal((await read()).data.views, 0);
    assert.ok((await page(`/?q=${encodeURIComponent(title)}`)).main.includes(`id="listing-${id}"`));
    const guest = await page(editPath);
    assert.equal(guest.status, 307);
    assert.equal(guest.location, "/auth/login");
    assert.equal(guest.html.includes(title), false);
    const wrongOwner = await page(editPath, outsider.cookie);
    assert.equal(wrongOwner.status, 404);
    assert.equal(wrongOwner.html.includes(title), false);
    assert.equal((await page("/listings/manage")).status, 307);

    assert.equal((await request(`/api/items/${id}`, outsider.cookie, { title: "Unauthorized change" }, "PATCH")).status, 403);
    assert.equal((await request(`/api/items/${id}`, outsider.cookie, undefined, "DELETE")).status, 403);
    assert.equal((await patch({ title: title + " edited", description: "Updated description", categoryId: normal[1].id, price: 200, location: "Updated location" })).status, 200);
    const saved = await read();
    assert.equal(saved.data.categoryId, normal[1].id);
    assert.equal(saved.data.title, title + " edited");
    assert.deepEqual(saved.data.images.map((image: { url: string }) => image.url), urls);
    // Deliberately cause a storage rejection after the field update and photo
    // deletion to prove the HTTP batch rolls the entire save back.
    await assert.rejects(updateItem(owner.data.user.id, id, {
      title: "Must roll back", imageUrls: [null],
    } as unknown as UpdateItemInput));
    assert.equal((await read()).data.title, title + " edited");
    assert.deepEqual((await read()).data.images.map((image: { url: string }) => image.url), urls);
    assert.equal((await patch({ imageUrls: [urls[1], urls[0]], status: "sold" })).status, 200);
    assert.deepEqual((await read()).data.images.map((image: { url: string }) => image.url), [urls[1], urls[0]]);
    assert.equal((await request(`/api/items/${id}`)).status, 404);
    assert.equal((await page(`/?q=${encodeURIComponent(title)}`)).main.includes(`id="listing-${id}"`), false);
    const soldPage = await page(editPath, owner.cookie);
    assert.equal(soldPage.status, 200);
    assert.ok(soldPage.main.includes('value="sold" selected=""'));
    const mine = await request("/api/items/mine", owner.cookie);
    assert.equal(mine.headers.get("cache-control"), "no-store");
    assert.equal(mine.data.items.find((item: { id: string }) => item.id === id).status, "sold");
    const management = await page("/listings/manage", owner.cookie);
    assert.equal(management.status, 200);
    assert.ok(management.main.includes("Vendido") && management.main.includes(editPath));
    assert.equal((await page("/listings/manage", outsider.cookie)).html.includes(title), false);

    assert.equal((await patch({ status: "draft" })).status, 200);
    assert.equal((await read()).data.status, "draft");
    assert.equal((await page(editPath, owner.cookie)).status, 200);
    assert.equal((await patch({ status: "active", imageUrls: urls })).status, 200);
    assert.equal((await request(`/api/items/${id}`)).status, 200);
    assert.ok((await page(`/?q=${encodeURIComponent(title)}`)).main.includes(`id="listing-${id}"`));
    assert.equal((await patch({ title: "Must not persist", imageUrls: [] })).status, 400);
    assert.equal((await read()).data.title, title + " edited");
    assert.deepEqual((await read()).data.images.map((image: { url: string }) => image.url), urls);

    const occupying = await request("/api/items", owner.cookie, { categoryId: limited.id, title: "Occupied limited slot", price: 1, condition: "good", imageUrls: [urls[0]] });
    assert.equal(occupying.status, 201);
    assert.equal((await patch({ categoryId: limited.id, imageUrls: [urls[1]], title: "Must not persist" })).status, 400);
    assert.equal((await read()).data.title, title + " edited");
    assert.deepEqual((await read()).data.images.map((image: { url: string }) => image.url), urls);
    assert.equal((await patch({ status: "sold", categoryId: limited.id, imageUrls: urls })).status, 200);
    assert.equal((await patch({ status: "active", imageUrls: [urls[1]] })).status, 400);
    assert.equal((await read()).data.status, "sold");
    assert.deepEqual((await read()).data.images.map((image: { url: string }) => image.url), urls);

    assert.equal((await request(`/api/items/${id}`, owner.cookie, undefined, "DELETE")).status, 200);
    assert.equal((await read()).status, 404);
    assert.equal((await request("/api/items/mine", owner.cookie)).data.items.some((item: { id: string }) => item.id === id), false);
    assert.equal((await page(editPath, owner.cookie)).status, 404);
    assert.equal((await patch({ status: "active" })).status, 404);
    assert.equal((await request(`/api/items/${id}`)).status, 404);
    assert.equal((await page(`/?q=${encodeURIComponent(title)}`)).main.includes(`id="listing-${id}"`), false);
  } finally {
    // allSettled ensures one cleanup failure cannot strand the other fixtures.
    const cleanup = await Promise.allSettled([
      ...accountIds.map(id => db.delete(users).where(eq(users.id, id))),
      ...uploadKeys.map(key => r2.send(new DeleteObjectCommand({ Bucket: process.env.R2_BUCKET_NAME!, Key: key }))),
    ]);
    assert.equal(cleanup.filter(result => result.status === "rejected").length, 0, "Temporary editor fixtures could not all be cleaned up");
  }
});
