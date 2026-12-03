#!/usr/bin/env node
/**
 * Puente EA → web (se ejecuta en un equipo de casa).
 *
 * EA bloquea las peticiones desde servidores en la nube (Vercel, GitHub), pero
 * responde a conexiones domésticas. Este script descarga los últimos partidos
 * de las tres modalidades y, si cambió algo, los envía a la web, que los
 * guarda y genera los análisis con IA.
 *
 * Configuración (fuera del repositorio): %USERPROFILE%\.aguadulce-bridge.json
 *   { "siteUrl": "https://aguadulce1848fc.vercel.app", "secret": "<CRON_SECRET>" }
 * También acepta las variables de entorno SITE_URL y CRON_SECRET.
 *
 * También lee la liga en Virtual Pro Network (como mucho cada 30 min), que
 * igualmente bloquea a Vercel, y la envía a /api/league.
 *
 * Uso: node scripts/ea-bridge.mjs [--force]
 */
import { createHash } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const CLUB_ID = "1663625";
const PLATFORM = "common-gen5";
const TYPES = ["leagueMatch", "playoffMatch", "friendlyMatch"];
const EA_URL = (t) =>
  `https://proclubs.ea.com/api/fc/clubs/matches?platform=${PLATFORM}&clubIds=${CLUB_ID}&matchType=${t}&maxResultCount=10`;

const VPN_BASE = "https://virtualpronetwork.com";
const VPN_TEAM_PATH = "/pa/teams/aguadulce-1848";
const LEAGUE_EVERY_MS = 30 * 60 * 1000;

const dataDir = join(process.env.LOCALAPPDATA ?? homedir(), "AguadulceBridge");
mkdirSync(dataDir, { recursive: true });
const logFile = join(dataDir, "bridge.log");
const stateFile = join(dataDir, "state.json");

function log(msg) {
  const line = `${new Date().toLocaleString("es-PA")}  ${msg}\n`;
  process.stdout.write(line);
  try {
    if (existsSync(logFile) && statSync(logFile).size > 512 * 1024) writeFileSync(logFile, "");
    appendFileSync(logFile, line);
  } catch {}
}

function loadConfig() {
  let cfg = {};
  const file = join(homedir(), ".aguadulce-bridge.json");
  if (existsSync(file)) cfg = JSON.parse(readFileSync(file, "utf8"));
  const siteUrl = (process.env.SITE_URL ?? cfg.siteUrl ?? "").replace(/\/$/, "");
  const secret = process.env.CRON_SECRET ?? cfg.secret ?? "";
  if (!siteUrl || !secret) throw new Error(`Falta configuración en ${file}`);
  return { siteUrl, secret };
}

const readState = () => {
  try {
    return JSON.parse(readFileSync(stateFile, "utf8"));
  } catch {
    return {};
  }
};

const saveState = (patch) => writeFileSync(stateFile, JSON.stringify({ ...readState(), ...patch }));

