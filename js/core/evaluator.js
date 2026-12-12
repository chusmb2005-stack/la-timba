import { isCard, rankName, rankPlural, rankValue } from './cards.js';

export const CATEGORIES = [
  'Carta alta', 'Pareja', 'Doble pareja', 'Trío', 'Escalera',
  'Color', 'Full', 'Póker', 'Escalera de color',
];

/** Puntúa exactamente 5 cartas: [categoría, ...desempates]. Más alto gana. */
function score5(cards) {
  const values = cards.map(rankValue).sort((a, b) => b - a);
  const flush = cards.every((c) => c[1] === cards[0][1]);

  const counts = new Map();
  for (const v of values) counts.set(v, (counts.get(v) || 0) + 1);
  // Primero los grupos más grandes y, a igualdad, los de valor más alto.
  const groups = [...counts].sort((a, b) => b[1] - a[1] || b[0] - a[0]);
  const ordered = groups.map(([v]) => v);
  const shape = groups.map(([, n]) => n).join('');

  let straightHigh = 0;
  if (groups.length === 5) {
    if (values[0] - values[4] === 4) straightHigh = values[0];
    else if (values[0] === 14 && values[1] === 5) straightHigh = 5; // A-2-3-4-5
  }

  if (straightHigh && flush) return [8, straightHigh];
  if (shape === '41') return [7, ...ordered];
  if (shape === '32') return [6, ...ordered];
  if (flush) return [5, ...values];
  if (straightHigh) return [4, straightHigh];
  if (shape === '311') return [3, ...ordered];
  if (shape === '221') return [2, ...ordered];
  if (shape === '2111') return [1, ...ordered];
  return [0, ...values];
}

export function compareScores(a, b) {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const d = (a[i] || 0) - (b[i] || 0);
    if (d) return Math.sign(d);
  }
  return 0;
}

function* combos(list, k, start = 0, picked = []) {
  if (picked.length === k) {
    yield picked;
    return;
  }
  for (let i = start; i <= list.length - (k - picked.length); i++) {
    yield* combos(list, k, i + 1, [...picked, list[i]]);
  }
}

/** La mejor jugada de 5 cartas entre 5, 6 o 7. */
export function evaluate(cards) {
  if (cards.length < 5 || cards.length > 7 || !cards.every(isCard) || new Set(cards).size !== cards.length) {
    throw new Error('Hacen falta entre 5 y 7 cartas distintas y válidas');
  }
  let best = null;
  for (const five of combos(cards, 5)) {
    const score = score5(five);
    if (!best || compareScores(score, best.score) > 0) best = { score, cards: five };
  }
  return { ...best, category: best.score[0], name: describe(best.score), best: sortForDisplay(best) };
}

function sortForDisplay({ cards, score }) {
  const count = (c) => cards.filter((x) => x[0] === c[0]).length;
  const wheel = (score[0] === 4 || score[0] === 8) && score[1] === 5;
  const val = (c) => (wheel && c[0] === 'A' ? 1 : rankValue(c));
  return [...cards].sort((a, b) => count(b) - count(a) || val(b) - val(a));
}

const de = (v) => (v === 11 || v === 12 ? 'la' : 'el');

export function describe(score) {
  const [cat, a, b] = score;
  switch (cat) {
    case 8: return a === 14 ? 'Escalera real' : `Escalera de color hasta ${de(a)} ${rankName(a)}`;
    case 7: return `Póker de ${rankPlural(a)}`;
    case 6: return `Full de ${rankPlural(a)} y ${rankPlural(b)}`;
    case 5: return `Color (carta más alta: ${rankName(a)})`;
    case 4: return `Escalera hasta ${de(a)} ${rankName(a)}`;
    case 3: return `Trío de ${rankPlural(a)}`;
    case 2: return `Doble pareja de ${rankPlural(a)} y ${rankPlural(b)}`;
    case 1: return `Pareja de ${rankPlural(a)}`;
    default: return `Carta alta: ${rankName(a)}`;
  }
}

/**
 * Ordena a los jugadores de mejor a peor mano.
 * entries: [{ id, hole: [c, c] }]
 */
export function rankHands(board, entries) {
  const all = [...board, ...entries.flatMap((e) => e.hole)];
  if (new Set(all).size !== all.length) throw new Error('Hay una carta repetida');
  return entries
    .map((e) => ({ id: e.id, ...evaluate([...e.hole, ...board]) }))
    .sort((a, b) => compareScores(b.score, a.score));
}

export const winnersOf = (ranked) =>
  ranked.filter((r) => compareScores(r.score, ranked[0].score) === 0).map((r) => r.id);

const upper = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const lower = (s) => s.charAt(0).toLowerCase() + s.slice(1);

/** Frase en lenguaje llano sobre por qué la mejor mano gana a la siguiente. */
export const explain = (ranked, nameOf) => upper(sentence(ranked, nameOf));

function sentence(ranked, nameOf) {
  const [top] = ranked;
  const winners = winnersOf(ranked);
  if (winners.length > 1) {
    return `${winners.map(nameOf).join(' y ')} empatan: sus cinco mejores cartas valen lo mismo (${top.name}). Se reparten el bote.`;
  }
  const next = ranked[1];
  if (!next) return `${nameOf(top.id)} gana con ${top.name}.`;
  const who = nameOf(top.id);
  const other = nameOf(next.id);
  if (top.category !== next.category) {
    return `${who} gana: ${lower(top.name)} está por encima de ${lower(next.name)} (${other}) en el ranking de manos.`;
  }
  const i = top.score.findIndex((v, k) => v !== next.score[k]);
  return `${who} y ${other} tienen la misma jugada (${CATEGORIES[top.category].toLowerCase()}). ` +
    `Decide la primera carta distinta: ${rankName(top.score[i])} contra ${rankName(next.score[i])}, y gana ${who}.`;
}
