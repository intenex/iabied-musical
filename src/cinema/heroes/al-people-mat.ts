import * as THREE from 'three';
import { NOISE } from '../glsl/common.glsl.ts';

/**
 * THE PEOPLE'S MATERIALS (internal to heroes/al-people.ts, builder C, No. 16).
 *
 * One physical material per (piece kind, palette), shared by every mesh that uses it. Each vertex carries
 * the distance to 8 surface regions (baked by the sculpt), so region edges (a lapel, a cuff, the lip line)
 * stay crisp at any zoom. Each region gets a colour, finish and a procedural surface written in the real
 * material (the cloth's weave, the shirt's pleats, the hair's comb), which read in the rest pose's space so
 * the weave stays glued to the cloth as the figure moves.
 *
 * Two modes: 'film' takes the region's SILVER tone (no hue: A's film stock tints the print) and 'live' its
 * colour. Media:
 *   skin      powdered skin: faint mottling, a soft sheen (film: the pale grey of period make-up)
 *   wool      worsted cloth: a fine twill and a soft nap
 *   tweed     a herringbone tweed with flecks
 *   stripes   the barbershop blazer: bold vertical candy stripes in two tones (col2), a twill in each
 *   satin     facings, bow ties, the cummerbund: a smooth sheen that slides along the cloth
 *   poplin    a shirt: a fine weave; the dinner shirt's front pleats where the V shows
 *   patent    polished shoes, the buttons: a deep clear coat
 *   hair      oiled hair combed back from the parting: grooves and a strand highlight
 *   knit      a sailor's jersey: rib columns and stitches
 *   lace      the bride's lace: a floral net over the bodice and skirt
 *   fur       a fur collar: fuzzy, matte, soft-edged
 *   gloss     lips, eyes, teeth, lashes: plain paint
 */

/**
 * (sweep 10 round 3) THE CLOTH. The clothes were one flat tone each, which is most of why the people read as dolls.
 * With `on` (a film opts in before it builds its people; No. 16 does in songs/alarm/cloth.ts, `?alcloth=0` = the
 * before) wool, satin and the dinner shirt get a cloth surface as a silent-film camera catches it. Everything is
 * written in the rest pose's space, so it is glued to the garment, and nothing has a time term. Every detail fades
 * out before it is finer than a pixel, so a wide shot is the film before and nothing crawls. Skin, hair and faces
 * do not read this block.
 */
export const PEOPLE_CLOTH = {
  on: false,
  /** wool: the nap, a soft mottle of tone: [patches per metre, depth of tone (0.1 = +-10%), its relief (m)] */
  nap: [46, 0.06, 0.0002],
  /** wool: a serge twill that still resolves in a medium shot: [ribs per metre, depth of tone, relief] */
  twill: [250, 0.07, 0.55],
  /** wool: a matte body (roughness added) with a soft wool sheen (the region's sheen times this) */
  wool: { matte: 0.04, sheen: 1 },
  /** satin facings and ties: roughness times `rough`, sheen times `sheen`, long soft streaks down the facing (`streak`, depth of tone) */
  satin: { rough: 0.78, sheen: 1.5, streak: 0.14 },
  /** the starched dinner shirt (the pleated one): roughness times `rough`; `coat` (clear coat added) is 0: any of it
   *  put a round hot spot on the shirt front under the parlour's key (65.5) */
  starch: { rough: 0.9, coat: 0 },
  /** where two pieces of a garment meet (lapel, collar, cuff, hem): a rolled edge `w` m wide and `h` m proud that
   *  catches the key (`lift`: its crown this much lighter) over a seam this much darker (`seam`) */
  edge: { w: 0.008, h: 0.0006, lift: 0.16, seam: 0.12 },
  /** the folds, as relief in metres that the key rakes (no tone is painted, but the elbow's soft pool), in the rest
   *  pose (the arms hang). On the arms' piece (`PeopleMatOpts.arms`): `elbow`, the inner elbow's creases, at `y`, over
   *  `spread` m, `h` deep, `wave` m apart, the pool `dark` of the tone at its deepest; `sleeve`, long soft folds down
   *  the sleeve between `y[0]` (the cuff) and `y[1]` (the sleeve head). On the body: `skirt`, `n` soft flutes round
   *  the coat below the waist (`y`: none at the top value, whole at the lower), ending at `hem` */
  fold: {
    /** the sleeve's folds grow from the first |x| to the second (rest pose): none on the side that lies against the body,
     *  where they ended in a hard line at the jacket (the desk, 122.8) */
    outer: [0.15, 0.19],
    /** the relief fades where the cloth turns edge-on to the lens (the cosine of the angle: none under the first, whole
     *  over the second), or a fold breaks the sleeve's outline into dashes */
    graze: [0.14, 0.5],
    elbow: { y: 1.165, spread: 0.07, h: 0.0014, wave: 0.03, dark: 0.07 },
    sleeve: { y: [0.92, 1.42], h: 0.0014, wave: 0.085 },
    skirt: { y: [1.12, 0.98], hem: [0.84, 0.9], h: 0.0015, n: 13 },
  },
};

