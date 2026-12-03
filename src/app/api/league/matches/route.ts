import { revalidateTag } from "next/cache";
import { analyzeSeason, SEASON_VERSION } from "@/lib/ai/season";
import { hasAnthropic } from "@/lib/config";
import { isCronAuthorized } from "@/lib/auth";
import { getMatches, logSync, saveMatches, TAG_ANALYSES, TAG_MATCHES } from "@/lib/repo";
import { analyzePending } from "@/lib/sync";
import { getLeague, getSeasonAnalysis, saveSeasonAnalysis, TAG_LEAGUE } from "@/lib/vpn";
import { reportToStored, type VpnReport } from "@/lib/vpn-report";

export const maxDuration = 300;

/**
 * Recibe del puente los informes de partidos de la LFV (Virtual Pro Network),
 * los guarda como partidos y avanza los análisis IA: el de temporada cuando hay
 * jornadas nuevas, y los de partido pendientes.
 * Cuerpo: `{ "teamId": 29924, "reports": [ ...pageProps.report ] }`.
 */
export async function POST(req: Request) {
  if (!isCronAuthorized(req)) return Response.json({ error: "No autorizado" }, { status: 401 });

  let body: { teamId?: number | string; reports?: VpnReport[]; analyze?: boolean };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "JSON inválido" }, { status: 400 });
  }
  const teamId = Number(body.teamId);
  if (!Number.isFinite(teamId) || teamId <= 0) return Response.json({ error: "Falta teamId" }, { status: 400 });

  const stored = (body.reports ?? []).map((r) => reportToStored(r, teamId)).filter((m) => m !== null);
  const skipped = (body.reports?.length ?? 0) - stored.length;
  let inserted = 0;
  if (stored.length) {
    const r = await saveMatches(stored, "vpn");
    inserted = r.inserted;
    await logSync({ source: "vpn:liga", status: "ok", received: r.received, inserted: r.inserted, updated: r.updated });
    revalidateTag(TAG_MATCHES, { expire: 0 });
  }

  // Análisis de temporada: se rehace cuando hay más jornadas que en el último.
  let season: string | null = null;
  const analyze = body.analyze !== false;
  if (analyze && hasAnthropic()) {
    try {
      const lfv = (await getMatches()).filter((m) => m.league);
      const prev = await getSeasonAnalysis();
      const outdated = lfv.length > (prev?.matchCount ?? 0) || (prev?.version ?? 1) < SEASON_VERSION;
      if (lfv.length >= 3 && outdated) {
        await saveSeasonAnalysis(await analyzeSeason(lfv, await getLeague()));
        revalidateTag(TAG_LEAGUE, { expire: 0 });
        season = `actualizado (${lfv.length} partidos)`;
      }
    } catch (e) {
      season = `error: ${(e as Error).message}`;
    }
  }

  const ai = analyze ? await analyzePending(season?.startsWith("actualizado") ? 2 : 3) : { done: [], errors: [] };
  if (ai.done.length) revalidateTag(TAG_ANALYSES, { expire: 0 });

  return Response.json({ received: body.reports?.length ?? 0, inserted, skipped, season, ai });
}
