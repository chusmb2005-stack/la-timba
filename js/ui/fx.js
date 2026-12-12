// Sonidos (Web Audio), vibración, pantalla encendida y piezas que vuelan.
import { reduced, token } from './dom.js';

let audio = null;
let muted = false;

export const setMuted = (value) => { muted = value; };

// Los móviles solo dejan sonar tras un primer toque.
export function unlockAudio() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return;
  audio ??= new Ctx();
  if (audio.state === 'suspended') audio.resume();
}

function tone(freq, at, dur, gain = 0.12, type = 'sine') {
  const osc = audio.createOscillator();
  const vol = audio.createGain();
  const t = audio.currentTime + at;
  osc.type = type;
  osc.frequency.value = freq;
  vol.gain.setValueAtTime(0.0001, t);
  vol.gain.exponentialRampToValueAtTime(gain, t + 0.015);
  vol.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(vol).connect(audio.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

const SOUNDS = {
  turn: () => { tone(660, 0, 0.14, 0.09); tone(880, 0.1, 0.22, 0.09); },
  tick: () => tone(1040, 0, 0.07, 0.14, 'square'),
  timeout: () => { tone(330, 0, 0.25, 0.14, 'triangle'); tone(220, 0.22, 0.4, 0.14, 'triangle'); },
  warning: () => [0, 0.28, 0.56].forEach((d) => tone(587, d, 0.18, 0.12, 'triangle')),
  right: () => { tone(784, 0, 0.12, 0.09); tone(1175, 0.09, 0.2, 0.09); },
  wrong: () => tone(196, 0, 0.28, 0.12, 'triangle'),
  level: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.13, 0.3, 0.11)),
};

export function play(name) {
  if (muted || !audio || audio.state !== 'running') return;
  SOUNDS[name]();
}

export const vibrate = (pattern = 12) => navigator.vibrate?.(pattern);

let lock = null;
let wanted = false;
async function requestLock() {
  if (!wanted || lock || document.visibilityState !== 'visible' || !navigator.wakeLock) return;
  try {
    lock = await navigator.wakeLock.request('screen');
    lock.addEventListener('release', () => { lock = null; });
  } catch {
    lock = null; // batería baja u otra negativa del sistema
  }
}
export function keepAwake(on) {
  wanted = on;
  if (on) requestLock();
  else lock?.release();
}
document.addEventListener('visibilitychange', requestLock);

const center = (el) => {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
};

/** Mueve una copia de `html` desde un elemento hasta otro. */
export function fly(html, from, to, { delay = 0, duration, flip = false } = {}) {
  if (reduced() || !from || !to || document.visibilityState !== 'visible') return Promise.resolve();
  const a = center(from);
  const b = center(to);
  const el = document.createElement('div');
  el.className = 'volador';
  el.innerHTML = html;
  el.setAttribute('aria-hidden', 'true');
  document.body.append(el);
  const at = (p, extra = '') => `translate(${p.x}px, ${p.y}px) translate(-50%, -50%) ${extra}`;
  const anim = el.animate(
    [
      { transform: at(a, flip ? 'rotateY(180deg) scale(.7)' : 'scale(.9)'), opacity: 0 },
      { opacity: 1, offset: 0.15 },
      { transform: at(b, flip ? 'rotateY(0deg) scale(1)' : 'scale(1)'), opacity: 1 },
    ],
    {
      delay,
      duration: duration ?? (parseFloat(token('--dur-viaje')) || 420),
      easing: token('--curva-salida') || 'ease-out',
      fill: 'both',
    },
  );
  return anim.finished.catch(() => {}).then(() => el.remove());
}

/** Confeti ligero al acertar. */
export function confetti(target) {
  if (!target || reduced() || document.visibilityState !== 'visible') return;
  const { x, y } = center(target);
  const colors = ['#d4af37', '#f5efe0', '#5bc0eb', '#ff8fab', '#9bc53d'];
  for (let i = 0; i < 26; i++) {
    const piece = document.createElement('span');
    piece.className = 'volador confeti';
    piece.style.background = colors[i % colors.length];
    document.body.append(piece);
    const dx = (Math.random() - 0.5) * 240;
    const up = 60 + Math.random() * 110;
    piece.animate(
      [
        { transform: `translate(${x}px, ${y}px) rotate(0deg)`, opacity: 1 },
        { transform: `translate(${x + dx * 0.6}px, ${y - up}px) rotate(200deg)`, opacity: 1, offset: 0.4 },
        { transform: `translate(${x + dx}px, ${y + 80}px) rotate(520deg)`, opacity: 0 },
      ],
      { duration: 900 + Math.random() * 500, easing: 'cubic-bezier(.2,.6,.4,1)', fill: 'both' },
    ).finished.then(() => piece.remove(), () => piece.remove());
  }
}

/** Destello breve sobre quien gana el bote. */
export function sparkle(target) {
  if (!target || reduced() || document.visibilityState !== 'visible') return;
  const { x, y } = center(target);
  for (let i = 0; i < 10; i++) {
    const s = document.createElement('span');
    s.className = 'volador destello';
    document.body.append(s);
    const angle = (i / 10) * Math.PI * 2;
    s.animate(
      [
        { transform: `translate(${x}px, ${y}px) scale(1)`, opacity: 1 },
        { transform: `translate(${x + Math.cos(angle) * 52}px, ${y + Math.sin(angle) * 52}px) scale(.2)`, opacity: 0 },
      ],
      { duration: 700, easing: 'ease-out', fill: 'both' },
    ).finished.then(() => s.remove(), () => s.remove());
  }
}
