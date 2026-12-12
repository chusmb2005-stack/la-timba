import test from 'node:test';
import assert from 'node:assert/strict';
import { compareScores, evaluate, explain, rankHands, winnersOf } from '../js/core/evaluator.js';
import { fullDeck } from '../js/core/cards.js';

const ev = (s) => evaluate(s.split(' '));
const beats = (a, b) => assert.equal(compareScores(ev(a).score, ev(b).score), 1, `${a} > ${b}`);

test('reconoce las nueve categorías (y la escalera real)', () => {
  const cases = [
    ['As Kd 9h 7c 4s 3d 2h', 0], ['As Ad 9h 7c 4s', 1], ['As Ad 9h 9c 4s', 2],
    ['As Ad Ah 7c 4s', 3], ['9s 8d 7h 6c 5s', 4], ['As Js 9s 7s 4s', 5],
    ['As Ad Ah 7c 7s', 6], ['As Ad Ah Ac 4s', 7], ['9h 8h 7h 6h 5h', 8],
  ];
  for (const [cards, category] of cases) assert.equal(ev(cards).category, category, cards);
  assert.equal(ev('As Ks Qs Js Ts 2d 3c').name, 'Escalera real');
});

test('cada categoría gana a la anterior', () => {
  const ladder = [
    'As Kd 9h 7c 4s', '2s 2d 9h 7c 4s', '3s 3d 2h 2c 4s', '2s 2d 2h 7c 4s', '6s 5d 4h 3c 2s',
    '2s 3s 4s 5s 7s', '2s 2d 2h 3c 3s', '2s 2d 2h 2c 3s', '6h 5h 4h 3h 2h',
  ];
  for (let i = 1; i < ladder.length; i++) beats(ladder[i], ladder[i - 1]);
});

test('desempates por kicker', () => {
  beats('Ks Kd Ah 7c 4s', 'Kh Kc Qh 7d 4d');
  beats('Ks Kd Ah 7c 5s', 'Kh Kc Ad 7d 4d');
  beats('As Ad 3h 3c 9s', 'Ks Kd Qh Qc As');
  beats('As Ad 3h 3c 9s', 'Ah Ac 3s 3d 8s');
  beats('8s 8d 8h Ac 2s', '8c 8s 8d Kc Qs');
  beats('As Ks 9s 7s 4s', 'Ah Kh 9h 7h 3h');
  beats('3s 3d 3h 2c 2s', '2h 2d 2c As Ac');
});

test('escalera A-2-3-4-5: vale y es la más baja', () => {
  const wheel = ev('As 2d 3h 4c 5s Kd Kh');
  assert.equal(wheel.category, 4);
  assert.equal(wheel.score[1], 5);
  assert.deepEqual(wheel.best.map((c) => c[0]), ['5', '4', '3', '2', 'A']);
  beats('2s 3d 4h 5c 6s', 'As 2d 3h 4c 5s');
  assert.equal(ev('Qs Kd Ah 2c 3s').category, 0, 'no hay escalera dando la vuelta');
});

test('elige las 5 mejores de 7', () => {
  assert.equal(ev('Ks Kd Kh 7c 7s 7d 2h').name, 'Full de reyes y sietes');
  assert.equal(ev('2s 4s 6s 8s Ts Qd Qh').category, 5);
});

test('manos empatadas: la mesa juega', () => {
  const ranked = rankHands(['As', 'Kd', 'Qh', 'Jc', 'Ts'], [
    { id: 'a', hole: ['2s', '3d'] },
    { id: 'b', hole: ['4h', '5c'] },
  ]);
  assert.deepEqual(winnersOf(ranked), ['a', 'b']);
  assert.match(explain(ranked, (id) => id), /empatan/);
});

test('explica por qué gana', () => {
  const ranked = rankHands(['Ks', '7d', '2h', '9c', '4s'], [
    { id: 'Ana', hole: ['Kd', 'Ad'] },
    { id: 'Luis', hole: ['Kh', 'Qc'] },
  ]);
  assert.match(explain(ranked, (id) => id), /Ana.*as contra reina/);
});

test('rechaza cartas repetidas', () => {
  assert.throws(() => evaluate(['As', 'As', 'Kd', 'Qh', 'Jc']));
  assert.throws(() => rankHands(['As', 'Kd', 'Qh', 'Jc', 'Ts'], [{ id: 'a', hole: ['As', '2d'] }]));
  assert.equal(fullDeck().length, 52);
});
