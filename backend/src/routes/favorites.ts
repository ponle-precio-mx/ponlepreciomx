import { Router } from "express";
import { addFavorite, removeFavorite, getFavorites } from "../../services/favorite.service.js";
import { requireAuth } from "../../lib/auth.js";
import type { AuthRequest } from "../../lib/auth.js";
import { z } from "zod";

export const favoritesRouter = Router();
const favoriteBodySchema = z.object({ itemId: z.string().uuid() });

// All favorites routes require auth
favoritesRouter.use(requireAuth);

// GET /api/favorites
favoritesRouter.get("/", async (req, res) => {
  const user = (req as AuthRequest).user;
  const favs = await getFavorites(user.id);
  res.json(favs);
});

// POST /api/favorites
favoritesRouter.post("/", async (req, res) => {
  try {
    const user = (req as AuthRequest).user;
    const { itemId } = favoriteBodySchema.parse(req.body);
    await addFavorite(user.id, itemId);
    res.status(201).json({ success: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to save favorite";
    res.status(400).json({ error: msg });
  }
});

// DELETE /api/favorites
favoritesRouter.delete("/", async (req, res) => {
  try {
    const user = (req as AuthRequest).user;
    const { itemId } = favoriteBodySchema.parse(req.body);
    await removeFavorite(user.id, itemId);
    res.json({ success: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to remove favorite";
    res.status(400).json({ error: msg });
  }
});
