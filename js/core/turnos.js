// Guion de la animación de turnos. Sin interfaz: cada escena se convierte en una
// lista de fotogramas (estado completo de la mesa en cada momento). Las pruebas
// repiten las mismas acciones en el motor para que el orden explicado sea el real.

export const NAMES = ['Ana', 'Bea', 'Carlos', 'Dani', 'Eva', 'Fran'];
export const COLORS = ['#f2c14e', '#f0764f', '#5bc0eb', '#9bc53d', '#c792ea', '#ff8fab'];
export const BOARD = ['Ah', '7c', '2s', 'Kh', '9d'];

const ALL = [0, 1, 2, 3, 4, 5];
const [ANA, BEA, CARLOS, DANI, EVA, FRAN] = ALL;
const SB = 5;
const BB = 10;

export const SCENES = [
  {
    id: 'boton',
    title: 'El botón y el reparto',
    short: 'Botón',
    steps: [
      { hand: { seats: ALL, button: ANA }, caption: 'Ana tiene el botón, la ficha «D». En esta mano reparte ella.', focus: ANA },
      { caption: 'Todo en el póker va hacia la izquierda: en el sentido de las agujas del reloj.', arrow: true },
      { deal: true, caption: 'Reparte de una en una, empezando por su izquierda: primero Bea.' },
      { caption: 'Ana recibe la última carta de cada vuelta. Todos tienen dos.' },
    ],
  },
  {
    id: 'ciegas',
    title: 'Las ciegas',
    short: 'Ciegas',
    steps: [
      { caption: 'Antes de mirar las cartas, los dos de la izquierda del botón ponen una apuesta obligatoria.' },
      { blind: 'sb', caption: `Bea, la primera a la izquierda, pone la ciega pequeña: ${SB}.` },
      { blind: 'bb', caption: `Carlos, el siguiente, pone la ciega grande: ${BB}.` },
      { caption: 'Así siempre hay algo en juego. Por eso a esas fichas se les llama «ciegas».' },
    ],
  },
  {
    id: 'preflop',
    title: 'Preflop: empieza el de después de la ciega grande',
    short: 'Preflop',
    steps: [
      { caption: 'En la primera ronda habla primero Dani, a la izquierda de la ciega grande. La ciega grande será la última.', order: 'preflop' },
      { act: DANI, type: 'call', caption: 'Dani iguala los 10 de la ciega grande.' },
      { act: EVA, type: 'fold', caption: 'Eva no quiere jugar: se retira y tira sus cartas.' },
      { act: FRAN, type: 'call', caption: 'Fran iguala.' },
      { act: ANA, type: 'fold', caption: 'Ana, el botón, se retira.' },
      { act: BEA, type: 'call', caption: 'Bea ya había puesto 5: le basta con completar hasta 10.' },
      { act: CARLOS, type: 'check', caption: 'Carlos ya tiene 10 puestos y nadie ha subido: puede pasar.' },
      { collect: true, caption: 'Todos han puesto lo mismo: se acaba la ronda y las fichas van al bote.' },
    ],
  },
  {
    id: 'flop',
    title: 'Flop: empieza el de la izquierda del botón',
    short: 'Flop',
    steps: [
      { board: 3, caption: 'Se quema una carta y salen tres al centro: el flop.' },
      { caption: 'Desde ahora empieza el primero que siga en la mano a la izquierda del botón: Bea.', order: 'postflop' },
      { act: BEA, type: 'check', caption: 'Bea pasa: nadie ha apostado todavía.' },
      { act: CARLOS, type: 'check', caption: 'Carlos también pasa.' },
      { act: DANI, type: 'raise', to: 20, caption: 'Dani apuesta 20.' },
      { act: FRAN, type: 'call', caption: 'Eva ya no juega: el turno se la salta y pasa a Fran, que iguala.' },
      { act: BEA, type: 'fold', caption: 'Bea había pasado, pero ahora hay una apuesta: tiene que decidir otra vez. Se retira.' },
      { act: CARLOS, type: 'call', caption: 'Carlos iguala. Todos han igualado la apuesta: fin de la ronda.' },
      { collect: true, caption: 'Las fichas van al bote.' },
    ],
  },
  {
    id: 'turn',
    title: 'Turn y river: el mismo orden',
    short: 'Turn y river',
    steps: [
      { board: 4, caption: 'Sale el turn. Se sigue el mismo orden: el primero que quede a la izquierda del botón.', order: 'postflop' },
      { act: CARLOS, type: 'check', caption: 'Carlos pasa.' },
      { act: DANI, type: 'raise', to: 30, caption: 'Dani apuesta 30.' },
      { act: FRAN, type: 'raise', to: 90, caption: 'Fran sube a 90.' },
      { act: CARLOS, type: 'fold', caption: 'La subida obliga a todos a hablar otra vez. Carlos se retira.' },
      { act: DANI, type: 'call', caption: 'Dani ya había apostado, pero le han subido: iguala hasta 90.' },
      { collect: true, caption: 'La ronda acaba cuando nadie tiene que igualar nada.' },
      { board: 5, caption: 'Sale el river, la última carta.', order: 'postflop' },
      { act: DANI, type: 'check', caption: 'Dani pasa.' },
      { act: FRAN, type: 'check', caption: 'Fran pasa. La ronda se cierra sin apuestas.' },
      { showdown: DANI, caption: 'Nadie apostó en el river: enseña primero Dani, el primero a la izquierda del botón.' },
    ],
  },
  {
    id: 'siguiente',
    title: 'La siguiente mano',
    short: 'Otra mano',
    steps: [
      { hand: { seats: ALL, button: BEA }, caption: 'Acaba la mano y el botón pasa un sitio a la izquierda: ahora es de Bea.', focus: BEA },
      { blind: 'sb', caption: 'Con él se mueven las ciegas: Carlos pone la pequeña…' },
      { blind: 'bb', caption: '…y Dani la grande.' },
      { caption: 'En el preflop empieza Eva. Así, con las vueltas, a todos les toca hablar primero y último.', order: 'preflop' },
    ],
  },
  {
    id: 'dos',
    title: 'Solo dos jugadores',
    short: 'Dos',
    steps: [
      { hand: { seats: [ANA, DANI], button: ANA, dealt: true }, caption: 'Con dos jugadores cambia una cosa: el botón pone la ciega pequeña.', focus: ANA },
      { blind: 'sb', caption: 'Ana tiene el botón y pone la ciega pequeña.' },
      { blind: 'bb', caption: 'Dani pone la ciega grande.' },
      { caption: 'En el preflop habla primero el botón, Ana, y la ciega grande la última.', order: 'preflop' },
      { act: ANA, type: 'call', caption: 'Ana completa hasta 10.' },
      { act: DANI, type: 'check', caption: 'Dani pasa.' },
      { collect: true, caption: 'Se cierra la ronda.' },
      { board: 3, caption: 'Después del flop es al revés: Dani habla primero y el botón, el último.', order: 'postflop' },
      { act: DANI, type: 'check', caption: 'Dani pasa.' },
      { act: ANA, type: 'check', caption: 'Ana pasa. Y así hasta el river.' },
    ],
  },
];

