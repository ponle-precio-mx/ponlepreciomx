import { Router } from "express";
import { itemFiltersSchema, createItemSchema, updateItemSchema } from "../../lib/validators.js";
import { getItems, createItem, getItemById, updateItem, deleteItem } from "../../services/item.service.js";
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

// GET /api/items/:id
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
    const status = msg === "Forbidden" ? 403 : 400;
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
