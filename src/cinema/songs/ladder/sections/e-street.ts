import * as THREE from 'three';
import { LD } from '../palette.ts';

/**
 * THE STREET BELOW (builder E; the outro's coda, after "Climb down."): the first time the film looks below the
 * rooftops. A canyon of old brick and stone apartment blocks in the rain, both sides lit window by window in warm
 * lamplight (LD.lamplight: the only light in the film that isn't for sale), the wet street mirroring every window.
 * The hero block across the street (HERO) has real 3D rooms behind its windows (e-rooms.ts); every other window is
 * a real room by interior mapping (walls, floor, ceiling, a lamp, furniture, sometimes a figure, curtains, blinds,
 * sheers), recessed behind its reveal.
 *
 * Street frame (metres): the street runs along X; y = 0 is the pavement level; the hero facade is the plane z = 0
 * facing +Z; the near side's facades (our side, the tower's block) are the plane z = STREET.W facing −Z.
 *
 *   const st = new Street(cin)      st.group (add it, place it in the world)
 *   st.update(t, o)                  o: { exposure?, lit? (0..1 the share of lamplit windows), fog?, street? (lamps) }
 *   HERO                             the hero block's grid: bays, floors, sizes, and heroCell(floor, bay) → frame
 */

export const STREET = {
  /** facade to facade (m): the hero block's south face (world z = −27) to the set roof's building (world z = −14.2) */
  W: 12.8,
  /** pavement width each side */
  PAVE: 2.4,
  /** where the street frame sits in the world (ld-night v1 CENTRE: street y = −36, the centre building's south face
   *  z = −27, its roof y = 3.0 under the world tower; the set roof y = 0, its north face z = −14.2) */
  world: { x: 0, y: -36, z: -27 },
  /** the set roof's building (side 1 at x within ±34): its top is the set roof (world y = 0) */
  setRoofTop: 36,
};

/** the hero block across the street (index 0 of side A): the building the world tower stands on, 10 storeys over a
 *  tall ground floor, 7 bays (28 m: ld-night's centre building, x −14…14), its roof at world y = 3.0 */
/**
 * THE WET WALL UNDER THE SIX LIT ROOMS (sweep 10, round 4; critic 4's second gap: lit windows on a wall with no
 * wetness). `gain` = how brightly the wet streaks under a hero window's sill carry the room's light (x lamplight),
 * `fall` = how fast that dies down the wall (per metre; each streak's own length varies round it), `perM` = streaks a
 * metre of wall. Only the six hero cells; every other window's wall is as it was. `?winlook=0` = none.
 */
export const WALL_WET = { gain: 0.034, fall: 1.3, perM: 17 };
const wallWetOn = () => !(typeof location !== 'undefined' && location.search.includes('winlook=0'));
/**
 * THE ROOMS' LIGHT ON THE WALL (sweep 10 round 8, with e-rooms.ts › ROOM_LIGHT): the six hero rooms' warm light on
 * their own stone sills (`sill` x the sill's share every lit window has) and on the wet brick under them (`wall` x the
 * brick's share, dying off `reach` per metre from the opening, so it reaches a short way down). Only the six hero
 * cells. `?roomlight=0` = none.
 */
export const ROOM_SPILL = { sill: 4.0, wall: 2.6, reach: 1.7 };
const roomSpillOn = () => !(typeof location !== 'undefined' && location.search.includes('roomlight=0'));
/**
 * THE NEIGHBOURS HAVE DRAWN THEIR CURTAINS (sweep 10 round 9; critic 9's AAA 2 and 3: on a phone the coda's frame
 * holds three floors, and the empty rooms over and under the two peopled ones were flat cream boxes, some brighter
 * than the peopled rooms, so the eye went to them; in the tilt down the facade they were an even grid of cream
 * windows). On the hero block every lit room that is not one of the six has its curtains drawn for the night and
 * sits a stop under them: `drawn` = the least share of the window's width each curtain covers (each room's own, up
 * to half: closed, or a slit of the room between them); `dim` = the room's light behind them (1 = as it was). Rooms
 * with slatted blinds keep them and take `dim` (a roller blind was the brightest flat cream panel of all: curtained). Only a street that is told to
 * (`StreetState.quiet`: the coda's; hook 3's street far below is as it was), and only the hero block; the six rooms
 * and every other block are untouched. `?quietrooms=0` leaves the block out of the shader: every frame as it was.
 * **The neighbours too dark or too closed:** raise `dim`, lower `drawn`.
 */
export const QUIET_ROOMS = { dim: 0.5, drawn: 0.36 };
const quietRoomsOn = () => !(typeof location !== 'undefined' && location.search.includes('quietrooms=0'));
const QUIET_GLSL = /* glsl */ `
              if (hero && uQuiet.y > 0.0){
                // QUIET_ROOMS: every window but one with slatted blinds has its curtains drawn (a slit, or closed), and the room is dimmer
                if (ct >= 0.66 || ct < 0.5){
                  float kq = uQuiet.y + (0.5 - uQuiet.y) * rnd(key, 47u);
                  float kr = uQuiet.y + (0.5 - uQuiet.y) * rnd(key, 48u);
                  float coverQ = max(step(g.x, kq * winW), step(winW - kr * winW, g.x));
                  inside = mix(inside, uLamp * cloth * 0.22 * gw * fold, coverQ);
                }
                inside *= uQuiet.x;
              }
`;
/** the wall round the closing NOTICE is wet (e-coda.ts NOTICE_RAIN.wall); with `?noticerain=0` the block is left out
 *  of the wall shader, so its source, and every frame, is as it was */
