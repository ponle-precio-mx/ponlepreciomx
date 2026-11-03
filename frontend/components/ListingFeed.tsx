"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ListingCard } from "@/components/ListingCard";
import { appendListings, feedQuery, readFeedPage } from "@/lib/feed";
import type { FeedFilters, FeedPage } from "@/lib/feed";

interface Props extends FeedFilters {
  initialPage: FeedPage;
  initialError: boolean;
}

export function ListingFeed({ initialPage, initialError, category, q }: Props) {
  const [page, setPage] = useState(initialPage);
  const [error, setError] = useState(initialError);
  const [loading, setLoading] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const request = useRef<AbortController | null>(null);

  // The parent keys this component by filters + server snapshot. Navigating or
  // refreshing discards old pagination, and an old request cannot populate new filters.
  useEffect(() => () => {
    request.current?.abort();
    request.current = null;
  }, []);

  async function loadMore() {
    if (request.current || (!error && page.nextCursor === null)) return;
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setError(false);
    setAnnouncement("Cargando anuncios…");
    try {
      const response = await fetch(`/api/items?${feedQuery({ category, q }, page.nextCursor)}`, {
        cache: "no-store", signal: AbortSignal.any([controller.signal, AbortSignal.timeout(20000)]),
      });
      const nextPage = await readFeedPage(response);
      if (controller.signal.aborted) return;
      // Do not offer an endless loop if a faulty API repeats the same cursor.
      if (nextPage.nextCursor !== null && nextPage.nextCursor === page.nextCursor) {
        throw new Error("El cursor no avanzó.");
      }
      const items = appendListings(page.items, nextPage.items);
      setPage({ items, nextCursor: nextPage.nextCursor });
      setAnnouncement(`${items.length - page.items.length} anuncios añadidos. ${items.length} en total.`);
    } catch {
      if (!controller.signal.aborted) {
        setError(true);
        setAnnouncement("");
      }
    } finally {
      if (!controller.signal.aborted) {
        request.current = null;
        setLoading(false);
      }
    }
  }

  return (
    <section aria-label="Anuncios" aria-busy={loading}>
      {page.items.length > 0 ? (
        <div className="listing-grid">
          {page.items.map((item) => (
            <ListingCard key={item.id} {...item} imageUrl={item.images[0]?.url ?? null} />
          ))}
        </div>
      ) : !error && !loading ? (
        <div className="empty-state">
          <span aria-hidden="true" style={{ fontSize: "3rem" }}>🔍</span>
          <h3>No se encontraron anuncios</h3>
          <p>{q ? "Intenta buscar con otras palabras." : "¡Sé el primero en publicar en esta categoría!"}</p>
          <Link href="/listings/new" className="btn btn-primary">Publicar anuncio</Link>
        </div>
      ) : null}

      <div className="feed-pagination">
        <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">{announcement}</p>
        {error && <p role="alert">No se pudieron cargar los anuncios. Inténtalo de nuevo.</p>}
        {(page.nextCursor !== null || error || loading) && (
          <button id="feed-load-more" type="button" className="btn btn-primary" disabled={loading} onClick={loadMore}>
            {loading ? "Cargando…" : error ? "Reintentar" : "Cargar más"}
          </button>
        )}
        {!error && !loading && page.items.length > 0 && page.nextCursor === null && (
          <p className="text-muted" role="status">Has visto todos los anuncios.</p>
        )}
      </div>
    </section>
  );
}
