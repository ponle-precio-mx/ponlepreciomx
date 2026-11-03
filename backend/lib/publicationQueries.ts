import { sql } from "drizzle-orm";
import { items, serviceProfiles } from "../db/schema.js";

// Use database time for visibility, independently of background cleanup timing.
export const visibleItemAccess = sql`EXISTS (
  SELECT 1 FROM users u JOIN categories c ON c.id = ${items.categoryId}
  WHERE u.id = ${items.userId} AND (
    c.slug NOT IN ('vehicles', 'real-estate') OR (
      u.is_active AND ${items.publicationExpiresAt} > now() AND NOT ${items.approvalPaused}
      AND (${items.categoryAccessId} IS NULL OR EXISTS (
        SELECT 1 FROM category_accesses a WHERE a.id = ${items.categoryAccessId}
        AND a.user_id = ${items.userId} AND a.category_id = ${items.categoryId}
        AND a.expires_at > now() AND NOT a.paused
      ))
    )
  )
)`;
export const retainedItem = sql`(${items.publicationExpiresAt} IS NULL OR ${items.publicationExpiresAt} + interval '7 days' > now())`;
export const visibleServiceAccess = sql`EXISTS (
  SELECT 1 FROM service_publications p JOIN users u ON u.id = ${serviceProfiles.userId}
  WHERE p.profile_id = ${serviceProfiles.id} AND p.status = 'active'
    AND p.expires_at > now() AND u.is_active
)`;
