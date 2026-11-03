import { db } from "../db/index.js";
import { userFollows, users } from "../db/schema.js";
import { and, count, eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import type { RegisterInput } from "../lib/validators.js";
import { visibleItemAccess, visibleServiceAccess } from "../lib/publicationQueries.js";

export async function registerUser(input: RegisterInput) {
  const existing = await db.query.users.findFirst({ where: eq(users.email, input.email) });
  if (existing) throw new Error("Email already in use");
  const passwordHash = await bcrypt.hash(input.password, 12);
  const [user] = await db.insert(users).values({
    name: input.name,
    email: input.email,
    passwordHash,
    phone: input.phone ?? null,
  }).returning({ id: users.id, email: users.email, name: users.name, role: users.role, sessionVersion: users.sessionVersion });
  return user;
}

export async function loginUser(email: string, password: string) {
  const user = await db.query.users.findFirst({ where: eq(users.email, email) });
  if (!user || !user.isActive) throw new Error("Invalid credentials");
  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) throw new Error("Invalid credentials");
  return { id: user.id, email: user.email, name: user.name, role: user.role, sessionVersion: user.sessionVersion };
}

export async function getSessionUserById(id: string) {
  const user = await db.query.users.findFirst({
    where: eq(users.id, id),
    columns: { id: true, email: true, name: true, role: true, isActive: true, emailVerifiedAt: true, phoneVerifiedAt: true },
  });
  if (!user?.isActive) return null;
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    emailVerified: Boolean(user.emailVerifiedAt),
    phoneVerified: Boolean(user.phoneVerifiedAt),
  };
}

export async function getUserById(id: string) {
  const [user, followersCountRow, followingCountRow] = await Promise.all([
    db.query.users.findFirst({
      where: eq(users.id, id),
      columns: {
        id: true,
        name: true,
        avatarUrl: true,
        createdAt: true,
        emailVerifiedAt: true,
        phoneVerifiedAt: true,
      },
      with: {
        items: {
          where: (i, { eq, and }) => and(eq(i.status, "active"), visibleItemAccess),
          orderBy: (i, { desc }) => desc(i.createdAt),
          with: { images: { limit: 1 } },
        },
        serviceProfiles: {
          where: visibleServiceAccess,
          limit: 1,
        },
      },
    }),
    db.select({ value: count() }).from(userFollows).where(eq(userFollows.followingId, id)),
    db.select({ value: count() }).from(userFollows).where(eq(userFollows.followerId, id)),
  ]);
  if (!user) return null;
  return {
    ...user,
    emailVerified: Boolean(user.emailVerifiedAt),
    phoneVerified: Boolean(user.phoneVerifiedAt),
    followersCount: Number(followersCountRow[0]?.value ?? 0),
    followingCount: Number(followingCountRow[0]?.value ?? 0),
    serviceProfile: user.serviceProfiles[0] ?? null,
    serviceProfiles: undefined,
    emailVerifiedAt: undefined,
    phoneVerifiedAt: undefined,
  };
}

export async function followUser(followerId: string, followingId: string) {
  if (followerId === followingId) throw new Error("No puedes seguirte a ti mismo.");

  const target = await db.query.users.findFirst({
    where: eq(users.id, followingId),
    columns: { id: true, isActive: true },
  });
  if (!target?.isActive) throw new Error("Usuario no encontrado.");

  await db.insert(userFollows)
    .values({ followerId, followingId })
    .onConflictDoNothing();
}

export async function unfollowUser(followerId: string, followingId: string) {
  await db.delete(userFollows).where(
    and(eq(userFollows.followerId, followerId), eq(userFollows.followingId, followingId))
  );
}

export async function isFollowingUser(followerId: string, followingId: string) {
  if (followerId === followingId) return false;
  const follow = await db.query.userFollows.findFirst({
    where: and(eq(userFollows.followerId, followerId), eq(userFollows.followingId, followingId)),
    columns: { id: true },
  });
  return Boolean(follow);
}
