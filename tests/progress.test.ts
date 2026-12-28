import { arcProgress, computeStats, formatTime, recommendNext, resumeSeconds, setArcStatus, setEpisodeStatus } from "../src/logic/progress";
import { sample, watched, id } from "./fixtures";

const arc = (aid: string) => sample.arcs.find((a) => a.id === `test-show:${aid}`)!;

describe("computeStats", () => {
  it("sin progreso", () => {
    const s = computeStats(sample.episodes, {});
    expect(s).toMatchObject({ total: 12, watched: 0, percentTotal: 0, storyTotal: 9, fillerTotal: 3, fillerSkipped: 0 });
  });
  it("las películas no cuentan", () => {
    expect(computeStats(sample.episodes, {}).total).toBe(12);
  });
  it("% total y % canon (canon + mixto)", () => {
    const s = computeStats(sample.episodes, watched(1, 2, 3, 4));
    expect(s.percentTotal).toBe(33.3);
    expect(s.storyWatched).toBe(4);
    expect(s.percentCanon).toBe(44.4);
  });
  it("relleno omitido = relleno no visto antes del episodio más avanzado", () => {
    const s = computeStats(sample.episodes, watched(1, 2, 3, 4, 7, 8, 10));
    expect(s.fillerSkipped).toBe(3); // 5, 6, 9
    expect(s.furthestWatched).toBe(10);
    const s2 = computeStats(sample.episodes, watched(1, 2, 3, 4, 5, 7));
    expect(s2.fillerSkipped).toBe(1); // 6
  });
});

describe("recommendNext", () => {
  it("empieza por el 1", () => {
    expect(recommendNext(sample.episodes, {}, { skipFiller: false }).recommended?.number).toBe(1);
  });
  it("avisa si el siguiente es relleno y calcula el siguiente canon", () => {
    const r = recommendNext(sample.episodes, watched(1, 2, 3, 4), { skipFiller: false });
    expect(r.next?.number).toBe(5);
    expect(r.nextIsFiller).toBe(true);
    expect(r.nextStory?.number).toBe(7);
    expect(r.fillerRun).toBe(2);
    expect(r.recommended?.number).toBe(5);
  });
  it("con skipFiller recomienda el siguiente canon", () => {
    const r = recommendNext(sample.episodes, watched(1, 2, 3, 4), { skipFiller: true });
    expect(r.recommended?.number).toBe(7);
  });
  it("continúa desde el más avanzado sin volver a huecos antiguos", () => {
    const r = recommendNext(sample.episodes, watched(1, 7, 8), { skipFiller: false });
    expect(r.recommended?.number).toBe(9);
  });
  it("prioriza un episodio en progreso", () => {
    const p = setEpisodeStatus(watched(1, 2, 3, 4), id(11), "in_progress");
    expect(recommendNext(sample.episodes, p, { skipFiller: true }).recommended?.number).toBe(11);
  });
  it("null cuando todo está visto", () => {
    const all = watched(...Array.from({ length: 12 }, (_, i) => i + 1));
    expect(recommendNext(sample.episodes, all, { skipFiller: false }).recommended).toBeNull();
  });
});

describe("marcar arcos y episodios", () => {
  it("marca un arco completo", () => {
    const p = setArcStatus(arc("a3"), sample.episodes, {}, "watched");
    expect(arcProgress(arc("a3"), sample.episodes, p)).toMatchObject({ total: 6, watched: 6, complete: true });
  });
  it("marca solo canon de un arco (salta relleno)", () => {
    const p = setArcStatus(arc("a3"), sample.episodes, {}, "watched", { onlyStory: true });
    const ap = arcProgress(arc("a3"), sample.episodes, p);
    expect(ap.watched).toBe(5);
    expect(ap.complete).toBe(false);
    expect(ap.storyComplete).toBe(true);
    expect(p[id(9)]).toBeUndefined();
  });
  it("desmarcar arco elimina entradas", () => {
    const p = setArcStatus(arc("a1"), sample.episodes, watched(1, 2, 5), "pending");
    expect(Object.keys(p)).toEqual([id(5)]);
  });
  it("setEpisodeStatus es inmutable", () => {
    const before = watched(1);
    const after = setEpisodeStatus(before, id(1), "pending");
    expect(before[id(1)]).toBeDefined();
    expect(after[id(1)]).toBeUndefined();
  });
});

describe("minuto de «a medias»", () => {
  const now = new Date("2026-12-30T10:00:00Z");
  it("se guarda con «a medias» y se pierde al marcar visto", () => {
    const p = setEpisodeStatus({}, "x:1", "in_progress", now, 750);
    expect(p["x:1"]).toEqual({ episodeId: "x:1", status: "in_progress", updatedAt: now.toISOString(), seconds: 750 });
    expect(resumeSeconds(setEpisodeStatus(p, "x:1", "watched", now)["x:1"])).toBeUndefined();
    expect(formatTime(750)).toBe("12:30");
    expect(formatTime(105)).toBe("1:45");
  });
  it("lee el minuto entero guardado por la versión anterior", () => {
    expect(resumeSeconds({ episodeId: "x:1", status: "in_progress", updatedAt: "", minute: 13 })).toBe(780);
  });
});
