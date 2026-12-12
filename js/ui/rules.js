// Aprender: cómo se juega, los turnos, cómo montar la partida, consejos y glosario.
import { $, $$, esc } from './dom.js';
import { cardHTML, cardsHTML } from './art.js';
import { tabBar } from './nav.js';
import { GLOSSARY, term } from './terms.js';
import { renderTurnos } from './turnos.js';

const board = (hole, shared, shown) => `
  <figure class="ejemplo">
    <div class="ejemplo-fila" aria-label="Cartas comunitarias">
      ${shared.map((c, i) => cardHTML(i < shown ? c : null, 'entra')).join('')}
    </div>
    <div class="ejemplo-fila">${cardsHTML(hole, 'entra')}</div>
    <figcaption>Arriba las del centro, abajo las tuyas</figcaption>
  </figure>`;

const HOLE = ['As', 'Kd'];
const SHARED = ['Ah', '7c', '2s', 'Kh', '9d'];

const STEPS = [
  ['El objetivo', () => `<p>Ganar fichas. Te llevas el ${term('bote', 'bote')} si tienes la mejor jugada de cinco cartas
    o si todos los demás se retiran antes.</p>
    <p>Cada jugador recibe 2 cartas secretas. En el centro salen 5 ${term('comunitarias', 'cartas comunitarias')}.
    Tu jugada son las 5 mejores de esas 7.</p>${board(HOLE, SHARED, 5)}`],
  ['Antes de repartir', () => `<p>El ${term('boton', 'botón')} marca quién reparte. A su izquierda se ponen dos apuestas obligatorias:
    la ${term('ciegapequena', 'ciega pequeña')} y la ${term('ciegagrande', 'ciega grande')}.</p>
    <p>La app las pone sola y te dice a quién le toca.</p>`],
  ['Preflop', () => `<p>Cada uno mira sus 2 cartas y hay una primera ronda de apuestas.
    Empieza quien está a la izquierda de la ciega grande. Es el ${term('preflop', 'preflop')}.</p>${board(HOLE, SHARED, 0)}`],
  ['Flop', () => `<p>Se ${term('quemar', 'quema una carta')} y salen 3 al centro: el ${term('flop', 'flop')}. Nueva ronda de apuestas.</p>
    <p>Desde ahora empieza siempre el primero a la izquierda del botón.</p>${board(HOLE, SHARED, 3)}`],
  ['Turn', () => `<p>Se quema otra y sale la cuarta carta, el ${term('turn', 'turn')}. Otra ronda de apuestas.</p>${board(HOLE, SHARED, 4)}`],
  ['River', () => `<p>Se quema otra y sale la quinta, el ${term('river', 'river')}. Última ronda de apuestas.</p>${board(HOLE, SHARED, 5)}`],
  ['Showdown', () => `<p>Si quedan varios, enseñan sus cartas: es el ${term('showdown', 'showdown')}.
    Gana la mejor jugada. Si empatan, se reparten el bote.</p>
    <p>En el ejemplo tienes ${term('mano', 'doble pareja')} de ases y reyes.</p>${board(HOLE, SHARED, 5)}`],
  ['Qué puedes hacer en tu turno', () => `<dl class="acciones-guia">
    <dt>${term('retirarse')}</dt><dd>Sales de la mano.</dd>
    <dt>${term('pasar')}</dt><dd>Sigues sin poner nada, si nadie ha apostado.</dd>
    <dt>${term('igualar')}</dt><dd>Pones lo mismo que la apuesta más alta.</dd>
    <dt>${term('subir')}</dt><dd>Pones más y obligas a los demás a decidir.</dd>
    <dt>${term('allin')}</dt><dd>Te lo juegas todo.</dd></dl>`],
];

export const RANKING = [
  ['Escalera real', ['As', 'Ks', 'Qs', 'Js', 'Ts'], 'Del diez al as, todo del mismo palo. Es la mejor jugada posible.'],
  ['Escalera de color', ['9h', '8h', '7h', '6h', '5h'], 'Cinco cartas seguidas del mismo palo.'],
  ['Póker', ['Qs', 'Qh', 'Qd', 'Qc', '4s'], 'Cuatro cartas del mismo valor.'],
  ['Full', ['Ks', 'Kh', 'Kd', '8c', '8s'], 'Un trío y una pareja. Si hay dos fulls, manda el trío.'],
  ['Color', ['Ad', 'Jd', '8d', '6d', '2d'], 'Cinco cartas del mismo palo, sin ir seguidas.'],
  ['Escalera', ['Ts', '9d', '8c', '7h', '6s'], 'Cinco cartas seguidas. El as vale también de uno: A-2-3-4-5.'],
  ['Trío', ['7s', '7h', '7d', 'Kc', '3s'], 'Tres cartas del mismo valor.'],
  ['Doble pareja', ['Js', 'Jh', '4d', '4c', 'As'], 'Dos parejas distintas. La quinta carta desempata.'],
  ['Pareja', ['Ts', 'Th', 'Kd', '7c', '2s'], 'Dos cartas del mismo valor.'],
  ['Carta alta', ['As', 'Jh', '8d', '5c', '2s'], 'Nada de lo anterior. Cuenta tu carta más alta.'],
];

