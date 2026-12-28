/**
 * Formato de AUTORÍA de una serie (data/sources/<show>/source.json).
 * Se escribe por rangos para que sea fácil de revisar y de corregir;
 * el importador lo expande a un episodio por fila (ShowDataset).
 */
import { z } from "zod";
import {
  ArcType,
  CanonReasonCode,
  CanonSource,
  CanonStatus,
  DatasetMeta,
  EpisodeKind,
  Verification,
} from "../domain/schema";

const Confidence = z.enum(["high", "medium", "low"]);

/** "1-3,7,10-12" */
export const RangeSpec = z.string().regex(/^\s*\d+(\s*-\s*\d+)?(\s*,\s*\d+(\s*-\s*\d+)?)*\s*$/);

export const SourceFile = z.object({
  show: z.object({
    id: z.string().regex(/^[a-z0-9-]+$/),
    title: z.string(),
    originalTitle: z.string().optional(),
    studio: z.string().optional(),
    sourceMaterial: z.string().optional(),
  }),
  dataset: DatasetMeta.omit({ generatedAt: true }),
  canonSources: z.array(CanonSource.omit({ showId: true })),
  sagas: z.array(z.object({ id: z.string(), title: z.string() })),
  arcs: z.array(
    z.object({
      id: z.string(),
      sagaId: z.string().nullable(),
      title: z.string(),
      episodes: RangeSpec, // un solo rango "a-b"
      /** Arco en emisión: se extiende automáticamente hasta el último episodio importado. */
      openEnded: z.boolean().default(false),
      type: ArcType,
      synopsis: z.string().nullable().default(null),
      image: z.string().url().nullable().default(null),
      verification: Verification,
      sourceIds: z.array(z.string()).default([]),
      confidence: Confidence.default("medium"),
    }),
  ),
  /** Reclasificaciones por episodio dentro de cualquier arco. Se aplican en orden. */
  overrides: z
    .array(
      z.object({
        episodes: RangeSpec,
        canonStatus: CanonStatus,
        canonReasonCode: CanonReasonCode,
        canonReason: z.string(),
        sourceIds: z.array(z.string()).default([]),
        verification: Verification,
        confidence: Confidence,
      }),
    )
    .default([]),
  /** CSV de fuentes externas que se aplican SIEMPRE al regenerar (orden = prioridad creciente). */
  imports: z
    .array(z.object({ file: z.string(), sourceId: z.string(), extendCutoff: z.boolean().default(true) }))
    .default([]),
  /** Películas / especiales fuera de la numeración. No cuentan para el progreso. */
  extras: z
    .array(
      z.object({
        code: z.string(),
        kind: EpisodeKind.exclude(["episode"]),
        title: z.string(),
        airDate: z.string().nullable().default(null),
        canonStatus: CanonStatus,
        canonReasonCode: CanonReasonCode,
        canonReason: z.string(),
        sourceIds: z.array(z.string()).default([]),
        verification: Verification,
        confidence: Confidence,
      }),
    )
    .default([]),
});
export type SourceFile = z.infer<typeof SourceFile>;
export type SourceFileInput = z.input<typeof SourceFile>;
