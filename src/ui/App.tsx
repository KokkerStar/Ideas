import {
  type FocusEvent,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { IdeaNotFoundError, type IdeaService, type SettingsService } from '../app';
import {
  DEFAULT_IDEA_FILTER,
  filterIdeas,
  isBoardStatus,
  isSameBoardZone,
  pickRandomIdea,
  targetForDrop,
  targetForStep,
  type Idea,
  type IdeaFilter,
  type MoveStep,
  type MoveTarget,
} from '../domain';
import { Dialog } from './Dialog';
import { FilterBar } from './FilterBar';
import { HistoryPanel } from './HistoryPanel';
import { IdeaCard } from './IdeaCard';
import { QuickAdd } from './QuickAdd';
import { SettingsPanel } from './SettingsPanel';
import { applyAppearance } from './appearance';
import { createBoardMotion, prefersReducedMotion } from './boardMotion';
import { UI_MESSAGES, movedStatus } from './messages';
import { useBoardDrag } from './useBoardDrag';
import { useIdeas } from './useIdeas';
import { useSettings } from './useSettings';
import './App.css';

const EMPTY_IDEAS: Idea[] = [];

const SETTINGS_ICON = (
  <svg
    className="app-header__settings-icon"
    viewBox="0 0 24 24"
    width="20"
    height="20"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
  </svg>
);

type OpenPanel = 'add' | 'history' | 'settings' | null;

type AppProps = {
  ideaService: IdeaService;
  settingsService: SettingsService;
};

export default function App({ ideaService, settingsService }: AppProps) {
  const ideasState = useIdeas(ideaService);
  const settings = useSettings(settingsService);
  const [filter, setFilter] = useState<IdeaFilter>(DEFAULT_IDEA_FILTER);
  /** Zamknięte losowanie (`open: false`) pamięta kartę, żeby następne jej nie powtórzyło. */
  const [picked, setPicked] = useState<{ id: string; seq: number; open: boolean } | null>(null);
  const [openPanel, setOpenPanel] = useState<OpenPanel>(null);
  const [addedStatusVisible, setAddedStatusVisible] = useState(false);
  const [reorderStatus, setReorderStatus] = useState('');
  const [reorderError, setReorderError] = useState<string | null>(null);

  const boardSectionRef = useRef<HTMLElement>(null);
  const boardHadFocusRef = useRef(false);
  const pendingHandleFocusRef = useRef<{ id: string; preventScroll: boolean } | null>(null);
  const [boardMotion] = useState(createBoardMotion);
  const { attach: attachGrid } = boardMotion;
  const addButtonRef = useRef<HTMLButtonElement>(null);
  const historyButtonRef = useRef<HTMLButtonElement>(null);
  const settingsButtonRef = useRef<HTMLButtonElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const pickButtonRef = useRef<HTMLButtonElement>(null);
  const pickedArticleRef = useRef<HTMLElement>(null);
  const historyHeadingRef = useRef<HTMLHeadingElement>(null);

  const addDialogTitleId = useId();
  const historyDialogTitleId = useId();
  const settingsDialogTitleId = useId();

  const ideas = ideasState.state === 'ready' ? ideasState.ideas : EMPTY_IDEAS;
  const boardIdeasCount = useMemo(
    () => ideas.filter((idea) => isBoardStatus(idea.status)).length,
    [ideas],
  );

  const visibleIdeas = useMemo(() => filterIdeas(ideas, filter), [ideas, filter]);
  const pickedIdea =
    picked?.open === true ? (visibleIdeas.find((idea) => idea.id === picked.id) ?? null) : null;
  const activePickedId = pickedIdea?.id ?? null;
  const lastPickedId = picked?.id ?? null;
  const pickedSeq = picked?.seq ?? 0;

  useLayoutEffect(() => {
    applyAppearance(settings, document.documentElement);
  }, [settings]);

  useEffect(() => {
    const article = pickedArticleRef.current;
    if (pickedSeq > 0 && article !== null) {
      // Płynne przewinięcie pokazuje, gdzie na tablicy leży wylosowana karta.
      article.focus({ preventScroll: true });
      article.scrollIntoView?.({
        block: 'nearest',
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      });
    }
  }, [pickedSeq]);

  useLayoutEffect(() => {
    const target = pendingHandleFocusRef.current;
    if (target === null) {
      return;
    }
    pendingHandleFocusRef.current = null;
    const escapedId =
      typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
        ? CSS.escape(target.id)
        : target.id.replace(/["\\]/g, '\\$&');
    boardSectionRef.current
      ?.querySelector<HTMLButtonElement>(`[data-reorder-handle="${escapedId}"]`)
      ?.focus({ preventScroll: target.preventScroll });
  }, [visibleIdeas]);

  // Po przywróceniu fokusu: przewinięcie liczy się od docelowego miejsca karty.
  useLayoutEffect(() => {
    boardMotion.sync();
  }, [boardMotion, visibleIdeas]);

  useLayoutEffect(() => {
    const section = boardSectionRef.current;
    if (
      openPanel === null &&
      boardHadFocusRef.current &&
      section !== null &&
      !section.contains(document.activeElement)
    ) {
      section.focus();
    }
  }, [visibleIdeas, openPanel]);

  const handleBoardFocus = useCallback(() => {
    boardHadFocusRef.current = true;
  }, []);

  const handleBoardBlur = useCallback((event: FocusEvent<HTMLElement>) => {
    const nextTarget = event.relatedTarget;
    if (nextTarget !== null && !event.currentTarget.contains(nextTarget)) {
      boardHadFocusRef.current = false;
    }
  }, []);

  const handleOpenAdd = useCallback(() => {
    boardHadFocusRef.current = false;
    setAddedStatusVisible(false);
    setOpenPanel('add');
  }, []);

  const handleOpenHistory = useCallback(() => {
    boardHadFocusRef.current = false;
    setOpenPanel('history');
  }, []);

  const handleOpenSettings = useCallback(() => {
    boardHadFocusRef.current = false;
    setOpenPanel('settings');
  }, []);

  const handleClosePanel = useCallback(() => {
    setOpenPanel(null);
  }, []);

  const handleIdeaAdded = useCallback(() => {
    setOpenPanel(null);
    setAddedStatusVisible(true);
  }, []);

  const handleFocusHistoryHeading = useCallback(() => {
    historyHeadingRef.current?.focus();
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
    const next = pickRandomIdea(visibleIdeas, lastPickedId, Math.random);
    if (next === null) {
      setPicked(null);
      return;
    }
    setPicked((current) => ({ id: next.id, seq: (current?.seq ?? 0) + 1, open: true }));
  }, [visibleIdeas, lastPickedId]);

  const handleClosePick = useCallback(() => {
    const active = document.activeElement;
    if (
      active === null ||
      active === document.body ||
      pickedArticleRef.current?.contains(active) === true
    ) {
      // Zanim × zniknie z drzewa; bez przewijania, bo karta może leżeć daleko od przycisku.
      pickButtonRef.current?.focus({ preventScroll: true });
    }
    setPicked((current) => (current === null ? null : { ...current, open: false }));
  }, []);

  const performMove = useCallback(
    async (idea: Idea, target: MoveTarget, source: 'keyboard' | 'pointer') => {
      setReorderError(null);
      const anchorId = 'before' in target ? target.before : target.after;
      const without = visibleIdeas.filter((item) => item.id !== idea.id);
      const anchorIndex = without.findIndex((item) => item.id === anchorId);
      const nextPosition = ('before' in target ? anchorIndex : anchorIndex + 1) + 1;
      const total = visibleIdeas.length;

      try {
        const moved = await ideaService.move(idea.id, target);
        if (!moved) {
          return;
        }
        pendingHandleFocusRef.current = { id: idea.id, preventScroll: source === 'pointer' };
        setReorderStatus(movedStatus(idea.title, nextPosition, total));
      } catch (error) {
        pendingHandleFocusRef.current = null;
        setReorderError(
          error instanceof IdeaNotFoundError ? UI_MESSAGES.notFoundError : UI_MESSAGES.updateError,
        );
      }
    },
    [ideaService, visibleIdeas],
  );

  const handleKeyStep = useCallback(
    (id: string, step: MoveStep) => {
      const idea = visibleIdeas.find((item) => item.id === id);
      if (idea === undefined) {
        return;
      }
      const zoneIds = visibleIdeas
        .filter((item) => isSameBoardZone(item, idea))
        .map((item) => item.id);
      const target = targetForStep(zoneIds, id, step);
      if (target === null) {
        return;
      }
      void performMove(idea, target, 'keyboard');
    },
    [performMove, visibleIdeas],
  );

  const canDropIdea = useCallback(
    (draggedId: string, overId: string) => {
      const dragged = visibleIdeas.find((item) => item.id === draggedId);
      const over = visibleIdeas.find((item) => item.id === overId);
      return dragged !== undefined && over !== undefined && isSameBoardZone(dragged, over);
    },
    [visibleIdeas],
  );

  const handleDropIdea = useCallback(
    (draggedId: string, overId: string) => {
      const dragged = visibleIdeas.find((item) => item.id === draggedId);
      if (dragged === undefined) {
        return;
      }
      const zoneIds = visibleIdeas
        .filter((item) => isSameBoardZone(item, dragged))
        .map((item) => item.id);
      const target = targetForDrop(zoneIds, draggedId, overId);
      if (target === null) {
        return;
      }
      void performMove(dragged, target, 'pointer');
    },
    [performMove, visibleIdeas],
  );

  const { draggingId, overId, gridProps } = useBoardDrag({
    motion: boardMotion,
    canDrop: canDropIdea,
    onDrop: handleDropIdea,
  });

  // Esc w trakcie przeciągania należy do useBoardDrag, którego nasłuch rejestruje się później.
  const escapeClosesPick = activePickedId !== null && draggingId === null;
  useEffect(() => {
    if (!escapeClosesPick) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing) {
        return;
      }
      const isFormField =
        event.target instanceof Element && event.target.closest('input, textarea, select') !== null;
      if (isFormField || document.querySelector('dialog[open]') !== null) {
        return;
      }
      event.preventDefault();
      handleClosePick();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [escapeClosesPick, handleClosePick]);

  const showReorderHandles = visibleIdeas.length >= 2;

  return (
    <main className="app">
      <header className="app-header">
        <h1 className="app-title" translate="no">
          {UI_MESSAGES.appTitle}
        </h1>
        {ideasState.state === 'ready' ? (
          <div className="app-header__actions">
            <button
              type="button"
              ref={addButtonRef}
              className="app-header__add"
              aria-haspopup="dialog"
              aria-label={UI_MESSAGES.addButton}
              onClick={handleOpenAdd}
            >
              {UI_MESSAGES.addHeaderButton}
            </button>
            <button
              type="button"
              ref={historyButtonRef}
              className="app-header__history"
              aria-haspopup="dialog"
              onClick={handleOpenHistory}
            >
              {UI_MESSAGES.historyButton}
            </button>
            <button
              type="button"
              ref={settingsButtonRef}
              className="app-header__settings"
              aria-label={UI_MESSAGES.settingsButton}
              aria-haspopup="dialog"
              title={UI_MESSAGES.settingsButton}
              onClick={handleOpenSettings}
            >
              {SETTINGS_ICON}
            </button>
          </div>
        ) : null}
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
          <p className="visually-hidden" role="status">
            {reorderStatus}
          </p>
          {addedStatusVisible ? (
            <p className="app-status" role="status">
              {UI_MESSAGES.ideaAddedStatus}
            </p>
          ) : null}
          {reorderError !== null ? (
            <div className="board-alert board-alert--inline" role="alert">
              <p className="board-alert__text">{reorderError}</p>
            </div>
          ) : null}
          {boardIdeasCount > 0 ? (
            <FilterBar
              filter={filter}
              onFilterChange={handleFilterChange}
              visibleCount={visibleIdeas.length}
              totalCount={boardIdeasCount}
              onPick={handlePick}
              pickedTitle={pickedIdea?.title ?? null}
              searchInputRef={searchInputRef}
              pickButtonRef={pickButtonRef}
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
            ) : boardIdeasCount === 0 ? (
              <p className="board-empty">{UI_MESSAGES.emptyNewBoard}</p>
            ) : visibleIdeas.length === 0 ? (
              <div className="board-empty board-empty--filtered">
                <p className="board-empty__text">{UI_MESSAGES.noFilterResults}</p>
                <button type="button" className="filter-bar__reset" onClick={handleResetFilters}>
                  {UI_MESSAGES.clearFiltersButton}
                </button>
              </div>
            ) : (
              <ul ref={attachGrid} className="board-grid" {...gridProps}>
                {visibleIdeas.map((idea) => {
                  const isPicked = activePickedId === idea.id;
                  const isDragging = draggingId === idea.id;
                  const isDropTarget = overId === idea.id;
                  const itemClassName = `board-grid__item${isDragging ? ' board-grid__item--dragging' : ''}${isDropTarget ? ' board-grid__item--drop-target' : ''}`;
                  return (
                    <li key={idea.id} className={itemClassName} data-idea-id={idea.id}>
                      <IdeaCard
                        idea={idea}
                        ideaService={ideaService}
                        onDeleted={handleIdeaDeleted}
                        onTagSelect={handleTagSelect}
                        pick={
                          isPicked
                            ? {
                                onClose: handleClosePick,
                                onPickAgain: visibleIdeas.length >= 2 ? handlePick : undefined,
                              }
                            : undefined
                        }
                        articleRef={isPicked ? pickedArticleRef : undefined}
                        reorder={{
                          showHandle: showReorderHandles,
                          onKeyStep: (step) => handleKeyStep(idea.id, step),
                        }}
                      />
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <Dialog
            open={openPanel === 'add'}
            onClose={handleClosePanel}
            labelledBy={addDialogTitleId}
            title={UI_MESSAGES.addDialogTitle}
            originRef={addButtonRef}
            initialFocus='input[name="title"]'
          >
            <QuickAdd
              ideaService={ideaService}
              onAdded={handleIdeaAdded}
              onCancel={handleClosePanel}
            />
          </Dialog>

          <Dialog
            open={openPanel === 'history'}
            onClose={handleClosePanel}
            labelledBy={historyDialogTitleId}
            title={UI_MESSAGES.historyDialogTitle}
            originRef={historyButtonRef}
            titleRef={historyHeadingRef}
            initialFocus=".app-dialog__close"
          >
            <HistoryPanel
              ideas={ideas}
              ideaService={ideaService}
              onFocusHeading={handleFocusHistoryHeading}
            />
          </Dialog>

          <Dialog
            open={openPanel === 'settings'}
            onClose={handleClosePanel}
            labelledBy={settingsDialogTitleId}
            title={UI_MESSAGES.settingsDialogTitle}
            originRef={settingsButtonRef}
            initialFocus=".app-dialog__close"
          >
            <SettingsPanel
              ideaService={ideaService}
              settingsService={settingsService}
              ideas={ideas}
            />
          </Dialog>
        </>
      )}
    </main>
  );
}
