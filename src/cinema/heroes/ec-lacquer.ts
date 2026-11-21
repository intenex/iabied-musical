import * as THREE from 'three';
import type { FlapBoard } from './flapboard.ts';

/**
 * No. 01's black lacquer as a polished surface that mirrors the hall (sweep 10, lift 2). The lacquer shaders live in
 * heroes/flapboard.ts, which No. 09 also uses, so they are not edited: realLacquer() patches this film's own
 * materials at runtime (as heroes/ec-flapreal.ts does for the flaps).
 *
 * Black lacquer has almost no colour of its own: what the eye reads is what it reflects. Before, the board's body,
 * frame, rails and bezels were one black with a blurred highlight. Now:
 *  - the hall's lamps are mirrored in it as small crisp bulbs with a soft glare around each (they slide over the
 *    lacquer as the camera moves, and bend a little: a hand-rubbed surface is never quite flat);
 *  - the lit floor is mirrored faintly in the lower body, the pylons and the kick base;
 *  - every edge of the body's boxes is slightly rounded, so it catches a thin line of light;
 *  - dust and wipe marks show only where the lamps light the lacquer (fine detail fades out where it is too small
 *    on screen to resolve, so wide shots never shimmer).
 *
 * Nothing here moves on its own: every term depends on the surface point, the lamps and the camera.
 *
 * PARKED (2026-11-11, round 2): OFF by default, so the film's frames are exactly as before. `?lacquer=1` on the studio
 * URL (or `--q '&lacquer=1'`) switches it on for look-dev. At full size it was not clearly better (pairs in
 * out/review/mv10/01/r2/): the rail under the big flaps at 45.2 turns a flat navy (the rounded edge bends the whole
 * of a thin face into the hall's blue rim light), the frame's side at 52 takes a pale blue-grey sheen, and at 199 a
 * mirrored bulb sits as a small grey ball just above the lyric. What did read well: the soft band of light along
 * the rails at 199. Next: keep the rounded edge off faces thinner than about 4 x `bevel` and out of the rim light,
 * hide a bulb's image when it is smaller than about 6 px, then judge again.
 */
export const LACQUER_LOOK = {
  /** master amount (0 = the old flat lacquer, 1 = as designed) */
  amount: 1,
  /** how much the lacquer mirrors looking straight at it (real black lacquer: 0.04 to 0.06) */
  f0: 0.05,
  /** the mirrored lamps: the bulb's radius (world units), the brightness of its image, and the glare around it
   * (brightness, and width in bulb radii) */
  bulb: 0.17,
  core: 3.0,
  glare: 1.0,
  glareW: 9,
  /** the lit floor mirrored in the lacquer (0 = none) */
  floor: 0.3,
  /** the hall's own dim air, mirrored: a faint cool sheen that climbs as the lacquer is seen edge on (x the hall's
   * ambient). OFF: at 6 it painted the rails a flat blue wherever they are seen edge on (45.2, 52) */
  air: 0,
  /** waviness of the hand-rubbed surface: how far the mirror image bends, and the waves per world unit */
  wave: 0.02,
  waveFreq: 1.7,
  /** dust specks and wipe marks, seen only in the lamps' light. Dust is OFF: at 0.6 the specks read as pale polka dots
   * on the rail in the close shot at 45.2 (they have one size in world units, and that shot is far closer than the rest) */
  dust: 0,
  wipe: 0.4,
  /** the rounded edge of the body's boxes: width (world units) and how far the edge turns (0 = sharp) */
  bevel: 0.03,
  bevelTurn: 0.8,
  /** the share of the mirror the flap bezels take (they are small: a full mirror there reads busy) */
  bezel: 0.7,
};

/** look-dev only: `&lacq=core:0,bevelTurn:0.4` overrides LACQUER_LOOK's numbers for one page load */
if (typeof location !== 'undefined') {
  const dev = new URLSearchParams(location.search).get('lacq');
  for (const kv of dev ? dev.split(',') : []) {
    const [k, v] = kv.split(':');
    if (k in LACQUER_LOOK && Number.isFinite(+v)) (LACQUER_LOOK as Record<string, number>)[k] = +v;
  }
}

/** every patched material reads this same uniform object (set it per shot with setLacquerLook) */
const U = { uEcLac: { value: LACQUER_LOOK.amount } };

