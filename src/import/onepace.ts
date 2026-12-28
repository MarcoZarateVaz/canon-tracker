/**
 * Parser de la página "Ver" de One Pace (https://onepace.net/<idioma>/watch).
 *
 * La página es HTML renderizado: cada arco y cada episodio empieza con la etiqueta de
 * "capítulos del manga", y sus enlaces son /go/<slug>?lang=..&type=sub|dub&res=...
 * El slug de un episodio acaba en -NN (o -NN.5 para los especiales intercalados).
 *
 * buildOnePaceSource() cruza la página en español (títulos, sinopsis y enlaces latinos)
 * con la inglesa (lista completa de episodios, incluidos los que aún no tienen español)
 * y produce el source.json + filas CSV que consume el importador genérico.
 */
import type { WatchLink } from "../domain/schema";
import type { SourceFileInput } from "./sourceFormat";

export interface OnePaceLabels {
  manga: string;
  anime: string;
  duration: string;
}
export const ES_LABELS: OnePaceLabels = {
  manga: "Episodios del manga incluidos",
  anime: "Episodios del anime incluidos",
  duration: "Duración",
};
export const EN_LABELS: OnePaceLabels = {
  manga: "Covered manga chapters",
  anime: "Covered anime episodes",
  duration: "Duration",
};

export interface OnePaceEntry {
  /** "01", "01.5"... */
  number: string;
  slug: string | null;
  /** Fondo del arco o captura del episodio, enlazada desde onepace.net (no se copia). */
  image: string | null;
  /** Duración en minutos, redondeada por One Pace («20 min», «1 h y 25 min» / «1 hr, 25 min»). */
  minutes: number | null;
  title: string;
  chapters: string;
  anime: string;
  summary: string | null;
  links: WatchLink[];
}
export interface OnePaceArc extends Omit<OnePaceEntry, "number"> {
  episodes: OnePaceEntry[];
}

const BASE = "https://onepace.net";
const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const decode = (s: string) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) =>
    e[0] === "#"
      ? String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10))
      : (ENTITIES[e.toLowerCase()] ?? m),
  );

/** Texto visible línea a línea; los enlaces /go/ quedan como líneas "LINK <href>". */
function textLines(html: string): string[] {
  const s = html
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, "")
    .replace(/<a [^>]*href="(\/go\/[^"]+)"[^>]*>/gi, (_, href: string) => `\nLINK ${decode(href)}\n`)
    .replace(/<img [^>]*\ssrc="(\/_next\/image\?[^"]+)"[^>]*>/gi, (_, src: string) => `\nIMG ${decode(src)}\n`)
    .replace(/<[^>]+>/g, "\n");
  return decode(s)
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
}

/** Imagen servida por One Pace a 1080 px de ancho (su optimizador devuelve webp ligeros). */
function imageUrl(src: string): string | null {
  const inner = new URLSearchParams(src.split("?")[1]).get("url");
  return inner ? `${BASE}/_next/image?url=${encodeURIComponent(inner)}&w=1080&q=75` : null;
}

/** «20 min», «1 h y 25 min», «1 hr, 25 min» -> minutos; null si no se entiende. */
export function durationMinutes(s: string): number | null {
  const m = /^(?:(\d+)\s*hr?s?\b)?(?:\s*(?:y|,))?\s*(?:(\d+)\s*min)?/.exec(s.trim());
  const total = Number(m?.[1] ?? 0) * 60 + Number(m?.[2] ?? 0);
  return total > 0 ? total : null;
}

const SLUG_NUM = /-(\d{1,2}(?:\.\d)?)$/; // -01, -01.5 (no "-2025" de slugs con fecha)

