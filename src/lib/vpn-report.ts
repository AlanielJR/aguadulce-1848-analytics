import { CLUB } from "./config";
import type { RawPlayerEntry, StoredMatch } from "./ea/types";
import { VPN_BASE } from "./vpn";

/* eslint-disable @typescript-eslint/no-explicit-any -- JSON externo sin tipos */

/**
 * Informe de partido de Virtual Pro Network (pageProps.report, recortado por el
 * puente). VPN copia de EA las estadísticas de cada jugador (`ea`) y guarda
 * goles/asistencias/tarjetas por código de evento (`stats`).
 */
export type VpnReport = any;

const cleanName = (n: string) => String(n ?? "").replace(/\s+LFV$/i, "");

function eventIds(report: VpnReport) {
  const byKey = (key: string, fallback: string) =>
    String((report.events ?? []).find((e: any) => String(e.key).toLowerCase() === key)?.id ?? fallback);
  return { goal: byKey("goal", "1"), assist: byKey("assist", "2"), red: byKey("redcard", "6") };
}

function players(side: any, ev: ReturnType<typeof eventIds>): Record<string, RawPlayerEntry> {
  const out: Record<string, RawPlayerEntry> = {};
  for (const p of side.players ?? []) {
    const ea = p.ea ?? {};
    const st = p.stats ?? {};
    out[`vpn-${p.userId ?? p.name}`] = {
      playername: p.name,
      pos: p.position?.group ?? "",
      rating: ea.rating ?? 0,
      goals: st[ev.goal] ?? 0,
      assists: st[ev.assist] ?? 0,
      shots: ea.shots ?? 0,
      passesmade: ea.passesMade ?? 0,
      passattempts: ea.passAttempts ?? 0,
      tacklesmade: ea.tacklesMade ?? 0,
      tackleattempts: ea.tackleAttempts ?? 0,
      saves: ea.saves ?? 0,
      redcards: st[ev.red] ?? 0,
      mom: p.motm ? 1 : 0,
      secondsPlayed: (ea.minutes ?? 0) * 60,
    };
  }
  return out;
}

/**
 * Convierte un informe de VPN al formato de partido de EA que usa toda la web.
 * `ourTeamId` es el id de Aguadulce en VPN. Devuelve null si no se puede usar
 * (sin publicar, por incomparecencia o sin jugadores).
 */
export function reportToStored(report: VpnReport, ourTeamId: number): StoredMatch | null {
  const m = report?.match;
  if (!m?.published || m.forfeit || !report.home || !report.away) return null;
  const weAreHome = Number(report.home.teamId) === ourTeamId;
  if (!weAreHome && Number(report.away.teamId) !== ourTeamId) return null;
  const us = weAreHome ? report.home : report.away;
  const them = weAreHome ? report.away : report.home;
  if (!us.players?.length) return null;

  const gf = weAreHome ? m.score?.home : m.score?.away;
  const ga = weAreHome ? m.score?.away : m.score?.home;
  if (typeof gf !== "number" || typeof ga !== "number") return null;

  const ev = eventIds(report);
  const themId = `vpn-team-${them.teamId}`;
  return {
    matchType: "friendlyMatch", // en EA, la LFV se juega como amistoso privado
    raw: {
      matchId: `vpn-${m.id}`,
      timestamp: Math.round(Date.parse(m.date) / 1000),
      league: {
        source: "vpn",
        vpnMatchId: m.id,
        round: m.round,
        competition: report.competition?.name ?? "LFV",
        href: `${VPN_BASE}/${report.slug ?? "pa"}/matches/${m.id}`,
        formation: us.report?.formation?.name,
      },
      clubs: {
        [CLUB.id]: { goals: gf, goalsAgainst: ga, details: { name: CLUB.name } },
        [themId]: { goals: ga, goalsAgainst: gf, details: { name: cleanName(them.team?.name) } },
      },
      players: { [CLUB.id]: players(us, ev), [themId]: players(them, ev) },
    },
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */
