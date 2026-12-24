/** Stan jednej osi: przesunięcie od celu (px) i prędkość (px/s). Cel to zawsze 0. */
export type SpringState = { value: number; velocity: number };

export type SpringConfig = {
  /** Współczynnik tłumienia: 1 = bez odbicia, < 1 = lekkie odbicie. */
  damping: number;
  /** Czas reakcji w sekundach (nie czas trwania). */
  response: number;
};

export type PointerSample = { x: number; y: number; time: number };

/** Dokładne rozwiązanie sprężyny po `dt` sekundach, więc ruch nie zależy od liczby klatek. */
export function stepSpring(
  { value, velocity }: SpringState,
  dt: number,
  { damping, response }: SpringConfig,
): SpringState {
  const omega = (2 * Math.PI) / response;

  if (damping >= 1) {
    const slope = velocity + omega * value;
    const decay = Math.exp(-omega * dt);
    return {
      value: (value + slope * dt) * decay,
      velocity: (velocity - omega * slope * dt) * decay,
    };
  }

  const rate = damping * omega;
  const frequency = omega * Math.sqrt(1 - damping * damping);
  const sineAmplitude = (velocity + rate * value) / frequency;
  const cos = Math.cos(frequency * dt);
  const sin = Math.sin(frequency * dt);
  const decay = Math.exp(-rate * dt);
  const nextValue = decay * (value * cos + sineAmplitude * sin);
  return {
    value: nextValue,
    velocity: decay * frequency * (sineAmplitude * cos - value * sin) - rate * nextValue,
  };
}

const VELOCITY_WINDOW_MS = 100;

/** Prędkość palca (px/s) z ostatnich 100 ms; 0, gdy wskaźnik stał w miejscu przed puszczeniem. */
export function pointerVelocity(
  samples: readonly PointerSample[],
  now: number,
): { x: number; y: number } {
  const recent = samples.filter((sample) => now - sample.time <= VELOCITY_WINDOW_MS);
  const first = recent[0];
  const last = recent[recent.length - 1];
  if (first === undefined || last === undefined || now <= first.time || first === last) {
    return { x: 0, y: 0 };
  }
  const seconds = (now - first.time) / 1000;
  return { x: (last.x - first.x) / seconds, y: (last.y - first.y) / seconds };
}
