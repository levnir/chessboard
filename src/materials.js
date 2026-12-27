// Procedural wood and marble.
//
// The colour is a function of the 3D position inside the body, as in a real block of wood:
// the grain runs through the piece and does not stop at an edge. It also stays sharp at any
// zoom, and there are no image files to load.

import * as THREE from '../vendor/three.module.js';

// ---------------------------------------------------------------- colours of the sets

export const SETS = {
  wood: {
    label: 'Wood',
    kind: 0,
    white: ['#e6bf83', '#c99a5c'], black: ['#3a2117', '#1a0e09'],      // [base, grain]
    light: ['#c8965a', '#a87238'], dark: ['#6b3d22', '#442413'],        // squares
    frame: ['#5a3420', '#341c10'], line: '#d6ac74', letters: '#e9c68f',
    gloss: 0.55, rough: 0.42,
  },
  marble: {
    label: 'Marble',
    kind: 1,
    white: ['#f1ede4', '#a9a294'], black: ['#23282a', '#9aa5a3'],
    light: ['#d9d3c6', '#a39c8d'], dark: ['#667472', '#a9b5b1'],
    frame: ['#2c3335', '#7f8c8a'], line: '#d9d3c6', letters: '#e6e1d6',
    gloss: 0.9, rough: 0.24,
  },
};

const NOISE = /* glsl */`
  uniform vec3 uA, uB, uC, uD, uShift; uniform float uKind, uMode;
  varying vec3 vSolid;
  float h31(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  float vnoise(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  float fbm(vec3 p) { return .55 * vnoise(p) + .28 * vnoise(p * 2.1 + 5.) + .17 * vnoise(p * 4.3 + 11.); }
  // y is the direction of the grain. Returns 0 (base colour) to 1 (grain colour).
  float wood(vec3 p) {
    vec3 q = vec3(p.x, p.y * .22, p.z);
    float r = length(p.xz + vec2(1.9, 1.1) + .22 * vec2(vnoise(q * 2.3), vnoise(q * 2.3 + 9.))) * 8.5 + .8 * vnoise(q * 3.);
    float ring = fract(r); ring = smoothstep(.05, .82, ring) * (1. - smoothstep(.86, 1., ring));
    float fibre = vnoise(vec3(p.x * 60., p.y * 3.2, p.z * 60.)), pore = smoothstep(.72, .95, vnoise(vec3(p.x * 95., p.y * 7., p.z * 95.)));
    return clamp(ring * .62 + fibre * .30 + pore * .22 - .06, 0., 1.);
  }
  float marble(vec3 p) {
    float w = fbm(p * 1.7) * 3.4, v = abs(sin(dot(p, vec3(1.5, 1.1, 1.9)) * 1.5 + w * 2.1));
    float thin = pow(1. - v, 12.), cloud = smoothstep(.35, .8, fbm(p * 1.1 + 20.));
    return clamp(thin * .85 + cloud * .20, 0., 1.);
  }
  vec3 solid(vec3 p, vec3 a, vec3 b) { return mix(a, b, uKind < .5 ? wood(p) : marble(p)); }
`;

// uMode 0: a piece. 1: the 64 squares. 2: the frame.
const COLOUR = /* glsl */`
  vec3 tone; vec3 s = vSolid;
  if (uMode < .5) tone = solid(s * 1.25 + uShift, uA, uB);
  else if (uMode < 1.5) {
    vec2 cell = floor(s.xz), in1 = fract(s.xz) - .5;
    float odd = mod(cell.x + cell.y, 2.), id = h31(vec3(cell, 3.)) * 40.;
    // Each square is its own piece of veneer: a new place in the block, the grain toward the players.
    vec3 p = vec3(s.x * .9 + id, s.z + id * 1.7, id * .37);
    tone = odd > .5 ? solid(p, uC, uD) : solid(p, uA, uB);
    tone *= .93 + .14 * h31(vec3(cell, 9.));
    float edge = max(abs(in1.x), abs(in1.y));
    tone *= 1. - .35 * smoothstep(.488, .5, edge);
  } else {
    bool side = abs(s.x) > abs(s.z);           // mitred corners: the grain follows each rail
    vec3 p = side ? vec3(s.x, s.z, s.y) : vec3(s.z, s.x, s.y);
    tone = solid(p * vec3(1.3, .8, 1.3) + (side ? 4. : 9.) * sign(side ? s.x : s.z), uA, uB);
    float m = max(abs(s.x), abs(s.z)), n = min(abs(s.x), abs(s.z));
    tone *= 1. - .4 * smoothstep(.012, .0, m - n);
    if (s.y > -.01) tone = mix(tone, uC, smoothstep(4.035, 4.045, m) * (1. - smoothstep(4.075, 4.085, m)));
  }
  diffuseColor.rgb *= tone;
`;

function solidMaterial(set, mode, colours, shift = 0) {
  const m = new THREE.MeshPhysicalMaterial({ roughness: set.rough, clearcoat: set.gloss, clearcoatRoughness: 0.22, envMapIntensity: 1 });
  const c = colours.map((x) => new THREE.Color(x)), pad = new THREE.Color('#000');
  const u = { uA: { value: c[0] }, uB: { value: c[1] }, uC: { value: c[2] ?? pad }, uD: { value: c[3] ?? pad },
    uShift: { value: new THREE.Vector3(shift * 1.31, shift * 2.17, shift * 0.73) }, uKind: { value: set.kind }, uMode: { value: mode } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSolid;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSolid = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + NOISE)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + COLOUR);
  };
  m.customProgramCacheKey = () => 'solid';   // one shader program for all of them
  return m;
}

/** Each piece gets its own `seed`, so that no two pieces show the same grain. */
export const pieceMaterial = (set, side, seed) => solidMaterial(set, 0, side === 'w' ? set.white : set.black, seed);
export const squaresMaterial = (set) => solidMaterial(set, 1, [...set.light, ...set.dark]);
export const frameMaterial = (set) => solidMaterial(set, 2, [...set.frame, set.line]);
