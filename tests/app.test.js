import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { DEFAULT_LEVELS, formatTime, newClock, tickClock } from '../js/core/clock.js';
import { KEY, emptyData, load, save } from '../js/core/storage.js';
import { act, createGame, startHand } from '../js/core/engine.js';

const memory = (initial) => {
  const map = new Map(initial ? [[KEY, initial]] : []);
  return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v) };
};

test('el reloj de ciegas sube de nivel y se detiene en el último', () => {
  let r = tickClock(newClock(DEFAULT_LEVELS), DEFAULT_LEVELS, 12 * 60000 - 1000);
  assert.deepEqual([r.clock.level, r.clock.left, r.levelUp], [0, 1000, false]);
  r = tickClock(r.clock, DEFAULT_LEVELS, 3000);
  assert.deepEqual([r.clock.level, r.clock.left, r.levelUp], [1, 12 * 60000 - 2000, true]);
  r = tickClock(r.clock, DEFAULT_LEVELS, 1e9);
  assert.deepEqual([r.clock.level, r.clock.left], [DEFAULT_LEVELS.length - 1, 0]);
  assert.equal(formatTime(61000), '1:01');
});

test('la partida se recupera tal cual, a mitad de mano', () => {
  let game = createGame({ players: [{ name: 'A' }, { name: 'B' }, { name: 'C' }], stack: 500, sb: 5, bb: 10 });
  game = startHand(game);
  const storage = memory();
  assert.ok(save(storage, { ...emptyData(), game: act(game, { type: 'call' }), undo: [game] }));
  const back = load(storage);
  assert.equal(back.game.hand.toAct, 'p2');
  assert.equal(back.undo.length, 1);
});

test('datos rotos o de otra versión no rompen la app', () => {
  for (const bad of ['{', 'null', '{"schema":99,"game":{}}', '{"schema":1,"game":{"players":3}}']) {
    assert.equal(load(memory(bad)).game, null, bad);
  }
  assert.equal(save({ setItem: () => { throw new Error('lleno'); } }, emptyData()), false);
});

test('la caché sin conexión incluye todos los archivos de la app', () => {
  const root = new URL('../', import.meta.url);
  const sw = readFileSync(new URL('sw.js', root), 'utf8');
  for (const dir of ['css', 'js', 'js/core', 'js/ui', 'fonts', 'icons']) {
    for (const entry of readdirSync(new URL(`${dir}/`, root), { withFileTypes: true })) {
      if (entry.isFile()) assert.ok(sw.includes(`'${dir}/${entry.name}'`), `falta ${dir}/${entry.name} en sw.js`);
    }
  }
  for (const [, file] of sw.matchAll(/'((?:css|js|fonts|icons)\/[^']+)'/g)) {
    assert.ok(existsSync(new URL(file, root)), `sw.js pide ${file} y no existe`);
  }
});
