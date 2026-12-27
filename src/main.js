// Connects the parts: rules (chess.js), 3D view, clock, storage, sheets.

import { Chess } from '../vendor/chess.js';
import { createView } from './scene.js';
import { SETS } from './materials.js';
import { Clock, clockText } from './clock.js';
import * as memory from './store.js';
import * as sound from './sound.js';

// ---------------------------------------------------------------- constants

const VERSION = '2026-12-27 19:05:35 UTC';                    // date and time of the build, UTC
const TIMES = [[60, 0], [120, 1], [180, 0], [180, 2], [300, 0], [300, 3], [600, 0], [600, 5], [900, 10], [1800, 0], [1800, 20], [5400, 30]];
const SEATS = [
  ['face', 'Face to face', 'The device lies between them'],
  ['side', 'Side by side', 'The board stays as it is'],
  ['pass', 'Pass the device', 'The board turns to the player to move'],
];
const SHORT_MS = 20000, BEEP_MS = 10000;          // red clock, and one beep
const SAVE_EVERY_MS = 3000;                       // while a clock runs, so that a crash costs little time
const END_DELAY_MS = 900;                         // let the last move land before the result covers it
const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9 };
const COLOUR = { w: 'White', b: 'Black' };

const $ = (id) => document.getElementById(id);
const other = (s) => (s === 'w' ? 'b' : 'w');
const store = memory.load(window.claude?.hot?.data);
const chess = new Chess();

// ---------------------------------------------------------------- the game
// store.game: { moves: [{from, to, promotion}], times: [clock before each move], left: {w, b},
//               time: {base, inc}, paused, over: null | {result, reason} }

const clock = new Clock(onTick, (s) => {
  // By the rules, no win on time against a player who has only the king left.
  const alone = chess.board().flat().filter((p) => p && p.color === other(s)).length === 1;
  sound.play('flag');
  alone ? finish('1/2-1/2', `${called(s)} has no time left, but ${called(other(s))} has only the king`) : finish(s === 'w' ? '0-1' : '1-0', `${called(s)} has no time left`);
});
const game = () => store.game;
const timed = () => game().time.base > 0;
const name = (s) => store.names[s].trim() || COLOUR[s];
// Unicode isolates: a Hebrew name inside an English line then cannot reorder the numbers beside it.
const iso = (t) => `\u2068${t}\u2069`, called = (s) => iso(name(s));

function newGame() {
  const { base, inc } = store.time, ms = base * 1000;
  store.game = { moves: [], times: [], left: { w: ms, b: ms }, time: { base, inc }, paused: false, over: null };
  chess.reset(); clock.set(game().left, inc * 1000);
  selected = null; view.setMarks({ last: [], selected: null, targets: [], hover: null, check: null });
  show({ animate: true }); refresh(); lean();
}

function restore() {
  if (!game()) return newGame();
  chess.reset();
  try { game().moves.forEach((m) => chess.move(m)); } catch { store.game = null; return newGame(); }
  clock.set(game().left, game().time.inc * 1000);
  // The time does not run while the page is closed. The players start it again together.
  if (timed() && game().moves.length && !game().over) game().paused = true;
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
    // White's first move is free. It starts Black's clock.
    g.moves.length === 1 ? clock.start('b') : clock.press();
    beeped = false; stayAwake();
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
  if (timed() && g.moves.length && !g.paused) clock.start(chess.turn());
  if (!g.moves.length) g.paused = false;
  selected = null; show({}); marks(); refresh(); setTimeout(lean, 160);
}

function finish(result, reason) {
  const g = game();
  clock.stop(); g.over = { result, reason }; g.paused = false;
  store.games.unshift({ w: name('w'), b: name('b'), result, reason, time: g.time, moves: Math.ceil(g.moves.length / 2), at: Date.now(), pgn: pgn() });
  selected = null; marks(); refresh();
  setTimeout(() => {
    if (game() !== g || !g.over) return;
    sound.play('end');
    $('h-end').textContent = result === '1/2-1/2' ? 'Draw' : `${called(result === '1-0' ? 'w' : 'b')} wins`;
    $('end-why').textContent = reason;
    $('end-tally').textContent = tallyText();
    if (!$('dlg-end').open) $('dlg-end').showModal();
  }, END_DELAY_MS);
}

