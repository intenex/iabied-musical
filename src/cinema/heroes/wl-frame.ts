import * as THREE from 'three';
import type { Cinema } from '../cinema.ts';
import { NOISE } from '../glsl/common.glsl.ts';
import { WL } from '../songs/life/palette.ts';
import {
  LAST,
  layout,
  capitals,
  hills,
  sun as sunPlan,
  itDrawing,
  race as racePlan,
  polyLen,
  type P,
  type Strokes,
  type Layout,
} from './wl-frame-art.ts';

/**
 * THE LAST PANEL ON ITS FRAME (No. 19 "Where There's Life", builder E; SHARED hero: A's intro shows its silhouette,
 * D's prayer ends on its needle). docs/storyboard-19.md › The idea, INK MEANS NOT BUILT, THE NEEDLE.
 *
 * The chronicle is still being made. Its last stretch of linen is laced into an embroiderer's SLATE FRAME standing
 * on two oak trestles before the great east window: two oak ROLLERS at its left and right ends (the hanging's long
 * cloth wound thick onto the left one, the blank linen still to come on the right), two flat STRETCHERS through the
 * rollers' slotted ends, held by pegs, the linen's hems laced over them with twine; a narrow shelf across the
 * trestles in front carries the TOOLS (a pin cushion, stork scissors, a thimble, a basket of wool skeins, a spool of
 * gilt thread). On the panel (wl-frame-art.ts): the designer's iron-gall INK PLAN (the race of horsemen toward IT;
 * IT, a vast shape only ever drawn in ink; the caption HERE THEY RACE TO BUILD AN AI SMARTER THAN US; the thesis IF
 * ANYONE BUILDS IT, EVERYONE DIES), then THE THREAD (the racers half stitched; the thesis stitched in walnut wool;
 * the IF in couched gold; the stitched sun on the horizon; THE REST IS NOT STITCHED YET). A needle threaded with
 * gold is parked in the linen beside the IF. The sun comes up behind it: the linen is translucent (backlit).
 *
 * Stable API (it only grows):
 *
 *   import { WlFrame, FRAME } from '../../../heroes/wl-frame.ts';
 *
 *   const frame = await WlFrame.create(cin, { words? });   // in setup(); words = SHARED.panels.last (default)
 *   ctx.group.add(frame.group);                             // already placed at the hall's frame place (A's HALL.frame)
 *   frame.update(sub.t, state);                             // every sub-frame: a pure function of the state you pass
 *
 *   state (all optional; 0..1 progress values unless noted):
 *     ink       { race, it, thesis, caption }    the designer's ink drawing itself (1 = drawn; default all 1)
 *     stitch    { race, thesis, if, sun, hills, rest }   how much is stitched (race 0.5 = half stitched; default:
 *               race 0.45, the rest 0). thesis stitches letter by letter, if couches the I then the F.
 *     needle    { mode: 'parked' | 'pierce' | 'none', pierce?, pull? }
 *               parked: in the linen beside the IF, its gold tail hanging (THE NEEDLE).
 *               pierce: at the IF's first stitch (D's spoken line): pierce 0 → 1 = the point touches, goes through and
 *               the needle slides out of sight to its eye; pull 0 → 1 = the gold thread drawn through until taut.
 *     back      0..1+ the sun through the linen from behind (the linen glows; ink and stitches darken against it)
 *     glint     0..1+ extra sparkle on the gilt (the IF blazing)
 *
 *   frame.anchor(name)       world point (THREE.Vector3, fixed: use it for look-at targets): 'panel' (working area
 *                            centre), 'it', 'itLabel', 'if', 'ifStart', 'sun', 'thesis', 'caption', 'race', 'lead'
 *                            (the leading horseman), 'needle', 'rest', 'tools', 'label' (where a museum label sits
 *                            on its stand), 'roll' (the chronicle's roll), 'top' (top stretcher centre)
 *   frame.point(x, y, z?)    world point at panel cm (x, y) (z cm out of the linen toward the visitor)
 *   frame.normal()           world normal of the panel's face (toward the visitor)
 *   frame.framing(name, portrait) → { pos, target, fov, focus }  fixed camera poses: 'hall' (the frame from the
 *                            hall, the window behind), 'square' (the whole panel square-on), 'it' (macro on IT),
 *                            'if' (the IF and its sun), 'needle' (macro on the parked needle), 'race', 'thesis',
 *                            'rest', 'tools', 'sun' (low, the sun's line through the stitched sun), 'last' (the
 *                            film's last shot: risen off the frame, the IF against the sky over the sill)
 *   frame.sunLine(dir, dist) a camera position `dist` m from the stitched sun along the line to the real sun
 *                            (dir = world direction TO the sun): stand there and the real sun sits behind the
 *                            stitched one.
 *   frame.layout             the panel's layout in cm (wl-frame-art.ts › layout)
 *   FRAME                    sizes (m) and the place (until wl-hall exports HALL.frame)
 *
 * UNITS. World metres (A's hall: x east, y up, z south). The group's origin is the floor point under the panel's
 * centre; the frame faces west (local +z = world −x, local +x = the visitor's right = south). Panel cm as
 * wl-frame-art.ts (origin at the working area's centre, x right, y up).
 *
 * LIGHT. Every material here is lit by the hall's analytic light (wl-a's HALL_GLSL / HALL_U: hallDiffuse, hallSpec,
 * sunMask, transmit). Until wl-hall lands a local stand-in with the same functions is used (FRAME_LIGHT, set by
 * the caller with setFrameLight()).
 *
 * Owner: builder E (wl-e). The API only grows; tell the director when it changes.
 */

// ---------------------------------------------------------------- sizes and place

export const FRAME = {
  /** the hall's frame place (A's HALL.frame): world floor point and the facing (west) */
  at: new THREE.Vector3(46.4, 0, 5.5),
  /** rotation about y: local +z → world −x */
  yaw: -Math.PI / 2,
  /** the panel's centre above the floor (m) */
  centreY: 1.18,
  /** the frame leans back (rad) */
  tilt: THREE.MathUtils.degToRad(14),
  /** the working area (m) = LAST.W × LAST.H cm */
  W: LAST.W / 100,
  H: LAST.H / 100,
  /** the rollers: oak core radius, the chronicle wound on the left one, the blank linen on the right (outer radii) */
  rollerR: 0.026,
  rollL: 0.078,
  rollR: 0.044,
  /** how far each roller runs past the linen's hems, top and bottom (m) */
  rollerOver: 0.16,
  /** the stretchers: gap from the linen's hem, width (in the panel plane), thickness, overhang past the rollers */
  stretch: { gap: 0.05, w: 0.044, t: 0.017, over: 0.2 },
  /** the trestles' x positions (local), beam height is computed to carry the bottom stretcher */
  trestleX: 0.68,
  /** the tool shelf in front (local z, depth, length) */
  shelf: { z: 0.2, d: 0.2, len: 1.5, t: 0.022 },
  /** the ink texture's resolution (px per cm) */
  inkPx: 24,
};

// ---------------------------------------------------------------- light (stand-in for wl-hall's HALL_GLSL)

/**
 * The hall's light, stand-in: the same function names wl-hall exports (hallDiffuse, hallSpec, sunMask, transmit),
 * driven by these uniforms (world space). Callers set them from their dawn with setFrameLight(); when wl-hall lands
 * every material switches to HALL_U and HALL_GLSL.
 */
