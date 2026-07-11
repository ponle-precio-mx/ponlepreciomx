import { Router } from "express";
import { emailVerificationConfirmSchema } from "../../lib/validators.js";
import { requireAuth, type AuthRequest } from "../../lib/auth.js";
import { followUser, getUserById, isFollowingUser, unfollowUser } from "../../services/user.service.js";
import { confirmEmailVerification, startEmailVerification } from "../../services/verification.service.js";

export const usersRouter = Router();

function routeParam(value: string | string[]) {
  return Array.isArray(value) ? value[0] : value;
}

// POST /api/users/me/email-verification/start
usersRouter.post("/me/email-verification/start", requireAuth, async (req, res) => {
  try {
    const result = await startEmailVerification((req as AuthRequest).user.id);
    res.json({
      success: true,
      alreadyVerified: result.alreadyVerified,
      message: result.alreadyVerified
        ? "El correo ya esta verificado."
        : "Te enviamos un enlace de verificacion.",
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "No se pudo iniciar la verificacion";
    res.status(400).json({ error: msg });
  }
});

// POST /api/users/email-verification/confirm
usersRouter.post("/email-verification/confirm", async (req, res) => {
  try {
    const { token } = emailVerificationConfirmSchema.parse(req.body);
    await confirmEmailVerification(token);
    res.json({ success: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "No se pudo verificar el correo";
    res.status(400).json({ error: msg });
  }
});

// GET /api/users/:id/follow-status
usersRouter.get("/:id/follow-status", requireAuth, async (req, res) => {
  try {
    const following = await isFollowingUser((req as AuthRequest).user.id, routeParam(req.params.id));
    res.json({ following });
  } catch {
    res.status(400).json({ error: "No se pudo consultar el seguimiento" });
  }
});

// POST /api/users/:id/follow
usersRouter.post("/:id/follow", requireAuth, async (req, res) => {
  try {
    await followUser((req as AuthRequest).user.id, routeParam(req.params.id));
    res.json({ success: true, following: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "No se pudo seguir al usuario";
    res.status(400).json({ error: msg });
  }
});

// DELETE /api/users/:id/follow
usersRouter.delete("/:id/follow", requireAuth, async (req, res) => {
  try {
    await unfollowUser((req as AuthRequest).user.id, routeParam(req.params.id));
    res.json({ success: true, following: false });
  } catch {
    res.status(400).json({ error: "No se pudo dejar de seguir al usuario" });
  }
});

// GET /api/users/:id
usersRouter.get("/:id", async (req, res) => {
  const user = await getUserById(req.params.id);
  if (!user) { res.status(404).json({ error: "Not found" }); return; }
  res.json(user);
});
