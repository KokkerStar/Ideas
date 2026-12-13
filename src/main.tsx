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
