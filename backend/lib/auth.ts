import { SignJWT, jwtVerify } from "jose";
import type { Request, Response, NextFunction } from "express";

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET!);
const COOKIE_NAME = "marketplace_token";
const EXPIRES_IN = "7d";

export interface JWTPayload {
  id: string;
  email: string;
  role: "user" | "admin";
  sessionVersion: number;
}

export async function signToken(payload: JWTPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(EXPIRES_IN)
    .sign(JWT_SECRET);
}

export async function verifyToken(token: string): Promise<JWTPayload | null> {
  try {
    const { payload } = await jwtVerify(token, JWT_SECRET);
    // Legacy cookies belong to version zero and are revoked by the first reset.
    const sessionVersion = payload.sessionVersion === undefined ? 0 : payload.sessionVersion;
    if (typeof payload.id !== "string" || typeof payload.email !== "string"
      || (payload.role !== "user" && payload.role !== "admin")
      || typeof sessionVersion !== "number" || !Number.isSafeInteger(sessionVersion) || sessionVersion < 0) return null;
    return { id: payload.id, email: payload.email, role: payload.role, sessionVersion };
  } catch {
    return null;
  }
}

export function setAuthCookie(res: Response, token: string) {
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 7 * 1000, // 7 days in ms (express uses ms)
    path: "/",
  });
}

export function clearAuthCookie(res: Response) {
  res.clearCookie(COOKIE_NAME, { path: "/" });
}

export function getTokenFromRequest(req: Request): string | null {
  return req.cookies?.[COOKIE_NAME] ?? null;
}

export async function getCurrentUser(req: Request): Promise<JWTPayload | null> {
  const token = getTokenFromRequest(req);
  if (!token) return null;
  const payload = await verifyToken(token);
  if (!payload) return null;
  // Keep signing/verification helpers independent of database initialization.
  const { validateSession } = await import("../services/session.service.js");
  return validateSession(payload);
}

// ── Express auth middleware ────────────────────────────────────────────────────

export interface AuthRequest extends Request {
  user: JWTPayload;
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const user = await getCurrentUser(req);
  if (!user) {
    clearAuthCookie(res);
    res.status(401).json({ error: "No autorizado" });
    return;
  }
  (req as AuthRequest).user = user;
  next();
}
