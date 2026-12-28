// Geometry of the Staunton pieces.
// Unit of length: one board square = 1. The y axis points up, and y = 0 is the board.
//
// Pawn, rook, bishop, queen and king are bodies of revolution, so a 2D profile curve
// defines each of them. The knight and the bishop's cut head are not, so they come from
// an implicit field that is meshed when the page loads. No model files are necessary.

import * as THREE from '../vendor/three.module.js';

// ---------------------------------------------------------------- tunable values

const LATHE_SEGMENTS = 60;      // steps around the axis
const CURVE_STEPS = 8;          // points for each curve of a profile
const CREASE_COS = 0.80;        // a sharper corner than this (about 37 degrees) stays sharp
const KNIGHT_CELL = 0.0125;     // mesh resolution of the knight (smaller = finer, slower)
const BISHOP_CELL = 0.0085;
const HEAD_LONG = 1.26;         // the knight's head: factor for the length from the neck to the nose
const HEAD_TALL = 1.12;         // and for the height above the neck

/** Full height and foot radius of each piece, in squares. The touch test and the camera fit use them. */
/** How much larger each piece is than its drawing below. A phone needs it: version 2 looked small there. */
const SIZE = { p: 1.2, r: 1.14, n: 1.2, b: 1.2, q: 1.12, k: 1.12 };
const sized = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v * SIZE[k]]));

const DRAWN_HEIGHT = { p: 0.75, r: 0.93, n: 1.17, b: 1.34, q: 1.53, k: 1.82 };
const DRAWN_FOOT = { p: 0.265, r: 0.35, n: 0.35, b: 0.325, q: 0.375, k: 0.39 };
export const HEIGHT = sized(DRAWN_HEIGHT), FOOT = sized(DRAWN_FOOT);

// ---------------------------------------------------------------- profiles
// 'L r y' = straight line to (r, y).  'Q cr cy r y' = curve to (r, y) with one control point.

// The foot is the same shape on every piece, only the radius differs. This is what makes
// a Staunton set look like one family.
const foot = (R) => `L ${R - 0.015} 0 Q ${R} 0 ${R} .018 L ${R} .06 Q ${R} .085 ${R - 0.025} .09
  L ${R - 0.035} .095 Q ${R - 0.005} .125 ${R - 0.045} .165 Q ${R - 0.075} .19 ${R - 0.105} .193 L ${R - 0.112} .203`;

// From above a player sees little more than the heads. So each head has its own width and its
// own outline: pawn 0.142 (a plain ball), bishop 0.19 (pointed and cut), king 0.205 (a cross),
// queen 0.27 (a wide crown), rook 0.248 (a hollow tower with deep cuts; 0.29 looked too heavy). In version 1 the pawn and the bishop
// had nearly the same width, and so did the king and the queen.
const PROFILE = {
  p: `${foot(DRAWN_FOOT.p)} Q .108 .235 .083 .34 Q .075 .40 .073 .43 L .136 .441 Q .149 .454 .136 .467 L .086 .478
      Q .10 .49 .108 .502 Q .142 .535 .142 .60 Q .142 .665 .096 .708 Q .054 .744 0 .744`,
  r: `${foot(DRAWN_FOOT.r)} Q .20 .25 .182 .37 Q .172 .47 .176 .53 L .226 .545 Q .241 .56 .226 .575 L .200 .585
      Q .205 .62 .234 .65 L .248 .666 L .248 .782 L .172 .782 L .172 .70 L 0 .70`,
  b: `${foot(DRAWN_FOOT.b)} Q .143 .27 .110 .46 Q .096 .60 .092 .68 L .184 .694 Q .20 .71 .184 .726 L .126 .738
      Q .150 .75 .150 .765 Q .150 .78 .123 .787 L .086 .80 L 0 .80`,
  q: `${foot(DRAWN_FOOT.q)} Q .175 .29 .130 .54 Q .110 .72 .106 .84 L .196 .856 Q .214 .874 .196 .892 L .134 .904
      Q .166 .917 .166 .934 Q .166 .951 .131 .958 L .108 .968 Q .116 1.05 .162 1.16 Q .205 1.26 .268 1.338
      L .238 1.357 Q .185 1.30 .165 1.302 Q .125 1.36 .066 1.376 L .05 1.386 Q .084 1.405 .084 1.445 Q .084 1.528 0 1.53`,
  k: `${foot(DRAWN_FOOT.k)} Q .185 .30 .140 .58 Q .120 .78 .116 .92 L .208 .937 Q .226 .956 .208 .975 L .146 .988
      Q .178 1.002 .178 1.02 Q .178 1.038 .143 1.046 L .120 1.056 Q .126 1.13 .155 1.22 Q .188 1.32 .205 1.385
      Q .207 1.408 .188 1.412 L .174 1.416 Q .14 1.468 .072 1.482 L .055 1.49 Q .06 1.505 .05 1.53 L 0 1.53`,
  n: `${foot(DRAWN_FOOT.n)} Q .22 .225 .215 .24 L .205 .252 L 0 .252`,
};

