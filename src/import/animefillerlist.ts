/**
 * Parser de la tabla de episodios de animefillerlist.com/shows/<serie>.
 * Puro (sin red) para poder testearlo; la descarga la hace scripts/update-show.ts.
 */
export interface AflRow {
  number: number;
  titleEn: string;
  airDate: string;
  canonStatus: string; // valor tal cual de la guía: "Manga Canon", "Mixed Canon/Filler", "Filler", "Anime Canon"
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
function decode(s: string): string {
  return s
    .replace(/<[^>]+>/g, "")
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m)
    .trim();
}

export function parseAnimeFillerList(html: string): AflRow[] {
  const re =
    /<tr class="[^"]*" id="eps-\d+">\s*<td class="Number">(\d+)<\/td>\s*<td class="Title">([\s\S]*?)<\/td>\s*<td class="Type">([\s\S]*?)<\/td>\s*<td class="Date">([^<]*)<\/td>/g;
  const rows: AflRow[] = [];
  for (const m of html.matchAll(re)) {
    rows.push({ number: Number(m[1]), titleEn: decode(m[2]!), canonStatus: decode(m[3]!), airDate: m[4]!.trim() });
  }
  return rows;
}

/** Comprobaciones antes de aceptar una descarga: evita sobrescribir datos buenos con una página rota. */
export function validateAflRows(rows: AflRow[], previousCount: number): string[] {
  const errors: string[] = [];
  if (rows.length === 0) errors.push("No se encontró ningún episodio: ¿ha cambiado el HTML de la web?");
  rows.forEach((r, i) => {
    if (r.number !== i + 1) errors.push(`Numeración no contigua: posición ${i + 1} tiene el episodio ${r.number}`);
  });
  if (rows.length < previousCount)
    errors.push(`La fuente trae ${rows.length} episodios, menos que los ${previousCount} actuales.`);
  const known = new Set(["manga canon", "anime canon", "mixed canon/filler", "filler"]);
  for (const r of rows) if (!known.has(r.canonStatus.toLowerCase())) errors.push(`Ep. ${r.number}: tipo desconocido "${r.canonStatus}"`);
  return errors.slice(0, 10);
}

export function toCsv(rows: AflRow[]): string {
  const esc = (v: string) => (/[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  return ["number,titleEn,airDate,canonStatus", ...rows.map((r) => [r.number, r.titleEn, r.airDate, r.canonStatus].map(String).map(esc).join(","))].join("\n") + "\n";
}
