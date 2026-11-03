"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { Heart, Plus, User, Search, LogOut, ClipboardList, Shield, BriefcaseBusiness } from "lucide-react";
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
    const params = new URLSearchParams(pathname === "/" ? window.location.search : "");
    params.set("q", search);
    router.push(`${isServices ? "/services" : "/"}?${params}`);
  };

  return (
    <nav className="navbar">
      <div className="container">
        <div className="navbar-top">
          <Link href="/" className="navbar-logo">
            Ponle Precio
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
                {user.role === "admin" && <Link href="/admin" className="nav-icon-btn" aria-label="Administración" title="Administración" id="nav-admin-btn"><Shield size={18} /></Link>}
                <Link href="/services/manage" className="nav-icon-btn" aria-label="Mi servicio" title="Mi servicio"><BriefcaseBusiness size={18} /></Link>
                <Link
                  href="/listings/new"
                  className="btn btn-primary btn-sm"
                  id="nav-post-btn"
                >
                  <Plus size={15} /> Publicar
                </Link>
                <Link href="/listings/manage" className="nav-icon-btn" aria-label="Mis anuncios" title="Mis anuncios" id="nav-manage-listings-btn">
                  <ClipboardList size={18} />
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
