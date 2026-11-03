import { notFound } from "next/navigation";
import { EditListingForm } from "@/components/EditListingForm";
import { fetchOwnerApi } from "@/lib/ownerApi";
import type { ListingCategory, ManagedListing } from "@/lib/listings";

export const metadata = { title: "Editar anuncio — ProNSer", robots: { index: false, follow: false } };

export default async function EditListingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const response = await fetchOwnerApi(`/api/items/${encodeURIComponent(id)}/manage`);
  if ([400, 403, 404].includes(response.status)) notFound();
  if (!response.ok) throw new Error("No se pudo cargar el anuncio para editar.");
  const item: ManagedListing = await response.json();
  const categoriesResponse = await fetch(`${process.env.BACKEND_URL ?? "http://localhost:4000"}/api/categories`, {
    next: { revalidate: 3600 },
    signal: AbortSignal.timeout(20000),
  });
  if (!categoriesResponse.ok) throw new Error("No se pudieron cargar las categorías.");
  const categories: ListingCategory[] = await categoriesResponse.json();
  return <EditListingForm item={item} categories={categories} />;
}
