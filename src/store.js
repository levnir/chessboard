// Everything the page remembers, in one localStorage entry of this browser.

const KEY = 'chessboard.v1';     // a new number means a new format; then convert the old one here
const MAX_GAMES = 1000;           // about 1.5 kB each; a browser gives a page about 5 MB

const FRESH = {
  names: { w: '', b: '' },
  people: [],                                   // names typed before, for the suggestions
  time: { base: 600, inc: 0 },                  // seconds. base 0 = no clock
  view: { seat: 'side', menu: 0.46, tilt: 60, set: 'wood', hints: true, volume: 100, voice: 'light', awake: true, evenSilent: false },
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

// ---------------------------------------------------------------- the backup file

const APP = 'chessboard', FORMAT = 1, RESULTS = ['1-0', '0-1', '1/2-1/2'];

/** The text of a backup file. The game on the board stays out: it belongs to this device. */
export function toBackup({ names, people, time, view, games }) {
  return JSON.stringify({ app: APP, format: FORMAT, saved: new Date().toISOString(), names, people, time, view, games }, null, 1);
}

/** Add the games of a backup file to the store. Nothing here gets lost or doubled. */
export function addBackup(store, text) {
  let b; try { b = JSON.parse(text); } catch { throw new Error('This file is not a backup.'); }
  if (b?.app !== APP || !Array.isArray(b.games)) throw new Error('This file is not a backup of this app.');
  if (b.format > FORMAT) throw new Error('This backup comes from a newer version of the app.');
  const id = (g) => `${g.at}|${g.w}|${g.b}`, known = new Set(store.games.map(id)), str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
  let added = 0, same = 0, bad = 0;
  for (const g of b.games) {
    // The file can come from anywhere, so take only the fields that the app knows, and check each.
    if (!g || !RESULTS.includes(g.result) || !Number.isFinite(g.at) || typeof g.pgn !== 'string') { bad++; continue; }
    const clean = { w: str(g.w, 40) || 'White', b: str(g.b, 40) || 'Black', result: g.result, reason: str(g.reason, 120), moves: Math.max(0, g.moves | 0), at: g.at,
      time: { base: Math.max(0, +g.time?.base || 0), inc: Math.max(0, +g.time?.inc || 0) }, pgn: g.pgn.slice(0, 40000) };
    if (known.has(id(clean))) { same++; continue; }
    known.add(id(clean)); store.games.push(clean); added++;
  }
  store.games.sort((x, y) => y.at - x.at);
  for (const p of Array.isArray(b.people) ? b.people : []) if (typeof p === 'string' && p && !store.people.includes(p)) store.people.push(p.slice(0, 40));
  return { added, same, bad };
}
