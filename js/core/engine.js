// Motor de la partida: rotaciones, apuestas y botes. Funciones puras: reciben un
// estado y devuelven otro nuevo, así deshacer es guardar la lista de anteriores.
export const MAX_PLAYERS = 9;
export const NEXT_STREET = { preflop: 'flop', flop: 'turn', turn: 'river' };

const byId = (g, id) => g.players.find((p) => p.id === id);
export const alive = (g) => g.players.filter((p) => !p.out);

/** Jugadores en el sentido de las agujas del reloj, empezando tras `id`. */
export function after(g, id) {
  const i = g.players.findIndex((p) => p.id === id);
  const n = g.players.length;
  return Array.from({ length: n }, (_, k) => g.players[(i + 1 + k) % n]);
}
const nextAlive = (g, id) => after(g, id).find((p) => !p.out).id;
const prevAlive = (g, id) => after(g, id).slice(0, -1).findLast((p) => !p.out).id;

export function createGame({ players, stack, sb, bb, chip = 5, button = 0 }) {
  if (players.length < 2 || players.length > MAX_PLAYERS) throw new Error('Se juega de 2 a 9 personas');
  if (!(chip >= 1 && sb >= 1 && bb >= sb && stack >= bb)) throw new Error('Revisa las fichas y las ciegas');
  const seated = players.map((p, i) => ({
    id: p.id || `p${i + 1}`,
    name: p.name,
    color: p.color,
    stack,
    out: false,
    rebuys: 0,
  }));
  return { players: seated, config: { stack, sb, bb, chip }, handNo: 0, firstButton: seated[button].id, positions: null, hand: null, history: [] };
}

/**
 * Posiciones de la próxima mano. Se usa la regla oficial de torneo: la ciega grande
 * siempre avanza un jugador; si alguien ha sido eliminado, el botón o la ciega
 * pequeña pueden quedar "muertos" en su silla vacía.
 */
export function nextPositions(g) {
  const live = alive(g);
  const prev = g.positions;
  if (!prev) {
    const start = byId(g, g.firstButton).out ? nextAlive(g, g.firstButton) : g.firstButton;
    if (live.length === 2) return { button: start, sb: start, bb: nextAlive(g, start) };
    const sb = nextAlive(g, start);
    return { button: start, sb, bb: nextAlive(g, sb) };
  }
  const bb = nextAlive(g, prev.bb);
  if (live.length === 2) {
    const other = live.find((p) => p.id !== bb).id;
    return { button: other, sb: other, bb };
  }
  // Si vuelve alguien tras un heads-up, las posiciones podrían pisarse: se recolocan.
  if (prev.sb === bb || prev.bb === bb) {
    const sb = prevAlive(g, bb);
    return { button: prevAlive(g, sb), sb, bb };
  }
  return { button: prev.sb, sb: prev.bb, bb };
}

const liveIds = (g) => Object.keys(g.hand.seats).filter((id) => !g.hand.seats[id].folded);

/** Lo que de verdad hay que igualar: si los demás van all-in por menos, es menos. */
function betToMatch(g, id) {
  const others = liveIds(g).filter((o) => o !== id);
  if (others.every((o) => g.hand.seats[o].allIn)) {
    return Math.min(g.hand.currentBet, Math.max(0, ...others.map((o) => g.hand.seats[o].bet)));
  }
  return g.hand.currentBet;
}

const someoneElseCanBet = (g, id) => liveIds(g).some((o) => o !== id && !g.hand.seats[o].allIn);

function needsAction(g, id) {
  const s = g.hand.seats[id];
  if (!s || s.folded || s.allIn) return false;
  if (s.bet < betToMatch(g, id)) return true;
  return s.actedAt === null && someoneElseCanBet(g, id);
}

function pay(g, id, amount) {
  const p = byId(g, id);
  const s = g.hand.seats[id];
  const paid = Math.min(amount, p.stack);
  p.stack -= paid;
  s.bet += paid;
  s.total += paid;
  if (p.stack === 0) s.allIn = true;
  return paid;
}

export function startHand(game, blinds = game.config) {
  if (game.hand && game.hand.phase !== 'done') throw new Error('La mano anterior no ha terminado');
  if (alive(game).length < 2) throw new Error('Solo queda un jugador');
  const g = structuredClone(game);
  g.positions = nextPositions(g);
  g.handNo++;
  const seats = {};
  for (const p of alive(g)) seats[p.id] = { bet: 0, total: 0, folded: false, allIn: false, actedAt: null };
  g.hand = {
    phase: 'preflop', street: 'preflop', awaiting: null, toAct: null,
    sb: blinds.sb, bb: blinds.bb,
    currentBet: blinds.bb, minRaise: blinds.bb,
    seats, pots: null, result: null, returned: null, log: [],
  };
  const { sb, bb } = g.positions;
  if (seats[sb]) pay(g, sb, blinds.sb);
  pay(g, bb, blinds.bb);
  settle(g, bb);
  return g;
}

