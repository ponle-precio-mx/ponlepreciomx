"use client";
import Link from "next/link";
import Image from "next/image";
import { Heart, MapPin } from "lucide-react";
import { formatPrice, timeAgo } from "@/lib/utils";
import { useState } from "react";

interface Props {
  id: string;
  title: string;
  price: string;
  priceType: string;
  condition: string;
  location?: string | null;
  createdAt: string | Date;
  imageUrl?: string | null;
  category?: { icon?: string | null } | null;
  isFavorited?: boolean;
  onFavoriteToggle?: (id: string, next: boolean) => void;
}

export function ListingCard({
  id, title, price, priceType, location,
  createdAt, imageUrl, category, isFavorited = false, onFavoriteToggle,
}: Props) {
  const [faved, setFaved] = useState(isFavorited);

  const handleFav = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const next = !faved;
    setFaved(next);
    onFavoriteToggle?.(id, next);
    try {
      const res = await fetch("/api/favorites", {
        method: next ? "POST" : "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId: id }),
      });
      if (!res.ok) throw new Error("Favorite request failed");
    } catch {
      setFaved(!next);
      onFavoriteToggle?.(id, !next);
    }
  };

  return (
    <Link href={`/listings/${id}`} className="listing-card" id={`listing-${id}`}>
      <div className="listing-card-image">
        {imageUrl ? (
          <Image
            src={imageUrl} alt={title} fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            style={{ objectFit: "cover" }}
          />
        ) : (
          <div className="listing-card-no-image">{category?.icon ?? "📦"}</div>
        )}
        <button
          id={`fav-${id}`}
          className={`listing-card-fav${faved ? " active" : ""}`}
          onClick={handleFav}
          aria-label={faved ? "Quitar de favoritos" : "Guardar"}
        >
          <Heart size={14} fill={faved ? "#ef4444" : "none"} strokeWidth={faved ? 0 : 2} />
        </button>
      </div>
      <div className="listing-card-body">
        <div className="listing-card-price">{formatPrice(price, priceType)}</div>
        <div className="listing-card-title">{title}</div>
        <div className="listing-card-meta">
          {location && (<><MapPin size={10} /><span>{location}</span><span>·</span></>)}
          <span>{timeAgo(createdAt)}</span>
        </div>
      </div>
    </Link>
  );
}
