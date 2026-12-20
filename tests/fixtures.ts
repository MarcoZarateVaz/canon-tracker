import { buildDataset } from "../src/import/build";
import type { SourceFileInput } from "../src/import/sourceFormat";
import type { ProgressMap } from "../src/domain/schema";

/** Serie ficticia (no es One Piece): demuestra que la lógica es agnóstica. */
export const sampleSource: SourceFileInput = {
  show: { id: "test-show", title: "Serie de prueba", sourceMaterial: "manga de prueba" },
  dataset: { cutoffDate: "2026-01-01", cutoffEpisode: 12, status: "partial", notes: [] },
  canonSources: [{ id: "src", name: "Fuente de prueba", url: null, kind: "user_import", accessedAt: null }],
  sagas: [{ id: "s1", title: "Saga 1" }],
  arcs: [
    { id: "a1", sagaId: "s1", title: "Arco A", episodes: "1-4", type: "canon", verification: "sample" },
    { id: "a2", sagaId: "s1", title: "Relleno B", episodes: "5-6", type: "filler", verification: "sample" },
    { id: "a3", sagaId: "s1", title: "Arco C", episodes: "7-12", type: "canon", verification: "sample" },
  ],
  overrides: [
    { episodes: "3", canonStatus: "mixed", canonReasonCode: "anime_original_scenes", canonReason: "Escenas añadidas.", verification: "sample", confidence: "high" },
    { episodes: "9", canonStatus: "filler", canonReasonCode: "recap", canonReason: "Recopilatorio.", verification: "sample", confidence: "high" },
  ],
  extras: [
    { code: "M1", kind: "movie", title: "Película", canonStatus: "non_canon", canonReasonCode: "movie", canonReason: "Película.", verification: "sample", confidence: "high" },
  ],
};

export const { dataset: sample } = buildDataset(sampleSource, { now: new Date("2026-01-01") });
export const id = (n: number) => `test-show:${n}`;

export function watched(...nums: number[]): ProgressMap {
  return Object.fromEntries(nums.map((n) => [id(n), { episodeId: id(n), status: "watched" as const, updatedAt: "2026-01-01" }]));
}
