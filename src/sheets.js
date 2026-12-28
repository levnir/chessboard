// Close a menu with a drag downward, or with a tap beside it. The X stays too.

const CLOSE_PX = 90;              // a drag of this length closes the menu...
const CLOSE_SPEED = 0.55;         // ...and so does a quick flick, in px per ms
const START_PX = 6;               // less than this is a tap
const OUT_MS = 200;

const still = matchMedia('(prefers-reduced-motion: reduce)');

export function makeSheet(dialog) {
  let from = null;                // { x, y, t, dragging, speed }

  // A drag inside a list that is scrolled down must scroll the list back up first.
  const atTop = (el) => { for (let e = el; e; e = e.parentElement) { if (e.scrollTop > 0) return false; if (e === dialog) return true; } return true; };
  const begin = (x, y, target) => { from = target.closest('input[type=range]') || !atTop(target) ? null : { x, y, lastY: y, t: performance.now(), speed: 0, dragging: false }; };
  /** Returns true while the menu follows the finger. */
  function move(x, y) {
    if (!from) return false;
    const dx = x - from.x, dy = y - from.y, now = performance.now();
    if (!from.dragging) {
      if (Math.hypot(dx, dy) < START_PX) return false;
      if (dy <= Math.abs(dx)) { from = null; return false; }      // up or sideways: that is a scroll
      from.dragging = true; dialog.style.transition = 'none';
    }
    from.speed = (y - from.lastY) / Math.max(1, now - from.t); from.lastY = y; from.t = now;
    dialog.style.translate = `0 ${Math.max(0, dy)}px`;
    return true;
  }
  /** Returns true if there was a drag, so that the caller can stop the click that would follow. */
  function end(y) {
    const f = from; from = null;
    if (!f?.dragging) return false;
    // A finger that rests before it lifts has no speed any more.
    const quick = f.speed > CLOSE_SPEED && performance.now() - f.t < 80;
    if (y - f.y > CLOSE_PX || quick) leave(); else settle();
    return true;
  }
  const settle = () => { dialog.style.transition = `translate ${OUT_MS}ms ease-out`; dialog.style.translate = '0 0'; };
  function leave() {
    if (still.matches) return dialog.close();
    dialog.style.transition = `translate ${OUT_MS}ms ease-in`; dialog.style.translate = `0 ${innerHeight - dialog.getBoundingClientRect().top + 40}px`;
    setTimeout(() => dialog.close(), OUT_MS);
  }
  dialog.addEventListener('close', () => { from = null; dialog.style.translate = dialog.style.transition = ''; });

  // Touch events and not pointer events: only these can stop the browser's own scroll, and only
  // before that scroll begins. `passive: false` is what permits it.
  dialog.addEventListener('touchstart', (e) => { if (e.touches.length === 1) begin(e.touches[0].clientX, e.touches[0].clientY, e.target); else if (from?.dragging) { settle(); from = null; } }, { passive: true });
  dialog.addEventListener('touchmove', (e) => { if (e.touches.length === 1 && move(e.touches[0].clientX, e.touches[0].clientY)) e.preventDefault(); }, { passive: false });
  dialog.addEventListener('touchend', (e) => { if (end(e.changedTouches[0].clientY)) e.preventDefault(); });
  dialog.addEventListener('touchcancel', () => { if (from?.dragging) settle(); from = null; });

  // With a mouse, only the title bar drags. Elsewhere a mouse drag selects text.
  const bar = dialog.querySelector('header');
  bar?.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse' || e.button || e.target.closest('button')) return; begin(e.clientX, e.clientY, e.target); bar.setPointerCapture(e.pointerId); });
  bar?.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') move(e.clientX, e.clientY); });
  bar?.addEventListener('pointerup', (e) => { if (e.pointerType === 'mouse') end(e.clientY); });

  // A tap beside the menu. The dark area belongs to the dialog element, so compare with its box.
  dialog.addEventListener('click', (e) => {
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) leave();
  });
}
