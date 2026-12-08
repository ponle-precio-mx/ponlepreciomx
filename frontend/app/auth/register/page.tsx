"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";

export default function RegisterPage() {
  const [form, setForm] = useState({ name: "", email: "", password: "", phone: "" });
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
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, phone: form.phone || undefined }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Error al registrarse");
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
        <h1>Crear cuenta</h1>
        <p className="subtitle">Empieza a comprar y vender en Ponle Precio</p>

        {error && <div className="alert alert-error" style={{ marginBottom: "1.25rem" }}>{error}</div>}

        <form id="register-form" onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          <div className="form-group">
            <label className="form-label" htmlFor="name">Nombre completo</label>
            <input id="name" className="form-input" placeholder="Juan García"
              required value={form.name} onChange={(e) => set("name", e.target.value)} />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="reg-email">Correo electrónico</label>
            <input id="reg-email" type="email" className="form-input" placeholder="tu@ejemplo.com"
              required value={form.email} onChange={(e) => set("email", e.target.value)} />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="reg-password">Contraseña</label>
            <input id="reg-password" type="password" className="form-input" placeholder="Mínimo 8 caracteres"
              minLength={8} required value={form.password} onChange={(e) => set("password", e.target.value)} />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="phone">
              Teléfono <span style={{ color: "var(--text-muted)", fontWeight: 400 }}>(opcional — visible para compradores autenticados)</span>
            </label>
            <input id="phone" type="tel" className="form-input" placeholder="+52 55 0000 0000"
              value={form.phone} onChange={(e) => set("phone", e.target.value)} />
          </div>
          <button id="register-submit-btn" type="submit" className="btn btn-primary btn-lg btn-full"
            disabled={loading} style={{ marginTop: "0.5rem" }}>
            {loading ? "Creando cuenta..." : "Crear cuenta"}
          </button>
        </form>

        <div className="auth-divider">— o —</div>
        <p style={{ textAlign: "center", fontSize: "0.875rem", color: "var(--text-muted)" }}>
          ¿Ya tienes cuenta?{" "}
          <Link href="/auth/login" id="go-login-link" style={{ color: "var(--accent)" }}>
            Iniciar sesión
          </Link>
        </p>
      </div>
    </div>
  );
}
