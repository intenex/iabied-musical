import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { NOISE } from '../glsl/common.glsl.ts';
import { loadFonts } from '../../motion/fonts.ts';
import { IC } from '../songs/icecream/palette.ts';
import { AISLE } from '../songs/icecream/copy.ts';
import { FLAVOUR_COLOR, initAreaLights, tubAtlas, type Flavour } from './ic-scoop.ts';

/**
 * THE FREEZER AISLE (No. 05 "Ice Cream", builder A). Glass-door freezers in
 * brushed steel down both sides of an endless one-point-perspective aisle:
 * frost and condensation on the glass (a fog amount that can fog a door over
 * completely), LED-lit shelves of pint tubs, doors that swing open with cold
 * fog rolling out (lit from inside), a polished reflective floor, ceiling
 * tube fixtures, a hanging aisle sign. Day (bright ad) and night (one
 * flickering tube, the rest dark, glow from inside the doors).
 *
 * Units: metres. Floor at y = 0; the aisle runs from z = 0 toward -z.
 * Doors stand on the LEFT (x = -W/2, facing +x) and RIGHT (x = +W/2, facing -x)
 * walls; door i's centre is at z = doorZ(i). ALWAYS pass `env: cin.envMap`.
 *
 * ---------------------------------------------------------------- API
 *   await aisleReady()
 *   const A = new Aisle({ env: cin.envMap, size: { w: cin.pxW, h: cin.pxH }, doors?: 40, reflect?: true, fogEmitters?: 4,
 *                         sign?: { num, main, sub }, header?: string, tubLabels?: string[] })
 *   ctx.group.add(A.group)                    // A.lights is inside A.group (ceiling strips, night tube, fill)
 *   A.update({
 *     t,                                      // seconds (fog flow, flicker)
 *     mode?: 0..1,                            // 0 day (bright ad) → 1 night (dark, one flickering tube)
 *     light?: number,                         // master multiplier (1)
 *     nightTube?: number,                     // which ceiling fixture stays on at night (index from the camera end)
 *     flicker?: 0..1,                         // how badly it flickers
 *     reflect?: boolean,                      // floor reflection this frame (turn off in close-ups: faster)
 *     header?: number,                        // the lit header strips' level (1; follows light and night)
 *     doors?: DoorState[],                    // only the doors that differ from the default
 *   })
 *   DoorState = { side: 'L' | 'R', i,
 *                 open?: 0..1,                // swing (1 = ~100°, into the aisle)
 *                 openT?: number,             // when it started opening (s): the cold fog's clock
 *                 fogOut?: 0..1,              // how much fog rolls out (default: follows open)
 *                 fog?: 0..1,                 // condensation fog on the glass (1 = can't see in)
 *                 frost?: 0..1,               // frost crystals growing in from the frame
 *                 glow?: number,              // interior light (1 default; 0 dark)
 *                 glowColor?: ColorRepresentation,  // interior light colour (default cold white)
 *                 tubs?: boolean,             // show the shelves' tubs behind this door (false: put your own content in)
 *                 shelves?: boolean,          // show the shelves + LED lips (false: a bare, lit cabinet for your content)
 *                 shelvesAbove?: number,      // stock only above this height (m, aisle space): bare below (shelves, tubs)
 *                 tint?: ColorRepresentation, // colour the cabinet's inside (a coloured display case; side walls close it off)
 *                 walls?: boolean,            // close the cabinet off with side walls (on with tint; also for bare doors)
 *                 write?: { map: THREE.Texture, reveal: 0..1, wipe?: boolean, strength?: 0..1 } }  // frost writing on the glass (frostWriting());
 *                                             //   wipe: the letters are wiped CLEAR through the fog instead (finger on a misted pane)
 *   A.doorZ(i)                                // z of door i's centre
 *   A.doorCenter(side, i)                     // world point at the closed glass centre
 *   A.anchor(side, i)                         // Object3D inside the cabinet (centre, mid-height, +z toward the aisle):
 *                                             //   add content as its child; it does not swing with the door
 *   A.leaf(side, i)                           // the swinging door: local x 0..DOOR_W from the hinge, y 0..DOOR_H, +z out
 *                                             //   (stick decals on it: they swing with the door)
 *   frostWriting(lines, { font?, size? })     // → { map, words: [{ text, line, g0, g1 }] } for DoorState.write
 *                                             //   reveal r shows every letter whose g < r (words reveal left→right)
 *
 * Dimensions are exported (AISLE_W, DOOR_W, DOOR_H, DOOR_Y, CAB_D, CEIL_Y).
 * Default sign/header words come from copy.ts › AISLE.
 */

export const AISLE_W = 2.7;
export const DOOR_W = 0.8;
export const DOOR_H = 1.86;
export const DOOR_Y = 0.2;
export const CAB_D = 0.72;
export const CEIL_Y = 3.4;
/** z where door 0 begins (the camera end) */
const Z0 = 0.3;
const FRAME = 0.05;
const SHELVES = 5;
const SHELF_Y0 = 0.36;
const SHELF_DY = 0.33;
const TUBS_ACROSS = 6;
/** pint tub size (m) */
const TUB_R = 0.047;
const TUB_H = 0.09;
/** the polished floor's base colour (a dark glossy mauve: the glowing freezers reflect in it) */
const FLOOR_COLOR = 0x6a5a6e;

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

let readyP: Promise<void> | null = null;
export function aisleReady() {
  readyP ??= (async () => {
    await loadFonts();
    await Promise.all(['900 100px "Big Shoulders Display"', '700 100px "Big Shoulders Display"', '500 40px "Martian Mono"', 'italic 600 60px "Fraunces"'].map((f) => document.fonts.load(f)));
  })();
  return readyP;
}

export type Side = 'L' | 'R';
export interface DoorState {
  side: Side;
  i: number;
  open?: number;
  openT?: number;
  fogOut?: number;
  fog?: number;
  frost?: number;
  glow?: number;
  glowColor?: THREE.ColorRepresentation;
  tubs?: boolean;
  shelves?: boolean;
  shelvesAbove?: number;
  tint?: THREE.ColorRepresentation;
  walls?: boolean;
  write?: { map: THREE.Texture; reveal: number; wipe?: boolean; strength?: number };
}
export interface AisleState {
  t: number;
  mode?: number;
  light?: number;
  nightTube?: number;
  flicker?: number;
  reflect?: boolean;
  header?: number;
  doors?: DoorState[];
}

// ---------------------------------------------------------------- frost writing
export function frostWriting(lines: string[], o: { size?: number; font?: string; aspect?: number } = {}) {
  // the canvas has the pane's proportions (so letters aren't stretched on the tall glass)
  const aspect = o.aspect ?? (DOOR_W - 2 * FRAME) / (DOOR_H - 2 * FRAME);
  const W = 1024;
  const H = Math.round(W / aspect);
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d')!;
  c.clearRect(0, 0, W, H);
  const fam = o.font ?? 'Big Shoulders Display';
  // fit every line to the pane's width
  let size = o.size ?? 200;
  const fit = () => {
    c.font = `900 ${size}px "${fam}"`;
    return Math.max(...lines.map((l) => c.measureText(l).width));
  };
  while (fit() > W * 0.88 && size > 30) size -= 4;
  const lh = size * 1.02;
  const total = lines.length * lh;
  const words: { text: string; line: number; g0: number; g1: number }[] = [];
  const all = lines.map((l) => l.split(' ').filter(Boolean));
  const nChars = all.reduce((a, ws) => a + ws.reduce((b, w) => b + w.length, 0), 0);
  let done = 0;
  c.textBaseline = 'middle';
  all.forEach((ws, li) => {
    const lw = c.measureText(lines[li]).width;
    let x = W / 2 - lw / 2;
    const y = H / 2 - total / 2 + lh * (li + 0.5);
    const space = c.measureText(' ').width;
    for (const w of ws) {
      const ww = c.measureText(w).width;
      const g0 = done / nChars;
      const g1 = (done + w.length) / nChars;
      // the reveal order rides in green (0..1 across the whole text), coverage in alpha
      const grad = c.createLinearGradient(x, 0, x + ww, 0);
      grad.addColorStop(0, `rgb(255,${Math.round(g0 * 254)},0)`);
      grad.addColorStop(1, `rgb(255,${Math.round(g1 * 254)},0)`);
      c.fillStyle = grad;
      c.fillText(w, x, y);
      words.push({ text: w, line: li, g0, g1 });
      done += w.length;
      x += ww + space;
    }
  });
  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.NoColorSpace;
  map.anisotropy = 8;
  return { map, words };
}

