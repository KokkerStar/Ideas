import {
  type HTMLAttributes,
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { type BoardMotion } from './boardMotion';
import { pointerVelocity, type PointerSample } from './spring';

const DRAG_THRESHOLD_PX = 4;
const AUTOSCROLL_EDGE_PX = 56;
const AUTOSCROLL_STEP_PX = 10;
const MAX_SAMPLES = 20;
const NO_VELOCITY = { x: 0, y: 0 };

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
  samples: PointerSample[];
  overId: string | null;
  rafId: number | null;
};

type UseBoardDragOptions = {
  motion: BoardMotion;
  canDrop: (draggedId: string, overId: string) => boolean;
  onDrop: (draggedId: string, overId: string) => void;
};

/** Wysokość przyklejonego nagłówka (ta sama wartość chroni fokus przed zasłonięciem). */
function topInset(): number {
  return parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
}

export function useBoardDrag({ motion, canDrop, onDrop }: UseBoardDragOptions): {
  draggingId: string | null;
  overId: string | null;
  gridProps: Pick<HTMLAttributes<HTMLUListElement>, 'onPointerDown'>;
} {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);

  const canDropRef = useRef(canDrop);
  const onDropRef = useRef(onDrop);
  const sessionRef = useRef<DragSession | null>(null);
  const cleanupListenersRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    canDropRef.current = canDrop;
    onDropRef.current = onDrop;
  }, [canDrop, onDrop]);

  const stopSession = useCallback(
    (velocity = NO_VELOCITY) => {
      const session = sessionRef.current;
      if (session !== null) {
        motion.release(session.draggedId, velocity);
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
    },
    [motion],
  );

  // Cancel active drag if the dragged card disappears from the DOM (e.g. external tab update).
  useEffect(() => {
    const session = sessionRef.current;
    if (session !== null && !session.handle.isConnected) {
      stopSession();
    }
  });

  useEffect(() => () => stopSession(), [stopSession]);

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
        samples: [],
        overId: null,
        rafId: null,
      };
      sessionRef.current = session;
      motion.grab(draggedId);

      const recordSample = (sampleEvent: { clientX: number; clientY: number }) => {
        session.samples.push({
          x: sampleEvent.clientX,
          y: sampleEvent.clientY,
          time: performance.now(),
        });
        if (session.samples.length > MAX_SAMPLES) {
          session.samples.shift();
        }
      };
      recordSample(event);

      const scrollEdgeTop = topInset() + AUTOSCROLL_EDGE_PX;

      const updateOverTarget = () => {
        const nextOver = findOverId(session.draggedId, session.lastClientX, session.lastClientY);
        if (nextOver !== session.overId) {
          session.overId = nextOver;
          setOverId(nextOver);
        }
      };

      const updateOffset = () => {
        motion.drag(session.draggedId, {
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
        if (session.lastClientY <= scrollEdgeTop) {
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
        recordSample(moveEvent);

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
        stopSession(
          wasDragging ? pointerVelocity(session.samples, performance.now()) : NO_VELOCITY,
        );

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
    [findOverId, motion, stopSession],
  );

  return {
    draggingId,
    overId,
    gridProps: { onPointerDown },
  };
}
