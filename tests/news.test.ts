import { describe, expect, it } from "vitest";
import type { Episode, WatchLink } from "../src/domain/schema";
import { newsSince, snapshotOf } from "../src/logic/news";

const link = (lang: string): WatchLink => ({ lang, type: "sub", res: 1080, url: "https://x.test/" });
const ep = (id: string, langs: string[]) => ({ id, watchLinks: langs.map(link) }) as Episode;

describe("newsSince", () => {
  it("detecta episodios nuevos y los que ya tienen español", () => {
    const before = snapshotOf([ep("a", ["es-419"]), ep("b", ["en"])]);
    const now = [ep("a", ["es-419"]), ep("b", ["en", "es-419"]), ep("c", ["en"])];
    const n = newsSince(before, now);
    expect(n.added.map((e) => e.id)).toEqual(["c"]);
    expect(n.nowSpanish.map((e) => e.id)).toEqual(["b"]);
  });
});
