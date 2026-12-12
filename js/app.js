// Arranque, navegación entre pantallas, guardado y reloj de ciegas.
import { $, closeSheets, notice, toast, transition } from './ui/dom.js';
import { cardHTML, chipHTML } from './ui/art.js';
import { play, setMuted, unlockAudio, vibrate } from './ui/fx.js';
import { renderRules } from './ui/rules.js';
import { renderGuide } from './ui/guide.js';
import { renderPractice } from './ui/practice.js';
import { renderHistory } from './ui/history.js';
import { tabBar, tabIndex } from './ui/nav.js';
import { renderSetup } from './ui/setup.js';
import { renderTable } from './ui/table.js';
import { KEY, UNDO_LIMIT, load, save } from './core/storage.js';
import { winnerOfGame } from './core/engine.js';
import { tickClock } from './core/clock.js';

const root = $('#app');

let storage;
try {
  storage = window.localStorage;
  storage.getItem(KEY);
} catch {
  storage = { getItem: () => null, setItem: () => { throw new Error('sin almacenamiento'); } };
}

const data = load(storage);
setMuted(data.muted);

let warned = false;
let cleanup = null;

const persist = () => {
  if (!save(storage, data) && !warned) {
    warned = true;
    toast('Este navegador no deja guardar: si cierras la app, se pierde la partida.', 6000);
  }
};

const screens = {
  guide: renderGuide,
  learn: renderRules,
  practice: renderPractice,
  mesa: renderMesa,
  setup: renderSetup,
  table: renderTable,
  history: renderHistory,
};

let screen = '';

function go(name, options) {
  closeSheets();
  // La pantalla entra por el lado hacia el que se avanza.
  const from = tabIndex(screen);
  const to = tabIndex(name);
  document.documentElement.dataset.dir = from >= 0 && to >= 0 ? (to > from ? 'sigue' : 'vuelve') : '';
  screen = name;
  transition(() => {
    cleanup?.();
    cleanup = screens[name](root, ctx, options) || null;
    window.scrollTo(0, 0);
  });
}

const ctx = {
  data,
  persist,
  go,
  commit(next) {
    data.undo.push(data.game);
    data.undo.splice(0, data.undo.length - UNDO_LIMIT);
    data.game = next;
    persist();
  },
  undo() {
    if (!data.undo.length) return false;
    data.game = data.undo.pop();
    persist();
    return true;
  },
  newGame(game, clock) {
    Object.assign(data, { game, clock, undo: [], paused: false });
    persist();
    go('table');
  },
  endGame() {
    Object.assign(data, { game: null, clock: null, undo: [], paused: false });
    persist();
    go('mesa');
  },
  newSetup() {
    Object.assign(data, { game: null, clock: null, undo: [] });
    persist();
    go('setup');
  },
  toggleMute() {
    data.muted = !data.muted;
    setMuted(data.muted);
    persist();
  },
};

function renderMesa() {
  const game = data.game;
  root.innerHTML = `
    <div class="pantalla inicio con-pestanas">
      <div class="emblema" aria-hidden="true">
        ${cardHTML('As', 'abanico-1')}${cardHTML('Kh', 'abanico-2')}${chipHTML('grande-1')}${chipHTML('grande-2 burdeos')}
      </div>
      <h1>La mesa</h1>
      <p class="lema">Un solo móvil en el centro lleva el botón, las apuestas y los botes. Las cartas y las fichas las ponéis vosotros.</p>
      <div class="menu">
        ${game ? `<button type="button" class="boton grande" data-go="table">Seguir la partida (mano ${game.handNo || 1})</button>` : ''}
        <button type="button" class="boton grande ${game ? 'secundario' : ''}" data-go="setup"
          ${game ? 'data-ask="Se borrará la partida actual. Toca otra vez"' : ''}>Nueva partida</button>
        ${game?.history?.length ? '<button type="button" class="boton grande secundario" data-go="history">Resumen de la partida</button>' : ''}
      </div>
    </div>
    ${tabBar('mesa')}`;
  root.firstElementChild.addEventListener('click', (e) => {
    const t = e.target.closest('[data-go]');
    if (!t) return;
    if (t.dataset.ask && !t.classList.contains('armado')) {
      t.classList.add('armado');
      t.textContent = t.dataset.ask;
      return;
    }
    vibrate();
    if (t.dataset.go === 'setup' && data.game) ctx.newSetup();
    else go(t.dataset.go);
  });
}

// El reloj de ciegas solo descuenta con la app abierta.
let lastTick = Date.now();
let lastSave = 0;
setInterval(() => {
  const now = Date.now();
  const elapsed = now - lastTick;
  lastTick = now;
  const { game, clock } = data;
  if (!game?.options.tournament || !clock || !game.handNo || data.paused || winnerOfGame(game)) return;
  const { levels } = game.options;
  const result = tickClock(clock, levels, elapsed);
  const next = levels[clock.level + 1];
  data.clock = result.clock;
  if (result.levelUp) {
    const l = levels[result.clock.level];
    play('level');
    vibrate([60, 50, 60]);
    toast(`Suben las ciegas a ${l.sb}/${l.bb} desde la próxima mano`, 6000);
  } else if (next && clock.left > 60000 && result.clock.left <= 60000) {
    play('warning');
    toast(`En 1 minuto las ciegas suben a ${next.sb}/${next.bb}`, 6000);
  }
  if (result.levelUp || now - lastSave > 5000) {
    lastSave = now;
    persist();
  }
}, 500);

addEventListener('pagehide', persist);
addEventListener('pointerdown', unlockAudio);
addEventListener('keydown', unlockAudio);

// Las pestañas de abajo son iguales en todas las secciones de la guía.
root.addEventListener('click', (e) => {
  const tab = e.target.closest('[data-tab-go]');
  if (tab && !tab.hasAttribute('aria-current')) {
    vibrate();
    go(tab.dataset.tabGo);
  }
});

// Con una mano en marcha se vuelve a la mesa; si no, a la chuleta.
const playing = data.game?.hand && data.game.hand.phase !== 'done';
go(playing ? 'table' : 'guide');

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  // Si ya había una versión guardada y llega otra, se avisa en vez de recargar sola.
  const hadVersion = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadVersion) notice('Hay una versión nueva', 'Actualizar', () => location.reload());
  });
  navigator.serviceWorker.register('./sw.js').then((r) => r.update()).catch(() => {});
}
