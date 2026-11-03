// Drizzle wraps driver errors in `cause`; only translate our own DB guard.
export function rethrowListingWriteError(error: unknown): never {
  const seen = new Set<object>();
  let current = error;
  while (current !== null && typeof current === "object" && !seen.has(current)) {
    seen.add(current);
    const detail = current as { constraint?: unknown; cause?: unknown };
    if (detail.constraint === "items_paid_authorization") throw new Error("Esta publicación requiere autorización vigente del equipo.");
    if (detail.constraint === "items_category_quota") throw new Error("No hay cupos disponibles para esta categoría.");
    if (detail.constraint === "items_active_category_limit") {
      throw new Error("Free listing limit reached for this category.");
    }
    current = detail.cause;
  }
  throw error;
}
