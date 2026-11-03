import "dotenv/config";
import { eq, sql } from "drizzle-orm";
import { db } from "../../db/index.js";
import { adminAuditLogs, users } from "../../db/schema.js";

const args = process.argv.slice(2);
const email = args.length === 2 && args[0] === "--email" ? args[1].trim().toLowerCase() : "";
if (!email || !email.includes("@")) throw new Error("Uso: npm run admin:bootstrap -- --email cuenta@dominio.com");
const user = await db.query.users.findFirst({ where: eq(sql`lower(${users.email})`, email), columns: { id: true, role: true, isActive: true } });
if (!user?.isActive) throw new Error("La cuenta debe existir y estar activa.");
if (user.role === "admin") {
  console.log("La cuenta ya es administrativa. No se realizaron cambios.");
} else {
  await db.batch([
    db.update(users).set({ role: "admin", sessionVersion: sql`${users.sessionVersion} + 1`, updatedAt: new Date() }).where(eq(users.id, user.id)),
    db.insert(adminAuditLogs).values({ actorId: null, targetUserId: user.id, action: "admin.bootstrap", details: { source: "internal-cli" } }),
  ]);
  console.log("Rol administrativo asignado. Vuelve a iniciar sesión para acceder al panel.");
}
