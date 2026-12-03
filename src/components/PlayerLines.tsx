import type { PlayerLine } from "@/lib/ea/normalize";
import { fmtPct, POS_LABEL, ratingClass } from "@/lib/format";

const pct = (a: number, b: number) => (b > 0 ? (a / b) * 100 : null);

export function PlayerLines({ players, accent }: { players: PlayerLine[]; accent: "us" | "them" }) {
  if (!players.length) return <p className="p-5 text-sm text-ink-3">Sin jugadores registrados.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-sm">
        <thead>
          <tr className="border-b border-white/5 text-left text-[11px] uppercase tracking-wider text-ink-3">
            <th className="px-4 py-3 font-medium">Jugador</th>
            <th className="px-2 py-3 text-center font-medium">Nota</th>
            <th className="px-2 py-3 text-center font-medium" title="Goles">G</th>
            <th className="px-2 py-3 text-center font-medium" title="Asistencias">A</th>
            <th className="px-2 py-3 text-center font-medium" title="Disparos">Disp.</th>
            <th className="px-2 py-3 text-center font-medium">Pases</th>
            <th className="px-2 py-3 text-center font-medium">Entradas</th>
            <th className="px-2 py-3 text-center font-medium" title="Paradas">Par.</th>
          </tr>
        </thead>
        <tbody>
          {players.map((p) => (
            <tr key={p.id} className="border-b border-white/[0.03] transition-colors hover:bg-white/[0.03]">
              <td className="px-4 py-2.5">
                <div className="flex items-center gap-2.5">
                  <span
                    className={`w-9 rounded-md py-0.5 text-center text-[10px] font-bold ${
                      accent === "us" ? "bg-gold/15 text-gold" : "bg-series-them/15 text-[#9fb4e6]"
                    }`}
                  >
                    {POS_LABEL[p.pos]}
                  </span>
                  <span className="font-medium text-ink">{p.name}</span>
                  {p.mom && (
                    <span className="rounded bg-gold px-1.5 text-[10px] font-bold text-navy-950" title="Jugador del partido">
                      MVP
                    </span>
                  )}
                  {p.redCards > 0 && <span className="h-3.5 w-2.5 rounded-[2px] bg-loss" title="Tarjeta roja" />}
                </div>
              </td>
              <td className="px-2 py-2.5 text-center">
                <span className={`inline-block min-w-11 rounded-md px-1.5 py-0.5 font-display font-bold ${ratingClass(p.rating)}`}>
                  {p.rating ? p.rating.toFixed(1) : "–"}
                </span>
              </td>
              <td className="px-2 py-2.5 text-center tabular-nums">{p.goals || <span className="text-ink-3">0</span>}</td>
              <td className="px-2 py-2.5 text-center tabular-nums">{p.assists || <span className="text-ink-3">0</span>}</td>
              <td className="px-2 py-2.5 text-center tabular-nums">{p.shots}</td>
              <td className="px-2 py-2.5 text-center tabular-nums">
                {p.passesMade}/{p.passAttempts}{" "}
                <span className="text-xs text-ink-3">{fmtPct(pct(p.passesMade, p.passAttempts), 0)}</span>
              </td>
              <td className="px-2 py-2.5 text-center tabular-nums">
                {p.tacklesMade}/{p.tackleAttempts}
              </td>
              <td className="px-2 py-2.5 text-center tabular-nums">{p.saves || <span className="text-ink-3">0</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