export const FRAME_LIGHT = {
  uSunDir: { value: new THREE.Vector3(1, 0.04, 0.12).normalize() },
  uSunCol: { value: new THREE.Vector3(0, 0, 0) },
  uSkyCol: { value: new THREE.Vector3(0.1, 0.105, 0.125) },
  uEastCol: { value: new THREE.Vector3(0.05, 0.04, 0.035) },
};
export function setFrameLight(o: { sunDir?: THREE.Vector3Like; sun?: [number, number, number]; sky?: [number, number, number]; east?: [number, number, number] }) {
  if (o.sunDir) FRAME_LIGHT.uSunDir.value.set(o.sunDir.x, o.sunDir.y, o.sunDir.z).normalize();
  if (o.sun) FRAME_LIGHT.uSunCol.value.set(...o.sun);
  if (o.sky) FRAME_LIGHT.uSkyCol.value.set(...o.sky);
  if (o.east) FRAME_LIGHT.uEastCol.value.set(...o.east);
}
const LIGHT_GLSL = /* glsl */ `
uniform vec3 uSunDir, uSunCol, uSkyCol, uEastCol;
float sunMask(vec3 p){
  // the great east window (x = 48, z 3.7..7.3, y 0.6..6.4) seen from p toward the sun, with its glazing bars
  if (uSunDir.x <= 0.01) return 0.0;
  float s = (48.0 - p.x) / uSunDir.x;
  vec3 q = p + uSunDir * s;
  float inz = smoothstep(3.7, 3.76, q.z) * (1.0 - smoothstep(7.24, 7.3, q.z));
  float iny = smoothstep(0.6, 0.66, q.y) * (1.0 - smoothstep(6.34, 6.4, q.y));
  float bz = abs(fract((q.z - 3.7) / 0.6) - 0.5) * 0.6;
  float by = abs(fract((q.y - 0.6) / 0.48) - 0.5) * 0.48;
  float bars = smoothstep(0.012, 0.022, bz) * smoothstep(0.01, 0.02, by);
  return inz * iny * mix(1.0, bars, 0.85);
}
vec3 hallIrr(vec3 p, vec3 n){
  float nd = max(dot(n, uSunDir), 0.0);
  vec3 sky = uSkyCol * (0.55 + 0.45 * n.y) + uSkyCol * 0.25 * max(-n.x, 0.0);
  vec3 east = uEastCol * (0.5 + 0.5 * max(n.x, 0.0));
  return uSunCol * nd * sunMask(p) + sky + east;
}
vec3 hallSpec(vec3 p, vec3 n, vec3 v, float rough){
  vec3 h = normalize(uSunDir + v);
  float a = max(rough * rough, 0.002);
  float nh = max(dot(n, h), 0.0);
  float d = a * a / (3.14159 * pow(nh * nh * (a * a - 1.0) + 1.0, 2.0));
  float nl = max(dot(n, uSunDir), 0.0);
  vec3 skyR = uSkyCol * 0.35 * (1.0 - rough) * (0.5 + 0.5 * reflect(-v, n).y);
  return uSunCol * sunMask(p) * d * nl * 0.25 + skyR + uEastCol * 0.4 * (1.0 - rough) * max(reflect(-v, n).x, 0.0);
}
vec3 hallTrans(vec3 p, vec3 n){
  // the sun through a thin cloth from behind (n = the face toward the viewer)
  float nd = max(dot(-n, uSunDir), 0.0);
  return uSunCol * (0.35 + 0.65 * nd) * sunMask(p) + uEastCol * 0.6;
}
`;
const lightUniforms = () => FRAME_LIGHT;

// ---------------------------------------------------------------- materials

const lin = (hex: string) => {
  const c = new THREE.Color(hex);
  return new THREE.Vector3(c.r, c.g, c.b);
};

