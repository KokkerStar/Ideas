import {
  type ChangeEvent,
  type KeyboardEvent,
  type Ref,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { IdeaNotFoundError, type IdeaService } from '../app';
import {
  IDEA_STATUSES,
  isBoardStatus,
  type Idea,
  type IdeaError,
  type IdeaPatch,
  type IdeaStatus,
  type MoveStep,
} from '../domain';
import { Dialog } from './Dialog';
import { IdeaEditor } from './IdeaEditor';
import {
  IDEA_STATUS_LABELS,
  UI_MESSAGES,
  closePickLabel,
  deleteIdeaLabel,
  editIdeaLabel,
  filterTagLabel,
  pinIdeaLabel,
  reorderHandleLabel,
  statusIdeaLabel,
} from './messages';

const REORDER_KEYS: Readonly<Record<string, MoveStep>> = {
  ArrowUp: 'prev',
  ArrowLeft: 'prev',
  ArrowDown: 'next',
  ArrowRight: 'next',
  Home: 'first',
  End: 'last',
};

type CardMode = 'view' | 'confirmDelete';
type CardAlert = 'save' | 'delete' | 'missing' | null;

type IdeaCardProps = {
  idea: Idea;
  ideaService: IdeaService;
  onDeleted: () => void;
  onTagSelect?: (tag: string) => void;
  /** Obecny tylko na wylosowanej karcie. */
  pick?:
    | {
        onClose: () => void;
        /** undefined, gdy widoczna jest tylko jedna karta. */
        onPickAgain?: (() => void) | undefined;
      }
    | undefined;
  articleRef?: Ref<HTMLElement>;
  reorder?: {
    onKeyStep: (step: MoveStep) => void;
    showHandle: boolean;
  };
};

export function IdeaCard({
  idea,
  ideaService,
  onDeleted,
  onTagSelect,
  pick,
  articleRef,
  reorder,
}: IdeaCardProps) {
  const [mode, setMode] = useState<CardMode>('view');
  const [editOpen, setEditOpen] = useState(false);
  /** Okno zostaje w drzewie do końca animacji zamknięcia; `seq` daje każdemu otwarciu świeży formularz. */
  const [editSession, setEditSession] = useState({ mounted: false, seq: 0 });
  const [pending, setPending] = useState(false);
  const [errors, setErrors] = useState<IdeaError[]>([]);
  const [alert, setAlert] = useState<CardAlert>(null);

  const pendingRef = useRef(false);
  const returnFocusTargetRef = useRef<'edit' | 'delete' | null>(null);
  const editButtonRef = useRef<HTMLButtonElement>(null);
  const deleteButtonRef = useRef<HTMLButtonElement>(null);
  const cancelDeleteButtonRef = useRef<HTMLButtonElement>(null);

  const titleId = useId();
  const statusId = useId();
  const editDialogTitleId = useId();
  const reorderHintId = useId();

  useLayoutEffect(() => {
    if (mode === 'confirmDelete') {
      cancelDeleteButtonRef.current?.focus();
    } else if (returnFocusTargetRef.current === 'delete') {
      returnFocusTargetRef.current = null;
      deleteButtonRef.current?.focus();
    }
  }, [mode]);

  // Zwykły efekt, nie layout: przycisk przyjmie fokus dopiero, gdy Dialog zamknie modalne okno.
  useEffect(() => {
    if (!editOpen && returnFocusTargetRef.current === 'edit') {
      returnFocusTargetRef.current = null;
      editButtonRef.current?.focus();
    }
  }, [editOpen]);

  const handleEditExited = useCallback(() => {
    setEditSession((session) => ({ ...session, mounted: false }));
  }, []);

  const picked = pick !== undefined;
  const isPinned = idea.pinnedAt !== null;
  const cardClassName = `card card--${idea.color}${idea.status === 'archived' ? ' card--archived' : ''}${isPinned ? ' card--pinned' : ''}${picked ? ' card--picked' : ''}`;
  const alertMessage =
    alert === 'missing'
      ? UI_MESSAGES.notFoundError
      : alert === 'save'
        ? UI_MESSAGES.updateError
        : alert === 'delete'
          ? UI_MESSAGES.deleteError
          : null;

  function handleStartEdit() {
    if (pendingRef.current) {
      return;
    }
    setAlert(null);
    setErrors([]);
    setEditSession((session) => ({ mounted: true, seq: session.seq + 1 }));
    setEditOpen(true);
  }

  function handleCancelEdit() {
    if (pendingRef.current) {
      return;
    }
    returnFocusTargetRef.current = 'edit';
    setAlert(null);
    setErrors([]);
    setEditOpen(false);
  }

  async function handleSaveEdit(patch: IdeaPatch) {
    if (pendingRef.current) {
      return;
    }

    pendingRef.current = true;
    setPending(true);
    setErrors([]);
    setAlert(null);

    try {
      const result = await ideaService.update(idea.id, patch);
      if (!result.ok) {
        setErrors(result.errors);
        return;
      }
      returnFocusTargetRef.current = 'edit';
      setEditOpen(false);
    } catch (error) {
      setAlert(error instanceof IdeaNotFoundError ? 'missing' : 'save');
    } finally {
      pendingRef.current = false;
      setPending(false);
    }
  }

  async function handleTogglePin() {
    if (pendingRef.current) {
      return;
    }

    pendingRef.current = true;
    setPending(true);
    setAlert(null);

    try {
      await ideaService.update(idea.id, { pinned: idea.pinnedAt === null });
    } catch (error) {
      setAlert(error instanceof IdeaNotFoundError ? 'missing' : 'save');
    } finally {
      pendingRef.current = false;
      setPending(false);
    }
  }

  async function handleStatusChange(event: ChangeEvent<HTMLSelectElement>) {
    const nextStatus = event.target.value as IdeaStatus;
    if (nextStatus === idea.status || pendingRef.current) {
      return;
    }

    pendingRef.current = true;
    setPending(true);
    setAlert(null);

    try {
      await ideaService.update(idea.id, { status: nextStatus });
    } catch (error) {
      setAlert(error instanceof IdeaNotFoundError ? 'missing' : 'save');
    } finally {
      pendingRef.current = false;
      setPending(false);
    }
  }

  function handleStartDelete() {
    if (pendingRef.current) {
      return;
    }
    setAlert(null);
    setErrors([]);
    setMode('confirmDelete');
  }

  function handleCancelDelete() {
    if (pendingRef.current) {
      return;
    }
    returnFocusTargetRef.current = 'delete';
    setAlert(null);
    setMode('view');
  }

  async function handleConfirmDelete() {
    if (pendingRef.current) {
      return;
    }

    pendingRef.current = true;
    setPending(true);
    setAlert(null);

    try {
      await ideaService.remove(idea.id);
      onDeleted();
    } catch {
      setAlert('delete');
      pendingRef.current = false;
      setPending(false);
    }
  }

  const pickBar =
    pick !== undefined ? (
      <div className="card__pick-bar">
        {pick.onPickAgain !== undefined ? (
          <button type="button" className="card__action" onClick={pick.onPickAgain}>
            {UI_MESSAGES.pickAgainButton}
          </button>
        ) : null}
        <button
          type="button"
          className="card__pick-close"
          aria-label={closePickLabel(idea.title)}
          title={UI_MESSAGES.closePickTitle}
          onClick={pick.onClose}
        >
          <span aria-hidden="true">×</span>
        </button>
      </div>
    ) : null;

  if (mode === 'confirmDelete') {
    return (
      <article
        ref={articleRef}
        className={cardClassName}
        tabIndex={picked ? -1 : undefined}
        aria-labelledby={titleId}
      >
        {pickBar}
        <h2 id={titleId} className="card__title">
          {idea.title}
        </h2>
        <p className="card__confirm-text">{UI_MESSAGES.deleteConfirmPrompt}</p>
        {alertMessage !== null ? (
          <p className="card__alert" role="alert">
            {alertMessage}
          </p>
        ) : null}
        <div className="card__confirm-actions">
          <button
            ref={cancelDeleteButtonRef}
            type="button"
            className="card__confirm-cancel"
            disabled={pending}
            onClick={handleCancelDelete}
          >
            {UI_MESSAGES.cancelButton}
          </button>
          <button
            type="button"
            className="card__confirm-delete"
            disabled={pending}
            onClick={handleConfirmDelete}
          >
            {UI_MESSAGES.deleteConfirmButton}
          </button>
        </div>
      </article>
    );
  }

  function handleReorderKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (pendingRef.current || reorder === undefined) {
      return;
    }
    const step = REORDER_KEYS[event.key];
    if (step === undefined) {
      return;
    }
    event.preventDefault();
    reorder.onKeyStep(step);
  }

  return (
    <article
      ref={articleRef}
      className={cardClassName}
      tabIndex={picked ? -1 : undefined}
      aria-labelledby={titleId}
    >
      {pickBar}
      <div className="card__header">
        <h2 id={titleId} className="card__title">
          {idea.title}
        </h2>
        {!isBoardStatus(idea.status) ? (
          <span className="card__status">{IDEA_STATUS_LABELS[idea.status]}</span>
        ) : (
          <div className="card__header-actions">
            {reorder?.showHandle ? (
              <>
                <button
                  type="button"
                  className="card__reorder"
                  data-reorder-handle={idea.id}
                  aria-label={reorderHandleLabel(idea.title)}
                  aria-describedby={reorderHintId}
                  title={UI_MESSAGES.reorderHandleTitle}
                  disabled={pending}
                  onKeyDown={handleReorderKeyDown}
                >
                  <svg
                    className="card__reorder-icon"
                    viewBox="0 0 24 24"
                    width="18"
                    height="18"
                    fill="currentColor"
                    aria-hidden="true"
                  >
                    <circle cx="9" cy="6" r="1.5" />
                    <circle cx="15" cy="6" r="1.5" />
                    <circle cx="9" cy="12" r="1.5" />
                    <circle cx="15" cy="12" r="1.5" />
                    <circle cx="9" cy="18" r="1.5" />
                    <circle cx="15" cy="18" r="1.5" />
                  </svg>
                </button>
                <span id={reorderHintId} className="visually-hidden">
                  {UI_MESSAGES.reorderHint}
                </span>
              </>
            ) : null}
            <button
              type="button"
              className="card__pin"
              aria-pressed={isPinned}
              aria-label={pinIdeaLabel(idea.title, isPinned)}
              title={isPinned ? UI_MESSAGES.unpinTitle : UI_MESSAGES.pinTitle}
              disabled={pending}
              onClick={handleTogglePin}
            >
              <svg
                className="card__pin-icon"
                viewBox="0 0 24 24"
                width="18"
                height="18"
                fill={isPinned ? 'currentColor' : 'none'}
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M9 3h6l-1 6 4 4H6l4-4-1-6z" />
                <path d="M12 13v8" />
              </svg>
            </button>
          </div>
        )}
      </div>

      {idea.status === 'inProgress' ? (
        <p className="card__progress">
          <span className="card__status">{IDEA_STATUS_LABELS.inProgress}</span>
        </p>
      ) : null}

      {idea.description !== '' ? <p className="card__description">{idea.description}</p> : null}

      {idea.tags.length > 0 ? (
        <ul className="card__tags">
          {idea.tags.map((tag) => (
            <li key={tag} className="card__tag">
              {onTagSelect !== undefined ? (
                <button
                  type="button"
                  className="card__tag-button"
                  aria-label={filterTagLabel(tag)}
                  onClick={() => onTagSelect(tag)}
                >
                  #{tag}
                </button>
              ) : (
                <span className="card__tag-text">#{tag}</span>
              )}
            </li>
          ))}
        </ul>
      ) : null}

      {!editOpen && alertMessage !== null ? (
        <p className="card__alert" role="alert">
          {alertMessage}
        </p>
      ) : null}

      <div className="card__footer">
        <button
          ref={editButtonRef}
          type="button"
          className="card__action"
          aria-haspopup="dialog"
          aria-label={editIdeaLabel(idea.title)}
          disabled={pending}
          onClick={handleStartEdit}
        >
          {UI_MESSAGES.editButton}
        </button>

        <div className="card__status-control">
          <label className="visually-hidden" htmlFor={statusId}>
            {statusIdeaLabel(idea.title)}
          </label>
          <select
            id={statusId}
            name="status"
            className="card__status-select"
            value={idea.status}
            disabled={pending}
            onChange={handleStatusChange}
          >
            {IDEA_STATUSES.map((status) => (
              <option key={status} value={status}>
                {IDEA_STATUS_LABELS[status]}
              </option>
            ))}
          </select>
        </div>

        <button
          ref={deleteButtonRef}
          type="button"
          className="card__action card__action--danger"
          aria-label={deleteIdeaLabel(idea.title)}
          disabled={pending}
          onClick={handleStartDelete}
        >
          {UI_MESSAGES.deleteButton}
        </button>
      </div>

      {editSession.mounted ? (
        <Dialog
          open={editOpen}
          onClose={handleCancelEdit}
          labelledBy={editDialogTitleId}
          title={UI_MESSAGES.editDialogTitle}
          initialFocus='input[name="title"]'
          closeOnBackdrop={false}
          originRef={editButtonRef}
          onExited={handleEditExited}
        >
          {alertMessage !== null ? (
            <p className="card-editor__alert" role="alert">
              {alertMessage}
            </p>
          ) : null}
          <IdeaEditor
            key={editSession.seq}
            idea={idea}
            onSave={handleSaveEdit}
            onCancel={handleCancelEdit}
            pending={pending}
            errors={errors}
          />
        </Dialog>
      ) : null}
    </article>
  );
}
