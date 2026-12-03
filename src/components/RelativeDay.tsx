"use client";

import { useSyncExternalStore } from "react";

const TZ = "America/Panama";
const dayKey = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d); // AAAA-MM-DD

// Reloj por minuto: se calcula solo en el navegador (la página se sirve cacheada).
const subscribe = (cb: () => void) => {
  const id = setInterval(cb, 30_000);
  return () => clearInterval(id);
};
const nowMinute = () => Math.floor(Date.now() / 60_000);

/** "Hoy", "Mañana", "En 3 días"… o nada mientras no se conoce la hora local. */
export function RelativeDay({ iso, className = "" }: { iso: string; className?: string }) {
  const minute = useSyncExternalStore(subscribe, nowMinute, () => null);
  if (minute === null) return null;

  const now = new Date(minute * 60_000);
  const when = new Date(iso);
  const diffMin = (when.getTime() - now.getTime()) / 60_000;
  let label: string;
  if (diffMin <= 0 && diffMin > -120) label = "En juego";
  else if (diffMin <= -120) return null;
  else if (diffMin < 60) label = `En ${Math.max(1, Math.round(diffMin))} min`;
  else {
    const days = Math.round((Date.parse(dayKey(when)) - Date.parse(dayKey(now))) / 86_400_000);
    label = days === 0 ? "Hoy" : days === 1 ? "Mañana" : `En ${days} días`;
  }
  const hot = label === "Hoy" || label === "En juego" || label.endsWith("min");
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
        hot ? "bg-crimson/20 text-crimson" : "bg-white/5 text-ink-2"
      } ${className}`}
    >
      {hot && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-crimson" aria-hidden />}
      {label}
    </span>
  );
}
