// Turnos: una mesa animada que enseña a quién le toca hablar y por qué.
import { $, $$, esc, reduced } from './dom.js';
import { cardHTML, chipHTML, icons } from './art.js';
import { term } from './terms.js';
import { BOARD, COLORS, NAMES, buildTimeline } from '../core/turnos.js';

const TIMELINE = buildTimeline();

// Asiento 0 abajo; los siguientes, hacia la izquierda (agujas del reloj vistas desde arriba).
const angle = (seat) => (seat * Math.PI) / 3;
const spot = (seat, k = 1, turn = 0) => {
  const a = angle(seat) + turn;
  return { x: 50 - 41 * k * Math.sin(a), y: 50 + 37 * k * Math.cos(a) };
};
const at = ({ x, y }) => `left:${x.toFixed(2)}%;top:${y.toFixed(2)}%`;

const SUMMARY = `
  <section class="turnos-resumen aparece">
    <h2>El orden, en corto</h2>
    <ol class="ronda">
      <li><strong>Siempre hacia la izquierda,</strong> en el sentido de las agujas del reloj: el reparto, las ciegas y los turnos.</li>
      <li><strong>${term('preflop', 'Preflop')}:</strong> empieza quien está a la izquierda de la ${term('ciegagrande', 'ciega grande')}. La ciega grande habla la última y, si nadie ha subido, puede pasar.</li>
      <li><strong>${term('flop', 'Flop')}, ${term('turn', 'turn')} y ${term('river', 'river')}:</strong> empieza el primero que siga en la mano a la izquierda del ${term('boton', 'botón')}. El botón, si sigue, habla el último.</li>
      <li><strong>Quien se retira o está ${term('allin', 'all-in')}</strong> ya no habla: el turno se le salta.</li>
      <li><strong>La ronda acaba</strong> cuando todos han hablado y han puesto lo mismo. Si alguien ${term('subir', 'sube')}, los demás tienen que decidir otra vez.</li>
      <li><strong>En la mano siguiente</strong> el botón pasa un sitio a la izquierda y las ciegas se mueven con él.</li>
      <li><strong>Con dos jugadores</strong> el botón pone la ciega pequeña: habla primero en el preflop y último en las demás rondas.</li>
    </ol>
  </section>`;

function tableHTML() {
  const seats = NAMES.map((name, i) => `
    <div class="t-asiento" data-seat="${i}" style="${at(spot(i))};--color:${COLORS[i]}">
      <span class="t-orden" aria-hidden="true"></span>
      <span class="t-avatar">${esc(name[0])}</span>
      <span class="t-nombre">${esc(name)}</span>
      <span class="t-rol"></span>
      <span class="t-cartas"></span>
      <span class="t-dice"></span>
    </div>
    <span class="t-apuesta" data-bet="${i}" style="${at(spot(i, i === 3 ? 0.42 : 0.52))}"></span>`).join('');
  return `
    <div class="t-mesa" aria-hidden="true">
      <div class="t-borde"><div class="t-fieltro"></div></div>
      <svg class="t-sentido" viewBox="0 0 100 100" preserveAspectRatio="none">
        <defs><marker id="t-punta" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
          <path d="M0 0 10 5 0 10z"/></marker></defs>
        <path d="M50 76 A30 26 0 0 1 20 50" marker-end="url(#t-punta)"/>
        <path d="M50 24 A30 26 0 0 1 80 50" marker-end="url(#t-punta)"/>
      </svg>
      <div class="t-centro">
        <div class="t-tablero"></div>
        <div class="t-bote"></div>
      </div>
      <span class="t-puntero"></span>
      <span class="t-boton">D</span>
      ${seats}
    </div>`;
}

