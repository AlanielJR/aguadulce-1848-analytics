"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { ResultBadge } from "@/components/match-ui";
import type { Result } from "@/lib/ea/normalize";
import { MATCH_TYPE_LABEL, type MatchType } from "@/lib/ea/types";
import { formatDate } from "@/lib/format";
import { checkPassword, generateAnalysis, importJson, syncFromEa, type ActionResult } from "./actions";

interface Row {
  id: string;
  label: string;
  timestamp: number;
  result: Result;
  hasAnalysis: boolean;
}

const KEY = "a1848-admin";

export function AdminPanel({ matches, eaLinks }: { matches: Row[]; eaLinks: { type: MatchType; url: string }[] }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [authed, setAuthed] = useState(false);
  const [msg, setMsg] = useState<ActionResult | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    const saved = sessionStorage.getItem(KEY);
    if (!saved) return;
    checkPassword(saved).then((r) => {
      setPassword(saved);
      setAuthed(r.ok);
    });
  }, []);

  const login = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      const r = await checkPassword(password);
      setMsg(r.ok ? null : r);
      if (r.ok) {
        sessionStorage.setItem(KEY, password);
        setAuthed(true);
      }
    });
  };

  if (!authed) {
    return (
      <form onSubmit={login} className="card mt-8 max-w-md p-6">
        <label className="text-sm text-ink-2" htmlFor="pw">
          Contraseña de administración
        </label>
        <input
          id="pw"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="mt-2 w-full rounded-xl border border-white/10 bg-navy-950/60 px-4 py-2.5 outline-none focus:border-gold"
          autoComplete="current-password"
        />
        <button disabled={pending} className="mt-4 rounded-xl bg-gold px-5 py-2.5 font-semibold text-navy-950 hover:bg-gold-soft disabled:opacity-50">
          {pending ? "Comprobando…" : "Entrar"}
        </button>
        {msg && <Notice r={msg} />}
      </form>
    );
  }

  return (
    <div className="mt-8 grid gap-6 lg:grid-cols-2">
      <ImportCard password={password} eaLinks={eaLinks} onDone={() => router.refresh()} />
      <div className="space-y-6">
        <AnalysisCard password={password} matches={matches} onDone={() => router.refresh()} />
        <SyncCard password={password} onDone={() => router.refresh()} />
      </div>
    </div>
  );
}

function Notice({ r }: { r: ActionResult }) {
  return (
    <p className={`mt-4 rounded-lg px-3 py-2 text-sm ${r.ok ? "bg-win/10 text-win" : "bg-loss/10 text-loss"}`} role="status">
      {r.message}
    </p>
  );
}

const btn =
  "rounded-xl bg-gold px-5 py-2.5 font-semibold text-navy-950 transition-colors hover:bg-gold-soft disabled:cursor-not-allowed disabled:opacity-50";
const btnGhost =
  "rounded-xl border border-white/10 px-4 py-2 text-sm font-medium text-ink-2 transition-colors hover:border-gold hover:text-gold disabled:opacity-50";

