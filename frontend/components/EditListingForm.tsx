"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ImageUploader } from "@/components/ImageUploader";
import { listingStatusLabels, type ListingCategory, type ManagedListing } from "@/lib/listings";

export function EditListingForm({ item, categories }: { item: ManagedListing; categories: ListingCategory[] }) {
  const router = useRouter();
  const [form, setForm] = useState({
    title: item.title, description: item.description ?? "", categoryId: item.categoryId,
    price: item.price, priceType: item.priceType, condition: item.condition,
    location: item.location ?? "", status: item.status,
  });
  const [imageUrls, setImageUrls] = useState(item.images.map(image => image.url));
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState<"save" | "delete" | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const confirmButton = useRef<HTMLButtonElement>(null);
  const deleteButton = useRef<HTMLButtonElement>(null);
  const message = useRef<HTMLDivElement>(null);
  const selectedCategory = categories.find(category => category.id === form.categoryId);
  const disabled = busy !== null || uploading;

  useEffect(() => { if (confirmDelete) confirmButton.current?.focus(); }, [confirmDelete]);
  useEffect(() => { if (error || notice) message.current?.focus(); }, [error, notice]);

  const set = (key: keyof typeof form, value: string) => {
    setNotice("");
    setForm(previous => ({ ...previous, [key]: value }));
  };

  async function mutation(method: "PATCH" | "DELETE", body?: unknown) {
    const response = await fetch(`/api/items/${item.id}`, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (response.status === 401) {
      router.replace("/auth/login");
      throw new Error("Tu sesión terminó. Inicia sesión de nuevo.");
    }
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      if (typeof data.error === "string" && (data.error.includes("autorización") || data.error.includes("cupos"))) throw new Error(data.error);
      if (typeof data.error === "string" && data.error.includes("Free listing limit reached")) {
        throw new Error("Ya alcanzaste el límite de anuncios activos en esa categoría. Marca otro como vendido o guárdalo como borrador antes de activar este anuncio.");
      }
      if (response.status === 403) throw new Error("Solo el propietario puede modificar este anuncio.");
      if (response.status === 404) throw new Error("El anuncio ya no está disponible.");
      throw new Error(method === "DELETE" ? "No se pudo eliminar el anuncio. Inténtalo de nuevo." : "No se pudieron guardar los cambios. Revisa los campos e inténtalo de nuevo.");
    }
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (disabled) return;
    setError("");
    setNotice("");
    if (imageUrls.length === 0) { setError("Se requiere al menos una foto."); return; }
    setBusy("save");
    try {
      await mutation("PATCH", { ...form, price: form.priceType === "free" ? 0 : Number(form.price), imageUrls });
      setNotice("Cambios guardados. Estado: " + listingStatusLabels[form.status] + ".");
      router.refresh();
    } catch (error) {
      setError(error instanceof Error ? error.message : "No se pudieron guardar los cambios.");
    } finally { setBusy(null); }
  }

  async function remove() {
    if (disabled) return;
    setBusy("delete");
    setError("");
    setNotice("");
    try {
      await mutation("DELETE");
      // A fresh navigation also clears any cached owner-list response.
      window.location.assign("/listings/manage");
    } catch (error) {
      setError(error instanceof Error ? error.message : "No se pudo eliminar el anuncio.");
      setBusy(null);
    }
  }

  return (
    <div className="container listing-editor-page">
      <div className="page-header">
        <h1>Editar anuncio</h1>
        <Link href="/listings/manage" className="btn btn-ghost btn-sm">Mis anuncios</Link>
      </div>
      {error && <div ref={message} tabIndex={-1} className="alert alert-error listing-editor-message" role="alert">{error}</div>}
      {notice && <div ref={message} tabIndex={-1} className="listing-editor-notice" role="status">{notice}</div>}
      {item.publicationExpiresAt && <p className="listing-editor-notice">Vigencia hasta {new Date(item.publicationExpiresAt).toLocaleString("es-MX")}. Al vencer, se oculta y tienes siete días para renovar antes de eliminar únicamente este anuncio.</p>}
      {item.status === "active" && !item.isPublic && <p role="status">Este anuncio está oculto. Contacta al equipo para revisar o renovar su autorización.</p>}

      <form id="edit-listing-form" onSubmit={save} aria-busy={disabled}>
        <fieldset className="listing-editor-fields" disabled={busy !== null}>
          <div className="form-group">
            <label className="form-label">Fotos *</label>
            <ImageUploader value={imageUrls} onChange={urls => { setNotice(""); setImageUrls(urls); }} disabled={busy !== null} onUploadingChange={setUploading} />
            <p className="form-hint">La primera foto es la portada. Puedes conservar las fotos, quitar alguna o agregar nuevas.</p>
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="edit-title">Título *</label>
            <input id="edit-title" className="form-input" minLength={3} maxLength={150} required value={form.title} onChange={event => set("title", event.target.value)} />
            <span className="form-hint">{form.title.length}/150</span>
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="edit-description">Descripción</label>
            <textarea id="edit-description" className="form-textarea" maxLength={5000} value={form.description} onChange={event => set("description", event.target.value)} />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="edit-category">Categoría *</label>
            <select id="edit-category" className="form-select" required value={form.categoryId} onChange={event => set("categoryId", event.target.value)}>
              {categories.map(category => <option key={category.id} value={category.id}>{category.icon} {category.name}</option>)}
            </select>
            {selectedCategory && ["vehicles", "real-estate"].includes(selectedCategory.slug) && <p className="form-hint">Requiere autorización vigente del equipo o cupos disponibles en la categoría. Puedes enviarlo como pendiente de autorización.</p>}
          </div>
          <div className="listing-editor-columns">
            <div className="form-group">
              <label className="form-label" htmlFor="edit-price">Precio (MXN) *</label>
              <input id="edit-price" className="form-input" type="number" min="0" step="0.01" required={form.priceType !== "free"} disabled={form.priceType === "free"} value={form.priceType === "free" ? "0" : form.price} onChange={event => set("price", event.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="edit-price-type">Tipo de precio</label>
              <select id="edit-price-type" className="form-select" value={form.priceType} onChange={event => set("priceType", event.target.value)}>
                <option value="fixed">Precio fijo</option><option value="negotiable">Negociable</option><option value="free">Gratis</option>
              </select>
            </div>
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="edit-condition">Condición *</label>
            <select id="edit-condition" className="form-select" value={form.condition} required onChange={event => set("condition", event.target.value)}>
              <option value="new">Nuevo</option><option value="like_new">Como nuevo</option><option value="good">Bueno</option><option value="fair">Regular</option><option value="poor">Deteriorado</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="edit-location">Ubicación</label>
            <input id="edit-location" className="form-input" maxLength={200} value={form.location} onChange={event => set("location", event.target.value)} />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="edit-status">Estado del anuncio</label>
            <select id="edit-status" className="form-select" value={form.status} onChange={event => set("status", event.target.value)}>
              <option value="active">Activo — requiere acceso vigente en categorías de pago</option><option value="sold">Vendido</option><option value="draft">Borrador — solo visible para ti</option>{(selectedCategory && ["vehicles", "real-estate"].includes(selectedCategory.slug) || item.status === "pending") && <option value="pending">Solicitar autorización</option>}
            </select>
            <p className="form-hint">Elige Vendido para retirarlo del marketplace o Activo para volver a publicarlo. Guarda los cambios para aplicar el estado.</p>
          </div>
          <button id="save-listing-btn" className="btn btn-primary btn-lg btn-full" type="submit" disabled={disabled}>{busy === "save" ? "Guardando..." : uploading ? "Espera a que terminen de subir las fotos" : "Guardar cambios"}</button>
          <div className="listing-editor-links">
            <Link href="/listings/manage" className="btn btn-ghost">Cancelar</Link>
            {item.isPublic && <Link href={`/listings/${item.id}`} className="btn btn-outline">Ver anuncio</Link>}
          </div>
        </fieldset>
      </form>

      <section className="listing-editor-delete" aria-labelledby="delete-listing-title">
        <h2 id="delete-listing-title">Eliminar anuncio</h2>
        <p>El anuncio dejará de aparecer en el marketplace y en Mis anuncios.</p>
        <button ref={deleteButton} type="button" className="btn btn-danger" disabled={disabled} aria-expanded={confirmDelete} onClick={() => setConfirmDelete(true)}>Eliminar anuncio</button>
        {confirmDelete && <div className="listing-delete-confirm" role="group" aria-label="Confirmar eliminación">
          <p>¿Quieres eliminar este anuncio?</p>
          <div className="listing-editor-links">
            <button ref={confirmButton} id="confirm-delete-listing-btn" type="button" className="btn btn-danger" disabled={disabled} onClick={remove}>{busy === "delete" ? "Eliminando..." : "Sí, eliminar anuncio"}</button>
            <button type="button" className="btn btn-ghost" disabled={disabled} onClick={() => { setConfirmDelete(false); deleteButton.current?.focus(); }}>Conservar anuncio</button>
          </div>
        </div>}
      </section>
    </div>
  );
}
