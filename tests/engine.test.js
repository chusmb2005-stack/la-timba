import test from 'node:test';
import assert from 'node:assert/strict';
import {
  act, alive, award, computePots, createGame, dealNext, legalActions, nextPositions,
  potTotal, removePlayer, splitPot, startHand,
} from '../js/core/engine.js';

const game = (n, extra = {}) =>
  createGame({
    players: Array.from({ length: n }, (_, i) => ({ id: 'ABCDEFGHI'[i], name: 'ABCDEFGHI'[i] })),
    stack: 1000, sb: 5, bb: 10, ...extra,
  });
const stacks = (g) => Object.fromEntries(g.players.map((p) => [p.id, p.stack]));
const setStacks = (g, list) => (list.forEach((v, i) => (g.players[i].stack = v)), g);
const chips = (g) => g.players.reduce((s, p) => s + p.stack, 0) + (g.hand?.phase === 'done' ? 0 : potTotal(g));
const play = (g, ...actions) => actions.reduce((s, a) => act(s, typeof a === 'string' ? { type: a } : a), g);
const raise = (to) => ({ type: 'raise', to });
const dealAll = (g) => {
  while (g.hand.awaiting) g = dealNext(g);
  return g;
};

test('ciegas y primer turno con 4 jugadores', () => {
  const g = startHand(game(4));
  assert.deepEqual(g.positions, { button: 'A', sb: 'B', bb: 'C' });
  assert.equal(g.hand.toAct, 'D');
  assert.equal(legalActions(g).toCall, 10);
  assert.equal(legalActions(g).minTo, 20);
  assert.equal(potTotal(g), 15);
});

test('la ciega grande puede subir aunque solo le igualen', () => {
  let g = play(startHand(game(3)), 'call', 'call');
  assert.equal(g.hand.toAct, 'C');
  assert.equal(legalActions(g).canCheck, true);
  assert.equal(legalActions(g).canRaise, true);
  g = play(g, 'check');
  assert.equal(g.hand.awaiting, 'flop');
  g = dealNext(g);
  assert.equal(g.hand.toAct, 'B', 'tras el flop empieza el primero a la izquierda del botón');
});

test('subida mínima: la última subida completa', () => {
  let g = play(startHand(game(3)), raise(35));
  assert.equal(legalActions(g).minTo, 60);
  assert.throws(() => act(g, raise(59)));
  g = play(g, raise(100));
  assert.equal(legalActions(g).minTo, 165);
});

test('un all-in que no llega a subida completa no reabre la apuesta', () => {
  const g0 = setStacks(game(3), [1000, 1000, 130]);
  let g = dealNext(play(startHand(g0), 'call', 'call', 'check'));
  // B apuesta 100, C va all-in con 120, A solo iguala y B ya no puede resubir.
  g = play(g, raise(100), 'allin', 'call');
  assert.equal(g.hand.toAct, 'B');
  assert.equal(legalActions(g).canRaise, false);
  assert.equal(legalActions(g).toCall, 20);
  assert.throws(() => act(g, raise(400)));
});

test('todos se retiran: la ciega grande gana sin enseñar', () => {
  const g = play(startHand(game(4)), 'fold', 'fold', 'fold');
  assert.equal(g.hand.phase, 'done');
  assert.equal(g.hand.result.reason, 'fold');
  assert.deepEqual(stacks(g), { A: 1000, B: 995, C: 1005, D: 1000 });
});

test('la apuesta que nadie iguala se devuelve', () => {
  const g0 = setStacks(game(2), [1000, 300]);
  const g = play(startHand(g0), 'allin', 'call');
  assert.equal(g.hand.returned.amount, 700);
  assert.equal(potTotal(g), 600);
  assert.equal(stacks(g).A, 700);
});

test('botes laterales con tres all-in distintos, empate y ficha impar', () => {
  // A 100, B 250, C 400, D 1000. A es botón, B ciega pequeña.
  const g0 = setStacks(game(4), [100, 250, 400, 1000]);
  let g = play(startHand(g0), 'call', 'allin', 'allin', 'allin', 'call');
  g = dealAll(g);
  assert.equal(g.hand.phase, 'showdown');
  assert.deepEqual(g.hand.pots, [
    { amount: 400, eligible: ['A', 'B', 'C', 'D'] },
    { amount: 450, eligible: ['B', 'C', 'D'] },
    { amount: 300, eligible: ['C', 'D'] },
  ]);
  // Gana A el principal, empatan B y C el primer lateral, D el último.
  const done = award(g, [['A'], ['B', 'C'], ['D']]);
  assert.deepEqual(done.hand.result.pots[1].shares, [225, 225]);
  assert.deepEqual(stacks(done), { A: 400, B: 225, C: 225, D: 900 });
  assert.equal(chips(done), 1750);
});

test('las fichas impares van al primero a la izquierda del botón', () => {
  assert.deepEqual(splitPot(105, 2, 5), [55, 50]);
  assert.deepEqual(splitPot(100, 3, 5), [35, 35, 30]);
  assert.deepEqual(splitPot(101, 2, 1), [51, 50]);
  // Ciegas 5/10, un retirado deja el bote en 25 para dos ganadores.
  let g = play(startHand(game(3)), 'call', 'fold', 'check');
  g = dealAll(g);
  while (g.hand.toAct) g = dealAll(play(g, 'check'));
  const done = award(g, [['C', 'A']]);
  assert.deepEqual(done.hand.result.pots[0].winners, ['C', 'A']);
  assert.deepEqual(done.hand.result.pots[0].shares, [15, 10]);
});