/** Busca a quién le toca; si nadie tiene que actuar, cierra la ronda. */
function settle(g, fromId) {
  if (liveIds(g).length === 1) return finishByFold(g);
  const next = after(g, fromId).find((p) => needsAction(g, p.id));
  if (next) g.hand.toAct = next.id;
  else closeStreet(g);
}

/** Devuelve la parte de una apuesta que nadie ha podido igualar. */
function returnUncalled(g) {
  const sorted = Object.entries(g.hand.seats).sort((a, b) => b[1].bet - a[1].bet);
  const [[id, top], [, second]] = sorted;
  const extra = top.bet - second.bet;
  if (extra <= 0) return;
  byId(g, id).stack += extra;
  top.bet -= extra;
  top.total -= extra;
  top.allIn = false;
  g.hand.returned = { id, amount: extra };
}

function closeStreet(g) {
  returnUncalled(g);
  const h = g.hand;
  h.toAct = null;
  if (h.phase === 'river') {
    h.phase = 'showdown';
    h.pots = computePots(h.seats);
  } else {
    h.awaiting = NEXT_STREET[h.phase];
  }
}

function finishByFold(g) {
  returnUncalled(g);
  const h = g.hand;
  h.toAct = null;
  h.awaiting = null;
  h.pots = computePots(h.seats);
  const winner = liveIds(g)[0];
  settlePots(g, h.pots.map(() => [winner]), 'fold');
}

/** Botes principal y laterales a partir de lo que ha puesto cada uno. */
export function computePots(seats) {
  const entries = Object.entries(seats);
  const levels = [...new Set(entries.filter(([, s]) => !s.folded && s.total > 0).map(([, s]) => s.total))]
    .sort((a, b) => a - b);
  const pots = [];
  let previous = 0;
  for (const level of levels) {
    const amount = entries.reduce((sum, [, s]) => sum + Math.max(0, Math.min(s.total, level) - previous), 0);
    const eligible = entries.filter(([, s]) => !s.folded && s.total >= level).map(([id]) => id);
    pots.push({ amount, eligible });
    previous = level;
  }
  // Fichas de retirados por encima del último nivel: al último bote.
  const rest = entries.reduce((sum, [, s]) => sum + Math.max(0, s.total - previous), 0);
  if (rest && pots.length) pots[pots.length - 1].amount += rest;
  return pots;
}

export const potTotal = (g) =>
  g.hand ? Object.values(g.hand.seats).reduce((sum, s) => sum + s.total, 0) : 0;

/** Lo que puede hacer quien tiene el turno. */
export function legalActions(g) {
  const h = g.hand;
  if (!h || !h.toAct) return null;
  const id = h.toAct;
  const s = h.seats[id];
  const { stack } = byId(g, id);
  const toCall = Math.max(0, betToMatch(g, id) - s.bet);
  // Un all-in que no llega a subida completa no reabre la apuesta a quien ya habló.
  const reopened = s.actedAt === null || h.currentBet - s.actedAt >= h.minRaise;
  const maxTo = s.bet + stack;
  const canRaise = reopened && someoneElseCanBet(g, id) && maxTo > h.currentBet;
  const fullMin = h.currentBet === 0 ? h.bb : h.currentBet + h.minRaise;
  return {
    id,
    stack,
    bet: s.bet,
    toCall,
    callAmount: Math.min(toCall, stack),
    canCheck: toCall === 0,
    canRaise,
    canAllIn: canRaise || (toCall > 0 && stack <= toCall),
    isBet: h.currentBet === 0,
    minTo: Math.min(fullMin, maxTo),
    maxTo,
  };
}

/** action: { type: 'fold'|'check'|'call'|'raise'|'allin', to? } (`to` = apuesta total de la ronda). */
export function act(game, { type, to }) {
  const legal = legalActions(game);
  if (!legal) throw new Error('No es el turno de nadie');
  const g = structuredClone(game);
  const h = g.hand;
  const s = h.seats[legal.id];

  let kind = type;
  let target = to;
  if (kind === 'allin') {
    if (!legal.canAllIn) throw new Error('Ahora no puedes ir all-in');
    if (legal.canRaise) { kind = 'raise'; target = legal.maxTo; } else kind = 'call';
  }

  let amount = 0;
  if (kind === 'fold') {
    s.folded = true;
  } else if (kind === 'check') {
    if (!legal.canCheck) throw new Error('No puedes pasar: hay una apuesta que igualar');
  } else if (kind === 'call') {
    if (legal.toCall <= 0) throw new Error('No hay nada que igualar');
    amount = pay(g, legal.id, legal.callAmount);
  } else if (kind === 'raise') {
    if (!legal.canRaise) throw new Error('Ahora no puedes subir');
    if (!Number.isInteger(target) || target < legal.minTo || target > legal.maxTo) {
      throw new Error(`La apuesta tiene que estar entre ${legal.minTo} y ${legal.maxTo}`);
    }
    const increase = target - h.currentBet;
    if (increase >= (h.currentBet === 0 ? h.bb : h.minRaise)) h.minRaise = increase;
    amount = pay(g, legal.id, target - s.bet);
    h.currentBet = target;
  } else {
    throw new Error(`Acción desconocida: ${type}`);
  }

  s.actedAt = h.currentBet;
  h.returned = null;
  h.log.push({ id: legal.id, type: s.allIn && amount ? 'allin' : kind, amount, phase: h.phase });
  settle(g, legal.id);
  return g;
}