function ImportCard({
  password,
  eaLinks,
  onDone,
}: {
  password: string;
  eaLinks: { type: MatchType; url: string }[];
  onDone: () => void;
}) {
  const [type, setType] = useState<MatchType>("playoffMatch");
  const [text, setText] = useState("");
  const [msg, setMsg] = useState<ActionResult | null>(null);
  const [pending, start] = useTransition();

  const onFile = async (f: File | undefined) => {
    if (f) setText(await f.text());
  };

  const submit = () =>
    start(async () => {
      const r = await importJson(password, type, text);
      setMsg(r);
      if (r.ok) {
        setText("");
        onDone();
      }
    });

  return (
    <section className="card p-6">
      <h2 className="font-display text-2xl font-bold uppercase">1 · Importar partidos</h2>
      <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-ink-2">
        <li>Abre en tu navegador el enlace de la modalidad jugada:</li>
      </ol>
      <div className="mt-2 flex flex-wrap gap-2 pl-5">
        {eaLinks.map((l) => (
          <a key={l.type} href={l.url} target="_blank" rel="noreferrer" className={btnGhost}>
            {MATCH_TYPE_LABEL[l.type]} ↗
          </a>
        ))}
      </div>
      <ol start={2} className="mt-3 list-decimal space-y-1 pl-5 text-sm text-ink-2">
        <li>Copia todo el texto (Ctrl+A, Ctrl+C) y pégalo abajo, o sube el archivo .json.</li>
        <li>Elige la modalidad y pulsa Importar. Los partidos repetidos se ignoran.</li>
      </ol>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <select
          value={type}
          onChange={(e) => setType(e.target.value as MatchType)}
          className="rounded-xl border border-white/10 bg-navy-950/60 px-3 py-2 text-sm outline-none focus:border-gold"
          aria-label="Modalidad"
        >
          {(Object.keys(MATCH_TYPE_LABEL) as MatchType[]).map((t) => (
            <option key={t} value={t}>
              {MATCH_TYPE_LABEL[t]}
            </option>
          ))}
        </select>
        <label className={`${btnGhost} cursor-pointer`}>
          Subir .json
          <input type="file" accept=".json,application/json,.txt,.md" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
        </label>
      </div>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder='[{"matchId":"…","timestamp":…,"clubs":{…},"players":{…}}]'
        rows={10}
        className="mt-3 w-full rounded-xl border border-white/10 bg-navy-950/60 p-3 font-mono text-xs outline-none focus:border-gold"
        aria-label="JSON de EA"
      />
      <button onClick={submit} disabled={pending || !text.trim()} className={`${btn} mt-3`}>
        {pending ? "Importando…" : "Importar"}
      </button>
      {msg && <Notice r={msg} />}
    </section>
  );
}

function AnalysisCard({ password, matches, onDone }: { password: string; matches: Row[]; onDone: () => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [log, setLog] = useState<ActionResult[]>([]);
  const pendingList = matches.filter((m) => !m.hasAnalysis);

  const run = async (ids: string[]) => {
    for (const id of ids) {
      setBusy(id);
      const r = await generateAnalysis(password, id);
      setLog((l) => [r, ...l].slice(0, 8));
      if (!r.ok) break;
    }
    setBusy(null);
    onDone();
  };

  return (
    <section className="card p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold uppercase">2 · Análisis con IA</h2>
          <p className="mt-1 text-sm text-ink-2">
            {pendingList.length} partido(s) sin análisis. Cada uno tarda entre 20 y 60 segundos.
          </p>
        </div>
        <button disabled={!!busy || !pendingList.length} onClick={() => run(pendingList.slice(0, 5).map((m) => m.id))} className={btn}>
          {busy ? "Generando…" : "Generar 5 pendientes"}
        </button>
      </div>

      <ul className="mt-4 max-h-80 space-y-1.5 overflow-y-auto pr-1">
        {matches.map((m) => (
          <li key={m.id} className="flex items-center gap-3 rounded-lg px-2 py-1.5 text-sm hover:bg-white/[0.03]">
            <ResultBadge result={m.result} size="sm" />
            <span className="min-w-0 flex-1 truncate">{m.label}</span>
            <span className="hidden text-xs text-ink-3 sm:inline">{formatDate(m.timestamp)}</span>
            {busy === m.id ? (
              <span className="animate-pulse text-xs text-gold">generando…</span>
            ) : (
              <button disabled={!!busy} onClick={() => run([m.id])} className="text-xs text-ink-3 hover:text-gold disabled:opacity-40">
                {m.hasAnalysis ? "Regenerar" : "Generar"}
              </button>
            )}
          </li>
        ))}
      </ul>
      {log.map((r, i) => (
        <Notice key={i} r={r} />
      ))}
    </section>
  );
}

function SyncCard({ password, onDone }: { password: string; onDone: () => void }) {
  const [msg, setMsg] = useState<ActionResult | null>(null);
  const [pending, start] = useTransition();
  return (
    <section className="card p-6">
      <h2 className="font-display text-2xl font-bold uppercase">Sincronización directa con EA</h2>
      <p className="mt-1 text-sm text-ink-2">
        Prueba si el servidor puede descargar los partidos sin pasar por el navegador. EA suele bloquear estas peticiones
        (HTTP 403); si es así, usa la importación manual.
      </p>
      <button
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await syncFromEa(password);
            setMsg(r);
            if (r.ok) onDone();
          })
        }
        className={`${btnGhost} mt-4`}
      >
        {pending ? "Conectando con EA…" : "Probar sincronización"}
      </button>
      {msg && <Notice r={msg} />}
    </section>
  );
}
