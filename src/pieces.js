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
const BISHOP_CELL = 0.0115;

/** Full height of each piece, in squares. The pick volume and the camera fit use it. */
export const HEIGHT = { p: 0.86, r: 0.96, n: 1.10, b: 1.26, q: 1.46, k: 1.68 };
/** Radius of the foot, in squares. */
export const FOOT = { p: 0.29, r: 0.335, n: 0.345, b: 0.33, q: 0.37, k: 0.385 };

// ---------------------------------------------------------------- profiles
// 'L r y' = straight line to (r, y).  'Q cr cy r y' = curve to (r, y) with one control point.

// The foot is the same shape on every piece, only the radius differs. This is what makes
// a Staunton set look like one family.
const foot = (R) => `L ${R - 0.015} 0 Q ${R} 0 ${R} .018 L ${R} .06 Q ${R} .085 ${R - 0.025} .09
  L ${R - 0.035} .095 Q ${R - 0.005} .125 ${R - 0.045} .165 Q ${R - 0.075} .19 ${R - 0.105} .193 L ${R - 0.112} .203`;

const PROFILE = {
  p: `${foot(FOOT.p)} Q .125 .25 .098 .40 Q .088 .47 .086 .50 L .158 .512 Q .172 .526 .158 .54 L .10 .553
      Q .118 .566 .128 .582 Q .176 .62 .176 .69 Q .176 .765 .118 .815 Q .066 .86 0 .86`,
  r: `${foot(FOOT.r)} Q .185 .26 .172 .40 Q .165 .52 .172 .60 L .225 .615 Q .24 .63 .225 .645 L .20 .655
      Q .205 .69 .235 .715 L .245 .73 L .245 .842 L .165 .842 L .165 .80 L 0 .80`,
  b: `${foot(FOOT.b)} Q .145 .27 .112 .46 Q .098 .60 .094 .68 L .178 .694 Q .194 .71 .178 .726 L .128 .738
      Q .152 .75 .152 .765 Q .152 .78 .125 .787 L .088 .80 L 0 .80`,
  q: `${foot(FOOT.q)} Q .175 .29 .132 .54 Q .112 .72 .108 .84 L .20 .856 Q .218 .874 .20 .892 L .138 .904
      Q .17 .917 .17 .934 Q .17 .951 .135 .958 L .112 .968 Q .12 1.04 .158 1.14 Q .195 1.24 .232 1.318
      L .205 1.335 Q .165 1.29 .15 1.292 Q .12 1.36 .058 1.378 L .046 1.386 Q .072 1.405 .066 1.43 Q .052 1.462 0 1.462`,
  k: `${foot(FOOT.k)} Q .185 .30 .142 .58 Q .122 .78 .118 .92 L .212 .937 Q .23 .956 .212 .975 L .148 .988
      Q .182 1.002 .182 1.02 Q .182 1.038 .145 1.046 L .122 1.056 Q .13 1.13 .165 1.22 Q .205 1.32 .222 1.385
      Q .224 1.408 .205 1.412 L .19 1.416 Q .15 1.468 .062 1.482 L .045 1.49 Q .05 1.505 .04 1.52 L 0 1.52`,
  n: `${foot(FOOT.n)} Q .22 .225 .215 .24 L .205 .252 L 0 .252`,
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
function lathe(points, warp) {
  const runs = [[points[0]]];
  for (let i = 1; i < points.length; i++) {
    const run = runs[runs.length - 1];
    run.push(points[i]);
    if (i + 1 < points.length) {
      const a = points[i].clone().sub(points[i - 1]).normalize(), b = points[i + 1].clone().sub(points[i]).normalize();
      if (a.dot(b) < CREASE_COS) runs.push([points[i]]);
    }
  }
  const pos = [], nor = [], idx = [];
  const at = (p, s) => {
    const th = (s / LATHE_SEGMENTS) * Math.PI * 2;
    const [r, y] = warp ? warp(th, p.x, p.y) : [p.x, p.y];
    return new THREE.Vector3(Math.sin(th) * r, y, Math.cos(th) * r);
  };
  const du = new THREE.Vector3(), dv = new THREE.Vector3();
  for (const run of runs) {
    const base = pos.length / 3, W = LATHE_SEGMENTS + 1;
    run.forEach((p, i) => {
      const lo = run[Math.max(0, i - 1)], hi = run[Math.min(run.length - 1, i + 1)];
      for (let s = 0; s < W; s++) {
        const P = at(p, s);
        du.subVectors(at(hi, s), at(lo, s));
        // On the axis the ring has no width, so take the direction around from the angle.
        const th = (s / LATHE_SEGMENTS) * Math.PI * 2;
        if (warp) dv.subVectors(at(p, s + 0.5), at(p, s - 0.5));
        if (!warp || dv.lengthSq() < 1e-10) dv.set(Math.cos(th), 0, -Math.sin(th));
        dv.normalize();
        const n = new THREE.Vector3().crossVectors(dv, du).normalize();
        pos.push(P.x, P.y, P.z); nor.push(n.x, n.y, n.z);
      }
    });
    for (let i = 0; i + 1 < run.length; i++)
      for (let s = 0; s < LATHE_SEGMENTS; s++) {
        const a = base + i * W + s, b = a + 1, c = a + W, d = c + 1;
        idx.push(a, b, c, b, d, c);
      }
  }
  return geometry(pos, nor, idx);
}

function geometry(pos, nor, idx) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

function merge(parts) {
  const pos = [], nor = [], idx = [];
  for (const g of parts) {
    const base = pos.length / 3, p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); }
    if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(base + g.index.getX(i));
    else for (let i = 0; i < p.count; i++) idx.push(base + i);
  }
  return geometry(pos, nor, idx);
}

