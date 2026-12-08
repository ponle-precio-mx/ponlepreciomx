"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";

export default function LoginPage() {
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { setUser } = useAuth();
  const router = useRouter();

  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Error al iniciar sesión");
      setUser(data.user);
      router.push("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Algo salió mal");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <h1>Bienvenido a Ponle Precio</h1>
        <p className="subtitle">Inicia sesión en tu cuenta de Ponle Precio para empezar a comprar y vender</p>

        {error && <div className="alert alert-error" style={{ marginBottom: "1.25rem" }}>{error}</div>}

        <form id="login-form" onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          <div className="form-group">
            <label className="form-label" htmlFor="email">Correo electrónico</label>
            <input id="email" type="email" className="form-input" placeholder="tu@ejemplo.com"
              required value={form.email} onChange={(e) => set("email", e.target.value)} />
          </div>
          <div className="form-group">
            <div className="auth-label-row">
              <label className="form-label" htmlFor="password">Contraseña</label>
              <Link href="/auth/forgot-password" className="auth-help-link">
                ¿Olvidaste tu contraseña?
              </Link>
            </div>
            <input id="password" type="password" className="form-input" placeholder="••••••••"
              required value={form.password} onChange={(e) => set("password", e.target.value)} />
          </div>
          <button id="login-submit-btn" type="submit" className="btn btn-primary btn-lg btn-full"
            disabled={loading} style={{ marginTop: "0.5rem" }}>
            {loading ? "Iniciando sesión..." : "Iniciar sesión"}
          </button>
        </form>

        <div className="auth-divider">— o —</div>
        <p style={{ textAlign: "center", fontSize: "0.875rem", color: "var(--text-muted)" }}>
          ¿No tienes cuenta?{" "}
          <Link href="/auth/register" id="go-register-link" style={{ color: "var(--accent)" }}>
            Créala gratis
          </Link>
        </p>
      </div>
    </div>
  );
}