export type Medium = 'skin' | 'wool' | 'tweed' | 'stripes' | 'satin' | 'poplin' | 'patent' | 'hair' | 'knit' | 'lace' | 'fur' | 'gloss';
const MEDIA: Medium[] = ['skin', 'wool', 'tweed', 'stripes', 'satin', 'poplin', 'patent', 'hair', 'knit', 'lace', 'fur', 'gloss'];

export interface RegionLook {
  /** sRGB colour (live) and silver tone 0..1 (film) */
  live: number;
  film: number;
  rough: number;
  metal?: number;
  coat?: number;
  sheen?: number;
  medium: Medium;
  /** a second colour for stripes (live) and tone (film) */
  live2?: number;
  film2?: number;
  /** how much the baked occlusion darkens the region (default 0.5) */
  cav?: number;
}

const lin = (hex: number) => new THREE.Color().setHex(hex, THREE.SRGBColorSpace);
const tone = (t: number) => {
  const v = Math.pow(Math.min(1, Math.max(0, t)), 2.2);
  return new THREE.Color(v, v, v);
};
const v3 = (c: THREE.Color) => `vec3(${c.r.toFixed(5)}, ${c.g.toFixed(5)}, ${c.b.toFixed(5)})`;
const f1 = (x: number) => x.toFixed(4);

export interface PeopleMatOpts {
  regions: RegionLook[];
  mode: 'film' | 'live';
  env?: THREE.Texture;
  envI?: number;
  /** where the hair's parting is (head space x) and which way it's combed */
  part?: number;
  /** the shirt's pleated front (dinner shirt): half width of the pleated panel (m), 0 = none */
  pleats?: number;
  /** (the cloth) this material dresses the arms' piece: it gets the sleeves' folds, the body's gets the skirt's (PEOPLE_CLOTH.fold) */
  arms?: boolean;
  /** (r3) a hinged jaw for the head and its replacement mouths (see JawSkin); the material is then the figure's own */
  jaw?: JawSkin;
}

/**
 * (r3, the crooner's close-ups: "the jaw never drops") A HINGED JAW, skinned smoothly in the vertex shader: the head
 * and every replacement mouth bend open about the jaw's hinge (head space, x axis through hinge y, z) by
 * `angle.value` (rad, + opens; the figure sets it every frame from its continuous mouth). Each vertex turns by the
 * angle times its weight: 1 below the lips' parting (`lip`, head-space y), 0 above it, over a band of half-width `band`
 * at the mouth that widens by `widen` per metre beyond `corner` (|x|), so the cheeks stretch softly and the smiling
 * corners stay put; and only the jaw's front moves (z from `front[0]` to `front[1]` ramps it in), never the back of
 * the jaw or the throat. The upper lip and teeth stay with the skull, the lower lip and the chin go with the jaw, and
 * the dark inside of the mouth stretches between them. The geometry is unchanged (no re-bake); shadows keep the rest
 * pose (a hair of difference under the chin).
 */
