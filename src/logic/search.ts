import type { Arc, Episode } from "../domain/schema";

/** Minúsculas y sin tildes, para buscar "egghead", "Drúm" o "wano" indistintamente. */
export function normalize(s: string): string {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

/**
 * Busca por número de episodio, título o arco.
 * - "123" o "#123" o "ep 123": número exacto (y además títulos que contengan "123").
 * - "100-110": rango de números.
 * - Texto: contiene en título, código de especial o título del arco.
 */
export function searchEpisodes(eps: Episode[], arcs: Arc[], query: string): Episode[] {
  const q = normalize(query);
  if (!q) return eps;
  const arcTitle = new Map(arcs.map((a) => [a.id, normalize(a.title)]));

  const range = q.match(/^(\d+)\s*-\s*(\d+)$/);
  if (range) {
    const [lo, hi] = [Number(range[1]), Number(range[2])].sort((a, b) => a - b) as [number, number];
    return eps.filter((e) => e.number !== null && e.number >= lo && e.number <= hi);
  }

  const num = q.match(/^(?:#|ep\.?\s*|episodio\s*)?(\d+)$/);
  return eps.filter((e) => {
    if (num && e.number === Number(num[1])) return true;
    if (e.title && normalize(e.title).includes(q)) return true;
    if (e.titleEn && normalize(e.titleEn).includes(q)) return true;
    if (e.code && normalize(e.code) === q) return true;
    if (e.arcId && arcTitle.get(e.arcId)?.includes(q)) return true;
    return false;
  });
}
