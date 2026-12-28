// Procedural wood and marble.
//
// The colour is a function of the 3D position inside the body, as in a real block of wood:
// the grain runs through the piece and does not stop at an edge. It also stays sharp at any
// zoom, and there are no image files to load.

import * as THREE from '../vendor/three.module.js';

// ---------------------------------------------------------------- colours of the sets

// Each colour is a pair [base, grain]. `cut` colours the carved gaps: dark on the light pieces, but
// lighter than the body on the dark pieces. A dark gap in a dark piece is invisible on a phone. The
// lighter gap looks as if a tool cut through the stain and reached the wood below it.
// `veins`: strength on the board and on the pieces, 0 to 1. The marble of version 6 had 1 on the board:
// the lines drew the eye away from the pieces, and its two squares were almost equally bright.
export const SETS = {
  wood: {
    label: 'Wood',
    kind: 0,
    white: ['#ecca94', '#cfa268'], black: ['#4d3a30', '#33251e'],
    cut: { w: '#4a2c17', b: '#a98660' },
    light: ['#b38450', '#94683a'], dark: ['#70442b', '#50301d'],
    frame: ['#5a3420', '#341c10'], line: '#d6ac74', letters: '#f0d3a3',
    gloss: 0.55, rough: 0.42,
  },
  graphite: {
    label: 'Graphite',
    kind: 1, veins: [0.22, 0.12],
    white: ['#f7f1e6', '#cdbb98'], black: ['#2f3134', '#b89a5c'],
    cut: { w: '#5b4b35', b: '#d9b45f' },
    light: ['#c9ab6c', '#a98a4c'], dark: ['#4f565e', '#8e969e'],
    frame: ['#1d1f22', '#8f7638'], line: '#d9b05a', letters: '#eccf8a',
    gloss: 0.8, rough: 0.28,
  },
  // The board of most chess tournaments: green and buff, no pattern at all, matt plastic pieces.
  tournament: {
    label: 'Tournament',
    kind: 1, veins: [0, 0],
    white: ['#f4ecd8', '#f4ecd8'], black: ['#2f2f32', '#2f2f32'],
    cut: { w: '#54492f', b: '#c2b68c' },
    light: ['#c4b585', '#c4b585'], dark: ['#45633a', '#45633a'],
    frame: ['#23281f', '#23281f'], line: '#cdbf90', letters: '#ddd2ab',
    gloss: 0.25, rough: 0.5,
  },
};

// How strongly the year rings show. 0.62 (version 1) looked like stripes and drew the eye away
// from the pieces. A trace of them must stay, or the wood looks like plastic.
const WOOD_RINGS = 0.09;

// The strength of the colour inside a carved gap.
const CUT_STRENGTH = 0.9;
// Dark wood returns little light, so its form shows mostly in what it reflects. This lifts it.
const DARK_SHINE = 1.7;

const NOISE = /* glsl */`
  #define CUT_STRENGTH ${CUT_STRENGTH.toFixed(3)}
  #define WOOD_RINGS ${WOOD_RINGS.toFixed(3)}
  uniform vec3 uA, uB, uC, uD, uShift; uniform float uKind, uMode, uVeins;
  varying vec3 vSolid; varying vec2 vShade;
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
    return clamp(ring * WOOD_RINGS + fibre * .20 + pore * .10 - .02, 0., 1.);
  }
  float marble(vec3 p, float veins) {
    float w = fbm(p * 1.7) * 3.4, v = abs(sin(dot(p, vec3(1.5, 1.1, 1.9)) * 1.5 + w * 2.1));
    float thin = pow(1. - v, 12.), cloud = smoothstep(.35, .8, fbm(p * 1.1 + 20.));
    return clamp((thin * .85 + cloud * .20) * veins, 0., 1.);
  }
  vec3 solid(vec3 p, vec3 a, vec3 b) { return mix(a, b, uKind < .5 ? wood(p) : marble(p, uVeins)); }
`;

// uMode 0: a piece. 1: the 64 squares. 2: the frame.
const COLOUR = /* glsl */`
  vec3 tone; vec3 s = vSolid;
  if (uMode < .5) tone = mix(solid(s * 1.25 + uShift, uA, uB) * mix(.10, 1., vShade.x), uC, vShade.y * CUT_STRENGTH);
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
    uShift: { value: new THREE.Vector3(shift * 1.31, shift * 2.17, shift * 0.73) }, uKind: { value: set.kind }, uMode: { value: mode }, uVeins: { value: set.veins ? set.veins[mode ? 0 : 1] : 1 } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aShade; varying vec3 vSolid; varying vec2 vShade;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvSolid = position; vShade = ${mode ? 'vec2(1., 0.)' : 'aShade'};`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + NOISE)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + COLOUR);
  };
  m.customProgramCacheKey = () => (mode ? 'solid-board' : 'solid-piece');   // two shader programs for everything
  return m;
}

/** Each piece gets its own `seed`, so that no two pieces show the same grain. */
export function pieceMaterial(set, side, seed) {
  const m = solidMaterial(set, 0, [...(side === 'w' ? set.white : set.black), set.cut[side]], seed);
  if (side === 'b') m.envMapIntensity = DARK_SHINE;
  return m;
}
export const squaresMaterial = (set) => solidMaterial(set, 1, [...set.light, ...set.dark]);
export const frameMaterial = (set) => solidMaterial(set, 2, [...set.frame, set.line]);
