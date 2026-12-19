import { describe, expect, it } from 'vitest';
import { ACCENT_NAMES, DEFAULT_SETTINGS, THEME_PREFERENCES, parseSettings } from './settings';

describe('parseSettings', () => {
  it('T11-P1: returns defaults for null, string and array', () => {
    expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings('x')).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings([])).toEqual(DEFAULT_SETTINGS);
    expect(DEFAULT_SETTINGS).toEqual({ theme: 'system', accent: 'granat' });
  });

  it('T11-P2: replaces only unknown or missing fields with defaults', () => {
    expect(parseSettings({ theme: 'dark', accent: 'róż' })).toEqual({
      theme: 'dark',
      accent: 'granat',
    });
    expect(parseSettings({ accent: 'sliwka' })).toEqual({ theme: 'system', accent: 'sliwka' });
  });

  it('T11-P3: drops extra fields', () => {
    const result = parseSettings({ theme: 'light', accent: 'grafit', extra: 1 });
    expect(Object.keys(result).sort()).toEqual(['accent', 'theme']);
    expect(result).toEqual({ theme: 'light', accent: 'grafit' });
  });

  it('T11-P4: exposes theme preferences and accent names in order', () => {
    expect(THEME_PREFERENCES).toEqual(['system', 'light', 'dark']);
    expect(ACCENT_NAMES).toEqual(['granat', 'zielen', 'sliwka', 'terakota', 'grafit']);
  });
});