export function parseOnePace(html: string, labels: OnePaceLabels): OnePaceArc[] {
  const L = textLines(html);
  const starts = L.flatMap((l, i) => (l === labels.manga ? [i] : []));
  const arcs: OnePaceArc[] = [];
  starts.forEach((i, n) => {
    const block = L.slice(i, starts[n + 1] ?? L.length);
    const links: WatchLink[] = [];
    let slug: string | null = null;
    for (const l of block) {
      const m = /^LINK \/go\/([^?]+)\?(.*)$/.exec(l);
      if (!m) continue;
      slug ??= m[1]!;
      const q = new URLSearchParams(m[2]);
      const res = Number(q.get("res"));
      const type = q.get("type");
      // Solo el montaje normal: se ignoran los cortes alternativos (?cut=extended...).
      if (m[1] !== slug || q.get("cut") || !res || (type !== "sub" && type !== "dub")) continue;
      links.push({ lang: q.get("lang") ?? "", type, res, url: BASE + l.slice(5) });
    }
    const anime = block[2] === labels.anime ? block[3]! : "";
    const d = block.indexOf(labels.duration);
    const desc = d >= 0 ? block[d + 2] : undefined;
    const minutes = d >= 0 ? durationMinutes(block[d + 1] ?? "") : null;
    // La imagen de una entrada (fondo del arco o captura del episodio) va justo antes de ella.
    let image: string | null = null;
    for (let k = i - 1; k >= 0 && L[k] !== labels.manga; k--)
      if (L[k]!.startsWith("IMG ")) {
        image = imageUrl(L[k]!.slice(4));
        break;
      }
    const entry = {
      slug,
      image,
      minutes,
      title: L[i - 1]!,
      chapters: block[1]!,
      anime,
      summary: desc && desc.length > 40 && !desc.startsWith("LINK") ? desc : null,
      links,
    };
    // ¿Episodio? Por el slug (-NN) o, si aún no tiene enlaces, por la cabecera "NN" ":" título.
    const header = [i - 3, i - 4].find((k) => /^\d+(\.\d+)?$/.test(L[k] ?? "") && L[k + 1] === ":");
    const number = (slug && SLUG_NUM.exec(slug)?.[1]) ?? (header !== undefined ? L[header]! : null);
    if (number === null) arcs.push({ ...entry, episodes: [] });
    else if (arcs.length) arcs[arcs.length - 1]!.episodes.push({ ...entry, number });
  });
  return arcs;
}

/** "45 y 48-49", "212, 215, 217–218" -> números; lo que no es número ("Episode of East Blue") se ignora. */
export function animeNumbers(s: string): number[] {
  const out = new Set<number>();
  for (const m of s.matchAll(/(\d+)\s*[-–]\s*(\d+)|(\d+)/g)) {
    const [a, b] = m[3] ? [Number(m[3]), Number(m[3])] : [Number(m[1]), Number(m[2])];
    for (let n = a; n <= b; n++) out.add(n);
  }
  return [...out].sort((x, y) => x - y);
}

const sameChapters = (a: string, b: string) => a.replace(/\D+/g, " ").trim() === b.replace(/\D+/g, " ").trim();

export interface OnePaceBuild {
  source: SourceFileInput;
  rows: Record<string, string>[];
}

/**
 * Lista de episodios = la inglesa (es la completa); títulos, sinopsis y enlaces latinos de la española.
 * Los arcos se cruzan por posición y se comprueba que cubren los mismos capítulos.
 */
