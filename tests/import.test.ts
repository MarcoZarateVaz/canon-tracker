import { readFileSync } from "node:fs";
import { buildDataset } from "../src/import/build";
import { parseCsv } from "../src/import/csv";
import { compactRanges, expandRanges } from "../src/import/ranges";
import { sampleSource } from "./fixtures";

describe("rangos", () => {
  it("expande y compacta", () => {
    expect(expandRanges("1-3, 7,9-10")).toEqual([1, 2, 3, 7, 9, 10]);
    expect(compactRanges([10, 1, 2, 3, 7, 9])).toBe("1-3, 7, 9-10");
    expect(() => expandRanges("5-2")).toThrow();
  });
});

describe("csv", () => {
  it("soporta comillas, comas y comillas escapadas", () => {
    const rows = parseCsv('number,title\n1,"Hola, ""mundo"""\n2,Simple\n');
    expect(rows).toEqual([
      { number: "1", title: 'Hola, "mundo"' },
      { number: "2", title: "Simple" },
    ]);
  });
});

describe("buildDataset", () => {
  it("expande arcos a episodios con estado y motivo por defecto", () => {
    const { dataset, issues } = buildDataset(sampleSource);
    expect(issues.filter((i) => i.level === "error")).toEqual([]);
    const ep5 = dataset.episodes.find((e) => e.number === 5)!;
    expect(ep5.canonStatus).toBe("filler");
    expect(ep5.canonReason).toMatch(/no existe en el manga de prueba/);
    expect(dataset.episodes.find((e) => e.number === 3)!.canonStatus).toBe("mixed");
  });

  it("detecta huecos y solapes entre arcos", () => {
    const bad = {
      ...sampleSource,
      arcs: [
        { id: "x", sagaId: null, title: "X", episodes: "1-6", type: "canon" as const, verification: "sample" as const },
        { id: "y", sagaId: null, title: "Y", episodes: "6-10", type: "canon" as const, verification: "sample" as const },
      ],
    };
    const errors = buildDataset(bad).issues.filter((i) => i.level === "error").map((i) => i.message);
    expect(errors.some((m) => m.includes("Episodio 6 en dos arcos"))).toBe(true);
    expect(errors.some((m) => m.includes("Episodio 11 no pertenece"))).toBe(true);
  });

  it("detecta fuentes desconocidas", () => {
    const bad = { ...sampleSource, overrides: [{ ...sampleSource.overrides![0]!, sourceIds: ["nope"] }] };
    expect(buildDataset(bad).issues.some((i) => i.message.includes('fuente desconocida "nope"'))).toBe(true);
  });

  it("el CSV actualiza título y clasificación y marca como importado", () => {
    const csv = parseCsv(
      "number,title,airDate,canonStatus\n4,Título real,2026-02-01,Mixed Canon/Filler\n13,Nuevo,2026-03-01,Manga Canon\n",
    );
    const { dataset } = buildDataset(sampleSource, { csvRows: csv, csvSourceId: "src", extendCutoff: true });
    const ep4 = dataset.episodes.find((e) => e.number === 4)!;
    expect(ep4).toMatchObject({ title: "Título real", canonStatus: "mixed", verification: "imported", sourceIds: ["src"] });
    expect(ep4.canonReason).toMatch(/escenas originales/);
    expect(dataset.show.dataset.cutoffEpisode).toBe(13);
  });

  it("'Anime Canon' de las guías -> canon con motivo anime_canon", () => {
    const { dataset } = buildDataset(sampleSource, { csvRows: parseCsv("number,type\n2,Anime Canon\n") });
    const ep2 = dataset.episodes.find((e) => e.number === 2)!;
    expect(ep2).toMatchObject({ canonStatus: "canon", canonReasonCode: "anime_canon", verification: "imported" });
    expect(ep2.canonReason).toMatch(/anime canon/);
  });

  it("conserva el motivo detallado del seed si la fuente confirma el estado", () => {
    const { dataset } = buildDataset(sampleSource, { csvRows: parseCsv("number,type\n9,Filler\n3,Mixed Canon/Filler\n") });
    expect(dataset.episodes.find((e) => e.number === 9)).toMatchObject({ canonReasonCode: "recap", canonReason: "Recopilatorio." });
    expect(dataset.episodes.find((e) => e.number === 3)!.canonReason).toBe("Escenas añadidas.");
  });

  it("aplica varias capas CSV en orden (la última gana)", () => {
    const { dataset } = buildDataset(sampleSource, {
      csvLayers: [
        { rows: parseCsv("number,title,type\n1,Viejo,Filler\n"), sourceId: "src" },
        { rows: parseCsv("number,title\n1,Nuevo\n"), sourceId: "src" },
      ],
    });
    expect(dataset.episodes.find((e) => e.number === 1)).toMatchObject({ title: "Nuevo", canonStatus: "filler" });
  });

  it("titleEn y title (español) conviven; la capa en español no pisa el inglés", () => {
    const { dataset } = buildDataset(sampleSource, {
      csvLayers: [
        { rows: parseCsv("number,titleEn\n1,Hello\n2,World\n") },
        { rows: parseCsv("number,title\n1,Hola\n") },
      ],
    });
    expect(dataset.episodes.find((e) => e.number === 1)).toMatchObject({ title: "Hola", titleEn: "Hello" });
    expect(dataset.episodes.find((e) => e.number === 2)).toMatchObject({ title: null, titleEn: "World" });
  });

  it("un arco openEnded absorbe los episodios nuevos del CSV", () => {
    const src = { ...sampleSource, arcs: sampleSource.arcs.map((a) => (a.id === "a3" ? { ...a, openEnded: true } : a)) };
    const { dataset, issues } = buildDataset(src, { csvRows: parseCsv("number,type\n15,Manga Canon\n"), extendCutoff: true });
    expect(issues.filter((i) => i.level === "error")).toEqual([]);
    expect(dataset.arcs.find((a) => a.id === "test-show:a3")!.endEpisode).toBe(15);
    expect(dataset.episodes.find((e) => e.number === 14)!.arcId).toBe("test-show:a3");
  });

  it("sin openEnded, episodios nuevos sin arco son un error", () => {
    const { issues } = buildDataset(sampleSource, { csvRows: parseCsv("number,type\n13,Manga Canon\n"), extendCutoff: true });
    expect(issues.some((i) => i.message.includes("Episodio 13 no pertenece"))).toBe(true);
  });

  it("sin --extend avisa y no amplía el corte", () => {
    const csv = parseCsv("number,title\n20,X\n");
    const { dataset, issues } = buildDataset(sampleSource, { csvRows: csv });
    expect(dataset.show.dataset.cutoffEpisode).toBe(12);
    expect(issues.some((i) => i.level === "warning")).toBe(true);
  });

  it("rechaza estados desconocidos en el CSV", () => {
    expect(() => buildDataset(sampleSource, { csvRows: parseCsv("number,type\n1,quizá\n") })).toThrow(/estado desconocido/);
  });
});