function profilePoints(text) {
  const t = text.trim().split(/[\s]+/), pts = [new THREE.Vector2(0, 0)];
  for (let i = 0; i < t.length;) {
    const op = t[i++], last = pts[pts.length - 1];
    if (op === 'L') pts.push(new THREE.Vector2(+t[i++], +t[i++]));
    else {
      const cr = +t[i++], cy = +t[i++], r = +t[i++], y = +t[i++];
      for (let k = 1; k <= CURVE_STEPS; k++) {
        const u = k / CURVE_STEPS, v = 1 - u;
        pts.push(new THREE.Vector2(v * v * last.x + 2 * u * v * cr + u * u * r, v * v * last.y + 2 * u * v * cy + u * u * y));
      }
    }
  }
  return pts;
}

/**
 * Revolve a profile around the y axis.
 * three.js has LatheGeometry, but it smooths every corner, and a turned piece needs crisp
 * edges at its collars. So a corner sharper than CREASE_COS gets two rings of vertices.
 * `warp(theta, r, y)` can return a new [r, y], for the queen's coronet.
 */
function lathe(points, warp, dark) {
  const runs = [[points[0]]];
  for (let i = 1; i < points.length; i++) {
    const run = runs[runs.length - 1];
    run.push(points[i]);
    if (i + 1 < points.length) {
      const a = points[i].clone().sub(points[i - 1]).normalize(), b = points[i + 1].clone().sub(points[i]).normalize();
      if (a.dot(b) < CREASE_COS) runs.push([points[i]]);
    }
  }
  const pos = [], nor = [], idx = [], shade = [];
  // Distance from a point beside the profile to the profile: small distances mean a narrow corner.
  const gap = (x, y) => { let m = 1e9; for (let i = 0; i + 1 < points.length; i++) { const a = points[i], b = points[i + 1], ex = b.x - a.x, ey = b.y - a.y, t = clamp(((x - a.x) * ex + (y - a.y) * ey) / (ex * ex + ey * ey + 1e-12)); m = Math.min(m, Math.hypot(x - a.x - t * ex, y - a.y - t * ey)); } return m; };
  const open = (p, nx, ny) => { let o = 0; for (const h of [0.02, 0.045, 0.08]) o += Math.min(1, gap(p.x + nx * h, p.y + ny * h) / h) / 3; return 0.45 + 0.55 * o; };
  const at = (p, s) => {
    const th = (s / LATHE_SEGMENTS) * Math.PI * 2;
    const [r, y] = warp ? warp(th, p.x, p.y) : [p.x, p.y];
    return new THREE.Vector3(Math.sin(th) * r, y, Math.cos(th) * r);
  };
  const du = new THREE.Vector3(), dv = new THREE.Vector3();
  for (const run of runs) {
    const base = pos.length / 3, W = LATHE_SEGMENTS + 1;
    run.forEach((p, i) => {
      const lo = run[Math.max(0, i - 1)], hi = run[Math.min(run.length - 1, i + 1)], l = Math.hypot(hi.x - lo.x, hi.y - lo.y) || 1;
      const o = open(p, (hi.y - lo.y) / l, -(hi.x - lo.x) / l), gapMark = dark ? 1 - dark(p.x, p.y) : 0;
      for (let s = 0; s < W; s++) {
        const P = at(p, s);
        du.subVectors(at(hi, s), at(lo, s));
        // On the axis the ring has no width, so take the direction around from the angle.
        const th = (s / LATHE_SEGMENTS) * Math.PI * 2;
        if (warp) dv.subVectors(at(p, s + 0.5), at(p, s - 0.5));
        if (!warp || dv.lengthSq() < 1e-10) dv.set(Math.cos(th), 0, -Math.sin(th));
        dv.normalize();
        const n = new THREE.Vector3().crossVectors(dv, du).normalize();
        pos.push(P.x, P.y, P.z); nor.push(n.x, n.y, n.z); shade.push(o, gapMark);
      }
    });
    for (let i = 0; i + 1 < run.length; i++)
      for (let s = 0; s < LATHE_SEGMENTS; s++) {
        const a = base + i * W + s, b = a + 1, c = a + W, d = c + 1;
        idx.push(a, b, c, b, d, c);
      }
  }
  return geometry(pos, nor, idx, shade);
}