// ---------------------------------------------------------------- glass
/** wiped letters (ch3 WIPE / END): the wet rim the finger leaves: how far outside the stroke the pushed fog piles
 *  (m on the pane), how much denser than the fog it is, how bright its beads are, how much inside light it scatters */
export const WIPE_EDGE = { reach: 0.006, dense: 1.35, beads: 0.9, rimGlow: 0.35 };
/** wiped letters: the stroke shows the case's dark interior, not the lit cone and pedestal behind it, so every
 *  letter reads in one deep tone (ch3's last line). `veil` 0 = clear glass (the old look, or `&wipeveil=0`), 1 = solid */
export const WIPE_VEIL = { order: 9, veil: 0.985, color: [0.05, 0.075, 0.18] as [number, number, number] };
const VEIL_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('wipeveil') !== '0';
const GLASS_PARS = /* glsl */ `
  uniform float uFog, uFrost, uGlowAmt, uReveal, uWriteOn, uWipe, uTime, uSeed;
  uniform vec3 uGlowCol;
  uniform sampler2D uWrite;
  varying vec2 vGUv;
  ${NOISE}
  vec2 gcell(vec2 p){ vec2 i = floor(p), f = fract(p); float d = 9.0; float id = 0.0;
    for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++){ vec2 o = vec2(float(x), float(y));
      vec2 h = vec2(hash12(i+o), hash12(i+o+7.3)); vec2 r = o + h - f; float dd = dot(r,r);
      if(dd < d){ d = dd; id = hash12(i+o+1.9); } }
    return vec2(sqrt(d), id); }
`;

function glassMaterial(env: THREE.Texture | undefined, seed: number, blank: THREE.Texture) {
  const m = new THREE.MeshPhysicalMaterial({
    color: '#dff2ff',
    roughness: 0.04,
    metalness: 0,
    transparent: true,
    opacity: 1,
    depthWrite: false,
    envMapIntensity: 0.2,
    clearcoat: 0.2,
    clearcoatRoughness: 0.03,
    side: THREE.DoubleSide,
  });
  if (env) m.envMap = env;
  const u = {
    uFog: { value: 0.15 },
    uFrost: { value: 0.1 },
    uGlowAmt: { value: 1 },
    uGlowCol: { value: new THREE.Color(IC.freezer) },
    uReveal: { value: 0 },
    uWriteOn: { value: 0 },
    uWipe: { value: 0 },
    uWrite: { value: blank },
    uTime: { value: 0 },
    uSeed: { value: seed },
  };
  m.userData.u = u;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vGUv;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGUv = uv;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${GLASS_PARS}`)
      .replace(
        '#include <map_fragment>',
        /* glsl */ `#include <map_fragment>
        vec2 q = vGUv;
        vec2 asp = vec2(${(DOOR_W - 2 * FRAME).toFixed(3)}, ${(DOOR_H - 2 * FRAME).toFixed(3)});
        vec2 qp = q * asp;           // metres on the pane
        float edgeD = min(min(qp.x, asp.x - qp.x), min(qp.y, asp.y - qp.y));
        float n1 = fbm3(vec3(qp * 3.0, uSeed));
        float n2 = vnoise(vec3(qp * 22.0, uSeed + 4.0));
        // condensation fog: thicker low on the pane and near the frame, breathing slightly
        float fogF = uFog * (0.75 + 0.35 * n1) + uFog * 0.25 * smoothstep(0.6, 0.0, qp.y) + uFog * 0.3 * smoothstep(0.12, 0.0, edgeD);
        fogF = clamp(fogF, 0.0, 1.0);
        // beads of condensation: small bright droplets in the fog (a highlight, never a dark hole)
        vec2 c = gcell(qp * 150.0);
        float bead = smoothstep(0.3, 0.2, c.x) * step(0.55, c.y) * smoothstep(0.05, 0.5, uFog) * 0.25;
        float speck = smoothstep(0.1, 0.0, gcell(qp * 150.0 + vec2(0.06, -0.06)).x) * bead * 2.0;
        // FROST (real freezer frost): a milky, low-contrast haze that grows in from the edges and
        // faster from the corners; its advancing front is feathery (fine fronds, a serrated edge);
        // behind the front, a fine granular crystal texture and tiny sparkles. No long strands.
        float dx = min(qp.x, asp.x - qp.x);
        float dy = min(qp.y, asp.y - qp.y);
        float kc = 0.035;
        float d = -kc * log(exp(-dx / kc) + exp(-dy / kc));          // smooth min: the corners lead
        bool side = dx < dy;
        float eid = side ? (qp.x < asp.x - qp.x ? 0.0 : 1.0) : (qp.y < asp.y - qp.y ? 2.0 : 3.0);
        float u = (side ? qp.y : qp.x) + eid * 5.31;                  // along the nearest edge
        // the front: broad lobes, fronds and a fine serration
        float lobes = fbm3(vec3(u * 9.0, d * 4.0, uSeed + 2.0)) - 0.5;
        float fronds = vnoise(vec3(u * 32.0, d * 6.0, uSeed + 5.0)) - 0.5;
        float serr = vnoise(vec3(u * 110.0, d * 30.0, uSeed + 9.0)) - 0.5;
        float front = uFrost * 0.6 - d + 0.07 * lobes + 0.035 * fronds + 0.01 * serr;
        float cover = smoothstep(-0.004, 0.045, front);
        // crystal grain: small facets, each a touch brighter or dimmer (soft, never lines)
        vec2 gc = gcell(qp * 130.0 + 0.4 * vec2(fbm3(vec3(qp * 9.0, uSeed)), fbm3(vec3(qp * 9.0, uSeed + 4.0))));
        float grain = 0.88 + 0.12 * gc.y + 0.05 * smoothstep(0.35, 0.0, gc.x);
        // feathers: short fronds standing across the edge, only in a band at the growing front
        float band = exp(-pow((front - 0.018) / 0.02, 2.0));
        float feather = smoothstep(0.58, 0.82, vnoise(vec3(u * 160.0, d * 38.0, uSeed + 11.0))) * band;
        // milky haze, denser further behind the front (nearer the frame)
        float haze = cover * (0.38 + 0.3 * smoothstep(0.0, 0.18, front)) * grain + 0.18 * feather * cover;
        float frost = clamp(haze, 0.0, 0.85);
        // sparkles: a few tiny crystals catching the light
        vec2 sg = qp * 520.0;
        float sh = hash12(floor(sg) + uSeed);
        float sp = step(0.9965, sh) * smoothstep(0.42, 0.1, length(fract(sg) - 0.5)) * cover;
        speck += sp * 1.5;
        // frost writing (letters of crystal), revealed in order
        vec4 wt = texture2D(uWrite, q);
        float wm = wt.a * uWriteOn;
        float rev = smoothstep(uReveal + 0.006, uReveal - 0.006, wt.g) * step(0.0005, uReveal);
        float letters = wm * rev * (0.8 + 0.2 * vnoise(vec3(qp * 160.0, 2.0)));
        float white = max(max(fogF * (1.0 - bead * 0.8), frost), letters * (1.0 - uWipe));
        // WIPED letters (a finger through a misted pane): each stroke is clear glass onto the lit case behind; the
        // fog it pushed aside piles up in a wet rim just outside the stroke (denser, beaded, catching the light),
        // and a few drops stay inside the clear stroke (WIPE_EDGE: rim reach, density, beads)
        float wiped = uWipe * letters;
        float rim = 0.0;
        if (uWipe > 0.5) {
          vec2 rr = vec2(${WIPE_EDGE.reach.toFixed(4)}) / asp;
          float lb = 0.0;
          for (int k = 0; k < 8; k++) {
            float a = float(k) * 0.7853982;
            vec4 s8 = texture2D(uWrite, q + rr * vec2(cos(a), sin(a)));
            lb += s8.a * smoothstep(uReveal + 0.006, uReveal - 0.006, s8.g);
          }
          lb *= uWriteOn * step(0.0005, uReveal) / 8.0;
          rim = smoothstep(0.03, 0.4, lb) * (1.0 - smoothstep(0.15, 0.6, letters));
          white = max(white, clamp(fogF * ${WIPE_EDGE.dense.toFixed(3)} + 0.08, 0.0, 1.0) * rim);
          vec2 rc = gcell(qp * 230.0 + 1.7);
          speck += smoothstep(0.34, 0.16, rc.x) * step(0.35, rc.y) * rim * ${WIPE_EDGE.beads.toFixed(3)};
          vec2 dc = gcell(qp * 95.0 + 3.1);
          speck += smoothstep(0.22, 0.1, dc.x) * step(0.82, dc.y) * wiped * ${(WIPE_EDGE.beads * 0.6).toFixed(3)};
        }
        white *= 1.0 - wiped * 0.97;
        diffuseColor.rgb = mix(vec3(0.85, 0.93, 1.0), vec3(0.97, 0.99, 1.0), white);
        // clear glass is barely there; fog and frost are near opaque
        diffuseColor.a = mix(0.06, 0.9, white) + speck * 0.4;
        // WIPE_VEIL: the wiped stroke looks into the dark of the case (one tone per letter)
        // while the words mist back over (uWriteOn < 1) the stroke turns to fog, never to clear glass
        float veil = uWipe * smoothstep(0.05, 0.6, wt.a * rev) * ${(VEIL_ON ? WIPE_VEIL.veil : 0).toFixed(3)};
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${WIPE_VEIL.color.map((x) => x.toFixed(3)).join(', ')}), veil * uWriteOn);
        diffuseColor.a = max(diffuseColor.a, veil);
        float glassWhite = white; float glassLetters = letters; float glassSpeck = speck; float glassRim = rim;`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        /* glsl */ `#include <emissivemap_fragment>
        // the fog and frost are lit from inside the freezer (light scattering in the haze)
        totalEmissiveRadiance += uGlowCol * uGlowAmt * (glassWhite * 0.25 + glassSpeck * 0.5);
        totalEmissiveRadiance += vec3(1.0) * glassLetters * (0.9 + 0.6 * uGlowAmt) * (1.0 - uWipe);
        totalEmissiveRadiance += uGlowCol * uGlowAmt * glassRim * ${WIPE_EDGE.rimGlow.toFixed(3)};`,
      );
  };
  return m;
}

// ---------------------------------------------------------------- interior light lookup
const DOOR_LOOKUP = (n: number) => /* glsl */ `
  uniform vec4 uDoorL[${n}]; uniform vec4 uDoorR[${n}]; uniform vec4 uTintL[${n}]; uniform vec4 uTintR[${n}]; uniform mat4 uAisleInv;
  vec4 tintAt(vec3 p){
    float fi = floor((-p.z - ${Z0.toFixed(3)}) / ${DOOR_W.toFixed(3)});
    int i = int(clamp(fi, 0.0, ${(n - 1).toFixed(1)}));
    return p.x < 0.0 ? uTintL[i] : uTintR[i];
  }
  // a door's shelf flag at height y: 0 bare, 0.5 shelves without tubs, 1 stocked; 2 + h: stocked above h only
  float shelfA(vec4 dd, float y){ return dd.a >= 1.5 ? step(dd.a - 2.0, y) : dd.a; }
  vec4 doorAt(vec3 p){
    float fi = floor((-p.z - ${Z0.toFixed(3)}) / ${DOOR_W.toFixed(3)});
    int i = int(clamp(fi, 0.0, ${(n - 1).toFixed(1)}));
    return p.x < 0.0 ? uDoorL[i] : uDoorR[i];
  }
