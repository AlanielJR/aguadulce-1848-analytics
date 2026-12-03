import type { Metadata } from "next";
import { AdminPanel } from "./AdminPanel";
import { CLUB, EA_BASE_URL, hasAnthropic, hasSupabase } from "@/lib/config";
import { MATCH_TYPES } from "@/lib/ea/types";
import { getAnalyses, getMatches } from "@/lib/repo";

export const metadata: Metadata = { title: "Administración", robots: { index: false } };

// Generar análisis con IA puede tardar; da margen a las Server Actions de esta página.
export const maxDuration = 300;

export default async function AdminPage() {
  const [matches, analyses] = await Promise.all([getMatches(), getAnalyses()]);
  const list = matches.map((m) => ({
    id: m.id,
    label: `${m.us.goals}-${m.them.goals} vs ${m.them.name}`,
    timestamp: m.timestamp,
    result: m.result,
    hasAnalysis: Boolean(analyses[m.id]),
  }));

  const eaLinks = MATCH_TYPES.map((t) => ({
    type: t,
    url: `${EA_BASE_URL}/clubs/matches?platform=${CLUB.platform}&clubIds=${CLUB.id}&matchType=${t}&maxResultCount=10`,
  }));

  return (
    <div className="pt-10">
      <h1 className="font-display text-5xl font-extrabold uppercase tracking-tight">Administración</h1>
      <div className="mt-4 flex flex-wrap gap-2 text-xs">
        <Status ok={hasSupabase()} label={hasSupabase() ? "Base de datos: Supabase" : "Base de datos: archivos locales (solo en desarrollo)"} />
        <Status ok={hasAnthropic()} label={hasAnthropic() ? `IA activa` : "IA sin configurar (ANTHROPIC_API_KEY)"} />
        <Status ok label={`Club ${CLUB.id} · ${CLUB.platform}`} />
      </div>
      <AdminPanel matches={list} eaLinks={eaLinks} />
    </div>
  );
}

function Status({ ok, label }: { ok: boolean; label: string }) {
  return (
    <span className={`flex items-center gap-1.5 rounded-full border px-3 py-1 ${ok ? "border-win/30 text-win" : "border-gold/30 text-gold"}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${ok ? "bg-win" : "bg-gold"}`} />
      {label}
    </span>
  );
}
