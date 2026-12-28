import { describe, expect, it } from "vitest";
import type { Episode } from "../src/domain/schema";
import { equivalenceOf } from "../src/logic/equivalence";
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
