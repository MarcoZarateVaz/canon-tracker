import type { CanonStatus, Verification, WatchStatus } from "../../domain/schema";
import { CANON_STATUS_HINT, CANON_STATUS_LABEL, VERIFICATION_LABEL, WATCH_LABEL } from "../../domain/labels";

export const CANON_STYLE: Record<CanonStatus, { badge: string; dot: string; bar: string }> = {
  canon: { badge: "bg-emerald-500/15 text-emerald-300 ring-emerald-500/30", dot: "bg-emerald-400", bar: "bg-emerald-500" },
  mixed: { badge: "bg-amber-500/15 text-amber-300 ring-amber-500/30", dot: "bg-amber-400", bar: "bg-amber-500" },
  filler: { badge: "bg-rose-500/15 text-rose-300 ring-rose-500/30", dot: "bg-rose-400", bar: "bg-rose-500" },
  non_canon: { badge: "bg-violet-500/15 text-violet-300 ring-violet-500/30", dot: "bg-violet-400", bar: "bg-violet-500" },
};

export function CanonBadge({ status, size = "sm" }: { status: CanonStatus; size?: "sm" | "md" }) {
  return (
    <span
      title={CANON_STATUS_HINT[status]}
      className={`inline-flex items-center gap-1.5 rounded-full ring-1 ring-inset font-medium ${CANON_STYLE[status].badge} ${
        size === "md" ? "px-3 py-1 text-sm" : "px-2 py-0.5 text-xs"
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${CANON_STYLE[status].dot}`} />
      {CANON_STATUS_LABEL[status]}
    </span>
  );
}

export function VerificationBadge({ v }: { v: Verification }) {
  const style =
    v === "verified" || v === "imported"
      ? "text-sky-300 ring-sky-500/30"
      : v === "sample"
        ? "text-fuchsia-300 ring-fuchsia-500/30"
        : "text-slate-400 ring-slate-600";
  return <span className={`rounded px-1.5 py-0.5 text-[11px] ring-1 ring-inset ${style}`}>{VERIFICATION_LABEL[v]}</span>;
}

const WATCH_STYLE: Record<WatchStatus, string> = {
  pending: "border-slate-600 text-transparent hover:border-slate-400",
  in_progress: "border-sky-400 bg-sky-400/20 text-sky-300",
  watched: "border-emerald-400 bg-emerald-400 text-slate-950",
};
const WATCH_ICON: Record<WatchStatus, string> = { pending: "✓", in_progress: "◐", watched: "✓" };

/** Botón que rota pendiente -> visto -> en progreso -> pendiente. */
export function WatchToggle({ status, onChange }: { status: WatchStatus; onChange: (s: WatchStatus) => void }) {
  const next: Record<WatchStatus, WatchStatus> = { pending: "watched", watched: "in_progress", in_progress: "pending" };
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onChange(next[status]);
      }}
      title={`${WATCH_LABEL[status]} — clic para cambiar`}
      aria-label={`Estado: ${WATCH_LABEL[status]}`}
      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 text-xs font-bold transition ${WATCH_STYLE[status]}`}
    >
      {WATCH_ICON[status]}
    </button>
  );
}
