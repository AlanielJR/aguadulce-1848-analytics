import type { Position, Result } from "./ea/normalize";

const TZ = "America/Panama";

export function formatDate(ts: number, opts: Intl.DateTimeFormatOptions = {}) {
  return new Intl.DateTimeFormat("es-PA", {
    timeZone: TZ,
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    ...opts,
  }).format(new Date(ts * 1000));
}

/** Etiqueta corta para ejes: "1/12 21:28". */
export function formatTick(ts: number) {
  const p = new Intl.DateTimeFormat("es-PA", { timeZone: TZ, day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(ts * 1000));
  const g = (t: string) => p.find((x) => x.type === t)?.value ?? "";
  return `${g("day")}/${g("month")} ${g("hour")}:${g("minute")}`;
}

export function formatDay(ts: number) {
  return new Intl.DateTimeFormat("es-PA", { timeZone: TZ, day: "numeric", month: "short" }).format(new Date(ts * 1000));
}

export const fmt = (n: number | null | undefined, digits = 1) =>
  n === null || n === undefined ? "–" : n.toLocaleString("es-PA", { maximumFractionDigits: digits, minimumFractionDigits: digits });

export const fmtPct = (n: number | null | undefined, digits = 1) => (n === null || n === undefined ? "–" : `${fmt(n, digits)}%`);

export const RESULT_LABEL: Record<Result, { short: string; long: string }> = {
  W: { short: "V", long: "Victoria" },
  D: { short: "E", long: "Empate" },
  L: { short: "D", long: "Derrota" },
};

export const POS_LABEL: Record<Position, string> = {
  GK: "POR",
  DEF: "DEF",
  MID: "MED",
  FWD: "DEL",
  "?": "—",
};

export function ratingClass(r: number | null | undefined) {
  if (!r) return "bg-white/5 text-ink-3";
  if (r >= 8) return "bg-win/20 text-win";
  if (r >= 7) return "bg-gold/15 text-gold";
  if (r >= 6) return "bg-white/10 text-ink";
  return "bg-loss/20 text-loss";
}
