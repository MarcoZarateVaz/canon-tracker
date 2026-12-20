/**
 * Actualiza una serie con los episodios más recientes de Anime Filler List.
 *
 *   npm run update                 # One Piece
 *   npm run update -- one-piece
 *   npm run update -- one-piece --dry-run      # solo informa, no escribe nada
 *   npm run update -- one-piece --all-titles   # vuelve a descargar TODOS los títulos en español
 *   npm run update -- one-piece --skip-titles  # no consulta Wikipedia
 *
 * Pasos:
 *  1. Anime Filler List: clasificación, título en inglés y fecha -> data/imports/<serie>.animefillerlist.<fecha>.csv
 *  2. Wikipedia en español: títulos en español (por defecto solo las 2 últimas temporadas) -> data/imports/<serie>.eswiki.csv
 *  3. Actualiza source.json (imports, fechas de consulta, corte), regenera el dataset
 *     y muestra episodios nuevos y cambios de clasificación.
 */
import { execSync } from "node:child_process";
import { appendFileSync, existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseAnimeFillerList, toCsv, validateAflRows } from "../src/import/animefillerlist";
import { isCopyOfEnglish, parseEsWikiEpisodesDetailed, parseSeasonLinks } from "../src/import/eswiki";
import { parseCsv } from "../src/import/csv";
import { compactRanges } from "../src/import/ranges";
import type { Episode, ShowDataset } from "../src/domain/schema";

const ROOT = resolve(import.meta.dirname, "..");
const showId = process.argv.slice(2).find((a) => !a.startsWith("--")) ?? "one-piece";
const dryRun = process.argv.includes("--dry-run");
const SOURCE_ID = "animefillerlist";
const ES_SOURCE_ID = "wikipedia-es";
const allTitles = process.argv.includes("--all-titles");
const skipTitles = process.argv.includes("--skip-titles");
const UA = "canon-tracker-updater/1.0 (episode list import)";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** GET con reintentos ante 429/5xx (Wikimedia limita mucho a clientes automáticos). */
async function getText(url: string): Promise<string> {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, { headers: { "User-Agent": UA } });
    if (res.ok) return res.text();
    if ((res.status === 429 || res.status >= 500) && attempt < 4) {
      const wait = 15_000 * attempt;
      console.warn(`  HTTP ${res.status}; reintento en ${wait / 1000}s…`);
      await sleep(wait);
      continue;
    }
    throw new Error(`HTTP ${res.status} al descargar ${url}`);
  }
}

/**
 * Descarga títulos en español y los fusiona con el CSV existente.
 * No escribe nada: devuelve el contenido nuevo para que el llamador decida si hay cambios.
 */
