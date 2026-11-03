import type { Request, Response, NextFunction } from "express";
import { getCurrentUser, clearAuthCookie, type AuthRequest } from "./auth.js";

// Reuses the database-backed session check: a stale JWT cannot retain admin rights.
export async function requireAdmin(req: Request, res: Response, next: NextFunction) {
  res.set("Cache-Control", "no-store");
  const user = await getCurrentUser(req);
  if (!user) {
    clearAuthCookie(res);
    res.status(401).json({ error: "Inicia sesión para continuar." });
    return;
  }
  if (user.role !== "admin") {
    res.status(403).json({ error: "Acceso exclusivo del equipo administrativo." });
    return;
  }
  if (!["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    const origin = req.get("Origin");
    const allowed = process.env.FRONTEND_URL ?? "http://localhost:3000";
    if ((origin && origin !== new URL(allowed).origin) || req.get("Sec-Fetch-Site") === "cross-site") {
      res.status(403).json({ error: "Origen de solicitud no permitido." });
      return;
    }
    if (!req.is("application/json")) {
      res.status(415).json({ error: "Se requiere una solicitud JSON." });
      return;
    }
  }
  (req as AuthRequest).user = user;
  next();
}
