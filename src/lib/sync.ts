import "server-only";
import { analyzeMatch } from "./ai/analyze";
import { CLUB, EA_BASE_URL, hasAnthropic } from "./config";
import { parseEaPayload } from "./ea/normalize";
import { MATCH_TYPES } from "./ea/types";
import { getAnalyses, getMatches, logSync, saveAnalysis, saveMatches } from "./repo";

/** EA envía IDs largos; se citan antes de JSON.parse para no perder precisión. */
export function parseJsonSafe(text: string): unknown {
  const quoted = text.replace(/("(?:matchId|clubId|playerId|teamId)"\s*:\s*)(\d{15,})/g, '$1"$2"');
  return JSON.parse(quoted);
}

export interface SyncReport {
  reachedEa: boolean; // EA respondió 200 al menos una vez
  inserted: number;
  updated: number;
  lines: string[];
  errors: string[];
}

/**
 * Descarga las tres modalidades desde EA y guarda lo nuevo. Si EA bloquea la
 * petición (p. ej. HTTP 403 de su CDN), se registra y no se intenta evadir.
 */
export async function syncFromEaCore(): Promise<SyncReport> {
  const rep: SyncReport = { reachedEa: false, inserted: 0, updated: 0, lines: [], errors: [] };
  for (const type of MATCH_TYPES) {
    const url = `${EA_BASE_URL}/clubs/matches?platform=${CLUB.platform}&clubIds=${CLUB.id}&matchType=${type}&maxResultCount=10`;
    let body: string;
    try {
      const res = await fetch(url, { headers: { Accept: "application/json" }, cache: "no-store", signal: AbortSignal.timeout(15000) });
      if (!res.ok) {
        rep.errors.push(`${type}: EA respondió HTTP ${res.status}`);
        await logSync({ source: `ea:${type}`, status: "error", message: `HTTP ${res.status}` });
        continue;
      }
      body = await res.text();
      rep.reachedEa = true;
    } catch (e) {
      const msg = (e as Error).name === "TimeoutError" ? "EA no respondió (timeout)" : (e as Error).message;
      rep.errors.push(`${type}: ${msg}`);
      await logSync({ source: `ea:${type}`, status: "error", message: msg }).catch(() => {});
      continue;
    }
    try {
      const { matches } = parseEaPayload(parseJsonSafe(body), type);
      const r = await saveMatches(matches, "ea");
      rep.inserted += r.inserted;
      rep.updated += r.updated;
      rep.lines.push(`${type}: ${r.inserted} nuevo(s) de ${r.received}`);
      await logSync({ source: `ea:${type}`, status: "ok", received: r.received, inserted: r.inserted, updated: r.updated });
    } catch (e) {
      rep.errors.push(`${type}: no se pudo guardar (${(e as Error).message})`);
      await logSync({ source: `ea:${type}`, status: "error", message: (e as Error).message }).catch(() => {});
    }
  }
  return rep;
}

/** Genera el análisis IA de los partidos más recientes que aún no lo tienen. */
export async function analyzePending(limit: number): Promise<{ done: string[]; errors: string[] }> {
  const out = { done: [] as string[], errors: [] as string[] };
  if (!hasAnthropic() || limit <= 0) return out;
  const [matches, analyses] = await Promise.all([getMatches(), getAnalyses()]);
  const pending = matches.filter((m) => !analyses[m.id]).slice(0, limit);
  for (const m of pending) {
    try {
      const previous = matches.filter((x) => x.timestamp < m.timestamp);
      await saveAnalysis(m.id, await analyzeMatch(m, previous));
      out.done.push(m.id);
    } catch (e) {
      out.errors.push(`${m.id}: ${(e as Error).message}`);
      break;
    }
  }
  return out;
}
