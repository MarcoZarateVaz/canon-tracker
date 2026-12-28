import { describe, expect, it } from "vitest";
import { buildDataset } from "../src/import/build";
import { buildOnePaceSource, EN_LABELS, ES_LABELS, parseOnePace, type OnePaceLabels } from "../src/import/onepace";
import { parseCsv, rowsToCsv } from "../src/import/csv";

// HTML mínimo con la misma estructura que onepace.net/<idioma>/watch.
const link = (slug: string, lang: string, type: string, res: number, cut = "") =>
  `<a href="/go/${slug}?lang=${lang}&amp;type=${type}${cut}&amp;res=${res}">${res}p</a>`;
const meta = (L: OnePaceLabels, ch: string, anime: string, desc: string) =>
  `<dt>${L.manga}</dt><dd>${ch}</dd><dt>${L.anime}</dt><dd>${anime}</dd><dt>${L.duration}</dt><dd>20 min</dd><p>${desc}</p>`;
const desc = "Una descripción suficientemente larga para contar como resumen del episodio.";

const img = (name: string) => `<img alt="" src="/_next/image?url=%2F_next%2Fstatic%2Fmedia%2F${name}.jpg&amp;w=3840&amp;q=75"/>`;
const es = `<script>var x="<a href='/go/no'>"</script>
${img("arc")}<h2>Romance Dawn</h2>${meta(ES_LABELS, "1-7", "1-3", desc)}${link("romance-dawn", "es-419", "sub", 1080)}
${img("still-01")}<h3>01</h3><span>:</span><h3>El amanecer</h3>${meta(ES_LABELS, "1", "1", desc)}
${link("romance-dawn-01", "es-419", "sub", 720)}${link("romance-dawn-01", "es-419", "sub", 1080)}${link("romance-dawn-01", "es-419", "dub", 720)}${link("romance-dawn-01", "es-419", "dub", 720, "&amp;cut=extended")}
<h3>Daddy el Padre</h3>${meta(ES_LABELS, "Novela", "48 y 50", desc)}${link("romance-dawn-01.5", "es-419", "sub", 1080)}
<h3>02</h3><span>:</span><h3>Untranslated Title</h3>${meta(ES_LABELS, "2-3", "2", desc)}
<h2>Mini &amp; Co</h2>${meta(ES_LABELS, "35-75 minihistorias", "46", desc)}
<h3>01</h3><span>:</span><h3>Piratas</h3>${meta(ES_LABELS, "35-75 minihistorias", "46", desc)}${link("mini-01", "es-419", "sub", 480)}`;

const en = `
<h2>Romance Dawn</h2>${meta(EN_LABELS, "1–7", "1–3", desc)}${link("romance-dawn", "en", "sub", 1080)}
<h3>01</h3><span>:</span><h3>The Dawn</h3>${meta(EN_LABELS, "1", "1", desc)}${link("romance-dawn-01", "en", "sub", 1080)}
<h3>01.5</h3><span>:</span><span>Special:</span><h3>Daddy the Father</h3>${meta(EN_LABELS, "Novel", "48, 50", desc)}${link("romance-dawn-01.5", "en", "sub", 1080)}
<h3>02</h3><span>:</span><h3>Untranslated Title</h3>${meta(EN_LABELS, "2–3", "2", desc)}${link("romance-dawn-02", "en", "sub", 720)}
<h2>Mini &amp; Co</h2>${meta(EN_LABELS, "35–75 cover stories", "46", desc)}
<h3>01</h3><span>:</span><h3>Pirates</h3>${meta(EN_LABELS, "35–75 cover stories", "46", desc)}${link("mini-01", "en", "sub", 1080)}`;

