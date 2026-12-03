import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { hasSupabase } from "./config";
import type { StoredSeasonAnalysis } from "./ai/schema";
import { supabase } from "./supabase";

/**
 * Datos de liga desde Virtual Pro Network (VPN), donde el club juega la LFV.
 * VPN no ofrece API pública: sus páginas incluyen los datos en `__NEXT_DATA__`
 * (JSON). VPN (Cloudflare) bloquea a los servidores de Vercel, así que el
 * puente de casa (scripts/ea-bridge.mjs) lee las páginas como mucho cada
 * 30 minutos y las envía a POST /api/league; aquí se guarda la última copia.
 */
export const VPN_BASE = "https://virtualpronetwork.com";
export const VPN_TEAM_PATH = process.env.VPN_TEAM_PATH ?? "/pa/teams/aguadulce-1848";
export const TAG_LEAGUE = "league";

export type Outcome = "W" | "D" | "L";

export interface LeagueRow {
  pos: number;
  name: string;
  logo: string | null;
  gp: number;
  w: number;
  d: number;
  l: number;
  gf: number;
  ga: number;
  gd: number;
  pts: number;
  isUs: boolean;
}

export interface LeagueMatch {
  id: number;
  iso: string; // fecha y hora con zona (hora de la competición)
  round: string;
  competition: string;
  isHome: boolean;
  opponent: string;
  opponentLogo: string | null;
  href: string;
  goalsFor: number | null;
  goalsAgainst: number | null;
  outcome: Outcome | null;
  forfeit: boolean;
}

export interface LeagueRound {
  round: number;
  isHome: boolean;
  opponent: string;
  goalsFor: number | null;
  goalsAgainst: number | null;
  played: boolean;
  forfeit: boolean;
}

export interface LeagueData {
  teamUrl: string;
  competition: { name: string; stage: string; logo: string | null; href: string } | null;
  summary: {
    position: number | null;
    teamsCount: number | null;
    points: number | null;
    played: number;
    won: number;
    drawn: number;
    lost: number;
    goalsFor: number;
    goalsAgainst: number;
    form: Outcome[]; // más reciente primero
  } | null;
  table: LeagueRow[];
  upcoming: LeagueMatch[];
  results: LeagueMatch[];
  /** Todas las jornadas de Aguadulce, jugadas o no (incluye incomparecencias). */
  rounds: LeagueRound[];
  fetchedAt: string;
}

