import type { Episode } from "../domain/schema";

/** Episodios de la remontada (One Pace) que usan este episodio de la serie original (One Piece). */
export function equivalenceOf(ep: Episode, remix: Episode[] | null): Episode[] {
  if (!remix || ep.number === null) return [];
  return remix.filter((e) => e.equivalent?.showId === ep.showId && e.equivalent.episodes.includes(ep.number!));
}
