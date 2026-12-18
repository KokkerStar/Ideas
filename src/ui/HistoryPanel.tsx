import { type FocusEvent, useCallback, useId, useLayoutEffect, useMemo, useRef } from 'react';
import { type IdeaService } from '../app';
import { type Idea } from '../domain';
import { IdeaCard } from './IdeaCard';
import { UI_MESSAGES, historyArchivedHeading, historyUsedHeading } from './messages';

type HistoryPanelProps = {
  ideas: readonly Idea[];
  ideaService: IdeaService;
  onFocusHeading?: () => void;
};

export function HistoryPanel({ ideas, ideaService, onFocusHeading }: HistoryPanelProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const panelHadFocusRef = useRef(false);

  const usedHeadingId = useId();
  const archivedHeadingId = useId();

  const { usedIdeas, archivedIdeas } = useMemo(() => {
    const used: Idea[] = [];
    const archived: Idea[] = [];
    for (const idea of ideas) {
      if (idea.status === 'used') {
        used.push(idea);
      } else if (idea.status === 'archived') {
        archived.push(idea);
      }
    }
    return { usedIdeas: used, archivedIdeas: archived };
  }, [ideas]);

  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (!panelHadFocusRef.current || panel === null) {
      return;
    }
    const dialog = panel.closest('dialog');
    if (dialog !== null && !dialog.open) {
      panelHadFocusRef.current = false;
      return;
    }
    if (!panel.contains(document.activeElement)) {
      panelHadFocusRef.current = false;
      onFocusHeading?.();
    }
  }, [usedIdeas, archivedIdeas, onFocusHeading]);

  const handlePanelFocus = useCallback(() => {
    panelHadFocusRef.current = true;
  }, []);

  const handlePanelBlur = useCallback((event: FocusEvent<HTMLDivElement>) => {
    const nextTarget = event.relatedTarget;
    if (nextTarget !== null && !event.currentTarget.contains(nextTarget)) {
      panelHadFocusRef.current = false;
    }
  }, []);

  const handleIdeaDeleted = useCallback(() => {
    panelHadFocusRef.current = false;
    onFocusHeading?.();
  }, [onFocusHeading]);

  if (usedIdeas.length === 0 && archivedIdeas.length === 0) {
    return (
      <div
        ref={panelRef}
        className="history-panel"
        onFocus={handlePanelFocus}
        onBlur={handlePanelBlur}
      >
        <p className="history-panel__empty">{UI_MESSAGES.historyEmpty}</p>
      </div>
    );
  }

  return (
    <div
      ref={panelRef}
      className="history-panel"
      onFocus={handlePanelFocus}
      onBlur={handlePanelBlur}
    >
      <section className="history-panel__section" aria-labelledby={usedHeadingId}>
        <h3 id={usedHeadingId} className="history-panel__section-title">
          {historyUsedHeading(usedIdeas.length)}
        </h3>
        {usedIdeas.length === 0 ? (
          <p className="history-panel__section-empty">{UI_MESSAGES.historySectionEmpty}</p>
        ) : (
          <ul className="board-grid history-panel__grid">
            {usedIdeas.map((idea) => (
              <li key={idea.id} className="board-grid__item">
                <IdeaCard idea={idea} ideaService={ideaService} onDeleted={handleIdeaDeleted} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="history-panel__section" aria-labelledby={archivedHeadingId}>
        <h3 id={archivedHeadingId} className="history-panel__section-title">
          {historyArchivedHeading(archivedIdeas.length)}
        </h3>
        {archivedIdeas.length === 0 ? (
          <p className="history-panel__section-empty">{UI_MESSAGES.historySectionEmpty}</p>
        ) : (
          <ul className="board-grid history-panel__grid">
            {archivedIdeas.map((idea) => (
              <li key={idea.id} className="board-grid__item">
                <IdeaCard idea={idea} ideaService={ideaService} onDeleted={handleIdeaDeleted} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
