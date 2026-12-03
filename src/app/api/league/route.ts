import { revalidateTag } from "next/cache";
import { isCronAuthorized } from "@/lib/auth";
import { buildLeague, saveLeague, TAG_LEAGUE, type VpnPages } from "@/lib/vpn";

/**
 * Recibe del puente de casa las páginas de Virtual Pro Network (pageProps de
 * equipo, calendario, resultados y tabla), las convierte y guarda la copia.
 */
export async function POST(req: Request) {
  if (!isCronAuthorized(req)) return Response.json({ error: "No autorizado" }, { status: 401 });

  let pages: VpnPages;
  try {
    pages = await req.json();
  } catch {
    return Response.json({ error: "JSON inválido" }, { status: 400 });
  }
  if (!pages?.team || !pages.fixtures || !pages.results) {
    return Response.json({ error: "Faltan páginas (team, fixtures, results)" }, { status: 400 });
  }

  try {
    const league = buildLeague(pages);
    await saveLeague(league);
    revalidateTag(TAG_LEAGUE, { expire: 0 });
    return Response.json({
      ok: true,
      competition: league.competition?.name ?? null,
      position: league.summary?.position ?? null,
      upcoming: league.upcoming.length,
      teams: league.table.length,
    });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 500 });
  }
}
