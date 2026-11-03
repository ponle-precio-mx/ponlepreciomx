import { sql } from "drizzle-orm";
import { db } from "../db/index.js";

export async function purgeExpiredPublications() {
  return db.execute(sql`SELECT * FROM purge_expired_publications()`);
}

// Visibility is checked at read time; this removes retained data after grace.
// Every process may schedule it: database row locks make concurrent runs safe.
export function startPublicationMaintenance() {
  let running = false;
  const run = async () => {
    if (running) return;
    running = true;
    try { await purgeExpiredPublications(); }
    catch { console.error("Publication cleanup failed; the next scheduled run will retry."); }
    finally { running = false; }
  };
  void run();
  const timer = setInterval(() => { void run(); }, 60000);
  timer.unref();
}
