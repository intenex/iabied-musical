import * as THREE from 'three';
import { MN } from '../palette.ts';

/**
 * THE POCKET (builder B; ch1 + ch2 "in your pocket", shot C2). The front of a
 * pair of jeans, close: a curved denim panel over the thigh, the front pocket's
 * scoop cut out of it with a folded hem and double topstitching in amber
 * thread, a copper rivet at the corner, the waistband above. The phone slides
 * down into the gap between the front panel and the pocket facing behind it;
 * its screen then glows THROUGH the twill (a soft, diffused glow of lilac with the
 * weave showing in it, GLOW) and spills out of the pocket mouth onto the hem.
 *
 * Built in the phone's world units (1 = 10 cm). Origin: the deepest point of
 * the scoop on the panel's centre line; +x across the thigh (to the side seam),
 * +y up, +z out of the fabric toward the camera. Everything is a pure function
 * of the uniforms set in update().
 *
 *   const pocket = new Pocket();  group.add(pocket.group)
 *   pocket.update({ phoneLocal: Vector3 (the phone centre in pocket coords), light: Color (the screen's average
 *                   colour, linear), lum: number (screen brightness), ambient?: number })
 *   pocket.mouthY(x)            the scoop's height at x (pocket coords)
 *   pocket.surfaceZ(x)          the front panel's z at x (the phone rides at surfaceZ(x) - GAP/2)
 */

/** the thigh's curvature radius (units) */
const CURVE_R = 6.5;
/** gap between the pocket facing (behind) and the front panel (units) */
export const GAP = 0.13;
/** thread pitch (units): 1.6 mm, a touch coarser than real denim so the twill reads at this distance */
const PITCH = 0.016;
/** panel extent: wide and tall enough that the denim fills both frames (sweep 9: its top edge and its left end stood
 *  against black, a drum in a void); above the waistband's top (WAIST.top) it's your shirt */
const PX = [-8.5, 8.0];
const PY = [-4.6, 4.8];
/** the waistband's top edge (units, on the facing) and the shirt above it (sRGB; a dark cotton knit, soft folds); the belt
 *  loop right of the pocket: its centre x, half-width, and how far it runs above and below the band; `light`: how much of
 *  the room's light the shirt takes (it sits in the same dim window light as the denim) */
const WAIST = { top: 2.42, shirt: '#3b3b46', light: 5, loopX: 2.25, loopW: 0.06, loopY: [1.5, 2.52] as [number, number] };

/**
 * THE CLOTH (sweep 10 round 4; the critic: "a flat sheet of printed dots ... carbon fibre, not cloth"). `?mnpocket=0` on
 * the URL shows the old flat twill. Four things make it denim: the weave at two scales (`yarn`: each thread round, uneven
 * and a little astray; `grain`: runs of lighter and darker warp down the leg, faint bars across, the twill's diagonal
 * rib), soft folds that take the window's light (`fold`), the mouth's hem as a raised seam with a thin shade on its low
 * side (`seam`), and the phone's glow as a bloom spread by the cloth, no lit rectangle (`glow`). All of it is fixed in
 * the cloth (a pure function of the cloth's own coordinates): nothing moves but the camera.
 */
