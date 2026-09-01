"use client";

import Link from "next/link";
import { Pencil } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";

interface Props {
  profileUserId: string;
}

export function EditServiceButton({ profileUserId }: Props) {
  const { user, loading } = useAuth();

  if (loading || user?.id !== profileUserId) return null;

  return (
    <Link href="/services/manage" className="btn btn-primary btn-sm">
      <Pencil size={14} /> Editar
    </Link>
  );
}
