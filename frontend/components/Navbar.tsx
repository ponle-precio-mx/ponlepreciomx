"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { Heart, Plus, User, Search, LogOut } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";

export function Navbar() {
  const [query, setQuery] = useState("");
  const router = useRouter();
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const isServices = pathname.startsWith("/services");

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const search = query.trim();
    if (!search) return;
    router.push(`${isServices ? "/services" : "/"}?q=${encodeURIComponent(search)}`);
  };

  return (
    <nav className="navbar">
      <div className="container">
        <div className="navbar-top">
          <Link href="/" className="navbar-logo">
            ProNSer
          </Link>

          <div className="navbar-tabs" aria-label="Secciones principales">
            <Link href="/" className={!isServices ? "active" : ""}>En venta</Link>
            <Link href="/services" className={isServices ? "active" : ""}>Servicios</Link>
          </div>

          <div className="navbar-search" style={{ display: "flex" }}>
            <form onSubmit={handleSearch} style={{ width: "100%" }}>
              <div className="search-input-wrap">
                <Search className="search-icon" />
                <input
                  id="global-search"
                  className="search-input"
                  placeholder={isServices ? "Buscar servicios..." : "Buscar producto..."}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>
            </form>
          </div>

          <div className="navbar-actions">
            {user ? (
              <>
                <Link
                  href="/listings/new"
                  className="btn btn-primary btn-sm"
                  id="nav-post-btn"
                >
                  <Plus size={15} /> Publicar
                </Link>
                <Link
                  href="/favorites"
                  className="nav-icon-btn"
                  aria-label="Favoritos"
                  id="nav-favorites-btn"
                >
                  <Heart size={18} />
                </Link>
                <Link
                  href={`/users/${user.id}`}
                  className="nav-icon-btn"
                  aria-label="Perfil"
                  id="nav-profile-btn"
                >
                  <User size={18} />
                </Link>
                <button
                  id="nav-logout-btn"
                  className="nav-icon-btn"
                  aria-label="Cerrar sesion"
                  onClick={logout}
                >
                  <LogOut size={18} />
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/auth/login"
                  className="btn btn-ghost btn-sm"
                  id="nav-login-btn"
                  style={{
                    borderColor: "var(--accent)",
                    color: "var(--accent)",
                  }}
                >
                  Iniciar sesion
                </Link>
                <Link
                  href="/auth/register"
                  className="btn btn-primary btn-sm"
                  id="nav-register-btn"
                >
                  Registrarse
                </Link>
              </>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}
