import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { GoalsChart, TrendChart } from "@/components/charts";
import { LeagueStrip } from "@/components/league-ui";
import { EmptyState, FormStrip, MatchCard } from "@/components/match-ui";
import { CountUp, Reveal } from "@/components/motion";
import { SocialIcons } from "@/components/Socials";
import { CLUB } from "@/lib/config";
import { formatTick, POS_LABEL } from "@/lib/format";
import { getAnalyses, getMatches } from "@/lib/repo";
import { aggregatePlayers, summarize } from "@/lib/stats";
import { getLeague } from "@/lib/vpn";

export default async function Home() {
  const [matches, analyses] = await Promise.all([getMatches(), getAnalyses()]);

  if (!matches.length) {
    return (
      <>
        <Hero />
        <EmptyState title="Aún no hay partidos">
          Muy pronto verás aquí las estadísticas de nuestros partidos.
        </EmptyState>
      </>
    );
  }

  const s = summarize(matches, 5);
  const players = aggregatePlayers(matches);
  const recent = matches.slice(0, 10).reverse(); // cronológico para los gráficos
  const goals = recent.map((m) => ({ label: formatTick(m.timestamp), rival: m.them.name, gf: m.us.goals, ga: m.them.goals }));
  const passTrend = recent.map((m) => ({ label: formatTick(m.timestamp), rival: m.them.name, value: m.us.stats.passAccuracy }));
  const ratingTrend = recent.map((m) => ({ label: formatTick(m.timestamp), rival: m.them.name, value: m.us.stats.avgRating }));

  const leader = <K extends keyof (typeof players)[number]>(k: K) =>
    [...players].sort((a, b) => Number(b[k] ?? 0) - Number(a[k] ?? 0))[0];
  const regulars = players.filter((p) => p.apps >= Math.min(3, matches.length));
  const leaders = [
    { label: "Máximo goleador", p: leader("goals"), value: `${leader("goals").goals} goles` },
    { label: "Máximo asistente", p: leader("assists"), value: `${leader("assists").assists} asist.` },
    {
      label: "Mejor valoración media",
      p: (regulars.length ? regulars : players)[0],
      value: (regulars.length ? regulars : players)[0].avgRating?.toFixed(2) ?? "–",
    },
    { label: "Más veces MVP", p: leader("mom"), value: `${leader("mom").mom} MVP` },
  ];

  return (
    <>
      <Hero summary={s} />

      <Reveal>
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6" aria-label="Indicadores">
          <Kpi label="Partidos" value={s.played} />
          <Kpi label="Goles / partido" value={s.goalsFor / s.played} digits={2} hint={`${s.goalsFor} en total`} />
          <Kpi label="Encajados / partido" value={s.goalsAgainst / s.played} digits={2} hint={`${s.cleanSheets} porterías a cero`} />
          <Kpi label="Precisión de pase" value={s.passAccuracy} suffix="%" digits={1} />
          <Kpi label="Éxito en entradas" value={s.tackleSuccess} suffix="%" digits={1} />
          <Kpi label="Valoración media" value={s.avgRating} digits={2} />
        </section>
      </Reveal>

      <Suspense fallback={<div className="skeleton mt-6 h-24 rounded-2xl" />}>
        <LeagueSection />
      </Suspense>

      <section className="mt-14">
        <SectionTitle title="Últimos partidos" action={<Link href="/partidos" className="text-sm text-gold hover:underline">Ver todos →</Link>} />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {matches.slice(0, 5).map((m, i) => (
            <Reveal key={m.id} delay={i * 0.06}>
              <MatchCard match={m} headline={analyses[m.id]?.content.titular} />
            </Reveal>
          ))}
        </div>
      </section>

      <section className="mt-14 grid gap-4 lg:grid-cols-3">
        <Reveal className="lg:col-span-3 xl:col-span-1">
          <div className="card h-full p-5">
            <h3 className="font-display text-lg font-bold uppercase tracking-wide">Goles por partido</h3>
            <p className="mb-4 text-xs text-ink-3">Últimos {recent.length} encuentros</p>
            <GoalsChart data={goals} />
          </div>
        </Reveal>
        <Reveal delay={0.05} className="lg:col-span-3 xl:col-span-1">
          <div className="card h-full p-5">
            <h3 className="font-display text-lg font-bold uppercase tracking-wide">Precisión de pase</h3>
            <p className="mb-4 text-xs text-ink-3">% de pases completados por partido</p>
            <TrendChart data={passTrend} unit="%" domain={[40, 100]} />
          </div>
        </Reveal>
        <Reveal delay={0.1} className="lg:col-span-3 xl:col-span-1">
          <div className="card h-full p-5">
            <h3 className="font-display text-lg font-bold uppercase tracking-wide">Valoración del equipo</h3>
            <p className="mb-4 text-xs text-ink-3">Media de los jugadores registrados</p>
            <TrendChart data={ratingTrend} digits={2} domain={[5, 10]} />
          </div>
        </Reveal>
      </section>

      <section className="mt-14">
        <SectionTitle title="Líderes del equipo" action={<Link href="/jugadores" className="text-sm text-gold hover:underline">Plantilla →</Link>} />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {leaders.map((l, i) => (
            <Reveal key={l.label} delay={i * 0.06}>
              <div className="card card-hover relative overflow-hidden p-5">
                <div className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-gold/10 blur-2xl" aria-hidden />
                <p className="text-xs uppercase tracking-wider text-ink-3">{l.label}</p>
                <p className="mt-2 truncate font-display text-2xl font-bold">{l.p.name}</p>
                <p className="mt-1 flex items-center gap-2 text-sm">
                  <span className="text-gold">{l.value}</span>
                  <span className="text-ink-3">· {POS_LABEL[l.p.mainPos]} · {l.p.apps} PJ</span>
                </p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>
    </>
  );
}

async function LeagueSection() {
  const league = await getLeague();
  if (!league) return null;
  return (
    <Reveal className="mt-6 block">
      <LeagueStrip league={league} />
    </Reveal>
  );
}

function Hero({ summary }: { summary?: ReturnType<typeof summarize> }) {
  return (
    <section className="relative flex flex-col items-center gap-8 py-12 text-center md:flex-row md:py-16 md:text-left">
      <div className="relative shrink-0">
        <div className="absolute inset-6 rounded-full bg-gold/20 blur-3xl" aria-hidden />
        <Image
          src="/brand/escudo.png"
          alt="Escudo de Aguadulce 1848"
          width={240}
          height={240}
          priority
          className="crest-glow animate-float relative h-44 w-44 md:h-60 md:w-60"
        />
      </div>
      <div className="flex-1">
        <p className="text-xs font-semibold uppercase tracking-[0.3em] text-crimson">EA SPORTS FC · Clubes Pro · Panamá</p>
        <h1 className="mt-2 font-display text-5xl font-extrabold uppercase leading-[0.9] tracking-tight sm:text-7xl">
          {CLUB.name.split(" ")[0]} <span className="text-gold-gradient">{CLUB.name.split(" ")[1]}</span>
        </h1>
        <p className="mt-4 max-w-xl text-ink-2">
          Estadísticas de cada partido, análisis de rendimiento y crónicas generadas con inteligencia artificial.
        </p>
        <div className="mt-5">
          <SocialIcons />
        </div>
        {summary && (
          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-8 gap-y-4 md:justify-start">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-ink-3">Balance</p>
              <p className="font-display text-3xl font-bold">
                <span className="text-win">{summary.wins}V</span> <span className="text-draw">{summary.draws}E</span>{" "}
                <span className="text-loss">{summary.losses}D</span>
              </p>
            </div>
            <div>
              <p className="mb-1 text-[11px] uppercase tracking-wider text-ink-3">Últimos 5</p>
              <FormStrip matches={summary.form} />
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wider text-ink-3">Goles</p>
              <p className="font-display text-3xl font-bold">
                {summary.goalsFor}
                <span className="text-ink-3">:</span>
                {summary.goalsAgainst}
              </p>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

function Kpi({
  label,
  value,
  digits = 0,
  suffix = "",
  hint,
}: {
  label: string;
  value: number | null;
  digits?: number;
  suffix?: string;
  hint?: string;
}) {
  return (
    <div className="card p-4">
      <p className="text-[11px] uppercase tracking-wider text-ink-3">{label}</p>
      <p className="mt-1 font-display text-3xl font-bold tabular-nums">
        {value === null ? "–" : <CountUp value={value} digits={digits} suffix={suffix} />}
      </p>
      {hint && <p className="mt-0.5 text-xs text-ink-3">{hint}</p>}
    </div>
  );
}

function SectionTitle({ title, action }: { title: string; action?: React.ReactNode }) {
  return (
    <div className="mb-5 flex items-end justify-between">
      <h2 className="font-display text-3xl font-bold uppercase tracking-wide">
        <span className="mr-2 inline-block h-6 w-1.5 -translate-y-0.5 rounded-full bg-gold align-middle" aria-hidden />
        {title}
      </h2>
      {action}
    </div>
  );
}
