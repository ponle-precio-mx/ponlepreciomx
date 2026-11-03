import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ChevronRight } from "lucide-react";
import { serviceCategories } from "@/lib/serviceCategories";
import { PromoCarousel } from "@/components/PromoCarousel";

interface PageProps {
  searchParams: Promise<{ q?: string; category?: string; selected?: string }>;
}

interface ServiceUser {
  id: string;
  name: string;
  avatarUrl?: string | null;
  emailVerifiedAt?: string | null;
  phoneVerifiedAt?: string | null;
}

interface ServiceProfile {
  id: string;
  businessName: string;
  category: string;
  logoUrl?: string | null;
  headline?: string | null;
  description?: string | null;
  skills: string[];
  projectImageUrls: string[];
  startingPrice?: string | null;
  pricingUnit: string;
  phone?: string | null;
  whatsapp?: string | null;
  location?: string | null;
  yearsInBusiness?: number | null;
  responseTime?: string | null;
  ratingAverage?: string | null;
  reviewCount: number;
  topReview?: string | null;
  isTopPro: boolean;
  inHighDemand: boolean;
  user: ServiceUser;
}

const API = process.env.BACKEND_URL ?? "http://localhost:4000";

async function getServices(q?: string, category?: string): Promise<ServiceProfile[]> {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (category) params.set("category", category);

  try {
    const res = await fetch(`${API}/api/services?${params.toString()}`, { cache: "no-store", signal: AbortSignal.timeout(20000) });
    if (!res.ok) return [];
    const data = await res.json();
    return data.services ?? [];
  } catch {
    return [];
  }
}

function formatServicePrice(service: ServiceProfile) {
  if (!service.startingPrice) return "Precio a consultar";
  const price = Number(service.startingPrice);
  return `Desde $${price.toLocaleString("es-MX")}/${service.pricingUnit}`;
}

function whatsappUrl(phone: string, serviceName: string) {
  const cleanPhone = phone.replace(/[^\d]/g, "");
  const text = encodeURIComponent(`Hola, vi tu servicio "${serviceName}" en ProNSer y me interesa mas informacion.`);
  return `https://wa.me/${cleanPhone}?text=${text}`;
}

export default async function ServicesPage({ searchParams }: PageProps) {
  const { q, category, selected } = await searchParams;
  const availableServices = await getServices(q, category === "Otros" ? undefined : category);
  const services = category === "Otros"
    ? availableServices.filter((service) => !serviceCategories.slice(0, -1).some((name) =>
        name.toLocaleLowerCase("es-MX") === service.category.trim().toLocaleLowerCase("es-MX")
      ))
    : availableServices;
  const showCategories = !q && !category && !selected;
  const activeService = services.find((service) => service.id === selected) ?? services[0] ?? null;

  return (
    <div className="services-page">
      <PromoCarousel />
      <div className="container">
        <div className="services-intro">
          <div>
            {!showCategories && <nav className="services-breadcrumb" aria-label="Ruta de servicios"><Link href="/services">Servicios</Link><ChevronRight size={15} aria-hidden="true" /><span>{category ?? (q ? "Resultados de búsqueda" : "Proveedores")}</span></nav>}
            <h1>{showCategories ? "¿Qué servicio necesitas?" : category ?? (q ? `Resultados para “${q}”` : "Servicios disponibles")}</h1>
            <p>
              {showCategories
                ? "Elige una especialidad para encontrar los proveedores disponibles."
                : "Compara profesionales locales y consulta los detalles del servicio que necesitas."}
            </p>
          </div>
          <Link href="/services/manage" className="btn btn-outline btn-sm">
            Quiero ofrecer servicios
          </Link>
        </div>

        {showCategories ? (
          <section className="service-category-grid" aria-label="Tipos de servicio">
            {serviceCategories.map((name) => (
              <Link className="service-category-card" href={`/services?${new URLSearchParams({ category: name })}`} key={name}>
                <span className="service-category-card-label">{name}</span>
                <ArrowRight size={22} aria-hidden="true" />
              </Link>
            ))}
          </section>
        ) : services.length === 0 ? (
          <div className="empty-state">
            <h3>No hay proveedores disponibles</h3>
            <p>{q ? "Prueba otra búsqueda o elige una categoría distinta." : "Todavía no hay proveedores activos en esta especialidad."}</p>
            <Link href="/services" className="btn btn-outline btn-sm">Ver todas las categorías</Link>
          </div>
        ) : (
          <div className="services-layout">
            <section className="services-list" aria-label="Lista de servicios">
              {services.map((service) => (
                <Link
                  key={service.id}
                  href={`/services?${new URLSearchParams({
                    ...(q ? { q } : {}),
                    ...(category ? { category } : {}),
                    selected: service.id,
                  }).toString()}`}
                  className={`service-row${activeService?.id === service.id ? " active" : ""}`}
                >
                  <ServiceAvatar service={service} size={56} />
                  <div>
                    {service.inHighDemand && <div className="service-demand">En alta demanda</div>}
                    <h2>{service.businessName}</h2>
                    <ServiceRating service={service} />
                    {service.isTopPro && <div className="service-top-pro">Profesional destacado</div>}
                    <p>{formatServicePrice(service)}</p>
                    <p>{service.category}</p>
                  </div>
                </Link>
              ))}
            </section>

            {activeService && <ServiceDetail service={activeService} />}
          </div>
        )}
      </div>
    </div>
  );
}