describe("seed real de One Piece (con los CSV versionados)", () => {
  const root = new URL("../", import.meta.url);
  const src = JSON.parse(readFileSync(new URL("data/sources/one-piece/source.json", root), "utf8"));
  const csvLayers = src.imports.map((i: { file: string; sourceId: string }) => ({
    rows: parseCsv(readFileSync(new URL(i.file, root), "utf8")),
    sourceId: i.sourceId,
    extendCutoff: true,
  }));
  const { dataset, issues } = buildDataset(src, { csvLayers });

  it("la lista de relleno coincide con la fuente importada", () => {
    const filler = dataset.episodes.filter((e) => e.kind === "episode" && e.canonStatus === "filler").map((e) => e.number!);
    expect(compactRanges(filler)).toBe(
      "54-60, 98-99, 102, 131-143, 196-206, 220-225, 279-283, 291-292, 303, 317-319, 326-336, 382-384, 406-407, 426-429, 457-458, 492, 542, 575-578, 590, 626-627, 747-750, 780-782, 895-896, 907, 1029-1030",
    );
  });

  it("es coherente: sin errores, cobertura completa 1..corte", () => {
    expect(issues.filter((i) => i.level === "error")).toEqual([]);
    const nums = dataset.episodes.filter((e) => e.kind === "episode").map((e) => e.number);
    expect(nums).toEqual(Array.from({ length: dataset.show.dataset.cutoffEpisode }, (_, i) => i + 1));
  });

  it("declara fecha de corte y no marca nada como verificado sin fuente consultada", () => {
    expect(dataset.show.dataset.cutoffDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const consulted = new Set(dataset.canonSources.filter((s) => s.accessedAt).map((s) => s.id));
    for (const e of dataset.episodes) {
      if (e.verification === "verified") expect(e.sourceIds.some((id) => consulted.has(id))).toBe(true);
    }
  });

  it("todo episodio tiene motivo de clasificación", () => {
    for (const e of dataset.episodes) expect(e.canonReason.length).toBeGreaterThan(10);
  });
});
