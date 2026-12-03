import type { Match, PlayerLine, Position } from "./ea/normalize";

const pct = (a: number, b: number) => (b > 0 ? (a / b) * 100 : null);

export interface ClubSummary {
  played: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  passAccuracy: number | null;
  tackleSuccess: number | null;
  shotConversion: number | null;
  avgRating: number | null;
  cleanSheets: number;
  form: Match[]; // más reciente primero
}

export function summarize(matches: Match[], formSize = 5): ClubSummary {
  let pm = 0, pa = 0, tm = 0, ta = 0, shots = 0, ratingSum = 0, ratingN = 0;
  const s = { wins: 0, draws: 0, losses: 0, goalsFor: 0, goalsAgainst: 0, cleanSheets: 0 };
  for (const m of matches) {
    if (m.result === "W") s.wins++;
    else if (m.result === "D") s.draws++;
    else s.losses++;
    s.goalsFor += m.us.goals;
    s.goalsAgainst += m.them.goals;
    if (m.them.goals === 0) s.cleanSheets++;
    pm += m.us.stats.passesMade;
    pa += m.us.stats.passAttempts;
    tm += m.us.stats.tacklesMade;
    ta += m.us.stats.tackleAttempts;
    shots += m.us.stats.shots;
    if (m.us.stats.avgRating !== null) {
      ratingSum += m.us.stats.avgRating;
      ratingN++;
    }
  }
  return {
    played: matches.length,
    ...s,
    passAccuracy: pct(pm, pa),
    tackleSuccess: pct(tm, ta),
    shotConversion: pct(s.goalsFor, shots),
    avgRating: ratingN ? ratingSum / ratingN : null,
    form: matches.slice(0, formSize),
  };
}

export interface PlayerAggregate {
  id: string;
  name: string;
  mainPos: Position;
  apps: number;
  wins: number;
  goals: number;
  assists: number;
  shots: number;
  passesMade: number;
  passAttempts: number;
  passAccuracy: number | null;
  tacklesMade: number;
  tackleAttempts: number;
  tackleSuccess: number | null;
  saves: number;
  mom: number;
  avgRating: number | null;
  ratings: { matchId: string; timestamp: number; rating: number }[]; // cronológico
}

export function aggregatePlayers(matches: Match[]): PlayerAggregate[] {
  const map = new Map<string, PlayerAggregate & { posCount: Record<string, number>; ratingSum: number }>();
  // cronológico para que la serie de valoraciones salga ordenada
  const chrono = [...matches].sort((a, b) => a.timestamp - b.timestamp);
  for (const m of chrono) {
    for (const p of m.us.players) {
      // Por nombre: EA y VPN usan ids distintos para el mismo jugador.
      const key = p.name.toLowerCase();
      let a = map.get(key);
      if (!a) {
        a = {
          id: p.id, name: p.name, mainPos: p.pos, apps: 0, wins: 0, goals: 0, assists: 0, shots: 0,
          passesMade: 0, passAttempts: 0, passAccuracy: null, tacklesMade: 0, tackleAttempts: 0,
          tackleSuccess: null, saves: 0, mom: 0, avgRating: null, ratings: [], posCount: {}, ratingSum: 0,
        };
        map.set(key, a);
      }
      a.name = p.name; // el nombre más reciente gana
      a.apps++;
      if (m.result === "W") a.wins++;
      a.goals += p.goals;
      a.assists += p.assists;
      a.shots += p.shots;
      a.passesMade += p.passesMade;
      a.passAttempts += p.passAttempts;
      a.tacklesMade += p.tacklesMade;
      a.tackleAttempts += p.tackleAttempts;
      a.saves += p.saves;
      if (p.mom) a.mom++;
      if (p.rating > 0) {
        a.ratingSum += p.rating;
        a.ratings.push({ matchId: m.id, timestamp: m.timestamp, rating: p.rating });
      }
      a.posCount[p.pos] = (a.posCount[p.pos] ?? 0) + 1;
    }
  }
  return [...map.values()]
    .map(({ posCount, ratingSum, ...a }) => ({
      ...a,
      mainPos: (Object.entries(posCount).sort((x, y) => y[1] - x[1])[0]?.[0] ?? "?") as Position,
      passAccuracy: pct(a.passesMade, a.passAttempts),
      tackleSuccess: pct(a.tacklesMade, a.tackleAttempts),
      avgRating: a.ratings.length ? ratingSum / a.ratings.length : null,
    }))
    .sort((x, y) => (y.avgRating ?? 0) - (x.avgRating ?? 0));
}

export function matchMvp(players: PlayerLine[]): PlayerLine | null {
  if (!players.length) return null;
  return players.find((p) => p.mom) ?? [...players].sort((a, b) => b.rating - a.rating)[0];
}

export type InsightTone = "good" | "bad" | "neutral";
export interface Insight {
  tone: InsightTone;
  text: string;
}

const f1 = (n: number) => n.toLocaleString("es-PA", { maximumFractionDigits: 1 });

/** Lectura automática (sin IA) basada solo en los números del partido. */
export function quickInsights(m: Match): Insight[] {
  const out: Insight[] = [];
  const u = m.us.stats;
  const t = m.them.stats;

  if (u.passAccuracy !== null) {
    const tone: InsightTone = u.passAccuracy >= 80 ? "good" : u.passAccuracy < 70 ? "bad" : "neutral";
    let text = `Precisión de pase del ${f1(u.passAccuracy)}% (${u.passesMade}/${u.passAttempts})`;
    if (t.passAccuracy !== null) text += `, frente al ${f1(t.passAccuracy)}% del rival`;
    out.push({ tone, text: text + "." });
  }
  if (u.tackleSuccess !== null) {
    const tone: InsightTone = u.tackleSuccess >= 45 ? "good" : u.tackleSuccess < 30 ? "bad" : "neutral";
    out.push({ tone, text: `Se ganaron ${u.tacklesMade} de ${u.tackleAttempts} entradas (${f1(u.tackleSuccess)}%).` });
  }
  if (u.shots > 0) {
    const conv = (m.us.goals / u.shots) * 100;
    const tone: InsightTone = conv >= 35 ? "good" : conv < 15 ? "bad" : "neutral";
    out.push({ tone, text: `${m.us.goals} gol(es) en ${u.shots} disparos: conversión del ${f1(conv)}%.` });
  }
  const mvp = matchMvp(m.us.players);
  if (mvp) {
    const extras = [mvp.goals && `${mvp.goals} G`, mvp.assists && `${mvp.assists} A`].filter(Boolean).join(", ");
    out.push({
      tone: "good",
      text: `${mvp.mom ? "Jugador del partido" : "Mejor valorado"}: ${mvp.name} (${f1(mvp.rating)}${extras ? ` · ${extras}` : ""}).`,
    });
  }
  if (t.registeredPlayers < m.us.stats.registeredPlayers) {
    out.push({
      tone: "neutral",
      text: `El rival solo tenía ${t.registeredPlayers} jugador(es) humano(s) registrados: sus totales son parciales.`,
    });
  }
  if (m.wonByDnf) out.push({ tone: "neutral", text: "Partido decidido por abandono (DNF) del rival." });
  return out;
}
