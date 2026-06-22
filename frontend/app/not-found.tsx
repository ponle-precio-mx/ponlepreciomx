import Link from "next/link";

export default function NotFound() {
  return (
    <div className="empty-state" style={{ minHeight: "80vh" }}>
      <span style={{ fontSize: "4rem" }}>🔍</span>
      <h3 style={{ fontSize: "1.5rem" }}>Página no encontrada</h3>
      <p>La página que buscas no existe o fue eliminada.</p>
      <Link href="/" className="btn btn-primary">Volver al inicio</Link>
    </div>
  );
}