const CLOTH_OLD = typeof location !== 'undefined' && location.search.includes('mnpocket=0');
export const CLOTH = {
  /** the yarns: `relief` how round each thread stands (the key light catches one flank), `wander` how far a thread strays
   *  from its line (pitches), `slub` thick and thin along a warp thread, `dye` how unevenly the threads took the indigo,
   *  `fleck` how unevenly the white weft surfaces (0 = every pick a dot: the old dot screen), `fuzz` fine fibre, `indigo`
   *  the warp's own blue (the old cloth got its colour from the white dots: its indigo was near black), `sat` how blue (1 = the palette's indigo, lower is greyer), `weft` how
   *  bright a surfacing pick is, `soft` the share of the weave that is always blended away (softer than a dot screen) */
  yarn: { relief: 0.4, wander: 0.5, slub: 0.3, dye: 0.3, fleck: 0.8, fuzz: 0.1, indigo: 5.6, sat: 0.66, weft: 0.6, soft: 0.2 },
  /** the larger scale: `streak` denim's grain down the leg (runs of lighter and darker warp), `cross` faint bars across,
   *  `wale` the twill's diagonal rib as relief */
  grain: { streak: 0.13, cross: 0.04, wale: 0.14 },
  /** soft folds (heights in units of 10 cm): `amt` how much shade a slope takes, `broad` the slow undulation and its
   *  finer crumples, `mouth` the shallow fold that follows the pocket's mouth (`at` and `w` below the hem, `h` its
   *  height), `whisker` the creases from the hip, `ao` the shade in the valleys */
  fold: { amt: 1.0, broad: 0.4, mouth: { at: 0.5, w: 0.22, h: 0.1 }, whisker: 0.06, ao: 0.3 },
  /** the seam at the mouth: the folded hem stands proud down to `edge` (units below the mouth) by `h`; `shadow` the thin
   *  shade on its low side; `pucker` the cloth gathered at each stitch; `thread` the shade under each stitch */
  seam: { edge: 0.195, h: 0.03, shadow: 0.4, pucker: 0.2, thread: 0.4 },
  /** the phone's glow through the cloth: `in` / `out` its falloff inside and past the screen's edge (units), `round` how
   *  round its corners, `halo` the share that spreads wide and faint past them, `flat` the diffused share, `weave` the share through the gaps, `uneven` how much the cloth's
   *  thickness breaks it up, `tint` how much the indigo colours it */
  glow: { in: 0.5, out: 0.5, round: 0.34, halo: 0.3, flat: 0.04, weave: 0.05, uneven: 0.35, tint: 0.45 },
};

export class Pocket {
  readonly group = new THREE.Group();
  readonly front: THREE.Mesh;
  readonly back: THREE.Mesh;
  private U: Record<string, THREE.IUniform>;

  constructor() {
    this.U = {
      uPhone: { value: new THREE.Vector3(0, 5, 0) },
      uLight: { value: new THREE.Color(MN.lilac) },
      uLum: { value: 1 },
      uAmb: { value: 1 },
      uIndigo: { value: new THREE.Color('#1d2c52') },
      uWeft: { value: new THREE.Color('#c9c3b4') },
      uThread: { value: new THREE.Color('#c98a35') },
      uCopper: { value: new THREE.Color('#b8743f') },
      uShirt: { value: new THREE.Color(WAIST.shirt) },
      uPhoneW: { value: 0.712 },
      uPhoneH: { value: 1.468 },
    };
    const mk = (layer: number) =>
      new THREE.ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: FRAG,
        uniforms: { ...this.U, uLayer: { value: layer } },
        side: THREE.DoubleSide,
        extensions: { derivatives: true } as never,
      });
    const geo = () => {
      const g = new THREE.PlaneGeometry(PX[1] - PX[0], PY[1] - PY[0], 440, 240);
      g.translate((PX[0] + PX[1]) / 2, (PY[0] + PY[1]) / 2, 0);
      return g;
    };
    this.back = new THREE.Mesh(geo(), mk(0));
    this.front = new THREE.Mesh(geo(), mk(1));
    this.back.frustumCulled = false;
    this.front.frustumCulled = false;
    this.group.add(this.back, this.front);
  }

  /** the scoop's height at x (mirrors the shader's mouthY) */
  mouthY(x: number) {
    const u = Math.min(1, Math.max(0, (x + 1.55) / 3.2));
    const s = u * u * (3 - 2 * u);
    return 1.45 - 1.45 * Math.pow(s, 0.7) + 0.0 * x;
  }

  surfaceZ(x: number) {
    return -(x * x) / (2 * CURVE_R) + GAP;
  }

  update(s: { phoneLocal: THREE.Vector3; light: THREE.Color; lum: number; ambient?: number }) {
    this.U.uPhone.value.copy(s.phoneLocal);
    this.U.uLight.value.copy(s.light);
    this.U.uLum.value = s.lum;
    this.U.uAmb.value = s.ambient ?? 1;
  }
}

