// Connects the parts: rules (chess.js), 3D view, clock, storage, sheets.

import { Chess } from '../vendor/chess.js';
import { createView } from './scene.js';
import { SETS } from './materials.js';
import { Clock, clockText } from './clock.js';
import * as memory from './store.js';
import * as sound from './sound.js';
import { makeSheet } from './sheets.js';
import { makePull } from './pull.js';
import { makeBar, makeMenuBar } from './bar.js';

// ---------------------------------------------------------------- constants

const VERSION = '2027-01-02 07:19:22 UTC';                    // date and time of the build, UTC
// Ten, so that they fill four rows of three on a phone together with "Custom" and "No clock".
const TIMES = [[60, 0], [120, 1], [180, 0], [180, 2], [300, 0], [300, 3], [600, 0], [600, 5], [900, 10], [1800, 20]];
const SEATS = [
  ['side', 'Side by side', 'The board stays as it is'],
  ['face', 'Face to face', 'The device lies between them'],
  ['pass', 'Pass the device', 'The board turns to the player to move'],
];
const SHORT_MS = 20000, TICK_FROM_S = 10;         // a red clock, and then a tick for each second
const ORDER_MS = 250;                             // how early to order a tick, see tickIn() in sound.js
const SAVE_EVERY_MS = 3000;                       // while a clock runs, so that a crash costs little time
const END_DELAY_MS = 900;                         // let the last move land before the result covers it
const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9 };
const COLOUR = { w: 'White', b: 'Black' };
const REPLAY_MS = 1300;                          // time for each move while a replay plays by itself
const CLEARLY = 0.08;                            // in squares: how much nearer an own piece must be than the goal of a move
const TOAST_MS = 2200, IMPORT_TOAST_MS = 5000;    // how long a message stays; the one after an import is longer to read
const NEW_VERSION_MS = 15000;                    // the longest wait for a new version before the app loads again
const LISTED = 100;                              // past games in the list; the player pages count all of them

const $ = (id) => document.getElementById(id);
const other = (s) => (s === 'w' ? 'b' : 'w');
const store = memory.load(window.claude?.hot?.data);
const chess = new Chess();                       // the game on the board
let replay = null;                               // a past game on the board: { g, chess, moves, i, timer }
const onBoard = () => replay?.chess ?? chess;

// ---------------------------------------------------------------- the game
// store.game: { moves: [{from, to, promotion}], times: [clock before each move], left: {w, b},
//               time: {base, inc}, begun, paused, over: null | {result, reason} }
// A game is set up first, and it begins when a player presses Start on the board (see refresh()). So nothing
// runs before the players are ready. That press also has a second use: an iPhone lets a page play sound
// only after a real tap, and a player who drags the pieces never taps.

const clock = new Clock(onTick, (s) => {
  // By the rules, no win on time against a player who has only the king left.
  const alone = chess.board().flat().filter((p) => p && p.color === other(s)).length === 1;
  sound.play('flag');
  alone ? finish('1/2-1/2', `${called(s)} has no time left, but ${called(other(s))} has only the king`, true) : finish(s === 'w' ? '0-1' : '1-0', `${called(s)} has no time left`, true);
}, () => { ticked = 0; sound.noTick(); });
const game = () => store.game;
const timed = () => game().time.base > 0;
const name = (s) => store.names[s].trim() || COLOUR[s];
// Unicode isolates: a Hebrew name inside an English line then cannot reorder the numbers beside it.
const iso = (t) => `\u2068${t}\u2069`, called = (s) => iso(name(s));

function newGame() {
  const { base, inc } = store.time, ms = base * 1000;
  store.game = { moves: [], times: [], left: { w: ms, b: ms }, time: { base, inc }, begun: false, paused: false, over: null };
  chess.reset(); clock.set(game().left, inc * 1000);
  selected = null; view.setMarks({ last: [], selected: null, targets: [], hover: null, check: null });
  show({ animate: true }); refresh(); lean();
}

function restore() {
  // A finished game is in the history already, so set up the next one.
  if (!game() || game().over) return newGame();
  chess.reset();
  try { game().moves.forEach((m) => chess.move(m)); } catch { store.game = null; return newGame(); }
  game().begun ??= game().moves.length > 0;      // a game from version 9 or earlier
  clock.set(game().left, game().time.inc * 1000);
  // The time does not run while the page is closed. The players start it again together.
  // Without a clock this holds too, because of the sound.
  if (game().begun) game().paused = true;
  show({ animate: false }); marks(); refresh(); lean(false);
}

function commit(from, to, promotion) {
  const g = game(), before = { w: clock.read('w'), b: clock.read('b') };
  const m = chess.move({ from, to, promotion });
  g.moves.push({ from, to, promotion: m.promotion }); g.times.push(before);
  selected = null;
  show({ moved: { from, to } }); marks();
  sound.play(m.captured ? 'capture' : 'move');
  if (chess.isGameOver()) {
    clock.stop();
    if (chess.isCheckmate()) finish(m.color === 'w' ? '1-0' : '0-1', 'Checkmate');
    else finish('1/2-1/2', chess.isStalemate() ? 'Stalemate' : chess.isInsufficientMaterial() ? 'Not enough pieces to checkmate' : chess.isThreefoldRepetition() ? 'The same position three times' : '50 moves without a capture or a pawn move');
  } else if (timed()) {
    clock.press();
    stayAwake();
  }
  refresh();
  if (!g.over) setTimeout(lean, 160);
}

