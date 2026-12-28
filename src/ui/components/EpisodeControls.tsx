import { useEffect, useRef, useState } from "react";
import type { WatchStatus } from "../../domain/schema";

/** Medio círculo ("a medias"): el carácter ◐ se ve mal en muchas fuentes. */
export function HalfIcon({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden className={`inline-block h-3.5 w-3.5 ${className}`}>
      <circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="M8 1.5a6.5 6.5 0 0 1 0 13z" fill="currentColor" />
    </svg>
  );
}

const SkipIcon = ({ dir }: { dir: -1 | 1 }) => (
  <svg viewBox="0 0 24 24" aria-hidden className="h-5 w-5" style={{ ["--ec-nudge" as string]: `${dir * 3}px` }} fill="currentColor">
    {dir < 0 ? <path d="M6 5h2v14H6zM20 5v14L9.5 12z" /> : <path d="M16 5h2v14h-2zM4 5v14l10.5-7z" />}
  </svg>
);

interface Props {
  status: WatchStatus;
  prevLabel: string | null;
  nextLabel: string | null;
  onPrev: () => void;
  onNext: () => void;
  onToggleWatched: () => void;
  onToggleHalf: () => void;
  onDetails: () => void;
}

/** Anterior · Marcar visto · Siguiente, y debajo A medias · Detalles. Estilos y animaciones en index.css (.ec-*). */
export function EpisodeControls({ status, prevLabel, nextLabel, onPrev, onNext, onToggleWatched, onToggleHalf, onDetails }: Props) {
  const watched = status === "watched";
  // La celebración (check dibujado, pop y pulso) solo al pasar a visto, no al abrir un episodio ya visto.
  const prevWatched = useRef(watched);
  const [celebrate, setCelebrate] = useState(false);
  useEffect(() => {
    if (watched && !prevWatched.current) setCelebrate(true);
    prevWatched.current = watched;
  }, [watched]);

  return (
    <div className="mt-7 space-y-3">
      <div className="flex items-center gap-3">
        <button onClick={onPrev} disabled={!prevLabel} aria-label={prevLabel ? `Anterior: ${prevLabel}` : "No hay anterior"} title="Tecla ←" className="ec-round ec-focus">
          <SkipIcon dir={-1} />
        </button>
        <button
          onClick={onToggleWatched}
          aria-pressed={watched}
          title={watched ? "Pulsa para desmarcar · tecla V" : "Tecla V"}
          onAnimationEnd={(e) => e.target === e.currentTarget && setCelebrate(false)}
          className={`ec-mark ec-focus text-base sm:text-lg ${celebrate ? "is-celebrating" : ""}`}
        >
          <svg viewBox="0 0 24 24" aria-hidden className="ec-check h-5 w-5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4.5 12.5l5 5 10-11" />
          </svg>
          <span className="ec-labels">
            <span className="ec-label-off">Marcar visto</span>
            <span className="ec-label-on" aria-hidden={!watched}>Visto</span>
          </span>
        </button>
        <button onClick={onNext} disabled={!nextLabel} aria-label={nextLabel ? `Siguiente: ${nextLabel}` : "No hay siguiente"} title="Tecla →" className="ec-round ec-focus">
          <SkipIcon dir={1} />
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {!watched && (
          <button onClick={onToggleHalf} aria-pressed={status === "in_progress"} className="ec-pill ec-focus">
            <HalfIcon className="ec-half" /> A medias
          </button>
        )}
        <button onClick={onDetails} className="ec-pill ec-focus">
          Detalles
        </button>
      </div>
    </div>
  );
}