const noticeWetOn = () => !(typeof location !== 'undefined' && location.search.includes('noticerain=0'));
const NOTICE_WET_GLSL = /* glsl */ `
    if (uNoticeWet.x > 0.0){
      // NOTICE_WET (e-coda NOTICE_RAIN.wall): the wall round the lamp is wet. Each brick's face holds its film of
      // water at its own small tilt, so bricks take the lamp's sheen one by one; water sits on each course's top
      // arris (the bed joint's lower lip) and catches the lamp from above; and what runs off the plates' lower lip
      // soaks the courses under them in streaks. Still: a function of the wall's own coords and the lens
      float row = floor(v / 0.075), fy = fract(v / 0.075);
      float bxx = u / 0.225 + 0.5 * mod(row, 2.0);
      vec2 bid = vec2(floor(bxx), row); float fx = fract(bxx);
      float face = (1.0 - smoothstep(0.82, 0.87, fy)) * (1.0 - smoothstep(0.90, 0.94, fx)) * smoothstep(0.0, 0.05, fy) * smoothstep(0.0, 0.02, fx);
      vec3 Ln = Lv * inversesqrt(d2 + 1e-4);
      vec3 Hh = normalize(Ln - vd);
      // the film of water: it runs down the face, so its shine is streaked down the brick (run), over a fine grain
      float run = vnoise(vec2(u * 46.0, v * 7.0 + 3.0)), film2 = vnoise(vec2(u * 11.0 + 4.0, v * 17.0));
      float grain = 0.55 + 0.45 * vnoise(vec2(u * 190.0, v * 150.0));
      vec2 tilt = (vec2(vhash(bid + 3.1), vhash(bid + 7.7)) - 0.5) * 0.22;
      vec3 nb = normalize(vec3(tilt + vec2(run - 0.5, film2 - 0.5) * 0.3, 1.0));
      float att = uLantern2.w / (d2 + 0.25);
      // the soak under the plates
      float soak = 0.0;
      float px = abs(vLocal.x - uNoticeBox.x) / uNoticeBox.y;
      float dy = uNoticeBox.z - vLocal.y;
      if (px < 1.2 && dy > -0.02){
        float sx = u * 21.0; float si = floor(sx); float sf = fract(sx); sf = sf * sf * (3.0 - 2.0 * sf);
        float streak = smoothstep(0.45, 0.95, mix(vhash(vec2(si, 31.0)), vhash(vec2(si + 1.0, 31.0)), sf));
        float len = 0.2 + 0.9 * mix(vhash(vec2(si, 37.0)), vhash(vec2(si + 1.0, 37.0)), sf);
        soak = streak * exp(-max(dy, 0.0) / len) * smoothstep(1.15, 0.95, px) * smoothstep(-0.02, 0.03, dy);
      }
      col *= 1.0 - uNoticeWet.z * soak;
      float sh = pow(max(dot(nb, Hh), 0.0), 10.0);
      float wetK = (0.45 + 1.1 * vhash(bid + 1.3)) * smoothstep(0.2, 0.75, run) * grain;
      col += uLamp * att * uNoticeWet.x * sh * face * wetK * (1.0 + soak);
      float lip = smoothstep(0.81, 0.85, fy) * (1.0 - smoothstep(0.86, 0.9, fy));
      float bead = smoothstep(0.42, 0.72, 0.6 * vnoise(vec2(u * 52.0, row * 5.7)) + 0.4 * vnoise(vec2(u * 17.0, row * 9.1)));
      vec3 nl = normalize(vec3((film2 - 0.5) * 0.5, 0.75, 0.66));
      float gl = pow(max(dot(nl, Hh), 0.0), 30.0);
      col += uLamp * att * uNoticeWet.y * gl * lip * (0.12 + 0.88 * bead) * (1.0 + 1.2 * soak);
    }
`;

export const HERO = {
  x: 0,
  bays: 7,
  bayW: 4.0,
  floors: 10,
  gH: 4.3,
  floorH: 3.35,
  winW: 1.9,
  winH: 2.0,
  sill: 0.88,
  parapet: 1.2,
  /** how far the glass sits behind the wall's face (the reveal) */
  reveal: 0.2,
  get w() {
    return this.bays * this.bayW;
  },
  get h() {
    return this.gH + this.floors * this.floorH + this.parapet;
  },
  /** the centre of the glass of window (floor 1..floors, bay 0..bays-1) in street coords, and its floor level */
  cell(floor: number, bay: number) {
    const x = this.x - this.w / 2 + (bay + 0.5) * this.bayW;
    const fy = this.gH + (floor - 1) * this.floorH;
    return { x, floorY: fy, y: fy + this.sill + this.winH / 2, z: -this.reveal };
  },
};

const lh = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

interface Bldg {
  x: number;
  side: 0 | 1;
  w: number;
  h: number;
  d: number;
  floorH: number;
  bayW: number;
  winW: number;
  winH: number;
  sill: number;
  gH: number;
  kind: number;
  color: [number, number, number];
  i: number;
}

const FACADES: { c: [number, number, number]; kind: number }[] = [
  { c: [0.2, 0.085, 0.055], kind: 1 }, // red-brown brick
  { c: [0.16, 0.1, 0.075], kind: 1 }, // dark brick
  { c: [0.26, 0.2, 0.15], kind: 1 }, // buff brick
  { c: [0.3, 0.28, 0.25], kind: 0 }, // stone
  { c: [0.22, 0.2, 0.19], kind: 2 }, // render
  { c: [0.24, 0.11, 0.07], kind: 1 },
];

function layout(): Bldg[] {
  const out: Bldg[] = [];
  const push = (b: Omit<Bldg, 'i'>) => out.push({ ...b, i: out.length });
  // the hero block first (index 0)
  push({ x: HERO.x, side: 0, w: HERO.w, h: HERO.h, d: 14, floorH: HERO.floorH, bayW: HERO.bayW, winW: HERO.winW, winH: HERO.winH, sill: HERO.sill, gH: HERO.gH, kind: 1, color: [0.19, 0.085, 0.06], });
  for (const side of [0, 1] as const) {
    for (const dir of [-1, 1]) {
      // walk outward from the middle; the hero block covers ±w/2 on side 0, our block ±9 on side 1
      let x = side === 0 ? HERO.w / 2 : 34;
      if (side === 1 && dir === 1) {
        // the set roof's building: one long block whose roof is the set roof
        push({ x: 0, side: 1, w: 68, h: STREET.setRoofTop, d: 30, floorH: 3.3, bayW: 3.4, winW: 1.6, winH: 1.8, sill: 0.85, gH: 4.4, kind: 1, color: [0.17, 0.08, 0.055] });
      }
      let s = side * 7919 + (dir > 0 ? 131 : 977);
      let guard = 0;
      while (x < 230 && guard++ < 60) {
        s += 17;
        // a cross street now and then
        if (x > 40 && lh(s * 1.7) < 0.12) {
          x += 14;
          continue;
        }
        const f = FACADES[Math.floor(lh(s * 3.1) * FACADES.length)];
        const floorH = 2.95 + lh(s * 5.7) * 0.4;
        const bayW = 3.0 + lh(s * 6.1) * 1.0;
        const bays = 2 + Math.floor(lh(s * 2.9) * 5);
        const w = bays * bayW;
        const floors = 4 + Math.floor(lh(s * 4.1) * 6 + (x > 60 ? lh(s * 9.1) * 6 : 0));
        const gH = 4.0 + lh(s * 4.3) * 0.8;
        const h = gH + floors * floorH + 0.6 + lh(s * 8.8) * 1.2;
        const cx = dir * (x + w / 2);
        push({
          x: cx,
          side,
          w,
          h,
          d: 14,
          floorH,
          bayW,
          winW: bayW * (0.42 + lh(s * 7.9) * 0.16),
          winH: 1.55 + lh(s * 8.3) * 0.45,
          sill: 0.8 + lh(s * 9.3) * 0.12,
          gH,
          kind: f.kind,
          color: [f.c[0] * (0.85 + 0.3 * lh(s * 2.2)), f.c[1] * (0.85 + 0.3 * lh(s * 2.3)), f.c[2] * (0.85 + 0.3 * lh(s * 2.4))],
        });
        x += w;
      }
    }
  }
  return out;
}

