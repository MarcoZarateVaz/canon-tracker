import { parseAnimeFillerList, toCsv, validateAflRows } from "../src/import/animefillerlist";
import { parseCsv } from "../src/import/csv";

const html = `
<table><tbody>
<tr class="manga_canon odd" id="eps-1"><td class="Number">1</td><td class="Title"><a href="/x" rel="nofollow">I&#039;m Luffy! &amp; Co.</a></td><td class="Type"><span>Manga Canon</span></td><td class="Date">1999-10-20</td> </tr>
<tr class="mixed_canon/filler even" id="eps-2"><td class="Number">2</td><td class="Title"><a href="/y">Title, with "comma"</a></td><td class="Type"><span>Mixed Canon/Filler</span></td><td class="Date">1999-11-17</td> </tr>
</tbody></table>`;

describe("parser de Anime Filler List", () => {
  const rows = parseAnimeFillerList(html);

  it("extrae número, título (decodificado), tipo y fecha", () => {
    expect(rows).toEqual([
      { number: 1, titleEn: "I'm Luffy! & Co.", canonStatus: "Manga Canon", airDate: "1999-10-20" },
      { number: 2, titleEn: 'Title, with "comma"', canonStatus: "Mixed Canon/Filler", airDate: "1999-11-17" },
    ]);
  });

  it("el CSV generado vuelve a leerse igual", () => {
    expect(parseCsv(toCsv(rows))[1]).toEqual({ number: "2", titleEn: 'Title, with "comma"', airDate: "1999-11-17", canonStatus: "Mixed Canon/Filler" });
  });

  it("rechaza páginas rotas, huecos y retrocesos", () => {
    expect(validateAflRows(rows, 2)).toEqual([]);
    expect(validateAflRows([], 0)[0]).toMatch(/No se encontró/);
    expect(validateAflRows(rows, 5).join()).toMatch(/menos que los 5/);
    expect(validateAflRows([rows[1]!], 0).join()).toMatch(/no contigua/);
    expect(validateAflRows([{ ...rows[0]!, canonStatus: "Raro" }], 0).join()).toMatch(/desconocido/);
  });
});
