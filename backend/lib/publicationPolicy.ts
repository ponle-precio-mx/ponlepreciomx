export const GRACE_MS = 7 * 24 * 60 * 60 * 1000;
export const paidCategorySlugs = ["vehicles", "real-estate"] as const;
export function requiresApproval(slug: string) { return (paidCategorySlugs as readonly string[]).includes(slug); }
export function publicationPhase(expiresAt: Date | string | null, now = new Date()) {
  if (!expiresAt) return "pending" as const;
  const expiry = new Date(expiresAt).getTime();
  if (expiry > now.getTime()) return "current" as const;
  return expiry + GRACE_MS > now.getTime() ? "grace" as const : "removed" as const;
}
