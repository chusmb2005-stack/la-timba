// Cartas, palos, fichas e iconos dibujados en SVG.
import { cardName, rankLabel } from '../core/cards.js';

const SUIT_PATHS = {
  s: 'M12 2C9 7 3 9.500 3 14a4.500 4.500 0 0 0 7.800 3.100C10.600 19 10 20.800 8.500 22h7c-1.500-1.200-2.100-3-2.300-4.900A4.500 4.500 0 0 0 21 14c0-4.500-6-7-9-12Z',
  h: 'M12 21C7 17 2 13.200 2 8.500A5.200 5.200 0 0 1 12 6a5.200 5.200 0 0 1 10 2.500C22 13.200 17 17 12 21Z',
  d: 'M12 1.500 20.500 12 12 22.500 3.500 12Z',
  c: 'M12 2.500a4.500 4.500 0 0 0-3.600 7.200A4.500 4.500 0 1 0 10.800 16c-.2 2.500-.8 4.500-2.300 6h7c-1.500-1.500-2.100-3.500-2.300-6a4.500 4.500 0 1 0 2.400-6.300A4.500 4.500 0 0 0 12 2.500Z',
};

export const suit = (s) => `<svg class="palo palo-${s}" viewBox="0 0 24 24" aria-hidden="true"><path d="${SUIT_PATHS[s]}"/></svg>`;

/** card: 'As' | null (boca abajo). */
export function cardHTML(card, extra = '') {
  if (!card) return `<span class="carta carta-dorso ${extra}" role="img" aria-label="Carta boca abajo">${suit('s')}</span>`;
  return `<span class="carta carta-cara ${'hd'.includes(card[1]) ? 'roja' : 'negra'} ${extra}" role="img" aria-label="${cardName(card)}">
    <b>${rankLabel(card)}</b>${suit(card[1])}<i>${suit(card[1])}</i></span>`;
}

export const cardsHTML = (cards, extra) => cards.map((c) => cardHTML(c, extra)).join('');

export const chipHTML = (tone = '') => `<span class="ficha ${tone}" aria-hidden="true"></span>`;

const icon = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true" class="trazo"><path d="${d}"/></svg>`;
export const icons = {
  menu: icon('M4 7h16M4 12h16M4 17h16'),
  share: icon('M12 15V4M8 7l4-4 4 4M6 11H5v9h14v-9h-1'),
  undo: icon('M9 7 4 12l5 5M4 12h10a6 6 0 0 1 6 6'),
  sound: icon('M4 9h4l5-4v14l-5-4H4zM17 9a4 4 0 0 1 0 6'),
  mute: icon('M4 9h4l5-4v14l-5-4H4zM17 9l5 6M22 9l-5 6'),
  back: icon('M15 5l-7 7 7 7'),
  drag: icon('M8 6h.01M8 12h.01M8 18h.01M15 6h.01M15 12h.01M15 18h.01'),
  trash: icon('M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13'),
  pause: icon('M9 5v14M15 5v14'),
  play: icon('M8 5l11 7-11 7z'),
};
