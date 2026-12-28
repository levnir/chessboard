// Sounds, computed on the fly: no audio files to load.
// Version 2: a move takes 40 ms and not 110 ms, has no hard click, and follows a volume control.

const KNOCK_MS = 40;             // length of one touch of wood on wood
const KNOCK_GAIN = 0.16;         // at full volume
const BEEP_GAIN = 0.09;

let ctx = null, out = null, volume = 0.4;

/** 0 (silent) to 1. */
export function setVolume(v) { volume = v; if (out) out.gain.value = v * v; }   // the ear hears the square as even steps

// A browser starts sound only after a touch, so the page calls this at each touch.
export function wake() {
  try {
    if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); out = ctx.createGain(); out.connect(ctx.destination); setVolume(volume); }
    if (ctx.state === 'suspended') ctx.resume();
  } catch { /* no sound */ }
}

/** A felted foot on a board: a low tone that ends at once, and a breath of dull noise. */
function knock(at, power = 1, pitch = 1) {
  const len = KNOCK_MS / 1000, o = ctx.createOscillator(), g = ctx.createGain(), n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), ng = ctx.createGain();
  o.frequency.setValueAtTime(230 * pitch, at); o.frequency.exponentialRampToValueAtTime(130 * pitch, at + len);
  g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(KNOCK_GAIN * power, at + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  const b = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.016), ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
  n.buffer = b; f.type = 'lowpass'; f.frequency.value = 850 * pitch; ng.gain.value = KNOCK_GAIN * 0.7 * power;
  o.connect(g).connect(out); n.connect(f).connect(ng).connect(out);
  o.start(at); o.stop(at + len + 0.01); n.start(at);
}
function beep(at, hz, len) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'sine'; o.frequency.value = hz;
  g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(BEEP_GAIN, at + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  o.connect(g).connect(out); o.start(at); o.stop(at + len + 0.02);
}
export function play(name) {
  if (!volume || !ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime + 0.01;
  if (name === 'move') knock(t);
  if (name === 'capture') { knock(t, 0.8, 1.25); knock(t + 0.045, 1, 0.95); }
  if (name === 'low') beep(t, 740, 0.10);
  if (name === 'flag') [0, 0.18].forEach((d) => beep(t + d, 587, 0.14));
  if (name === 'end') { beep(t, 440, 0.16); beep(t + 0.14, 587, 0.24); }
}
