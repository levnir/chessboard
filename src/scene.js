// The 3D view: board, pieces, camera, light and touch input.
// This module knows nothing about the rules. It shows a position, and it reports which
// square the player touches.

import * as THREE from '../vendor/three.module.js';
import { buildPieces, HEIGHT, FOOT } from './pieces.js';
import { SETS, pieceMaterial, squaresMaterial, frameMaterial } from './materials.js';

// ---------------------------------------------------------------- tunable values

// Half the width of the board with its frame, and the distance of the camera, in squares. A phone
// gets a slim frame and a distant camera: a distant camera draws the far rows as wide as the near
// ones, and both together make each square wider.
const WIDE = { half: 4.42, camera: 45, letters: 0.20 };
const SLIM = { half: 4.30, camera: 110, letters: 0.185 };
const SLIM_BELOW_PX = 560;        // the shorter side of the room for the board
const BOARD_THICK = 0.34;
const MAX_PIXEL_RATIO = 2;        // a phone with ratio 3 gains nothing visible above 2
const DRAG_START_PX = 7;          // a shorter movement counts as a tap
const DRAG_LIFT = 0.42;           // height of a piece in the hand
const SHADOW_BLUR = 0.08;         // the soft edge of a shadow, in squares
const MOVE_MS = 260, TURN_MS = 620, ROOM_MS = 240;
const KNIGHT_TURN = 0.175;        // the knight's nose points to the side, turned 10 degrees (in radians)
const THUMB_PX = 128;             // pictures of the pieces for the captured row and the promotion
const MARK = { last: '#12808c', select: '#0fa3b1', target: '#0b5f69', check: '#e0301e' };

const FILES = 'abcdefgh';
const toXZ = (sq) => [FILES.indexOf(sq[0]) - 3.5, 4.5 - +sq[1]];
const toSquare = (x, z) => (Math.abs(x) < 4 && Math.abs(z) < 4 ? FILES[Math.floor(x + 4)] + (4 - Math.floor(z)) : null);
const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);

/**
 * canvas: fills the page.  slot: the empty element that the board must fit into.
 * on.pick(near) -> the square of the piece that the player may drag now, or null.  on.drop(from, to).
 */
