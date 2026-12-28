/**
 * Lógica pura del importador: SourceFile (+ CSV opcional) -> ShowDataset validado.
 * La usan scripts/import.ts y los tests. No toca disco.
 */
import {
  CanonReasonCode,
  CanonStatus,
  WatchLink,
  Episode as EpisodeSchema,
  type Arc,
  type Episode,
  ShowDataset,
  Verification,
} from "../domain/schema";
import { z } from "zod";
import { SourceFile, type SourceFileInput } from "./sourceFormat";
import { expandRanges } from "./ranges";

export interface BuildIssue {
  level: "error" | "warning";
  message: string;
}

export interface CsvOverrideRow {
  number: number;
  /** Identificador estable (si no, `${showId}:${number}`). Úsalo cuando la numeración puede desplazarse. */
  id?: string;
  /** Etiqueta propia de la fuente, p. ej. "Skypiea 04" en One Pace. */
  code?: string;
  title?: string;
  titleEn?: string;
  airDate?: string;
  canonStatus?: CanonStatus;
  canonReason?: string;
  canonReasonCode?: CanonReasonCode;
  mangaChapters?: string;
  summary?: string;
  watchLinks?: WatchLink[];
  equivalent?: Episode["equivalent"];
  image?: string;
  durationMinutes?: number;
}

export interface CsvLayer {
  rows: Record<string, string>[];
  sourceId?: string;
  extendCutoff?: boolean;
}

export interface BuildOptions {
  /** Capas CSV (se aplican en orden; la última gana). */
  csvLayers?: CsvLayer[];
  /** Atajo para una sola capa (ej. CSV exportado de una guía de relleno). */
  csvRows?: Record<string, string>[];
  /** canon_sources.id a asociar a las filas de csvRows. */
  csvSourceId?: string;
  /** Si el CSV trae episodios por encima del corte, ampliar el corte. */
  extendCutoff?: boolean;
  now?: Date;
}

/** Valores aceptados en la columna de estado (incluye los de las guías de relleno). */
const STATUS_ALIASES: Record<string, [CanonStatus, CanonReasonCode?]> = {
  canon: ["canon"],
  "manga canon": ["canon", "manga_adaptation"],
  "anime canon": ["canon", "anime_canon"],
  mixed: ["mixed"],
  "mixed canon/filler": ["mixed", "anime_original_scenes"],
  mixto: ["mixed"],
  filler: ["filler"],
  relleno: ["filler"],
  non_canon: ["non_canon"],
  "no canon": ["non_canon"],
  recap: ["non_canon", "recap"],
};

export function normalizeCsvRow(r: Record<string, string>): CsvOverrideRow | null {
  const num = Number.parseInt(r.number ?? r.episode ?? r["#"] ?? "", 10);
  if (!Number.isInteger(num) || num <= 0) return null;
  const rawStatus = (r.canonStatus ?? r.type ?? r.status ?? "").toLowerCase().trim();
  const alias = rawStatus ? STATUS_ALIASES[rawStatus] : undefined;
  if (rawStatus && !alias) throw new Error(`Episodio ${num}: estado desconocido "${rawStatus}"`);
  const status = alias?.[0];
  const code = r.canonReasonCode?.trim() || alias?.[1];
  return {
    number: num,
    id: r.id || undefined,
    code: r.code || undefined,
    title: r.title || r.titleEs || undefined,
    titleEn: r.titleEn || undefined,
    airDate: r.airDate || r.airdate || undefined,
    canonStatus: status,
    canonReason: r.canonReason || undefined,
    canonReasonCode: code ? CanonReasonCode.parse(code) : undefined,
    mangaChapters: r.mangaChapters || undefined,
    summary: r.summary || undefined,
    watchLinks: r.watchLinks ? z.array(WatchLink).parse(JSON.parse(r.watchLinks)) : undefined,
    image: r.image || undefined,
    durationMinutes: r.durationMinutes ? Number(r.durationMinutes) : undefined,
    equivalent: r.equivalent ? EpisodeSchema.shape.equivalent.parse(JSON.parse(r.equivalent)) : undefined,
  };
}

const DEFAULT_REASON: Record<CanonStatus, CanonReasonCode> = {
  canon: "manga_adaptation",
  mixed: "anime_original_scenes",
  filler: "anime_original_arc",
  non_canon: "special",
};

function defaultReasonText(status: CanonStatus, arcTitle: string, source: string, code?: CanonReasonCode): string {
  if (code === "anime_canon")
    return `Escena o episodio original del anime que no adapta el ${source}, pero se considera coherente con la historia (anime canon).`;
  switch (status) {
    case "canon":
      return `Adapta el arco «${arcTitle}» del ${source}.`;
    case "mixed":
      return `Adapta material del ${source} con escenas originales añadidas por el estudio.`;
    case "filler":
      return `Contenido original del estudio (arco «${arcTitle}»); no existe en el ${source}.`;
    case "non_canon":
      return "Fuera de la continuidad principal.";
  }
}

