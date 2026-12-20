import { isCopyOfEnglish, looksEnglish, parseEsWikiEpisodes, parseEsWikiEpisodesDetailed, parseSeasonLinks, stripWikitext } from "../src/import/eswiki";

const wikitext = `
{{Lista de episodios
| EpisodioNúmero       = 1
| EpisodioNúmero2      = 1
| Título               = ¡Yo soy [[Monkey D. Luffy|Luffy]]! ¡El hombre que se convertirá en el ''Rey''!<ref name="x">{{Cite web|title=a}}</ref>
| TítuloTrans          = Ore wa Rufi!
}}
{{Lista de episodios
| EpisodioNúmero       = 2
| Título               = ¡Aparece el gran espadachín!
}}
{{Lista de episodios
| EpisodioNúmero       = 3
| Título               =
}}`;

describe("Wikipedia en español", () => {
  it("extrae número global y título limpio", () => {
    expect(parseEsWikiEpisodes(wikitext)).toEqual([
      { number: 1, title: "¡Yo soy Luffy! ¡El hombre que se convertirá en el Rey!" },
      { number: 2, title: "¡Aparece el gran espadachín!" },
    ]);
  });
  it("ignora tablas posteriores con numeración propia (remasters)", () => {
    const withLog = wikitext + "\n== One Piece Log ==\n{{Lista de episodios\n| EpisodioNúmero = 1\n| Título = Otro título\n}}";
    expect(parseEsWikiEpisodes(withLog).map((r) => r.title)[0]).toMatch(/^¡Yo soy Luffy/);
    expect(parseEsWikiEpisodes(withLog)).toHaveLength(2);
  });
  it("descarta títulos sin traducir (en inglés)", () => {
    const en = "{{Lista de episodios\n| EpisodioNúmero = 517\n| Título = The Beginning of The New Chapter! The Straw Hats Reunited!\n}}";
    expect(parseEsWikiEpisodesDetailed(en)).toEqual({ rows: [], skippedEnglish: [517] });
  });
  it("detector de idioma", () => {
    expect(looksEnglish("A Surprising Fact! The Man Who Guarded the Sunny!")).toBe(true);
    expect(looksEnglish("Un recuerdo fugaz. Luffy y Uta, la hija del Pelirrojo")).toBe(false);
    expect(looksEnglish("¡Gear Fourth! ¡Boundman!")).toBe(false);
    expect(looksEnglish("Luffy contra Lucci")).toBe(false);
  });
  it("detecta títulos copiados del inglés con pequeñas variaciones", () => {
    expect(isCopyOfEnglish("Resounding Bad News! Buster Call Invoked!", "Resounding Bad News! The Buster Call Invoked!")).toBe(true);
    expect(isCopyOfEnglish("The Manly Duel! Señor's Elegy of Love!", "The Manly Duel! Señor's Elegy of Love!")).toBe(true);
    expect(isCopyOfEnglish("Corre, Sanji. ¡SOS! ¡Germa 66!", "Run, Sanji! SOS! Germa 66!")).toBe(false);
    expect(isCopyOfEnglish("¡El tan esperado Elbaph! ¡Un gran banquete de reencuentro!", "The Long-sought Elbaph! The Big Reunion Banquet!")).toBe(false);
  });
  it("limpia plantillas y comentarios", () => {
    expect(stripWikitext("A {{nihongo|B|ビ}} <!-- x --> C<br/>D")).toBe("A B C D");
  });
  it("lee los enlaces de temporada en orden", () => {
    expect(parseSeasonLinks("| link2 = Anexo:Segunda\n| link1      = Anexo:Primera\n")).toEqual(["Anexo:Primera", "Anexo:Segunda"]);
  });
});
