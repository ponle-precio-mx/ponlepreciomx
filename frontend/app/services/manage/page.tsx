"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ImageUploader } from "@/components/ImageUploader";
import { useAuth } from "@/hooks/useAuth";
import { serviceCategories } from "@/lib/serviceCategories";

interface ServiceProfile {
  publication?: { id: string; status: string; expiresAt: string | null; content: Partial<ServiceProfile> } | null;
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
}

export default function ManageServicePage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [service, setService] = useState<ServiceProfile | null>(null);
  const [logoUrls, setLogoUrls] = useState<string[]>([]);
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [logoUploading, setLogoUploading] = useState(false);
  const [projectsUploading, setProjectsUploading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [form, setForm] = useState({
    businessName: "",
    category: "",
    headline: "",
    description: "",
    skills: "",
    startingPrice: "",
    pricingUnit: "servicio",
    phone: "",
    whatsapp: "",
    location: "",
    yearsInBusiness: "",
    responseTime: "",
  });

  useEffect(() => {
    if (!loading && !user) router.push("/auth/login");
  }, [loading, router, user]);

  useEffect(() => {
    if (!user) return;

    let cancelled = false;
    async function loadService() {
      setError("");
      try {
        const res = await fetch("/api/services/me");
        const data = await res.json().catch(() => ({}));
        if (cancelled) return;

        if (res.status === 404) {
          setError("Tu cuenta todavia no tiene una seccion de servicios asignada. Contactanos para activarla.");
          return;
        }

        if (!res.ok) throw new Error(data.error ?? "No se pudo cargar tu servicio");

        const profile = data as ServiceProfile;
        setService(profile);
        const edit = profile.publication ? { ...profile, ...profile.publication.content } : { ...profile, headline: "", description: "", skills: [], projectImageUrls: [], startingPrice: null, responseTime: "" };
        setLogoUrls(edit.logoUrl ? [edit.logoUrl] : []);
        setImageUrls(edit.projectImageUrls ?? []);
        setForm({
          businessName: edit.businessName ?? "",
          category: edit.category ?? "",
          headline: edit.headline ?? "",
          description: edit.description ?? "",
          skills: (edit.skills ?? []).join("\n"),
          startingPrice: edit.startingPrice ? String(edit.startingPrice) : "",
          pricingUnit: edit.pricingUnit ?? "servicio",
          phone: edit.phone ?? "",
          whatsapp: edit.whatsapp ?? "",
          location: edit.location ?? "",
          yearsInBusiness: edit.yearsInBusiness != null ? String(edit.yearsInBusiness) : "",
          responseTime: edit.responseTime ?? "",
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : "Algo salio mal");
      }
    }

    loadService();
    return () => {
      cancelled = true;
    };
  }, [user]);

  const set = (key: string, value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting || logoUploading || projectsUploading) return;
    setSubmitting(true);
    setError("");
    setNotice("");

    try {
      const res = await fetch(service?.publication ? "/api/services/me" : "/api/services/me/publication", {
        method: service?.publication ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          logoUrl: logoUrls[0] ?? null,
          headline: form.headline || null,
          description: form.description || null,
          skills: form.skills || null,
          projectImageUrls: imageUrls.join("\n") || null,
          startingPrice: form.startingPrice ? Number(form.startingPrice) : null,
          phone: form.phone || null,
          whatsapp: form.whatsapp || null,
          location: form.location || null,
          yearsInBusiness: form.yearsInBusiness ? Number(form.yearsInBusiness) : null,
          responseTime: form.responseTime || null,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "No se pudo guardar el servicio");
      setService(data);
      setNotice(service?.publication ? "Servicio actualizado. La publicación depende de su autorización vigente." : "Nueva publicación enviada para autorización. Tu perfil de negocio se conserva.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Algo salio mal");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return null;

  return (
    <div className="container" style={{ maxWidth: 760, paddingTop: "2rem", paddingBottom: "4rem" }}>
      <div className="page-header">
        <div>
          <h1>Mi servicio</h1>
          <p className="form-hint">Tu perfil de negocio se conserva. Su publicación requiere autorización y vigencia del equipo.</p>
        </div>
        <Link href="/services" className="btn btn-ghost btn-sm">Volver</Link>
      </div>

      {error && <div className="alert alert-error" style={{ marginBottom: "1.25rem" }}>{error}</div>}
      {notice && <div className="alert alert-success" style={{ marginBottom: "1.25rem" }}>{notice}</div>}
      {service && <div className="admin-section"><p>{service.publication ? service.publication.expiresAt ? `Vencimiento: ${new Date(service.publication.expiresAt).toLocaleString("es-MX")}. Al vencer se oculta y tienes siete días para renovar antes de eliminar la publicación.` : "Publicación pendiente de autorización." : "No tienes una publicación conservada. Ingresa los datos para crear una nueva y solicitar autorización."}</p>{service.publication?.status === "active" && <button className="btn btn-outline" type="button" disabled={submitting} onClick={async () => { setSubmitting(true); setError(""); try { const res = await fetch("/api/services/me/publication/withdraw", { method: "POST" }); if (!res.ok) throw new Error("No se pudo retirar la publicación."); setService(await (await fetch("/api/services/me", { cache: "no-store" })).json()); setNotice("Publicación retirada. Una renovación no la volverá a publicar automáticamente."); } catch (err) { setError(err instanceof Error ? err.message : "No se pudo retirar."); } finally { setSubmitting(false); } }}>Retirar publicación</button>}</div>}

      {!service && !error ? (
        <div className="empty-state">
          <h3>Cargando servicio</h3>
        </div>
      ) : service ? (
        <form className="service-manage-form" onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label" htmlFor="business-name">Nombre del negocio</label>
            <input id="business-name" className="form-input" value={form.businessName} required maxLength={140} onChange={(e) => set("businessName", e.target.value)} />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="service-category">Categoria</label>
            <input id="service-category" className="form-input" list="service-category-options" value={form.category} required maxLength={120} onChange={(e) => set("category", e.target.value)} />
            <datalist id="service-category-options">{serviceCategories.map((name) => <option key={name} value={name} />)}</datalist>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="headline">Frase corta</label>
            <input id="headline" className="form-input" value={form.headline} maxLength={180} onChange={(e) => set("headline", e.target.value)} />
          </div>

          <div className="form-group">
            <label className="form-label">Logo o imagen del servicio</label>
            <p className="form-hint">Esta imagen identificara tu negocio en la lista de servicios.</p>
            <ImageUploader value={logoUrls} onChange={setLogoUrls} maxFiles={1} disabled={submitting} onUploadingChange={setLogoUploading} />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="description">Introduccion</label>
            <textarea id="description" className="form-textarea" value={form.description} maxLength={5000} onChange={(e) => set("description", e.target.value)} />
          </div>

          <div className="form-group">
            <label className="form-label">Proyectos destacados</label>
            <ImageUploader value={imageUrls} onChange={setImageUrls} maxFiles={6} disabled={submitting} onUploadingChange={setProjectsUploading} />
          </div>

          <div className="service-form-grid">
            <div className="form-group">
              <label className="form-label" htmlFor="price">Precio desde</label>
              <input id="price" className="form-input" type="number" min="0" step="0.01" value={form.startingPrice} onChange={(e) => set("startingPrice", e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="pricing-unit">Unidad</label>
              <input id="pricing-unit" className="form-input" value={form.pricingUnit} maxLength={40} onChange={(e) => set("pricingUnit", e.target.value)} />
            </div>
          </div>

          <div className="service-form-grid">
            <div className="form-group">
              <label className="form-label" htmlFor="phone">Telefono para llamadas</label>
              <input id="phone" className="form-input" value={form.phone} maxLength={20} onChange={(e) => set("phone", e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="whatsapp">WhatsApp</label>
              <input id="whatsapp" className="form-input" value={form.whatsapp} maxLength={20} onChange={(e) => set("whatsapp", e.target.value)} />
            </div>
          </div>

          <div className="service-form-grid">
            <div className="form-group">
              <label className="form-label" htmlFor="location">Ubicacion</label>
              <input id="location" className="form-input" value={form.location} maxLength={200} onChange={(e) => set("location", e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="years">Anos en el negocio</label>
              <input id="years" className="form-input" type="number" min="0" max="150" value={form.yearsInBusiness} onChange={(e) => set("yearsInBusiness", e.target.value)} />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="response-time">Tiempo de respuesta</label>
            <input id="response-time" className="form-input" placeholder="Ej.: Responde en pocos minutos" value={form.responseTime} maxLength={120} onChange={(e) => set("responseTime", e.target.value)} />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="skills">Especialidades</label>
            <textarea id="skills" className="form-textarea" placeholder="Una especialidad por linea" value={form.skills} maxLength={1000} onChange={(e) => set("skills", e.target.value)} />
          </div>

          <button className="btn btn-primary btn-lg btn-full" type="submit" disabled={submitting || logoUploading || projectsUploading}>
            {submitting ? "Guardando..." : logoUploading || projectsUploading ? "Espera a que terminen las fotos" : service.publication ? "Guardar servicio" : "Crear publicación y solicitar autorización"}
          </button>
        </form>
      ) : null}
    </div>
  );
}