function ServiceDetail({ service }: { service: ServiceProfile }) {
  return (
    <aside className="service-detail" aria-label={`Detalles de ${service.businessName}`}>
      <div className="service-detail-scroll">
        <div className="service-detail-header">
          <ServiceAvatar service={service} size={74} />
          <div>
            <h2>{service.businessName}</h2>
            <ServiceRating service={service} />
            {service.isTopPro && <div className="service-top-pro">Profesional destacado</div>}
            <p>{formatServicePrice(service)}</p>
          </div>
        </div>

        <div className="service-contact-actions">
          {service.phone && (
            <a className="btn btn-primary btn-sm" href={`tel:${service.phone}`}>
              Llamame
            </a>
          )}
          {service.whatsapp && (
            <a
              className="btn btn-outline btn-sm"
              href={whatsappUrl(service.whatsapp, service.businessName)}
              target="_blank"
              rel="noreferrer"
            >
              WhatsApp
            </a>
          )}
        </div>

        <section className="service-detail-section">
          <h3>Introduccion</h3>
          <p>{service.description ?? service.headline ?? "Este proveedor todavia no ha agregado una descripcion."}</p>
        </section>

        {service.skills.length > 0 && (
          <section className="service-detail-section">
            <h3>Especialidades</h3>
            <div className="service-skills">
              {service.skills.map((skill) => (
                <span key={skill}>{skill}</span>
              ))}
            </div>
          </section>
        )}

        {service.projectImageUrls.length > 0 && (
          <section className="service-detail-section">
            <h3>Proyectos destacados</h3>
            <div className="service-projects">
              {service.projectImageUrls.map((url, index) => (
                <div key={url} className="service-project-image">
                  <Image src={url} alt={`${service.businessName} proyecto ${index + 1}`} fill sizes="160px" />
                </div>
              ))}
            </div>
          </section>
        )}

        <section className="service-detail-section">
          <h3>Detalles adicionales</h3>
          <div className="service-details-list">
            {service.yearsInBusiness != null && <span>{service.yearsInBusiness} anos en el negocio</span>}
            {service.responseTime && <span>{service.responseTime}</span>}
            {service.location && <span>{service.location}</span>}
          </div>
        </section>

        {service.topReview && (
          <section className="service-detail-section">
            <h3>Resena destacada</h3>
            <p>&quot;{service.topReview}&quot;</p>
          </section>
        )}
      </div>
    </aside>
  );
}

function ServiceAvatar({ service, size }: { service: ServiceProfile; size: number }) {
  const imageUrl = service.logoUrl ?? service.user.avatarUrl;

  return (
    <div className="service-avatar" style={{ width: size, height: size }}>
      {imageUrl ? (
        <Image src={imageUrl} alt={`Logo de ${service.businessName}`} width={size} height={size} />
      ) : (
        service.businessName.charAt(0).toUpperCase()
      )}
    </div>
  );
}

function ServiceRating({ service }: { service: ServiceProfile }) {
  if (!service.ratingAverage) return null;
  return (
    <div className="service-rating">
      <span>Excelente {Number(service.ratingAverage).toFixed(1)}</span>
      <span aria-hidden="true">*****</span>
      <span>({service.reviewCount})</span>
    </div>
  );
}