export function buildDataset(
  input: SourceFileInput,
  opts: BuildOptions = {},
): { dataset: ShowDataset; issues: BuildIssue[] } {
  const src = SourceFile.parse(input);
  const issues: BuildIssue[] = [];
  const showId = src.show.id;
  const material = src.show.sourceMaterial ?? "material original";
  const sourceIds = new Set(src.canonSources.map((s) => s.id));
  const checkSources = (ids: string[], ctx: string) => {
    for (const id of ids)
      if (!sourceIds.has(id)) issues.push({ level: "error", message: `${ctx}: fuente desconocida "${id}"` });
  };

  // --- Arcos -------------------------------------------------------------
  const sagaIds = new Set(src.sagas.map((s) => s.id));
  const arcs: Arc[] = src.arcs.map((a, i) => {
    const nums = expandRanges(a.episodes);
    if (a.sagaId && !sagaIds.has(a.sagaId))
      issues.push({ level: "error", message: `Arco ${a.id}: saga desconocida "${a.sagaId}"` });
    checkSources(a.sourceIds, `Arco ${a.id}`);
    return {
      id: `${showId}:${a.id}`,
      showId,
      sagaId: a.sagaId,
      title: a.title,
      order: i + 1,
      startEpisode: Math.min(...nums),
      endEpisode: Math.max(...nums),
      type: a.type,
      synopsis: a.synopsis,
      verification: a.verification,
      image: a.image,
    };
  });

  // Capas CSV. El corte puede ampliarse si la capa lo permite.
  const layers: CsvLayer[] = [...(opts.csvLayers ?? [])];
  if (opts.csvRows) layers.push({ rows: opts.csvRows, sourceId: opts.csvSourceId, extendCutoff: opts.extendCutoff });
  const parsedLayers = layers.map((l) => ({
    ...l,
    parsed: l.rows.map(normalizeCsvRow).filter((r): r is CsvOverrideRow => r !== null),
  }));
  let cutoff = src.dataset.cutoffEpisode;
  for (const l of parsedLayers) {
    const max = l.parsed.reduce((m, r) => Math.max(m, r.number), 0);
    if (max <= cutoff) continue;
    if (l.extendCutoff) cutoff = max;
    else
      issues.push({
        level: "warning",
        message: `El CSV trae episodios hasta ${max} pero el corte es ${cutoff}; se ignoran (usa --extend).`,
      });
  }

  // Arcos en emisión (openEnded): se extienden hasta el corte.
  const arcEpisodes = src.arcs.map((def, i) => {
    const nums = expandRanges(def.episodes);
    if (def.openEnded) {
      const arc = arcs[i]!;
      for (let n = arc.endEpisode + 1; n <= cutoff; n++) nums.push(n);
      arc.endEpisode = Math.max(arc.endEpisode, cutoff);
    }
    return nums;
  });
  if (src.arcs.filter((a) => a.openEnded).length > 1)
    issues.push({ level: "error", message: "Solo puede haber un arco openEnded (el último en emisión)" });

  // Cobertura: cada episodio 1..cutoff debe pertenecer a exactamente un arco.
  const arcOf = new Map<number, { arc: Arc; def: (typeof src.arcs)[number] }>();
  src.arcs.forEach((def, i) => {
    for (const n of arcEpisodes[i]!) {
      const prev = arcOf.get(n);
      if (prev) issues.push({ level: "error", message: `Episodio ${n} en dos arcos: ${prev.def.id} y ${def.id}` });
      arcOf.set(n, { arc: arcs[i]!, def });
    }
  });

  // --- Episodios ----------------------------------------------------------
  const episodes: Episode[] = [];
  const byNumber = new Map<number, Episode>();
  for (let n = 1; n <= cutoff; n++) {
    const hit = arcOf.get(n);
    if (!hit) {
      issues.push({ level: "error", message: `Episodio ${n} no pertenece a ningún arco` });
    }
    const status: CanonStatus =
      hit?.def.type === "filler" ? "filler" : hit?.def.type === "side_story" ? "mixed" : "canon";
    const ep: Episode = {
      id: `${showId}:${n}`,
      showId,
      arcId: hit?.arc.id ?? null,
      kind: "episode",
      number: n,
      title: null,
      titleEn: null,
      airDate: null,
      canonStatus: status,
      canonReasonCode: hit?.def.type === "side_story" ? "cover_story" : DEFAULT_REASON[status],
      canonReason:
        hit?.def.type === "side_story"
          ? `Adapta una minihistoria de portada del ${material}, ampliada con material original.`
          : defaultReasonText(status, hit?.arc.title ?? "sin arco", material),
      summary: null,
      mangaChapters: null,
      sourceIds: hit?.def.sourceIds ?? [],
      verification: hit?.def.verification ?? "pending",
      confidence: hit?.def.confidence ?? "low",
      watchLinks: [],
      equivalent: null,
      image: null,
      durationMinutes: null,
    };
    episodes.push(ep);
    byNumber.set(n, ep);
  }

  for (const o of src.overrides) {
    checkSources(o.sourceIds, `Override ${o.episodes}`);
    for (const n of expandRanges(o.episodes)) {
      const ep = byNumber.get(n);
      if (!ep) {
        issues.push({ level: "warning", message: `Override para episodio ${n} fuera del corte (${cutoff})` });
        continue;
      }
      Object.assign(ep, {
        canonStatus: o.canonStatus,
        canonReasonCode: o.canonReasonCode,
        canonReason: o.canonReason,
        sourceIds: o.sourceIds.length ? o.sourceIds : ep.sourceIds,
        verification: o.verification,
        confidence: o.confidence,
      });
    }
  }

  // --- CSV (máxima prioridad: viene de una fuente externa) ----------------
  const arcTitleOf = (ep: Episode) => arcs.find((a) => a.id === ep.arcId)?.title ?? "sin arco";
  for (const layer of parsedLayers) {
    if (layer.sourceId) checkSources([layer.sourceId], "CSV");
    for (const r of layer.parsed) {
      const ep = byNumber.get(r.number);
      if (!ep) continue;
      if (r.id) ep.id = r.id;
      if (r.code) ep.code = r.code;
      if (r.title) ep.title = r.title;
      if (r.titleEn) ep.titleEn = r.titleEn;
      if (r.airDate) ep.airDate = r.airDate;
      if (r.mangaChapters) ep.mangaChapters = r.mangaChapters;
      if (r.summary) ep.summary = r.summary;
      if (r.watchLinks) ep.watchLinks = r.watchLinks;
      if (r.equivalent) ep.equivalent = r.equivalent;
      if (r.image) ep.image = z.string().url().parse(r.image);
      if (r.durationMinutes) ep.durationMinutes = z.number().int().positive().parse(r.durationMinutes);
      if (!r.canonStatus) continue;
      if (r.canonStatus !== ep.canonStatus && ep.verification === "verified") {
        issues.push({
          level: "warning",
          message: `Episodio ${r.number}: el CSV cambia ${ep.canonStatus} -> ${r.canonStatus} sobre un dato verificado`,
        });
      }
      // Se conserva el motivo (más detallado) del seed si la fuente confirma el mismo estado y no
      // contradice el código. En canon, un código distinto (p. ej. anime_canon) sí cambia el motivo.
      const rc = r.canonReasonCode;
      const keep = r.canonStatus === ep.canonStatus && (!rc || rc === ep.canonReasonCode || ep.canonStatus !== "canon");
      const code = keep ? ep.canonReasonCode : (rc ?? DEFAULT_REASON[r.canonStatus]);
      ep.canonReason = r.canonReason ?? (keep ? ep.canonReason : defaultReasonText(r.canonStatus, arcTitleOf(ep), material, code));
      ep.canonStatus = r.canonStatus;
      ep.canonReasonCode = code;
      ep.verification = "imported";
      ep.confidence = "high";
      if (layer.sourceId) ep.sourceIds = [layer.sourceId];
    }
  }

  // --- Extras ---------------------------------------------------------------
  for (const x of src.extras) {
    checkSources(x.sourceIds, `Extra ${x.code}`);
    episodes.push({
      id: `${showId}:special:${x.code}`,
      showId,
      arcId: null,
      kind: x.kind,
      number: null,
      code: x.code,
      title: x.title,
      titleEn: null,
      airDate: x.airDate,
      canonStatus: x.canonStatus,
      canonReasonCode: x.canonReasonCode,
      canonReason: x.canonReason,
      summary: null,
      mangaChapters: null,
      sourceIds: x.sourceIds,
      verification: x.verification,
      confidence: x.confidence,
      watchLinks: [],
      equivalent: null,
      image: null,
      durationMinutes: null,
    });
  }

  const seen = new Set<string>();
  for (const e of episodes) {
    if (seen.has(e.id)) issues.push({ level: "error", message: `Identificador repetido: ${e.id}` });
    seen.add(e.id);
  }

  const dataset = ShowDataset.parse({
    show: {
      ...src.show,
      dataset: {
        ...src.dataset,
        cutoffEpisode: cutoff,
        generatedAt: (opts.now ?? new Date()).toISOString(),
      },
    },
    sagas: src.sagas,
    arcs,
    episodes,
    canonSources: src.canonSources.map((s) => ({ ...s, showId })),
  });
  return { dataset, issues };
}

/** Resumen por estado para informes del importador. */
export function summarize(ds: ShowDataset) {
  const eps = ds.episodes.filter((e) => e.kind === "episode");
  const count = (pred: (e: (typeof eps)[number]) => boolean) => eps.filter(pred).length;
  return {
    episodes: eps.length,
    canon: count((e) => e.canonStatus === "canon"),
    mixed: count((e) => e.canonStatus === "mixed"),
    filler: count((e) => e.canonStatus === "filler"),
    nonCanon: count((e) => e.canonStatus === "non_canon"),
    verified: count((e) => e.verification === "verified" || e.verification === "imported"),
    pending: count((e) => e.verification === "pending"),
    withTitle: count((e) => e.title !== null),
    withTitleEn: count((e) => e.titleEn !== null),
    extras: ds.episodes.length - eps.length,
    verificationValues: Verification.options,
  };
}
