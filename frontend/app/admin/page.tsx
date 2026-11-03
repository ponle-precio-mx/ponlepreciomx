import { notFound } from "next/navigation";
import { fetchOwnerApi } from "@/lib/ownerApi";
import { AdminPanel } from "@/components/AdminPanel";
import type { AdminOverview } from "@/lib/admin";

export const metadata = { title: "Administración — ProNSer", robots: { index: false, follow: false } };
export default async function AdminPage() {
  const response = await fetchOwnerApi("/api/admin/overview");
  if (response.status === 403) notFound();
  if (!response.ok) throw new Error("No se pudo cargar el panel administrativo.");
  const initial: AdminOverview = await response.json();
  return <AdminPanel initial={initial} />;
}
