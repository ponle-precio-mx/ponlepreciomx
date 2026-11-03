import { and, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import { db } from "../db/index.js";
import { serviceProfiles, servicePublications } from "../db/schema.js";
import { visibleServiceAccess } from "../lib/publicationQueries.js";
import { publicationPhase } from "../lib/publicationPolicy.js";
import type { ServiceFilters, UpdateServiceProfileInput } from "../lib/validators.js";

function serializeService<T extends { skills?: string | null; projectImageUrls?: string | null }>(service: T) {
  return {
    ...service,
    skills: service.skills?.split("\n").map((value) => value.trim()).filter(Boolean) ?? [],
    projectImageUrls: service.projectImageUrls?.split("\n").map((value) => value.trim()).filter(Boolean) ?? [],
  };
}

export async function getServices(filters: ServiceFilters) {
  const conditions: SQL[] = [visibleServiceAccess];

  if (filters.category) {
    conditions.push(sql`EXISTS (SELECT 1 FROM service_publications p WHERE p.profile_id = ${serviceProfiles.id} AND lower(btrim(p.content->>'category')) = lower(btrim(${filters.category})))`);
  }

  if (filters.q) {
    const query = `%${filters.q}%`;
    conditions.push(sql`EXISTS (SELECT 1 FROM service_publications p WHERE p.profile_id = ${serviceProfiles.id}
      AND concat_ws(' ', p.content->>'businessName', p.content->>'category', p.content->>'headline', p.content->>'description', p.content->>'skills') ILIKE ${query})`);
  }

  const rows = await db.query.serviceProfiles.findMany({
    where: and(...conditions),
    orderBy: [desc(serviceProfiles.inHighDemand), desc(serviceProfiles.isTopPro), desc(serviceProfiles.createdAt)],
    with: { publication: true, user: { columns: { id: true, name: true, avatarUrl: true, emailVerifiedAt: true, phoneVerifiedAt: true } } },
  });

  return rows.map(row => serializeService({ ...row, ...row.publication?.content, id: row.id, userId: row.userId, user: row.user, publication: undefined }));
}

export async function getServiceById(id: string) {
  const service = await db.query.serviceProfiles.findFirst({
    where: and(eq(serviceProfiles.id, id), visibleServiceAccess),
    with: { publication: true, user: { columns: { id: true, name: true, avatarUrl: true, emailVerifiedAt: true, phoneVerifiedAt: true } } },
  });
  return service ? serializeService({ ...service, ...service.publication?.content, id: service.id, user: service.user, publication: undefined }) : null;
}

export async function getMyServiceProfile(userId: string) {
  const service = await db.query.serviceProfiles.findFirst({
    where: eq(serviceProfiles.userId, userId),
    with: { publication: true },
  });
  if (service?.publication && publicationPhase(service.publication.expiresAt) === "removed") service.publication = null;
  return service ? { ...serializeService(service), publication: service.publication ? { ...service.publication, content: serializeService(service.publication.content as { skills?: string | null; projectImageUrls?: string | null }) } : null } : null;
}

export async function updateMyServiceProfile(userId: string, input: UpdateServiceProfileInput) {
  const existing = await db.query.serviceProfiles.findFirst({
    where: eq(serviceProfiles.userId, userId),
    columns: { id: true },
  });
  if (!existing) throw new Error("Tu cuenta todavia no tiene una seccion de servicios asignada.");

  const { startingPrice, ...rest } = input;
  const updateValues = {
    ...rest,
    updatedAt: new Date(),
    ...(startingPrice === undefined ? {} : { startingPrice: startingPrice === null ? null : String(startingPrice) }),
  };

  const update = db.update(serviceProfiles)
    .set(updateValues)
    .where(eq(serviceProfiles.userId, userId))
    .returning();
  // Keep the publication snapshot current only while it is retained. Updating
  // the permanent profile never recreates a removed paid publication.
  await db.batch([
    update,
    db.update(servicePublications).set({ content: sql`${servicePublications.content} || ${JSON.stringify(input)}::jsonb`, updatedAt: new Date() })
      .where(and(eq(servicePublications.profileId, existing.id), sql`(${servicePublications.expiresAt} IS NULL OR ${servicePublications.expiresAt} + interval '7 days' > now())`)),
  ]);
  return getMyServiceProfile(userId);
}

export async function createMyServicePublication(userId: string, input: UpdateServiceProfileInput) {
  const profile = await db.query.serviceProfiles.findFirst({ where: eq(serviceProfiles.userId, userId) });
  if (!profile) throw new Error("El equipo debe asignarte primero un perfil de negocio.");
  await db.batch([
    db.execute(sql`SELECT id FROM users WHERE id = ${userId} FOR NO KEY UPDATE`),
    db.execute(sql`SELECT * FROM purge_expired_publications(${userId}::uuid)`),
    db.insert(servicePublications).values({ profileId: profile.id, content: input }),
  ]);
  return getMyServiceProfile(userId);
}

export async function withdrawMyServicePublication(userId: string) {
  const profile = await db.query.serviceProfiles.findFirst({ where: eq(serviceProfiles.userId, userId), columns: { id: true } });
  if (!profile) throw new Error("No tienes perfil de negocio.");
  await db.update(servicePublications).set({ status: "draft", updatedAt: new Date() }).where(eq(servicePublications.profileId, profile.id));
}
