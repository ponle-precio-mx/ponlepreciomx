import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { and, eq, gt, ilike, isNull, sql } from "drizzle-orm";
import { db } from "../db/index.js";
import { userVerificationTokens, users } from "../db/schema.js";
import { sendEmail } from "./email.service.js";

const RESET_TOKEN_TTL_MS = 1000 * 60 * 30;
const RESET_RESEND_COOLDOWN_MS = 1000 * 60 * 5;

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function hashToken(token: string) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function getFrontendUrl() {
  return process.env.FRONTEND_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
}

function buildPasswordResetEmail(name: string, resetUrl: string) {
  const safeName = escapeHtml(name);
  const safeUrl = escapeHtml(resetUrl);

  return `
    <div style="font-family: Arial, sans-serif; line-height: 1.5; color: #1a1a1a;">
      <h1 style="font-size: 20px;">Recupera tu contrasena</h1>
      <p>Hola ${safeName},</p>
      <p>Recibimos una solicitud para cambiar la contrasena de tu cuenta de ProNSer.</p>
      <p>
        <a href="${safeUrl}" style="display: inline-block; padding: 10px 16px; background: #82ac18; color: #ffffff; border-radius: 999px; text-decoration: none; font-weight: 700;">
          Crear nueva contrasena
        </a>
      </p>
      <p>Este enlace expira en 30 minutos y solo puede utilizarse una vez.</p>
      <p>Si no solicitaste este cambio, puedes ignorar este correo.</p>
    </div>
  `;
}

export async function requestPasswordReset(email: string) {
  if (!process.env.RESEND_API_KEY || !process.env.RESEND_FROM_EMAIL) {
    throw new Error("El servicio de correo no esta configurado.");
  }

  const user = await db.query.users.findFirst({
    where: and(ilike(users.email, email), eq(users.isActive, true)),
    columns: { id: true, name: true, email: true },
  });

  // Keep the response identical when the address does not belong to an account.
  if (!user) return;

  const recentToken = await db.query.userVerificationTokens.findFirst({
    where: and(
      eq(userVerificationTokens.userId, user.id),
      eq(userVerificationTokens.type, "password_reset"),
      isNull(userVerificationTokens.consumedAt),
      gt(userVerificationTokens.createdAt, new Date(Date.now() - RESET_RESEND_COOLDOWN_MS)),
    ),
    columns: { id: true },
  });

  if (recentToken) return;

  const token = crypto.randomBytes(32).toString("base64url");
  const [createdToken] = await db.insert(userVerificationTokens).values({
    userId: user.id,
    type: "password_reset",
    target: user.email,
    tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MS),
  }).returning({ id: userVerificationTokens.id });

  const resetUrl = `${getFrontendUrl().replace(/\/$/, "")}/auth/reset-password?token=${encodeURIComponent(token)}`;

  try {
    await sendEmail({
      to: user.email,
      subject: "Recupera tu contrasena de ProNSer",
      html: buildPasswordResetEmail(user.name, resetUrl),
    });
  } catch (error) {
    await db.update(userVerificationTokens)
      .set({ consumedAt: new Date() })
      .where(eq(userVerificationTokens.id, createdToken.id));
    throw error;
  }
}

export async function resetPassword(token: string, password: string) {
  const resetToken = await db.query.userVerificationTokens.findFirst({
    where: and(
      eq(userVerificationTokens.type, "password_reset"),
      eq(userVerificationTokens.tokenHash, hashToken(token)),
      isNull(userVerificationTokens.consumedAt),
      gt(userVerificationTokens.expiresAt, new Date()),
    ),
  });

  if (!resetToken) throw new Error("El enlace no es valido o ya expiro.");

  const passwordHash = await bcrypt.hash(password, 12);
  const consumedAt = new Date();

  const [claimedToken] = await db.update(userVerificationTokens)
    .set({ consumedAt })
    .where(and(
      eq(userVerificationTokens.id, resetToken.id),
      isNull(userVerificationTokens.consumedAt),
      gt(userVerificationTokens.expiresAt, consumedAt),
    ))
    .returning({ id: userVerificationTokens.id });

  if (!claimedToken) throw new Error("El enlace no es valido o ya expiro.");

  const [updatedUser] = await db.update(users)
    .set({ passwordHash, sessionVersion: sql`${users.sessionVersion} + 1`, updatedAt: consumedAt })
    .where(and(
      eq(users.id, resetToken.userId),
      eq(users.email, resetToken.target),
      eq(users.isActive, true),
    ))
    .returning({ id: users.id });

  if (!updatedUser) throw new Error("La cuenta ya no esta disponible.");

  await db.update(userVerificationTokens)
    .set({ consumedAt })
    .where(and(
      eq(userVerificationTokens.userId, resetToken.userId),
      eq(userVerificationTokens.type, "password_reset"),
      isNull(userVerificationTokens.consumedAt),
    ));
}