`;

// ---------------------------------------------------------------- the cold fog
const FOG_N = 110;
class FogOut {
  readonly mesh: THREE.InstancedMesh;
  readonly mat: THREE.ShaderMaterial;
  constructor() {
    const g = new THREE.PlaneGeometry(1, 1);
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uOpenT: { value: 0 },
        uAmt: { value: 0 },
        uOrigin: { value: new THREE.Vector3() },
        uOut: { value: new THREE.Vector3(1, 0, 0) },
        uAlong: { value: new THREE.Vector3(0, 0, -1) },
        uCol: { value: new THREE.Color(IC.freezer) },
      },
      vertexShader: /* glsl */ `
        attribute float aSeed;
        uniform float uTime, uOpenT, uAmt; uniform vec3 uOrigin, uOut, uAlong;
        varying vec2 vUv; varying float vA; varying float vSeed; varying float vLit;
        float h(float n){ return fract(sin(n*127.1+311.7)*43758.5453); }
        void main(){
          vUv = uv; vSeed = aSeed;
          float life = 3.2;
          float since = uTime - uOpenT;
          // a puff every few hundredths of a second, each living 'life' seconds (continuous while open)
          float birth = aSeed * life;
          float age = since - birth;
          float k = floor(age / life);
          age = age - k * life;
          float valid = step(0.0, since - birth);
          float u = age / life;
          // cold air spills from the lower part of the opening, falls and rolls out along the floor
          float sy = mix(0.15, 1.5, h(aSeed*3.1 + k*7.7));
          float sz = (h(aSeed*5.3 + k*1.3) - 0.5) * ${(DOOR_W * 0.9).toFixed(3)};
          vec3 p = uOrigin + uAlong * sz;
          p.y = sy;
          float outD = 0.35 * age + 0.5 * (1.0 - exp(-age * 1.6)) * (0.6 + 0.8*h(aSeed*9.1));
          p += uOut * outD;
          p.y = max(0.05 + 0.12*h(aSeed*2.2), sy - 0.55 * age * age);
          p += uAlong * (h(aSeed*4.4 + k) - 0.5) * age * 0.9;
          float size = 0.25 + 0.85 * u + 0.25 * h(aSeed*8.8);
          vA = valid * uAmt * smoothstep(0.0, 0.12, u) * (1.0 - smoothstep(0.55, 1.0, u)) * (0.35 + 0.65*h(aSeed*6.6));
          vLit = exp(-outD * 1.2);
          vec4 mv = viewMatrix * modelMatrix * vec4(p, 1.0);
          float ang = h(aSeed*11.1) * 6.283 + age * (h(aSeed*12.2) - 0.5);
          vec2 cr = vec2(cos(ang), sin(ang));
          vec2 off = position.xy * size;
          mv.xy += vec2(off.x*cr.x - off.y*cr.y, off.x*cr.y + off.y*cr.x);
          // never fog the lens
          vA *= smoothstep(0.3, 1.2, -mv.z);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uCol; uniform float uTime; varying vec2 vUv; varying float vA; varying float vSeed; varying float vLit;
        ${NOISE}
        void main(){
          vec2 d = vUv - 0.5;
          float r = length(d) * 2.0;
          float n = fbm3(vec3(vUv * 3.0 + vSeed * 17.0, uTime * 0.25 + vSeed * 3.0));
          float a = smoothstep(1.0, 0.1, r) * smoothstep(0.25, 0.75, n) * vA;
          if (a < 0.002) discard;
          gl_FragColor = vec4(uCol * (0.55 + 0.9 * vLit), a * 0.32);
        }`,
      transparent: true,
      depthWrite: false,
    });
    this.mesh = new THREE.InstancedMesh(g, this.mat, FOG_N);
    const seeds = new Float32Array(FOG_N);
    for (let i = 0; i < FOG_N; i++) seeds[i] = (i + hash(i * 3.7) * 0.5) / FOG_N;
    g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 1));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
  }
}

// ---------------------------------------------------------------- canvas signs
function signTexture(o: { num: string; main: string; sub: string }) {
  const W = 2048;
  const H = 640;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d')!;
  const g = c.createLinearGradient(0, 0, W, 0);
  g.addColorStop(0, '#FFC4DE');
  g.addColorStop(1, '#BFF3E0');
  c.fillStyle = g;
  c.beginPath();
  c.roundRect(0, 0, W, H, 70);
  c.fill();
  c.strokeStyle = '#FFFFFF';
  c.lineWidth = 18;
  c.beginPath();
  c.roundRect(24, 24, W - 48, H - 48, 54);
  c.stroke();
  // the aisle number in a disc
  c.fillStyle = IC.pinkDeep;
  c.beginPath();
  c.arc(330, H / 2, 220, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#FFFFFF';
  c.font = '900 330px "Big Shoulders Display"';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(o.num, 330, H / 2 + 14);
  c.fillStyle = IC.ink;
  c.textAlign = 'left';
  c.font = '900 270px "Big Shoulders Display"';
  c.fillText(o.main, 620, H / 2 - 60);
  c.font = '500 70px "Martian Mono"';
  c.fillText(o.sub, 630, H / 2 + 150);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
function headerTexture(text: string) {
  const W = 1024;
  const H = 128;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#FFF7FB';
  c.fillRect(0, 0, W, H);
  c.fillStyle = IC.pink;
  c.fillRect(0, H - 14, W, 14);
  c.fillStyle = IC.mint;
  c.fillRect(0, 0, W, 10);
  c.fillStyle = IC.pinkDeep;
  c.font = '900 84px "Big Shoulders Display"';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '10px';
  c.fillText(text, W / 2, H / 2 + 4);
  // little stars between the words
  c.fillStyle = IC.mintDeep;
  for (const x of [60, W - 60]) {
    c.beginPath();
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2 - Math.PI / 2;
      const r = k % 2 ? 9 : 22;
      c.lineTo(x + Math.cos(a) * r, H / 2 + Math.sin(a) * r);
    }
    c.fill();
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

// ---------------------------------------------------------------- floor
const FLOOR_SHADER = {
  name: 'IcFloor',
  uniforms: {
    color: { value: null as THREE.Color | null },
    tDiffuse: { value: null as THREE.Texture | null },
    textureMatrix: { value: null as THREE.Matrix4 | null },
    uLight: { value: 1 },
    uRefl: { value: 1 },
    uTexel: { value: new THREE.Vector2(1 / 960, 1 / 540) },
  },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW;
    void main(){ vUv = textureMatrix * vec4(position, 1.0); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: /* glsl */ `
    uniform vec3 color; uniform sampler2D tDiffuse; uniform float uLight, uRefl; uniform vec2 uTexel;
    varying vec4 vUv; varying vec3 vW;
    ${NOISE}
    void main(){
      // polished vinyl tiles: cream with a soft speckle, thin grout, a hair of tile-to-tile variation
      vec2 tile = vW.xz / 0.6;
      vec2 f = abs(fract(tile) - 0.5);
      float grout = smoothstep(0.492, 0.498, max(f.x, f.y));
      float tv = hash12(floor(tile)) * 0.06;
      float speck = step(0.8, vnoise(vec3(vW.xz * 60.0, 1.0))) * 0.08;
      vec3 base = color * (0.94 + tv - speck) * (1.0 - 0.35 * grout);
      // lit by the ceiling strips: brightest under the middle of the aisle
      float lit = 0.35 + 0.65 * exp(-vW.x * vW.x * 0.9);
      vec3 diff = base * lit * uLight * 0.4;
      // the reflection, softened a little (polish, not a mirror)
      vec4 pu = vUv;
      vec3 r = vec3(0.0);
      float wsum = 0.0;
      for (int i = -2; i <= 2; i++) for (int j = -2; j <= 2; j++) {
        vec2 o = vec2(float(i), float(j)) * uTexel * pu.w * 2.2;
        float w = exp(-float(i*i + j*j) * 0.35);
        r += texture2DProj(tDiffuse, vec4(pu.xy + o, pu.z, pu.w)).rgb * w;
        wsum += w;
      }
      r /= wsum;
      vec3 V = normalize(cameraPosition - vW);
      float fres = 0.3 + 0.55 * pow(1.0 - clamp(V.y, 0.0, 1.0), 4.0);
      vec3 col = diff * (1.0 - fres * 0.5) + r * fres * uRefl * (1.0 - 0.6 * grout);
      gl_FragColor = vec4(col, 1.0);
    }`,
};

// ---------------------------------------------------------------- the aisle
export interface AisleOpts {
  env?: THREE.Texture;
  /** render size in pixels (the reflection renders at half of it) */
  size?: { w: number; h: number };
  doors?: number;
  reflect?: boolean;
  /** how many doors can roll cold fog out at once (default 4) */
  fogEmitters?: number;
  sign?: { num: string; main: string; sub: string };
  header?: string;
  tubLabels?: string[];
}

interface Door {
  side: Side;
  i: number;
  leaf: THREE.Group;
  glass: THREE.Mesh;
  gmat: THREE.MeshPhysicalMaterial;
  anchor: THREE.Group;
  hinge: THREE.Vector3;
}

export class Aisle {
  readonly group = new THREE.Group();
  readonly lights = new THREE.Group();
  readonly n: number;
  readonly length: number;
  private doorsL: Door[] = [];
  private doorsR: Door[] = [];
  private uDoorL: THREE.Vector4[] = [];
  private uTintL: THREE.Vector4[] = [];
  private uTintR: THREE.Vector4[] = [];
  private dividers!: THREE.InstancedMesh;
  private uDoorR: THREE.Vector4[] = [];
  private fog: FogOut[] = [];
  private floorR?: Reflector;
  private floorPlain: THREE.Mesh;
  private fixtures: THREE.InstancedMesh;
  private fixtureGlow: THREE.InstancedBufferAttribute;
  private strips: THREE.RectAreaLight[] = [];
  private nightLight: THREE.RectAreaLight;
  private fill: THREE.HemisphereLight;
  private interiorMats: THREE.Material[] = [];
  private blank: THREE.DataTexture;
  private nFix: number;
  private fixZ: number[] = [];
  private farWall: THREE.Mesh;
  private aisleInv = new THREE.Matrix4();
  private headers: THREE.MeshStandardMaterial[] = [];
  private envBase = new Map<THREE.MeshStandardMaterial, number>();

  constructor(o: AisleOpts = {}) {
    initAreaLights();
    const env = o.env;
    const n = (this.n = o.doors ?? 40);
    this.length = Z0 + n * DOOR_W;
    const L = this.length;
    this.blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
    this.blank.needsUpdate = true;
    for (let i = 0; i < n; i++) {
      this.uDoorL.push(new THREE.Vector4(1, 1, 1, 1));
      this.uTintL.push(new THREE.Vector4(1, 1, 1, 1));
      this.uTintR.push(new THREE.Vector4(1, 1, 1, 1));
      this.uDoorR.push(new THREE.Vector4(1, 1, 1, 1));
    }
    const doorU = { uDoorL: { value: this.uDoorL }, uDoorR: { value: this.uDoorR }, uTintL: { value: this.uTintL }, uTintR: { value: this.uTintR }, uAisleInv: { value: this.aisleInv } };

    // --- materials
    const steel = new THREE.MeshPhysicalMaterial({ color: '#D9DEE5', metalness: 1, roughness: 0.3, anisotropy: 0.7, envMapIntensity: 0.75 });
    const chrome = new THREE.MeshPhysicalMaterial({ color: '#F2F5F8', metalness: 1, roughness: 0.07, envMapIntensity: 1.2 });
    const panel = new THREE.MeshStandardMaterial({ color: '#3A2E3F', roughness: 0.5, envMapIntensity: 0.35 });
    const kick = new THREE.MeshPhysicalMaterial({ color: '#8E8796', metalness: 0.9, roughness: 0.3, envMapIntensity: 0.6 });
    const ceilM = new THREE.MeshStandardMaterial({ color: '#2A2430', roughness: 0.85, envMapIntensity: 0.15 });
    for (const m of [steel, chrome, panel, kick, ceilM]) if (env) m.envMap = env;

    // --- the cabinet interiors (continuous per side): a glowing back panel, shelves with LED lips, tubs
    const interiorEmissive = (base: string, glow: number, bare = false, grad = false) => {
      const m = new THREE.MeshStandardMaterial({ color: base, roughness: 0.5, envMapIntensity: 0.2 });
      if (env) m.envMap = env;
      m.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, doorU, { uGlowK: { value: glow } });
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vAisle; uniform mat4 uAisleInv;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\n vAisle = (uAisleInv * modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;\n#else\n vAisle = (uAisleInv * modelMatrix * vec4(transformed, 1.0)).xyz;\n#endif');
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', `#include <common>\nvarying vec3 vAisle; uniform float uGlowK;\n${DOOR_LOOKUP(n)}`)
          .replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb *= tintAt(vAisle).rgb;')
          .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n{ vec4 dd = doorAt(vAisle); ${bare ? 'if (shelfA(dd, vAisle.y) < 0.25) discard;' : ''} totalEmissiveRadiance += dd.rgb * uGlowK * diffuseColor.rgb${grad ? ' * (0.45 + 0.75 * smoothstep(0.3, 2.0, vAisle.y))' : ''}; }`);
      };
      // the closure's source is the same for every variant: key the program by variant (or three shares one)
      m.customProgramCacheKey = () => `icInterior-${bare ? 1 : 0}-${grad ? 1 : 0}`;
      this.interiorMats.push(m);
      return m;
    };
    const backM = interiorEmissive('#F4FAFF', 0.17, false, true);
    const capM = interiorEmissive('#DDE3EA', 0.11);
    capM.side = THREE.DoubleSide;
    const shelfM = interiorEmissive('#DDE3EA', 0.14, true);
    const ledM = interiorEmissive('#FFFFFF', 3.0, true);
    for (const side of [-1, 1]) {
      const xw = side * (AISLE_W / 2);
      const xb = side * (AISLE_W / 2 + CAB_D);
      const back = new THREE.Mesh(new THREE.PlaneGeometry(L, DOOR_H), backM);
      back.position.set(xb, DOOR_Y + DOOR_H / 2, -L / 2);
      back.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
      this.group.add(back);
      // the cabinet's ceiling and floor (so you never see past them)
      for (const yy of [DOOR_Y, DOOR_Y + DOOR_H]) {
        const cap = new THREE.Mesh(new THREE.PlaneGeometry(CAB_D, L), capM);
        cap.rotation.x = yy === DOOR_Y ? -Math.PI / 2 : Math.PI / 2;
        cap.position.set((xw + xb) / 2, yy, -L / 2);
        this.group.add(cap);
      }
      for (let k = 0; k < SHELVES; k++) {
        const y = DOOR_Y + SHELF_Y0 - 0.2 + k * SHELF_DY;
        const shelf = new THREE.Mesh(new THREE.BoxGeometry(CAB_D * 0.92, 0.012, L), shelfM);
        shelf.position.set(xw + side * CAB_D * 0.5, y, -L / 2);
        const led = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, L), ledM);
        led.position.set(xw + side * 0.06, y + 0.012 + SHELF_DY - 0.03, -L / 2);
        this.group.add(shelf, led);
      }
    }
    // side walls that close off a tinted cabinet (one pair per door, shown only when tinted)
    {
      const dg = new THREE.PlaneGeometry(CAB_D, DOOR_H);
      this.dividers = new THREE.InstancedMesh(dg, capM, n * 4);
      this.dividers.frustumCulled = false;
      const Z = new THREE.Matrix4().makeScale(0, 0, 0);
      for (let k = 0; k < n * 4; k++) this.dividers.setMatrixAt(k, Z);
      this.group.add(this.dividers);
    }
    // tubs: rows of pints on every shelf (one flavour per shelf, like a real freezer)
    const perDoor = SHELVES * TUBS_ACROSS * 2;
    const nT = perDoor * n * 2;
    const tg = new THREE.CylinderGeometry(TUB_R, TUB_R * 0.86, TUB_H, 28, 1, false);
    tg.translate(0, TUB_H / 2, 0);
    const flavAttr = new Float32Array(nT);
    const tm = new THREE.MeshStandardMaterial({ map: tubAtlas(o.tubLabels), roughness: 0.45, envMapIntensity: 0.35 });
    if (env) tm.envMap = env;
    tm.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, doorU);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>\nattribute float aFlav; varying vec3 vAisle;\n${DOOR_LOOKUP(n)}`)
        .replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\n vMapUv = vec2(vMapUv.x, (vMapUv.y + (3.0 - aFlav)) / 4.0);\n#endif')
        // hidden doors' tubs collapse away (a section put its own content in)
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n vec3 tp = (uAisleInv * modelMatrix * instanceMatrix * vec4(0.0,0.0,0.0,1.0)).xyz; vAisle = tp; if (shelfA(doorAt(tp), tp.y) < 0.75) transformed *= 0.0;')
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vAisle;\n${DOOR_LOOKUP(n)}`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{ vec4 dd = doorAt(vAisle); totalEmissiveRadiance += dd.rgb * 0.24 * diffuseColor.rgb; }');
    };
    this.interiorMats.push(tm);
    const tubs = new THREE.InstancedMesh(tg, tm, nT);
    const lidG = new THREE.CylinderGeometry(TUB_R * 1.04, TUB_R * 1.04, 0.012, 28);
    lidG.translate(0, TUB_H + 0.006, 0);
    const lm = new THREE.MeshStandardMaterial({ roughness: 0.3, envMapIntensity: 0.5 });
    if (env) lm.envMap = env;
    lm.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, doorU);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vAisle;\n${DOOR_LOOKUP(n)}`)
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n vec3 tp = (uAisleInv * modelMatrix * instanceMatrix * vec4(0.0,0.0,0.0,1.0)).xyz; vAisle = tp; if (shelfA(doorAt(tp), tp.y) < 0.75) transformed *= 0.0;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vAisle;\n${DOOR_LOOKUP(n)}`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{ vec4 dd = doorAt(vAisle); totalEmissiveRadiance += dd.rgb * 0.42 * diffuseColor.rgb; }');
    };
    this.interiorMats.push(lm);
    const lids = new THREE.InstancedMesh(lidG, lm, nT);
    const M = new THREE.Matrix4();
    const Q = new THREE.Quaternion();
    const S = new THREE.Vector3(1, 1, 1);
    const P = new THREE.Vector3();
    const flv: Flavour[] = ['strawberry', 'mint', 'vanilla', 'chocolate'];
    let ti = 0;
    for (const side of [-1, 1])
      for (let d = 0; d < n; d++)
        for (let k = 0; k < SHELVES; k++) {
          const f = Math.floor(hash(d * 7.1 + k * 3.3 + side) * 4 + (k + d) % 4) % 4;
          for (let row = 0; row < 2; row++)
            for (let a = 0; a < TUBS_ACROSS; a++) {
              const z = -(Z0 + d * DOOR_W) - (a + 0.5) * (DOOR_W / TUBS_ACROSS);
              const y = DOOR_Y + SHELF_Y0 - 0.2 + k * SHELF_DY + 0.006 + row * (TUB_H + 0.014);
              const x = side * (AISLE_W / 2 + 0.11 + row * 0.0 + hash(ti * 1.3) * 0.01);
              P.set(x, y, z + (hash(ti * 2.1) - 0.5) * 0.01);
              Q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), side < 0 ? Math.PI / 2 + (hash(ti) - 0.5) * 0.4 : -Math.PI / 2 + (hash(ti) - 0.5) * 0.4);
              M.compose(P, Q, S);
              tubs.setMatrixAt(ti, M);
              lids.setMatrixAt(ti, M);
              flavAttr[ti] = f;
              lids.setColorAt(ti, new THREE.Color(FLAVOUR_COLOR[flv[f]]));
              ti++;
            }
        }
    tg.setAttribute('aFlav', new THREE.InstancedBufferAttribute(flavAttr, 1));
    tubs.instanceMatrix.needsUpdate = true;
    lids.instanceMatrix.needsUpdate = true;
    tubs.frustumCulled = false;
    lids.frustumCulled = false;
    this.group.add(tubs, lids);

    // --- door leaves (frame, glass, handle) and the posts between them
    const frameShape = new THREE.Shape();
    const rr = 0.02;
    frameShape.moveTo(rr, 0);
    frameShape.lineTo(DOOR_W - rr, 0);
    frameShape.quadraticCurveTo(DOOR_W, 0, DOOR_W, rr);
    frameShape.lineTo(DOOR_W, DOOR_H - rr);
    frameShape.quadraticCurveTo(DOOR_W, DOOR_H, DOOR_W - rr, DOOR_H);
    frameShape.lineTo(rr, DOOR_H);
    frameShape.quadraticCurveTo(0, DOOR_H, 0, DOOR_H - rr);
    frameShape.lineTo(0, rr);
    frameShape.quadraticCurveTo(0, 0, rr, 0);
    const hole = new THREE.Path();
    hole.moveTo(FRAME, FRAME);
    hole.lineTo(DOOR_W - FRAME, FRAME);
    hole.lineTo(DOOR_W - FRAME, DOOR_H - FRAME);
    hole.lineTo(FRAME, DOOR_H - FRAME);
    hole.lineTo(FRAME, FRAME);
    frameShape.holes.push(hole);
    const frameG = new THREE.ExtrudeGeometry(frameShape, { depth: 0.032, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 3, curveSegments: 4 });
    const glassG = new THREE.PlaneGeometry(DOOR_W - 2 * FRAME, DOOR_H - 2 * FRAME);
    glassG.translate(DOOR_W / 2, DOOR_H / 2, 0.016);
    const handleG = new THREE.CylinderGeometry(0.012, 0.012, 1.0, 16);
    const postG = new THREE.CylinderGeometry(0.008, 0.008, 0.05, 8);
    const gasketM = new THREE.MeshStandardMaterial({ color: '#1A1C22', roughness: 0.7 });
    const gasketG = new THREE.BoxGeometry(DOOR_W - 2 * FRAME + 0.01, 0.008, 0.01);
    for (const side of ['L', 'R'] as Side[]) {
      for (let i = 0; i < n; i++) {
        const zc = this.doorZ(i);
        const leaf = new THREE.Group();
        const sx = side === 'L' ? -1 : 1;
        const hinge = new THREE.Vector3(sx * AISLE_W / 2, DOOR_Y, side === 'L' ? zc + DOOR_W / 2 : zc - DOOR_W / 2);
        leaf.position.copy(hinge);
        const frame = new THREE.Mesh(frameG, steel);
        const gmat = glassMaterial(env, i * 1.37 + (side === 'L' ? 0 : 50), this.blank);
        const glass = new THREE.Mesh(glassG, gmat);
        glass.renderOrder = 2;
        const handle = new THREE.Mesh(handleG, chrome);
        handle.position.set(DOOR_W - 0.075, DOOR_H * 0.55, 0.085);
        for (const dy of [-0.42, 0.42]) {
          const post = new THREE.Mesh(postG, chrome);
          post.rotation.x = Math.PI / 2;
          post.position.set(DOOR_W - 0.075, DOOR_H * 0.55 + dy, 0.058);
          leaf.add(post);
        }
        const gk = new THREE.Mesh(gasketG, gasketM);
        gk.position.set(DOOR_W / 2, FRAME - 0.004, 0.02);
        leaf.add(frame, glass, handle, gk);
        this.group.add(leaf);
        // the content anchor, inside the cabinet behind this door
        const anchor = new THREE.Group();
        anchor.position.set(sx * (AISLE_W / 2 + CAB_D * 0.45), DOOR_Y + DOOR_H * 0.5, zc);
        anchor.rotation.y = side === 'L' ? Math.PI / 2 : -Math.PI / 2;
        this.group.add(anchor);
        const door: Door = { side, i, leaf, glass, gmat, anchor, hinge };
        (side === 'L' ? this.doorsL : this.doorsR).push(door);
        this.poseLeaf(door, 0);
      }
      // posts between doors, kick plate, header light box
      const sx = side === 'L' ? -1 : 1;
      for (let i = 0; i <= n; i++) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.05, DOOR_H + 0.04, 0.05), steel);
        post.position.set(sx * (AISLE_W / 2 + 0.01), DOOR_Y + DOOR_H / 2, -(Z0 + i * DOOR_W));
        this.group.add(post);
      }
      const kickP = new THREE.Mesh(new THREE.BoxGeometry(0.06, DOOR_Y, L), kick);
      kickP.position.set(sx * (AISLE_W / 2 + 0.02), DOOR_Y / 2, -L / 2);
      const hdrTex = headerTexture(o.header ?? AISLE.header);
      hdrTex.repeat.set(L / 2.4, 1);
      const hdrM = new THREE.MeshStandardMaterial({ map: hdrTex, emissiveMap: hdrTex, emissive: new THREE.Color(1, 1, 1), emissiveIntensity: 0.8, roughness: 0.4 });
      if (env) hdrM.envMap = env;
      const hdr = new THREE.Mesh(new THREE.PlaneGeometry(L, 0.34), hdrM);
      hdr.position.set(sx * (AISLE_W / 2 + 0.035), DOOR_Y + DOOR_H + 0.26, -L / 2);
      hdr.rotation.y = side === 'L' ? Math.PI / 2 : -Math.PI / 2;
      this.interiorMats.push(hdrM);
      this.headers.push(hdrM);
      const above = new THREE.Mesh(new THREE.BoxGeometry(0.1, CEIL_Y - DOOR_Y - DOOR_H, L), panel);
      above.position.set(sx * (AISLE_W / 2 + 0.08), (CEIL_Y + DOOR_Y + DOOR_H) / 2, -L / 2);
      this.group.add(kickP, hdr, above);
    }

    // --- ceiling, fixtures
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(AISLE_W + 0.4, L + 2), ceilM);
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(0, CEIL_Y, -L / 2);
    this.group.add(ceil);
    const fixL = 1.2;
    const fixGap = 0.35;
    this.nFix = Math.floor(L / (fixL + fixGap));
    const fg = new THREE.BoxGeometry(0.22, 0.06, fixL);
    const glowAttr = new Float32Array(this.nFix * 2).fill(1);
    this.fixtureGlow = new THREE.InstancedBufferAttribute(glowAttr, 1);
    fg.setAttribute('aGlow', this.fixtureGlow);
    const fm = new THREE.MeshStandardMaterial({ color: '#FFFFFF', emissive: new THREE.Color(IC.freezer), emissiveIntensity: 2.8, roughness: 0.4 });
    fm.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aGlow; varying float vGlow;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vGlow; diffuseColor.rgb *= 0.3 + 0.7 * min(vGlow, 1.0);');
    };
    this.fixtures = new THREE.InstancedMesh(fg, fm, this.nFix * 2);
    let fi = 0;
    for (let k = 0; k < this.nFix; k++) {
      const z = -(0.6 + k * (fixL + fixGap) + fixL / 2);
      this.fixZ.push(z);
      for (const x of [-0.55, 0.55]) {
        M.compose(new THREE.Vector3(x, CEIL_Y - 0.04, z), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1));
        this.fixtures.setMatrixAt(fi++, M);
      }
    }
    this.fixtures.instanceMatrix.needsUpdate = true;
    this.fixtures.frustumCulled = false;
    this.group.add(this.fixtures);

    // --- the hanging aisle sign
    const signM = new THREE.MeshStandardMaterial({ map: signTexture(o.sign ?? AISLE.sign), roughness: 0.4, emissive: new THREE.Color(0.25, 0.25, 0.25), envMapIntensity: 0.5 });
    signM.emissiveMap = signM.map;
    if (env) signM.envMap = env;
    const sign = new THREE.Group();
    const sw = 1.5;
    const sh = sw * (640 / 2048);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), signM);
    face.position.z = 0.012;
    const face2 = face.clone();
    face2.rotation.y = Math.PI;
    face2.position.z = -0.012;
    const slab = new THREE.Mesh(new THREE.BoxGeometry(sw, sh, 0.02), panel);
    sign.add(slab, face, face2);
    for (const x of [-0.6, 0.6]) {
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.5, 8), chrome);
      rod.position.set(x, sh / 2 + 0.25, 0);
      sign.add(rod);
    }
    sign.position.set(0, CEIL_Y - 0.5 - sh / 2, -7.5);
    this.group.add(sign);
    this.interiorMats.push(signM);

    // --- the far end: the bright store beyond the aisle (the vanishing point glows)
    this.farWall = new THREE.Mesh(
      new THREE.PlaneGeometry(AISLE_W + 2, CEIL_Y + 1),
      new THREE.ShaderMaterial({
        uniforms: { uL: { value: 1 } },
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader: /* glsl */ `uniform float uL; varying vec2 vUv;
          void main(){ float g = exp(-pow((vUv.y - 0.45) * 2.2, 2.0)) * exp(-pow((vUv.x - 0.5) * 1.6, 2.0));
            vec3 c = mix(vec3(1.0, 0.72, 0.86), vec3(0.75, 1.0, 0.9), vUv.x) * (0.25 + 1.6 * g);
            gl_FragColor = vec4(c * uL, 1.0); }`,
      }),
    );
    this.farWall.position.set(0, CEIL_Y / 2, -L - 0.4);
    this.group.add(this.farWall);

    // --- floor (polished, reflective)
    const fw = AISLE_W + 0.2;
    const flG = new THREE.PlaneGeometry(fw, L + 2);
    if (o.reflect ?? true) {
      const w = Math.round((o.size?.w ?? 1920) * 0.5);
      const h = Math.round((o.size?.h ?? 1080) * 0.5);
      this.floorR = new Reflector(flG, { textureWidth: w, textureHeight: h, color: FLOOR_COLOR, shader: FLOOR_SHADER, multisample: 0 });
      (this.floorR.material as THREE.ShaderMaterial).uniforms.uTexel.value.set(1 / w, 1 / h);
      this.floorR.rotation.x = -Math.PI / 2;
      this.floorR.position.set(0, 0, -L / 2 + 1);
      this.group.add(this.floorR);
    }
    const plainM = new THREE.ShaderMaterial({ ...FLOOR_SHADER, uniforms: THREE.UniformsUtils.clone(FLOOR_SHADER.uniforms) });
    plainM.uniforms.color.value = new THREE.Color(FLOOR_COLOR);
    plainM.uniforms.tDiffuse.value = this.blank;
    plainM.uniforms.textureMatrix.value = new THREE.Matrix4();
    plainM.uniforms.uRefl.value = 0;
    this.floorPlain = new THREE.Mesh(flG, plainM);
    this.floorPlain.rotation.x = -Math.PI / 2;
    this.floorPlain.position.set(0, 0, -L / 2 + 1);
    this.group.add(this.floorPlain);

    // --- the cold fog emitters (assigned to opening doors each frame)
    for (let k = 0; k < (o.fogEmitters ?? 4); k++) {
      const f = new FogOut();
      this.fog.push(f);
      this.group.add(f.mesh);
    }

    // --- lights: two long tube strips down the ceiling, the night tube, a soft fill
    for (const x of [-0.55, 0.55]) {
      const r = new THREE.RectAreaLight(IC.freezer, 1.8, 0.22, 24);
      r.position.set(x, CEIL_Y - 0.08, -12.5);
      // face straight down (local -z → -y), long side along the aisle
      r.rotation.set(-Math.PI / 2, 0, 0);
      this.strips.push(r);
      this.lights.add(r);
    }
    this.nightLight = new THREE.RectAreaLight('#E8F2DA', 0, 0.22, 1.2);
    this.lights.add(this.nightLight);
    this.fill = new THREE.HemisphereLight('#FFE6F2', '#3A3040', 0.15);
    this.lights.add(this.fill);
    this.group.add(this.lights);
  }

  doorZ(i: number) {
    return -(Z0 + i * DOOR_W + DOOR_W / 2);
  }
  private door(side: Side, i: number) {
    return (side === 'L' ? this.doorsL : this.doorsR)[Math.max(0, Math.min(this.n - 1, i))];
  }
  doorCenter(side: Side, i: number) {
    return new THREE.Vector3((side === 'L' ? -1 : 1) * (AISLE_W / 2 + 0.02), DOOR_Y + DOOR_H / 2, this.doorZ(i)).applyMatrix4(this.group.matrixWorld);
  }
  anchor(side: Side, i: number) {
    return this.door(side, i).anchor;
  }
  leaf(side: Side, i: number) {
    return this.door(side, i).leaf;
  }
  private poseLeaf(d: Door, open: number) {
    const th = open * 1.75;
    d.leaf.rotation.set(0, d.side === 'L' ? Math.PI / 2 - th : -Math.PI / 2 - th, 0);
  }

  update(s: AisleState) {
    const t = s.t;
    this.group.updateMatrixWorld(true);
    this.aisleInv.copy(this.group.matrixWorld).invert();
    const night = clamp01(s.mode ?? 0);
    const light = s.light ?? 1;
    // interior defaults: cold white, tubs on
    const dayGlow = new THREE.Color(IC.freezer);
    const defG = 1 - 0.75 * night;
    for (let i = 0; i < this.n; i++) {
      this.uDoorL[i].set(dayGlow.r * defG * light, dayGlow.g * defG * light, dayGlow.b * defG * light, 1);
      this.uDoorR[i].set(dayGlow.r * defG * light, dayGlow.g * defG * light, dayGlow.b * defG * light, 1);
    }
    for (let i = 0; i < this.n; i++) {
      this.uTintL[i].set(1, 1, 1, 1);
      this.uTintR[i].set(1, 1, 1, 1);
    }
    const Zm = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let k = 0; k < this.n * 4; k++) this.dividers.setMatrixAt(k, Zm);
    for (const d of [...this.doorsL, ...this.doorsR]) {
      this.poseLeaf(d, 0);
      d.glass.renderOrder = 2;
      const u = d.gmat.userData.u;
      u.uFog.value = 0.06 + 0.12 * night;
      u.uFrost.value = 0.12;
      u.uGlowAmt.value = defG * light;
      u.uGlowCol.value.copy(dayGlow);
      u.uWriteOn.value = 0;
      u.uWipe.value = 0;
      u.uWrite.value = this.blank;
      u.uReveal.value = 0;
      u.uTime.value = t;
    }
    for (const f of this.fog) f.mat.uniforms.uAmt.value = 0;
    let fogK = 0;
    for (const ds of s.doors ?? []) {
      const d = this.door(ds.side, ds.i);
      const open = clamp01(ds.open ?? 0);
      this.poseLeaf(d, open);
      const u = d.gmat.userData.u;
      if (ds.fog !== undefined) u.uFog.value = ds.fog;
      if (ds.frost !== undefined) u.uFrost.value = ds.frost;
      const col = ds.glowColor !== undefined ? new THREE.Color(ds.glowColor) : dayGlow;
      const g = (ds.glow ?? defG) * light;
      u.uGlowAmt.value = g;
      u.uGlowCol.value.copy(col);
      if (ds.write) {
        u.uWriteOn.value = ds.write.strength ?? 1;
        u.uWrite.value = ds.write.map;
        u.uReveal.value = ds.write.reveal;
        u.uWipe.value = ds.write.wipe ? 1 : 0;
        // a wiped pane draws after the lit exhibit behind it (its vitrine's plaque, beams and scoop are late
        // transparent passes), so WIPE_VEIL's dark strokes cover them
        if (ds.write.wipe && VEIL_ON) d.glass.renderOrder = WIPE_VEIL.order;
      }
      if (ds.tint !== undefined) {
        const tc = new THREE.Color(ds.tint);
        (ds.side === 'L' ? this.uTintL : this.uTintR)[d.i].set(tc.r, tc.g, tc.b, 1);
      }
      if (ds.tint !== undefined || ds.walls) {
        // close the cabinet off with side walls at its door's edges
        const sx = ds.side === 'L' ? -1 : 1;
        const base = (ds.side === 'L' ? 0 : 2 * this.n) + d.i * 2;
        for (const [k, dz] of [[0, DOOR_W / 2 - 0.01], [1, -DOOR_W / 2 + 0.01]] as const) {
          const m = new THREE.Matrix4().compose(
            new THREE.Vector3(sx * (AISLE_W / 2 + CAB_D / 2), DOOR_Y + DOOR_H / 2, this.doorZ(d.i) + dz),
            new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0),
            new THREE.Vector3(1, 1, 1),
          );
          this.dividers.setMatrixAt(base + k, m);
        }
      }
      const arr = ds.side === 'L' ? this.uDoorL : this.uDoorR;
      arr[d.i].set(col.r * g, col.g * g, col.b * g, ds.shelves === false ? 0 : ds.tubs === false ? 0.5 : ds.shelvesAbove !== undefined ? 2 + Math.max(0, ds.shelvesAbove) : 1);
      const fo = ds.fogOut ?? open;
      if (fo > 0.001 && fogK < this.fog.length) {
        const f = this.fog[fogK++];
        const sx = ds.side === 'L' ? -1 : 1;
        f.mat.uniforms.uAmt.value = fo;
        f.mat.uniforms.uTime.value = t;
        f.mat.uniforms.uOpenT.value = ds.openT ?? t - 1;
        f.mat.uniforms.uOrigin.value.set(sx * (AISLE_W / 2 + 0.05), 0, this.doorZ(d.i));
        f.mat.uniforms.uOut.value.set(-sx, 0, 0);
        f.mat.uniforms.uCol.value.copy(col).multiplyScalar(Math.max(0.35, g));
      }
    }
    // ceiling: day = every fixture on; night = one flickering tube, the rest dark
    const tube = s.nightTube ?? 2;
    const fl = s.flicker ?? 0.6;
    const flick = (() => {
      // a dying tube: mostly on, with stutters and dropouts (pure function of time)
      const a = Math.floor(t * 9);
      const b = Math.floor(t * 23);
      let v = 0.85 + 0.15 * Math.sin(t * 120);
      if (hash(a * 1.7) < 0.22 * fl) v *= 0.15 + 0.3 * hash(b);
      if (hash(Math.floor(t * 2.3) * 3.1) < 0.12 * fl) v *= hash(b * 2.2) < 0.5 ? 0.05 : 1;
      return v;
    })();
    for (let k = 0; k < this.nFix; k++) {
      const on = (1 - night) + night * (k === tube ? flick : 0);
      this.fixtureGlow.setX(k * 2, on * light);
      this.fixtureGlow.setX(k * 2 + 1, on * light * (k === tube ? 0.15 : 1));
    }
    this.fixtureGlow.needsUpdate = true;
    this.dividers.instanceMatrix.needsUpdate = true;
    for (const r of this.strips) r.intensity = 1.8 * (1 - night) * light;
    this.nightLight.intensity = 14 * night * flick * light;
    const tz = this.fixZ[Math.max(0, Math.min(this.fixZ.length - 1, tube))] ?? -2;
    this.nightLight.position.set(-0.55, CEIL_Y - 0.1, tz);
    this.nightLight.rotation.set(-Math.PI / 2, 0, 0);
    this.fill.intensity = (0.15 * (1 - night) + 0.02 * night) * light;
    (this.farWall.material as THREE.ShaderMaterial).uniforms.uL.value = (1 - 0.92 * night) * light;
    // at night the grey-room reflections would make steel and walls read light grey: scale them down
    if (this.envBase.size === 0) this.group.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (m && (m as THREE.MeshStandardMaterial).isMeshStandardMaterial && !this.envBase.has(m)) this.envBase.set(m, m.envMapIntensity);
    });
    for (const [m, k] of this.envBase) m.envMapIntensity = k * (1 - 0.9 * night);
    for (const h of this.headers) h.emissiveIntensity = 0.8 * light * (1 - 0.85 * night) * (s.header ?? 1);
    // floor
    const reflect = (s.reflect ?? true) && !!this.floorR;
    if (this.floorR) {
      this.floorR.visible = reflect;
      (this.floorR.material as THREE.ShaderMaterial).uniforms.uLight.value = (1 - 0.85 * night) * light;
    }
    this.floorPlain.visible = !reflect;
    (this.floorPlain.material as THREE.ShaderMaterial).uniforms.uLight.value = (1 - 0.85 * night) * light;
  }
}
