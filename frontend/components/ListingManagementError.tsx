"use client";
import Link from "next/link";

export function ListingManagementError({ reset }: { reset: () => void }) {
  return <div className="container"><div className="empty-state" role="alert">
    <h2>No pudimos cargar tus anuncios</h2><p>Inténtalo de nuevo en unos momentos.</p>
    <div className="listing-editor-links"><button className="btn btn-primary" onClick={reset}>Reintentar</button><Link href="/" className="btn btn-ghost">Volver al inicio</Link></div>
  </div></div>;
}
