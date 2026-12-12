export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export const token = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

export function transition(update) {
  if (!document.startViewTransition || document.visibilityState !== 'visible') return update();
  const t = document.startViewTransition(update);
  // Si el navegador salta la transición, la pantalla ya está actualizada igualmente.
  t.ready.catch(() => {});
  t.finished.catch(() => {});
}

/** Hoja inferior (diálogo modal nativo). Devuelve { el, close }. */
export function sheet(title, html, { onClose } = {}) {
  const el = document.createElement('dialog');
  el.className = 'hoja';
  el.setAttribute('aria-label', title);
  el.innerHTML = `
    <div class="hoja-cabecera">
      <h2>${esc(title)}</h2>
      <button type="button" class="icono" data-close aria-label="Cerrar">✕</button>
    </div>
    <div class="hoja-cuerpo">${html}</div>`;
  document.body.append(el);
  el.addEventListener('close', () => {
    el.remove();
    onClose?.();
  });
  el.addEventListener('click', (e) => {
    const r = el.getBoundingClientRect();
    // Solo cierra un toque fuera de la hoja, no en sus márgenes.
    const outside = e.target === el && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom);
    if (outside || e.target.closest('[data-close]')) dismiss(el);
  });
  el.showModal();
  return { el, body: el.querySelector('.hoja-cuerpo'), close: () => el.open && el.close() };
}

function dismiss(el) {
  if (reduced() || el.classList.contains('cerrando')) return el.close();
  el.classList.add('cerrando');
  el.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(48px)', opacity: 0 }], { duration: 180, easing: 'ease-in', fill: 'forwards' })
    .finished.then(() => el.open && el.close());
}

/** Aviso fijo con un botón. */
export function notice(message, label, action) {
  if ($('.novedad')) return;
  const box = document.createElement('div');
  box.className = 'novedad';
  box.setAttribute('role', 'status');
  box.innerHTML = `<span>${esc(message)}</span><button type="button" class="boton oro">${esc(label)}</button>`;
  $('button', box).addEventListener('click', action);
  document.body.append(box);
}

export const closeSheets = () => $$('dialog').forEach((d) => d.close());

export function toast(message, ms = 3200) {
  let box = $('#avisos');
  if (!box) {
    box = document.createElement('div');
    box.id = 'avisos';
    box.setAttribute('role', 'status');
    document.body.append(box);
  }
  const item = document.createElement('p');
  item.textContent = message;
  box.replaceChildren(item);
  setTimeout(() => item.remove(), ms);
}

/** Cuenta hacia arriba o abajo hasta `value`. */
export function countTo(el, value) {
  const from = Number(el.dataset.value ?? value);
  el.dataset.value = value;
  cancelAnimationFrame(el._raf);
  if (from === value || reduced()) {
    el.textContent = value;
    return;
  }
  const start = performance.now();
  const step = (now) => {
    const t = Math.min(1, (now - start) / 450);
    el.textContent = Math.round(from + (value - from) * (1 - (1 - t) ** 3));
    if (t < 1) el._raf = requestAnimationFrame(step);
  };
  el._raf = requestAnimationFrame(step);
}