const HASH = /* glsl */ `
uint h32(uint x){ x ^= x >> 16u; x *= 0x7feb352du; x ^= x >> 15u; x *= 0x846ca68bu; x ^= x >> 16u; return x; }
float rnd(uint k, uint ch){ return float(h32(k ^ ((ch + 1u) * 0x27d4eb2du)) & 0xffffffu) / 16777216.0; }
uint winKey(uint b, uint fl, uint col){ return h32(h32(b * 2654435761u + 7u) ^ ((fl + 1u) * 0x9e3779b9u) ^ ((col + 1u) * 0x85ebca6bu)); }
float vhash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0-2.0*f);
  return mix(mix(vhash(i), vhash(i+vec2(1,0)), u.x), mix(vhash(i+vec2(0,1)), vhash(i+vec2(1,1)), u.x), u.y); }
`;

const BLDG_VERT = /* glsl */ `
attribute vec3 iSize;
attribute vec4 iStyle;   // floorH, bayW, winW, winH
attribute vec4 iStyle2;  // sill, gH, kind, index
attribute vec3 iColor;
varying vec3 vLocal; varying vec3 vNrm; varying vec3 vWorld; varying vec3 vCamL;
flat varying vec4 vStyle; flat varying vec4 vStyle2; flat varying vec3 vSize; flat varying vec3 vColor;
void main(){
  vec3 p = position * iSize;
  p.y += iSize.y * 0.5;
  p.z -= iSize.z * 0.5;            // the front face sits on the instance origin (z = 0), the block behind it
  vLocal = p; vNrm = normal;
  vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.0);
  vWorld = w.xyz;
  mat4 toLocal = inverse(modelMatrix * instanceMatrix);
  vCamL = (toLocal * vec4(cameraPosition, 1.0)).xyz;
  vStyle = iStyle; vStyle2 = iStyle2; vSize = iSize; vColor = iColor;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const BLDG_FRAG = /* glsl */ `
precision highp float;
precision highp int;
uniform float uTime, uLit, uExposure, uFog, uStreet, uSky;
uniform vec3 uLamp, uHaze, uSodium, uCool;
uniform float uWallWet; // WALL_WET.gain (0 = the wall as it was)
uniform vec3 uRoomSpill; // ROOM_SPILL (sill x, wall x, reach per m) for the hero cells; x = 0: the wall as it was
uniform vec4 uHero[8];  // hero cells on building 0: (floor index from 0, bay, -, active)
uniform float uHeroDoor; // 1: the hero block's door bay is 3D (leave the wall plain there)
uniform vec4 uLantern2; uniform float uMortarWet; // a second lamp on the hero wall (street coords xyz, power), and its wet mortar
${noticeWetOn() ? 'uniform vec3 uNoticeWet; uniform vec4 uNoticeBox; // NOTICE_WET: the wet wall round that lamp (sheen, ledge, soak) and the plates under it (centre x, half width, lower lip y, top y)' : '// (noticerain=0: the wall shader as it was)'}
${quietRoomsOn() ? 'uniform vec2 uQuiet; // QUIET_ROOMS (dim, drawn) for the hero block\'s other rooms; (1, 0): as they were' : '// (quietrooms=0: no QUIET_ROOMS)'}
uniform vec4 uLantern;   // the hero door's lantern (street coords xyz, power): a warm pool on the wall
varying vec3 vLocal; varying vec3 vNrm; varying vec3 vWorld; varying vec3 vCamL;
flat varying vec4 vStyle; flat varying vec4 vStyle2; flat varying vec3 vSize; flat varying vec3 vColor;
${HASH}

