import type { Arc, CanonStatus, Episode, ProgressEntry, ProgressMap, WatchStatus } from "../domain/schema";
import { statusOf } from "./filters";

/** Episodios que cuentan para el progreso (los extras/películas no). */
export function trackable(eps: Episode[]): Episode[] {
  return eps
    .filter((e) => e.kind === "episode" && e.number !== null)
    .sort((a, b) => a.number! - b.number!);
}

/** Canon "a efectos de historia": canon puro + mixto (contiene material canónico). */
export const STORY_STATUSES: readonly CanonStatus[] = ["canon", "mixed"];
export const isStory = (e: Episode) => STORY_STATUSES.includes(e.canonStatus);
const isSkippable = (e: Episode) => e.canonStatus === "filler" || e.canonStatus === "non_canon";

export interface ProgressStats {
  total: number;
  watched: number;
  inProgress: number;
  percentTotal: number;
  storyTotal: number;
  storyWatched: number;
  percentCanon: number;
  fillerTotal: number;
  fillerWatched: number;
  /** Relleno/no canon no visto situado ANTES del episodio visto más avanzado (= omitido a propósito). */
  fillerSkipped: number;
  furthestWatched: number | null;
}

const pct = (a: number, b: number) => (b === 0 ? 0 : Math.round((a / b) * 1000) / 10);

export function computeStats(all: Episode[], progress: ProgressMap): ProgressStats {
  const eps = trackable(all);
  const watched = eps.filter((e) => statusOf(progress, e.id) === "watched");
  const furthest = watched.reduce<number | null>((m, e) => (m === null || e.number! > m ? e.number! : m), null);
  const story = eps.filter(isStory);
  const filler = eps.filter(isSkippable);
  return {
    total: eps.length,
    watched: watched.length,
    inProgress: eps.filter((e) => statusOf(progress, e.id) === "in_progress").length,
    percentTotal: pct(watched.length, eps.length),
    storyTotal: story.length,
    storyWatched: story.filter((e) => statusOf(progress, e.id) === "watched").length,
    percentCanon: pct(story.filter((e) => statusOf(progress, e.id) === "watched").length, story.length),
    fillerTotal: filler.length,
    fillerWatched: filler.filter((e) => statusOf(progress, e.id) === "watched").length,
    fillerSkipped:
      furthest === null
        ? 0
        : filler.filter((e) => e.number! < furthest && statusOf(progress, e.id) !== "watched").length,
    furthestWatched: furthest,
  };
}

export interface Recommendation {
  /** Siguiente episodio en orden de emisión (en progreso tiene prioridad). */
  next: Episode | null;
  /** true si `next` es relleno o no canon. */
  nextIsFiller: boolean;
  /** Primer episodio de historia (canon/mixto) pendiente a partir de `next`. */
  nextStory: Episode | null;
  /** Cuántos episodios de relleno consecutivos hay antes de `nextStory`. */
  fillerRun: number;
  /** El episodio que la app recomienda según la preferencia del usuario. */
  recommended: Episode | null;
}

/**
 * Siguiente recomendado: se continúa desde el episodio visto más avanzado
 * (no se rellenan huecos antiguos), priorizando un episodio "en progreso".
 */
export function recommendNext(all: Episode[], progress: ProgressMap, opts: { skipFiller: boolean }): Recommendation {
  const eps = trackable(all);
  const inProgress = eps.find((e) => statusOf(progress, e.id) === "in_progress");
  const { furthestWatched } = computeStats(eps, progress);
  const startIdx = furthestWatched === null ? 0 : eps.findIndex((e) => e.number! > furthestWatched);
  const pendingAfter = startIdx < 0 ? [] : eps.slice(startIdx).filter((e) => statusOf(progress, e.id) !== "watched");

  const next = inProgress ?? pendingAfter[0] ?? null;
  const fromNext = next ? pendingAfter.filter((e) => e.number! >= next.number!) : [];
  const nextStory = next && isStory(next) ? next : fromNext.find(isStory) ?? null;
  const fillerRun = next && nextStory ? fromNext.filter((e) => e.number! < nextStory.number! && isSkippable(e)).length : 0;
  const nextIsFiller = next ? isSkippable(next) : false;
  return {
    next,
    nextIsFiller,
    nextStory,
    fillerRun,
    recommended: opts.skipFiller && nextIsFiller && !inProgress ? nextStory : next,
  };
}

/** Progreso de un arco. */
export function arcProgress(arc: Arc, all: Episode[], progress: ProgressMap) {
  const eps = trackable(all).filter((e) => e.arcId === arc.id);
  const watched = eps.filter((e) => statusOf(progress, e.id) === "watched").length;
  const story = eps.filter(isStory);
  const storyWatched = story.filter((e) => statusOf(progress, e.id) === "watched").length;
  return {
    total: eps.length,
    watched,
    complete: eps.length > 0 && watched === eps.length,
    storyComplete: story.length > 0 && storyWatched === story.length,
    percent: pct(watched, eps.length),
  };
}

/**
 * Devuelve un nuevo ProgressMap con todos los episodios del arco en `status`.
 * Con onlyStory=true solo marca canon/mixto (útil para "completar arco saltando relleno").
 */
export function setArcStatus(
  arc: Arc,
  all: Episode[],
  progress: ProgressMap,
  status: WatchStatus,
  opts: { onlyStory?: boolean; now?: Date } = {},
): ProgressMap {
  const now = (opts.now ?? new Date()).toISOString();
  const next: ProgressMap = { ...progress };
  for (const e of trackable(all)) {
    if (e.arcId !== arc.id) continue;
    if (opts.onlyStory && !isStory(e)) continue;
    if (status === "pending") delete next[e.id];
    else next[e.id] = { episodeId: e.id, status, updatedAt: now };
  }
  return next;
}

export function setEpisodeStatus(
  progress: ProgressMap,
  episodeId: string,
  status: WatchStatus,
  now = new Date(),
  seconds?: number,
): ProgressMap {
  const next = { ...progress };
  if (status === "pending") delete next[episodeId];
  else next[episodeId] = { episodeId, status, updatedAt: now.toISOString(), ...(status === "in_progress" && seconds !== undefined ? { seconds } : {}) };
  return next;
}

/** Segundo en el que te quedaste («a medias»); lee también el minuto entero de la versión anterior. */
export function resumeSeconds(entry: ProgressEntry | undefined): number | undefined {
  return entry?.seconds ?? (entry?.minute !== undefined ? entry.minute * 60 : undefined);
}

/** 105 -> "1:45". */
export const formatTime = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
