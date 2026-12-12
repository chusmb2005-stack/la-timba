// Una carta es un texto de 2 caracteres: valor + palo ('As', 'Td', '2c').
export const RANKS = '23456789TJQKA';
export const SUITS = 'shdc';

export const SUIT_NAMES = { s: 'picas', h: 'corazones', d: 'diamantes', c: 'tréboles' };

const NAMES = ['dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'jota', 'reina', 'rey', 'as'];
const PLURALS = ['doses', 'treses', 'cuatros', 'cincos', 'seises', 'sietes', 'ochos', 'nueves', 'dieces', 'jotas', 'reinas', 'reyes', 'ases'];

/** Valor numérico de 2 a 14 (as). */
export const rankValue = (card) => RANKS.indexOf(card[0]) + 2;
export const rankName = (v) => NAMES[v - 2];
export const rankPlural = (v) => PLURALS[v - 2];
export const rankLabel = (card) => (card[0] === 'T' ? '10' : card[0]);
export const cardName = (card) => `${rankName(rankValue(card))} de ${SUIT_NAMES[card[1]]}`;

export const isCard = (c) =>
  typeof c === 'string' && c.length === 2 && RANKS.includes(c[0]) && SUITS.includes(c[1]);

export const fullDeck = () => [...SUITS].flatMap((s) => [...RANKS].map((r) => r + s));
