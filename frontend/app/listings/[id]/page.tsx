import { notFound } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { formatPrice, timeAgo } from "@/lib/utils";
import { ListingActions } from "@/components/ListingActions";
import { TrustBadges } from "@/components/TrustBadges";

const API = process.env.BACKEND_URL ?? "http://localhost:4000";

interface ItemImage { id: string; url: string; order: number; }
interface Category { id: string; name: string; slug: string; icon?: string | null; }
interface Seller {
  id: string; name: string; avatarUrl?: string | null; createdAt: string;
  phone?: string | null; email?: string | null;
  emailVerified?: boolean; phoneVerified?: boolean;
}
interface Item {
  id: string; title: string; description?: string | null;
  price: string; priceType: string; condition: string;
  location?: string | null; views: number; status: string;
  createdAt: string; images: ItemImage[];
  category?: Category | null; user: Seller;
}

async function getItem(id: string): Promise<Item | null> {
  const res = await fetch(`${API}/api/items/${id}`, { cache: "no-store" });
  if (!res.ok) return null;
  return res.json();
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const item = await getItem(id);
  if (!item) return { title: "No encontrado" };
  return { title: `${item.title} - Mercado`, description: item.description?.slice(0, 160) };
}

const conditionLabel: Record<string, string> = {
  new: "Nuevo",
  like_new: "Como nuevo",
  good: "Bueno",
  fair: "Regular",
  poor: "Deteriorado",
};

export default async function ListingDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const item = await getItem(id);
  if (!item || item.status === "deleted") notFound();

  return (
    <div className="container listing-detail-page">
      <nav className="listing-breadcrumb" aria-label="Ruta">
        <Link href="/">Inicio</Link>
        {item.category && (
          <>
            <span aria-hidden="true">›</span>
            <Link href={`/?category=${item.category.slug}`}>{item.category.name}</Link>
          </>
        )}
        <span aria-hidden="true">›</span>
        <span>{item.title}</span>
      </nav>

      <div className="listing-detail-grid">
        <section className="listing-media-panel" aria-label="Fotos del anuncio">
          {item.images.length > 1 && (
            <div className="listing-thumbnail-rail">
              {item.images.map((img, index) => (
                <div key={img.id} className={`listing-thumbnail${index === 0 ? " active" : ""}`}>
                  <Image
                    src={img.url}
                    alt={`${item.title} foto ${index + 1}`}
                    fill
                    sizes="72px"
                    style={{ objectFit: "cover" }}
                  />
                </div>
              ))}
            </div>
          )}

          <div className="listing-main-image">
            {item.images[0] ? (
              <Image
                src={item.images[0].url}
                alt={item.title}
                fill
                sizes="(max-width: 1024px) 100vw, 720px"
                style={{ objectFit: "cover" }}
                priority
              />
            ) : (
              <div className="listing-main-image-empty">
                {item.category?.icon ?? "📦"}
              </div>
            )}
          </div>

          {item.description && (
            <div className="listing-description-panel">
              <h2>Descripción</h2>
              <p className="listing-description">{item.description}</p>
            </div>
          )}
        </section>

        <aside className="listing-side-panel" aria-label="Detalles del anuncio">
          <div className="listing-summary">
            <div className="listing-price-row">
              <div>
                <div className="listing-price">{formatPrice(item.price, item.priceType)}</div>
                <h1 className="listing-title">{item.title}</h1>
              </div>
              <ListingActions item={item} variant="icons" />
            </div>

            <p className="listing-posted">
              Publicado {timeAgo(item.createdAt)}
              {item.location ? ` en ${item.location}` : ""}
            </p>

            <div className="listing-meta-row">
              <span className="listing-meta-item">
                <span aria-hidden="true">📦</span>{conditionLabel[item.condition]}
              </span>
              {item.category && (
                <span className="listing-meta-item">
                  <span aria-hidden="true">🏷️</span>{item.category.name}
                </span>
              )}
              <span className="listing-meta-item">
                <span aria-hidden="true">👁</span>{item.views ?? 0} vistas
              </span>
            </div>
          </div>

          <div className="seller-card">
            <div className="seller-header">
              <div className="seller-avatar">
                {item.user.avatarUrl
                  ? <Image src={item.user.avatarUrl} alt={item.user.name} width={52} height={52} />
                  : item.user.name.charAt(0).toUpperCase()}
              </div>
              <div>
                <Link href={`/users/${item.user.id}`} className="seller-name" id="seller-profile-link">
                  {item.user.name}
                </Link>
                <div className="seller-since">Miembro desde {new Date(item.user.createdAt).getFullYear()}</div>
                <div className="seller-rating" aria-label="Calificación de vendedor: 5 estrellas">
                  <span aria-hidden="true">★★★★★</span>
                  <span>(0)</span>
                </div>
                <TrustBadges emailVerified={item.user.emailVerified} phoneVerified={item.user.phoneVerified} />
              </div>
            </div>
            <ListingActions item={item} variant="contact" />
          </div>
        </aside>
      </div>
    </div>
  );
}
