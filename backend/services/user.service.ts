import { db } from "../db/index.js";
import { users } from "../db/schema.js";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import type { RegisterInput } from "../lib/validators.js";

export async function registerUser(input: RegisterInput) {
  const existing = await db.query.users.findFirst({ where: eq(users.email, input.email) });
  if (existing) throw new Error("Email already in use");
  const passwordHash = await bcrypt.hash(input.password, 12);
  const [user] = await db.insert(users).values({
    name: input.name,
    email: input.email,
    passwordHash,
    phone: input.phone ?? null,
  }).returning({ id: users.id, email: users.email, name: users.name, role: users.role });
  return user;
}

export async function loginUser(email: string, password: string) {
  const user = await db.query.users.findFirst({ where: eq(users.email, email) });
  if (!user || !user.isActive) throw new Error("Invalid credentials");
  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) throw new Error("Invalid credentials");
  return { id: user.id, email: user.email, name: user.name, role: user.role };
}

export async function getSessionUserById(id: string) {
  const user = await db.query.users.findFirst({
    where: eq(users.id, id),
    columns: { id: true, email: true, name: true, isActive: true },
  });
  if (!user?.isActive) return null;
  return { id: user.id, email: user.email, name: user.name };
}

export async function getUserById(id: string) {
  return db.query.users.findFirst({
    where: eq(users.id, id),
    columns: { passwordHash: false },
    with: { items: { where: (i, { eq }) => eq(i.status, "active"), orderBy: (i, { desc }) => desc(i.createdAt), with: { images: { limit: 1 } } } },
  });
}