const SURF_VERT = /* glsl */ `
varying vec3 vP; varying vec3 vN; varying vec2 vUv; varying vec3 vO;
void main(){
  vUv = uv; vO = position;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vP = wp.xyz; vN = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

/** a lit surface for the frame's wood, metal and props (the hall's light; procedural grain per kind) */
export function surface(o: { color: string; rough?: number; metal?: number; kind?: 'oak' | 'steel' | 'gold' | 'brass' | 'wool' | 'velvet' | 'twine' | 'wicker' | 'plain'; grain?: number; side?: THREE.Side }) {
  const kind = { plain: 0, oak: 1, steel: 2, gold: 3, brass: 4, wool: 5, velvet: 6, twine: 7, wicker: 8 }[o.kind ?? 'plain'];
  return new THREE.ShaderMaterial({
    uniforms: {
      ...lightUniforms(),
      uAlb: { value: lin(o.color) },
      uRough: { value: o.rough ?? 0.6 },
      uMetal: { value: o.metal ?? 0 },
      uKind: { value: kind },
      uGrain: { value: o.grain ?? 1 },
      uGlint: { value: 0 },
    },
    vertexShader: SURF_VERT,
    fragmentShader: /* glsl */ `
      ${NOISE}
      ${LIGHT_GLSL}
      uniform vec3 uAlb; uniform float uRough, uMetal, uKind, uGrain, uGlint;
      varying vec3 vP; varying vec3 vN; varying vec2 vUv; varying vec3 vO;
      void main(){
        vec3 n = normalize(vN);
        if (!gl_FrontFacing) n = -n;
        vec3 v = normalize(cameraPosition - vP);
        vec3 alb = uAlb;
        float rough = uRough;
        if (uKind == 1.0) {
          // oak: long grain along the piece (object y or the longest axis is uv.y), rays, a waxed finish
          float g = fbm3(vec3(vO.x * 9.0, vO.y * 220.0 * uGrain, vO.z * 9.0) * vec3(1.0, 0.04, 1.0) + vec3(0.0, vO.y * 2.0, 0.0));
          float lines = sin((vO.x + vO.z) * 260.0 + g * 9.0) * 0.5 + 0.5;
          float ray = smoothstep(0.92, 1.0, vnoise(vec3(vO.x * 40.0, vO.y * 6.0, vO.z * 40.0)));
          alb *= 0.78 + 0.28 * g + 0.12 * lines - 0.1 * ray;
          rough = clamp(uRough - 0.15 * lines, 0.2, 1.0);
        } else if (uKind == 5.0 || uKind == 6.0) {
          float f = vnoise(vP * 900.0) * 0.5 + vnoise(vP * 2600.0) * 0.5;
          alb *= 0.85 + 0.3 * f;
        } else if (uKind == 7.0) {
          alb *= 0.85 + 0.25 * sin(vUv.x * 900.0 + vUv.y * 30.0);
        } else if (uKind == 8.0) {
          float w = sin(vUv.x * 160.0) * sin(vUv.y * 60.0 + step(0.5, fract(vUv.x * 80.0 / 3.14159)) * 3.14159);
          alb *= 0.7 + 0.35 * (w * 0.5 + 0.5);
          n = normalize(n + 0.25 * w * normalize(cross(n, vec3(0.0, 1.0, 0.0)) + 1e-4));
        } else if (uKind == 3.0 || uKind == 4.0) {
          float sc = vnoise(vP * 3000.0);
          rough = clamp(uRough + (sc - 0.5) * 0.12, 0.08, 1.0);
        }
        vec3 diff = hallIrr(vP, n);
        vec3 spec = hallSpec(vP, n, v, rough);
        vec3 f0 = mix(vec3(0.035), alb, uMetal);
        float fres = pow(1.0 - max(dot(n, v), 0.0), 5.0);
        vec3 F = f0 + (1.0 - f0) * fres * (1.0 - rough);
        vec3 col = diff * alb * (1.0 - uMetal) + spec * F * (1.0 + uGlint * 4.0) + diff * alb * uMetal * 0.25;
        gl_FragColor = vec4(col, 1.0);
      }`,
    side: o.side ?? THREE.FrontSide,
  });
}

// ---------------------------------------------------------------- the panel's ink (packed textures)

type InkGroup = 'race' | 'it' | 'thesis' | 'caption';
const INK_GROUPS: InkGroup[] = ['race', 'it', 'thesis', 'caption'];

interface InkStroke {
  pts: P[];
  w: number;
  group: InkGroup;
}

/**
 * Rasterise the ink plan: per group (one per RGBA channel) its DENSITY (soft pen, feathered) and its ORDER (0..1
 * along the group's drawing, a wider pen so the density's soft edge sits inside it). Each group draws itself as
 * its uniform progress passes the order.
 */
function rasteriseInk(strokes: InkStroke[], L: Layout, pxPerCm: number) {
  const Wpx = Math.round(L.W * pxPerCm);
  const Hpx = Math.round(L.H * pxPerCm);
  const cv = document.createElement('canvas');
  cv.width = Wpx;
  cv.height = Hpx;
  const c = cv.getContext('2d', { willReadFrequently: true })!;
  const X = (x: number) => (x + L.W / 2) * pxPerCm;
  const Y = (y: number) => (L.H / 2 - y) * pxPerCm;
  const dens = new Uint8Array(Wpx * Hpx * 4);
  const ord = new Uint8Array(Wpx * Hpx * 4);
  INK_GROUPS.forEach((g, gi) => {
    const list = strokes.filter((s) => s.group === g);
    const total = list.reduce((a, s) => a + polyLen(s.pts) + 0.5, 0) || 1;
    // density: a soft feather pass, then the line
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#000';
    c.fillRect(0, 0, Wpx, Hpx);
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.globalCompositeOperation = 'lighter';
    for (const pass of [0, 1]) {
      for (const s of list) {
        if (s.pts.length < 2) continue;
        c.strokeStyle = pass === 0 ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.86)';
        c.lineWidth = s.w * pxPerCm * (pass === 0 ? 2.1 : 1);
        c.beginPath();
        c.moveTo(X(s.pts[0][0]), Y(s.pts[0][1]));
        for (let i = 1; i < s.pts.length; i++) c.lineTo(X(s.pts[i][0]), Y(s.pts[i][1]));
        c.stroke();
      }
    }
    let img = c.getImageData(0, 0, Wpx, Hpx).data;
    for (let i = 0; i < Wpx * Hpx; i++) dens[i * 4 + gi] = img[i * 4];
    // order: segments coloured by their position along the group's drawing (max-composited)
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#000';
    c.fillRect(0, 0, Wpx, Hpx);
    c.globalCompositeOperation = 'lighten';
    let acc = 0;
    for (const s of list) {
      for (let i = 1; i < s.pts.length; i++) {
        const [ax, ay] = s.pts[i - 1], [bx, by] = s.pts[i];
        const l = Math.hypot(bx - ax, by - ay);
        const o = Math.min(255, Math.max(1, Math.round(((acc + l * 0.5) / total) * 254) + 1));
        c.strokeStyle = `rgb(${o},${o},${o})`;
        c.lineWidth = s.w * pxPerCm * 2.6 + 2;
        c.beginPath();
        c.moveTo(X(ax), Y(ay));
        c.lineTo(X(bx), Y(by));
        c.stroke();
        acc += l;
      }
      acc += 0.5;
    }
    img = c.getImageData(0, 0, Wpx, Hpx).data;
    for (let i = 0; i < Wpx * Hpx; i++) ord[i * 4 + gi] = img[i * 4];
  });
  // canvas rows run top-down; DataTexture rows bottom-up (flipY false): flip rows
  const flip = (a: Uint8Array) => {
    const out = new Uint8Array(a.length);
    const row = Wpx * 4;
    for (let y = 0; y < Hpx; y++) out.set(a.subarray(y * row, (y + 1) * row), (Hpx - 1 - y) * row);
    return out;
  };
  const mk = (a: Uint8Array, linear: boolean) => {
    const t = new THREE.DataTexture(flip(a), Wpx, Hpx, THREE.RGBAFormat, THREE.UnsignedByteType);
    t.magFilter = THREE.LinearFilter;
    t.minFilter = linear ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
    t.generateMipmaps = linear;
    t.anisotropy = 8;
    t.colorSpace = THREE.NoColorSpace;
    t.needsUpdate = true;
    return t;
  };
  return { dens: mk(dens, true), ord: mk(ord, false) };
}

/** the panel's whole ink plan as stroke lists (cm), by group, in drawing order */
function inkPlan(L: Layout, words: LastWords): InkStroke[] {
  const out: InkStroke[] = [];
  const k = L.k;
  const add = (g: InkGroup, s: Strokes, w: number) => {
    for (const p of s) if (p.length > 1) out.push({ pts: p, w, group: g });
  };
  // THE RACE: the ground line, the horizon hills and sun (the plan for them), and each horseman
  const ground: P[] = [];
  for (let i = 0; i <= 60; i++) {
    const x = L.ground.x0 + ((L.ground.x1 - L.ground.x0) * i) / 60;
    ground.push([x, L.ground.y - 0.6 * k + Math.sin(i * 0.9) * 0.25 * k]);
  }
  add('race', [ground], 0.16);
  const hl = hills(L);
  add('race', [hl.top], 0.14);
  const sp = sunPlan(L);
  add('race', [sp.disc, ...sp.rays], 0.13);
  for (const r of racePlan(L)) {
    const h = r.h;
    add('race', [h.body, ...h.legs, h.tail, h.mane, h.rider.torso, h.rider.head, h.rider.leg, h.rider.arm, h.rider.reins, h.rider.mallet, h.rider.malletHead], 0.14);
  }
  // IT: the body, its arms, the mask, the eyes, the shading, the label
  const it = itDrawing(L);
  add('it', [it.body], 0.2);
  add('it', it.arms, 0.15);
  add('it', it.mask, 0.16);
  add('it', it.eyes, 0.11);
  add('it', it.pupils.map(([x, y]) => [[x, y], [x + 0.05, y + 0.05]] as P[]), 0.42 * k);
  add('it', it.hatch, 0.07);
  add('it', it.marks, 0.06);
  const lab = capitals(words.it, L.it.label.x, L.it.label.y, L.it.label.cap, { seed: 7, jitter: 0.05, slant: 0.04 });
  add('it', lab.strokes, 0.42 * k);
  // THE THESIS: the IF, then ANYONE BUILDS IT, / EVERYONE DIES, as the designer's quick capitals
  const ifRun = capitals(words.thesis[0], L.ifBox.x, L.ifBox.y, L.ifBox.cap, { seed: 3, jitter: 0.02, tracking: 1.2 });
  add('thesis', ifRun.strokes, 0.3 * k);
  const t1 = capitals(words.thesis[1], L.thesis.x, L.thesis.y1, L.thesis.cap, { seed: 4, jitter: 0.03 });
  const t2 = capitals(words.thesis[2], L.thesis.x, L.thesis.y2, L.thesis.cap, { seed: 5, jitter: 0.03 });
  add('thesis', t1.strokes, 0.18 * k);
  add('thesis', t2.strokes, 0.18 * k);
  // THE CAPTION in two lines
  const half = splitCaption(words.race);
  const c1 = capitals(half[0], L.caption.x, L.caption.y1, L.caption.cap, { seed: 8, jitter: 0.04, slant: 0.06 });
  const c2 = capitals(half[1], L.caption.x, L.caption.y2, L.caption.cap, { seed: 9, jitter: 0.04, slant: 0.06 });
  add('caption', c1.strokes, 0.11);
  add('caption', c2.strokes, 0.11);
  return out;
}

/** HERE THEY RACE TO BUILD AN AI SMARTER THAN US → two balanced lines */
export function splitCaption(s: string): [string, string] {
  const w = s.split(' ');
  let best = 1;
  let bestD = Infinity;
  for (let i = 1; i < w.length; i++) {
    const d = Math.abs(w.slice(0, i).join(' ').length - w.slice(i).join(' ').length);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return [w.slice(0, best).join(' '), w.slice(best).join(' ')];
}

// ---------------------------------------------------------------- the linen

const LINEN_FRAG = /* glsl */ `
${NOISE}
${LIGHT_GLSL}
uniform sampler2D tInkD, tInkO;
uniform vec4 uInkP;
uniform vec2 uSize;      // working area, cm
uniform vec2 uOff;       // this mesh's uv → panel cm: cm = (uv - 0.5) * uSpan + uOff
uniform vec2 uSpan;
uniform float uBack, uThreads, uHasInk;
uniform vec3 uLinen, uInk;
varying vec3 vP; varying vec3 vN; varying vec2 vUv;

