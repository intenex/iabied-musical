import * as THREE from 'three';
import { NOISE } from '../../../glsl/common.glsl.ts';
import { CN } from '../palette.ts';

/**
 * THE TOWN AT DUSK (bridge shot D, builder E): "And they're hoping if it's
 * smart enough, it's bound to love them too." A small town at blue hour from
 * the air: rows of houses with warm lit windows, streets with warm lamps,
 * dark trees; at its edge the DATACENTER, a long windowless hall with rooftop
 * chillers under cold security light, Cherenkov blue leaking from its roof
 * vents (the mind inside). From the houses, small warm lights rise like
 * wishes and drift across to it, gathering round its glow.
 *
 * Units: metres; the town's centre at the origin, ground y = 0; the
 * datacenter at TOWN.dc (its long axis along x).
 *
 *   const town = new Town(cin.lensUniforms); group.add(town.group)
 *   town.update({ t, wishes: { t0, t1, gather } , glow, dusk })
 *   TOWN.dc, TOWN.dcSize       the hall's centre (ground) and size
 *   town.wishHalo              where the wishes gather (above the hall)
 */

export const TOWN = {
  dc: new THREE.Vector3(34, 0, -40),
  dcSize: new THREE.Vector3(46, 9, 22),
  /** houses on a grid: pitch, half-extent */
  pitch: 11,
  half: 6,
};

/**
 * TOWN_KEY (sweep 10 round 4, the critic's first lift: beside the hill the town read as a mobile game): the town lit as
 * the photographed miniature the hill is. The low moon in the west (MOON_DIR; the houses always had it, faintly) is now
 * a KEY with a direction: `moon` x its strength on houses, trees and the hall's walls; the sky's fill held down to `fill`
 * on faces turned from it; and every house, tree and the hall throws a long soft shadow across the lawns and streets
 * (baked once, top-down, into `map` px over `span` m; crisp near its foot, soft at its far end: `soft` m; `shadow` = how
 * dark; `lit` = the moonlit ground's gain), with a darker line where a wall meets the ground (`contact`). On the hall's
 * roof each chiller throws its own shadow on the membrane (`roof` = how dark; 0.5 was lost under the roof's blue haze at full size), so the units stand on it.
 * `?cntownkey=0` = before; `?cntownkey=moon=2;shadow=0.5` for look-dev.
 */
export const TOWN_KEY: Record<string, number> = { on: 1, moon: 2.2, fill: 0.6, shadow: 0.62, lit: 1.3, soft: 0.8, contact: 0.3, roof: 0.85, map: 1024, span: 330 };
{
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('cntownkey') : null;
  if (q === '0') TOWN_KEY.on = 0;
  else if (q) for (const kv of q.split(';')) { const [kk, vv] = kv.split('='); if (kk in TOWN_KEY) TOWN_KEY[kk] = Number(vv); }
}
/** the moon's direction over the town (toward the light), as the shaders' MOON */
const MOON_DIR = new THREE.Vector3(-0.78, 0.36, -0.5).normalize();
const keyOn = () => TOWN_KEY.on > 0;
/** TOWN_RELIEF (sweep 10 round 8, critic AAA 3: flat-colour walls): the houses drawn as built form under the one moon.
 *  `eave`: the roof's overhang drawn as a dark band down the top `eaveH` m of every wall; `shade`: walls turned from the
 *  moon go this much darker (a drawn shadow side; roofs keep theirs); `ground`: added to the contact line at the wall's foot.
 *  OFF by default (not gated in time, sweep 10 round 8): `?cntownrelief=1` turns on the tried values (`TOWN_RELIEF_ON`);
 *  `?cntownrelief=0` or nothing = all 0, the landed picture */
const TOWN_RELIEF_ON = { eave: 0.45, eaveH: 0.4, shade: 0.3, ground: 0.25 };
export const TOWN_RELIEF: Record<string, number> = { eave: 0, eaveH: 0.4, shade: 0, ground: 0 };
{
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('cntownrelief') : null;
  if (q === '1') Object.assign(TOWN_RELIEF, TOWN_RELIEF_ON);
  else if (q) for (const kv of q.split(';')) { const [kk, vv] = kv.split('='); if (kk in TOWN_RELIEF) TOWN_RELIEF[kk] = Number(vv); }
}
const reliefUniform = () => new THREE.Vector4(TOWN_RELIEF.eave, TOWN_RELIEF.eaveH, TOWN_RELIEF.shade, TOWN_RELIEF.ground);
/** TOWN11 (sweep 10 round 11, critic 10 row 2: with the rest of the film finished, the town's flat walls, plain roofs,
 *  ball trees and identical windows were its plainest surfaces): the same town as a well-made model photographed at
 *  dusk. Same layout, camera, timing, palette and exposure; only relief:
 *  - walls: clapboard, each board's lip throwing a thin shadow line (`board`, deeper on moonlit walls), staggered butt
 *    joints (`joint`); under an eave (the long sides of gable houses, every side of hip houses) a soft shade down the top
 *    `eaveH` m (`eave`) and on moonlit walls the eave's crisp shadow (`eaveSun`); the gable ends boarded the same way
 *  - roofs: the shadow under each shingle course deeper on the moonlit slope (`shingle`), weathered patches
 *    (`weather`), a ridge cap (`ridge`)
 *  - windows (`win`): the lamps' colours differ, curtains hang in folds with an edge, some blinds half down, some rooms
 *    with a lamp's hot spot; a lit window's sill catches its light (`sill`)
 *  - lawns: each lit ground-floor window's light lies on the ground in front of it (`spill`, baked once, top-down)
 *  - trees: the crowns built of leaf clusters (`leaf` = how far the crown's lobes bulge, `leafK` = lobes across a crown, `leafKf` = leaf clusters across it, `leafSh` =
 *    how much each takes its own light; the crevices between them dark)
 *  All of it anchored to the houses and trees (no screen-space detail), faded to its average where it gets finer than a
 *  pixel. `?cntown11=0` = exactly the town before round 11 (the shaders are then the old strings); `?cntown11=board=0.4;leaf=0`
 *  for look-dev. The round 8 try (`TOWN_RELIEF`, `?cntownrelief=1`) is separate and still off by default. */
export const TOWN11: Record<string, number> = {
  on: 1,
  board: 0.6,
  joint: 0.3,
  eave: 0.32,
  eaveH: 0.9,
  eaveSun: 0.3,
  shingle: 0.3,
  weather: 0.1,
  ridge: 1,
  win: 1,
  sill: 0.6,
  spill: 0.3,
  leaf: 0.16,
  leafK: 2.1,
  leafKf: 3.2,
  leafSh: 0.32,
};
{
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('cntown11') : null;
  if (q === '0') TOWN11.on = 0;
  else if (q) for (const kv of q.split(';')) { const [kk, vv] = kv.split('='); if (kk in TOWN11) TOWN11[kk] = Number(vv); }
}
const T11 = TOWN11.on > 0;
/** a GLSL float literal of a TOWN11 constant */
const t11 = (k: string) => TOWN11[k].toFixed(4);
/** GLSL hash13 (glsl/common.glsl.ts) in float32, so the lawns' baked window light falls in front of the windows the
 *  shader lights (a rare mismatch at the threshold would leave one pool without its window: not visible) */
function hash13JS(x: number, y: number, z: number) {
  const f = Math.fround;
  const fr = (v: number) => f(v - Math.floor(v));
  let px = fr(f(x * f(0.1031)));
  let py = fr(f(y * f(0.1031)));
  let pz = fr(f(z * f(0.1031)));
  const d = f(f(f(px * f(pz + f(31.32))) + f(py * f(py + f(31.32)))) + f(pz * f(px + f(31.32))));
  px = f(px + d);
  py = f(py + d);
  pz = f(pz + d);
  return fr(f(f(px + py) * pz));
}
/** TOWN11.spill: the lit ground-floor (and, fainter, upper-floor) windows' light on the ground, top-down, in the
 *  shadow map's frame (TOWN_KEY.span); the house shader's window layout and lit test, in JS */
