import Image from "next/image";
import type { CSSProperties } from "react";
import type { SimpleIcon } from "simple-icons";
import { LINKTREE, SOCIALS } from "@/lib/socials";

function BrandIcon({ icon, className = "h-5 w-5" }: { icon: SimpleIcon; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d={icon.path} />
    </svg>
  );
}

const brandVar = (color: string) => ({ "--brand": color }) as CSSProperties;

/** Fila compacta de iconos (para el hero). */
export function SocialIcons() {
  return (
    <ul className="flex flex-wrap items-center justify-center gap-2 md:justify-start" aria-label="Redes sociales">
      {SOCIALS.map((s) => (
        <li key={s.key}>
          <a
            href={s.url}
            target="_blank"
            rel="noopener noreferrer"
            title={`${s.name} · ${s.handle}`}
            aria-label={`${s.name} de Aguadulce 1848`}
            style={brandVar(s.color)}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/5 text-ink-2 transition-all duration-200 hover:-translate-y-0.5 hover:border-transparent hover:bg-[var(--brand)] hover:text-white hover:shadow-[0_8px_24px_-6px_var(--brand)]"
          >
            <BrandIcon icon={s.icon} className="h-[18px] w-[18px]" />
          </a>
        </li>
      ))}
    </ul>
  );
}

/** Banda "Síguenos" a todo lo ancho, antes del pie de página. */
export function FollowBanner() {
  return (
    <section className="relative z-10 mx-auto mt-4 w-full max-w-7xl px-4 pb-14 sm:px-6" aria-labelledby="siguenos">
      <div className="card relative overflow-hidden p-6 sm:p-10">
        <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-crimson/15 blur-3xl" aria-hidden />
        <div className="pointer-events-none absolute -bottom-28 -right-16 h-80 w-80 rounded-full bg-gold/15 blur-3xl" aria-hidden />

        <div className="relative flex flex-col items-center gap-6 text-center lg:flex-row lg:text-left">
          <Image src="/brand/escudo.png" alt="" width={88} height={88} className="crest-glow h-20 w-20 shrink-0" />
          <div className="flex-1">
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-crimson">Únete a la familia</p>
            <h2 id="siguenos" className="mt-1 font-display text-4xl font-extrabold uppercase leading-none sm:text-5xl">
              Síguenos en <span className="text-gold-gradient">redes</span>
            </h2>
            <p className="mt-2 text-ink-2">Forjados en Aguadulce. Orgullosamente panameños. Partidos en directo, jugadas y comunidad.</p>
          </div>
          <a
            href={LINKTREE.url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex shrink-0 items-center gap-2 rounded-full border border-white/15 px-4 py-2 text-sm text-ink-2 transition-colors hover:border-gold hover:text-gold"
          >
            <BrandIcon icon={LINKTREE.icon} className="h-4 w-4" />
            Todos los enlaces
          </a>
        </div>

        <ul className="relative mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {SOCIALS.map((s) => (
            <li key={s.key} className={s.key === "discord" ? "col-span-2 sm:col-span-1" : ""}>
              <a
                href={s.url}
                target="_blank"
                rel="noopener noreferrer"
                style={brandVar(s.color)}
                className="group flex h-full flex-col gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.03] p-4 transition-all duration-300 hover:-translate-y-1 hover:border-[var(--brand)] hover:bg-[color-mix(in_srgb,var(--brand)_12%,transparent)] hover:shadow-[0_18px_40px_-20px_var(--brand)]"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/[0.06] text-ink transition-colors duration-300 group-hover:bg-[var(--brand)] group-hover:text-white">
                  <BrandIcon icon={s.icon} />
                </span>
                <span>
                  <span className="block font-display text-xl font-bold uppercase leading-tight">{s.name}</span>
                  <span className="block truncate text-xs text-ink-3">{s.handle}</span>
                </span>
                <span className="mt-auto inline-flex items-center gap-1 text-sm font-semibold text-gold transition-colors group-hover:text-white">
                  {s.cta}
                  <span className="transition-transform group-hover:translate-x-1" aria-hidden>→</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** Iconos pequeños para el pie de página. */
export function FooterSocials() {
  return (
    <ul className="flex items-center justify-center gap-4" aria-label="Redes sociales">
      {SOCIALS.map((s) => (
        <li key={s.key}>
          <a
            href={s.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={s.name}
            style={brandVar(s.color)}
            className="text-ink-3 transition-colors hover:text-[var(--brand)]"
          >
            <BrandIcon icon={s.icon} className="h-4 w-4" />
          </a>
        </li>
      ))}
    </ul>
  );
}
