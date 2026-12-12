// La mesa: asientos en óvalo, bote, reloj de turno y el panel de decisiones.
import { $, $$, closeSheets, countTo, esc, reduced, sheet, toast } from './dom.js';
import { cardHTML, chipHTML, icons } from './art.js';
import { confetti, fly, keepAwake, play, sparkle, vibrate } from './fx.js';
import { GLOSSARY, term } from './terms.js';
import { openSeats } from './seats.js';
import { openShowdown, potName } from './showdown.js';
import {
  act, after, alive, award, comeBack, dealNext, legalActions, potTotal, removePlayer, reorder, startHand, winnerOfGame,
} from '../core/engine.js';
import { formatTime } from '../core/clock.js';

const BOARD = { preflop: 0, flop: 3, turn: 4, river: 5 };
const STREET_NAME = { preflop: 'Preflop', flop: 'Flop', turn: 'Turn', river: 'River' };
const DEAL_TEXT = {
  flop: ['Reparte el flop', 'Quema una carta y pon tres boca arriba.'],
  turn: ['Reparte el turn', 'Quema una carta y pon la cuarta.'],
  river: ['Reparte el river', 'Quema una carta y pon la quinta.'],
};
const RING = 2 * Math.PI * 26;

// Sobrevive a ir a las normas y volver, para no reiniciar el reloj del turno.
const turn = { key: '', left: 0, last: 0, second: 0 };

