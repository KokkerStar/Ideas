export type ThemePreference = 'system' | 'light' | 'dark';
export type AccentName = 'granat' | 'zielen' | 'sliwka' | 'terakota' | 'grafit';
export type AppSettings = { theme: ThemePreference; accent: AccentName };

export const THEME_PREFERENCES: readonly ThemePreference[] = ['system', 'light', 'dark'];
export const ACCENT_NAMES: readonly AccentName[] = [
  'granat',
  'zielen',
  'sliwka',
  'terakota',
  'grafit',
];
export const DEFAULT_SETTINGS: AppSettings = { theme: 'system', accent: 'granat' };

function isOneOf<T extends string>(options: readonly T[], value: unknown): value is T {
  return typeof value === 'string' && (options as readonly string[]).includes(value);
}

/** Zawsze poprawne ustawienia: każde nieznane/brakujące pole → wartość domyślna tego pola; nadmiarowe pola pomijane. */
export function parseSettings(value: unknown): AppSettings {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return { ...DEFAULT_SETTINGS };
  }
  const record = value as Record<string, unknown>;
  return {
    theme: isOneOf(THEME_PREFERENCES, record.theme) ? record.theme : DEFAULT_SETTINGS.theme,
    accent: isOneOf(ACCENT_NAMES, record.accent) ? record.accent : DEFAULT_SETTINGS.accent,
  };
}
