"use server";

import { timingSafeEqual } from "node:crypto";
import { updateTag } from "next/cache";
import { analyzeMatch } from "@/lib/ai/analyze";
import { CLUB, hasAnthropic } from "@/lib/config";
import { parseEaPayload } from "@/lib/ea/normalize";
import type { MatchType } from "@/lib/ea/types";
import { getMatch, logSync, saveAnalysis, saveMatches, TAG_ANALYSES, TAG_MATCHES } from "@/lib/repo";
import { parseJsonSafe, syncFromEaCore } from "@/lib/sync";

export type ActionResult<T = unknown> = { ok: true; message: string; data?: T } | { ok: false; message: string };

function isAdmin(password: string): boolean {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) return false;
  const a = Buffer.from(password ?? "");
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

const DENIED = {
  ok: false as const,
  message: process.env.ADMIN_PASSWORD
    ? "Contraseña de administración incorrecta."
    : "Falta configurar ADMIN_PASSWORD en las variables de entorno.",
};

export async function checkPassword(password: string): Promise<ActionResult> {
  return isAdmin(password) ? { ok: true, message: "Acceso concedido." } : DENIED;
}

export async function importJson(
  password: string,
  matchType: MatchType,
  text: string,
): Promise<ActionResult<{ insertedIds: string[] }>> {
  if (!isAdmin(password)) return DENIED;
  let json: unknown;
  try {
    json = parseJsonSafe(text);
  } catch (e) {
    return { ok: false, message: `JSON inválido: ${(e as Error).message}` };
  }
  const { matches, errors } = parseEaPayload(json, matchType);
  if (!matches.length) return { ok: false, message: errors.join(" ") || "No se encontró ningún partido." };

  const ours = matches.filter((m) => m.raw.clubs[CLUB.id]);
  if (!ours.length) return { ok: false, message: `Ningún partido incluye al club ${CLUB.id}.` };

  try {
    const r = await saveMatches(ours, "manual");
    await logSync({ source: `manual:${matchType}`, status: "ok", received: r.received, inserted: r.inserted, updated: r.updated });
    updateTag(TAG_MATCHES);
    const skipped = matches.length - ours.length;
    return {
      ok: true,
      message: `${r.inserted} nuevo(s), ${r.updated} actualizado(s), ${r.unchanged} ya existían${skipped ? `, ${skipped} ignorado(s) por no ser del club` : ""}${errors.length ? `. Avisos: ${errors.join(" ")}` : ""}.`,
      data: { insertedIds: r.insertedIds },
    };
  } catch (e) {
    await logSync({ source: `manual:${matchType}`, status: "error", message: (e as Error).message }).catch(() => {});
    return { ok: false, message: (e as Error).message };
  }
}

export async function generateAnalysis(password: string, matchId: string): Promise<ActionResult> {
  if (!isAdmin(password)) return DENIED;
  if (!hasAnthropic()) return { ok: false, message: "Falta ANTHROPIC_API_KEY en las variables de entorno." };
  const found = await getMatch(matchId);
  if (!found) return { ok: false, message: `No existe el partido ${matchId}.` };
  try {
    const analysis = await analyzeMatch(found.match, found.previous);
    await saveAnalysis(matchId, analysis);
    updateTag(TAG_ANALYSES);
    return { ok: true, message: `Análisis generado: «${analysis.content.titular}»` };
  } catch (e) {
    return { ok: false, message: (e as Error).message };
  }
}

/** Descarga los partidos directamente desde EA (sin pasar por el navegador). */
export async function syncFromEa(password: string): Promise<ActionResult> {
  if (!isAdmin(password)) return DENIED;
  const r = await syncFromEaCore();
  if (r.inserted || r.updated) updateTag(TAG_MATCHES);
  const detail = [...r.lines, ...r.errors].join(" · ");
  if (!r.reachedEa) return { ok: false, message: `EA no permitió la conexión desde el servidor: ${detail}. Usa la importación manual.` };
  if (r.errors.length) return { ok: false, message: `EA respondió, pero hubo problemas: ${detail}` };
  return { ok: true, message: detail };
}
