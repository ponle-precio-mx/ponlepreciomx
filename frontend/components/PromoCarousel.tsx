"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, BriefcaseBusiness, CarFront, ShoppingBag } from "lucide-react";

const banners = [
  {
    eyebrow: "PUBLICA EN PRONSER",
    title: "Lo que ya no usas puede encontrar un nuevo hogar",
    description: "Publica tus artículos gratis y conecta con personas interesadas en tu comunidad.",
    action: "Publicar un artículo",
    href: "/listings/new",
    icon: ShoppingBag,
    tone: "olive",
  },
  {
    eyebrow: "SERVICIOS CERCA DE TI",
    title: "Encuentra a quien puede ayudarte",
    description: "Descubre profesionales y negocios para tu próximo proyecto.",
    action: "Explorar servicios",
    href: "/services",
    icon: BriefcaseBusiness,
    tone: "navy",
  },
  {
    eyebrow: "EXPLORA EL MERCADO",
    title: "Tu próximo vehículo podría estar aquí",
    description: "Mira los anuncios de vehículos disponibles y encuentra una buena oportunidad.",
    action: "Ver vehículos",
    href: "/?category=vehicles",
    icon: CarFront,
    tone: "sand",
  },
] as const;

export function PromoCarousel() {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(preference.matches);
    update();
    preference.addEventListener("change", update);
    return () => preference.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (paused || reducedMotion) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) setActive((current) => (current + 1) % banners.length);
    }, 7000);
    return () => window.clearInterval(timer);
  }, [active, paused, reducedMotion]);

  const banner = banners[active];
  const Icon = banner.icon;

  return (
    <section
      className="promo-section container"
      aria-label="Promociones de ProNSer"
      aria-roledescription="carrusel"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false);
      }}
    >
      <div className={`promo-banner promo-banner--${banner.tone}`} key={active}>
        <div className="promo-copy">
          <span className="promo-eyebrow">{banner.eyebrow}</span>
          <h2>{banner.title}</h2>
          <p>{banner.description}</p>
          <Link className="promo-action" href={banner.href}>
            {banner.action} <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </div>
        <div className="promo-art" aria-hidden="true">
          <div className="promo-art-orbit" />
          <div className="promo-art-card"><Icon strokeWidth={1.35} /></div>
          <div className="promo-art-spark promo-art-spark--one" />
          <div className="promo-art-spark promo-art-spark--two" />
        </div>
      </div>
      <div className="promo-controls" aria-label="Controles del carrusel">
        <button type="button" className="promo-arrow" aria-label="Banner anterior" onClick={() => setActive((current) => (current - 1 + banners.length) % banners.length)}>
          <ArrowLeft size={18} aria-hidden="true" />
        </button>
        <div className="promo-dots">
          {banners.map((item, index) => (
            <button
              type="button"
              key={item.title}
              className={`promo-dot${index === active ? " promo-dot--active" : ""}`}
              aria-label={`Mostrar banner ${index + 1}: ${item.eyebrow.toLowerCase()}`}
              aria-current={index === active ? "true" : undefined}
              onClick={() => setActive(index)}
            />
          ))}
        </div>
        <button type="button" className="promo-arrow" aria-label="Banner siguiente" onClick={() => setActive((current) => (current + 1) % banners.length)}>
          <ArrowRight size={18} aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
