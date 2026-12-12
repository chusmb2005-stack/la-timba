// Guardado en localStorage con versión de esquema.
export const SCHEMA = 1;
export const KEY = 'latimba';
export const UNDO_LIMIT = 60;

export const emptyData = () => ({
  schema: SCHEMA,
  game: null,
  undo: [],
  clock: null,
  setup: null,
  muted: false,
  paused: false,
});

const validGame = (g) =>
  !!g && Array.isArray(g.players) && g.players.length >= 2 &&
  g.players.every((p) => typeof p.name === 'string' && Number.isFinite(p.stack)) &&
  !!g.config && Number.isFinite(g.config.bb);

export function load(storage) {
  try {
    const data = JSON.parse(storage.getItem(KEY));
    if (data?.schema !== SCHEMA) return emptyData();
    const out = { ...emptyData(), ...data };
    if (!validGame(out.game)) {
      out.game = null;
      out.undo = [];
    }
    return out;
  } catch {
    return emptyData();
  }
}

export function save(storage, data) {
  try {
    storage.setItem(KEY, JSON.stringify({ ...data, undo: data.undo.slice(-UNDO_LIMIT) }));
    return true;
  } catch {
    return false;
  }
}