/** Se llama cuando ya están en la mesa las cartas del flop, turn o river. */
export function dealNext(game) {
  if (!game.hand?.awaiting) throw new Error('Ahora no toca repartir');
  const g = structuredClone(game);
  const h = g.hand;
  h.phase = h.awaiting;
  h.street = h.awaiting;
  h.awaiting = null;
  h.returned = null;
  h.currentBet = 0;
  h.minRaise = h.bb;
  for (const s of Object.values(h.seats)) {
    s.bet = 0;
    s.actedAt = null;
  }
  settle(g, g.positions.button);
  return g;
}

/** Parte un bote en múltiplos de la ficha; las sobrantes, de una en una por orden. */
export function splitPot(amount, ways, unit = 1) {
  const base = Math.floor(amount / (ways * unit)) * unit;
  const shares = Array(ways).fill(base);
  let rest = amount - base * ways;
  for (let i = 0; rest > 0; i = (i + 1) % ways) {
    const piece = Math.min(unit, rest);
    shares[i] += piece;
    rest -= piece;
  }
  return shares;
}

function settlePots(g, winnersByPot, reason, handName = null) {
  const h = g.hand;
  const order = after(g, g.positions.button).map((p) => p.id);
  const totals = {};
  const pots = h.pots.map((pot, i) => {
    const chosen = winnersByPot[i] || [];
    if (!chosen.length || chosen.some((id) => !pot.eligible.includes(id))) {
      throw new Error('Elige ganador entre quienes optan a cada bote');
    }
    const winners = order.filter((id) => chosen.includes(id));
    const shares = splitPot(pot.amount, winners.length, g.config.chip);
    winners.forEach((id, k) => {
      byId(g, id).stack += shares[k];
      totals[id] = (totals[id] || 0) + shares[k];
    });
    return { amount: pot.amount, winners, shares };
  });
  const eliminated = Object.keys(h.seats).filter((id) => byId(g, id).stack === 0);
  for (const id of eliminated) byId(g, id).out = true;
  h.phase = 'done';
  h.result = { pots, totals, reason, eliminated, handName };
  (g.history ??= []).push({ hand: g.handNo, totals, reason, handName, stacks: stacksOf(g) });
}

/** winnersByPot: una lista de ids ganadores por cada bote de `hand.pots`. */
export function award(game, winnersByPot, handName = null) {
  if (game.hand?.phase !== 'showdown') throw new Error('Todavía no se pueden enseñar las cartas');
  const g = structuredClone(game);
  settlePots(g, winnersByPot, 'showdown', handName);
  return g;
}

/** Sacar de la mesa a alguien entre mano y mano. */
export function removePlayer(game, id) {
  if (game.hand && game.hand.phase !== 'done') throw new Error('Termina la mano antes de sacar a nadie');
  if (alive(game).length <= 2) throw new Error('Tienen que quedar al menos dos jugadores');
  const g = structuredClone(game);
  byId(g, id).out = true;
  return g;
}

const stacksOf = (g) => Object.fromEntries(g.players.map((p) => [p.id, p.stack]));

const assertBetweenHands = (g) => {
  if (g.hand && g.hand.phase !== 'done') throw new Error('Solo se puede entre mano y mano');
};

/** Vuelve a la mesa: si no le quedan fichas recompra; si se levantó, conserva las suyas. */
export function comeBack(game, id) {
  assertBetweenHands(game);
  const g = structuredClone(game);
  const p = byId(g, id);
  if (!p.out) throw new Error(`${p.name} ya está en la mesa`);
  p.out = false;
  if (p.stack === 0) {
    p.stack = g.config.stack;
    p.rebuys = (p.rebuys || 0) + 1;
    (g.history ??= []).push({ hand: g.handNo, rebuy: id, amount: g.config.stack, stacks: stacksOf(g) });
  }
  return g;
}

/** Nuevo orden de asiento. El botón pasa a quien quede detrás de quien lo tenía. */
export function reorder(game, ids) {
  assertBetweenHands(game);
  if (ids.length !== game.players.length || new Set(ids).size !== ids.length || !ids.every((id) => byId(game, id))) {
    throw new Error('El orden tiene que incluir a todos una vez');
  }
  const g = structuredClone(game);
  g.players = ids.map((id) => byId(g, id));
  if (g.positions) {
    g.firstButton = nextAlive(g, g.positions.button);
    g.positions = null;
    g.hand = null;
  }
  return g;
}

export const winnerOfGame = (g) => (alive(g).length === 1 ? alive(g)[0] : null);
