import type { CanonReasonCode, CanonStatus, Verification, WatchStatus } from "./schema";

export const CANON_STATUS_LABEL: Record<CanonStatus, string> = {
  canon: "Canon",
  mixed: "Mixto",
  filler: "Relleno",
  non_canon: "No canon",
};

export const CANON_STATUS_HINT: Record<CanonStatus, string> = {
  canon: "Adapta directamente la obra original.",
  mixed: "Contiene material de la obra original y material añadido por el estudio.",
  filler: "Contenido original del estudio, no aparece en la obra original.",
  non_canon: "Fuera de la continuidad (especial, película, recap o crossover).",
};

export const REASON_CODE_LABEL: Record<CanonReasonCode, string> = {
  manga_adaptation: "Adaptación del manga",
  cover_story: "Minihistoria de portada",
  anime_original_scenes: "Escenas añadidas por el estudio",
  anime_original_arc: "Original del anime",
  anime_canon: "Anime canon",
  recap: "Recopilatorio",
  promo_tie_in: "Enlace promocional",
  crossover: "Crossover",
  special: "Especial",
  movie: "Película",
  unknown: "Desconocido",
};

export const VERIFICATION_LABEL: Record<Verification, string> = {
  verified: "Verificado",
  imported: "Importado",
  pending: "Pendiente de verificar",
  sample: "Dato de muestra",
};

export const WATCH_LABEL: Record<WatchStatus, string> = {
  pending: "Pendiente",
  in_progress: "En progreso",
  watched: "Visto",
};
