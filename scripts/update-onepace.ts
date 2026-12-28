/**
 * Descarga la lista de One Pace y regenera la serie "one-pace".
 *
 *   npm run update:onepace            # descarga, escribe y regenera si hay cambios
 *   npm run update:onepace -- --dry-run
 *
 * Escribe data/sources/one-pace/source.json y data/imports/one-pace.onepace.csv.
 * Si nada cambia (salvo la fecha de consulta), no toca ningún fichero.
 */
import { execSync } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { rowsToCsv } from "../src/import/csv";
import { buildOnePaceSource } from "../src/import/onepace";

const ROOT = resolve(import.meta.dirname, "..");
const SOURCE = join(ROOT, "data/sources/one-pace/source.json");
const CSV = join(ROOT, "data/imports/one-pace.onepace.csv");
const dryRun = process.argv.includes("--dry-run");

async function get(url: string): Promise<string> {
  const res = await fetch(url, { headers: { "User-Agent": "canon-tracker-updater/1.0" } });
  if (!res.ok) throw new Error(`HTTP ${res.status} al descargar ${url}`);
  return res.text();
}

const [es, en] = await Promise.all([get("https://onepace.net/es-419/watch"), get("https://onepace.net/en/watch")]);
const today = new Date().toISOString().slice(0, 10);
const prev = existsSync(SOURCE) ? readFileSync(SOURCE, "utf8") : "";
const prevDate: string = prev ? JSON.parse(prev).dataset.cutoffDate : today;

const render = (date: string) => {
  const { source, rows } = buildOnePaceSource(es, en, date);
  return { source: JSON.stringify(source, null, 2) + "\n", csv: rowsToCsv(rows), count: rows.length };
};
// Con la fecha anterior: si sale idéntico, no hay novedades y no se reescribe la fecha.
const same = render(prevDate);
if (prev === same.source && existsSync(CSV) && readFileSync(CSV, "utf8") === same.csv) {
  console.log(`[one-pace] Sin cambios (${same.count} episodios).`);
  process.exit(0);
}
const out = render(today);
console.log(`[one-pace] ${out.count} episodios (antes: ${prev ? JSON.parse(prev).dataset.cutoffEpisode : 0}).`);
if (dryRun) process.exit(0);
for (const [file, content] of [[SOURCE, out.source], [CSV, out.csv]] as const) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, content);
}
execSync("npx tsx scripts/import.ts one-pace", { cwd: ROOT, stdio: "inherit" });
// Para el mensaje de commit del workflow semanal.
if (process.env.UPDATE_SUMMARY_FILE) appendFileSync(process.env.UPDATE_SUMMARY_FILE, `\n- One Pace: ${out.count} episodios.\n`);
