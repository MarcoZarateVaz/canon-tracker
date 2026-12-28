import type { Episode, ProgressMap, WatchStatus } from "../domain/schema";
import { statusOf } from "./filters";
import { setEpisodeStatus } from "./progress";

const RANK: Record<WatchStatus, number> = { pending: 0, in_progress: 1, watched: 2 };

/**
 * Lleva el progreso de una serie (One Pace) a la serie equivalente (anime de One Piece).
 * Un episodio destino queda visto si están vistos TODOS los episodios origen que lo usan,
 * a medias si hay alguno visto o a medias, y pendiente si ninguno.
 *
 * - `numbers`: solo recalcula esos episodios destino (los afectados por un cambio).
 * - `onlyUpgrade`: nunca baja un estado del destino (para la sincronización inicial,
 *   que no debe deshacer lo que el usuario marcó a mano en One Piece).
 */
export function syncEquivalent(
  source: Episode[],
  sourceProgress: ProgressMap,
  target: ProgressMap,
  opts: { numbers?: Iterable<number>; onlyUpgrade?: boolean; now?: Date } = {},
): { showId: string; progress: ProgressMap } | null {
  const covering = new Map<number, Episode[]>();
  let showId: string | null = null;
  for (const e of source) {
    if (!e.equivalent) continue;
    showId ??= e.equivalent.showId;
    for (const n of e.equivalent.episodes) covering.set(n, [...(covering.get(n) ?? []), e]);
  }
  if (!showId) return null;

  let progress = target;
  for (const n of opts.numbers ?? covering.keys()) {
    const eps = covering.get(n);
    if (!eps) continue;
    const st = eps.map((e) => statusOf(sourceProgress, e.id));
    const want: WatchStatus = st.every((s) => s === "watched")
      ? "watched"
      : st.some((s) => s !== "pending")
        ? "in_progress"
        : "pending";
    const id = `${showId}:${n}`;
    const have = statusOf(progress, id);
    if (want === have || (opts.onlyUpgrade && RANK[want] < RANK[have])) continue;
    progress = setEpisodeStatus(progress, id, want, opts.now);
  }
  return { showId, progress };
}

/** Episodios destino afectados por los cambios de estado entre dos progresos de la serie origen. */
export function affectedNumbers(source: Episode[], before: ProgressMap, after: ProgressMap): number[] {
  return source
    .filter((e) => e.equivalent && statusOf(before, e.id) !== statusOf(after, e.id))
    .flatMap((e) => e.equivalent!.episodes);
}
