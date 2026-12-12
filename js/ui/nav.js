// Barra de pestañas inferior de la guía.
const icon = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true" class="trazo"><path d="${d}"/></svg>`;

const TABS = [
  ['guide', 'Chuleta', icon('M6 3h12v18H6zM9 8h6M9 12h6M9 16h3')],
  ['learn', 'Aprender', icon('M3 5h7a2 2 0 0 1 2 2v13a2 2 0 0 0-2-2H3zM21 5h-7a2 2 0 0 0-2 2v13a2 2 0 0 1 2-2h7z')],
  ['practice', 'Practicar', icon('M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z')],
  ['mesa', 'Mesa', icon('M12 5c5.500 0 10 3.100 10 7s-4.500 7-10 7S2 15.900 2 12s4.500-7 10-7zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z')],
];

export const tabIndex = (id) => TABS.findIndex((t) => t[0] === id);

export const tabBar = (current) => `<nav class="pestanas-abajo" aria-label="Secciones">
  <span class="indicador" style="--i:${tabIndex(current)}" aria-hidden="true"></span>${TABS.map(([id, label, svg]) =>
  `<button type="button" data-tab-go="${id}" ${id === current ? 'aria-current="page"' : ''}>${svg}<span>${label}</span></button>`).join('')}</nav>`;