function pause(on = !game().paused) {
  const g = game();
  if (!timed() || !g.moves.length || g.over) return;
  g.paused = on;
  on ? clock.stop() : (clock.start(chess.turn()), stayAwake());
  refresh();
}

function pgn() {
  const d = new Date(), two = (n) => String(n).padStart(2, '0'), g = game();
  chess.setHeader('Event', 'Casual game'); chess.setHeader('Site', '?'); chess.setHeader('Round', '-');
  chess.setHeader('Date', `${d.getFullYear()}.${two(d.getMonth() + 1)}.${two(d.getDate())}`);
  chess.setHeader('White', name('w')); chess.setHeader('Black', name('b'));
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

let selected = null, beeped = false;
const view = createView($('board'), $('slot'), {
  pick(square) {
    sound.wake();
    const g = game();
    if (g.over) return false;
    if (g.paused) { toast('The clock is paused'); return false; }
    if (selected && square && targets(selected).some((m) => m.to === square)) { attempt(selected, square); return false; }
    const p = square && chess.get(square);
    selected = p && p.color === chess.turn() && square !== selected ? square : null;
    marks();
    return Boolean(p && p.color === chess.turn());
  },
  drop(from, to) { return attempt(from, to); },
});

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
  for (const p of chess.board().flat()) if (p) map.set(p.square, p.color + p.type);
  view.show(map, options);
}
function marks() {
  const last = game().moves.at(-1);
  view.setMarks({
    last: last ? [last.from, last.to] : [], selected, hover: null,
    targets: selected && store.view.hints ? targets(selected).map((m) => ({ to: m.to, capture: Boolean(m.captured) })) : [],
    check: chess.inCheck() ? chess.findPiece({ type: 'k', color: chess.turn() })[0] : null,
  });
}

/** Turn the view to the player who moves, as the "Where do the players sit?" setting says. */
function lean(animate = true) {
  const { seat, tilt } = store.view, black = chess.turn() === 'b' && !game().over;
  if (seat === 'face') view.look({ tilt: black ? 180 - tilt : tilt, yaw: 0 }, animate);
  else view.look({ tilt, yaw: seat === 'pass' && black ? 180 : 0 }, animate);
  const bottom = seat === 'pass' && black ? 'b' : 'w';
  for (const s of 'wb') $('player-' + s).classList.toggle('top', s !== bottom);
}

// ---------------------------------------------------------------- the page around the board

let thumbs = {};
function onTick() {
  const s = clock.side, ms = clock.read(s);
  drawTime(s, ms);
  if (ms < BEEP_MS && !beeped) { beeped = true; sound.play('low'); }
}
const shown = {};
function drawTime(s, ms) {
  const el = $('player-' + s).querySelector('.time'), text = timed() ? clockText(ms) : 'No clock';
  $('player-' + s).classList.toggle('short', timed() && ms < SHORT_MS && !game().over);
  if (shown[s] === text) return;
  shown[s] = text;
  el.classList.toggle('none', !timed());
  if (!timed()) { el.textContent = text; return; }
  // The width of the text sets the size of the digits, so keep the size steady: count at least 5 signs.
  el.style.setProperty('--len', Math.max(4.6, text.replace(/[:.]/g, '').length + text.replace(/[^:.]/g, '').length * 0.5));
  el.innerHTML = [...text].map((c) => `<i${/\d/.test(c) ? '' : ' class="p"'}>${c}</i>`).join('');
}

