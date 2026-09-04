"use client";

import Link from "next/link";
import { useState } from "react";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "No se pudo enviar el correo.");
      setMessage(data.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo enviar el correo.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <h1>Recupera tu contraseña</h1>
        <p className="subtitle">Te enviaremos un enlace al correo registrado en tu cuenta.</p>

        {error && <div className="alert alert-error auth-message">{error}</div>}
        {message ? (
          <>
            <div className="alert alert-success auth-message">{message}</div>
            <Link href="/auth/login" className="btn btn-outline btn-full">Volver al login</Link>
          </>
        ) : (
          <form onSubmit={handleSubmit} className="auth-form">
            <div className="form-group">
              <label className="form-label" htmlFor="recovery-email">Correo electrónico</label>
              <input
                id="recovery-email"
                type="email"
                className="form-input"
                placeholder="tu@ejemplo.com"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-primary btn-lg btn-full" disabled={loading}>
              {loading ? "Enviando..." : "Enviar enlace"}
            </button>
            <Link href="/auth/login" className="btn btn-ghost btn-full">Cancelar</Link>
          </form>
        )}
      </div>
    </div>
  );
}
