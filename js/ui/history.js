// Resumen de la partida: clasificación de fichas, evolución y mano a mano.
import { $, esc, reduced } from './dom.js';
import { icons } from './art.js';

/** Evolución de cada jugador: fichas iniciales y después de cada mano. Misma escala para todos. */
function spark(points, max, name) {
  const W = 200;
  const H = 44;
  const x = (i) => (points.length === 1 ? 0 : (i / (points.length - 1)) * (W - 10)) + 5;
  const y = (v) => H - 5 - (v / max) * (H - 10);
  const line = points.map((p, i) => `${x(i)},${y(p.value)}`).join(' ');
  return `<svg class="chispa" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img"
    aria-label="Fichas de ${esc(name)}: de ${points[0].value} a ${points.at(-1).value}" data-points='${JSON.stringify(points.map((p) => [p.label, p.value]))}'>
    <line x1="0" y1="${H - 5}" x2="${W}" y2="${H - 5}" class="base"/>
    <polyline points="${line}"/>
  </svg>`;
}

export function renderHistory(root, ctx, { back = 'mesa' } = {}) {
  const game = ctx.data.game;
  const history = game?.history || [];
  const nameOf = (id) => game.players.find((p) => p.id === id).name;
  const start = game?.config.stack;
  const ranking = game ? [...game.players].sort((a, b) => b.stack - a.stack) : [];
  const top = Math.max(1, ...ranking.map((p) => p.stack));
  const max = Math.max(top, start || 1, ...history.flatMap((h) => Object.values(h.stacks)));

  const series = (p) => [{ label: 'Al empezar', value: start },
    ...history.map((h) => ({ label: h.rebuy ? `Recompra tras la mano ${h.hand}` : `Mano ${h.hand}`, value: h.stacks[p.id] }))];

  const balance = (p) => {
    const net = p.stack - start * (1 + (p.rebuys || 0));
    const rebuys = p.rebuys ? `, ${p.rebuys} ${p.rebuys === 1 ? 'recompra' : 'recompras'}` : '';
    return `${net > 0 ? `Gana ${net}` : net < 0 ? `Pierde ${-net}` : 'Ni gana ni pierde'}${rebuys}`;
  };

  const lines = history.map((h) => h.rebuy
    ? `<li><strong>${esc(nameOf(h.rebuy))}</strong> recompra ${h.amount}</li>`
    : `<li><span class="mano-num">Mano ${h.hand}</span> ${Object.entries(h.totals).map(([id, v]) => `<strong>${esc(nameOf(id))}</strong> gana ${v}`).join(', ')}
        <span class="ayuda">${h.handName ? `con ${h.handName.toLowerCase()}` : h.reason === 'fold' ? 'porque los demás se retiran' : 'al enseñar las cartas'}</span></li>`).reverse();

  root.innerHTML = `
    <div class="pantalla historial">
      <header class="cabecera">
        <button type="button" class="icono" data-back aria-label="Volver">${icons.back}</button>
        <h1>Resumen</h1>
      </header>
      ${!game || !history.length ? '<p>Todavía no hay manos terminadas. Jugad una y aquí saldrá quién la ganó y cómo van las fichas.</p>' : `
      <section>
        <h2>Fichas ahora</h2>
        <ol class="barras">${ranking.map((p, i) => `
          <li tabindex="0">
            <span class="quien"><span class="punto" style="--color:${p.color}"></span>${i + 1}. ${esc(p.name)}</span>
            <strong>${p.stack}</strong>
            <span class="carril"><span class="barra-valor" style="--v:${p.stack / top};--i:${i}"></span></span>
            <span class="detalle">${balance(p)}</span>
          </li>`).join('')}</ol>
      </section>
      <section>
        <h2>Cómo han ido las fichas</h2>
        <p class="ayuda">Toca o pasa por encima de una línea para ver cada mano.</p>
        <ul class="evolucion">${ranking.map((p) => `
          <li><span class="quien">${esc(p.name)}</span>${spark(series(p), max, p.name)}<output>${p.stack}</output></li>`).join('')}</ul>
      </section>
      <section>
        <h2>Mano a mano</h2>
        <ul class="manos-jugadas">${lines.join('')}</ul>
      </section>`}
    </div>`;

  $('[data-back]', root).addEventListener('click', () => ctx.go(back));

  // Al señalar la línea, el número de la derecha enseña las fichas en esa mano.
  const list = $('.evolucion', root);
  const inspect = (e) => {
    const svg = e.target.closest('.chispa');
    if (!svg) return;
    const points = JSON.parse(svg.dataset.points);
    const r = svg.getBoundingClientRect();
    const i = Math.round(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * (points.length - 1));
    svg.nextElementSibling.textContent = `${points[i][0]}: ${points[i][1]}`;
  };
  list?.addEventListener('pointermove', inspect);
  list?.addEventListener('pointerdown', inspect);
  if (reduced()) root.querySelectorAll('.barra-valor').forEach((b) => (b.style.animation = 'none'));
}