export interface JawSkin {
  angle: { value: number };
  hinge: [number, number];
  lip: number;
  band: number;
  corner: number;
  widen: number;
  front: [number, number];
  /** (sweep 9) the corners' pinch: the turn falls off from |x| pinch[0] to pinch[1] (m) within pinch[2] m under the
   *  parting, so the mouth opens as a lens and its corners stay closed (it opened as a box: the whole lower lip dropped) */
  pinch: [number, number, number];
}
const jawGlsl = (j: JawSkin) => /* glsl */ `
uniform float uJaw;
float jawWeight(vec3 p) {
  float hb = ${f1(j.band)} + ${f1(j.widen)} * max(0.0, abs(p.x) - ${f1(j.corner)});
  float wy = smoothstep(${f1(j.lip)} + hb, ${f1(j.lip)} - hb, p.y);
  float wz = smoothstep(${f1(j.front[0])}, ${f1(j.front[1])}, p.z);
  // (sweep 9) the corners stay together: just under the parting line the jaw's turn falls off toward the corners
  float wc = 1.0 - smoothstep(${f1(j.pinch[0])}, ${f1(j.pinch[1])}, abs(p.x)) * (1.0 - smoothstep(0.0, ${f1(j.pinch[2])}, ${f1(j.lip)} - p.y));
  return wy * wz * wc;
}
vec3 jawTurn(vec3 v, float a, bool point) {
  vec2 q = point ? vec2(v.y - ${f1(j.hinge[0])}, v.z - ${f1(j.hinge[1])}) : v.yz;
  float c = cos(a), s = sin(a);
  vec2 r = vec2(q.x * c - q.y * s, q.x * s + q.y * c);
  return point ? vec3(v.x, r.x + ${f1(j.hinge[0])}, r.y + ${f1(j.hinge[1])}) : vec3(v.x, r);
}`;

const cache = new Map<string, THREE.MeshPhysicalMaterial>();