/** scale the whole look for a shot (0 = the old lacquer) */
export function setLacquerLook(amount = LACQUER_LOOK.amount) {
  U.uEcLac.value = amount;
}

const f = (v: number) => v.toFixed(4);
const K = LACQUER_LOOK;

/** the hall as the lacquer sees it: ecHall(point, mirrored ray, one pixel's width in the image, wipe marks) */
const HALL_FN = /* glsl */ `
  uniform float uEcLac;
  float ecH(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  vec3 ecHall(vec3 p, vec3 r, float fw, float wipe){
    vec3 c = vec3(0.0);
    // where the mirrored ray lands on the floor (the pools of light under the lamps)
    float tf = r.y < -0.02 ? p.y / -r.y : -1.0;
    vec3 hit = p + r * max(tf, 0.0);
    float fFade = tf > 0.0 ? exp(-tf * 0.03) * smoothstep(0.02, 0.12, -r.y) : 0.0;
    for(int i = 0; i < NL; i++){
      if(uLC[i].x + uLC[i].y + uLC[i].z <= 0.0) continue;
      vec3 d = uLP[i] - p; float dist = max(length(d), 0.5); vec3 l = d / dist;
      // a lamp shows its bulb to what it lights, and its dark shade to the rest
      float see = smoothstep(uLK[i].x - 0.35, uLK[i].y, dot(-l, uLD[i]));
      float ang = acos(clamp(dot(r, l), -1.0, 1.0));
      float ar = ${f(K.bulb)} / dist;
      float aw = fw * 1.3 + ar * 0.18;
      float disc = (1.0 - smoothstep(ar - aw, ar + aw, ang)) * min(1.0, (ar * ar) / (aw * aw) * 4.0);
      float halo = exp(-ang / (ar * ${f(K.glareW)} + 0.004)) * wipe;
      c += uLC[i] * see * (disc * ${f(K.core)} + halo * ${f(K.glare)});
      if(fFade > 0.0){
        vec3 l2; vec3 e = lampI(i, hit, l2);
        c += e * max(l2.y, 0.0) * ${f(K.floor)} * fFade;
      }
    }
    return c + uAmb * ${f(K.air)};
  }
`;

/**
 * the mirror at one surface point: `q` = the surface's own 2D coordinates in world units, `gain` = a GLSL factor.
 * It reads N, V, P, dif and adds to col; all derivatives are taken outside any branch.
 */
const mirror = (q: string, gain: string) => /* glsl */ `
    {
      vec2 eq0 = ${q};
      vec2 eq = eq0 * ${f(K.waveFreq)};
      vec3 eb = vec3(vnoise(vec3(eq, 3.0)), vnoise(vec3(eq, 11.0)), vnoise(vec3(eq, 19.0))) - 0.5;
      vec3 en = normalize(N + eb * ${f(K.wave)});
      vec3 er = reflect(-V, en);
      float efw = length(fwidth(er));
      // wipe marks: long faint streaks in the glare, left by a cloth drawn along the board
      float ewy = eq0.y * 14.0;
      float ewF = 1.0 - smoothstep(0.25, 0.7, fwidth(ewy));
      float ewipe = 1.0 + ${f(K.wipe)} * ewF * (vnoise(vec3(eq0.x * 0.9 + eq0.y * 0.25, ewy, 5.0)) - 0.5) * 2.0;
      float eF = ${f(K.f0)} + ${f(1 - K.f0)} * pow(1.0 - clamp(dot(en, V), 0.0, 1.0), 5.0);
      // dust: pale specks that show only in the lamps' light
      vec2 dq = eq0 * 90.0;
      float dpx = length(fwidth(dq));
      float dFade = 1.0 - smoothstep(0.3, 0.8, dpx);
      vec2 dc = floor(dq); vec2 df = fract(dq) - 0.5;
      vec2 dofs = (vec2(ecH(dc + 7.3), ecH(dc + 13.1)) - 0.5) * 0.6;
      float speck = step(0.93, ecH(dc)) * (1.0 - smoothstep(0.07, 0.2 + dpx, length(df - dofs)));
      float eg = uEcLac * (${gain});
      col += ecHall(P, er, efw, ewipe) * eF * eg;
      col += vec3(0.5, 0.48, 0.44) * speck * dFade * ${f(K.dust * 0.25)} * dif * eg;
    }
`;

