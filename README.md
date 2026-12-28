# Canon Tracker

App web para seguir series por episodios, centrada en distinguir **canon / mixto / relleno / no canon** y explicar **por qué** cada episodio tiene esa clasificación. Es multi-serie; al abrirla carga **One Piece**.

## Stack y por qué

| Pieza | Elección | Motivo |
|---|---|---|
| UI | **Vite + React 18 + TypeScript** | Arranque instantáneo, sin servidor; tipado de extremo a extremo con el dataset. |
| Estilos | **Tailwind CSS 3** | Iteración rápida y un sistema de colores consistente para los estados canon. |
| Validación | **zod** | El mismo esquema valida el seed, el CSV importado y lo que se carga en la UI. |
| Persistencia | **local-first** (`localStorage` tras `ProgressRepository`) | El progreso es personal; sin cuentas ni backend. La interfaz permite cambiarlo por una API. |
| BD relacional | **SQLite** (`db/schema.sql` + `npm run export:sqlite` con `node:sqlite`) | Esquema `shows / arcs / episodes / canon_sources / user_progress` listo para un backend futuro, sin dependencias nativas. |
| Tests | **Vitest** | Comparte la configuración de Vite. |
| PWA | **vite-plugin-pwa** (Workbox) | Instalable y 100 % usable sin conexión: precachea la app y los datasets de todas las series. |

Elegí local-first en vez de Next.js + Prisma porque el caso de uso (una persona siguiendo su progreso) no necesita servidor, y así el dataset de cada serie se carga bajo demanda (code-splitting). Migrar a full-stack consiste en implementar `ProgressRepository` contra una API que use `db/schema.sql`.

## Estructura

```
data/sources/<serie>/source.json   # AUTORÍA: arcos por rangos, overrides, fuentes, fecha de corte
data/import-templates/*.csv        # plantilla para importar títulos/clasificación desde fuentes externas
db/schema.sql                      # DDL SQLite equivalente
scripts/import.ts                  # importador/actualizador (+ CSV) -> src/data/generated/*.json
scripts/export-sqlite.ts           # vuelca los datasets a SQLite
src/domain/                        # esquema zod (canonStatus, canonReason...) y etiquetas
src/import/                        # lógica pura del importador (rangos, CSV, build + validación)
src/logic/                         # filtros, búsqueda, progreso y recomendación (puro, testeado)
src/data/                          # catálogo de series y repositorio de progreso
src/ui/                            # componentes React
tests/                             # Vitest
```

## Comandos

```bash
npm install                 # dependencias
npm run import              # (re)genera src/data/generated/*.json desde data/sources (ya vienen generados)
npm test                    # tests unitarios
npm run dev                 # app en http://localhost:5173
npm run build && npm run preview   # build de producción con PWA (http://localhost:4173)
npm run export:sqlite       # opcional: data/canon-tracker.sqlite
```

### Actualizar episodios nuevos

Se hace **solo cada lunes** con GitHub Actions (`update-episodes.yml`): si hay episodios nuevos, hace commit y publica; si falla, abre un issue. A mano:

```bash
npm run update && npm test && git add -A && git commit -m "Actualizar episodios" && git push
```

Guía completa (arcos nuevos, opciones, errores): [`docs/ACTUALIZAR.md`](docs/ACTUALIZAR.md).

**One Pace** (montaje de fans sin relleno) es otra serie de la app, generada desde https://onepace.net con `npm run update:onepace` (también cada lunes). Cada episodio guarda sus enlaces de Pixeldrain y el botón **Ver episodio** elige doblaje latino → japonés con subtítulos latinos → inglés, en la mayor resolución. Guía: [`docs/ONE_PACE.md`](docs/ONE_PACE.md).

Importación manual de un CSV propio (columnas `number,title,titleEn,airDate,canonStatus,canonReasonCode,canonReason,mangaChapters,summary`):

```bash
npm run import -- one-piece --csv ruta/episodios.csv --source <id-de-fuente> --accessed AAAA-MM-DD --extend
```

### Añadir una serie

1. Crea `data/sources/<id>/source.json` (copia `naruto/source.json`, que es un placeholder vacío).
2. Define sagas, arcos (`"episodes": "1-19"`, `type: canon|filler|side_story`), overrides y fuentes.
3. `npm run import -- <id>` y aparece en el selector.

## Pantallas

- **Inicio** (`#/`): menú rápido de seguimiento con estética de reproductor. Muestra el episodio por el que vas (o el que dejaste "a medias") con su clasificación y el porqué, **✓ Marcar visto** (avanza solo al siguiente), **⏮ / ⏭** para moverte entre episodios, aviso de relleno con "Saltar al canon", la fila **A continuación** y el progreso resumido. Atajos: ← → y V.
- **Episodios** (`#/episodios`): dashboard completo, buscador, filtros rápidos y la lista por arcos.

## PWA (instalable y sin conexión)

- **Instalación:** el navegador ofrece instalarla como app. En Chrome, Edge y Android aparece además un botón **"Instalar app"** en la cabecera. En iOS: Compartir → "Añadir a pantalla de inicio".
- **Sin conexión:** tras la primera visita funciona sin red, con todos los episodios, la búsqueda, el detalle y el progreso. Se muestra el indicador "Sin conexión".
- **Actualizaciones:** al publicar una versión nueva (por ejemplo, tras `npm run import` con episodios nuevos), la app muestra *"Hay una versión nueva"* con un botón **Actualizar**. No se recarga sola mientras la usas. Comprueba si hay actualizaciones cada hora.
- **Progreso:** se pide almacenamiento persistente para que el navegador no borre el progreso por falta de espacio.
- **Service worker:** solo se genera en el build (`npm run build && npm run preview`). En `npm run dev` está desactivado para no cachear durante el desarrollo.
- **Iconos:** `public/icon.svg` es el original. Si lo cambias, regenera los PNG con `node scripts/generate-icons.cjs` (usa Playwright).

### Despliegue

Es una web estática: sube `dist/` a cualquier hosting con **HTTPS**, que la PWA necesita (Netlify, Vercel, Cloudflare Pages, GitHub Pages...). En `localhost` funciona sin HTTPS.

```bash
npm run build                                # despliegue en la raíz del dominio
BASE_PATH=/canon-tracker/ npm run build      # en un subdirectorio (p. ej. GitHub Pages de un repo)
```

### GitHub Pages (automático)

El repo incluye `.github/workflows/deploy.yml`. En cada push a `main` pasa el typecheck y los tests, compila con `BASE_PATH=/<repo>/` y publica en GitHub Pages. Solo hay que activarlo una vez: **Settings → Pages → Source: GitHub Actions**. La URL queda en `https://<usuario>.github.io/<repo>/`.

## Integridad de los datos

Ver [`docs/DATA.md`](docs/DATA.md). En resumen:
- La clasificación, los títulos en inglés y las fechas de One Piece vienen de Anime Filler List; los títulos en español, de la Wikipedia en español. Los CSV están versionados en `data/imports/` y se actualizan con `npm run update`.
- Donde la Wikipedia en español no tiene traducción (episodios 229–782), se muestra el título en inglés con la etiqueta "EN". No se inventan traducciones.
- Los límites de la mayoría de arcos siguen pendientes de verificar, y así se indica en la app.
