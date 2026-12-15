import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createIdeaService } from './app';
import { createLocalStorageIdeaRepository } from './storage';
import App from './ui/App';

const repo = createLocalStorageIdeaRepository(window.localStorage);
const ideaService = createIdeaService({
  repo,
  now: Date.now,
  newId: () => crypto.randomUUID(),
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App ideaService={ideaService} />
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
