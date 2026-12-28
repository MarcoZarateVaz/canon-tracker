import { WatchButton } from "./WatchButton";
import { Equivalence } from "./Equivalence";
import { useEffect } from "react";
import type { Arc, CanonSource, Episode, Saga, Show, ShowDataset, WatchStatus } from "../../domain/schema";
import { REASON_CODE_LABEL, WATCH_LABEL } from "../../domain/labels";
import { CanonBadge, VerificationBadge } from "./Badges";
import { epLabel } from "./Dashboard";

const CONFIDENCE_LABEL = { high: "alta", medium: "media", low: "baja" } as const;

export function EpisodeDetail({
  ep,
  linked,
  show,
  arc,
  saga,
  sources,
  status,
  spoilerFree,
  onToggleSpoilers,
  onStatus,
  onClose,
  image,
}: {
  ep: Episode;
  linked: ShowDataset | null;
  show: Show;
  arc: Arc | undefined;
  saga: Saga | undefined;
  sources: CanonSource[];
  status: WatchStatus;
  spoilerFree: boolean;
  onToggleSpoilers: () => void;
  onStatus: (s: WatchStatus) => void;
  onClose: () => void;
  image: string | null;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const epSources = sources.filter((s) => ep.sourceIds.includes(s.id));
  const otherSources = sources.filter((s) => !ep.sourceIds.includes(s.id) && s.url);

  return (
    <div className="ec-backdrop fixed inset-0 z-40 flex justify-end bg-black/50" onClick={onClose}>
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={epLabel(ep)}
        onClick={(e) => e.stopPropagation()}
        className="ec-sheet h-full w-full max-w-lg overflow-y-auto border-l border-slate-800 bg-slate-950 p-6 shadow-2xl"
      >
        {image && (
          <div className="relative -mx-6 -mt-6 mb-4 aspect-video">
            <img src={image} alt="" className="h-full w-full object-cover" />
            <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-slate-950 to-transparent" />
          </div>
        )}
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-sm text-slate-400">
              {show.title} · {saga ? `${saga.title} › ` : ""}
              {arc?.title ?? (ep.kind === "movie" ? "Película" : "Especial")}
            </div>
            <h2 className="mt-1 text-2xl font-semibold">{epLabel(ep)}</h2>
            <p className={`mt-1 ${ep.title || ep.titleEn ? "text-slate-200" : "italic text-slate-500"}`}>
              {ep.title ?? ep.titleEn ?? "Título pendiente de importar"}
            </p>
            {ep.title && ep.titleEn && <p className="mt-0.5 text-sm text-slate-500">{ep.titleEn}</p>}
            {!ep.title && ep.titleEn && (
              <p className="mt-0.5 text-xs text-slate-500">Título en inglés (no hay título en español en el dataset)</p>
            )}
          </div>
          <button onClick={onClose} className="rounded-md px-2 py-1 text-slate-400 hover:bg-slate-800" aria-label="Cerrar">
            ✕
          </button>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {(["pending", "in_progress", "watched"] as WatchStatus[]).map((s) => (
            <button
              key={s}
              onClick={() => onStatus(s)}
              className={`rounded-md px-3 py-1.5 text-sm ring-1 ring-inset ${
                status === s ? "bg-sky-500 text-slate-950 ring-sky-500" : "text-slate-300 ring-slate-700 hover:bg-slate-800"
              }`}
            >
              {WATCH_LABEL[s]}
            </button>
          ))}
        </div>

        <WatchButton episode={ep} className="mt-4 w-full max-w-xs" />
        <Equivalence ep={ep} linked={linked} className="mt-3 text-slate-300" />

        <section className="mt-6 rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <CanonBadge status={ep.canonStatus} size="md" />
            <span className="text-sm text-slate-400">{REASON_CODE_LABEL[ep.canonReasonCode]}</span>
          </div>
          <h3 className="mt-4 text-xs uppercase tracking-wide text-slate-400">¿Por qué esta clasificación?</h3>
          <p className="mt-1 text-slate-200">{ep.canonReason}</p>
          {ep.mangaChapters && (
            <p className="mt-2 text-sm text-slate-400">Capítulos del manga: {ep.mangaChapters}</p>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <VerificationBadge v={ep.verification} />
            <span>Confianza {CONFIDENCE_LABEL[ep.confidence]}</span>
          </div>
        </section>

        <section className="mt-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs uppercase tracking-wide text-slate-400">Resumen</h3>
            <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-400">
              <input type="checkbox" checked={!spoilerFree} onChange={onToggleSpoilers} className="accent-sky-500" />
              Mostrar spoilers
            </label>
          </div>
          {ep.summary && !spoilerFree ? (
            <p className="mt-1 text-slate-200">{ep.summary}</p>
          ) : ep.summary ? (
            <p className="mt-1 select-none rounded bg-slate-800 px-3 py-2 text-sm text-slate-500">
              Resumen oculto (modo sin spoilers).
            </p>
          ) : (
            <p className="mt-1 text-sm italic text-slate-500">Sin resumen de episodio en el dataset.</p>
          )}
          {arc?.synopsis && (
            <p className="mt-2 text-sm text-slate-400">
              <span className="text-slate-500">Contexto del arco (sin spoilers): </span>
              {arc.synopsis}
            </p>
          )}
        </section>

        <section className="mt-6 text-sm">
          <h3 className="text-xs uppercase tracking-wide text-slate-400">Fuente y fecha de corte</h3>
          <p className="mt-1 text-slate-400">
            Dataset con corte en el episodio {show.dataset.cutoffEpisode} ({show.dataset.cutoffDate}) · estado:{" "}
            {show.dataset.status === "partial" ? "parcial" : show.dataset.status}
          </p>
          <ul className="mt-2 space-y-2">
            {epSources.map((s) => (
              <li key={s.id} className="rounded-lg border border-slate-800 p-3">
                <div className="font-medium text-slate-200">
                  {s.url ? (
                    <a href={s.url} target="_blank" rel="noreferrer" className="underline decoration-slate-600 hover:text-sky-300">
                      {s.name}
                    </a>
                  ) : (
                    s.name
                  )}
                </div>
                <div className="text-xs text-slate-500">
                  {s.accessedAt ? `Consultada el ${s.accessedAt}` : "No consultada (sin fecha de acceso)"}
                  {s.notes ? ` · ${s.notes}` : ""}
                </div>
              </li>
            ))}
          </ul>
          {otherSources.length > 0 && (
            <>
              <h4 className="mt-4 text-xs text-slate-500">Referencias para verificar</h4>
              <ul className="mt-1 list-inside list-disc text-slate-400">
                {otherSources.map((s) => (
                  <li key={s.id}>
                    <a href={s.url!} target="_blank" rel="noreferrer" className="underline decoration-slate-600 hover:text-sky-300">
                      {s.name}
                    </a>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </aside>
    </div>
  );
}
