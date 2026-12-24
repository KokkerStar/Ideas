import {
  type JSX,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type Ref,
  type RefObject,
  useEffect,
  useRef,
} from 'react';
import { UI_MESSAGES } from './messages';

type DialogProps = {
  open: boolean;
  onClose: () => void;
  labelledBy: string;
  initialFocus?: string;
  title?: string;
  titleRef?: Ref<HTMLHeadingElement>;
  /** false: klik w tło nie zamyka okna. Domyślnie true (Dodaj, Historia, Ustawienia bez zmian). */
  closeOnBackdrop?: boolean;
  /** Element, z którego okno wyrasta i do którego wraca. Bez niego: środek okna. */
  originRef?: RefObject<HTMLElement | null>;
  /** Okno zniknęło z ekranu (po animacji zamknięcia, jeśli jest). */
  onExited?: () => void;
  children: ReactNode;
};

function isOutsideRect(rect: DOMRect, clientX: number, clientY: number): boolean {
  return clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom;
}

/** Mierzy układ (offset*), a nie rect, bo rect obejmuje już skalę animacji otwarcia. */
function growFrom(dialog: HTMLDialogElement, origin: HTMLElement): void {
  const rect = origin.getBoundingClientRect();
  const x = rect.left + rect.width / 2 - dialog.offsetLeft;
  const y = rect.top + rect.height / 2 - dialog.offsetTop;
  dialog.style.transformOrigin = `${x}px ${y}px`;
}

export function Dialog({
  open,
  onClose,
  labelledBy,
  initialFocus,
  title,
  titleRef,
  closeOnBackdrop = true,
  originRef,
  onExited,
  children,
}: DialogProps): JSX.Element {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pointerDownOutsideRef = useRef(false);
  const shownRef = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog === null || !open) {
      return;
    }

    const handleNativeClose = () => {
      onClose();
    };

    dialog.addEventListener('close', handleNativeClose);
    return () => {
      dialog.removeEventListener('close', handleNativeClose);
    };
  }, [open, onClose]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog === null) {
      return;
    }

    if (open) {
      shownRef.current = true;
      if (!dialog.open) {
        dialog.showModal();
        if (originRef?.current) {
          growFrom(dialog, originRef.current);
        }
        if (initialFocus !== undefined) {
          dialog.querySelector<HTMLElement>(initialFocus)?.focus();
        }
      }
    } else {
      pointerDownOutsideRef.current = false;
      if (dialog.open) {
        dialog.close();
      }
      if (shownRef.current) {
        shownRef.current = false;
        const exits = dialog.getAnimations?.() ?? [];
        if (exits.length === 0) {
          onExited?.();
        } else {
          void Promise.allSettled(exits.map((animation) => animation.finished)).then(() => {
            if (!shownRef.current) {
              onExited?.();
            }
          });
        }
      }
    }
  }, [open, initialFocus, originRef, onExited]);

  function handlePointerDown(event: PointerEvent<HTMLDialogElement>) {
    if (!closeOnBackdrop || event.button > 0) {
      pointerDownOutsideRef.current = false;
      return;
    }
    const dialog = dialogRef.current;
    if (dialog === null || event.target !== dialog) {
      pointerDownOutsideRef.current = false;
      return;
    }
    pointerDownOutsideRef.current = isOutsideRect(
      dialog.getBoundingClientRect(),
      event.clientX,
      event.clientY,
    );
  }

  function handlePointerUp(event: PointerEvent<HTMLDialogElement>) {
    const wasOutside = pointerDownOutsideRef.current;
    pointerDownOutsideRef.current = false;
    if (!closeOnBackdrop || !wasOutside || event.button > 0) {
      return;
    }
    const dialog = dialogRef.current;
    if (dialog === null || event.target !== dialog) {
      return;
    }
    if (isOutsideRect(dialog.getBoundingClientRect(), event.clientX, event.clientY)) {
      onClose();
    }
  }

  function handlePointerCancel() {
    pointerDownOutsideRef.current = false;
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.key !== 'Escape' || event.defaultPrevented || event.nativeEvent.isComposing) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    onClose();
  }

  return (
    <dialog
      ref={dialogRef}
      className="app-dialog"
      aria-labelledby={labelledBy}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      onKeyDown={handleKeyDown}
    >
      <div className="app-dialog__header">
        {title !== undefined ? (
          <h2
            id={labelledBy}
            ref={titleRef}
            tabIndex={titleRef !== undefined ? -1 : undefined}
            className="app-dialog__title"
          >
            {title}
          </h2>
        ) : null}
        <button
          type="button"
          className="app-dialog__close"
          aria-label={UI_MESSAGES.closeButton}
          onClick={onClose}
        >
          <span aria-hidden="true">✕</span>
        </button>
      </div>
      <div className="app-dialog__body">{children}</div>
    </dialog>
  );
}