// Real light hardly reaches a corner under a collar, the cut of the bishop or the hollow of the
// rook. These places are what makes a piece easy to recognise, so the geometry marks them.
function geometry(pos, nor, idx, shade) {
  const g = new THREE.BufferGeometry();
  // Two values for each vertex. x: open (1) or deep in a corner (0). y: 1 inside a carved gap.
  g.setAttribute('aShade', new THREE.Float32BufferAttribute(shade ?? new Float32Array(pos.length / 3 * 2).map((_, i) => 1 - (i % 2)), 2));
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

function merge(parts) {
  const pos = [], nor = [], idx = [], shade = [];
  for (const g of parts) {
    const base = pos.length / 3, p = g.attributes.position, n = g.attributes.normal, d = g.attributes.aShade;
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); shade.push(d ? d.getX(i) : 1, d ? d.getY(i) : 0); }
    if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(base + g.index.getX(i));
    else for (let i = 0; i < p.count; i++) idx.push(base + i);
  }
  return geometry(pos, nor, idx, shade);
}

// ---------------------------------------------------------------- implicit surfaces

/**
 * Mesh the surface f = 0 (f < 0 is inside) with "surface nets": one vertex for each grid
 * cell that the surface crosses, placed at the mean of the crossings on the cell's edges.
 * The normals come from the gradient of f, so the shading is smoother than the grid.
 */
function surfaceNets(f, lo, hi, cell, dark) {
  const n = [0, 1, 2].map((k) => Math.ceil((hi[k] - lo[k]) / cell) + 1), [nx, ny, nz] = n;
  const val = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++)
    val[id(i, j, k)] = f(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell);
  const vert = new Int32Array(nx * ny * nz).fill(-1), pos = [], nor = [], idx = [], shade = [], h = cell * 0.7;
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let c = 0, x = 0, y = 0, z = 0;
    const edge = (a, b, c0, d) => {
      const va = val[id(i + a, j + b, k + c0)];
      const vb = val[id(i + a + (d === 0), j + b + (d === 1), k + c0 + (d === 2))];
      if ((va < 0) === (vb < 0)) return;
      const t = va / (va - vb); c++;
      x += a + (d === 0 ? t : 0); y += b + (d === 1 ? t : 0); z += c0 + (d === 2 ? t : 0);
    };
    for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) { edge(0, a, b, 0); edge(a, 0, b, 1); edge(a, b, 0, 2); }
    if (!c) continue;
    const X = lo[0] + (i + x / c) * cell, Y = lo[1] + (j + y / c) * cell, Z = lo[2] + (k + z / c) * cell;
    vert[id(i, j, k)] = pos.length / 3;
    pos.push(X, Y, Z);
    const g = [f(X + h, Y, Z) - f(X - h, Y, Z), f(X, Y + h, Z) - f(X, Y - h, Z), f(X, Y, Z + h) - f(X, Y, Z - h)];
    const l = Math.hypot(...g) || 1;
    nor.push(g[0] / l, g[1] / l, g[2] / l);
    // Walk out along the normal. Where f grows more slowly than the way, another wall is near.
    let o = 0;
    for (const w of [0.018, 0.036]) o += clamp(f(X + (g[0] / l) * w, Y + (g[1] / l) * w, Z + (g[2] / l) * w) / (w * Math.min(1.2, l / (2 * h)))) / 2;
    shade.push(0.25 + 0.75 * o, dark ? 1 - dark(X, Y, Z) : 0);
  }
  const quad = (a, b, c, d, flip) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const v = val[id(i, j, k)] < 0;
    if (v !== val[id(i + 1, j, k)] < 0) quad(vert[id(i, j - 1, k - 1)], vert[id(i, j, k - 1)], vert[id(i, j, k)], vert[id(i, j - 1, k)], !v);
    if (v !== val[id(i, j + 1, k)] < 0) quad(vert[id(i - 1, j, k - 1)], vert[id(i - 1, j, k)], vert[id(i, j, k)], vert[id(i, j, k - 1)], !v);
    if (v !== val[id(i, j, k + 1)] < 0) quad(vert[id(i - 1, j - 1, k)], vert[id(i, j - 1, k)], vert[id(i, j, k)], vert[id(i - 1, j, k)], !v);
  }
  return geometry(pos, nor, idx, shade);
}

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const smax = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * 0.25; };

