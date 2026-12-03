import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { promises as fs } from "node:fs";
import path from "node:path";
import seedMatches from "@/data/seed-matches.json";
import seedAnalyses from "@/data/seed-analyses.json";
import { CLUB, hasSupabase } from "./config";
import { normalizeMatch, type Match } from "./ea/normalize";
import type { MatchType, RawMatch, StoredMatch } from "./ea/types";
import type { StoredAnalysis } from "./ai/schema";
import { supabase } from "./supabase";

export const TAG_MATCHES = "matches";
export const TAG_ANALYSES = "analyses";

/* ------------------------------------------------------------------ */
/* Lecturas (cacheadas; se invalidan al importar o generar análisis)   */
/* ------------------------------------------------------------------ */

async function readStoredMatches(): Promise<StoredMatch[]> {
  "use cache";
  cacheTag(TAG_MATCHES);
  cacheLife("hours");

  const byId = new Map<string, StoredMatch>();
  for (const m of seedMatches as unknown as StoredMatch[]) byId.set(String(m.raw.matchId), m);

  if (hasSupabase()) {
    const { data, error } = await supabase()
      .from("raw_matches")
      .select("match_id, match_type, payload")
      .eq("platform", CLUB.platform)
      .order("match_timestamp", { ascending: false })
      .range(0, 4999);
    if (error) throw new Error(`Supabase: ${error.message}`);
    for (const row of data ?? []) {
      byId.set(String(row.match_id), { matchType: row.match_type as MatchType, raw: row.payload as RawMatch });
    }
  }
  return [...byId.values()];
}

/** Todos los partidos del club, el más reciente primero. */
export async function getMatches(): Promise<Match[]> {
  const stored = await readStoredMatches();
  const all = stored
    .map((s) => normalizeMatch(s, CLUB.id))
    .filter((m): m is Match => m !== null)
    .sort((a, b) => b.timestamp - a.timestamp);
  return mergeLeagueCopies(all);
}

/**
 * Un partido de la LFV puede existir dos veces: el amistoso de EA (completo) y
 * la copia reconstruida desde VPN. Si coinciden marcador y hora (EA guarda el
 * final; VPN, la hora programada), se queda el de EA con los datos de liga.
 */
function mergeLeagueCopies(all: Match[]): Match[] {
  const fromVpn = all.filter((m) => m.id.startsWith("vpn-"));
  if (!fromVpn.length) return all;
  const drop = new Set<string>();
  for (const v of fromVpn) {
    const ea = all.find(
      (m) =>
        !m.id.startsWith("vpn-") &&
        m.matchType === "friendlyMatch" &&
        !m.league &&
        m.us.goals === v.us.goals &&
        m.them.goals === v.them.goals &&
        m.timestamp - v.timestamp > -3600 &&
        m.timestamp - v.timestamp < 3 * 3600,
    );
    if (ea) {
      ea.league = v.league;
      drop.add(v.id);
    }
  }
  return all.filter((m) => !drop.has(m.id));
}

export async function getMatch(id: string): Promise<{ match: Match; previous: Match[] } | null> {
  const all = await getMatches();
  const i = all.findIndex((m) => m.id === id);
  if (i === -1) return null;
  return { match: all[i], previous: all.slice(i + 1) };
}