function undo() {
  const g = game();
  if (!g.moves.length) return;
  if (g.over) { store.games.shift(); g.over = null; g.paused = timed(); }
  chess.undo(); g.moves.pop();
  clock.set(g.times.pop(), g.time.inc * 1000);
  if (timed() && !g.paused) clock.start(chess.turn());
  selected = null; show({}); marks(); refresh(); setTimeout(lean, 160);
}

/** `heard`: the bell of the clock has told the players already, so the end needs no second signal. */
function finish(result, reason, heard = false) {
  const g = game();
  clock.stop(); g.over = { result, reason }; g.paused = false;
  store.games.unshift({ w: name('w'), b: name('b'), result, reason, time: g.time, moves: Math.ceil(g.moves.length / 2), at: Date.now(), pgn: pgn() });
  selected = null; marks(); refresh();
  setTimeout(() => {
    if (game() !== g || !g.over) return;
    if (!heard) sound.play('end');
    $('h-end').textContent = result === '1/2-1/2' ? 'Draw' : `${called(result === '1-0' ? 'w' : 'b')} wins`;
    $('end-why').textContent = reason;
    $('end-tally').textContent = tallyText();
    if (!$('dlg-end').open) $('dlg-end').showModal();
  }, END_DELAY_MS);
}

/** Start, pause or continue. White's clock runs from the start on, as at a real board. */
function run(on) {
  const g = game();
  if (g.over || (!on && !g.begun)) return;
  if (on) g.begun = true;
  g.paused = !on; selected = null; marks();
  if (timed()) on ? (clock.start(chess.turn()), stayAwake()) : clock.stop();
  refresh(); keep();
}
const waits = () => !replay && !game().over && (!game().begun || game().paused);

/** Somebody touches a piece too early: show where to press, on Start or on Continue. */
function nudge() { $(game().begun ? 'do-pause' : 'ask-go').animate([{ scale: 1 }, { scale: 1.09 }, { scale: 1 }], { duration: 260, easing: 'ease-out' }); }