/** the screen's glow through the front panel: it fades from GLOW_IN inside the screen's edge to GLOW_OUT outside
 *  it (units), with a flat share and a share through the weave's gaps */
const GLOW = { in: 0.3, out: 0.16, flat: 0.012, weave: 0.15 };

const COMMON = /* glsl */ `
const float GLOW_IN = ${GLOW.in.toFixed(3)};
const float GLOW_OUT = ${GLOW.out.toFixed(3)};
const float GLOW_FLAT = ${GLOW.flat.toFixed(4)};
const float GLOW_WEAVE = ${GLOW.weave.toFixed(4)};
#define CLOTH ${CLOTH_OLD ? 0 : 1}
const float Y_RELIEF = ${CLOTH.yarn.relief.toFixed(3)};
const float Y_WANDER = ${CLOTH.yarn.wander.toFixed(3)};
const float Y_SLUB = ${CLOTH.yarn.slub.toFixed(3)};
const float Y_DYE = ${CLOTH.yarn.dye.toFixed(3)};
const float Y_FLECK = ${CLOTH.yarn.fleck.toFixed(3)};
const float Y_FUZZ = ${CLOTH.yarn.fuzz.toFixed(3)};
const float Y_INDIGO = ${CLOTH.yarn.indigo.toFixed(3)};
const float Y_WEFT = ${CLOTH.yarn.weft.toFixed(3)};
const float Y_SOFT = ${CLOTH.yarn.soft.toFixed(3)};
const float Y_SAT = ${CLOTH.yarn.sat.toFixed(3)};
const float G_STREAK = ${CLOTH.grain.streak.toFixed(3)};
const float G_CROSS = ${CLOTH.grain.cross.toFixed(3)};
const float G_WALE = ${CLOTH.grain.wale.toFixed(3)};
const float F_AMT = ${CLOTH.fold.amt.toFixed(3)};
const float F_BROAD = ${CLOTH.fold.broad.toFixed(3)};
const float F_MOUTH_AT = ${CLOTH.fold.mouth.at.toFixed(3)};
const float F_MOUTH_W = ${CLOTH.fold.mouth.w.toFixed(3)};
const float F_MOUTH_H = ${CLOTH.fold.mouth.h.toFixed(3)};
const float F_WHISK = ${CLOTH.fold.whisker.toFixed(3)};
const float F_AO = ${CLOTH.fold.ao.toFixed(3)};
const float S_EDGE = ${CLOTH.seam.edge.toFixed(3)};
const float S_H = ${CLOTH.seam.h.toFixed(3)};
const float S_SHADOW = ${CLOTH.seam.shadow.toFixed(3)};
const float S_PUCKER = ${CLOTH.seam.pucker.toFixed(3)};
const float S_THREAD = ${CLOTH.seam.thread.toFixed(3)};
const float B_IN = ${CLOTH.glow.in.toFixed(3)};
const float B_OUT = ${CLOTH.glow.out.toFixed(3)};
const float B_ROUND = ${CLOTH.glow.round.toFixed(3)};
const float B_HALO = ${CLOTH.glow.halo.toFixed(3)};
const float B_FLAT = ${CLOTH.glow.flat.toFixed(4)};
const float B_WEAVE = ${CLOTH.glow.weave.toFixed(4)};
const float B_UNEVEN = ${CLOTH.glow.uneven.toFixed(3)};
const float B_TINT = ${CLOTH.glow.tint.toFixed(3)};
uniform vec3 uPhone; uniform vec3 uLight; uniform float uLum, uAmb, uLayer, uPhoneW, uPhoneH;
uniform vec3 uIndigo, uWeft, uThread, uCopper, uShirt;
const float WAIST_TOP = ${WAIST.top.toFixed(3)};
const float WAIST_LIGHT = ${WAIST.light.toFixed(3)};
const float LOOP_X = ${WAIST.loopX.toFixed(3)};
const float LOOP_W = ${WAIST.loopW.toFixed(3)};
const vec2 LOOP_Y = vec2(${WAIST.loopY[0].toFixed(3)}, ${WAIST.loopY[1].toFixed(3)});
const float CURVE_R = ${CURVE_R.toFixed(3)};
const float GAP = ${GAP.toFixed(3)};
float mouthY(float x){
  float u = clamp((x + 1.55) / 3.2, 0.0, 1.0);
  float s = u * u * (3.0 - 2.0 * u);
  return 1.45 - 1.45 * pow(s, 0.7);
}
// how far the phone has gone into the pocket at x (for the panel's bulge)
float phoneBox(vec2 p){
  vec2 d = abs(p - uPhone.xy) - vec2(uPhoneW, uPhoneH) * 0.5;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}
`;

