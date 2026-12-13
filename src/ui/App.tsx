import { useCallback, useRef } from 'react';
import { type IdeaService } from '../app';
import { IdeaCard } from './IdeaCard';
import { QuickAdd } from './QuickAdd';
import { UI_MESSAGES } from './messages';
import { useIdeas } from './useIdeas';
import './App.css';

export default function App({ ideaService }: { ideaService: IdeaService }) {
  const ideasState = useIdeas(ideaService);
  const boardSectionRef = useRef<HTMLElement>(null);

  const handleIdeaDeleted = useCallback(() => {
    boardSectionRef.current?.focus();
  }, []);

  return (
    <main className="app">
      <header className="app-header">
        <h1 className="app-title" translate="no">
          {UI_MESSAGES.appTitle}
        </h1>
      </header>

      {ideasState.state === 'loading' ? (
        <p className="board-status" role="status">
          {UI_MESSAGES.loading}
        </p>
      ) : ideasState.state === 'error' ? (
        <div className="board-alert" role="alert">
          <p className="board-alert__text">{UI_MESSAGES.readError}</p>
        </div>
      ) : (
        <>
          <QuickAdd ideaService={ideaService} />
          <section
            ref={boardSectionRef}
            className="board-section"
            tabIndex={-1}
            aria-label={UI_MESSAGES.boardLabel}
          >
            {ideasState.ideas.length === 0 ? (
              <p className="board-empty">{UI_MESSAGES.emptyBoard}</p>
            ) : (
              <ul className="board-grid">
                {ideasState.ideas.map((idea) => (
                  <li key={idea.id} className="board-grid__item">
                    <IdeaCard idea={idea} ideaService={ideaService} onDeleted={handleIdeaDeleted} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </main>
  );
}
