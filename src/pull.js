// A pull down on the upper card loads the app again, as it does on an ordinary page.
//
// The browser's own pull stays off for the whole page (`overscroll-behavior` in style.css): Black's
// pieces move down on the screen, and a move must not reload the page. So this pull starts only on
// the card. It must be long, and a label says what will happen. A finger that goes back up cancels it.

const START_PX = 16;              // less than this is a tap on the card
const RELOAD_PX = 120;            // from here on, letting go loads the app again
const LABEL_FOLLOWS = 0.35;       // the label moves less than the finger, so the hand does not cover it
const LABEL_LOWEST_PX = 48;

/**
 * cards: the two player cards. Only the one that is on top at that moment (class `top`) can be pulled.
 * label: the element that shows the text.  reload(): called once, when the finger lets go after a long pull.
 */
export function makePull(cards, label, reload) {
  let from = null;                // { x, y, pulling, far }
  let busy = false;
  const hide = () => { from = null; label.hidden = true; };

  for (const card of cards) {
    card.addEventListener('touchstart', (e) => {
      if (busy) return;
      if (from) hide();           // a second finger: this is no pull
      else if (e.touches.length === 1 && card.classList.contains('top')) from = { x: e.touches[0].clientX, y: e.touches[0].clientY, pulling: false, far: false };
    }, { passive: true });

    card.addEventListener('touchmove', (e) => {
      if (!from || busy) return;
      const dx = e.touches[0].clientX - from.x, dy = e.touches[0].clientY - from.y;
      if (!from.pulling) {
        if (Math.hypot(dx, dy) < START_PX) return;
        if (dy < Math.abs(dx)) { from = null; return; }              // sideways or up
        from.pulling = true;
      }
      e.preventDefault();
      from.far = dy >= RELOAD_PX;
      label.textContent = from.far ? 'Let go to reload' : 'Pull down to reload';
      label.style.translate = `-50% ${Math.min(LABEL_LOWEST_PX, Math.max(0, dy) * LABEL_FOLLOWS)}px`;
      label.hidden = false;
    }, { passive: false });

    card.addEventListener('touchend', (e) => {
      if (!from?.pulling || busy) { from = null; return; }
      e.preventDefault();         // no press on the name after a pull
      if (!from.far) return hide();
      busy = true; label.textContent = 'Loading the app again\u2026';
      reload();
    });
    card.addEventListener('touchcancel', () => { if (!busy) hide(); });
  }
}
