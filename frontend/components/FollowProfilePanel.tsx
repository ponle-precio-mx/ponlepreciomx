"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";

interface Props {
  profileUserId: string;
  initialFollowersCount: number;
  followingCount: number;
}

export function FollowProfilePanel({ profileUserId, initialFollowersCount, followingCount }: Props) {
  const { user, loading } = useAuth();
  const [followersCount, setFollowersCount] = useState(initialFollowersCount);
  const [following, setFollowing] = useState(false);
  const [checking, setChecking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const isOwner = user?.id === profileUserId;

  useEffect(() => {
    setFollowersCount(initialFollowersCount);
  }, [initialFollowersCount]);

  useEffect(() => {
    if (!user || isOwner) {
      setFollowing(false);
      return;
    }

    let cancelled = false;
    async function loadFollowStatus() {
      setChecking(true);
      setError("");
      try {
        const res = await fetch(`/api/users/${profileUserId}/follow-status`);
        if (!res.ok) throw new Error("No se pudo cargar el seguimiento.");
        const data = await res.json();
        if (!cancelled) setFollowing(Boolean(data.following));
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "No se pudo cargar el seguimiento.");
      } finally {
        if (!cancelled) setChecking(false);
      }
    }

    loadFollowStatus();
    return () => { cancelled = true; };
  }, [user, isOwner, profileUserId]);

  const toggleFollow = async () => {
    if (!user || isOwner) return;
    const next = !following;
    setSaving(true);
    setError("");
    setFollowing(next);
    setFollowersCount((count) => Math.max(0, count + (next ? 1 : -1)));

    try {
      const res = await fetch(`/api/users/${profileUserId}/follow`, {
        method: next ? "POST" : "DELETE",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "No se pudo actualizar el seguimiento.");
      }
    } catch (err) {
      setFollowing(!next);
      setFollowersCount((count) => Math.max(0, count + (next ? -1 : 1)));
      setError(err instanceof Error ? err.message : "No se pudo actualizar el seguimiento.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="profile-social-panel" aria-label="Seguidores del usuario">
      <div className="profile-social-stats">
        <div>
          <strong>{followersCount}</strong>
          <span>Seguidores</span>
        </div>
        <div>
          <strong>{followingCount}</strong>
          <span>Siguiendo</span>
        </div>
      </div>

      {!loading && !isOwner && (
        user ? (
          <button
            type="button"
            className={`btn ${following ? "btn-outline" : "btn-primary"} btn-sm`}
            onClick={toggleFollow}
            disabled={checking || saving}
          >
            {saving ? "Guardando..." : following ? "Siguiendo" : "Seguir"}
          </button>
        ) : (
          <Link href="/auth/login" className="btn btn-outline btn-sm">
            Inicia sesion para seguir
          </Link>
        )
      )}

      {error && <p className="form-error">{error}</p>}
    </section>
  );
}
