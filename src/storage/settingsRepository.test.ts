// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { StorageWriteError } from './ideaRepository';
import {
  SETTINGS_STORAGE_KEY,
  createInMemorySettingsRepository,
  createLocalStorageSettingsRepository,
} from './settingsRepository';

afterEach(() => {
  vi.restoreAllMocks();
  window.localStorage.clear();
});

describe('createLocalStorageSettingsRepository', () => {
  it('T11-R1: load() returns null for empty storage', () => {
    const repo = createLocalStorageSettingsRepository(window.localStorage);
    expect(repo.load()).toBeNull();
  });

  it('T11-R2: save() writes JSON under ideas.settings.v1 and load() returns it', () => {
    const repo = createLocalStorageSettingsRepository(window.localStorage);
    repo.save({ theme: 'dark', accent: 'zielen' });
    expect(SETTINGS_STORAGE_KEY).toBe('ideas.settings.v1');
    expect(window.localStorage.getItem('ideas.settings.v1')).toBe(
      '{"theme":"dark","accent":"zielen"}',
    );
    expect(repo.load()).toEqual({ theme: 'dark', accent: 'zielen' });
  });

  it('T11-R3: unreadable JSON → load() returns null and leaves the value untouched', () => {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, '{oops');
    const repo = createLocalStorageSettingsRepository(window.localStorage);
    expect(repo.load()).toBeNull();
    expect(window.localStorage.getItem(SETTINGS_STORAGE_KEY)).toBe('{oops');
  });

  it('T11-R4: setItem failure → save() throws StorageWriteError', () => {
    const storage = window.localStorage;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Quota exceeded', 'QuotaExceededError');
    });
    const repo = createLocalStorageSettingsRepository(storage);
    expect(() => repo.save({ theme: 'light', accent: 'grafit' })).toThrow(StorageWriteError);
  });

  it('load() returns null when getItem throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Denied', 'SecurityError');
    });
    const repo = createLocalStorageSettingsRepository(window.localStorage);
    expect(repo.load()).toBeNull();
  });
});

describe('createInMemorySettingsRepository', () => {
  it('T11-R1: load() returns null without initial value', () => {
    expect(createInMemorySettingsRepository().load()).toBeNull();
  });

  it('T11-R2: save() then load() returns saved settings; initial value is returned as given', () => {
    const repo = createInMemorySettingsRepository({ theme: 'light', accent: 'x' });
    expect(repo.load()).toEqual({ theme: 'light', accent: 'x' });
    repo.save({ theme: 'dark', accent: 'zielen' });
    expect(repo.load()).toEqual({ theme: 'dark', accent: 'zielen' });
  });
});
