import { notFound } from "next/navigation";
import { ListingCard } from "@/components/ListingCard";
import { EmailVerificationPanel } from "@/components/EmailVerificationPanel";
import { EditServiceButton } from "@/components/EditServiceButton";
import { FollowProfilePanel } from "@/components/FollowProfilePanel";
import { TrustBadges } from "@/components/TrustBadges";
import Image from "next/image";
import Link from "next/link";

const API = process.env.BACKEND_URL ?? "http://localhost:4000";

interface UserListing {
  id: string; title: string; price: string; priceType: string;
  condition: string; location?: string | null; createdAt: string;
  images: { url: string }[];
  category?: { icon?: string | null } | null;
}
interface UserProfile {
  id: string; name: string; avatarUrl?: string | null; createdAt: string;
  emailVerified?: boolean; phoneVerified?: boolean;
  followersCount?: number; followingCount?: number;
  items?: UserListing[];
  serviceProfile?: {
    id: string;
    businessName: string;
    category: string;
    headline?: string | null;
    startingPrice?: string | null;
    pricingUnit: string;
    location?: string | null;
    ratingAverage?: string | null;
    reviewCount: number;
  } | null;
}

async function getUserWithListings(id: string): Promise<UserProfile | null> {
  const res = await fetch(`${API}/api/users/${id}`, { cache: "no-store" });
  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error(`No se pudo cargar el perfil (backend ${res.status})`);
  }
  return res.json();
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getUserWithListings(id);
  if (!user) return { title: "Usuario no encontrado" };
  return { title: `Anuncios de ${user.name} — Mercado` };
}

export default async function UserProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getUserWithListings(id);
  if (!user) notFound();

  const listings = user.items ?? [];
  const joined = new Date(user.createdAt).toLocaleDateString("es-MX", { month: "long", year: "numeric" });
  const service = user.serviceProfile;

  return (
    <>
      <div className="profile-header">
        <div className="container">
          <div style={{ display: "flex", alignItems: "center", gap: "1.25rem" }}>
            <div className="profile-avatar-lg">
              {user.avatarUrl
                ? <Image src={user.avatarUrl} alt={user.name} width={72} height={72} style={{ objectFit: "cover" }} />
                : user.name.charAt(0).toUpperCase()}
            </div>
            <div>
              <h1 style={{ fontSize: "1.4rem", fontWeight: 700 }}>{user.name}</h1>
              <p style={{ color: "var(--text-muted)", fontSize: "0.875rem" }}>Miembro desde {joined}</p>
              <p style={{ color: "var(--text-secondary)", fontSize: "0.875rem", marginTop: "0.25rem" }}>
                {listings.length} anuncio{listings.length !== 1 ? "s" : ""} activo{listings.length !== 1 ? "s" : ""}
              </p>
              <TrustBadges emailVerified={user.emailVerified} phoneVerified={user.phoneVerified} />
            </div>
          </div>
          <FollowProfilePanel
            profileUserId={user.id}
            initialFollowersCount={user.followersCount ?? 0}
            followingCount={user.followingCount ?? 0}
          />
          <EmailVerificationPanel profileUserId={user.id} emailVerified={Boolean(user.emailVerified)} />
        </div>
      </div>

      <div className="container">
        {service && (
          <section className="profile-service-card">
            <div>
              <p className="form-hint">Servicio disponible</p>
              <h2>{service.businessName}</h2>
              <p>{service.headline ?? service.category}</p>
              <p className="text-muted">
                {formatServicePrice(service)}
                {service.location ? ` · ${service.location}` : ""}
              </p>
            </div>
            <div className="profile-service-actions">
              <Link href={`/services?selected=${service.id}`} className="btn btn-outline btn-sm">
                Ver servicio
              </Link>
              <EditServiceButton profileUserId={user.id} />
            </div>
          </section>
        )}

        <div className="page-header">
          <h2 style={{ fontSize: "1.1rem", fontWeight: 600 }}>Anuncios activos</h2>
        </div>
        {listings.length === 0 ? (
          <div className="empty-state">
            <span style={{ fontSize: "3rem" }}>📦</span>
            <h3>Sin anuncios activos</h3>
            <p>Este vendedor todavía no ha publicado nada.</p>
          </div>
        ) : (
          <div className="listing-grid">
            {listings.map((item) => (
              <ListingCard
                key={item.id} id={item.id} title={item.title}
                price={item.price} priceType={item.priceType}
                condition={item.condition} location={item.location}
                createdAt={item.createdAt} imageUrl={item.images[0]?.url ?? null}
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

function formatServicePrice(service: NonNullable<UserProfile["serviceProfile"]>) {
  if (!service.startingPrice) return "Precio a consultar";
  return `Desde $${Number(service.startingPrice).toLocaleString("es-MX")}/${service.pricingUnit}`;
}
