/**
 * Repositorio de user_progress. Implementación local (localStorage), detrás de una
 * interfaz para poder cambiarla por una API/SQLite sin tocar la UI.
 */
import { ProgressEntry, type ProgressMap } from "../domain/schema";
import { z } from "zod";

export interface ProgressRepository {
  load(showId: string): ProgressMap;
  save(showId: string, progress: ProgressMap): void;
}

const Stored = z.record(z.string(), ProgressEntry);
const key = (showId: string) => `canon-tracker:progress:${showId}`;

export class LocalStorageProgressRepository implements ProgressRepository {
  constructor(private readonly storage: Pick<Storage, "getItem" | "setItem"> = window.localStorage) {}
  load(showId: string): ProgressMap {
    try {
      const raw = this.storage.getItem(key(showId));
      return raw ? Stored.parse(JSON.parse(raw)) : {};
    } catch {
      return {};
    }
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
