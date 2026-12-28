import { describe, expect, it } from "vitest";
import type { WatchLink } from "../src/domain/schema";
import { bestWatchLink } from "../src/logic/watch";

const l = (lang: string, type: "sub" | "dub", res: number): WatchLink => ({ lang, type, res, url: `https://x.test/${lang}-${type}-${res}` });

describe("bestWatchLink", () => {
  it("prefiere el doblaje latino en la mayor resolución", () => {
    const best = bestWatchLink([l("es-419", "sub", 1080), l("es-419", "dub", 480), l("es-419", "dub", 720), l("en", "dub", 1080)]);
    expect(best?.link).toEqual(l("es-419", "dub", 720));
    expect(best?.label).toBe("Doblaje latino · 720p");
    expect(best?.spanish).toBe(true);
  });
  it("sin doblaje latino usa japonés con subtítulos latinos", () => {
    expect(bestWatchLink([l("en", "sub", 1080), l("es-419", "sub", 480), l("es-419", "sub", 1080)])?.link).toEqual(l("es-419", "sub", 1080));
  });
  it("sin español ofrece el inglés y lo marca", () => {
    const best = bestWatchLink([l("en", "dub", 1080), l("en", "sub", 720)]);
    expect(best?.link).toEqual(l("en", "sub", 720));
    expect(best?.spanish).toBe(false);
  });
  it("sin enlaces devuelve null", () => expect(bestWatchLink([])).toBeNull());
});