export function createView(canvas, slot, on) {
  // The browser keeps the picture between two frames, because most frames draw only a part of it: see render().
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.92;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  // The shadows depend on the pieces only, not on the camera. So a camera turn costs no shadow pass.
  renderer.shadowMap.autoUpdate = false;
  renderer.setClearColor(0, 0);

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, 1, 200);
  scene.environment = studio(renderer);

  // The light comes from the left side of the board, not from behind one player, so that
  // both sides of the table look the same.
  const key = new THREE.DirectionalLight('#fff1dc', 2.7);
  key.position.set(-7, 11, 1.6);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 2, far: 24 });
  key.shadow.radius = 5; key.shadow.bias = -0.0006; key.shadow.normalBias = 0.018;
  const fill = new THREE.DirectionalLight('#cfe6ff', 0.5);
  fill.position.set(8, 6, -1.5);
  scene.add(key, fill);

  /** Daylight for the light theme, a warm evening lamp for the dark theme. */
  const LIGHT = {
    day: { env: 0.56, key: 2.75, fill: 0.5, colour: '#fff1dc', shadow: 0.42 },
    night: { env: 0.40, key: 1.85, fill: 0.22, colour: '#ffe2b8', shadow: 0.6 },
  };
  function setNight(night) {
    const l = LIGHT[night ? 'night' : 'day'];
    scene.environmentIntensity = l.env; key.intensity = l.key; fill.intensity = l.fill; key.color.set(l.colour); table.material.opacity = l.shadow;
    draw();
  }

  // ---------------------------------------------------------------- board

  const table = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ opacity: 0.42 }));
  table.rotation.x = -Math.PI / 2; table.position.y = -BOARD_THICK; table.receiveShadow = true;
  const squares = new THREE.Mesh(new THREE.PlaneGeometry(8, 8).rotateX(-Math.PI / 2));
  squares.receiveShadow = true;
  let form = WIDE;
  const frame = new THREE.Mesh(frameGeometry(form.half));
  frame.receiveShadow = frame.castShadow = true;
  const letters = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));
  letters.position.y = 0.004;
  scene.add(table, squares, frame, letters);

  // ---------------------------------------------------------------- marks on the squares

  const marks = new THREE.Group(); scene.add(marks);
  const flat = (g) => g.rotateX(-Math.PI / 2);
  const markShape = {
    square: flat(new THREE.PlaneGeometry(0.985, 0.985)),
    dot: flat(new THREE.CircleGeometry(0.15, 32)),
    ring: flat(new THREE.RingGeometry(0.40, 0.475, 48)),
  };
  function mark(kind, sq, colour, opacity, y = 0.006) {
    const m = new THREE.Mesh(markShape[kind], new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity, depthWrite: false }));
    const [x, z] = toXZ(sq); m.position.set(x, y, z); marks.add(m);
    return m;
  }
  let markState = {};
  function setMarks(s) {
    const before = markState.hover, hoverOnly = Object.keys(s).join() === 'hover';   // so it is in a drag
    markState = { ...markState, ...s };
    marks.children.slice().forEach((m) => { m.material.dispose(); marks.remove(m); });
    const { last = [], selected, targets = [], hover, check } = markState;
    last.forEach((q) => mark('square', q, MARK.last, 0.42));
    if (check) mark('square', check, MARK.check, 0.6, 0.007);
    if (selected) mark('square', selected, MARK.select, 0.62, 0.008);
    targets.forEach((t) => mark(t.capture ? 'ring' : 'dot', t.to, MARK.target, 0.8, 0.010));
    if (hover) mark('square', hover, MARK.select, 0.5, 0.009);
    if (!hoverOnly) return draw();
    for (const sq of [before, hover]) if (sq) touch(...toXZ(sq), 0.5);
    ask();
  }

  // ---------------------------------------------------------------- pieces

  const shapes = buildPieces(), alive = new Map();   // square -> piece on that square
  const blobTexture = softDisc();
  let set = SETS.wood, seed = 1;

  function makePiece(type, side) {
    const g = new THREE.Group(), body = new THREE.Mesh(shapes[type], pieceMaterial(set, side, seed++));
    body.castShadow = body.receiveShadow = true;
    // Each side sees its own pieces the same way. A knight shows its profile to both players,
    // because from the front or from behind it is only a narrow column.
    body.rotation.y = (side === 'w' ? 0 : Math.PI) + (type === 'n' ? Math.PI - KNIGHT_TURN : 0);
    // A dark soft disc under the foot. The shadow map alone leaves the piece "in the air".
    const blob = new THREE.Mesh(flat(new THREE.PlaneGeometry(1, 1)), new THREE.MeshBasicMaterial({ map: blobTexture, transparent: true, depthWrite: false, opacity: 0.55 }));
    blob.scale.setScalar(FOOT[type] * 3.1); blob.position.y = 0.012;
    g.add(body, blob);
    scene.add(g);
    return Object.assign(g, { type, side, body, blob });
  }
  // How far each kind of piece reaches from its middle, with the soft disc, and its height.
  const reach = {};
  for (const [type, g] of Object.entries(shapes)) {
    g.computeBoundingBox();
    const { min, max } = g.boundingBox;
    reach[type] = { r: Math.max(FOOT[type] * 1.55, Math.hypot(Math.max(-min.x, max.x), Math.max(-min.z, max.z))), h: max.y };
  }
  const touchPiece = (p) => touch(p.position.x, p.position.z, reach[p.type].r, p.position.y, reach[p.type].h);
  const place = (p, x, y, z) => { renderer.shadowMap.needsUpdate = true; touchPiece(p); p.position.set(x, y, z); touchPiece(p); p.blob.position.y = 0.012 - y; p.blob.material.opacity = 0.55 * Math.max(0.15, 1 - y * 1.4); };
  function discard(p) { renderer.shadowMap.needsUpdate = true; scene.remove(p); p.body.material.dispose(); p.blob.material.dispose(); p.blob.geometry.dispose(); }

  /**
   * Show a position: a Map from square to 'wK' and so on. The function finds by itself which
   * pieces moved. So a move, a castling, an en passant capture, a promotion and an undo all
   * need no code of their own.
   */
  function show(position, { animate = true, moved } = {}) {
    const free = [], next = new Map(), missing = [];
    for (const [sq, p] of alive) (position.get(sq) === p.side + p.type ? next.set(sq, p) : free.push([sq, p]));
    for (const [sq, code] of position) if (!next.has(sq)) missing.push([sq, code]);
    // The piece that the player moved goes to its own target, even if a twin stands nearer.
    missing.sort((a, b) => (b[0] === moved?.to) - (a[0] === moved?.to));
    for (const [sq, code] of missing) {
      const [x, z] = toXZ(sq);
      const twins = free.filter(([, p]) => p.side + p.type === code)
        .sort((a, b) => (b[0] === moved?.from) - (a[0] === moved?.from) || a[1].position.distanceTo(tmp.set(x, 0, z)) - b[1].position.distanceTo(tmp));
      let p;
      if (twins.length) { p = twins[0][1]; free.splice(free.indexOf(twins[0]), 1); glide(p, x, z, animate); }
      else { p = makePiece(code[1], code[0]); place(p, x, 0, z); if (animate && moved) { p.visible = false; later(MOVE_MS, () => { p.visible = true; renderer.shadowMap.needsUpdate = true; }); } }
      next.set(sq, p);
    }
    for (const [, p] of free) animate ? later(MOVE_MS * 0.7, () => discard(p)) : discard(p);
    alive.clear(); next.forEach((p, sq) => alive.set(sq, p));
    draw();
  }
  function glide(p, x, z, animate) {
    const from = p.position.clone(), far = Math.hypot(from.x - x, from.z - z);
    if (!animate) return place(p, x, 0, z);
    const hop = far < 0.6 ? 0 : p.type === 'n' ? 1.15 : 0.22;     // only a knight jumps over others
    tween(far < 0.02 ? 90 : MOVE_MS, (t) => place(p, from.x + (x - from.x) * t, from.y * (1 - t) + Math.sin(Math.PI * t) * hop, from.z + (z - from.z) * t), null, true);
  }

  // ---------------------------------------------------------------- time

  const tweens = new Set(), still = matchMedia('(prefers-reduced-motion: reduce)');
  let queued = false, tmp = new THREE.Vector3();
  /** local: the steps change only what touch() knows. The end (done) may change anything. */
  function tween(ms, step, done, local = false) { tweens.add({ t0: performance.now(), ms: still.matches ? 1 : ms, step, done, local }); draw(); }
  const later = (ms, done) => tween(ms, () => {}, done, true);
  // Draw only when something changed. A chess board stands still most of the time, and a
  // constant 60 frames a second would empty the battery.
  function draw() { whole = true; ask(); }
  function ask() { if (!queued) { queued = true; requestAnimationFrame(frameNow); } }
  function frameNow(now) {
    queued = false;
    for (const w of tweens) {
      const t = Math.min(1, Math.max(0, (now - w.t0) / w.ms));
      w.step(ease(t));
      if (!w.local) whole = true;
      if (t === 1) { tweens.delete(w); if (w.done) { w.done(); whole = true; } }
    }
    aim(); render();
    if (tweens.size) ask();
  }

  // The grain of the wood is calculated for each pixel. For the whole screen that took 33 ms on a PC, and an old
  // iPad could not follow the finger. So a frame draws only the part that changed, and the rest of the picture stays.
  let whole = true;                              // the next frame draws everything
  const part = new THREE.Box2(), corner = new THREE.Vector3(), point = new THREE.Vector2();   // otherwise this part, in page pixels from the lower left corner
  /** Something at x, z has changed: `r` squares wide to each side, from height y to y + h. Without h it is flat. */
  function touch(x, z, r, y = 0, h = 0) {
    r += SHADOW_BLUR;
    const add = (px, py, pz) => { corner.set(px, py, pz).project(camera); part.expandByPoint(point.set(((corner.x + 1) / 2) * size.w, ((corner.y + 1) / 2) * size.h)); };
    for (const dx of [-r, r]) for (const dz of [-r, r]) {
      add(x + dx, 0, z + dz);
      // The body, and where its shadow meets the table, which is lower than the squares.
      if (h) for (const top of [y, y + h]) {
        const k = (top + BOARD_THICK) / key.position.y;
        add(x + dx, top, z + dz); add(x + dx - key.position.x * k, -BOARD_THICK, z + dz - key.position.z * k);
      }
    }
  }
  function render() {
    if (!whole && part.isEmpty()) return;
    if (!whole) {
      const x = Math.floor(part.min.x) - 2, y = Math.floor(part.min.y) - 2;
      renderer.setScissor(x, y, Math.ceil(part.max.x) + 2 - x, Math.ceil(part.max.y) + 2 - y);
    }
    renderer.setScissorTest(!whole); renderer.render(scene, camera); renderer.setScissorTest(false);
    whole = false; part.makeEmpty();
  }
  // The browser can lose the kept picture while the page is hidden, or when it restarts the graphics.
  const again = () => { renderer.shadowMap.needsUpdate = true; draw(); };
  document.addEventListener('visibilitychange', () => document.hidden || again());
  canvas.addEventListener('webglcontextrestored', again);

  // ---------------------------------------------------------------- camera

  // tilt: angle above the board in degrees. 90 = from above. More than 90 goes over the top to
  // Black's side, and the squares keep their place on the screen: only the pieces lean the
  // other way. yaw turns the whole board.
  const view = { tilt: 60, yaw: 0 };
  let size = { w: 1, h: 1, slot: { x: 0, y: 0, w: 1, h: 1 } };
  const fitPoints = [];
  function setForm(f) {
    form = f; fitPoints.length = 0;
    for (const x of [-f.half, f.half]) for (const z of [-f.half, f.half]) fitPoints.push(new THREE.Vector3(x, 0, z), new THREE.Vector3(x, -BOARD_THICK, z));
    for (const z of [-3.5, 3.5]) fitPoints.push(new THREE.Vector3(0.5, HEIGHT.k, z), new THREE.Vector3(-0.5, HEIGHT.k, z), new THREE.Vector3(3.5, HEIGHT.r, z), new THREE.Vector3(-3.5, HEIGHT.r, z));
    frame.geometry.dispose(); frame.geometry = frameGeometry(f.half); renderer.shadowMap.needsUpdate = true;
    letters.scale.set(f.half, 1, f.half); drawLetters();
    camera.near = f.camera - 20; camera.far = f.camera + 20;
  }

  function aim() {
    const e = (view.tilt * Math.PI) / 180, y = (view.yaw * Math.PI) / 180, ce = Math.cos(e), se = Math.sin(e);
    camera.position.set(Math.sin(y) * ce, se, Math.cos(y) * ce).multiplyScalar(form.camera);
    // The derivative of the position by the tilt. Unlike a fixed "up", it has no jump at 90 degrees.
    camera.up.set(-Math.sin(y) * se, ce, -Math.cos(y) * se);
    camera.lookAt(0, 0, 0); camera.updateMatrixWorld(); camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    // Project the corners at focal length 1, then choose the focal length that fits the slot.
    let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
    for (const p of fitPoints) {
      const q = tmp.copy(p).applyMatrix4(camera.matrixWorldInverse), u = q.x / -q.z, v = -q.y / -q.z;
      x0 = Math.min(x0, u); x1 = Math.max(x1, u); y0 = Math.min(y0, v); y1 = Math.max(y1, v);
    }
    const s = size.slot, f = Math.min(s.w / (x1 - x0), s.h / (y1 - y0));
    camera.fov = (Math.atan(size.h / 2 / f) * 360) / Math.PI;
    camera.aspect = size.w / size.h;
    camera.setViewOffset(size.w, size.h, size.w / 2 + ((x0 + x1) / 2) * f - (s.x + s.w / 2), size.h / 2 + ((y0 + y1) / 2) * f - (s.y + s.h / 2), size.w, size.h);
  }
  function look(to, animate = true) {
    const a = { ...view };
    if (!animate) { Object.assign(view, to); return draw(); }
    // Turn the short way round.
    const dYaw = to.yaw === undefined ? 0 : ((to.yaw - a.yaw + 540) % 360) - 180;
    // Nothing to turn, as after each move with "Side by side". Without this line, the whole screen was drawn for 0.6 s.
    if (!dYaw && (to.tilt ?? a.tilt) === a.tilt && ![...tweens].some((w) => !w.local)) return;
    tween(TURN_MS, (t) => { view.yaw = a.yaw + dYaw * t; if (to.tilt !== undefined) view.tilt = a.tilt + (to.tilt - a.tilt) * t; });
  }
  const slotBox = () => { const r = slot.getBoundingClientRect(), c = canvas.getBoundingClientRect(); return { x: r.left - c.left, y: r.top - c.top, w: Math.max(40, r.width), h: Math.max(40, r.height) }; };
  let room = null, roomMove = 0;
  /**
   * Put the board into another place, { x, y, w, h } in page pixels, or null for its own place. An
   * open menu uses this: the whole board moves to the free part of the screen.
   */
  function setRoom(box, animate = true) {
    const mine = ++roomMove, a = { ...size.slot };
    room = box;
    if (!animate) { size.slot = room ?? slotBox(); return draw(); }
    tween(ROOM_MS, (t) => {
      if (mine !== roomMove) return;                  // a newer place has replaced this one
      const b = room ?? slotBox();
      for (const k of ['x', 'y', 'w', 'h']) size.slot[k] = a[k] + (b[k] - a[k]) * t;
    });
  }
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight, own = slotBox();
    if (!w || !h) return;
    size = { w, h, slot: room ?? own };
    // The board's own place decides about the slim frame, so the frame does not change when a menu opens.
    const f = Math.min(own.w, own.h) < SLIM_BELOW_PX ? SLIM : WIDE, ratio = Math.min(devicePixelRatio || 1, MAX_PIXEL_RATIO), now = renderer.getSize(new THREE.Vector2());
    if (f !== form || !fitPoints.length) setForm(f);
    // A new size throws the picture away, so set it only if it changed.
    if (now.x !== w || now.y !== h || renderer.getPixelRatio() !== ratio) { renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); }
    draw();
  }

  // ---------------------------------------------------------------- touch, pen and mouse

  const ray = new THREE.Raycaster(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), spot = new THREE.Vector3();
  /** A point of the board as page pixels inside the canvas. */
  const toPage = (x, y, z, c) => { spot.set(x, y, z).project(camera); return [((spot.x + 1) / 2) * c.width, ((1 - spot.y) / 2) * c.height]; };
  /**
   * What is under the finger. `over` is the square on the board. `near` lists the pieces and that
   * square, the nearest first, with the distance in squares.
   * The pieces are tall, so a head can cover the foot of the piece behind it. A test for "the first
   * body that the ray meets" then takes the king when the player means the pawn in front of him.
   * So measure on the screen instead: the distance from the finger to the line from the foot to the
   * top of each piece. It is 0 on the piece that the player sees there.
   */
  function hit(e) {
    const c = canvas.getBoundingClientRect(), px = e.clientX - c.left, py = e.clientY - c.top;
    aim(); camera.updateProjectionMatrix();
    const o = toPage(0, 0, 0, c), one = Math.hypot(...toPage(1, 0, 0, c).map((v, i) => v - o[i])), near = [];
    for (const [square, p] of alive) {
      const [ax, ay] = toPage(p.position.x, 0, p.position.z, c), [bx, by] = toPage(p.position.x, HEIGHT[p.type], p.position.z, c);
      const ex = bx - ax, ey = by - ay, t = Math.min(1, Math.max(0, ((px - ax) * ex + (py - ay) * ey) / (ex * ex + ey * ey + 1e-9)));
      const d = Math.hypot(px - ax - t * ex, py - ay - t * ey) / one;
      if (d < FOOT[p.type] + 0.08) near.push({ square, d });
    }
    ray.setFromCamera(new THREE.Vector2((px / c.width) * 2 - 1, 1 - (py / c.height) * 2), camera);
    const over = ray.ray.intersectPlane(ground, spot) ? toSquare(spot.x, spot.z) : null, ground2 = { x: spot.x, z: spot.z };
    if (over && !near.some((n) => n.square === over)) {
      const [x, z] = toXZ(over), [sx, sy] = toPage(x, 0, z, c);
      near.push({ square: over, d: Math.hypot(px - sx, py - sy) / one });
    }
    return { over, at: ground2, near: near.sort((a, b) => a.d - b.d) };
  }
  let hand = null;
  canvas.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button) return;
    const square = on.pick(hit(e).near);
    hand = square ? { id: e.pointerId, from: square, x: e.clientX, y: e.clientY, piece: alive.get(square), moving: false } : null;
    if (hand) try { canvas.setPointerCapture(e.pointerId); } catch { /* an old pointer id: a drag then ends at the edge */ }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!hand || e.pointerId !== hand.id) return;
    if (!hand.moving && Math.hypot(e.clientX - hand.x, e.clientY - hand.y) < DRAG_START_PX) return;
    hand.moving = true;
    const { over, at } = hit(e);
    place(hand.piece, Math.min(5, Math.max(-5, at.x)), DRAG_LIFT, Math.min(5, Math.max(-5, at.z)));
    if (over !== markState.hover) setMarks({ hover: over }); else ask();
  });
  const release = (e) => {
    if (!hand || e.pointerId !== hand.id) return;
    const h = hand; hand = null;
    if (!h.moving) return;
    const to = e.type === 'pointerup' ? hit(e).over : null;
    setMarks({ hover: null });
    if (!to || to === h.from || !on.drop(h.from, to)) { const [x, z] = toXZ(h.from); glide(h.piece, x, z, true); }
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);

  // ---------------------------------------------------------------- sets of materials

  function drawLetters() { letters.material.map?.dispose(); letters.material.map = lettersTexture(set.letters, form); letters.material.needsUpdate = true; }
  function setMaterials(name) {
    set = SETS[name] ?? SETS.wood;
    for (const m of [squares, frame]) m.material.dispose?.();
    squares.material = squaresMaterial(set); frame.material = frameMaterial(set);
    drawLetters();
    let i = 1;
    for (const p of alive.values()) { p.body.material.dispose(); p.body.material = pieceMaterial(set, p.side, i++); }
    draw();
  }

  /** Small pictures of the real pieces: { wP: 'data:...', ... } */
  function thumbnails() {
    const s = new THREE.Scene(), cam = new THREE.OrthographicCamera(0, 6, 2, 0, 0.1, 40), made = [];
    s.environment = scene.environment; s.environmentIntensity = 0.8;
    const l = new THREE.DirectionalLight('#fff1dc', 2.6); l.position.set(-5, 8, 9); s.add(l);
    [...'kqrbnp'].forEach((t, i) => [...'wb'].forEach((c, j) => {
      const m = new THREE.Mesh(shapes[t], pieceMaterial(set, c, i + 3)), k = 0.92 / HEIGHT.k * (t === 'p' ? 1.25 : t === 'k' || t === 'q' ? 1 : 1.12);
      m.scale.setScalar(k); m.rotation.set(0.16, t === 'n' ? Math.PI - 0.15 : 0, 0); m.position.set(i + 0.5, 1 - j + 0.05, 0);
      s.add(m); made.push([c + t.toUpperCase(), i, j, m]);
    }));
    cam.position.z = 20;
    const w = 6 * THUMB_PX, h = 2 * THUMB_PX, out = {}, ratio = renderer.getPixelRatio();
    renderer.setPixelRatio(1); renderer.setSize(w, h, false); renderer.render(s, cam);
    // Copy in the same task: the browser clears the drawing buffer after it shows a frame.
    for (const [code, i, j, m] of made) {
      const c = document.createElement('canvas'); c.width = c.height = THUMB_PX;
      c.getContext('2d').drawImage(canvas, i * THUMB_PX, j * THUMB_PX, THUMB_PX, THUMB_PX, 0, 0, THUMB_PX, THUMB_PX);
      out[code] = c.toDataURL('image/png'); m.material.dispose();
    }
    renderer.setPixelRatio(ratio); resize(); renderer.shadowMap.needsUpdate = true;
    return out;
  }

  new ResizeObserver(resize).observe(slot);
  new ResizeObserver(resize).observe(canvas);
  setNight(false); setMaterials('wood'); resize();
  return { show, setMarks, look, setMaterials, setNight, setRoom, hit, thumbnails, view, screenOf, renderNow: () => { tweens.forEach((w) => { w.step(1); w.done?.(); }); tweens.clear(); whole = true; aim(); render(); } };

  /** Page position of a square's centre, or of a point above it (the tests use it to click). */
  function screenOf(sq, height = 0) {
    aim(); camera.updateProjectionMatrix();
    const [x, z] = toXZ(sq), v = new THREE.Vector3(x, height, z).project(camera), c = canvas.getBoundingClientRect();
    return [c.left + ((v.x + 1) / 2) * c.width, c.top + ((1 - v.y) / 2) * c.height];
  }
}

