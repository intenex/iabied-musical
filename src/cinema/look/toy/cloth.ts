import * as THREE from 'three';
import { DIMS, bindJoints, hipHeight, type CharId, type V3 } from './rig.ts';
import type { VinylOpts } from './materials.ts';

/**
 * DESIGNER TOY · CLOTH (anim-r3): the garments as fabric you can feel.
 *
 * clothFor(id, piece, geometry, mk) dresses one garment piece: it makes the piece's material with the wardrobe's own
 * maker (`mk`, character.ts `look`: a vinyl() material, so the wrap light, the baked occlusion, the exposure key, the
 * table's fill and the room's reflection all work as on every other piece), then adds the fabric on top of it in the
 * shader. A piece with no fabric here returns null and keeps the wardrobe's vinyl.
 *
 * THE GARMENT'S OWN COORDINATES. Nothing here has UVs. Every pattern is drawn in coordinates worked out in the fragment
 * shader from the REST position (vRest, before skinning: the pattern rides the surface), in metres on the surface:
 *   the body (part 0)   x: the distance round a rounded rectangle about the trunk (BODY: flat front and back, round
 *                       sides), from the back's middle, mirrored left and right, so columns run straight up the front and
 *                       the back and turn the sides without smearing; y: the height, curling over the shoulder line
 *                       (YOKE) so rows cross the top of the shoulders instead of stretching along them.
 *   a sleeve (part 1)   x: the angle round the arm's centreline (a whole number of columns round it: no seam); y: the
 *                       distance along the centreline, which rounds the bind pose's bent elbow on an arc (ARM_ARC), so
 *                       rows stay square to the arm above and below the elbow.
 * `part` is the sculpt's own attribute (sculpt.ts meshSkinned: 0 the body, 1 the sleeves); the sleeve leaves the body
 * at a real crossing of two meshes, which reads as the set-in seam it is.
 *
 * CALM IN WIDES. Every pattern knows the pixel's footprint on the cloth (metres of rest surface per pixel) and fades each
 * of its scales to that scale's own mean before the scale is under ~3 pixels: rows first, then columns, then nothing but
 * the yarn's broad colour. The means are worked out from the same profiles (KNIT_MEANS ...), so a close and a wide of the
 * same cloth have the same tone and nothing pops or crawls between them.
 *
 * `&toycloth=off` puts the wardrobe's vinyl back on everything (the A/B); `&toyclothdbg=1` draws the coordinates
 * (red: x in columns, green: y in rows, blue: the bands), 2 the footprint's fades, 3 the wear.
 */

const Q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
export const CLOTH_OFF = Q.get('toycloth') === 'off';
const CLOTH_DBG = Number(Q.get('toyclothdbg') ?? 0);

type Kind = 'knit' | 'weave';

interface Fabric {
  kind: Kind;
  /** the yarn's colour, and the second colour (knit: the factor on it deep between stitches; weave: the weft) */
  color: number;
  color2: [number, number, number] | number;
  /** vinyl()'s options under the fabric */
  base: Partial<VinylOpts>;
  /** the physical material's own (after vinyl made it) */
  specular?: number;
  /** x: a column's (thread's) width, y: a row's height (figure metres), z: the relief's depth (figure metres) */
  gauge: [number, number, number];
  /** how far the trunk's garment stands off the body (sculpt.ts addTorso's `off`): the coordinates' rectangle follows it */
  off: number;
  /** the open front's edge as sculpt.ts cuts it: half-width = o0 + o1 * smoothstep(y0, y1, y - hip height); `band` the ribbed band's width from it (0 none) */
  open?: { o0: number; o1: number; y0: number; y1: number; band: number };
}

