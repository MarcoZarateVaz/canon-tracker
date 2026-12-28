import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Episode, ProgressMap, ShowDataset, WatchStatus } from "../domain/schema";
import { DEFAULT_SHOW_ID, loadShow, showIndex } from "../data/catalog";
import { LocalStorageProgressRepository, loadSettings, saveSettings, type Settings } from "../data/progressStore";
import { applyQuickFilter, QUICK_FILTERS, statusOf, type QuickFilter } from "../logic/filters";
import { searchEpisodes } from "../logic/search";
import { computeStats, recommendNext, setArcStatus, setEpisodeStatus, trackable } from "../logic/progress";
import { Dashboard } from "./components/Dashboard";
import { ArcSection } from "./components/ArcSection";
import { EpisodeDetail } from "./components/EpisodeDetail";
import { CanonBadge } from "./components/Badges";
import { PwaStatus } from "./components/PwaStatus";
import { HomeScreen } from "./components/HomeScreen";
import { Backup, BackupGate } from "./components/Backup";
import { episodeImage } from "../logic/images";
import { News } from "./components/News";
import { newsSince, snapshotOf, type Snapshot } from "../logic/news";

const repo = new LocalStorageProgressRepository();
const LAST_SHOW_KEY = "canon-tracker:last-show";

type Route = "inicio" | "episodios";
const seenKey = (showId: string) => `canon-tracker:seen:${showId}`;
const readRoute = (): Route => (window.location.hash === "#/episodios" ? "episodios" : "inicio");

