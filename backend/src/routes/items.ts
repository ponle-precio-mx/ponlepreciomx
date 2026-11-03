import { Router } from "express";
import { itemFiltersSchema, createItemSchema, updateItemSchema } from "../../lib/validators.js";
import { getItems, createItem, getItemById, getMyItems, getItemForManagement, updateItem, deleteItem } from "../../services/item.service.js";
import { z } from "zod";
import { requireAuth, getCurrentUser } from "../../lib/auth.js";
import type { AuthRequest } from "../../lib/auth.js";

export const itemsRouter = Router();

function getParam(value: string | string[] | undefined): string | null {
  return typeof value === "string" ? value : null;
}

// GET /api/items
itemsRouter.get("/", async (req, res) => {
  try {
    const filters = itemFiltersSchema.parse(req.query);
    const result = await getItems(filters);
    res.json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to get items";
    res.status(400).json({ error: msg });
  }
});

// POST /api/items
itemsRouter.post("/", requireAuth, async (req, res) => {
  try {
    const data = createItemSchema.parse(req.body);
    const user = (req as AuthRequest).user;
    const item = await createItem(user.id, data);
    res.status(201).json(item);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to create listing";
    res.status(400).json({ error: msg });
  }
});

// GET /api/items/mine and /api/items/:id/manage (owner only)
// Owner routes must precede the public :id route (notably the literal /mine).
itemsRouter.get("/mine", requireAuth, async (req, res) => {
  res.set("Cache-Control", "no-store");
  const listings = await getMyItems((req as AuthRequest).user.id);
  res.json({ items: listings });
});

itemsRouter.get("/:id/manage", requireAuth, async (req, res) => {
  res.set("Cache-Control", "no-store");
  const parsed = z.string().uuid().safeParse(getParam(req.params.id));
  if (!parsed.success) { res.status(400).json({ error: "Invalid item id" }); return; }
  try {
    const item = await getItemForManagement((req as AuthRequest).user.id, parsed.data);
    res.json(item);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Server error";
    if (message === "Forbidden") { res.status(403).json({ error: "Forbidden" }); return; }
    if (message === "Item not found") { res.status(404).json({ error: "Not found" }); return; }
    res.status(500).json({ error: "Server error" });
  }
});

// GET /api/items/:id (public, active listings only)
itemsRouter.get("/:id", async (req, res) => {
  try {
    const id = getParam(req.params.id);
    if (!id) { res.status(400).json({ error: "Invalid item id" }); return; }
    const user = await getCurrentUser(req);
    const item = await getItemById(id, user?.id ?? null);
    if (!item) { res.status(404).json({ error: "Not found" }); return; }
    res.json(item);
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
});

// PATCH /api/items/:id
itemsRouter.patch("/:id", requireAuth, async (req, res) => {
  try {
    const id = getParam(req.params.id);
    if (!id) { res.status(400).json({ error: "Invalid item id" }); return; }
    const user = (req as AuthRequest).user;
    const data = updateItemSchema.parse(req.body);
    const item = await updateItem(user.id, id, data);
    res.json(item);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Update failed";
    const status = msg === "Forbidden" ? 403 : msg === "Item not found" ? 404 : 400;
    res.status(status).json({ error: msg });
  }
});

// DELETE /api/items/:id
itemsRouter.delete("/:id", requireAuth, async (req, res) => {
  try {
    const id = getParam(req.params.id);
    if (!id) { res.status(400).json({ error: "Invalid item id" }); return; }
    const user = (req as AuthRequest).user;
    await deleteItem(user.id, id);
    res.json({ success: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Delete failed";
    const status = msg === "Forbidden" ? 403 : 400;
    res.status(status).json({ error: msg });
  }
});
