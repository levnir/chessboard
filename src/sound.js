// Sounds, computed when the page starts: no audio files to load.
//
// Pure tones sound like a computer, however soft they are. A real piece on a real board does not
// make a tone. So this file imitates what happens there:
//   1. The foot, with its felt, presses the board for about a millisecond.
//   2. The board answers in some forty pitches that do not fit together. The high ones die first.
//   3. The piece rocks, and touches the board a second time, much more softly.
//   4. The room gives a few weak echoes.
// No two touches are equal, so there are several of each kind, and the page never repeats one at once.

// ---------------------------------------------------------------- tunable values

const VARIANTS = 6;
const LENGTH_S = 0.26;
const BOARD = { low: 270, high: 5600, modes: 52, loss: 0.034 };   // Hz; `loss` = how fast wood swallows a vibration
const PIECE = { low: 1300, high: 5200, modes: 9, loss: 0.022 };   // the small body of the piece itself
const PRESS_MS = [0.34, 0.52];                                    // short = hard click, long = dull thud
const LEVEL = 0.62;                                               // highest value of a sound at full volume

const RATE = 44100;

let ctx = null, out = null, volume = 0.6;
const waves = { board: [], wood: [] }, touches = { board: [], wood: [] }, lastUsed = {};

/** 0 (silent) to 1. */
export function setVolume(v) { volume = v; if (out) out.gain.value = v * v; }   // the ear hears the square as even steps

/** iPhone and iPad only: play although the phone is in silent mode. Other browsers have no such control. */
export const hasSilentMode = () => Boolean(navigator.audioSession);
export function playInSilentMode(on) { try { if (navigator.audioSession) navigator.audioSession.type = on ? 'playback' : 'ambient'; } catch { /* keep the default */ } }

// A browser starts sound only after a touch, so the page calls this at each touch. After a phone
// call or a change of app, iOS leaves the state "interrupted", so ask for "running" and nothing else.
export function wake() {
  try {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      out = ctx.createGain(); out.connect(ctx.destination); setVolume(volume);
      while (prepare());                        // normally all of them are ready by now
      for (const kind in waves) touches[kind] = waves[kind].map((y) => { const b = ctx.createBuffer(1, y.length, RATE); b.getChannelData(0).set(y); return b; });
    }
    return ctx.state === 'running' ? null : ctx.resume();
  } catch { return null; }
}

// ---------------------------------------------------------------- the model

