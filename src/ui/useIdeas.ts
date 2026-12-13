import { useEffect, useState } from 'react';
import { type IdeaService } from '../app';
import { type Idea } from '../domain';

export type IdeasState =
  { state: 'loading' } | { state: 'ready'; ideas: Idea[] } | { state: 'error' };

export function useIdeas(service: IdeaService): IdeasState {
  const [result, setResult] = useState<IdeasState>({ state: 'loading' });

  useEffect(() => {
    let cancelled = false;
    let latestRequest = 0;

    async function load() {
      const requestId = ++latestRequest;
      try {
        const ideas = await service.list();
        if (!cancelled && requestId === latestRequest) {
          setResult({ state: 'ready', ideas });
        }
      } catch {
        if (!cancelled && requestId === latestRequest) {
          setResult({ state: 'error' });
        }
      }
    }

    void load();
    const unsubscribe = service.subscribe(() => {
      void load();
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [service]);

  return result;
}