/** the body's boxes get a slightly rounded edge (the box's half size is |position| at its corners) */
const BEVEL = /* glsl */ `
        vec3 ecN0 = N;
        {
          vec3 eh = vEcHalf - abs(vO);
          float epx = length(fwidth(vO));
          vec3 ew0 = min(vec3(${f(K.bevel)}), vEcHalf * 0.5);
          vec3 ew = max(ew0, vec3(epx * 1.5));
          vec3 ebv = sign(vO) * (1.0 - smoothstep(vec3(0.0), ew, eh)) * (ew0 / ew) * (1.0 - abs(N));
          // a face thinner than about 4 x bevel keeps its flat normal (the rounded edge would bend all of it)
          ebv *= smoothstep(vec3(${f(K.bevel * 2)}), vec3(${f(K.bevel * 4)}), vEcHalf);
          N = normalize(N + ebv * ${f(K.bevelTurn)} * uEcLac);
        }
`;

interface Patch {
  name: string;
  hook: string;
  add: string;
  /** put the new text before the hook (default: after it) */
  before?: boolean;
  /** put the new text in place of the hook */
  swap?: boolean;
  /** patch the vertex shader */
  vert?: boolean;
}

const VARY = 'varying vec3 vW; varying vec3 vN; varying vec3 vO;';

/** the static lacquer (body, frame, rails, pylons, base, hoods) */
const STATIC: Patch[] = [
  { name: 'vary-v', hook: VARY, add: ' varying vec3 vEcHalf;', vert: true },
  { name: 'half', hook: 'vO = position;', add: ' vEcHalf = abs(position);', vert: true },
  { name: 'vary-f', hook: VARY, add: ' varying vec3 vEcHalf;' },
  { name: 'fn', hook: 'void main(){', add: HALL_FN, before: true },
  { name: 'bevel', hook: 'shade(P, N, V, 200.0, dif, spec, sheen);', add: BEVEL, before: true },
  {
    name: 'mirror',
    hook: 'col += uRimCol * pow(1.0 - max(dot(N, V), 0.0), 4.0) * 0.3;',
    add: mirror('(abs(ecN0.z) > 0.5 ? P.xy : (abs(ecN0.y) > 0.5 ? P.xz : P.zy))', '1.0'),
  },
  // the hall's blue rim light reads the flat normal: on the rounded edge it painted thin faces navy
  {
    name: 'rim',
    hook: 'col += uRimCol * pow(1.0 - max(dot(N, V), 0.0), 4.0) * 0.3;',
    add: 'col += uRimCol * pow(1.0 - max(dot(ecN0, V), 0.0), 4.0) * 0.3;',
    swap: true,
  },
];

/** the flap modules' bezels (the housing part of a board) */
const BEZEL: Patch[] = [
  { name: 'fn', hook: 'void main(){', add: HALL_FN, before: true },
  { name: 'mirror', hook: 'if(vPart < 0.5){', add: mirror('P.xy', `${f(K.bezel)} * (1.0 - step(0.5, vPart))`), before: true },
];

/** parked: only `?lacquer=1` switches it on (see PARKED above) */
const ON = typeof location !== 'undefined' && new URLSearchParams(location.search).get('lacquer') === '1';

function apply(m: THREE.ShaderMaterial, patches: Patch[]) {
  if (m.uniforms.uEcLac) return;
  let fs = m.fragmentShader;
  let vs = m.vertexShader;
  for (const p of patches) {
    const src = p.vert ? vs : fs;
    if (!src.includes(p.hook)) {
      console.error(`ec-lacquer: patch ${p.name} not found`);
      continue;
    }
    const out = src.replace(p.hook, p.swap ? p.add : p.before ? p.add + p.hook : p.hook + p.add);
    if (p.vert) vs = out;
    else fs = out;
  }
  m.fragmentShader = fs;
  m.vertexShader = vs;
  Object.assign(m.uniforms, U);
  m.needsUpdate = true;
}

/**
 * make the lacquer mirror the hall. `statics`: lacquerMaterial()s used ONLY on axis-aligned boxes (the rounded edge
 * reads the box's size from its corners); `boards`: their bezels take the mirror too.
 */
export function realLacquer(statics: THREE.ShaderMaterial[], boards: FlapBoard[]) {
  if (!ON) return;
  for (const m of statics) apply(m, STATIC);
  for (const b of boards) for (const m of b.mats) if (m.defines?.HOUSING) apply(m, BEZEL);
}
