// Reloj de niveles de ciegas para el modo torneo.
export const DEFAULT_LEVELS = [
  { sb: 5, bb: 10, minutes: 12 },
  { sb: 10, bb: 20, minutes: 12 },
  { sb: 15, bb: 30, minutes: 12 },
  { sb: 25, bb: 50, minutes: 12 },
  { sb: 50, bb: 100, minutes: 12 },
  { sb: 100, bb: 200, minutes: 12 },
];

export const newClock = (levels) => ({ level: 0, left: levels[0].minutes * 60000 });

/** Descuenta `ms` y sube de nivel las veces que haga falta. En el último se queda a 0. */
export function tickClock(clock, levels, ms) {
  let { level, left } = clock;
  left -= ms;
  let levelUp = false;
  while (left <= 0 && level < levels.length - 1) {
    level++;
    left += levels[level].minutes * 60000;
    levelUp = true;
  }
  return { clock: { level, left: Math.max(0, left) }, levelUp };
}

export function formatTime(ms) {
  const total = Math.ceil(Math.max(0, ms) / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}
