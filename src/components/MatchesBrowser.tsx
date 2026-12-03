"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useMemo, useState } from "react";
import { matchCategory, type Match, type Result } from "@/lib/ea/normalize";
import { CATEGORY_LABEL, type MatchCategory } from "@/lib/ea/types";
import { formatDate } from "@/lib/format";
import { ResultBadge, RivalBadge, TypeChip } from "./match-ui";

type TypeFilter = "all" | MatchCategory;
const CATEGORY_ORDER: MatchCategory[] = ["lfv", "leagueMatch", "playoffMatch", "friendlyMatch"];
type ResultFilter = "all" | Result;

export function MatchesBrowser({ matches, headlines }: { matches: Match[]; headlines: Record<string, string> }) {
  const [type, setType] = useState<TypeFilter>("all");
  const [result, setResult] = useState<ResultFilter>("all");

  const types = useMemo(() => {
    const present = new Set(matches.map(matchCategory));
    return CATEGORY_ORDER.filter((c) => present.has(c));
  }, [matches]);
  const shown = matches.filter(
    (m) => (type === "all" || matchCategory(m) === type) && (result === "all" || m.result === result),
  );

  const tab = (active: boolean) =>
    `rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
      active ? "bg-gold text-navy-950" : "bg-white/5 text-ink-2 hover:bg-white/10 hover:text-ink"
    }`;

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center gap-2" role="toolbar" aria-label="Filtros">
        <button className={tab(type === "all")} onClick={() => setType("all")}>
          Todas
        </button>
        {types.map((t) => (
          <button key={t} className={tab(type === t)} onClick={() => setType(t)}>
            {CATEGORY_LABEL[t]}
          </button>
        ))}
        <span className="mx-2 h-6 w-px bg-white/10" aria-hidden />
        {(["all", "W", "D", "L"] as const).map((r) => (
          <button key={r} className={tab(result === r)} onClick={() => setResult(r)}>
            {r === "all" ? "Cualquier resultado" : r === "W" ? "Victorias" : r === "D" ? "Empates" : "Derrotas"}
          </button>
        ))}
        <span className="ml-auto text-sm text-ink-3">{shown.length} partido(s)</span>
      </div>

      <ul className="space-y-3">
        <AnimatePresence initial={false}>
          {shown.map((m) => (
            <motion.li
              key={m.id}
              layout
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98 }}
              transition={{ duration: 0.25 }}
            >
              <Link
                href={`/partidos/${m.id}`}
                className="card card-hover grid grid-cols-[auto_1fr_auto] items-center gap-4 px-4 py-3.5 sm:grid-cols-[auto_1fr_auto_auto] sm:px-5"
              >
                <ResultBadge result={m.result} />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <RivalBadge name={m.them.name} className="hidden h-7 w-7 text-[10px] sm:inline-flex" />
                    <p className="truncate font-medium">vs {m.them.name}</p>
                  </div>
                  <p className="mt-0.5 truncate text-sm text-ink-3">
                    {headlines[m.id] ?? `${formatDate(m.timestamp)} · pase ${m.us.stats.passAccuracy?.toFixed(0) ?? "–"}% · ${m.us.stats.shots} disparos`}
                  </p>
                </div>
                <div className="hidden flex-col items-end gap-1 text-xs text-ink-3 sm:flex">
                  <TypeChip match={m} />
                  <time>{formatDate(m.timestamp)}</time>
                </div>
                <p className="font-display text-3xl font-bold tabular-nums">
                  <span className={m.result === "W" ? "text-gold" : ""}>{m.us.goals}</span>
                  <span className="mx-1 text-ink-3">-</span>
                  {m.them.goals}
                </p>
              </Link>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
      {!shown.length && <p className="py-16 text-center text-ink-3">Ningún partido coincide con el filtro.</p>}
    </div>
  );
}
