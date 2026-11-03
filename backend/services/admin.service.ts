import { randomBytes, randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import { and, desc, eq, ilike, ne, or, sql } from "drizzle-orm";
import { db } from "../db/index.js";
import { adminAuditLogs, users, items, categories, categoryAccesses, serviceProfiles, servicePublications } from "../db/schema.js";
import { requestPasswordReset } from "./password-reset.service.js";
import type { z } from "zod";
import type { adminCreateUserSchema } from "../lib/adminValidators.js";
import type { adminItemApprovalSchema, adminCategoryAccessSchema, adminServiceProfileSchema } from "../lib/adminValidators.js";
import { publicationPhase, requiresApproval } from "../lib/publicationPolicy.js";
import { retainedItem } from "../lib/publicationQueries.js";
import { rethrowListingWriteError } from "../lib/listingErrors.js";

export const adminUserColumns = { id: true, name: true, email: true, phone: true, role: true, isActive: true, emailVerifiedAt: true, createdAt: true } as const;

export async function listAdminUsers(q: string) {
  // Escape wildcard characters: administrators search literal names/emails.
  const search = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
  return db.query.users.findMany({
    columns: adminUserColumns,
    where: q ? or(ilike(users.email, search), ilike(users.name, search)) : undefined,
    orderBy: [desc(users.createdAt), desc(users.id)], limit: 30,
  });
}

export async function requireActiveCustomer(userId: string) {
  const user = await db.query.users.findFirst({ where: eq(users.id, userId), columns: adminUserColumns });
  if (!user) throw new Error("Usuario no encontrado.");
  if (!user.isActive) throw new Error("La cuenta está inactiva. No se puede otorgar ni activar un acceso.");
  return user;
}

export async function createAdminUser(actorId: string, input: z.infer<typeof adminCreateUserSchema>) {
  const existing = await db.query.users.findFirst({ where: eq(sql`lower(${users.email})`, input.email), columns: { id: true } });
  if (existing) throw new Error("Ya existe una cuenta con ese correo. Búscala para asignarle el acceso.");
  // Nobody receives or knows this random password. The user chooses their own
  // through the existing single-use, expiring password setup link.
  const passwordHash = await bcrypt.hash(randomBytes(48).toString("base64url"), 12);
  const id = randomUUID();
  await db.batch([
    db.insert(users).values({ id, ...input, passwordHash, role: "user" }),
    db.insert(adminAuditLogs).values({ actorId, targetUserId: id, action: "user.create", details: { name: input.name } }),
  ]);
  return db.query.users.findFirst({ where: eq(users.id, id), columns: adminUserColumns });
}

export async function sendAdminSetupLink(actorId: string, userId: string) {
  const user = await requireActiveCustomer(userId);
  await requestPasswordReset(user.email);
  await db.insert(adminAuditLogs).values({ actorId, targetUserId: userId, action: "user.password_link", details: {} });
}

export async function listAdminAudit(userId: string) {
  return db.select({ id: adminAuditLogs.id, action: adminAuditLogs.action, details: adminAuditLogs.details, createdAt: adminAuditLogs.createdAt, actorName: users.name })
    .from(adminAuditLogs).leftJoin(users, eq(users.id, adminAuditLogs.actorId))
    .where(eq(adminAuditLogs.targetUserId, userId)).orderBy(desc(adminAuditLogs.createdAt)).limit(30);
}

const lockCustomer = (userId: string) => db.execute(sql`SELECT id FROM users WHERE id = ${userId} FOR NO KEY UPDATE`);
const purgeCustomer = (userId: string) => db.execute(sql`SELECT * FROM purge_expired_publications(${userId}::uuid)`);
const audit = (actorId: string, userId: string, action: string, details: Record<string, unknown>) => db.insert(adminAuditLogs).values({ actorId, targetUserId: userId, action, details });

export async function getAdminUserDetail(userId: string) {
  const user = await db.query.users.findFirst({ where: eq(users.id, userId), columns: adminUserColumns });
  if (!user) throw new Error("Usuario no encontrado.");
  const [listings, accesses, profile, history] = await Promise.all([
    db.query.items.findMany({ where: and(eq(items.userId, userId), ne(items.status, "deleted"), retainedItem), with: { category: true, images: { orderBy: (i, { asc }) => asc(i.order) } }, orderBy: [desc(items.createdAt)] }),
    db.query.categoryAccesses.findMany({ where: eq(categoryAccesses.userId, userId) }),
    db.query.serviceProfiles.findFirst({ where: eq(serviceProfiles.userId, userId), with: { publication: true } }),
    listAdminAudit(userId),
  ]);
  if (profile?.publication && publicationPhase(profile.publication.expiresAt) === "removed") profile.publication = null;
  return { user, listings, accesses, profile: profile ?? null, history };
}

export async function approveAdminItem(actorId: string, itemId: string, input: z.infer<typeof adminItemApprovalSchema>) {
  const item = await db.query.items.findFirst({ where: eq(items.id, itemId), with: { category: true } });
  if (!item || item.status === "deleted" || publicationPhase(item.publicationExpiresAt) === "removed") throw new Error("La publicación ya no está disponible. Debe ingresarse nuevamente.");
  await requireActiveCustomer(item.userId);
  if (!requiresApproval(item.category.slug)) throw new Error("Esta categoría es gratuita y no requiere autorización.");
  const result = await db.batch([
    lockCustomer(item.userId), purgeCustomer(item.userId),
    db.update(items).set({ publicationExpiresAt: new Date(input.expiresAt), categoryAccessId: null, approvalPaused: false, status: sql`CASE WHEN ${items.status} = 'pending' THEN 'active'::item_status ELSE ${items.status} END`, updatedAt: new Date() })
      .where(and(eq(items.id, itemId), retainedItem, ne(items.status, "deleted"))).returning(),
    audit(actorId, item.userId, "item.authorize", { ...input, itemId, previousExpiresAt: item.publicationExpiresAt, currency: "MXN" }),
  ]).catch(rethrowListingWriteError);
  if (!result[2][0]) throw new Error("La publicación ya no está disponible. Debe ingresarse nuevamente.");
  return result[2][0];
}

export async function pauseAdminItem(actorId: string, itemId: string, paused: boolean, note: string) {
  const item = await db.query.items.findFirst({ where: eq(items.id, itemId) });
  if (!item || item.status === "deleted" || publicationPhase(item.publicationExpiresAt) === "removed") throw new Error("Publicación no disponible.");
  if (!paused) {
    await requireActiveCustomer(item.userId);
    if (publicationPhase(item.publicationExpiresAt) !== "current") throw new Error("Primero renueva la autorización vencida.");
  }
  await db.batch([lockCustomer(item.userId), db.update(items).set({ approvalPaused: paused }).where(eq(items.id, itemId)), audit(actorId, item.userId, "item.pause", { itemId, paused, note })]).catch(rethrowListingWriteError);
}

export async function grantAdminCategory(actorId: string, userId: string, input: z.infer<typeof adminCategoryAccessSchema>) {
  await requireActiveCustomer(userId);
  const category = await db.query.categories.findFirst({ where: eq(categories.id, input.categoryId) });
  if (!category || !requiresApproval(category.slug)) throw new Error("Solo vehículos e inmuebles requieren acceso por categoría.");
  const existing = await db.query.categoryAccesses.findFirst({ where: and(eq(categoryAccesses.userId, userId), eq(categoryAccesses.categoryId, input.categoryId)) });
  const id = existing?.id ?? randomUUID();
  const expiresAt = new Date(input.expiresAt);
  await db.batch([
    lockCustomer(userId), purgeCustomer(userId),
    db.insert(categoryAccesses).values({ id, userId, categoryId: input.categoryId, quantity: input.quantity, expiresAt, paused: false })
      .onConflictDoUpdate({ target: [categoryAccesses.userId, categoryAccesses.categoryId], set: { quantity: input.quantity, expiresAt, paused: false, updatedAt: new Date() } }),
    db.update(items).set({ publicationExpiresAt: expiresAt }).where(and(sql`${items.categoryAccessId} = (SELECT id FROM category_accesses WHERE user_id = ${userId} AND category_id = ${input.categoryId})`, retainedItem)),
    audit(actorId, userId, "category.authorize", { ...input, previousExpiresAt: existing?.expiresAt ?? null, currency: "MXN" }),
  ]).catch(rethrowListingWriteError);
}

export async function pauseAdminCategory(actorId: string, userId: string, categoryId: string, paused: boolean, note: string) {
  const access = await db.query.categoryAccesses.findFirst({ where: and(eq(categoryAccesses.userId, userId), eq(categoryAccesses.categoryId, categoryId)) });
  if (!access) throw new Error("No existe acceso para esta categoría.");
  if (!paused) {
    await requireActiveCustomer(userId);
    if (publicationPhase(access.expiresAt) !== "current") throw new Error("Primero renueva el acceso vencido.");
  }
  await db.batch([lockCustomer(userId), db.update(categoryAccesses).set({ paused }).where(eq(categoryAccesses.id, access.id)), audit(actorId, userId, "category.pause", { categoryId, paused, note })]);
}

export async function createAdminServiceProfile(actorId: string, userId: string, input: z.infer<typeof adminServiceProfileSchema>) {
  await requireActiveCustomer(userId);
  const existing = await db.query.serviceProfiles.findFirst({ where: eq(serviceProfiles.userId, userId), columns: { id: true } });
  if (existing) throw new Error("La cuenta ya tiene un perfil de negocio. No se crea un duplicado.");
  const id = randomUUID();
  await db.batch([
    lockCustomer(userId),
    db.insert(serviceProfiles).values({ id, userId, businessName: input.businessName, category: input.category }),
    db.insert(servicePublications).values({ profileId: id, content: { businessName: input.businessName, category: input.category } }),
    audit(actorId, userId, "service.profile_create", { profileId: id, ...input }),
  ]);
}

export async function approveAdminService(actorId: string, userId: string, input: z.infer<typeof adminItemApprovalSchema>) {
  await requireActiveCustomer(userId);
  const profile = await db.query.serviceProfiles.findFirst({ where: eq(serviceProfiles.userId, userId), with: { publication: true } });
  const publication = profile?.publication;
  if (!publication || publicationPhase(publication.expiresAt) === "removed") throw new Error("El proveedor debe crear una nueva publicación desde Mi servicio. Su perfil se conserva.");
  await db.batch([
    lockCustomer(userId), purgeCustomer(userId),
    db.update(servicePublications).set({ expiresAt: new Date(input.expiresAt), status: sql`CASE WHEN ${servicePublications.status} = 'draft' AND ${servicePublications.expiresAt} IS NOT NULL THEN 'draft'::service_status ELSE 'active'::service_status END`, updatedAt: new Date() })
      .where(and(eq(servicePublications.id, publication.id), sql`(${servicePublications.expiresAt} IS NULL OR ${servicePublications.expiresAt} + interval '7 days' > now())`)),
    audit(actorId, userId, "service.authorize", { ...input, publicationId: publication.id, previousExpiresAt: publication.expiresAt, currency: "MXN" }),
  ]);
}

export async function pauseAdminService(actorId: string, userId: string, paused: boolean, note: string) {
  const profile = await db.query.serviceProfiles.findFirst({ where: eq(serviceProfiles.userId, userId), with: { publication: true } });
  if (!profile?.publication || publicationPhase(profile.publication.expiresAt) === "removed") throw new Error("No existe una publicación de servicio vigente o en gracia.");
  if (!paused) {
    await requireActiveCustomer(userId);
    if (publicationPhase(profile.publication.expiresAt) !== "current") throw new Error("Primero renueva el servicio vencido.");
  }
  await db.batch([lockCustomer(userId), db.update(servicePublications).set({ status: paused ? "paused" : "active" }).where(eq(servicePublications.id, profile.publication.id)), audit(actorId, userId, "service.pause", { paused, note, publicationId: profile.publication.id })]);
}
