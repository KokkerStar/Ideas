import { type IdeaService } from '../app';
import { IdeaCard } from './IdeaCard';
import { QuickAdd } from './QuickAdd';
import { UI_MESSAGES } from './messages';
import { useIdeas } from './useIdeas';
import './App.css';

export default function App({ ideaService }: { ideaService: IdeaService }) {
  const ideasState = useIdeas(ideaService);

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
          <section className="board-section" aria-label={UI_MESSAGES.appTitle}>
            {ideasState.ideas.length === 0 ? (
              <p className="board-empty">{UI_MESSAGES.emptyBoard}</p>
            ) : (
              <ul className="board-grid">
                {ideasState.ideas.map((idea) => (
                  <li key={idea.id} className="board-grid__item">
                    <IdeaCard idea={idea} />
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