export default function App() {
  // Se abre One Piece la primera vez; después, la última serie elegida en el selector.
  const [showId, setShowId] = useState(() => {
    const last = localStorage.getItem(LAST_SHOW_KEY);
    return showIndex.some((s) => s.id === last) ? last! : DEFAULT_SHOW_ID;
  });
  const [data, setData] = useState<ShowDataset | null>(null);
  /** Serie equivalente (One Pace <-> One Piece), para el aviso «Equivale a…». */
  const [linked, setLinked] = useState<ShowDataset | null>(null);
  const [news, setNews] = useState<{ added: Episode[]; nowSpanish: Episode[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<ProgressMap>({});
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [filter, setFilter] = useState<QuickFilter>("all");
  const [query, setQuery] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const [openArcs, setOpenArcs] = useState<Set<string>>(new Set());
  const [selected, setSelected] = useState<Episode | null>(null);
  const [showNotes, setShowNotes] = useState(false);
  const [route, setRoute] = useState<Route>(readRoute);
  /** Episodio que se explora en el inicio con ⏮/⏭ (null = seguir el recomendado). */
  const [browseId, setBrowseId] = useState<string | null>(null);

  useEffect(() => {
    const onHash = () => setRoute(readRoute());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  const go = (r: Route) => {
    window.location.hash = r === "episodios" ? "#/episodios" : "#/";
    window.scrollTo(0, 0);
  };

  useEffect(() => {
    let alive = true;
    setData(null);
    setLinked(null);
    setError(null);
    const entry = showIndex.find((s) => s.id === showId);
    const linkedId = entry?.linkedTo ?? showIndex.find((s) => s.linkedTo === showId)?.id;
    Promise.all([loadShow(showId), linkedId ? loadShow(linkedId) : null])
      .then(([ds, other]) => {
        if (!alive) return;
        setData(ds);
        setLinked(other);
        setBrowseId(null);
        const p = repo.load(showId);
        setProgress(p);
        // Novedades: se compara con la última visita. Si hay algo, la visita se apunta al cerrar el
        // aviso (así no se pierde si se abre la app en «Episodios», donde el aviso no sale).
        const eps = trackable(ds.episodes);
        const seen = localStorage.getItem(seenKey(showId));
        const n = seen ? newsSince(JSON.parse(seen) as Snapshot, eps) : null;
        if (n && (n.added.length || n.nowSpanish.length)) setNews(n);
        else {
          setNews(null);
          localStorage.setItem(seenKey(showId), JSON.stringify(snapshotOf(eps)));
        }
        const rec = recommendNext(ds.episodes, p, { skipFiller: false });
        setOpenArcs(new Set(rec.next?.arcId ? [rec.next.arcId] : []));
      })
      .catch((e) => alive && setError(String(e)));
    return () => {
      alive = false;
    };
  }, [showId]);

  const updateProgress = useCallback(
    (fn: (p: ProgressMap) => ProgressMap) =>
      setProgress((p) => {
        const next = fn(p);
        repo.save(showId, next);
        return next;
      }),
    [showId],
  );
  const updateSettings = (patch: Partial<Settings>) =>
    setSettings((s) => {
      const next = { ...s, ...patch };
      saveSettings(next);
      return next;
    });

  const episodes = useMemo(() => (data ? trackable(data.episodes) : []), [data]);
  const extras = useMemo(() => (data ? data.episodes.filter((e) => e.kind !== "episode") : []), [data]);
  const stats = useMemo(() => computeStats(episodes, progress), [episodes, progress]);
  const rec = useMemo(
    () => recommendNext(episodes, progress, { skipFiller: settings.skipFiller }),
    [episodes, progress, settings.skipFiller],
  );
  const visible = useMemo(() => {
    if (!data) return [];
    return applyQuickFilter(searchEpisodes(episodes, data.arcs, query), filter, progress);
  }, [data, episodes, query, filter, progress]);
  const isFiltering = filter !== "all" || query.trim() !== "";

  const byArc = useMemo(() => {
    const m = new Map<string, Episode[]>();
    for (const e of visible) if (e.arcId) m.set(e.arcId, [...(m.get(e.arcId) ?? []), e]);
    return m;
  }, [visible]);
  const allByArc = useMemo(() => {
    const m = new Map<string, Episode[]>();
    for (const e of episodes) if (e.arcId) m.set(e.arcId, [...(m.get(e.arcId) ?? []), e]);
    return m;
  }, [episodes]);

  const openEpisode = (e: Episode) => {
    setSelected(e);
    if (e.arcId) setOpenArcs((s) => new Set(s).add(e.arcId!));
  };

  const sagaTitle = (id: string | null) => data?.sagas.find((s) => s.id === id)?.title;
  const browsed = browseId ? episodes.find((e) => e.id === browseId) ?? null : null;
  const current = browsed ?? rec.recommended;

  return (
    <div className="mx-auto max-w-6xl px-4 pb-24">
      <header style={{ paddingTop: "max(0.75rem, env(safe-area-inset-top))" }}
        className="sticky top-0 z-30 -mx-4 border-slate-800 bg-slate-950/90 sm:border-b px-4 py-3 backdrop-blur">
        <div className="flex flex-wrap items-center gap-3">
          <div className="mr-auto">
            <div className="text-[11px] uppercase tracking-[0.2em] text-slate-500">Canon Tracker</div>
            <select
              value={showId}
              onChange={(e) => {
                localStorage.setItem(LAST_SHOW_KEY, e.target.value);
                setShowId(e.target.value);
              }}
              className="-ml-1 rounded bg-transparent text-xl font-semibold focus:outline-none focus:ring-2 focus:ring-sky-500"
              aria-label="Serie"
            >
              {showIndex.map((s) => (
                <option key={s.id} value={s.id} className="bg-slate-900 text-base">
                  {s.title}
                  {s.status === "placeholder" ? " (sin datos)" : ""}
                </option>
              ))}
            </select>
          </div>
          <nav className="hidden rounded-full bg-slate-900 p-1 ring-1 ring-inset ring-slate-800 sm:flex" aria-label="Pantallas">
            {(
              [
                ["inicio", "Inicio"],
                ["episodios", "Episodios"],
              ] as const
            ).map(([r, label]) => (
              <button
                key={r}
                onClick={() => go(r)}
                aria-current={route === r ? "page" : undefined}
                className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
                  route === r ? "bg-slate-100 text-slate-900" : "text-slate-400 hover:text-slate-100"
                }`}
              >
                {label}
              </button>
            ))}
          </nav>
          <PwaStatus />
        </div>
        {route === "episodios" && (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <input
            ref={searchRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar: 1015, 100-110, título o arco…"
            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm placeholder:text-slate-500 focus:border-sky-500 focus:outline-none sm:w-80"
          />
          <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-300">
            <input
              type="checkbox"
              checked={settings.skipFiller}
              onChange={(e) => updateSettings({ skipFiller: e.target.checked })}
              className="accent-sky-500"
            />
            Saltar relleno
          </label>
        </div>
        )}
        {route === "episodios" && (
        <nav
          className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0"
          aria-label="Filtros rápidos"
        >
          {QUICK_FILTERS.map((f) => (
            <button
              key={f.id}
              onClick={() => setFilter(f.id)}
              aria-pressed={filter === f.id}
              className={`shrink-0 rounded-full px-3 py-1 text-sm ring-1 ring-inset transition ${
                filter === f.id ? "bg-slate-100 text-slate-900 ring-slate-100" : "text-slate-300 ring-slate-700 hover:bg-slate-800"
              }`}
            >
              {f.label}
            </button>
          ))}
          {isFiltering && <span className="shrink-0 self-center text-xs text-slate-500">{visible.length} episodios</span>}
        </nav>
        )}
      </header>

      {error && <p className="mt-6 rounded-lg bg-rose-500/10 p-4 text-rose-200">{error}</p>}
      {!data && !error && <p className="mt-10 text-center text-slate-500">Cargando…</p>}

      {data && (
        <main key={`${route}:${showId}`} className="ec-page mt-6 space-y-6">
          {route === "inicio" && episodes.length > 0 && (
            <>
            {news && (
              <News
                {...news}
                onClose={() => {
                  localStorage.setItem(seenKey(showId), JSON.stringify(snapshotOf(episodes)));
                  setNews(null);
                }}
              />
            )}
            <HomeScreen
              data={data}
              linked={linked}
              episodes={episodes}
              progress={progress}
              stats={stats}
              rec={rec}
              current={current}
              browsing={browsed !== null}
              skipFiller={settings.skipFiller}
              modalOpen={selected !== null}
              onBrowse={(e) => setBrowseId(e ? e.id : null)}
              onStatus={(e, st, seconds) => updateProgress((p) => setEpisodeStatus(p, e.id, st, new Date(), seconds))}
              onDetails={openEpisode}
              onToggleSkipFiller={() => updateSettings({ skipFiller: !settings.skipFiller })}
              onGoEpisodes={() => go("episodios")}
              onOpenArc={(id) => {
                setOpenArcs(new Set([id]));
                go("episodios");
                setTimeout(() => document.getElementById(`arc-${id}`)?.scrollIntoView({ behavior: "smooth" }), 50);
              }}
            />
            <Backup onImported={() => setProgress(repo.load(showId))} />
            </>
          )}
          {route === "episodios" && data.show.dataset.status !== "complete" && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 text-sm text-amber-100">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  <strong>Dataset {data.show.dataset.status === "partial" ? "parcial" : "de ejemplo"}</strong> · corte en el
                  episodio {data.show.dataset.cutoffEpisode} ({data.show.dataset.cutoffDate}) ·{" "}
                  {episodes.filter((e) => e.verification === "pending").length} episodios y{" "}
                  {data.arcs.filter((a) => a.verification === "pending").length} límites de arco pendientes de verificar
                </span>
                <button onClick={() => setShowNotes((v) => !v)} className="text-xs underline">
                  {showNotes ? "Ocultar notas" : "Ver notas del dataset"}
                </button>
              </div>
              {showNotes && (
                <ul className="mt-3 list-inside list-disc space-y-1 text-amber-100/80">
                  {data.show.dataset.notes.map((n) => (
                    <li key={n}>{n}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {episodes.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-700 p-10 text-center text-slate-400">
              <p className="text-lg">{data.show.title} todavía no tiene episodios.</p>
              <p className="mt-2 text-sm">
                Define sus arcos en <code>data/sources/{data.show.id}/source.json</code> y ejecuta{" "}
                <code>npm run import -- {data.show.id} --csv episodios.csv --extend</code>.
              </p>
            </div>
          ) : route === "episodios" ? (
            <>
              <Dashboard stats={stats} rec={rec} arcs={data.arcs} skipFiller={settings.skipFiller} onOpen={openEpisode} />

              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold">Arcos</h2>
                {!isFiltering && (
                  <div className="flex gap-2 text-xs">
                    <button className="text-slate-400 hover:text-slate-200" onClick={() => setOpenArcs(new Set(data.arcs.map((a) => a.id)))}>
                      Expandir todo
                    </button>
                    <span className="text-slate-700">·</span>
                    <button className="text-slate-400 hover:text-slate-200" onClick={() => setOpenArcs(new Set())}>
                      Contraer todo
                    </button>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                {data.arcs
                  .filter((a) => !isFiltering || byArc.has(a.id))
                  .map((arc) => (
                    <ArcSection
                      key={arc.id}
                      arc={arc}
                      sagaTitle={sagaTitle(arc.sagaId)}
                      episodes={byArc.get(arc.id) ?? []}
                      allArcEpisodes={allByArc.get(arc.id) ?? []}
                      progress={progress}
                      open={isFiltering || openArcs.has(arc.id)}
                      onToggleOpen={() =>
                        setOpenArcs((s) => {
                          const n = new Set(s);
                          n.has(arc.id) ? n.delete(arc.id) : n.add(arc.id);
                          return n;
                        })
                      }
                      onOpenEpisode={openEpisode}
                      onEpisodeStatus={(e, s) => updateProgress((p) => setEpisodeStatus(p, e.id, s))}
                      onArcStatus={(s, onlyStory) => updateProgress((p) => setArcStatus(arc, episodes, p, s, { onlyStory }))}
                    />
                  ))}
                {isFiltering && visible.length === 0 && (
                  <p className="rounded-xl border border-slate-800 p-6 text-center text-slate-500">Sin resultados.</p>
                )}
              </div>

              {extras.length > 0 && !isFiltering && (
                <section>
                  <h2 className="text-lg font-semibold">Películas y especiales</h2>
                  <p className="text-xs text-slate-500">No cuentan para el progreso.</p>
                  <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                    {extras.map((e) => (
                      <li key={e.id}>
                        <button
                          onClick={() => setSelected(e)}
                          className="flex w-full items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-900/40 px-4 py-3 text-left hover:bg-slate-800/50"
                        >
                          <span className="min-w-0">
                            <span className="block truncate text-sm">{e.title}</span>
                            <span className="text-xs text-slate-500">{e.airDate ?? "fecha pendiente"}</span>
                          </span>
                          <CanonBadge status={e.canonStatus} />
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          ) : null}
        </main>
      )}

      {/* Barra inferior en el móvil, como en las apps de streaming */}
      <nav
        aria-label="Pantallas"
        className="fixed inset-x-0 bottom-0 z-30 flex border-t border-white/10 bg-slate-950/90 pb-[env(safe-area-inset-bottom)] backdrop-blur sm:hidden"
      >
        {(
          [
            ["inicio", "⌂", "Inicio"],
            ["episodios", "☰", "Episodios"],
            ["buscar", "⌕", "Buscar"],
          ] as const
        ).map(([r, icon, label]) => (
          <button
            key={r}
            onClick={() => {
              go(r === "buscar" ? "episodios" : r);
              if (r === "buscar") setTimeout(() => searchRef.current?.focus(), 50);
            }}
            aria-current={route === r ? "page" : undefined}
            className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] ${route === r ? "text-white" : "text-slate-500"}`}
          >
            <span aria-hidden className="text-xl leading-none">{icon}</span>
            {label}
          </button>
        ))}
      </nav>
      <BackupGate />

      {selected && data && (
        <EpisodeDetail
          ep={selected}
          linked={linked}
          show={data.show}
          arc={data.arcs.find((a) => a.id === selected.arcId)}
          saga={data.sagas.find((s) => s.id === data.arcs.find((a) => a.id === selected.arcId)?.sagaId)}
          sources={data.canonSources}
          status={statusOf(progress, selected.id)}
          spoilerFree={settings.spoilerFree}
          onToggleSpoilers={() => updateSettings({ spoilerFree: !settings.spoilerFree })}
          onStatus={(s: WatchStatus) => updateProgress((p) => setEpisodeStatus(p, selected.id, s))}
          onClose={() => setSelected(null)}
          image={episodeImage(selected, data, linked)}
        />
      )}
    </div>
  );
}
