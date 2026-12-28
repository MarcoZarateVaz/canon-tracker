import { displayTitle, type Arc, type Episode, type ProgressMap, type WatchStatus } from "../../domain/schema";
import { statusOf } from "../../logic/filters";
import { CANON_STYLE, CanonBadge, WatchToggle } from "./Badges";

export function ArcSection({
  arc,
  sagaTitle,
  episodes,
  allArcEpisodes,
  progress,
  open,
  onToggleOpen,
  onOpenEpisode,
  onEpisodeStatus,
  onArcStatus,
}: {
  arc: Arc;
  sagaTitle?: string;
  episodes: Episode[]; // ya filtrados
  allArcEpisodes: Episode[];
  progress: ProgressMap;
  open: boolean;
  onToggleOpen: () => void;
  onOpenEpisode: (e: Episode) => void;
  onEpisodeStatus: (e: Episode, s: WatchStatus) => void;
  onArcStatus: (status: WatchStatus, onlyStory: boolean) => void;
}) {
  const watched = allArcEpisodes.filter((e) => statusOf(progress, e.id) === "watched").length;
  const total = allArcEpisodes.length;
  const complete = total > 0 && watched === total;
  const pct = total ? (watched / total) * 100 : 0;
  const filler = allArcEpisodes.filter((e) => e.canonStatus === "filler").length;

  return (
    <section id={`arc-${arc.id}`} className="scroll-mt-4 overflow-hidden rounded-xl border border-slate-800 bg-slate-900/40">
      <header className="flex flex-col gap-2.5 px-4 py-3 sm:flex-row sm:items-center sm:gap-3">
        <button onClick={onToggleOpen} className="flex min-w-0 flex-1 items-start gap-3 text-left" aria-expanded={open}>
          <span className={`mt-3 text-xs text-slate-500 transition ${open ? "rotate-90" : ""}`}>▶</span>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] uppercase tracking-wide text-slate-500">
              {sagaTitle ? `${sagaTitle} · ` : ""}
              Ep. {arc.startEpisode}–{arc.endEpisode}
            </div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="break-words font-medium leading-snug">{arc.title}</span>
              {arc.type === "filler" && <CanonBadge status="filler" />}
              {arc.type === "side_story" && <CanonBadge status="mixed" />}
              {arc.type === "canon" && filler > 0 && (
                <span className="text-xs text-rose-300/80">{filler} de relleno</span>
              )}
            </div>
          </div>
        </button>
        <div className="flex items-center gap-3 pl-6 sm:pl-0">
          <div className="min-w-0 flex-1 sm:w-28 sm:flex-none">
            <div className="h-1.5 overflow-hidden rounded-full bg-slate-800">
              <div className="h-full bg-emerald-500" style={{ width: `${pct}%` }} />
            </div>
          </div>
          <span className="shrink-0 text-right text-xs tabular-nums text-slate-400 sm:w-16">
            {watched}/{total}
          </span>
          <div className="flex shrink-0 gap-1">
            {complete ? (
              <button
                onClick={() => onArcStatus("pending", false)}
                className="rounded-md px-2 py-1 text-xs text-slate-400 ring-1 ring-inset ring-slate-700 hover:bg-slate-800"
              >
                Desmarcar arco
              </button>
            ) : (
              <>
                <button
                  onClick={() => onArcStatus("watched", false)}
                  className="rounded-md px-2 py-1 text-xs text-emerald-300 ring-1 ring-inset ring-emerald-500/40 hover:bg-emerald-500/10"
                >
                  Arco visto
                </button>
                {filler > 0 && arc.type === "canon" && (
                  <button
                    onClick={() => onArcStatus("watched", true)}
                    title="Marca como vistos solo los episodios canon y mixtos"
                    className="rounded-md px-2 py-1 text-xs text-slate-300 ring-1 ring-inset ring-slate-700 hover:bg-slate-800"
                  >
                    Solo canon
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </header>
      {open && (
        <ul className="divide-y divide-slate-800/70 border-t border-slate-800">
          {episodes.map((e) => {
            const st = statusOf(progress, e.id);
            return (
              <li
                key={e.id}
                onClick={() => onOpenEpisode(e)}
                className={`flex cursor-pointer items-center gap-2.5 px-4 py-2 hover:bg-slate-800/50 sm:gap-3 ${
                  st === "watched" ? "opacity-60" : ""
                }`}
              >
                <span className={`w-1 shrink-0 self-stretch rounded-full ${CANON_STYLE[e.canonStatus].bar}`} />
                <WatchToggle status={st} onChange={(s) => onEpisodeStatus(e, s)} />
                <span className="w-10 shrink-0 font-mono text-sm text-slate-300 sm:w-12">{e.number}</span>
                <span
                  title={e.title && e.titleEn ? e.titleEn : undefined}
                  className={`min-w-0 flex-1 text-sm leading-snug line-clamp-2 sm:line-clamp-none sm:truncate ${displayTitle(e) ? "" : "italic text-slate-500"}`}
                >
                  {displayTitle(e) ?? "Título pendiente"}
                </span>
                {!e.title && e.titleEn && (
                  <span
                    title="Título en inglés: no hay traducción al español en las fuentes"
                    className="shrink-0 rounded px-1 text-[10px] font-medium text-slate-500 ring-1 ring-inset ring-slate-700"
                  >
                    EN
                  </span>
                )}
                {e.confidence === "low" && (
                  <span title="Clasificación de baja confianza: verificar" className="text-xs text-amber-400">
                    ?
                  </span>
                )}
                <span className={e.canonStatus === "canon" ? "hidden sm:inline-flex" : "inline-flex shrink-0"}>
                  <CanonBadge status={e.canonStatus} />
                </span>
              </li>
            );
          })}
          {episodes.length === 0 && <li className="px-4 py-3 text-sm text-slate-500">Ningún episodio coincide con el filtro.</li>}
        </ul>
      )}
    </section>
  );
}
