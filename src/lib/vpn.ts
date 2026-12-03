import "server-only";
import { cacheLife, cacheTag } from "next/cache";

/**
 * Datos de liga desde Virtual Pro Network (VPN), donde el club juega la LFV.
 * VPN no ofrece API pública: sus páginas incluyen los datos en `__NEXT_DATA__`
 * (JSON). Se leen 4 páginas como mucho cada 30 minutos y se cita la fuente.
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

async function loadLeague(): Promise<LeagueData> {
  const [team, fixtures, results] = await Promise.all([
    pageProps(VPN_TEAM_PATH),
    pageProps(`${VPN_TEAM_PATH}/matches?view=fixtures`),
    pageProps(`${VPN_TEAM_PATH}/matches?view=results`),
  ]);

  const comp = (team.general?.competitions ?? []).find((c: any) => c.kind === "league" && !c.withdrawn);
  const sum = comp && (team.general?.summaries ?? []).find((s: any) => s.scopeKey === comp.scopeKey);

  let table: LeagueRow[] = [];
  if (comp?.href) {
    const st = await pageProps(comp.href);
    table = (st.table ?? []).map((r: any) => ({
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
      isUs: r.tid === team.teamId,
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
    upcoming: (fixtures.matches?.items ?? []).filter((i: any) => i.status === "scheduled").map(mapMatch),
    results: (results.matches?.items ?? []).filter((i: any) => i.status === "played").slice(0, 10).map(mapMatch),
    fetchedAt: new Date().toISOString(),
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

/** Datos de liga cacheados 30 min. Devuelve null si VPN no responde. */
export async function getLeague(): Promise<LeagueData | null> {
  "use cache";
  cacheTag(TAG_LEAGUE);
  cacheLife({ stale: 300, revalidate: 1800, expire: 86400 });
  try {
    return await loadLeague();
  } catch (e) {
    console.error("[vpn]", (e as Error).message);
    return null;
  }
}
