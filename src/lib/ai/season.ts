import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { AI_MODEL, CLUB } from "../config";
import type { Match } from "../ea/normalize";
import { aggregatePlayers } from "../stats";
import type { LeagueData } from "../vpn";
import { SeasonAnalysisSchema, type StoredSeasonAnalysis } from "./schema";

const SYSTEM = `Eres el analista de rendimiento de ${CLUB.name}, club de EA SPORTS FC Clubes Pro de Panamá que compite en la LFV.
Escribes en español neutro, con tono de analista deportivo profesional: directo, concreto, basado en datos y constructivo.

Reglas:
- Usa SOLO los datos proporcionados. No inventes jugadas, minutos de goles ni estadísticas.
- Cita cifras concretas para respaldar cada afirmación.
- Los totales del rival suman solo a sus jugadores registrados.
- Es un equipo de amigos que compite en serio: sé honesto con los problemas, pero propón soluciones aplicables en Clubes Pro (posicionamiento, roles, presión, circulación, comunicación).`;

const f1 = (n: number | null | undefined) => (n === null || n === undefined ? "-" : n.toFixed(1));

/** Análisis global de la temporada a partir de todos los partidos de liga. */
export async function analyzeSeason(matches: Match[], league: LeagueData | null): Promise<StoredSeasonAnalysis> {
  const chrono = [...matches].sort((a, b) => (a.league?.round ?? 0) - (b.league?.round ?? 0));

  const partidos = chrono.map((m) => {
    const s = m.us.stats;
    const scorers = m.us.players.filter((p) => p.goals).map((p) => `${p.name}×${p.goals}`).join(", ");
    const best = [...m.us.players].sort((a, b) => b.rating - a.rating)[0];
    return [
      `J${m.league?.round} ${m.result} ${m.us.goals}-${m.them.goals} vs ${m.them.name}`,
      `pase ${f1(s.passAccuracy)}% | entradas ${f1(s.tackleSuccess)}% | disparos ${s.shots} (rival ${m.them.stats.shots}) | paradas ${s.saves} | nota ${f1(s.avgRating)}`,
      `goles: ${scorers || "-"} | mejor: ${best ? `${best.name} ${best.rating}` : "-"}${m.league?.formation ? ` | ${m.league.formation}` : ""}`,
    ].join(" | ");
  });

  const jugadores = aggregatePlayers(chrono)
    .sort((a, b) => b.apps - a.apps)
    .map(
      (p) =>
        `${p.name} (${p.mainPos}) PJ ${p.apps} | G ${p.goals} A ${p.assists} | disparos ${p.shots} | pase ${f1(p.passAccuracy)}% | entradas ${f1(p.tackleSuccess)}% | paradas ${p.saves} | MVP ${p.mom} | nota ${f1(p.avgRating)}`,
    );

  const tabla = league?.table.map((r) => `${r.pos}. ${r.name} ${r.pts} pts (${r.w}-${r.d}-${r.l}, ${r.gf}:${r.ga})`) ?? [];
  const proximos = league?.upcoming.slice(0, 6).map((m) => `${m.round}: ${m.isHome ? "local" : "visitante"} vs ${m.opponent}`) ?? [];

  const prompt = [
    `Analiza la temporada de ${CLUB.name} en ${league?.competition?.name ?? "la LFV"} (${league?.competition?.stage ?? ""}).`,
    "",
    "<partidos>",
    ...partidos,
    "</partidos>",
    "",
    "<jugadores_temporada>",
    ...jugadores,
    "</jugadores_temporada>",
    tabla.length ? ["", "<tabla>", ...tabla, "</tabla>"].join("\n") : "",
    proximos.length ? ["", "<proximos_partidos>", ...proximos, "</proximos_partidos>"].join("\n") : "",
  ].join("\n");

  const response = await new Anthropic().beta.messages.parse({
    model: AI_MODEL,
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "medium", format: betaZodOutputFormat(SeasonAnalysisSchema) },
    system: SYSTEM,
    messages: [{ role: "user", content: prompt }],
  });

  if (response.stop_reason === "refusal") throw new Error("El modelo rechazó generar el análisis de temporada.");
  if (response.stop_reason === "max_tokens") throw new Error("El análisis de temporada quedó incompleto.");
  const content = response.parsed_output;
  if (!content) throw new Error("La respuesta del modelo no tenía el formato esperado.");
  return { model: response.model, createdAt: new Date().toISOString(), matchCount: matches.length, content };
}
