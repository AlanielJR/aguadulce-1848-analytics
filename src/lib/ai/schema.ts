import { z } from "zod";

export const MatchAnalysisSchema = z.object({
  titular: z.string().describe("Titular periodístico corto del partido, máximo 90 caracteres."),
  resumen: z.string().describe("Crónica analítica de 2 o 3 párrafos separados por una línea en blanco."),
  claves: z
    .array(z.object({ titulo: z.string(), detalle: z.string() }))
    .describe("Entre 3 y 5 claves tácticas o estadísticas que explican el resultado."),
  mvp: z.object({ nombre: z.string(), motivo: z.string() }),
  aMejorar: z.array(z.string()).describe("Entre 2 y 4 aspectos concretos a mejorar."),
  notaEquipo: z.number().describe("Nota global del rendimiento de Aguadulce 1848, de 1 a 10."),
});

export type MatchAnalysis = z.infer<typeof MatchAnalysisSchema>;

export interface StoredAnalysis {
  model: string;
  createdAt: string;
  content: MatchAnalysis;
}

/** Análisis global de la temporada en la liga (LFV). */
export const SeasonAnalysisSchema = z.object({
  titular: z.string().describe("Titular de la temporada, máximo 90 caracteres."),
  resumen: z.string().describe("Diagnóstico de la temporada en 2 o 3 párrafos separados por una línea en blanco."),
  fortalezas: z.array(z.string()).describe("Entre 2 y 4 fortalezas demostradas con datos."),
  debilidades: z.array(z.string()).describe("Entre 3 y 5 problemas recurrentes, con cifras."),
  figuras: z
    .array(z.object({ nombre: z.string(), motivo: z.string() }))
    .describe("Entre 2 y 4 jugadores destacados de la temporada y por qué."),
  plan: z.array(z.string()).describe("Entre 3 y 5 acciones concretas para los próximos partidos."),
  objetivo: z.string().describe("Un objetivo realista para lo que queda de temporada, según la tabla y el calendario."),
});

export type SeasonAnalysis = z.infer<typeof SeasonAnalysisSchema>;

export interface StoredSeasonAnalysis {
  model: string;
  createdAt: string;
  matchCount: number;
  version?: number;
  content: SeasonAnalysis;
}
