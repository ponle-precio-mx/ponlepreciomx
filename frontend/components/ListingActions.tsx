"use client";
import { useAuth } from "@/hooks/useAuth";
import Link from "next/link";
import { Heart, Phone, Share2, X } from "lucide-react";
import { useState } from "react";

interface Item {
  id: string;
  title?: string;
  user: { id: string; name: string; phone?: string | null; email?: string | null };
}

interface ContactDetails {
  phone?: string | null;
  email?: string | null;
}

interface Props {
  item: Item;
  variant?: "icons" | "contact";
}

export function ListingActions({ item, variant = "contact" }: Props) {
  const { user } = useAuth();
  const [faved, setFaved] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [contact, setContact] = useState<ContactDetails>({
    phone: item.user.phone,
    email: item.user.email,
  });
  const [contactVisible, setContactVisible] = useState(false);
  const [contactLoading, setContactLoading] = useState(false);
  const [contactError, setContactError] = useState("");
  const [shareCopied, setShareCopied] = useState(false);

  const isOwner = user?.id === item.user.id;

  const toggleFav = async () => {
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    const next = !faved;
    setFaved(next);
    try {
      const res = await fetch("/api/favorites", {
        method: next ? "POST" : "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId: item.id }),
      });
      if (!res.ok) throw new Error("Favorite request failed");
    } catch {
      setFaved(!next);
    }
  };

  const shareListing = async () => {
    const url = window.location.href;
    const title = item.title ?? "Anuncio de Mercado";
    try {
      if (navigator.share) {
        await navigator.share({ title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setShareCopied(true);
      window.setTimeout(() => setShareCopied(false), 1800);
    } catch {
      setShareCopied(false);
    }
  };

  const showContact = async () => {
    setContactError("");
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    if (contact.phone || contact.email) {
      setContactVisible(true);
      return;
    }

    setContactLoading(true);
    try {
      const res = await fetch(`/api/items/${item.id}`);
      if (!res.ok) throw new Error("No se pudieron cargar los datos de contacto.");
      const data = await res.json();
      setContact({
        phone: data.user?.phone ?? null,
        email: data.user?.email ?? null,
      });
      setContactVisible(true);
    } catch (err) {
      setContactError(err instanceof Error ? err.message : "No se pudieron cargar los datos de contacto.");
    } finally {
      setContactLoading(false);
    }
  };

  if (variant === "icons") {
    return (
      <div className="listing-action-icons" aria-label="Acciones del anuncio">
        <button
          type="button"
          className={`listing-icon-action${faved ? " active" : ""}`}
          onClick={toggleFav}
          aria-label={faved ? "Quitar de favoritos" : "Guardar en favoritos"}
        >
          <Heart size={21} fill={faved ? "currentColor" : "none"} />
        </button>
        <button
          type="button"
          className="listing-icon-action"
          onClick={shareListing}
          aria-label="Compartir anuncio"
        >
          <Share2 size={20} />
        </button>
        {shareCopied && <span className="share-copied">Copiado</span>}
        <AuthPromptModal open={authModalOpen} onClose={() => setAuthModalOpen(false)} />
      </div>
    );
  }

  return (
    <div className="listing-contact-actions">
      {!isOwner ? (
        <button
          id="contact-seller-btn"
          type="button"
          className="btn btn-primary btn-lg btn-full"
          onClick={showContact}
          disabled={contactLoading}
        >
          <Phone size={17} />
          {contactLoading ? "Cargando..." : "Contactar vendedor"}
        </button>
      ) : (
        <Link
          href={`/listings/${item.id}/edit`}
          className="btn btn-ghost btn-full"
          id="edit-listing-btn"
        >
          Editar anuncio
        </Link>
      )}

      {contactVisible && (
        <div className="contact-info">
          <div className="contact-info-item">
            <Phone size={15} style={{ color: "var(--accent)" }} />
            <span>{contact.phone ?? "Teléfono no disponible"}</span>
          </div>
          {contact.email && (
            <div className="contact-info-item">
              <span aria-hidden="true">✉</span>
              <span>{contact.email}</span>
            </div>
          )}
        </div>
      )}

      {contactError && <p className="form-error">{contactError}</p>}
      <AuthPromptModal open={authModalOpen} onClose={() => setAuthModalOpen(false)} />
    </div>
  );
}

function AuthPromptModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;

  return (
    <div className="auth-modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="auth-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
        onClick={(event) => event.stopPropagation()}
      >
        <button type="button" className="auth-modal-close" onClick={onClose} aria-label="Cerrar">
          <X size={18} />
        </button>
        <h2 id="auth-modal-title">Inicia sesión para continuar</h2>
        <p>Necesitas una cuenta para contactar al vendedor o guardar este anuncio.</p>
        <div className="auth-modal-actions">
          <Link href="/auth/login" className="btn btn-primary btn-full">Iniciar sesión</Link>
          <Link href="/auth/register" className="btn btn-outline btn-full">Registrarse</Link>
        </div>
      </div>
    </div>
  );
}
