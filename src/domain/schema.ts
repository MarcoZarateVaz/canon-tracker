/**
 * Esquema de dominio multi-serie. Agnóstico a One Piece: cualquier serie
 * (Naruto, Bleach...) reutiliza exactamente los mismos tipos.
 * Tablas lógicas: shows, arcs, episodes, canon_sources, user_progress.
 * El DDL relacional equivalente está en db/schema.sql.
 */
import { z } from "zod";

/** Clasificación canónica reutilizable entre series. */
export const CanonStatus = z.enum(["canon", "mixed", "filler", "non_canon"]);
export type CanonStatus = z.infer<typeof CanonStatus>;

/** Motivo estructurado (el texto libre va en canonReason). */
export const CanonReasonCode = z.enum([
  "manga_adaptation", // adapta capítulos del manga
  "cover_story", // adapta una minihistoria de portada
  "anime_original_scenes", // adaptación con escenas añadidas por el estudio
  "anime_canon", // original del anime pero coherente con la historia (según la guía)
  "anime_original_arc", // arco/episodio original del estudio
  "recap", // recopilatorio
  "promo_tie_in", // enlace promocional (película, evento)
  "crossover", // crossover con otra franquicia
  "special", // especial / one-shot fuera de continuidad
  "movie", // película
  "unknown",
]);
export type CanonReasonCode = z.infer<typeof CanonReasonCode>;

/**
 * Estado de verificación de un dato.
 * - verified: contrastado con una fuente listada en canon_sources.
 * - imported: llegó por el importador desde una fuente externa (CSV/JSON).
 * - pending: dato de seed no contrastado en esta versión del dataset.
 * - sample: dato de ejemplo/demostración, no usar como referencia.
 */
export const Verification = z.enum(["verified", "imported", "pending", "sample"]);
export type Verification = z.infer<typeof Verification>;

export const EpisodeKind = z.enum(["episode", "special", "movie"]);
export type EpisodeKind = z.infer<typeof EpisodeKind>;

export const CanonSource = z.object({
  id: z.string(),
  showId: z.string(),
  name: z.string(),
  url: z.string().url().nullable(),
  kind: z.enum(["filler_guide", "wiki", "official", "manga", "model_knowledge", "user_import"]),
  accessedAt: z.string().nullable(), // fecha ISO en que se consultó; null = no consultada
  notes: z.string().optional(),
});
export type CanonSource = z.infer<typeof CanonSource>;

export const DatasetMeta = z.object({
  cutoffDate: z.string(), // fecha de corte del dataset (ISO)
  cutoffEpisode: z.number().int().nonnegative(), // último episodio incluido
  status: z.enum(["complete", "partial", "placeholder"]),
  notes: z.array(z.string()),
  generatedAt: z.string().optional(),
});
export type DatasetMeta = z.infer<typeof DatasetMeta>;

export const Show = z.object({
  id: z.string(),
  title: z.string(),
  originalTitle: z.string().optional(),
  studio: z.string().optional(),
  sourceMaterial: z.string().optional(),
  dataset: DatasetMeta,
});
export type Show = z.infer<typeof Show>;

export const Saga = z.object({ id: z.string(), title: z.string() });
export type Saga = z.infer<typeof Saga>;

export const ArcType = z.enum(["canon", "filler", "side_story"]);
export const Arc = z.object({
  id: z.string(),
  showId: z.string(),
  sagaId: z.string().nullable(),
  title: z.string(),
  order: z.number().int(),
  startEpisode: z.number().int().positive(),
  endEpisode: z.number().int().positive(),
  type: ArcType,
  synopsis: z.string().nullable(), // sin spoilers
  verification: Verification,
  image: z.string().url().nullable().default(null), // fondo del arco (enlazado, p. ej. de onepace.net)
});
export type Arc = z.infer<typeof Arc>;

/** Enlace para ver un episodio (p. ej. One Pace → Pixeldrain). */
export const WatchLink = z.object({
  lang: z.string(), // BCP 47: "es-419", "en"...
  type: z.enum(["sub", "dub"]), // sub = audio original con subtítulos; dub = doblaje
  res: z.number().int().positive(), // altura en píxeles: 480, 720, 1080
  url: z.string().url(),
});
export type WatchLink = z.infer<typeof WatchLink>;

export const Episode = z.object({
  id: z.string(), // `${showId}:${number}`, `${showId}:special:${code}` o uno estable de la fuente (`one-pace:skypiea-04`)
  showId: z.string(),
  arcId: z.string().nullable(),
  kind: EpisodeKind,
  number: z.number().int().positive().nullable(), // null para películas/especiales
  code: z.string().optional(), // código de especial (M1, SP3...) o etiqueta de la fuente ("Skypiea 04")
  title: z.string().nullable(), // título en español; null = pendiente de importar
  titleEn: z.string().nullable().default(null), // título en inglés (respaldo y búsqueda)
  airDate: z.string().nullable(),
  canonStatus: CanonStatus,
  canonReasonCode: CanonReasonCode,
  canonReason: z.string(),
  summary: z.string().nullable(), // puede contener spoilers: se oculta por defecto
  mangaChapters: z.string().nullable(),
  sourceIds: z.array(z.string()),
  verification: Verification,
  confidence: z.enum(["high", "medium", "low"]),
  watchLinks: z.array(WatchLink).default([]),
  image: z.string().url().nullable().default(null), // captura del episodio (enlazada, p. ej. de onepace.net)
  durationMinutes: z.number().int().positive().nullable().default(null), // redondeada por la fuente
  /** Episodios de otra serie que cubre este (p. ej. One Pace -> anime de One Piece), para sincronizar el progreso. */
  equivalent: z
    .object({ showId: z.string(), episodes: z.array(z.number().int().positive()) })
    .nullable()
    .default(null),
});
export type Episode = z.infer<typeof Episode>;

export const ShowDataset = z.object({
  show: Show,
  sagas: z.array(Saga),
  arcs: z.array(Arc),
  episodes: z.array(Episode),
  canonSources: z.array(CanonSource),
});
export type ShowDataset = z.infer<typeof ShowDataset>;

/** Título a mostrar: español si existe; si no, inglés. */
export const displayTitle = (e: Pick<Episode, "title" | "titleEn">): string | null => e.title ?? e.titleEn;

/** user_progress */
export const WatchStatus = z.enum(["pending", "in_progress", "watched"]);
export type WatchStatus = z.infer<typeof WatchStatus>;

export const ProgressEntry = z.object({
  episodeId: z.string(),
  status: WatchStatus,
  updatedAt: z.string(),
  /** Segundo en el que se quedó (solo «a medias»). */
  seconds: z.number().int().min(0).max(36_000).optional(),
  /** Versión anterior: minuto entero. Se lee como seconds = minute * 60. */
  minute: z.number().int().min(0).max(999).optional(),
});
export type ProgressEntry = z.infer<typeof ProgressEntry>;

/** Mapa episodeId -> entrada. Ausente = pending. */
export type ProgressMap = Record<string, ProgressEntry>;
