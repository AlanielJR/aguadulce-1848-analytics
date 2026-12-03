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
