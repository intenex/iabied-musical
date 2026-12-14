import * as THREE from 'three';
import { NOISE, SDF } from '../../../glsl/common.glsl.ts';
import { GLASS, SIGMA_FREE, SLOWMO, TABLE_Y, lowestPoint, poseAt, type FallMotion } from './ch-fall-physics.ts';
import { NDROP, NPARCEL, NSPLAT, spillAt } from './ch-fall-water.ts';

export { GLASS, TABLE_Y };

/**
 * THE FALLING GLASS (chorus sub-shot "Don't have to see it coming to see the fall"). One raymarched scene on a
 * full-screen quad, so refraction sees the whole room:
 *
 *  - a cut-crystal tumbler (tapered, thick base, fluted lower half) and the water still in it;
 *  - the spill: one smooth stream through the parcels of water that left the mouth (ch-fall-water.ts), a sheet at
 *    the lip that pulls into a round stream and beads; droplets; splats on the floor. Clear water: it only bends,
 *    reflects and tints the light (no glow);
 *  - once ch3's glass lands, its pieces, the splash and the chips (ch-fall-shatter.ts); before that the whole glass
 *    is piece WHOLE (the same code draws all three choruses);
 *  - light paths through air / glass / water with Snell refraction, Fresnel reflection, total internal reflection
 *    and Beer absorption;
 *  - an analytic room: a dark engraved-lacquer table whose edge the glass sits on, a polished plank floor that
 *    mirrors the glass as it comes down, one warm lamp (a spot) with a volumetric beam, the glass's soft shadow and
 *    a caustic focused through the water.
 *
 * Everything is posed from one clock, σ (ch-fall-physics.ts): glassState(t, motion). Units: 1 = 10 cm. The table
 * top is at y = 7.5 (75 cm), its edge at x = 0 (table toward -x). Writes gl_FragDepth, so the lens, motion blur and
 * meshes (dust) compose with it.
 */

/** the spill's nodes (its parcels and the lip), the droplets the spill throws */
export const NSP = NPARCEL + 1;
export const ND = NDROP;
/** the floating water's meniscus: how concave its surface gets in free fall (1/units), and how fast (real s) */
const FLOAT_CURVE = 0.6;
const FLOAT_CURVE_TAU = 0.18;
/** the soft glow around the lamp that glossy surfaces reflect (the lamp's shade and the ceiling it lights) */
const SHEEN = 0.22;
/** the lamp's opening as mirrored in glossy surfaces (units): large enough that water's curved surfaces catch it */
const BULB = 0.45;

export interface GlassState {
  /** real seconds since it lands (ch-fall-physics.ts), and the ambient clock (σ at the shot's base slow motion, in film seconds) */
  sigma: number;
  clock: number;
  /** local -> world */
  pos: THREE.Vector3;
  q: THREE.Quaternion;
  /** the water's surface in the glass's frame (n . p < d is water) and its concave bend */
  wn: THREE.Vector3;
  wd: number;
  curve: number;
  /** the spill (glass frame): node centre + round radius; section (half-width, half-thickness, ripple, wavelength); width axis + distance along it */
  sp: THREE.Vector4[];
  spS: THREE.Vector4[];
  spA: THREE.Vector4[];
  /** droplets (world xyz, radius) and splats on the floor (x, z, radius, film) */
  drops: THREE.Vector4[];
  splats: THREE.Vector4[];
  /** world point of the glass's lowest point */
  low: THREE.Vector3;
  /** world centre of the glass (for cameras and the HUD) */
  centre: THREE.Vector3;
  /** a sphere around the glass and its spill (world) */
  bound: THREE.Vector4;
}

const glassMemo = new Map<string, GlassState>();
/** a copy whose vectors the caller may change (the memo's own are never handed out) */
const fresh = (s: GlassState): GlassState => ({ ...s, pos: s.pos.clone(), q: s.q.clone(), wn: s.wn.clone(), low: s.low.clone(), centre: s.centre.clone(), bound: s.bound.clone() });
/** the glass and its water at σ (variant: the chorus, for its twist and drift) */
export function glassStateAt(sigma: number, variant: number): GlassState {
  const key = `${variant}:${sigma.toFixed(9)}`;
  const hit = glassMemo.get(key);
  if (hit) return fresh(hit);
  const pose = poseAt(sigma, variant);
  const spill = spillAt(sigma, variant, pose);
  const qi = pose.q.clone().invert();
  const toL = (w: THREE.Vector3) => w.clone().sub(pose.pos).applyQuaternion(qi);
  const sp: THREE.Vector4[] = [];
  const spS: THREE.Vector4[] = [];
  const spA: THREE.Vector4[] = [];
  const centre = new THREE.Vector3(0, GLASS.h * 0.5, 0).applyQuaternion(pose.q).add(pose.pos);
  let R = 0.75;
  for (const n of spill.nodes) {
    const c = toL(n.c);
    const ax = n.axis.clone().applyQuaternion(qi);
    sp.push(new THREE.Vector4(c.x, c.y, c.z, n.a));
    spS.push(new THREE.Vector4(n.hw, n.ht, n.eps, n.lambda));
    spA.push(new THREE.Vector4(ax.x, ax.y, ax.z, n.arc));
    if (n.a > 0) R = Math.max(R, n.c.distanceTo(centre) + n.hw * (1 + Math.min(1, n.eps)) * 1.9 + 0.03);
  }
  const free = Math.max(0, sigma - SIGMA_FREE);
  const st: GlassState = {
    sigma,
    clock: sigma * SLOWMO,
    pos: pose.pos,
    q: pose.q,
    wn: spill.n,
    wd: spill.d,
    curve: FLOAT_CURVE * (1 - Math.exp(-free / FLOAT_CURVE_TAU)),
    sp,
    spS,
    spA,
    drops: spill.drops,
    splats: spill.splats,
    low: lowestPoint(pose),
    centre,
    bound: new THREE.Vector4(centre.x, centre.y, centre.z, R),
  };
  if (glassMemo.size > 4000) glassMemo.clear();
  glassMemo.set(key, st);
  return fresh(st);
}

/** the glass and its water at film time t, on one chorus's clock */
export function glassState(t: number, M: FallMotion): GlassState {
  return glassStateAt(M.sigma(t), M.variant);
}

