/**
 * Parser de los anexos de episodios de la Wikipedia en español (wikitexto con la
 * plantilla {{Lista de episodios}}). Extrae número global y título en español.
 * Puro (sin red): la descarga la hace scripts/update-show.ts.
 */
export interface EsTitleRow {
  number: number;
  title: string;
}

/** Quita el marcado wiki más habitual de un valor de plantilla. */
export function stripWikitext(s: string): string {
  let out = s
    .replace(/<ref[^>]*\/>/gi, "")
    .replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, "");
  // Plantillas sencillas tipo {{nihongo|Texto|...}} o {{lang|ja|Texto}}: se queda el primer texto útil.
  for (let i = 0; i < 3 && /\{\{/.test(out); i++) {
    out = out.replace(/\{\{([^{}]*)\}\}/g, (_, inner: string) => {
      const parts = inner.split("|").map((p) => p.trim());
      const name = parts[0]!.toLowerCase();
      if (name === "lang" || name === "lang-ja") return parts[2] ?? parts[1] ?? "";
      return parts[1] ?? "";
    });
  }
  return out
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1")
    .replace(/'{2,}/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

const EN_WORDS = new Set("the of to and is in his her with from for on at you what who it are this that be its your my we our their".split(" "));
const ES_WORDS = new Set("el la los las de del y en un una que por con se su al es lo sus para como mi tu nos".split(" "));

/**
 * ¿El título parece inglés? Algunos anexos de la Wikipedia en español copian el título
 * en inglés en lugar de traducirlo; esos se descartan (la app mostrará el inglés como tal).
 */
export function looksEnglish(title: string): boolean {
  if (/[¡¿ñáéíóú]/i.test(title)) return false;
  const words = title.toLowerCase().match(/[a-z']+/g) ?? [];
  const en = words.filter((w) => EN_WORDS.has(w)).length;
  const es = words.filter((w) => ES_WORDS.has(w)).length;
  return en > es;
}

/** Proporción de palabras compartidas (Jaccard). Sirve para detectar títulos copiados del inglés. */
export function wordOverlap(a: string, b: string): number {
  const words = (t: string) => new Set(t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").match(/[a-z0-9]+/g) ?? []);
  const A = words(a), B = words(b);
  if (!A.size || !B.size) return 0;
  let inter = 0;
  for (const w of A) if (B.has(w)) inter++;
  return inter / (A.size + B.size - inter);
}

/** ¿Es el "título en español" en realidad el inglés (idéntico o casi)? */
export function isCopyOfEnglish(title: string, titleEn: string | undefined): boolean {
  // Los nombres propios coinciden en ambos idiomas: si tiene signos propios del español, no es copia.
  if (!titleEn) return false;
  const overlap = wordOverlap(title, titleEn);
  return overlap >= 0.8 || (overlap >= 0.5 && !/[¡¿ñáéíóú]/i.test(title));
}

/**
 * Solo se lee la sección principal de episodios: algunos anexos incluyen después otras
 * tablas con numeración propia (p. ej. remasters como "One Piece Log"), que se ignoran.
 */
function mainEpisodeSection(wikitext: string): string {
  const first = wikitext.search(/\{\{\s*Lista de episodios/i);
  if (first < 0) return "";
  const rest = wikitext.slice(first);
  const nextH2 = rest.search(/\n==[^=\n][^\n]*==\s*(\n|$)/);
  return nextH2 < 0 ? rest : rest.slice(0, nextH2);
}

export interface EsParseResult {
  rows: EsTitleRow[];
  skippedEnglish: number[];
}

export function parseEsWikiEpisodesDetailed(wikitext: string): EsParseResult {
  const rows: EsTitleRow[] = [];
  const skippedEnglish: number[] = [];
  for (const block of mainEpisodeSection(wikitext).split(/\{\{\s*Lista de episodios/i).slice(1)) {
    const field = (name: string) => block.match(new RegExp(`\\|\\s*${name}\\s*=([^\\n]*)`))?.[1];
    const num = Number.parseInt(stripWikitext(field("EpisodioNúmero") ?? ""), 10);
    const title = stripWikitext(field("Título") ?? "");
    if (!Number.isInteger(num) || num <= 0 || !title) continue;
    if (looksEnglish(title)) skippedEnglish.push(num);
    else rows.push({ number: num, title });
  }
  return { rows, skippedEnglish };
}

export function parseEsWikiEpisodes(wikitext: string): EsTitleRow[] {
  return parseEsWikiEpisodesDetailed(wikitext).rows;
}

/** Enlaces a los anexos de temporada desde la página principal (link1..linkN de {{Tabla de temporadas}}). */
export function parseSeasonLinks(mainWikitext: string): string[] {
  return [...mainWikitext.matchAll(/\|\s*link(\d+)\s*=\s*([^\n|]+)/g)]
    .sort((a, b) => Number(a[1]) - Number(b[1]))
    .map((m) => m[2]!.trim());
}
