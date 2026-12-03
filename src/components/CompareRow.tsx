"use client";

import { motion, useReducedMotion } from "motion/react";

/**
 * Fila de comparación tipo SofaScore: valor propio a la izquierda (dorado),
 * rival a la derecha (azul). Las barras representan la proporción de cada lado
 * o, con `max`, un porcentaje absoluto (para precisión de pase, etc.).
 */
export function CompareRow({
  label,
  us,
  them,
  kind = "int",
  max,
}: {
  label: string;
  us: number | null;
  them: number | null;
  kind?: "int" | "pct" | "dec2";
  max?: number;
}) {
  const reduce = useReducedMotion();
  const format = (n: number) => (kind === "pct" ? `${n.toFixed(1)}%` : kind === "dec2" ? n.toFixed(2) : String(n));
  const u = us ?? 0;
  const t = them ?? 0;
  const total = max ? max : u + t;
  const uPct = total > 0 ? (u / total) * 100 : 0;
  const tPct = total > 0 ? (t / total) * 100 : 0;
  const better = u === t ? null : u > t ? "us" : "them";

  const bar = (pct: number, side: "us" | "them") => (
    <div className={`flex h-2 flex-1 overflow-hidden rounded-full bg-white/5 ${side === "us" ? "justify-end" : ""}`}>
      <motion.div
        className={`h-full rounded-full ${side === "us" ? "bg-series-us" : "bg-series-them"}`}
        initial={reduce ? false : { width: 0 }}
        whileInView={{ width: `${pct}%` }}
        viewport={{ once: true }}
        transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
      />
    </div>
  );

  return (
    <div className="py-2.5">
      <div className="mb-1.5 flex items-baseline justify-between text-sm">
        <span className={`font-display text-lg font-semibold tabular-nums ${better === "us" ? "text-gold" : "text-ink"}`}>
          {us === null ? "–" : format(us)}
        </span>
        <span className="text-xs uppercase tracking-wider text-ink-3">{label}</span>
        <span className={`font-display text-lg font-semibold tabular-nums ${better === "them" ? "text-[#9fb4e6]" : "text-ink"}`}>
          {them === null ? "–" : format(them)}
        </span>
      </div>
      <div className="flex gap-2">
        {bar(uPct, "us")}
        {bar(tPct, "them")}
      </div>
    </div>
  );
}
