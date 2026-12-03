import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AnalysisPanel, QuickInsights } from "@/components/AnalysisPanel";
import { CompareRow } from "@/components/CompareRow";
import { ResultBadge, RivalBadge, TypeChip } from "@/components/match-ui";
import { Reveal } from "@/components/motion";
import { PlayerLines } from "@/components/PlayerLines";
import { formatDate, RESULT_LABEL } from "@/lib/format";
import { getAnalyses, getMatch } from "@/lib/repo";
import { quickInsights } from "@/lib/stats";

export default function MatchPage({ params }: PageProps<"/partidos/[id]">) {
  return (
    <Suspense fallback={<MatchSkeleton />}>
      <MatchContent params={params} />
    </Suspense>
  );
}

async function MatchContent({ params }: { params: PageProps<"/partidos/[id]">["params"] }) {
  const { id } = await params;
  const [found, analyses] = await Promise.all([getMatch(id), getAnalyses()]);
  if (!found) notFound();
  const { match: m } = found;
  const analysis = analyses[m.id];
  const u = m.us.stats;
  const t = m.them.stats;

  return (
    <div className="pt-6">
      <Link href="/partidos" className="text-sm text-ink-3 hover:text-gold">
        ← Todos los partidos
      </Link>

      {/* Marcador */}
      <Reveal>
        <section className="card relative mt-4 overflow-hidden px-4 py-8 sm:px-10">
          <div
            className={`absolute inset-x-0 top-0 h-1 ${m.result === "W" ? "bg-win" : m.result === "L" ? "bg-loss" : "bg-draw"}`}
            aria-hidden
          />
          <div className="mb-6 flex flex-wrap items-center justify-center gap-3 text-xs text-ink-3">
            <TypeChip match={m} />
            <time>{formatDate(m.timestamp, { weekday: "long", year: "numeric", month: "long" })}</time>
            {m.league && (
              <>
                {m.league.formation && <span>· {m.league.formation}</span>}
                <a href={m.league.href} target="_blank" rel="noopener noreferrer" className="text-gold hover:underline">
                  Ver en Virtual Pro Network ↗
                </a>
              </>
            )}
          </div>
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-8">
            <div className="flex flex-col items-center gap-2 text-center">
              <Image src="/brand/escudo.png" alt="" width={96} height={96} className="crest-glow h-16 w-16 sm:h-24 sm:w-24" />
              <p className="font-display text-lg font-bold uppercase sm:text-2xl">{m.us.name}</p>
            </div>
            <div className="text-center">
              <p className="font-display text-6xl font-extrabold tabular-nums tracking-tight sm:text-8xl">
                <span className={m.result === "W" ? "text-gold-gradient" : ""}>{m.us.goals}</span>
                <span className="mx-2 text-ink-3 sm:mx-4">:</span>
                <span>{m.them.goals}</span>
              </p>
              <div className="mt-2 flex items-center justify-center gap-2">
                <ResultBadge result={m.result} size="sm" />
                <span className="text-sm text-ink-2">{RESULT_LABEL[m.result].long}</span>
              </div>
            </div>
            <div className="flex flex-col items-center gap-2 text-center">
              <RivalBadge name={m.them.name} className="h-16 w-16 text-xl sm:h-24 sm:w-24 sm:text-3xl" />
              <p className="font-display text-lg font-bold uppercase sm:text-2xl">{m.them.name}</p>
            </div>
          </div>
        </section>
      </Reveal>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-6">
          {analysis ? (
            <Reveal>
              <AnalysisPanel analysis={analysis} />
            </Reveal>
          ) : (
            <Reveal>
              <div className="card p-6">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">Lectura rápida</p>
                <h2 className="mt-2 font-display text-2xl font-bold">El partido en números</h2>
                <div className="mt-4">
                  <QuickInsights insights={quickInsights(m)} />
                </div>
                <p className="mt-5 rounded-lg bg-white/[0.03] px-3 py-2 text-xs text-ink-3">
                  El análisis con IA de este partido todavía no se ha generado.
                </p>
              </div>
            </Reveal>
          )}
        </div>

        <aside className="space-y-6">
          <Reveal delay={0.05}>
            <div className="card p-5">
              <div className="mb-2 flex items-center justify-between text-xs font-semibold uppercase tracking-wider">
                <span className="flex items-center gap-1.5 text-gold">
                  <span className="h-2.5 w-2.5 rounded-sm bg-series-us" /> {m.us.name}
                </span>
                <span className="flex items-center gap-1.5 text-[#9fb4e6]">
                  {m.them.name} <span className="h-2.5 w-2.5 rounded-sm bg-series-them" />
                </span>
              </div>
              <CompareRow label="Goles" us={m.us.goals} them={m.them.goals} />
              <CompareRow label="Disparos" us={u.shots} them={t.shots} />
              <CompareRow label="Precisión de pase" us={u.passAccuracy} them={t.passAccuracy} kind="pct" max={100} />
              <CompareRow label="Pases completados" us={u.passesMade} them={t.passesMade} />
              <CompareRow label="Éxito en entradas" us={u.tackleSuccess} them={t.tackleSuccess} kind="pct" max={100} />
              <CompareRow label="Entradas ganadas" us={u.tacklesMade} them={t.tacklesMade} />
              <CompareRow label="Paradas" us={u.saves} them={t.saves} />
              <CompareRow label="Valoración media" us={u.avgRating} them={t.avgRating} kind="dec2" max={10} />
              <p className="mt-3 text-[11px] leading-relaxed text-ink-3">
                Totales de jugadores humanos registrados ({u.registeredPlayers} vs {t.registeredPlayers}). Los jugadores
                controlados por la IA del juego no aparecen en los datos de EA.
              </p>
            </div>
          </Reveal>
          {analysis && (
            <Reveal delay={0.1}>
              <div className="card p-5">
                <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-gold">Datos clave</p>
                <QuickInsights insights={quickInsights(m)} />
              </div>
            </Reveal>
          )}
        </aside>
      </div>

      <Reveal>
        <section className="card mt-6 overflow-hidden">
          <h3 className="border-b border-white/5 px-5 py-4 font-display text-xl font-bold uppercase tracking-wide">
            <span className="text-gold">{m.us.name}</span> · jugadores
          </h3>
          <PlayerLines players={m.us.players} accent="us" />
        </section>
      </Reveal>
      <Reveal>
        <section className="card mt-6 overflow-hidden">
          <h3 className="border-b border-white/5 px-5 py-4 font-display text-xl font-bold uppercase tracking-wide">
            <span className="text-[#9fb4e6]">{m.them.name}</span> · jugadores
          </h3>
          <PlayerLines players={m.them.players} accent="them" />
        </section>
      </Reveal>
    </div>
  );
}

function MatchSkeleton() {
  return (
    <div className="space-y-6 pt-10" aria-busy>
      <div className="skeleton h-56" />
      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <div className="skeleton h-96" />
        <div className="skeleton h-96" />
      </div>
    </div>
  );
}
