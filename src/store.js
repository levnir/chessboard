// Everything the page remembers, in one localStorage entry of this browser.

const KEY = 'chessboard.v1';     // a new number means a new format; then convert the old one here
const MAX_GAMES = 200;

const FRESH = {
  names: { w: '', b: '' },
  people: [],                                   // names typed before, for the suggestions
  time: { base: 600, inc: 0 },                  // seconds. base 0 = no clock
  view: { seat: 'face', tilt: 68, set: 'wood', hints: true, sound: true, awake: true },
  games: [],                                    // finished games, the newest first
  game: null,                                   // the game on the board
};

// localStorage can throw (private window, storage off). The page then works without a memory.
let works = true;
export function load(fallback) {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(KEY)); } catch { works = false; }
  const s = saved ?? fallback ?? {};
  return { ...structuredClone(FRESH), ...s, names: { ...FRESH.names, ...s.names }, view: { ...FRESH.view, ...s.view } };
}
export function save(store) {
  store.games.length = Math.min(store.games.length, MAX_GAMES);
  try { localStorage.setItem(KEY, JSON.stringify(store)); works = true; } catch { works = false; }
  return works;
}
export const remembers = () => works;