function pgn() {
  const d = new Date(), two = (n) => String(n).padStart(2, '0'), g = game();
  // A quote or a bracket inside a name would end the PGN line too early, and no program could read it.
  const tag = (t) => t.replace(/["\\]/g, "'").replace(/\[/g, '(').replace(/\]/g, ')');
  chess.setHeader('Event', 'Casual game'); chess.setHeader('Site', '?'); chess.setHeader('Round', '-');
  chess.setHeader('Date', `${d.getFullYear()}.${two(d.getMonth() + 1)}.${two(d.getDate())}`);
  chess.setHeader('White', tag(name('w'))); chess.setHeader('Black', tag(name('b')));
  chess.setHeader('Result', g.over?.result ?? '*');
  chess.setHeader('TimeControl', g.time.base ? `${g.time.base}+${g.time.inc}` : '-');
  return chess.pgn();
}

/** Points of the two current players against each other, whoever had White. */
function tally() {
  const k = (s) => s.trim().toLowerCase(), a = k(store.names.w), b = k(store.names.b);
  if (!a || !b || a === b) return null;
  const sum = { w: 0, b: 0, n: 0 };
  for (const g of store.games) {
    const same = k(g.w) === a && k(g.b) === b, flipped = k(g.w) === b && k(g.b) === a;
    if (!same && !flipped) continue;
    const white = g.result === '1-0' ? 1 : g.result === '0-1' ? 0 : 0.5;
    sum.w += same ? white : 1 - white; sum.b += same ? 1 - white : white; sum.n++;
  }
  return sum.n ? sum : null;
}
const half = (n) => (n % 1 ? (n > 1 ? Math.floor(n) : '') + '½' : String(n));
const tallyText = () => { const t = tally(); return t ? `${called('w')} ${half(t.w)} : ${half(t.b)} ${called('b')}` : ''; };

// ---------------------------------------------------------------- the board

let selected = null;
const view = createView($('board'), $('slot'), { pick, drop: (from, to) => attempt(from, to) });

/** `near`: the squares under the finger, the nearest first (see hit() in scene.js). */
function pick(near) {
  sound.wake();
  const g = game();
  if (g.over || replay) return null;
  if (waits()) { nudge(); return null; }
  const own = near.filter((n) => chess.get(n.square)?.color === chess.turn());
  if (selected) {
    const goals = targets(selected).map((m) => m.to), goal = near.find((n) => goals.includes(n.square));
    // Two pieces can overlap on the screen. Move only if the finger is not clearly on an own piece:
    // a wrong selection costs nothing, a wrong move costs the game.
    const rival = own.find((n) => n.square === selected || targets(n.square).length);
    if (goal && !(rival && rival.d + CLEARLY < goal.d)) { attempt(selected, goal.square); return null; }
  }
  const p = own.find((n) => targets(n.square).length) ?? own[0];
  selected = p && p.square !== selected ? p.square : null;
  marks();
  return p?.square ?? null;
}

const targets = (sq) => chess.moves({ square: sq, verbose: true });
function attempt(from, to) {
  const m = targets(from).find((x) => x.to === to);
  if (!m) { selected = null; marks(); return false; }
  if (!m.promotion) { commit(from, to); return true; }
  // The pawn waits on its old square until the player chooses.
  $('promo').replaceChildren(...[...'qrbn'].map((t) => {
    const b = document.createElement('button'), i = new Image(); b.type = 'button';
    i.src = thumbs[chess.turn() + t.toUpperCase()] ?? ''; i.alt = { q: 'Queen', r: 'Rook', b: 'Bishop', n: 'Knight' }[t];
    b.append(i); b.onclick = () => { $('dlg-promo').close(); commit(from, to, t); };
    return b;
  }));
  $('dlg-promo').showModal();
  return false;
}
function show(options) {
  const map = new Map();
  for (const p of onBoard().board().flat()) if (p) map.set(p.square, p.color + p.type);
  view.show(map, options);
}
function marks() {
  const chess = onBoard(), last = replay ? replay.moves[replay.i - 1] : game().moves.at(-1);
  view.setMarks({
    last: last ? [last.from, last.to] : [], selected, hover: null,
    targets: selected && store.view.hints ? targets(selected).map((m) => ({ to: m.to, capture: Boolean(m.captured) })) : [],
    check: chess.inCheck() ? chess.findPiece({ type: 'k', color: chess.turn() })[0] : null,
  });
}

/** Turn the view to the player who moves, as the "Where do the players sit?" setting says. */
function lean(animate = true) {
  // A replay has one spectator, so the board then stands still.
  const { tilt } = store.view, seat = replay ? 'side' : store.view.seat, black = chess.turn() === 'b' && !game().over;
  if (seat === 'face') view.look({ tilt: black ? 180 - tilt : tilt, yaw: 0 }, animate);
  else view.look({ tilt, yaw: seat === 'pass' && black ? 180 : 0 }, animate);
  const bottom = seat === 'pass' && black ? 'b' : 'w';
  for (const s of 'wb') $('player-' + s).classList.toggle('top', s !== bottom);
}

// ---------------------------------------------------------------- the page around the board

let thumbs = {};
let ticked = 0;                                  // the second whose tick is ordered already
function onTick() {
  const s = clock.side, ms = clock.read(s);
  drawTime(s, ms);
  // A tick when 10, 9, ... 1 seconds are left. It ends when the player moves, and the bell follows at zero.
  const next = Math.floor(ms / 1000), wait = ms - next * 1000;
  if (next >= 1 && next <= TICK_FROM_S && next !== ticked && wait < ORDER_MS) { ticked = next; sound.tickIn(wait, next); }
}
const shown = {};
function drawTime(s, ms) {
  // In a replay, the points of the game stand in the place of the time.
  const clocked = timed() || replay, points = replay && { '1-0': '10', '0-1': '01', '1/2-1/2': '½½' }[replay.g.result]['wb'.indexOf(s)];
  const el = $('player-' + s).querySelector('.time'), text = replay ? points : timed() ? clockText(ms) : 'No clock';
  $('player-' + s).classList.toggle('short', !replay && timed() && ms < SHORT_MS && !game().over);
  if (shown[s] === text) return;
  shown[s] = text;
  el.classList.toggle('none', !clocked);
  if (!clocked) { el.textContent = text; return; }
  // The width of the text sets the size of the digits, so keep the size steady: count at least 5 signs.
  el.style.setProperty('--len', Math.max(4.6, text.replace(/[:.]/g, '').length + text.replace(/[^:.]/g, '').length * 0.5));
  el.innerHTML = [...text].map((c) => `<i${/[\d½]/.test(c) ? '' : ' class="p"'}>${c}</i>`).join('');
}

function refresh() {
  const g = game(), t = replay ? null : tally(), all = replay ? replay.moves : chess.history({ verbose: true });
  const ply = replay ? replay.i : all.length, h = all.slice(0, ply), turn = onBoard().turn(), last = h.at(-1);
  document.body.classList.toggle('replaying', Boolean(replay));
  document.body.dataset.seat = replay ? 'side' : store.view.seat; document.body.dataset.turn = g.over || replay ? 'w' : turn;
  const taken = { w: [], b: [] };
  for (const m of h) if (m.captured) taken[m.color].push(m.captured);
  const sum = (s) => taken[s].reduce((n, p) => n + VALUE[p], 0) + h.reduce((n, m) => n + (m.color === s && m.promotion ? VALUE[m.promotion] - 1 : 0), 0);
  for (const s of 'wb') {
    const el = $('player-' + s), q = (c) => el.querySelector(c), lead = sum(s) - sum(other(s));
    el.classList.toggle('turn', replay ? last?.color === s : !g.over && g.begun && turn === s);
    q('.name').textContent = replay ? replay.g[s] : name(s); q('.score').textContent = t ? half(t[s]) : '';
    q('.who img').src = thumbs[s + 'K'] ?? '';
    q('.note').textContent = replay ? (last?.color === s ? `${Math.ceil(ply / 2)}. ${last.san}` : '') : g.over ? (g.over.result === '1/2-1/2' ? 'Draw' : (g.over.result === '1-0') === (s === 'w') ? 'Winner' : '')
      : turn !== s || !g.begun ? '' : g.paused ? 'Paused' : chess.inCheck() ? 'Check' : 'Your move';
    const order = 'qrbnp', row = q('.taken'); row.replaceChildren();
    taken[s].sort((a, b) => order.indexOf(a) - order.indexOf(b)).forEach((p) => { const i = new Image(); i.src = thumbs[other(s) + p.toUpperCase()] ?? ''; i.alt = p; row.append(i); });
    if (lead > 0) { const n = document.createElement('span'); n.textContent = '+' + lead; row.append(n); }
    drawTime(s, clock.read(s));
  }
  // Start lies on the board, where no piece stands before the first move. Continue does not, because the players
  // talk about the position in a pause. A game without a clock has no Pause, but it can wait too: see restore().
  $('ask').hidden = !waits() || g.begun;
  $('do-pause').disabled = !g.begun || Boolean(g.over) || !(timed() || g.paused);
  $('do-pause').classList.toggle('go', g.paused); $('do-undo').disabled = !g.moves.length;
  $('do-pause').querySelector('span').textContent = g.paused ? 'Continue' : 'Pause';
  $('do-pause').querySelector('path').setAttribute('d', g.paused ? 'M8 5.5v13l10.5-6.5Z' : 'M9 5v14M15 5v14');
  for (const id of ['resign-w', 'resign-b', 'draw']) $(id).disabled = Boolean(g.over) || !g.moves.length;
  $('start').textContent = !g.begun ? 'Done' : g.over ? 'Set up a new game' : 'End this game and set up a new one';
  for (const id of ['moves-side', 'moves-sheet']) {
    const rows = [];
    for (let i = 0; i < all.length; i += 2) {
      const li = document.createElement('li');
      [i / 2 + 1 + '.', all[i].san, all[i + 1]?.san ?? ''].forEach((x, k) => {
        const c = document.createElement('span'); c.textContent = x;
        if (k) { c.dataset.ply = i + k; c.classList.toggle('now', i + k === ply); }
        li.append(c);
      });
      rows.push(li);
    }
    $(id).replaceChildren(...rows);
    const row = $(id).querySelector('.now')?.parentElement;
    if (row) $(id).scrollTop = row.offsetTop - $(id).offsetTop - $(id).clientHeight + row.offsetHeight * 2;
  }
  $('tally').textContent = t ? `Score so far: ${tallyText()}` : '';
  if (replay) { $('r-play').querySelector('span').textContent = replay.timer ? 'Stop' : 'Play'; $('r-play').querySelector('path').setAttribute('d', replay.timer ? 'M9 5v14M15 5v14' : 'M8 5.5v13l10.5-6.5Z');
    $('r-first').disabled = $('r-back').disabled = !ply; $('r-next').disabled = $('r-last').disabled = $('r-play').disabled = ply === all.length; }
  keep();
}

/** The lists in the Game sheet. They change only when a game ends, so not after each move. */
function lists() {
  $('games').replaceChildren(...store.games.slice(0, LISTED).map((x) => {
    const li = document.createElement('li'), a = document.createElement('span'), b = document.createElement('b'), c = document.createElement('small');
    a.textContent = `${iso(x.w)} – ${iso(x.b)}`; b.textContent = x.result.replace(/1\/2/g, '½').replace('-', ' : ');
    c.textContent = `${new Date(x.at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}, ${x.time.base ? timeLabel(x.time.base, x.time.inc) : 'no clock'}, ${x.moves} ${x.moves === 1 ? 'move' : 'moves'}. ${x.reason}.`;
    const play = document.createElement('button'); play.type = 'button'; play.textContent = 'Review'; play.onclick = () => { $('dlg-game').close(); startReplay(x); };
    li.append(a, b, c, play); return li;
  }));
  // Without games, the export stays visible but grey: a player who looks for it must see that it exists.
  $('save-file').disabled = $('forget').hidden = !store.games.length;
  $('players').replaceChildren(...players().map(playerPage));
}
function keep() {
  const g = game();
  if (g) g.left = { w: clock.read('w'), b: clock.read('b') };
  memory.save(store);
}
setInterval(() => clock.side && keep(), SAVE_EVERY_MS);

let toastTimer = 0;
function toast(text, ms = TOAST_MS) {
  const t = $('toast'), black = store.view.seat === 'face' && chess.turn() === 'b' && !replay && !document.querySelector('dialog[open]');
  t.textContent = text; t.classList.toggle('flip', black);
  // Safari before 17 has no popovers. There the message goes into the open sheet, or the sheet would cover it.
  const pops = Boolean(t.showPopover), hide = () => { if (pops) t.hidePopover(); else t.textContent = ''; };
  // Hide and show again, so that it lies above a sheet that opened in the meantime.
  if (pops) { hide(); t.showPopover(); } else ([...document.querySelectorAll('dialog[open]')].at(-1) ?? document.body).append(t);
  clearTimeout(toastTimer); toastTimer = setTimeout(hide, ms);
}

// A phone that dims in the middle of a game is a nuisance. Not every browser allows this.
let lock = null;
async function stayAwake() { if (!store.view.awake || lock || document.hidden) return; try { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => (lock = null)); } catch { lock = null; } }
// A phone call or another app stops the clock, as closing the page does. The players continue together.
// On an iPhone the sound may be gone after that, so there a game without a clock asks for a tap too.
document.addEventListener('visibilitychange', () => {
  const g = game(), active = g.begun && !g.paused && !g.over;
  if (active && (document.hidden ? timed() : !sound.isReady())) run(false);
  keep();
});
addEventListener('pagehide', keep);

// ---------------------------------------------------------------- replay of a past game
// The screen says "Review", because "Replay this game" sounds like a rematch.

function startReplay(g) {
  const c = new Chess();
  try { c.loadPgn(g.pgn); } catch { return toast('The moves of this game cannot be read'); }
  const moves = c.history({ verbose: true });
  c.reset();
  if (clock.side) run(false);              // the game on the board waits
  selected = null; replay = { g, chess: c, moves, i: 0, timer: 0 };
  show({}); marks(); refresh(); lean();
}
function step(to) {
  const r = replay; if (!r) return;
  to = Math.min(r.moves.length, Math.max(0, to));
  const forward = to === r.i + 1;
  while (r.i < to) r.chess.move(r.moves[r.i++].san);
  while (r.i > to) { r.chess.undo(); r.i--; }
  if (to === r.moves.length) autoplay(false);
  const m = r.moves[r.i - 1];
  show(forward ? { moved: m } : {}); marks(); refresh();
  if (forward) sound.play(m.captured ? 'capture' : 'move');
}
function autoplay(on) { const r = replay; clearInterval(r.timer); r.timer = on ? setInterval(() => step(r.i + 1), REPLAY_MS) : 0; }
function endReplay() { if (!replay) return; autoplay(false); replay = null; show({}); marks(); refresh(); lean(); }
$('r-first').onclick = () => { autoplay(false); step(0); };
$('r-back').onclick = () => { autoplay(false); step(replay.i - 1); };
$('r-next').onclick = () => { autoplay(false); step(replay.i + 1); };
$('r-last').onclick = () => { autoplay(false); step(Infinity); };
$('r-play').onclick = () => { autoplay(!replay.timer); refresh(); };
$('r-close').onclick = endReplay;
$('moves-side').onclick = (e) => { const p = e.target.dataset.ply; if (replay && p && e.target.textContent) { autoplay(false); step(+p); } };
addEventListener('keydown', (e) => {
  if (!replay || document.querySelector('dialog[open]')) return;
  if (e.key === 'ArrowLeft') $('r-back').click(); else if (e.key === 'ArrowRight') $('r-next').click(); else if (e.key === 'Escape') endReplay();
});

// ---------------------------------------------------------------- player pages

/** Results of each named player, from all past games. The one with the most games comes first. */
function players() {
  const all = new Map(), key = (n) => n.trim().toLowerCase();
  const page = (n) => { if (!all.has(key(n))) all.set(key(n), { name: n, total: [0, 0, 0], white: [0, 0, 0], black: [0, 0, 0], versus: new Map(), run: 0, best: 0 }); return all.get(key(n)); };
  for (const g of [...store.games].reverse()) for (const s of 'wb') {
    const me = g[s], they = g[other(s)];
    if (me === COLOUR[s]) continue;                                // no name was typed
    const p = page(me), k = g.result === '1/2-1/2' ? 1 : (g.result === '1-0') === (s === 'w') ? 0 : 2;   // 0 win, 1 draw, 2 loss
    p.name = me; p.total[k]++; p[s === 'w' ? 'white' : 'black'][k]++;
    const v = they === COLOUR[other(s)] ? 'A guest without a name' : they;
    if (!p.versus.has(key(v))) p.versus.set(key(v), [v, [0, 0, 0]]);
    p.versus.get(key(v))[1][k]++;
    p.run = k === 0 ? p.run + 1 : 0; p.best = Math.max(p.best, p.run);
  }
  return [...all.values()].sort((a, b) => sum3(b.total) - sum3(a.total));
}
const sum3 = (a) => a[0] + a[1] + a[2];
function playerPage(p) {
  const make = (tag, text, parent) => { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; parent?.append(e); return e; };
  const n = sum3(p.total), d = make('details'), head = make('summary', undefined, d);
  make('b', iso(p.name), head);
  make('span', `${half(p.total[0] + p.total[1] / 2)} of ${n} ${n === 1 ? 'point' : 'points'}`, head);
  const bar = make('div', undefined, head); bar.className = 'bar';
  bar.setAttribute('role', 'img'); bar.setAttribute('aria-label', `${p.total[0]} won, ${p.total[1]} drawn, ${p.total[2]} lost`);
  p.total.forEach((k) => { const i = make('i', undefined, bar); i.style.flex = k; i.hidden = !k; });
  const table = make('table', undefined, d), row = (cells, tag) => { const tr = make('tr', undefined, table); cells.forEach((c) => make(tag, c, tr)); };
  row(['', 'Won', 'Drawn', 'Lost'], 'th');
  row(['All games', ...p.total], 'td');
  if (sum3(p.white)) row(['With White', ...p.white], 'td');
  if (sum3(p.black)) row(['With Black', ...p.black], 'td');
  for (const [who, r] of [...p.versus.values()].sort((a, b) => sum3(b[1]) - sum3(a[1]))) row([`Against ${iso(who)}`, ...r], 'td');
  if (p.best > 1) make('p', `Longest run of wins: ${p.best}`, d);
  return d;
}

// ---------------------------------------------------------------- backup file
// The buttons say "Export" and "Import": "Load" sounds as if the file replaces the games that are here.

// Inside Claude a page cannot start a download by itself, so Claude offers a function for it.
// On an ordinary web address the function does not exist, and a normal download works.
const saver = window.claude?.use ? window.claude.use('downloads').catch(() => null) : null;
$('save-file').onclick = async () => {
  const d = new Date(), two = (n) => String(n).padStart(2, '0');
  const filename = `chessboard-${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}.json`, data = memory.toBackup(store);
  if (saver) {
    const s = await saver;
    if (!s) return toast('This view does not allow a download');
    try { await s.save({ filename, data }); toast('Backup saved'); } catch { toast('The backup was not saved'); }
    return;
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' })); a.download = filename;
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
};
/** The message after an import. If nothing is new, it must not read like a fault. */
function importText({ added, same, bad }) {
  const games = (n) => `${n} ${n === 1 ? 'game' : 'games'}`;
  const first = added ? `${games(added)} imported`
    : same ? `Nothing to import: the ${same === 1 ? 'game in this file is' : `${same} games in this file are`} already in the history`
    : bad ? 'No games imported' : 'This file contains no games';
  return [first, added && same && `The other ${same === 1 ? 'one was' : `${same} were`} already in the history`, bad && `${games(bad)} could not be read`].filter(Boolean).join('. ');
}
$('load-file').onclick = () => $('file').click();
$('file').onchange = async (e) => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f) return;
  try {
    const result = memory.addBackup(store, await f.text());
    lists(); refresh();
    toast(importText(result), IMPORT_TOAST_MS);
  } catch (x) { toast(x.message, IMPORT_TOAST_MS); }
};

