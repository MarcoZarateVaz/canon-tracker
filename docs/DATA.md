# Dataset: estado, fuentes y modelo

## Modelo de clasificación (reutilizable entre series)

| `canonStatus` | Significado |
|---|---|
| `canon` | Adapta directamente la obra original. |
| `mixed` | Material original + escenas añadidas por el estudio (o minihistoria de portada ampliada). |
| `filler` | Contenido original del estudio. |
| `non_canon` | Fuera de continuidad: especiales, películas, one-shots. |

`canonReasonCode` (estructurado): `manga_adaptation`, `cover_story`, `anime_original_scenes`, `anime_original_arc`, `recap`, `promo_tie_in`, `crossover`, `special`, `movie`, `unknown`.
`canonReason`: frase breve en lenguaje natural que se muestra en la vista de detalle.

Cada episodio lleva además `verification` (`verified | imported | pending | sample`), `confidence` (`high | medium | low`) y `sourceIds` → `canon_sources` (con `accessedAt`, que vale `null` si la fuente no se ha consultado).

Para el progreso, "canon completado" cuenta **canon + mixto**, porque ambos contienen historia.

## One Piece: estado del dataset

| Dato | Estado | Fuente |
|---|---|---|
| Clasificación por episodio 1–1168 (canon / mixto / relleno / anime canon) | **Importado** (`verification: imported`) | Anime Filler List → `data/imports/one-piece.animefillerlist.<fecha>.csv` (fecha de consulta en `source.json`) |
| Títulos en inglés y fechas de emisión 1–1168 | **Importado** | Ídem |
| Títulos en español 1–228 y 783–1168 (614) | **Importado** | Wikipedia en español (anexos de temporada) → `data/imports/one-piece.eswiki.csv` |
| Títulos en español 229–782 | **No disponibles**: la Wikipedia en español los tiene sin traducir. Se muestra el inglés con la etiqueta "EN" | — |
| Límites de Egghead (1086–1155) y Elbaph (1156–) | **Verificado** | Tabla de temporadas de Wikipedia (T21 termina el 2025-12-28; T22 empieza el 2026-04-05) + títulos |
| Resto de límites de arco y sagas | **Pendiente**: puede variar ±1–4 episodios | Conocimiento del modelo |
| Motivos detallados (crossover Toriko, enlace con Film Z/Red, especial Romance Dawn, minihistorias de portada) | Coherentes con la clasificación importada y los títulos | Seed + títulos |
| Películas (Strong World, Z, Gold, Stampede, Red) | **Pendiente** | Conocimiento del modelo |
| Capítulos del manga adaptados y resúmenes | No incluidos | — |

- **Fecha de corte:** episodio **1168** (emitido el 2026-06-28), el último que listaba la fuente en la fecha de consulta. Desde abril de 2026 la serie se emite en dos cours al año. Si hay episodios nuevos, se importan con un CSV actualizado.
- **Recuento:** 1031 canon (1010 de manga + 21 *anime canon*), 43 mixtos y 94 de relleno.
- **Relleno:** 54-60, 98-99, 102, 131-143, 196-206, 220-225, 279-283, 291-292, 303, 317-319, 326-336, 382-384, 406-407, 426-429, 457-458, 492, 542, 575-578, 590, 626-627, 747-750, 780-782, 895-896, 907, 1029-1030. Hay un test que fija esta lista.
- **Anime canon** (50-51, 93, 213-216, 418-420, 453-456, 497-499, 506, 737, 775, 1084) se trata como `canon` con el motivo `anime_canon`: no adapta el manga, pero la guía lo considera coherente con la historia.
- La guía clasifica el **907** como relleno. Aquí es `filler` con el motivo `special`.

### Errores del seed inicial que corrigió la verificación

El primer seed (de memoria, sin red) tenía errores que la importación detectó y corrigió: 50-51 y 213-216 figuraban como relleno (son anime canon), 61/226/628 como relleno (son mixtos) y 787/790 como relleno (son canon y mixto). Además, faltaban los 43 mixtos y los episodios 1123–1168. Por eso conviene que el importador sea siempre la fuente de verdad.

Los títulos en español de Wikipedia son traducciones de los títulos japoneses y pueden no coincidir con los del doblaje (España o Latinoamérica).

## Cómo actualizar

El proceso completo está en [`ACTUALIZAR.md`](ACTUALIZAR.md). Resumen técnico:

1. Vuelca la tabla de la guía a CSV con `number,title,airDate,canonStatus` (los valores de la guía se aceptan tal cual).
2. Guárdalo en `data/imports/` y añádelo a `"imports"` en `source.json` (se aplica en cada `npm run import`). Para una prueba puntual, usa `npm run import -- one-piece --csv archivo.csv --source animefillerlist --accessed AAAA-MM-DD --extend`.
3. Si hay episodios nuevos, amplía el rango del último arco o añade uno nuevo. El importador falla si algún episodio queda sin arco.
