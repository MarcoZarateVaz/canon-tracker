import type { Episode } from "../../domain/schema";
import { bestWatchLink } from "../../logic/watch";

/** Enlace para ver el episodio con el mejor idioma y calidad disponibles. No pinta nada si la serie no tiene enlaces. */
export function WatchButton({ episode, className = "" }: { episode: Episode; className?: string }) {
  const best = bestWatchLink(episode.watchLinks);
  if (!best) return null;
  return (
    <a href={best.link.url} target="_blank" rel="noopener noreferrer" className={`ec-cta ec-focus w-fit text-sm ${className}`}>
      <span className="shrink-0 font-semibold">
        Ver episodio <span aria-hidden className="ec-arrow">↗</span>
      </span>
      <span className="min-w-0 truncate">{best.label}</span>
      {!best.spanish && <span className="shrink-0 rounded bg-black/25 px-1.5 text-xs font-medium">sin español</span>}
    </a>
  );
}
