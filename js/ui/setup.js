// Preparar la partida: jugadores, fichas, ciegas y tiempos.
import { $, $$, esc, toast } from './dom.js';
import { icons } from './art.js';
import { term } from './terms.js';
import { MAX_PLAYERS, createGame } from '../core/engine.js';
import { DEFAULT_LEVELS, newClock } from '../core/clock.js';

export const COLORS = [
  ['#f2c14e', 'amarillo'], ['#f0764f', 'naranja'], ['#5bc0eb', 'azul'], ['#9bc53d', 'verde'],
  ['#c792ea', 'morado'], ['#ff8fab', 'rosa'], ['#4ecdc4', 'turquesa'], ['#f5efe0', 'marfil'], ['#9aa5ff', 'añil'],
];

const defaults = () => ({
  players: COLORS.slice(0, 5).map(([color]) => ({ name: '', color })),
  stack: 1000, sb: 5, bb: 10, chip: 5,
  turnSeconds: 45, pauseSeconds: 0,
  tournament: false,
  levels: structuredClone(DEFAULT_LEVELS),
  first: 'azar',
});

const options = (list, value) =>
  list.map(([v, label]) => `<option value="${v}" ${String(v) === String(value) ? 'selected' : ''}>${label}</option>`).join('');

const number = (key, label, value, extra = '') =>
  `<label class="campo"><span>${label}</span>
    <input type="number" inputmode="numeric" min="1" data-key="${key}" value="${value}" ${extra}></label>`;

