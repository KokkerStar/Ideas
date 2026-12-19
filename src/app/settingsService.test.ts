import { describe, expect, it, vi } from 'vitest';
import { parseSettings } from '../domain';
import { StorageWriteError, createInMemorySettingsRepository } from '../storage';
import { createSettingsService } from './settingsService';

describe('createSettingsService', () => {
  it('T11-V1: get() returns parseSettings of the stored value', () => {
    const initial = { theme: 'dark', accent: 'róż' };
    const service = createSettingsService({ repo: createInMemorySettingsRepository(initial) });
    expect(service.get()).toEqual(parseSettings(initial));
  });

  it('T11-V2: update() changes state, notifies once and saves', () => {
    const repo = createInMemorySettingsRepository();
    const service = createSettingsService({ repo });
    const listener = vi.fn();
    service.subscribe(listener);

    expect(service.update({ theme: 'dark' })).toEqual({ ok: true });
    expect(service.get().theme).toBe('dark');
    expect(listener).toHaveBeenCalledTimes(1);
    expect(repo.load()).toEqual({ theme: 'dark', accent: 'granat' });
  });

  it('T11-V3: save failure → { ok: false }, state still changed, listener notified once', () => {
    const repo = createInMemorySettingsRepository();
    repo.save = () => {
      throw new StorageWriteError('nope');
    };
    const service = createSettingsService({ repo });
    const listener = vi.fn();
    service.subscribe(listener);

    expect(service.update({ theme: 'dark' })).toEqual({ ok: false });
    expect(service.get().theme).toBe('dark');
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('T11-V4: get() is referentially stable; same value → no save and no notification', () => {
    const repo = createInMemorySettingsRepository({ theme: 'light', accent: 'zielen' });
    const saveSpy = vi.spyOn(repo, 'save');
    const service = createSettingsService({ repo });
    const listener = vi.fn();
    const unsubscribe = service.subscribe(listener);

    const first = service.get();
    expect(service.get()).toBe(first);
    expect(service.update({ theme: 'light', accent: 'zielen' })).toEqual({ ok: true });
    expect(service.get()).toBe(first);
    expect(saveSpy).not.toHaveBeenCalled();
    expect(listener).not.toHaveBeenCalled();

    unsubscribe();
    service.update({ accent: 'grafit' });
    expect(listener).not.toHaveBeenCalled();
    expect(service.get()).not.toBe(first);
  });
});
