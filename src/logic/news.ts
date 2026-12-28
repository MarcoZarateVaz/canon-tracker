import type { Episode } from "../domain/schema";

/** Lo que había en la última visita: ids de episodios y cuáles se podían ver en español. */
export interface Snapshot {
  ids: string[];
  spanish: string[];
}

const hasSpanish = (e: Episode) => e.watchLinks.some((l) => l.lang === "es-419");

export function snapshotOf(eps: Episode[]): Snapshot {
  return { ids: eps.map((e) => e.id), spanish: eps.filter(hasSpanish).map((e) => e.id) };
}

/** Episodios nuevos y episodios que han pasado a tener versión en español desde `prev`. */
export function newsSince(prev: Snapshot, eps: Episode[]): { added: Episode[]; nowSpanish: Episode[] } {
  const ids = new Set(prev.ids);
  const spanish = new Set(prev.spanish);
  return {
    added: eps.filter((e) => !ids.has(e.id)),
    nowSpanish: eps.filter((e) => ids.has(e.id) && hasSpanish(e) && !spanish.has(e.id)),
  };
}