export async function getAnalyses(): Promise<Record<string, StoredAnalysis>> {
  "use cache";
  cacheTag(TAG_ANALYSES);
  cacheLife("hours");

  const out: Record<string, StoredAnalysis> = { ...(seedAnalyses as Record<string, StoredAnalysis>) };
  if (hasSupabase()) {
    const { data, error } = await supabase()
      .from("match_analyses")
      .select("match_id, model, content, created_at")
      .eq("platform", CLUB.platform)
      .range(0, 4999);
    if (error) throw new Error(`Supabase: ${error.message}`);
    for (const row of data ?? []) {
      out[String(row.match_id)] = { model: row.model, createdAt: row.created_at, content: row.content };
    }
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Escrituras                                                         */
/* ------------------------------------------------------------------ */

const DATA_DIR = path.join(process.cwd(), "src", "data");

function assertWritableLocal() {
  if (process.env.NODE_ENV !== "development") {
    throw new Error(
      "No hay base de datos configurada. Añade SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY en Vercel para guardar datos en producción.",
    );
  }
}

async function readJson<T>(file: string, fallback: T): Promise<T> {
  try {
    return JSON.parse(await fs.readFile(path.join(DATA_DIR, file), "utf8")) as T;
  } catch {
    return fallback;
  }
}

async function writeJson(file: string, value: unknown) {
  await fs.writeFile(path.join(DATA_DIR, file), JSON.stringify(value, null, 1) + "\n", "utf8");
}

const playerCount = (raw: RawMatch) =>
  Object.values(raw.players ?? {}).reduce((n, club) => n + Object.keys(club).length, 0);

export interface SaveResult {
  received: number;
  inserted: number;
  updated: number;
  unchanged: number;
  insertedIds: string[];
}

/**
 * Guarda partidos sin borrar nunca nada. Un partido existente solo se reemplaza
 * si la nueva copia trae más jugadores registrados (registro más completo).
 */
export async function saveMatches(matches: StoredMatch[], source: string): Promise<SaveResult> {
  const res: SaveResult = { received: matches.length, inserted: 0, updated: 0, unchanged: 0, insertedIds: [] };
  if (!matches.length) return res;

  if (hasSupabase()) {
    const db = supabase();
    const ids = matches.map((m) => String(m.raw.matchId));
    const { data: existing, error } = await db
      .from("raw_matches")
      .select("match_id, payload")
      .eq("platform", CLUB.platform)
      .in("match_id", ids);
    if (error) throw new Error(`Supabase: ${error.message}`);
    const known = new Map((existing ?? []).map((r) => [String(r.match_id), r.payload as RawMatch]));
    const now = new Date().toISOString();

    for (const m of matches) {
      const id = String(m.raw.matchId);
      const prev = known.get(id);
      if (!prev) {
        const { error: e } = await db.from("raw_matches").insert({
          platform: CLUB.platform,
          match_id: id,
          club_id: CLUB.id,
          match_type: m.matchType,
          match_timestamp: new Date(Number(m.raw.timestamp) * 1000).toISOString(),
          payload: m.raw,
          source,
        });
        if (e) throw new Error(`Supabase: ${e.message}`);
        res.inserted++;
        res.insertedIds.push(id);
      } else {
        const better = playerCount(m.raw) > playerCount(prev);
        const { error: e } = await db
          .from("raw_matches")
          .update(better ? { payload: m.raw, last_seen_at: now } : { last_seen_at: now })
          .eq("platform", CLUB.platform)
          .eq("match_id", id);
        if (e) throw new Error(`Supabase: ${e.message}`);
        if (better) res.updated++;
        else res.unchanged++;
      }
    }
    return res;
  }

  assertWritableLocal();
  const current = await readJson<StoredMatch[]>("seed-matches.json", []);
  const byId = new Map(current.map((m) => [String(m.raw.matchId), m]));
  for (const m of matches) {
    const id = String(m.raw.matchId);
    const prev = byId.get(id);
    if (!prev) {
      byId.set(id, m);
      res.inserted++;
      res.insertedIds.push(id);
    } else if (playerCount(m.raw) > playerCount(prev.raw)) {
      byId.set(id, { ...m, matchType: prev.matchType });
      res.updated++;
    } else res.unchanged++;
  }
  const sorted = [...byId.values()].sort((a, b) => Number(b.raw.timestamp) - Number(a.raw.timestamp));
  await writeJson("seed-matches.json", sorted);
  return res;
}

export async function saveAnalysis(matchId: string, analysis: StoredAnalysis) {
  if (hasSupabase()) {
    // El análisis referencia a raw_matches: si el partido solo existe en los datos
    // iniciales incluidos en el código, se copia primero a la base de datos.
    const seeded = (seedMatches as unknown as StoredMatch[]).find((m) => String(m.raw.matchId) === matchId);
    if (seeded) await saveMatches([seeded], "seed");
    const { error } = await supabase().from("match_analyses").upsert({
      platform: CLUB.platform,
      match_id: matchId,
      model: analysis.model,
      content: analysis.content,
      created_at: analysis.createdAt,
    });
    if (error) throw new Error(`Supabase: ${error.message}`);
    return;
  }
  assertWritableLocal();
  const current = await readJson<Record<string, StoredAnalysis>>("seed-analyses.json", {});
  current[matchId] = analysis;
  await writeJson("seed-analyses.json", current);
}

export async function logSync(entry: {
  source: string;
  status: "ok" | "error";
  received?: number;
  inserted?: number;
  updated?: number;
  message?: string;
}) {
  if (!hasSupabase()) return;
  await supabase().from("sync_logs").insert({
    source: entry.source,
    status: entry.status,
    received: entry.received ?? 0,
    inserted: entry.inserted ?? 0,
    updated: entry.updated ?? 0,
    message: entry.message ?? null,
  });
}

export async function getSyncLogs(limit = 15) {
  if (!hasSupabase()) return [];
  const { data } = await supabase()
    .from("sync_logs")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);
  return data ?? [];
}