const FRAG = /* glsl */ `
precision highp float;
uniform vec3 uCamPos; uniform mat4 uInvPV; uniform mat4 uPV;
uniform mat4 uW2L; uniform mat3 uL2Wn;
uniform vec4 uWater;      // the water's surface in the glass (glass frame): n . p <= w is water
uniform float uCurve;     // its concave bend once it floats (the walls pull its edge up)
uniform vec4 uSp[NSP];    // the spill's nodes (glass frame): centre, round radius (0 = a break in the stream)
uniform vec4 uSpS[NSP];   // its section there: half-width, half-thickness, ripple (share of the radius), ripple wavelength
uniform vec4 uSpA[NSP];   // the sheet's width axis (glass frame), distance along the stream
uniform vec4 uSpBound;    // a sphere around the spill (glass frame; radius 0 = no spill)
uniform vec4 uSplat[NSPLAT]; // the spill's splats on the floor (world): x, z, radius, film thickness
uniform vec4 uSplatB;     // a circle around them: x, z, radius, height
uniform vec4 uDrop[NDROPS];
uniform vec4 uBound;      // a sphere (world) around the glass and its spill
uniform vec3 uLamp; uniform vec3 uLampDir; uniform vec2 uCone; uniform vec3 uLampCol;
uniform float uTime, uSeed, uBeam, uFloorRefl, uExpo;
uniform vec2 uStrips; // azimuths (radians) of the two hidden strip lights behind the glass
uniform vec4 uBack;   // backdrop pool on the far wall: centre x, centre y, half-width, intensity
uniform float uEdge;  // glow of light trapped in the thick glass edges
// the glass as pieces (ch-fall-shatter.ts): each piece is the tumbler's own shape cut by its fracture planes; until
// ch3's glass lands there is one piece, the whole glass (WHOLE)
uniform sampler2D uShTex; // row i: col 0 = the piece's centroid (glass frame), cols 1..KP = its planes (n, w); w > 9 = no more
uniform vec4 uShQ[NS];    // each piece's rotation (its glass frame -> world)
uniform vec4 uShP[NS];    // each piece's centroid (world) and the radius that bounds it (0 = not drawn)
// the splash: centre x, z, sheet radius, crown height | the way the mouth faced (x, z), stretch, sheet thickness |
// the crown's lean, its fingers' phase, the time since the landing
uniform vec4 uSpl; uniform vec4 uSpl2; uniform vec4 uSpl3;
// the chips: NCHIP flat triangles, three world points each (all zero = not drawn)
uniform vec4 uChip[NCHIP*3];
// 1 while the glass is still whole (it casts its own shadow and caustic)
uniform float uWhole;
varying vec2 vUv;
${NOISE}
${SDF}

const float RB = ${GLASS.rb.toFixed(4)};
const float RT = ${GLASS.rt.toFixed(4)};
const float HG = ${GLASS.h.toFixed(4)};
const float WALL = ${GLASS.wall.toFixed(4)};
const float BASE = ${GLASS.base.toFixed(4)};
const float TY = ${TABLE_Y.toFixed(3)};
const float BZ = -9.0;
const vec3 BONE = vec3(0.93, 0.89, 0.82);
// the Cherenkov rim: a cool soft source behind and to the right
const vec3 RIMD = normalize(vec3(0.75, 0.32, -1.0));
const vec3 RIMC = vec3(0.32, 0.55, 1.0);
// the soft glow around the lamp seen in reflections (its shade and the ceiling it lights)
const float SHEEN = ${SHEEN.toFixed(3)};
// the lamp's opening as glossy surfaces mirror it (units, at its distance; the energy is kept as it grows)
const float BULB = ${BULB.toFixed(3)};

float gSec = 0.0; // 1 once a ray has been bent or bounced: only those see the hidden strips

// dark-field lighting: two tall soft strips behind the subject, hidden from the camera
vec3 strips(vec3 rd){
  float az = atan(rd.x, rd.z);
  float el = rd.y;
  vec3 c = vec3(0.0);
  for(int i=0;i<2;i++){
    float a0 = i == 0 ? uStrips.x : uStrips.y;
    float da = abs(mod(az - a0 + 3.14159, 6.28318) - 3.14159);
    float core = exp(-pow(da/0.05, 2.0)) * 2.2 + exp(-da/0.22) * 0.12;
    float v = smoothstep(-0.55, -0.1, el) * (1.0 - smoothstep(0.55, 0.9, el));
    c += (i == 0 ? vec3(1.0, 0.9, 0.78) : vec3(0.55, 0.72, 1.0)) * core * v;
  }
  return c;
}

vec3 toL(vec3 p){ return (uW2L * vec4(p, 1.0)).xyz; }
vec3 dirL(vec3 d){ return mat3(uW2L) * d; }


// ---- the tumbler (local space: base centre at the origin, y up)
float glassOuterR(vec3 p){
  float y = clamp(p.y / HG, 0.0, 1.0);
  float R = mix(RB, RT, y);
  // cut lower half: 12 flat facets (each catches the light at its own angle), round above
  float a = atan(p.z, p.x);
  const float N = 12.0;
  float seg = 6.28318 / N;
  float am = mod(a + seg*0.5, seg) - seg*0.5;
  float Rf = R * cos(seg*0.5) / cos(am);
  float cut = 1.0 - smoothstep(0.44, 0.5, y);
  return mix(R, min(R, Rf + 0.003), cut);
}
float sdGlass(vec3 p){
  float r = length(p.xz);
  float side = r - glassOuterR(p);
  float cap = max(-p.y, p.y - HG);
  vec2 q = vec2(side, cap);
  float outer = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.004;
  float yy = clamp(p.y / HG, 0.0, 1.0);
  float Rin = mix(RB, RT, yy) - WALL;
  vec2 qi = vec2(r - Rin + 0.03, BASE + 0.03 - p.y);
  float inner = length(max(qi, 0.0)) + min(max(qi.x, qi.y), 0.0) - 0.03;
  return max(outer, -inner);
}

// ---- the spill: one smooth stream through its nodes. Each segment's section is a lens with rounded rims (a sheet,
// convex everywhere as surface tension makes it, as wide as the lip it left, that pulls in to a round stream), with a
// ripple along it (Plateau-Rayleigh) that pinches it into beads: past pinch-off it is drawn as round beads, one per
// wavelength, 1.89 x its radius. Every piece is a true distance (so the march never steps through a thin sheet).
/** a lens (two circles' overlap) of half-width w (along y) and half-thickness t (along x), its rims rounded */
float sdLens(vec2 p, float w, float t){
  float rr = min(0.55*t, w);
  float W = max(w - rr, 1e-5), T = max(t - rr, 1e-5);
  if(W <= T*1.0005) return length(p) - t;
  float r = (W*W + T*T)/(2.0*T), d = r - T;
  p = abs(p);
  return (((p.y - W)*d > p.x*W) ? length(p - vec2(0.0, W)) : length(p + vec2(d, 0.0)) - r) - rr;
}
float sdSpill(vec3 p){
  if(uSpBound.w <= 0.0) return 1e9;
  float db = length(p - uSpBound.xyz) - uSpBound.w;
  if(db > 0.04) return db;
  float d = 1e9;
  for(int i = 0; i < NSP - 1; i++){
    vec4 A = uSp[i]; vec4 B = uSp[i+1];
    if(A.w <= 0.0 || B.w <= 0.0) continue;
    vec4 SA = uSpS[i]; vec4 SB = uSpS[i+1];
    vec3 ba = B.xyz - A.xyz; float L2 = max(dot(ba, ba), 1e-10); float L = sqrt(L2);
    float reach = max(SA.x, SB.x)*2.2 + 0.004;
    if(length(p - 0.5*(A.xyz + B.xyz)) - 0.5*L - reach > d) continue;
    vec3 pa = p - A.xyz;
    float hRaw = dot(pa, ba)/L2;
    float h = clamp(hRaw, 0.0, 1.0);
    vec3 dir = ba/L;
    vec3 dv = pa - ba*h;
    // the sheet's width axis (the lip each parcel left), square to the stream here
    vec4 XA = uSpA[i]; vec4 XB = uSpA[i+1];
    vec3 W = mix(XA.xyz, XB.xyz, h); W -= dir*dot(W, dir); float wl = length(W); W = wl > 1e-5 ? W/wl : vec3(0.0);
    float hw = mix(SA.x, SB.x, h), ht = mix(SA.y, SB.y, h), eps = mix(SA.z, SB.z, h), lam = max(mix(SA.w, SB.w, h), 1e-3);
    float arc = mix(XA.w, XB.w, h);
    float e1 = min(eps, 1.0);
    float rip = 1.0 + e1*cos(6.28318*arc/lam);
    float u = dot(dv, W);
    // (across the width: along W; across the thickness and past the segment's ends: the rest, so its ends are round)
    float dc = sdLens(vec2(length(dv - W*u), u), hw*rip, ht*rip) / (1.0 + 0.7*e1);
    if(eps > 0.9){
      // the beads: the nearest bead centre along the stream
      float arcB = floor(arc/lam + 0.5)*lam;
      float hb = hRaw + (arcB - arc)/L;
      float dB = 1e9;
      if(hb >= -0.02 && hb <= 1.02) dB = length(pa - ba*clamp(hb, 0.0, 1.0)) - 1.89*ht;
      dc = mix(dc, dB, smoothstep(0.9, 1.25, eps));
    }
    d = smin(d, dc, 0.4*min(SA.y, SB.y) + 0.002);
  }
  return d;
}
/** the bright line where the water meets the inner wall */
float meniscus(vec3 pL){
  float r = length(pL.xz);
  float yy = clamp(pL.y / HG, 0.0, 1.0);
  float Rin = mix(RB, RT, yy) - WALL;
  float pl = dot(pL, uWater.xyz) - uWater.w;
  return exp(-max(0.0, Rin - r) / 0.01) * exp(-abs(pl) / 0.007) * step(pL.y, HG);
}

float sdWaterIn(vec3 p){
  float r = length(p.xz);
  float yy = clamp(p.y / HG, 0.0, 1.0);
  float Rin = mix(RB, RT, yy) - WALL - 0.003;
  vec2 qi = vec2(r - Rin + 0.03, BASE + 0.033 - p.y);
  float cav = length(max(qi, 0.0)) + min(max(qi.x, qi.y), 0.0) - 0.03;
  float pl = dot(p, uWater.xyz) - uWater.w;
  // floating, the walls pull its edge up: a gently concave surface (volume kept: the mean of r^2 over the disc is
  // R^2/2); divided by the bend's steepest slope so it stays a true distance bound
  pl = (pl - uCurve*(r*r - 0.5*Rin*Rin)) / (1.0 + 2.0*uCurve*RT);
  // a meniscus-soft surface with slow ripples
  pl += 0.003 * (vnoise(p*9.0 + vec3(0.0, uTime*0.6, 0.0)) - 0.5);
  // the water still in the glass ends at the rim (what is past it is the spill), its edge there rounded
  return smax(max(cav, pl), p.y - HG - 0.004, 0.012);
}
float sdWater(vec3 p){ return smin(sdWaterIn(p), sdSpill(p), 0.02); }

float mapL(vec3 p){ return min(sdGlass(p), sdWater(p)); }

vec3 nrmGlass(vec3 p){ vec2 e = vec2(0.0012, 0.0); return normalize(vec3(sdGlass(p+e.xyy)-sdGlass(p-e.xyy), sdGlass(p+e.yxy)-sdGlass(p-e.yxy), sdGlass(p+e.yyx)-sdGlass(p-e.yyx))); }
vec3 nrmWater(vec3 p){ vec2 e = vec2(0.0015, 0.0); return normalize(vec3(sdWater(p+e.xyy)-sdWater(p-e.xyy), sdWater(p+e.yxy)-sdWater(p-e.yxy), sdWater(p+e.yyx)-sdWater(p-e.yyx))); }

bool boundHit(vec3 ro, vec3 rd, out float t0, out float t1){
  vec3 oc = ro - uBound.xyz; float b = dot(oc, rd); float c = dot(oc, oc) - uBound.w*uBound.w;
  float h = b*b - c; if(h < 0.0) return false;
  h = sqrt(h); t0 = max(0.0, -b - h); t1 = -b + h; return t1 > 0.0;
}

// ---- the broken glass ----------------------------------------------------
int gShard = -1; // the piece a ray is inside
vec3 shL(int i, vec3 pw){ vec4 q = uShQ[i]; return texelFetch(uShTex, ivec2(0, i), 0).xyz + qrot(vec4(-q.xyz, q.w), pw - uShP[i].xyz); }
vec3 shDirL(int i, vec3 dw){ vec4 q = uShQ[i]; return qrot(vec4(-q.xyz, q.w), dw); }
float shCell(int i, vec3 p){
  float d = -1e9;
  for(int k = 1; k <= KP; k++){
    vec4 pl = texelFetch(uShTex, ivec2(k, i), 0);
    if(pl.w > 9.0) break;
    d = max(d, dot(pl.xyz, p) - pl.w);
  }
  // a fracture face isn't quite flat: a faint conchoidal ripple
  return d + 0.0012*(vnoise(p*70.0) - 0.5);
}
float sdShard(int i, vec3 p){ return max(sdGlass(p), shCell(i, p)); }
vec3 nrmShardW(int i, vec3 p){
  vec2 e = vec2(0.0012, 0.0);
  vec3 nl = normalize(vec3(sdShard(i, p+e.xyy) - sdShard(i, p-e.xyy), sdShard(i, p+e.yxy) - sdShard(i, p-e.yxy), sdShard(i, p+e.yyx) - sdShard(i, p-e.yyx)));
  return qrot(uShQ[i], nl);
}
/** the nearest piece along a ray (world): its distance (-1 if none), and which piece */
float traceShards(vec3 ro, vec3 rd, float tMax, out int id){
  id = -1; float best = tMax;
  for(int i = 0; i < NS; i++){
    vec4 P = uShP[i];
    if(P.w <= 0.0) continue;
    vec3 oc = ro - P.xyz; float b = dot(oc, rd); float c = dot(oc, oc) - P.w*P.w; float h = b*b - c;
    if(h < 0.0) continue;
    h = sqrt(h);
    float t0 = max(0.0, -b - h), t1 = min(-b + h, best);
    if(t0 >= t1) continue;
    vec3 o = shL(i, ro); vec3 d = shDirL(i, rd);
    float t = t0;
    for(int s = 0; s < 64; s++){
      float dd = sdShard(i, o + d*t);
      if(dd < 0.0005){ best = t; id = i; break; }
      t += max(dd*0.9, 0.0007);
      if(t > t1) break;
    }
  }
  return id >= 0 ? best : -1.0;
}
/** the piece a point is inside, or -1 */
int shardAt(vec3 pw){
  for(int i = 0; i < NS; i++){
    vec4 P = uShP[i];
    if(P.w <= 0.0 || length(pw - P.xyz) > P.w) continue;
    if(sdShard(i, shL(i, pw)) < 0.0) return i;
  }
  return -1;
}

// ---- the water on the floor (world): the splash's thin sheet with a crown of fingers at its edge, and the splats ----
float sdSplash(vec3 p){
  float dd = 1e9;
  if(uSpl.z > 0.0){
    vec2 d = p.xz - uSpl.xy;
    float r = length(d);
    float ang = atan(d.y, d.x);
    // longer the way the mouth faced, and an uneven edge
    float st = 1.0 + uSpl2.z * max(0.0, dot(d, uSpl2.xy)) / max(r, 1e-4);
    float R = uSpl.z * st * (1.0 + 0.14*(vnoise(vec3(ang*3.0, 5.1, uSpl3.y)) - 0.5));
    // the crown's lip breaks into fingers, each a little different (a bead leaves each tip: ch-fall-shatter.ts splashAt)
    float f = 0.5 + 0.5*sin(ang*SCALLOPS + uSpl3.y);
    float lip = 0.45 + 0.55*f*f*f + 0.2*(vnoise(vec3(ang*7.0, 1.7, uSpl3.y)) - 0.5);
    float H = uSpl.w * lip;
    // the sheet: thin, a little thicker toward the crown; smooth, with fine streaks running out from the strike
    float streak = vnoise(vec3(ang*16.0, r*2.5, 1.3)) - 0.5;
    float film = uSpl2.w * (0.62 + 0.38*smoothstep(0.0, R, r)) * (1.0 + 0.35*streak) + 0.0008*sin(r*42.0 - uSpl3.z*18.0);
    float dFilm = max(p.y - film, r - R);
    // the crown: a thin wall rising from the sheet's edge, leaning out, thinning to its lip
    vec2 q = vec2(r, p.y);
    vec2 A = vec2(R - 0.012, 0.0), B = vec2(R + uSpl3.x*H, H);
    vec2 ba = B - A; float hh = clamp(dot(q - A, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
    float thick = mix(0.014, 0.004, hh) * smoothstep(0.0, 0.03, uSpl.w);
    float dCrown = length(q - A - ba*hh) - thick;
    dd = smin(dFilm, dCrown, 0.02);
  }
  if(uSplatB.z > 0.0 && p.y < uSplatB.w + 0.02 && length(p.xz - uSplatB.xy) < uSplatB.z + 0.04){
    // the splats: thin films, a little thicker at the rim they spread with, their edges uneven
    for(int i = 0; i < NSPLAT; i++){
      vec4 S = uSplat[i];
      if(S.z <= 0.0) continue;
      vec2 d = p.xz - S.xy; float r = length(d);
      if(r > S.z*1.25 + 0.02) continue;
      float ang = atan(d.y, d.x);
      float R = S.z*(1.0 + 0.24*(vnoise(vec3(ang*2.6, float(i)*3.17, 0.5)) - 0.5));
      float u = clamp(r/max(R, 1e-4), 0.0, 1.0);
      float film = S.w*(0.75 + 0.8*smoothstep(0.55, 0.96, u));
      dd = smin(dd, max(p.y - film, r - R), 0.008);
    }
  }
  return dd;
}
/** the water: what's in and around the glass (stopped by the floor), the splash and the splats */
float sdWaterW(vec3 p){
  float d = max(sdWater(toL(p)), -p.y);
  return smin(d, sdSplash(p), 0.03);
}
vec3 nrmWaterW(vec3 p){ vec2 e = vec2(0.0015, 0.0); return normalize(vec3(sdWaterW(p+e.xyy)-sdWaterW(p-e.xyy), sdWaterW(p+e.yxy)-sdWaterW(p-e.yxy), sdWaterW(p+e.yyx)-sdWaterW(p-e.yyx))); }
bool splashIv(vec3 ro, vec3 rd, out float t0, out float t1){
  if(uSpl.z <= 0.0 && uSplatB.z <= 0.0) return false;
  // one cylinder holding both the splash and the splats
  vec2 cc = uSpl.z > 0.0 ? uSpl.xy : uSplatB.xy;
  float sr = uSpl.z > 0.0 ? uSpl.z*(1.0 + uSpl2.z)*1.08 + uSpl3.x*uSpl.w + 0.06 : 0.0;
  if(uSplatB.z > 0.0) sr = max(sr, length(uSplatB.xy - cc) + uSplatB.z + 0.04);
  vec2 o = ro.xz - cc; vec2 d = rd.xz;
  float A = dot(d, d), B = dot(o, d), C = dot(o, o) - sr*sr;
  float h = B*B - A*C;
  if(h < 0.0 || A < 1e-8) return false;
  h = sqrt(h); t0 = (-B - h)/A; t1 = (-B + h)/A;
  float yTop = max(uSpl.z > 0.0 ? uSpl.w*1.25 + uSpl2.w : 0.0, uSplatB.w) + 0.02;
  if(abs(rd.y) > 1e-6){ float ta = (-0.01 - ro.y)/rd.y, tb = (yTop - ro.y)/rd.y; t0 = max(t0, min(ta, tb)); t1 = min(t1, max(ta, tb)); }
  else if(ro.y > yTop || ro.y < -0.01) return false;
  t0 = max(t0, 0.0);
  return t1 > t0;
}
float traceWaterW(vec3 ro, vec3 rd, float tMax){
  float a = 1e9, b = -1e9, t0, t1;
  if(boundHit(ro, rd, t0, t1)){ a = min(a, t0); b = max(b, t1); }
  if(splashIv(ro, rd, t0, t1)){ a = min(a, t0); b = max(b, t1); }
  b = min(b, tMax);
  if(a >= b) return -1.0;
  float t = a;
  for(int s = 0; s < 140; s++){
    float d = sdWaterW(ro + rd*t);
    if(d < 0.0005) return t;
    t += max(d*0.8, 0.0007);
    if(t > b) break;
  }
  return -1.0;
}
/** the nearest chip along a ray (Moller-Trumbore): its distance (-1 if none), which, and its normal */
float traceChips(vec3 ro, vec3 rd, float tMax, out vec3 nrm){
  float best = tMax; nrm = vec3(0.0, 1.0, 0.0); bool hit = false;
  for(int i = 0; i < NCHIP; i++){
    vec3 a = uChip[i*3].xyz, b = uChip[i*3+1].xyz, c = uChip[i*3+2].xyz;
    vec3 e1 = b - a, e2 = c - a;
    if(dot(e1, e1) < 1e-10) continue;
    vec3 pv = cross(rd, e2); float det = dot(e1, pv);
    if(abs(det) < 1e-9) continue;
    float id = 1.0/det; vec3 tv = ro - a;
    float u = dot(tv, pv)*id; if(u < 0.0 || u > 1.0) continue;
    vec3 qv = cross(tv, e1); float v = dot(rd, qv)*id; if(v < 0.0 || u + v > 1.0) continue;
    float t = dot(e2, qv)*id;
    if(t > 0.0005 && t < best){ best = t; nrm = normalize(cross(e1, e2)); hit = true; }
  }
  return hit ? best : -1.0;
}
/** the pieces' shadows toward the lamp: clear glass, so faint, with brighter edges where it focuses */
vec2 shardShadow(vec3 p){
  vec3 rd = normalize(uLamp - p);
  float sh = 1.0;
  for(int i = 0; i < NS; i++){
    vec4 P = uShP[i];
    if(P.w <= 0.0) continue;
    vec3 oc = p - P.xyz; float b = dot(oc, rd); float c = dot(oc, oc) - P.w*P.w; float h = b*b - c;
    if(h < 0.0) continue;
    h = sqrt(h);
    float t0 = max(0.0, -b - h), t1 = -b + h;
    if(t1 <= 0.0) continue;
    vec3 o = shL(i, p); vec3 d = shDirL(i, rd);
    float t = t0; float mn = 1e9;
    for(int s = 0; s < 20; s++){
      float dd = sdShard(i, o + d*t);
      mn = min(mn, dd);
      if(dd < 0.001) break;
      t += max(dd, 0.004);
      if(t > t1) break;
    }
    sh *= mix(0.62, 1.0, smoothstep(0.0, 0.012, mn));
  }
  return vec2(sh, 0.0);
}

// ---- the room ------------------------------------------------------------
float lampCone(vec3 p){ vec3 l = normalize(p - uLamp); return smoothstep(uCone.y, uCone.x, dot(l, uLampDir)); }

/** glass shadow toward the lamp: transmittance and a focused caustic */
vec2 glassShadow(vec3 p){
  if(uWhole < 0.5) return shardShadow(p);
  vec3 rd = normalize(uLamp - p);
  float t0, t1;
  if(!boundHit(p, rd, t0, t1)) return vec2(1.0, 0.0);
  vec3 ro = toL(p); vec3 dl = dirL(rd);
  float t = t0; float hit = 0.0; float minD = 1e9;
  for(int i=0;i<28;i++){
    float d = mapL(ro + dl*t);
    minD = min(minD, d);
    if(d < 0.002){ hit = 1.0; break; }
    t += max(d, 0.01);
    if(t > t1) break;
  }
  if(hit < 0.5) return vec2(1.0 - 0.0*smoothstep(0.05, 0.0, minD), 0.0);
  // caustic: where the shadow ray crosses the water column near the glass axis, light is focused
  vec3 ph = ro + dl*t;
  vec3 ax = vec3(0.0, 1.0, 0.0);
  vec3 w = ro - ax*dot(ro, ax);
  vec3 dd = dl - ax*dot(dl, ax);
  float tc = -dot(w, dd) / max(1e-5, dot(dd, dd));
  vec3 cp = ro + dl*tc;
  float q = length(cp.xz) / RT;
  float inWater = step(sdWaterIn(cp), 0.02);
  float rip = 0.5 + 0.9*fbm3(vec3(cp.xz*18.0, uTime*1.2 + cp.y*6.0));
  float hy = (cp.y - (BASE + 0.25)) / 0.18;
  float caus = (exp(-pow(q/0.2, 2.0) - hy*hy) * 4.0 * inWater + exp(-pow((q - 0.9)/0.07, 2.0)) * 0.8) * rip;
  return vec2(0.5, caus);
}

vec3 lampLight(vec3 p, vec3 n, bool shadow){
  vec3 lv = uLamp - p; float d2 = dot(lv, lv); vec3 l = lv / sqrt(d2);
  float cone = lampCone(p);
  float dif = max(dot(n, l), 0.0);
  vec2 sh = shadow ? glassShadow(p) : vec2(1.0, 0.0);
  return uLampCol * cone * (dif * sh.x + sh.y * dif) / d2 * 240.0 + RIMC * max(dot(n, RIMD), 0.0) * 0.06;
}

/** the room seen along a ray (no glass): returns colour, writes the hit distance */
vec3 room(vec3 ro, vec3 rd, out float tHit, bool shadows, out vec3 hitP, out int hitK){
  tHit = 1e9; hitK = 0; hitP = ro + rd*200.0;
  vec3 col = vec3(0.0015, 0.0016, 0.002);
  // table top (y = TY, x < 0) and its edge face (x = 0, TY-0.4 < y < TY)
  float tt = (TY - ro.y) / rd.y;
  if(tt > 0.0){ vec3 p = ro + rd*tt; if(p.x < 0.0 && abs(p.z) < 9.0 && p.x > -14.0 && tt < tHit){ tHit = tt; hitK = 1; } }
  float te = (0.0 - ro.x) / rd.x;
  if(te > 0.0){ vec3 p = ro + rd*te; if(p.y < TY && p.y > TY - 0.42 && abs(p.z) < 9.0 && te < tHit){ tHit = te; hitK = 2; } }
  float tb = (TY - 0.42 - ro.y) / rd.y;
  if(tb > 0.0){ vec3 p = ro + rd*tb; if(p.x < 0.0 && abs(p.z) < 9.0 && p.x > -14.0 && tb < tHit){ tHit = tb; hitK = 4; } }
  float tf = -ro.y / rd.y;
  if(tf > 0.0 && tf < tHit){ tHit = tf; hitK = 3; }
  // the far wall: a soft pool of light behind the subject (something for the glass to refract)
  float tw = (BZ - ro.z) / rd.z;
  if(hitK == 0 && tw > 0.0){
    vec3 p = ro + rd*tw;
    vec2 q = (p.xy - uBack.xy) / vec2(uBack.z, uBack.z*1.5);
    float pool = exp(-dot(q, q));
    vec3 tint = mix(vec3(0.42, 0.58, 1.0), vec3(1.0, 0.95, 0.88), smoothstep(0.15, 0.85, pool));
    col += tint * (pool * uBack.w + 0.004);
    // a faint vertical weave in the backdrop cloth
    col *= 0.94 + 0.06*vnoise(vec3(p.x*6.0, p.y*0.4, 0.0));
    if(gSec > 0.5) col += strips(rd);
    tHit = tw; hitP = p; hitK = 5;
    return col;
  }
  if(hitK == 0){
    if(gSec > 0.5) col += strips(rd);
    return col;
  }
  vec3 p = ro + rd*tHit; hitP = p;
  vec3 V = -rd;
  if(hitK == 1){
    // dark lacquered top, fine engraved grain catching the lamp
    vec3 n = vec3(0.0, 1.0, 0.0);
    vec3 L = lampLight(p, n, shadows);
    float lit = clamp(length(L) * 0.6, 0.0, 1.0);
    float g = p.z*22.0 + 3.0*fbm3(vec3(p.x*0.25, 0.0, p.z*1.2)) + 0.5*vnoise(vec3(p.x*2.0, 0.0, p.z*14.0));
    float w = mix(0.03, 0.22, lit);
    float aa = fwidth(g);
    float ln = (1.0 - smoothstep(w*0.5 - aa, w*0.5 + aa, abs(fract(g) - 0.5))) * mix(1.0, 0.3, smoothstep(0.3, 0.8, aa));
    col = vec3(0.02, 0.016, 0.013) * (L*0.7 + 0.01) * (0.9 + 0.2*fbm3(vec3(p.x*0.6, 0.0, p.z*3.0))) + BONE * ln * (L * 0.009);
    // glossy: the lamp's hot spot in the lacquer
    vec3 h = normalize(normalize(uLamp - p) + V);
    col += uLampCol * pow(max(dot(n, h), 0.0), 260.0) * lampCone(p) * 2.5;
    float fr = 0.04 + 0.96*pow(max(1.0 - max(dot(n, V), 0.0), 0.0), 5.0);
    col += vec3(0.01, 0.011, 0.014) * fr;
    // the edge: a bright bevel line
    col += BONE * exp(-pow(p.x/0.012, 2.0)) * length(L) * 0.25;
  } else if(hitK == 2 || hitK == 4){
    vec3 n = hitK == 2 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, -1.0, 0.0);
    col = vec3(0.004, 0.0035, 0.003) * (lampLight(p, n, false) * 0.4 + 0.01);
  } else {
    // polished plank floor
    vec3 n = vec3(0.0, 1.0, 0.0);
    vec3 L = lampLight(p, n, shadows);
    float plank = abs(fract(p.z / 1.4 + 0.5) - 0.5);
    float seam = 1.0 - smoothstep(0.0, 0.006 + fwidth(p.z/1.4), plank);
    float g = p.z*9.0 + 1.6*fbm3(vec3(p.x*0.4, 0.0, p.z*1.5)) + floor(p.z/1.4)*3.7;
    float grain = 0.85 + 0.15*smoothstep(0.3, 0.7, abs(fract(g) - 0.5)*2.0) * (0.5 + 0.5*vnoise(vec3(p.x*0.8, 0.0, p.z*4.0)));
    vec3 alb = vec3(0.038, 0.027, 0.02) * grain * (1.0 - 0.6*seam);
    col = alb * (L + 0.004);
    float fr = 0.03 + 0.97*pow(max(1.0 - max(dot(n, V), 0.0), 0.0), 5.0);
    vec3 h = normalize(normalize(uLamp - p) + V);
    col += uLampCol * pow(max(dot(n, h), 0.0), 90.0) * lampCone(p) * 0.4 * fr * 6.0;
    // distance falloff into the dark
    col *= exp(-max(0.0, length(p.xz) - 6.0) * 0.12);
  }
  return col;
}

/** what a reflected ray sees: the room plus the lamp's bulb */
vec3 env(vec3 ro, vec3 rd){
  float th; vec3 hp; int hk;
  vec3 c = room(ro, rd, th, false, hp, hk);
  // the lamp: a hot bulb in a shade (seen in reflections)
  vec3 lv = uLamp - ro; float tl = dot(lv, rd);
  if(tl > 0.0 && tl < th){
    float dl = length(lv - rd*tl);
    c += uLampCol * (exp(-pow(dl/BULB, 2.0)) * 40.0*0.22*0.22/(BULB*BULB) + exp(-dl/0.9) * 0.6);
  }
  if(hk == 0){
    c += uLampCol * 0.02 * smoothstep(0.2, 0.9, rd.y);
    // the lamp's shade and the ceiling it lights glow around it: glossy water and crystal show this soft sheen
    // where they face it (the bulb itself is the sharp highlight above)
    c += uLampCol * SHEEN * pow(max(dot(rd, normalize(lv)), 0.0), 6.0);
  }
  return c;
}

float fres(float c, float f0){ return f0 + (1.0 - f0)*pow(1.0 - clamp(c, 0.0, 1.0), 5.0); }

// droplets: analytic spheres (world)
bool dropHit(vec3 ro, vec3 rd, out float tH, out int id){
  tH = 1e9; id = -1;
  for(int i=0;i<NDROPS;i++){
    vec4 s = uDrop[i];
    if(s.w <= 0.0) continue;
    vec3 oc = ro - s.xyz; float b = dot(oc, rd); float c = dot(oc, oc) - s.w*s.w;
    float h = b*b - c; if(h < 0.0) continue;
    float t = -b - sqrt(h);
    if(t > 0.001 && t < tH){ tH = t; id = i; }
  }
  return id >= 0;
}

void main(){
  vec2 ndc = vUv*2.0 - 1.0;
  vec4 wp = uInvPV * vec4(ndc, 1.0, 1.0); wp /= wp.w;
  vec3 ro = uCamPos; vec3 rd = normalize(wp.xyz - ro);
  vec3 col = vec3(0.0);
  vec3 thr = vec3(1.0);
  float firstT = -1.0;
  int med = 0; // 0 air, 1 glass, 2 water
  vec3 firstRoomP = vec3(0.0);
  for(int bnc=0; bnc<8; bnc++){
    if(med == 0){
      // nearest: a piece of glass, the water, a chip, a droplet, or the room
      float tr; vec3 rp; int rk;
      vec3 rc = room(ro, rd, tr, true, rp, rk);
      float td; int di;
      bool dh = dropHit(ro, rd, td, di);
      float tg = 1e9; int kind = 0;
      int sid;
      float tsh = traceShards(ro, rd, min(tr, td), sid);
      if(tsh > 0.0){ tg = tsh; kind = 1; }
      float twa = traceWaterW(ro, rd, min(min(tr, td), tg));
      if(twa > 0.0 && twa < tg){ tg = twa; kind = 2; }
      vec3 chN;
      float tch = traceChips(ro, rd, min(min(tr, td), tg), chN);
      if(tch > 0.0){
        // a chip: a thin flat sliver of glass. It mirrors the room (and flashes when it catches the lamp or the
        // hidden strips) and passes the rest straight on, a little greyed by its edges
        if(firstT < 0.0) firstT = tch;
        vec3 p = ro + rd*tch;
        vec3 n = dot(chN, rd) > 0.0 ? -chN : chN;
        float F = fres(dot(-rd, n), 0.045);
        F = F + (1.0 - F)*F; // both faces
        float gs = gSec; gSec = 1.0;
        vec3 rf = reflect(rd, n);
        col += thr * F * env(p, rf) * 1.4;
        gSec = gs;
        // a glint as it tumbles through the lamp's reflection (the lamp's lobe, broad for such a small mirror), and
        // its broken edges catching the light
        col += thr * uLampCol * lampCone(p) * (pow(max(dot(rf, normalize(uLamp - p)), 0.0), 40.0) * 2.4 + 0.05);
        col += thr * vec3(0.95, 0.97, 1.0) * uEdge * 0.25;
        thr *= (1.0 - F) * vec3(0.9, 0.93, 0.92);
        ro = p + rd*0.002;
        continue;
      }
      float tmin = min(tr, min(td, tg));
      if(firstT < 0.0) firstT = tmin < 1e8 ? tmin : -1.0;
      if(tmin == tr || tmin > 1e8){
        col += thr * rc;
        if(bnc == 0) firstRoomP = rp;
        // the lacquered top and the polished floor reflect the glass (a real mirror path)
        if((rk == 1 || rk == 3) && bnc < 5 && tmin < 1e8){
          vec3 n = vec3(0.0, 1.0, 0.0);
          float F = fres(dot(-rd, n), rk == 1 ? 0.04 : 0.035) * (rk == 1 ? 0.5 : 0.75);
          // a touch of roughness on the floor: perturb the mirror by the grain
          vec3 rr = reflect(rd, n);
          if(rk == 3) rr = normalize(rr + 0.012*vec3(vnoise(rp*9.0) - 0.5, 0.0, vnoise(rp*9.0 + 3.0) - 0.5));
          thr *= F;
          ro = rp + n*0.002; rd = rr;
          if(max(thr.r, max(thr.g, thr.b)) > 0.01) continue;
        }
        break;
      }
      if(tmin == td){
        // a droplet: reflect + refract through the sphere analytically
        vec4 s = uDrop[di];
        vec3 p = ro + rd*td; vec3 n = normalize(p - s.xyz);
        gSec = 1.0;
        float F = fres(dot(-rd, n), 0.02);
        vec3 rf = reflect(rd, n);
        col += thr * F * env(p, rf);
        // the lamp's glint (its lobe broad for such a small mirror: the drop sparkles as it catches the light)
        col += thr * uLampCol * lampCone(p) * pow(max(dot(rf, normalize(uLamp - p)), 0.0), 60.0) * 3.0;
        vec3 r1 = refract(rd, n, 1.0/1.33);
        vec3 p2 = p + r1 * (2.0*dot(s.xyz - p, r1));
        vec3 n2 = normalize(s.xyz - p2);
        vec3 r2 = refract(r1, n2, 1.33);
        if(dot(r2, r2) < 0.5) r2 = reflect(r1, n2);
        thr *= (1.0 - F) * vec3(0.93, 0.97, 0.99);
        ro = p2 + r2*0.002; rd = r2;
        continue;
      }
      // glass or water from the air
      vec3 p = ro + rd*tg;
      vec3 pL = toL(p);
      vec3 n;
      if(kind == 1){ gShard = sid; n = nrmShardW(sid, shL(sid, p)); }
      else n = nrmWaterW(p);
      float F = fres(dot(-rd, n), kind == 1 ? 0.045 : 0.025);
      float gs = gSec; gSec = 1.0;
      col += thr * F * env(p, reflect(rd, n));
      gSec = gs;
      if(kind == 2) col += thr * vec3(1.0, 0.97, 0.92) * meniscus(pL) * 1.0;
      vec3 rt = refract(rd, n, kind == 1 ? 1.0/1.52 : 1.0/1.333);
      thr *= (1.0 - F);
      ro = p - n*0.002; rd = rt; med = kind; gSec = 1.0;
    } else {
      // inside glass or water: march the medium's interior to its exit (a piece in its own frame; the water in the world)
      int si = max(gShard, 0);
      vec3 o = med == 1 ? shL(si, ro) : ro; vec3 dl = med == 1 ? shDirL(si, rd) : rd;
      float t = 0.002;
      bool wetFloor = false;
      for(int i=0;i<64;i++){
        vec3 q = o + dl*t;
        // water lying on the floor: the ray reaches the wood under it
        if(med == 2 && q.y <= 0.0 && dl.y < 0.0){ t = max(0.0, -o.y/dl.y); wetFloor = true; break; }
        float d = med == 1 ? -sdShard(si, q) : -sdWaterW(q);
        if(d < 0.0006) break;
        t += max(d * 0.85, 0.0012);
        if(t > 3.0) break;
      }
      if(wetFloor){
        // the floor seen through the film: lit as it is, darker and a touch richer where it is wet
        float tw; vec3 pw; int kw;
        vec3 fc = room(o + dl*t + vec3(0.0, 0.002, 0.0), dl, tw, true, pw, kw);
        col += thr * exp(-vec3(0.07, 0.02, 0.01) * t) * fc * vec3(0.62, 0.58, 0.55);
        break;
      }
      // light trapped in thick glass (edges, lip, base) glows: long paths inside the glass light up
      if(med == 1){
        float eg = smoothstep(0.11, 0.42, t);
        vec3 pm = o + dl*(t*0.5);
        float lipBase = smoothstep(HG - 0.05, HG, pm.y) + smoothstep(BASE + 0.02, 0.0, pm.y);
        col += thr * mix(vec3(0.95, 0.97, 1.0), vec3(1.0, 0.9, 0.75), 0.4) * eg * uEdge * (0.55 + 0.9*lipBase);
      }
      // Beer: glass faint green-grey, water faint blue
      thr *= med == 1 ? exp(-vec3(0.12, 0.05, 0.08) * t) : exp(-vec3(0.07, 0.02, 0.01) * t);
      vec3 p = ro + rd*t;
      vec3 n = med == 1 ? nrmShardW(si, o + dl*t) : nrmWaterW(p);
      vec3 pL = toL(p);
      // what's across the boundary: water against a piece, a piece against the water, or air
      int next = 0;
      if(med == 1 && sdWaterW(p + n*0.008) < 0.0) next = 2;
      if(med == 2){ int k = shardAt(p + n*0.008); if(k >= 0){ next = 1; gShard = k; } }
      if(med == 2 || next == 2) col += thr * vec3(1.0, 0.97, 0.92) * meniscus(pL) * 0.7;
      float n1 = med == 1 ? 1.52 : 1.333;
      float n2 = next == 0 ? 1.0 : next == 1 ? 1.52 : 1.333;
      vec3 rt = refract(rd, -n, n1/n2);
      if(dot(rt, rt) < 0.5){
        // total internal reflection: the sparkle of cut crystal
        rd = reflect(rd, -n); ro = p - n*0.002;
        continue;
      }
      float F = fres(dot(rd, n), 0.04);
      thr *= (1.0 - F);
      ro = p + n*(next == 0 ? 0.002 : 0.009); rd = rt; med = next;
    }
    if(bnc == 7) col += thr * env(ro, rd);
  }
  // ---- the lamp's beam in the air (camera segment to the first hit), with dust
  if(uBeam > 0.0){
    float tEnd = firstT > 0.0 ? min(firstT, 40.0) : 40.0;
    vec3 r0 = uCamPos; vec3 d0 = normalize(wp.xyz - uCamPos);
    float jit = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233)) + uSeed*7.13) * 43758.5453);
    vec3 acc = vec3(0.0);
    const int NB = 14;
    for(int i=0;i<NB;i++){
      float tt = tEnd * (float(i) + jit) / float(NB);
      vec3 x = r0 + d0*tt;
      vec3 lv = uLamp - x; float dd = dot(lv, lv);
      float cone = lampCone(x);
      if(cone <= 0.0) continue;
      float dens = 0.6 + 0.8*fbm3(x*0.6 + vec3(0.0, uTime*0.05, 0.0));
      float mu = dot(d0, normalize(-lv));
      float ph = (1.0 - 0.36) / pow(1.0 + 0.36 - 1.2*mu, 1.5);
      acc += uLampCol * cone * dens * ph / dd;
    }
    col += acc * (tEnd / float(NB)) * 0.09 * uBeam;
  }
  // the bulb itself, if in view
  {
    vec3 d0 = normalize(wp.xyz - uCamPos);
    vec3 lv = uLamp - uCamPos; float tl = dot(lv, d0);
    if(tl > 0.0 && (firstT < 0.0 || tl < firstT)){
      float dl = length(lv - d0*tl);
      col += uLampCol * (exp(-pow(dl/0.16, 2.0)) * 30.0 + exp(-dl/0.6) * 0.25);
    }
  }
  vec3 hp = firstT > 0.0 ? uCamPos + normalize(wp.xyz - uCamPos)*firstT : uCamPos + normalize(wp.xyz - uCamPos)*300.0;
  vec4 clip = uPV * vec4(hp, 1.0);
  gl_FragDepth = clamp((clip.z/clip.w)*0.5 + 0.5, 0.0, 0.99999);
  gl_FragColor = vec4(col * uExpo, 1.0);
}
`;

