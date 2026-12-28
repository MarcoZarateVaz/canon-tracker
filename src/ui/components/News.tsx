import type { Episode } from "../../domain/schema";

const label = (e: Episode) => e.code ?? `Ep. ${e.number}`;
const list = (eps: Episode[]) => eps.slice(0, 3).map(label).join(", ") + (eps.length > 3 ? ` y ${eps.length - 3} más` : "");

/** «Novedades desde tu última visita»: episodios nuevos y los que ya tienen español. */
export function News({ added, nowSpanish, onClose }: { added: Episode[]; nowSpanish: Episode[]; onClose: () => void }) {
  if (!added.length && !nowSpanish.length) return null;
  return (
    <section aria-label="Novedades" className="flex items-start justify-between gap-3 rounded-xl border border-sky-500/30 bg-sky-500/10 p-4 text-sm text-sky-100">
      <div>
        <h2 className="font-semibold">Novedades desde tu última visita</h2>
        <ul className="mt-1 space-y-0.5">
          {added.length > 0 && (
            <li>
              {added.length} episodio{added.length === 1 ? " nuevo" : "s nuevos"}: {list(added)}
            </li>
          )}
          {nowSpanish.length > 0 && (
            <li>
              {nowSpanish.length} ya se puede{nowSpanish.length === 1 ? "" : "n"} ver en español: {list(nowSpanish)}
            </li>
          )}
        </ul>
      </div>
      <button onClick={onClose} aria-label="Cerrar novedades" className="rounded px-2 text-sky-200 hover:bg-sky-500/20">
        ✕
      </button>
    </section>
  );
}