// ---------------------------------------------------------------- sheets

const timeLabel = (base, inc) => `${base / 60}+${inc}`;
const chips = (box, group, items, value, choose) => {
  box.replaceChildren(...items.map(([v, label, small]) => {
    const l = document.createElement('label'), i = document.createElement('input'), s = document.createElement('span');
    Object.assign(i, { type: 'radio', name: group, value: v, checked: v === value, id: `${group}-${v}` + (group === 'tab' ? '-choice' : '') });
    s.textContent = label;
    if (small) { const m = document.createElement('small'); m.textContent = small; s.append(m); }
    i.onchange = () => choose(v); l.append(i, s); return l;
  }));
};

function drawTimes() {
  const now = timeLabel(store.time.base, store.time.inc), known = TIMES.map(([b, i]) => [timeLabel(b, i), timeLabel(b, i)]);
  const value = !store.time.base ? 'none' : !store.time.custom && known.some(([v]) => v === now) ? now : 'custom';
  $('custom').hidden = value !== 'custom';
  $('custom-min').value = store.time.base / 60 || 10; $('custom-inc').value = store.time.inc;
  chips($('times'), 'time', [...known, ['custom', 'Custom'], ['none', 'No clock']], value, (v) => {
    if (v === 'none') store.time = { base: 0, inc: 0 };
    else if (v === 'custom') store.time = { base: store.time.base || 600, inc: store.time.inc, custom: true };
    else { const [b, i] = v.split('+'); store.time = { base: +b * 60, inc: +i }; }
    timeChanged(); drawTimes(); $(`time-${v}`)?.focus();
    // On a phone, the two fields appear behind the button at the lower edge.
    if (v === 'custom') $('custom').scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  });
}
// Before the start the clocks still follow the choice. A running game keeps its own time.
function timeChanged() { if (!game().begun) { const { base, inc } = store.time; game().time = { base, inc }; clock.set({ w: base * 1000, b: base * 1000 }, inc * 1000); } refresh(); }
const number = (el, lo, hi, d) => { const n = parseFloat(el.value); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
for (const id of ['custom-min', 'custom-inc']) $(id).oninput = () => {
  store.time = { base: Math.round(number($('custom-min'), 0.5, 600, 10) * 60), inc: Math.round(number($('custom-inc'), 0, 180, 0)), custom: true };
  timeChanged();
};

function openNew() {
  for (const s of 'wb') $('name-' + s).value = store.names[s];
  $('people').replaceChildren(...store.people.map((p) => { const o = document.createElement('option'); o.value = p; return o; }));
  drawTimes(); refresh(); if (!$('dlg-new').open) $('dlg-new').showModal();
}
for (const s of 'wb') {
  $('name-' + s).oninput = (e) => { store.names[s] = e.target.value; refresh(); };
  $('name-' + s).onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); } };
  $('player-' + s).querySelector('.who').onclick = openNew;
}
const remember = () => { for (const s of 'wb') { const n = store.names[s].trim(); if (n) store.people = [n, ...store.people.filter((p) => p !== n)].slice(0, 20); } };
$('dlg-new').onclose = () => { remember(); keep(); };
const swap = () => { store.names = { w: store.names.b, b: store.names.w }; };
$('swap').onclick = () => { swap(); openNew(); };
// Before the start, the board already shows the choices. So this button only closes the menu then.
$('start').onclick = () => { $('dlg-new').close(); if (game().begun) newGame(); };
$('ask-go').onclick = () => run(true);
$('ask-set').onclick = openNew;
$('rematch').onclick = () => { $('dlg-end').close(); swap(); newGame(); };
$('end-replay').onclick = () => { $('dlg-end').close(); startReplay(store.games[0]); };
$('end-new').onclick = () => { $('dlg-end').close(); openNew(); };

