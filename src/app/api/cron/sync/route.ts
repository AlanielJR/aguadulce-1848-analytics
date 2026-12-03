import { timingSafeEqual } from "node:crypto";
import { revalidateTag } from "next/cache";
import { parseEaPayload } from "@/lib/ea/normalize";
import { MATCH_TYPES, type MatchType } from "@/lib/ea/types";
import { TAG_ANALYSES, TAG_MATCHES, logSync, saveMatches } from "@/lib/repo";
import { analyzePending, parseJsonSafe, syncFromEaCore } from "@/lib/sync";

// Sincronizar + generar algunos análisis puede tardar.
export const maxDuration = 300;

function authorized(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const got = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  return got.length === want.length && timingSafeEqual(got, want);
}

/**
 * Sincronización automática. La llama Vercel Cron (que envía
 * `Authorization: Bearer $CRON_SECRET`) o cualquier programador externo
 * (GitHub Actions, cron-job.org) con la misma cabecera.
 */
export async function GET(req: Request) {
  if (!authorized(req)) return Response.json({ error: "No autorizado" }, { status: 401 });

  const sync = await syncFromEaCore();
  if (sync.inserted || sync.updated) revalidateTag(TAG_MATCHES, { expire: 0 });

  const limit = Number(process.env.AUTO_ANALYZE_PER_RUN ?? "3");
  const ai = await analyzePending(Number.isFinite(limit) ? limit : 0);
  if (ai.done.length) revalidateTag(TAG_ANALYSES, { expire: 0 });

  return Response.json({ sync, ai }, { status: sync.reachedEa ? 200 : 502 });
}

/**
 * Puente: EA bloquea a los servidores de Vercel y GitHub, así que un equipo de
 * casa (scripts/ea-bridge.mjs) descarga las respuestas de EA y las envía aquí:
 * `{ "payloads": { "leagueMatch": "<texto JSON de EA>", ... } }`.
 */
export async function POST(req: Request) {
  if (!authorized(req)) return Response.json({ error: "No autorizado" }, { status: 401 });

  let body: { payloads?: Record<string, unknown> };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "JSON inválido" }, { status: 400 });
  }

  const sync = { inserted: 0, updated: 0, lines: [] as string[], errors: [] as string[] };
  for (const [type, text] of Object.entries(body.payloads ?? {})) {
    if (!MATCH_TYPES.includes(type as MatchType) || typeof text !== "string") {
      sync.errors.push(`${type}: modalidad o contenido no válido`);
      continue;
    }
    try {
      const { matches, errors } = parseEaPayload(parseJsonSafe(text), type as MatchType);
      sync.errors.push(...errors.map((e) => `${type}: ${e}`));
      const r = await saveMatches(matches, "bridge");
      sync.inserted += r.inserted;
      sync.updated += r.updated;
      sync.lines.push(`${type}: ${r.inserted} nuevo(s) de ${r.received}`);
      await logSync({ source: `bridge:${type}`, status: "ok", received: r.received, inserted: r.inserted, updated: r.updated });
    } catch (e) {
      sync.errors.push(`${type}: ${(e as Error).message}`);
      await logSync({ source: `bridge:${type}`, status: "error", message: (e as Error).message }).catch(() => {});
    }
  }
  if (sync.inserted || sync.updated) revalidateTag(TAG_MATCHES, { expire: 0 });

  const limit = Number(process.env.AUTO_ANALYZE_PER_RUN ?? "3");
  const ai = await analyzePending(Number.isFinite(limit) ? limit : 0);
  if (ai.done.length) revalidateTag(TAG_ANALYSES, { expire: 0 });

  return Response.json({ sync, ai });
}
