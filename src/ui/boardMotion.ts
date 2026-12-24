import { stepSpring, type SpringConfig, type SpringState } from './spring';

const SETTLE: SpringConfig = { damping: 1, response: 0.4 };
const FLICK: SpringConfig = { damping: 0.8, response: 0.4 };
/** Odbicie tylko wtedy, gdy karta została rzucona, a nie odłożona. */
const FLICK_SPEED_PX_S = 300;
const REST_DISTANCE_PX = 0.3;
const REST_SPEED_PX_S = 5;
const MAX_FRAME_S = 1 / 30;
/** Karty dalej od ekranu przeskakują od razu, żeby długa tablica nie animowała niewidocznych. */
const OFFSCREEN_MARGIN_PX = 400;

type Point = { x: number; y: number };

type MotionItem = {
  element: HTMLElement;
  left: number;
  top: number;
  x: SpringState;
  y: SpringState;
  config: SpringConfig;
  /** Przesunięcie w chwili chwycenia; null, gdy karty nikt nie trzyma. */
  grabbedAt: Point | null;
};

export type BoardMotion = {
  attach: (grid: HTMLElement | null) => void;
  /** Po zmianie listy: karty płyną ze starego miejsca na nowe. */
  sync: () => void;
  /** Zatrzymuje kartę tam, gdzie jest na ekranie, także w locie. */
  grab: (id: string) => void;
  drag: (id: string, delta: Point) => void;
  release: (id: string, velocity: Point) => void;
};

export function prefersReducedMotion(): boolean {
  return (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function isAtRest({ value, velocity }: SpringState): boolean {
  return Math.abs(value) < REST_DISTANCE_PX && Math.abs(velocity) < REST_SPEED_PX_S;
}

function render({ element, x, y }: MotionItem): void {
  element.style.transform =
    x.value === 0 && y.value === 0 ? '' : `translate3d(${x.value}px, ${y.value}px, 0)`;
}

function rest(item: MotionItem): void {
  item.x = { value: 0, velocity: 0 };
  item.y = { value: 0, velocity: 0 };
  delete item.element.dataset.settling;
  render(item);
}

/**
 * Ruch kart tablicy poza Reactem: przesunięcie każdej karty względem jej miejsca w siatce,
 * z osobną sprężyną dla X i Y. Nowy cel zmienia tylko przesunięcie, prędkość zostaje.
 */
export function createBoardMotion(): BoardMotion {
  const items = new Map<string, MotionItem>();
  const moving = new Set<MotionItem>();
  let grid: HTMLElement | null = null;
  let resizeObserver: ResizeObserver | null = null;
  let frameId: number | null = null;
  let lastFrameTime = 0;

  function tick(time: number) {
    const dt = Math.min(Math.max((time - lastFrameTime) / 1000, 0), MAX_FRAME_S);
    lastFrameTime = time;
    for (const item of moving) {
      item.x = stepSpring(item.x, dt, item.config);
      item.y = stepSpring(item.y, dt, item.config);
      if (isAtRest(item.x) && isAtRest(item.y)) {
        moving.delete(item);
        rest(item);
      } else {
        render(item);
      }
    }
    frameId = moving.size > 0 ? requestAnimationFrame(tick) : null;
  }

  function animate(item: MotionItem) {
    moving.add(item);
    if (frameId === null) {
      lastFrameTime = performance.now();
      frameId = requestAnimationFrame(tick);
    }
  }

  function measure(withMotion: boolean) {
    if (grid === null) {
      return;
    }
    const originLeft = grid.offsetLeft;
    const originTop = grid.offsetTop;
    const gridTop = grid.getBoundingClientRect().top;
    const isNearScreen = (top: number) =>
      gridTop + top > -OFFSCREEN_MARGIN_PX &&
      gridTop + top < window.innerHeight + OFFSCREEN_MARGIN_PX;

    const measured = [...grid.querySelectorAll<HTMLElement>(':scope > [data-idea-id]')].map(
      (element) => ({
        element,
        id: element.dataset.ideaId ?? '',
        left: element.offsetLeft - originLeft,
        top: element.offsetTop - originTop,
      }),
    );
    const animated = withMotion && !prefersReducedMotion();
    const present = new Set<string>();

    for (const { element, id, left, top } of measured) {
      present.add(id);
      const item = items.get(id);
      if (item === undefined || item.element !== element) {
        if (item !== undefined) {
          moving.delete(item);
        }
        items.set(id, {
          element,
          left,
          top,
          x: { value: 0, velocity: 0 },
          y: { value: 0, velocity: 0 },
          config: SETTLE,
          grabbedAt: null,
        });
        continue;
      }

      const shift = { x: item.left - left, y: item.top - top };
      const wasNearScreen = isNearScreen(item.top);
      item.left = left;
      item.top = top;
      if (shift.x === 0 && shift.y === 0) {
        continue;
      }
      if (item.grabbedAt !== null) {
        // Karta zostaje pod palcem, choć jej miejsce w siatce się zmieniło.
        item.grabbedAt = { x: item.grabbedAt.x + shift.x, y: item.grabbedAt.y + shift.y };
      } else if (!animated || !(wasNearScreen || isNearScreen(top))) {
        continue;
      }
      item.x = { ...item.x, value: item.x.value + shift.x };
      item.y = { ...item.y, value: item.y.value + shift.y };
      render(item);
      if (item.grabbedAt === null) {
        if (!moving.has(item)) {
          item.config = SETTLE;
        }
        animate(item);
      }
    }

    for (const [id, item] of items) {
      if (!present.has(id)) {
        moving.delete(item);
        items.delete(id);
      }
    }
  }

  return {
    attach(nextGrid) {
      resizeObserver?.disconnect();
      resizeObserver = null;
      grid = nextGrid;
      if (grid === null) {
        if (frameId !== null) {
          cancelAnimationFrame(frameId);
          frameId = null;
        }
        moving.clear();
        items.clear();
        return;
      }
      measure(false);
      if (typeof ResizeObserver === 'function') {
        // Zmiana rozmiaru okna lub karty to nie zmiana kolejności: tylko nowe pozycje, bez ruchu.
        resizeObserver = new ResizeObserver(() => measure(false));
        resizeObserver.observe(grid);
      }
    },
    sync() {
      measure(true);
    },
    grab(id) {
      const item = items.get(id);
      if (item === undefined) {
        return;
      }
      moving.delete(item);
      item.x.velocity = 0;
      item.y.velocity = 0;
      item.grabbedAt = { x: item.x.value, y: item.y.value };
    },
    drag(id, delta) {
      const item = items.get(id);
      if (item === undefined || item.grabbedAt === null) {
        return;
      }
      item.x.value = item.grabbedAt.x + delta.x;
      item.y.value = item.grabbedAt.y + delta.y;
      render(item);
    },
    release(id, velocity) {
      const item = items.get(id);
      if (item === undefined || item.grabbedAt === null) {
        return;
      }
      item.grabbedAt = null;
      if (prefersReducedMotion()) {
        rest(item);
        return;
      }
      item.x.velocity = velocity.x;
      item.y.velocity = velocity.y;
      item.config = Math.hypot(velocity.x, velocity.y) > FLICK_SPEED_PX_S ? FLICK : SETTLE;
      item.element.dataset.settling = '';
      animate(item);
    },
  };
}