test('no se puede premiar a quien no opta al bote', () => {
  const g0 = setStacks(game(3), [100, 500, 500]);
  let g = dealAll(play(startHand(g0), 'allin', raise(300), 'call'));
  while (g.hand.toAct) g = dealAll(play(g, 'check'));
  assert.throws(() => award(g, [['A'], ['A']]));
});

test('las fichas de un retirado se quedan en el bote', () => {
  const pots = computePots({
    A: { total: 50, folded: false }, B: { total: 200, folded: false },
    C: { total: 120, folded: true }, D: { total: 200, folded: false },
  });
  assert.deepEqual(pots, [{ amount: 200, eligible: ['A', 'B', 'D'] }, { amount: 370, eligible: ['B', 'D'] }]);
});

test('ciega grande con menos fichas que la ciega', () => {
  const g = startHand(setStacks(game(3), [1000, 1000, 4]));
  assert.equal(g.hand.toAct, 'A');
  assert.equal(legalActions(g).toCall, 10, 'los demás siguen igualando la ciega completa');
  const hu = startHand(setStacks(game(2), [1000, 3]));
  assert.equal(hu.hand.awaiting, 'flop', 'nadie tiene que decidir');
  assert.equal(potTotal(hu), 6);
});

test('rotación normal', () => {
  const g = game(4);
  g.positions = { button: 'A', sb: 'B', bb: 'C' };
  assert.deepEqual(nextPositions(g), { button: 'B', sb: 'C', bb: 'D' });
});

test('eliminado quien tenía la ciega grande: la ciega pequeña queda muerta', () => {
  const g = game(4);
  g.positions = { button: 'A', sb: 'B', bb: 'C' };
  g.players[2].out = true;
  assert.deepEqual(nextPositions(g), { button: 'B', sb: 'C', bb: 'D' });
  const h = startHand(g);
  assert.equal(h.hand.seats.C, undefined);
  assert.equal(potTotal(h), 10, 'nadie pone la ciega pequeña');
  const after = nextPositions(play(h, 'fold', 'fold'));
  assert.deepEqual(after, { button: 'C', sb: 'D', bb: 'A' }, 'botón muerto en la silla vacía');
});

test('eliminado quien iba a tener el botón: la ciega grande avanza igual', () => {
  const g = game(5);
  g.positions = { button: 'A', sb: 'B', bb: 'C' };
  g.players[1].out = true;
  assert.deepEqual(nextPositions(g), { button: 'B', sb: 'C', bb: 'D' });
  let h = startHand(g);
  h = dealNext(play(h, 'call', 'call', 'call', 'check'));
  assert.equal(h.hand.toAct, 'C');
});

test('paso a heads-up: nadie paga dos veces la ciega grande', () => {
  for (const out of [0, 1, 2]) {
    const g = game(3);
    g.positions = { button: 'A', sb: 'B', bb: 'C' };
    g.players[out].out = true;
    const pos = nextPositions(g);
    assert.notEqual(pos.bb, 'C');
    assert.equal(pos.button, pos.sb, 'en heads-up el botón pone la ciega pequeña');
    const h = startHand(g);
    assert.equal(h.hand.toAct, pos.button, 'antes del flop habla primero el botón');
    const flop = dealNext(play(h, 'call', 'check'));
    assert.equal(flop.hand.toAct, pos.bb, 'después del flop habla primero la ciega grande');
  }
});

test('quien se queda sin fichas queda eliminado y se puede sacar a alguien', () => {
  const g0 = setStacks(game(3), [50, 1000, 1000]);
  let g = dealAll(play(startHand(g0), 'allin', 'call', 'fold'));
  g = award(g, [['B']]);
  assert.deepEqual(g.hand.result.eliminated, ['A']);
  assert.equal(alive(g).length, 2);
  assert.throws(() => removePlayer(g, 'B'));
  assert.equal(alive(removePlayer(game(3), 'B')).length, 2);
});

test('el motor no modifica el estado anterior (deshacer)', () => {
  const g = startHand(game(3));
  const before = JSON.stringify(g);
  act(g, { type: 'fold' });
  assert.equal(JSON.stringify(g), before);
});

test('miles de manos al azar conservan las fichas y siempre terminan', () => {
  let seed = 7;
  const rnd = (n) => (seed = (seed * 48271) % 2147483647) % n;
  for (let t = 0; t < 600; t++) {
    const n = 2 + rnd(8);
    let g = setStacks(game(n), Array.from({ length: n }, () => 5 * (1 + rnd(80))));
    const total = chips(g);
    for (let hand = 0; hand < 40 && alive(g).length > 1; hand++) {
      g = startHand(g);
      for (let steps = 0; g.hand.phase !== 'done'; steps++) {
        assert.ok(steps < 300, 'la mano no termina');
        assert.equal(chips(g), total);
        if (g.hand.phase === 'showdown') {
          g = award(g, g.hand.pots.map((p) => {
            const some = p.eligible.filter(() => rnd(3) === 0);
            return some.length ? some : [p.eligible[rnd(p.eligible.length)]];
          }));
        } else if (g.hand.awaiting) g = dealNext(g);
        else {
          const l = legalActions(g);
          const options = ['fold', l.canCheck ? 'check' : 'call'];
          if (l.canRaise) options.push('raise', 'raise');
          if (l.canAllIn) options.push('allin');
          const type = options[rnd(options.length)];
          g = act(g, { type, to: l.minTo + (l.maxTo > l.minTo ? rnd(l.maxTo - l.minTo + 1) : 0) });
        }
      }
      assert.equal(chips(g), total);
      assert.ok(g.players.every((p) => p.stack >= 0 && p.out === (p.stack === 0)));
    }
  }
});
