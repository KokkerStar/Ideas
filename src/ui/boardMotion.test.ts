// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createBoardMotion } from './boardMotion';

function makeGrid(ids: string[]) {
  const grid = document.createElement('ul');
  const lefts = new Map<string, number>();
  ids.forEach((id, index) => {
    const item = document.createElement('li');
    item.dataset.ideaId = id;
    lefts.set(id, index * 100);
    Object.defineProperty(item, 'offsetLeft', { get: () => lefts.get(id) });
    grid.append(item);
  });
  const item = (id: string) => grid.querySelector<HTMLElement>(`[data-idea-id="${id}"]`)!;
  return { grid, lefts, item };
}

describe('createBoardMotion', () => {
  beforeEach(() => {
    vi.useFakeTimers({
      toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'],
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('T17-M6: moved card starts at its old place and settles at the new one', () => {
    const { grid, lefts, item } = makeGrid(['a', 'b']);
    const motion = createBoardMotion();
    motion.attach(grid);
    lefts.set('a', 100);
    lefts.set('b', 0);
    motion.sync();
    expect(item('a').style.transform).toBe('translate3d(-100px, 0px, 0px)');
    expect(item('b').style.transform).toBe('translate3d(100px, 0px, 0px)');
    vi.advanceTimersByTime(1500);
    expect(item('a').style.transform).toBe('');
    expect(item('b').style.transform).toBe('');
  });

  it('T17-M7: released card can be grabbed mid-flight and stays where it was caught', () => {
    const { grid, item } = makeGrid(['a', 'b']);
    const motion = createBoardMotion();
    motion.attach(grid);
    motion.grab('a');
    motion.drag('a', { x: 200, y: 50 });
    motion.release('a', { x: 0, y: 0 });
    vi.advanceTimersByTime(80);
    const caught = item('a').style.transform;
    expect(caught).not.toBe('');
    expect(caught).not.toBe('translate3d(200px, 50px, 0px)');
    motion.grab('a');
    vi.advanceTimersByTime(500);
    expect(item('a').style.transform).toBe(caught);
    motion.release('a', { x: 0, y: 0 });
    vi.advanceTimersByTime(1500);
    expect(item('a').style.transform).toBe('');
  });

  it('T17-M8: with reduced motion cards change place without animation', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    const { grid, lefts, item } = makeGrid(['a', 'b']);
    const motion = createBoardMotion();
    motion.attach(grid);
    lefts.set('a', 100);
    motion.sync();
    expect(item('a').style.transform).toBe('');
    motion.grab('b');
    motion.drag('b', { x: 30, y: 0 });
    motion.release('b', { x: 900, y: 0 });
    expect(item('b').style.transform).toBe('');
  });
});
