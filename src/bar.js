// A thin bar at the right edge shows that a part of a menu is hidden, how much, and where the player is.
//
// Why not the browser's own bar: an iPhone and an iPad show it only during a scroll, and a page cannot
// change that. Where the browser's bar is always there (it then takes room beside the content, as on
// most computers with a mouse), this one stays away. It only shows the place; it cannot be dragged.

const EDGE_PX = 4;                // free space above and below the bar
const LEAST_THUMB_PX = 24;        // the moving part stays visible in a very long list
const LEAST_HIDDEN_PX = 12;       // less than this is only the empty edge of a menu, and no bar is necessary

/**
 * scroller: the element that scrolls.  holder: the positioned element that the bar lies in; it must not scroll away.
 * content: optional, the element inside the scroller whose height changes.
 * top(), bottom(): px at both ends that do not scroll, for example a title that stays in its place.
 */
export function makeBar(scroller, { holder, content, top = () => 0, bottom = () => 0 }) {
  const track = document.createElement('div'), thumb = document.createElement('i');
  track.className = 'scroll-bar'; track.hidden = true; track.setAttribute('aria-hidden', 'true');
  track.append(thumb); holder.append(track);
  let way = 0;                    // px that the moving part can travel

  const place = () => {
    const hidden = scroller.scrollHeight - scroller.clientHeight;
    thumb.style.translate = `0 ${hidden > 0 ? way * Math.min(1, Math.max(0, scroller.scrollTop / hidden)) : 0}px`;
  };
  const measure = () => {
    track.hidden = true;          // or the old bar could count as content in the new measurement
    const more = scroller.clientHeight > 0 && scroller.scrollHeight - scroller.clientHeight >= LEAST_HIDDEN_PX && scroller.offsetWidth - scroller.clientWidth < 2;
    scroller.classList.toggle('more', more);                        // a list then leaves room for the bar
    if (!more) return;
    const t = top(), b = bottom(), seen = scroller.clientHeight - t - b, all = scroller.scrollHeight - t - b, room = seen - 2 * EDGE_PX;
    if (room < LEAST_THUMB_PX) return;                              // a menu that the player made very low
    const size = Math.max(LEAST_THUMB_PX, (room * seen) / all);
    way = room - size;
    track.style.top = `${t + EDGE_PX}px`; track.style.height = `${room}px`; thumb.style.height = `${size}px`;
    track.hidden = false; place();
  };

  scroller.addEventListener('scroll', place, { passive: true });
  const watch = new ResizeObserver(measure);
  watch.observe(scroller); if (content) watch.observe(content);
  // A list with a greatest height keeps its size when it gets more lines, so the observer above sees nothing.
  if (!content) new MutationObserver(measure).observe(scroller, { childList: true });
}

/** The bar for a whole menu. Its title (`header`) and its lower part (`.foot`) stay in their places. */
export function makeMenuBar(dialog) {
  const pin = document.createElement('div'), px = (part) => () => dialog.querySelector(part)?.offsetHeight ?? 0;
  pin.className = 'pin'; dialog.prepend(pin);
  makeBar(dialog, { holder: pin, content: dialog.querySelector('form'), top: px('header'), bottom: px('.foot') });
}
