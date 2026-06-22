import { Router } from "express";
import { loginSchema, registerSchema } from "../../lib/validators.js";
import { getSessionUserById, loginUser, registerUser } from "../../services/user.service.js";
import { signToken, setAuthCookie, clearAuthCookie, verifyToken } from "../../lib/auth.js";

export const authRouter = Router();

// POST /api/auth/register
authRouter.post("/register", async (req, res) => {
  try {
    const data = registerSchema.parse(req.body);
    const user = await registerUser(data);
    const token = await signToken({ id: user.id, email: user.email, role: user.role });
    setAuthCookie(res, token);
    res.status(201).json({ user: { id: user.id, name: user.name, email: user.email } });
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
    const token = await signToken({ id: user.id, email: user.email, role: user.role });
    setAuthCookie(res, token);
    res.json({ user: { id: user.id, name: user.name, email: user.email } });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Login failed";
    res.status(401).json({ error: msg });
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
    const payload = await verifyToken(token);
    if (!payload) { res.status(401).json({ error: "Invalid session" }); return; }
    const user = await getSessionUserById(payload.id);
    if (!user) { res.status(401).json({ error: "Invalid session" }); return; }
    res.json({ user });
  } catch {
    res.status(401).json({ error: "Invalid session" });
  }
});