/** The bishop's head: a pointed egg with the wide slanted cut of a mitre, and a ball on top. */
function bishopHead() {
  // The cut starts inside the head and leaves it at the right shoulder, 50 degrees above the
  // horizontal. So it is open to the side and to the top, and both players see it.
  const P = [0.005, 0.985], ux = Math.cos(0.87), uy = Math.sin(0.87), HALF = 0.032;
  const f = (x, y, z) => {
    const v = clamp((y - 0.79) / 0.46), r = 0.19 * Math.pow(Math.sin(Math.PI * Math.pow(v, 0.56)), 0.8) + 0.006;
    let d = Math.max(Math.hypot(x, z) - r, 0.788 - y, y - 1.25);
    d = Math.min(d, Math.hypot(x, y - 1.285, z) - 0.054);
    const along = (x - P[0]) * ux + (y - P[1]) * uy, across = Math.abs((x - P[0]) * uy - (y - P[1]) * ux);
    return smax(d, -Math.max(across - HALF, -along), 0.012);
  };
  const inCut = (x, y) => {
    const along = (x - P[0]) * ux + (y - P[1]) * uy, across = Math.abs((x - P[0]) * uy - (y - P[1]) * ux);
    return along > -0.012 && across < HALF + 0.004 ? 0 : 1;
  };
  return surfaceNets(f, [-0.215, 0.77, -0.215], [0.215, 1.36, 0.215], BISHOP_CELL, inCut);
}

// Outline of the knight from the side, counter-clockwise from the front of the foot. x points to the
// nose. The outline goes below the top of the foot, so that the neck does not get thin where they meet.
const KNIGHT_OUTLINE = [
  [.20, .12], [.215, .235], [.245, .33], [.238, .43], [.185, .52], [.128, .585], [.118, .63], [.165, .628], [.228, .592], [.285, .562],
  [.335, .575], [.362, .618], [.366, .668], [.335, .728], [.283, .79], [.232, .862], [.19, .925], [.172, .965],
  [.165, 1.02], [.138, 1.092], [.098, 1.03], [.062, .992], [-.01, .985], [-.10, .945], [-.185, .868], [-.242, .765], [-.268, .645],
  [-.268, .52], [-.25, .40], [-.232, .30], [-.225, .235], [-.21, .12],
];

