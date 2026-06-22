"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Heart, Plus, User, Search, LogOut } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";

export function Navbar() {
  const [query, setQuery] = useState("");
  const router = useRouter();
  const { user, logout } = useAuth();

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim()) router.push(`/?q=${encodeURIComponent(query.trim())}`);
  };

  return (
    <nav className="navbar">
      <div className="container">
        <div className="navbar-top">
          <Link href="/" className="navbar-logo">
            Nombre de la App
          </Link>

          <div className="navbar-search" style={{ display: "flex" }}>
            <form onSubmit={handleSearch} style={{ width: "100%" }}>
              <div className="search-input-wrap">
                <Search className="search-icon" />
                <input
                  id="global-search"
                  className="search-input"
                  placeholder="Buscar producto..."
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
                  aria-label="Cerrar sesión"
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
                  Iniciar sesión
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
