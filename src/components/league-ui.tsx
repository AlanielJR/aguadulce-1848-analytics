import Image from "next/image";
import Link from "next/link";
import { ResultBadge } from "@/components/match-ui";
import { RelativeDay } from "@/components/RelativeDay";
import type { LeagueData, LeagueMatch, LeagueRow } from "@/lib/vpn";

const TZ = "America/Panama";
const fmtParts = (iso: string) => {
  const d = new Date(iso);
  return {
    weekday: new Intl.DateTimeFormat("es-PA", { timeZone: TZ, weekday: "short" }).format(d).replace(".", ""),
    day: new Intl.DateTimeFormat("es-PA", { timeZone: TZ, day: "numeric" }).format(d),
    month: new Intl.DateTimeFormat("es-PA", { timeZone: TZ, month: "short" }).format(d).replace(".", ""),
    time: new Intl.DateTimeFormat("es-PA", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(d),
    long: new Intl.DateTimeFormat("es-PA", { timeZone: TZ, weekday: "long", day: "numeric", month: "long" }).format(d),
  };
};

export function TeamLogo({ src, name, size = 28 }: { src: string | null; name: string; size?: number }) {
  if (!src) {
    return (
      <span
        className="inline-flex shrink-0 items-center justify-center rounded-full bg-white/10 font-display text-xs font-bold text-ink-2"
        style={{ width: size, height: size }}
        aria-hidden
      >
        {name.slice(0, 2)}
      </span>
    );
  }
  return <Image src={src} alt="" width={size} height={size} className="shrink-0 rounded-full object-contain" />;
}

const cleanName = (n: string) => n.replace(/\s+LFV$/i, "");

function HomeAway({ isHome }: { isHome: boolean }) {
  return (
    <span
      className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md font-display text-xs font-bold ${
        isHome ? "bg-gold/15 text-gold" : "bg-white/5 text-ink-2"
      }`}
      title={isHome ? "Local" : "Visitante"}
    >
      {isHome ? "L" : "V"}
    </span>
  );
}

/** Tarjeta grande del próximo partido. */
export function NextMatchCard({ match }: { match: LeagueMatch }) {
  const p = fmtParts(match.iso);
  const us = (
    <div className="flex flex-col items-center gap-2 text-center">
      <Image src="/brand/escudo.png" alt="" width={72} height={72} className="crest-glow h-16 w-16 sm:h-20 sm:w-20" />
      <span className="font-display text-lg font-bold uppercase leading-tight">Aguadulce 1848</span>
    </div>
  );
  const them = (
    <div className="flex flex-col items-center gap-2 text-center">
      <TeamLogo src={match.opponentLogo} name={match.opponent} size={72} />
      <span className="font-display text-lg font-bold uppercase leading-tight">{cleanName(match.opponent)}</span>
    </div>
  );
  return (
    <a
      href={match.href}
      target="_blank"
      rel="noopener noreferrer"
      className="card card-hover relative block overflow-hidden p-6 sm:p-8"
    >
      <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-gold/10 blur-3xl" aria-hidden />
      <div className="relative flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-[0.25em] text-crimson">Próximo partido</p>
        <RelativeDay iso={match.iso} />
      </div>
      <div className="relative mt-6 grid grid-cols-[1fr_auto_1fr] items-center gap-4">
        {match.isHome ? us : them}
        <div className="text-center">
          <p className="font-display text-5xl font-extrabold tabular-nums sm:text-6xl">{p.time}</p>
          <p className="mt-1 text-sm text-ink-2 first-letter:uppercase">{p.long}</p>
          <p className="mt-1 text-xs text-ink-3">{match.round} · Hora de Panamá</p>
        </div>
        {match.isHome ? them : us}
      </div>
    </a>
  );
}

/** Calendario agrupado por día. */
export function FixtureList({ matches }: { matches: LeagueMatch[] }) {
  const days: { key: string; items: LeagueMatch[] }[] = [];
  for (const m of matches) {
    const key = new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date(m.iso));
    const last = days.at(-1);
    if (last?.key === key) last.items.push(m);
    else days.push({ key, items: [m] });
  }
  return (
    <ol className="space-y-3">
      {days.map((d) => {
        const p = fmtParts(d.items[0].iso);
        return (
          <li key={d.key} className="card flex gap-4 p-3 sm:p-4">
            <div className="flex w-14 shrink-0 flex-col items-center justify-center rounded-xl bg-white/[0.04] py-2 text-center">
              <span className="text-[11px] uppercase tracking-wider text-ink-3">{p.weekday}</span>
              <span className="font-display text-2xl font-bold leading-none">{p.day}</span>
              <span className="text-[11px] uppercase text-ink-3">{p.month}</span>
            </div>
            <ul className="flex min-w-0 flex-1 flex-col justify-center divide-y divide-white/5">
              {d.items.map((m) => (
                <li key={m.id}>
                  <a
                    href={m.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 py-2 transition-colors hover:text-gold"
                  >
                    <span className="w-12 shrink-0 font-display text-lg font-bold tabular-nums">{fmtParts(m.iso).time}</span>
                    <HomeAway isHome={m.isHome} />
                    <TeamLogo src={m.opponentLogo} name={m.opponent} size={26} />
                    <span className="min-w-0 flex-1 truncate font-medium">{cleanName(m.opponent)}</span>
                    <span className="hidden shrink-0 text-xs text-ink-3 sm:inline">{m.round}</span>
                    <RelativeDay iso={m.iso} className="hidden md:inline-flex" />
                  </a>
                </li>
              ))}
            </ul>
          </li>
        );
      })}
    </ol>
  );
}

/** Últimos resultados de liga. */
export function ResultList({ matches }: { matches: LeagueMatch[] }) {
  return (
    <ul className="card divide-y divide-white/5">
      {matches.map((m) => {
        const p = fmtParts(m.iso);
        return (
          <li key={m.id}>
            <a
              href={m.href}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-white/[0.03]"
            >
              {m.outcome ? <ResultBadge result={m.outcome} size="sm" /> : <span className="h-6 w-6" />}
              <HomeAway isHome={m.isHome} />
              <TeamLogo src={m.opponentLogo} name={m.opponent} size={24} />
              <span className="min-w-0 flex-1 truncate text-sm font-medium">{cleanName(m.opponent)}</span>
              <span className="hidden text-xs text-ink-3 sm:inline">
                {m.round} · {p.day} {p.month}
              </span>
              <span className="w-14 text-right font-display text-xl font-bold tabular-nums">
                {m.goalsFor ?? "–"}-{m.goalsAgainst ?? "–"}
              </span>
            </a>
          </li>
        );
      })}
    </ul>
  );
}

/** Tabla de posiciones completa con Aguadulce resaltado. */
export function StandingsTable({ rows }: { rows: LeagueRow[] }) {
  return (
    <div className="card overflow-hidden">
      <table className="w-full text-sm">
        <caption className="sr-only">Tabla de posiciones</caption>
        <thead>
          <tr className="border-b border-white/5 text-[11px] uppercase tracking-wider text-ink-3">
            <th scope="col" className="w-10 px-3 py-3 text-center">#</th>
            <th scope="col" className="px-2 py-3 text-left">Equipo</th>
            <th scope="col" className="px-2 py-3 text-center" title="Partidos jugados">PJ</th>
            <th scope="col" className="hidden px-2 py-3 text-center sm:table-cell" title="Ganados">G</th>
            <th scope="col" className="hidden px-2 py-3 text-center sm:table-cell" title="Empatados">E</th>
            <th scope="col" className="hidden px-2 py-3 text-center sm:table-cell" title="Perdidos">P</th>
            <th scope="col" className="hidden px-2 py-3 text-center md:table-cell" title="Goles a favor : en contra">GF:GC</th>
            <th scope="col" className="px-2 py-3 text-center" title="Diferencia de goles">DG</th>
            <th scope="col" className="px-3 py-3 text-center">Pts</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr
              key={r.pos + r.name}
              className={`border-b border-white/[0.04] last:border-0 ${
                r.isUs ? "bg-gold/10 text-gold shadow-[inset_3px_0_0_var(--color-gold)]" : "hover:bg-white/[0.02]"
              }`}
            >
              <td className="px-3 py-2.5 text-center font-display text-base font-bold tabular-nums">{r.pos}</td>
              <td className="px-2 py-2.5">
                <span className="flex items-center gap-2.5">
                  <TeamLogo src={r.logo} name={r.name} size={24} />
                  <span className={`truncate ${r.isUs ? "font-bold" : "font-medium"}`}>{cleanName(r.name)}</span>
                </span>
              </td>
              <td className="px-2 py-2.5 text-center tabular-nums">{r.gp}</td>
              <td className="hidden px-2 py-2.5 text-center tabular-nums sm:table-cell">{r.w}</td>
              <td className="hidden px-2 py-2.5 text-center tabular-nums sm:table-cell">{r.d}</td>
              <td className="hidden px-2 py-2.5 text-center tabular-nums sm:table-cell">{r.l}</td>
              <td className="hidden px-2 py-2.5 text-center tabular-nums md:table-cell">
                {r.gf}:{r.ga}
              </td>
              <td className="px-2 py-2.5 text-center tabular-nums">{r.gd > 0 ? `+${r.gd}` : r.gd}</td>
              <td className="px-3 py-2.5 text-center font-display text-base font-bold tabular-nums">{r.pts}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Franja compacta para la portada: posición + próximo partido. */
export function LeagueStrip({ league }: { league: LeagueData }) {
  const next = league.upcoming[0];
  const s = league.summary;
  return (
    <Link href="/liga" className="card card-hover flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
      <div className="flex items-center gap-4">
        {league.competition?.logo && (
          <Image src={league.competition.logo} alt="" width={48} height={48} className="h-12 w-12 rounded-lg object-contain" />
        )}
        <div>
          <p className="text-[11px] uppercase tracking-wider text-ink-3">{league.competition?.name ?? "Liga"}</p>
          {s?.position && (
            <p className="font-display text-2xl font-bold">
              {s.position}º <span className="text-base text-ink-3">de {s.teamsCount}</span>
              <span className="ml-3 text-gold">{s.points} pts</span>
            </p>
          )}
        </div>
      </div>
      {next && (
        <div className="flex flex-1 items-center gap-3 border-white/5 sm:justify-end sm:border-l sm:pl-6">
          <div className="text-right">
            <p className="text-[11px] uppercase tracking-wider text-ink-3">Próximo · {next.round}</p>
            <p className="font-medium">
              {next.isHome ? "vs" : "en casa de"} {cleanName(next.opponent)}
            </p>
            <p className="text-sm text-ink-2">
              <span className="inline-block first-letter:uppercase">{fmtParts(next.iso).long}</span> · {fmtParts(next.iso).time}
            </p>
          </div>
          <TeamLogo src={next.opponentLogo} name={next.opponent} size={44} />
          <RelativeDay iso={next.iso} className="hidden lg:inline-flex" />
        </div>
      )}
      <span className="text-sm text-gold sm:ml-2">Ver liga →</span>
    </Link>
  );
}
