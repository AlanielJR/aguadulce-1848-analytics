import { timingSafeEqual } from "node:crypto";
import { revalidateTag } from "next/cache";
import { TAG_ANALYSES, TAG_MATCHES } from "@/lib/repo";
import { analyzePending, syncFromEaCore } from "@/lib/sync";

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
