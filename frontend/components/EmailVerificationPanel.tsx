"use client";
import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";

interface Props {
  profileUserId: string;
  emailVerified: boolean;
}

export function EmailVerificationPanel({ profileUserId, emailVerified }: Props) {
  const { user } = useAuth();
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "verified" | "error">(
    emailVerified ? "verified" : "idle",
  );
  const [message, setMessage] = useState("");

  const isOwner = user?.id === profileUserId;
  if (!isOwner) return null;

  const sendVerification = async () => {
    setStatus("sending");
    setMessage("");
    try {
      const res = await fetch("/api/users/me/email-verification/start", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "No se pudo enviar el correo.");
      setStatus(data.alreadyVerified ? "verified" : "sent");
      setMessage(data.message ?? "Te enviamos un enlace de verificacion.");
    } catch (err) {
      setStatus("error");
      setMessage(err instanceof Error ? err.message : "No se pudo enviar el correo.");
    }
  };

  return (
    <section className="profile-verification-panel" aria-labelledby="verification-title">
      <div>
        <h2 id="verification-title">Verificaciones</h2>
        <p>Confirma tu correo para mostrar una insignia de confianza en tu perfil.</p>
      </div>

      <div className="profile-verification-row">
        <div className={`trust-badge${status === "verified" ? " verified" : ""}`}>
          <span className="trust-badge-icon" aria-hidden="true">✉</span>
          <span>{status === "verified" ? "Correo confirmado" : "Correo pendiente"}</span>
        </div>

        {status !== "verified" && (
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={sendVerification}
            disabled={status === "sending"}
          >
            {status === "sending" ? "Enviando..." : "Verificar correo"}
          </button>
        )}
      </div>

      {message && (
        <p className={status === "error" ? "form-error" : "profile-verification-message"}>
          {message}
        </p>
      )}
    </section>
  );
}