// a lamplit room seen through the window (interior mapping). ro: room coords at the glass (x across, y up from the
// floor, z = 0 at the glass, + inward); rd: the view ray in room coords
vec3 room(vec3 ro, vec3 rd, float W, float H, uint key, out float glow){
  float D = 3.4 + 1.8 * rnd(key, 3u);
  float tx = ((rd.x > 0.0 ? W * 0.5 : -W * 0.5) - ro.x) / rd.x;
  float ty = ((rd.y > 0.0 ? H : 0.0) - ro.y) / rd.y;
  float tz = (D - ro.z) / rd.z;
  float t = min(min(tx, ty), tz);
  vec3 N; vec3 alb;
  // wallpaper: sage, ochre, rose, cream, slate, with a faint stripe or sprig
  float pick = rnd(key, 4u);
  vec3 paper = pick < 0.2 ? vec3(0.42, 0.45, 0.33) : pick < 0.4 ? vec3(0.55, 0.42, 0.24) : pick < 0.58 ? vec3(0.55, 0.36, 0.33)
             : pick < 0.8 ? vec3(0.62, 0.56, 0.45) : vec3(0.36, 0.4, 0.44);
  vec3 P;
  if (t == tx){ N = vec3(-sign(rd.x), 0, 0); alb = paper; }
  else if (t == ty){ N = vec3(0, -sign(rd.y), 0); alb = rd.y > 0.0 ? vec3(0.7, 0.67, 0.6) : vec3(0.2, 0.12, 0.07); }
  else { N = vec3(0, 0, -1); alb = paper; }
  P = ro + rd * t;
  if (t != ty){
    float stripe = rnd(key, 16u) < 0.5 ? 0.9 + 0.1 * step(0.5, fract((P.x + P.z) * 6.0)) : 0.93 + 0.07 * step(0.8, vhash(floor(vec2(P.x + P.z, P.y) * 8.0)));
    alb *= stripe;
    // a picture frame or a shelf on the back wall
    if (t == tz){
      vec2 fc = vec2((rnd(key, 17u) - 0.5) * W * 0.6, 1.5 + 0.3 * rnd(key, 18u));
      vec2 fs = vec2(0.25 + 0.3 * rnd(key, 19u), 0.2 + 0.2 * rnd(key, 20u));
      vec2 q = abs(P.xy - fc) - fs;
      if (max(q.x, q.y) < 0.0) alb = max(q.x, q.y) > -0.04 ? vec3(0.12, 0.08, 0.05) : mix(vec3(0.3, 0.32, 0.36), vec3(0.5, 0.36, 0.25), rnd(key, 21u)) * 0.8;
    }
  }
  // furniture: a dark block against one wall (a sofa, a dresser, a bed end) and sometimes a figure in the room
  float side = rnd(key, 5u) < 0.5 ? -1.0 : 1.0;
  vec3 fw = vec3(0.8 + 0.9 * rnd(key, 6u), 0.45 + 0.5 * rnd(key, 7u), 0.5 + 0.3 * rnd(key, 8u));
  vec3 fmin = vec3(side * (W * 0.5 - fw.x) - (side > 0.0 ? 0.0 : fw.x) * 0.0, 0.0, D - fw.z);
  fmin.x = side > 0.0 ? W * 0.5 - fw.x - 0.05 : -W * 0.5 + 0.05;
  vec3 fmax = fmin + fw;
  vec3 inv = 1.0 / rd;
  vec3 t0 = (fmin - ro) * inv, t1 = (fmax - ro) * inv;
  vec3 tn = min(t0, t1), tf = max(t0, t1);
  float fa = max(max(tn.x, tn.y), tn.z), fb = min(min(tf.x, tf.y), tf.z);
  if (fb > max(fa, 0.0) && fa > 0.0 && fa < t){
    t = fa; P = ro + rd * t;
    N = fa == tn.x ? vec3(-sign(rd.x), 0, 0) : fa == tn.y ? vec3(0, -sign(rd.y), 0) : vec3(0, 0, -sign(rd.z));
    alb = mix(vec3(0.28, 0.16, 0.1), vec3(0.22, 0.24, 0.28), rnd(key, 9u)) * 0.7;
  }
  // a figure: a standing or seated person in the room (a capsule body, a head), ~1 in 4 rooms
  bool who = false; // (figures in the generic rooms read as mannequins at this size: the hero rooms carry the people)
  float sitting = step(0.5, rnd(key, 11u));
  vec3 fp = vec3((rnd(key, 12u) - 0.5) * W * 0.5, 0.0, 1.0 + 1.6 * rnd(key, 13u));
  float bodyH = mix(1.4, 1.05, sitting);
  if (who){
    // body: vertical capsule axis from y=0.5*sitting..bodyH, radius 0.2 (in xz), head sphere above
    vec3 a = vec3(fp.x, mix(0.15, 0.55, sitting), fp.z), b = vec3(fp.x, bodyH, fp.z);
    vec3 ba = b - a; vec3 oa = ro - a;
    float baba = dot(ba, ba), bard = dot(ba, rd), baoa = dot(ba, oa), rdoa = dot(rd, oa), oaoa = dot(oa, oa);
    float r = 0.19;
    float qa = baba - bard * bard, qb = baba * rdoa - baoa * bard, qc = baba * oaoa - baoa * baoa - r * r * baba;
    float h = qb * qb - qa * qc;
    if (h >= 0.0){
      float tc = (-qb - sqrt(h)) / qa; float y = baoa + tc * bard;
      if (y > 0.0 && y < baba && tc > 0.0 && tc < t){ t = tc; P = ro + rd * t; N = normalize(vec3(P.x - fp.x, 0.0, P.z - fp.z)); alb = mix(vec3(0.25, 0.2, 0.18), vec3(0.18, 0.22, 0.3), rnd(key, 14u)) * 0.8; }
    }
    vec3 hc = vec3(fp.x, bodyH + 0.33, fp.z);
    vec3 oc = ro - hc; float hb = dot(oc, rd); float hcq = dot(oc, oc) - 0.11 * 0.11; float hh = hb * hb - hcq;
    if (hh > 0.0){ float th = -hb - sqrt(hh); if (th > 0.0 && th < t){ t = th; P = ro + rd * t; N = normalize(P - hc); alb = vec3(0.3, 0.2, 0.15); } }
  }
  // the lamp: a table lamp beside the furniture or a pendant; warm
  bool pendant = rnd(key, 15u) < 0.4;
  vec3 Lp = pendant ? vec3((rnd(key, 22u) - 0.5) * W * 0.3, H - 0.65, D * 0.55) : vec3(side * (W * 0.5 - fw.x - 0.35), 1.15, D - 0.45);
  vec3 L = Lp - P; float d2 = dot(L, L);
  float E = (6.0 + 5.0 * rnd(key, 23u)) * max(0.0, dot(N, L * inversesqrt(d2))) / (d2 + 0.35);
  float warm = rnd(key, 24u);
  vec3 lc = uLamp * mix(vec3(1.0, 0.86, 0.72), vec3(1.0, 1.0, 1.0), warm);
  vec3 col = alb * lc * (E * 0.42 + 0.06);
  // the lampshade itself, hot where the line of sight passes it
  float s = dot(Lp - ro, rd);
  if (s > 0.0 && s < t + 0.2){
    float dd = length(ro + rd * s - Lp);
    col += lc * smoothstep(0.17, 0.11, dd) * 2.6 + lc * 0.01 / (dd * dd + 0.02);
  }
  glow = 0.6 + 0.4 * rnd(key, 23u);
  return col;
}

vec3 sky(vec3 d){
  return mix(uHaze * 1.3, vec3(0.002, 0.0025, 0.004), smoothstep(-0.05, 0.6, d.y)) * uSky;
}

