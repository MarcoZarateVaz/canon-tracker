import { displayTitle, type Arc, type Episode } from "../../domain/schema";
import type { ProgressStats, Recommendation } from "../../logic/progress";
import { CanonBadge } from "./Badges";

function Stat({ label, value, sub, bar }: { label: string; value: string; sub?: string; bar?: { pct: number; color: string } }) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
      <div className="text-xs uppercase tracking-wide text-slate-400">{label}</div>
      <div className="mt-1 text-2xl font-semibold">{value}</div>
      {sub && <div className="text-xs text-slate-500">{sub}</div>}
      {bar && (
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-800">
          <div className={`h-full ${bar.color}`} style={{ width: `${Math.min(100, bar.pct)}%` }} />
        </div>
      )}
    </div>
  );
}

export function epLabel(e: Episode) {
  if (e.number === null) return e.code ?? e.title ?? e.id;
  return e.code ? `Episodio ${e.number} · ${e.code}` : `Episodio ${e.number}`;
}

export function Dashboard({
  stats,
  rec,
  arcs,
  skipFiller,
  onOpen,
}: {
  stats: ProgressStats;
  rec: Recommendation;
  arcs: Arc[];
  skipFiller: boolean;
  onOpen: (e: Episode) => void;
}) {
  const arcTitle = (e: Episode | null) => arcs.find((a) => a.id === e?.arcId)?.title;
  const r = rec.recommended;
  return (
    <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <Stat
        label="Progreso total"
        value={`${stats.percentTotal}%`}
        sub={`${stats.watched} / ${stats.total} episodios`}
        bar={{ pct: stats.percentTotal, color: "bg-sky-500" }}
      />
      <Stat
        label="Canon completado"
        value={`${stats.percentCanon}%`}
        sub={`${stats.storyWatched} / ${stats.storyTotal} canon + mixtos`}
        bar={{ pct: stats.percentCanon, color: "bg-emerald-500" }}
      />
      <Stat
        label="Relleno omitido"
        value={`${stats.fillerSkipped}`}
        sub={`${stats.fillerWatched} vistos · ${stats.fillerTotal} en total`}
      />
      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
        <div className="text-xs uppercase tracking-wide text-slate-400">Siguiente recomendado</div>
        {r ? (
          <button onClick={() => onOpen(r)} className="mt-1 block w-full text-left">
            <div className="flex items-center gap-2">
              <span className="text-2xl font-semibold">{r.number ?? r.code}</span>
              <CanonBadge status={r.canonStatus} />
            </div>
            <div className="truncate text-xs text-slate-400">{displayTitle(r) ?? arcTitle(r) ?? ""}</div>
          </button>
        ) : (
          <div className="mt-1 text-sm text-slate-400">¡Todo visto hasta el corte del dataset!</div>
        )}
        {rec.nextIsFiller && rec.next && (
          <div className="mt-2 rounded-md bg-rose-500/10 px-2 py-1.5 text-xs text-rose-200 ring-1 ring-inset ring-rose-500/30">
            {skipFiller && rec.nextStory ? (
              <>
                Se salta el relleno: el episodio {rec.next.number} es relleno
                {rec.fillerRun > 1 ? ` (${rec.fillerRun} seguidos)` : ""}.
              </>
            ) : (
              <>
                ⚠ El siguiente es relleno
                {rec.fillerRun > 1 ? ` (${rec.fillerRun} seguidos)` : ""}.
                {rec.nextStory && (
                  <>
                    {" "}
                    El siguiente canon es el{" "}
                    <button className="underline" onClick={() => onOpen(rec.nextStory!)}>
                      {rec.nextStory.number}
                    </button>
                    .
                  </>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
