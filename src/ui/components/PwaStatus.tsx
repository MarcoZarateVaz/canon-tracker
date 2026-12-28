import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useRegisterSW } from "virtual:pwa-register/react";

/** Evento no estándar (Chromium) que permite mostrar un botón propio de "Instalar". */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

/**
 * Integra la PWA en la UI:
 * - Aviso de "nueva versión" (p. ej. dataset actualizado) con botón para recargar.
 * - Aviso de "lista para usar sin conexión" la primera vez.
 * - Botón "Instalar" donde el navegador lo permite.
 * - Indicador de modo sin conexión.
 * - Pide almacenamiento persistente para que el navegador no borre el progreso.
 */
export function PwaStatus() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, reg) {
      // Comprueba actualizaciones cada hora mientras la app está abierta.
      if (reg) setInterval(() => reg.update().catch(() => {}), 60 * 60 * 1000);
    },
  });
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [online, setOnline] = useState(() => navigator.onLine);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstallEvent(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => setInstallEvent(null);
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    navigator.storage?.persist?.().catch(() => {});
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  return (
    <>
      <div className="flex items-center gap-2">
        {!online && (
          <span className="rounded-full bg-slate-800 px-2.5 py-1 text-xs text-slate-300" title="Funciona con los datos guardados">
            Sin conexión
          </span>
        )}
        {installEvent && (
          <button
            onClick={async () => {
              await installEvent.prompt();
              await installEvent.userChoice;
              setInstallEvent(null);
            }}
            className="rounded-lg bg-sky-500 px-3 py-1.5 text-sm font-medium text-slate-950 hover:bg-sky-400"
          >
            Instalar app
          </button>
        )}
      </div>

      {/* Portal a <body>: dentro de la cabecera (backdrop-blur) un elemento "fixed" se posiciona
          respecto a la cabecera y tapaba las pestañas. */}
      {(needRefresh || offlineReady) &&
        createPortal(
        <div
          role="status"
          className="fixed inset-x-4 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-50 sm:bottom-4 mx-auto flex max-w-md items-center gap-3 rounded-xl border border-slate-700 bg-slate-900 p-4 text-sm shadow-2xl sm:inset-x-auto sm:right-4"
          style={{ marginBottom: "env(safe-area-inset-bottom)" }}
        >
          <span className="flex-1 text-slate-200">
            {needRefresh ? "Hay una versión nueva (puede incluir datos actualizados)." : "Lista para usarse sin conexión."}
          </span>
          {needRefresh && (
            <button
              onClick={() => updateServiceWorker(true)}
              className="rounded-md bg-sky-500 px-3 py-1.5 font-medium text-slate-950 hover:bg-sky-400"
            >
              Actualizar
            </button>
          )}
          <button
            onClick={() => {
              setNeedRefresh(false);
              setOfflineReady(false);
            }}
            className="rounded-md px-2 py-1.5 text-slate-400 hover:bg-slate-800"
            aria-label="Cerrar aviso"
          >
            ✕
          </button>
        </div>,
          document.body,
        )}
    </>
  );
}
