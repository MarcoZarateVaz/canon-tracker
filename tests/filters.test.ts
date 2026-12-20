import { applyQuickFilter } from "../src/logic/filters";
import { searchEpisodes, normalize } from "../src/logic/search";
import { trackable } from "../src/logic/progress";
import { sample, watched } from "./fixtures";

const eps = trackable(sample.episodes);
const nums = (list: { number: number | null }[]) => list.map((e) => e.number);

describe("filtros rápidos", () => {
  it("Todos devuelve todo", () => {
    expect(applyQuickFilter(eps, "all", {})).toHaveLength(12);
  });
  it("Solo canon excluye mixtos y relleno", () => {
    expect(nums(applyQuickFilter(eps, "canon", {}))).toEqual([1, 2, 4, 7, 8, 10, 11, 12]);
  });
  it("Mixtos", () => {
    expect(nums(applyQuickFilter(eps, "mixed", {}))).toEqual([3]);
  });
  it("Relleno incluye arcos de relleno y overrides", () => {
    expect(nums(applyQuickFilter(eps, "filler", {}))).toEqual([5, 6, 9]);
  });
  it("No vistos considera en progreso como no visto", () => {
    const p = { ...watched(1, 2), "test-show:3": { episodeId: "test-show:3", status: "in_progress" as const, updatedAt: "" } };
    expect(nums(applyQuickFilter(eps, "unwatched", p))).toEqual([3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  });
});

describe("buscador", () => {
  it("por número exacto, con # o 'ep'", () => {
    expect(nums(searchEpisodes(eps, sample.arcs, "7"))).toEqual([7]);
    expect(nums(searchEpisodes(eps, sample.arcs, "#7"))).toEqual([7]);
    expect(nums(searchEpisodes(eps, sample.arcs, "ep 7"))).toEqual([7]);
  });
  it("por rango", () => {
    expect(nums(searchEpisodes(eps, sample.arcs, "4-6"))).toEqual([4, 5, 6]);
  });
  it("por arco, sin distinguir tildes ni mayúsculas", () => {
    expect(nums(searchEpisodes(eps, sample.arcs, "RELLENO b"))).toEqual([5, 6]);
  });
  it("por título", () => {
    const withTitle = eps.map((e) => (e.number === 2 ? { ...e, title: "La Batalla del Océano" } : e));
    expect(nums(searchEpisodes(withTitle, sample.arcs, "oceano"))).toEqual([2]);
  });
  it("por título en inglés", () => {
    const withTitle = eps.map((e) => (e.number === 4 ? { ...e, title: "Hola", titleEn: "Pirate King" } : e));
    expect(nums(searchEpisodes(withTitle, sample.arcs, "pirate"))).toEqual([4]);
  });
  it("query vacía devuelve todo", () => {
    expect(searchEpisodes(eps, sample.arcs, "  ")).toHaveLength(12);
  });
  it("normalize quita tildes", () => {
    expect(normalize("  Drúm ÍSLAND ")).toBe("drum island");
  });
});