export function renderTable(root, ctx) {
  const data = ctx.data;
  const game = () => data.game;
  const player = (id) => game().players.find((p) => p.id === id);
  let countdown = null;

  root.innerHTML = `
    <div class="pantalla juego">
      <header class="barra">
        <button type="button" class="icono" data-action="menu" aria-label="Menú de la partida">${icons.menu}</button>
        <div class="barra-info"></div>
        <button type="button" class="icono" data-action="pause"></button>
        <button type="button" class="icono" data-action="undo" aria-label="Deshacer la última acción">${icons.undo}</button>
      </header>
      <main class="mesa">
        <div class="borde"><div class="fieltro"></div></div>
        <div class="centro">
          <div class="mazo" aria-hidden="true">${cardHTML(null)}</div>
          <p class="bote"><span>Bote</span> <strong data-pot>0</strong></p>
          <div class="tablero">${'<span class="hueco-mesa"></span>'.repeat(5)}</div>
          <p class="calle"></p>
        </div>
        <div class="asientos"></div>
        <div class="apuestas" aria-hidden="true"></div>
        <span class="marca marca-d" title="Botón">D</span>
        <span class="marca marca-cp" title="Ciega pequeña">CP</span>
        <span class="marca marca-cg" title="Ciega grande">CG</span>
      </main>
      <section class="panel" aria-label="Turno y acciones"></section>
    </div>`;

  const screen = root.firstElementChild;
  const table = $('.mesa', screen);
  const panel = $('.panel', screen);
  const seatsBox = $('.asientos', screen);
  const betsBox = $('.apuestas', screen);
  const deck = $('.mazo', screen);
  const potEl = $('.bote', screen);
  const seatEl = (id) => seatsBox.querySelector(`[data-id="${id}"]`);
  const betEl = (id) => betsBox.querySelector(`[data-id="${id}"]`);
  const spots = {};
  const source = () => (deck.offsetParent ? deck : potEl);

  const visiblePlayers = () => {
    const g = game();
    return g.players.filter((p) => g.hand?.seats[p.id] || !p.out || p.id === g.positions?.button);
  };

  /** Fichas delante del jugador: al cerrar la ronda ya se consideran en el bote. */
  const shownBet = (g, id) => {
    const h = g?.hand;
    return !h || h.awaiting || h.phase === 'showdown' || h.phase === 'done' ? 0 : h.seats[id]?.bet || 0;
  };

  function ellipse(n, cx, cy, rx, ry) {
    const steps = 360;
    const points = [];
    let length = 0;
    for (let i = 0; i <= steps; i++) {
      // Empieza abajo y avanza como las agujas del reloj.
      const a = Math.PI / 2 + (i / steps) * Math.PI * 2;
      const p = { x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a) };
      if (i) length += Math.hypot(p.x - points[i - 1].x, p.y - points[i - 1].y);
      points.push({ ...p, length });
    }
    return Array.from({ length: n }, (_, k) => points.find((p) => p.length >= (k / n) * length));
  }

  function layout() {
    const { clientWidth: w, clientHeight: h } = table;
    if (!w || !h) return;
    const list = visiblePlayers();
    const size = seatsBox.firstElementChild;
    const sw = size?.offsetWidth || 76;
    const sh = size?.offsetHeight || 84;
    const cx = w / 2;
    const cy = h / 2;
    const points = ellipse(list.length, cx, cy, w / 2 - sw / 2 - 2, h / 2 - sh / 2 - 2);
    list.forEach((p, i) => {
      const { x, y } = points[i];
      seatEl(p.id).style.transform = `translate(${x - sw / 2}px, ${y - sh / 2}px)`;
      const dx = cx - x;
      const dy = cy - y;
      // La apuesta se coloca hacia el centro, justo fuera del asiento.
      const out = Math.min(Math.abs(dx) ? (sw / 2 + 22) / Math.abs(dx) : 9, Math.abs(dy) ? (sh / 2 + 14) / Math.abs(dy) : 9);
      spots[p.id] = { x: x + dx * out, y: y + dy * out, seat: { x, y } };
      betEl(p.id).style.transform = `translate(${spots[p.id].x}px, ${spots[p.id].y}px) translate(-50%, -50%)`;
    });
    placeMarkers();
  }

  function placeMarkers() {
    const pos = game().positions || { button: game().firstButton };
    const put = (sel, id, dx) => {
      const el = $(sel, screen);
      const spot = spots[id]?.seat;
      el.hidden = !spot;
      if (spot) el.style.transform = `translate(${spot.x + dx}px, ${spot.y - 6}px) translate(-50%, -50%)`;
    };
    put('.marca-d', pos.button, 29);
    // En heads-up el botón y la ciega pequeña son la misma persona.
    put('.marca-cp', game().hand?.seats[pos.sb] ? pos.sb : null, -29);
    put('.marca-cg', game().hand?.seats[pos.bb] ? pos.bb : null, -29);
  }

  function paintSeats() {
    const g = game();
    const h = g.hand;
    const ids = visiblePlayers().map((p) => p.id);
    const current = $$('.asiento', seatsBox).map((e) => e.dataset.id);
    if (current.join() !== ids.join()) {
      for (const el of [...seatsBox.children, ...betsBox.children]) if (!ids.includes(el.dataset.id)) el.remove();
      for (const id of ids) {
        const seat = seatEl(id) || Object.assign(document.createElement('div'), {
          className: 'asiento',
          innerHTML: `<div class="avatar"><svg viewBox="0 0 60 60" aria-hidden="true"><circle class="aro" cx="30" cy="30" r="26"/></svg><span></span></div>
            <p class="nombre"></p><p class="fichas"><strong></strong></p><p class="estado"></p>`,
        });
        seat.dataset.id = id;
        seatsBox.append(seat);
        const bet = betEl(id) || Object.assign(document.createElement('p'), { className: 'apuesta' });
        bet.dataset.id = id;
        betsBox.append(bet);
      }
    }
    for (const id of ids) {
      const p = player(id);
      const s = h?.seats[id];
      const el = seatEl(id);
      const last = h?.log.findLast((l) => l.id === id && l.phase === h.street);
      const won = h?.result?.totals[id];
      let state = '';
      if (won) state = `Gana ${won}`;
      else if (!s) state = p.out ? 'Fuera' : '';
      else if (s.folded) state = 'Retirado';
      else if (s.allIn) state = 'All-in';
      else if (h.toAct === id) state = 'Le toca';
      else if (last) state = { check: 'Pasa', call: 'Iguala', raise: 'Sube' }[last.type] || '';
      el.style.setProperty('--color', p.color);
      // Sin nombre propio se muestra el número, para no tener cinco «J».
      $('.avatar span', el).textContent = /^Jugador (\d)$/.exec(p.name)?.[1] ?? p.name.slice(0, 1).toUpperCase();
      $('.nombre', el).textContent = p.name;
      countTo($('.fichas strong', el), p.stack);
      $('.estado', el).textContent = state;
      el.classList.toggle('activo', h?.toAct === id);
      el.classList.toggle('retirado', !!(s?.folded || (!s && p.out)));
      el.classList.toggle('ganador', !!won);
      el.setAttribute('aria-label', `${p.name}: ${p.stack} fichas. ${state}`);

      const amount = shownBet(g, id);
      const bet = betEl(id);
      bet.innerHTML = amount ? `${chipHTML()}<span>${amount}</span>` : '';
    }
  }

  function paintCenter() {
    const g = game();
    const h = g.hand;
    const count = h ? BOARD[h.street] : 0;
    $$('.hueco-mesa', screen).forEach((slot, i) => {
      if (i < count && !slot.firstElementChild) {
        slot.innerHTML = `<span class="carta carta-puesta" role="img" aria-label="Carta ${i + 1} en la mesa">${i + 1}</span>`;
      } else if (i >= count) slot.innerHTML = '';
    });
    countTo($('[data-pot]', screen), h && h.phase !== 'done' ? potTotal(g) : 0);
    $('.calle', screen).innerHTML = h && h.phase !== 'done'
      ? term(h.phase === 'showdown' ? 'showdown' : h.street, h.phase === 'showdown' ? 'Showdown' : STREET_NAME[h.street])
      : '';
  }

  function paintBar() {
    const g = game();
    const o = g.options;
    const blinds = g.hand && g.hand.phase !== 'done' ? g.hand : o.tournament ? o.levels[data.clock.level] : g.config;
    const info = [`<strong>${g.handNo ? `Mano ${g.handNo}` : 'La Timba'}</strong>`, `<span>Ciegas ${blinds.sb}/${blinds.bb}</span>`];
    if (o.tournament) {
      const next = o.levels[data.clock.level + 1];
      info.push(`<span class="reloj-nivel">${next ? `Suben en ${formatTime(data.clock.left)}` : 'Último nivel'}</span>`);
    }
    if (data.paused) info.push('<span class="pausado">En pausa</span>');
    const html = info.join('');
    const box = $('.barra-info', screen);
    if (box._html !== html) box.innerHTML = box._html = html;
    const pause = $('[data-action="pause"]', screen);
    if (pause._state !== !!data.paused || !pause.firstChild) {
      pause._state = !!data.paused;
      pause.innerHTML = data.paused ? icons.play : icons.pause;
      pause.setAttribute('aria-label', data.paused ? 'Reanudar los relojes' : 'Pausar los relojes');
    }
    $('[data-action="undo"]', screen).disabled = !data.undo.length;
  }

  const button = (action, label, extra = '', attrs = '') =>
    `<button type="button" class="boton ${extra}" data-action="${action}" ${attrs}>${label}</button>`;

  function panelHTML() {
    const g = game();
    const h = g.hand;
    const champion = winnerOfGame(g);

    if (!h) {
      return `<h2>${g.handNo ? 'Asientos cambiados' : 'Todo listo'}</h2>
        <p>Barajad las cartas. El botón lo tiene <strong>${esc(player(g.firstButton).name)}</strong>.</p>
        ${button('start', g.handNo ? 'Siguiente mano' : 'Empezar la primera mano', 'grande')}`;
    }

    if (h.phase === 'done') {
      const r = h.result;
      const lines = r.pots.map((pot, i) => `<li style="--i:${i}">
        <strong>${pot.winners.map((id) => esc(player(id).name)).join(' y ')}</strong>
        ${pot.winners.length > 1 ? 'se reparten' : 'gana'} ${pot.amount}
        ${r.pots.length > 1 ? `del ${potName(i, r.pots.length).toLowerCase()}` : ''}</li>`).join('');
      const why = r.reason === 'fold' ? 'Los demás se han retirado: no hace falta enseñar las cartas.' : r.handName ? `Con ${r.handName.toLowerCase()}.` : '';
      const out = r.eliminated.length ? `<p>Sin fichas: ${r.eliminated.map((id) => esc(player(id).name)).join(', ')}.</p>` : '';
      return `${champion ? `<h2>${esc(champion.name)} gana la timba</h2>` : ''}
        <ul class="resultado">${lines}</ul><p>${why}</p>${out}
        ${champion
          ? button('new', 'Nueva partida', 'grande')
          : `<div class="fila">${button('start', countdown ? `Siguiente mano (${Math.ceil(countdown.left / 1000)})` : 'Siguiente mano', 'grande')}
             ${countdown ? button('hold', 'Esperar', 'secundario') : ''}</div>`}
        <div class="fila">${g.players.some((p) => p.out && !p.stack) ? button('seats', 'Recompra', 'secundario') : ''}
          ${button('history', 'Resumen', 'secundario')}</div>`;
    }

    if (h.phase === 'showdown') {
      return `<h2>Enseñad las cartas</h2>
        <p>Gana la mejor jugada de cinco cartas.</p>
        ${button('showdown', 'Elegir ganador', 'grande')}
        ${button('showdown-cards', 'No nos aclaramos', 'secundario')}`;
    }

    if (h.awaiting) {
      const [title, text] = DEAL_TEXT[h.awaiting];
      const live = Object.values(h.seats).filter((s) => !s.folded);
      const runout = live.filter((s) => !s.allIn).length <= 1;
      const back = h.returned ? `<p>Se devuelven ${h.returned.amount} a ${esc(player(h.returned.id).name)}: nadie podía igualarlos.</p>` : '';
      return `<h2>${title}</h2>
        <p>${text} ${term('quemar', '¿Quemar?')}</p>
        ${runout ? '<p>Ya no quedan apuestas: enseñad las cartas si queréis y seguid repartiendo.</p>' : ''}${back}
        ${button('deal', `Ya está el ${h.awaiting} en la mesa`, 'grande')}`;
    }

    const l = legalActions(g);
    const hint = l.canCheck
      ? 'Puedes pasar sin poner nada.'
      : l.toCall >= l.stack
        ? `Para igualar tienes que poner todo lo que te queda (${l.stack}).`
        : `Tienes que poner ${l.toCall} para igualar.`;
    const raiseWord = l.isBet ? 'Apostar' : 'Subir';
    return `<div class="turno-cabecera"><h2>Turno de ${esc(player(l.id).name)}</h2><p class="reloj-turno" aria-live="off"></p></div>
      <p class="pista">${hint} ${l.canRaise ? `Si ${l.isBet ? 'apuestas' : 'subes'}, como mínimo hasta ${l.minTo}.` : ''}</p>
      <div class="decisiones">
        ${button('fold', 'Retirarse', 'peligro', l.canCheck ? 'data-ask="Puedes pasar gratis. ¿Retirarte?"' : '')}
        ${l.canCheck ? button('check', 'Pasar') : button('call', `Igualar ${l.callAmount}`)}
        ${button('raise', raiseWord, 'oro', l.canRaise ? '' : 'disabled')}
      </div>
      <div class="extra">
        ${button('allin', `All-in (${l.stack})`, 'secundario', `data-ask="¿Seguro? Todo dentro" ${l.canAllIn ? '' : 'disabled'}`)}
        <button type="button" class="boton secundario" data-action="help">¿Qué significa?</button>
      </div>`;
  }

  function paintPanel() {
    const focused = panel.contains(document.activeElement);
    panel.innerHTML = panelHTML();
    if (focused) panel.querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
    paintClock();
  }

  function paintClock() {
    const limit = (game().options.turnSeconds || 0) * 1000;
    const id = game().hand?.toAct;
    const urgent = !!(limit && id && turn.left <= 5000);
    for (const seat of seatsBox.children) {
      const ring = seat.querySelector('.aro');
      const mine = seat.dataset.id === id;
      seat.classList.toggle('urgente', mine && urgent);
      ring.style.strokeDasharray = RING;
      ring.style.strokeDashoffset = mine && limit ? RING * (1 - turn.left / limit) : 0;
    }
    const label = $('.reloj-turno', panel);
    if (label) {
      label.textContent = !limit ? '' : turn.left > 0 ? formatTime(turn.left) : '¡Tiempo!';
      label.classList.toggle('urgente', urgent);
    }
  }

  function syncTurn() {
    const g = game();
    const h = g.hand;
    const key = h?.toAct ? `${g.handNo}-${h.street}-${h.toAct}-${h.log.length}` : '';
    if (key === turn.key) return false;
    Object.assign(turn, { key, left: (g.options.turnSeconds || 0) * 1000, last: performance.now(), second: 6 });
    return !!key;
  }

  function animate(prev) {
    const g = game();
    const h = g.hand;
    if (!h) return;
    const same = prev?.hand && prev.handNo === g.handNo;
    const avatar = (id) => seatEl(id)?.querySelector('.avatar');

    if (!same) {
      const order = after(g, g.positions.button).filter((p) => h.seats[p.id]);
      [0, 1].forEach((round) => order.forEach((p, i) =>
        fly(cardHTML(null, 'carta-mini'), source(), avatar(p.id), { delay: (round * order.length + i) * 45 })));
    }

    for (const id of Object.keys(h.seats)) {
      const before = same ? shownBet(prev, id) : 0;
      const now = shownBet(g, id);
      const put = h.seats[id].total - (same ? prev.hand.seats[id].total : 0);
      if (now > before) [0, 1, 2].forEach((i) => fly(chipHTML(), avatar(id), betEl(id), { delay: i * 60 }));
      else if (!now && (before || put > 0) && h.phase !== 'done') fly(chipHTML(), before ? betEl(id) : avatar(id), potEl);
    }

    // Quien se retira tira sus dos cartas al centro.
    if (same) {
      for (const [id, s] of Object.entries(h.seats)) {
        if (s.folded && !prev.hand.seats[id].folded) {
          [0, 1].forEach((i) => fly(cardHTML(null, 'carta-mini'), avatar(id), source(), { delay: i * 70 }));
        }
      }
      if (potTotal(g) > potTotal(prev) && h.phase !== 'done') pop(potEl, 1.16);
    }

    const had = same ? BOARD[prev.hand.street] : 0;
    $$('.hueco-mesa', screen).forEach((slot, i) => {
      if (i < had || i >= BOARD[h.street]) return;
      const card = slot.firstElementChild;
      card.style.opacity = 0;
      fly(card.outerHTML.replace(' style="opacity: 0;"', ''), source(), slot, { delay: (i - had) * 140, flip: true, duration: 560 })
        .then(() => { card.style.opacity = ''; });
    });

    if (h.phase === 'done' && !(same && prev.hand.phase === 'done')) {
      for (const [id] of Object.entries(h.result.totals)) {
        const flights = [0, 1, 2, 3, 4].map((i) => fly(chipHTML(), potEl, avatar(id), { delay: i * 70, duration: 550 }));
        Promise.all(flights).then(() => sparkle(avatar(id)));
      }
      vibrate([20, 40, 20]);
      if (winnerOfGame(g)) setTimeout(() => confetti(avatar(winnerOfGame(g).id)), 700);
    }
  }

  /** Latido breve para llamar la atención sobre algo que ha cambiado. */
  function pop(el, scale) {
    if (!el || reduced()) return;
    el.animate([{ transform: 'scale(1)' }, { transform: `scale(${scale})` }, { transform: 'scale(1)' }], { duration: 360, easing: 'ease-out' });
  }

  /** Lo que cambia en el panel entra desde abajo. */
  function slideIn(elements) {
    if (reduced()) return;
    [...elements].forEach((el, i) => el.animate(
      [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }],
      { duration: 280, delay: i * 45, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'backwards' },
    ));
  }

  function render(prev) {
    const g = game();
    if (g.hand?.phase !== 'done') countdown = null;
    paintBar();
    paintSeats();
    paintCenter();
    layout();
    const newTurn = syncTurn();
    paintPanel();
    if (prev) {
      animate(prev);
      if (newTurn) play('turn');
      if (newTurn || g.hand?.phase !== prev.hand?.phase || g.hand?.awaiting !== prev.hand?.awaiting) slideIn(panel.children);
      const pause = g.options.pauseSeconds;
      if (pause && g.hand?.phase === 'done' && prev.hand?.phase !== 'done' && !winnerOfGame(g)) {
        countdown = { left: pause * 1000, last: performance.now() };
        paintPanel();
      }
    }
  }

  function commit(next) {
    const prev = game();
    closeSheets();
    ctx.commit(next);
    vibrate();
    render(prev);
  }

  const attempt = (fn) => {
    try { commit(fn()); } catch (error) { toast(error.message); }
  };

  const nextHand = () => {
    const g = game();
    attempt(() => startHand(g, g.options.tournament ? g.options.levels[data.clock.level] : g.config));
  };

  const showdown = (withCards) =>
    openShowdown(game(), (winners, handName) => attempt(() => award(game(), winners, handName)), withCards);

  function openRaise() {
    const l = legalActions(game());
    const h = game().hand;
    const unit = game().config.chip;
    const pot = potTotal(game()) + l.toCall;
    const clamp = (v) => Math.max(l.minTo, Math.min(l.maxTo, v));
    const rounded = (v) => clamp(Math.round(v / unit) * unit);
    let value = l.minTo;
    const word = l.isBet ? 'Apostar' : 'Subir a';
    const presets = [
      ['Mínimo', l.minTo], ['Medio bote', rounded(h.currentBet + pot / 2)],
      ['Bote', rounded(h.currentBet + pot)], ['All-in', l.maxTo],
    ];
    const { body, close } = sheet(l.isBet ? '¿Cuánto apuestas?' : '¿Hasta cuánto subes?', `
      <p class="cifra" aria-live="polite"><strong></strong> <span></span></p>
      <div class="regulador">
        <button type="button" class="boton secundario" data-add="-${unit}" aria-label="Quitar ${unit}">−</button>
        <input type="range" min="${l.minTo}" max="${l.maxTo}" step="1" value="${value}" aria-label="Cantidad" ${l.minTo === l.maxTo ? 'disabled' : ''}>
        <button type="button" class="boton secundario" data-add="${unit}" aria-label="Añadir ${unit}">+</button>
      </div>
      <div class="preajustes">${presets.map(([name, v]) => `<button type="button" class="eleccion" data-set="${v}">${name}<small>${v}</small></button>`).join('')}</div>
      <button type="button" class="boton grande oro" data-ok></button>`);
    const range = $('input', body);
    const paint = () => {
      range.value = value;
      $('.cifra strong', body).textContent = value;
      $('.cifra span', body).textContent = `Pones ${value - l.bet} y te quedan ${l.maxTo - value}`;
      $('[data-ok]', body).textContent = value === l.maxTo ? `All-in con ${value}` : `${word} ${value}`;
    };
    range.addEventListener('input', () => {
      const raw = Number(range.value);
      value = raw >= l.maxTo ? l.maxTo : rounded(raw);
      paint();
    });
    body.addEventListener('click', (e) => {
      const t = e.target.closest('button');
      if (!t) return;
      if (t.dataset.add) value = clamp(value + Number(t.dataset.add));
      else if (t.dataset.set) value = Number(t.dataset.set);
      else if (t.hasAttribute('data-ok')) {
        close();
        return attempt(() => act(game(), { type: 'raise', to: value }));
      } else return;
      paint();
    });
    paint();
  }

  function openHelp() {
    sheet('Tus opciones', `<dl class="opciones">${['retirarse', 'pasar', 'igualar', 'apostar', 'subir', 'allin']
      .map((key) => `<div><dt>${GLOSSARY[key][0]}</dt><dd>${GLOSSARY[key][1]}</dd></div>`).join('')}</dl>`);
  }

  function openMenu() {
    const g = game();
    const between = !g.hand || g.hand.phase === 'done';
    const { body, close } = sheet('Partida', `
      <button type="button" class="boton secundario" data-go="guide">Ver la chuleta</button>
      <button type="button" class="boton secundario" data-mute aria-pressed="${data.muted}">${data.muted ? 'Activar los avisos sonoros' : 'Silenciar los avisos'}</button>
      <button type="button" class="boton secundario" data-go="history">Resumen de la partida</button>
      <button type="button" class="boton secundario" data-go="seats">Cambiar asientos, recompras o volver a la mesa</button>
      <button type="button" class="boton secundario" data-go="mesa">Salir de la mesa (se guarda)</button>
      <h3>Sacar a alguien de la mesa</h3>
      ${between && alive(g).length > 2
        ? `<div class="fila">${alive(g).map((p) => `<button type="button" class="eleccion" data-kick="${p.id}" data-ask="¿Sacar a ${esc(p.name)}?">${esc(p.name)}</button>`).join('')}</div>`
        : `<p class="ayuda">${between ? 'Tienen que quedar al menos dos.' : 'Se puede entre mano y mano.'}</p>`}
      <button type="button" class="boton peligro" data-end data-ask="Toca otra vez para borrarla">Terminar la partida</button>`);
    body.addEventListener('click', (e) => {
      const t = e.target.closest('button');
      if (!t || !armed(t)) return;
      close();
      if (t.hasAttribute('data-mute')) ctx.toggleMute();
      if (t.dataset.go === 'guide') ctx.go('guide', { back: 'table' });
      else if (t.dataset.go === 'history') ctx.go('history', { back: 'table' });
      else if (t.dataset.go === 'seats') seats();
      else if (t.dataset.go === 'mesa') ctx.go('mesa');
      else if (t.dataset.kick) attempt(() => removePlayer(game(), t.dataset.kick));
      else if (t.hasAttribute('data-end')) ctx.endGame();
    });
  }

  const seats = () => openSeats(game(), {
    onReorder: (ids) => attempt(() => reorder(game(), ids)),
    onComeBack: (id) => attempt(() => comeBack(game(), id)),
  });

  /** Las acciones delicadas piden un segundo toque. */
  function armed(el) {
    if (!el.dataset.ask || el.classList.contains('armado')) return true;
    const label = el.innerHTML;
    el.classList.add('armado');
    el.textContent = el.dataset.ask;
    vibrate(30);
    setTimeout(() => { el.classList.remove('armado'); el.innerHTML = label; }, 3000);
    return false;
  }

  screen.addEventListener('click', (e) => {
    const t = e.target.closest('[data-action]');
    if (!t || t.disabled || !armed(t)) return;
    const action = t.dataset.action;
    if (action === 'start') nextHand();
    else if (action === 'deal') attempt(() => dealNext(game()));
    else if (['fold', 'check', 'call', 'allin'].includes(action)) attempt(() => act(game(), { type: action }));
    else if (action === 'raise') openRaise();
    else if (action === 'showdown') showdown(false);
    else if (action === 'showdown-cards') showdown(true);
    else if (action === 'hold') { countdown = null; paintPanel(); }
    else if (action === 'new') ctx.newSetup();
    else if (action === 'seats') seats();
    else if (action === 'history') ctx.go('history', { back: 'table' });
    else if (action === 'menu') openMenu();
    else if (action === 'help') openHelp();
    else if (action === 'pause') { data.paused = !data.paused; ctx.persist(); paintBar(); }
    else if (action === 'undo') {
      if (!ctx.undo()) return;
      countdown = null;
      turn.key = '';
      vibrate();
      render();
      toast('Última acción deshecha');
    }
  });

  const timer = setInterval(() => {
    const now = performance.now();
    paintBar();
    // Si el móvil ha estado dormido, no se descuenta todo de golpe.
    const elapsed = (since) => Math.min(1000, now - since);
    const busy = data.paused || document.visibilityState !== 'visible' || !!document.querySelector('dialog[open].hoja .definicion');
    if (turn.key && game().options.turnSeconds) {
      if (!busy && turn.left > 0) {
        turn.left = Math.max(0, turn.left - elapsed(turn.last));
        const second = Math.ceil(turn.left / 1000);
        if (second < turn.second && second >= 0) {
          turn.second = second;
          if (second === 0) { play('timeout'); vibrate([80, 60, 80]); }
          else { play('tick'); vibrate(15); }
        }
        paintClock();
      }
      turn.last = now;
    }
    if (countdown) {
      if (!busy && !document.querySelector('dialog[open]')) {
        countdown.left -= elapsed(countdown.last);
        if (countdown.left <= 0) { countdown = null; nextHand(); return; }
        const next = $('[data-action="start"]', panel);
        if (next) next.textContent = `Siguiente mano (${Math.ceil(countdown.left / 1000)})`;
      }
      countdown.last = now;
    }
  }, 200);

  const observer = new ResizeObserver(() => layout());
  observer.observe(table);
  keepAwake(true);
  turn.last = performance.now();
  render();
  if (!reduced()) {
    $$('.avatar', seatsBox).forEach((el, i) => el.animate(
      [{ opacity: 0, transform: 'scale(.3)' }, { opacity: 1, transform: 'none' }],
      { duration: 420, delay: 80 + i * 55, easing: 'cubic-bezier(.3,1.4,.5,1)', fill: 'backwards' },
    ));
  }

  return () => {
    clearInterval(timer);
    observer.disconnect();
    keepAwake(false);
  };
}
