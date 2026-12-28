import { describe, expect, it } from "vitest";
import type { Episode } from "../src/domain/schema";
import { coverageGap, equivalenceOf } from "../src/logic/equivalence";
import { animeNumbers } from "../src/import/onepace";

const pace = (slug: string, episodes: number[]) => ({ id: `one-pace:${slug}`, equivalent: { showId: "one-piece", episodes } }) as Episode;
// Como en One Pace: el 160 del anime está repartido entre Skypiea 05 y 06.
const eps = [pace("skypiea-04", [157, 158]), pace("skypiea-05", [159, 160]), pace("skypiea-06", [160, 161, 162, 163])];

describe("equivalenceOf", () => {
  it("encuentra los episodios de One Pace que usan un episodio del anime", () => {
    const ep = (number: number) => ({ showId: "one-piece", number }) as Episode;
    expect(equivalenceOf(ep(160), eps).map((e) => e.id)).toEqual(["one-pace:skypiea-05", "one-pace:skypiea-06"]);
    expect(equivalenceOf(ep(158), eps).map((e) => e.id)).toEqual(["one-pace:skypiea-04"]);
    expect(equivalenceOf(ep(200), eps)).toEqual([]);
    expect(equivalenceOf(ep(160), null)).toEqual([]);
  });
});

describe("animeNumbers", () => {
  it("lee los rangos de One Pace e ignora los especiales", () => {
    expect(animeNumbers("45 y 48-50")).toEqual([45, 48, 49, 50]);
    expect(animeNumbers("212, 215, 217–218")).toEqual([212, 215, 217, 218]);
    expect(animeNumbers("496-497 y Episode of Sabo")).toEqual([496, 497]);
    expect(animeNumbers("Episode of East Blue")).toEqual([]);
  });
});

describe("coverageGap", () => {
  const orig = (number: number, canonStatus = "canon") => ({ id: `one-piece:${number}`, kind: "episode", number, canonStatus }) as Episode;
  // Anime 1-30: One Pace cubre 1-10 (con una escena recortada en el 5) y 21-25, y se salta el relleno 11-12.
  const original = Array.from({ length: 30 }, (_, i) => orig(i + 1, i + 1 === 11 || i + 1 === 12 ? "filler" : "canon"));
  const r = (number: number, episodes: number[]) => ({ id: `one-pace:${number}`, number, equivalent: { showId: "one-piece", episodes } }) as Episode;
  const remix = [r(1, [1, 2, 3, 4]), r(2, [6, 7, 8, 9, 10]), r(3, [8, 9, 10]), r(4, [21, 22, 23, 24, 25])];

  it("avisa en el último episodio antes de un salto y no cuenta el relleno", () => {
    expect(coverageGap(remix[2]!, remix, original)).toEqual({ missing: [13, 14, 15, 16, 17, 18, 19, 20], untilEnd: false });
  });
  it("no avisa en un episodio al que aún le sigue otro del mismo tramo ni por recortes pequeños", () => {
    expect(coverageGap(remix[1]!, remix, original)).toBeNull(); // el siguiente (3) repite 8-10
    expect(coverageGap(remix[0]!, remix, original)).toBeNull(); // solo falta el 5
  });
  it("avisa al final de lo publicado", () => {
    expect(coverageGap(remix[3]!, remix, original)).toEqual({ missing: [26, 27, 28, 29, 30], untilEnd: true });
  });
});
