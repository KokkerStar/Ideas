import {
  type HTMLAttributes,
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

const DRAG_THRESHOLD_PX = 4;
const AUTOSCROLL_EDGE_PX = 56;
const AUTOSCROLL_STEP_PX = 10;
const ZERO_OFFSET = { x: 0, y: 0 };

type DragSession = {
  phase: 'pressed' | 'dragging';
  pointerId: number;
  draggedId: string;
  handle: HTMLElement;
  startX: number;
  startY: number;
  startScrollY: number;
  lastClientX: number;
  lastClientY: number;
  overId: string | null;
  rafId: number | null;
};

type UseBoardDragOptions = {
  canDrop: (draggedId: string, overId: string) => boolean;
  onDrop: (draggedId: string, overId: string) => void;
};

export function useBoardDrag({ canDrop, onDrop }: UseBoardDragOptions): {
  draggingId: string | null;
  overId: string | null;
  gridProps: Pick<HTMLAttributes<HTMLUListElement>, 'onPointerDown'>;
  offset: { x: number; y: number };
} {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const [offset, setOffset] = useState<{ x: number; y: number }>(ZERO_OFFSET);

  const canDropRef = useRef(canDrop);
  const onDropRef = useRef(onDrop);
  const sessionRef = useRef<DragSession | null>(null);
  const cleanupListenersRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    canDropRef.current = canDrop;
    onDropRef.current = onDrop;
  }, [canDrop, onDrop]);

  const stopSession = useCallback(() => {
    const session = sessionRef.current;
    if (session !== null) {
      if (session.rafId !== null) {
        cancelAnimationFrame(session.rafId);
      }
      try {
        if (session.handle.hasPointerCapture?.(session.pointerId)) {
          session.handle.releasePointerCapture(session.pointerId);
        }
      } catch {
        // Ignore if capture was already released or unsupported.
      }
      sessionRef.current = null;
    }

    if (cleanupListenersRef.current !== null) {
      cleanupListenersRef.current();
      cleanupListenersRef.current = null;
    }

    document.body.classList.remove('is-dragging');
    setDraggingId(null);
    setOverId(null);
    setOffset(ZERO_OFFSET);
  }, []);

  // Cancel active drag if the dragged card disappears from the DOM (e.g. external tab update).
  useEffect(() => {
    const session = sessionRef.current;
    if (session !== null && !session.handle.isConnected) {
      stopSession();
    }
  });

  useEffect(() => stopSession, [stopSession]);

  const findOverId = useCallback((draggedId: string, clientX: number, clientY: number) => {
    if (typeof document.elementFromPoint !== 'function') {
      return null;
    }
    const hit = document.elementFromPoint(clientX, clientY);
    const item = hit?.closest<HTMLElement>('[data-idea-id]');
    const candidateId = item?.dataset.ideaId ?? null;
    if (candidateId === null || candidateId === draggedId) {
      return null;
    }
    return canDropRef.current(draggedId, candidateId) ? candidateId : null;
  }, []);

  const onPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLUListElement>) => {
      if (!event.isPrimary || event.button !== 0 || sessionRef.current !== null) {
        return;
      }

      const target = event.target;
      if (!(target instanceof Element)) {
        return;
      }

      const handle = target.closest<HTMLElement>('[data-reorder-handle]');
      if (handle === null || (handle instanceof HTMLButtonElement && handle.disabled)) {
        return;
      }

      const draggedId = handle.dataset.reorderHandle;
      if (!draggedId) {
        return;
      }

      try {
        handle.setPointerCapture?.(event.pointerId);
      } catch {
        // Ignore if pointer capture is unsupported (e.g. synthetic events in jsdom).
      }

      const session: DragSession = {
        phase: 'pressed',
        pointerId: event.pointerId,
        draggedId,
        handle,
        startX: event.clientX,
        startY: event.clientY,
        startScrollY: window.scrollY,
        lastClientX: event.clientX,
        lastClientY: event.clientY,
        overId: null,
        rafId: null,
      };
      sessionRef.current = session;

      const updateOverTarget = () => {
        const nextOver = findOverId(session.draggedId, session.lastClientX, session.lastClientY);
        if (nextOver !== session.overId) {
          session.overId = nextOver;
          setOverId(nextOver);
        }
      };

      const updateOffset = () => {
        setOffset({
          x: session.lastClientX - session.startX,
          y: session.lastClientY - session.startY + (window.scrollY - session.startScrollY),
        });
      };

      const tickAutoScroll = () => {
        if (sessionRef.current !== session || session.phase !== 'dragging') {
          return;
        }
        if (!session.handle.isConnected) {
          stopSession();
          return;
        }

        let delta = 0;
        if (session.lastClientY <= AUTOSCROLL_EDGE_PX) {
          delta = -AUTOSCROLL_STEP_PX;
        } else if (session.lastClientY >= window.innerHeight - AUTOSCROLL_EDGE_PX) {
          delta = AUTOSCROLL_STEP_PX;
        }

        if (delta !== 0) {
          const beforeScrollY = window.scrollY;
          window.scrollBy(0, delta);
          if (window.scrollY !== beforeScrollY) {
            updateOffset();
            updateOverTarget();
          }
        }

        session.rafId = requestAnimationFrame(tickAutoScroll);
      };

      const handleKeyDown = (keyEvent: KeyboardEvent) => {
        if (sessionRef.current !== session || session.phase !== 'dragging') {
          return;
        }
        if (keyEvent.key === 'Escape') {
          keyEvent.preventDefault();
          stopSession();
        }
      };

      const handlePointerMove = (moveEvent: PointerEvent) => {
        if (sessionRef.current !== session || moveEvent.pointerId !== session.pointerId) {
          return;
        }
        if (!session.handle.isConnected) {
          stopSession();
          return;
        }

        session.lastClientX = moveEvent.clientX;
        session.lastClientY = moveEvent.clientY;

        if (session.phase === 'pressed') {
          const distance = Math.hypot(
            moveEvent.clientX - session.startX,
            moveEvent.clientY - session.startY,
          );
          if (distance < DRAG_THRESHOLD_PX) {
            return;
          }

          session.phase = 'dragging';
          document.body.classList.add('is-dragging');
          window.addEventListener('keydown', handleKeyDown);
          setDraggingId(session.draggedId);
          session.rafId = requestAnimationFrame(tickAutoScroll);
        }

        updateOffset();
        updateOverTarget();
      };

      const handlePointerUp = (upEvent: PointerEvent) => {
        if (sessionRef.current !== session || upEvent.pointerId !== session.pointerId) {
          return;
        }
        const wasDragging = session.phase === 'dragging';
        const finalDraggedId = session.draggedId;
        const finalOverId = session.overId;
        stopSession();

        if (
          wasDragging &&
          finalOverId !== null &&
          canDropRef.current(finalDraggedId, finalOverId)
        ) {
          onDropRef.current(finalDraggedId, finalOverId);
        }
      };

      const handleCancel = (cancelEvent: Event) => {
        if (sessionRef.current !== session) {
          return;
        }
        if (cancelEvent instanceof PointerEvent && cancelEvent.pointerId !== session.pointerId) {
          return;
        }
        stopSession();
      };

      window.addEventListener('pointermove', handlePointerMove);
      window.addEventListener('pointerup', handlePointerUp);
      window.addEventListener('pointercancel', handleCancel);
      handle.addEventListener('lostpointercapture', handleCancel);

      cleanupListenersRef.current = () => {
        window.removeEventListener('pointermove', handlePointerMove);
        window.removeEventListener('pointerup', handlePointerUp);
        window.removeEventListener('pointercancel', handleCancel);
        window.removeEventListener('keydown', handleKeyDown);
        handle.removeEventListener('lostpointercapture', handleCancel);
      };
    },
    [findOverId, stopSession],
  );

  return {
    draggingId,
    overId,
    gridProps: { onPointerDown },
    offset,
  };
}
