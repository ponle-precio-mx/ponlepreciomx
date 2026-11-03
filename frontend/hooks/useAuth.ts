"use client";
import { createContext, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

interface AuthUser {
  id: string;
  name: string;
  email: string;
  role?: "user" | "admin";
  emailVerified?: boolean;
  phoneVerified?: boolean;
}
interface AuthCtx { user: AuthUser | null; loading: boolean; setUser: (u: AuthUser | null) => void; logout: () => void; }

export const AuthContext = createContext<AuthCtx>({
  user: null, loading: true, setUser: () => {}, logout: () => {},
});

export function useAuth() { return useContext(AuthContext); }

export function useAuthProvider() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    const stored = sessionStorage.getItem("marketplace_user");
    if (stored) { try { setUser(JSON.parse(stored)); } catch {} }

    let cancelled = false;
    async function verifySession() {
      try {
        const res = await fetch("/api/auth/me");
        if (!res.ok) throw new Error("Invalid session");
        const data = await res.json();
        if (cancelled) return;
        setUser(data.user);
        sessionStorage.setItem("marketplace_user", JSON.stringify(data.user));
      } catch {
        if (cancelled) return;
        setUser(null);
        sessionStorage.removeItem("marketplace_user");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    verifySession();
    return () => { cancelled = true; };
  }, []);

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    sessionStorage.removeItem("marketplace_user");
    setUser(null);
    router.push("/");
  };

  const setUserAndStore = (u: AuthUser | null) => {
    setUser(u);
    if (u) sessionStorage.setItem("marketplace_user", JSON.stringify(u));
    else sessionStorage.removeItem("marketplace_user");
  };

  return { user, loading, setUser: setUserAndStore, logout };
}
