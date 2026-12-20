import type { Episode, ProgressMap, WatchStatus } from "../domain/schema";

export type QuickFilter = "all" | "canon" | "mixed" | "filler" | "unwatched";

export const QUICK_FILTERS: { id: QuickFilter; label: string }[] = [
  { id: "all", label: "Todos" },
  { id: "canon", label: "Solo canon" },
  { id: "mixed", label: "Mixtos" },
  { id: "filler", label: "Relleno" },
  { id: "unwatched", label: "No vistos" },
];

export function statusOf(progress: ProgressMap, episodeId: string): WatchStatus {
  return progress[episodeId]?.status ?? "pending";
}

export function matchesQuickFilter(ep: Episode, filter: QuickFilter, progress: ProgressMap): boolean {
  switch (filter) {
    case "all":
      return true;
    case "canon":
      return ep.canonStatus === "canon";
    case "mixed":
      return ep.canonStatus === "mixed";
    case "filler":
      return ep.canonStatus === "filler";
    case "unwatched":
      return statusOf(progress, ep.id) !== "watched";
  }
}

export function applyQuickFilter(eps: Episode[], filter: QuickFilter, progress: ProgressMap): Episode[] {
  return eps.filter((e) => matchesQuickFilter(e, filter, progress));
}