// ---------------------------------------------------------------- helpers

/** The board's frame: a flat ring with a rounded outer edge. The squares lie inside it. */
function frameGeometry(half) {
  const r = (s, a, c) => { s.moveTo(-a + c, -a); s.lineTo(a - c, -a); s.quadraticCurveTo(a, -a, a, -a + c); s.lineTo(a, a - c); s.quadraticCurveTo(a, a, a - c, a); s.lineTo(-a + c, a); s.quadraticCurveTo(-a, a, -a, a - c); s.lineTo(-a, -a + c); s.quadraticCurveTo(-a, -a, -a + c, -a); return s; };
  const bevel = 0.05, s = r(new THREE.Shape(), half - bevel, 0.06), hole = new THREE.Path();
  hole.moveTo(-4, -4); hole.lineTo(-4, 4); hole.lineTo(4, 4); hole.lineTo(4, -4); hole.lineTo(-4, -4);
  s.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(s, { depth: BOARD_THICK - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4 });
  g.rotateX(-Math.PI / 2); g.translate(0, -BOARD_THICK + bevel, 0);
  return g;
}

/** a-h and 1-8 on the frame, upright for the player on each side. */
function lettersTexture(colour, { half, letters }) {
  const n = 2048, c = document.createElement('canvas'), g = c.getContext('2d'), u = n / (half * 2), mid = (4.06 + half) / 2 + 0.005;
  c.width = c.height = n;
  g.fillStyle = colour; g.globalAlpha = 0.85; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `600 ${letters * u}px "Barlow Semi Condensed", "Arial Narrow", sans-serif`;
  const put = (t, x, z, turn) => { g.save(); g.translate((x + half) * u, (z + half) * u); g.rotate(turn); g.fillText(t, 0, 0); g.restore(); };
  for (let i = 0; i < 8; i++) {
    put(FILES[i], i - 3.5, mid, 0); put(FILES[i], i - 3.5, -mid, Math.PI);
    put(String(8 - i), -mid, i - 3.5, 0); put(String(8 - i), mid, i - 3.5, Math.PI);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

function softDisc() {
  const n = 128, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = n;
  const r = g.createRadialGradient(n / 2, n / 2, n * 0.12, n / 2, n / 2, n / 2);
  r.addColorStop(0, 'rgba(0,0,0,.95)'); r.addColorStop(0.45, 'rgba(0,0,0,.55)'); r.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = r; g.fillRect(0, 0, n, n);
  return new THREE.CanvasTexture(c);
}

/** What the lacquer reflects: a dim room with three soft lamps. */
function studio(renderer) {
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide,
    vertexShader: 'varying vec3 v; void main(){ v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: 'varying vec3 v; void main(){ float h = normalize(v).y; gl_FragColor = vec4(mix(vec3(.10,.085,.07), vec3(.52,.55,.60), smoothstep(-.3,1.,h)), 1.); }' })));
  const lamp = (x, y, z, w, h, power, colour) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(colour).multiplyScalar(power), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  };
  lamp(-9, 8, 1, 5, 9, 14, '#ffe9c8'); lamp(9, 7, -2, 3, 8, 6, '#dcebff');
  // No lamp straight above: at a camera angle of 90 degrees the lacquer of the whole board would
  // reflect it into the camera. In version 1 it did, and dark squares got 49% brighter.
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, 0.02).texture;
  p.dispose();
  return t;
}
