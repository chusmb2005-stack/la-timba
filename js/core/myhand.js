// «¿Qué tengo?»: tu jugada con las cartas que hay y lo que puede traer la siguiente.
import { fullDeck, rankName, rankPlural, rankValue } from './cards.js';
import { CATEGORIES, evaluate } from './evaluator.js';

/** Lo que ya tiene todo el mundo con las cartas del centro (4 o 5). */
function tableCategory(cards) {
  if (cards.length >= 5) return evaluate(cards).category;
  const counts = {};
  for (const c of cards) counts[c[0]] = (counts[c[0]] || 0) + 1;
  const shape = Object.values(counts).sort((a, b) => b - a).join('');
  return { 4: 7, 31: 3, 22: 2, 211: 1 }[shape] ?? 0;
}

export function myHand(hole, board) {
  const mine = hole.filter(Boolean);
  const table = board.filter(Boolean);
  if (mine.length < 2) return null;

  if (table.length < 3) {
    const [a, b] = mine.map(rankValue).sort((x, y) => y - x);
    return { name: a === b ? `Pareja de ${rankPlural(a)}` : `Carta alta: ${rankName(a)}`, category: a === b ? 1 : 0, next: [] };
  }

  const cards = [...mine, ...table];
  const { name, category, best } = evaluate(cards);
  const next = [];
  if (table.length < 5) {
    const counts = {};
    for (const card of fullDeck()) {
      if (cards.includes(card)) continue;
      const found = evaluate([...cards, card]).category;
      // Solo cuenta si la carta te mejora a ti más que a la mesa sola.
      const shared = tableCategory([...table, card]);
      if (found > category && found > shared) counts[found] = (counts[found] || 0) + 1;
    }
    for (const [c, outs] of Object.entries(counts).sort((a, b) => b[0] - a[0])) {
      next.push({ name: CATEGORIES[c], outs });
    }
  }
  return { name, category, next, best };
}
