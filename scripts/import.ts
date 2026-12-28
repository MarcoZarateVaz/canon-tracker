/**
 * Importador / actualizador de datasets.
 *
 *   npm run import                       # reconstruye todas las series desde data/sources
 *   npm run import -- one-piece          # solo una serie
 *   npm run import -- one-piece --csv ruta.csv --source animefillerlist [--extend] [--accessed 2026-12-19]
 *
 * El CSV (ver data/import-templates/episodes.template.csv) admite columnas:
 *   number, title, airDate, canonStatus (canon|mixed|filler|non_canon|"Manga Canon"|"Mixed Canon/Filler"|...),
 *   canonReasonCode, canonReason, mangaChapters, summary
 * Las filas con canonStatus se marcan como verification="imported" con la fuente indicada.
 * Con --accessed se actualiza accessedAt de esa fuente en el JSON generado.
 *
 * Además, los CSV listados en "imports" de cada source.json se aplican siempre (datos versionados).
 *
 * Escribe src/data/generated/<show>.json y src/data/generated/index.json.
 * Sale con código 1 si hay errores de validación (episodios sin arco, solapes, fuentes desconocidas).
 */
import { readFileSync, readdirSync, writeFileSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { buildDataset, summarize } from "../src/import/build";
import { parseCsv } from "../src/import/csv";
import { compactRanges } from "../src/import/ranges";

const ROOT = resolve(import.meta.dirname, "..");
const SOURCES = join(ROOT, "data/sources");
const OUT = join(ROOT, "src/data/generated");

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}
const flag = (name: string) => process.argv.includes(`--${name}`);
const positional = process.argv.slice(2).filter((a, i, all) => !a.startsWith("--") && !all[i - 1]?.startsWith("--csv") && !all[i - 1]?.startsWith("--source") && !all[i - 1]?.startsWith("--accessed"));

const only = positional[0];
const csvPath = arg("csv");
if (csvPath && !only) {
  console.error("Con --csv indica la serie: npm run import -- <show> --csv archivo.csv");
  process.exit(1);
}

const shows = readdirSync(SOURCES).filter((d) => existsSync(join(SOURCES, d, "source.json")));
let failed = false;

for (const id of shows) {
  if (only && id !== only) continue;
  const source = JSON.parse(readFileSync(join(SOURCES, id, "source.json"), "utf8"));
  const csvRows = csvPath && id === only ? parseCsv(readFileSync(resolve(csvPath), "utf8")) : undefined;
  const csvSourceId = arg("source");
  const accessed = arg("accessed");
  if (accessed && csvSourceId) {
    for (const s of source.canonSources) if (s.id === csvSourceId) s.accessedAt = accessed;
  }

  // Capas declaradas en source.json (datos verificados que se versionan en data/imports).
  const csvLayers = (source.imports ?? []).map((imp: { file: string; sourceId: string; extendCutoff?: boolean }) => ({
    rows: parseCsv(readFileSync(join(ROOT, imp.file), "utf8")),
    sourceId: imp.sourceId,
    extendCutoff: imp.extendCutoff ?? true,
  }));
  const { dataset, issues } = buildDataset(source, { csvLayers, csvRows, csvSourceId, extendCutoff: flag("extend") });
  for (const i of issues) console[i.level === "error" ? "error" : "warn"](`[${id}] ${i.level}: ${i.message}`);
  if (issues.some((i) => i.level === "error")) {
    failed = true;
    continue;
  }

  writeFileSync(join(OUT, `${id}.json`), JSON.stringify(dataset) + "\n");
  const s = summarize(dataset);
  const filler = dataset.episodes.filter((e) => e.kind === "episode" && e.canonStatus === "filler");
  console.log(
    `[${id}] ${s.episodes} episodios (canon ${s.canon}, mixtos ${s.mixed}, relleno ${s.filler}, no canon ${s.nonCanon}) · ` +
      `${s.extras} extras · verificados/importados ${s.verified} · pendientes ${s.pending} · con título ${s.withTitle}`,
  );
  if (filler.length) console.log(`[${id}] relleno: ${compactRanges(filler.map((e) => e.number!))}`);
}

// Índice de series disponibles (lo que la app carga en el selector).
const index = readdirSync(OUT)
  .filter((f) => f.endsWith(".json") && f !== "index.json")
  .map((f) => {
    const ds = JSON.parse(readFileSync(join(OUT, f), "utf8"));
    // Serie cuyo progreso se sincroniza con esta (One Pace -> one-piece), para cargarla junto a ella.
    const linkedTo = ds.episodes.find((e: { equivalent?: { showId: string } | null }) => e.equivalent)?.equivalent.showId;
    return { id: ds.show.id, title: ds.show.title, status: ds.show.dataset.status, episodes: ds.show.dataset.cutoffEpisode, ...(linkedTo && { linkedTo }) };
  })
  .sort((a, b) => (a.id === "one-piece" ? -1 : b.id === "one-piece" ? 1 : a.title.localeCompare(b.title)));
writeFileSync(join(OUT, "index.json"), JSON.stringify(index, null, 2) + "\n");

if (failed) process.exit(1);