const VERT = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

/** the shader's sizes for the broken glass (ch-fall-shatter.ts gives them): pieces, planes per piece, splash droplets, crown scallops, chips */
export interface ShatterBuild {
  ns: number;
  kp: number;
  nsd: number;
  scallops: number;
  nchip: number;
  /** build the second program, FRAG_PLACE (ch-fall.ts PLACE_L): the same room with a dim fill on the table's edge, its underside and the floor */
  place?: boolean;
}

/**
 * FRAG with a dim fill light (uFill: the table's edge face, its underside, the floor, the table's top) added to the room, so the table
 * edge and the floor hold dimly in frame where the lamp doesn't reach (ch-fall.ts PLACE_L, sweep 10 round 11). A
 * separate program: frames that don't use it draw with FRAG itself, unchanged.
 */
const FRAG_PLACE = FRAG.replace('uniform float uTime, uSeed, uBeam, uFloorRefl, uExpo;', 'uniform float uTime, uSeed, uBeam, uFloorRefl, uExpo;\nuniform vec4 uFill;')
  .replace('col = vec3(0.004, 0.0035, 0.003) * (lampLight(p, n, false) * 0.4 + 0.01);', 'col = vec3(0.004, 0.0035, 0.003) * (lampLight(p, n, false) * 0.4 + 0.01 + (hitK == 2 ? uFill.x : uFill.y));')
  .replace('col = alb * (L + 0.004);', 'col = alb * (L + 0.004 + uFill.z);')
  .replace('col = vec3(0.02, 0.016, 0.013) * (L*0.7 + 0.01)', 'col = vec3(0.02, 0.016, 0.013) * (L*0.7 + 0.01 + uFill.w)');

