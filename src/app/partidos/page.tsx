import type { Metadata } from "next";
import { EmptyState } from "@/components/match-ui";
import { MatchesBrowser } from "@/components/MatchesBrowser";
import { getAnalyses, getMatches } from "@/lib/repo";

export const metadata: Metadata = { title: "Partidos" };

export default async function MatchesPage() {
  const [matches, analyses] = await Promise.all([getMatches(), getAnalyses()]);
  const headlines = Object.fromEntries(Object.entries(analyses).map(([id, a]) => [id, a.content.titular]));

  return (
    <div className="pt-10">
      <h1 className="font-display text-5xl font-extrabold uppercase tracking-tight">Partidos</h1>
      <p className="mt-2 text-ink-2">Historial completo guardado. EA solo muestra los últimos 10 de cada modalidad; aquí no se pierde ninguno.</p>
      <div className="mt-8">
        {matches.length ? (
          <MatchesBrowser matches={matches} headlines={headlines} />
        ) : (
          <EmptyState title="Sin partidos">
            Todavía no hay partidos registrados. ¡Vuelve pronto!
          </EmptyState>
        )}
      </div>
    </div>
  );
}
