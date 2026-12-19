import {
  type JSX,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type Ref,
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
  children: ReactNode;
};

function isOutsideRect(rect: DOMRect, clientX: number, clientY: number): boolean {
  return clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom;
}

export function Dialog({
  open,
  onClose,
  labelledBy,
  initialFocus,
  title,
  titleRef,
  closeOnBackdrop = true,
  children,
}: DialogProps): JSX.Element {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pointerDownOutsideRef = useRef(false);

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
      if (!dialog.open) {
        dialog.showModal();
        if (initialFocus !== undefined) {
          dialog.querySelector<HTMLElement>(initialFocus)?.focus();
        }
      }
    } else {
      pointerDownOutsideRef.current = false;
      if (dialog.open) {
        dialog.close();
      }
    }
  }, [open, initialFocus]);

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