function bakeWindowLight(H: number[], S: number[]): THREE.Texture {
  const N = 2048;
  const span = TOWN_KEY.span;
  const cv = document.createElement('canvas');
  cv.width = cv.height = N;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#000';
  c.fillRect(0, 0, N, N);
  const X = (x: number) => (x / span + 0.5) * N;
  const sc = N / span;
  c.globalCompositeOperation = 'lighter';
  // (the radial gradients are soft already: no blur filter, which made the bake take seconds)
  const n = H.length / 4;
  for (let k = 0; k < n; k++) {
    const [hx, hz, yaw, sd] = [H[k * 4], H[k * 4 + 1], H[k * 4 + 2], Math.fround(H[k * 4 + 3])];
    const [w, h, d] = [S[k * 3], S[k * 3 + 1], S[k * 3 + 2]];
    const co = Math.cos(yaw);
    const si = Math.sin(yaw);
    const storeys = Math.max(1, Math.floor(h / 2.6 + 0.2));
    for (const side of [true, false])
      for (const face of [1, -1]) {
        const halfW = side ? d * 0.5 : w * 0.5;
        const front = !side && face > 0;
        const nWin = Math.max(1, Math.floor((halfW * 2 - 0.8) / 2.1));
        const pitch = (halfW * 2 - 0.6) / nWin;
        for (let st = 0; st < Math.min(storeys, 2); st++)
          for (let idx = 0; idx < nWin; idx++) {
            const xc = -halfW + 0.3 + (idx + 0.5) * pitch;
            if (front && st === 0 && Math.abs(xc) < pitch * 0.6) continue;
            const lit = hash13JS(idx, st, Math.fround(Math.fround(sd * 97) + face * 3 + (side ? 7 : 0))) >= 0.4;
            if (!lit) continue;
            const tone = 0.55 + 0.6 * hash13JS(idx, st, Math.fround(sd * 11));
            const curtain = hash13JS(idx, st, Math.fround(sd * 5)) >= 0.55 ? 0.7 : 1;
            // local: the window's centre on the wall, then out along the face's normal
            const out = st === 0 ? 1.3 : 2.4;
            const lx = side ? face * (w * 0.5 + out) : xc;
            const lz = side ? xc : face * (d * 0.5 + out);
            const wx = co * lx + si * lz + hx;
            const wz = -si * lx + co * lz + hz;
            const nx = side ? co * face : si * face;
            const nz = side ? -si * face : co * face;
            const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
            const a = tone * curtain * (st === 0 ? 1 : 0.4);
            g.addColorStop(0, `rgba(255,255,255,${a.toFixed(3)})`);
            g.addColorStop(0.5, `rgba(255,255,255,${(a * 0.45).toFixed(3)})`);
            g.addColorStop(1, 'rgba(255,255,255,0)');
            c.save();
            c.translate(X(wx), X(wz));
            c.rotate(Math.atan2(nz, nx));
            // outward (local x) longer than along the wall
            c.scale((st === 0 ? 1.5 : 2.0) * sc, (st === 0 ? 0.85 : 1.1) * sc);
            c.fillStyle = g;
            c.beginPath();
            c.arc(0, 0, 1, 0, Math.PI * 2);
            c.fill();
            c.restore();
          }
      }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  return tex;
}
/** TOWN11: the leaf clusters (Worley cells in the crown's own space): F1, F2 and the nearest cluster's centre */
const LEAF_GLSL = /* glsl */ `
  void leafCells(vec3 p, out float f1, out float f2, out vec3 c1){
    vec3 i = floor(p), f = fract(p); f1 = 8.0; f2 = 8.0; c1 = vec3(0.0);
    // the eight cells nearest the point (the centres kept to the cells' middle half, so that is enough)
    vec3 s0 = step(0.5, f) - 1.0;
    for(int z = 0; z <= 1; z++) for(int y = 0; y <= 1; y++) for(int x = 0; x <= 1; x++){
      vec3 g = s0 + vec3(float(x), float(y), float(z));
      vec3 o = vec3(hash13(i + g), hash13(i + g + 17.1), hash13(i + g + 41.7)) * 0.5 + 0.25;
      vec3 r = g + o - f; float d = dot(r, r);
      if(d < f1){ f2 = f1; f1 = d; c1 = i + g + o; } else if(d < f2) f2 = d;
    }
    f1 = sqrt(f1); f2 = sqrt(f2);
  }`;
/** houses, trees, hall: (the moon's gain, the fill on faces turned from it, the contact line) */
const keyUniform = () => new THREE.Vector3(keyOn() ? TOWN_KEY.moon : 1, keyOn() ? TOWN_KEY.fill : 1, keyOn() ? TOWN_KEY.contact : 0);
type Caster = { corners: [number, number][]; h: number } | { tree: [number, number, number, boolean] };
/** the town's cast shadows, top-down (white = in shadow): each caster's footprint swept away from the moon by its height */
function bakeShadows(casters: Caster[]): THREE.Texture {
  const N = TOWN_KEY.map;
  const S = TOWN_KEY.span;
  const cv = document.createElement('canvas');
  cv.width = cv.height = N;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#000';
  c.fillRect(0, 0, N, N);
  const sc = N / S;
  const X = (x: number) => (x / S + 0.5) * N;
  const hx = Math.hypot(MOON_DIR.x, MOON_DIR.z);
  const ax = -MOON_DIR.x / hx;
  const az = -MOON_DIR.z / hx;
  const tanEl = MOON_DIR.y / hx;
  const poly = (pts: [number, number][]) => {
    c.beginPath();
    pts.forEach(([x, z], i) => (i ? c.lineTo(X(x), X(z)) : c.moveTo(X(x), X(z))));
    c.closePath();
    c.fill();
  };
  const sweep = (corners: [number, number][], len: number) => {
    const mv = (q: [number, number]): [number, number] => [q[0] + ax * len, q[1] + az * len];
    poly(corners);
    poly(corners.map(mv));
    corners.forEach((a, i) => {
      const b = corners[(i + 1) % corners.length];
      poly([a, b, mv(b), mv(a)]);
    });
  };
  c.fillStyle = '#fff';
  c.globalCompositeOperation = 'lighten';
  // two passes: the whole shadow soft, then its near part crisp (a penumbra that widens with distance)
  for (const [part, blur] of [[1, 2.6], [0.4, 1]] as [number, number][]) {
    c.filter = `blur(${(TOWN_KEY.soft * blur * sc).toFixed(2)}px)`;
    for (const k of casters) {
      if ('corners' in k) sweep(k.corners, (k.h / tanEl) * part);
      else {
        const [x, z, r, conifer] = k.tree;
        if (conifer) {
          // a cone: a long triangle from its foot
          const L = ((0.6 + 2.47 * r) / tanEl) * part;
          poly([[x - az * 0.8 * r, z + ax * 0.8 * r], [x + az * 0.8 * r, z - ax * 0.8 * r], [x + ax * L, z + az * L]]);
        } else {
          // a round crown on a trunk: the trunk's line, then the crown's long oval
          const L0 = (0.5 * r) / tanEl;
          const L1 = ((2.6 * r) / tanEl) * part + L0 * (1 - part);
          poly([[x - az * 0.14 * r, z + ax * 0.14 * r], [x + az * 0.14 * r, z - ax * 0.14 * r], [x + az * 0.14 * r + ax * L0, z - ax * 0.14 * r + az * L0], [x - az * 0.14 * r + ax * L0, z + ax * 0.14 * r + az * L0]]);
          c.beginPath();
          c.ellipse(X(x + ax * (L0 + L1) * 0.5), X(z + az * (L0 + L1) * 0.5), ((L1 - L0) * 0.5 + r * 0.5) * sc, r * 0.95 * sc, Math.atan2(az, ax), 0, Math.PI * 2);
          c.fill();
        }
      }
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  return tex;
}

/** wishes from "near" houses: south of z and west of x (the side the shot looks from) */
const NEAR_WISH = { z: -4, x: 18 };
const hashJS = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);

const SKY_FRAG = /* glsl */ `
  varying vec3 vD; uniform float uDusk;
  ${NOISE}
  void main(){
    vec3 d = normalize(vD);
    float y = d.y;
    // blue hour: deep blue overhead, a lighter band, a last warm glow low in the west (-x)
    vec3 top = vec3(0.01, 0.022, 0.06);
    vec3 mid = vec3(0.035, 0.065, 0.15);
    vec3 low = vec3(0.42, 0.24, 0.12);
    float west = smoothstep(0.2, -0.9, d.x);
    vec3 col = mix(mid, top, smoothstep(0.02, 0.5, y));
    col = mix(col, mix(vec3(0.09, 0.12, 0.22), low, west), exp(-max(y, 0.0) * 9.0) * (0.55 + 0.45 * west));
    // a few early stars
    vec3 q = d * 260.0; vec3 id = floor(q);
    float h = hash13(id);
    float s = step(0.993, h) * smoothstep(0.12, 0.0, length(fract(q) - 0.5)) * smoothstep(0.08, 0.4, y);
    col += vec3(0.8, 0.85, 1.0) * s * 0.5;
    // a thin crescent moon low in the west
    vec3 md = normalize(vec3(-0.85, 0.16, -0.5));
    float mr = acos(clamp(dot(d, md), -1.0, 1.0));
    vec3 lit = normalize(vec3(-1.0, -0.3, 0.2));
    vec3 off = normalize(d - md * dot(d, md));
    float disc = 1.0 - smoothstep(0.0085, 0.0095, mr);
    float crescent = disc * smoothstep(0.2, 0.6, dot(off, lit) + 0.15 * (mr / 0.009));
    col += vec3(1.0, 0.95, 0.85) * crescent * 2.5 + vec3(0.6, 0.65, 0.8) * exp(-mr * 60.0) * 0.05;
    gl_FragColor = vec4(col * uDusk, 1.0);
  }`;

const GROUND_FRAG = /* glsl */ `
  varying vec3 vW;
  uniform float uDusk; uniform vec3 uDcGlowPos; uniform float uDcGlow;
  uniform sampler2D uShadow; uniform vec4 uKey; // TOWN_KEY: shadow, lit, span, on
  ${T11 ? 'uniform sampler2D uWinLight; uniform vec3 uWarm; // TOWN11.spill' : ''}
  ${NOISE}
  void main(){
    vec2 p = vW.xz;
    // roads on the house grid (between the blocks): asphalt with a dashed centre line, kerbed pavements,
    // then lawns (mown stripes, darker under the trees' shade)
    float P = ${TOWN.pitch.toFixed(1)};
    vec2 g = abs(fract(p / (P * 2.0) + 0.5) - 0.5) * P * 2.0;
    float dRoad = min(g.x, g.y);
    float fw = fwidth(dRoad) + 1e-4;
    float road = 1.0 - smoothstep(1.7 - fw, 1.7 + fw, dRoad);
    float pave = (1.0 - smoothstep(2.6 - fw, 2.6 + fw, dRoad)) * (1.0 - road);
    float kerb = exp(-pow((dRoad - 1.72) / 0.05, 2.0));
    float n = fbm3(vec3(p * 0.08, 0.0));
    float mow = 0.9 + 0.1 * step(0.5, fract((p.x + p.y) * 0.35));
    vec3 grass = vec3(0.05, 0.08, 0.05) * (0.7 + 0.6 * n) * mow;
    vec3 asphalt = vec3(0.045, 0.047, 0.052) * (0.85 + 0.3 * vnoise(vec3(p * 2.0, 1.0)));
    // the dashed centre line, along whichever road this is
    float along = g.x < g.y ? p.y : p.x;
    float dash = (1.0 - smoothstep(0.06, 0.09, dRoad)) * step(0.5, fract(along / 3.0)) * road;
    vec3 col = mix(grass, asphalt, road);
    col = mix(col, vec3(0.13, 0.13, 0.13) * (0.85 + 0.15 * step(0.04, fract(along / 1.5))), pave);
    col += vec3(0.12) * kerb * 0.5 + vec3(0.25, 0.24, 0.2) * dash * 0.4;
    // the dusk light on the ground
    col *= vec3(0.6, 0.7, 1.0) * 0.55;
    // TOWN_KEY: the moon's key on open ground, and the long shadows of the houses, the trees and the hall across it
    if(uKey.w > 0.5){
      vec2 suv = vec2(p.x / uKey.z + 0.5, 0.5 - p.y / uKey.z);
      float sh = texture2D(uShadow, suv).r * step(abs(suv.x - 0.5), 0.5) * step(abs(suv.y - 0.5), 0.5);
      col *= mix(uKey.y, 1.0 - uKey.x, sh);
    }
    // lamp pools along the roads: warm
    vec2 lp = fract(p / P + 0.5) - 0.5;
    float pool = max(road, pave) * exp(-dot(lp, lp) * 18.0);
    col += vec3(1.0, 0.62, 0.3) * pool * 0.09;${T11 ? `
    // TOWN11: the lit windows' light lying on the lawns and paths in front of them
    vec2 wuv = vec2(p.x / ${TOWN_KEY.span.toFixed(1)} + 0.5, 0.5 - p.y / ${TOWN_KEY.span.toFixed(1)});
    col += uWarm * texture2D(uWinLight, wuv).r * ${t11('spill')} * (1.0 - 0.4 * road);` : ''}
    // the datacenter's cold yard light and its blue spill
    float dd = length(p - uDcGlowPos.xz);
    col += vec3(0.7, 0.8, 0.95) * 0.03 * exp(-dd * 0.05);
    col += vec3(0.24, 0.48, 1.0) * uDcGlow * 0.05 * exp(-dd * 0.07);
    float far = length(vW - cameraPosition);
    col = mix(col, vec3(0.03, 0.05, 0.1), 1.0 - exp(-far * 0.0045));
    gl_FragColor = vec4(col * uDusk, 1.0);
  }`;

/** a rooftop chiller: a casing with louvres and two round fans in its top, in the town's blue-hour light */
const CHILLER_VERT = /* glsl */ `varying vec3 vP; varying vec3 vN; varying vec3 vW;
  void main(){ vP = position; vN = normal; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const CHILLER_FRAG = /* glsl */ `varying vec3 vP; varying vec3 vN; varying vec3 vW;
  void main(){
    vec3 n = normalize(vN);
    vec3 alb = vec3(0.3, 0.32, 0.36);
    if (n.y > 0.5) {
      vec2 q = vec2(abs(vP.x) - 0.8, vP.z);
      float r = length(q);
      float a = atan(q.y, q.x);
      float fan = 1.0 - smoothstep(0.66, 0.68, r);
      float blades = smoothstep(-0.2, 0.2, sin(a * 7.0));
      vec3 well = mix(vec3(0.015, 0.018, 0.024), vec3(0.14, 0.15, 0.17), blades * smoothstep(0.08, 0.14, r));
      alb = mix(alb, well, fan);
      alb *= 1.0 - 0.5 * (smoothstep(0.66, 0.68, r) * (1.0 - smoothstep(0.7, 0.74, r)));
    } else {
      alb *= 0.45 + 0.55 * smoothstep(0.35, 0.65, fract(vP.y * 7.0));
    }
    vec3 light = vec3(0.05, 0.075, 0.14) * (0.4 + 0.6 * max(n.y, 0.0)) + vec3(0.16, 0.18, 0.24) * max(dot(n, normalize(vec3(-0.78, 0.36, -0.5))), 0.0);
    vec3 col = alb * light * 2.6;
    float far = length(vW - cameraPosition);
    col = mix(col, vec3(0.03, 0.05, 0.1) * 0.6, 1.0 - exp(-far * 0.0045));
    gl_FragColor = vec4(col, 1.0);
  }`;

/**
 * Houses (instanced): uKind 0 = the body, 1 = a gable roof, 3 = a hip roof (each house gets one of the
 * two, by its seed), 2 = a chimney (on ~60%). Walls: lap siding or brick in varied paints, corner trims, a
 * foundation band, framed windows with glazing bars, sills and (some) shutters, lamp-lit rooms with
 * curtains; the front door (local +z) with its frame and a warm porch lamp. Roofs: shingle courses in
 * varied colours, a pale fascia at the eaves. Lit by the dusk sky and a low moon in the west.
 */
const HOUSE_VERT = /* glsl */ `
  attribute vec4 aHouse; // x, z, yaw, seed
  attribute vec3 aSize;  // w, h, d
  varying vec3 vL; varying vec3 vN; varying vec3 vW; varying float vSeed; varying vec3 vSize;
  uniform float uKind;
  void main(){
    float sd = aHouse.w;
    bool hip = fract(sd * 5.13) < 0.38;
    if((uKind > 1.5 && uKind < 2.5 && fract(sd * 7.31) < 0.4) || (uKind > 0.5 && uKind < 1.5 && hip) || (uKind > 2.5 && !hip)){
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return;
    }
    vec3 p = position * aSize;
    // roof pitch varies a little per house
    if(uKind > 0.5 && (uKind < 1.5 || uKind > 2.5) && position.y > 1.01) p.y = aSize.y * (1.0 + (position.y - 1.0) * (0.75 + 0.6 * fract(sd * 3.3)));
    float c = cos(aHouse.z), s = sin(aHouse.z);
    vec3 w = vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z) + vec3(aHouse.x, 0.0, aHouse.y);
    vec3 n = vec3(c * normal.x + s * normal.z, normal.y, -s * normal.x + c * normal.z);
    vL = position; vN = n; vW = w; vSeed = sd; vSize = aSize;
    gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
  }`;
const HOUSE_FRAG = /* glsl */ `
  varying vec3 vL; varying vec3 vN; varying vec3 vW; varying float vSeed; varying vec3 vSize;
  uniform float uDusk, uTime, uKind;
  uniform vec3 uWarm;
  uniform vec3 uKey; // TOWN_KEY: the moon's gain, the fill on faces turned from it, the contact line
  uniform vec4 uRelief; // TOWN_RELIEF: eave band, its height, the walls' shadow side, the ground line
  ${NOISE}
  const vec3 MOON = vec3(-0.78, 0.36, -0.5);
  vec3 lightAt(vec3 n){
    // the dusk sky from above, a cool low moon from the west (the key), a faint warm bounce from the street lamps
    float md = dot(n, normalize(MOON));
    vec3 sky = vec3(0.05, 0.075, 0.14) * (0.45 + 0.55 * max(n.y, 0.0)) * mix(uKey.y, 1.0, smoothstep(-0.25, 0.3, md));
    vec3 moon = vec3(0.16, 0.18, 0.24) * uKey.x * max(md, 0.0);
    vec3 bounce = vec3(0.06, 0.035, 0.015) * max(-n.y + 0.3, 0.0);
    return sky + moon + bounce;
  }
  float box(vec2 p, vec2 h){ vec2 q = abs(p) - h; return max(q.x, q.y); }
  float aa(float d){ float w = fwidth(d) * 0.8 + 1e-5; return 1.0 - smoothstep(-w, w, d); }${T11 ? `
  // TOWN11: clapboard at height y (m), u (m) along the wall; litF = how much the moon falls on the wall
  float boards(float y, float u, float litF, float sd){
    float yb = y / 0.2;
    float b = fract(yb);
    float fwB = fwidth(yb);
    float row = floor(yb);
    float w = fwB * 0.9 + 0.02;
    // the board's face a shade darker toward its top, and the next board's lip's shadow line across its top
    float face = mix(1.04, 0.94, b);
    float line = smoothstep(0.74 - w, 0.82, b);
    float k = ${t11('board')} * mix(0.55, 1.0, litF);
    float v = face * (1.0 - k * line);
    // staggered butt joints, every ~3 m, offset per row; a faint tone from board to board
    float h = hash13(vec3(row, sd * 61.0, 3.0));
    float ju = (u + h * 3.0) / 3.0;
    float fwU = fwidth(u) + 1e-4;
    float dj = min(fract(ju), 1.0 - fract(ju)) * 3.0;
    v *= 1.0 - ${t11('joint')} * (1.0 - smoothstep(0.012, 0.012 + fwU * 1.5, dj));
    v *= 0.97 + 0.06 * hash13(vec3(row, floor(ju), sd * 13.0));
    // finer than a pixel: the average
    float mean = 0.99 * (1.0 - k * 0.22);
    return mix(v, mean, smoothstep(0.25, 0.7, fwB));
  }` : ''}
  void main(){
    vec3 n = normalize(vN);
    float h1 = fract(vSeed * 13.7), h2 = fract(vSeed * 29.3), h3 = fract(vSeed * 41.9);
    vec3 col;
    if(uKind > 1.5 && uKind < 2.5){
      // chimney: brick courses
      float course = step(0.12, fract(vW.y * 6.0));
      col = vec3(0.32, 0.2, 0.15) * (0.7 + 0.3 * course) * lightAt(n);
    } else if(uKind > 0.5){
      // roofs: shingle courses (horizontal), staggered tabs, varied colours, a pale fascia at the eaves
      vec3 roofC = h2 < 0.3 ? vec3(0.2, 0.22, 0.26) : h2 < 0.55 ? vec3(0.26, 0.17, 0.12) : h2 < 0.8 ? vec3(0.17, 0.17, 0.16) : vec3(0.2, 0.23, 0.2);
      vec2 tng = normalize(vec2(-n.z, n.x) + 1e-5);
      float y = vW.y * 4.2;
      float course = floor(y);
      float along = dot(vW.xz, tng) * 2.6 + course * 0.5;
      float tab = smoothstep(0.0, 0.08, fract(along)) * smoothstep(1.0, 0.92, fract(along));
      float lip = smoothstep(0.0, 0.18, fract(y));
      float var = 0.85 + 0.3 * hash13(vec3(floor(along), course, vSeed));
      float sh = mix(0.55, 1.0, lip * tab) * var;
      float fwY = fwidth(y);
      sh = mix(sh, 0.85, smoothstep(0.3, 0.9, fwY));${T11 ? `
      {
        // TOWN11: the shadow under each course's butt, deeper on the moonlit slope; weathered patches; a ridge cap
        float litR = smoothstep(-0.1, 0.5, dot(n, normalize(MOON)));
        float under = smoothstep(0.72 - fwY, 0.9, fract(y)) * (1.0 - smoothstep(0.3, 0.9, fwY));
        sh *= 1.0 - ${t11('shingle')} * mix(0.5, 1.0, litR) * under + ${t11('shingle')} * 0.08;
        sh *= 1.0 + ${t11('weather')} * (vnoise(vW * 0.8 + vSeed * 31.0) * 2.0 - 1.0) * (0.6 + 0.4 * vnoise(vW * 2.7));
        bool hipR = uKind > 2.5;
        float topY = vSize.y * (1.0 + (hipR ? 0.4 : 0.45) * (0.75 + 0.6 * fract(vSeed * 3.3)));
        float cap = smoothstep(topY - 0.2 - fwidth(vW.y), topY - 0.17, vW.y) * ${t11('ridge')};
        sh = mix(sh, 0.78 + 0.12 * smoothstep(topY - 0.06, topY, vW.y), cap);
      }` : ''}
      col = roofC * sh * lightAt(n);
      // fascia: a pale board along the eaves (the roof's lowest band)
      col = mix(col, vec3(0.45, 0.43, 0.4) * lightAt(normalize(vec3(0.0, 0.3, 0.0) + n * 0.7)), step(vL.y, 1.0) * 0.9);
      // gable ends are wall, painted like the house
      vec3 paintG = h1 < 0.18 ? vec3(0.62, 0.58, 0.5) : h1 < 0.36 ? vec3(0.42, 0.48, 0.52) : h1 < 0.52 ? vec3(0.44, 0.48, 0.4) : h1 < 0.66 ? vec3(0.66, 0.64, 0.6) : h1 < 0.78 ? vec3(0.5, 0.42, 0.34) : vec3(0.36, 0.22, 0.16);
      ${T11 ? `float gu = dot(vW.xz, normalize(vec2(-n.z, n.x) + 1e-5));
      col = mix(col, paintG * boards(vW.y, gu, smoothstep(-0.1, 0.5, dot(n, normalize(MOON))), vSeed) * lightAt(n), 1.0 - step(0.2, abs(n.y)));`
      : `col = mix(col, paintG * mix(0.7, 1.0, smoothstep(0.0, 0.35, fract(vW.y / 0.2))) * lightAt(n), 1.0 - step(0.2, abs(n.y)));`}
    } else {
      // walls: which face (local), position on it (metres)
      vec3 al = abs(vL - vec3(0.0, 0.5, 0.0));
      bool side = al.x > 0.499;
      float face = side ? sign(vL.x) : sign(vL.z);
      bool front = !side && vL.z > 0.0;
      float u = side ? vL.z * vSize.z : vL.x * vSize.x;
      float halfW = side ? vSize.z * 0.5 : vSize.x * 0.5;
      float y = vL.y * vSize.y;
      bool brick = h1 > 0.78;
      vec3 paint = h1 < 0.18 ? vec3(0.62, 0.58, 0.5) : h1 < 0.36 ? vec3(0.42, 0.48, 0.52) : h1 < 0.52 ? vec3(0.44, 0.48, 0.4) : h1 < 0.66 ? vec3(0.66, 0.64, 0.6) : h1 < 0.78 ? vec3(0.5, 0.42, 0.34) : vec3(0.36, 0.22, 0.16);
      vec3 alb = paint;
      if(brick){
        float row = floor(y / 0.075);
        float bx = fract((u + row * 0.11) / 0.22);
        float mortar = max(1.0 - smoothstep(0.0, 0.08, fract(y / 0.075)), 1.0 - smoothstep(0.0, 0.05, bx) * smoothstep(1.0, 0.95, bx));
        alb *= (0.85 + 0.25 * hash13(vec3(floor((u + row * 0.11) / 0.22), row, vSeed))) * (1.0 - 0.4 * mortar);
      } else {
        ${T11 ? `alb *= boards(y, u, smoothstep(-0.1, 0.5, dot(n, normalize(MOON))), vSeed);` : `// lap siding: each board shaded darker at its lower edge
        float b = fract(y / 0.2);
        float lap = mix(0.7, 1.0, smoothstep(0.0, 0.35, b));
        lap = mix(lap, 0.88, smoothstep(0.3, 0.9, fwidth(y / 0.2)));
        alb *= lap;`}
      }
      // corner trims and the foundation
      float trim = smoothstep(halfW - 0.16, halfW - 0.12, abs(u));
      alb = mix(alb, vec3(0.72, 0.7, 0.66), trim * (brick ? 0.0 : 1.0));
      alb = mix(alb, vec3(0.2, 0.19, 0.18), step(y, 0.35));
      col = alb * lightAt(n);${T11 ? `
      float emis = 0.0; // TOWN11: how much of this pixel is lit glass (the eave's shade leaves it)` : ''}
      // windows: per storey, framed, with glazing bars and sills; shutters on some houses
      float storeys = max(1.0, floor(vSize.y / 2.6 + 0.2));
      float st = floor(y / (vSize.y / storeys));
      float yc = (st + 0.55) * (vSize.y / storeys);
      float nWin = max(1.0, floor((halfW * 2.0 - 0.8) / 2.1));
      float pitch = (halfW * 2.0 - 0.6) / nWin;
      float idx = floor((u + halfW - 0.3) / pitch);
      float xc = -halfW + 0.3 + (idx + 0.5) * pitch;
      // the front door takes the middle of the ground floor
      bool doorSlot = front && st < 0.5 && abs(xc) < pitch * 0.6;
      vec2 wp = vec2(u - xc, y - yc);
      vec2 wh = vec2(0.42, 0.55);
      bool hasWin = idx >= 0.0 && idx < nWin && !doorSlot && st < storeys;
      if(hasWin){
        float glass = aa(box(wp, wh));
        float frame = aa(box(wp, wh + 0.07)) - glass;
        float sill = aa(box(wp - vec2(0.0, -wh.y - 0.1), vec2(wh.x + 0.12, 0.035)));
        float shutters = (h3 > 0.55 ? 1.0 : 0.0) * aa(box(vec2(abs(wp.x) - wh.x - 0.32, wp.y), vec2(0.22, wh.y)));
        float lit = step(0.4, hash13(vec3(idx, st, vSeed * 97.0 + face * 3.0 + (side ? 7.0 : 0.0))));
        float bars = max(1.0 - smoothstep(0.012, 0.02, abs(wp.x)), 1.0 - smoothstep(0.012, 0.02, abs(wp.y + 0.05)));
        float curtain = step(0.55, hash13(vec3(idx, st, vSeed * 5.0))) * smoothstep(wh.x * 0.5, wh.x * 0.85, abs(wp.x));
        float flick = 0.92 + 0.08 * sin(uTime * 1.3 + vSeed * 40.0 + idx);
        vec3 room = uWarm * mix(0.55, 1.15, hash13(vec3(idx, st, vSeed * 11.0))) * (0.7 + 0.6 * smoothstep(wh.y, -wh.y, wp.y)) * (1.0 - 0.5 * curtain);${T11 && TOWN11.win > 0 ? `
        {
          // TOWN11: no two rooms alike (the glass is near white at the room's own exposure, so each difference is a
          // real share of it): the lamp's colour; curtains drawn to the sides, in folds, with a lit edge; a blind part way
          // down; a room lit only from further in
          float hv = hash13(vec3(idx, st, vSeed * 23.0));
          float hk = hash13(vec3(idx, st, vSeed * 31.0));
          room *= hv < 0.3 ? vec3(1.0, 1.04, 1.12) : hv > 0.78 ? vec3(1.02, 0.86, 0.74) : vec3(1.0);
          float fwX = fwidth(wp.x * 70.0);
          float folds = mix(0.5 + 0.5 * sin(wp.x * 70.0 + vSeed * 9.0), 0.5, smoothstep(0.4, 1.0, fwX));
          room *= 1.0 - curtain * (0.55 + 0.3 * folds);
          if(hk < 0.22){
            float by = wh.y - (0.3 + 0.4 * fract(hk * 7.3)) * 2.0 * wh.y;
            float fwY2 = fwidth(wp.y) + 1e-4;
            room *= mix(1.0, 0.2, smoothstep(by - fwY2, by + fwY2, wp.y));
            room *= 1.0 - 0.6 * exp(-pow((wp.y - by) / max(0.02, fwY2), 2.0));
          } else if(hk < 0.4){
            room *= 0.42;
          }
        }` : ''}
        vec3 dark = vec3(0.012, 0.014, 0.02) + vec3(0.05, 0.07, 0.12) * 0.15 * smoothstep(-wh.y, wh.y, wp.y);
        vec3 g = mix(dark, room * 2.3 * flick, lit) * (1.0 - 0.85 * bars);
        col = mix(col, g, glass);
        col = mix(col, vec3(0.7, 0.68, 0.64) * lightAt(n) + uWarm * 0.08 * lit, frame);
        col = mix(col, vec3(0.6, 0.58, 0.55) * lightAt(n + vec3(0.0, 0.8, 0.0))${T11 ? ` + uWarm * ${t11('sill')} * 0.12 * lit` : ''}, sill);${T11 ? `
        emis = glass * lit;` : ''}
        col = mix(col, vec3(0.08, 0.1, 0.09) * lightAt(n) * 2.0, shutters * (1.0 - glass) * (1.0 - frame));
      }
      if(front){
        // the door with its frame and a small light above; a warm porch lamp beside it
        vec2 dp = vec2(u, y - 1.05);
        float door = aa(box(dp, vec2(0.48, 1.05)));
        float dframe = aa(box(dp, vec2(0.58, 1.13))) - door;
        float fan = aa(box(dp - vec2(0.0, 0.8), vec2(0.3, 0.12))) * door;
        vec3 doorC = h3 < 0.33 ? vec3(0.1, 0.16, 0.14) : h3 < 0.66 ? vec3(0.16, 0.1, 0.06) : vec3(0.08, 0.1, 0.16);
        col = mix(col, doorC * lightAt(n) * 2.0, door);
        col = mix(col, vec3(0.7, 0.68, 0.64) * lightAt(n), dframe);
        float porchOn = step(0.3, fract(vSeed * 3.7));
        col = mix(col, uWarm * 1.6, fan * porchOn);
        vec2 lp = vec2(u - 0.85, y - 2.0);
        float lamp = exp(-dot(lp, lp) * 180.0);
        float wash = exp(-dot(lp * vec2(0.55, 0.8), lp * vec2(0.55, 0.8)) * 1.3);
        col += uWarm * (lamp * 9.0 + wash * 0.35) * porchOn;
      }
${T11 ? `      {
        // TOWN11: under an eave (the long sides of a gable house, every side of a hip house) the wall's top in the roof's
        // shade, and on a moonlit wall the eave's own crisp shadow
        bool hipH = fract(vSeed * 5.13) < 0.38;
        float hasEave = (side || hipH) ? 1.0 : 0.0;
        float litE = smoothstep(-0.1, 0.5, dot(n, normalize(MOON)));
        float fy = fwidth(y) + 1e-4;
        float ev = ${t11('eave')} * smoothstep(vSize.y - ${t11('eaveH')}, vSize.y - 0.02, y)
                 + ${t11('eaveSun')} * litE * smoothstep(vSize.y - 0.34 - fy, vSize.y - 0.3 + fy, y);
        col *= mix(1.0 - ev * hasEave, 1.0, emis);
      }
` : ''}      // TOWN_RELIEF: the eave's shadow along the wall's top, and the side turned from the moon a shade deeper
      if(uRelief.x > 0.0) col *= 1.0 - uRelief.x * smoothstep(vSize.y - uRelief.y, vSize.y - 0.03, y);
      if(uRelief.z > 0.0) col *= 1.0 - uRelief.z * (1.0 - smoothstep(-0.3, 0.15, dot(n, normalize(MOON))));
    }
    // TOWN_KEY: a darker line where the wall meets the ground
    col *= 1.0 - uKey.z * (1.0 - smoothstep(0.0, 0.8, vW.y));
    if(uRelief.w > 0.0) col *= 1.0 - uRelief.w * (1.0 - smoothstep(0.0, 0.45, vW.y));
    float far = length(vW - cameraPosition);
    col = mix(col, vec3(0.03, 0.05, 0.1) * 0.6, 1.0 - exp(-far * 0.0045));
    gl_FragColor = vec4(col * uDusk, 1.0);
  }`;

/** porch-light pools on the ground in front of the houses whose porch lamp is on (additive) */
const POOL_FRAG = /* glsl */ `
  uniform vec3 uCol; uniform float uDusk; varying vec2 vUv;
  void main(){ vec2 p = (vUv - 0.5) * 2.0; float r = length(p * vec2(1.0, 1.3)); gl_FragColor = vec4(uCol * exp(-r * r * 4.0) * 0.07 * uDusk, 1.0); }`;

const DC_FRAG = /* glsl */ `
  varying vec3 vW; varying vec3 vN;
  uniform float uDusk, uGlow, uTime; uniform vec3 uC, uSize;
  uniform vec3 uKey; // TOWN_KEY: the moon's gain, the fill on faces turned from it, the contact line
  uniform float uRoofSh; // TOWN_KEY.roof: the chillers' shadows on the roof
  ${NOISE}
  void main(){
    vec3 n = normalize(vN);
    vec3 l = (vW - uC) / uSize;
    vec3 col = vec3(0.05, 0.055, 0.06) * (0.3 + 0.7 * max(n.y, 0.0));
    // corrugated cladding
    float rib = 0.5 + 0.5 * sin((abs(n.x) > 0.5 ? vW.z : vW.x) * 9.0);
    if(abs(n.y) < 0.5) col *= 0.75 + 0.25 * rib;
    // TOWN_KEY: the walls toward the moon lit, the others in shade, a darker line at the ground (the roof is as it was)
    if(abs(n.y) < 0.5){
      col *= mix(uKey.y, 1.0 + 0.45 * (uKey.x - 1.0), smoothstep(-0.25, 0.6, dot(n, normalize(vec3(-0.78, 0.36, -0.5)))));
      col *= 1.0 - uKey.z * (1.0 - smoothstep(0.0, 0.8, vW.y));
    }
    // cold security lights along the top of the walls
    if(abs(n.y) < 0.5){
      float along = abs(n.x) > 0.5 ? vW.z : vW.x;
      float lamp = exp(-pow((fract(along / 9.0) - 0.5) * 9.0, 2.0) * 0.8) * exp(-pow((l.y - 0.86) * 9.0, 2.0) * 1.0);
      col += vec3(0.75, 0.85, 1.0) * lamp * 0.3;
      // wash below each lamp
      col += vec3(0.6, 0.7, 0.85) * 0.08 * exp(-pow((fract(along / 9.0) - 0.5) * 4.0, 2.0)) * smoothstep(0.9, 0.2, l.y);
      // a band of louvres glowing blue from inside
      float louv = step(abs(l.y - 0.62), 0.05) * (0.5 + 0.5 * sin(along * 30.0));
      // a long band of high windows, blue from inside
      float band = step(abs(l.y - 0.6), 0.09) * step(0.18, fract(along / 3.0)) ;
      col = mix(col, vec3(0.24, 0.48, 1.0) * (0.8 + 0.2 * louv) * uGlow, band);
    } else {
      // roof: vents in rows, blue light leaking out of them
      vec2 rp = vW.xz;
      vec2 cid = floor(rp / vec2(5.0, 4.0));
      vec2 f = fract(rp / vec2(5.0, 4.0)) - 0.5;
      float vent = step(abs(f.x), 0.28) * step(abs(f.y), 0.16);
      float h = hash13(vec3(cid, 3.0));
      // the roof's membrane: sheets with seams and a little tone from sheet to sheet (it read as one flat grey)
      vec2 sheet = rp / vec2(12.0, 8.0);
      col *= 0.86 + 0.26 * hash13(vec3(floor(sheet), 1.0));
      vec2 sf = abs(fract(sheet) - 0.5);
      col *= 1.0 - 0.3 * smoothstep(0.482, 0.495, max(sf.x, sf.y));
      // each vent has a raised metal curb round its slats
      // TOWN_KEY: each rooftop chiller's shadow on the membrane, away from the moon (two rows of eight, as placed below)
      if(uRoofSh > 0.0){
        vec2 aw = normalize(vec2(0.78, 0.5));
        float len = 1.6 / 0.3886;
        float shd = 0.0;
        for(int row = 0; row < 2; row++){
          float cz = uC.z + (row == 0 ? -5.5 : 5.5);
          for(int nb = 0; nb < 2; nb++){
            float ix = clamp(floor((rp.x - (uC.x - 18.0) + 2.6) / 5.2) - float(nb), 0.0, 7.0);
            vec2 q = rp - vec2(uC.x - 18.0 + ix * 5.2, cz);
            float d = 1e3;
            for(int k = 0; k < 5; k++){ vec2 qq = abs(q - aw * len * float(k) / 4.0) - vec2(1.6, 1.1); d = min(d, max(qq.x, qq.y)); }
            shd = max(shd, 1.0 - smoothstep(-0.15, 0.4, d));
          }
        }
        col *= 1.0 - uRoofSh * shd;
      }
      float curb = step(abs(f.x), 0.31) * step(abs(f.y), 0.2) * step(0.2, h);
      col = mix(col, vec3(0.11, 0.12, 0.14), curb);
      float slat = smoothstep(0.25, 0.75, 0.5 + 0.5 * sin(rp.x * 20.0));
      col = mix(col, vec3(0.01, 0.012, 0.016) + vec3(0.24, 0.48, 1.0) * (0.25 + 0.08 * sin(uTime * 3.0 + h * 20.0)) * slat * uGlow, vent * step(0.2, h));
    }
    float far = length(vW - cameraPosition);
    col = mix(col, vec3(0.03, 0.05, 0.1) * 0.6, 1.0 - exp(-far * 0.0045));
    gl_FragColor = vec4(col * uDusk, 1.0);
  }`;

const SIMPLE_VERT = /* glsl */ `varying vec3 vW; varying vec3 vN; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`;

/** warm point lights: lens-aware sprites (wishes, street lamps) */
const PT_VERT = /* glsl */ `
  attribute float aI; attribute float aSize;
  uniform mat4 uBaseView, uBaseProj; uniform float uFocus, uCoC, uPxH;
  varying float vA; varying float vSoft; varying float vK;
  void main(){
    vec4 mv = uBaseView * modelMatrix * vec4(position, 1.0);
    gl_Position = uBaseProj * mv;
    float z = max(0.1, -mv.z);
    float core = aSize * uPxH / 1080.0 * (0.9 + 14.0 / z);
    float coc = uCoC * abs(1.0 / z - 1.0 / uFocus);
    float size = max(core * 4.0, coc);
    gl_PointSize = clamp(size, 1.0, 160.0);
    vA = aI * clamp((core * core * 16.0) / (size * size), 0.03, 1.0);
    vSoft = clamp(coc / max(size, 1.0), 0.0, 1.0);
    vK = core / max(size, 1.0);
    if(aI < 0.002) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  }`;
const PT_FRAG = /* glsl */ `
  uniform vec3 uCol; uniform vec3 uHot;
  varying float vA; varying float vSoft; varying float vK;
  void main(){
    vec2 c = (gl_PointCoord - 0.5) * 2.0; float r = length(c); if(r > 1.0) discard;
    float k = max(vK, 0.03);
    float core = exp(-pow(r / k, 2.0));
    float focused = core * 2.6 + exp(-r / (k * 2.6)) * 0.4;
    float fall = mix(focused, 0.85 + 0.15 * smoothstep(0.7, 0.98, r), vSoft) * (1.0 - smoothstep(0.9, 1.0, r));
    gl_FragColor = vec4(mix(uCol, uHot, clamp(core, 0.0, 1.0)) * vA * fall, 1.0);
  }`;

export interface WishParams {
  /** launch window (s): wishes leave their windows between t0 and t1 */
  t0: number;
  t1: number;
  /** when they start curving toward the hall (s) */
  turn: number;
  /** when they've gathered into a heart over it (s) */
  gather: number;
  /** the heart: centre (world), width (m), the direction it faces (toward the viewer) */
  heart: { c: THREE.Vector3; w: number; facing: THREE.Vector3 };
}

/** a point on a heart outline, u in 0..1 (x right, y up; about 2 wide, 1.9 tall) */
function heartPt(u: number) {
  const a = u * Math.PI * 2;
  const x = 16 * Math.pow(Math.sin(a), 3);
  const y = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a);
  return new THREE.Vector2(x / 16, y / 16 + 0.15);
}

export class Town {
  readonly group = new THREE.Group();
  readonly wishHalo: THREE.Vector3;
  private readonly sky: THREE.Mesh;
  private readonly houses: THREE.Mesh[] = [];
  private readonly dcMat: THREE.ShaderMaterial;
  private readonly groundMat: THREE.ShaderMaterial;
  private readonly houseMats: THREE.ShaderMaterial[] = [];
  private readonly wishes: THREE.Points;
  private readonly wishPos: THREE.BufferAttribute;
  private readonly wishI: THREE.BufferAttribute;
  private readonly wishSrc: THREE.Vector3[] = [];
  private readonly wishSeed: number[] = [];
  private houseXZ: number[] = [];
  private houseH: number[] = [];
  readonly lamps: THREE.Points;
  private readonly glowSprite: THREE.Mesh;
  private readonly trees: THREE.InstancedMesh;
  private readonly conifers: THREE.InstancedMesh;
  constructor(lens: Record<string, THREE.IUniform>, nWish = 120) {
    // sky dome
    this.sky = new THREE.Mesh(
      new THREE.SphereGeometry(380, 48, 24),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: { uDusk: { value: 1 } },
        vertexShader: /* glsl */ `varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: SKY_FRAG,
      }),
    );
    this.sky.renderOrder = -3;
    this.group.add(this.sky);
    // ground
    this.groundMat = new THREE.ShaderMaterial({
      vertexShader: SIMPLE_VERT,
      fragmentShader: GROUND_FRAG,
      uniforms: { uDusk: { value: 1 }, uDcGlowPos: { value: TOWN.dc.clone() }, uDcGlow: { value: 1 }, uShadow: { value: null }, uKey: { value: new THREE.Vector4(TOWN_KEY.shadow, TOWN_KEY.lit, TOWN_KEY.span, 0) }, ...(T11 ? { uWinLight: { value: null }, uWarm: { value: new THREE.Color(CN.ember) } } : {}) },
    });
    this.group.add(new THREE.Mesh(new THREE.PlaneGeometry(800, 800).rotateX(-Math.PI / 2), this.groundMat));
    // houses: instanced bodies + roofs on a jittered grid, avoiding the hall
    const H: number[] = [];
    const S: number[] = [];
    const R = TOWN.half;
    const P = TOWN.pitch;
    for (let i = -R; i <= R; i++)
      for (let j = -R; j <= R; j++) {
        for (let k = 0; k < 2; k++) {
          const sd = hashJS(i * 31.7 + j * 7.3 + k * 3.1);
          if (sd < 0.12) continue;
          const x = i * P * 2 + (k ? P * 0.5 : -P * 0.5) + (hashJS(sd * 9.1) - 0.5) * 2;
          const z = j * P * 2 + (hashJS(sd * 5.3) - 0.5) * 3;
          if (Math.abs(x - TOWN.dc.x) < TOWN.dcSize.x / 2 + 6 && Math.abs(z - TOWN.dc.z) < TOWN.dcSize.z / 2 + 6) continue;
          const w = 6 + hashJS(sd * 2.1) * 3;
          const h = 3 + Math.floor(hashJS(sd * 4.7) * 2) * 2.6;
          const d = 7 + hashJS(sd * 6.9) * 3;
          H.push(x, z, Math.floor(hashJS(sd * 8.8) * 2) * (Math.PI / 2) + (hashJS(sd * 1.3) - 0.5) * 0.1, sd);
          S.push(w, h, d);
        }
      }
    const n = H.length / 4;
    if (T11) this.groundMat.uniforms.uWinLight.value = bakeWindowLight(H, S);
    // TOWN_KEY: what throws a shadow (the houses with their roofs, the hall; the trees join below)
    const casters: Caster[] = [];
    const rect = (x: number, z: number, yaw: number, w: number, d: number): [number, number][] =>
      ([[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]] as [number, number][]).map(([u, v]) => [x + Math.cos(yaw) * u * w + Math.sin(yaw) * v * d, z - Math.sin(yaw) * u * w + Math.cos(yaw) * v * d]);
    for (let k = 0; k < n; k++) {
      this.houseXZ.push(H[k * 4], H[k * 4 + 1]);
      this.houseH.push(S[k * 3 + 1]);
      casters.push({ corners: rect(H[k * 4], H[k * 4 + 1], H[k * 4 + 2], S[k * 3], S[k * 3 + 2]), h: S[k * 3 + 1] * 1.3 });
    }
    casters.push({ corners: rect(TOWN.dc.x, TOWN.dc.z, 0, TOWN.dcSize.x, TOWN.dcSize.z), h: TOWN.dcSize.y });
    const mkInst = (geo: THREE.BufferGeometry, roof: number) => {
      const g = new THREE.InstancedBufferGeometry();
      g.index = geo.index;
      g.setAttribute('position', geo.getAttribute('position'));
      g.setAttribute('normal', geo.getAttribute('normal'));
      g.setAttribute('aHouse', new THREE.InstancedBufferAttribute(new Float32Array(H), 4));
      g.setAttribute('aSize', new THREE.InstancedBufferAttribute(new Float32Array(S), 3));
      g.instanceCount = n;
      const m = new THREE.ShaderMaterial({
        vertexShader: HOUSE_VERT,
        fragmentShader: HOUSE_FRAG,
        uniforms: { uDusk: { value: 1 }, uTime: { value: 0 }, uKind: { value: roof }, uWarm: { value: new THREE.Color(CN.ember) }, uKey: { value: keyUniform() }, uRelief: { value: reliefUniform() } },
      });
      this.houseMats.push(m);
      const mesh = new THREE.Mesh(g, m);
      mesh.frustumCulled = false;
      this.houses.push(mesh);
      this.group.add(mesh);
    };
    const body = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
    // a gable roof: a triangular prism on top of the unit body, ridge along z
    const roof = new THREE.BufferGeometry();
    const rv = [
      // two slopes
      -0.6, 0.97, -0.57, 0, 1.45, -0.57, 0, 1.45, 0.57, -0.6, 0.97, 0.57,
      0.6, 0.97, -0.57, 0.6, 0.97, 0.57, 0, 1.45, 0.57, 0, 1.45, -0.57,
      // gable ends
      -0.5, 1, 0.5, 0, 1.45, 0.5, 0.5, 1, 0.5,
      0.5, 1, -0.5, 0, 1.45, -0.5, -0.5, 1, -0.5,
    ];
    roof.setAttribute('position', new THREE.Float32BufferAttribute(rv, 3));
    roof.setIndex([0, 2, 1, 0, 3, 2, 4, 6, 5, 4, 7, 6, 8, 10, 9, 11, 13, 12]);
    roof.computeVertexNormals();
    mkInst(body, 0);
    mkInst(roof, 1);
    // chimneys: a stack through the roof (hidden on ~40% of houses in the shader)
    mkInst(new THREE.BoxGeometry(0.075, 0.42, 0.085).translate(0.24, 1.3, 0.18), 2);
    // a hip roof (on ~38% of the houses instead of the gable): ridge along z, hips at both ends
    {
      const hv = [
        -0.6, 0.97, 0.57, 0.6, 0.97, 0.57, 0, 1.4, 0.22,
        0.6, 0.97, -0.57, -0.6, 0.97, -0.57, 0, 1.4, -0.22,
        -0.6, 0.97, -0.57, -0.6, 0.97, 0.57, 0, 1.4, 0.22, 0, 1.4, -0.22,
        0.6, 0.97, 0.57, 0.6, 0.97, -0.57, 0, 1.4, -0.22, 0, 1.4, 0.22,
      ];
      const hip = new THREE.BufferGeometry();
      hip.setAttribute('position', new THREE.Float32BufferAttribute(hv, 3));
      hip.setIndex([0, 1, 2, 3, 4, 5, 6, 7, 8, 6, 8, 9, 10, 11, 12, 10, 12, 13]);
      hip.computeVertexNormals();
      mkInst(hip, 3);
    }
    // porch-light pools in front of the houses with their porch lamp on
    {
      const pools: THREE.Matrix4[] = [];
      for (let k = 0; k < n; k++) {
        const sd = H[k * 4 + 3];
        if (((sd * 3.7) % 1) < 0.3) continue;
        const yaw = H[k * 4 + 2];
        const off = S[k * 3 + 2] * 0.5 + 1.4;
        const px = H[k * 4] + Math.sin(yaw) * off + Math.cos(yaw) * 0.6;
        const pz = H[k * 4 + 1] + Math.cos(yaw) * off - Math.sin(yaw) * 0.6;
        pools.push(new THREE.Matrix4().compose(new THREE.Vector3(px, 0.03, pz), new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, yaw)), new THREE.Vector3(4.5, 3.6, 1)));
      }
      const pm = new THREE.InstancedMesh(
        new THREE.PlaneGeometry(1, 1),
        new THREE.ShaderMaterial({
          vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0); }`,
          fragmentShader: POOL_FRAG,
          uniforms: { uCol: { value: new THREE.Color(CN.ember) }, uDusk: { value: 1 } },
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
        pools.length,
      );
      pools.forEach((m4, i) => pm.setMatrixAt(i, m4));
      pm.frustumCulled = false;
      this.group.add(pm);
    }
    // the datacenter hall
    this.dcMat = new THREE.ShaderMaterial({
      vertexShader: SIMPLE_VERT,
      fragmentShader: DC_FRAG,
      uniforms: { uDusk: { value: 1 }, uGlow: { value: 1 }, uTime: { value: 0 }, uC: { value: TOWN.dc.clone().setY(TOWN.dcSize.y / 2) }, uSize: { value: TOWN.dcSize.clone().multiplyScalar(0.5) }, uKey: { value: keyUniform() }, uRoofSh: { value: keyOn() ? TOWN_KEY.roof : 0 } },
    });
    const hall = new THREE.Mesh(new THREE.BoxGeometry(TOWN.dcSize.x, TOWN.dcSize.y, TOWN.dcSize.z), this.dcMat);
    hall.position.copy(TOWN.dc).setY(TOWN.dcSize.y / 2);
    this.group.add(hall);
    // rooftop chillers: small boxes in two rows
    // (a shaded casing with louvres and two fans on top: as flat black boxes they read as holes in the roof, 187.8-193)
    const chill = new THREE.InstancedMesh(new THREE.BoxGeometry(3.2, 1.6, 2.2), new THREE.ShaderMaterial({ vertexShader: CHILLER_VERT, fragmentShader: CHILLER_FRAG }), 16);
    for (let i = 0; i < 16; i++) {
      const m4 = new THREE.Matrix4().setPosition(TOWN.dc.x - 18 + (i % 8) * 5.2, TOWN.dcSize.y + 0.8, TOWN.dc.z + (i < 8 ? -5.5 : 5.5));
      chill.setMatrixAt(i, m4);
    }
    this.group.add(chill);
    this.wishHalo = TOWN.dc.clone().setY(TOWN.dcSize.y + 7);
    // a soft blue haze over the roof (light from the vents in the evening air), camera-facing
    this.glowSprite = new THREE.Mesh(
      new THREE.PlaneGeometry(70, 34),
      new THREE.ShaderMaterial({
        uniforms: { uI: { value: 1 } },
        vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); c.xy += position.xy; gl_Position = projectionMatrix * c; }`,
        fragmentShader: /* glsl */ `varying vec2 vUv; uniform float uI; void main(){ vec2 p = (vUv - 0.5) * 2.0; float r = length(p * vec2(1.0, 1.6)); float edge = (1.0 - smoothstep(0.6, 1.0, abs(p.x))) * (1.0 - smoothstep(0.6, 1.0, abs(p.y))); gl_FragColor = vec4(vec3(0.24, 0.48, 1.0) * exp(-r * r * 2.4) * 0.3 * uI * edge, 1.0); }`,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.glowSprite.position.copy(TOWN.dc).setY(TOWN.dcSize.y + 2);
    this.glowSprite.frustumCulled = false;
    this.group.add(this.glowSprite);
    // trees along the streets and in the gardens: lumpy broadleaf crowns on trunks, and some conifers
    const nT = 420;
    // TOWN11 (broadleaf crowns): leaf clusters bulge from the crown and take their own light
    const leaves = (conifer: boolean) => T11 && !conifer && TOWN11.leaf + TOWN11.leafSh > 0;
    const treeMat = (conifer: boolean) =>
      new THREE.ShaderMaterial({
        vertexShader: /* glsl */ `varying vec3 vW; varying vec3 vN; ${NOISE}${leaves(conifer) ? `
          varying vec3 vO; varying vec3 vIp;` : ''}
          void main(){
            vec3 ip = instanceMatrix[3].xyz;
            // conifers: tiers of drooping boughs (a sawtooth in height) with ragged edges
            float tier = fract(position.y * 2.2 + ip.x * 0.1);
            float n = ${conifer ? '0.72 + 0.38 * tier + 0.22 * vnoise(position * 9.0 + ip)' : 'vnoise(position * 2.6 + ip * 0.37) * 0.55 + vnoise(position * 6.0 + ip) * 0.25 + 0.75'};
            ${leaves(conifer) ? `n += ${t11('leaf')} * (vnoise(position * ${t11('leafK')} * 1.3 + ip * 0.37) - 0.5);
            vO = position; vIp = ip;` : ''}
            vec3 p = position * vec3(n, ${conifer ? '1.0' : 'n'}, n);
            vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
            gl_Position = projectionMatrix * viewMatrix * w; }`,
        fragmentShader: /* glsl */ `varying vec3 vW; varying vec3 vN; uniform float uDusk; uniform vec3 uKey; ${NOISE}${leaves(conifer) ? `${LEAF_GLSL}
          varying vec3 vO; varying vec3 vIp;` : ''}
          void main(){
            vec3 n = normalize(vN);
            float leaf = 0.55 + 0.45 * vnoise(vW * ${conifer ? '5.0' : '3.2'}) * (0.7 + 0.3 * vnoise(vW * 11.0));${leaves(conifer) ? `
            {
              // TOWN11: the cluster this pixel sits on: its own dome's normal, dark crevices between clusters, leaf grain
              float f1, f2; vec3 c1;
              vec3 cp = vO * ${t11('leafKf')} + vIp * 0.37;
              // warped a little, so the clusters' edges curve (straight cell walls read as cut stone)
              vec2 wq = vec2(vnoise(cp * 1.9), vnoise(cp * 1.9 + 5.3)) - 0.5;
              cp += vec3(wq.x, wq.y, -wq.x - wq.y) * 0.7;
              leafCells(cp, f1, f2, c1);
              // a rounded dome over each cluster: its normal tips toward the cluster's rim
              vec3 cn = normalize(normalize(vO) * 0.55 + (cp - c1) * 1.2);
              float fe = fwidth(f2 - f1);
              // finer than a few pixels: the crown's own shading
              float near = 1.0 - smoothstep(0.15, 0.5, fe);
              n = normalize(mix(n, cn, ${t11('leafSh')} * near));
              leaf *= mix(1.0, mix(0.66, 1.0, smoothstep(0.02, 0.4 + fe * 1.5, f2 - f1)) * mix(1.0, 0.9, smoothstep(0.35, 0.8, f1)) * 1.09, near);
              // the leaves themselves: a fine grain of lit and shaded leaves, faded where it is finer than a pixel
              vec3 lq = vO * 9.0 + vIp;
              float gr = vnoise(lq);
              leaf *= mix(0.7 + 0.6 * gr, 1.0, smoothstep(0.5, 1.2, fwidth(lq.x) + fwidth(lq.y)));
              vec3 lq2 = vO * 34.0 + vIp * 1.7;
              float gr2 = vnoise(lq2);
              leaf *= mix(0.72 + 0.56 * gr2, 1.0, smoothstep(0.35, 0.9, fwidth(lq2.x) + fwidth(lq2.y)));
            }` : ''}
            vec3 alb = ${conifer ? 'vec3(0.03, 0.06, 0.05)' : 'vec3(0.07, 0.12, 0.07)'} * leaf;
            float md = dot(n, normalize(vec3(-0.78, 0.36, -0.5)));
            vec3 light = vec3(0.05, 0.075, 0.14) * (0.4 + 0.6 * max(n.y, 0.0)) * mix(uKey.y, 1.0, smoothstep(-0.25, 0.3, md)) + vec3(0.16, 0.18, 0.24) * uKey.x * max(md, 0.0);
            vec3 col = alb * light * 2.2;
            float far = length(vW - cameraPosition); col = mix(col, vec3(0.03, 0.05, 0.1) * 0.6, 1.0 - exp(-far * 0.0045)); gl_FragColor = vec4(col * uDusk, 1.0); }`,
        uniforms: { uDusk: { value: 1 }, uKey: { value: keyUniform() } },
      });
    this.trees = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, leaves(false) ? 6 : 4), treeMat(false), nT);
    this.conifers = new THREE.InstancedMesh(new THREE.ConeGeometry(0.8, 2.6, 10, 4).translate(0, 1.3, 0), treeMat(true), nT);
    const trunks = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.1, 0.16, 1, 6).translate(0, 0.5, 0),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(0.018, 0.014, 0.012) }),
      nT * 2,
    );
    {
      const m4 = new THREE.Matrix4();
      let k = 0;
      let kc = 0;
      let kt = 0;
      for (let i = 0; i < nT * 4 && k + kc < nT; i++) {
        const x = (hashJS(i * 1.7 + 0.2) - 0.5) * R * P * 4.4;
        const z = (hashJS(i * 2.9 + 0.8) - 0.5) * R * P * 4.4;
        if (Math.abs(x - TOWN.dc.x) < TOWN.dcSize.x / 2 + 5 && Math.abs(z - TOWN.dc.z) < TOWN.dcSize.z / 2 + 5) continue;
        // keep off the houses: only near the roads (block edges)
        const gx = Math.abs((((x / (P * 2) + 0.5) % 1) + 1) % 1 - 0.5) * P * 2;
        const gz = Math.abs((((z / (P * 2) + 0.5) % 1) + 1) % 1 - 0.5) * P * 2;
        if (Math.min(gx, gz) > 4.2) continue;
        const sc = 1.6 + hashJS(i * 5.5) * 2.2;
        const conifer = hashJS(i * 8.1 + 0.4) < 0.18;
        casters.push({ tree: [x, z, sc, conifer] });
        if (conifer) {
          m4.compose(new THREE.Vector3(x, 0.6, z), new THREE.Quaternion(), new THREE.Vector3(sc * 1.0, sc * 0.95, sc * 1.0));
          this.conifers.setMatrixAt(kc++, m4);
          m4.compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion(), new THREE.Vector3(sc * 0.5, 0.8, sc * 0.5));
        } else {
          m4.compose(new THREE.Vector3(x, sc * 1.55, z), new THREE.Quaternion(), new THREE.Vector3(sc, sc * 1.15, sc));
          this.trees.setMatrixAt(k++, m4);
          m4.compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion(), new THREE.Vector3(sc * 0.6, sc * 1.1, sc * 0.6));
        }
        trunks.setMatrixAt(kt++, m4);
      }
      this.trees.count = k;
      this.conifers.count = kc;
      trunks.count = kt;
    }
    this.group.add(this.trees, this.conifers, trunks);
    if (keyOn()) {
      this.groundMat.uniforms.uShadow.value = bakeShadows(casters);
      this.groundMat.uniforms.uKey.value.w = 1;
    }
    // street lamps (warm points on the road grid)
    const lp: number[] = [];
    const li: number[] = [];
    const ls: number[] = [];
    for (let i = -R * 2; i <= R * 2; i++)
      for (let j = -R; j <= R; j++) {
        const x = i * P;
        const z = (j + 0.5) * P * 2;
        if (Math.abs(x - TOWN.dc.x) < TOWN.dcSize.x / 2 + 4 && Math.abs(z - TOWN.dc.z) < TOWN.dcSize.z / 2 + 4) continue;
        lp.push(x, 5, z);
        li.push(0.5 + 0.4 * hashJS(i * 3.3 + j));
        ls.push(1.1);
      }
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
    lg.setAttribute('aI', new THREE.Float32BufferAttribute(li, 1));
    lg.setAttribute('aSize', new THREE.Float32BufferAttribute(ls, 1));
    const ptMat = (col: THREE.ColorRepresentation, hot: THREE.ColorRepresentation) =>
      new THREE.ShaderMaterial({
        vertexShader: PT_VERT,
        fragmentShader: PT_FRAG,
        uniforms: { ...lens, uCol: { value: new THREE.Color(col) }, uHot: { value: new THREE.Color(hot) } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
    this.lamps = new THREE.Points(lg, ptMat(new THREE.Color(1.0, 0.55, 0.22).multiplyScalar(1.4), '#FFE2B8'));
    {
      const nl = lp.length / 3;
      const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06, 0.08, 5, 5).translate(0, 2.5, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.012, 0.013, 0.016) }), nl);
      const m4 = new THREE.Matrix4();
      for (let i = 0; i < nl; i++) poles.setMatrixAt(i, m4.makeTranslation(lp[i * 3], 0, lp[i * 3 + 2] + 0.3));
      this.group.add(poles);
    }
    this.lamps.frustumCulled = false;
    this.group.add(this.lamps);
    // the wishes: each leaves from just over a house's roof; half of them from the houses nearest the
    // viewer (the near side of town, NEAR_WISH), so they're seen rising close by
    const near: number[] = [];
    for (let k = 0; k < n; k++) if (H[k * 4 + 1] > NEAR_WISH.z && H[k * 4] < NEAR_WISH.x) near.push(k);
    for (let i = 0; i < nWish; i++) {
      const k = i % 2 === 0 && near.length ? near[Math.floor(hashJS(i * 6.77 + 2.9) * near.length)] : Math.floor(hashJS(i * 4.13 + 0.7) * n);
      this.wishSrc.push(new THREE.Vector3(H[k * 4] + (hashJS(i * 2.2) - 0.5) * 3, S[k * 3 + 1] * 1.45 + 0.4, H[k * 4 + 1] + (hashJS(i * 5.9) - 0.5) * 3));
      this.wishSeed.push(hashJS(i * 9.31 + 1.3));
    }
    const wg = new THREE.BufferGeometry();
    this.wishPos = new THREE.BufferAttribute(new Float32Array(nWish * 3), 3);
    this.wishI = new THREE.BufferAttribute(new Float32Array(nWish), 1);
    this.wishPos.setUsage(THREE.DynamicDrawUsage);
    this.wishI.setUsage(THREE.DynamicDrawUsage);
    wg.setAttribute('position', this.wishPos);
    wg.setAttribute('aI', this.wishI);
    wg.setAttribute('aSize', new THREE.Float32BufferAttribute(new Array(nWish).fill(0).map((_, i) => 3.6 + hashJS(i * 7.7) * 2.2), 1));
    this.wishes = new THREE.Points(wg, ptMat(new THREE.Color(CN.ember).multiplyScalar(3.4), CN.emberHot));
    this.wishes.frustumCulled = false;
    this.group.add(this.wishes);
  }

  /**
   * Re-pick where half the wishes come from: houses in front of a camera (within `cone` radians of its
   * view, between `near` and `far` metres), so the shot sees them rise close by. Call once, in setup.
   */
  pickWishSources(cam: THREE.Vector3, tgt: THREE.Vector3, cone = 0.42, near = 14, far = 60) {
    const f = tgt.clone().sub(cam).normalize();
    const pool: number[] = [];
    const n = this.houseXZ.length / 2;
    for (let k = 0; k < n; k++) {
      const p = new THREE.Vector3(this.houseXZ[k * 2], this.houseH[k] * 1.45, this.houseXZ[k * 2 + 1]);
      const d = p.clone().sub(cam);
      const L = d.length();
      if (L < near || L > far) continue;
      if (d.normalize().dot(f) < Math.cos(cone)) continue;
      pool.push(k);
    }
    if (!pool.length) return;
    for (let i = 0; i < this.wishSrc.length; i += 2) {
      const k = pool[Math.floor(hashJS(i * 6.77 + 2.9) * pool.length)];
      this.wishSrc[i].set(this.houseXZ[k * 2] + (hashJS(i * 2.2) - 0.5) * 3, this.houseH[k] * 1.45 + 0.4, this.houseXZ[k * 2 + 1] + (hashJS(i * 5.9) - 0.5) * 3);
    }
  }

  /** where wish i is at time t (pure): rises from its window, arcs over to the hall, settles into the heart */
  wishAt(i: number, t: number, W: WishParams, out = new THREE.Vector3()) {
    const sd = this.wishSeed[i];
    const src = this.wishSrc[i];
    const launch = W.t0 + (W.t1 - W.t0) * sd;
    if (t < launch) return null;
    const a = t - launch;
    // rise with a lantern's wobble
    const rise = new THREE.Vector3(src.x + Math.sin(a * 1.3 + sd * 20) * 0.6, src.y + a * (1.8 + sd * 1.2), src.z + Math.cos(a * 1.1 + sd * 13) * 0.6);
    // its place in the heart (evenly round the outline, a little depth), breathing gently
    const f = W.heart.facing.clone().normalize();
    const xr = new THREE.Vector3(0, 1, 0).cross(f).normalize();
    const hp = heartPt((i * 0.618034) % 1);
    const breathe = 1 + 0.03 * Math.sin(t * 2.2);
    const home = W.heart.c
      .clone()
      .addScaledVector(xr, hp.x * W.heart.w * 0.5 * breathe)
      .add(new THREE.Vector3(0, hp.y * W.heart.w * 0.5 * breathe, 0))
      .addScaledVector(f, (sd - 0.5) * 1.5)
      .add(new THREE.Vector3(Math.sin(t * 1.7 + sd * 30) * 0.25, Math.sin(t * 1.3 + sd * 17) * 0.25, 0));
    const turnAt = Math.max(W.turn, launch + 0.5);
    const k = clamp01((t - turnAt) / (W.gather - turnAt + 0.35 * sd + 0.15));
    const e = k * k * (3 - 2 * k);
    const mid = rise.clone().lerp(home, 0.5).add(new THREE.Vector3(0, 6 + sd * 5, 0));
    const p1 = rise.clone().lerp(mid, e);
    const p2 = mid.clone().lerp(home, e);
    out.copy(p1.lerp(p2, e));
    return out;
  }

  update(P: { t: number; wishes: WishParams; glow?: number; haze?: number; dusk?: number; cam?: THREE.Vector3 }) {
    const dusk = P.dusk ?? 1;
    if (P.cam) this.sky.position.copy(P.cam);
    (this.glowSprite.material as THREE.ShaderMaterial).uniforms.uI.value = (P.glow ?? 1) * (P.haze ?? 1);
    // looking down on the hall (E2, its haze dimmed) the camera-facing haze cut through the roof in one hard straight line
    (this.glowSprite.material as THREE.ShaderMaterial).depthTest = (P.haze ?? 1) === 1;
    (this.sky.material as THREE.ShaderMaterial).uniforms.uDusk.value = dusk;
    this.groundMat.uniforms.uDusk.value = dusk;
    this.groundMat.uniforms.uDcGlow.value = P.glow ?? 1;
    (this.trees.material as THREE.ShaderMaterial).uniforms.uDusk.value = dusk;
    (this.conifers.material as THREE.ShaderMaterial).uniforms.uDusk.value = dusk;
    for (const m of this.houseMats) {
      m.uniforms.uDusk.value = dusk;
      m.uniforms.uTime.value = P.t;
    }
    this.dcMat.uniforms.uDusk.value = dusk;
    this.dcMat.uniforms.uGlow.value = P.glow ?? 1;
    this.dcMat.uniforms.uTime.value = P.t;
    const v = new THREE.Vector3();
    for (let i = 0; i < this.wishSrc.length; i++) {
      const p = this.wishAt(i, P.t, P.wishes, v);
      if (!p) {
        this.wishI.setX(i, 0);
        continue;
      }
      this.wishPos.setXYZ(i, p.x, p.y, p.z);
      const launch = P.wishes.t0 + (P.wishes.t1 - P.wishes.t0) * this.wishSeed[i];
      this.wishI.setX(i, clamp01((P.t - launch) / 0.35) * (0.75 + 0.25 * Math.sin(P.t * 4 + i)));
    }
    this.wishPos.needsUpdate = true;
    this.wishI.needsUpdate = true;
  }
}
