import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createIdeaService, createSettingsService } from './app';
import {
  createLocalStorageIdeaRepository,
  createLocalStorageSettingsRepository,
  subscribeToExternalIdeaChanges,
} from './storage';
import App from './ui/App';
import { applyAppearance } from './ui/appearance';

const repo = createLocalStorageIdeaRepository(window.localStorage);
const ideaService = createIdeaService({
  repo,
  now: Date.now,
  newId: () => crypto.randomUUID(),
});

const settingsService = createSettingsService({
  repo: createLocalStorageSettingsRepository(window.localStorage),
});
applyAppearance(settingsService.get(), document.documentElement);

subscribeToExternalIdeaChanges(window, window.localStorage, () => {
  ideaService.refresh();
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App ideaService={ideaService} settingsService={settingsService} />
  </StrictMode>,
);

if (import.meta.env.PROD) {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      void navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }
  void navigator.storage?.persist?.().catch(() => {});
}