// ---------------------------------------------------------------------------------------------- the wardrobe's fabrics
/**
 * JUNE'S CARDIGAN: cream chunky knit. Columns of V stitches 9.5 mm wide and 5.4 mm tall in figure units (the reference's
 * sleeve shows ~15 columns across it and its half front ~11, ref_030: at 6.8 x 4 mm ours showed twice that and read as a
 * fine rib), 1.9 mm of relief; valleys between the columns go to color2 of the yarn's colour.
 */
const CARDIGAN: Fabric = {
  kind: 'knit',
  color: 0xdccdb4,
  color2: [0.5, 0.44, 0.4],
  base: { rough: 0.96, sheen: 1, sheenColor: 0x6e6252, sheenRough: 0.7, coat: 0, wrap: 0.42, sss: [0.85, 0.66, 0.5], speckle: 0, aoAlb: 0.6 },
  specular: 0.15,
  gauge: [0.0095, 0.0054, 0.0019],
  off: 0.017,
  open: { o0: 0.012, o1: 0.07, y0: -0.06, y1: 0.245, band: 0.03 },
};
/**
 * FELIX'S OVERSHIRT: blue chambray, a plain weave of blue warp (up the body, along the sleeves) and pale weft. Threads
 * 0.9 mm in figure units (stylised: a real chambray's 0.3 mm never resolves), slubs in both directions.
 */
const CHAMBRAY: Fabric = {
  kind: 'weave',
  color: 0x214e8c,
  color2: 0x8fa6c4,
  base: { rough: 0.9, sheen: 0.35, sheenColor: 0x33455c, sheenRough: 0.6, coat: 0, wrap: 0.32, speckle: 0, aoAlb: 0.6 },
  specular: 0.2,
  gauge: [0.0009, 0.0009, 0.00012],
  off: 0.012,
};

const FABRICS: Partial<Record<CharId, Record<string, Fabric>>> = {
  june: { outer: CARDIGAN },
  felix: { outer: CHAMBRAY },
};

// ---------------------------------------------------------------------------------------------- the coordinates' constants
/** the trunk's rounded rectangle: its corner radius over its half-depth */
const BODY_CORNER = 0.66;
/** the elbow's arc: the centreline's radius round the bind pose's bend (figure metres; wider than any sleeve, so no row folds over) */
const ARM_ARC = 0.07;

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const nrm = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

function coordUniforms(id: CharId, f: Fabric) {
  const d = DIMS[id];
  const J = bindJoints(id);
  const hy = hipHeight(d);
  // the trunk: half-width, half-depth, corner radius, the middle's z
  const a = Math.max(d.pelvis[0], d.chestR[0]) + f.off;
  const b = (d.pelvis[2] + d.chestR[2]) / 2 + f.off;
  const r = b * BODY_CORNER;
  const half = 2 * (a - r + (b - r)) + Math.PI * r;
  // (a whole number of columns in half the way round: a column going over the shoulder meets itself on the back)
  const cw = f.kind === 'knit' ? half / Math.round(half / f.gauge[0]) : f.gauge[0];
  // the arm: the bind pose's shoulder, elbow, wrist
  const S = J.upperL, E = J.foreL, W = J.handL;
  const a1 = nrm(sub(E, S)), a2 = nrm(sub(W, E));
  const n = nrm(cross(a1, a2));
  const c = dot(a1, a2);
  const c1 = nrm([a2[0] - a1[0] * c, a2[1] - a1[1] * c, a2[2] - a1[2] * c]);
  const th = Math.acos(Math.max(-1, Math.min(1, c)));
  const t = ARM_ARC * Math.tan(th / 2);
  // a whole number of columns round the sleeve at its upper radius
  const sleeveR = d.upperR + f.off + 0.004;
  const cols = Math.max(8, Math.round((Math.PI * 2 * sleeveR) / cw));
  return {
    clScale: { value: d.S },
    clArmE: { value: new THREE.Vector3(...E) },
    clArmA1: { value: new THREE.Vector3(...a1) },
    clArmA2: { value: new THREE.Vector3(...a2) },
    clArmN: { value: new THREE.Vector3(...n) },
    clArmC1: { value: new THREE.Vector3(...c1) },
    clArmK: { value: new THREE.Vector4(d.upper, t, ARM_ARC, th) },
    clBodyK: { value: new THREE.Vector4(a, b, r, -0.006) },
    clYokeK: { value: new THREE.Vector4(hy + d.shoulderY + 0.006, -0.014, 0.046 + f.off, hy + d.neck) },
    clGauge: { value: new THREE.Vector4(cw, f.gauge[1], f.gauge[2], cols) },
    clBandK: { value: f.open ? new THREE.Vector4(f.open.o0, f.open.o1, hy + f.open.y0, hy + f.open.y1) : new THREE.Vector4(0, 0, 0, 1) },
    clBandW: { value: new THREE.Vector2(f.open?.band ?? 0, d.neckR) },
  };
}

