import Link from "next/link";
import type { StoredSeasonAnalysis } from "@/lib/ai/schema";
import type { Match } from "@/lib/ea/normalize";
import { SparkIcon } from "./AnalysisPanel";
import { ResultBadge } from "./match-ui";

/** Análisis de la temporada en la liga, generado con IA. */
export function SeasonPanel({ analysis }: { analysis: StoredSeasonAnalysis }) {
  const a = analysis.content;
  return (
    <article className="card relative overflow-hidden p-6 sm:p-8">
      <div className="absolute -left-20 -top-20 h-64 w-64 rounded-full bg-crimson/10 blur-3xl" aria-hidden />
      <div className="absolute -bottom-24 -right-16 h-72 w-72 rounded-full bg-gold/10 blur-3xl" aria-hidden />
      <div className="relative">
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-gold">
          <SparkIcon /> Análisis de temporada con IA · {analysis.matchCount} partidos
        </p>
        <h2 className="mt-2 font-display text-3xl font-bold leading-tight sm:text-4xl">{a.titular}</h2>
        <div className="mt-5 space-y-3 text-[15px] leading-relaxed text-ink-2">
          {a.resumen.split(/\n\s*\n/).map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>

        <div className="mt-8 grid gap-4 md:grid-cols-2">
          <List title="Fortalezas" items={a.fortalezas} tone="win" />
          <List title="Problemas recurrentes" items={a.debilidades} tone="loss" />
        </div>

        <h3 className="mt-8 font-display text-lg font-bold uppercase tracking-wide">Figuras de la temporada</h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {a.figuras.map((f) => (
            <div key={f.nombre} className="rounded-xl border border-gold/20 bg-gold/[0.06] p-4">
              <p className="font-display text-xl font-bold">{f.nombre}</p>
              <p className="mt-1 text-sm text-ink-2">{f.motivo}</p>
            </div>
          ))}
        </div>

        <div className="mt-8 grid gap-4 md:grid-cols-[1.4fr_1fr]">
          <div className="rounded-xl border border-white/5 bg-white/[0.03] p-5">
            <h3 className="font-display text-lg font-bold uppercase tracking-wide">Plan para lo que queda</h3>
            <ol className="mt-3 space-y-2 text-sm text-ink-2">
              {a.plan.map((x, i) => (
                <li key={i} className="flex gap-3">
                  <span className="font-display font-bold text-gold">{String(i + 1).padStart(2, "0")}</span>
                  {x}
                </li>
              ))}
            </ol>
          </div>
          <div className="rounded-xl border border-crimson/25 bg-crimson/[0.07] p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-crimson">Objetivo</p>
            <p className="mt-2 text-[15px] leading-relaxed text-ink">{a.objetivo}</p>
          </div>
        </div>

        <p className="mt-6 text-[11px] text-ink-3">
          Generado por {analysis.model} con las estadísticas de EA publicadas en Virtual Pro Network. Puede contener imprecisiones.
        </p>
      </div>
    </article>
  );
}

function List({ title, items, tone }: { title: string; items: string[]; tone: "win" | "loss" }) {
  return (
    <div className={`rounded-xl border p-5 ${tone === "win" ? "border-win/25 bg-win/[0.06]" : "border-loss/25 bg-loss/[0.06]"}`}>
      <h3 className={`text-xs font-semibold uppercase tracking-wider ${tone === "win" ? "text-win" : "text-loss"}`}>{title}</h3>
      <ul className="mt-3 space-y-2 text-sm text-ink-2">
        {items.map((x, i) => (
          <li key={i} className="flex gap-2">
            <span className={tone === "win" ? "text-win" : "text-loss"} aria-hidden>
              ›
            </span>
            {x}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Todos los partidos de liga guardados, cada uno con enlace a su análisis. */
export function LeagueMatchList({ matches, headlines }: { matches: Match[]; headlines: Record<string, string> }) {
  return (
    <ul className="card divide-y divide-white/5">
      {matches.map((m) => (
        <li key={m.id}>
          <Link href={`/partidos/${m.id}`} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-white/[0.03]">
            <span className="w-9 shrink-0 font-display text-sm font-bold text-ink-3">J{m.league?.round}</span>
            <ResultBadge result={m.result} size="sm" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">vs {m.them.name}</span>
              <span className="block truncate text-xs text-ink-3">{headlines[m.id] ?? "Análisis IA pendiente"}</span>
            </span>
            <span className="w-14 text-right font-display text-xl font-bold tabular-nums">
              {m.us.goals}-{m.them.goals}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
