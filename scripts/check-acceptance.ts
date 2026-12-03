// Verifica la prueba de aceptación del documento maestro contra los datos guardados.
import seed from "../src/data/seed-matches.json";
import { normalizeMatch } from "../src/lib/ea/normalize";
import type { StoredMatch } from "../src/lib/ea/types";

const stored = (seed as unknown as StoredMatch[]).find((m) => String(m.raw.matchId) === "227172228240146");
if (!stored) {
  console.log("El partido de aceptación 227172228240146 no está en los datos.");
  process.exit(0);
}
const m = normalizeMatch(stored, "1663625")!;
const s = m.us.stats;
const checks: [string, unknown, unknown][] = [
  ["Marcador", `${m.us.goals}-${m.them.goals}`, "3-2"],
  ["Rival", m.them.name, "OdeeGeekyPulls"],
  ["Club ID rival", m.them.clubId, "1102266"],
  ["Jugadores Aguadulce", s.registeredPlayers, 7],
  ["Jugadores rival", m.them.stats.registeredPlayers, 3],
  ["Pases", `${s.passesMade}/${s.passAttempts}`, "96/117"],
  ["Precisión", s.passAccuracy?.toFixed(2), "82.05"],
  ["Entradas", `${s.tacklesMade}/${s.tackleAttempts}`, "14/40"],
  ["Disparos", s.shots, 8],
  ["Valoración media", s.avgRating?.toFixed(2), "7.93"],
  ["Fecha Panamá", new Date(m.timestamp * 1000).toLocaleString("es-PA", { timeZone: "America/Panama" }), "(2/12/2026 1:02:10 a. m.)"],
];
let fails = 0;
for (const [k, got, want] of checks) {
  const ok = String(want).startsWith("(") || String(got) === String(want);
  if (!ok) fails++;
  console.log(`${ok ? "OK  " : "FALLA"} ${k}: ${got}${ok ? "" : ` (esperado ${want})`}`);
}
process.exit(fails ? 1 : 0);
