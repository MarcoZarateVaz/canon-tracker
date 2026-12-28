import type { Episode } from "../../domain/schema";
import { bestWatchLink } from "../../logic/watch";

/** Enlace para ver el episodio con el mejor idioma y calidad disponibles. No pinta nada si la serie no tiene enlaces. */
export function WatchButton({ episode, className = "" }: { episode: Episode; className?: string }) {
  const best = bestWatchLink(episode.watchLinks);
  if (!best) return null;
  return (
    <a href={best.link.url} target="_blank" rel="noopener noreferrer" className={`ec-btn ec-watch ec-focus min-w-0 ${className}`}>
      <span className="flex min-w-0 flex-col items-start leading-tight">
        <span className="text-[15px]">
          Ver episodio <span aria-hidden className="ec-arrow">↗</span>
        </span>
        <span className="max-w-full truncate text-[11px] font-medium text-slate-600">
          {best.spanish ? best.label : `Sin español · ${best.label}`}
        </span>
      </span>
    </a>
  );
}