void main(){
  vec3 n = normalize(vNrm);
  float floorH = vStyle.x, bayW = vStyle.y, winW = vStyle.z, winH = vStyle.w;
  float sill = vStyle2.x, gH = vStyle2.y, kind = vStyle2.z;
  uint bi = uint(vStyle2.w + 0.5);
  bool hero = bi == 0u;
  vec3 vd = normalize(vLocal - vCamL);
  float distW = length(vWorld - cameraPosition);
  vec3 col;
  float u = vLocal.x + vSize.x * 0.5;
  float v = vLocal.y;
  // the night's light on the walls: the street lamps from below (sodium-warm), the sky's faint glow from above
  float streetUp = uStreet * exp(-v / 7.0);
  vec3 light = uCool * 0.07 * uSky + uSodium * 0.08 * streetUp;
  vec3 alb = vColor;
  if (n.z < 0.5){
    // side walls and roofs: plain, dark, wet
    float g = 0.75 + 0.25 * vnoise(vLocal.zy * 0.7 + float(bi));
    col = alb * light * g * (n.y > 0.5 ? 0.25 : 0.7);
  } else {
    float nCols = max(1.0, floor(vSize.x / bayW + 0.001));
    float u0 = (vSize.x - nCols * bayW) * 0.5;
    float top = vSize.y - (hero ? 1.2 : 0.9);
    float nFl = max(0.0, floor((top - gH) / floorH + 0.001));
    float cx = (u - u0) / bayW;
    float col_i = floor(cx);
    float fl_i = floor((v - gH) / floorH);
    bool inGrid = col_i >= 0.0 && col_i < nCols && fl_i >= 0.0 && fl_i < nFl;
    // brick courses, or stone blocks, or render; grime streaks under the sills; rain darkening
    float grime = 0.72 + 0.28 * vnoise(vec2(u * 0.6, v * 0.18) + float(bi) * 3.1);
    if (kind > 0.5 && kind < 1.5){
      float row = floor(v / 0.075);
      float bx = fract(u / 0.225 + 0.5 * mod(row, 2.0));
      float mortar = max(smoothstep(0.86, 0.92, fract(v / 0.075)), smoothstep(0.93, 0.97, bx));
      float brick = 0.78 + 0.44 * vhash(vec2(floor(u / 0.225 + 0.5 * mod(row, 2.0)), row) + float(bi));
      alb *= mix(brick, 1.6, mortar);
    } else if (kind < 0.5){
      float row = floor(v / 0.42);
      float bx = fract(u / 0.9 + 0.33 * mod(row, 3.0));
      float joint = max(smoothstep(0.95, 0.985, fract(v / 0.42)), smoothstep(0.975, 0.995, bx));
      alb *= mix(0.9 + 0.2 * vhash(vec2(floor(u / 0.9 + 0.33 * mod(row, 3.0)), row)), 0.6, joint);
    } else {
      alb *= 0.9 + 0.2 * vnoise(vec2(u, v) * 3.0);
    }
    alb *= grime;
    // floor bands (string courses) and the cornice
    float slab = fract((v - gH) / floorH) * floorH;
    float band = (v > gH && v < top) ? smoothstep(0.16, 0.12, abs(slab - 0.05)) : 0.0;
    float cornice = smoothstep(top - 0.05, top + 0.05, v) * (1.0 - smoothstep(top + 0.35, top + 0.4, v));
    alb = mix(alb, vec3(0.3, 0.28, 0.25), max(band * 0.5, cornice * 0.8));
    col = alb * light * (1.0 + cornice * 0.6);
    // the window grid
    if (inGrid){
      uint key = winKey(bi, uint(fl_i), uint(col_i));
      float cu = (cx - col_i) * bayW;
      float cv = (v - gH) - fl_i * floorH;
      float wx0 = (bayW - winW) * 0.5;
      float wx = cu - wx0, wy = cv - sill;
      bool lit = rnd(key, 0u) < uLit;
      bool heroCell = false;
      if (hero){
        for (int k = 0; k < 8; k++){
          if (uHero[k].w > 0.5 && abs(uHero[k].x - fl_i) < 0.5 && abs(uHero[k].y - col_i) < 0.5) heroCell = true;
        }
      }
      if (hero) lit = lit || rnd(key, 30u) < 0.5; // the hero block is mostly awake
      if (heroCell) lit = true;
      float glowAmt = 0.0;
      // the opening, with the glass recessed by the reveal
      if (wx > 0.0 && wx < winW && wy > 0.0 && wy < winH){
        if (heroCell) discard;
        float rv = 0.18;
        // where the view ray meets the glass plane, rv behind the face
        vec3 rd = normalize(vec3(vd.x, vd.y, -vd.z));
        vec2 g = vec2(wx, wy) + rd.xy / max(rd.z, 0.05) * rv;
        bool onGlass = g.x > 0.0 && g.x < winW && g.y > 0.0 && g.y < winH;
        if (!onGlass){
          // the reveal: the opening's inner faces, lit a little by the room
          col = alb * 0.55 * light * 2.0 + (lit ? uLamp * 0.035 : vec3(0.0));
        } else {
          // sash frames: the outer frame, a central mullion, the meeting rail
          float fr = 0.06;
          float dFrame = min(min(g.x, winW - g.x), min(g.y, winH - g.y));
          float mull = abs(g.x - winW * 0.5);
          float rail = abs(g.y - winH * 0.52);
          vec3 paint = rnd(key, 31u) < 0.6 ? vec3(0.55, 0.52, 0.46) : vec3(0.08, 0.12, 0.1);
          if (dFrame < fr || mull < 0.025 || rail < 0.03){
            col = paint * (light * 2.0 + (lit ? uLamp * 0.06 : vec3(0.0)));
          } else {
            vec3 ro = vec3(g.x - winW * 0.5, wy + (g.y - wy) + sill, 0.0);
            ro.y = sill + g.y;
            vec3 rr = vec3(rd.x, rd.y, rd.z);
            vec3 inside = vec3(0.0);
            float gw = 0.0;
            if (lit){
              inside = room(vec3(g.x - winW * 0.5, sill + g.y, 0.0), rr, bayW - 0.2, floorH - 0.25, key, gw);
              // curtains: open, sheers, half drawn, blinds, nets
              float ct = rnd(key, 40u);
              float fold = 0.72 + 0.28 * sin(g.x * 23.0 + rnd(key, 41u) * 6.0) + 0.08 * sin(g.x * 61.0);
              vec3 cloth = mix(vec3(0.9, 0.78, 0.6), vec3(0.75, 0.5, 0.42), rnd(key, 42u));
              if (ct < 0.22){
                // sheers: the room glows through, softened
                inside = mix(inside, uLamp * cloth * 0.5 * gw * fold, 0.75);
              } else if (ct < 0.5){
                float k = 0.2 + 0.25 * rnd(key, 43u);
                float cover = max(step(g.x, k * winW), step(winW - k * winW * (0.6 + 0.8 * rnd(key, 44u)), g.x));
                inside = mix(inside, uLamp * cloth * 0.22 * gw * fold, cover);
              } else if (ct < 0.66){
                float down = 0.35 + 0.4 * rnd(key, 45u);
                float slat = smoothstep(0.55, 0.7, fract(g.y / 0.07));
                if (g.y > winH * (1.0 - down)) inside = mix(uLamp * vec3(0.95, 0.8, 0.6) * 0.32 * gw, inside * 0.3, slat * 0.6);
              } else if (ct < 0.76){
                // a roller blind pulled most of the way: lit linen
                float down = 0.5 + 0.4 * rnd(key, 46u);
                if (g.y > winH * (1.0 - down)) inside = uLamp * vec3(0.95, 0.82, 0.62) * 0.42 * gw * (0.85 + 0.15 * smoothstep(0.0, 0.3, g.y));
              }
${quietRoomsOn() ? QUIET_GLSL : ''}              glowAmt = gw;
            } else {
              inside = vec3(0.004, 0.0045, 0.006);
            }
            // glass: the sky and the street in it, more at a glance
            float cosT = clamp(-dot(vd, n), 0.0, 1.0);
            float F = 0.04 + 0.96 * pow(max(1.0 - cosT, 0.0), 5.0);
            vec3 refl = sky(reflect(vd, n));
            col = min(inside, vec3(3.0)) * (1.0 - F) + refl * F * 1.5;
          }
          // the sill: a stone ledge catching the room's light and the street's
        }
      } else {
        // the wall round a lit window takes a little of its light (most below it, on the sill)
        float dxw = max(max(-wx, wx - winW), 0.0), dyw = max(max(-wy, wy - winH), 0.0);
        float dr = length(vec2(dxw, dyw));
        float onSill = wy < 0.0 && wy > -0.12 && wx > -0.1 && wx < winW + 0.1 ? 1.0 : 0.0;
        bool roomSpill = heroCell && uRoomSpill.x > 0.0;
        if (onSill > 0.5) col = vec3(0.32, 0.3, 0.27) * (light * 2.2 + (lit ? uLamp * 0.06 * (roomSpill ? uRoomSpill.x : 1.0) : vec3(0.0)));
        if (lit){
          float spill = exp(-dr * 2.6) * (wy < 0.0 ? 1.0 : 0.55);
          col += alb * uLamp * 0.16 * spill;
          // ROOM_SPILL: under a hero room's sill the wet brick takes more of its warm light, a short way down
          if (roomSpill && wy < -0.12) col += alb * uLamp * 0.16 * (uRoomSpill.y - 1.0) * exp(-dr * uRoomSpill.z) * smoothstep(-0.4, 0.15, wx) * smoothstep(winW + 0.4, winW - 0.15, wx);
          // wet brick glints in the window's light
          float gl = smoothstep(0.82, 0.97, vhash(floor(vec2(u, v) * vec2(36.0, 52.0))));
          col += uLamp * 0.05 * gl * spill * spill;
          if (heroCell && uWallWet > 0.0){
            // WALL_WET: under a lit room the water off the sill runs down the brick in streaks that carry its light
            float sx = u * ${WALL_WET.perM.toFixed(1)}; float si = floor(sx); float sf = fract(sx); sf = sf * sf * (3.0 - 2.0 * sf);
            float streak = smoothstep(0.55, 0.98, mix(vhash(vec2(si, 3.0)), vhash(vec2(si + 1.0, 3.0)), sf));
            float len = 0.6 + 2.2 * mix(vhash(vec2(si, 8.0)), vhash(vec2(si + 1.0, 8.0)), sf); // each run dies at its own height
            float inx = smoothstep(-0.3, 0.1, wx) * smoothstep(winW + 0.3, winW - 0.1, wx);
            float down = wy < -0.1 ? exp((wy + 0.1) * ${WALL_WET.fall.toFixed(2)} * len) * smoothstep(-0.1, -0.22, wy) * smoothstep(-sill, -sill + 0.45, wy) : 0.0; // gone by the cell's foot
            float mortar = 0.7 + 0.3 * vhash(floor(vec2(u * 9.0, v * 13.5)));
            col += uLamp * uWallWet * (streak * 0.8 + 0.2) * inx * down * mortar;
          }
        }
      }
    }
    if (v < gH){
      // the ground floor: doors, a lit shop window or a lobby here and there, shutters
      uint gk = winKey(bi, 99u, uint(floor(u / max(bayW, 1.0))));
      float lu = fract(u / max(bayW, 1.0));
      float shop = rnd(gk, 1u);
      if (!(hero && uHeroDoor > 0.5)){
        if (shop < 0.3 && v > 0.4 && v < gH - 0.8 && lu > 0.1 && lu < 0.9){
          col = uLamp * vec3(1.0, 0.85, 0.65) * 0.22 * (0.7 + 0.3 * vnoise(vec2(u * 3.0, v * 2.0)));
        } else if (shop < 0.55 && v < gH - 0.9 && lu > 0.08 && lu < 0.92){
          float rib = 0.6 + 0.4 * step(0.5, fract(v / 0.08));
          col = vec3(0.12, 0.12, 0.13) * rib * light * 2.0;
        }
      }
    }
  }
  if (hero && n.z > 0.5 && uLantern.w > 0.0){
    vec3 Lv = uLantern.xyz - vec3(vLocal.x, vLocal.y, 0.0);
    float d2 = dot(Lv, Lv);
    col += alb * uLamp * uLantern.w * max(0.0, dot(n, normalize(Lv))) / (d2 + 0.4);
  }
  if (hero && n.z > 0.5 && uLantern2.w > 0.0){
    // a second lamp on the hero wall (the NOTICE plate's work lamp, e-coda NOTICE_LAMP): its pool on the brick, and
    // the wet mortar joints catching it
    vec3 Lv = uLantern2.xyz - vec3(vLocal.x, vLocal.y, 0.0);
    float d2 = dot(Lv, Lv);
    float joint = smoothstep(0.86, 0.92, fract(v / 0.075));
    col += alb * uLamp * uLantern2.w * max(0.0, dot(n, normalize(Lv))) / (d2 + 0.25) * (1.0 + uMortarWet * joint);
${noticeWetOn() ? NOTICE_WET_GLSL : ''}  }
  col = min(col, vec3(3.0));
  float f = 1.0 - exp(-distW * uFog);
  col = mix(col, uHaze, f);
  gl_FragColor = vec4(col * uExposure, 1.0);
}`;

const GROUND_FRAG = /* glsl */ `
precision highp float;
uniform float uTime, uLit, uExposure, uFog, uStreet, uSky, uW, uPave;
uniform vec3 uLamp, uHaze, uSodium, uCool;
varying vec3 vWorld; varying vec3 vP;
${HASH}
// the lit window grid on a facade plane, blurred: a stand-in for the facade in the reflection (the hero block's
// grid on side A near x = 0, a canonical grid elsewhere)
float winGlow(vec2 q, float side, float blur){
  float floorH = 3.35, bayW = 4.0, gH = 4.3, winW = 1.9, winH = 2.0, sill = 0.88;
  float cx = floor(q.x / bayW); float fl = floor((q.y - gH) / floorH);
  if (fl < 0.0 || fl > 10.0) return 0.0;
  vec2 c = vec2((cx + 0.5) * bayW, gH + fl * floorH + sill + winH * 0.5);
  vec2 d = abs(q - c) - vec2(winW, winH) * 0.5;
  float sd = max(d.x, d.y);
  float lit = step(vhash(vec2(cx, fl) + side * 17.0), uLit);
  return lit * (1.0 - smoothstep(-blur * 0.5, blur, sd)) * (0.6 + 0.4 * vhash(vec2(cx, fl) + 3.0 + side));
}
void main(){
  vec3 P = vP;
  vec3 vd = normalize(vWorld - cameraPosition);
  float z = P.z;
  bool pave = z < uPave || z > uW - uPave;
  // asphalt with aggregate, puddles in the dips; paving slabs on the pavements
  float puddle = smoothstep(0.52, 0.62, vnoise(P.xz * 0.35) * 0.7 + vnoise(P.xz * 1.3) * 0.3);
  vec3 alb = pave ? vec3(0.09, 0.088, 0.085) * (0.85 + 0.15 * step(0.04, min(fract(P.x / 0.9), fract(P.z / 0.9)))) : vec3(0.035, 0.035, 0.037) * (0.85 + 0.3 * vhash(floor(P.xz * 40.0)));
  if (pave) puddle *= 0.4;
  // rain rings on the puddles: tiny ripples that perturb the mirror
  vec2 cell = floor(P.xz * 3.0);
  float rip = 0.0;
  for (int k = 0; k < 2; k++){
    vec2 cc = cell + vec2(float(k) * 0.5);
    float tt = fract(uTime * 1.3 + vhash(cc));
    vec2 o = (vec2(vhash(cc + 1.3), vhash(cc + 2.7)) + cc) / 3.0;
    float r = length(P.xz - o);
    rip += sin((r - tt * 0.25) * 90.0) * exp(-r * 18.0) * (1.0 - tt);
  }
  vec3 n = normalize(vec3(rip * 0.06 + (vnoise(P.xz * 6.0) - 0.5) * 0.08 * (1.0 - puddle), 1.0, (vnoise(P.zx * 6.0) - 0.5) * 0.08 * (1.0 - puddle)));
  vec3 r = reflect(vd, n);
  // the reflection: the lit windows of both facades (analytic), the sky between them
  vec3 refl = mix(uHaze * 1.2, vec3(0.002, 0.0025, 0.004), smoothstep(0.0, 0.5, r.y)) * uSky;
  float blur = mix(1.6, 0.25, puddle);
  if (abs(r.z) > 1e-3){
    float zp = r.z < 0.0 ? 0.0 : uW;
    float tp = (zp - P.z) / r.z;
    if (tp > 0.0){
      vec3 H = P + r * tp;
      float wg = winGlow(vec2(H.x + 14.0, H.y), r.z < 0.0 ? 0.0 : 1.0, blur * (1.0 + tp * 0.04));
      // smear vertically on rough wet asphalt: the classic streaks
      wg += 0.5 * winGlow(vec2(H.x + 14.0, H.y + 1.1 * (1.0 - puddle)), r.z < 0.0 ? 0.0 : 1.0, blur * 1.6);
      refl = mix(refl, uLamp * 1.6, clamp(wg, 0.0, 1.0) * exp(-tp * 0.01));
    }
  }
  float cosT = clamp(-vd.y, 0.0, 1.0);
  float F = mix(0.06, 0.02, pave ? 1.0 : 0.0) + 0.94 * pow(max(1.0 - cosT, 0.0), 5.0);
  F = mix(F * 0.55, F, puddle);
  // street lamps: warm pools on the asphalt every 24 m along both kerbs
  float dl = abs(fract(P.x / 24.0) - 0.5) * 24.0;
  float pool = exp(-(dl * dl + pow(min(abs(z - uPave), abs(z - (uW - uPave))), 2.0)) / 18.0);
  vec3 col = alb * (uSodium * 0.07 * uStreet * pool + uCool * 0.01 * uSky) + refl * F * 1.8;
  // the kerbs
  float kerb = min(abs(z - uPave), abs(z - (uW - uPave)));
  col *= 1.0 - 0.5 * smoothstep(0.08, 0.0, kerb);
  float f = 1.0 - exp(-length(vWorld - cameraPosition) * uFog);
  col = mix(col, uHaze, f);
  gl_FragColor = vec4(col * uExposure, 1.0);
}`;

export interface StreetState {
  t: number;
  /** the hero door's lantern: street coords and power (0 = none) */
  lantern?: { x: number; y: number; z: number; power: number };
  /** a second lamp on the hero wall (the NOTICE plate's work lamp): its pool on the brick, `mortar` = the wet joints' extra */
  lantern2?: {
    x: number; y: number; z: number; power: number; mortar: number;
    /** the wet wall round it (e-coda NOTICE_RAIN.wall): `sheen` = the wet brick faces' share of the lamp, `ledge` = the
     *  water on the courses' top arrises, `soak` = how much darker the courses under the plates run; `box` = the
     *  plates (centre x, half width, lower lip y, top y; street coords). Left out: the wall as it was */
    wet?: { sheen: number; ledge: number; soak: number; box: [number, number, number, number] };
  };
  /** QUIET_ROOMS: the hero block's rooms other than the six have their curtains drawn and sit a stop down (the coda) */
  quiet?: boolean;
  exposure?: number;
  lit?: number;
  fog?: number;
  street?: number;
  sky?: number;
}

export class Street {
  readonly group = new THREE.Group();
  readonly buildings: Bldg[];
  private bmat: THREE.ShaderMaterial;
  private gmat: THREE.ShaderMaterial;

  constructor(heroCells: { floor: number; bay: number }[] = [], heroDoor = true) {
    this.buildings = layout();
    const B = this.buildings;
    const n = B.length;
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const size = new Float32Array(n * 3);
    const st = new Float32Array(n * 4);
    const st2 = new Float32Array(n * 4);
    const colr = new Float32Array(n * 3);
    B.forEach((b, i) => {
      size.set([b.w, b.h, b.d], i * 3);
      st.set([b.floorH, b.bayW, b.winW, b.winH], i * 4);
      st2.set([b.sill, b.gH, b.kind, b.i], i * 4);
      colr.set(b.color, i * 3);
    });
    geo.setAttribute('iSize', new THREE.InstancedBufferAttribute(size, 3));
    geo.setAttribute('iStyle', new THREE.InstancedBufferAttribute(st, 4));
    geo.setAttribute('iStyle2', new THREE.InstancedBufferAttribute(st2, 4));
    geo.setAttribute('iColor', new THREE.InstancedBufferAttribute(colr, 3));
    const lin = (h: string) => new THREE.Color(h);
    const common = () => ({
      uTime: { value: 0 },
      uLit: { value: 0.7 },
      uExposure: { value: 1 },
      uFog: { value: 0.006 },
      uStreet: { value: 1 },
      uSky: { value: 1 },
      uLamp: { value: lin(LD.lamplight).multiplyScalar(1.0) },
      uHaze: { value: lin('#1a1612').multiplyScalar(0.35) },
      uSodium: { value: lin('#FFB36B') },
      uCool: { value: lin('#5F7390') },
    });
    const hero = Array.from({ length: 8 }, (_, k) => {
      const c = heroCells[k];
      return c ? new THREE.Vector4(c.floor - 1, c.bay, 0, 1) : new THREE.Vector4(0, 0, 0, 0);
    });
    this.bmat = new THREE.ShaderMaterial({
      vertexShader: BLDG_VERT,
      fragmentShader: BLDG_FRAG,
      uniforms: { ...common(), uWallWet: { value: wallWetOn() ? WALL_WET.gain : 0 }, uRoomSpill: { value: roomSpillOn() ? new THREE.Vector3(ROOM_SPILL.sill, ROOM_SPILL.wall, ROOM_SPILL.reach) : new THREE.Vector3(0, 0, 0) }, uHero: { value: hero }, uHeroDoor: { value: heroDoor ? 1 : 0 }, uLantern: { value: new THREE.Vector4(0, 0, 0, 0) }, uLantern2: { value: new THREE.Vector4(0, 0, 0, 0) }, uMortarWet: { value: 0 }, uQuiet: { value: new THREE.Vector2(1, 0) }, uNoticeWet: { value: new THREE.Vector3(0, 0, 0) }, uNoticeBox: { value: new THREE.Vector4(0, 1, 0, 0) } },
    });
    const mesh = new THREE.InstancedMesh(geo, this.bmat, n);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    B.forEach((b, i) => {
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), b.side === 0 ? 0 : Math.PI);
      m.compose(new THREE.Vector3(b.x, 0, b.side === 0 ? 0 : STREET.W), q, new THREE.Vector3(1, 1, 1));
      mesh.setMatrixAt(i, m);
    });
    mesh.frustumCulled = false;
    this.group.add(mesh);

    this.gmat = new THREE.ShaderMaterial({
      vertexShader: /* glsl */ `varying vec3 vWorld; varying vec3 vP; void main(){ vP = position; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: GROUND_FRAG,
      uniforms: { ...common(), uW: { value: STREET.W }, uPave: { value: STREET.PAVE } },
    });
    const gg = new THREE.PlaneGeometry(520, STREET.W, 1, 1);
    gg.rotateX(-Math.PI / 2);
    gg.translate(0, 0, STREET.W / 2);
    const ground = new THREE.Mesh(gg, this.gmat);
    ground.frustumCulled = false;
    this.group.add(ground);
  }

  update(s: StreetState) {
    for (const mat of [this.bmat, this.gmat]) {
      const U = mat.uniforms;
      U.uTime.value = s.t;
      U.uLit.value = s.lit ?? 0.7;
      U.uExposure.value = s.exposure ?? 1;
      U.uFog.value = s.fog ?? 0.006;
      U.uStreet.value = s.street ?? 1;
      U.uSky.value = s.sky ?? 1;
    }
    const quiet = !!s.quiet && quietRoomsOn();
    (this.bmat.uniforms.uQuiet.value as THREE.Vector2).set(quiet ? QUIET_ROOMS.dim : 1, quiet ? QUIET_ROOMS.drawn : 0);
    const L = s.lantern;
    (this.bmat.uniforms.uLantern.value as THREE.Vector4).set(L?.x ?? 0, L?.y ?? 0, L?.z ?? 0, L?.power ?? 0);
    const L2 = s.lantern2;
    (this.bmat.uniforms.uLantern2.value as THREE.Vector4).set(L2?.x ?? 0, L2?.y ?? 0, L2?.z ?? 0, L2?.power ?? 0);
    this.bmat.uniforms.uMortarWet.value = L2?.mortar ?? 0;
    const NW = L2?.wet;
    (this.bmat.uniforms.uNoticeWet.value as THREE.Vector3).set(NW?.sheen ?? 0, NW?.ledge ?? 0, NW?.soak ?? 0);
    if (NW) (this.bmat.uniforms.uNoticeBox.value as THREE.Vector4).set(...NW.box);
  }
}
