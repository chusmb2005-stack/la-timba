// Preguntas del modo practicar. `rnd` devuelve un número en [0, 1), así se puede probar.
import { RANKS, SUITS, fullDeck } from './cards.js';
import { CATEGORIES, explain, rankHands, winnersOf } from './evaluator.js';

export function shuffle(list, rnd = Math.random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const pick = (list, rnd) => list[Math.floor(rnd() * list.length)];

/** Cinco cartas que forman justo la categoría pedida (0 carta alta … 8 escalera de color). */
export function handOfCategory(category, rnd = Math.random) {
  const ranks = shuffle([...RANKS], rnd);
  const suits = shuffle([...SUITS], rnd);
  const of = (rank, n) => suits.slice(0, n).map((s) => rank + s);
  const loose = (from, n) => ranks.slice(from, from + n).map((r, i) => r + suits[i % 4]);
  // Escalera: de A-2-3-4-5 (empieza en el as) a 10-J-Q-K-A.
  const run = () => {
    const start = Math.floor(rnd() * 10);
    return [0, 1, 2, 3, 4].map((i) => ('A' + RANKS)[start + i]);
  };
  const isRun = (cards) => {
    const v = cards.map((c) => RANKS.indexOf(c[0])).sort((a, b) => a - b);
    return v[4] - v[0] === 4 || String(v) === '0,1,2,3,12';
  };
  switch (category) {
    case 8: return run().map((r) => r + suits[0]);
    case 7: return [...of(ranks[0], 4), ...loose(1, 1)];
    case 6: return [...of(ranks[0], 3), ...of(ranks[1], 2)];
    case 5: {
      let cards;
      do cards = shuffle([...RANKS], rnd).slice(0, 5).map((r) => r + suits[0]); while (isRun(cards));
      return cards;
    }
    case 4: return run().map((r, i) => r + suits[i % 4]);
    case 3: return [...of(ranks[0], 3), ranks[1] + suits[3], ranks[2] + suits[0]];
    case 2: return [...of(ranks[0], 2), ...of(ranks[1], 2), ranks[2] + suits[2]];
    case 1: return [...of(ranks[0], 2), ranks[1] + suits[2], ranks[2] + suits[3], ranks[3] + suits[0]];
    default: {
      let cards;
      do cards = shuffle([...RANKS], rnd).slice(0, 5).map((r, i) => r + suits[i % 4]); while (isRun(cards));
      return cards;
    }
  }
}

/** [pregunta, respuesta buena, [malas], explicación] */
export const THEORY = [
  ['Ha salido el flop y nadie ha apostado. Te toca. ¿Qué puedes hacer?', 'Pasar o apostar', ['Solo apostar', 'Igualar la ciega grande', 'Solo retirarte'], 'Si no hay apuesta que igualar puedes pasar gratis o apostar.'],
  ['Puedes pasar gratis. ¿Tiene sentido retirarse?', 'No: pasar no cuesta nada', ['Sí, si tus cartas son malas', 'Sí, para ahorrar fichas'], 'Retirarte cuando puedes pasar es regalar la opción de ganar.'],
  ['Ciegas 5/10. Alguien ha subido a 30 y tú no has puesto nada. ¿Cuánto cuesta igualar?', '30', ['20', '40', '10'], 'Igualar es llegar a la apuesta más alta de la ronda.'],
  ['En el flop alguien apuesta 40. ¿Cuál es la subida mínima?', 'Hasta 80', ['Hasta 50', 'Hasta 60', 'Hasta 41'], 'Hay que subir al menos tanto como la última apuesta o subida: 40 más 40.'],
  ['Ciega grande 10. Alguien sube a 40. ¿Hasta cuánto hay que subir como mínimo para resubir?', '70', ['50', '80', '60'], 'La última subida fue de 30 (de 10 a 40), así que el mínimo es 40 más 30.'],
  ['¿Quién habla primero antes del flop?', 'El de la izquierda de la ciega grande', ['La ciega pequeña', 'El botón', 'La ciega grande'], 'Las ciegas ya han puesto fichas y hablan las últimas en esa ronda.'],
  ['¿Quién habla primero después del flop?', 'El primero a la izquierda del botón que siga en la mano', ['La ciega grande', 'Quien subió antes del flop', 'El botón'], 'Desde el flop se empieza siempre por la izquierda del botón.'],
  ['Quedáis dos. ¿Quién habla primero antes del flop?', 'El botón, que pone la ciega pequeña', ['La ciega grande', 'Da igual'], 'Con dos jugadores el botón habla primero antes del flop y último después.'],
  ['¿Cuántas cartas salen en el flop?', 'Tres', ['Una', 'Dos', 'Cinco'], 'El flop son tres cartas; el turn y el river, una cada uno.'],
  ['Dos jugadores tienen la misma pareja de reyes. ¿Qué desempata?', 'La carta más alta de las otras', ['El palo de la pareja', 'Gana quien apostó', 'Siempre se reparte'], 'Esa carta se llama kicker. Si las cinco cartas valen igual, se reparte.'],
  ['Dos jugadores tienen la misma escalera con palos distintos. ¿Quién gana?', 'Se reparten el bote', ['Quien tenga picas', 'Quien tenga corazones'], 'En el Hold’em ningún palo vale más que otro.'],
  ['¿Qué gana: color o escalera?', 'Color', ['Escalera', 'Empatan'], 'El color es más difícil de conseguir.'],
  ['¿Qué gana: trío o doble pareja?', 'Trío', ['Doble pareja', 'La que tenga la carta más alta'], 'El trío está por encima de la doble pareja.'],
  ['¿A-2-3-4-5 es escalera?', 'Sí, y es la más baja', ['No', 'Sí, y es la más alta'], 'El as puede valer uno al principio de la escalera, pero no dar la vuelta (Q-K-A-2-3 no vale).'],
  ['Vas all-in con 100 y otros dos siguen apostando fuerte. ¿Qué puedes ganar?', 'El bote principal: hasta 100 de cada uno', ['Todo lo que haya en la mesa', 'Solo tus 100'], 'Lo que ellos apuestan de más va a un bote lateral al que no optas.'],
  ['Tienes 7 y 2 de distinto palo y alguien ha subido. ¿Qué es lo sensato?', 'Retirarte', ['Subir más', 'Ir all-in'], '7-2 de distinto palo es la peor mano de salida.'],
  ['Tienes dos ases antes del flop. ¿Qué es lo recomendable?', 'Subir', ['Retirarte', 'Solo pasar o igualar'], 'Es la mejor mano de salida: interesa hacer crecer el bote y tener pocos rivales.'],
  ['En el flop tienes cuatro cartas del mismo palo. ¿Cuántas cartas de la baraja te dan color?', '9', ['4', '13', '5'], 'Hay 13 de cada palo y ya ves 4: quedan 9.'],
  ['Alguien echa al centro una sola ficha grande sin decir nada. ¿Qué ha hecho?', 'Igualar', ['Subir', 'Nada, puede decidir'], 'Una sola ficha sin avisar cuenta como igualar. Para subir, dilo antes.'],
  ['En el showdown, ¿quién enseña primero?', 'Quien hizo la última apuesta del river', ['El botón', 'Quien tenga menos fichas'], 'Si en el river nadie apostó, empieza el primero a la izquierda del botón.'],
];

const theory = ([text, right, wrong, why], rnd) => ({ type: 'theory', text, options: shuffle([right, ...wrong], rnd), answer: right, why });

function nameQuestion(category, rnd) {
  const others = shuffle(CATEGORIES.filter((_, i) => i !== category), rnd).slice(0, 3);
  return {
    type: 'name',
    text: '¿Qué jugada es esta?',
    cards: shuffle(handOfCategory(category, rnd), rnd),
    options: shuffle([CATEGORIES[category], ...others], rnd),
    answer: CATEGORIES[category],
    why: `Es ${CATEGORIES[category].toLowerCase()}.`,
  };
}

function winnerQuestion(rnd) {
  const deck = shuffle(fullDeck(), rnd);
  const board = deck.slice(0, 5);
  const holes = [{ id: 'A', hole: deck.slice(5, 7) }, { id: 'B', hole: deck.slice(7, 9) }];
  const ranked = rankHands(board, holes);
  const winners = winnersOf(ranked);
  const nameOf = (id) => `la mano ${id}`;
  return {
    type: 'winner',
    text: '¿Qué mano gana?',
    board,
    holes,
    options: ['Mano A', 'Mano B', 'Empate'],
    answer: winners.length > 1 ? 'Empate' : `Mano ${winners[0]}`,
    why: explain(ranked, nameOf),
  };
}

export function buildRound(rnd = Math.random) {
  const categories = shuffle([1, 2, 3, 4, 5, 6, 7, 8], rnd).slice(0, 3);
  return shuffle([
    ...categories.map((c) => nameQuestion(c, rnd)),
    ...[0, 1, 2].map(() => winnerQuestion(rnd)),
    ...shuffle(THEORY, rnd).slice(0, 4).map((q) => theory(q, rnd)),
  ], rnd);
}