const VERT = /* glsl */ `
${COMMON}
varying vec3 vP; varying vec3 vN; varying vec3 vW;
void main(){
  vec3 p = position;
  float z = -(p.x * p.x) / (2.0 * CURVE_R);
  if (uLayer > 0.5){
    z += GAP;
    // the front panel bulges a little over the phone once it's inside
    float inside = smoothstep(0.25, -0.15, phoneBox(p.xy)) * step(p.y, mouthY(p.x) - 0.02);
    z += 0.045 * inside;
  }
  p.z = z;
  vP = p;
  vN = normalize(vec3(p.x / CURVE_R, 0.0, 1.0));
  vec4 w = modelMatrix * vec4(p, 1.0);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const FRAG = /* glsl */ `
precision highp float;
${COMMON}
varying vec3 vP; varying vec3 vN; varying vec3 vW;
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0-2.0*f);
  return mix(mix(h21(i), h21(i+vec2(1,0)), u.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), u.x), u.y); }
float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++){ s += a * vn(p); p *= 2.03; a *= 0.5; } return s; }

// 3/1 right-hand twill: indigo warp floats over three weft picks; returns colour and the gap mask
vec3 twill(vec2 uv, out float gap, float wear){
  vec2 g = uv / ${PITCH.toFixed(4)};
  vec2 cell = floor(g), f = fract(g);
  float d = mod(cell.x - cell.y, 4.0);
  bool warpUp = d > 0.5;
  // thread cross-section shading
  float acrossWarp = sin(f.x * 3.14159);
  float acrossWeft = sin(f.y * 3.14159);
  float slub = 0.78 + 0.32 * vn(vec2(cell.x * 0.37, uv.y * 9.0));
  vec3 ind = uIndigo * slub;
  // ring-dyed yarn: abrasion lifts the indigo off the top of the floats
  ind = mix(ind, uWeft * 0.62, wear * (0.35 + 0.65 * acrossWarp));
  vec3 c = warpUp ? ind * (0.55 + 0.45 * acrossWarp) : uWeft * 0.78 * (0.55 + 0.45 * acrossWeft);
  gap = (1.0 - acrossWarp * acrossWeft);
  // fade to the average where the threads are below a few pixels (no moire)
  float px = length(fwidth(g));
  vec3 avg = mix(uIndigo * 0.95, uWeft * 0.7, 0.22 + 0.45 * wear);
  return mix(c, avg, smoothstep(0.25, 0.6, px));
}

