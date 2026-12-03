import Link from "next/link";
import { matchLabel, type Match, type Result } from "@/lib/ea/normalize";
import { formatDate, RESULT_LABEL } from "@/lib/format";

const RESULT_STYLE: Record<Result, string> = {
  W: "bg-win text-navy-950",
  D: "bg-draw text-navy-950",
  L: "bg-loss text-white",
};

export function ResultBadge({ result, size = "md" }: { result: Result; size?: "sm" | "md" | "lg" }) {
  const dims = size === "lg" ? "h-10 w-10 text-lg" : size === "sm" ? "h-6 w-6 text-xs" : "h-8 w-8 text-sm";
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-lg font-display font-bold ${dims} ${RESULT_STYLE[result]}`}
      title={RESULT_LABEL[result].long}
      aria-label={RESULT_LABEL[result].long}
    >
      {RESULT_LABEL[result].short}
    </span>
  );
}

export function FormStrip({ matches }: { matches: Match[] }) {
  return (
    <div className="flex items-center gap-1.5" aria-label="Forma reciente">
      {[...matches].reverse().map((m) => (
        <Link key={m.id} href={`/partidos/${m.id}`} className="transition-transform hover:-translate-y-0.5">
          <ResultBadge result={m.result} />
        </Link>
      ))}
    </div>
  );
}

export function TypeChip({ match }: { match: Match }) {
  const lfv = Boolean(match.league);
  return (
    <span
      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider ${
        lfv ? "border-gold/30 bg-gold/10 text-gold" : "border-white/10 bg-white/5 text-ink-2"
      }`}
    >
      {matchLabel(match)}
    </span>
  );
}

export function RivalBadge({ name, className = "" }: { name: string; className?: string }) {
  const initials = name
    .replace(/[^\p{L}\p{N} ]/gu, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
  return (
    <span
      className={`inline-flex items-center justify-center rounded-full bg-gradient-to-br from-navy-600 to-navy-700 font-display font-bold text-ink-2 ring-1 ring-white/10 ${className}`}
      aria-hidden
    >
      {initials || "?"}
    </span>
  );
}

export function MatchCard({ match, headline }: { match: Match; headline?: string }) {
  const acc = match.us.stats.passAccuracy;
  return (
    <Link
      href={`/partidos/${match.id}`}
      className="card card-hover group flex h-full flex-col gap-4 p-5"
    >
      <div className="flex items-center justify-between text-xs text-ink-3">
        <TypeChip match={match} />
        <time>{formatDate(match.timestamp)}</time>
      </div>

      <div className="flex items-center gap-2.5">
        <RivalBadge name={match.them.name} className="h-8 w-8 shrink-0 text-[11px]" />
        <p className="min-w-0 break-words text-sm font-medium leading-tight text-ink-2">vs {match.them.name}</p>
      </div>

      <div className="flex items-center gap-3">
        <ResultBadge result={match.result} />
        <div className="min-w-0 flex-1">
          <p className="font-display text-4xl font-bold leading-none tracking-tight">
            <span className={match.result === "W" ? "text-gold" : ""}>{match.us.goals}</span>
            <span className="mx-1.5 text-ink-3">–</span>
            {match.them.goals}
          </p>
        </div>
      </div>

      {headline ? (
        <p className="line-clamp-2 text-sm leading-snug text-ink">
          <span className="mr-1.5 rounded bg-gold/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-gold">IA</span>
          {headline}
        </p>
      ) : (
        <p className="text-sm text-ink-3">Análisis IA pendiente</p>
      )}

      <dl className="mt-auto grid grid-cols-3 gap-2 border-t border-white/5 pt-3 text-center">
        <div>
          <dt className="text-[10px] uppercase tracking-wider text-ink-3">Pase</dt>
          <dd className="font-display text-lg font-semibold">{acc !== null ? `${acc.toFixed(0)}%` : "–"}</dd>
        </div>
        <div>
          <dt className="text-[10px] uppercase tracking-wider text-ink-3">Disparos</dt>
          <dd className="font-display text-lg font-semibold">{match.us.stats.shots}</dd>
        </div>
        <div>
          <dt className="text-[10px] uppercase tracking-wider text-ink-3">Nota</dt>
          <dd className="font-display text-lg font-semibold">{match.us.stats.avgRating?.toFixed(2) ?? "–"}</dd>
        </div>
      </dl>
    </Link>
  );
}

export function EmptyState({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="card mx-auto my-10 max-w-xl p-10 text-center">
      <p className="font-display text-2xl font-bold uppercase">{title}</p>
      <div className="mt-3 text-sm text-ink-2">{children}</div>
    </div>
  );
}
