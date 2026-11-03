"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { ImageUploader } from "@/components/ImageUploader";
import Link from "next/link";

interface Category { id: string; name: string; slug: string; icon?: string | null; hasLimit: boolean; freeLimit?: number | null; }

export default function NewListingPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [categories, setCategories] = useState<Category[]>([]);
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    title: "", description: "", price: "", priceType: "fixed",
    condition: "", categoryId: "", location: "",
  });

  useEffect(() => {
    if (!loading && !user) router.push("/auth/login");
  }, [user, loading, router]);

  useEffect(() => {
    fetch("/api/categories").then((r) => r.json()).then(setCategories);
  }, []);

  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (imageUrls.length === 0) { setError("Se requiere al menos una foto."); return; }
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, price: parseFloat(form.price) || 0, imageUrls }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Error al crear el anuncio");
      router.push(data.status === "pending" ? "/listings/manage" : `/listings/${data.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Algo salió mal");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return null;

  const selectedCat = categories.find((c) => c.id === form.categoryId);

  return (
    <div className="container" style={{ maxWidth: 720, paddingTop: "2rem", paddingBottom: "4rem" }}>
      <div className="page-header">
        <h1>Publicar anuncio</h1>
        <Link href="/" className="btn btn-ghost btn-sm">Cancelar</Link>
      </div>

      {error && <div className="alert alert-error" style={{ marginBottom: "1.25rem" }}>{error}</div>}

      <form id="create-listing-form" onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
        <div className="form-group">
          <label className="form-label">
            Fotos <span style={{ color: "var(--accent)" }}>*</span>
          </label>
          <ImageUploader value={imageUrls} onChange={setImageUrls} />
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="category">
            Categoría <span style={{ color: "var(--accent)" }}>*</span>
          </label>
          <select id="category" className="form-select" value={form.categoryId} required
            onChange={(e) => set("categoryId", e.target.value)}>
            <option value="">Selecciona una categoría</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.icon} {c.name} {["vehicles", "real-estate"].includes(c.slug) ? "(requiere autorización)" : ""}</option>
            ))}
          </select>
          {selectedCat && ["vehicles", "real-estate"].includes(selectedCat.slug) && (
            <p className="form-hint" style={{ color: "var(--warning)" }}>
              {selectedCat.name} requiere autorización del equipo. Sin cupos vigentes, tu anuncio quedará pendiente de aprobación. Al vencer, se ocultará y tendrás siete días para renovar antes de que se elimine.
            </p>
          )}
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="title">
            Título <span style={{ color: "var(--accent)" }}>*</span>
          </label>
          <input id="title" className="form-input" placeholder="Ej.: iPhone 14 Pro 256GB Negro Espacial"
            maxLength={150} required value={form.title} onChange={(e) => set("title", e.target.value)} />
          <span className="form-hint">{form.title.length}/150</span>
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="description">Descripción</label>
          <textarea id="description" className="form-textarea"
            placeholder="Describe tu artículo: estado, qué incluye, motivo de venta..."
            value={form.description} onChange={(e) => set("description", e.target.value)} />
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
          <div className="form-group">
            <label className="form-label" htmlFor="price">
              Precio (MXN) <span style={{ color: "var(--accent)" }}>*</span>
            </label>
            <input id="price" className="form-input" type="number" min="0" step="0.01"
              placeholder="0.00" required={form.priceType !== "free"}
              value={form.price} onChange={(e) => set("price", e.target.value)} />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="price-type">Tipo de precio</label>
            <select id="price-type" className="form-select" value={form.priceType}
              onChange={(e) => set("priceType", e.target.value)}>
              <option value="fixed">Precio fijo</option>
              <option value="negotiable">Negociable</option>
              <option value="free">Gratis</option>
            </select>
          </div>
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="condition">
            Estado <span style={{ color: "var(--accent)" }}>*</span>
          </label>
          <select id="condition" className="form-select" value={form.condition} required
            onChange={(e) => set("condition", e.target.value)}>
            <option value="">Selecciona el estado</option>
            <option value="new">Nuevo</option>
            <option value="like_new">Como nuevo</option>
            <option value="good">Bueno</option>
            <option value="fair">Regular</option>
            <option value="poor">Deteriorado</option>
          </select>
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="location">Ubicación</label>
          <input id="location" className="form-input" placeholder="Ciudad, Estado (ej.: Ciudad de México, CDMX)"
            value={form.location} onChange={(e) => set("location", e.target.value)} />
        </div>

        <button id="submit-listing-btn" type="submit" className="btn btn-primary btn-lg btn-full" disabled={submitting}>
          {submitting ? "Publicando..." : "Publicar anuncio"}
        </button>
      </form>
    </div>
  );
}