export function renderSetup(root, ctx) {
  const cfg = { ...defaults(), ...ctx.data.setup };
  const save = () => { ctx.data.setup = cfg; ctx.persist(); };
  const nameOf = (p, i) => p.name.trim() || `Jugador ${i + 1}`;

  root.innerHTML = `
    <form class="pantalla preparar" novalidate>
      <header class="cabecera">
        <button type="button" class="icono" data-back aria-label="Volver">${icons.back}</button>
        <h1>Preparar la partida</h1>
      </header>

      <section>
        <h2>Quién juega</h2>
        <p class="ayuda">En el orden en que estáis sentados, hacia la izquierda. Arrastra para cambiarlo.</p>
        <ul class="jugadores"></ul>
        <button type="button" class="boton secundario" data-add>Añadir jugador</button>
        <label class="campo"><span>Quién tiene el ${term('boton', 'botón')} primero</span><select data-key="first"></select></label>
      </section>

      <section>
        <h2>Fichas</h2>
        <div class="rejilla">
          ${number('stack', 'Fichas por jugador', cfg.stack)}
          ${number('chip', 'Ficha más pequeña', cfg.chip)}
          <div class="fijas">${number('sb', 'Ciega pequeña', cfg.sb)}${number('bb', 'Ciega grande', cfg.bb)}</div>
        </div>
      </section>

      <section>
        <h2>Tiempos</h2>
        <div class="rejilla">
          <label class="campo"><span>Reloj por turno</span><select data-key="turnSeconds">
            ${options([[0, 'Sin reloj'], [30, '30 segundos'], [45, '45 segundos'], [60, '1 minuto'], [90, '1 minuto y medio']], cfg.turnSeconds)}</select></label>
          <label class="campo"><span>Entre manos</span><select data-key="pauseSeconds">
            ${options([[0, 'Al tocar'], [15, 'Empezar en 15 s'], [30, 'Empezar en 30 s'], [60, 'Empezar en 1 minuto']], cfg.pauseSeconds)}</select></label>
        </div>
        <label class="interruptor"><input type="checkbox" data-key="tournament" ${cfg.tournament ? 'checked' : ''}>
          <span>Modo torneo: las ciegas suben cada cierto tiempo</span></label>
        <div class="niveles"></div>
      </section>

      <p class="error" role="alert"></p>
      <button type="submit" class="boton grande">Empezar partida</button>
    </form>`;

  const form = $('form', root);
  const list = $('.jugadores', root);

  function paintPlayers() {
    list.innerHTML = cfg.players.map((p, i) => `
      <li data-i="${i}">
        <button type="button" class="icono asa" aria-label="Mover a ${esc(nameOf(p, i))}: arrastra o usa las flechas">${icons.drag}</button>
        <button type="button" class="color" style="--color:${p.color}" data-color="${i}"
          aria-label="Color ${COLORS.find((c) => c[0] === p.color)?.[1]}. Tocar para cambiar"></button>
        <input type="text" maxlength="12" autocomplete="off" data-name="${i}" value="${esc(p.name)}"
          placeholder="Jugador ${i + 1}" aria-label="Nombre del jugador ${i + 1}">
        <button type="button" class="icono" data-remove="${i}" aria-label="Quitar" ${cfg.players.length <= 2 ? 'disabled' : ''}>${icons.trash}</button>
      </li>`).join('');
    $('[data-add]', root).disabled = cfg.players.length >= MAX_PLAYERS;
    paintFirst();
  }

  function paintFirst() {
    if (cfg.first !== 'azar' && Number(cfg.first) >= cfg.players.length) cfg.first = 'azar';
    $('[data-key="first"]', root).innerHTML =
      options([['azar', 'Al azar'], ...cfg.players.map((p, i) => [i, esc(nameOf(p, i))])], cfg.first);
  }

  function paintLevels() {
    $('.fijas', root).hidden = cfg.tournament;
    $('.niveles', root).innerHTML = !cfg.tournament ? '' : `
      <table><thead><tr><th>Nivel</th><th>Pequeña</th><th>Grande</th><th>Minutos</th></tr></thead>
      <tbody>${cfg.levels.map((l, i) => `<tr><th scope="row">${i + 1}</th>
        ${['sb', 'bb', 'minutes'].map((k) => `<td><input type="number" min="1" inputmode="numeric" data-level="${i}" data-field="${k}"
          value="${l[k]}" aria-label="Nivel ${i + 1}, ${{ sb: 'ciega pequeña', bb: 'ciega grande', minutes: 'minutos' }[k]}"></td>`).join('')}
      </tr>`).join('')}</tbody></table>
      <div class="fila">
        <button type="button" class="boton secundario" data-level-add>Añadir nivel</button>
        <button type="button" class="boton secundario" data-level-remove ${cfg.levels.length <= 1 ? 'disabled' : ''}>Quitar el último</button>
      </div>`;
  }

  function move(from, to) {
    if (to < 0 || to >= cfg.players.length || from === to) return;
    const first = cfg.first === 'azar' ? null : cfg.players[cfg.first];
    cfg.players.splice(to, 0, ...cfg.players.splice(from, 1));
    if (first) cfg.first = cfg.players.indexOf(first);
    save();
  }

  // Arrastrar: la fila sigue al dedo y se intercambia al pasar de la mitad de otra.
  list.addEventListener('pointerdown', (e) => {
    const handle = e.target.closest('.asa');
    if (!handle) return;
    e.preventDefault();
    const row = handle.closest('li');
    const from = Number(row.dataset.i);
    row.classList.add('arrastrando');
    const onMove = (ev) => {
      const next = $$('li', list).find((li) => {
        if (li === row) return false;
        const r = li.getBoundingClientRect();
        return ev.clientY < r.top + r.height / 2;
      });
      if (next) { if (row.nextElementSibling !== next) list.insertBefore(row, next); }
      else if (list.lastElementChild !== row) list.append(row);
    };
    const onUp = () => {
      removeEventListener('pointermove', onMove);
      removeEventListener('pointerup', onUp);
      removeEventListener('pointercancel', onUp);
      move(from, $$('li', list).indexOf(row));
      paintPlayers();
    };
    addEventListener('pointermove', onMove);
    addEventListener('pointerup', onUp);
    addEventListener('pointercancel', onUp);
  });

  list.addEventListener('keydown', (e) => {
    const handle = e.target.closest('.asa');
    const delta = { ArrowUp: -1, ArrowDown: 1 }[e.key];
    if (!handle || !delta) return;
    e.preventDefault();
    const i = Number(handle.closest('li').dataset.i);
    move(i, i + delta);
    paintPlayers();
    $$('.asa', list)[Math.max(0, Math.min(cfg.players.length - 1, i + delta))].focus();
  });

  form.addEventListener('input', (e) => {
    const t = e.target;
    if (t.dataset.name !== undefined) { cfg.players[t.dataset.name].name = t.value; paintFirst(); }
    else if (t.dataset.level !== undefined) cfg.levels[t.dataset.level][t.dataset.field] = Number(t.value);
    else if (t.dataset.key === 'tournament') { cfg.tournament = t.checked; paintLevels(); }
    else if (t.dataset.key === 'first') cfg.first = t.value;
    else if (t.dataset.key) cfg[t.dataset.key] = Number(t.value);
    save();
  });

  form.addEventListener('click', (e) => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.hasAttribute('data-back')) return ctx.go('mesa');
    if (t.hasAttribute('data-add')) {
      const used = new Set(cfg.players.map((p) => p.color));
      cfg.players.push({ name: '', color: COLORS.find(([c]) => !used.has(c))[0] });
      paintPlayers();
    } else if (t.dataset.remove !== undefined) {
      cfg.players.splice(t.dataset.remove, 1);
      cfg.first = 'azar';
      paintPlayers();
    } else if (t.dataset.color !== undefined) {
      // Al cambiar de color se intercambia con quien lo tuviera.
      const p = cfg.players[t.dataset.color];
      const i = COLORS.findIndex((c) => c[0] === p.color);
      const next = COLORS[(i + 1) % COLORS.length][0];
      const other = cfg.players.find((q) => q.color === next);
      if (other) other.color = p.color;
      p.color = next;
      paintPlayers();
    } else if (t.hasAttribute('data-level-add')) {
      const last = cfg.levels.at(-1);
      cfg.levels.push({ sb: last.sb * 2, bb: last.bb * 2, minutes: last.minutes });
      paintLevels();
    } else if (t.hasAttribute('data-level-remove')) {
      cfg.levels.pop();
      paintLevels();
    } else return;
    save();
  });

  function problem() {
    const whole = (n) => Number.isInteger(n) && n >= 1;
    const blinds = cfg.tournament ? cfg.levels : [cfg];
    if (!whole(cfg.stack) || !whole(cfg.chip)) return 'Las fichas tienen que ser números enteros mayores que cero.';
    if (blinds.some((l) => !whole(l.sb) || !whole(l.bb) || l.sb > l.bb)) return 'La ciega pequeña no puede superar a la grande, y ninguna puede ser cero.';
    if (cfg.tournament && cfg.levels.some((l) => !whole(l.minutes))) return 'Cada nivel necesita al menos 1 minuto.';
    if (blinds[0].bb > cfg.stack) return 'La ciega grande es mayor que las fichas de cada jugador.';
    return '';
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const message = problem();
    $('.error', root).textContent = message;
    if (message) return toast(message);
    const start = cfg.tournament ? cfg.levels[0] : cfg;
    const players = cfg.players.map((p, i) => ({ name: nameOf(p, i), color: p.color }));
    const button = cfg.first === 'azar' ? Math.floor(Math.random() * players.length) : Number(cfg.first);
    const game = createGame({ players, stack: cfg.stack, sb: start.sb, bb: start.bb, chip: cfg.chip, button });
    game.options = {
      turnSeconds: cfg.turnSeconds, pauseSeconds: cfg.pauseSeconds,
      tournament: cfg.tournament, levels: structuredClone(cfg.levels),
    };
    ctx.newGame(game, cfg.tournament ? newClock(cfg.levels) : null);
  });

  paintPlayers();
  paintLevels();
}