// ---------------------------------------------------------------------------------------------- the knit's profiles (GLSL and their means)
/**
 * THE KNIT. A column is a round cord (a half-round section to the power KNIT.valley: steep walls into a narrow dark valley
 * between columns) of two leaning legs (a V, point down) with a shallow crease where they meet (KNIT.mid); along a leg each loop is a round strand (KNIT_ROUND) over a
 * crease (KNIT_BASE of the height left in it). KNIT_SLANT: how many rows a leg climbs from the column's middle to its edge.
 * The colour goes to the valley's with the cavity: KNIT_CAV_A across (how far up the profile the dark reaches), KNIT_CAV_R
 * along (the crease between loops keeps KNIT_GAP of the colour). The ribbed bands (hem, cuffs, the front band and collar):
 * round ribs RIB_W wide (the front band's lie across it, RIB_H apart), RIB_DEPTH of the stitches' relief.
 */
const KNIT = { slant: 1.0, round: 2.6, mid: 0.22, valley: 0.55, base: 0.3, cavA: 0.5, cavR: 0.55, gap: 0.62, ribRound: 2.2, ribCav: 0.5, ribW: 0.0052, ribH: 0.0038, ribDepth: 0.5, cuffRibs: 30 };
const sstep = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const knitA = (afc: number) => Math.max(0, 1 - 4 * afc * afc) ** KNIT.valley * (afc < 0.25 ? 1 - KNIT.mid * (1 - afc * 4) ** 2 : 1);
const knitS = (fr: number) => 1 - (Math.abs(fr - 0.5) * 2) ** KNIT.round;
const ribS = (fr: number) => 1 - (Math.abs(fr - 0.5) * 2) ** KNIT.ribRound;
function mean(f: (x: number) => number, a: number, b: number) {
  let s = 0;
  const N = 400;
  for (let i = 0; i < N; i++) s += f(a + ((i + 0.5) / N) * (b - a));
  return s / N;
}
/** the means each scale fades to: the height across a column and along a leg, the colour's cavity across and along, the ribs' height and cavity */
const KNIT_MEANS = {
  hA: mean(knitA, 0, 0.5),
  hS: mean((x) => KNIT.base + (1 - KNIT.base) * knitS(x), 0, 1),
  cA: mean((x) => sstep(0, KNIT.cavA, knitA(x)), 0, 0.5),
  cS: mean((x) => KNIT.gap + (1 - KNIT.gap) * sstep(0, KNIT.cavR, knitS(x)), 0, 1),
  hR: mean(ribS, 0, 1),
  cR: mean((x) => sstep(0, KNIT.ribCav, ribS(x)), 0, 1),
};

/**
 * THE WEAVE (chambray). Plain weave: warp threads up the cloth and weft across it, each over one and under one. WEAVE.weft:
 * the share of the surface the pale weft shows on (a chambray's warp is the denser); slubL: the slubs' length in threads
 * (thick places in a thread, each thread its own: streaks along the warp and across it, the heathered look that still
 * reads when the threads themselves don't); slub: their strength on the weft's share; wear: how far the worn edges go to the weft's
 * colour; mottle: a broad tone variation.
 */
