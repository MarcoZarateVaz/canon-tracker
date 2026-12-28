import type { Episode, ShowDataset } from "../../domain/schema";
import { isStory } from "../../logic/progress";
import { equivalenceOf } from "../../logic/equivalence";
import { compactRanges } from "../../import/ranges";

/**
 * «Este episodio corresponde a…» en la serie equivalente (One Pace <-> One Piece).
 * Solo informa: no marca nada en la otra serie, para poder retomarla a mano si hace falta.
 */
export function Equivalence({ ep, linked, className = "" }: { ep: Episode; linked: ShowDataset | null; className?: string }) {
  if (!linked || ep.number === null) return null;
  const other = linked.show.title;
  const linkedIsRemix = linked.episodes.some((e) => e.equivalent);
  let text: string;
  if (linkedIsRemix) {
    const eps = equivalenceOf(ep, linked.episodes);
    text = eps.length
      ? `En ${other} corresponde a ${eps.map((e) => `${e.code} (episodio ${e.number})`).join(" y ")}.`
      : isStory(ep)
        ? `No está en ${other}.`
        : `${other} lo omite (relleno).`;
  } else {
    const nums = ep.equivalent?.episodes ?? [];
    text = nums.length
      ? `En ${other} corresponde ${nums.length === 1 ? "al episodio" : "a los episodios"} ${compactRanges(nums)}.`
      : `No tiene un episodio numerado equivalente en ${other}.`;
  }
  return <p className={`text-sm ${className}`}>↔ {text}</p>;
}
