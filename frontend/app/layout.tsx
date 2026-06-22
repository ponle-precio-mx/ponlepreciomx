import type { Metadata } from "next";
import "./globals.css";
import { Navbar } from "@/components/Navbar";
import { AuthProvider } from "@/components/AuthProvider";

export const metadata: Metadata = {
  title: "Mercado — Compra y Vende Localmente",
  description: "Descubre grandes ofertas en electrónica, muebles, vehículos y más. Publica tus artículos gratis y conecta con compradores en tu zona.",
  keywords: "mercado, compra, venta, local, anuncios, segunda mano",
  openGraph: {
    title: "Mercado — Compra y Vende Localmente",
    description: "Descubre grandes ofertas cerca de ti.",
    type: "website",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>
        <AuthProvider>
          <Navbar />
          <main>{children}</main>
        </AuthProvider>
      </body>
    </html>
  );
}
