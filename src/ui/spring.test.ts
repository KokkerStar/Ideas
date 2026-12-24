import { describe, expect, it } from 'vitest';
import { pointerVelocity, stepSpring, type SpringState } from './spring';

function run(start: SpringState, damping: number, seconds: number, fps: number): number[] {
  const values: number[] = [];
  let state = start;
  for (let frame = 0; frame < seconds * fps; frame += 1) {
    state = stepSpring(state, 1 / fps, { damping, response: 0.4 });
    values.push(state.value);
  }
  return values;
}

describe('stepSpring', () => {
  it('T17-M1: critically damped spring settles without overshoot', () => {
    const values = run({ value: 100, velocity: 0 }, 1, 1, 60);
    expect(Math.min(...values)).toBeGreaterThanOrEqual(0);
    expect(values.at(-1)).toBeLessThan(0.1);
  });

  it('T17-M2: underdamped spring overshoots slightly and still settles', () => {
    const values = run({ value: 100, velocity: 0 }, 0.8, 1.5, 60);
    expect(Math.min(...values)).toBeLessThan(0);
    expect(Math.min(...values)).toBeGreaterThan(-5);
    expect(Math.abs(values.at(-1) ?? NaN)).toBeLessThan(0.1);
  });

  it.each([1, 0.8])('T17-M3: motion does not depend on frame rate (damping %s)', (damping) => {
    const start = { value: 100, velocity: -400 };
    const slow = run(start, damping, 0.2, 60).at(-1);
    const fast = run(start, damping, 0.2, 120).at(-1);
    expect(slow).toBeCloseTo(fast ?? NaN, 6);
  });

  it.each([1, 0.8])('T17-M4: release velocity carries into the first frame (damping %s)', (d) => {
    const next = stepSpring({ value: 50, velocity: 600 }, 0.001, { damping: d, response: 0.4 });
    expect(next.value).toBeCloseTo(50.6, 1);
    expect(next.velocity).toBeGreaterThan(550);
  });
});

describe('pointerVelocity', () => {
  it('T17-M5: uses recent samples and is zero when the pointer rested before release', () => {
    const samples = [
      { x: 0, y: 0, time: 0 },
      { x: 100, y: 0, time: 950 },
      { x: 120, y: -10, time: 1000 },
    ];
    expect(pointerVelocity(samples, 1000)).toEqual({ x: 400, y: -200 });
    expect(pointerVelocity(samples, 1200)).toEqual({ x: 0, y: 0 });
    expect(pointerVelocity([], 0)).toEqual({ x: 0, y: 0 });
  });
});
