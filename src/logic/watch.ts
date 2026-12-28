import type { WatchLink } from "../domain/schema";

/** Preferencia de idioma: doblaje latino, luego japonés con subtítulos latinos, luego inglés como último recurso. */
const PREFERENCE: { lang: string; type: WatchLink["type"]; label: string }[] = [
  { lang: "es-419", type: "dub", label: "Doblaje latino" },
  { lang: "es-419", type: "sub", label: "Japonés · subtítulos latinos" },
  { lang: "en", type: "sub", label: "Japonés · subtítulos en inglés" },
  { lang: "en", type: "dub", label: "Doblaje en inglés" },
];

export interface BestWatchLink {
  link: WatchLink;
  label: string;
  /** false si no hay versión en español latino y se ofrece la inglesa. */
  spanish: boolean;
}

/** Primer idioma disponible según PREFERENCE y, dentro de él, la mayor resolución. */
export function bestWatchLink(links: WatchLink[]): BestWatchLink | null {
  for (const p of PREFERENCE) {
    const best = links
      .filter((l) => l.lang === p.lang && l.type === p.type)
      .sort((a, b) => b.res - a.res)[0];
    if (best) return { link: best, label: `${p.label} · ${best.res}p`, spanish: p.lang === "es-419" };
  }
  return null;
}