function refresh() {
  const g = game(), turn = chess.turn(), h = chess.history({ verbose: true }), t = tally();
  document.body.dataset.seat = store.view.seat; document.body.dataset.turn = g.over ? 'w' : turn;
  const taken = { w: [], b: [] };
  for (const m of h) if (m.captured) taken[m.color].push(m.captured);
  const sum = (s) => taken[s].reduce((n, p) => n + VALUE[p], 0) + h.reduce((n, m) => n + (m.color === s && m.promotion ? VALUE[m.promotion] - 1 : 0), 0);
  for (const s of 'wb') {
    const el = $('player-' + s), q = (c) => el.querySelector(c), lead = sum(s) - sum(other(s));
    el.classList.toggle('turn', !g.over && turn === s);
    q('.name').textContent = name(s); q('.score').textContent = t ? half(t[s]) : '';
    q('.who img').src = thumbs[s + 'K'] ?? '';
    q('.note').textContent = g.over ? (g.over.result === '1/2-1/2' ? 'Draw' : (g.over.result === '1-0') === (s === 'w') ? 'Winner' : '')
      : turn !== s ? '' : g.paused ? 'Paused' : chess.inCheck() ? 'Check' : !g.moves.length && timed() ? 'Your move starts the clock' : 'Your move';
    const order = 'qrbnp', row = q('.taken'); row.replaceChildren();
    taken[s].sort((a, b) => order.indexOf(a) - order.indexOf(b)).forEach((p) => { const i = new Image(); i.src = thumbs[other(s) + p.toUpperCase()] ?? ''; i.alt = p; row.append(i); });
    if (lead > 0) { const n = document.createElement('span'); n.textContent = '+' + lead; row.append(n); }
    drawTime(s, clock.read(s));
  }
  const running = timed() && g.moves.length > 0 && !g.over;
  $('do-pause').disabled = !running; $('do-undo').disabled = !g.moves.length;
  $('do-pause').querySelector('span').textContent = g.paused ? 'Go on' : 'Pause';
  $('do-pause').querySelector('path').setAttribute('d', g.paused ? 'M8 5.5v13l10.5-6.5Z' : 'M9 5v14M15 5v14');
  for (const id of ['resign-w', 'resign-b', 'draw']) $(id).disabled = Boolean(g.over) || !g.moves.length;
  $('start').textContent = g.moves.length && !g.over ? 'End this game and start a new one' : 'Start a new game';
  for (const id of ['moves-side', 'moves-sheet']) {
    const rows = [];
    for (let i = 0; i < h.length; i += 2) {
      const li = document.createElement('li');
      for (const x of [i / 2 + 1 + '.', h[i].san, h[i + 1]?.san ?? '']) { const c = document.createElement('span'); c.textContent = x; li.append(c); }
      rows.push(li);
    }
    $(id).replaceChildren(...rows); $(id).scrollTop = 1e6;
  }
  $('tally').textContent = t ? `Score so far: ${tallyText()}` : '';
  $('games').replaceChildren(...store.games.slice(0, 30).map((x) => {
    const li = document.createElement('li'), a = document.createElement('span'), b = document.createElement('b'), c = document.createElement('small');
    a.textContent = `${iso(x.w)} – ${iso(x.b)}`; b.textContent = x.result.replace(/1\/2/g, '½').replace('-', ' : ');
    c.textContent = `${new Date(x.at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}, ${x.time.base ? timeLabel(x.time.base, x.time.inc) : 'no clock'}, ${x.moves} ${x.moves === 1 ? 'move' : 'moves'}. ${x.reason}.`;
    li.append(a, b, c); return li;
  }));
  $('forget').hidden = !store.games.length;
  keep();
}
function keep() {
  const g = game();
  if (g) g.left = { w: clock.read('w'), b: clock.read('b') };
  memory.save(store);
}
setInterval(() => clock.side && keep(), SAVE_EVERY_MS);

let toastTimer = 0;
function toast(text) { $('toast').textContent = text; $('toast').classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').classList.remove('on'), 1800); }

// A phone that dims in the middle of a game is a nuisance. Not every browser allows this.
let lock = null;
async function stayAwake() { if (!store.view.awake || lock || document.hidden) return; try { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => (lock = null)); } catch { lock = null; } }
document.addEventListener('visibilitychange', () => { keep(); if (!document.hidden && clock.side) stayAwake(); });
addEventListener('pagehide', keep);

// ---------------------------------------------------------------- sheets