// plain weave: height (0..1) and which thread is on top (0 weft, 1 warp) at panel cm (x, y)
float weave(vec2 q, out float warpTop, out float gap){
  vec2 c = q * uThreads;
  vec2 i = floor(c), f = fract(c);
  float par = mod(i.x + i.y, 2.0);
  // slubs: each thread's thickness wanders along it
  float slubW = 0.82 + 0.3 * vnoise(vec3(i.x * 1.7, q.y * 1.3, 3.1));   // warp (vertical) thread i.x
  float slubF = 0.82 + 0.3 * vnoise(vec3(i.y * 1.9, q.x * 1.3, 7.7));   // weft (horizontal) thread i.y
  float pw = pow(max(0.0, 1.0 - pow(abs(f.x - 0.5) * 2.0 / slubW, 2.0)), 0.6);
  float pf = pow(max(0.0, 1.0 - pow(abs(f.y - 0.5) * 2.0 / slubF, 2.0)), 0.6);
  float up = par > 0.5 ? 1.0 : 0.0;
  // the thread on top arches over the crossing; the one below shows at the cell's ends
  float arch = sin(3.14159 * (up > 0.5 ? f.y : f.x));
  float hw = pw * (up > 0.5 ? 0.62 + 0.38 * arch : 0.45);
  float hf = pf * (up > 0.5 ? 0.45 : 0.62 + 0.38 * arch);
  warpTop = hw > hf ? 1.0 : 0.0;
  gap = (1.0 - pw) * (1.0 - pf);
  return max(hw, hf);
}

