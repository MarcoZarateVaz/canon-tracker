import { describe, expect, it } from "vitest";
import type { Episode, ProgressMap } from "../src/domain/schema";
import { affectedNumbers, syncEquivalent } from "../src/logic/sync";
import { animeNumbers } from "../src/import/onepace";

const now = new Date("2026-12-28T00:00:00.000Z");
const pace = (slug: string, episodes: number[]) => ({ id: `one-pace:${slug}`, equivalent: { showId: "one-piece", episodes } }) as Episode;
// Como en One Pace: Skypiea 04 = 157-158, 05 = 159-160, 06 = 160-163 (el 160 se reparte entre dos).
const eps = [pace("skypiea-04", [157, 158]), pace("skypiea-05", [159, 160]), pace("skypiea-06", [160, 161, 162, 163])];
const mark = (...ids: string[]): ProgressMap =>
  Object.fromEntries(ids.map((s) => [`one-pace:${s}`, { episodeId: `one-pace:${s}`, status: "watched" as const, updatedAt: now.toISOString() }]));
const statuses = (p: ProgressMap) => Object.fromEntries(Object.values(p).map((e) => [e.episodeId, e.status]));

describe("syncEquivalent", () => {
  it("marca vistos los episodios del anime que cubre y deja a medias los compartidos", () => {
    const r = syncEquivalent(eps, mark("skypiea-04", "skypiea-05"), {}, { now })!;
    expect(r.showId).toBe("one-piece");
    expect(statuses(r.progress)).toEqual({
      "one-piece:157": "watched",
      "one-piece:158": "watched",
      "one-piece:159": "watched",
      "one-piece:160": "in_progress", // falta Skypiea 06, que también usa el 160
    });
  });

  it("al desmarcar en One Pace, se desmarca lo afectado en One Piece", () => {
    const before = mark("skypiea-04", "skypiea-05");
    const after = mark("skypiea-04");
    const synced = syncEquivalent(eps, before, {}, { now })!.progress;
    const r = syncEquivalent(eps, after, synced, { numbers: affectedNumbers(eps, before, after), now })!;
    expect(statuses(r.progress)).toEqual({ "one-piece:157": "watched", "one-piece:158": "watched" });
  });

  it("la sincronización inicial no baja lo marcado a mano en One Piece", () => {
    const manual: ProgressMap = { "one-piece:163": { episodeId: "one-piece:163", status: "watched", updatedAt: now.toISOString() } };
    const r = syncEquivalent(eps, mark("skypiea-04"), manual, { onlyUpgrade: true, now })!;
    expect(statuses(r.progress)).toEqual({ "one-piece:157": "watched", "one-piece:158": "watched", "one-piece:163": "watched" });
  });

  it("sin equivalencias no hace nada", () => expect(syncEquivalent([{ id: "x" } as Episode], {}, {})).toBeNull());
});

describe("animeNumbers", () => {
  it("lee los rangos de One Pace e ignora los especiales", () => {
    expect(animeNumbers("45 y 48-50")).toEqual([45, 48, 49, 50]);
    expect(animeNumbers("212, 215, 217–218")).toEqual([212, 215, 217, 218]);
    expect(animeNumbers("496-497 y Episode of Sabo")).toEqual([496, 497]);
    expect(animeNumbers("Episode of East Blue")).toEqual([]);
  });
});
