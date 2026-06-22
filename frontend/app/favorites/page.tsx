"use client";
import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { ListingCard } from "@/components/ListingCard";
import Link from "next/link";
import { Heart } from "lucide-react";

interface FavItem {
  id: string;
  item: {
    id: string; title: string; price: string; priceType: string;
    condition: string; location?: string | null; createdAt: string;
    images: { url: string }[];
    category: { icon?: string | null };
  };
}

export default function FavoritesPage() {
  const { user, loading } = useAuth();
  const [favs, setFavs] = useState<FavItem[]>([]);
  const [fetching, setFetching] = useState(true);

  useEffect(() => {
    if (!user) return;
    fetch("/api/favorites")
      .then((r) => r.json())
      .then((data) => { setFavs(Array.isArray(data) ? data : []); setFetching(false); })
      .catch(() => setFetching(false));
  }, [user]);

  if (!loading && !user) {
    return (
      <div className="container">
        <div className="empty-state" style={{ marginTop: "4rem" }}>
          <Heart size={48} />
          <h3>Inicia sesión para ver tus guardados</h3>
          <Link href="/auth/login" className="btn btn-primary">Iniciar sesión</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container">
      <div className="page-header">
        <h1>Anuncios guardados</h1>
      </div>
      {fetching ? (
        <div className="listing-grid">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} style={{ borderRadius: "var(--radius-md)", overflow: "hidden" }}>
              <div className="skeleton" style={{ aspectRatio: "1" }} />
              <div style={{ padding: "0.625rem", display: "flex", flexDirection: "column", gap: "0.4rem" }}>
                <div className="skeleton" style={{ height: "1rem", width: "55%" }} />
                <div className="skeleton" style={{ height: "0.75rem", width: "80%" }} />
              </div>
            </div>
          ))}
        </div>
      ) : favs.length === 0 ? (
        <div className="empty-state">
          <Heart size={48} />
          <h3>Aún no tienes guardados</h3>
          <p>Toca el corazón en cualquier anuncio para guardarlo aquí.</p>
          <Link href="/" className="btn btn-primary">Explorar anuncios</Link>
        </div>
      ) : (
        <div className="listing-grid">
          {favs.map(({ item }) => (
            <ListingCard
              key={item.id} id={item.id} title={item.title}
              price={item.price} priceType={item.priceType}
              condition={item.condition} location={item.location}
              createdAt={item.createdAt} imageUrl={item.images[0]?.url ?? null}
              category={item.category} isFavorited
            />
          ))}
        </div>
      )}
      <div style={{ paddingBottom: "3rem" }} />
    </div>
  );
}
