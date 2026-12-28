# Cómo actualizar los episodios

Para la actualización manual se necesita Node 22 o superior y el repo clonado (`git clone https://github.com/MarcoZarateVaz/canon-tracker.git`, luego `npm install`).

## Automático (no tienes que hacer nada)

El workflow `.github/workflows/update-episodes.yml` se ejecuta **cada lunes a las 10:23 UTC**:

1. Ejecuta `npm run update` y los tests.
2. Si hay novedades, hace un commit *"Actualizar episodios (automático)"* con el resumen (episodios nuevos, reclasificados) y publica la web. Si no hay novedades, no hace nada.
3. Si algo falla, **abre un issue** en el repo con el motivo y las últimas líneas del registro. Te llega por email/notificación de GitHub.

Para lanzarlo cuando quieras: pestaña **Actions** → **Actualizar episodios** → **Run workflow**.

Lo único que requiere intervención es **cuando empieza un arco nuevo** (ver más abajo): Elbaph seguirá absorbiendo episodios hasta que lo cierres, así que no fallará, pero los episodios del arco nuevo aparecerán dentro de Elbaph hasta que lo corrijas. Las guías tardan a veces unos días en clasificar episodios recién emitidos.

> Como el robot hace commits en `main`, ejecuta `git pull` antes de cambiar nada en tu copia local.

## A mano (cuando salen episodios nuevos)

```bash
git pull                 # trae la última versión
npm run update           # descarga, valida, regenera y te enseña qué ha cambiado
npm test                 # comprueba que todo sigue cuadrando
git add -A
git commit -m "Actualizar episodios"
git push                 # GitHub Actions publica la web sola en 1-2 minutos
```

Al abrir la app, quien ya la tenga instalada verá el aviso **"Hay una versión nueva"** → *Actualizar*.

### Qué hace `npm run update`

1. **Anime Filler List**: descarga la lista completa de One Piece (clasificación canon/mixto/relleno, título en inglés y fecha de emisión). Antes de tocar nada comprueba que la numeración es continua, que no faltan episodios respecto a la versión actual y que los tipos son conocidos. Si algo no cuadra, **no modifica nada** y te dice por qué.
2. **Wikipedia en español**: descarga los títulos en español de las **dos últimas temporadas** (con `--all-titles`, de todas). Descarta los títulos que la Wikipedia tiene sin traducir (en inglés). Si Wikipedia falla o limita las peticiones, la actualización sigue y esos episodios se muestran con el título en inglés.
3. Guarda los CSV en `data/imports/`, actualiza en `data/sources/one-piece/source.json` las fechas de consulta y el corte, y regenera `src/data/generated/one-piece.json`.
4. Muestra un resumen:
   ```
   == Resumen ==
   Nuevos: 1169-1180
     canon: 1169-1178
     filler: 1179-1180
   Reclasificados:
     ep. 1160: canon -> mixed
   ```
   Revisa sobre todo los **reclasificados**: las guías a veces corrigen episodios antiguos.

### Opciones

| Comando | Para qué |
|---|---|
| `npm run update -- --dry-run` | Solo mira si hay episodios nuevos; no cambia nada. |
| `npm run update -- --all-titles` | Vuelve a descargar todos los títulos en español (más lento, ~2 min). |
| `npm run update -- --skip-titles` | No consulta Wikipedia. |
| `npm run update -- <serie>` | Otra serie (necesita sus fuentes en `data/sources/<serie>/source.json`). |

## Cuando empieza un arco nuevo

Los episodios nuevos se añaden al arco marcado como en emisión (`"openEnded": true`, ahora mismo **Elbaph**). Cuando termine Elbaph y empiece otro arco:

1. Abre `data/sources/one-piece/source.json` y busca el arco `"id": "elbaph"`.
2. Cierra su rango con el último episodio de Elbaph y quita `openEnded`:
   ```json
   { "id": "elbaph", ..., "episodes": "1156-1200", "verification": "verified" }
   ```
3. Añade el arco nuevo detrás, en emisión:
   ```json
   { "id": "nuevo-arco", "sagaId": "final", "title": "Nombre del arco", "episodes": "1201-1201",
     "type": "canon", "openEnded": true, "synopsis": "Una frase sin spoilers.",
     "verification": "pending", "sourceIds": ["wikipedia-es"] }
   ```
4. `npm run import && npm test`, y luego commit y push.

Si un arco nuevo es de **relleno**, usa `"type": "filler"`. Si dentro de un arco canon hay episodios de relleno, no hace falta hacer nada: la clasificación por episodio viene de la guía.

## Si algo falla

| Mensaje | Qué significa | Qué hacer |
|---|---|---|
| `La descarga no pasa las comprobaciones` | La web cambió su HTML o devolvió una página incompleta. | No se ha tocado nada. Reinténtalo más tarde; si persiste, hay que ajustar `src/import/animefillerlist.ts`. |
| `Episodio N no pertenece a ningún arco` | Hay episodios nuevos y ningún arco abierto. | Sigue "Cuando empieza un arco nuevo". |
| `No se pudieron actualizar los títulos en español (HTTP 429)` | Wikipedia limita las peticiones. | Nada grave: vuelve a ejecutar `npm run update` más tarde. |
| El workflow de GitHub falla en *test* | Algún dato no cuadra. | Ejecuta `npm test` en local y mira qué test falla. |

## Cómo deshacer una actualización

Todo está en git: `git checkout -- data src/data` antes de hacer commit, o `git revert <commit>` después.
