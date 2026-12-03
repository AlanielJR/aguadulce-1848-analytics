import type { Metadata } from "next";
import Image from "next/image";
import { FixtureList, NextMatchCard, ResultList, StandingsTable } from "@/components/league-ui";
import { EmptyState, ResultBadge } from "@/components/match-ui";
import { Reveal } from "@/components/motion";
import { LeagueMatchList, SeasonPanel } from "@/components/SeasonPanel";
import { getAnalyses, getMatches } from "@/lib/repo";
import { getLeague, getSeasonAnalysis } from "@/lib/vpn";

export const metadata: Metadata = {
  title: "Liga",
  description: "Tabla de posiciones, próximos partidos y resultados de Aguadulce 1848 en la liga.",
};

export default async function LeaguePage() {
  const [league, season, matches, analyses] = await Promise.all([
    getLeague(),
    getSeasonAnalysis(),
    getMatches(),
    getAnalyses(),
  ]);
  const leagueMatches = matches
    .filter((m) => m.league)
    .sort((a, b) => (b.league?.round ?? 0) - (a.league?.round ?? 0));
  const headlines = Object.fromEntries(leagueMatches.map((m) => [m.id, analyses[m.id]?.content.titular]).filter(([, h]) => h));

  if (!league) {
    return (
      <div className="pt-10">
        <h1 className="font-display text-5xl font-extrabold uppercase tracking-tight">Liga</h1>
        <EmptyState title="Datos de liga no disponibles">
          No pudimos conectar con Virtual Pro Network. Vuelve a intentarlo en unos minutos.
        </EmptyState>
      </div>
    );
  }

  const { competition: c, summary: s, upcoming, results, table } = league;
  const [next, ...rest] = upcoming;

  return (
    <div className="pt-10">
      <header className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex items-center gap-4">
          {c?.logo && <Image src={c.logo} alt="" width={64} height={64} className="h-16 w-16 rounded-xl object-contain" />}
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-crimson">{c?.stage || "Liga"}</p>
            <h1 className="font-display text-4xl font-extrabold uppercase leading-none tracking-tight sm:text-5xl">
              {c?.name ?? "Liga"}
            </h1>
          </div>
        </div>
        {s && (
          <dl className="flex flex-wrap items-end gap-x-8 gap-y-3">
            {s.position && (
              <div>
                <dt className="text-[11px] uppercase tracking-wider text-ink-3">Posición</dt>
                <dd className="font-display text-4xl font-bold">
                  {s.position}º<span className="text-lg text-ink-3"> / {s.teamsCount}</span>
                </dd>
              </div>
            )}
            <div>
              <dt className="text-[11px] uppercase tracking-wider text-ink-3">Puntos</dt>
              <dd className="font-display text-4xl font-bold text-gold">{s.points ?? "–"}</dd>
            </div>
            <div>
              <dt className="text-[11px] uppercase tracking-wider text-ink-3">Balance</dt>
              <dd className="font-display text-2xl font-bold">
                <span className="text-win">{s.won}G</span> <span className="text-draw">{s.drawn}E</span>{" "}
                <span className="text-loss">{s.lost}P</span>
              </dd>
            </div>
            <div>
              <dt className="text-[11px] uppercase tracking-wider text-ink-3">Goles</dt>
              <dd className="font-display text-2xl font-bold">
                {s.goalsFor}
                <span className="text-ink-3">:</span>
                {s.goalsAgainst}
              </dd>
            </div>
            {s.form.length > 0 && (
              <div>
                <dt className="mb-1 text-[11px] uppercase tracking-wider text-ink-3">Últimos {s.form.length}</dt>
                <dd className="flex gap-1.5">
                  {[...s.form].reverse().map((f, i) => (
                    <ResultBadge key={i} result={f} />
                  ))}
                </dd>
              </div>
            )}
          </dl>
        )}
      </header>

      {next && (
        <Reveal className="mt-10 block">
          <NextMatchCard match={next} />
        </Reveal>
      )}

      {season && (
        <Reveal className="mt-10 block">
          <SeasonPanel analysis={season} />
        </Reveal>
      )}

      <div className="mt-12 grid gap-10 xl:grid-cols-[1fr_1.15fr]">
        <section aria-labelledby="calendario">
          <SectionTitle id="calendario" title="Calendario" hint={`${upcoming.length} partidos por jugar · hora de Panamá`} />
          {rest.length ? (
            <FixtureList matches={rest} />
          ) : (
            <p className="text-sm text-ink-3">{next ? "No hay más partidos programados." : "No hay partidos programados."}</p>
          )}

          {leagueMatches.length > 0 ? (
            <div className="mt-10">
              <SectionTitle title="Partidos de liga" hint="Toca un partido para ver sus estadísticas y su análisis con IA" />
              <LeagueMatchList matches={leagueMatches} headlines={headlines} />
            </div>
          ) : (
            results.length > 0 && (
              <div className="mt-10">
                <SectionTitle title="Últimos resultados" />
                <ResultList matches={results.slice(0, 6)} />
              </div>
            )
          )}
        </section>

        <section aria-labelledby="tabla">
          <SectionTitle id="tabla" title="Tabla de posiciones" hint={`${table.length} equipos participantes`} />
          {table.length ? <StandingsTable rows={table} /> : <p className="text-sm text-ink-3">Tabla no disponible.</p>}
        </section>
      </div>

      <p className="mt-10 text-center text-xs text-ink-3">
        Datos de liga:{" "}
        <a href={league.teamUrl} target="_blank" rel="noopener noreferrer" className="text-ink-2 underline hover:text-gold">
          Virtual Pro Network
        </a>{" "}
        · se actualizan cada 30 minutos
      </p>
    </div>
  );
}

function SectionTitle({ id, title, hint }: { id?: string; title: string; hint?: string }) {
  return (
    <div className="mb-4">
      <h2 id={id} className="font-display text-3xl font-bold uppercase tracking-wide">
        <span className="mr-2 inline-block h-6 w-1.5 -translate-y-0.5 rounded-full bg-gold align-middle" aria-hidden />
        {title}
      </h2>
      {hint && <p className="mt-1 text-xs text-ink-3">{hint}</p>}
    </div>
  );
}
