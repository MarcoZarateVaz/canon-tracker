import type { Episode } from "../domain/schema";

/** Episodios de la remontada (One Pace) que usan este episodio de la serie original (One Piece). */
export function equivalenceOf(ep: Episode, remix: Episode[] | null): Episode[] {
  if (!remix || ep.number === null) return [];
  return remix.filter((e) => e.equivalent?.showId === ep.showId && e.equivalent.episodes.includes(ep.number!));
}

/**
 * Episodios de historia de la serie original que se pierden al pasar de `current` al siguiente
 * episodio de la remontada (p. ej. el final de Wano, que One Pace aún no ha publicado).
 * Los recortes pequeños (escenas propias del anime) no cuentan: solo huecos de `minGap` o más.
 * `untilEnd`: no hay más episodios equivalentes después; el hueco llega hasta el final de la original.
 */
export function coverageGap(
  current: Episode,
  remix: Episode[],
  original: Episode[],
  minGap = 5,
): { missing: number[]; untilEnd: boolean } | null {
  const eq = current.equivalent?.episodes;
  if (!eq?.length || current.number === null) return null;
  const from = Math.max(...eq);
  const covered = new Set(remix.flatMap((e) => e.equivalent?.episodes ?? []));
  // Solo en el último episodio antes del salto: si el siguiente aún no pasa de `from`, el aviso es para él.
  const next = remix
    .filter((e) => e.number !== null && e.number > current.number! && e.equivalent?.episodes.length)
    .sort((a, b) => a.number! - b.number!)[0];
  const ahead = next?.equivalent!.episodes.filter((n) => n > from) ?? [];
  if (next && !ahead.length) return null;
  const to = next ? Math.min(...ahead) : Infinity;
  const missing = original
    .filter((e) => e.kind === "episode" && e.number! > from && e.number! < to && !covered.has(e.number!))
    .filter((e) => e.canonStatus === "canon" || e.canonStatus === "mixed")
    .map((e) => e.number!)
    .sort((a, b) => a - b);
  return missing.length >= minGap ? { missing, untilEnd: to === Infinity } : null;
}
