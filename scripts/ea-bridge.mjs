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

async function main() {
  const { siteUrl, secret } = loadConfig();
  const force = process.argv.includes("--force");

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

  const res = await fetch(`${siteUrl}/api/cron/sync`, {
    method: "POST",
    headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/json" },
    body: JSON.stringify({ payloads }),
    signal: AbortSignal.timeout(290000),
  });
  const text = await res.text();
  if (!res.ok) {
    const hint = text.includes("Security Checkpoint") ? " (Vercel pidió verificación de seguridad)" : "";
    return log(`Web respondió HTTP ${res.status}${hint}: ${text.slice(0, 200)}`);
  }
  const out = JSON.parse(text);
  writeFileSync(stateFile, JSON.stringify({ lastHash: hash, lastSent: new Date().toISOString() }));
  log(
    `Enviado. Nuevos: ${out.sync.inserted}, actualizados: ${out.sync.updated}, análisis IA: ${out.ai.done.length}` +
      (out.sync.errors.length || out.ai.errors.length ? ` | errores: ${[...out.sync.errors, ...out.ai.errors].join("; ")}` : ""),
  );
}

main().catch((e) => {
  log(`Error: ${e.message}`);
  process.exitCode = 1;
});
