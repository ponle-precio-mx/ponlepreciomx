import { Router } from "express";
import { forgotPasswordSchema, loginSchema, registerSchema, resetPasswordSchema } from "../../lib/validators.js";
import { getSessionUserById, loginUser, registerUser } from "../../services/user.service.js";
import { requestPasswordReset, resetPassword } from "../../services/password-reset.service.js";
import { signToken, setAuthCookie, clearAuthCookie, getCurrentUser } from "../../lib/auth.js";

export const authRouter = Router();

// POST /api/auth/register
authRouter.post("/register", async (req, res) => {
  try {
    const data = registerSchema.parse(req.body);
    const user = await registerUser(data);
    const token = await signToken({ id: user.id, email: user.email, role: user.role, sessionVersion: user.sessionVersion });
    setAuthCookie(res, token);
    res.status(201).json({ user: { id: user.id, name: user.name, email: user.email, role: user.role } });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Registration failed";
    res.status(400).json({ error: msg });
  }
});

// POST /api/auth/login
authRouter.post("/login", async (req, res) => {
  try {
    const { email, password } = loginSchema.parse(req.body);
    const user = await loginUser(email, password);
    const token = await signToken({ id: user.id, email: user.email, role: user.role, sessionVersion: user.sessionVersion });
    setAuthCookie(res, token);
    res.json({ user: { id: user.id, name: user.name, email: user.email, role: user.role } });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Login failed";
    res.status(401).json({ error: msg });
  }
});

// POST /api/auth/forgot-password
authRouter.post("/forgot-password", async (req, res) => {
  const parsed = forgotPasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Ingresa un correo valido." });
    return;
  }

  const message = "Si existe una cuenta con ese correo, recibiras un enlace para cambiar tu contrasena.";
  try {
    await requestPasswordReset(parsed.data.email);
    res.json({ message });
  } catch (err) {
    console.error("Password reset email failed", err);
    res.json({ message });
  }
});

// POST /api/auth/reset-password
authRouter.post("/reset-password", async (req, res) => {
  const parsed = resetPasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "El enlace o la nueva contrasena no son validos." });
    return;
  }

  try {
    await resetPassword(parsed.data.token, parsed.data.password);
    clearAuthCookie(res);
    res.json({ message: "Tu contrasena fue actualizada. Ya puedes iniciar sesion." });
  } catch (err) {
    const message = err instanceof Error ? err.message : "No se pudo cambiar la contrasena.";
    res.status(400).json({ error: message });
  }
});

// POST /api/auth/logout
authRouter.post("/logout", (_req, res) => {
  clearAuthCookie(res);
  res.json({ success: true });
});

// GET /api/auth/me
authRouter.get("/me", async (req, res) => {
  const token = req.cookies?.marketplace_token;
  if (!token) { res.status(401).json({ error: "Not authenticated" }); return; }
  try {
    const payload = await getCurrentUser(req);
    if (!payload) { clearAuthCookie(res); res.status(401).json({ error: "Invalid session" }); return; }
    const user = await getSessionUserById(payload.id);
    if (!user) { res.status(401).json({ error: "Invalid session" }); return; }
    res.json({ user });
  } catch {
    res.status(401).json({ error: "Invalid session" });
  }
});
