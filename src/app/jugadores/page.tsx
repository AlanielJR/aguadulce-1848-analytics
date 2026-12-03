import type { Metadata } from "next";
import { EmptyState } from "@/components/match-ui";
import { PlayersTable } from "@/components/PlayersTable";
import { getMatches } from "@/lib/repo";
import { aggregatePlayers } from "@/lib/stats";

export const metadata: Metadata = { title: "Jugadores" };

export default async function PlayersPage() {
  const matches = await getMatches();
  const players = aggregatePlayers(matches);

  return (
    <div className="pt-10">
      <h1 className="font-display text-5xl font-extrabold uppercase tracking-tight">Plantilla</h1>
      <p className="mt-2 text-ink-2">
        Acumulado de {matches.length} partido(s). Pulsa una columna para ordenar. Solo cuentan los jugadores humanos registrados.
      </p>
      <div className="mt-8">
        {players.length ? <PlayersTable players={players} /> : <EmptyState title="Sin datos de jugadores" />}
      </div>
    </div>
  );
}
