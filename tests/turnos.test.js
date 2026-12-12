import test from 'node:test';
import assert from 'node:assert/strict';
import { NAMES, SCENES, buildTimeline, speakingOrder } from '../js/core/turnos.js';
import { act, createGame, dealNext, legalActions, startHand } from '../js/core/engine.js';

// Repite en el motor las acciones de la animación: si el orden explicado no fuera
// el real, el motor diría que no es el turno de esa persona.
test('la animación de turnos sigue el mismo orden que el motor', () => {
  let game = null;
  let seats = null;
  const id = (seat) => `s${seat}`;
  for (const scene of SCENES) {
    for (const step of scene.steps) {
      if (step.hand) {
        seats = step.hand.seats;
        game = startHand(createGame({
          players: seats.map((s) => ({ id: id(s), name: NAMES[s] })),
          stack: 1000, sb: 5, bb: 10, button: seats.indexOf(step.hand.button),
        }));
        const { button, sb, bb } = game.positions;
        const frame = buildTimeline().find((s) => s.id === scene.id).frames[0];
        assert.deepEqual([button, sb, bb], [frame.button, frame.sb, frame.bb].map(id), scene.id);
      } else if (step.board) {
        game = dealNext(game);
      } else if (step.act !== undefined) {
        assert.equal(game.hand.toAct, id(step.act), `${scene.id}: «${step.caption}»`);
        const { isBet } = legalActions(game);
        if (step.type === 'raise') assert.equal(step.caption.includes('apuesta'), isBet, step.caption);
        game = act(game, { type: step.type, to: step.to });
      } else if (step.collect || step.showdown !== undefined) {
        assert.equal(game.hand.toAct, null, `${scene.id}: la ronda debería estar cerrada`);
      }
    }
  }
});

test('el número de orden empieza por quien tiene el turno', () => {
  const timeline = buildTimeline();
  for (const scene of timeline) {
    scene.frames.forEach((frame, i) => {
      const first = Object.entries(frame.order).find(([, n]) => n === 1)?.[0];
      if (first === undefined) return;
      const next = scene.frames.slice(i + 1).find((f) => f.say[f.active] && !f.say[f.active].startsWith('Ciega'));
      if (next) assert.equal(next.active, Number(first), `${scene.id}: ${frame.caption}`);
    });
  }
});

test('orden de habla en el preflop y después', () => {
  const six = { seats: [0, 1, 2, 3, 4, 5], button: 0, folded: [] };
  assert.deepEqual(speakingOrder(six, 'preflop'), { 3: 1, 4: 2, 5: 3, 0: 4, 1: 5, 2: 6 });
  assert.deepEqual(speakingOrder({ ...six, folded: [1] }, 'flop'), { 2: 1, 3: 2, 4: 3, 5: 4, 0: 5 });
  const two = { seats: [0, 3], button: 0, folded: [] };
  assert.deepEqual(speakingOrder(two, 'preflop'), { 0: 1, 3: 2 });
  assert.deepEqual(speakingOrder(two, 'flop'), { 3: 1, 0: 2 });
});

test('cada fotograma tiene explicación y las fichas cuadran', () => {
  for (const scene of buildTimeline()) {
    assert.ok(scene.frames.length > 1);
    for (const f of scene.frames) {
      assert.ok(f.caption, scene.id);
      assert.ok(f.ms > 0);
    }
  }
  const turn = buildTimeline().find((s) => s.id === 'turn');
  assert.equal(turn.frames.at(-1).pot, 40 + 60 + 180);
});
