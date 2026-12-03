// Tipos del JSON que devuelve la API (no documentada) de Clubes Pro de EA.
// EA envía casi todos los números como cadenas de texto, así que todo campo
// numérico se tipa como `string | number` y se convierte con `num()`.

export type MatchType = "leagueMatch" | "playoffMatch" | "friendlyMatch";

export const MATCH_TYPES: MatchType[] = ["leagueMatch", "playoffMatch", "friendlyMatch"];

export const MATCH_TYPE_LABEL: Record<MatchType, string> = {
  leagueMatch: "Liga EA",
  playoffMatch: "Playoffs",
  friendlyMatch: "Amistoso",
};

type Num = string | number;

export interface RawClubDetails {
  name?: string;
  clubId?: Num;
  regionId?: Num;
  teamId?: Num;
  customKit?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface RawClubEntry {
  goals?: Num;
  goalsAgainst?: Num;
  score?: Num;
  result?: Num;
  wins?: Num;
  losses?: Num;
  ties?: Num;
  winnerByDnf?: Num;
  details?: RawClubDetails;
  [key: string]: unknown;
}

export interface RawPlayerEntry {
  playername?: string;
  pos?: string;
  archetypeid?: Num;
  rating?: Num;
  goals?: Num;
  assists?: Num;
  shots?: Num;
  passesmade?: Num;
  passattempts?: Num;
  tacklesmade?: Num;
  tackleattempts?: Num;
  saves?: Num;
  redcards?: Num;
  mom?: Num;
  secondsPlayed?: Num;
  cleansheetsany?: Num;
  [key: string]: unknown;
}

/**
 * Datos de la liga externa (LFV en Virtual Pro Network). Los partidos de la LFV
 * se juegan en EA como amistosos privados; los que ya no están en EA se
 * reconstruyen desde el informe de VPN (que copia las estadísticas de EA).
 */
export interface LeagueMeta {
  source: "vpn";
  vpnMatchId: number;
  round: number;
  competition: string;
  href: string;
  formation?: string;
}

export interface RawMatch {
  matchId: string | number;
  league?: LeagueMeta;
  timestamp: Num;
  timeAgo?: unknown;
  clubs: Record<string, RawClubEntry>;
  players?: Record<string, Record<string, RawPlayerEntry>>;
  aggregate?: Record<string, Record<string, unknown>>;
  [key: string]: unknown;
}

/** Un partido tal como se guarda: el JSON original intacto más su modalidad. */
export interface StoredMatch {
  matchType: MatchType;
  raw: RawMatch;
}

/** Categoría para filtros y etiquetas: los partidos LFV van aparte. */
export type MatchCategory = MatchType | "lfv";

export const CATEGORY_LABEL: Record<MatchCategory, string> = { ...MATCH_TYPE_LABEL, lfv: "Liga LFV" };