function knightBody() {
  const curve = new THREE.CatmullRomCurve3(KNIGHT_OUTLINE.map(([x, y]) => new THREE.Vector3(x, y, 0)), true, 'centripetal');
  const poly = curve.getSpacedPoints(190).map((p) => [p.x, p.y]);
  // Signed distance to the outline (> 0 inside) on a 2D grid. The outline does not depend on z,
  // so one 2D table replaces a polygon test for every 3D sample.
  const G = 0.006, X0 = -0.36, Y0 = 0.10, NX = 134, NY = 180;
  let D = new Float32Array(NX * NY);
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    const x = X0 + i * G, y = Y0 + j * G; let best = 1e9, inside = false;
    for (let a = 0, b = poly.length - 1; a < poly.length; b = a++) {
      const [x1, y1] = poly[a], [x2, y2] = poly[b], ex = x2 - x1, ey = y2 - y1;
      const t = clamp(((x - x1) * ex + (y - y1) * ey) / (ex * ex + ey * ey + 1e-12));
      best = Math.min(best, (x - x1 - t * ex) ** 2 + (y - y1 - t * ey) ** 2);
      if ((y1 > y) !== (y2 > y) && x < ((x2 - x1) * (y - y1)) / (y2 - y1) + x1) inside = !inside;
    }
    D[j * NX + i] = Math.sqrt(best) * (inside ? 1 : -1);
  }
  // A few blur passes remove the hard ridge where the distances to two edges are equal.
  for (let pass = 0; pass < 5; pass++) {
    const B = D.slice();
    for (let j = 1; j < NY - 1; j++) for (let i = 1; i < NX - 1; i++) {
      const c = j * NX + i, w = smooth(0.012, 0.05, D[c]);
      B[c] = D[c] * (1 - w) + w * (D[c] * 4 + (D[c - 1] + D[c + 1] + D[c - NX] + D[c + NX]) * 2 + D[c - NX - 1] + D[c - NX + 1] + D[c + NX - 1] + D[c + NX + 1]) / 16;
    }
    D = B;
  }
  const dist = (x, y) => {
    const u = clamp((x - X0) / G, 0, NX - 1.001), v = clamp((y - Y0) / G, 0, NY - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, c = j * NX + i;
    return (D[c] * (1 - a) + D[c + 1] * a) * (1 - b) + (D[c + NX] * (1 - a) + D[c + NX + 1] * a) * b;
  };
  const bump = (x, y, cx, cy, r) => Math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / (r * r));
  // Distance to a line segment, for the carved lines.
  const line = (x, y, x1, y1, x2, y2) => {
    const ex = x2 - x1, ey = y2 - y1, t = clamp(((x - x1) * ex + (y - y1) * ey) / (ex * ex + ey * ey));
    return Math.hypot(x - x1 - t * ex, y - y1 - t * ey);
  };
  const groove = (d, w) => Math.exp(-(d * d) / (w * w));

  // Half thickness and edge radius at each point of the side view.
  const shape = (x, y) => {
    const d = dist(x, y);
    let T = 0.205 - 0.075 * smooth(0.26, 0.62, y) - 0.012 * smooth(0.62, 0.9, y);  // neck, wide at the foot
    let R = 0.13;
    const muzzle = smooth(0.13, 0.33, x) * smooth(0.50, 0.60, y);
    T -= 0.052 * muzzle; R -= 0.06 * muzzle;
    T += 0.026 * smooth(0.135, 0.095, Math.hypot(x - 0.118, (y - 0.755) * 1.05)) * smooth(0.6, 0.66, y);  // cheek
    const ear = smooth(0.955, 1.0, y);
    T -= 0.035 * ear; R -= 0.085 * ear;
    // Mane: a raised band along the back of the neck, cut by slanted grooves.
    const back = smooth(0.30, 0.40, y) * smooth(0.10, 0.02, x + 0.55 * (y - 0.75) * smooth(0.75, 1, y));
    const band = back * smooth(0.125, 0.088, d) * smooth(-0.02, 0.01, d);
    T += 0.014 * band;
    const along = y * 0.86 - x * 0.5;
    T -= 0.018 * band * Math.pow(0.5 + 0.5 * Math.cos((along + d * 1.1) * 74), 3);
    // Carved lines and the eye.
    T -= 0.030 * groove(line(x, y, 0.40, 0.628, 0.262, 0.668), 0.0095);                        // mouth
    T -= 0.026 * bump(x, y, 0.326, 0.692, 0.019);                                              // nostril
    T -= 0.020 * groove(Math.abs(Math.hypot((x - 0.196) * 0.9, y - 0.838) - 0.036), 0.011);    // eye socket
    T += 0.020 * bump(x, y, 0.196, 0.838, 0.022);                                              // eye
    T -= 0.012 * groove(line(x, y, 0.215, 0.60, 0.150, 0.70), 0.016) * smooth(0.55, 0.62, y);  // jaw
    // The same lines once more, as a colour: without them the head of a dark knight is one dark shape.
    const drawn = Math.max(0.75 * band * Math.pow(0.5 + 0.5 * Math.cos((along + d * 1.1) * 74), 4), groove(line(x, y, 0.40, 0.628, 0.262, 0.668), 0.009),
      0.9 * bump(x, y, 0.326, 0.692, 0.013), 0.8 * groove(Math.abs(Math.hypot((x - 0.196) * 0.9, y - 0.838) - 0.032), 0.009), 0.55 * groove(line(x, y, 0.215, 0.60, 0.150, 0.70), 0.012) * smooth(0.55, 0.62, y));
    return [d, Math.max(T, 0.02), Math.max(R, 0.03), drawn];
  };
  // shape() does not depend on z, so keep the last column: the sampler walks x first.
  const cache = new Map();
  // The head is longer and a little larger than the drawing above: the space stretches around it,
  // so the eye, the mouth and the nostril move with it.
  const unstretch = (x, y) => {
    const up = smooth(0.50, 0.62, y);
    return [x > 0.08 ? 0.08 + (x - 0.08) / (1 + (HEAD_LONG - 1) * up) : x, y > 0.55 ? 0.55 + (y - 0.55) / HEAD_TALL : y];
  };
  const f = (x0, y0, z) => {
    const [x, y] = unstretch(x0, y0);
    const key = Math.round(x * 1e5) * 4e5 + Math.round(y * 1e5);
    let s = cache.get(key); if (!s) cache.set(key, s = shape(x, y));
    const [d, T, R] = s, e = 1 - Math.min(d / R, 1);
    let v = (Math.sqrt((z / T) ** 2 + e * e) - 1) * Math.min(T, R);
    v = smax(v, (y - 0.985) * 0.55 - Math.abs(z) + 0.004, 0.012);   // the gap between the two ears
    return Math.max(v, 0.238 - y);
  };
  return surfaceNets(f, [-0.31, 0.21, -0.24], [0.48, 1.20, 0.24], KNIGHT_CELL, (x, y) => 1 - shape(...unstretch(x, y))[3]);
}

