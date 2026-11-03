export type ListingStatus = "active" | "sold" | "draft" | "pending";

export interface ManagedListing {
  id: string;
  title: string;
  description: string | null;
  categoryId: string;
  price: string;
  priceType: "fixed" | "negotiable" | "free";
  condition: string;
  location: string | null;
  status: ListingStatus;
  isPublic: boolean;
  publicationExpiresAt?: string | null;
  approvalPaused?: boolean;
  images: { url: string; order: number }[];
}

export interface ListingCategory {
  id: string;
  slug: string;
  name: string;
  icon: string | null;
  hasLimit: boolean;
  freeLimit: number | null;
}

export const listingStatusLabels: Record<ListingStatus, string> = {
  active: "Activo",
  sold: "Vendido",
  draft: "Borrador",
  pending: "Pendiente de autorización",
};
