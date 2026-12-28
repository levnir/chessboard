// The menus as sheets that a finger moves.
//
// One rule for all of them: the grip and the title move the menu, the content scrolls. If the
// content is already at its top, a pull down moves the menu too, because nothing is left to scroll.
//
// A menu can also have a height that the player sets (`tall`). It then stays where the finger
// leaves it. A pull below its least height closes it.

const CLOSE_PX = 90;              // a drag of this length closes a menu that has no height of its own...
const CLOSE_BELOW_PX = 50;        // ...and one that has, when it is this far below its least height
const FLICK = 0.55;               // px per ms: faster than this is a flick, down to close, up to open fully
const START_PX = 6;               // less than this is a tap
const OUT_MS = 200;

const still = matchMedia('(prefers-reduced-motion: reduce)');

/**
 * tall: { on() -> is the height free now?, min, max() -> px, moved() -> called while the menu moves,
 *         set(px) -> called with the new height when the finger leaves }
 */
export function makeSheet(dialog, tall) {
  let from = null;                // { x, y, lastY, t, speed, height, bar, dragging }
  let down = 0;                   // how far the menu is pushed below its place

  // A drag inside a list that is scrolled down must scroll the list back up first.
  const atTop = (el) => { for (let e = el; e; e = e.parentElement) { if (e.scrollTop > 0) return false; if (e === dialog) return true; } return true; };
  const free = () => Boolean(tall?.on());
  const shift = (px) => { down = px; dialog.style.translate = px ? `0 ${px}px` : ''; };

  // `time` is the moment of the touch itself. The moment at which this code runs is later when the
  // device is busy with the board, and a flick then looks like a slow drag.
  function begin(x, y, target, time) {
    const bar = Boolean(target.closest('header'));
    from = target.closest('input[type=range]') || (!bar && !atTop(target)) ? null
      : { x, y, lastY: y, t: time, speed: 0, height: dialog.offsetHeight, bar, dragging: false };
  }
  /** Returns true while the menu follows the finger. */
  function move(x, y, time) {
    if (!from) return false;
    const dx = x - from.x, dy = y - from.y;
    if (!from.dragging) {
      if (Math.hypot(dx, dy) < START_PX) return false;
      const wanted = Math.abs(dy) > Math.abs(dx) && (dy > 0 || (from.bar && free()));
      if (!wanted) { from = null; return false; }                 // sideways, or a scroll of the content
      from.dragging = true; dialog.style.transition = 'none';
    }
    from.speed = (y - from.lastY) / Math.max(1, time - from.t); from.lastY = y; from.t = time;
    if (free()) {
      const h = Math.min(tall.max(), from.height - dy);
      dialog.style.height = `${Math.max(tall.min, h)}px`; shift(Math.max(0, tall.min - h));
      tall.moved();
    } else shift(Math.max(0, dy));
    return true;
  }
  /** Returns true if there was a drag, so that the caller can stop the click that would follow. */
  function end(time) {
    const f = from; from = null;
    if (!f?.dragging) return false;
    // A finger that rests before it lifts has no speed any more.
    const speed = time - f.t < 80 ? f.speed : 0;
    if (speed > FLICK || down > (free() ? CLOSE_BELOW_PX : CLOSE_PX)) leave();
    else if (free()) { settle(); const h = speed < -FLICK ? tall.max() : dialog.offsetHeight; dialog.style.height = `${h}px`; tall.set(h); }
    else settle();
    return true;
  }
  const settle = () => { dialog.style.transition = still.matches ? 'none' : `translate ${OUT_MS}ms ease-out, height ${OUT_MS}ms ease-out`; dialog.style.translate = '0 0'; down = 0; };
  function leave() {
    if (still.matches) return dialog.close();
    dialog.style.transition = `translate ${OUT_MS}ms ease-in`; dialog.style.translate = `0 ${innerHeight - dialog.getBoundingClientRect().top + down + 40}px`;
    setTimeout(() => dialog.close(), OUT_MS);
  }
  dialog.addEventListener('close', () => { from = null; down = 0; dialog.style.translate = dialog.style.transition = ''; });

  // Touch events and not pointer events: only these can stop the browser's own scroll, and only
  // before that scroll begins. `passive: false` is what permits it.
  dialog.addEventListener('touchstart', (e) => { if (e.touches.length === 1) begin(e.touches[0].clientX, e.touches[0].clientY, e.target, e.timeStamp); else if (from?.dragging) { settle(); from = null; } }, { passive: true });
  dialog.addEventListener('touchmove', (e) => { if (e.touches.length === 1 && move(e.touches[0].clientX, e.touches[0].clientY, e.timeStamp)) e.preventDefault(); }, { passive: false });
  dialog.addEventListener('touchend', (e) => { if (end(e.timeStamp)) e.preventDefault(); });
  dialog.addEventListener('touchcancel', () => { if (from?.dragging) settle(); from = null; });

  // With a mouse, only the title bar drags. Elsewhere a mouse drag selects text.
  const bar = dialog.querySelector('header');
  bar?.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse' || e.button || e.target.closest('button')) return; begin(e.clientX, e.clientY, e.target, e.timeStamp); bar.setPointerCapture(e.pointerId); });
  bar?.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') move(e.clientX, e.clientY, e.timeStamp); });
  bar?.addEventListener('pointerup', (e) => { if (e.pointerType === 'mouse') end(e.timeStamp); });

  // A tap beside the menu. The dark area belongs to the dialog element, so compare with its box.
  dialog.addEventListener('click', (e) => {
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) leave();
  });
  return { pushedDown: () => down };
}