describe("parseOnePace", () => {
  it("separa arcos y episodios y recoge solo los enlaces del montaje normal", () => {
    const arcs = parseOnePace(es, ES_LABELS);
    expect(arcs.map((a) => a.title)).toEqual(["Romance Dawn", "Mini & Co"]);
    expect(arcs[0]!.episodes.map((e) => e.number)).toEqual(["01", "01.5", "02"]);
    const ep1 = arcs[0]!.episodes[0]!;
    expect(ep1).toMatchObject({ title: "El amanecer", chapters: "1", anime: "1", summary: desc });
    expect(ep1.links.map((l) => `${l.type}${l.res}`)).toEqual(["sub720", "sub1080", "dub720"]);
    expect(ep1.links[0]!.url).toBe("https://onepace.net/go/romance-dawn-01?lang=es-419&type=sub&res=720");
    expect(arcs[0]!.episodes[2]!.links).toEqual([]);
    // Imágenes: la que va justo antes de cada entrada, servida a 1080 px; sin imagen, null.
    expect(arcs[0]!.image).toBe("https://onepace.net/_next/image?url=%2F_next%2Fstatic%2Fmedia%2Farc.jpg&w=1080&q=75");
    expect(ep1.image).toBe("https://onepace.net/_next/image?url=%2F_next%2Fstatic%2Fmedia%2Fstill-01.jpg&w=1080&q=75");
    expect(arcs[0]!.episodes[1]!.image).toBeNull();
  });
});

describe("buildOnePaceSource", () => {
  const { source, rows } = buildOnePaceSource(es, en, "2026-12-28");

  it("numera en orden de visionado y cruza español e inglés", () => {
    expect(rows.map((r) => [r.number, r.title, r.titleEn])).toEqual([
      ["1", "El amanecer", "The Dawn"],
      ["2", "Daddy el Padre", "Daddy the Father"],
      ["3", "", "Untranslated Title"], // sin versión latina: el título de la página española está en inglés
      ["4", "Piratas", "Pirates"],
    ]);
    expect(source.arcs.map((a) => [a.id, a.episodes, a.type])).toEqual([
      ["romance-dawn", "1-3", "canon"],
      ["mini", "4-4", "side_story"],
    ]);
    expect(rows[1]).toMatchObject({ canonStatus: "non_canon", canonReasonCode: "special" });
    expect(rows[3]).toMatchObject({ canonStatus: "canon", canonReasonCode: "cover_story" });
    expect(JSON.parse(rows[2]!.watchLinks!)).toEqual([
      { lang: "en", type: "sub", res: 720, url: "https://onepace.net/go/romance-dawn-02?lang=en&type=sub&res=720" },
    ]);
  });

  it("produce un dataset válido con el importador genérico", () => {
    const { dataset, issues } = buildDataset(source, { csvLayers: [{ rows: parseCsv(rowsToCsv(rows)), sourceId: "onepace" }] });
    expect(issues).toEqual([]);
    expect(dataset.episodes).toHaveLength(4);
    expect(dataset.episodes[0]!.watchLinks).toHaveLength(4);
    expect(dataset.episodes[0]).toMatchObject({ id: "one-pace:romance-dawn-01", number: 1, code: "Romance Dawn 01" });
    expect(dataset.episodes[3]!.canonStatus).toBe("canon");
  });

  it("los ids no cambian si One Pace intercala un episodio nuevo", () => {
    const ids = rows.map((r) => r.id);
    expect(ids).toEqual(["one-pace:romance-dawn-01", "one-pace:romance-dawn-01.5", "one-pace:romance-dawn-02", "one-pace:mini-01"]);
    expect(rows[0]!.code).toBe("Romance Dawn 01");
    const extra = `<h3>03</h3><span>:</span><h3>Nuevo</h3>${meta(EN_LABELS, "3", "3", desc)}${link("romance-dawn-03", "en", "sub", 1080)}`;
    const later = buildOnePaceSource(es, en.replace("<h2>Mini", `${extra}<h2>Mini`), "2026-12-28").rows;
    expect(later.map((r) => r.number)).toEqual(["1", "2", "3", "4", "5"]);
    expect(later.map((r) => r.id)).toEqual([...ids.slice(0, 3), "one-pace:romance-dawn-03", ids[3]]);
  });

  it("falla si las dos páginas no tienen los mismos arcos", () => {
    expect(() => buildOnePaceSource(es, en.replace("35–75 cover stories", "99"), "2026-12-28")).toThrow(/no coincide/);
  });
});

import { durationMinutes } from "../src/import/onepace";
describe("durationMinutes", () => {
  it("entiende el formato de las dos páginas", () => {
    expect(durationMinutes("20 min")).toBe(20);
    expect(durationMinutes("1 h y 25 min")).toBe(85);
    expect(durationMinutes("1 hr, 25 min")).toBe(85);
    expect(durationMinutes("1 h")).toBe(60);
    expect(durationMinutes("pronto")).toBeNull();
  });
});
