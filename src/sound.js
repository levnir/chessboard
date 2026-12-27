// Sounds, computed on the fly: no audio files to load.

let ctx = null;
export let muted = false;
export const setMuted = (v) => { muted = v; };

// A browser starts sound only after a touch, so the page calls this at each touch.
export function wake() { try { ctx ??= new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); } catch { /* no sound */ } }

/** A felted wooden foot on a board: a short low tone and a click of filtered noise. */
function knock(at, power = 1, pitch = 1) {
  const o = ctx.createOscillator(), g = ctx.createGain(), n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), ng = ctx.createGain();
  o.frequency.setValueAtTime(210 * pitch, at); o.frequency.exponentialRampToValueAtTime(95 * pitch, at + 0.07);
  g.gain.setValueAtTime(0.34 * power, at); g.gain.exponentialRampToValueAtTime(0.001, at + 0.11);
  const b = ctx.createBuffer(1, ctx.sampleRate * 0.04, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3;
  n.buffer = b; f.type = 'bandpass'; f.frequency.value = 1900 * pitch; f.Q.value = 0.9; ng.gain.value = 0.34 * power;
  o.connect(g).connect(ctx.destination); n.connect(f).connect(ng).connect(ctx.destination);
  o.start(at); o.stop(at + 0.12); n.start(at);
}
function beep(at, hz, len) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'triangle'; o.frequency.value = hz;
  g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.25, at + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  o.connect(g).connect(ctx.destination); o.start(at); o.stop(at + len + 0.02);
}
export function play(name) {
  if (muted || !ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime + 0.01;
  if (name === 'move') knock(t);
  if (name === 'capture') { knock(t, 0.8, 1.35); knock(t + 0.07, 1.1, 0.9); }
  if (name === 'low') beep(t, 880, 0.12);
  if (name === 'flag') [0, 0.22, 0.44].forEach((d) => beep(t + d, 660, 0.18));
  if (name === 'end') { knock(t, 1.1, 0.7); beep(t + 0.12, 392, 0.35); beep(t + 0.3, 523, 0.5); }
}
