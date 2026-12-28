/**
 * Repositorio de user_progress. Implementación local (localStorage), detrás de una
 * interfaz para poder cambiarla por una API/SQLite sin tocar la UI.
 */
import { ProgressEntry, type ProgressMap } from "../domain/schema";
import onePaceIds20261228 from "./migrations/one-pace-ids-2026-12-28.json";

export interface ProgressRepository {
  load(showId: string): ProgressMap;
  save(showId: string, progress: ProgressMap): void;
}

const key = (showId: string) => `canon-tracker:progress:${showId}`;

/**
 * Ids antiguos por posición (`one-pace:89`) -> ids estables actuales (`one-pace:skypiea-04`).
 * Hasta el 28-12-2026 One Pace se guardaba por número global, que se desplaza al publicar episodios.
 */
const LEGACY_BY_NUMBER: Record<string, string[]> = { "one-pace": onePaceIds20261228 };
function currentId(showId: string, id: string): string {
  const n = /^[a-z0-9-]+:(\d+)$/.exec(id)?.[1];
  return (n && LEGACY_BY_NUMBER[showId]?.[Number(n) - 1]) || id;
}

export class LocalStorageProgressRepository implements ProgressRepository {
  constructor(private readonly storage: Pick<Storage, "getItem" | "setItem"> = window.localStorage) {}

  /** Conserva las entradas válidas. Si algo no se puede leer, guarda una copia del original antes de que se pise. */
  load(showId: string): ProgressMap {
    const raw = this.storage.getItem(key(showId));
    if (!raw) return {};
    let data: unknown;
    try {
      data = JSON.parse(raw);
    } catch {
      data = null;
    }
    const out: ProgressMap = {};
    let dropped = data === null || typeof data !== "object";
    let migrated = false;
    for (const [k, v] of Object.entries(data ?? {})) {
      const entry = ProgressEntry.safeParse(v);
      if (!entry.success) {
        dropped = true;
        continue;
      }
      const id = currentId(showId, k);
      migrated ||= id !== k;
      out[id] = { ...entry.data, episodeId: id };
    }
    if (dropped) this.storage.setItem(`${key(showId)}:backup`, raw);
    if (migrated) this.save(showId, out);
    return out;
  }

  save(showId: string, progress: ProgressMap): void {
    this.storage.setItem(key(showId), JSON.stringify(progress));
  }
}

export interface Settings {
  spoilerFree: boolean;
  skipFiller: boolean;
}
const SETTINGS_KEY = "canon-tracker:settings";
const DEFAULT_SETTINGS: Settings = { spoilerFree: true, skipFiller: false };

export function loadSettings(): Settings {
  try {
    return { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? "{}") };
  } catch {
    return DEFAULT_SETTINGS;
  }
}
export function saveSettings(s: Settings) {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
}

/** Copia de seguridad: todo el progreso (todas las series) y los ajustes, en un JSON. */
const BACKUP_FORMAT = "canon-tracker-backup";
const PROGRESS_PREFIX = "canon-tracker:progress:";

export function exportBackup(storage: Pick<Storage, "getItem" | "key" | "length"> = localStorage, now = new Date()): string {
  const repo = new LocalStorageProgressRepository(storage as Storage);
  const progress: Record<string, ProgressMap> = {};
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i);
    if (!k?.startsWith(PROGRESS_PREFIX) || k.endsWith(":backup")) continue;
    const showId = k.slice(PROGRESS_PREFIX.length);
    progress[showId] = repo.load(showId);
  }
  return JSON.stringify({ format: BACKUP_FORMAT, version: 1, exportedAt: now.toISOString(), progress }, null, 1);
}

/**
 * Restaura una copia sin perder nada: se mezcla con el progreso actual y, si un episodio está
 * en los dos, gana la marca más reciente. Devuelve cuántos episodios se han añadido o cambiado.
 */
export function importBackup(json: string, storage: Pick<Storage, "getItem" | "setItem"> = localStorage): number {
  const data = JSON.parse(json);
  if (data?.format !== BACKUP_FORMAT || typeof data.progress !== "object") throw new Error("No es una copia de seguridad de Canon Tracker.");
  const repo = new LocalStorageProgressRepository(storage);
  let changed = 0;
  for (const [showId, raw] of Object.entries(data.progress as Record<string, unknown>)) {
    if (!/^[a-z0-9-]+$/.test(showId) || !raw || typeof raw !== "object") continue;
    const current = repo.load(showId);
    for (const v of Object.values(raw)) {
      const e = ProgressEntry.safeParse(v);
      if (!e.success) continue;
      const have = current[e.data.episodeId];
      if (have && have.updatedAt >= e.data.updatedAt) continue;
      current[e.data.episodeId] = e.data;
      changed++;
    }
    repo.save(showId, current);
  }
  return changed;
}