$('do-new').onclick = openNew;
$('do-pause').onclick = () => run(game().paused);
$('do-undo').onclick = undo;
$('do-game').onclick = () => { lists(); drawTabs(); $('dlg-game').showModal(); refresh(); };

let tab = 'now';
function drawTabs() {
  chips($('tabs'), 'tab', [['now', 'Current'], ['past', 'History'], ['people', 'Players']], tab, (v) => { tab = v; drawTabs(); refresh(); $(`tab-${v}-choice`)?.focus(); });
  for (const t of ['now', 'past', 'people']) $('tab-' + t).hidden = t !== tab;
}
$('do-view').onclick = () => openView();

/** A second press within 3 seconds confirms. */
function twice(id, act) {
  const b = $(id), label = b.textContent; let timer = 0;
  const off = () => { clearTimeout(timer); timer = 0; b.textContent = label; b.classList.remove('sure'); };
  b.onclick = () => { if (timer) { off(); act(); } else { b.textContent = 'Press again to confirm'; b.classList.add('sure'); timer = setTimeout(off, 3000); } };
}
twice('resign-w', () => { $('dlg-game').close(); finish('0-1', `${called('w')} resigns`); });
twice('resign-b', () => { $('dlg-game').close(); finish('1-0', `${called('b')} resigns`); });
twice('draw', () => { $('dlg-game').close(); finish('1/2-1/2', 'The players agree on a draw'); });
twice('forget', () => { store.games = []; lists(); refresh(); });
$('copy').onclick = async () => { try { await navigator.clipboard.writeText(pgn()); $('copy').textContent = 'Copied'; } catch { $('copy').textContent = 'This browser does not allow it'; } setTimeout(() => ($('copy').textContent = 'Copy the moves (PGN)'), 1800); };

