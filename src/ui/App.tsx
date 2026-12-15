import {
  type FocusEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { type IdeaService } from '../app';
import {
  DEFAULT_IDEA_FILTER,
  filterIdeas,
  pickRandomIdea,
  type Idea,
  type IdeaFilter,
} from '../domain';
import { BackupPanel } from './BackupPanel';
import { FilterBar } from './FilterBar';
import { IdeaCard } from './IdeaCard';
import { QuickAdd } from './QuickAdd';
import { UI_MESSAGES } from './messages';
import { useIdeas } from './useIdeas';
import './App.css';

const EMPTY_IDEAS: Idea[] = [];

export default function App({ ideaService }: { ideaService: IdeaService }) {
  const ideasState = useIdeas(ideaService);
  const [filter, setFilter] = useState<IdeaFilter>(DEFAULT_IDEA_FILTER);
  const [picked, setPicked] = useState<{ id: string; seq: number } | null>(null);
  const boardSectionRef = useRef<HTMLElement>(null);
  const boardHadFocusRef = useRef(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const pickedArticleRef = useRef<HTMLElement>(null);

  const ideas = ideasState.state === 'ready' ? ideasState.ideas : EMPTY_IDEAS;
  const visibleIdeas = useMemo(() => filterIdeas(ideas, filter), [ideas, filter]);
  const pickedIdea =
    picked !== null ? (visibleIdeas.find((idea) => idea.id === picked.id) ?? null) : null;
  const activePickedId = pickedIdea?.id ?? null;
  const pickedSeq = picked?.seq ?? 0;

  useEffect(() => {
    if (pickedSeq > 0) {
      pickedArticleRef.current?.focus();
    }
  }, [pickedSeq]);

  useLayoutEffect(() => {
    const section = boardSectionRef.current;
    if (boardHadFocusRef.current && section !== null && !section.contains(document.activeElement)) {
      section.focus();
    }
  }, [visibleIdeas]);

  const handleBoardFocus = useCallback(() => {
    boardHadFocusRef.current = true;
  }, []);

  const handleBoardBlur = useCallback((event: FocusEvent<HTMLElement>) => {
    const nextTarget = event.relatedTarget;
    if (nextTarget !== null && !event.currentTarget.contains(nextTarget)) {
      boardHadFocusRef.current = false;
    }
  }, []);

  const handleIdeaDeleted = useCallback(() => {
    boardSectionRef.current?.focus();
  }, []);

  const handleFilterChange = useCallback((nextFilter: IdeaFilter) => {
    setFilter(nextFilter);
    setPicked(null);
  }, []);

  const handleTagSelect = useCallback((tag: string) => {
    setFilter((current) => ({ ...current, tag }));
    setPicked(null);
  }, []);

  const handleResetFilters = useCallback(() => {
    boardHadFocusRef.current = false;
    setFilter(DEFAULT_IDEA_FILTER);
    setPicked(null);
    searchInputRef.current?.focus();
  }, []);

  const handlePick = useCallback(() => {
    const next = pickRandomIdea(visibleIdeas, activePickedId, Math.random);
    if (next === null) {
      setPicked(null);
      return;
    }
    setPicked((current) => ({ id: next.id, seq: (current?.seq ?? 0) + 1 }));
  }, [visibleIdeas, activePickedId]);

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
          {ideas.length > 0 ? (
            <FilterBar
              filter={filter}
              onFilterChange={handleFilterChange}
              visibleCount={visibleIdeas.length}
              totalCount={ideas.length}
              onPick={handlePick}
              pickedTitle={pickedIdea?.title ?? null}
              searchInputRef={searchInputRef}
            />
          ) : null}
          <section
            ref={boardSectionRef}
            className="board-section"
            tabIndex={-1}
            aria-label={UI_MESSAGES.boardLabel}
            onFocus={handleBoardFocus}
            onBlur={handleBoardBlur}
          >
            {ideas.length === 0 ? (
              <p className="board-empty">{UI_MESSAGES.emptyBoard}</p>
            ) : visibleIdeas.length === 0 ? (
              <div className="board-empty board-empty--filtered">
                <p className="board-empty__text">{UI_MESSAGES.noFilterResults}</p>
                <button type="button" className="filter-bar__reset" onClick={handleResetFilters}>
                  {UI_MESSAGES.clearFiltersButton}
                </button>
              </div>
            ) : (
              <ul className="board-grid">
                {visibleIdeas.map((idea) => {
                  const isPicked = activePickedId === idea.id;
                  return (
                    <li key={idea.id} className="board-grid__item">
                      <IdeaCard
                        idea={idea}
                        ideaService={ideaService}
                        onDeleted={handleIdeaDeleted}
                        onTagSelect={handleTagSelect}
                        picked={isPicked}
                        articleRef={isPicked ? pickedArticleRef : undefined}
                      />
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
          <BackupPanel ideaService={ideaService} ideaCount={ideas.length} />
        </>
      )}
    </main>
  );
}
