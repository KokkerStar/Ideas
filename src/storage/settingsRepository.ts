import { type AppSettings } from '../domain';
import { StorageWriteError } from './ideaRepository';

export const SETTINGS_STORAGE_KEY = 'ideas.settings.v1';

export interface SettingsRepository {
  /** Synchronicznie: wynik JSON.parse zapisu, null przy braku klucza albo nieczytelnym JSON. Nie rzuca. */
  load(): unknown;
  /** Synchronicznie; błąd setItem → StorageWriteError. */
  save(settings: AppSettings): void;
}

function serialize(settings: AppSettings): string {
  return JSON.stringify({ theme: settings.theme, accent: settings.accent });
}

export function createLocalStorageSettingsRepository(storage: Storage): SettingsRepository {
  return {
    load() {
      try {
        const raw = storage.getItem(SETTINGS_STORAGE_KEY);
        return raw === null ? null : (JSON.parse(raw) as unknown);
      } catch {
        return null;
      }
    },
    save(settings) {
      try {
        storage.setItem(SETTINGS_STORAGE_KEY, serialize(settings));
      } catch (error) {
        throw new StorageWriteError('Failed to write settings to storage', { cause: error });
      }
    },
  };
}

export function createInMemorySettingsRepository(initial?: unknown): SettingsRepository {
  let raw: string | null = initial === undefined ? null : JSON.stringify(initial);
  return {
    load() {
      return raw === null ? null : (JSON.parse(raw) as unknown);
    },
    save(settings) {
      raw = serialize(settings);
    },
  };
}
