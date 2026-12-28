import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { formatTime } from "../../logic/progress";

/** Lo que suele durar la intro: el botón rápido salta a este punto. */
const INTRO_SECONDS = 105;

interface Props {
  episodeLabel: string;
  /** Segundo guardado, si ya estaba «a medias». */
  initial?: number;
  /** Tope en segundos y su explicación («Duración: unos 23 min»); null = sin tope. */
  limit: { seconds: number; hint: string } | null;
  editing: boolean;
  onSave: (seconds: number) => void;
  onClear: () => void;
  onClose: () => void;
}

/** Hoja (abajo en el móvil, centrada en pantallas anchas) para apuntar en qué minuto te quedaste. */
export function MinuteSheet({ episodeLabel, initial, limit, editing, onSave, onClear, onClose }: Props) {
  const [min, setMin] = useState(initial === undefined ? "" : String(Math.floor(initial / 60)));
  const [sec, setSec] = useState(initial === undefined ? "" : String(initial % 60).padStart(2, "0"));
  const [closing, setClosing] = useState<null | (() => void)>(null);
  const secRef = useRef<HTMLInputElement>(null);
  const max = limit?.seconds ?? 99 * 60 + 59;
  const total = Number(min || 0) * 60 + Number(sec || 0);
  const tooLong = total > max;
  const valid = (min !== "" || sec !== "") && Number(sec || 0) < 60 && !tooLong;
  const set = (s: number) => {
    const t = Math.min(max, Math.max(0, s));
    setMin(String(Math.floor(t / 60)));
    setSec(String(t % 60).padStart(2, "0"));
  };
  // Cierra con la animación de salida y después ejecuta la acción.
  const close = (then: () => void = () => {}) => setClosing(() => then);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);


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
          if (valid) close(() => onSave(total));
        }}
        className={`ec-pop-sheet w-full max-w-sm rounded-t-3xl border border-white/10 bg-slate-900/95 p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-2xl backdrop-blur sm:rounded-3xl ${closing ? "is-closing" : ""}`}
      >
        <div aria-hidden className="mx-auto mb-4 h-1 w-10 rounded-full bg-white/20 sm:hidden" />
        <p className="text-xs uppercase tracking-[0.18em] text-white/50">{episodeLabel}</p>
        <h2 id="minute-title" className="mt-1 text-xl font-semibold">¿En qué momento te quedaste?</h2>

        <div className="mt-5 flex items-center justify-center gap-3">
          <button type="button" onClick={() => set(total - 60)} aria-label="Un minuto menos" className="ec-step ec-focus">
            −
          </button>
          <div className="flex items-center gap-1" role="group" aria-label="Tiempo">
            <input
              autoFocus
              inputMode="numeric"
              value={min}
              onChange={(e) => {
                const v = e.target.value.replace(/\D/g, "").slice(0, 2);
                setMin(v);
                // Con dos dígitos ya no caben más minutos (ningún episodio pasa de 99): salta a los segundos.
                if (v.length === 2) secRef.current?.select();
              }}
              placeholder="0"
              aria-label="Minutos"
              className={`ec-time ${tooLong ? "is-invalid" : ""}`}
            />
            <span aria-hidden className="text-3xl font-bold text-white/40">:</span>
            <input
              ref={secRef}
              inputMode="numeric"
              value={sec}
              onChange={(e) => setSec(e.target.value.replace(/\D/g, "").slice(0, 2))}
              onBlur={() => sec !== "" && setSec(sec.padStart(2, "0"))}
              placeholder="00"
              aria-label="Segundos"
              className={`ec-time ${tooLong || Number(sec) > 59 ? "is-invalid" : ""}`}
            />
          </div>
          <button type="button" onClick={() => set(total + 60)} aria-label="Un minuto más" className="ec-step ec-focus">
            +
          </button>
        </div>
        <p className={`mt-2 min-h-5 text-center text-xs ${tooLong || Number(sec) > 59 ? "text-rose-300" : "text-white/50"}`} aria-live="polite">
          {Number(sec) > 59
            ? "Los segundos van de 00 a 59."
            : tooLong
              ? `${limit?.hint}: no puede pasar de ${formatTime(max)}.`
              : (limit?.hint ?? "")}
        </p>
        <div className="mt-3 flex justify-center">
          <button type="button" onClick={() => set(INTRO_SECONDS)} className="ec-chip ec-focus">
            ⏭ {formatTime(INTRO_SECONDS)} · después de la intro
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
