import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluate } from '../js/core/evaluator.js';
import { THEORY, buildRound, handOfCategory } from '../js/core/quiz.js';
import { myHand } from '../js/core/myhand.js';
import {
  act, alive, award, comeBack, createGame, dealNext, legalActions, potTotal, removePlayer, reorder, startHand,
} from '../js/core/engine.js';

const seeded = (seed = 7) => () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const game = (n, stack = 1000) =>
  createGame({ players: Array.from({ length: n }, (_, i) => ({ id: 'ABCDEFGHI'[i], name: 'ABCDEFGHI'[i] })), stack, sb: 5, bb: 10 });
const foldOut = (g) => {
  while (g.hand.phase !== 'done') g = act(g, { type: 'fold' });
  return g;
};

test('el generador da exactamente la jugada pedida', () => {
  const rnd = seeded();
  for (let c = 0; c <= 8; c++) {
    for (let i = 0; i < 300; i++) {
      const cards = handOfCategory(c, rnd);
      assert.equal(new Set(cards).size, 5, cards.join());
      assert.equal(evaluate(cards).category, c, `${c}: ${cards}`);
    }
  }
});

test('cada ronda tiene diez preguntas con una sola respuesta buena', () => {
  const rnd = seeded(11);
  for (let i = 0; i < 100; i++) {
    const round = buildRound(rnd);
    assert.equal(round.length, 10);
    for (const q of round) {
      assert.equal(q.options.filter((o) => o === q.answer).length, 1, q.text);
      assert.equal(new Set(q.options).size, q.options.length);
      assert.ok(q.why);
    }
  }
  for (const [, right, wrong] of THEORY) assert.ok(!wrong.includes(right));
});

test('«¿Qué tengo?»: jugada actual y cartas que te valen', () => {
  assert.equal(myHand([null, 'As'], []), null);
  assert.equal(myHand(['Kd', 'Kh'], []).name, 'Pareja de reyes');
  const flush = myHand(['As', '7s'], ['2s', 'Ks', '9d']);
  assert.equal(flush.category, 0);
  assert.deepEqual(flush.next.find((n) => n.name === 'Color'), { name: 'Color', outs: 9 });
  assert.equal(flush.next.find((n) => n.name === 'Pareja').outs, 6, 'emparejar la mesa no cuenta');
  assert.equal(myHand(['As', '7s'], ['2s', 'Ks', '9d', '3h', '4c']).next.length, 0);
});

test('resumen: cada mano queda apuntada y deshacer la quita', () => {
  const before = startHand(game(3));
  const after = foldOut(before);
  assert.equal(before.history.length, 0);
  assert.equal(after.history.length, 1);
  assert.equal(after.history[0].stacks.C, 1005);
  assert.equal(after.history[0].reason, 'fold');
});

test('recompra y vuelta a la mesa', () => {
  let g = game(3);
  g.players[0].stack = 50;
  g = startHand(g);
  g = act(act(act(g, { type: 'allin' }), { type: 'call' }), { type: 'fold' });
  while (g.hand.awaiting) g = dealNext(g);
  g = award(g, [['B']], 'Color');
  assert.equal(g.history[0].handName, 'Color');
  assert.equal(alive(g).length, 2);
  g = comeBack(g, 'A');
  assert.deepEqual([g.players[0].stack, g.players[0].rebuys, alive(g).length], [1000, 1, 3]);
  assert.equal(g.history.at(-1).rebuy, 'A');
  assert.throws(() => comeBack(g, 'B'));
  const left = comeBack(removePlayer(g, 'C'), 'C');
  assert.equal(left.players[2].stack, g.players[2].stack, 'quien se levantó conserva sus fichas');
  assert.equal(left.players[2].rebuys, 0);
});

test('volver tras un heads-up nunca pisa posiciones', () => {
  for (let out = 0; out < 3; out++) {
    for (let hands = 1; hands < 4; hands++) {
      let g = removePlayer(game(3), 'ABC'[out]);
      for (let i = 0; i < hands; i++) g = foldOut(startHand(g));
      g = comeBack(g, 'ABC'[out]);
      g = startHand(g);
      const { button, sb, bb } = g.positions;
      assert.equal(new Set([button, sb, bb]).size, 3, `${out}/${hands}`);
    }
  }
});

test('cambiar de asientos: el botón sigue adelante desde quien lo tenía', () => {
  let g = foldOut(startHand(game(4)));
  assert.equal(g.positions.button, 'A');
  g = reorder(g, ['A', 'C', 'B', 'D']);
  g = startHand(g);
  assert.deepEqual(g.positions, { button: 'C', sb: 'B', bb: 'D' });
  assert.throws(() => reorder(g, ['A', 'B', 'C', 'D']), 'no se puede a mitad de mano');
  assert.throws(() => reorder(foldOut(g), ['A', 'A', 'B', 'C']));
});

test('manos al azar con recompras y cambios de sitio: las fichas cuadran', () => {
  const rnd = seeded(3);
  const n = (k) => Math.floor(rnd() * k);
  for (let t = 0; t < 250; t++) {
    let g = game(2 + n(7), 100);
    let total = g.players.length * 100;
    for (let hand = 0; hand < 30; hand++) {
      for (const p of g.players) {
        if (p.out && n(3) === 0) {
          if (!p.stack) total += 100;
          g = comeBack(g, p.id);
        }
      }
      if (alive(g).length > 2 && n(8) === 0) g = removePlayer(g, alive(g)[n(alive(g).length)].id);
      if (n(8) === 0) g = reorder(g, [...g.players].sort(() => rnd() - 0.5).map((p) => p.id));
      if (alive(g).length < 2) continue;
      g = startHand(g);
      const { sb, bb } = g.positions;
      assert.notEqual(sb, bb);
      for (let steps = 0; g.hand.phase !== 'done'; steps++) {
        assert.ok(steps < 200);
        assert.equal(g.players.reduce((s, p) => s + p.stack, 0) + potTotal(g), total);
        if (g.hand.phase === 'showdown') g = award(g, g.hand.pots.map((p) => [p.eligible[n(p.eligible.length)]]));
        else if (g.hand.awaiting) g = dealNext(g);
        else {
          const l = legalActions(g);
          g = act(g, { type: l.canAllIn && n(4) === 0 ? 'allin' : l.canCheck ? 'check' : n(2) ? 'call' : 'fold' });
        }
      }
      assert.equal(g.players.reduce((s, p) => s + p.stack, 0), total);
    }
  }
});