/* eslint-disable @typescript-eslint/no-explicit-any -- JSON externo sin tipos */
async function pageProps(path: string): Promise<any> {
  const res = await fetch(VPN_BASE + path, {
    headers: { Accept: "text/html", "User-Agent": "Aguadulce1848-Analytics (fan site)" },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`VPN ${path}: HTTP ${res.status}`);
  const html = await res.text();
  const m = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  if (!m) throw new Error(`VPN ${path}: sin __NEXT_DATA__`);
  return JSON.parse(m[1]).props.pageProps;
}

/** "2026-12" + "2" + "23:00" + "Panama (GMT-5)" → "2026-12-02T23:00:00-05:00" */
function toIso(monthKey: string, day: string, time: string, zone: string): string {
  const off = zone.match(/GMT([+-])(\d{1,2})(?::(\d{2}))?/);
  const tz = off ? `${off[1]}${off[2].padStart(2, "0")}:${off[3] ?? "00"}` : "-05:00";
  return `${monthKey}-${day.padStart(2, "0")}T${time.padStart(5, "0")}:00${tz}`;
}

const mapMatch = (i: any): LeagueMatch => ({
  id: i.id,
  iso: toIso(i.monthKey, String(i.dayNumber), i.timeLabel ?? "00:00", i.zoneLabel ?? ""),
  round: i.roundLabel ?? "",
  competition: i.competitionName ?? "",
  isHome: Boolean(i.isHome),
  opponent: i.opponentName ?? "Por definir",
  opponentLogo: i.opponentLogoUrl ?? null,
  href: VPN_BASE + (i.href ?? ""),
  goalsFor: i.goalsFor ?? null,
  goalsAgainst: i.goalsAgainst ?? null,
  outcome: (["W", "D", "L"].includes(i.outcome) ? i.outcome : null) as Outcome | null,
  forfeit: Boolean(i.forfeit),
});

/** Páginas de VPN tal como las envía el puente (pageProps de cada una). */
export interface VpnPages {
  team: any;
  fixtures: any;
  results: any;
  standings: any | null;
}

/** Busca la competición de liga activa en la página del equipo. */
export const leagueHref = (team: any): string | null =>
  (team?.general?.competitions ?? []).find((c: any) => c.kind === "league" && !c.withdrawn)?.href ?? null;

async function fetchPages(): Promise<VpnPages> {
  const [team, fixtures, results] = await Promise.all([
    pageProps(VPN_TEAM_PATH),
    pageProps(`${VPN_TEAM_PATH}/matches?view=fixtures`),
    pageProps(`${VPN_TEAM_PATH}/matches?view=results`),
  ]);
  const href = leagueHref(team);
  return { team, fixtures, results, standings: href ? await pageProps(href) : null };
}

function buildRounds(standings: any, teamId: number): LeagueRound[] {
  const rows: any[] = standings?.table ?? [];
  const names = new Map(rows.map((r) => [Number(r.tid), String(r.team?.name ?? "").replace(/\s+LFV$/i, "")]));
  const ours = rows.find((r) => Number(r.tid) === teamId);
  return (ours?.matches ?? [])
    .map((m: any) => {
      const home = Number(m.team1) === teamId;
      const gf = home ? m.gteam1 : m.gteam2;
      const ga = home ? m.gteam2 : m.gteam1;
      const played = Boolean(m.published) && gf !== null && ga !== null;
      return {
        round: m.round,
        isHome: home,
        opponent: names.get(Number(home ? m.team2 : m.team1)) ?? "?",
        goalsFor: played ? gf : null,
        goalsAgainst: played ? ga : null,
        played,
        forfeit: Boolean(m.forfeit),
      };
    })
    .sort((a: LeagueRound, b: LeagueRound) => a.round - b.round);
}

/** Convierte las páginas de VPN en los datos que muestra la web. */
export function buildLeague({ team, fixtures, results, standings }: VpnPages): LeagueData {
  const comp = (team.general?.competitions ?? []).find((c: any) => c.kind === "league" && !c.withdrawn);
  const sum = comp && (team.general?.summaries ?? []).find((s: any) => s.scopeKey === comp.scopeKey);

  let table: LeagueRow[] = [];
  if (standings) {
    table = (standings.table ?? []).map((r: any) => ({
      pos: r.pos,
      name: r.team?.name ?? "",
      logo: r.team?.logoSmallUrl ?? null,
      gp: r.gp,
      w: r.gw,
      d: r.gt,
      l: r.gl,
      gf: r.gf,
      ga: r.gc,
      gd: r.gd,
      pts: r.pts,
      isUs: Number(r.tid) === Number(team.teamId),
    }));
  }

  return {
    teamUrl: VPN_BASE + VPN_TEAM_PATH,
    competition: comp
      ? { name: comp.name, stage: comp.stageLabel ?? "", logo: comp.logoUrl ?? null, href: VPN_BASE + comp.href }
      : null,
    summary: sum
      ? {
          position: sum.position,
          teamsCount: sum.teamsCount,
          points: sum.points,
          played: sum.played,
          won: sum.won,
          drawn: sum.drawn,
          lost: sum.lost,
          goalsFor: sum.goalsFor,
          goalsAgainst: sum.goalsAgainst,
          form: (sum.form ?? []).filter((f: string) => ["W", "D", "L"].includes(f)),
        }
      : null,
    table,
    rounds: buildRounds(standings, Number(team.teamId)),
    upcoming: (fixtures.matches?.items ?? []).filter((i: any) => i.status === "scheduled").map(mapMatch),
    results: (results.matches?.items ?? []).filter((i: any) => i.status === "played").slice(0, 10).map(mapMatch),
    fetchedAt: new Date().toISOString(),
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

/** Guarda la última copia enviada por el puente. */
export async function saveLeague(data: LeagueData) {
  const { error } = await supabase()
    .from("league_snapshot")
    .upsert({ id: "current", data, updated_at: new Date().toISOString() });
  if (error) throw new Error(`Supabase: ${error.message}`);
}

/**
 * Datos de liga: la última copia guardada por el puente. Sin base de datos
 * (desarrollo local) se leen directamente de VPN. Null si no hay datos.
 */
export async function getLeague(): Promise<LeagueData | null> {
  "use cache";
  cacheTag(TAG_LEAGUE);
  cacheLife({ stale: 300, revalidate: 1800, expire: 86400 });
  try {
    if (hasSupabase()) {
      const { data, error } = await supabase().from("league_snapshot").select("data").eq("id", "current").maybeSingle();
      if (error) throw new Error(`Supabase: ${error.message}`);
      return (data?.data as LeagueData | undefined) ?? null;
    }
    return buildLeague(await fetchPages());
  } catch (e) {
    console.error("[vpn]", (e as Error).message);
    return null;
  }
}

/* ---------------- Análisis de temporada (misma tabla, otra fila) ---------------- */

const SEASON_ROW = "season-analysis";

export async function getSeasonAnalysis(): Promise<StoredSeasonAnalysis | null> {
  "use cache";
  cacheTag(TAG_LEAGUE);
  cacheLife("hours");
  if (!hasSupabase()) return null;
  const { data, error } = await supabase().from("league_snapshot").select("data").eq("id", SEASON_ROW).maybeSingle();
  if (error) {
    console.error("[season]", error.message);
    return null;
  }
  return (data?.data as StoredSeasonAnalysis | undefined) ?? null;
}

export async function saveSeasonAnalysis(a: StoredSeasonAnalysis) {
  const { error } = await supabase()
    .from("league_snapshot")
    .upsert({ id: SEASON_ROW, data: a, updated_at: new Date().toISOString() });
  if (error) throw new Error(`Supabase: ${error.message}`);
}