void main(){
  vec2 cm = (vUv - 0.5) * uSpan + uOff;
  vec2 uv = cm / uSize + 0.5;
  vec3 n0 = normalize(vN);
  bool front = gl_FrontFacing;
  if (!front) n0 = -n0;
  vec3 v = normalize(cameraPosition - vP);
  // level of detail: how many threads per pixel
  float fp = length(fwidth(cm * uThreads));
  float lod = smoothstep(0.35, 1.1, fp);
  float wt, gap;
  float h = weave(cm, wt, gap);
  float e = 0.02;
  float wt2, g2;
  float hx = weave(cm + vec2(e, 0.0), wt2, g2);
  float hy = weave(cm + vec2(0.0, e), wt2, g2);
  vec2 grad = vec2(hx - h, hy - h) / e;
  // tangent frame on the panel (local x, y → world)
  vec3 T = normalize(dFdx(vP) * dFdy(cm).y - dFdy(vP) * dFdx(cm).y);
  vec3 B = normalize(cross(n0, T));
  float bump = 0.010 * (1.0 - lod);
  vec3 n = normalize(n0 - (T * grad.x + B * grad.y) * bump * (front ? 1.0 : -1.0));
  // colour: flax, per-thread tone, shives, age
  float th = wt > 0.5 ? vnoise(vec3(floor(cm.x * uThreads) * 0.9, cm.y * 0.4, 1.0)) : vnoise(vec3(floor(cm.y * uThreads) * 0.9, cm.x * 0.4, 2.0));
  vec3 alb = uLinen * (0.86 + 0.2 * th);
  alb *= mix(0.78 + 0.3 * h, 1.0, lod);
  float shive = smoothstep(0.86, 0.9, vnoise(vec3(cm * vec2(2.2, 0.35), 5.0))) * smoothstep(0.6, 0.9, vnoise(vec3(cm * 0.7, 9.0)));
  alb = mix(alb, uLinen * vec3(0.42, 0.36, 0.28), shive * 0.7);
  alb *= 0.94 + 0.08 * fbm3(vec3(cm * 0.05, 4.0));
  // the ink: iron-gall, feathered into the weave, drawn as each group's progress passes its order
  float ink = 0.0;
  if (uHasInk > 0.5 && uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0) {
    vec4 d = texture2D(tInkD, uv);
    vec4 o = texture2D(tInkO, uv);
    vec4 ok = 1.0 - smoothstep(uInkP - 0.006, uInkP + 0.002, o);
    ok *= step(0.002, uInkP);
    vec4 di = d * ok;
    ink = max(max(di.r, di.g), max(di.b, di.a));
    // the pen wets the tops of the threads more than the valleys; a little bleed along the fibre
    float soak = mix(0.72 + 0.4 * h, 1.0, lod);
    ink = clamp(ink * soak * (0.9 + 0.2 * vnoise(vec3(cm * 6.0, 1.0))), 0.0, 1.0);
  }
  vec3 inkC = uInk * (0.8 + 0.25 * vnoise(vec3(cm * 1.3, 2.0)));
  alb = mix(alb, inkC, ink * 0.92);
  // light: the hall, the linen's sheen along the warp, and the sun through the cloth
  vec3 diff = hallIrr(vP, n);
  vec3 spec = hallSpec(vP, n, v, 0.62) * 0.35 * (1.0 - ink);
  vec3 col = diff * alb + spec;
  // translucency: thin linen glows when the sun is behind it; the weave's gaps glow brightest; ink blocks it
  vec3 tr = hallTrans(vP, n0);
  float through = mix(0.32 + 0.9 * gap, 0.5, lod) * (1.0 - ink * 0.88);
  col += tr * uBack * through * uLinen * vec3(1.0, 0.86, 0.66) * 0.55;
  gl_FragColor = vec4(col, 1.0);
}`;

function linenMaterial(o: { ink?: { dens: THREE.Texture; ord: THREE.Texture }; span: [number, number]; off?: [number, number]; L: Layout; side?: THREE.Side }) {
  return new THREE.ShaderMaterial({
    uniforms: {
      ...lightUniforms(),
      tInkD: { value: o.ink?.dens ?? null },
      tInkO: { value: o.ink?.ord ?? null },
      uInkP: { value: new THREE.Vector4(1, 1, 1, 1) },
      uSize: { value: new THREE.Vector2(o.L.W, o.L.H) },
      uSpan: { value: new THREE.Vector2(...o.span) },
      uOff: { value: new THREE.Vector2(...(o.off ?? [0, 0])) },
      uBack: { value: 0 },
      uThreads: { value: 20 },
      uHasInk: { value: o.ink ? 1 : 0 },
      uLinen: { value: lin(WL.linen) },
      uInk: { value: lin(WL.ink) },
    },
    vertexShader: SURF_VERT,
    fragmentShader: LINEN_FRAG,
    side: o.side ?? THREE.DoubleSide,
  });
}

// ---------------------------------------------------------------- geometry helpers

function box(w: number, h: number, d: number, mat: THREE.Material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  return m;
}
function cyl(r: number, len: number, mat: THREE.Material, seg = 24) {
  return new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg, 1), mat);
}
/** a tube along points (local) */
function tube(pts: THREE.Vector3[], r: number, mat: THREE.Material, seg = 64, radial = 6, closed = false) {
  const curve = new THREE.CatmullRomCurve3(pts, closed, 'centripetal');
  return new THREE.Mesh(new THREE.TubeGeometry(curve, seg, r, radial, closed), mat);
}

// ---------------------------------------------------------------- the needle

const NEEDLE_LEN = 0.048;
const NEEDLE_R = 0.00045;

/** a crewel needle (steel, a long eye), along +y from the point (y = 0) to the eye's top (y = NEEDLE_LEN) */
function needleMesh(steel: THREE.Material) {
  const g = new THREE.Group();
  const prof: THREE.Vector2[] = [];
  const n = 40;
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const y = u * (NEEDLE_LEN - 0.0065);
    const r = u < 0.12 ? NEEDLE_R * Math.pow(u / 0.12, 0.7) : NEEDLE_R;
    prof.push(new THREE.Vector2(Math.max(r, 0.00001), y));
  }
  const shaft = new THREE.Mesh(new THREE.LatheGeometry(prof, 12), steel);
  g.add(shaft);
  // the eye: two flattened rails and a rounded head
  const eyeL = 0.0058;
  for (const s of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(NEEDLE_R * 0.42, NEEDLE_R * 0.42, eyeL, 8), steel);
    rail.position.set(s * NEEDLE_R * 0.62, NEEDLE_LEN - 0.0065 + eyeL / 2, 0);
    rail.scale.set(1, 1, 1.6);
    g.add(rail);
  }
  const head = new THREE.Mesh(new THREE.SphereGeometry(NEEDLE_R * 1.04, 12, 8), steel);
  head.position.set(0, NEEDLE_LEN - 0.0065 + eyeL, 0);
  head.scale.set(1, 0.7, 0.75);
  g.add(head);
  return g;
}

// ---------------------------------------------------------------- tools on the shelf

function tools(mats: Record<string, THREE.Material>) {
  const g = new THREE.Group();
  // a pin cushion: a squat, ribbed wool cushion with pins
  const cushion = new THREE.Group();
  const prof: THREE.Vector2[] = [];
  for (let i = 0; i <= 20; i++) {
    const a = (i / 20) * Math.PI;
    prof.push(new THREE.Vector2(Math.sin(a) * 0.045 + 0.0001, 0.028 - Math.cos(a) * 0.028));
  }
  const cg = new THREE.LatheGeometry(prof, 48);
  const pos = cg.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const a = Math.atan2(z, x);
    const k = 1 - 0.07 * Math.pow(Math.abs(Math.cos(a * 4)), 6);
    pos.setX(i, x * k);
    pos.setZ(i, z * k);
  }
  cg.computeVertexNormals();
  cushion.add(new THREE.Mesh(cg, mats.cushion));
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    const r = 0.012 + (i % 3) * 0.009;
    const pin = new THREE.Group();
    const shaft = cyl(0.0004, 0.022, mats.steel, 6);
    shaft.position.y = 0.011;
    pin.add(shaft);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.0022, 10, 8), i % 3 === 0 ? mats.pinRed : i % 3 === 1 ? mats.pinBone : mats.gold);
    head.position.y = 0.022;
    pin.add(head);
    pin.position.set(Math.cos(a) * r, 0.03 + (0.045 - r) * 0.2, Math.sin(a) * r);
    pin.rotation.set(Math.sin(a) * 0.4, 0, Math.cos(a) * 0.4);
    cushion.add(pin);
  }
  cushion.position.set(0.12, 0, -0.02);
  g.add(cushion);
  // a thimble: brass, dimpled crown
  const tp: THREE.Vector2[] = [];
  for (let i = 0; i <= 16; i++) {
    const u = i / 16;
    tp.push(new THREE.Vector2(0.0085 + 0.001 * (1 - u) - (u > 0.8 ? (u - 0.8) * 0.03 : 0), u * 0.02));
  }
  tp.push(new THREE.Vector2(0.0001, 0.0215));
  const thimble = new THREE.Mesh(new THREE.LatheGeometry(tp, 32), mats.brass);
  thimble.position.set(-0.02, 0, 0.03);
  g.add(thimble);
  // stork scissors: two gilt blades (the stork's beak), handles as the wings, lying flat
  const sc = new THREE.Group();
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0, 0);
  bladeShape.quadraticCurveTo(0.012, 0.004, 0.05, 0.0012);
  bladeShape.lineTo(0.05, -0.0004);
  bladeShape.quadraticCurveTo(0.02, -0.002, 0, -0.003);
  bladeShape.lineTo(0, 0);
  const bladeG = new THREE.ExtrudeGeometry(bladeShape, { depth: 0.0012, bevelEnabled: false });
  for (const s of [-1, 1]) {
    const b = new THREE.Mesh(bladeG, mats.gold);
    b.rotation.set(-Math.PI / 2, 0, s * 0.05);
    b.position.set(0, 0.0012 + (s > 0 ? 0.0012 : 0), 0);
    sc.add(b);
  }
  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(0, 0);
  bodyShape.bezierCurveTo(-0.01, 0.012, -0.03, 0.014, -0.036, 0.004);
  bodyShape.bezierCurveTo(-0.03, -0.004, -0.015, -0.006, 0, 0);
  const bodyG = new THREE.ExtrudeGeometry(bodyShape, { depth: 0.002, bevelEnabled: true, bevelSize: 0.0006, bevelThickness: 0.0006, bevelSegments: 2 });
  const sb = new THREE.Mesh(bodyG, mats.gold);
  sb.rotation.x = -Math.PI / 2;
  sb.position.y = 0.001;
  sc.add(sb);
  for (const s of [-1, 1]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.009, 0.0013, 8, 24), mats.gold);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(-0.045, 0.0016, s * 0.009);
    sc.add(ring);
  }
  sc.position.set(-0.16, 0, 0.02);
  sc.rotation.y = 0.5;
  g.add(sc);
  // a spool of gilt thread
  const spool = new THREE.Group();
  const flange = cyl(0.016, 0.004, mats.oak, 24);
  flange.position.y = 0.002;
  spool.add(flange);
  const f2 = flange.clone();
  f2.position.y = 0.036;
  spool.add(f2);
  const wound = cyl(0.0125, 0.03, mats.goldThread, 32);
  wound.position.y = 0.019;
  spool.add(wound);
  spool.position.set(0.3, 0, 0.0);
  g.add(spool);
  // a shallow wicker basket of wool skeins (plant dyes)
  const basket = new THREE.Group();
  const bp: THREE.Vector2[] = [new THREE.Vector2(0.0001, 0), new THREE.Vector2(0.075, 0), new THREE.Vector2(0.088, 0.05), new THREE.Vector2(0.09, 0.055)];
  basket.add(new THREE.Mesh(new THREE.LatheGeometry(bp, 40), mats.wicker));
  const dyes = ['skMadder', 'skWeld', 'skWoad', 'skSage', 'skWalnut', 'skBuff'];
  dyes.forEach((d, i) => {
    const a = (i / dyes.length) * Math.PI * 2 + 0.3;
    const sk = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.011, 10, 28), mats[d]);
    sk.scale.set(1, 0.42, 1);
    sk.position.set(Math.cos(a) * 0.034, 0.04 + (i % 2) * 0.008, Math.sin(a) * 0.034);
    sk.rotation.set(Math.PI / 2 + (i % 3) * 0.2, a, 0.2);
    basket.add(sk);
  });
  basket.position.set(0.52, 0, -0.01);
  g.add(basket);
  return g;
}

// ---------------------------------------------------------------- the hero

export interface LastWords {
  race: string;
  it: string;
  thesis: string[];
  if: string;
  unfinished: string;
}

export interface FrameState {
  ink?: Partial<Record<InkGroup, number>>;
  stitch?: { race?: number; thesis?: number; if?: number; sun?: number; hills?: number; rest?: number };
  needle?: { mode: 'parked' | 'pierce' | 'none'; pierce?: number; pull?: number };
  back?: number;
  glint?: number;
}

type AnchorName = 'panel' | 'it' | 'itLabel' | 'if' | 'ifStart' | 'sun' | 'thesis' | 'caption' | 'race' | 'lead' | 'needle' | 'rest' | 'tools' | 'label' | 'roll' | 'top';
export interface Framing {
  pos: THREE.Vector3;
  target: THREE.Vector3;
  fov: number;
  focus: number;
}

export class WlFrame {
  readonly group = new THREE.Group();
  /** the tilted slate (panel-local metres: the linen's plane is z = 0) */
  readonly slate = new THREE.Group();
  readonly layout: Layout;
  private linen!: THREE.ShaderMaterial;
  private linenMats: THREE.ShaderMaterial[] = [];
  private needle!: THREE.Group;
  private thread!: THREE.Mesh;
  private threadMat!: THREE.Material;
  private goldMats: THREE.ShaderMaterial[] = [];

  private constructor(readonly cin: Cinema, readonly words: LastWords) {
    this.layout = layout(LAST.W, LAST.H, LAST.border);
  }

  static async create(cin: Cinema, o: { words?: LastWords } = {}) {
    const words = o.words ?? (await import('../songs/life/copy.ts')).SHARED.panels.last;
    const f = new WlFrame(cin, words as LastWords);
    f.build();
    return f;
  }

  private build() {
    const L = this.layout;
    const F = FRAME;
    const g = this.group;
    g.position.copy(F.at);
    g.rotation.y = F.yaw;
    g.add(this.slate);
    this.slate.position.set(0, F.centreY, 0);
    this.slate.rotation.x = -F.tilt;

    const mats = {
      oak: surface({ color: WL.oak, rough: 0.55, kind: 'oak' }),
      oakDark: surface({ color: '#5E4430', rough: 0.6, kind: 'oak' }),
      steel: surface({ color: '#B9BCC0', rough: 0.22, metal: 1, kind: 'steel' }),
      gold: surface({ color: WL.gold, rough: 0.28, metal: 1, kind: 'gold' }),
      goldThread: surface({ color: WL.gold, rough: 0.34, metal: 1, kind: 'gold' }),
      brass: surface({ color: '#B08A4A', rough: 0.35, metal: 1, kind: 'brass' }),
      twine: surface({ color: '#CDBE9E', rough: 0.9, kind: 'twine' }),
      cushion: surface({ color: WL.madderDeep, rough: 0.95, kind: 'velvet' }),
      pinRed: surface({ color: WL.madder, rough: 0.3 }),
      pinBone: surface({ color: '#EDE6D6', rough: 0.3 }),
      wicker: surface({ color: '#B49465', rough: 0.85, kind: 'wicker' }),
      skMadder: surface({ color: WL.madder, rough: 0.95, kind: 'wool' }),
      skWeld: surface({ color: WL.weld, rough: 0.95, kind: 'wool' }),
      skWoad: surface({ color: WL.woad, rough: 0.95, kind: 'wool' }),
      skSage: surface({ color: WL.sage, rough: 0.95, kind: 'wool' }),
      skWalnut: surface({ color: WL.walnut, rough: 0.95, kind: 'wool' }),
      skBuff: surface({ color: WL.buff, rough: 0.95, kind: 'wool' }),
    };
    this.goldMats.push(mats.gold as THREE.ShaderMaterial, mats.goldThread as THREE.ShaderMaterial);

    // THE LINEN: the working area (with the ink), its hems, and the cloth wound on the rolls
    const Wm = F.W, Hm = F.H;
    const hem = 0.015;
    const ink = rasteriseInk(inkPlan(L, this.words), L, F.inkPx);
    this.linen = linenMaterial({ ink, span: [L.W, L.H + hem * 200], L });
    this.linenMats.push(this.linen);
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(Wm, Hm + 2 * hem, 8, 4), this.linen);
    this.slate.add(panel);
    // the hems: a turned double edge, top and bottom
    const hemMat = linenMaterial({ span: [L.W, 1.2], L });
    this.linenMats.push(hemMat);
    for (const s of [-1, 1]) {
      const h = new THREE.Mesh(new THREE.PlaneGeometry(Wm, 0.012), hemMat);
      h.position.set(0, s * (Hm / 2 + hem - 0.006), 0.0006);
      this.slate.add(h);
    }
    // the rolls: the chronicle (left, thick) and the blank linen (right)
    const rollMat = linenMaterial({ span: [Math.PI * 2 * F.rollL * 100, L.H], L });
    const blankMat = linenMaterial({ span: [Math.PI * 2 * F.rollR * 100, L.H], L });
    this.linenMats.push(rollMat, blankMat);
    const rollL = cyl(F.rollL, Hm + 2 * hem, rollMat, 64);
    rollL.position.set(-Wm / 2, 0, -F.rollL);
    this.slate.add(rollL);
    const rollR = cyl(F.rollR, Hm + 2 * hem, blankMat, 64);
    rollR.position.set(Wm / 2, 0, -F.rollR);
    this.slate.add(rollR);

    // THE ROLLERS: oak cores whose squared ends carry the stretchers' slots
    const rollerLen = Hm + 2 * F.rollerOver;
    for (const [s, r] of [[-1, F.rollL], [1, F.rollR]] as const) {
      const x = s * (Wm / 2);
      const z = -r;
      const core = cyl(F.rollerR, rollerLen, mats.oak, 20);
      core.position.set(x, 0, z);
      this.slate.add(core);
      for (const e of [-1, 1]) {
        const endY = e * (Hm / 2 + F.stretch.gap + F.stretch.w / 2);
        const block = box(0.062, 0.11, 0.05, mats.oak, x, endY, z);
        this.slate.add(block);
        // pegs through the stretcher beside each roller end
        const peg = cyl(0.0055, 0.07, mats.oakDark, 10);
        peg.rotation.x = Math.PI / 2;
        peg.position.set(x + s * 0.06, endY, z + 0.006);
        this.slate.add(peg);
      }
    }
    // THE STRETCHERS: flat laths through the rollers' ends, top and bottom
    const zL = -F.rollL, zR = -F.rollR;
    for (const e of [-1, 1]) {
      const y = e * (Hm / 2 + F.stretch.gap + F.stretch.w / 2);
      const len = Wm + 2 * F.stretch.over;
      const st = box(len, F.stretch.w, F.stretch.t, mats.oak, 0, y, (zL + zR) / 2);
      st.rotation.y = Math.atan2(zL - zR, Wm);
      this.slate.add(st);
      // peg holes along it (dark dots): small dark cylinders flush with the face
      for (let i = 0; i < 9; i++) {
        const hx = (Wm / 2 + 0.03 + i * 0.022) * (i % 2 ? 1 : -1);
        const hole = cyl(0.0035, 0.002, mats.oakDark, 8);
        hole.rotation.x = Math.PI / 2;
        hole.position.set(hx, y, (zL + zR) / 2 + F.stretch.t / 2 + 0.0005);
        this.slate.add(hole);
      }
      // the lacing: twine from the hem round the stretcher, every 4 cm
      const pts: THREE.Vector3[] = [];
      const n = Math.floor(Wm / 0.04);
      const sz = (zL + zR) / 2;
      for (let i = 0; i <= n; i++) {
        const x = -Wm / 2 + 0.02 + (i / n) * (Wm - 0.04);
        const hy = e * (Hm / 2 + hem - 0.004);
        const sy = y + e * (F.stretch.w / 2 + 0.002);
        pts.push(new THREE.Vector3(x, hy, 0.0015));
        pts.push(new THREE.Vector3(x + 0.008, sy, sz + F.stretch.t / 2 + 0.002));
        pts.push(new THREE.Vector3(x + 0.014, sy, sz - F.stretch.t / 2 - 0.002));
        pts.push(new THREE.Vector3(x + 0.02, hy, -0.002));
      }
      this.slate.add(tube(pts, 0.0007, mats.twine, n * 24, 5));
    }
    // back props: from the top stretcher's ends down behind to the trestles
    // (built in the hall group, after the trestles are placed)

    // THE TRESTLES: two oak trestles under the bottom stretcher, a shelf across their fronts
    this.slate.updateMatrix();
    const bottomStretch = new THREE.Vector3(0, -(Hm / 2 + F.stretch.gap + F.stretch.w), (zL + zR) / 2).applyMatrix4(this.slate.matrix);
    const topStretch = new THREE.Vector3(0, Hm / 2 + F.stretch.gap + F.stretch.w, (zL + zR) / 2 - F.stretch.t).applyMatrix4(this.slate.matrix);
    const beamY = bottomStretch.y - 0.012;
    for (const s of [-1, 1]) {
      const tx = s * F.trestleX;
      const tr = new THREE.Group();
      const beamLen = 0.62;
      const beamZ = bottomStretch.z + 0.06;
      tr.add(box(0.06, 0.07, beamLen, mats.oak, 0, beamY - 0.035, beamZ));
      // splayed legs, two at each end of the beam
      for (const ez of [-1, 1]) {
        for (const ex of [-1, 1]) {
          const top = new THREE.Vector3(ex * 0.025, beamY - 0.06, beamZ + ez * (beamLen / 2 - 0.06));
          const foot = new THREE.Vector3(ex * 0.16, 0, beamZ + ez * (beamLen / 2 - 0.0));
          const len = top.distanceTo(foot);
          const leg = box(0.045, len, 0.045, mats.oak);
          leg.position.copy(top).add(foot).multiplyScalar(0.5);
          leg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), top.clone().sub(foot).normalize());
          tr.add(leg);
        }
        // a stretcher bar between each pair of legs
        tr.add(box(0.22, 0.035, 0.03, mats.oak, 0, 0.26, beamZ + ez * (beamLen / 2 - 0.02)));
      }
      // a back prop from the beam's rear end up to the top stretcher
      const pFoot = new THREE.Vector3(0, beamY, beamZ - beamLen / 2 + 0.04);
      const pTop = new THREE.Vector3(0, topStretch.y - 0.02, topStretch.z - 0.02);
      const plen = pFoot.distanceTo(pTop);
      const prop = box(0.04, plen, 0.03, mats.oak);
      prop.position.copy(pFoot).add(pTop).multiplyScalar(0.5);
      prop.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), pTop.clone().sub(pFoot).normalize());
      tr.add(prop);
      tr.position.x = tx;
      g.add(tr);
    }
    // the shelf across the trestles' fronts, the tools on it
    const shelfY = beamY;
    const shelf = box(F.shelf.len, F.shelf.t, F.shelf.d, mats.oak, 0, shelfY + F.shelf.t / 2, bottomStretch.z + 0.06 + 0.31 - F.shelf.d / 2);
    g.add(shelf);
    const tl = tools(mats);
    tl.position.set(0.05, shelfY + F.shelf.t, shelf.position.z);
    g.add(tl);
    this.toolsAt.set(0.3, shelfY + 0.04, shelf.position.z);

    // THE NEEDLE and its gold thread
    this.needle = needleMesh(mats.steel);
    this.slate.add(this.needle);
    this.threadMat = mats.goldThread;
    this.thread = new THREE.Mesh(new THREE.BufferGeometry(), this.threadMat);
    this.slate.add(this.thread);
    this.poseNeedle({ mode: 'parked' });
  }

  private toolsAt = new THREE.Vector3();

  /** panel cm → slate-local metres */
  private sl(x: number, y: number, z = 0) {
    return new THREE.Vector3(x / 100, y / 100, z / 100);
  }

  /** world point at panel cm (x, y), z cm out of the linen */
  point(x: number, y: number, z = 0) {
    this.group.updateMatrixWorld(true);
    return this.sl(x, y, z).applyMatrix4(this.slate.matrixWorld);
  }
  normal() {
    this.group.updateMatrixWorld(true);
    return new THREE.Vector3(0, 0, 1).transformDirection(this.slate.matrixWorld);
  }

  anchor(name: AnchorName): THREE.Vector3 {
    const L = this.layout;
    switch (name) {
      case 'panel':
        return this.point(0, 0);
      case 'it':
        return this.point((L.it.x0 + L.it.x1) / 2, (L.it.y0 + L.top) / 2);
      case 'itLabel':
        return this.point(L.it.label.x + L.it.label.cap * 0.75, L.it.label.y + L.it.label.cap / 2);
      case 'if':
        return this.point(L.ifBox.x + L.ifBox.cap * 0.6, L.ifBox.y + L.ifBox.cap * 0.5);
      case 'ifStart':
        return this.point(L.ifStart.x, L.ifStart.y);
      case 'sun':
        return this.point(L.sun.x, L.sun.y + L.sun.r * 0.3);
      case 'thesis':
        return this.point(L.thesis.x + 38 * L.k, (L.thesis.y1 + L.thesis.y2) / 2 + L.thesis.cap / 2);
      case 'caption':
        return this.point(L.caption.x + 22 * L.k, (L.caption.y1 + L.caption.y2) / 2 + L.caption.cap / 2);
      case 'race':
        return this.point((L.race.x0 + L.race.x1) / 2, L.ground.y + 8 * L.k);
      case 'lead':
        return this.point(L.race.x1, L.ground.y + 8 * L.k);
      case 'needle':
        return this.point((L.needle.inX + L.needle.outX) / 2, (L.needle.inY + L.needle.outY) / 2, 0.6);
      case 'rest':
        return this.point(L.rest.x + 20 * L.k, (L.rest.y1 + L.rest.y2) / 2);
      case 'tools': {
        this.group.updateMatrixWorld(true);
        return this.toolsAt.clone().applyMatrix4(this.group.matrixWorld);
      }
      case 'label': {
        this.group.updateMatrixWorld(true);
        return new THREE.Vector3(0.95, 0, 0.55).applyMatrix4(this.group.matrixWorld);
      }
      case 'roll':
        return this.point(-L.W / 2 - FRAME.rollL * 100, 0, -FRAME.rollL * 100);
      case 'top':
        return this.point(0, L.H / 2 + FRAME.stretch.gap * 100);
    }
  }

  /** a camera position `dist` m from the stitched sun, on the line toward the real sun (dir = world dir to the sun) */
  sunLine(dir: THREE.Vector3Like, dist: number) {
    const d = new THREE.Vector3(dir.x, dir.y, dir.z).normalize();
    return this.anchor('sun').addScaledVector(d, -dist);
  }

  /**
   * Fixed camera poses (world). Distances are chosen so the named subject fills the frame in each aspect; callers
   * move within them on sub.t (a slow push, a drift) around these.
   */
  framing(name: 'hall' | 'square' | 'it' | 'if' | 'needle' | 'race' | 'thesis' | 'rest' | 'tools' | 'sun' | 'last', portrait: boolean): Framing {
    const nrm = this.normal();
    const up = new THREE.Vector3(0, 1, 0);
    const right = new THREE.Vector3().crossVectors(up, nrm).normalize().negate();
    const make = (target: THREE.Vector3, dist: number, fov: number, lift = 0, side = 0): Framing => {
      const pos = target.clone().addScaledVector(nrm, dist).addScaledVector(up, lift).addScaledVector(right, side);
      return { pos, target, fov, focus: pos.distanceTo(target) };
    };
    const P = portrait;
    switch (name) {
      case 'hall':
        return make(this.anchor('panel').addScaledVector(up, 0.4), P ? 7.5 : 6.2, P ? 42 : 30, 0.25, 0.6);
      case 'square':
        return make(this.anchor('panel'), P ? 2.9 : 1.62, P ? 40 : 34, 0.02);
      case 'it':
        return make(this.anchor('it'), P ? 0.95 : 0.62, P ? 34 : 30, 0.02, 0.03);
      case 'if':
        return make(this.anchor('if'), P ? 0.62 : 0.5, P ? 32 : 30, 0.01);
      case 'needle':
        return make(this.anchor('needle'), P ? 0.2 : 0.16, P ? 30 : 26, 0.03, 0.04);
      case 'race':
        return make(this.anchor('race'), P ? 1.25 : 0.9, P ? 34 : 30, 0.04, -0.05);
      case 'thesis':
        return make(this.anchor('thesis'), P ? 1.45 : 0.95, P ? 34 : 30, 0.02);
      case 'rest':
        return make(this.anchor('rest'), P ? 0.7 : 0.5, P ? 32 : 28, 0.05);
      case 'tools':
        return make(this.anchor('tools'), P ? 0.9 : 0.7, P ? 36 : 30, 0.25, -0.1);
      case 'sun':
        return make(this.anchor('sun'), P ? 1.3 : 1.0, P ? 36 : 30, -0.05);
      case 'last':
        return make(this.anchor('if').addScaledVector(up, 0.25), P ? 2.6 : 2.0, P ? 40 : 32, 0.5, 0.15);
    }
  }

  /** the needle and its thread (slate-local) */
  private poseNeedle(n: NonNullable<FrameState['needle']>) {
    const L = this.layout;
    const nd = this.needle;
    if (n.mode === 'none') {
      nd.visible = false;
      this.thread.visible = false;
      return;
    }
    nd.visible = true;
    this.thread.visible = true;
    let eye: THREE.Vector3;
    const tail: THREE.Vector3[] = [];
    if (n.mode === 'parked') {
      // in at one hole, under a few threads, out at the other: the point shows past the second hole
      const a = this.sl(L.needle.inX, L.needle.inY);
      const b = this.sl(L.needle.outX, L.needle.outY);
      const dir = b.clone().sub(a).normalize();
      // the needle's body lies along dir; the visible eye end sits below-left of hole a, raised off the cloth
      const back = dir.clone().multiplyScalar(-1);
      const eyeEnd = a.clone().addScaledVector(back, NEEDLE_LEN * 0.55).add(new THREE.Vector3(0, 0, 0.0035));
      const pointEnd = b.clone().addScaledVector(dir, NEEDLE_LEN * 0.18).add(new THREE.Vector3(0, 0, 0.0014));
      this.placeNeedle(pointEnd, eyeEnd);
      eye = eyeEnd;
      // the gold tail: from the eye, a loose loop down across the linen to where it's anchored at the IF's foot
      const anchor = this.sl(L.ifStart.x, L.ifStart.y, 0.05);
      const mid1 = eye.clone().lerp(anchor, 0.3).add(new THREE.Vector3(0, -0.018, 0.004));
      const mid2 = eye.clone().lerp(anchor, 0.7).add(new THREE.Vector3(0, -0.026, 0.0015));
      tail.push(eye.clone(), mid1, mid2, anchor);
    } else {
      // pierce: the needle comes in at the IF's first stitch from the front, at an angle, and slides through
      const p = THREE.MathUtils.clamp(n.pierce ?? 0, 0, 1);
      const pull = THREE.MathUtils.clamp(n.pull ?? 0, 0, 1);
      const hole = this.sl(L.ifStart.x, L.ifStart.y);
      const dir = new THREE.Vector3(0.35, 0.25, -1).normalize(); // into the cloth
      // depth of the point past the hole (m): from −1 cm (hovering) to the full needle length
      const depth = -0.012 + p * (NEEDLE_LEN + 0.014);
      const pointEnd = hole.clone().addScaledVector(dir, depth);
      const eyeEnd = pointEnd.clone().addScaledVector(dir, -NEEDLE_LEN);
      this.placeNeedle(pointEnd, eyeEnd);
      nd.visible = eyeEnd.z > -0.002 || p < 0.999;
      eye = eyeEnd;
      // the thread: from the eye (or the hole, once the eye is through) back up to a loop that shortens as it's pulled
      const second = this.sl(L.ifStart.x + 0.15, L.ifStart.y + 2.4 * L.k);
      const slack = 1 - pull;
      if (eyeEnd.z > 0) tail.push(eyeEnd.clone());
      tail.push(hole.clone().add(new THREE.Vector3(0, 0, 0.0004)));
      const mid = hole.clone().lerp(second, 0.5).add(new THREE.Vector3(-0.01 * slack, -0.02 * slack, 0.012 * slack + 0.0006));
      tail.push(mid, second.clone().add(new THREE.Vector3(0, 0, 0.0006)));
    }
    if (tail.length >= 2) {
      const curve = new THREE.CatmullRomCurve3(tail, false, 'centripetal');
      this.thread.geometry.dispose();
      this.thread.geometry = new THREE.TubeGeometry(curve, 48, 0.00034, 6, false);
    }
  }

  private placeNeedle(pointEnd: THREE.Vector3, eyeEnd: THREE.Vector3) {
    const nd = this.needle;
    const d = eyeEnd.clone().sub(pointEnd);
    const len = d.length();
    nd.position.copy(pointEnd);
    nd.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    nd.scale.setScalar(len / NEEDLE_LEN);
  }

  /** pose for song time t (pure function of the state) */
  update(t: number, s: FrameState = {}) {
    const ink = s.ink ?? {};
    const p = (k: InkGroup) => THREE.MathUtils.clamp(ink[k] ?? 1, 0, 1);
    for (const m of this.linenMats) m.uniforms.uBack.value = s.back ?? 0;
    this.linen.uniforms.uInkP.value.set(p('race'), p('it'), p('thesis'), p('caption'));
    for (const m of this.goldMats) m.uniforms.uGlint.value = s.glint ?? 0;
    this.poseNeedle(s.needle ?? { mode: 'parked' });
    void t;
  }
}
