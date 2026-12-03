import type { Metadata, Viewport } from "next";
import { Barlow_Condensed, Inter } from "next/font/google";
import { SiteHeader } from "@/components/SiteHeader";
import { FollowBanner, FooterSocials } from "@/components/Socials";
import { CLUB } from "@/lib/config";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const barlow = Barlow_Condensed({
  variable: "--font-barlow",
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: { default: "Aguadulce 1848 Analytics", template: "%s · Aguadulce 1848" },
  description: "Estadísticas y análisis con IA de los partidos de Aguadulce 1848 en EA SPORTS FC Clubes Pro.",
};

export const viewport: Viewport = { themeColor: "#0a1628" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${inter.variable} ${barlow.variable} h-full antialiased`}>
      <body className="bg-stadium min-h-full flex flex-col font-sans">
        <div className="pitch-lines pointer-events-none fixed inset-0 -z-0" aria-hidden />
        <SiteHeader />
        <main className="relative z-10 mx-auto w-full max-w-7xl flex-1 px-4 pb-20 sm:px-6">{children}</main>
        <FollowBanner />
        <footer className="relative z-10 border-t border-white/5 py-8 text-center text-xs text-ink-3">
          <FooterSocials />
          <p className="mt-4">{CLUB.name} Analytics · Datos de EA SPORTS FC Clubes Pro (API no oficial)</p>
          <p className="mt-1">Proyecto de aficionados, sin afiliación con EA.</p>
        </footer>
      </body>
    </html>
  );
}
