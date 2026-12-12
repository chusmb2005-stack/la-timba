// Practicar: quiz con puntuación y comparador «¿qué mano gana?».
import { $, $$, esc } from './dom.js';
import { cardsHTML } from './art.js';
import { createPicker, repaint } from './picker.js';
import { rankingHTML } from './showdown.js';
import { tabBar } from './nav.js';
import { confetti, play, vibrate } from './fx.js';
import { buildRound } from '../core/quiz.js';
import { explain, rankHands } from '../core/evaluator.js';

export function renderPractice(root, ctx) {
  let mode = 'quiz';
  let round = null;
  let index = 0;
  let score = 0;
  let chosen = null;
  let players = 2;
  let picker = newPicker();

  function newPicker() {
    return createPicker([
      { title: 'En la mesa', size: 5 },
      ...Array.from({ length: players }, (_, i) => ({ title: `Mano ${'ABCD'[i]}`, size: 2 })),
    ]);
  }

  root.innerHTML = `
    <div class="pantalla practicar con-pestanas">
      <header class="cabecera"><h1>Practicar</h1></header>
      <div class="pestanas" role="tablist">
        <button type="button" role="tab" data-mode="quiz">Quiz</button>
        <button type="button" role="tab" data-mode="compare">¿Qué mano gana?</button>
      </div>
      <div class="contenido" role="tabpanel"></div>
    </div>
    ${tabBar('practice')}`;
  const content = $('.contenido', root);

  function question(q) {
    const answered = chosen !== null;
    const table = q.type === 'winner'
      ? `<div class="tapete"><div class="ejemplo-fila" aria-label="Cartas de la mesa">${cardsHTML(q.board)}</div>
          <div class="manos-quiz">${q.holes.map((h) => `<div><strong>Mano ${h.id}</strong><div class="ejemplo-fila">${cardsHTML(h.hole)}</div></div>`).join('')}</div></div>`
      : q.type === 'name' ? `<div class="tapete"><div class="ejemplo-fila">${cardsHTML(q.cards)}</div></div>` : '';
    const good = chosen === q.answer;
    return `
      <div class="avance" aria-hidden="true"><span style="--v:${(index + (answered ? 1 : 0)) / round.length};--antes:${(index + (answered ? 0 : -1)) / round.length}"></span></div>
      <p class="progreso">Pregunta ${index + 1} de ${round.length}. Aciertos: ${score}</p>
      <article class="pregunta ${answered ? '' : 'entra-lado'}">
        <h2>${esc(q.text)}</h2>
        ${table}
        <div class="respuestas">${q.options.map((o, i) => {
          const state = !answered ? '' : o === q.answer ? 'buena' : o === chosen ? 'mala' : '';
          return `<button type="button" class="eleccion ${state}" data-answer="${i}" ${answered ? 'aria-disabled="true"' : ''}>${esc(o)}
            ${state === 'buena' ? '<b>✓ Correcta</b>' : state === 'mala' ? '<b>✗ No es</b>' : ''}</button>`;
        }).join('')}</div>
        <div role="status">${answered ? `<p class="explicacion aparece"><strong>${good ? '¡Bien!' : 'Casi.'}</strong> ${esc(q.why)}</p>` : ''}</div>
      </article>
      ${answered ? `<button type="button" class="boton grande" data-next>${index === round.length - 1 ? 'Ver el resultado' : 'Siguiente pregunta'}</button>` : ''}`;
  }

  const views = {
    quiz() {
      const best = ctx.data.best || 0;
      if (!round) {
        content.innerHTML = `<p>Diez preguntas sobre qué jugada es cada una, quién gana y qué hacer en tu turno.</p>
          ${best ? `<p>Tu mejor resultado: <strong>${best} de 10</strong>.</p>` : ''}
          <button type="button" class="boton grande" data-start>Empezar el quiz</button>`;
      } else if (index >= round.length) {
        content.innerHTML = `<p class="nota"><strong>${score}</strong> de ${round.length}</p>
          <p>${score >= 9 ? 'Ya puedes explicárselo a los demás.' : score >= 6 ? 'Vas bien. Repasa las que has fallado en la chuleta.' : 'Echa un vistazo a la chuleta y prueba otra vez.'}</p>
          <button type="button" class="boton grande" data-start>Otra ronda</button>`;
      } else content.innerHTML = question(round[index]);
    },
    compare() {
      let result = '';
      if (picker.complete) {
        const [board, ...holes] = picker.values;
        const ranked = rankHands(board, holes.map((hole, i) => ({ id: 'ABCD'[i], hole })));
        const nameOf = (id) => `la mano ${id}`;
        result = `<div class="veredicto aparece"><p>${esc(explain(ranked, nameOf))}</p>${rankingHTML(ranked, nameOf)}</div>`;
      }
      content.innerHTML = `
        <p class="ayuda">Poned las cartas que tenéis o generadlas al azar.</p>
        <div class="fila">
          <button type="button" class="boton" data-random>Al azar</button>
          <button type="button" class="boton secundario" data-clear>Borrar</button>
          <button type="button" class="boton secundario" data-players="-1" ${players <= 2 ? 'disabled' : ''}>Una mano menos</button>
          <button type="button" class="boton secundario" data-players="1" ${players >= 4 ? 'disabled' : ''}>Una más</button>
        </div>
        ${picker.slotsHTML()}
        ${result || picker.selectorHTML()}`;
    },
  };

  const show = () => {
    $$('[data-mode]', root).forEach((b) => b.setAttribute('aria-selected', b.dataset.mode === mode));
    views[mode]();
  };

  function answer(i) {
    if (chosen !== null) return;
    const q = round[index];
    chosen = q.options[i];
    const good = chosen === q.answer;
    if (good) score++;
    show();
    const button = $(`[data-answer="${i}"]`, content);
    if (good) { confetti(button); vibrate([15, 40, 15]); play('right'); }
    else { button.classList.add('sacudida'); vibrate(60); play('wrong'); }
    $('[data-next]', content).scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  $('.pantalla', root).addEventListener('click', (e) => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.dataset.mode) mode = t.dataset.mode;
    else if (t.hasAttribute('data-start')) { round = buildRound(); index = 0; score = 0; chosen = null; }
    else if (t.dataset.answer !== undefined) return answer(Number(t.dataset.answer));
    else if (t.hasAttribute('data-next')) {
      index++;
      chosen = null;
      if (index >= round.length && score > (ctx.data.best || 0)) { ctx.data.best = score; ctx.persist(); }
      window.scrollTo(0, 0);
    } else if (t.hasAttribute('data-random')) picker.deal();
    else if (t.hasAttribute('data-clear')) picker.clear();
    else if (t.dataset.players) { players += Number(t.dataset.players); picker = newPicker(); }
    else if (!picker.click(t)) return;
    repaint(content, t, show);
  });
  show();
}
