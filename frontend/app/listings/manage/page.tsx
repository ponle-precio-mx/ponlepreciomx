import Image from "next/image";
import Link from "next/link";
import { fetchOwnerApi } from "@/lib/ownerApi";
import { listingStatusLabels, type ManagedListing } from "@/lib/listings";
import { formatPrice } from "@/lib/utils";

export const metadata = { title: "Mis anuncios — ProNSer", robots: { index: false, follow: false } };

export default async function ManageListingsPage() {
  const response = await fetchOwnerApi("/api/items/mine");
  if (!response.ok) throw new Error("No se pudieron cargar tus anuncios.");
  const { items }: { items: ManagedListing[] } = await response.json();
  return (
    <div className="container listing-management-page">
      <div className="page-header"><h1>Mis anuncios</h1><Link href="/listings/new" className="btn btn-primary btn-sm">Publicar anuncio</Link></div>
      <p className="listing-management-intro">Administra tus anuncios y solicitudes de autorización. Las publicaciones de pago vencidas se conservan siete días para renovar; después se eliminan y debes ingresar sus datos nuevamente.</p>
      {items.length === 0 ? <div className="empty-state"><h2>Aún no tienes anuncios</h2><p>Publica tu primer anuncio para administrarlo aquí.</p><Link href="/listings/new" className="btn btn-primary">Publicar anuncio</Link></div> :
        <div className="listing-management-grid">{items.map(item => (
          <article key={item.id} className="managed-listing-card">
            <Link href={`/listings/${item.id}/edit`} className="managed-listing-photo" aria-label={`Editar ${item.title}`}>
              {item.images[0] ? <Image src={item.images[0].url} alt={item.title} fill sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" style={{ objectFit: "cover" }} /> : <span aria-hidden="true">📦</span>}
            </Link>
            <div className="managed-listing-content">
              <span className={`managed-listing-status status-${item.status}`}>{item.status === "active" && !item.isPublic ? "Oculto: revisa tu autorización" : listingStatusLabels[item.status]}</span>
              <h2><Link href={`/listings/${item.id}/edit`}>{item.title}</Link></h2>
              <p>{formatPrice(item.price, item.priceType)}</p>
              {item.publicationExpiresAt && <p>Vence: {new Date(item.publicationExpiresAt).toLocaleString("es-MX")}</p>}
              <div className="listing-editor-links"><Link href={`/listings/${item.id}/edit`} className="btn btn-primary btn-sm">Editar anuncio</Link>{item.isPublic && <Link href={`/listings/${item.id}`} className="btn btn-ghost btn-sm">Ver anuncio</Link>}</div>
            </div>
          </article>
        ))}</div>}
    </div>
  );
}
