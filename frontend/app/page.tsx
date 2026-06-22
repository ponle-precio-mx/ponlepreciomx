import { Suspense } from "react";
import { ListingCard } from "@/components/ListingCard";
import { CategoryBar } from "@/components/CategoryBar";
import Link from "next/link";

interface PageProps {
  searchParams: Promise<{ category?: string; q?: string }>;
}

const API = process.env.BACKEND_URL ?? "http://localhost:4000";

async function getCategories() {
  const res = await fetch(`${API}/api/categories`, { next: { revalidate: 3600 } });
  if (!res.ok) return [];
  return res.json();
}

async function getListings(categorySlug?: string, q?: string) {
  const params = new URLSearchParams();
  if (categorySlug) params.set("categorySlug", categorySlug);
  if (q) params.set("q", q);
  const res = await fetch(`${API}/api/items?${params}`, { next: { revalidate: 60 } });
  if (!res.ok) return [];
  const data = await res.json();
  return data.items ?? data;
}

export default async function FeedPage({ searchParams }: PageProps) {
  const { category, q } = await searchParams;
  const [cats, listings] = await Promise.all([getCategories(), getListings(category, q)]);

  return (
    <>
      <Suspense>
        <CategoryBar categories={cats} />
      </Suspense>

      <div className="container">
        <div className="page-header">
          <h1>
            {category
              ? (cats.find((c: { slug: string; name: string }) => c.slug === category)?.name ?? "Anuncios")
              : q
              ? `Resultados para "${q}"`
              : "Explorar anuncios"}
          </h1>
          <Link href="/listings/new" className="btn btn-primary btn-sm" id="feed-post-btn">
            <span aria-hidden="true" style={{ fontSize: "1rem", lineHeight: 1 }}>+</span> Publicar anuncio
          </Link>
        </div>

        {listings.length === 0 ? (
          <div className="empty-state">
            <span style={{ fontSize: "3rem" }}>🔍</span>
            <h3>No se encontraron anuncios</h3>
            <p>{q ? "Intenta buscar con otras palabras." : "¡Sé el primero en publicar en esta categoría!"}</p>
            <Link href="/listings/new" className="btn btn-primary">Publicar anuncio</Link>
          </div>
        ) : (
          <div className="listing-grid">
            {listings.map((item: {
              id: string; title: string; price: string; priceType: string;
              condition: string; location?: string | null; createdAt: string;
              images: { url: string }[];
              category?: { icon?: string | null };
            }) => (
              <ListingCard
                key={item.id}
                id={item.id}
                title={item.title}
                price={item.price}
                priceType={item.priceType}
                condition={item.condition}
                location={item.location}
                createdAt={item.createdAt}
                imageUrl={item.images[0]?.url ?? null}
                category={item.category}
              />
            ))}
          </div>
        )}

        <div style={{ paddingBottom: "3rem" }} />
      </div>
    </>
  );
}