const timeLabel = (base, inc) => `${base / 60}+${inc}`;
const chips = (box, group, items, value, choose) => {
  box.replaceChildren(...items.map(([v, label, small]) => {
    const l = document.createElement('label'), i = document.createElement('input'), s = document.createElement('span');
    Object.assign(i, { type: 'radio', name: group, value: v, checked: v === value, id: `${group}-${v}` });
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
  });
}
// Before the first move the clocks can still follow the choice. A running game keeps its own time.
function timeChanged() { if (!game().moves.length) { const { base, inc } = store.time; game().time = { base, inc }; clock.set({ w: base * 1000, b: base * 1000 }, inc * 1000); } refresh(); }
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
$('start').onclick = () => { $('dlg-new').close(); newGame(); };
$('rematch').onclick = () => { $('dlg-end').close(); swap(); newGame(); };
$('end-new').onclick = () => { $('dlg-end').close(); openNew(); };

$('do-new').onclick = openNew;
$('do-pause').onclick = () => pause();
$('do-undo').onclick = undo;
$('do-game').onclick = () => { refresh(); $('dlg-game').showModal(); $('moves-sheet').scrollTop = 1e6; };
$('do-view').onclick = () => ($('dlg-view').open ? $('dlg-view').close() : $('dlg-view').show());

/** A second press within 3 seconds confirms. */
function twice(id, act) {
  const b = $(id), label = b.textContent; let timer = 0;
  const off = () => { clearTimeout(timer); timer = 0; b.textContent = label; b.classList.remove('sure'); };
  b.onclick = () => { if (timer) { off(); act(); } else { b.textContent = 'Press again to confirm'; b.classList.add('sure'); timer = setTimeout(off, 3000); } };
}
twice('resign-w', () => { $('dlg-game').close(); finish('0-1', `${called('w')} resigns`); });
twice('resign-b', () => { $('dlg-game').close(); finish('1-0', `${called('b')} resigns`); });
twice('draw', () => { $('dlg-game').close(); finish('1/2-1/2', 'The players agree on a draw'); });
twice('forget', () => { store.games = []; refresh(); });
$('copy').onclick = async () => { try { await navigator.clipboard.writeText(pgn()); $('copy').textContent = 'Copied'; } catch { $('copy').textContent = 'This browser does not allow it'; } setTimeout(() => ($('copy').textContent = 'Copy the moves (PGN)'), 1800); };

function drawView() {
  const v = store.view;
  $('tilt').value = v.tilt; $('tilt-out').textContent = v.tilt + '°';
  chips($('sets'), 'set', Object.entries(SETS).map(([k, s]) => [k, s.label]), v.set, (x) => { v.set = x; view.setMaterials(x); pictures(); refresh(); });
  chips($('seats'), 'seat', SEATS, v.seat, (x) => { v.seat = x; refresh(); lean(); });
  for (const k of ['hints', 'sound', 'awake']) { $(k).checked = v[k]; $(k).onchange = (e) => { v[k] = e.target.checked; sound.setMuted(!v.sound); marks(); keep(); if (!v.awake) lock?.release(); }; }
}
$('tilt').oninput = (e) => { store.view.tilt = +e.target.value; $('tilt-out').textContent = store.view.tilt + '°'; lean(false); keep(); };
// iPhones do not offer full screen to a page, so the button then stays hidden.
$('full').hidden = !document.fullscreenEnabled;
$('full').onclick = () => { (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => toast('This browser does not allow full screen here')); };
$('version').textContent = `Version ${VERSION}.` + (memory.remembers() ? '' : ' This browser does not let the page remember names and games.');
addEventListener('pointerdown', sound.wake);

function pictures() { thumbs = view.thumbnails(); }

// ---------------------------------------------------------------- start

sound.setMuted(!store.view.sound);
if (store.view.set !== 'wood') view.setMaterials(store.view.set);
pictures(); drawView(); restore();
$('loading').remove();
// The letters on the frame are a picture, so draw them again when the page's font has arrived.
document.fonts?.load('600 20px "Barlow Semi Condensed"').then(() => view.setMaterials(store.view.set), () => {});
// A new version of this mock-up reloads the page. This keeps the game even without localStorage.
window.claude?.hot?.snapshot?.(() => store);
window.chessboard = { store, chess, view, clock };   // for the tests, and for a look from the console