/** A move, and then a capture, at the present volume. */
let hearing = 0;
function hear() { sound.wake(); sound.play('move'); clearTimeout(hearing); hearing = setTimeout(() => sound.play('capture'), 700); }

function drawView() {
  const v = store.view;
  $('tilt').value = v.tilt; $('tilt-out').textContent = v.tilt + '°';
  chips($('sets'), 'set', Object.entries(SETS).map(([k, s]) => [k, s.label]), v.set, (x) => { v.set = x; view.setMaterials(x); pictures(); refresh(); });
  chips($('voices'), 'voice', Object.entries(sound.VOICES).map(([k, x]) => [k, x.label]), v.voice, (x) => { v.voice = x; sound.setVoice(x); hear(); keep(); });
  // A tap on the sound that is already chosen repeats it, for a comparison.
  $('voices').onclick = (e) => { if (!e.target.matches('input')) return; if (e.target.dataset.again) hear(); for (const i of $('voices').querySelectorAll('input')) i.dataset.again = i.checked ? 1 : ''; };
  chips($('seats'), 'seat', SEATS, v.seat, (x) => { v.seat = x; refresh(); lean(); });
  $('volume').value = v.volume; $('volume-out').textContent = v.volume ? v.volume + '%' : 'Off';
  for (const k of ['hints', 'awake', 'evenSilent']) { $(k).checked = v[k]; $(k).onchange = (e) => { v[k] = e.target.checked; if (k === 'evenSilent') { sound.playInSilentMode(v[k]); sound.play('move'); } marks(); keep(); if (!v.awake) lock?.release(); }; }
}
$('tilt').oninput = (e) => { store.view.tilt = +e.target.value; $('tilt-out').textContent = store.view.tilt + '°'; lean(false); keep(); };
$('volume').oninput = (e) => { store.view.volume = +e.target.value; $('volume-out').textContent = store.view.volume ? store.view.volume + '%' : 'Off'; sound.setVolume(store.view.volume / 100); };
$('volume').onchange = () => { hear(); keep(); };
// Two fingers must not enlarge the page, see touch-action in style.css. Only Safari (and Chrome on an iPad) has this event.
document.addEventListener('gesturestart', (e) => e.preventDefault(), { passive: false });
// An iPhone shows its magnifying glass after a double tap that stays down, also where nothing can be selected (WebKit
// bugs 251572 and 296492). Only a page that handles the touch itself stops it. The pointer events still come, so taps
// and drags on the board work as before. A button needs the browser's own tap, so it stays out.
for (const id of ['board', 'player-w', 'player-b']) $(id).addEventListener('touchstart', (e) => { if (e.cancelable && !e.target.closest('button')) e.preventDefault(); }, { passive: false });
// Safari shows the :active colour of a pressed button only if the page listens to touches.
document.addEventListener('touchstart', () => {}, { passive: true });
// iPhones do not offer full screen to a page, so the button then stays hidden.
$('full').hidden = !document.fullscreenEnabled;
$('full').onclick = () => { (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => toast('This browser does not allow full screen here')); };
$('version').textContent = `Version 27, ${VERSION}.` + (memory.remembers() ? '' : ' This browser does not let the page remember names and games.');
// Offline use, see sw.js. Claude's viewer and a local file refuse it, and the page then works as before.
// The line in the View menu tells the players before a flight whether the app is on the device.
navigator.serviceWorker?.register('sw.js').then(() => navigator.serviceWorker.ready).then(() => {
  $('offline').hidden = false;
  navigator.storage?.persist?.().catch(() => {});       // ask the browser not to clear the games when it needs space
}).catch(() => {});
/** Loads the app again, and gets a new version first if there is one. Without this wait, it would show only at the second opening. */
async function loadAgain() {
  keep();
  const newest = async () => {
    const reg = await navigator.serviceWorker?.getRegistration();
    await reg?.update();                            // fails without internet: then the copy on the device starts again
    const next = reg?.installing ?? reg?.waiting;
    if (next) await new Promise((done) => { const look = () => ['activated', 'redundant'].includes(next.state) && done(); next.addEventListener('statechange', look); look(); });
  };
  await Promise.race([newest().catch(() => {}), new Promise((done) => setTimeout(done, NEW_VERSION_MS))]);
  location.reload();
}
makePull([$('player-w'), $('player-b')], $('pull'), loadAgain);
// iOS counts the end of a touch as the player's permission for sound, not its start.
for (const e of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(e, sound.wake, { capture: true, passive: true });
$('silent-row').hidden = !sound.hasSilentMode();

for (const id of ['dlg-new', 'dlg-game', 'dlg-end']) makeSheet($(id));
for (const id of ['dlg-new', 'dlg-game', 'dlg-end', 'dlg-view']) makeMenuBar($(id));
for (const id of ['games', 'moves-sheet']) makeBar($(id), { holder: $(id).parentElement });

// The View menu: the player sets its height, and the whole board moves to the part of the screen
// that the menu leaves free. So each change of the look is visible at once.
const LEAST_PX = 142;                             // the title and the camera angle: then the board has the most room
const ROOM_GAP_PX = 6;
const menu = $('dlg-view'), upright = matchMedia('(max-aspect-ratio: 1/1)');
const tallest = () => Math.min(innerHeight - 24, menu.querySelector('form').offsetHeight);
const sheet = makeSheet(menu, { on: () => upright.matches, min: LEAST_PX, max: tallest, moved: () => makeRoom(false), set: (px) => { store.view.menu = px / innerHeight; keep(); } });
function makeRoom(animate) {
  document.body.classList.toggle('viewing', menu.open);
  if (!menu.open) return view.setRoom(null, animate);
  // Use the size and not the position on the screen: the menu may still be on its way up.
  const g = ROOM_GAP_PX, right = upright.matches ? innerWidth : innerWidth - menu.offsetWidth, bottom = upright.matches ? innerHeight - menu.offsetHeight + sheet.pushedDown() : innerHeight;
  view.setRoom({ x: g, y: g, w: Math.max(120, right - 2 * g), h: Math.max(120, bottom - 2 * g) }, animate);
}
function openView() {
  menu.show(); menu.scrollTop = 0;
  menu.style.height = `${Math.min(tallest(), Math.max(LEAST_PX, store.view.menu * innerHeight))}px`;
  makeRoom(true);
}
menu.addEventListener('close', () => makeRoom(true));
new ResizeObserver(() => menu.open && makeRoom(false)).observe(menu);
addEventListener('resize', () => menu.open && makeRoom(false));

function pictures() { thumbs = view.thumbnails(); }

// ---------------------------------------------------------------- start

sound.setVolume(store.view.volume / 100); sound.setVoice(store.view.voice); setTimeout(sound.fetchAll, 1500); sound.playInSilentMode(store.view.evenSilent);
if (!SETS[store.view.set]) store.view.set = 'wood';
// The light on the board follows the theme too. Claude's viewer sets data-theme on the page; on an
// ordinary web address only the setting of the device counts.
const dark = matchMedia('(prefers-color-scheme: dark)'), root = document.documentElement;
const light = () => view.setNight(root.dataset.theme ? root.dataset.theme === 'dark' : dark.matches);
dark.addEventListener('change', light); new MutationObserver(light).observe(root, { attributeFilter: ['data-theme'] }); light();
if (store.view.set !== 'wood') view.setMaterials(store.view.set);
pictures(); drawView(); restore();
$('loading').remove();
// The letters on the frame are a picture, so draw them again when the page's font has arrived.
document.fonts?.load('600 20px "Barlow Semi Condensed"').then(() => view.setMaterials(store.view.set), () => {});
// A new version of this mock-up reloads the page. This keeps the game even without localStorage.
window.claude?.hot?.snapshot?.(() => store);
window.chessboard = { store, chess, view, clock, get replay() { return replay; },
  // The piece that a tap at this page position selects.
  pickAt(x, y) { selected = null; const s = pick(view.hit({ clientX: x, clientY: y }).near); selected = null; return s; } };   // for the tests, and for a look from the console