// ---------------------------------------------------------------- details

/** The king's cross: four flared arms with a bevel, wide enough to read on a phone. */
function cross() {
  const s = new THREE.Shape(), a = 0.028, b = 0.056, L = 0.122, y = 0.158, top = 0.274;   // half widths, height of the arms
  s.moveTo(-0.05, 0); s.lineTo(0.05, 0); s.quadraticCurveTo(a, 0.06, a, y - a);
  s.quadraticCurveTo(0.075, y - a, L, y - b); s.lineTo(L, y + b); s.quadraticCurveTo(0.075, y + a, a, y + a);
  s.quadraticCurveTo(a, 0.225, b, top); s.lineTo(-b, top); s.quadraticCurveTo(-a, 0.225, -a, y + a);
  s.quadraticCurveTo(-0.075, y + a, -L, y + b); s.lineTo(-L, y - b); s.quadraticCurveTo(-0.075, y - a, -a, y - a);
  s.quadraticCurveTo(-a, 0.06, -0.05, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.014, bevelSize: 0.010, bevelSegments: 3, curveSegments: 8 });
  g.translate(0, 1.522, -0.025);
  return g;
}

/** The rook's battlements: a ring that deep gaps cut into blocks. */
function battlements() {
  const parts = [], count = 6, gap = 0.47;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + gap / 2, b = ((i + 1) / count) * Math.PI * 2 - gap / 2, s = new THREE.Shape();
    s.absarc(0, 0, 0.242, a, b, false); s.absarc(0, 0, 0.178, b, a, true); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.142, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2, curveSegments: 10 });
    g.rotateX(-Math.PI / 2); g.translate(0, 0.782, 0);
    parts.push(g);
  }
  return parts;
}
// The floor and the wall inside the tower are dark, as in a deep hole.
const hollow = (r, y) => (r <= 0.1721 && y > 0.68 && y < 0.79 ? 0.45 : 1);

// The dome behind the king's cross and the dish inside the queen's crown are a little darker, so
// that the cross, the points and the ball stand out from above.
const dome = (r, y) => (y > 1.414 && r > 0.062 ? 0.7 : 1);
const dish = (r, y) => (y > 1.296 && y < 1.384 && r < 0.2 ? 0.62 : 1);

// The queen's crown: eight clear points, cut into the rim only (weight 1 at the rim, 0 below it).
const coronet = (th, r, y) => {
  const w = smooth(1.21, 1.338, y) * smooth(0.18, 0.23, r), c = 0.5 - 0.5 * Math.cos(th * 8);
  return [r - 0.022 * w * c, y - 0.118 * w * Math.pow(c, 1.25)];
};

/** Build the six geometries. This takes a fraction of a second. */
export function buildPieces() {
  const turn = (k, warp, dark) => lathe(profilePoints(PROFILE[k]), warp, dark);
  const made = {
    p: turn('p'),
    r: merge([turn('r', null, hollow), ...battlements()]),
    n: merge([turn('n'), knightBody()]),
    b: merge([turn('b'), bishopHead()]),
    q: turn('q', coronet, dish),
    k: merge([turn('k', null, dome), cross()]),
  };
  for (const k in made) made[k].scale(SIZE[k], SIZE[k], SIZE[k]);
  return made;
}
