import { and, desc, eq, ilike, or, type SQL } from "drizzle-orm";
import { db } from "../db/index.js";
import { serviceProfiles } from "../db/schema.js";
import type { ServiceFilters, UpdateServiceProfileInput } from "../lib/validators.js";

function serializeService<T extends { skills?: string | null; projectImageUrls?: string | null }>(service: T) {
  return {
    ...service,
    skills: service.skills?.split("\n").map((value) => value.trim()).filter(Boolean) ?? [],
    projectImageUrls: service.projectImageUrls?.split("\n").map((value) => value.trim()).filter(Boolean) ?? [],
  };
}

export async function getServices(filters: ServiceFilters) {
  const conditions: SQL[] = [eq(serviceProfiles.status, "active")];

  if (filters.category) {
    conditions.push(eq(serviceProfiles.category, filters.category));
  }

  if (filters.q) {
    const query = `%${filters.q}%`;
    const searchCondition = or(
      ilike(serviceProfiles.businessName, query),
      ilike(serviceProfiles.category, query),
      ilike(serviceProfiles.headline, query),
      ilike(serviceProfiles.description, query),
      ilike(serviceProfiles.skills, query),
    );
    if (searchCondition) conditions.push(searchCondition);
  }

  const rows = await db.query.serviceProfiles.findMany({
    where: and(...conditions),
    orderBy: [desc(serviceProfiles.inHighDemand), desc(serviceProfiles.isTopPro), desc(serviceProfiles.createdAt)],
    with: { user: { columns: { id: true, name: true, avatarUrl: true, emailVerifiedAt: true, phoneVerifiedAt: true } } },
  });

  return rows.map(serializeService);
}

export async function getServiceById(id: string) {
  const service = await db.query.serviceProfiles.findFirst({
    where: and(eq(serviceProfiles.id, id), eq(serviceProfiles.status, "active")),
    with: { user: { columns: { id: true, name: true, avatarUrl: true, emailVerifiedAt: true, phoneVerifiedAt: true } } },
  });
  return service ? serializeService(service) : null;
}

export async function getMyServiceProfile(userId: string) {
  const service = await db.query.serviceProfiles.findFirst({
    where: eq(serviceProfiles.userId, userId),
  });
  return service ? serializeService(service) : null;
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

  const [updated] = await db.update(serviceProfiles)
    .set(updateValues)
    .where(eq(serviceProfiles.userId, userId))
    .returning();

  return serializeService(updated);
}