export class FallScene {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  /** FRAG_PLACE's program (b.place), sharing mat's uniforms; usePlace() picks it per frame */
  readonly matPlace: THREE.ShaderMaterial | null = null;
  readonly b: ShatterBuild;
  /** the pieces' table with one piece, the whole glass (row WHOLE = ns - 1), used until a glass breaks */
  private readonly wholeTex: THREE.DataTexture;
  constructor(b: ShatterBuild) {
    const v4 = (n: number) => Array.from({ length: n }, () => new THREE.Vector4());
    this.b = b;
    const nd = ND + b.nsd;
    const data = new Float32Array(b.ns * (b.kp + 1) * 4);
    for (let i = 0; i < b.ns; i++) for (let k = 1; k <= b.kp; k++) data[(i * (b.kp + 1) + k) * 4 + 3] = 99;
    data.set([0, GLASS.h * 0.5, 0, 0], (b.ns - 1) * (b.kp + 1) * 4);
    this.wholeTex = new THREE.DataTexture(data, b.kp + 1, b.ns, THREE.RGBAFormat, THREE.FloatType);
    this.wholeTex.minFilter = THREE.NearestFilter;
    this.wholeTex.magFilter = THREE.NearestFilter;
    this.wholeTex.generateMipmaps = false;
    this.wholeTex.needsUpdate = true;
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      defines: { NDROPS: nd, NS: b.ns, KP: b.kp, SCALLOPS: b.scallops.toFixed(1), NCHIP: b.nchip, NSP, NSPLAT },
      uniforms: {
        uShTex: { value: this.wholeTex },
        uShQ: { value: v4(b.ns) },
        uShP: { value: v4(b.ns) },
        uSpl: { value: new THREE.Vector4() },
        uSpl2: { value: new THREE.Vector4() },
        uSpl3: { value: new THREE.Vector4() },
        uChip: { value: v4(b.nchip * 3) },
        uWhole: { value: 1 },
        uCamPos: { value: new THREE.Vector3() },
        uInvPV: { value: new THREE.Matrix4() },
        uPV: { value: new THREE.Matrix4() },
        uW2L: { value: new THREE.Matrix4() },
        uL2Wn: { value: new THREE.Matrix3() },
        uWater: { value: new THREE.Vector4(0, 1, 0, 0.6) },
        uCurve: { value: 0 },
        uSp: { value: v4(NSP) },
        uSpS: { value: v4(NSP) },
        uSpA: { value: v4(NSP) },
        uSpBound: { value: new THREE.Vector4() },
        uSplat: { value: v4(NSPLAT) },
        uSplatB: { value: new THREE.Vector4() },
        uDrop: { value: v4(nd) },
        uBound: { value: new THREE.Vector4() },
        uLamp: { value: new THREE.Vector3(-2.6, 15.5, 1.2) },
        uLampDir: { value: new THREE.Vector3(0, -1, 0) },
        uCone: { value: new THREE.Vector2(Math.cos(0.22), Math.cos(0.5)) },
        uLampCol: { value: new THREE.Vector3(1.0, 0.84, 0.64) },
        uTime: { value: 0 },
        uSeed: { value: 0 },
        uBeam: { value: 1 },
        uFloorRefl: { value: 1 },
        uExpo: { value: 1 },
        uStrips: { value: new THREE.Vector2(-2.3, -3.6) },
        uBack: { value: new THREE.Vector4(0, 5, 3.4, 0.2) },
        uEdge: { value: 0.35 },
      },
      depthTest: true,
      depthWrite: true,
    });
    if (b.place) {
      this.mat.uniforms.uFill = { value: new THREE.Vector4() };
      this.matPlace = new THREE.ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: FRAG_PLACE,
        defines: this.mat.defines,
        uniforms: this.mat.uniforms,
        depthTest: true,
        depthWrite: true,
      });
    }
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -2;
    const pv = new THREE.Matrix4();
    this.mesh.onBeforeRender = (_r, _s, camera) => {
      const u = this.mat.uniforms;
      camera.updateMatrixWorld();
      u.uCamPos.value.setFromMatrixPosition(camera.matrixWorld);
      pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      u.uPV.value.copy(pv);
      u.uInvPV.value.copy(pv).invert();
    };
  }

  /** draw this frame with FRAG_PLACE and this fill (edge face, underside, floor, table top), or with FRAG as before */
  usePlace(on: boolean, fill?: [number, number, number, number]) {
    const m = on && this.matPlace ? this.matPlace : this.mat;
    if (this.mesh.material !== m) this.mesh.material = m;
    if (m === this.matPlace && fill) this.mat.uniforms.uFill.value.set(...fill);
  }

  /** the whole glass and its water at `st`, and the room's light (the pieces, after a landing, are pieces()) */
  update(st: GlassState, o: { seed: number; lamp?: THREE.Vector3; aim?: THREE.Vector3; beam?: number; lampI?: number; floorRefl?: number; expo?: number; strips?: [number, number]; cone?: [number, number]; back?: THREE.Vector4; edge?: number }) {
    const u = this.mat.uniforms;
    const b = this.b;
    if (o.back) u.uBack.value.copy(o.back);
    u.uEdge.value = o.edge ?? 0.35;
    const cone = o.cone ?? [0.22, 0.5];
    u.uCone.value.set(Math.cos(cone[0]), Math.cos(cone[1]));
    if (o.strips) u.uStrips.value.set(o.strips[0], o.strips[1]);
    const l2w = new THREE.Matrix4().compose(st.pos, st.q, new THREE.Vector3(1, 1, 1));
    u.uW2L.value.copy(l2w).invert();
    u.uL2Wn.value.setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(st.q));
    u.uWater.value.set(st.wn.x, st.wn.y, st.wn.z, st.wd);
    u.uCurve.value = st.curve;
    // the spill (glass frame) and a sphere around it
    const c = new THREE.Vector3();
    let n = 0;
    for (let i = 0; i < NSP; i++) {
      const s = st.sp[i];
      if (s && s.w > 0) {
        c.add(new THREE.Vector3(s.x, s.y, s.z));
        n++;
      }
    }
    let rb = 0;
    if (n) {
      c.divideScalar(n);
      for (let i = 0; i < NSP; i++) {
        const s = st.sp[i];
        if (s && s.w > 0) rb = Math.max(rb, c.distanceTo(new THREE.Vector3(s.x, s.y, s.z)) + st.spS[i].x * 2 + 0.02);
      }
    }
    u.uSpBound.value.set(c.x, c.y, c.z, rb);
    for (let i = 0; i < NSP; i++) {
      if (st.sp[i]) {
        u.uSp.value[i].copy(st.sp[i]);
        u.uSpS.value[i].copy(st.spS[i]);
        u.uSpA.value[i].copy(st.spA[i]);
      } else u.uSp.value[i].set(0, 0, 0, 0);
    }
    for (let i = 0; i < ND; i++) {
      const d = st.drops[i];
      if (d) u.uDrop.value[i].copy(d);
      else u.uDrop.value[i].set(0, -100, 0, 0);
    }
    // the splats, and a circle around them
    let sx = 0;
    let sz = 0;
    let sn = 0;
    let top = 0;
    for (let i = 0; i < NSPLAT; i++) {
      const s = st.splats[i];
      if (s) {
        u.uSplat.value[i].copy(s);
        sx += s.x;
        sz += s.y;
        sn++;
        top = Math.max(top, s.w * 1.6);
      } else u.uSplat.value[i].set(0, 0, 0, 0);
    }
    if (sn) {
      sx /= sn;
      sz /= sn;
      let R = 0;
      for (let i = 0; i < NSPLAT; i++) {
        const s = st.splats[i];
        if (s) R = Math.max(R, Math.hypot(s.x - sx, s.y - sz) + s.z * 1.25);
      }
      u.uSplatB.value.set(sx, sz, R, top);
    } else u.uSplatB.value.set(0, 0, 0, 0);
    u.uBound.value.copy(st.bound);
    // the whole glass (one piece) until pieces() says otherwise
    u.uShTex.value = this.wholeTex;
    for (let i = 0; i < b.ns; i++) u.uShP.value[i].set(0, -100, 0, 0);
    u.uShQ.value[b.ns - 1].set(st.q.x, st.q.y, st.q.z, st.q.w);
    u.uShP.value[b.ns - 1].set(st.centre.x, st.centre.y, st.centre.z, 0.75);
    u.uWhole.value = 1;
    u.uSpl.value.set(0, 0, 0, 0);
    for (let i = 0; i < b.nchip * 3; i++) u.uChip.value[i].set(0, 0, 0, 0);
    for (let i = 0; i < b.nsd; i++) u.uDrop.value[ND + i].set(0, -100, 0, 0);
    const lamp = o.lamp ?? new THREE.Vector3(-2.6, 15.5, 1.2);
    const aim = o.aim ?? new THREE.Vector3(0.6, 3.5, 0);
    u.uLamp.value.copy(lamp);
    u.uLampDir.value.copy(aim.clone().sub(lamp).normalize());
    u.uLampCol.value.set(1.0, 0.84, 0.64).multiplyScalar(o.lampI ?? 1);
    u.uTime.value = st.clock;
    u.uSeed.value = o.seed;
    u.uBeam.value = o.beam ?? 1;
    u.uFloorRefl.value = o.floorRefl ?? 1;
    u.uExpo.value = o.expo ?? 1;
  }

  /** the broken glass (after ch3's landing): the pieces' table, their poses, the splash, its droplets and the chips */
  pieces(
    tex: THREE.Texture,
    poses: ({ C: THREE.Vector3; Q: THREE.Quaternion; r: number } | undefined)[],
    spl: { on: boolean; centre: THREE.Vector2; R: number; H: number; lean: number; film: number; drops: THREE.Vector4[] },
    facing: THREE.Vector2,
    stretch: number,
    phase: number,
    tau: number,
    chips: THREE.Vector3[],
  ) {
    const b = this.b;
    const u = this.mat.uniforms;
    u.uShTex.value = tex;
    for (let i = 0; i < b.ns; i++) {
      const p = poses[i];
      if (p) {
        u.uShQ.value[i].set(p.Q.x, p.Q.y, p.Q.z, p.Q.w);
        u.uShP.value[i].set(p.C.x, p.C.y, p.C.z, p.r);
      } else u.uShP.value[i].set(0, -100, 0, 0);
    }
    u.uSpl.value.set(spl.centre.x, spl.centre.y, spl.on ? spl.R : 0, spl.H);
    u.uSpl2.value.set(facing.x, facing.y, stretch, spl.film);
    u.uSpl3.value.set(spl.lean, phase, Math.max(0, tau), 0);
    u.uWhole.value = tau < 0 ? 1 : 0;
    for (let i = 0; i < b.nchip * 3; i++) {
      const c = chips[i];
      if (c) u.uChip.value[i].set(c.x, c.y, c.z, 0);
      else u.uChip.value[i].set(0, 0, 0, 0);
    }
    for (let i = 0; i < b.nsd; i++) {
      const d = spl.drops[i];
      if (d) u.uDrop.value[ND + i].copy(d);
      else u.uDrop.value[ND + i].set(0, -100, 0, 0);
    }
  }
}
