// Entre mano y mano: cambiar de sitio, recomprar o volver a sentarse.
import { $, $$, esc, sheet, toast } from './dom.js';
import { icons } from './art.js';

export function openSeats(game, { onReorder, onComeBack }) {
  if (game.hand && game.hand.phase !== 'done') return toast('Los cambios se hacen entre mano y mano');
  const gone = game.players.filter((p) => p.out);
  const order = game.players.map((p) => p.id);
  const byId = (id) => game.players.find((p) => p.id === id);
  const { body, close } = sheet('Asientos y recompras', '');

  function paint() {
    body.innerHTML = `
      ${gone.length ? `<h3>Volver a la mesa</h3>
        <div class="fila">${gone.map((p) => `<button type="button" class="eleccion" data-back-in="${p.id}">
          ${esc(p.name)}: ${p.stack ? `vuelve con ${p.stack}` : `recompra ${game.config.stack}`}</button>`).join('')}</div>` : ''}
      <h3>Orden en la mesa</h3>
      <p class="ayuda">Hacia la izquierda. Arrastra o usa las flechas del teclado.</p>
      <ul class="asientos-lista">${order.map((id) => {
        const p = byId(id);
        return `<li data-id="${id}">
          <button type="button" class="icono asa" aria-label="Mover a ${esc(p.name)}">${icons.drag}</button>
          <span class="quien"><span class="punto" style="--color:${p.color}"></span>${esc(p.name)}${p.out ? ' (fuera)' : ''}</span></li>`;
      }).join('')}</ul>
      <button type="button" class="boton grande" data-save>Guardar el orden</button>`;
  }

  function move(from, to) {
    if (to < 0 || to >= order.length) return;
    order.splice(to, 0, ...order.splice(from, 1));
  }

  body.addEventListener('pointerdown', (e) => {
    const handle = e.target.closest('.asa');
    if (!handle) return;
    e.preventDefault();
    const list = $('.asientos-lista', body);
    const row = handle.closest('li');
    row.classList.add('arrastrando');
    const onMove = (ev) => {
      const next = $$('li', list).find((li) => {
        const r = li.getBoundingClientRect();
        return li !== row && ev.clientY < r.top + r.height / 2;
      });
      if (next) { if (row.nextElementSibling !== next) list.insertBefore(row, next); }
      else if (list.lastElementChild !== row) list.append(row);
    };
    const onUp = () => {
      removeEventListener('pointermove', onMove);
      removeEventListener('pointerup', onUp);
      removeEventListener('pointercancel', onUp);
      order.splice(0, order.length, ...$$('li', list).map((li) => li.dataset.id));
      paint();
    };
    addEventListener('pointermove', onMove);
    addEventListener('pointerup', onUp);
    addEventListener('pointercancel', onUp);
  });

  body.addEventListener('keydown', (e) => {
    const handle = e.target.closest('.asa');
    const delta = { ArrowUp: -1, ArrowDown: 1 }[e.key];
    if (!handle || !delta) return;
    e.preventDefault();
    const id = handle.closest('li').dataset.id;
    move(order.indexOf(id), order.indexOf(id) + delta);
    paint();
    $(`li[data-id="${id}"] .asa`, body).focus();
  });

  body.addEventListener('click', (e) => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.dataset.backIn) {
      close();
      onComeBack(t.dataset.backIn);
    } else if (t.hasAttribute('data-save')) {
      close();
      if (order.join() !== game.players.map((p) => p.id).join()) onReorder(order);
    }
  });

  paint();
}
