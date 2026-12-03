import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { AI_MODEL, CLUB } from "../config";
import type { Match } from "../ea/normalize";
import { matchLabel } from "../ea/normalize";
import { MatchAnalysisSchema, type StoredAnalysis } from "./schema";

const SYSTEM = `Eres el analista de rendimiento de ${CLUB.name}, un club competitivo de EA SPORTS FC (modalidad Clubes Pro) de Panamá.
Escribes en español neutro, con tono de analista deportivo profesional (estilo Opta/SofaScore): directo, concreto y basado en datos.

Reglas:
- Usa SOLO los datos proporcionados. No inventes jugadas, minutos de goles, formaciones ni estadísticas que no aparezcan.
- Los totales de equipo suman solo a los jugadores humanos registrados; si el rival tiene menos registrados, sus totales son parciales: dilo cuando compares.
- El marcador oficial es el de "marcador", no la suma de goles individuales.
- Cita cifras concretas (porcentajes, conteos, valoraciones) para respaldar cada afirmación.
- Si hay contexto de partidos anteriores, úsalo para señalar tendencias, sin repetir sus datos de forma exhaustiva.
- Las críticas deben ser constructivas y accionables para un equipo amateur que juega por diversión y competición.`;

function compactMatch(m: Match) {
  const team = (t: Match["us"]) => ({
    club: t.name,
    goles: t.goals,
    jugadoresRegistrados: t.stats.registeredPlayers,
    disparos: t.stats.shots,
    pases: `${t.stats.passesMade}/${t.stats.passAttempts}`,
    precisionPase: t.stats.passAccuracy?.toFixed(1) ?? null,
    entradas: `${t.stats.tacklesMade}/${t.stats.tackleAttempts}`,
    exitoEntradas: t.stats.tackleSuccess?.toFixed(1) ?? null,
    paradas: t.stats.saves,
    rojas: t.stats.redCards,
    valoracionMedia: t.stats.avgRating?.toFixed(2) ?? null,
    jugadores: t.players.map((p) => ({
      nombre: p.name,
      pos: p.pos,
      nota: p.rating,
      goles: p.goals,
      asist: p.assists,
      disparos: p.shots,
      pases: `${p.passesMade}/${p.passAttempts}`,
      entradas: `${p.tacklesMade}/${p.tackleAttempts}`,
      paradas: p.saves,
      mvp: p.mom || undefined,
      roja: p.redCards || undefined,
    })),
  });
  return {
    id: m.id,
    competicion: m.league ? `${m.league.competition} · Jornada ${m.league.round}` : matchLabel(m),
    formacion: m.league?.formation,
    fechaUTC: new Date(m.timestamp * 1000).toISOString(),
    marcador: `${m.us.name} ${m.us.goals} - ${m.them.goals} ${m.them.name}`,
    resultado: m.result === "W" ? "victoria" : m.result === "D" ? "empate" : "derrota",
    porAbandono: m.wonByDnf || undefined,
    nosotros: team(m.us),
    rival: team(m.them),
  };
}

function contextLine(m: Match) {
  const s = m.us.stats;
  return `${new Date(m.timestamp * 1000).toISOString().slice(0, 10)} [${matchLabel(m)}] ${m.result} ${m.us.goals}-${m.them.goals} vs ${m.them.name} | pase ${s.passAccuracy?.toFixed(0) ?? "-"}% | entradas ${s.tackleSuccess?.toFixed(0) ?? "-"}% | disparos ${s.shots} | nota ${s.avgRating?.toFixed(2) ?? "-"}`;
}

/**
 * Genera el análisis de un partido con Claude.
 * `previous` son los partidos anteriores (más reciente primero) para dar contexto de forma.
 */
export async function analyzeMatch(match: Match, previous: Match[]): Promise<StoredAnalysis> {
  const client = new Anthropic();

  const prompt = [
    "Analiza este partido de Aguadulce 1848.",
    "",
    "<partido>",
    JSON.stringify(compactMatch(match), null, 1),
    "</partido>",
    previous.length
      ? ["", "<forma_previa>", ...previous.slice(0, 5).map(contextLine), "</forma_previa>"].join("\n")
      : "",
  ].join("\n");

  const response = await client.beta.messages.parse({
    model: AI_MODEL,
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "medium", format: betaZodOutputFormat(MatchAnalysisSchema) },
    system: SYSTEM,
    messages: [{ role: "user", content: prompt }],
  });

  if (response.stop_reason === "refusal") {
    throw new Error("El modelo rechazó generar este análisis.");
  }
  if (response.stop_reason === "max_tokens") {
    throw new Error("El análisis quedó incompleto (límite de tokens).");
  }
  const content = response.parsed_output;
  if (!content) throw new Error("La respuesta del modelo no tenía el formato esperado.");

  content.notaEquipo = Math.min(10, Math.max(1, Math.round(content.notaEquipo * 10) / 10));
  return { model: response.model, createdAt: new Date().toISOString(), content };
}
