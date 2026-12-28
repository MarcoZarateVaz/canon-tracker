import { useRef, useState } from "react";
import { exportBackup, importBackup } from "../../data/progressStore";

const LAST_EXPORT_KEY = "canon-tracker:last-export";
const daysSince = (iso: string) => Math.floor((Date.now() - Date.parse(iso)) / 86_400_000);

/** Exportar/importar el progreso de todas las series: hoy solo vive en este navegador. */
export function Backup({ onImported }: { onImported: () => void }) {
  const file = useRef<HTMLInputElement>(null);
  const [lastExport, setLastExport] = useState(() => localStorage.getItem(LAST_EXPORT_KEY));
  const [msg, setMsg] = useState<string | null>(null);

  const doExport = () => {
    const now = new Date();
    const url = URL.createObjectURL(new Blob([exportBackup(localStorage, now)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `canon-tracker-${now.toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    localStorage.setItem(LAST_EXPORT_KEY, now.toISOString());
    setLastExport(now.toISOString());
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
