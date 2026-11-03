import { Suspense } from "react";
import { ListingFeed } from "@/components/ListingFeed";
import { feedQuery, readFeedPage } from "@/lib/feed";
import { CategoryBar } from "@/components/CategoryBar";
import { PromoCarousel } from "@/components/PromoCarousel";
import Link from "next/link";

interface PageProps {
  searchParams: Promise<{ category?: string; q?: string }>;
}

const API = process.env.BACKEND_URL ?? "http://localhost:4000";

async function getCategories() {
  try {
    const res = await fetch(`${API}/api/categories`, {
      next: { revalidate: 3600 }, signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) return [];
    return await res.json();
  } catch {
    return [];
  }
}

async function getListings(categorySlug?: string, q?: string) {
  try {
    const res = await fetch(`${API}/api/items?${feedQuery({ category: categorySlug, q })}`, {
      cache: "no-store", signal: AbortSignal.timeout(20000),
    });
    return { page: await readFeedPage(res), error: false };
  } catch {
    return { page: { items: [], nextCursor: null }, error: true };
  }
}

export default async function FeedPage({ searchParams }: PageProps) {
  const { category, q } = await searchParams;
  const [cats, result] = await Promise.all([getCategories(), getListings(category, q)]);

  return (
    <>
      <Suspense>
        <CategoryBar categories={cats} />
      </Suspense>

      <PromoCarousel />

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

        <ListingFeed
          key={JSON.stringify([category ?? "", q ?? "", result])}
          initialPage={result.page}
          initialError={result.error}
          category={category}
          q={q}
        />

        <div style={{ paddingBottom: "3rem" }} />
      </div>
    </>
  );
}
