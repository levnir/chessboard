// Sounds, computed on the fly: no audio files to load.
//
// Version 1 was too loud and hard. Version 3 was 29 dB quieter, and nearly all of its sound lay
// below 350 Hz, where the small speaker of a phone gives almost nothing: nobody could hear it.
// Version 4 lies between them. It stays short and has no hard click, but its pitch is higher.

const KNOCK_MS = 60;             // length of one touch of wood on wood
const KNOCK_HZ = [620, 430];     // the pitch falls a little, as in wood
const KNOCK_GAIN = 0.42;         // at full volume
const BEEP_GAIN = 0.22;

let ctx = null, out = null, volume = 0.6;

/** 0 (silent) to 1. */
export function setVolume(v) { volume = v; if (out) out.gain.value = v * v; }   // the ear hears the square as even steps

/** iPhone and iPad only: play although the phone is in silent mode. Other browsers have no such control. */
export const hasSilentMode = () => Boolean(navigator.audioSession);
export function playInSilentMode(on) { try { if (navigator.audioSession) navigator.audioSession.type = on ? 'playback' : 'ambient'; } catch { /* keep the default */ } }

// A browser starts sound only after a touch, so the page calls this at each touch. After a phone
// call or a change of app, iOS leaves the state "interrupted", so ask for "running" and nothing else.
export function wake() {
  try {
    if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); out = ctx.createGain(); out.connect(ctx.destination); setVolume(volume); }
    return ctx.state === 'running' ? null : ctx.resume();
  } catch { return null; }
}

/** A felted foot on a board: a short wooden tone with one overtone, and a breath of dull noise. */
function knock(at, power = 1, pitch = 1) {
  const len = KNOCK_MS / 1000;
  for (const [ratio, share, length] of [[1, 1, 1], [2.4, 0.3, 0.5]]) {
    const o = ctx.createOscillator(), g = ctx.createGain(), end = at + len * length;
    o.frequency.setValueAtTime(KNOCK_HZ[0] * pitch * ratio, at); o.frequency.exponentialRampToValueAtTime(KNOCK_HZ[1] * pitch * ratio, end);
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(KNOCK_GAIN * power * share, at + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, end);
    o.connect(g).connect(out); o.start(at); o.stop(end + 0.01);
  }
  const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), ng = ctx.createGain();
  const b = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.014), ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
  n.buffer = b; f.type = 'lowpass'; f.frequency.value = 1600 * pitch; ng.gain.value = KNOCK_GAIN * 0.35 * power;
  n.connect(f).connect(ng).connect(out); n.start(at);
}
function beep(at, hz, len) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'sine'; o.frequency.value = hz;
  g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(BEEP_GAIN, at + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  o.connect(g).connect(out); o.start(at); o.stop(at + len + 0.02);
}
export function play(name) {
  if (!volume || !ctx) return;
  // The first touch may still be starting the sound: wait for it, or the first move is silent.
  if (ctx.state !== 'running') { wake()?.then(() => { if (ctx.state === 'running') play(name); }, () => {}); return; }
  const t = ctx.currentTime + 0.01;
  if (name === 'move') knock(t);
  if (name === 'capture') { knock(t, 0.8, 1.25); knock(t + 0.045, 1, 0.95); }
  if (name === 'low') beep(t, 740, 0.10);
  if (name === 'flag') [0, 0.18].forEach((d) => beep(t + d, 587, 0.14));
  if (name === 'end') { beep(t, 440, 0.16); beep(t + 0.14, 587, 0.24); }
}
