import { describe, expect, it } from "vitest";
import { LocalStorageProgressRepository } from "../src/data/progressStore";

const memory = (init: Record<string, string> = {}) => {
  const m = new Map(Object.entries(init));
  return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};
const entry = (id: string) => ({ episodeId: id, status: "watched", updatedAt: "2026-12-28T00:00:00.000Z" });

describe("LocalStorageProgressRepository", () => {
  it("una entrada mala no borra las demás y el original se guarda como copia", () => {
    const raw = JSON.stringify({ "one-piece:1": entry("one-piece:1"), "one-piece:2": { status: "visto" } });
    const s = memory({ "canon-tracker:progress:one-piece": raw });
    expect(Object.keys(new LocalStorageProgressRepository(s).load("one-piece"))).toEqual(["one-piece:1"]);
    expect(s.m.get("canon-tracker:progress:one-piece:backup")).toBe(raw);
  });

  it("JSON roto: devuelve vacío pero conserva el original", () => {
    const s = memory({ "canon-tracker:progress:one-piece": "{roto" });
    expect(new LocalStorageProgressRepository(s).load("one-piece")).toEqual({});
    expect(s.m.get("canon-tracker:progress:one-piece:backup")).toBe("{roto");
  });

  it("migra el progreso antiguo de One Pace (por número) a ids estables y lo guarda", () => {
    const s = memory({ "canon-tracker:progress:one-pace": JSON.stringify({ "one-pace:89": entry("one-pace:89") }) });
    const p = new LocalStorageProgressRepository(s).load("one-pace");
    expect(p).toEqual({ "one-pace:skypiea-04": entry("one-pace:skypiea-04") });
    expect(JSON.parse(s.m.get("canon-tracker:progress:one-pace")!)).toEqual(p);
    expect(s.m.has("canon-tracker:progress:one-pace:backup")).toBe(false);
  });
});
