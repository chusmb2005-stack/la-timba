// Glosario. `term('flop')` pinta la palabra como tocable para ver qué significa.
import { esc, sheet } from './dom.js';

export const GLOSSARY = {
  allin: ['All-in', 'Apostar todas las fichas que te quedan. Sigues en la mano, pero solo puedes ganar de cada rival tanto como tú has puesto.'],
  apostar: ['Apostar (bet)', 'Ser el primero que pone fichas en una ronda.'],
  bote: ['Bote', 'Todas las fichas que se han puesto en la mano. Es lo que se lleva quien gana.'],
  botelateral: ['Bote lateral', 'Un bote aparte que se crea cuando alguien va all-in con menos fichas. Quien fue all-in no opta a él.'],
  boton: ['Botón o dealer', 'La ficha «D». Marca quién reparte. En cada mano pasa al siguiente jugador.'],
  ciegagrande: ['Ciega grande (big blind)', 'Apuesta obligatoria del segundo jugador a la izquierda del botón. Se pone antes de ver las cartas.'],
  ciegapequena: ['Ciega pequeña (small blind)', 'Apuesta obligatoria del primer jugador a la izquierda del botón. Suele ser la mitad de la grande.'],
  comunitarias: ['Cartas comunitarias', 'Las cinco cartas boca arriba del centro. Son de todos.'],
  flop: ['Flop', 'Las tres primeras cartas comunitarias, que salen a la vez.'],
  heads: ['Heads-up', 'Cuando solo quedan dos jugadores. El botón pone la ciega pequeña, habla primero antes del flop y último después.'],
  igualar: ['Igualar (call)', 'Poner las fichas justas para alcanzar la apuesta más alta y seguir en la mano.'],
  kicker: ['Kicker', 'La carta que desempata cuando dos jugadores tienen la misma jugada. Gana la más alta.'],
  mano: ['Mano', 'Cada juego completo, desde que se reparte hasta que alguien se lleva el bote. También se llama así a tus cinco mejores cartas.'],
  pasar: ['Pasar (check)', 'No apostar y ceder el turno. Solo se puede si nadie ha apostado nada que tengas que igualar.'],
  preflop: ['Preflop', 'La primera ronda de apuestas, cuando solo tienes tus dos cartas.'],
  quemar: ['Quemar una carta', 'Apartar boca abajo la primera carta del mazo antes del flop, del turn y del river, para evitar trampas.'],
  retirarse: ['Retirarse (fold)', 'Tirar tus cartas. Pierdes lo que ya habías puesto, pero no pones más.'],
  river: ['River', 'La quinta y última carta comunitaria.'],
  showdown: ['Showdown', 'El momento de enseñar las cartas para ver quién gana.'],
  subir: ['Subir (raise)', 'Aumentar la apuesta. Como mínimo, hay que subir tanto como la última subida.'],
  turn: ['Turn', 'La cuarta carta comunitaria.'],
};

export const term = (key, label) =>
  `<a href="#" role="button" class="termino" data-term="${key}">${esc(label ?? GLOSSARY[key][0])}</a>`;

// Un enlace con papel de botón también debe responder a la barra espaciadora.
document.addEventListener('keydown', (e) => {
  if (e.key === ' ' && e.target.matches?.('[data-term]')) {
    e.preventDefault();
    e.target.click();
  }
});

document.addEventListener('click', (e) => {
  const el = e.target.closest?.('[data-term]');
  if (!el) return;
  e.preventDefault();
  const [name, definition] = GLOSSARY[el.dataset.term];
  sheet(name, `<p class="definicion">${esc(definition)}</p>`);
});