export function renderTurnos(content) {
  let scene = 0;
  let frame = 0;
  let playing = !reduced();
  let timer = null;
  let shown = { board: -1, cards: {} };

  content.innerHTML = `
    <article class="paso turnos aparece">
      <h2>Los turnos</h2>
      <p class="ayuda">Mira cómo pasa el turno en una mano de seis. Puedes pararla y avanzar a tu ritmo.</p>
      <div class="t-escenas" role="group" aria-label="Escenas">
        ${TIMELINE.map((s, i) => `<button type="button" class="eleccion" data-scene="${i}">${i + 1}. ${esc(s.short)}</button>`).join('')}
      </div>
      <h3 class="t-titulo"></h3>
      ${tableHTML()}
      <p class="t-texto" aria-live="polite"></p>
      <div class="t-progreso" aria-hidden="true"><span></span></div>
      <nav class="t-controles" aria-label="Animación">
        <button type="button" class="icono" data-move="-1" aria-label="Paso anterior">${icons.back}</button>
        <button type="button" class="boton" data-play></button>
        <button type="button" class="icono t-adelante" data-move="1" aria-label="Paso siguiente">${icons.back}</button>
      </nav>
    </article>
    ${SUMMARY}`;

  const table = $('.t-mesa', content);
  const seatEls = $$('.t-asiento', table);
  const betEls = $$('.t-apuesta', table);
  const pointer = $('.t-puntero', table);
  const button = $('.t-boton', table);
  const playBtn = $('[data-play]', content);

  function paint() {
    const { frames, title } = TIMELINE[scene];
    const f = frames[frame];
    const last = frame === frames.length - 1;

    $$('[data-scene]', content).forEach((b, i) => b.setAttribute('aria-pressed', i === scene));
    $('.t-titulo', content).textContent = title;
    $('.t-texto', content).textContent = f.caption;
    $('.t-progreso span', content).style.transform = `scaleX(${(frame + 1) / frames.length})`;
    $('[data-move="-1"]', content).disabled = scene === 0 && frame === 0;
    $('[data-move="1"]', content).disabled = scene === TIMELINE.length - 1 && last;
    playBtn.textContent = playing ? 'Pausa' : last ? 'Repetir' : 'Seguir';

    seatEls.forEach((el, i) => {
      const inHand = f.seats.includes(i);
      el.classList.toggle('fuera', !inHand);
      el.classList.toggle('retirado', f.folded.includes(i));
      el.classList.toggle('activo', f.active === i);
      el.classList.toggle('enseña', f.showdown === i);
      $('.t-orden', el).textContent = f.order[i] ?? '';
      $('.t-rol', el).textContent = i === f.sb && i === f.button ? 'D · CP' : i === f.sb ? 'CP' : i === f.bb ? 'CG' : '';
      const dice = $('.t-dice', el);
      const said = f.say[i] ?? '';
      if (dice.textContent !== said) {
        dice.textContent = said;
        dice.classList.remove('nuevo');
        if (said) {
          void dice.offsetWidth; // reinicia la animación del bocadillo
          dice.classList.add('nuevo');
        }
      }
      dice.dataset.tipo = said.startsWith('Se retira') ? 'retira' : /Sube|Apuesta/.test(said) ? 'sube' : '';
      const n = inHand ? f.cards[i] ?? 0 : 0;
      const key = f.showdown === i ? 'enseña' : n;
      if (shown.cards[i] !== key) {
        $('.t-cartas', el).innerHTML = key === 'enseña'
          ? cardHTML('Qs', 'sale') + cardHTML('Qd', 'sale')
          : Array.from({ length: n }, (_, k) => cardHTML(null, k === n - 1 && f.fresh === i ? 'repartida' : '')).join('');
        shown.cards[i] = key;
      }
      const b = f.bets[i];
      betEls[i].innerHTML = b ? `${chipHTML(i === f.bb ? 'burdeos' : '')}<span>${b}</span>` : '';
    });

    if (shown.board !== f.board) {
      $('.t-tablero', table).innerHTML = BOARD.map((c, i) => (i < f.board
        ? cardHTML(c, i >= shown.board ? 'sale' : '')
        : '<span class="t-hueco"></span>')).join('');
      shown.board = f.board;
    }
    $('.t-bote', table).innerHTML = f.pot ? `Bote <strong>${f.pot}</strong>` : '';
    table.classList.toggle('con-flecha', f.arrow);
    table.classList.toggle('numerado', Object.keys(f.order).length > 0);

    if (f.active === null) pointer.classList.remove('visible');
    else {
      pointer.setAttribute('style', at(spot(f.active)));
      pointer.classList.add('visible');
    }
    button.setAttribute('style', at(spot(f.button, 0.62, -0.42)));
  }

  function schedule() {
    clearTimeout(timer);
    if (!playing) return;
    const { frames } = TIMELINE[scene];
    timer = setTimeout(() => {
      if (frame < frames.length - 1) frame++;
      else if (scene < TIMELINE.length - 1) { scene++; frame = 0; }
      else playing = false;
      paint();
      schedule();
    }, frames[frame].ms);
  }

  function goTo(s, f) {
    scene = s;
    frame = f;
    // Al saltar hacia atrás, las cartas y el tablero se repintan de cero.
    shown = { board: -1, cards: {} };
    paint();
    schedule();
  }

  content.firstElementChild.addEventListener('click', (e) => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.dataset.scene) {
      goTo(Number(t.dataset.scene), 0);
    } else if (t.hasAttribute('data-play')) {
      const { frames } = TIMELINE[scene];
      if (playing) playing = false;
      else {
        playing = true;
        if (frame === frames.length - 1) return goTo(scene, 0);
      }
      paint();
      schedule();
    } else if (t.dataset.move) {
      playing = false;
      const step = Number(t.dataset.move);
      const { frames } = TIMELINE[scene];
      if (frame + step >= 0 && frame + step < frames.length) goTo(scene, frame + step);
      else if (step > 0 && scene < TIMELINE.length - 1) goTo(scene + 1, 0);
      else if (step < 0 && scene > 0) goTo(scene - 1, TIMELINE[scene - 1].frames.length - 1);
    }
  });

  paint();
  schedule();
  return () => clearTimeout(timer);
}
