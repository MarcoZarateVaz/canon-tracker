import { useState, type ReactNode } from "react";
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

const ICON = {
  prev: <path d="M6 5h2v14H6zM20 5v14L9.5 12z" fill="currentColor" />,
  next: <path d="M16 5h2v14h-2zM4 5v14l10.5-7z" fill="currentColor" />,
  half: (
    <>
      <circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path d="M12 11v5.5M12 7.6v.1" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </>
  ),
};

function Tool({ icon, label, nudge, ...rest }: { icon: ReactNode; label: string; nudge?: string } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button {...rest} className="ec-tool ec-focus" style={nudge ? ({ "--ec-nudge": nudge, "--ec-lift": "0px" } as React.CSSProperties) : undefined}>
      <svg viewBox="0 0 24 24" aria-hidden>
        {icon}
      </svg>
      {label}
    </button>
  );
}

interface Props {
  status: WatchStatus;
  /** El botón «Ver episodio» (o null si el episodio no tiene enlace). */
  watch: ReactNode;
  prevLabel: string | null;
  nextLabel: string | null;
  onPrev: () => void;
  onNext: () => void;
  onToggleWatched: () => void;
  onToggleHalf: () => void;
  onDetails: () => void;
  /** Etiqueta del botón «a medias» (p. ej. «Min 12» cuando ya hay minuto apuntado). */
  halfLabel?: string;
}

/** [Ver episodio][Marcar visto] y debajo una barra de iconos. Estilos y animaciones en index.css (.ec-*). */
export function EpisodeControls({ status, watch, prevLabel, nextLabel, onPrev, onNext, onToggleWatched, onToggleHalf, onDetails, halfLabel = "A medias" }: Props) {
  const watched = status === "watched";
  // La celebración se lanza al pulsar (no al cambiar el estado): al marcar, la portada pasa al siguiente episodio.
  const [celebrate, setCelebrate] = useState(false);

  return (
    <div className="mt-6 max-w-md">
      <div className={`grid gap-3 ${watch ? "grid-cols-2" : "grid-cols-1"}`}>
        {watch}
        <button
          onClick={() => {
            if (!watched) setCelebrate(true);
            onToggleWatched();
          }}
          aria-pressed={watched}
          title={watched ? "Pulsa para desmarcar · tecla V" : "Tecla V"}
          onAnimationEnd={(e) => e.target === e.currentTarget && setCelebrate(false)}
          className={`ec-btn ec-mark ec-focus text-[15px] ${watch ? "" : "ec-solo"} ${celebrate ? "is-celebrating" : ""}`}
        >
          <svg viewBox="0 0 24 24" aria-hidden className="ec-check h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4.5 12.5l5 5 10-11" />
          </svg>
          <span className="ec-labels">
            <span className="ec-label-off">Marcar visto</span>
            <span className="ec-label-on" aria-hidden={!watched}>
              Visto
            </span>
          </span>
        </button>
      </div>
      <div className="mt-3 grid grid-cols-4 gap-1">
        <Tool icon={ICON.prev} label="Anterior" nudge="-3px" onClick={onPrev} disabled={!prevLabel} aria-label={prevLabel ? `Anterior: ${prevLabel}` : "No hay anterior"} title="Tecla ←" />
        <Tool icon={ICON.half} label={halfLabel} onClick={onToggleHalf} disabled={watched} aria-pressed={status === "in_progress"} aria-label={status === "in_progress" ? `A medias, ${halfLabel.toLowerCase()}: cambiar` : "A medias"} />
        <Tool icon={ICON.info} label="Detalles" onClick={onDetails} />
        <Tool icon={ICON.next} label="Siguiente" nudge="3px" onClick={onNext} disabled={!nextLabel} aria-label={nextLabel ? `Siguiente: ${nextLabel}` : "No hay siguiente"} title="Tecla →" />
      </div>
    </div>
  );
}
