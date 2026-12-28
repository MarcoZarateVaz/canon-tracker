import { useEffect, useRef } from "react";
import { displayTitle, type Episode, type ProgressMap, type ShowDataset, type WatchStatus } from "../../domain/schema";
import { REASON_CODE_LABEL } from "../../domain/labels";
import { statusOf } from "../../logic/filters";
import { isStory, type ProgressStats, type Recommendation } from "../../logic/progress";
import { neighborEpisode, positionInArc, upcomingEpisodes } from "../../logic/navigation";
import { coverageGap } from "../../logic/equivalence";
import { compactRanges } from "../../import/ranges";
import { CANON_STYLE, CanonBadge } from "./Badges";
import { WatchButton } from "./WatchButton";
import { Equivalence } from "./Equivalence";
import { epLabel } from "./Dashboard";
import { arcImage, episodeImage } from "../../logic/images";

/** Icono de medio círculo ("a medias"): el carácter ◐ se ve mal en muchas fuentes. */
function HalfIcon({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden className={`inline-block h-3.5 w-3.5 ${className}`}>
      <circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="M8 1.5a6.5 6.5 0 0 1 0 13z" fill="currentColor" />
    </svg>
  );
}

/** Tono estable por saga (o arco) para el fondo del "reproductor". */
function hueFor(key: string): number {
  let h = 0;
  for (const c of key) h = (h * 31 + c.charCodeAt(0)) % 360;
  return h;
}

interface Props {
  data: ShowDataset;
  /** Serie equivalente (One Pace <-> One Piece) para el aviso de correspondencia. */
  linked: ShowDataset | null;
  episodes: Episode[];
  progress: ProgressMap;
  stats: ProgressStats;
  rec: Recommendation;
  /** Episodio en pantalla: el recomendado o el que el usuario está explorando con ⏮/⏭. */
  current: Episode | null;
  browsing: boolean;
  skipFiller: boolean;
  modalOpen: boolean;
  onBrowse: (e: Episode | null) => void;
  onStatus: (e: Episode, s: WatchStatus) => void;
  onDetails: (e: Episode) => void;
  onToggleSkipFiller: () => void;
  onGoEpisodes: () => void;
  onOpenArc: (arcId: string) => void;
}