const WEAVE = { weft: 0.22, slubL: 12, slub: 0.55, wear: 0.4, mottle: 0.05 };

const fl = (x: number) => (Number.isInteger(x) ? `${x}.0` : `${x}`);

const GLSL_PARS = /* glsl */ `
#define CL_TAU 6.2831853
uniform float clScale;
uniform vec3 clArmE; uniform vec3 clArmA1; uniform vec3 clArmA2; uniform vec3 clArmN; uniform vec3 clArmC1;
uniform vec4 clArmK; uniform vec4 clBodyK; uniform vec4 clYokeK; uniform vec4 clGauge; uniform vec4 clBandK; uniform vec2 clBandW;
uniform vec3 clColor2;
varying vec3 vClA;
// what the colour step works out for the normal step
vec3 clGrad = vec3(0.0);
float clRough = 0.0;
float clFuzz = 0.0;

// THE BODY'S COORDINATES (metres): x round the trunk's rounded rectangle from the back's middle (the same on the left and the
// right), y the height, curling over the shoulder line
vec2 clBody(vec3 p) {
  float a = clBodyK.x, b = clBodyK.y, r = clBodyK.z;
  vec2 q = vec2(abs(p.x), abs(p.z - clBodyK.w));
  vec2 e = q - vec2(a - r, b - r);
  float ul;
  if (e.x <= 0.0) ul = q.x;
  else if (e.y <= 0.0) ul = (a - r) + r * 1.5707963 + (b - r) - q.y;
  else ul = (a - r) + r * atan(e.x, e.y);
  float hp = 2.0 * ((a - r) + (b - r)) + 3.14159265 * r;
  float u = p.z >= clBodyK.w ? hp - ul : ul;
  float v = p.y;
  if (p.y > clYokeK.x) v = clYokeK.x + clYokeK.z * atan(p.y - clYokeK.x, abs(p.z - clYokeK.y));
  return vec2(u, v);
}
// THE SLEEVE'S COORDINATES, for the left arm (mirror x for the right): the angle round the centreline, the distance along
// it from the shoulder, the distance from it. The centreline: the upper arm, an arc round the bind pose's elbow, the forearm
vec3 clArm(vec3 p) {
  float t = clArmK.y, rc = clArmK.z, th = clArmK.w;
  vec3 T1 = clArmE - clArmA1 * t;
  vec3 T2 = clArmE + clArmA2 * t;
  float d1 = dot(p - T1, clArmA1);
  float d2 = dot(p - T2, clArmA2);
  vec3 ax; vec3 tn; float s;
  if (d1 < 0.0) { s = clArmK.x - t + d1; ax = T1 + clArmA1 * d1; tn = clArmA1; }
  else if (d2 > 0.0) { s = clArmK.x - t + rc * th + d2; ax = T2 + clArmA2 * d2; tn = clArmA2; }
  else {
    vec3 C = T1 + clArmC1 * rc;
    vec3 pc = p - C;
    pc -= clArmN * dot(pc, clArmN);
    float psi = clamp(atan(dot(pc, clArmA1), dot(pc, -clArmC1)), 0.0, th);
    float cs = cos(psi), sn = sin(psi);
    ax = C + rc * (clArmA1 * sn - clArmC1 * cs);
    tn = clArmA1 * cs + clArmC1 * sn;
    s = clArmK.x - t + rc * psi;
  }
  vec3 rv = p - ax;
  // (the angle from the arm's outside, so it wraps on the side toward the body)
  return vec3(atan(dot(rv, cross(tn, clArmN)), -dot(rv, clArmN)), s, length(rv));
}
`;