// ---------------------------------------------------------------- implicit surfaces

/**
 * Mesh the surface f = 0 (f < 0 is inside) with "surface nets": one vertex for each grid
 * cell that the surface crosses, placed at the mean of the crossings on the cell's edges.
 * The normals come from the gradient of f, so the shading is smoother than the grid.
 */
function surfaceNets(f, lo, hi, cell) {
  const n = [0, 1, 2].map((k) => Math.ceil((hi[k] - lo[k]) / cell) + 1), [nx, ny, nz] = n;
  const val = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++)
    val[id(i, j, k)] = f(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell);
  const vert = new Int32Array(nx * ny * nz).fill(-1), pos = [], nor = [], idx = [], h = cell * 0.7;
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
  return geometry(pos, nor, idx);
}

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const smax = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * 0.25; };

/** The bishop's head: a pointed egg with the slanted cut of a mitre, and a small ball on top. */
function bishopHead() {
  const f = (x, y, z) => {
    const v = clamp((y - 0.79) / 0.40), r = 0.178 * Math.pow(Math.sin(Math.PI * Math.pow(v, 0.62)), 0.72) + 0.004;
    let d = Math.max(Math.hypot(x, z) - r, 0.788 - y, y - 1.19);
    d = Math.min(d, Math.hypot(x, y - 1.205, z) - 0.046);
    // The cut: a thin slab, tilted 52 degrees, that stops before the far side of the head.
    const c = 0.62, s = 0.785, u = (x - 0.035) * c - (y - 1.03) * -s * 0.62 - 0.03, w = -(x - 0.035) * s * 0.9 + (y - 1.03) * c;
    const slab = Math.max(Math.abs(w) - 0.0165, -u - 0.02);
    return smax(d, -slab, 0.008);
  };
  return surfaceNets(f, [-0.2, 0.77, -0.2], [0.2, 1.27, 0.2], BISHOP_CELL);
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
    return [d, Math.max(T, 0.02), Math.max(R, 0.03)];
  };
  // shape() does not depend on z, so keep the last column: the sampler walks x first.
  const cache = new Map();
  const f = (x, y, z) => {
    const key = Math.round(x * 1e5) * 4e5 + Math.round(y * 1e5);
    let s = cache.get(key); if (!s) cache.set(key, s = shape(x, y));
    const [d, T, R] = s, e = 1 - Math.min(d / R, 1);
    let v = (Math.sqrt((z / T) ** 2 + e * e) - 1) * Math.min(T, R);
    v = smax(v, (y - 0.985) * 0.55 - Math.abs(z) + 0.004, 0.012);   // the gap between the two ears
    return Math.max(v, 0.238 - y);
  };
  return surfaceNets(f, [-0.31, 0.21, -0.24], [0.41, 1.13, 0.24], KNIGHT_CELL);
}

// ---------------------------------------------------------------- details

/** The king's cross: four flared arms with a bevel. */
function cross() {
  const s = new THREE.Shape(), a = 0.017, b = 0.036, L = 0.068, y = 0.105, top = 0.172;
  s.moveTo(-0.034, 0); s.lineTo(0.034, 0); s.quadraticCurveTo(a, 0.05, a, y - a);
  s.quadraticCurveTo(0.045, y - a, L, y - b); s.lineTo(L, y + b); s.quadraticCurveTo(0.045, y + a, a, y + a);
  s.quadraticCurveTo(a, 0.145, b, top); s.lineTo(-b, top); s.quadraticCurveTo(-a, 0.145, -a, y + a);
  s.quadraticCurveTo(-0.045, y + a, -L, y + b); s.lineTo(-L, y - b); s.quadraticCurveTo(-0.045, y - a, -a, y - a);
  s.quadraticCurveTo(-a, 0.05, -0.034, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.008, bevelSegments: 3, curveSegments: 8 });
  g.translate(0, 1.512, -0.011);
  return g;
}

/** The rook's battlements: a ring that six gaps cut into blocks. */
function battlements() {
  const parts = [], count = 6, gap = 0.30;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + gap / 2, b = ((i + 1) / count) * Math.PI * 2 - gap / 2, s = new THREE.Shape();
    s.absarc(0, 0, 0.239, a, b, false); s.absarc(0, 0, 0.171, b, a, true); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.112, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2, curveSegments: 10 });
    g.rotateX(-Math.PI / 2); g.translate(0, 0.842, 0);
    parts.push(g);
  }
  return parts;
}

// The queen's coronet: nine scallops, cut into the rim only (weight 1 at the rim, 0 below it).
const coronet = (th, r, y) => {
  const w = smooth(1.235, 1.318, y) * smooth(0.17, 0.20, r), c = 0.5 - 0.5 * Math.cos(th * 9);
  return [r - 0.004 * w * c, y - 0.062 * w * Math.pow(c, 1.6)];
};

/** Build the six geometries. This takes a fraction of a second. */
export function buildPieces() {
  const turn = (k, warp) => lathe(profilePoints(PROFILE[k]), warp);
  return {
    p: turn('p'),
    r: merge([turn('r'), ...battlements()]),
    n: merge([turn('n'), knightBody()]),
    b: merge([turn('b'), bishopHead()]),
    q: turn('q', coronet),
    k: merge([turn('k'), cross()]),
  };
}
