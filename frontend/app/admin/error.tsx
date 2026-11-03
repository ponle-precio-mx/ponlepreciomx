"use client";
import Link from "next/link";
export default function AdminError({ reset }: { reset: () => void }) {
  return <div className="container empty-state"><h1>No se pudo cargar el panel</h1><p>Comprueba tu sesión y vuelve a intentarlo.</p><button className="btn btn-primary" onClick={reset}>Reintentar</button><Link href="/" className="btn btn-ghost">Volver al inicio</Link></div>;
}