#if CLOTH
// the cloth's colour at uv: the same 3/1 twill, made of yarn. Out: gap (the light that passes between the threads),
// slope (the thread's surface slope in the cloth's plane, for the key light), tone (the grain's light and dark runs)
vec3 cloth(vec2 uv, out float gap, out vec2 slope, out float tone, float wear){
  vec2 g0 = uv / ${PITCH.toFixed(4)};
  float px = length(fwidth(g0));
  // the threads stray a little from their lines, together (a smooth bend: no thread tears)
  vec2 g = g0 + Y_WANDER * (vec2(vn(g0 * vec2(0.31, 0.11) + 3.1), vn(g0 * vec2(0.11, 0.31) + 9.7)) - 0.5);
  vec2 cell = floor(g), f = fract(g);
  float d = mod(cell.x - cell.y, 4.0);
  bool warpUp = d > 0.5;
  // each warp thread: thick and thin along its length, its own take of the dye
  float id = h21(vec2(cell.x, 7.0));
  float wid = 1.0 - Y_SLUB * (0.5 - vn(vec2(cell.x * 1.93, g.y * 0.045)));
  float fx = clamp((f.x - 0.5) / wid + 0.5, 0.0, 1.0);
  float aw = sin(fx * 3.14159);
  float ae = sin(f.y * 3.14159);
  float slub = 0.78 + 0.32 * vn(vec2(cell.x * 0.37, uv.y * 9.0));
  // the grain: runs of lighter and darker warp down the leg, faint bars across
  tone = (1.0 + G_STREAK * (2.0 * (vn(vec2(g0.x * 0.23, g0.y * 0.012) + 1.3) - 0.5) + 1.4 * (vn(vec2(g0.x * 0.71, g0.y * 0.031) + 8.2) - 0.5))) * (1.0 + G_CROSS * 2.0 * (vn(vec2(g0.x * 0.017, g0.y * 0.4) + 6.1) - 0.5));
  // (the dyed yarn is a muted blue: a share of its own grey)
  vec3 dyed = mix(vec3(dot(uIndigo, vec3(0.2126, 0.7152, 0.0722))), uIndigo, Y_SAT) * Y_INDIGO;
  vec3 ind = dyed * slub * tone * (1.0 + Y_DYE * 2.0 * (id - 0.5));
  // ring-dyed yarn: abrasion lifts the indigo off the top of the floats
  ind = mix(ind, uWeft * 0.62 * Y_WEFT, wear * (0.35 + 0.65 * aw));
  // the white weft surfaces between the floats, unevenly: some picks barely show
  float show = 1.0 - Y_FLECK * smoothstep(0.2, 0.85, h21(cell + 13.0));
  vec3 c = warpUp ? ind * (0.55 + 0.45 * aw) : mix(ind * 0.5, uWeft * 0.78 * Y_WEFT, show) * (0.55 + 0.45 * ae);
  // fine fibre
  c *= 1.0 + Y_FUZZ * (vn(uv * 140.0) + vn(uv * 61.0 + 5.0) - 1.0);
  // each thread is round, and the floats line up into the twill's diagonal rib
  slope = (warpUp ? vec2(cos(fx * 3.14159), 0.0) : vec2(0.0, 0.7 * cos(f.y * 3.14159))) * Y_RELIEF;
  slope += G_WALE * -sin((g.x - g.y - 2.5) * 1.5708) * vec2(0.707, -0.707);
  gap = 1.0 - aw * ae;
  // fade to the average where the threads are below a few pixels (no moire)
  float fade = smoothstep(0.25, 0.65, px);
  vec3 avg = mix(dyed * 0.78, uWeft * 0.7 * Y_WEFT, 0.1 + 0.45 * wear) * tone;
  slope *= 1.0 - fade;
  gap = mix(gap, 0.6, fade);
  return mix(c, avg, max(fade, Y_SOFT));
}
// the cloth's soft relief at p (units of 10 cm): slow undulation with finer crumples, the creases from the hip, and on the
// front panel the shallow fold along the mouth and the hem's double layer
float foldH(vec2 p, bool front){
  float h = F_BROAD * (fbm(p * 0.42 + 2.0) - 0.5);
  for (int i = 0; i < 3; i++){
    float fi = float(i);
    float yy = -1.6 - fi * 0.35 + 0.25 * p.x;
    h += F_WHISK * exp(-pow((p.y - yy) / 0.11, 2.0)) * smoothstep(1.6, -0.6, p.x) * (0.6 + 0.4 * vn(p * 4.0 + fi));
  }
  if (front){
    float ed = mouthY(p.x) - p.y;
    h += F_MOUTH_H * exp(-pow((ed - F_MOUTH_AT) / F_MOUTH_W, 2.0));
    h += S_H * smoothstep(S_EDGE + 0.03, S_EDGE - 0.03, ed);
  }
  return h;
}
// the phone's outline with round corners (for the glow)
float phoneRound(vec2 p){
  vec2 d = abs(p - uPhone.xy) - (vec2(uPhoneW, uPhoneH) * 0.5 - B_ROUND);
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - B_ROUND;
}
#endif

