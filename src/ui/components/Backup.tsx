import { useEffect, useRef, useState } from "react";
import { exportBackup, importBackup } from "../../data/progressStore";

const LAST_EXPORT_KEY = "canon-tracker:last-export";
const daysSince = (iso: string) => Math.floor((Date.now() - Date.parse(iso)) / 86_400_000);

/** Descarga la copia y apunta la fecha. Devuelve esa fecha (ISO). */
function downloadBackup(): string {
  const now = new Date();
  const url = URL.createObjectURL(new Blob([exportBackup(localStorage, now)], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `canon-tracker-${now.toISOString().slice(0, 10)}.json`;
  a.click();
  // Safari cancela la descarga si el enlace se revoca en el acto.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  localStorage.setItem(LAST_EXPORT_KEY, now.toISOString());
  return now.toISOString();
}

/** Copia obligatoria cada miércoles: se pide desde el miércoles (hora local) hasta que se haga. */
export function backupDue(lastExport: string | null, now: Date, hasProgress: boolean): boolean {
  if (!hasProgress) return false;
  const wed = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 4) % 7)); // último miércoles 00:00
  return !lastExport || new Date(lastExport) < wed;
}

/** Pantalla que bloquea la app hasta exportar la copia semanal. */
const isDue = () =>
  backupDue(
    localStorage.getItem(LAST_EXPORT_KEY),
    new Date(),
    Object.keys(localStorage).some((k) => k.startsWith("canon-tracker:progress:") && !k.endsWith(":backup") && localStorage.getItem(k) !== "{}"),
  );

export function BackupGate() {
  const [due, setDue] = useState(isDue);
  // Android deja la app abierta en segundo plano: se vuelve a mirar cada vez que pasa a primer plano.
  useEffect(() => {
    const check = () => document.visibilityState === "visible" && setDue(isDue());
    document.addEventListener("visibilitychange", check);
    return () => document.removeEventListener("visibilitychange", check);
  }, []);
  if (!due) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-6 backdrop-blur" role="alertdialog" aria-modal="true" aria-labelledby="gate-title">
      <div className="max-w-sm rounded-2xl border border-slate-700 bg-slate-900 p-6 text-center shadow-2xl">
        <div className="text-4xl">💾</div>
        <h2 id="gate-title" className="mt-3 text-xl font-semibold">Miércoles de copia de seguridad</h2>
        <p className="mt-2 text-sm text-slate-300">
          Descarga la copia de tu progreso para seguir. Guárdala fuera del móvil (Drive, correo…): si pierdes el móvil o se borran los datos del navegador, la recuperas con «Importar».
        </p>
        <button
          autoFocus
          onClick={() => {
            downloadBackup();
            setDue(false);
          }}
          className="mt-5 w-full rounded-full bg-white px-5 py-3 font-semibold text-slate-950 hover:bg-slate-200"
        >
          Descargar copia y continuar
        </button>
      </div>
    </div>
  );
}

/** Exportar/importar el progreso de todas las series: hoy solo vive en este navegador. */
export function Backup({ onImported }: { onImported: () => void }) {
  const file = useRef<HTMLInputElement>(null);
  const [lastExport, setLastExport] = useState(() => localStorage.getItem(LAST_EXPORT_KEY));
  const [msg, setMsg] = useState<string | null>(null);

  const doExport = () => {
    setLastExport(downloadBackup());
    setMsg("Copia descargada. Guárdala fuera del móvil (Drive, correo…).");
  };

  const doImport = async (f: File) => {
    try {
      const n = importBackup(await f.text());
      setMsg(n ? `Copia restaurada: ${n} episodios recuperados.` : "La copia no tenía nada nuevo: tu progreso ya estaba al día.");
      onImported();
    } catch (e) {
      setMsg(`No se pudo restaurar: ${(e as Error).message}`);
    }
  };

  const old = !lastExport || daysSince(lastExport) >= 30;
  return (
    <section aria-label="Copia de seguridad" className="rounded-xl border border-slate-800 bg-slate-900/40 p-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold">Copia de seguridad</h2>
          <p className={`text-xs ${old ? "text-amber-300" : "text-slate-500"}`}>
            Obligatoria cada miércoles.{" "}
            {lastExport
              ? `Última copia: ${daysSince(lastExport) === 0 ? "hoy" : `hace ${daysSince(lastExport)} días`}.`
              : "Nunca has hecho una copia."}{" "}
            Tu progreso solo se guarda en este navegador.
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={doExport} className="rounded-full bg-white px-4 py-2 font-medium text-slate-950 hover:bg-slate-200">
            Exportar
          </button>
          <button
            onClick={() => file.current?.click()}
            className="rounded-full px-4 py-2 text-slate-200 ring-1 ring-inset ring-slate-700 hover:bg-slate-800"
          >
            Importar
          </button>
          <input
            ref={file}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void doImport(f);
              e.target.value = "";
            }}
          />
        </div>
      </div>
      {msg && <p className="mt-2 text-xs text-slate-300" role="status">{msg}</p>}
    </section>
  );
}
