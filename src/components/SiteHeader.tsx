"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useState } from "react";

const LINKS = [
  { href: "/", label: "Inicio" },
  { href: "/partidos", label: "Partidos" },
  { href: "/jugadores", label: "Jugadores" },
  { href: "/liga", label: "Liga" },
];
// /admin no aparece en el menú: los administradores entran escribiendo la dirección.

export function SiteHeader() {
  return (
    <Suspense fallback={<HeaderView path="" />}>
      <ActiveHeader />
    </Suspense>
  );
}

function ActiveHeader() {
  return <HeaderView path={usePathname()} />;
}

function HeaderView({ path }: { path: string }) {
  const [open, setOpen] = useState(false);
  const isActive = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));

  return (
    <header className="sticky top-0 z-40 border-b border-white/5 bg-navy-950/70 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="group flex items-center gap-3" onClick={() => setOpen(false)}>
          <Image
            src="/brand/escudo.png"
            alt="Escudo de Aguadulce 1848"
            width={40}
            height={40}
            priority
            className="transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6"
          />
          <span className="font-display text-xl font-bold uppercase tracking-wide">
            Aguadulce <span className="text-gold">1848</span>
            <span className="ml-2 hidden text-xs font-semibold tracking-[0.2em] text-ink-3 sm:inline">ANALYTICS</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Principal">
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={`relative rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                isActive(l.href) ? "bg-gold/15 text-gold" : "text-ink-2 hover:bg-white/5 hover:text-ink"
              }`}
            >
              {l.label}
            </Link>
          ))}
        </nav>

        <button
          className="rounded-lg p-2 text-ink-2 hover:bg-white/5 md:hidden"
          aria-label="Abrir menú"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
          </svg>
        </button>
      </div>
      {open && (
        <nav className="border-t border-white/5 px-4 py-3 md:hidden" aria-label="Móvil">
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              onClick={() => setOpen(false)}
              className={`block rounded-lg px-3 py-2.5 text-sm ${isActive(l.href) ? "bg-gold/15 text-gold" : "text-ink-2"}`}
            >
              {l.label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}