const GLSL_KNIT = /* glsl */ `
float clKnitA(float afc) { return pow(max(1.0 - 4.0 * afc * afc, 0.0), ${fl(KNIT.valley)}) * (afc < 0.25 ? 1.0 - ${fl(KNIT.mid)} * (1.0 - afc * 4.0) * (1.0 - afc * 4.0) : 1.0); }
// the cloth's relief at a rest position (0..1) and, in o, the colour's share of the yarn (x), the stitch's own number (y),
// the band (z); k: how much of the columns (x), the rows (y) and the ribs (z) the pixel's footprint keeps
float clField(vec3 p, vec3 k, out vec3 o) {
  vec2 uv; float band; float ph; float kb = k.z;
  if (vClA.x > 0.5) {
    vec3 ar = clArm(vec3(abs(p.x), p.y, p.z));
    uv = vec2(ar.x / CL_TAU * clGauge.w * clGauge.x, -ar.y);
    // the cuff (the sculpt's knit attribute): ribs round it
    band = vClA.y;
    ph = ar.x / CL_TAU * ${fl(KNIT.cuffRibs)};
  } else {
    uv = clBody(p);
    // the hem (the sculpt's knit attribute): ribs up it
    band = vClA.y;
    ph = uv.x / ${fl(KNIT.ribW)};
    if (clBandW.x > 0.0) {
      // the front band and the collar's roll: ribs across it. The front's edge as the sculpt cuts it, and round the neck
      float open = clBandK.x + clBandK.y * smoothstep(clBandK.z, clBandK.w, p.y);
      float fb = (1.0 - smoothstep(clBandW.x - 0.004, clBandW.x, abs(p.x) - open)) * smoothstep(0.0, 0.02, p.z);
      float nr = length(vec2(p.x, p.z + 0.018));
      float nb = (1.0 - smoothstep(clBandW.y + 0.03, clBandW.y + 0.036, nr)) * smoothstep(clYokeK.w - 0.02, clYokeK.w - 0.008, p.y);
      float f2 = max(fb, nb);
      if (f2 > band) { band = f2; ph = uv.y / ${fl(KNIT.ribH)}; kb = k.y; }
    }
  }
  float col = uv.x / clGauge.x;
  float ci = floor(col);
  float afc = abs(col - ci - 0.5);
  float row = uv.y / clGauge.y - afc * ${fl(KNIT.slant * 2)};
  float ri = floor(row);
  float sy = 1.0 - pow(abs(row - ri - 0.5) * 2.0, ${fl(KNIT.round)});
  float a = clKnitA(afc);
  float kr = k.x * k.y;
  float h = mix(${fl(KNIT_MEANS.hA)}, a, k.x) * mix(${fl(KNIT_MEANS.hS)}, ${fl(KNIT.base)} + ${fl(1 - KNIT.base)} * sy, kr);
  float c = mix(${fl(KNIT_MEANS.cA)}, smoothstep(0.0, ${fl(KNIT.cavA)}, a), k.x) * mix(${fl(KNIT_MEANS.cS)}, ${fl(KNIT.gap)} + ${fl(1 - KNIT.gap)} * smoothstep(0.0, ${fl(KNIT.cavR)}, sy), kr);
  if (band > 0.001) {
    float rs = 1.0 - pow(abs(fract(ph) - 0.5) * 2.0, ${fl(KNIT.ribRound)});
    float hr = mix(${fl(KNIT_MEANS.hR)}, rs, kb) * ${fl(KNIT.ribDepth)};
    float cr = mix(${fl(KNIT_MEANS.cR)}, smoothstep(0.0, ${fl(KNIT.ribCav)}, rs), kb);
    // (a groove where the band is sewn on)
    float seam = 1.0 - 0.7 * 4.0 * band * (1.0 - band);
    h = mix(h, hr, band) * seam;
    c = mix(c, cr, band) * mix(1.0, seam, 0.6);
  }
  o = vec3(c, ci * 7.0 + ri * 13.0, band);
  return h;
}
vec3 clShade(vec3 base, vec3 o, vec3 k, vec3 p, float fp) {
  // the yarn: a broad drift of tone, each stitch a little its own, a fibre's grain close to
  float drift = toyNoise(p * 38.0) - 0.5;
  float each = (toyHash(vec3(o.y, 1.7, 0.3)) - 0.5) * k.x * k.y * (1.0 - o.z);
  float grain = (toyNoise(p * 2400.0) - 0.5) * (1.0 - smoothstep(0.1, 0.35, fp * 2400.0));
  vec3 col = base * (1.0 + 0.09 * drift + 0.07 * each + 0.1 * grain);
  return col * mix(clColor2, vec3(1.0), o.x);
}
`;

