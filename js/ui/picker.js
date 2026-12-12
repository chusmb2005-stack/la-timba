// Selector de cartas: huecos por grupos y una baraja por palos.
import { esc } from './dom.js';
import { cardHTML, suit } from './art.js';
import { RANKS, SUIT_NAMES, SUITS, cardName, fullDeck, rankLabel } from '../core/cards.js';
import { shuffle } from '../core/quiz.js';

export function createPicker(groups) {
  const values = groups.map((g) => Array(g.size).fill(null));
  const slots = groups.flatMap((g, group) => values[group].map((_, i) => ({ group, i, label: `${g.title}, carta ${i + 1}` })));
  let active = 0;
  let suitNow = 's';
  const get = (s) => values[s.group][s.i];
  const set = (s, card) => { values[s.group][s.i] = card; };

  const slotHTML = (n) => {
    const s = slots[n];
    const card = get(s);
    return `<button type="button" class="hueco" data-slot="${n}" aria-pressed="${n === active}"
      aria-label="${esc(s.label)}: ${card ? cardName(card) : 'vacía'}">${card ? cardHTML(card) : ''}</button>`;
  };

  return {
    values,
    get complete() { return slots.every(get); },
    slotsHTML() {
      return groups.map((g, group) => `
        <div class="huecos"><h3>${esc(g.title)}</h3><div class="fila">${slots.map((s, n) => (s.group === group ? slotHTML(n) : '')).join('')}</div></div>`).join('');
    },
    selectorHTML() {
      const used = new Set(slots.map(get).filter(Boolean));
      const color = 'hd'.includes(suitNow) ? 'roja' : 'negra';
      return `<div class="selector">
        <p aria-live="polite">Carta de <strong>${esc(slots[active].label)}</strong>: elige palo y número</p>
        <div class="palos">${[...SUITS].map((s) => `<button type="button" class="naipe ${'hd'.includes(s) ? 'roja' : 'negra'}"
          data-suit="${s}" aria-pressed="${s === suitNow}" aria-label="${SUIT_NAMES[s]}">${suit(s)}</button>`).join('')}</div>
        <div class="baraja">${[...RANKS].reverse().map((r) =>
          `<button type="button" class="naipe ${color}" data-card="${r + suitNow}" ${used.has(r + suitNow) ? 'disabled' : ''}
            aria-label="${cardName(r + suitNow)}">${rankLabel(r + suitNow)}${suit(suitNow)}</button>`).join('')}</div>
      </div>`;
    },
    /** Devuelve true si el botón pulsado era del selector. */
    click(button) {
      const { slot, suit: s, card } = button.dataset;
      if (slot !== undefined) {
        active = Number(slot);
        set(slots[active], null);
      } else if (s) suitNow = s;
      else if (card) {
        set(slots[active], card);
        const next = slots.findIndex((x) => !get(x));
        if (next >= 0) active = next;
      } else return false;
      return true;
    },
    deal() {
      const deck = shuffle(fullDeck());
      slots.forEach((s, i) => set(s, deck[i]));
    },
    clear() {
      slots.forEach((s) => set(s, null));
      active = 0;
    },
  };
}

/** Repinta sin perder el foco del teclado ni la posición. */
export function repaint(container, button, paint) {
  const again = [...button.attributes].filter((a) => a.name.startsWith('data-')).map((a) => `[${a.name}="${a.value}"]`).join('');
  const scroll = container.scrollTop;
  paint();
  container.scrollTop = scroll;
  if (again) container.querySelector(again)?.focus({ preventScroll: true });
}
