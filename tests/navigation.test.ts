import { neighborEpisode, positionInArc, upcomingEpisodes } from "../src/logic/navigation";
import { sample, watched } from "./fixtures";

const num = (e: { number: number | null } | null) => e?.number ?? null;

describe("navegación del inicio", () => {
  it("anterior y siguiente en orden", () => {
    expect(num(neighborEpisode(sample.episodes, 4, 1, { skipFiller: false }))).toBe(5);
    expect(num(neighborEpisode(sample.episodes, 4, -1, { skipFiller: false }))).toBe(3);
  });
  it("con 'Saltar relleno' se salta 5-6 y el 9", () => {
    expect(num(neighborEpisode(sample.episodes, 4, 1, { skipFiller: true }))).toBe(7);
    expect(num(neighborEpisode(sample.episodes, 7, -1, { skipFiller: true }))).toBe(4);
    expect(num(neighborEpisode(sample.episodes, 8, 1, { skipFiller: true }))).toBe(10);
  });
  it("null en los extremos", () => {
    expect(neighborEpisode(sample.episodes, 1, -1, { skipFiller: false })).toBeNull();
    expect(neighborEpisode(sample.episodes, 12, 1, { skipFiller: false })).toBeNull();
  });
  it("a continuación: pendientes tras el actual, sin vistos ni películas", () => {
    const up = upcomingEpisodes(sample.episodes, watched(6, 8), 4, 4, { skipFiller: false });
    expect(up.map((e) => e.number)).toEqual([5, 7, 9, 10]);
    const upSkip = upcomingEpisodes(sample.episodes, {}, 4, 3, { skipFiller: true });
    expect(upSkip.map((e) => e.number)).toEqual([7, 8, 10]);
  });
  it("posición dentro del arco", () => {
    const ep8 = sample.episodes.find((e) => e.number === 8)!;
    expect(positionInArc(sample.episodes, ep8)).toEqual({ index: 2, total: 6 });
  });
});