const GLSL_WEAVE = /* glsl */ `
float clField(vec3 p, vec3 k, out vec3 o) {
  vec2 uv;
  if (vClA.x > 0.5) {
    vec3 ar = clArm(vec3(abs(p.x), p.y, p.z));
    uv = vec2(ar.x * ar.z, -ar.y);
  } else uv = clBody(p);
  vec2 t = uv / clGauge.xy;
  vec2 i = floor(t);
  vec2 f = t - i - 0.5;
  // each thread a round ridge that rides up over the one it crosses and dips under the next
  float wp = (1.0 - 4.0 * f.x * f.x) * (0.5 + 0.5 * cos(3.14159265 * (t.y + i.x)));
  float wf = (1.0 - 4.0 * f.y * f.y) * (0.5 - 0.5 * cos(3.14159265 * (t.x + i.y)));
  float h = mix(0.42, max(wp, wf), k.x);
  // the slubs: thick places along a warp thread and along a weft thread, each thread its own (a lattice of streaks reads as
  // a check), and a broader, fainter pass three threads wide
  vec2 i3 = floor(t / 3.0);
  float sw = toyNoise(vec3(i.x * 0.37, t.y / ${fl(WEAVE.slubL)} + toyHash(vec3(i.x, 2.1, 0.7)) * 31.0, 3.7));
  float sf = toyNoise(vec3(t.x / ${fl(WEAVE.slubL)} + toyHash(vec3(i.y, 5.3, 1.9)) * 31.0, i.y * 0.37, 9.1));
  float sw2 = toyNoise(vec3(i3.x * 0.37, t.y / ${fl(WEAVE.slubL * 2.3)} + toyHash(vec3(i3.x, 8.1, 0.2)) * 31.0, 5.3));
  float sf2 = toyNoise(vec3(t.x / ${fl(WEAVE.slubL * 2.3)} + toyHash(vec3(i3.y, 4.3, 6.9)) * 31.0, i3.y * 0.37, 1.9));
  // (a slub is a thick place: only the top of the noise, so most of a thread is plain)
  float slub = (smoothstep(0.55, 0.9, sf) - smoothstep(0.55, 0.9, sw)) * k.y + 0.35 * (smoothstep(0.5, 0.9, sf2) - smoothstep(0.5, 0.9, sw2)) * k.z;
  // the weft's share of what shows: which thread is on top here close to, the weave's own share further off
  float top = mix(${fl(WEAVE.weft)}, step(wp, wf) * ${fl(WEAVE.weft * 2)}, k.x);
  o = vec3(clamp(top + ${fl(WEAVE.slub)} * ${fl(WEAVE.weft)} * slub, 0.0, 1.0), 0.0, 0.0);
  return h;
}
vec3 clShade(vec3 base, vec3 o, vec3 k, vec3 p, float fp) {
  float drift = toyNoise(p * 26.0) - 0.5;
  float w = clamp(o.x + ${fl(WEAVE.wear)} * vClA.z, 0.0, 1.0);
  return mix(base, clColor2, w) * (1.0 + ${fl(WEAVE.mottle * 2)} * drift);
}
`;

