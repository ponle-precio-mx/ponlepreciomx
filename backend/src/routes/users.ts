import { Router } from "express";
import { getUserById } from "../../services/user.service.js";

export const usersRouter = Router();

// GET /api/users/:id
usersRouter.get("/:id", async (req, res) => {
  const user = await getUserById(req.params.id);
  if (!user) { res.status(404).json({ error: "Not found" }); return; }
  res.json(user);
});
