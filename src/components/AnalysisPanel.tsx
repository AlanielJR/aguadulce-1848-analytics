import type { StoredAnalysis } from "@/lib/ai/schema";
import type { Insight } from "@/lib/stats";

const TONE: Record<Insight["tone"], string> = {
  good: "bg-win",
  bad: "bg-loss",
  neutral: "bg-draw",
};

export function QuickInsights({ insights }: { insights: Insight[] }) {
  return (
    <ul className="space-y-2.5">
      {insights.map((i, k) => (
        <li key={k} className="flex gap-3 text-sm text-ink-2">
          <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${TONE[i.tone]}`} aria-hidden />
          <span>{i.text}</span>
        </li>
      ))}
    </ul>
  );
}

export function AnalysisPanel({ analysis }: { analysis: StoredAnalysis }) {
  const a = analysis.content;
  return (
    <article className="card relative overflow-hidden p-6 sm:p-8">
      <div className="absolute -right-20 -top-20 h-56 w-56 rounded-full bg-gold/10 blur-3xl" aria-hidden />
      <div className="relative flex items-start justify-between gap-4">
        <div>
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-gold">
            <SparkIcon /> Análisis con IA
          </p>
          <h2 className="mt-2 font-display text-3xl font-bold leading-tight sm:text-4xl">{a.titular}</h2>
        </div>
        <div className="shrink-0 rounded-2xl border border-gold/30 bg-gold/10 px-4 py-2 text-center">
          <p className="text-[10px] uppercase tracking-wider text-gold">Nota</p>
          <p className="font-display text-3xl font-bold text-gold">{a.notaEquipo.toFixed(1)}</p>
        </div>
      </div>

      <div className="relative mt-5 space-y-3 text-[15px] leading-relaxed text-ink-2">
        {a.resumen.split(/\n\s*\n/).map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </div>

      <h3 className="mt-8 font-display text-lg font-bold uppercase tracking-wide">Claves del partido</h3>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {a.claves.map((c, i) => (
          <div key={i} className="rounded-xl border border-white/5 bg-white/[0.03] p-4">
            <p className="font-semibold text-ink">
              <span className="mr-2 font-display text-gold">{String(i + 1).padStart(2, "0")}</span>
              {c.titulo}
            </p>
            <p className="mt-1 text-sm text-ink-2">{c.detalle}</p>
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-gold/25 bg-gold/[0.07] p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-gold">MVP según el análisis</p>
          <p className="mt-1 font-display text-2xl font-bold">{a.mvp.nombre}</p>
          <p className="mt-1 text-sm text-ink-2">{a.mvp.motivo}</p>
        </div>
        <div className="rounded-xl border border-crimson/25 bg-crimson/[0.07] p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-crimson">A mejorar</p>
          <ul className="mt-2 space-y-1.5 text-sm text-ink-2">
            {a.aMejorar.map((x, i) => (
              <li key={i} className="flex gap-2">
                <span className="text-crimson" aria-hidden>›</span>
                {x}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <p className="mt-6 text-[11px] text-ink-3">
        Generado por {analysis.model} a partir de las estadísticas de EA. Puede contener imprecisiones.
      </p>
    </article>
  );
}

export function SparkIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M12 2l2.2 6.6L21 11l-6.8 2.4L12 20l-2.2-6.6L3 11l6.8-2.4z" />
    </svg>
  );
}