/** the colour step: the fabric's relief, its colour, and the relief's slope for the normal step */
const fragColor = (kind: Kind) => /* glsl */ `
  {
    vec3 clN = normalize(vRestN);
    vec3 clRx = dFdx(vRest), clRy = dFdy(vRest);
    // the pixel's footprint on the cloth (metres of rest surface)
    float clFp = max(length(clRx), length(clRy));
    ${
      kind === 'knit'
        ? `vec3 clK = vec3(1.0 - smoothstep(0.26, 0.6, clFp / clGauge.x), 1.0 - smoothstep(0.24, 0.55, clFp / clGauge.y), 1.0 - smoothstep(0.26, 0.6, clFp / ${fl(KNIT.ribW)}));`
        : `vec3 clK = vec3(1.0 - smoothstep(0.24, 0.55, clFp / clGauge.x), 1.0 - smoothstep(0.5, 1.4, clFp / clGauge.x), 1.0 - smoothstep(0.5, 1.4, clFp / (clGauge.x * 3.0)));`
    }
    vec3 clT1 = normalize(cross(clN, abs(clN.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
    vec3 clT2 = cross(clN, clT1);
    float clE = max(0.5 * clFp, 0.00012);
    vec3 clO; vec3 clO1;
    float clH0 = clField(vRest, clK, clO);
    float clH1 = clField(vRest + clT1 * clE, clK, clO1);
    float clH2 = clField(vRest + clT2 * clE, clK, clO1);
    clGrad = ((clH1 - clH0) * clT1 + (clH2 - clH0) * clT2) / clE * clGauge.z * clScale;
    clGrad = vec3(dot(clGrad, clRx), dot(clGrad, clRy), 0.0);
    diffuseColor.rgb = clShade(diffuseColor.rgb, clO, clK, vRest, clFp);
    ${CLOTH_DBG === 1 ? `diffuseColor.rgb = vec3(fract(clBody(vRest).x / clGauge.x / 8.0), fract(clBody(vRest).y / clGauge.y / 8.0), clO.z); if (vClA.x > 0.5) { vec3 ar = clArm(vec3(abs(vRest.x), vRest.y, vRest.z)); diffuseColor.rgb = vec3(fract(ar.x / CL_TAU * 6.0), fract(ar.y / 0.02), clO.z); }` : ''}
    ${CLOTH_DBG === 2 ? 'diffuseColor.rgb = clK;' : ''}
    ${CLOTH_DBG === 3 ? 'diffuseColor.rgb = vec3(vClA.z, vClA.y, vClA.x);' : ''}
  }
`;

const FRAG_NORMAL = /* glsl */ `
  {
    vec3 clP = -vViewPosition;
    vec3 clSx = dFdx(clP), clSy = dFdy(clP);
    vec3 clR1 = cross(clSy, normal), clR2 = cross(normal, clSx);
    float clDet = dot(clSx, clR1) * faceDirection;
    vec3 clG = sign(clDet) * (clGrad.x * clR1 + clGrad.y * clR2);
    normal = normalize(abs(clDet) * normal - clG);
  }
`;

/**
 * WEAR: how convex the surface is at each vertex (0..1), from the mesh itself: collar and placket edges, pocket and flap
 * edges, cuff rolls, the hem. The mean curvature (the umbrella operator over the vertex's ring, smoothed twice) from
 * WEAR.lo to WEAR.hi (1/m, figure units)
 */
