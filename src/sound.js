// Sounds, computed on the fly: no audio files to load.
//
// Version 1 was too loud and hard, version 3 was too quiet to hear, and version 4 was a rough click.
// A click is what the ear makes of a sudden start, of noise, and of pitches that do not fit together.
// So version 5 has a soft start, almost no noise, and a tone that fades away like a real bar of wood.

/**
 * The sounds of a move. A struck body rings in several pitches ("modes") at once, and the high ones
 * fade first. modes: [pitch relative to the lowest, strength, time to fade in ms].
 */
export const TONES = {
  wood: { label: 'Wood', hz: 494, attack: 6, gain: 0.34, modes: [[1, 1, 58], [2.0, 0.14, 28], [3.0, 0.04, 16]], air: 0.05 },
  marimba: { label: 'Marimba', hz: 523, attack: 5, gain: 0.24, modes: [[1, 1, 105], [4, 0.07, 34]], air: 0 },
  felt: { label: 'Felt', hz: 370, attack: 10, gain: 0.42, modes: [[1, 1, 50], [2, 0.32, 36]], air: 0.14 },
};
// All pitches lie above 350 Hz where possible, because the speaker of a phone gives little below that.
const CAPTURE = [[0, 1, 0.8], [75, 0.75, 1]];    // two touches: [delay in ms, pitch, strength]. 0.75 = a fourth lower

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

let tone = TONES.wood;
export function setTone(name) { tone = TONES[name] ?? TONES.wood; }

/** One soft stroke of a sound from TONES. */
function strike(at, { hz, attack, gain, modes, air }, pitch = 1, power = 1) {
  for (const [ratio, share, fade] of modes) {
    const o = ctx.createOscillator(), g = ctx.createGain(), top = at + attack / 1000, end = top + (fade / 1000) * 3;
    o.frequency.value = hz * pitch * ratio;
    // A straight rise and an exponential fall, which is how a struck body fades.
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(gain * power * share, top); g.gain.setTargetAtTime(0, top, fade / 1000 / 2.2);
    o.connect(g).connect(out); o.start(at); o.stop(end);
  }
  if (!air) return;
  // A breath of dull noise under the tone: the felt that touches the board.
  const len = 0.07, n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), b = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * len), ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  n.buffer = b; f.type = 'lowpass'; f.frequency.value = 700;
  g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(gain * power * air, at + attack / 1000); g.gain.setTargetAtTime(0, at + attack / 1000, 0.016);
  n.connect(f).connect(g).connect(out); n.start(at);
}

export function play(name) {
  if (!volume || !ctx) return;
  // The first touch may still be starting the sound: wait for it, or the first move is silent.
  if (ctx.state !== 'running') { wake()?.then(() => { if (ctx.state === 'running') play(name); }, () => {}); return; }
  const t = ctx.currentTime + 0.01, bell = TONES.marimba;
  if (name === 'move') strike(t, tone);
  if (name === 'capture') for (const [ms, pitch, power] of CAPTURE) strike(t + ms / 1000, tone, pitch, power);
  // The clock and the end of the game always use the marimba, so that they differ from a move.
  if (name === 'low') { strike(t, bell, 1.5, 0.8); strike(t + 0.14, bell, 1.5, 0.8); }
  if (name === 'flag') [1.5, 1.25, 1].forEach((p, i) => strike(t + i * 0.16, bell, p, 1));
  if (name === 'end') [1, 1.25, 1.5].forEach((p, i) => strike(t + i * 0.12, bell, p, 0.8));
}