export function peopleMaterial(o: PeopleMatOpts): THREE.MeshPhysicalMaterial {
  const C = PEOPLE_CLOTH.on ? PEOPLE_CLOTH : null;
  const key = JSON.stringify([o.regions, o.mode, o.part ?? 0, o.pleats ?? 0, o.envI ?? 0, !!o.env]) + (o.jaw ? `-jaw${JSON.stringify({ ...o.jaw, angle: 0 })}` : '') + (C ? `-cloth${JSON.stringify(C)}` : '');
  // (the cloth) the arms' material is its own object with the body's program: one uniform apart (uArm), nothing more to compile
  const mkey = key + (C && o.arms ? '-arms' : '');
  const hit = o.jaw ? undefined : cache.get(mkey);
  if (hit) return hit;
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.5, clearcoat: 1, clearcoatRoughness: 0.18, sheen: 1, sheenColor: 0xffffff, sheenRoughness: 0.45 });
  if (o.env) {
    m.envMap = o.env;
    m.envMapIntensity = o.envI ?? 0.06;
  }
  const R = o.regions.slice(0, 8);
  while (R.length < 8) R.push({ live: 0xff00ff, film: 0.5, rough: 0.5, medium: 'gloss' });
  const film = o.mode === 'film';
  const col = (l: RegionLook) => v3(film ? tone(l.film) : lin(l.live));
  const col2 = (l: RegionLook) => v3(film ? tone(l.film2 ?? l.film * 0.5) : lin(l.live2 ?? l.live));
  const arr = (f: (l: RegionLook) => string) => R.map(f).join(', ');
  const vpars = /* glsl */ `
attribute vec4 regA;
attribute vec4 regB;
attribute float ao;
varying vec4 vRegA;
varying vec4 vRegB;
varying float vAO;
varying vec3 vRest;
varying vec3 vRestN;`;
  const fpars = /* glsl */ `
${NOISE}
varying vec4 vRegA;
varying vec4 vRegB;
varying float vAO;
varying vec3 vRest;
varying vec3 vRestN;
const vec3 RCOL[8] = vec3[8](${arr(col)});
const vec3 RCOL2[8] = vec3[8](${arr(col2)});
const float RROUGH[8] = float[8](${arr((l) => f1(l.rough))});
const float RMETAL[8] = float[8](${arr((l) => f1(l.metal ?? 0))});
const float RCOAT[8] = float[8](${arr((l) => f1(l.coat ?? 0))});
const float RSHEEN[8] = float[8](${arr((l) => f1(l.sheen ?? 0))});
const float RCAV[8] = float[8](${arr((l) => f1(l.cav ?? 0.5))});
const int RMED[8] = int[8](${arr((l) => String(MEDIA.indexOf(l.medium)))});
vec3 pCol; float pRough; float pMetal; float pCoat; float pSheen; float pH; float pCavA; float pHair;
${C ? `// (the cloth) a second relief in metres, and what a medium does to its region's sheen and clear coat
float pHm; float mH; float mSheenK; float mCoatAdd;
uniform float uArm; // 1 on the arms' piece, 0 on the body
// a bump from a height in metres: the true surface gradient, so a fold keeps its depth at any zoom (bumpN's scales with the pixel)
vec3 bumpM(vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection){
  vec3 sx = dFdx(surf_pos.xyz);
  vec3 sy = dFdy(surf_pos.xyz);
  vec3 R1 = cross(sy, surf_norm);
  vec3 R2 = cross(surf_norm, sx);
  float fDet = dot(sx, R1) * faceDirection;
  vec3 vGrad = sign(fDet) * (dHdxy.x * R1 + dHdxy.y * R2);
  float g = length(vGrad); float mx = 1.1 * abs(fDet);
  if (g > mx) vGrad *= mx / g;
  return normalize(abs(fDet) * surf_norm - vGrad);
}
// 1 while a detail of k cycles a metre is coarser than about three pixels, 0 before it is finer than two
float fade3(vec3 p, float k){ return 1.0 - smoothstep(0.25, 0.55, length(fwidth(p)) * k); }` : ''}
vec3 bumpN(vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection){
  vec3 vSigmaX = normalize(dFdx(surf_pos.xyz));
  vec3 vSigmaY = normalize(dFdy(surf_pos.xyz));
  vec3 vN = surf_norm;
  vec3 R1 = cross(vSigmaY, vN);
  vec3 R2 = cross(vN, vSigmaX);
  float fDet = dot(vSigmaX, R1) * faceDirection;
  vec3 vGrad = sign(fDet) * (dHdxy.x * R1 + dHdxy.y * R2);
  return normalize(abs(fDet) * surf_norm - vGrad);
}
float ridge(float f, float w){ float x = abs(fract(f) - 0.5); float aa = fwidth(f) * 1.2; return 1.0 - smoothstep(w * 0.5 - aa, w * 0.5 + aa, x); }
float fineFade(float f){ return 1.0 - smoothstep(0.25, 0.6, fwidth(f)); }
// the surface coordinate across the cloth: around the body (x on the front and back, z on the sides)
float acrossU(vec3 p, vec3 n){ return abs(n.x) > 0.72 ? p.z : p.x; }

float medium(int med, int i, vec3 p, vec3 n){
  float h = 0.0;
  if (med == 0) { // skin: powdered, matte, with a faint variation of tone and roughness (never plastic)
    float mot = fbm3(p * 90.0);
    float pore = vnoise(p * 1400.0) * fineFade(p.x * 1400.0);
    pCol *= 0.94 + 0.1 * mot;
    pRough = clamp(pRough + 0.12 * (mot - 0.5) + 0.06 * pore, 0.35, 0.9);
    h = 0.22 * pore + 0.25 * mot;
  } else if (med == 1 || med == 2) { // wool / tweed: a twill, nap; tweed adds a herringbone and flecks
    float u = acrossU(p, n);
    float tw = ridge((u + p.y) * 520.0, 0.42) * fineFade((u + p.y) * 520.0);
    float nap = fbm3(p * 160.0);
    pCol *= 0.94 + 0.05 * tw + 0.06 * nap;
    h = 0.35 * tw + 0.25 * nap;
    ${C ? `{ // (the cloth) the nap's mottle, a serge twill, a matte body with a wool sheen, the inner elbow's crease
      float nA = (vnoise(p * ${f1(C.nap[0])}) - 0.5) * fade3(p, ${f1(C.nap[0])});
      float nB = (vnoise(p * ${f1(C.nap[0] * 3.7)} + 17.0) - 0.5) * fade3(p, ${f1(C.nap[0] * 3.7)});
      float napM = 1.2 * nA + 0.8 * nB;
      float tw2 = (ridge((u + p.y) * ${f1(C.twill[0])}, 0.5) - 0.5) * fineFade((u + p.y) * ${f1(C.twill[0])});
      pCol *= 1.0 + ${f1(C.nap[1] * 2)} * napM + ${f1(C.twill[1] * 2)} * tw2;
      pRough = min(1.0, pRough + ${f1(C.wool.matte)});
      mSheenK = ${f1(C.wool.sheen)} * (1.0 + 0.4 * nA);
      h += ${f1(C.twill[2])} * tw2;
      mH = ${C.nap[2].toFixed(6)} * 2.0 * napM;
      // the folds (relief the key rakes): the inner elbow's creases, long soft ones down the sleeve, flutes round the skirt
      float arm = uArm * smoothstep(${f1(C.fold.outer[0])}, ${f1(C.fold.outer[1])}, abs(p.x));
      float body = 1.0 - uArm;
      float wob = vnoise(p * 9.0);
      float de = (p.y - ${f1(C.fold.elbow.y)}) / ${f1(C.fold.elbow.spread)};
      float pool = exp(-de * de) * smoothstep(-0.035, 0.02, p.z) * arm;
      mH += ${C.fold.elbow.h.toFixed(6)} * pool * sin(p.y * ${f1((Math.PI * 2) / C.fold.elbow.wave)} + 5.0 * wob) * fade3(p, ${f1(1 / C.fold.elbow.wave)});
      pCol *= 1.0 - ${f1(C.fold.elbow.dark)} * pool;
      float sl = arm * smoothstep(${f1(C.fold.sleeve.y[0])}, ${f1(C.fold.sleeve.y[0] + 0.07)}, p.y) * smoothstep(${f1(C.fold.sleeve.y[1])}, ${f1(C.fold.sleeve.y[1] - 0.1)}, p.y);
      mH += ${C.fold.sleeve.h.toFixed(6)} * sl * sin((p.y + 0.7 * p.z * sign(p.x)) * ${f1((Math.PI * 2) / C.fold.sleeve.wave)} + 6.0 * wob) * fade3(p, ${f1(1 / C.fold.sleeve.wave)});
      float sk = body * smoothstep(${f1(C.fold.skirt.y[0])}, ${f1(C.fold.skirt.y[1])}, p.y) * smoothstep(${f1(C.fold.skirt.hem[0])}, ${f1(C.fold.skirt.hem[1])}, p.y);
      mH += ${C.fold.skirt.h.toFixed(6)} * sk * sin(atan(p.x, p.z) * ${f1(C.fold.skirt.n)} + 5.0 * wob);
    }` : ''}
    if (med == 2) {
      float col = floor(u * 90.0);
      float dir = mod(col, 2.0) < 1.0 ? 1.0 : -1.0;
      float hb = ridge((p.y + dir * (u * 90.0 - col) / 90.0) * 260.0, 0.45) * fineFade(p.y * 260.0);
      float fleck = step(0.86, vnoise(p * 700.0)) * fineFade(p.x * 700.0);
      pCol *= 0.9 + 0.16 * hb;
      pCol = mix(pCol, pCol * 1.6, fleck * 0.5);
      h += 0.4 * hb;
    }
  } else if (med == 3) { // stripes: the barbershop blazer
    float u = acrossU(p, n) + 0.0015 * sin(p.y * 40.0);
    float s = fract(u / 0.024);
    float aa = fwidth(u / 0.024) * 1.5;
    float band = smoothstep(0.5 - aa, 0.5 + aa, s) * (1.0 - smoothstep(1.0 - aa, 1.0, s)) + (1.0 - smoothstep(0.0, aa, s));
    pCol = mix(pCol, RCOL2[i], band);
    float tw = ridge((u + p.y) * 520.0, 0.42) * fineFade((u + p.y) * 520.0);
    pCol *= 0.95 + 0.05 * tw + 0.05 * fbm3(p * 120.0);
    h = 0.3 * tw;
  } else if (med == 4) { // satin: a smooth sheen; the weave is invisible, the light slides along it
    float w = vnoise(vec3(p.x * 30.0, p.y * 260.0, p.z * 30.0));
    pCol *= 0.92 + 0.12 * w;
    pRough *= 0.85 + 0.3 * w;
    h = 0.05 * w;
    ${C ? `{ // (the cloth) a smoother facing with long soft streaks down it
      float st = (vnoise(vec3(p.x * 16.0, p.y * 3.5, p.z * 16.0)) - 0.5) * fade3(p, 16.0);
      pCol *= 1.0 + ${f1(C.satin.streak * 2)} * st;
      pRough *= ${f1(C.satin.rough)};
      mSheenK = ${f1(C.satin.sheen)};
    }` : ''}
  } else if (med == 5) { // poplin; the dinner shirt's front pleats
    float wv = ridge(p.x * 900.0, 0.5) * ridge(p.y * 900.0, 0.5) * fineFade(p.x * 900.0);
    pCol *= 0.985 + 0.02 * wv;
    h = 0.1 * wv;
    ${o.pleats ? `if (abs(p.x) < ${f1(o.pleats)} && p.z > 0.0 && p.y > 1.12) {
      float pl = ridge(p.x / 0.0075, 0.22);
      pCol *= 1.0 - 0.07 * pl;
      h -= 0.8 * pl;
    }` : ''}
    ${C && o.pleats ? `pRough *= ${f1(C.starch.rough)}; mCoatAdd = ${f1(C.starch.coat)}; // (the cloth) starch` : ''}
  } else if (med == 6) { // patent: deep polish
    pRough = 0.1 + 0.08 * vnoise(p * 200.0);
    h = 0.0;
  } else if (med == 7) { // hair: combed back from the parting, oiled
    float fromPart = p.x - ${f1(o.part ?? 0)};
    float s = (p.z + 0.25 * abs(fromPart)) * 950.0 + 2.0 * fbm3(p * 70.0);
    float gr = ridge(s, 0.32) * fineFade(s);
    float fine = ridge(s * 3.1 + fbm3(p * 200.0), 0.4) * fineFade(s * 3.1);
    pCol *= 1.0 - 0.34 * gr - 0.12 * fine;
    pRough = mix(pRough, pRough + 0.15, gr);
    h = -0.6 * gr - 0.2 * fine;
    pHair = 1.0;
  } else if (med == 8) { // knit: rib columns, a stitch in each
    float u = acrossU(p, n);
    float rib = ridge(u * 160.0, 0.55) * fineFade(u * 160.0);
    float st = ridge(p.y * 220.0 + 0.5 * step(0.5, fract(u * 80.0)), 0.5) * fineFade(p.y * 220.0);
    pCol *= 0.88 + 0.12 * rib + 0.05 * st;
    pRough = 0.9;
    h = 0.6 * rib + 0.2 * st;
  } else if (med == 9) { // lace: a floral net
    vec2 q = vec2(acrossU(p, n), p.y) * 70.0;
    vec2 c = fract(q) - 0.5;
    float fl = smoothstep(0.32, 0.26, length(c) + 0.06 * sin(atan(c.y, c.x) * 5.0));
    float net = ridge(q.x * 3.0, 0.15) + ridge(q.y * 3.0, 0.15);
    float f = fineFade(q.x);
    pCol *= mix(1.0, 0.86 + 0.14 * max(fl, 0.4 * net), f);
    h = 0.4 * fl * f;
  } else if (med == 10) { // fur
    float fz = fbm3(p * 260.0);
    pCol *= 0.75 + 0.5 * fz;
    pRough = 0.95;
    h = 0.8 * fz;
  }
  return h;
}