const WEAR = { lo: 45, hi: 150 };
function wearAttr(g: THREE.BufferGeometry) {
  const P = g.getAttribute('position') as THREE.BufferAttribute;
  const N = g.getAttribute('normal') as THREE.BufferAttribute;
  const I = g.getIndex()!.array;
  const n = P.count;
  const sx = new Float32Array(n), sy = new Float32Array(n), sz = new Float32Array(n), cnt = new Float32Array(n), len = new Float32Array(n);
  for (let t = 0; t < I.length; t += 3) {
    for (let e = 0; e < 3; e++) {
      const i = I[t + e], j = I[t + ((e + 1) % 3)];
      const dx = P.getX(j) - P.getX(i), dy = P.getY(j) - P.getY(i), dz = P.getZ(j) - P.getZ(i);
      const l = Math.hypot(dx, dy, dz);
      sx[i] += dx; sy[i] += dy; sz[i] += dz; cnt[i]++; len[i] += l;
      sx[j] -= dx; sy[j] -= dy; sz[j] -= dz; cnt[j]++; len[j] += l;
    }
  }
  let k = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    if (!cnt[i]) continue;
    const m = len[i] / cnt[i];
    // (the umbrella's offset along the normal over the ring's radius squared, x4: a sphere's 2/r)
    k[i] = (-4 * (sx[i] * N.getX(i) + sy[i] * N.getY(i) + sz[i] * N.getZ(i))) / cnt[i] / (m * m || 1);
  }
  for (let pass = 0; pass < 2; pass++) {
    const acc = new Float32Array(n);
    const c = new Float32Array(n);
    for (let t = 0; t < I.length; t += 3) {
      for (let e = 0; e < 3; e++) {
        const i = I[t + e], j = I[t + ((e + 1) % 3)];
        acc[i] += k[j]; c[i]++;
        acc[j] += k[i]; c[j]++;
      }
    }
    const out = new Float32Array(n);
    for (let i = 0; i < n; i++) out[i] = c[i] ? 0.5 * k[i] + (0.5 * acc[i]) / c[i] : k[i];
    k = out;
  }
  const W = new Float32Array(n);
  for (let i = 0; i < n; i++) W[i] = sstep(WEAR.lo, WEAR.hi, k[i] / 2);
  g.setAttribute('clWear', new THREE.BufferAttribute(W, 1));
}

/**
 * a garment piece's material: the wardrobe's vinyl (made by `mk` with the fabric's base options) with the fabric drawn on
 * it, or null for a piece with no fabric here (it keeps the wardrobe's own)
 */
export function clothFor(id: CharId, piece: string, geo: THREE.BufferGeometry, mk: (x: Partial<VinylOpts>) => THREE.MeshPhysicalMaterial): THREE.MeshPhysicalMaterial | null {
  if (CLOTH_OFF) return null;
  const f = FABRICS[id]?.[piece];
  if (!f) return null;
  const hasPart = !!geo.getAttribute('part');
  const hasKnit = !!geo.getAttribute('knit');
  const wear = f.kind === 'weave';
  if (wear && !geo.getAttribute('clWear')) wearAttr(geo);
  const m = mk({ ...f.base, color: f.color, medium: 'plain' });
  if (f.specular !== undefined) m.specularIntensity = f.specular;
  const U = {
    ...coordUniforms(id, f),
    clColor2: { value: typeof f.color2 === 'number' ? new THREE.Color(f.color2) : new THREE.Vector3(...f.color2) },
  };
  Object.assign(m.userData.toyUniforms as Record<string, unknown>, U);
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    prev.call(m, sh, r);
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${hasPart ? 'attribute float part;\n' : ''}${hasKnit ? 'attribute vec2 knit;\n' : ''}${wear ? 'attribute float clWear;\n' : ''}varying vec3 vClA;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvClA = vec3(${hasPart ? 'part' : '0.0'}, ${hasKnit ? 'knit.x' : '0.0'}, ${wear ? 'clWear' : '0.0'});`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <clipping_planes_pars_fragment>', `#include <clipping_planes_pars_fragment>\n${GLSL_PARS}${f.kind === 'knit' ? GLSL_KNIT : GLSL_WEAVE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${fragColor(f.kind)}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${FRAG_NORMAL}`);
  };
  const key = m.customProgramCacheKey();
  m.customProgramCacheKey = () => `${key}-cloth-${f.kind}-${hasPart ? 'p' : ''}${hasKnit ? 'k' : ''}-${CLOTH_DBG}`;
  return m;
}
