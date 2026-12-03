"use client";

import { useState } from "react";
import { fmtPct, POS_LABEL, ratingClass } from "@/lib/format";
import type { PlayerAggregate } from "@/lib/stats";

type Key = "avgRating" | "apps" | "goals" | "assists" | "shots" | "passAccuracy" | "tackleSuccess" | "saves" | "mom";

const COLS: { key: Key; label: string; title: string }[] = [
  { key: "apps", label: "PJ", title: "Partidos jugados" },
  { key: "avgRating", label: "Nota", title: "Valoración media" },
  { key: "goals", label: "G", title: "Goles" },
  { key: "assists", label: "A", title: "Asistencias" },
  { key: "shots", label: "Disp.", title: "Disparos" },
  { key: "passAccuracy", label: "Pase %", title: "Precisión de pase" },
  { key: "tackleSuccess", label: "Entr. %", title: "Éxito en entradas" },
  { key: "saves", label: "Par.", title: "Paradas" },
  { key: "mom", label: "MVP", title: "Veces jugador del partido" },
];

function Spark({ values }: { values: number[] }) {
  if (values.length < 2) return <span className="text-xs text-ink-3">—</span>;
  const w = 84, h = 24, min = Math.min(...values, 5), max = Math.max(...values, 9);
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * w},${h - ((v - min) / (max - min || 1)) * h}`).join(" ");
  const last = values[values.length - 1];
  return (
    <svg width={w} height={h + 4} viewBox={`0 -2 ${w} ${h + 4}`} aria-label={`Evolución de la nota, última ${last.toFixed(1)}`}>
      <polyline points={pts} fill="none" stroke="#c8941f" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={w} cy={h - ((last - min) / (max - min || 1)) * h} r="3" fill="#e3b341" />
    </svg>
  );
}

export function PlayersTable({ players }: { players: PlayerAggregate[] }) {
  const [sort, setSort] = useState<{ key: Key; dir: 1 | -1 }>({ key: "avgRating", dir: -1 });
  const rows = [...players].sort((a, b) => ((a[sort.key] ?? -1) - (b[sort.key] ?? -1)) * sort.dir);

  const onSort = (key: Key) => setSort((s) => (s.key === key ? { key, dir: s.dir === 1 ? -1 : 1 } : { key, dir: -1 }));

  return (
    <div className="card overflow-x-auto">
      <table className="w-full min-w-[820px] text-sm">
        <thead>
          <tr className="border-b border-white/5 text-[11px] uppercase tracking-wider text-ink-3">
            <th className="px-5 py-3 text-left font-medium">Jugador</th>
            {COLS.map((c) => (
              <th key={c.key} className="px-2 py-3 text-center font-medium" aria-sort={sort.key === c.key ? (sort.dir === 1 ? "ascending" : "descending") : "none"}>
                <button
                  title={c.title}
                  onClick={() => onSort(c.key)}
                  className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 uppercase hover:text-ink ${sort.key === c.key ? "text-gold" : ""}`}
                >
                  {c.label}
                  <span className="text-[9px]">{sort.key === c.key ? (sort.dir === 1 ? "▲" : "▼") : ""}</span>
                </button>
              </th>
            ))}
            <th className="px-4 py-3 text-left font-medium">Forma</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((p, i) => (
            <tr key={p.id} className="border-b border-white/[0.03] transition-colors hover:bg-white/[0.03]">
              <td className="px-5 py-3">
                <div className="flex items-center gap-3">
                  <span className="w-5 text-right font-display text-ink-3">{i + 1}</span>
                  <span className="w-10 rounded-md bg-gold/15 py-0.5 text-center text-[10px] font-bold text-gold">{POS_LABEL[p.mainPos]}</span>
                  <span className="font-medium">{p.name}</span>
                </div>
              </td>
              <td className="px-2 py-3 text-center tabular-nums">{p.apps}</td>
              <td className="px-2 py-3 text-center">
                <span className={`inline-block min-w-12 rounded-md px-1.5 py-0.5 font-display font-bold ${ratingClass(p.avgRating)}`}>
                  {p.avgRating?.toFixed(2) ?? "–"}
                </span>
              </td>
              <td className="px-2 py-3 text-center tabular-nums">{p.goals}</td>
              <td className="px-2 py-3 text-center tabular-nums">{p.assists}</td>
              <td className="px-2 py-3 text-center tabular-nums">{p.shots}</td>
              <td className="px-2 py-3 text-center tabular-nums">{fmtPct(p.passAccuracy, 0)}</td>
              <td className="px-2 py-3 text-center tabular-nums">{fmtPct(p.tackleSuccess, 0)}</td>
              <td className="px-2 py-3 text-center tabular-nums">{p.saves}</td>
              <td className="px-2 py-3 text-center tabular-nums">{p.mom || <span className="text-ink-3">0</span>}</td>
              <td className="px-4 py-3">
                <Spark values={p.ratings.slice(-10).map((r) => r.rating)} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