async function postJson(siteUrl, secret, path, body) {
  const res = await fetch(`${siteUrl}${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(290000),
  });
  const text = await res.text();
  if (!res.ok) {
    const hint = text.includes("Security Checkpoint") ? " (Vercel pidió verificación de seguridad)" : "";
    throw new Error(`Web respondió HTTP ${res.status}${hint}: ${text.slice(0, 200)}`);
  }
  return JSON.parse(text);
}

async function syncEa(siteUrl, secret, force) {
  const payloads = {};
  for (const t of TYPES) {
    try {
      const res = await fetch(EA_URL(t), { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(20000) });
      if (!res.ok) {
        log(`EA ${t}: HTTP ${res.status}`);
        continue;
      }
      payloads[t] = await res.text();
    } catch (e) {
      log(`EA ${t}: ${e.message}`);
    }
  }
  if (!Object.keys(payloads).length) return log("EA no respondió; se reintentará en la próxima ejecución.");

  // Se envía si EA devolvió algo distinto a la última vez, o cada hora como mínimo
  // (así la web va completando análisis IA pendientes, 3 por envío).
  const hash = createHash("sha256").update(JSON.stringify(payloads)).digest("hex");
  const state = readState();
  const recent = state.lastSent && Date.now() - Date.parse(state.lastSent) < 60 * 60 * 1000;
  if (!force && state.lastHash === hash && recent) return log("Sin partidos nuevos.");

  const out = await postJson(siteUrl, secret, "/api/cron/sync", { payloads });
  saveState({ lastHash: hash, lastSent: new Date().toISOString() });
  log(
    `Enviado. Nuevos: ${out.sync.inserted}, actualizados: ${out.sync.updated}, análisis IA: ${out.ai.done.length}` +
      (out.sync.errors.length || out.ai.errors.length ? ` | errores: ${[...out.sync.errors, ...out.ai.errors].join("; ")}` : ""),
  );
}

/* ---------------- Liga (Virtual Pro Network) ---------------- */

async function vpnProps(path) {
  const res = await fetch(VPN_BASE + path, { headers: { Accept: "text/html" }, signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error(`VPN ${path}: HTTP ${res.status}`);
  const m = (await res.text()).match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  if (!m) throw new Error(`VPN ${path}: sin __NEXT_DATA__`);
  return JSON.parse(m[1]).props.pageProps;
}

async function syncLeague(siteUrl, secret, force) {
  const state = readState();
  if (!force && state.lastLeague && Date.now() - Date.parse(state.lastLeague) < LEAGUE_EVERY_MS) return;

  const [team, fixtures, results] = await Promise.all([
    vpnProps(VPN_TEAM_PATH),
    vpnProps(`${VPN_TEAM_PATH}/matches?view=fixtures`),
    vpnProps(`${VPN_TEAM_PATH}/matches?view=results`),
  ]);
  const comp = (team.general?.competitions ?? []).find((c) => c.kind === "league" && !c.withdrawn);
  const standings = comp?.href ? await vpnProps(comp.href) : null;

  // Solo lo que usa la web (la tabla original trae todos los partidos de cada equipo).
  const body = {
    team: { teamId: team.teamId, general: { competitions: team.general?.competitions, summaries: team.general?.summaries } },
    fixtures: { matches: { items: fixtures.matches?.items ?? [] } },
    results: { matches: { items: results.matches?.items ?? [] } },
    standings: standings && {
      table: (standings.table ?? []).map(({ team: t, gp, gw, gt, gl, gf, gc, gd, pts, tid, pos, matches }) => ({
        team: { name: t?.name, logoSmallUrl: t?.logoSmallUrl },
        gp, gw, gt, gl, gf, gc, gd, pts, tid, pos,
        // Solo para Aguadulce: todas sus jornadas (incluye incomparecencias).
        ...(Number(tid) === Number(team.teamId) && {
          matches: (matches ?? []).map(({ id, team1, team2, gteam1, gteam2, round, published, date, forfeit }) => ({
            id, team1, team2, gteam1, gteam2, round, published, date, forfeit,
          })),
        }),
      })),
    },
  };
  const out = await postJson(siteUrl, secret, "/api/league", body);
  saveState({ lastLeague: new Date().toISOString() });
  log(`Liga enviada: ${out.competition} · puesto ${out.position} · ${out.upcoming} próximos · ${out.teams} equipos`);

  // Informes de los partidos de liga ya jugados que aún no se enviaron.
  const teamId = Number(team.teamId); // VPN lo da como texto
  const ours = (standings?.table ?? []).find((r) => Number(r.tid) === teamId);
  const played = (ours?.matches ?? []).filter((m) => m.published && m.gteam1 !== null && m.gteam2 !== null).map((m) => m.id);
  const sent = new Set(readState().sentReports ?? []);
  const pending = played.filter((id) => !sent.has(id));
  const reports = [];
  for (const id of pending) {
    try {
      const r = (await vpnProps(`/pa/matches/${id}`)).report;
      if (r) reports.push(trimReport(r));
    } catch (e) {
      log(`Liga: informe ${id}: ${e.message}`);
    }
    await new Promise((ok) => setTimeout(ok, 1500)); // sin prisa: no saturar VPN
  }
  // Lotes pequeños; un envío sin informes también sirve para avanzar análisis IA pendientes.
  const batches = [];
  for (let i = 0; i < reports.length; i += 6) batches.push(reports.slice(i, i + 6));
  if (!batches.length) batches.push([]);
  for (const [i, batch] of batches.entries()) {
    const analyze = i === batches.length - 1; // la IA solo tras el último lote
    const res = await postJson(siteUrl, secret, "/api/league/matches", { teamId, reports: batch, analyze });
    const st = readState();
    saveState({ sentReports: [...new Set([...(st.sentReports ?? []), ...batch.map((r) => r.match.id)])] });
    log(
      `Partidos de liga: ${res.received} recibidos, ${res.inserted} nuevos` +
        (res.season ? ` · temporada ${res.season}` : "") +
        ` · análisis IA: ${res.ai.done.length}` +
        (res.ai.errors.length ? ` | errores: ${res.ai.errors.join("; ")}` : ""),
    );
  }
}

/** Solo lo que necesita la web de cada informe de partido. */
function trimReport(r) {
  const side = (t) => ({
    teamId: t.teamId,
    team: { name: t.team?.name },
    report: { formation: t.report?.formation },
    players: (t.players ?? []).map((p) => ({
      userId: p.userId,
      name: p.name,
      position: { group: p.position?.group },
      motm: p.motm,
      stats: p.stats,
      ea: p.ea,
    })),
  });
  return {
    slug: "pa",
    match: r.match,
    competition: { name: r.competition?.name },
    events: r.events,
    home: side(r.home),
    away: side(r.away),
  };
}

async function main() {
  const { siteUrl, secret } = loadConfig();
  const force = process.argv.includes("--force");
  // Las dos tareas son independientes: si una falla, la otra sigue.
  for (const [name, task] of [["EA", syncEa], ["Liga", syncLeague]]) {
    try {
      await task(siteUrl, secret, force);
    } catch (e) {
      log(`${name}: ${e.message}`);
      process.exitCode = 1;
    }
  }
}

main().catch((e) => {
  log(`Error: ${e.message}`);
  process.exitCode = 1;
});
