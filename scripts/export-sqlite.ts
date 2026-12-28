/**
 * Vuelca los datasets generados a SQLite usando db/schema.sql.
 *   npm run export:sqlite            -> data/canon-tracker.sqlite
 * Requiere Node >= 22.13 (módulo nativo node:sqlite, sin dependencias nativas).
 */
import { readFileSync, readdirSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { ShowDataset } from "../src/domain/schema";

const ROOT = resolve(import.meta.dirname, "..");
const GEN = join(ROOT, "src/data/generated");
const out = process.argv[2] ?? join(ROOT, "data/canon-tracker.sqlite");
rmSync(out, { force: true });

const db = new DatabaseSync(out);
db.exec(readFileSync(join(ROOT, "db/schema.sql"), "utf8"));

const insShow = db.prepare("INSERT INTO shows VALUES (?,?,?,?,?,?,?,?,?)");
const insSrc = db.prepare("INSERT INTO canon_sources VALUES (?,?,?,?,?,?,?)");
const insArc = db.prepare("INSERT INTO arcs VALUES (?,?,?,?,?,?,?,?,?,?,?,?)");
const insEp = db.prepare("INSERT INTO episodes VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)");

db.exec("BEGIN");
for (const f of readdirSync(GEN).filter((f) => f.endsWith(".json") && f !== "index.json")) {
  const ds = JSON.parse(readFileSync(join(GEN, f), "utf8")) as ShowDataset;
  const { show } = ds;
  insShow.run(show.id, show.title, show.originalTitle ?? null, show.studio ?? null, show.sourceMaterial ?? null,
    show.dataset.cutoffDate, show.dataset.cutoffEpisode, show.dataset.status, JSON.stringify(show.dataset.notes));
  for (const s of ds.canonSources)
    insSrc.run(`${show.id}:${s.id}`, show.id, s.name, s.url, s.kind, s.accessedAt, s.notes ?? null);
  const sagaTitle = new Map(ds.sagas.map((s) => [s.id, s.title]));
  for (const a of ds.arcs)
    insArc.run(a.id, a.showId, a.sagaId, a.sagaId ? sagaTitle.get(a.sagaId) ?? null : null, a.title, a.order,
      a.startEpisode, a.endEpisode, a.type, a.synopsis, a.verification, a.image ?? null);
  for (const e of ds.episodes)
    insEp.run(e.id, e.showId, e.arcId, e.kind, e.number, e.code ?? null, e.title, e.airDate, e.canonStatus,
      e.canonReasonCode, e.canonReason, e.summary, e.mangaChapters,
      JSON.stringify(e.sourceIds.map((id) => `${show.id}:${id}`)), e.verification, e.confidence,
      JSON.stringify(e.watchLinks ?? []), e.equivalent ? JSON.stringify(e.equivalent) : null, e.image ?? null);
  console.log(`${show.id}: ${ds.episodes.length} filas`);
}
db.exec("COMMIT");
db.close();
console.log(`SQLite escrito en ${out}`);