const normalize = (s) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

const SETUP_GUIDE = `
  <article class="paso aparece">
    <h2>Qué hace falta</h2>
    <p>Una baraja francesa de 52 cartas sin comodines, fichas de varios colores y de 2 a 9 personas.</p>
    <h2>Las fichas</h2>
    <p>Dad a todos las mismas. Para empezar va bien que cada uno tenga 1000 y que las ciegas sean 5 y 10: unas cien ciegas grandes por persona.</p>
    <p>Acordad antes de jugar qué vale cada color y si se puede recomprar.</p>
    <h2>Repartir</h2>
    <ol class="ronda">
      <li>Quien tiene el ${term('boton', 'botón')} baraja.</li>
      <li>Reparte de una en una, empezando por su izquierda, hasta que todos tengan dos.</li>
      <li>Antes del flop, del turn y del river se ${term('quemar', 'quema una carta')}.</li>
      <li>Al acabar la mano, el botón pasa al siguiente.</li>
    </ol>
  </article>`;

const TIPS = `
  <article class="paso aparece">
    <h2>Con qué cartas entrar</h2>
    <p>Para empezar, juega pocas manos y buenas.</p>
    <dl class="consejos">
      <dt>Juégalas y sube</dt>
      <dd>${cardsHTML(['As', 'Ah'])} Parejas altas (de jotas a ases) y as con rey.</dd>
      <dt>Entra si es barato</dt>
      <dd>${cardsHTML(['9h', '8h'])} Parejas bajas, as con otra del mismo palo y cartas seguidas del mismo palo.</dd>
      <dt>Retírate</dt>
      <dd>${cardsHTML(['7s', '2d'])} Cartas bajas, separadas y de distinto palo.</dd>
    </dl>
    <h2>Cuatro ideas que ayudan</h2>
    <ul class="ronda">
      <li>Hablar el último es una ventaja: ya has visto lo que hacen los demás.</li>
      <li>Retirarse a tiempo también es jugar bien.</li>
      <li>Antes de apostar, piensa qué mano mejor que la tuya permite la mesa.</li>
      <li>Si te falta una carta, cuenta cuántas te valen. Multiplica por 4 en el flop o por 2 en el turn y tienes, más o menos, el porcentaje de ligarla.</li>
    </ul>
  </article>`;

const TABS = [['pasos', 'Cómo se juega'], ['turnos', 'Turnos'], ['montar', 'Montar la partida'], ['consejos', 'Consejos'], ['glosario', 'Glosario']];

export function renderRules(root, ctx, { tab: first } = {}) {
  let tab = TABS.some(([id]) => id === first) ? first : 'pasos';
  let step = 0;
  let stop = null;

  root.innerHTML = `
    <div class="pantalla normas con-pestanas">
      <header class="cabecera"><h1>Aprender</h1></header>
      <div class="pestanas" role="tablist">
        ${TABS.map(([id, label]) => `<button type="button" role="tab" data-tab="${id}">${label}</button>`).join('')}
      </div>
      <div class="contenido" role="tabpanel"></div>
    </div>
    ${tabBar('learn')}`;
  const content = $('.contenido', root);

  const views = {
    pasos() {
      const [title, body] = STEPS[step];
      content.innerHTML = `
        <article class="paso aparece">
          <h2>${title}</h2>
          ${body()}
        </article>
        <nav class="paso-nav">
          <button type="button" class="boton secundario" data-step="-1" ${step === 0 ? 'disabled' : ''}>Anterior</button>
          <span aria-live="polite">${step + 1} de ${STEPS.length}</span>
          <button type="button" class="boton" data-step="1" ${step === STEPS.length - 1 ? 'disabled' : ''}>Siguiente</button>
        </nav>`;
    },
    turnos() { stop = renderTurnos(content); },
    montar() { content.innerHTML = SETUP_GUIDE; },
    consejos() { content.innerHTML = TIPS; },
    glosario() {
      content.innerHTML = `
        <label class="campo"><span>Buscar una palabra</span>
          <input type="search" autocomplete="off" placeholder="ciega, flop, subir…"></label>
        <dl class="glosario">${Object.values(GLOSSARY).map(([name, def]) =>
          `<div data-text="${esc(normalize(`${name} ${def}`))}"><dt>${esc(name)}</dt><dd>${esc(def)}</dd></div>`).join('')}</dl>
        <p class="vacio" hidden>No hay ninguna palabra así. Prueba con otra.</p>`;
      $('input', content).addEventListener('input', (e) => {
        const q = normalize(e.target.value.trim());
        let found = 0;
        for (const item of $$('.glosario > div', content)) {
          item.hidden = !item.dataset.text.includes(q);
          if (!item.hidden) found++;
        }
        $('.vacio', content).hidden = found > 0;
      });
    },
  };

  const show = () => {
    stop?.();
    stop = null;
    $$('[data-tab]', root).forEach((b) => b.setAttribute('aria-selected', b.dataset.tab === tab));
    views[tab]();
  };

  root.firstElementChild.addEventListener('click', (e) => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.dataset.tab) { tab = t.dataset.tab; show(); }
    else if (t.dataset.step) { step += Number(t.dataset.step); show(); }
  });
  show();
  return () => stop?.();
}
