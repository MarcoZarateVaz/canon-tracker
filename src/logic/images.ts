import type { Arc, Episode, ShowDataset } from "../domain/schema";
import { equivalenceOf } from "./equivalence";

/**
 * Imagen de un arco: la suya o, si no tiene (One Piece), la del arco de la serie enlazada
 * (One Pace) que cubre más episodios de este.
 */
export function arcImage(arc: Arc, data: ShowDataset, linked: ShowDataset | null): string | null {
  if (arc.image) return arc.image;
  if (!linked) return null;
  const nums = new Set(data.episodes.filter((e) => e.arcId === arc.id && e.number !== null).map((e) => e.number!));
  const votes = new Map<string, number>();
  for (const e of linked.episodes)
    if (e.arcId && e.equivalent?.showId === data.show.id && e.equivalent.episodes.some((n) => nums.has(n)))
      votes.set(e.arcId, (votes.get(e.arcId) ?? 0) + 1); // arcId comprobado arriba
  const best = [...votes].sort((a, b) => b[1] - a[1])[0]?.[0];
  return linked.arcs.find((a) => a.id === best)?.image ?? null;
}

/** Imagen de un episodio: la suya, la de su equivalente en la serie enlazada, o la de su arco. */
export function episodeImage(ep: Episode, data: ShowDataset, linked: ShowDataset | null): string | null {
  if (ep.image) return ep.image;
  const eq = equivalenceOf(ep, linked?.episodes ?? null).find((e) => e.image);
  if (eq) return eq.image;
  const arc = data.arcs.find((a) => a.id === ep.arcId);
  return arc ? arcImage(arc, data, linked) : null;
}
