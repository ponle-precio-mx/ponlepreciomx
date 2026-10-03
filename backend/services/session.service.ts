import { eq } from "drizzle-orm";
import { db } from "../db/index.js";
import { users } from "../db/schema.js";
import type { JWTPayload } from "../lib/auth.js";

export async function validateSession(payload: JWTPayload): Promise<JWTPayload | null> {
  const user = await db.query.users.findFirst({
    where: eq(users.id, payload.id),
    columns: { id: true, email: true, role: true, sessionVersion: true, isActive: true },
  });
  if (!user?.isActive || user.sessionVersion !== payload.sessionVersion) return null;
  return { id: user.id, email: user.email, role: user.role, sessionVersion: user.sessionVersion };
}