export function HomeScreen({
  data,
  linked,
  episodes,
  progress,
  stats,
  rec,
  current,
  browsing,
  skipFiller,
  modalOpen,
  onBrowse,
  onStatus,
  onDetails,
  onToggleSkipFiller,
  onGoEpisodes,
  onOpenArc,
}: Props) {
  const nav = { skipFiller };
  const prev = current ? neighborEpisode(episodes, current.number!, -1, nav) : null;
  const next = current ? neighborEpisode(episodes, current.number!, 1, nav) : null;
  const status = current ? statusOf(progress, current.id) : "pending";

  const markWatched = () => {
    if (!current) return;
    if (status === "watched") return onStatus(current, "pending");
    onStatus(current, "watched");
    // Si estaba explorando, avanza al siguiente; si seguía la recomendación, la recomendación avanza sola.
    if (browsing) onBrowse(next);
  };

  // Atajos de teclado: ← → para moverse, V para marcar visto.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (modalOpen || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement;
      if (t.tagName === "INPUT" || t.tagName === "SELECT" || t.tagName === "TEXTAREA") return;
      if (e.key === "ArrowLeft" && prev) onBrowse(prev);
      else if (e.key === "ArrowRight" && next) onBrowse(next);
      else if (e.key.toLowerCase() === "v") markWatched();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const arc = current ? data.arcs.find((a) => a.id === current.arcId) : undefined;
  const saga = arc ? data.sagas.find((s) => s.id === arc.sagaId) : undefined;
  const pos = current ? positionInArc(episodes, current) : null;
  const arcEps = arc ? episodes.filter((e) => e.arcId === arc.id) : [];
  const arcWatched = arcEps.filter((e) => statusOf(progress, e.id) === "watched").length;
  const upcoming = current ? upcomingEpisodes(episodes, progress, current.number!, 10, nav) : [];
  const nextCanon = current && !isStory(current) ? neighborEpisode(episodes, current.number!, 1, { skipFiller: true }) : null;
  const gap = current && linked ? coverageGap(current, data.episodes, linked.episodes) : null;
  const image = current ? episodeImage(current, data, linked) : null;
  const arcRow = useRef<HTMLUListElement>(null);
  // La fila de arcos empieza en el arco actual.
  useEffect(() => {
    const el = arcRow.current?.querySelector<HTMLElement>("[data-current]");
    if (el && arcRow.current) arcRow.current.scrollLeft = el.offsetLeft - 16;
  }, [arc?.id]);
  const hue = hueFor(saga?.id ?? arc?.id ?? data.show.id);

  const eyebrow = !current
    ? ""
    : browsing
      ? status === "watched"
        ? "Ya visto"
        : "Explorando"
      : status === "in_progress"
        ? "Continuar viendo"
        : stats.watched === 0
          ? "Empieza aquí"
          : "Siguiente episodio";

  return (
    <div className="space-y-6">
      {/* ---------- "Reproductor" ---------- */}
      <section
        aria-label="Seguimiento rápido"
        className="relative -mx-4 overflow-hidden border-white/10 shadow-2xl sm:mx-0 sm:rounded-3xl sm:border"
        style={{
          background: image ? "#020617" : `radial-gradient(120% 90% at 15% 0%, hsla(${hue},70%,45%,0.45), transparent 60%), linear-gradient(135deg, hsl(${hue} 45% 13%), #020617 75%)`,
        }}
      >
        {image && (
          <>
            {/* La imagen se funde con el fondo por abajo (y por la izquierda en pantallas anchas): sin cortes. */}
            <img
              src={image}
              alt=""
              className="absolute inset-x-0 top-0 h-[75%] w-full object-cover [mask-image:linear-gradient(to_bottom,black_45%,transparent)] sm:h-full sm:object-[center_30%] sm:[mask-image:none]"
            />
            <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/70 to-transparent sm:bg-gradient-to-r sm:from-slate-950 sm:via-slate-950/80 sm:to-slate-950/10" />
          </>
        )}
        {current && !image && (
          <span
            aria-hidden
            className="pointer-events-none absolute -bottom-10 right-2 select-none font-black leading-none text-white/[0.06] sm:right-6"
            style={{ fontSize: "clamp(7rem, 22vw, 15rem)" }}
          >
            {current.number}
          </span>
        )}

        {!current ? (
          <div className="relative px-6 py-16 text-center sm:px-10">
            <div className="text-4xl">🏁</div>
            <h2 className="mt-3 text-2xl font-semibold">¡Estás al día!</h2>
            <p className="mt-2 text-slate-300">
              Has visto todo hasta el episodio {data.show.dataset.cutoffEpisode}. Los episodios nuevos se añaden cada semana.
            </p>
          </div>
        ) : (
          <div className={`relative px-5 pb-6 sm:px-10 sm:pb-8 sm:pt-8 ${image ? "pt-[38vw]" : "pt-6"}`}>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs uppercase tracking-[0.18em]">
              <span className="font-semibold text-white/90">{eyebrow}</span>
              <span className="hidden text-white/40 sm:inline">·</span>
              <span className="text-white/60">
                {saga ? `${saga.title} › ` : ""}
                {arc?.title}
              </span>
            </div>

            <button onClick={() => onDetails(current)} className="mt-4 block max-w-3xl text-left" title="Ver detalles">
              <div className="text-sm font-medium text-white/60">{epLabel(current)}</div>
              <h2 className="mt-1 text-2xl font-bold leading-tight text-white sm:text-4xl">
                {displayTitle(current) ?? `Episodio ${current.number}`}
                {!current.title && current.titleEn && (
                  <span className="ml-2 align-middle text-xs font-medium text-white/40 ring-1 ring-inset ring-white/20 rounded px-1">
                    EN
                  </span>
                )}
              </h2>
            </button>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <CanonBadge status={current.canonStatus} size="md" />
              <span className="text-sm text-white/60">{REASON_CODE_LABEL[current.canonReasonCode]}</span>
              {status === "watched" && (
                <span className="rounded-full bg-emerald-400/15 px-2.5 py-1 text-xs font-medium text-emerald-300">✓ Visto</span>
              )}
              {status === "in_progress" && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-400/15 px-2.5 py-1 text-xs font-medium text-sky-300">
                  <HalfIcon /> A medias
                </span>
              )}
            </div>
            <p className="mt-2 max-w-2xl text-sm text-white/70">{current.canonReason}</p>
            <Equivalence ep={current} linked={linked} className="mt-2 max-w-2xl font-medium text-white/85" />
            {gap && (
              <div className="mt-4 max-w-2xl rounded-xl bg-amber-500/15 px-4 py-2.5 text-sm text-amber-100 ring-1 ring-inset ring-amber-400/30">
                ⚠{" "}
                {gap.untilEnd
                  ? `${data.show.title} no tiene más episodios después de este. La historia sigue en ${linked!.show.title} desde el episodio ${gap.missing[0]}.`
                  : `Después de este episodio, ${data.show.title} salta los episodios ${compactRanges(gap.missing)} de ${linked!.show.title} (no están en ${data.show.title}). Míralos en ${linked!.show.title} antes de seguir.`}
              </div>
            )}

            {/* Aviso de relleno */}
            {!isStory(current) && (
              <div className="mt-4 flex max-w-2xl flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-rose-500/15 px-4 py-2.5 text-sm text-rose-100 ring-1 ring-inset ring-rose-400/30">
                <span>⚠ Este episodio es relleno.</span>
                {nextCanon && (
                  <button onClick={() => onBrowse(nextCanon)} className="font-medium underline underline-offset-2">
                    Saltar al canon (ep. {nextCanon.number})
                  </button>
                )}
              </div>
            )}
            {!browsing && skipFiller && rec.nextIsFiller && rec.next && (
              <p className="mt-3 text-xs text-white/60">
                Saltando {rec.fillerRun} episodio{rec.fillerRun === 1 ? "" : "s"} de relleno (desde el {rec.next.number}).
              </p>
            )}

            <WatchButton episode={current} className="mt-6" />

            {/* Controles tipo reproductor */}
            <div className="mt-7 flex flex-wrap items-center gap-3 sm:gap-4">
              <button
                onClick={() => prev && onBrowse(prev)}
                disabled={!prev}
                aria-label={prev ? `Anterior: episodio ${prev.number}` : "No hay anterior"}
                title={prev ? `Anterior (${prev.number}) · tecla ←` : undefined}
                className="flex h-12 w-12 items-center justify-center rounded-full bg-white/10 text-xl text-white backdrop-blur transition hover:bg-white/20 disabled:opacity-30"
              >
                ⏮
              </button>
              <button
                onClick={markWatched}
                title="Tecla V"
                className={`flex h-12 items-center gap-2 rounded-full px-6 text-base font-semibold shadow-lg transition sm:h-14 sm:px-8 sm:text-lg ${
                  status === "watched"
                    ? "bg-white/10 text-white ring-1 ring-inset ring-white/30 hover:bg-white/20"
                    : "bg-white text-slate-950 hover:bg-slate-200"
                }`}
              >
                {status === "watched" ? "↺ Desmarcar" : "✓ Marcar visto"}
              </button>
              <button
                onClick={() => next && onBrowse(next)}
                disabled={!next}
                aria-label={next ? `Siguiente: episodio ${next.number}` : "No hay siguiente"}
                title={next ? `Siguiente (${next.number}) · tecla →` : undefined}
                className="flex h-12 w-12 items-center justify-center rounded-full bg-white/10 text-xl text-white backdrop-blur transition hover:bg-white/20 disabled:opacity-30"
              >
                ⏭
              </button>

              <div className="flex flex-wrap items-center gap-2 sm:ml-2">
                {status !== "watched" && (
                  <button
                    onClick={() => onStatus(current, status === "in_progress" ? "pending" : "in_progress")}
                    aria-pressed={status === "in_progress"}
                    className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm ring-1 ring-inset transition ${
                      status === "in_progress"
                        ? "bg-sky-400/20 text-sky-200 ring-sky-400/50"
                        : "text-white/80 ring-white/20 hover:bg-white/10"
                    }`}
                  >
                    <HalfIcon /> A medias
                  </button>
                )}
                <button
                  onClick={() => onDetails(current)}
                  className="rounded-full px-4 py-2 text-sm text-white/80 ring-1 ring-inset ring-white/20 transition hover:bg-white/10"
                >
                  Detalles
                </button>
                {browsing && (
                  <button
                    onClick={() => onBrowse(null)}
                    className="rounded-full px-4 py-2 text-sm text-white/80 ring-1 ring-inset ring-white/20 transition hover:bg-white/10"
                  >
                    ↩ Volver al siguiente
                  </button>
                )}
              </div>
            </div>

            {/* Pie: posición en el arco y ajuste de relleno */}
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4 text-xs text-white/60">
              <div className="min-w-0 flex-1">
                <span>
                  {arc?.title}
                  {pos ? ` · episodio ${pos.index} de ${pos.total}` : ""} · {arcWatched}/{arcEps.length} vistos del arco
                </span>
                {arcEps.length > 0 && (
                  <div className="mt-2 h-1.5 max-w-md overflow-hidden rounded-full bg-white/10" role="progressbar" aria-label="Avance del arco" aria-valuenow={arcWatched} aria-valuemax={arcEps.length}>
                    <div className="h-full rounded-full bg-emerald-400" style={{ width: `${(arcWatched / arcEps.length) * 100}%` }} />
                  </div>
                )}
              </div>
              <label className="flex cursor-pointer items-center gap-2 text-white/80">
                <input type="checkbox" checked={skipFiller} onChange={onToggleSkipFiller} className="accent-sky-400" />
                Saltar relleno
              </label>
            </div>
          </div>
        )}
      </section>

      {/* ---------- A continuación ---------- */}
      {upcoming.length > 0 && (
        <section aria-label="A continuación">
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="text-lg font-semibold">A continuación</h2>
            <span className="text-xs text-slate-500">{skipFiller ? "Sin relleno" : "En orden de emisión"}</span>
          </div>
          <ul className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2">
            {upcoming.map((e) => (
              <li key={e.id} className="w-56 shrink-0 snap-start">
                <button
                  onClick={() => onBrowse(e)}
                  className="flex h-full w-full flex-col overflow-hidden rounded-xl border border-slate-800 bg-slate-900/60 text-left transition hover:border-slate-600 hover:bg-slate-800/60"
                >
                  <span className="relative block aspect-video w-full bg-slate-800">
                    {episodeImage(e, data, linked) && (
                      <img src={episodeImage(e, data, linked)!} alt="" loading="lazy" className="h-full w-full object-cover" />
                    )}
                  </span>
                  <span className={`h-1 w-full ${CANON_STYLE[e.canonStatus].bar}`} />
                  <span className="flex flex-1 flex-col gap-2 p-3">
                    <span className="flex items-center justify-between">
                      <span className="truncate font-mono text-sm text-slate-400">{e.code ?? `#${e.number}`}</span>
                      <CanonBadge status={e.canonStatus} />
                    </span>
                    <span className="line-clamp-2 text-sm text-slate-200">{displayTitle(e) ?? "Título pendiente"}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* ---------- Arcos (carátulas) ---------- */}
      <section aria-label="Arcos">
        <h2 className="mb-3 text-lg font-semibold">Arcos</h2>
        <ul ref={arcRow} className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none]">
          {data.arcs.map((a) => {
            const eps = episodes.filter((e) => e.arcId === a.id);
            if (!eps.length) return null;
            const seen = eps.filter((e) => statusOf(progress, e.id) === "watched").length;
            const img = arcImage(a, data, linked);
            const isCurrent = a.id === arc?.id;
            return (
              <li key={a.id} data-current={isCurrent || undefined} className="w-64 shrink-0 snap-start">
                <button
                  onClick={() => onOpenArc(a.id)}
                  className={`relative block aspect-video w-full overflow-hidden rounded-xl bg-slate-800 text-left ring-inset transition hover:brightness-110 ${isCurrent ? "ring-2 ring-white" : "ring-1 ring-white/10"}`}
                  style={img ? undefined : { background: `linear-gradient(135deg, hsl(${hueFor(a.id)} 50% 25%), #020617)` }}
                >
                  {img && <img src={img} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />}
                  <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent" />
                  <span className="absolute inset-x-3 bottom-2.5">
                    <span className="block truncate text-base font-bold text-white drop-shadow">{a.title}</span>
                    <span className="mt-0.5 block text-[11px] text-white/70">
                      {seen === eps.length ? "✓ Completado" : `${seen}/${eps.length} vistos`}
                      {isCurrent ? " · viendo ahora" : ""}
                    </span>
                    <span className="mt-1.5 block h-1 overflow-hidden rounded-full bg-white/20">
                      <span className="block h-full bg-emerald-400" style={{ width: `${(seen / eps.length) * 100}%` }} />
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {/* ---------- Progreso compacto ---------- */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Progreso total", value: `${stats.percentTotal}%`, sub: `${stats.watched} / ${stats.total}` },
          { label: "Canon completado", value: `${stats.percentCanon}%`, sub: `${stats.storyWatched} / ${stats.storyTotal}` },
          { label: "Relleno omitido", value: `${stats.fillerSkipped}`, sub: `${stats.fillerTotal} en total` },
          {
            label: "Visto hasta",
            value: stats.furthestWatched ? `Ep. ${stats.furthestWatched}` : "—",
            sub: `de ${data.show.dataset.cutoffEpisode} emitidos`,
          },
        ].map((s) => (
          <div key={s.label} className="rounded-xl border border-slate-800 bg-slate-900/40 p-3">
            <div className="text-[11px] uppercase tracking-wide text-slate-500">{s.label}</div>
            <div className="mt-0.5 text-xl font-semibold">{s.value}</div>
            <div className="text-xs text-slate-500">{s.sub}</div>
          </div>
        ))}
      </section>

      <button
        onClick={onGoEpisodes}
        className="w-full rounded-xl border border-slate-800 bg-slate-900/40 px-4 py-3 text-sm text-slate-300 transition hover:bg-slate-800/60"
      >
        Ver todos los arcos y episodios →
      </button>

      <p className="hidden text-center text-xs text-slate-600 sm:block">Atajos: ← → para moverte · V para marcar visto</p>
    </div>
  );
}
