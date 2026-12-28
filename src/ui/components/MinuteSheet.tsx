import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

interface Props {
  episodeLabel: string;
  /** Minuto guardado, si ya estaba «a medias». */
  initial?: number;
  editing: boolean;
  onSave: (minute: number) => void;
  onClear: () => void;
  onClose: () => void;
}

/** Hoja (abajo en el móvil, centrada en pantallas anchas) para apuntar en qué minuto te quedaste. */
export function MinuteSheet({ episodeLabel, initial, editing, onSave, onClear, onClose }: Props) {
  const [value, setValue] = useState(initial === undefined ? "" : String(initial));
  const [closing, setClosing] = useState<null | (() => void)>(null);
  const minute = Number(value);
  const valid = value !== "" && Number.isInteger(minute) && minute >= 0 && minute <= 999;
  // Cierra con la animación de salida y después ejecuta la acción.
  const close = (then: () => void = () => {}) => setClosing(() => then);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const step = (d: number) => setValue((v) => String(Math.min(999, Math.max(0, (Number(v) || 0) + d))));

  // Portal al body: la página tiene animación con transform y encerraría a un «fixed».
  return createPortal(
    <div
      className={`ec-backdrop fixed inset-0 z-50 flex items-end justify-center bg-black/60 sm:items-center ${closing ? "is-closing" : ""}`}
      onClick={() => close()}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="minute-title"
        onClick={(e) => e.stopPropagation()}
        onAnimationEnd={(e) => {
          if (closing && e.target === e.currentTarget) {
            closing();
            onClose();
          }
        }}
        onSubmit={(e) => {
          e.preventDefault();
          if (valid) close(() => onSave(minute));
        }}
        className={`ec-pop-sheet w-full max-w-sm rounded-t-3xl border border-white/10 bg-slate-900/95 p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-2xl backdrop-blur sm:rounded-3xl ${closing ? "is-closing" : ""}`}
      >
        <div aria-hidden className="mx-auto mb-4 h-1 w-10 rounded-full bg-white/20 sm:hidden" />
        <p className="text-xs uppercase tracking-[0.18em] text-white/50">{episodeLabel}</p>
        <h2 id="minute-title" className="mt-1 text-xl font-semibold">¿En qué minuto te quedaste?</h2>

        <div className="mt-5 flex items-center justify-center gap-3">
          <button type="button" onClick={() => step(-1)} aria-label="Un minuto menos" className="ec-step ec-focus">
            −
          </button>
          <label className="flex items-baseline gap-2">
            <input
              autoFocus
              type="number"
              inputMode="numeric"
              min={0}
              max={999}
              value={value}
              onChange={(e) => setValue(e.target.value.replace(/\D/g, "").slice(0, 3))}
              placeholder="0"
              aria-label="Minuto"
              className="w-24 rounded-2xl border border-white/15 bg-white/5 py-3 text-center text-4xl font-bold tabular-nums text-white placeholder:text-white/20 focus:border-sky-400 focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
            />
            <span className="text-sm text-white/60">min</span>
          </label>
          <button type="button" onClick={() => step(1)} aria-label="Un minuto más" className="ec-step ec-focus">
            +
          </button>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3">
          <button type="button" onClick={() => close()} className="ec-btn ec-mark ec-focus text-[15px]">
            Cancelar
          </button>
          <button type="submit" disabled={!valid} className="ec-btn ec-watch ec-focus text-[15px] disabled:opacity-40">
            Guardar
          </button>
        </div>
        {editing && (
          <button type="button" onClick={() => close(onClear)} className="mt-3 w-full py-2 text-sm text-white/60 underline-offset-4 hover:text-white hover:underline">
            Quitar «a medias»
          </button>
        )}
      </form>
    </div>,
    document.body,
  );
}
