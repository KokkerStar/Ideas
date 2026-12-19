import { useSyncExternalStore } from 'react';
import { type SettingsService } from '../app';
import { type AppSettings } from '../domain';

export function useSettings(service: SettingsService): AppSettings {
  return useSyncExternalStore(service.subscribe, service.get);
}