void main(){
  vec2 p = vP.xy;
  float my = mouthY(p.x);
  bool front = uLayer > 0.5;
  // the front panel is cut along the scoop
  if (front && p.y > my) discard;
  float edgeD = front ? my - p.y : 9.0;      // below the mouth's edge
  float above = p.y - my;                     // the facing above the mouth
  // wear: the hem, the waistband, a few whiskers, mottling
  float mott = fbm(p * 3.1);
  float whisk = 0.0;
  for (int i = 0; i < 3; i++){
    float fi = float(i);
    float yy = -1.6 - fi * 0.35 + 0.25 * p.x;
    whisk += exp(-pow((p.y - yy) / 0.09, 2.0)) * smoothstep(1.6, -0.6, p.x) * 0.3 * (0.6 + 0.4 * vn(p * 4.0 + fi));
  }
  float wear = clamp(0.25 * mott + whisk + (front ? 0.55 * exp(-edgeD / 0.09) : 0.0), 0.0, 1.0);
  float gap;
#if CLOTH
  vec2 slope; float tone;
  vec3 alb = cloth(p, gap, slope, tone, wear);
#else
  vec3 alb = twill(vec2(p.x + vP.z * 0.0, p.y), gap, wear);
#endif
  // the waistband on the facing: a separate band with its own seams
  float wb = smoothstep(1.62, 1.6, p.y) * smoothstep(2.38, 2.4, p.y);
  if (!front && p.y > 1.55){ alb *= 0.9; }
  // topstitching: two rows along the scoop (front), two along the waistband (back), dashes of amber thread
  float stitch = 0.0;
  float along = front ? p.x * 0.8 + p.y * 0.6 : p.x;
  float dash = smoothstep(0.08, 0.2, fract(along / 0.055)) * smoothstep(0.98, 0.86, fract(along / 0.055));
  if (front){
    stitch += exp(-pow((edgeD - 0.07) / 0.011, 2.0)) * dash;
    stitch += exp(-pow((edgeD - 0.14) / 0.011, 2.0)) * dash;
  } else {
    stitch += exp(-pow((p.y - 1.66) / 0.011, 2.0)) * dash + exp(-pow((p.y - 2.34) / 0.011, 2.0)) * dash;
  }
  // the folded hem: a rounded, lighter roll right at the mouth
  float hem = front ? exp(-edgeD / 0.05) : 0.0;
  vec3 col;
  // ---------------- light
  // the room: almost nothing (a cool window fill from the left, a warmer bounce from below)
  vec3 Nn = normalize(vN);
#if CLOTH
  // the folds and the threads turn the surface: the key rakes across them
  float H = foldH(p, front);
  vec2 gH = vec2(foldH(p + vec2(0.03, 0.0), front) - H, foldH(p + vec2(0.0, 0.03), front) - H) / 0.03;
  vec3 Nf = normalize(vec3(Nn.x - F_AMT * gH.x - slope.x, -F_AMT * gH.y - slope.y, Nn.z));
  float valley = 1.0 - F_AO * smoothstep(0.02, -0.1, H);
  // a cool window key from the upper left, a faint warm bounce from below
  float key = 0.32 * uAmb * (0.26 + 0.74 * max(0.0, dot(Nf, normalize(vec3(-0.7, 0.45, 0.55))))) * valley;
  if (front){
    // the seam: the cloth gathers at each stitch; the hem throws a thin shade on its low side; each stitch has its own
    float inHem = smoothstep(S_EDGE, S_EDGE - 0.03, edgeD);
    float hole = 0.5 + 0.5 * cos(6.28318 * (p.x * 0.8 + p.y * 0.6) / 0.055);
    key *= 1.0 - S_PUCKER * inHem * hole;
    key *= 1.0 - S_SHADOW * exp(-pow((edgeD - S_EDGE - 0.022) / 0.024, 2.0));
  }
#else
  // a cool window key from the upper left (it rakes across the twill), a faint warm bounce from below
  float key = 0.32 * uAmb * (0.3 + 0.7 * max(0.0, dot(Nn, normalize(vec3(-0.7, 0.45, 0.55)))));
#endif
  vec3 amb = vec3(0.42, 0.55, 0.9) * key + vec3(0.06, 0.04, 0.05) * 0.04 * uAmb;
  // the phone's screen faces +z: below the mouth it lights the front panel from inside, so the light comes
  // THROUGH the weave (more where the threads part)
  float box = phoneBox(p);
  vec3 L = uLight * uLum;
  vec3 trans = vec3(0.0);
  if (front){
    float inPocket = smoothstep(0.02, -0.05, uPhone.y + uPhoneH * 0.5 - my - 0.0);
    float under = step(p.y, my);
    // the screen sits a centimetre behind the panel, so its light arrives diffused: brightest over the middle of
    // the screen, falling off softly past its edges (no hard-edged card), and mostly through the gaps in the weave
#if CLOTH
    // (the cloth spreads it: a bloom with round corners, a little uneven where the cloth is thicker, tinted by the indigo)
    float dR = phoneRound(p);
    float soft = smoothstep(B_OUT, -B_IN, dR);
    soft = soft * soft * (3.0 - 2.0 * soft);
    float halo = smoothstep(B_OUT * 2.0, -B_IN, dR);
    soft = mix(soft, halo * halo, B_HALO);
    float thick = 1.0 + B_UNEVEN * 2.0 * (fbm(p * 5.0 + 1.7) - 0.5);
    vec3 through = mix(vec3(1.0), uIndigo / max(uIndigo.b, 0.001) * 1.6, B_TINT);
    trans = L * through * soft * under * (B_FLAT + B_WEAVE * gap) * thick * tone * (0.6 + 0.4 * (1.0 - wear));
#else
    float soft = smoothstep(GLOW_OUT, -GLOW_IN, box);
    soft *= soft;
    trans = L * soft * under * (GLOW_FLAT + GLOW_WEAVE * gap * gap) * (0.6 + 0.4 * (1.0 - wear));
#endif
    trans *= mix(1.0, 1.0, inPocket);
  }
  // the light that escapes the mouth: onto the hem and the facing just above it, near the phone
  float nearX = exp(-pow(max(abs(p.x - uPhone.x) - uPhoneW * 0.5, 0.0) / 0.35, 2.0));
  float phoneTopBelowMouth = smoothstep(0.6, -0.1, (uPhone.y + uPhoneH * 0.5) - my);
  float spill = 0.0;
  if (front) spill = exp(-edgeD / 0.08) * nearX * 0.55;
  else spill = exp(-max(above, 0.0) / 0.32) * nearX * 0.22 * step(-0.2, above);
  spill *= 0.35 + 0.65 * phoneTopBelowMouth;
  col = alb * (amb + L * spill * 0.6) + trans;
#if CLOTH
  // each stitch lies on the cloth: a thin shade under it
  float stSh = front
    ? (exp(-pow((edgeD - 0.083) / 0.009, 2.0)) + exp(-pow((edgeD - 0.153) / 0.009, 2.0))) * dash
    : (exp(-pow((p.y - 1.647) / 0.009, 2.0)) + exp(-pow((p.y - 2.327) / 0.009, 2.0))) * dash;
  col *= 1.0 - S_THREAD * stSh;
#endif
  col += uThread * stitch * (amb * 2.5 + L * (spill * 0.9 + 0.02));
  col += alb * hem * (amb * 1.5 + L * spill * 0.5) * 0.6;
  // above the waistband: your shirt, a dark knit in soft folds, a shadow under the band's rolled top edge
  if (!front && p.y > WAIST_TOP){
    float h = p.y - WAIST_TOP;
    float fold = fbm(vec2(p.x * 0.9, p.y * 2.6) + 3.0);
    float knit = 0.92 + 0.08 * vn(p * 160.0);
    float lit = 0.55 + 0.9 * fold;
    vec3 sh = uShirt * knit * lit * (amb * WAIST_LIGHT + L * 0.004);
    // the band's top edge stands proud: the shirt is shaded just above it
    sh *= 0.45 + 0.55 * smoothstep(0.0, 0.12, h);
    col = sh;
  }
  // the band's top: a rounded fold that catches the window's light
  if (!front) col += alb * amb * 1.4 * exp(-pow((p.y - WAIST_TOP + 0.03) / 0.03, 2.0));
  // the belt loop: a strip of the same denim over the band, its shadow to the left, bar tacks at both ends
  if (!front){
    float lx = p.x - LOOP_X;
    bool onLoop = abs(lx) < LOOP_W && p.y > LOOP_Y.x && p.y < LOOP_Y.y;
    if (onLoop){
      float g2;
      vec3 la = twill(vec2(p.y * 0.7, p.x * 1.3 + 7.0), g2, 0.45);
      float round_ = 0.65 + 0.35 * cos(lx / LOOP_W * 1.4);
      col = la * (amb * 1.6) * round_;
      float tack = exp(-pow((p.y - LOOP_Y.x - 0.05) / 0.018, 2.0)) + exp(-pow((p.y - LOOP_Y.y + 0.05) / 0.018, 2.0));
      col += uThread * tack * step(0.3, fract(lx * 60.0)) * amb * 2.5;
    } else if (lx < 0.0 && lx > -LOOP_W - 0.07 && p.y > LOOP_Y.x && p.y < LOOP_Y.y) {
      col *= 0.55 + 0.45 * smoothstep(-LOOP_W, -LOOP_W - 0.07, lx);
    }
  }
  // the copper rivet at the scoop's top corner
  vec2 rv = p - vec2(-1.42, mouthY(-1.42) - 0.12);
  float r = length(rv);
  if (front && r < 0.075){
    vec3 n = normalize(vec3(rv / 0.075 * 0.9, 0.55));
    float spec = pow(max(0.0, dot(reflect(vec3(0, 0, -1), n), normalize(vec3(0.2, -0.6, 0.8)))), 24.0);
    float spec2 = pow(max(0.0, dot(reflect(vec3(0, 0, -1), n), normalize(vec3(-0.6, 0.4, 0.7)))), 18.0);
    col = uCopper * (0.02 + 0.08 * n.z) * (amb * 12.0 + L * spill) + L * spec * 0.4 * (0.2 + spill) + vec3(0.5, 0.6, 0.9) * spec2 * 0.03 * uAmb;
    col *= smoothstep(0.075, 0.06, r) * 0.9 + 0.1;
  }
  gl_FragColor = vec4(col, 1.0);
}`;
