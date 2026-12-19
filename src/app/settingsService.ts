import { parseSettings, type AppSettings } from '../domain';
import { type SettingsRepository } from '../storage';

export type SettingsService = {
  /** parseSettings(repo.load()) przy tworzeniu; potem bieżący stan w pamięci. Ta sama referencja do kolejnej zmiany. */
  get(): AppSettings;
  /** Stan w pamięci zmieniony i listenerzy powiadomieni zawsze; potem repo.save. Błąd zapisu → { ok: false } (ustawienie działa do zamknięcia strony). Brak zmiany → { ok: true } bez zapisu i powiadomienia. */
  update(patch: Partial<AppSettings>): { ok: true } | { ok: false };
  subscribe(listener: () => void): () => void;
};

export function createSettingsService(deps: { repo: SettingsRepository }): SettingsService {
  const listeners = new Set<() => void>();
  let current = parseSettings(deps.repo.load());

  return {
    get() {
      return current;
    },

    update(patch) {
      const next: AppSettings = {
        theme: patch.theme ?? current.theme,
        accent: patch.accent ?? current.accent,
      };
      if (next.theme === current.theme && next.accent === current.accent) {
        return { ok: true };
      }

      current = next;
      for (const listener of listeners) {
        listener();
      }

      try {
        deps.repo.save(next);
        return { ok: true };
      } catch {
        return { ok: false };
      }
    },

    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
