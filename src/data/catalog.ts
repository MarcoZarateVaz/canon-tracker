/**
 * Catálogo de series. Los JSON los genera `npm run import` en src/data/generated.
 * Se cargan bajo demanda (code-splitting) para que añadir series no engorde el bundle inicial.
 */
import { ShowDataset } from "../domain/schema";
import index from "./generated/index.json";

export interface ShowIndexEntry {
  id: string;
  title: string;
  status: "complete" | "partial" | "placeholder";
  episodes: number;
  /** Serie con la que se sincroniza el progreso (sus episodios guardan `equivalent`). */
  linkedTo?: string;
}

export const DEFAULT_SHOW_ID = "one-piece";
export const showIndex = index as ShowIndexEntry[];

const loaders = import.meta.glob<{ default: unknown }>(["./generated/*.json", "!./generated/index.json"]);

export async function loadShow(id: string): Promise<ShowDataset> {
  const loader = loaders[`./generated/${id}.json`];
  if (!loader) throw new Error(`Serie no encontrada: ${id}. Ejecuta npm run import.`);
  const mod = await loader();
  return ShowDataset.parse(mod.default);
}