/** Siguientes asientos de la mano, hacia la izquierda, empezando tras `from`. */
function around(seats, from) {
  const i = seats.indexOf(from);
  return seats.map((_, k) => seats[(i + 1 + k) % seats.length]);
}

function positions(seats, button) {
  if (seats.length === 2) return { sb: button, bb: around(seats, button)[0] };
  const [sb, bb] = around(seats, button);
  return { sb, bb };
}

/** Orden en que hablan los que siguen en la mano. */
export function speakingOrder(state, street) {
  const { seats, button, folded } = state;
  const { bb } = positions(seats, button);
  const first = street === 'preflop'
    ? (seats.length === 2 ? button : around(seats, bb)[0])
    : around(seats, button)[0];
  const start = seats.indexOf(first);
  const list = seats.map((_, k) => seats[(start + k) % seats.length]).filter((s) => !folded.includes(s));
  return Object.fromEntries(list.map((s, i) => [s, i + 1]));
}

const empty = () => ({
  seats: ALL, button: ANA, sb: null, bb: null,
  cards: {}, folded: [], bets: {}, say: {}, pot: 0, board: 0,
  active: null, order: {}, arrow: false, fresh: null, showdown: null, caption: '',
});

const bet = (s) => Math.max(0, ...Object.values(s.bets));

/** Convierte las escenas en fotogramas. Cada escena sigue donde acabó la anterior. */
export function buildTimeline(scenes = SCENES) {
  let state = empty();
  return scenes.map((scene) => {
    const frames = [];
    const push = (changes, ms = 2600) => {
      state = { ...state, fresh: null, arrow: false, order: {}, ...changes };
      frames.push({ ...structuredClone(state), ms });
    };

    for (const step of scene.steps) {
      const base = { caption: step.caption, active: step.focus ?? null };
      if (step.hand) {
        const { seats, button, dealt } = step.hand;
        const pos = positions(seats, button);
        const cards = dealt ? Object.fromEntries(seats.map((s) => [s, 2])) : {};
        state = { ...empty(), seats, button, sb: pos.sb, bb: pos.bb, cards };
        push(base, 3000);
      } else if (step.deal) {
        const order = around(state.seats, state.button);
        let first = true;
        for (let round = 1; round <= 2; round++) {
          for (const seat of order) {
            push({ ...(first ? base : { caption: state.caption }), active: seat, fresh: seat, cards: { ...state.cards, [seat]: round } }, first ? 2200 : 420);
            first = false;
          }
        }
      } else if (step.blind) {
        const seat = state[step.blind];
        const amount = step.blind === 'sb' ? SB : BB;
        push({ ...base, active: seat, bets: { ...state.bets, [seat]: amount }, say: { ...state.say, [seat]: step.blind === 'sb' ? `Ciega pequeña ${amount}` : `Ciega grande ${amount}` } });
      } else if (step.act !== undefined) {
        const seat = step.act;
        const now = bet(state);
        const changes = { ...base, active: seat, bets: { ...state.bets }, say: { ...state.say } };
        if (step.type === 'fold') {
          changes.folded = [...state.folded, seat];
          changes.cards = { ...state.cards, [seat]: 0 };
          changes.say[seat] = 'Se retira';
        } else if (step.type === 'check') {
          changes.say[seat] = 'Pasa';
        } else if (step.type === 'call') {
          changes.bets[seat] = now;
          changes.say[seat] = `Iguala ${now}`;
        } else {
          changes.bets[seat] = step.to;
          changes.say[seat] = now ? `Sube a ${step.to}` : `Apuesta ${step.to}`;
        }
        push(changes);
      } else if (step.collect) {
        const added = Object.values(state.bets).reduce((a, b) => a + b, 0);
        push({ ...base, pot: state.pot + added, bets: {}, say: {} });
      } else if (step.board) {
        push({ ...base, board: step.board, say: {} });
        if (step.order) push({ ...base, order: speakingOrder(state, 'postflop') }, 3000);
      } else if (step.showdown !== undefined) {
        push({ ...base, active: step.showdown, showdown: step.showdown, say: {} }, 3400);
      } else {
        const order = step.order ? speakingOrder(state, step.order) : {};
        push({ ...base, order, arrow: Boolean(step.arrow) }, 3000);
      }
    }
    return { ...scene, frames };
  });
}