void peopleRegions(){
  float d[8];
  d[0] = vRegA.x; d[1] = vRegA.y; d[2] = vRegA.z; d[3] = vRegA.w;
  d[4] = vRegB.x; d[5] = vRegB.y; d[6] = vRegB.z; d[7] = vRegB.w;
  float wsum = 0.0;
  float w[8];
  for (int i = 0; i < 8; i++) {
    float aa = max(fwidth(d[i]) * 0.9, 1e-5);
    w[i] = clamp(0.5 - d[i] / aa, 0.0, 1.0);
    wsum += w[i];
  }
  if (wsum < 1e-4) { w[0] = 1.0; wsum = 1.0; }
  vec3 col = vec3(0.0); float rough = 0.0; float metal = 0.0; float coat = 0.0; float sh = 0.0; float hgt = 0.0; float cav = 0.0; float hair = 0.0;
  ${C ? 'float hm = 0.0;' : ''}
  for (int i = 0; i < 8; i++) {
    if (w[i] < 0.002) continue;
    float k = w[i] / wsum;
    pCol = RCOL[i]; pRough = RROUGH[i]; pMetal = RMETAL[i]; pHair = 0.0;
    ${C ? 'mH = 0.0; mSheenK = 1.0; mCoatAdd = 0.0;' : ''}
    float hh = medium(RMED[i], i, vRest, normalize(vRestN));
    ${C ? `if (RMED[i] == 1 || RMED[i] == 2 || RMED[i] == 4 || RMED[i] == 5) { // (the cloth) the rolled edge where this piece of the garment ends, and the seam under it
      float e = -d[i];
      float ef = 1.0 - smoothstep(0.3, 0.8, fwidth(d[i]) / ${f1(C.edge.w)});
      float crown = smoothstep(0.0, ${f1(C.edge.w * 0.3)}, e) * (1.0 - smoothstep(${f1(C.edge.w * 0.3)}, ${f1(C.edge.w)}, e)) * ef;
      float seam = (1.0 - smoothstep(0.0, ${f1(C.edge.w * 0.25)}, e)) * ef;
      pCol = pCol * (1.0 - ${f1(C.edge.seam)} * seam) * (1.0 + ${f1(C.edge.lift)} * crown) + ${f1(C.edge.lift * 0.02)} * crown;
      mH += ${C.edge.h.toFixed(6)} * (crown - 0.6 * seam);
    }
    hm += mH * k;
    col += pCol * k; rough += pRough * k; metal += pMetal * k; coat += (RCOAT[i] + mCoatAdd) * k; sh += RSHEEN[i] * mSheenK * k; hgt += hh * k; cav += RCAV[i] * k; hair += pHair * k;` : `col += pCol * k; rough += pRough * k; metal += pMetal * k; coat += RCOAT[i] * k; sh += RSHEEN[i] * k; hgt += hh * k; cav += RCAV[i] * k; hair += pHair * k;`}
  }
  pCol = col; pRough = rough; pMetal = metal; pCoat = coat; pSheen = sh; pH = hgt; pCavA = cav; pHair = hair;
  ${C ? 'pHm = hm;' : ''}
}`;
  const jaw = o.jaw;
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${vpars}${jaw ? jawGlsl(jaw) : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvRegA = regA; vRegB = regB; vAO = ao; vRest = position; vRestN = normal;${jaw ? '\ntransformed = jawTurn(transformed, uJaw * jawWeight(position), true);' : ''}`);
    if (C) sh.uniforms.uArm = { value: o.arms ? 1 : 0 };
    if (jaw) {
      sh.uniforms.uJaw = jaw.angle;
      sh.vertexShader = sh.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = jawTurn(objectNormal, uJaw * jawWeight(position), false);');
    }
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${fpars}`)
      .replace('#include <color_fragment>', '#include <color_fragment>\npeopleRegions();\ndiffuseColor.rgb = pCol * mix(1.0, vAO, pCavA * 0.6);')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = pRough;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = pMetal;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{ vec2 dH = vec2(dFdx(pH), dFdy(pH)) * 0.0011; normal = bumpN(-vViewPosition, normal, dH, faceDirection); }' + (C ? `\n{ vec2 dM = vec2(dFdx(pHm), dFdy(pHm)); if (dM.x != 0.0 || dM.y != 0.0) normal = bumpM(-vViewPosition, normal, dM * smoothstep(${f1(C.fold.graze[0])}, ${f1(C.fold.graze[1])}, abs(dot(normal, normalize(vViewPosition)))), faceDirection); }` : ''))
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat *= pCoat;\n#endif\n#ifdef USE_SHEEN\nmaterial.sheenColor *= pSheen;\n#endif')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n{ float a = mix(1.0, vAO, 0.85); reflectedLight.indirectDiffuse *= a; reflectedLight.directDiffuse *= mix(1.0, a, 0.45); reflectedLight.indirectSpecular *= a; }');
  };
  m.customProgramCacheKey = () => `al-people-${key}`;
  m.name = 'al-people-regions';
  if (!jaw) cache.set(mkey, m);
  return m;
}

/** a plain material for a one-surface part (hands, props) in a mode */
export function plainMaterial(l: RegionLook, mode: 'film' | 'live', env?: THREE.Texture, extra: THREE.MeshPhysicalMaterialParameters = {}) {
  const m = new THREE.MeshPhysicalMaterial({
    color: mode === 'film' ? tone(l.film) : lin(l.live),
    roughness: l.rough,
    metalness: l.metal ?? 0,
    clearcoat: l.coat ?? 0,
    clearcoatRoughness: 0.2,
    sheen: l.sheen ?? 0,
    sheenRoughness: 0.5,
    sheenColor: 0xffffff,
    ...extra,
  });
  if (env) {
    m.envMap = env;
    m.envMapIntensity = 0.06;
  }
  return m;
}
