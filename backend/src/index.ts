import "dotenv/config";
import { createApp } from "./app.js";
import { startPublicationMaintenance } from "../services/publication-maintenance.service.js";
import { db } from "../db/index.js";
import { sql } from "drizzle-orm";
const PORT = process.env.PORT ?? 4000;
try {
  // Do not serve the new policy against an old schema. This check is read-only.
  await db.execute(sql`SELECT publication_expires_at FROM items LIMIT 0`);
  const installed = await db.execute(sql`SELECT to_regprocedure('purge_expired_publications(uuid)')::text AS cleanup`);
  if (!installed.rows[0]?.cleanup) throw new Error("Migration missing");
  createApp().listen(PORT, () => console.log(`Backend running on http://localhost:${PORT}`));
  if (process.env.PUBLICATION_MAINTENANCE_DISABLED !== "true") startPublicationMaintenance();
} catch {
  console.error("Backend not started: verify database access and apply pending migrations before running this version.");
  process.exitCode = 1;
}
