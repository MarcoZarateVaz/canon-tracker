import { describe, expect, it } from "vitest";
import { exportBackup, importBackup, LocalStorageProgressRepository } from "../src/data/progressStore";

const memory = (init: Record<string, string> = {}) => {
  const m = new Map(Object.entries(init));
  return {
    m,
    get length() { return m.size; },
    key: (i: number) => [...m.keys()][i] ?? null,
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
  };
};
const entry = (id: string, updatedAt: string, status = "watched") => ({ episodeId: id, status, updatedAt });

describe("copia de seguridad", () => {
  it("exporta todas las series y al importar mezcla sin perder nada (gana la marca más reciente)", () => {
    const phone = memory({
      "canon-tracker:progress:one-pace": JSON.stringify({ "one-pace:a": entry("one-pace:a", "2026-12-01") }),
      "canon-tracker:progress:one-piece": JSON.stringify({ "one-piece:1": entry("one-piece:1", "2026-12-01") }),
      "canon-tracker:progress:one-piece:backup": "no se exporta",
      "canon-tracker:settings": "{}",
    });
    const json = exportBackup(phone as unknown as Storage);
    expect(Object.keys(JSON.parse(json).progress)).toEqual(["one-pace", "one-piece"]);

    const other = memory({
      "canon-tracker:progress:one-pace": JSON.stringify({
        "one-pace:a": entry("one-pace:a", "2026-12-20", "in_progress"), // más reciente: se conserva
        "one-pace:b": entry("one-pace:b", "2026-12-02"),
      }),
    });
    expect(importBackup(json, other)).toBe(1); // solo entra one-piece:1
    const repo = new LocalStorageProgressRepository(other);
    expect(repo.load("one-pace")["one-pace:a"]!.status).toBe("in_progress");
    expect(Object.keys(repo.load("one-pace"))).toEqual(["one-pace:a", "one-pace:b"]);
    expect(Object.keys(repo.load("one-piece"))).toEqual(["one-piece:1"]);
  });

  it("rechaza archivos que no son copias", () => {
    expect(() => importBackup('{"hola":1}', memory())).toThrow(/No es una copia/);
  });
});

import { backupDue } from "../src/ui/components/Backup";
describe("copia obligatoria de los miércoles", () => {
  const at = (s: string) => new Date(s); // hora local
  it("se pide desde el miércoles hasta que se hace", () => {
    expect(backupDue(null, at("2026-12-30T09:00"), true)).toBe(true); // miércoles, nunca hecha
    expect(backupDue(at("2026-12-29T22:00").toISOString(), at("2026-12-30T09:00"), true)).toBe(true); // hecha el martes
    expect(backupDue(at("2026-12-30T08:00").toISOString(), at("2026-12-30T09:00"), true)).toBe(false); // hecha hoy
    expect(backupDue(at("2026-12-23T10:00").toISOString(), at("2027-01-02T09:00"), true)).toBe(true); // se saltó el miércoles
    expect(backupDue(at("2026-12-30T10:00").toISOString(), at("2027-01-05T09:00"), true)).toBe(false); // martes siguiente: aún no
  });
  it("no se pide sin progreso", () => {
    expect(backupDue(null, at("2026-12-30T09:00"), false)).toBe(false);
  });
});