async function fetchSpanishTitles(
  src: any,
  maxEpisode: number,
  titleEnOf: Map<number, string>,
): Promise<{ file: string; content: string; count: number } | null> {
  const es = src.canonSources.find((x: { id: string }) => x.id === ES_SOURCE_ID);
  if (!es?.url) return null;
  const file = `data/imports/${showId}.eswiki.csv`;
  const existing = existsSync(join(ROOT, file)) ? parseCsv(readFileSync(join(ROOT, file), "utf8")) : [];
  // Con --all-titles se reconstruye desde cero (descarta títulos antiguos posiblemente erróneos).
  const titles = new Map<number, string>(allTitles ? [] : existing.map((r) => [Number(r.number), r.title ?? ""]));
  let skipped = 0;

  console.log(`Títulos en español: ${es.url}`);
  const seasons = parseSeasonLinks(await getText(`${es.url}?action=raw`));
  if (!seasons.length) throw new Error("No se encontraron anexos de temporada en la página principal");
  const toFetch = allTitles || titles.size === 0 ? seasons : seasons.slice(-2);
  for (const page of toFetch) {
    await sleep(3000);
    const url = `https://es.wikipedia.org/wiki/${encodeURIComponent(page.replace(/ /g, "_"))}?action=raw`;
    const { rows, skippedEnglish } = parseEsWikiEpisodesDetailed(await getText(url));
    let kept = 0;
    for (const r of rows) {
      if (r.number > maxEpisode) continue; // episodios anunciados pero aún no emitidos
      if (isCopyOfEnglish(r.title, titleEnOf.get(r.number))) { skipped++; continue; } // copiado del inglés
      titles.set(r.number, r.title);
      kept++;
    }
    skipped += skippedEnglish.length;
    console.log(`  ${page}: ${kept} títulos en español${skippedEnglish.length ? `, ${skippedEnglish.length} sin traducir (descartados)` : ""}`);
  }
  const sorted = [...titles.entries()].filter(([, t]) => t).sort((a, b) => a[0] - b[0]);
  const esc = (v: string) => (/[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  if (skipped) console.log(`  ${skipped} títulos descartados por estar en inglés: se mostrará el título en inglés.`);
  const content = ["number,title", ...sorted.map(([n, t]) => `${n},${esc(t)}`)].join("\n") + "\n";
  return { file, content, count: sorted.length };
}

const readIfExists = (rel: string | undefined) => (rel && existsSync(join(ROOT, rel)) ? readFileSync(join(ROOT, rel), "utf8") : null);

const sourcePath = join(ROOT, "data/sources", showId, "source.json");
const genPath = join(ROOT, "src/data/generated", `${showId}.json`);
if (!existsSync(sourcePath)) throw new Error(`No existe ${sourcePath}`);
const source = JSON.parse(readFileSync(sourcePath, "utf8"));
const afl = source.canonSources.find((s: { id: string }) => s.id === SOURCE_ID);
if (!afl?.url) throw new Error(`${showId}: falta la fuente "${SOURCE_ID}" con url en canonSources`);

const before: ShowDataset | null = existsSync(genPath) ? JSON.parse(readFileSync(genPath, "utf8")) : null;
const prevEpisodes = before?.episodes.filter((e) => e.kind === "episode") ?? [];

console.log(`Descargando ${afl.url} …`);
const rows = parseAnimeFillerList(await getText(afl.url));
const errors = validateAflRows(rows, prevEpisodes.length);
if (errors.length) {
  console.error("La descarga no pasa las comprobaciones; no se ha modificado nada:\n- " + errors.join("\n- "));
  process.exit(1);
}
const last = rows.at(-1)!;
console.log(`OK: ${rows.length} episodios (último: ${last.number}, emitido el ${last.airDate}).`);

const today = new Date().toISOString().slice(0, 10);
const csvRel = `data/imports/${showId}.animefillerlist.${today}.csv`;
if (dryRun) {
  const nuevos = rows.filter((r) => r.number > prevEpisodes.length).map((r) => r.number);
  console.log(nuevos.length ? `Episodios nuevos: ${compactRanges(nuevos)}` : "No hay episodios nuevos.");
  process.exit(0);
}

// 1. ¿Ha cambiado algo en las fuentes? Si no, no se toca ningún archivo (evita commits vacíos en CI).
const imports: { file: string; sourceId: string; extendCutoff?: boolean }[] = source.imports ?? [];
const aflCsv = toCsv(rows);
const aflChanged = aflCsv !== readIfExists(imports.find((i) => i.sourceId === SOURCE_ID)?.file);

let esResult: Awaited<ReturnType<typeof fetchSpanishTitles>> = null;
if (!skipTitles) {
  try {
    esResult = await fetchSpanishTitles(source, last.number, new Map(rows.map((r) => [r.number, r.titleEn])));
    if (esResult) console.log(`Títulos en español: ${esResult.count} de ${rows.length} episodios.`);
  } catch (e) {
    console.warn(`No se pudieron actualizar los títulos en español (${(e as Error).message}). Se seguirá mostrando el inglés.`);
  }
}
const esChanged = !!esResult && esResult.content !== readIfExists(esResult.file);

if (!aflChanged && !esChanged) {
  console.log("\nSin cambios en las fuentes: no se ha modificado nada.");
  if (process.env.UPDATE_SUMMARY_FILE) writeFileSync(process.env.UPDATE_SUMMARY_FILE, "Sin cambios.\n");
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## Actualización de ${showId}\n\nSin cambios.\n`);
  process.exit(0);
}

// 2. Escribir solo lo que ha cambiado. El CSV de animefillerlist va primero; los títulos en español encima.
if (aflChanged) {
  writeFileSync(join(ROOT, csvRel), aflCsv);
  for (const old of imports.filter((i) => i.sourceId === SOURCE_ID && i.file !== csvRel)) rmSync(join(ROOT, old.file), { force: true });
  source.imports = [{ file: csvRel, sourceId: SOURCE_ID, extendCutoff: true }, ...imports.filter((i) => i.sourceId !== SOURCE_ID)];
  afl.accessedAt = today;
  source.dataset.cutoffEpisode = last.number;
  source.dataset.cutoffDate = last.airDate;
}
if (esChanged && esResult) {
  writeFileSync(join(ROOT, esResult.file), esResult.content);
  const es = source.canonSources.find((x: { id: string }) => x.id === ES_SOURCE_ID);
  es.accessedAt = today;
  if (!source.imports.some((i: { file: string }) => i.file === esResult!.file))
    source.imports = [...source.imports, { file: esResult.file, sourceId: ES_SOURCE_ID, extendCutoff: false }];
}
writeFileSync(sourcePath, JSON.stringify(source, null, 2) + "\n");

// 3. Regenerar (falla si algún episodio nuevo no cae en ningún arco).
try {
  execSync(`npx tsx scripts/import.ts ${showId}`, { cwd: ROOT, stdio: "inherit" });
} catch {
  console.error(
    "\nEl importador ha fallado. Lo más habitual: hay episodios nuevos después del último arco.\n" +
      `Edita ${sourcePath}: marca el arco en emisión con "openEnded": true o añade el arco nuevo, y ejecuta npm run import.`,
  );
  process.exit(1);
}

// 4. Informe de cambios.
const after: ShowDataset = JSON.parse(readFileSync(genPath, "utf8"));
const prev = new Map(prevEpisodes.map((e) => [e.number, e]));
const added: Episode[] = [];
const changed: string[] = [];
for (const e of after.episodes.filter((x) => x.kind === "episode")) {
  const p = prev.get(e.number);
  if (!p) added.push(e);
  else if (p.canonStatus !== e.canonStatus) changed.push(`  ep. ${e.number}: ${p.canonStatus} -> ${e.canonStatus}`);
}
console.log("\n== Resumen ==");
console.log(added.length ? `Nuevos: ${compactRanges(added.map((e) => e.number!))}` : "Sin episodios nuevos.");
for (const st of ["canon", "mixed", "filler"] as const) {
  const n = added.filter((e) => e.canonStatus === st).map((e) => e.number!);
  if (n.length) console.log(`  ${st}: ${compactRanges(n)}`);
}
const sinEs = added.filter((e) => !e.title).length;
if (sinEs) console.log(`  ${sinEs} episodios nuevos sin título en español (se muestra el inglés hasta que se importe).`);
console.log(changed.length ? `Reclasificados:\n${changed.join("\n")}` : "Sin cambios de clasificación en episodios existentes.");
// Resumen en markdown para CI (UPDATE_SUMMARY_FILE: mensaje de commit; GITHUB_STEP_SUMMARY: panel de Actions).
const md = [
  added.length ? `Nuevos: ${compactRanges(added.map((e) => e.number!))} (último: ${last.number}, ${last.airDate})` : "Sin episodios nuevos.",
  ...(["canon", "mixed", "filler"] as const).flatMap((st) => {
    const n = added.filter((e) => e.canonStatus === st).map((e) => e.number!);
    return n.length ? [`- ${st}: ${compactRanges(n)}`] : [];
  }),
  ...(sinEs ? [`- ${sinEs} sin título en español todavía`] : []),
  changed.length ? `Reclasificados:\n${changed.map((c) => `- ${c.trim()}`).join("\n")}` : "Sin reclasificaciones.",
].join("\n");
if (process.env.UPDATE_SUMMARY_FILE) writeFileSync(process.env.UPDATE_SUMMARY_FILE, md + "\n");
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## Actualización de ${showId}\n\n${md}\n`);

console.log("\nSiguiente paso: npm test && git add -A && git commit -m \"Actualizar episodios\" && git push");