/** Random numbers that are the same on each device, so that a sound that I tested is the sound that you hear. */
function dice(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** The answer of a wooden body to one very short blow, added to `y` from sample `from` on. */
function ring(y, from, body, power, rnd) {
  for (let k = 0; k < body.modes; k++) {
    // A flat board has about as many pitches in each range of 100 Hz. Spread them unevenly, as the
    // grain of real wood does, and a little denser at the low end.
    const u = (k + 0.15 + 0.7 * rnd()) / body.modes, f = body.low + (body.high - body.low) * u ** 1.45;
    const fade = 1 / (Math.PI * f * body.loss * (0.8 + 0.5 * rnd())), place = Math.sin(Math.PI * (0.15 + 0.7 * rnd())) * (rnd() < 0.5 ? -1 : 1);
    // A board moves little air at low pitches, and the speaker of a phone gives little there too.
    // The second factor keeps the high pitches from ruling, or the sound would be a sharp click.
    const a = (power * place * (f / (f + 650))) / Math.sqrt(1 + (f / 2600) ** 2), w = (2 * Math.PI * f) / RATE, r = Math.exp(-1 / (fade * RATE));
    // A two-step recursion gives a fading sine without a call of Math.sin for each sample.
    let s0 = 0, s1 = a * r * Math.sin(w); const c = 2 * r * Math.cos(w), d = -r * r, end = Math.min(y.length, from + Math.ceil(fade * RATE * 7));
    for (let i = from; i < end; i++) { y[i] += s0; const s2 = c * s1 + d * s0; s0 = s1; s1 = s2; }
  }
}
/** Spread each blow over the time of the press. This removes the hard edge, exactly as felt does. */
function press(y, ms) {
  const n = Math.max(2, Math.round((ms / 1000) * RATE)), h = Array.from({ length: n }, (_, i) => Math.sin((Math.PI * (i + 0.5)) / n)), sum = h.reduce((a, b) => a + b), z = new Float32Array(y.length);
  for (let i = 0; i < y.length; i++) { let v = 0; for (let j = 0; j < n && j <= i; j++) v += h[j] * y[i - j]; z[i] = v / sum; }
  return z;
}
/** A few early echoes of a small furnished room. Without them a sound seems to sit inside the phone. */
function room(y, rnd) {
  const z = Float32Array.from(y);
  for (let k = 0; k < 14; k++) {
    const t = 0.004 + 0.052 * ((k + rnd()) / 14), g = 0.20 * Math.exp(-t / 0.021) * (rnd() < 0.5 ? -1 : 1), d = Math.round(t * RATE); let low = 0;
    for (let i = d; i < z.length; i++) { low += 0.35 * (y[i - d] - low); z[i] += g * low; }      // walls and curtains return dull echoes
  }
  return z;
}
function finish(y) {
  let top = 0; const tail = Math.round(0.03 * RATE);
  for (const v of y) top = Math.max(top, Math.abs(v));
  for (let i = 0; i < y.length; i++) y[i] *= (LEVEL / top) * Math.min(1, (y.length - i) / tail);
  return y;
}
const blank = () => new Float32Array(Math.ceil(LENGTH_S * RATE));
const between = ([a, b], rnd) => a + (b - a) * rnd();

/** A piece comes down on the board. */
function boardTouch(rnd) {
  const y = blank(), seed = rnd() * 1e9;
  // The second touch meets the same board at the same place, so it uses the same dice.
  const again = 0.017 + 0.016 * rnd();
  ring(y, 0, BOARD, 1, dice(seed)); ring(y, 0, PIECE, 0.30, dice(seed + 1));
  ring(y, Math.round(again * RATE), BOARD, 0.10 + 0.12 * rnd(), dice(seed));
  return finish(room(press(y, between(PRESS_MS, rnd)), rnd));
}
/** Two pieces touch each other, just before a capture: lighter, higher and shorter. */
function pieceOnPiece(rnd) {
  const y = blank(), seed = rnd() * 1e9;
  ring(y, 0, { low: 620, high: 4600, modes: 14, loss: 0.030 }, 1, dice(seed));
  ring(y, Math.round((0.009 + 0.008 * rnd()) * RATE), { low: 700, high: 4600, modes: 12, loss: 0.030 }, 0.25, dice(seed + 2));
  return finish(room(press(y, 0.45), rnd));
}
/** Compute one more sound. Returns false when all are ready. */
function prepare() {
  const kind = waves.board.length < VARIANTS ? 'board' : waves.wood.length < VARIANTS ? 'wood' : null;
  if (!kind) return false;
  waves[kind].push((kind === 'board' ? boardTouch : pieceOnPiece)(dice(1000 + waves[kind].length * 77)));
  return true;
}
// The twelve sounds take about a tenth of a second together. Compute them one by one after the page
// is on the screen, so that neither the start nor the first touch has to wait.
(function next() { setTimeout(() => prepare() && next(), 60); })();

// ---------------------------------------------------------------- play

function touch(kind, at, power = 1, speed = 1) {
  let i; do i = Math.floor(Math.random() * VARIANTS); while (i === lastUsed[kind]);
  lastUsed[kind] = i;
  const s = ctx.createBufferSource(), g = ctx.createGain();
  s.buffer = touches[kind][i]; s.playbackRate.value = speed * (0.97 + 0.06 * Math.random());
  g.gain.value = power * (0.85 + 0.15 * Math.random());
  s.connect(g).connect(out); s.start(at);
}
export function play(name) {
  if (!volume || !ctx) return;
  // The first touch may still be starting the sound: wait for it, or the first move is silent.
  if (ctx.state !== 'running') { wake()?.then(() => { if (ctx.state === 'running') play(name); }, () => {}); return; }
  const t = ctx.currentTime + 0.01;
  if (name === 'move') touch('board', t);
  if (name === 'capture') { touch('wood', t, 0.55); touch('board', t + 0.085, 1); }
  // Knuckles on a table: two for little time, three for no time, a slow pair at the end.
  if (name === 'low') [0, 0.15].forEach((d) => touch('board', t + d, 0.9, 1.35));
  if (name === 'flag') [0, 0.16, 0.32].forEach((d) => touch('board', t + d, 1.1, 1.2));
  if (name === 'end') [0, 0.24].forEach((d, i) => touch('board', t + d, 1, i ? 0.8 : 0.95));
}
