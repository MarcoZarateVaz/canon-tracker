import { useState } from "react";
import type { Episode, WatchStatus } from "../domain/schema";
import { EpisodeControls } from "./components/EpisodeControls";
import { WatchButton } from "./components/WatchButton";

const link = (lang: string, res: number) => ({ lang, type: "sub" as const, res, url: "https://onepace.net/" });
const EPISODES = [
  { label: "Skypiea 04", links: [link("es-419", 720)] },
  { label: "Skypiea 05", links: [link("es-419", 720), link("en", 1080)] },
  { label: "Skypiea 06", links: [link("en", 1080)] },
];

/** Banco de pruebas de los controles (#/demo): póster con degradado y todos los estados en vivo. */
export function ControlsDemo() {
  const [i, setI] = useState(1);
  const [status, setStatus] = useState<WatchStatus[]>(["watched", "pending", "pending"]);
  const set = (s: WatchStatus) => setStatus((st) => st.map((v, k) => (k === i ? s : v)));
  const ep = { watchLinks: EPISODES[i]!.links } as unknown as Episode;
  return (
    <main
      className="flex min-h-screen items-end p-4 sm:items-center sm:justify-center"
      style={{
        background:
          "linear-gradient(to top, #020617 25%, rgb(2 6 23 / 0.6) 60%, transparent), radial-gradient(120% 80% at 70% 10%, #6d28d9 0%, #1e3a8a 40%, #020617 80%)",
      }}
    >
      <div key={i} className="ec-swap w-full max-w-xl">
        <p className="text-xs uppercase tracking-[0.18em] text-white/60">Banco de pruebas · {EPISODES[i]!.label}</p>
        <h1 className="mt-1 text-3xl font-bold text-white">Controles del episodio</h1>
        <p className="mt-1 text-sm text-white/60">Estado: {status[i]} · prueba también con teclado (Tab) y con «reducir movimiento» del sistema.</p>
        <EpisodeControls
          status={status[i]!}
          watch={<WatchButton episode={ep} />}
          prevLabel={i > 0 ? EPISODES[i - 1]!.label : null}
          nextLabel={i < EPISODES.length - 1 ? EPISODES[i + 1]!.label : null}
          onPrev={() => setI((v) => Math.max(0, v - 1))}
          onNext={() => setI((v) => Math.min(EPISODES.length - 1, v + 1))}
          onToggleWatched={() => set(status[i] === "watched" ? "pending" : "watched")}
          onToggleHalf={() => set(status[i] === "in_progress" ? "pending" : "in_progress")}
          onDetails={() => alert("Detalles")}
        />
      </div>
    </main>
  );
}
