"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

export function VerifyEmailClient() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const [status, setStatus] = useState<"checking" | "success" | "error">("checking");
  const [message, setMessage] = useState("Verificando tu correo...");

  useEffect(() => {
    let cancelled = false;

    async function verify() {
      if (!token) {
        setStatus("error");
        setMessage("El enlace de verificacion no es valido.");
        return;
      }

      try {
        const res = await fetch("/api/users/email-verification/confirm", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "No se pudo verificar el correo.");
        if (cancelled) return;
        setStatus("success");
        setMessage("Tu correo fue verificado correctamente.");
      } catch (err) {
        if (cancelled) return;
        setStatus("error");
        setMessage(err instanceof Error ? err.message : "No se pudo verificar el correo.");
      }
    }

    verify();
    return () => { cancelled = true; };
  }, [token]);

  return (
    <div className="auth-page">
      <div className="auth-card">
        <h1>Verificacion de correo</h1>
        <p className="subtitle">{message}</p>
        {status === "checking" && <div className="skeleton" style={{ height: 10, borderRadius: 999 }} />}
        {status === "success" && <Link href="/" className="btn btn-primary btn-full">Ir al inicio</Link>}
        {status === "error" && <Link href="/auth/login" className="btn btn-outline btn-full">Iniciar sesion</Link>}
      </div>
    </div>
  );
}
