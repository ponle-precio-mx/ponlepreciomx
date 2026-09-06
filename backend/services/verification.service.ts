import crypto from "node:crypto";
import { and, eq, gt, isNull } from "drizzle-orm";
import { db } from "../db/index.js";
import { userVerificationTokens, users } from "../db/schema.js";
import { sendEmail } from "./email.service.js";

const EMAIL_TOKEN_TTL_MS = 1000 * 60 * 60;
const EMAIL_RESEND_COOLDOWN_MS = 1000 * 60 * 5;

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

function buildVerificationEmail(name: string, verificationUrl: string) {
  const safeName = escapeHtml(name);
  const safeUrl = escapeHtml(verificationUrl);
  return `
    <div style="font-family: Arial, sans-serif; line-height: 1.5; color: #1a1a1a;">
      <h1 style="font-size: 20px;">Verifica tu correo</h1>
      <p>Hola ${safeName},</p>
      <p>Confirma este correo para mostrar una insignia de correo verificado en tu perfil.</p>
      <p>
        <a href="${safeUrl}" style="display: inline-block; padding: 10px 16px; background: #82ac18; color: #ffffff; border-radius: 999px; text-decoration: none; font-weight: 700;">
          Verificar correo
        </a>
      </p>
      <p>Este enlace expira en 1 hora.</p>
      <p>Si no solicitaste esta verificacion, puedes ignorar este correo.</p>
    </div>
  `;
}

export async function startEmailVerification(userId: string) {
  const user = await db.query.users.findFirst({
    where: eq(users.id, userId),
    columns: { id: true, name: true, email: true, emailVerifiedAt: true, isActive: true },
  });

  if (!user?.isActive) throw new Error("User not found");
  if (user.emailVerifiedAt) return { alreadyVerified: true };

  const recentToken = await db.query.userVerificationTokens.findFirst({
    where: and(
      eq(userVerificationTokens.userId, user.id),
      eq(userVerificationTokens.type, "email"),
      isNull(userVerificationTokens.consumedAt),
      gt(userVerificationTokens.createdAt, new Date(Date.now() - EMAIL_RESEND_COOLDOWN_MS)),
    ),
  });

  if (recentToken) {
    throw new Error("Espera unos minutos antes de solicitar otro correo.");
  }

  const token = crypto.randomBytes(32).toString("base64url");
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + EMAIL_TOKEN_TTL_MS);

  await db.insert(userVerificationTokens).values({
    userId: user.id,
    type: "email",
    target: user.email,
    tokenHash,
    expiresAt,
  });

  const verificationUrl = `${getFrontendUrl().replace(/\/$/, "")}/auth/verify-email?token=${encodeURIComponent(token)}`;
  await sendEmail({
    to: user.email,
    subject: "Verifica tu correo en ProNSer",
    html: buildVerificationEmail(user.name, verificationUrl),
  });

  return { alreadyVerified: false };
}

export async function confirmEmailVerification(token: string) {
  const tokenHash = hashToken(token);
  const verification = await db.query.userVerificationTokens.findFirst({
    where: and(
      eq(userVerificationTokens.type, "email"),
      eq(userVerificationTokens.tokenHash, tokenHash),
      isNull(userVerificationTokens.consumedAt),
      gt(userVerificationTokens.expiresAt, new Date()),
    ),
  });

  if (!verification) throw new Error("Verification link is invalid or expired");
  const consumedAt = new Date();

  const [claimedToken] = await db.update(userVerificationTokens)
    .set({ consumedAt })
    .where(and(
      eq(userVerificationTokens.id, verification.id),
      isNull(userVerificationTokens.consumedAt),
      gt(userVerificationTokens.expiresAt, consumedAt),
    ))
    .returning({ id: userVerificationTokens.id });

  if (!claimedToken) throw new Error("Verification link is invalid or expired");

  const [updatedUser] = await db.update(users)
    .set({ emailVerifiedAt: consumedAt, updatedAt: consumedAt })
    .where(and(eq(users.id, verification.userId), eq(users.email, verification.target)))
    .returning({ id: users.id });

  if (!updatedUser) throw new Error("Verification target no longer matches this account");
}
