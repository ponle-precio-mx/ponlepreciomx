export interface AdminUser { id: string; name: string; email: string; isActive: boolean; role: string }
export interface AdminCategory { id: string; name: string; slug: string }
export interface AdminOverview { users: AdminUser[]; categories: AdminCategory[]; pending: { userId: string; label: string }[] }
export interface AdminDetail {
  user: AdminUser;
  listings: { id: string; title: string; description: string | null; price: string; status: string; publicationExpiresAt: string | null; approvalPaused: boolean; category: AdminCategory; images: { url: string }[] }[];
  accesses: { categoryId: string; quantity: number; expiresAt: string; paused: boolean }[];
  profile: { id: string; businessName: string; category: string; publication: { id: string; status: string; expiresAt: string | null } | null } | null;
  history: { id: string; action: string; actorName: string | null; createdAt: string; details: Record<string, unknown> }[];
}

export function accessDescription(expiresAt: string | null, paused = false) {
  if (!expiresAt) return "Pendiente de autorización";
  const expiry = new Date(expiresAt);
  const grace = new Date(expiry.getTime() + 7 * 86400000);
  if (Date.now() >= grace.getTime()) return "Publicación eliminada; debe ingresarse nuevamente";
  if (Date.now() >= expiry.getTime()) return `Oculta por vencimiento. Renueva antes del ${grace.toLocaleString("es-MX")}`;
  return `${paused ? "Pausada" : "Autorizada"} hasta ${expiry.toLocaleString("es-MX")}`;
}

export function receiptPayload(form: HTMLFormElement) {
  const data = new FormData(form);
  const date = new Date(String(data.get("expiresAt")));
  if (!Number.isFinite(date.getTime()) || date <= new Date()) throw new Error("Selecciona un vencimiento futuro.");
  return {
    expiresAt: date.toISOString(), amountCents: Math.round(Number(data.get("amount") || 0) * 100),
    paymentReference: String(data.get("reference") || ""), note: String(data.get("note") || ""),
  };
}