export function buildOnePaceSource(esHtml: string, enHtml: string, today: string): OnePaceBuild {
  const es = parseOnePace(esHtml, ES_LABELS);
  const en = parseOnePace(enHtml, EN_LABELS);
  if (!es.length || es.length !== en.length)
    throw new Error(`One Pace: ${es.length} arcos en español y ${en.length} en inglés; la página ha cambiado.`);

  const arcs: SourceFileInput["arcs"] = [];
  const rows: Record<string, string>[] = [];
  let n = 0;
  es.forEach((esArc, i) => {
    const enArc = en[i]!;
    if (!sameChapters(esArc.chapters, enArc.chapters))
      throw new Error(`One Pace: el arco ${i + 1} no coincide («${esArc.title}» ${esArc.chapters} / «${enArc.title}» ${enArc.chapters}).`);
    const arcSlug = enArc.slug ?? enArc.episodes[0]?.slug?.replace(SLUG_NUM, "") ?? `arco-${i + 1}`;
    const esByNum = new Map(esArc.episodes.map((e) => [Number(e.number), e]));
    for (const e of esArc.episodes)
      if (!enArc.episodes.some((x) => Number(x.number) === Number(e.number)))
        throw new Error(`One Pace: «${esArc.title}» ${e.number} no está en la página inglesa.`);
    if (!enArc.episodes.length) throw new Error(`One Pace: el arco «${enArc.title}» no tiene episodios.`);

    const first = n + 1;
    const coverStory = /minihistoria/i.test(esArc.chapters);
    for (const enEp of enArc.episodes) {
      n++;
      const esEp = esByNum.get(Number(enEp.number));
      const titleEn = enEp.title === "Untitled" ? "" : enEp.title;
      // La página española muestra el título inglés en los episodios aún sin traducir.
      const title = esEp?.links.some((l) => l.lang === "es-419") ? esEp.title : "";
      const fromNovel = !/\d/.test(enEp.chapters);
      const chapters = esEp?.chapters ?? enEp.chapters;
      const anime = esEp?.anime || enEp.anime;
      if (!enEp.slug) throw new Error(`One Pace: «${enArc.title}» ${enEp.number} no tiene enlaces.`);
      rows.push({
        number: String(n),
        // El slug no cambia aunque One Pace intercale episodios; el número global sí.
        id: `one-pace:${enEp.slug}`,
        code: `${esArc.title} ${enEp.number}`,
        title,
        titleEn,
        mangaChapters: fromNovel ? "" : chapters,
        canonStatus: fromNovel ? "non_canon" : "canon",
        canonReasonCode: fromNovel ? "special" : coverStory ? "cover_story" : "manga_adaptation",
        canonReason: fromNovel
          ? `Especial opcional de One Pace basado en ${chapters}; no adapta el manga. Episodios del anime: ${anime}.`
          : `${coverStory ? "Minihistoria de portada del manga" : "Montaje de One Pace sin relleno, fiel al manga"}. Capítulos: ${chapters.replace(/\s*minihistorias/i, "")}. Episodios del anime: ${anime}.`,
        summary: esEp?.summary ?? "",
        watchLinks: JSON.stringify([...(esEp?.links ?? []), ...enEp.links]),
        image: esEp?.image ?? enEp.image ?? "",
        durationMinutes: String(enEp.minutes ?? esEp?.minutes ?? ""),
        equivalent: animeNumbers(anime).length ? JSON.stringify({ showId: "one-piece", episodes: animeNumbers(anime) }) : "",
      });
    }
    arcs.push({
      id: arcSlug,
      sagaId: null,
      title: esArc.title,
      episodes: `${first}-${n}`,
      type: coverStory ? "side_story" : "canon",
      synopsis: esArc.summary,
      image: esArc.image ?? enArc.image,
      verification: "imported",
      sourceIds: ["onepace"],
      confidence: "high",
    });
  });

  const source: SourceFileInput = {
    show: {
      id: "one-pace",
      title: "One Pace",
      originalTitle: "One Piece (montaje de fans sin relleno)",
      studio: "One Pace (sobre el anime de Toei Animation)",
      sourceMaterial: "manga de Eiichiro Oda",
    },
    dataset: {
      cutoffDate: today,
      cutoffEpisode: n,
      status: "partial",
      notes: [
        `Lista de episodios de One Pace consultada el ${today}. La numeración es la de esta app (1-${n}, en orden de visionado); en One Pace cada arco empieza en 01.`,
        "One Pace sigue publicando episodios (País de Wa y Egghead están en curso) y traducciones al español: se actualiza con `npm run update:onepace`.",
        "El botón «Ver» abre el vídeo en Pixeldrain: doblaje latino si existe; si no, japonés con subtítulos latinos; si no hay español, la versión en inglés.",
      ],
    },
    canonSources: [
      {
        id: "onepace",
        name: "One Pace",
        url: "https://onepace.net/es-419/watch",
        kind: "filler_guide",
        accessedAt: today,
        notes: "Proyecto de fans que remonta el anime siguiendo el manga, sin relleno.",
      },
    ],
    sagas: [],
    arcs,
    imports: [{ file: "data/imports/one-pace.onepace.csv", sourceId: "onepace", extendCutoff: false }],
  };
  return { source, rows };
}

