#!/usr/bin/env node
// Importa un JSON de partidos de EA a src/data/seed-matches.json (modo sin base de datos).
//
//   node scripts/import-json.mjs <archivo.json|archivo.md> [playoffMatch|leagueMatch|friendlyMatch]
//
// Acepta el JSON puro o un .md que lo contenga (toma desde el primer "[" hasta el último "]").
// Nunca borra partidos: solo añade los nuevos o reemplaza uno existente si la copia nueva
// trae más jugadores registrados.

import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const [, , file, matchType = "playoffMatch"] = process.argv;
const TYPES = ["leagueMatch", "playoffMatch", "friendlyMatch"];
const CLUB_ID = process.env.EA_CLUB_ID ?? "1663625";

if (!file || !TYPES.includes(matchType)) {
  console.error("Uso: node scripts/import-json.mjs <archivo> [" + TYPES.join("|") + "]");
  process.exit(1);
}

let text = readFileSync(file, "utf8");
const start = text.indexOf("[");
const end = text.lastIndexOf("]");
if (start === -1 || end === -1) {
  console.error("No se encontró un arreglo JSON en el archivo.");
  process.exit(1);
}
text = text.slice(start, end + 1).replace(/("(?:matchId|clubId|playerId|teamId)"\s*:\s*)(\d{15,})/g, '$1"$2"');

const list = JSON.parse(text);
if (!Array.isArray(list)) throw new Error("El JSON no es un arreglo.");

const here = path.dirname(fileURLToPath(import.meta.url));
const target = path.join(here, "..", "src", "data", "seed-matches.json");
const current = JSON.parse(readFileSync(target, "utf8"));
const byId = new Map(current.map((m) => [String(m.raw.matchId), m]));
const players = (raw) => Object.values(raw.players ?? {}).reduce((n, c) => n + Object.keys(c).length, 0);

let inserted = 0, updated = 0, skipped = 0;
for (const raw of list) {
  if (!raw?.matchId || !raw.clubs || raw.timestamp === undefined) { skipped++; continue; }
  if (!raw.clubs[CLUB_ID]) { skipped++; continue; }
  const id = String(raw.matchId);
  const prev = byId.get(id);
  if (!prev) { byId.set(id, { matchType, raw: { ...raw, matchId: id } }); inserted++; }
  else if (players(raw) > players(prev.raw)) { byId.set(id, { matchType: prev.matchType, raw: { ...raw, matchId: id } }); updated++; }
}

const sorted = [...byId.values()].sort((a, b) => Number(b.raw.timestamp) - Number(a.raw.timestamp));
writeFileSync(target, JSON.stringify(sorted, null, 1) + "\n");
console.log(`Listo: ${inserted} nuevo(s), ${updated} actualizado(s), ${skipped} ignorado(s). Total guardado: ${sorted.length}.`);
