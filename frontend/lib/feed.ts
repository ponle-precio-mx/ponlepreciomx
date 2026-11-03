export interface FeedListing {
  id: string;
  title: string;
  price: string;
  priceType: string;
  condition: string;
  location?: string | null;
  createdAt: string;
  images: { url: string }[];
  category?: { icon?: string | null } | null;
}

export interface FeedPage {
  items: FeedListing[];
  nextCursor: string | null;
}

export interface FeedFilters { category?: string; q?: string }

export function feedQuery({ category, q }: FeedFilters, cursor?: string | null) {
  const params = new URLSearchParams();
  if (category) params.set("categorySlug", category);
  if (q) params.set("q", q);
  if (cursor) params.set("cursor", cursor);
  return params.toString();
}

export function appendListings(existing: FeedListing[], incoming: FeedListing[]) {
  const seen = new Set(existing.map((item) => item.id));
  return [...existing, ...incoming.filter((item) => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  })];
}

// Reject incomplete responses instead of silently turning an API failure into an empty feed.
export async function readFeedPage(response: Response): Promise<FeedPage> {
  if (!response.ok) throw new Error("No se pudieron cargar los anuncios.");
  const data = await response.json();
  if (!data || !Array.isArray(data.items) ||
      !(data.nextCursor === null || (typeof data.nextCursor === "string" && data.nextCursor.length > 0)) ||
      !data.items.every((item: FeedListing) => item && typeof item.id === "string" &&
        typeof item.title === "string" && typeof item.price === "string" &&
        typeof item.priceType === "string" && typeof item.condition === "string" &&
        typeof item.createdAt === "string" && Array.isArray(item.images) &&
        item.images.every((image) => image && typeof image.url === "string"))) {
    throw new Error("La respuesta de anuncios no es válida.");
  }
  return { items: appendListings([], data.items), nextCursor: data.nextCursor };
}
