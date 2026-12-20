import type { Episode, ProgressMap } from "../domain/schema";
import { statusOf } from "./filters";
import { isStory, trackable } from "./progress";

export interface NavOptions {
  skipFiller: boolean;
}

/** Con skipFiller, la navegación solo pasa por episodios canon/mixtos. */
const visitable = (e: Episode, opts: NavOptions) => !opts.skipFiller || isStory(e);

/** Episodio anterior/siguiente al número dado (respeta "Saltar relleno"). */
export function neighborEpisode(all: Episode[], fromNumber: number, dir: -1 | 1, opts: NavOptions): Episode | null {
  const eps = trackable(all);
  const ordered = dir === 1 ? eps : [...eps].reverse();
  return ordered.find((e) => (dir === 1 ? e.number! > fromNumber : e.number! < fromNumber) && visitable(e, opts)) ?? null;
}

/** Próximos episodios pendientes después del número dado (para la fila "A continuación"). */
export function upcomingEpisodes(
  all: Episode[],
  progress: ProgressMap,
  fromNumber: number,
  count: number,
  opts: NavOptions,
): Episode[] {
  return trackable(all)
    .filter((e) => e.number! > fromNumber && visitable(e, opts) && statusOf(progress, e.id) !== "watched")
    .slice(0, count);
}

/** Posición del episodio dentro de su arco: "3 de 13". */
export function positionInArc(all: Episode[], ep: Episode): { index: number; total: number } | null {
  if (!ep.arcId) return null;
  const inArc = trackable(all).filter((e) => e.arcId === ep.arcId);
  const index = inArc.findIndex((e) => e.id === ep.id);
  return index < 0 ? null : { index: index + 1, total: inArc.length };
}
