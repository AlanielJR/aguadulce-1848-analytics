import type { LeagueMeta, MatchType, RawMatch, RawPlayerEntry, StoredMatch } from "./types";
import { MATCH_TYPE_LABEL, MATCH_TYPES, type MatchCategory } from "./types";

export type Result = "W" | "D" | "L";

export type Position = "GK" | "DEF" | "MID" | "FWD" | "?";

export interface PlayerLine {
  id: string;
  name: string;
  pos: Position;
  rating: number;
  goals: number;
  assists: number;
  shots: number;
  passesMade: number;
  passAttempts: number;
  tacklesMade: number;
  tackleAttempts: number;
  saves: number;
  redCards: number;
  mom: boolean;
  secondsPlayed: number;
}

export interface TeamStats {
  shots: number;
  passesMade: number;
  passAttempts: number;
  passAccuracy: number | null; // 0-100
  tacklesMade: number;
  tackleAttempts: number;
  tackleSuccess: number | null; // 0-100
  saves: number;
  redCards: number;
  avgRating: number | null;
  registeredPlayers: number;
}

export interface TeamSide {
  clubId: string;
  name: string;
  goals: number;
  stats: TeamStats;
  players: PlayerLine[];
}

export interface Match {
  id: string;
  matchType: MatchType;
  timestamp: number; // segundos Unix (UTC)
  result: Result;
  wonByDnf: boolean;
  us: TeamSide;
  them: TeamSide;
  /** Si es un partido de la LFV: jornada, competición y enlace a VPN. */
  league: LeagueMeta | null;
}

export const num = (v: unknown): number => {
  if (typeof v === "number") return Number.isFinite(v) ? v : 0;
  if (typeof v === "string" && v.trim() !== "") {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
};

const pct = (a: number, b: number) => (b > 0 ? (a / b) * 100 : null);

export function mapPosition(pos: unknown): Position {
  const p = String(pos ?? "").toLowerCase();
  if (p.includes("goal") || p === "gk" || p === "0") return "GK";
  if (p.includes("def") || p === "1") return "DEF";
  if (p.includes("mid") || p === "2") return "MID";
  if (p.includes("for") || p.includes("att") || p === "3") return "FWD";
  return "?";
}

function toPlayer(id: string, p: RawPlayerEntry): PlayerLine {
  return {
    id,
    name: String(p.playername ?? `Jugador ${id}`),
    pos: mapPosition(p.pos),
    rating: num(p.rating),
    goals: num(p.goals),
    assists: num(p.assists),
    shots: num(p.shots),
    passesMade: num(p.passesmade),
    passAttempts: num(p.passattempts),
    tacklesMade: num(p.tacklesmade),
    tackleAttempts: num(p.tackleattempts),
    saves: num(p.saves),
    redCards: num(p.redcards),
    mom: num(p.mom) > 0,
    secondsPlayed: num(p.secondsPlayed),
  };
}

const POS_ORDER: Record<Position, number> = { GK: 0, DEF: 1, MID: 2, FWD: 3, "?": 4 };

function teamStats(players: PlayerLine[]): TeamStats {
  const sum = (k: keyof PlayerLine) => players.reduce((acc, p) => acc + (p[k] as number), 0);
  const rated = players.filter((p) => p.rating > 0);
  const passesMade = sum("passesMade");
  const passAttempts = sum("passAttempts");
  const tacklesMade = sum("tacklesMade");
  const tackleAttempts = sum("tackleAttempts");
  return {
    shots: sum("shots"),
    passesMade,
    passAttempts,
    passAccuracy: pct(passesMade, passAttempts),
    tacklesMade,
    tackleAttempts,
    tackleSuccess: pct(tacklesMade, tackleAttempts),
    saves: sum("saves"),
    redCards: sum("redCards"),
    avgRating: rated.length ? rated.reduce((a, p) => a + p.rating, 0) / rated.length : null,
    registeredPlayers: players.length,
  };
}

function side(raw: RawMatch, clubId: string): TeamSide {
  const club = raw.clubs[clubId] ?? {};
  const players = Object.entries(raw.players?.[clubId] ?? {})
    .map(([id, p]) => toPlayer(id, p))
    .sort((a, b) => POS_ORDER[a.pos] - POS_ORDER[b.pos] || b.rating - a.rating);
  // El marcador oficial sale de `clubs`, nunca de sumar los goles individuales.
  const goals = num(club.goals ?? club.score);
  return {
    clubId,
    name: String(club.details?.name ?? `Club ${clubId}`),
    goals,
    stats: teamStats(players),
    players,
  };
}

/** Convierte un partido crudo de EA al modelo de la web, visto desde nuestro club. */
export function normalizeMatch(stored: StoredMatch, ourClubId: string): Match | null {
  const { raw, matchType } = stored;
  if (!raw?.clubs || !raw.clubs[ourClubId]) return null;
  const rivalId = Object.keys(raw.clubs).find((id) => id !== ourClubId);
  if (!rivalId) return null;

  const us = side(raw, ourClubId);
  const them = side(raw, rivalId);
  const ourClub = raw.clubs[ourClubId];
  const goalsAgainst = num(ourClub.goalsAgainst ?? them.goals);
  them.goals = goalsAgainst;

  const result: Result = us.goals > goalsAgainst ? "W" : us.goals < goalsAgainst ? "L" : "D";
  return {
    id: String(raw.matchId),
    matchType,
    timestamp: num(raw.timestamp),
    result,
    wonByDnf: num(ourClub.winnerByDnf) > 0,
    us,
    them,
    league: raw.league ?? null,
  };
}

/** Valida y separa un JSON pegado/descargado de EA en partidos individuales. */
export function parseEaPayload(
  input: unknown,
  matchType: MatchType,
): { matches: StoredMatch[]; errors: string[] } {
  const errors: string[] = [];
  if (!MATCH_TYPES.includes(matchType)) {
    return { matches: [], errors: [`Modalidad desconocida: ${matchType}`] };
  }
  const list = Array.isArray(input) ? input : input && typeof input === "object" ? [input] : null;
  if (!list) return { matches: [], errors: ["El JSON debe ser un arreglo de partidos de EA."] };

  const matches: StoredMatch[] = [];
  list.forEach((item, i) => {
    const m = item as Partial<RawMatch>;
    if (!m || typeof m !== "object") return errors.push(`Elemento ${i}: no es un objeto.`);
    if (m.matchId === undefined || m.matchId === null) return errors.push(`Elemento ${i}: falta matchId.`);
    if (!m.clubs || typeof m.clubs !== "object") return errors.push(`Partido ${m.matchId}: falta "clubs".`);
    if (m.timestamp === undefined) return errors.push(`Partido ${m.matchId}: falta timestamp.`);
    matches.push({ matchType, raw: { ...(m as RawMatch), matchId: String(m.matchId) } });
  });
  return { matches, errors };
}

export const matchCategory = (m: Match): MatchCategory => (m.league ? "lfv" : m.matchType);

/** Etiqueta corta: "LFV · J18" para la liga, o la modalidad de EA. */
export const matchLabel = (m: Match): string => (m.league ? `LFV · J${m.league.round}` : MATCH_TYPE_LABEL[m.matchType]);
