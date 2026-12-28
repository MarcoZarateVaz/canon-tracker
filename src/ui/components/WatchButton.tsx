import type { Episode } from "../../domain/schema";
import { bestWatchLink } from "../../logic/watch";

/** Enlace para ver el episodio con el mejor idioma y calidad disponibles. No pinta nada si la serie no tiene enlaces. */
export function WatchButton({ episode, className = "" }: { episode: Episode; className?: string }) {
  const best = bestWatchLink(episode.watchLinks);
  if (!best) return null;
  return (
    <a
      href={best.link.url}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex items-center gap-2 rounded-full bg-sky-500 px-5 py-2.5 text-sm font-semibold text-white shadow-lg transition hover:bg-sky-400 ${className}`}
    >
      <span>Ver episodio ↗</span>
      <span className="font-normal text-white/85">{best.label}</span>
      {!best.spanish && <span className="rounded bg-black/25 px-1.5 text-xs font-medium">sin español</span>}
    </a>
  );
}
