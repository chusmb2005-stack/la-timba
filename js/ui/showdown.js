// Hoja de final de mano: elegir ganador a dedo o meter las cartas y que lo explique la app.
import { $, esc, sheet } from './dom.js';
import { cardsHTML } from './art.js';
import { createPicker, repaint } from './picker.js';
import { CATEGORIES, explain, rankHands, winnersOf } from '../core/evaluator.js';

export const potName = (i, total) => (total === 1 ? 'Bote' : i === 0 ? 'Bote principal' : `Bote lateral ${i}`);

export const rankingHTML = (ranked, nameOf) => `<ol class="clasificacion">${ranked.map((r, i) => `<li style="--i:${i}">
  <span><strong>${esc(nameOf(r.id))}</strong> ${r.name}</span><span class="mini">${cardsHTML(r.best)}</span></li>`).join('')}</ol>`;

export function openShowdown(game, onAward, startWithCards = false) {
  const { pots } = game.hand;
  const nameOf = (id) => game.players.find((p) => p.id === id).name;
  const contenders = [...new Set(pots.flatMap((p) => p.eligible))];
  const picked = pots.map((p) => new Set(p.eligible.length === 1 ? p.eligible : []));
  const picker = createPicker([{ title: 'En la mesa', size: 5 }, ...contenders.map((id) => ({ title: nameOf(id), size: 2 }))]);
  let handName = '';
  let verdict = null;

  const { body, close } = sheet('¿Quién gana?', '');

  function manual() {
    body.innerHTML = `
      ${pots.map((pot, i) => `
        <fieldset class="bote-opcion">
          <legend>${potName(i, pots.length)}: ${pot.amount} fichas</legend>
          <div class="fila">${pot.eligible.map((id) => `
            <button type="button" class="eleccion" data-pot="${i}" data-id="${id}" aria-pressed="${picked[i].has(id)}">
              <span class="punto" style="--color:${game.players.find((p) => p.id === id).color}"></span>${esc(nameOf(id))}</button>`).join('')}
          </div>
        </fieldset>`).join('')}
      <p class="ayuda">Si hay empate, marca a todos los que empatan.</p>
      <label class="campo"><span>Jugada ganadora (opcional)</span>
        <select data-hand><option value="">No apuntarla</option>
        ${[...CATEGORIES].reverse().map((c) => `<option ${c === handName ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
      <button type="button" class="boton grande" data-confirm ${picked.every((s) => s.size) ? '' : 'disabled'}>Repartir</button>
      <button type="button" class="boton secundario" data-mode="cards">No nos aclaramos: meter las cartas</button>`;
  }

  function cards() {
    let result = '';
    if (picker.complete) {
      const [board, ...holes] = picker.values;
      const ranked = rankHands(board, contenders.map((id, i) => ({ id, hole: holes[i] })));
      verdict = {
        winners: pots.map((p) => winnersOf(ranked.filter((r) => p.eligible.includes(r.id)))),
        handName: ranked[0].name,
      };
      result = `<div class="veredicto aparece">
        ${pots.map((pot, i) => `<p><strong>${potName(i, pots.length)} (${pot.amount}):</strong>
          ${esc(explain(ranked.filter((r) => pot.eligible.includes(r.id)), nameOf))}</p>`).join('')}
        ${rankingHTML(ranked, nameOf)}
        <button type="button" class="boton grande" data-award>Repartir así</button></div>`;
    }
    body.innerHTML = `${picker.slotsHTML()}
      ${result || picker.selectorHTML()}
      <button type="button" class="boton secundario" data-mode="manual">Volver a elegir a dedo</button>`;
  }

  let view = startWithCards ? cards : manual;

  body.addEventListener('click', (e) => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.dataset.pot !== undefined) {
      const set = picked[t.dataset.pot];
      set.has(t.dataset.id) ? set.delete(t.dataset.id) : set.add(t.dataset.id);
    } else if (t.dataset.mode) view = t.dataset.mode === 'cards' ? cards : manual;
    else if (t.hasAttribute('data-confirm')) {
      close();
      return onAward(picked.map((s) => [...s]), handName || null);
    } else if (t.hasAttribute('data-award')) {
      close();
      return onAward(verdict.winners, verdict.handName);
    } else if (!picker.click(t)) return;
    repaint(body, t, view);
    if (view === cards) $('.veredicto', body)?.scrollIntoView({ block: 'start' });
  });
  body.addEventListener('change', (e) => {
    if (e.target.matches('[data-hand]')) handName = e.target.value;
  });

  view();
}
