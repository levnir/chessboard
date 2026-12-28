// The chess clock. It keeps the time only; it does not draw anything.

const TICK_MS = 100;

export class Clock {
  /** onTick() runs about 10 times a second while a side runs. onFlag(side) runs once at zero. onStop() runs each time a side stops. */
  constructor(onTick, onFlag, onStop) { Object.assign(this, { onTick, onFlag, onStop, left: { w: 0, b: 0 }, inc: 0, side: null, since: 0, timer: 0 }); }

  set(left, inc) { this.stop(); this.left = { ...left }; this.inc = inc; }

  /** Milliseconds left for one side, now. */
  read(side) { return Math.max(0, this.left[side] - (this.side === side ? Date.now() - this.since : 0)); }

  start(side) {
    this.stop();
    // Date.now() and not performance.now(): some phones halt the second one while the screen
    // is off, and a player could then think for free.
    this.side = side; this.since = Date.now();
    this.timer = setInterval(() => {
      if (this.read(this.side) <= 0) { const s = this.side; this.stop(); this.onFlag(s); } else this.onTick();
    }, TICK_MS);
  }
  stop() { if (this.side) { this.left[this.side] = this.read(this.side); this.onStop(); } this.side = null; clearInterval(this.timer); }

  /** The running side finished its move: add the increment and start the other side. */
  press() { const s = this.side; this.stop(); this.left[s] += this.inc; this.start(s === 'w' ? 'b' : 'w'); }
}

/** 754000 -> '12:34', 5400000 -> '1:30:00', 8300 -> '0:08.3' (tenths only below 20 seconds). */
export function clockText(ms) {
  const tenths = ms > 0 && ms < 20000, s = tenths ? Math.floor(ms / 1000) : Math.ceil(ms / 1000);
  const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, two = (n) => String(n).padStart(2, '0');
  return (h ? `${h}:${two(m)}` : m) + ':' + two(s % 60) + (tenths ? '.' + Math.floor((ms % 1000) / 100) : '');
}
