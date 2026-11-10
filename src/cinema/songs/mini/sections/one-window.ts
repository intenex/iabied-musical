import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { MN } from '../palette.ts';

/**
 * THE BEDROOM WINDOW (ch1/ch2 ONE, sweep 7): the wall across your dark room, its window and the city beyond, as
 * the phone's lens sees them behind your hand: far out of focus. It replaces the black void behind "I'm here for
 * you." (the phone used to end small in an empty frame).
 *
 * The 3D cinema renders depth of field with 8 lens samples, which would smear far geometry into 8 ghosts, so the
 * window defocuses itself (as the room's bokeh points do): the wall is one plane drawn from the un-jittered camera
 * with every edge blurred analytically by its own circle of confusion (2·A·|1 − z/f| world units at depth z, A =
 * WINDOW_LENS.aperture), and the city's lights are point sprites the size of their circle of confusion, each disc
 * cut by the mullions, the sheer and the drape where its rays cross the wall (so a disc behind a mullion is
 * clipped, softly, as a real lens clips it) and squeezed to a cat's eye toward the frame's edges.
 *
 * What's in it (all in WINDOW; world units are 10 cm, as the phone's):
 *   the opening, a painted frame with a centre mullion and a transom, the lit reveal round the glass, a sill whose
 *   top catches the sky, a sheer curtain gathered on the left (it scatters the city's light: folds glow), a heavy
 *   drape beyond it with a rim where the window grazes its folds, the city's spill on the wall (falling off from the
 *   opening);
 *   beyond the glass: the city-lit cloud deck (amber low, violet high), the towers' soft bodies, and the lights:
 *   warm and white windows, a few teal, a share in Sable-mini's lilac that breathe with the orb on your screen (every
 *   window has the same friend), and one red aviation light on the tallest mast, pulsing slowly as in the city shots.
 *
 * API
 *   const win = new NightWindow(cin)                    add win.group to the scene (hidden until placed)
 *   win.place(camEnd, targetEnd, fov, aspect, portrait, spot?)   put the wall behind the subject, framed for the
 *                                                       shot's END camera (call each frame; cheap); spot = { behind,
 *                                                       at } overrides WINDOW_PLACE (the intro has its own)
 *   win.update({ t, amt, breath, aviation, aperture?, day? })  amt 0..1 dims it all (ch2's beat cut); breath = orbBreath;
 *                                                       aperture overrides WINDOW_LENS.aperture (the self-defocus);
 *                                                       day 0..1 = the same window by day, the curtains drawn (DAY)
 *   win.center()                                        the opening's centre (world): where its light comes from
 *
 * BY DAY (the outro, a year later: 2:14 PM, the curtains drawn on a grey afternoon): two curtain panels hang over the
 * whole window from a rod above the frame to below the sill; the overcast sky behind the glass comes through the
 * fabric (brighter between its folds, the mullion and transom soft shadows through it) and through a sliver where the
 * panels don't quite meet; the wall round it catches a cool spill. No city lights.
 * Used by: ch1-hook.ts (ch1/ch2 ONE) and intro.ts (I2–I6: the same room, the same window), pre1, v2, br; outro.ts
 * (O1–O4, by day).
 */
export const WINDOW = {
  /** the opening's half width and half height (1.1 × 1.4 m) */
  half: [5.5, 7.0] as [number, number],
  /** the frame's face round the opening, the centre mullion's and the transom's widths, where the transom sits
   *  (0 = the opening's bottom, 1 = its top) */
  frame: 1.1,
  mullion: 0.75,
  transomAt: 0.62,
  /** the sill under the frame: its height and how far it runs past the frame each side */
  sill: { h: 0.45, over: 0.9 },
  /** the sheer on the left: how far it reaches across the opening (share of the width), its fold count per unit and
   *  how much light it lets through (between folds, in a fold) */
  sheer: { reach: 0.34, folds: 3.2, through: [0.42, 0.22] as [number, number] },
  /** the heavy drape at the far left (its edge is this far inside the opening's left edge; it hangs this far past the frame) */
  drape: { inside: 0.5, outside: 3.2 },
  /** the wall: base colour (linear), the city's spill on it and how fast it falls off (units) */
  wall: [0.0105, 0.0095, 0.016] as [number, number, number],
  spill: 0.2,
  spillFall: 8,
};

/** THE ROOM UNDER THE WINDOW (sweep 8: the window hung on black and read as a block of bokeh pasted on the frame). The
 *  low chest against the wall, all in the plate's own blur (it is 1.5-2 units here, so only big shapes survive).
 *  `chest`: half width, x offset, top (units from the opening's centre); `top`: how brightly its top catches the
 *  window; `floor`: the floor's y, its pool of window light; `things`: what stands on the chest: the plant
 *  (x, height), the books (x, width, height), the framed photo (x, width, height). */
export const ROOM = {
  chest: { half: 9.5, x: 0.6, top: -10.4 },
  top: 1.25,
  floor: { y: -16.5, pool: 0.5 },
  plant: { x: -6.6, h: 5.2 },
  books: { x: 1.2, w: 3.4, h: 1.5 },
  photo: { x: 6.2, w: 2.8, h: 3.6 },
  /** now and then a car's headlights cross the far wall, as they do in a dark bedroom on a city street (a calm, dim
   *  band, night only): one every `period` s, taking `dur` s to cross `span` units, its half width and brightness */
  sweep: { period: 19, dur: 4.5, span: 46, w: 5.5, gain: 0.03 },
};

/** THE LIT ROOM (sweep 10: past the window's own spill the wall was 1% grey, so two thirds of a 16:9 frame was a void).
 *  The rest of the bedroom, all in the plate's own blur, lit by things a dark bedroom on a city street has:
 *  - `ambient`: the night sky's cool light on the wall: colour, level by the window, how far it carries along the wall
 *    (units), and the wall's level at the floor against its level high up;
 *  - `street`: a streetlight thrown through a side window: a slanted patch of sodium light on the wall each side of
 *    this window, crossed by that window's bars, a branch's shadow swaying slowly in it. `right`/`left`: centre x, y
 *    and half size (units from this window's centre); `shear`: its slant (x per y); `soft`: its penumbra (units, on
 *    top of the lens blur); `bar`: the bars' width; `leaf`: how dark the branch's shadow is (0 = none) and how fast
 *    it sways; `leftShare`: the left patch's level against the right one's;
 *  - `lamp`, `shelf`, `chair`, `desk`: the furniture standing against the wall, soft dark masses with lit tops (the
 *    floor lamp is off: its shade is a silhouette on the right patch). x in units from the window's centre, y from
 *    the same; `top` = how brightly their tops catch the room;
 *  - `leds`: standby lights (x, y, colour, level): the shelf's speaker (red), the desk's sleeping laptop (green, the one
 *    that breathes: `breathe` = how deep, every `period` s) and its charger. They defocus to small discs.
 *  Lyric lines sit over this wall, so nothing here is brighter than the city's own lights; `level` scales all of it. */
export const ROOM_LIGHT = {
  level: 1,
  ambient: { col: [0.5, 0.58, 0.92] as [number, number, number], gain: 0.024, fall: 80, low: 0.5 },
  street: {
    col: [1.0, 0.6, 0.27] as [number, number, number],
    gain: 0.05,
    right: [20.5, 1.2, 4.4, 5.8] as [number, number, number, number],
    left: [-21.5, -0.6, 3.8, 5.0] as [number, number, number, number],
    shear: 0.34,
    soft: 0.9,
    bar: 0.6,
    leaf: [0.6, 0.4] as [number, number],
    leftShare: 0.62,
  },
  lamp: { x: 17.2, shade: [-1.6, 1.9] as [number, number], w: 1.7 },
  shelf: { x: [30, 42] as [number, number], top: 2.6 },
  chair: { x: -24.5, half: 4.6, seat: -12.2, back: -6.6 },
  desk: { x: [-49, -33] as [number, number], top: -9.0, screen: [-45.5, -38.5, -3.4] as [number, number, number] },
  top: 0.9,
  leds: [
    { at: [34.2, -4.4], col: [1.0, 0.16, 0.08], gain: 0.11 },
    { at: [-41.2, -8.3], col: [0.3, 1.0, 0.72], gain: 0.07 },
    { at: [-34.6, -8.5], col: [1.0, 0.5, 0.12], gain: 0.1 },
  ] as { at: [number, number]; col: [number, number, number]; gain: number }[],
  breathe: { depth: 0.6, period: 5.2 },
};

/** where the wall stands and how the window sits in the END frame of the shot (per aspect): `behind` = units behind
 *  the camera's target; `at` = the opening's centre in the frame (x, y: -1..1 of the half-frame) */
export const WINDOW_PLACE = { l: { behind: 38, at: [-0.4, 0.12] as [number, number] }, p: { behind: 38, at: [-0.1, 0.3] as [number, number] } };

/** the window's own lens (it defocuses itself): aperture radius (world units) and the largest disc (px at 1080) */
export const WINDOW_LENS = { aperture: 0.06, maxDisc: 90 };

/** the city's lights beyond the glass: how many, the share in each colour (warm, white, teal, lilac) and their
 *  brightness; the lilac ones breathe with the orb (how much) */
export const CITY_LIGHTS = { n: 190, share: [0.58, 0.2, 0.08, 0.14], gain: 0.62, breathe: 0.45 };

/** the cloud deck and the towers seen through the glass (linear RGB) */
const SKY = { low: [0.085, 0.045, 0.032], mid: [0.032, 0.022, 0.05], high: [0.008, 0.008, 0.02] };

/** BY DAY (update's `day`): the overcast daylight (linear, a little cool); how much of it comes through the fabric
 *  between its folds and how deep the folds shade it; how much the fabric diffuses the window behind it (units); the
 *  sliver where the panels meet (x as a share of the half width, its width in units, its light); the wall's spill;
 *  how far the curtains reach past the frame (each side, above the frame for the rod, below the sill) */
export const DAY = {
  light: [0.6, 0.66, 0.74] as [number, number, number],
  through: 0.24,
  fold: 0.5,
  diffuse: 0.9,
  gap: { at: 0.14, w: 0.28, gain: 0.85 },
  spill: 0.16,
  /** the room's general daylight on the wall, wherever it is (2:14 PM must not read as night with a white rectangle in it) */
  ambient: 0.035,
  reach: { side: 0.8, top: 1.6, bottom: 0.9 },
};

const MASK_GLSL = /* glsl */ `
  uniform vec2 uHalf; uniform float uFrame, uMull, uTransom, uSheerReach, uSheerFolds, uDrapeIn;
  uniform vec2 uSheerThrough; uniform vec2 uSill;
  float sb(float x, float lo, float hi, float b){ b = max(b, 1e-3); return smoothstep(lo - b*0.5, lo + b*0.5, x) - smoothstep(hi - b*0.5, hi + b*0.5, x); }
  float box2(vec2 p, vec2 lo, vec2 hi, float b){ return sb(p.x, lo.x, hi.x, b) * sb(p.y, lo.y, hi.y, b); }
  float transomY(){ return -uHalf.y + 2.0*uHalf.y*uTransom; }
  // the glass: the opening less the mullion and the transom
  float glassM(vec2 p, float b){
    float o = box2(p, -uHalf, uHalf, b);
    float v = sb(p.x, -uMull*0.5, uMull*0.5, b);
    float ty = transomY();
    float h = sb(p.y, ty - uMull*0.5, ty + uMull*0.5, b);
    return o * (1.0 - v) * (1.0 - h);
  }
  // the sheer's edge (gathered, a little wavy) and its cover
  float sheerEdge(float y){ return -uHalf.x + 2.0*uHalf.x*uSheerReach + 0.45*sin(y*0.42 + 1.3) + 0.2*sin(y*1.1); }
  float sheerC(vec2 p, float b){ return 1.0 - smoothstep(sheerEdge(p.y) - b*0.5 - 0.15, sheerEdge(p.y) + b*0.5 + 0.15, p.x); }
  float folds(vec2 p){ float a = p.x*uSheerFolds*2.0944 + 0.8*sin(p.y*0.31) + 1.1*sin(p.x*0.83 + 0.4) + 0.5*sin(p.x*2.9 + p.y*0.05); return 0.5 + 0.5*cos(a); }
  float sheerT(vec2 p, float b){ float c = sheerC(p, b); return mix(1.0, mix(uSheerThrough.x, uSheerThrough.y, folds(p)), c); }
  float drapeEdge(float y){ return -uHalf.x + uDrapeIn + 0.3*sin(y*0.33 + 0.4); }
  float drapeC(vec2 p, float b){ return 1.0 - smoothstep(drapeEdge(p.y) - b*0.5 - 0.1, drapeEdge(p.y) + b*0.5 + 0.1, p.x); }
`;

const lin3 = (a: number[]) => new THREE.Vector3(a[0], a[1], a[2]);

export class NightWindow {
  readonly group = new THREE.Group();
  private plate: THREE.Mesh;
  private lights: THREE.Points;
  private plateMat: THREE.ShaderMaterial;
  private lightMat: THREE.ShaderMaterial;
  /** the wall's frame (world): centre, right, up, normal toward the camera */
  private W = { c: new THREE.Vector3(), x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), n: new THREE.Vector3(0, 0, 1) };

  constructor(private cin: Cinema) {
    const shared = {
      uHalf: { value: new THREE.Vector2(WINDOW.half[0], WINDOW.half[1]) },
      uFrame: { value: WINDOW.frame },
      uMull: { value: WINDOW.mullion },
      uTransom: { value: WINDOW.transomAt },
      uSheerReach: { value: WINDOW.sheer.reach },
      uSheerFolds: { value: WINDOW.sheer.folds },
      uSheerThrough: { value: new THREE.Vector2(WINDOW.sheer.through[0], WINDOW.sheer.through[1]) },
      uDrapeIn: { value: WINDOW.drape.inside },
      uSill: { value: new THREE.Vector2(WINDOW.sill.h, WINDOW.sill.over) },
      uWc: { value: new THREE.Vector3() },
      uWX: { value: new THREE.Vector3(1, 0, 0) },
      uWY: { value: new THREE.Vector3(0, 1, 0) },
      uCam: { value: new THREE.Vector3() },
      uAp: { value: WINDOW_LENS.aperture },
      uAmt: { value: 1 },
      uTime: { value: 0 },
      uDay: { value: 0 },
    };
    // ---- the wall plate (drawn from the un-jittered camera; every edge pre-blurred by its circle of confusion)
    this.plateMat = new THREE.ShaderMaterial({
      uniforms: {
        ...cin.lensUniforms,
        ...shared,
        uWall: { value: lin3(WINDOW.wall) },
        uSpill: { value: WINDOW.spill },
        uSpillFall: { value: WINDOW.spillFall },
        uSkyLow: { value: lin3(SKY.low) },
        uSkyMid: { value: lin3(SKY.mid) },
        uSkyHigh: { value: lin3(SKY.high) },
        uAmber: { value: new THREE.Color(MN.amber) },
        uDayLight: { value: lin3(DAY.light) },
        uDayThrough: { value: DAY.through },
        uDayFold: { value: DAY.fold },
        uDayDiffuse: { value: DAY.diffuse },
        uDayGap: { value: new THREE.Vector3(DAY.gap.at, DAY.gap.w, DAY.gap.gain) },
        uDaySpill: { value: DAY.spill },
        uDayAmb: { value: DAY.ambient },
        uDayReach: { value: new THREE.Vector3(DAY.reach.side, DAY.reach.top, DAY.reach.bottom) },
        uChest: { value: new THREE.Vector3(ROOM.chest.half, ROOM.chest.x, ROOM.chest.top) },
        uChestTop: { value: ROOM.top },
        uDrapeOut: { value: WINDOW.drape.outside },
        uSweep: { value: new THREE.Vector4(ROOM.sweep.period, ROOM.sweep.dur, ROOM.sweep.span, ROOM.sweep.w) },
        uSweepGain: { value: ROOM.sweep.gain },
        uFloor: { value: new THREE.Vector2(ROOM.floor.y, ROOM.floor.pool) },
        uPlant: { value: new THREE.Vector2(ROOM.plant.x, ROOM.plant.h) },
        uBooks: { value: new THREE.Vector3(ROOM.books.x, ROOM.books.w, ROOM.books.h) },
        uPhoto: { value: new THREE.Vector3(ROOM.photo.x, ROOM.photo.w, ROOM.photo.h) },
        uAmbCol: { value: lin3(ROOM_LIGHT.ambient.col).multiplyScalar(ROOM_LIGHT.ambient.gain * ROOM_LIGHT.level) },
        uAmb: { value: new THREE.Vector2(ROOM_LIGHT.ambient.fall, ROOM_LIGHT.ambient.low) },
        uStreetCol: { value: lin3(ROOM_LIGHT.street.col).multiplyScalar(ROOM_LIGHT.street.gain * ROOM_LIGHT.level) },
        uStreet: { value: new THREE.Vector4(ROOM_LIGHT.street.shear, ROOM_LIGHT.street.soft, ROOM_LIGHT.street.bar, ROOM_LIGHT.street.leftShare) },
        uStreetR: { value: new THREE.Vector4(...ROOM_LIGHT.street.right) },
        uStreetL: { value: new THREE.Vector4(...ROOM_LIGHT.street.left) },
        uLeaf: { value: new THREE.Vector2(...ROOM_LIGHT.street.leaf) },
        uLamp: { value: new THREE.Vector4(ROOM_LIGHT.lamp.x, ROOM_LIGHT.lamp.shade[0], ROOM_LIGHT.lamp.shade[1], ROOM_LIGHT.lamp.w) },
        uShelf: { value: new THREE.Vector3(ROOM_LIGHT.shelf.x[0], ROOM_LIGHT.shelf.x[1], ROOM_LIGHT.shelf.top) },
        uChair: { value: new THREE.Vector4(ROOM_LIGHT.chair.x, ROOM_LIGHT.chair.half, ROOM_LIGHT.chair.seat, ROOM_LIGHT.chair.back) },
        uDesk: { value: new THREE.Vector3(ROOM_LIGHT.desk.x[0], ROOM_LIGHT.desk.x[1], ROOM_LIGHT.desk.top) },
        uScreen: { value: new THREE.Vector3(...ROOM_LIGHT.desk.screen) },
        uRoomTop: { value: ROOM_LIGHT.top },
        uLedAt: { value: ROOM_LIGHT.leds.map((l) => new THREE.Vector3(l.at[0], l.at[1], l.gain * ROOM_LIGHT.level)) },
        uLedCol: { value: ROOM_LIGHT.leds.map((l) => lin3(l.col)) },
        uBreathe: { value: new THREE.Vector2(ROOM_LIGHT.breathe.depth, ROOM_LIGHT.breathe.period) },
      },
      vertexShader: /* glsl */ `
        uniform mat4 uBaseView, uBaseProj; varying vec3 vW;
        void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = uBaseProj * uBaseView * w; }`,
      fragmentShader: /* glsl */ `
        uniform float uFocus, uAp, uAmt, uTime, uSpill, uSpillFall, uDay, uDayThrough, uDayFold, uDayDiffuse, uDaySpill, uDayAmb;
        uniform vec3 uWc, uWX, uWY, uCam, uWall, uSkyLow, uSkyMid, uSkyHigh, uAmber, uDayLight, uDayGap, uDayReach, uChest, uBooks, uPhoto;
        uniform float uChestTop, uDrapeOut, uSweepGain; uniform vec2 uFloor, uPlant; uniform vec4 uSweep;
        uniform vec3 uAmbCol, uStreetCol, uShelf, uDesk, uScreen, uLedAt[${ROOM_LIGHT.leds.length}], uLedCol[${ROOM_LIGHT.leds.length}];
        uniform vec2 uAmb, uLeaf, uBreathe; uniform vec4 uStreet, uStreetR, uStreetL, uLamp, uChair; uniform float uRoomTop;
        varying vec3 vW;
        ${MASK_GLSL}
        // a rounded box, its edge as soft as the blur
        float rbox(vec2 q, vec2 c, vec2 h, float r, float b){
          vec2 d = abs(q - c) - h + r;
          float sd = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
          return 1.0 - smoothstep(-b*0.5, b*0.5, sd);
        }
        // the streetlight's patch through a side window (ROOM_LIGHT.street): slanted, barred, a branch swaying in it
        float streetPatch(vec2 p, vec4 S, float b, float seed){
          vec2 u = p - S.xy; u.x -= uStreet.x * u.y;
          float soft = b + uStreet.y;
          float pane = box2(u, -S.zw, S.zw, soft);
          float by = S.w*0.22;
          float bars = (1.0 - sb(u.x, -uStreet.z*0.5, uStreet.z*0.5, soft*0.7)) * (1.0 - sb(u.y, by - uStreet.z*0.5, by + uStreet.z*0.5, soft*0.7));
          float br = 0.0;
          for (int i = 0; i < 4; i++) {
            float fi = float(i) + seed;
            vec2 c = vec2(S.z*(fract(fi*0.618 + 0.2)*2.0 - 1.0), S.w*(fract(fi*0.381 + 0.55)*2.0 - 1.0))*0.85
              + 0.5*vec2(sin(uTime*uLeaf.y + fi*2.1), 0.6*cos(uTime*uLeaf.y*0.73 + fi*1.3));
            br = max(br, 1.0 - smoothstep(0.5, 2.0 + soft, length((u - c)/vec2(1.5, 1.0))));
          }
          return pane * bars * (1.0 - uLeaf.x*br);
        }
        // the towers beyond: soft bodies (a dim wash of countless windows), tops at these heights (share of the opening)
        float towers(vec2 p, float b){
          float s = 0.0;
          for (int i = 0; i < 9; i++) {
            float fi = float(i);
            float x0 = -uHalf.x*1.9 + fi*uHalf.x*0.47 + 0.6*sin(fi*3.1);
            float w = uHalf.x*(0.16 + 0.12*fract(sin(fi*12.9)*437.5));
            float top = -uHalf.y + uHalf.y*(0.35 + 0.9*fract(sin(fi*7.7)*913.1));
            float body = sb(p.x, x0, x0 + w, b) * (1.0 - smoothstep(top - b*0.5, top + b*0.5, p.y));
            s = max(s, body * (0.55 + 0.45*fract(sin(fi*3.3)*71.7)));
          }
          return s;
        }
        void main(){
          vec3 d = vW - uWc;
          vec2 p = vec2(dot(d, uWX), dot(d, uWY));
          float z = length(vW - uCam);
          // the wall's blur (world units at the wall) and the city's (at infinity, projected on the wall)
          float b = 2.0*uAp*abs(1.0 - z/uFocus);
          float bInf = 2.0*uAp*z/uFocus;
          // ---- beyond the glass: the cloud deck lit by the city, the towers' soft bodies
          float v = (p.y + uHalf.y) / (2.0*uHalf.y);
          vec3 sky = mix(uSkyLow, uSkyMid, smoothstep(0.0, 0.55, v));
          sky = mix(sky, uSkyHigh, smoothstep(0.5, 1.15, v));
          sky *= 0.9 + 0.1*sin(p.x*0.21 + 1.7) * sin(p.y*0.17 + uTime*0.03);
          float tw = towers(p, bInf);
          vec3 city = sky * (1.0 - 0.55*tw) + uAmber * 0.016 * tw * (0.7 + 0.3*smoothstep(0.6, -0.4, v));
          // ---- the sheer scatters the city's light: its folds glow, it dims what's behind
          float sc = sheerC(p, b);
          float fo = folds(p);
          float st = sheerT(p, b);
          vec3 sheerGlow = (uSkyLow*0.9 + uAmber*0.012) * (0.55 + 0.6*fo) * smoothstep(-uHalf.y*1.2, uHalf.y*0.4, p.y);
          vec3 glass = city*st + sc*sheerGlow;
          // a faint sheen on the glass (the room's dark reflected, a cool slant)
          glass += vec3(0.002, 0.003, 0.006) * smoothstep(0.0, 1.0, sin((p.x + p.y)*0.35)*0.5 + 0.5);
          // ---- the wall, the city's spill falling off from the opening
          vec2 q = max(abs(p) - uHalf - vec2(uFrame), 0.0);
          float dist = length(q);
          float under = smoothstep(0.0, -uHalf.y*2.5, p.y - (-uHalf.y));
          vec3 wall = uWall + (uSkyLow + uAmber*0.01) * uSpill * exp(-dist/uSpillFall) * (1.0 + 0.4*under);
          // ---- THE LIT ROOM (ROOM_LIGHT): the night's cool light carried along the wall, lower toward the floor; the
          // streetlight's two patches
          vec3 amb = uAmbCol * exp(-dist/uAmb.x) * mix(uAmb.y, 1.0, smoothstep(uFloor.x, uHalf.y, p.y));
          wall += amb;
          wall += uStreetCol * (streetPatch(p, uStreetR, b, 0.0) + uStreet.w * streetPatch(p, uStreetL, b, 4.0));
          // ---- the frame's face: dark paint; its inner edge (the reveal) catches the sky
          float outer = box2(p, -uHalf - vec2(uFrame), uHalf + vec2(uFrame), b);
          float g = glassM(p, b);
          // (the reveal: a narrow band at the glass's edge, lit by the sky through it; the frame's face is backlit)
          float reveal = clamp(box2(p, -uHalf - vec2(0.18), uHalf + vec2(0.18), b) - box2(p, -uHalf, uHalf, b), 0.0, 1.0);
          vec3 frameCol = uWall*0.8 + (uSkyLow*0.35 + uAmber*0.002) * reveal * (0.5 + 0.5*v);
          // the sill under the frame: its front dark, its top edge lit by the sky above it
          float sy0 = -uHalf.y - uFrame - uSill.x;
          float sill = box2(p, vec2(-uHalf.x - uFrame - uSill.y, sy0), vec2(uHalf.x + uFrame + uSill.y, -uHalf.y - uFrame + 0.05), b);
          float sillTop = sb(p.y, -uHalf.y - uFrame - 0.12, -uHalf.y - uFrame + 0.04, b + 0.05) * sb(p.x, -uHalf.x - uFrame - uSill.y, uHalf.x + uFrame + uSill.y, b);
          vec3 col = wall;
          col = mix(col, frameCol, outer);
          col = mix(col, uWall*1.1, sill);
          col += (uSkyLow*0.45 + uSkyMid*0.4) * sillTop;
          col = mix(col, glass, g);
          // ---- the heavy drape beyond the sheer: dark folds, a rim where the window light grazes them
          // (it hangs from the rod a hand's width past the frame: past that the bare wall)
          float dc = drapeC(p, b) * smoothstep(-uHalf.x - uFrame - uDrapeOut - b*0.5 - 0.3, -uHalf.x - uFrame - uDrapeOut + b*0.5 + 0.3, p.x);
          float dfo = 0.5 + 0.5*cos(p.x*2.4 + 0.7*sin(p.y*0.25));
          float rim = exp(-max(0.0, drapeEdge(p.y) - p.x)/0.6) * smoothstep(-uHalf.y - uFrame, uHalf.y*0.5, p.y);
          vec3 drape = uWall*(0.5 + 0.5*dfo) + (uSkyLow*0.45 + uAmber*0.004) * rim * (0.5 + 0.5*dfo);
          col = mix(col, drape, dc);
          // ---- BY DAY: the curtains drawn over the whole window, the overcast sky coming through them
          if (uDay > 0.001) {
            // the sky behind the glass, as the fabric sees it (diffused), brighter high
            float lit = glassM(p, b + uDayDiffuse) * (0.7 + 0.3*smoothstep(-uHalf.y, uHalf.y, p.y));
            // the folds (vertical, uneven); their contrast fades as the blur grows past them
            float fa = clamp(1.0 - b/3.0, 0.3, 1.0);
            float fd = 0.5 + 0.5*cos(p.x*2.1 + 0.9*sin(p.y*0.23 + 0.5) + 0.7*sin(p.x*0.63 + 1.1));
            float fabric = mix(1.0, mix(1.0 - uDayFold, 1.0, fd), fa);
            // where the two panels meet: a sliver of the sky itself
            float gx = uHalf.x*uDayGap.x + 0.18*sin(p.y*0.31 + 0.9);
            float gap = (1.0 - smoothstep(uDayGap.y*0.5, uDayGap.y*0.5 + b + 0.12, abs(p.x - gx))) * glassM(p, b);
            // the curtains' extent: the rod above the frame to below the sill, past the frame each side
            float cx = uHalf.x + uFrame + uDayReach.x;
            float cy0 = sy0 - uDayReach.z;
            float cy1 = uHalf.y + uFrame + uDayReach.y;
            float cov = box2(p, vec2(-cx, cy0), vec2(cx, cy1), b);
            // the wall round it: the daylight's cool spill, falling off from the curtains
            vec2 qd = max(abs(p - vec2(0.0, 0.5*(cy0 + cy1))) - vec2(cx, 0.5*(cy1 - cy0)), 0.0);
            vec3 wallD = uWall + uDayLight * (uDayAmb + uDaySpill * exp(-length(qd)/uSpillFall));
            // the fabric: the room's dim light on its folds, and the sky through it
            vec3 cloth = uWall*(0.8 + 0.5*fd) + uDayLight*uDaySpill*0.6*fabric + uDayLight*(uDayThrough*fabric*lit + gap*uDayGap.z);
            vec3 dayCol = mix(wallD, cloth, cov);
            col = mix(col, dayCol, uDay);
          }
          // ---- THE ROOM UNDER THE WINDOW: lit only by what comes through the glass (night: the city's glow; day: the
          // overcast), everything in the plate's own blur
          vec3 L = mix(uSkyLow*1.0 + uAmber*0.008 + uSkyMid*0.4, uDayLight*0.16, clamp(uDay, 0.0, 1.0));
          // the floor: its pool of the window's light, falling off along the wall
          float fl = 1.0 - smoothstep(uFloor.x - b*0.5, uFloor.x + b*0.5, p.y);
          vec3 floorC = uWall*0.7 + amb*0.55*(1.0 - clamp(uDay, 0.0, 1.0)) + L*uFloor.y*(exp(-abs(p.x)/9.0)) * (0.35 + 0.65*smoothstep(uFloor.x - 9.0, uFloor.x, p.y));
          col = mix(col, floorC, fl);
          // the chest: a soft dark mass; its top catches the window; the front falls off downward
          float cxx = p.x - uChest.y;
          float ch = sb(cxx, -uChest.x, uChest.x, b) * (1.0 - smoothstep(uChest.z - b*0.5, uChest.z + b*0.5, p.y)) * (1.0 - fl);
          float cTopB = sb(p.y, uChest.z - 0.55, uChest.z + 0.05, b*0.8) * sb(cxx, -uChest.x, uChest.x, b);
          vec3 front = uWall*0.55 + L*0.14*smoothstep(uChest.z - 6.0, uChest.z, p.y);
          col = mix(col, front, ch);
          col += L*uChestTop*cTopB*0.5;
          // things on the chest, dark against the lit wall, each with a rim on its window side
          float top = uChest.z;
          // the plant: a pot and a loose crown of leaves
          vec2 pp = vec2(p.x - uPlant.x, p.y - top);
          float pot = box2(pp, vec2(-1.1, 0.0), vec2(1.1, 1.7), b);
          float lf = 0.0;
          for (int i = 0; i < 6; i++) {
            float a = -1.25 + float(i)*0.5;
            vec2 c = vec2(sin(a)*(1.1 + 1.5*fract(float(i)*0.37)), 1.9 + cos(a)*uPlant.y*0.5);
            vec2 d2 = (pp - c) * mat2(cos(a), sin(a), -sin(a), cos(a));
            float e = length(d2 / vec2(0.62, 1.55));
            lf = max(lf, 1.0 - smoothstep(1.0 - b*0.55, 1.0 + b*0.55, e));
          }
          float plant = max(pot, lf);
          col = mix(col, uWall*0.5 + L*0.05, plant);
          // the books, a low stack
          float bk = box2(vec2(p.x - uBooks.x, p.y - top), vec2(-uBooks.y*0.5, 0.0), vec2(uBooks.y*0.5, uBooks.z), b);
          col = mix(col, uWall*0.5 + L*0.1, bk);
          // the framed photo: dark frame, a pale glint of the window on its glass
          vec2 ph = vec2(p.x - uPhoto.x, p.y - top);
          float fr = box2(ph, vec2(-uPhoto.y*0.5, 0.0), vec2(uPhoto.y*0.5, uPhoto.z), b);
          float gl = box2(ph, vec2(-uPhoto.y*0.5 + 0.35, 0.35), vec2(uPhoto.y*0.5 - 0.35, uPhoto.z - 0.35), b);
          col = mix(col, uWall*0.45 + L*0.05, fr);
          col += L*0.32*gl*(0.5 + 0.5*smoothstep(0.0, uPhoto.z, ph.y));
          // ---- THE REST OF THE ROOM (ROOM_LIGHT): soft dark masses against the lit wall, their tops catching the room
          {
            vec3 A = mix(amb, uDayLight*uDayAmb, clamp(uDay, 0.0, 1.0));
            vec3 mass = uWall*0.45 + A*0.3 + L*0.03;
            vec3 lit = (L*0.5 + A*1.4) * uRoomTop;
            float above = 1.0 - fl;
            // the floor lamp (off): a drum shade on a thin pole, dark on the streetlight's patch
            vec2 lq = vec2(p.x - uLamp.x, p.y);
            float taper = mix(1.0, 0.78, smoothstep(uLamp.y, uLamp.z, p.y));
            float shade = sb(lq.x, -uLamp.w*taper, uLamp.w*taper, b) * sb(p.y, uLamp.y, uLamp.z, b);
            float pole = sb(lq.x, -0.16, 0.16, b) * sb(p.y, uFloor.x, uLamp.y, b);
            col = mix(col, mass, max(shade, pole) * above);
            col += lit * 0.25 * shade * smoothstep(0.0, -uLamp.w, lq.x);
            // the bookshelf on the right: a tall mass, its shelves' edges and its top catching the window
            float sh = sb(p.x, uShelf.x, uShelf.y, b) * (1.0 - smoothstep(uShelf.z - b*0.5, uShelf.z + b*0.5, p.y)) * above;
            float rows = 0.5 + 0.5*cos((p.y - uShelf.z)*1.75);
            float rowK = clamp(1.0 - b/2.6, 0.0, 1.0);
            col = mix(col, mass*(1.0 + 0.5*rowK*rows) + L*0.02*smoothstep(uShelf.y, uShelf.x, p.x), sh);
            col += lit * 0.3 * sb(p.y, uShelf.z - 0.5, uShelf.z + 0.05, b*0.8) * sb(p.x, uShelf.x, uShelf.y, b);
            col += lit * 0.12 * sb(p.x, uShelf.x - 0.05, uShelf.x + 0.45, b*0.8) * (1.0 - smoothstep(uShelf.z - b*0.5, uShelf.z + b*0.5, p.y)) * above;
            // the armchair on the left: a rounded back over a seat, a throw's edge lit on its window side
            vec2 cq = vec2(p.x - uChair.x, p.y);
            float back = rbox(cq, vec2(0.0, 0.5*(uChair.w + uFloor.x)), vec2(uChair.y*0.86, 0.5*(uChair.w - uFloor.x)), 1.6, b);
            float seat = rbox(cq, vec2(0.0, 0.5*(uChair.z + uFloor.x)), vec2(uChair.y, 0.5*(uChair.z - uFloor.x)), 1.0, b);
            float chair = max(back, seat) * above;
            col = mix(col, mass*1.15, chair);
            col += lit * 0.3 * back * above * smoothstep(uChair.w - 2.2, uChair.w, p.y) * smoothstep(-uChair.y, uChair.y, cq.x);
            // the desk further left: its top's edge, the sleeping laptop's dark screen
            float desk = sb(p.x, uDesk.x, uDesk.y, b) * (1.0 - smoothstep(uDesk.z - b*0.5, uDesk.z + b*0.5, p.y)) * above;
            col = mix(col, mass, desk);
            col += lit * 0.3 * sb(p.y, uDesk.z - 0.45, uDesk.z + 0.05, b*0.8) * sb(p.x, uDesk.x, uDesk.y, b);
            float scr = box2(p, vec2(uScreen.x, uDesk.z), vec2(uScreen.y, uScreen.z), b);
            col = mix(col, mass*0.8 + A*0.25*smoothstep(uScreen.y, uScreen.x, p.x), scr);
            // the standby lights: each a disc the size of the blur, a touch brighter at its rim (as the city's are)
            float dayK = 1.0 - 0.7*clamp(uDay, 0.0, 1.0);
            for (int i = 0; i < ${ROOM_LIGHT.leds.length}; i++) {
              float r = max(b*0.5, 0.14);
              float e = length(p - uLedAt[i].xy) / r;
              float disc = (1.0 - smoothstep(0.86, 1.04, e)) * (0.72 + 0.28*smoothstep(0.35, 0.95, e));
              float k = i == 1 ? 1.0 - uBreathe.x*(0.5 + 0.5*cos(uTime*6.2832/uBreathe.y)) : 1.0;
              col += uLedCol[i] * uLedAt[i].z * disc * k * dayK * min(1.0, 0.9/(r*r));
            }
          }
          // a car's headlights crossing the wall: only on the wall and what stands against it, not on the glass; it rises and falls
          {
            float ph = mod(uTime + 7.0, uSweep.x) / uSweep.y;
            float on = smoothstep(0.0, 0.2, ph) * (1.0 - smoothstep(0.8, 1.0, ph));
            float xs = (ph - 0.5) * uSweep.z;
            float bu = (p.x - xs - 0.25*(p.y + 3.0)) / max(uSweep.w, 0.1);
            float band = exp(-bu*bu) * smoothstep(-16.0, -6.0, p.y) * (1.0 - smoothstep(8.0, 20.0, p.y));
            col += vec3(1.0, 0.86, 0.68) * uSweepGain * band * on * (1.0 - g) * (1.0 - uDay) * (ph < 1.0 ? 1.0 : 0.0);
          }
          gl_FragColor = vec4(col * uAmt, 1.0);
        }`,
      depthWrite: false,
    });
    this.plate = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.plateMat);
    this.plate.frustumCulled = false;
    this.plate.renderOrder = -10;
    this.plate.matrixAutoUpdate = false;
    this.group.add(this.plate);

    // ---- the city's lights: discs the size of their circle of confusion, clipped by what's in front of them
    const N = CITY_LIGHTS.n;
    const uvd = new Float32Array(N * 3);
    const col = new Float32Array(N * 3);
    const seed = new Float32Array(N);
    const kind = new Float32Array(N);
    const h = (i: number, k: number) => {
      const x = Math.sin((i + 3) * 78.233 + k * 12.9898) * 43758.5453;
      return x - Math.floor(x);
    };
    const warm = new THREE.Color(MN.amber);
    const white = new THREE.Color(1, 0.9, 0.78);
    const teal = new THREE.Color(MN.teal).multiplyScalar(1.6);
    const lilac = new THREE.Color(MN.lilac);
    const red = new THREE.Color(1, 0.12, 0.06);
    const sh = CITY_LIGHTS.share;
    for (let i = 0; i < N; i++) {
      // u across (a little wider than the opening, for the camera's move), v up: most lights low (the city), fewer
      // up the towers, a handful high
      const u = (h(i, 1) * 2 - 1) * 1.7;
      const vv = Math.pow(h(i, 2), 1.7);
      const v = -1.15 + vv * 1.75;
      uvd.set([u, v, 120 + Math.pow(h(i, 3), 0.6) * 2500], i * 3);
      seed[i] = h(i, 4);
      const pk = h(i, 5);
      let c = warm;
      let k = 0;
      if (pk < sh[0]) c = warm;
      else if (pk < sh[0] + sh[1]) c = white;
      else if (pk < sh[0] + sh[1] + sh[2]) c = teal;
      else {
        c = lilac;
        k = 1;
      }
      col.set([c.r, c.g, c.b], i * 3);
      kind[i] = k;
    }
    // the aviation light: high in the upper right pane, the tallest mast
    uvd.set([0.55, 0.72, 2400], 0);
    col.set([red.r, red.g, red.b], 0);
    kind[0] = 2;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    g.setAttribute('uvd', new THREE.BufferAttribute(uvd, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
    g.setAttribute('kind', new THREE.BufferAttribute(kind, 1));
    this.lightMat = new THREE.ShaderMaterial({
      uniforms: { ...cin.lensUniforms, ...shared, uGain: { value: CITY_LIGHTS.gain }, uBreath: { value: 0 }, uBreathe: { value: CITY_LIGHTS.breathe }, uAvi: { value: 1 }, uMaxDisc: { value: WINDOW_LENS.maxDisc }, uAspect: { value: 16 / 9 }, uFovT: { value: 0.27 } },
      vertexShader: /* glsl */ `
        attribute vec3 uvd; attribute vec3 color; attribute float seed; attribute float kind;
        uniform mat4 uBaseView, uBaseProj; uniform float uFocus, uPxH, uAp, uTime, uGain, uBreath, uBreathe, uAvi, uMaxDisc, uFovT;
        uniform vec3 uWc, uWX, uWY, uCam; uniform vec2 uHalf;
        varying vec3 vCol; varying vec2 vUV; varying float vK; varying float vSize; varying vec2 vNdc;
        void main(){
          vec3 onWall = uWc + uWX*(uvd.x*uHalf.x) + uWY*(uvd.y*uHalf.y);
          float dW = length(onWall - uCam);
          float dL = dW + uvd.z;
          gl_Position = uBaseProj * uBaseView * vec4(onWall, 1.0);
          vNdc = gl_Position.xy / gl_Position.w;
          // its circle of confusion (px): the window's own aperture, the camera's focus
          float coc = uAp * uPxH / uFovT * abs(1.0/dL - 1.0/uFocus);
          float sz = clamp(coc * (0.8 + 0.4*seed), 2.0, uMaxDisc * uPxH / 1080.0);
          gl_PointSize = sz;
          vSize = sz;
          vUV = vec2(uvd.x*uHalf.x, uvd.y*uHalf.y);
          // how far across the wall a ray through the aperture's edge lands from the line of sight (world units)
          vK = uAp * (uvd.z / dL);
          float tw = 0.82 + 0.18*sin(uTime*(0.4 + seed*1.3) + seed*31.0);
          // most windows dim, a few bright
          float a = (0.1 + 0.9*pow(fract(seed*7.31), 3.0)) * tw;
          if (kind > 1.5) a = 0.75 * uAvi;
          else if (kind > 0.5) a *= 1.0 + uBreathe*(uBreath - 0.5);
          // a defocused light spreads its energy over the disc: bigger discs read dimmer (gently)
          float ref = 46.0 * uPxH / 1080.0;
          vCol = color * a * uGain * clamp(pow(ref/sz, 1.4), 0.25, 1.4);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uAmt, uAspect, uDay; varying vec3 vCol; varying vec2 vUV; varying float vK; varying float vSize; varying vec2 vNdc;
        ${MASK_GLSL}
        void main(){
          vec2 q = (gl_PointCoord - 0.5) * vec2(2.0, -2.0);
          float r = length(q);
          float aa = max(2.0 / max(vSize, 2.0), 0.09);
          float disc = 1.0 - smoothstep(1.0 - aa, 1.0, r);
          // the cat's eye toward the frame's edges (the lens barrel clips the outer side)
          vec2 o = -vec2(vNdc.x * uAspect, vNdc.y) / max(uAspect, 1.0) * 0.42;
          disc *= 1.0 - smoothstep(1.0 - aa, 1.0, length(q - o));
          if (disc <= 0.0) discard;
          // where this part of the disc's light crossed the wall (inverted: the light is beyond the focus)
          vec2 pw = vUV - q * vK;
          float b = 0.02;
          float m = glassM(pw, b) * sheerT(pw, b) * (1.0 - drapeC(pw, b));
          // a real lens's disc: a slightly brighter rim, a soft centre
          float prof = mix(0.82, 1.0, smoothstep(0.45, 0.97, r));
          gl_FragColor = vec4(vCol * disc * m * prof * uAmt * (1.0 - uDay), 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.lights = new THREE.Points(g, this.lightMat);
    this.lights.frustumCulled = false;
    this.lights.renderOrder = -9;
    this.group.add(this.lights);
    this.group.visible = false;
  }

  /** put the wall behind the subject for a shot whose END camera is at camEnd looking at targetEnd */
  place(camEnd: THREE.Vector3, targetEnd: THREE.Vector3, fov: number, aspect: number, portrait: boolean, spot?: { behind: number; at: [number, number] }) {
    const P = spot ?? WINDOW_PLACE[portrait ? 'p' : 'l'];
    const d = targetEnd.clone().sub(camEnd);
    const D = d.length() + P.behind;
    d.normalize();
    const up = new THREE.Vector3(0, 1, 0);
    const right = new THREE.Vector3().crossVectors(d, up).normalize();
    const camUp = new THREE.Vector3().crossVectors(right, d).normalize();
    const tH = Math.tan(THREE.MathUtils.degToRad(fov) / 2);
    const c = camEnd.clone().addScaledVector(d, D).addScaledVector(right, P.at[0] * D * tH * aspect).addScaledVector(camUp, P.at[1] * D * tH);
    // a vertical wall facing back along the view's level direction
    const n = new THREE.Vector3(-d.x, 0, -d.z).normalize();
    const x = new THREE.Vector3().crossVectors(up, n).normalize();
    this.W.c.copy(c);
    this.W.x.copy(x);
    this.W.y.copy(up);
    this.W.n.copy(n);
    const S = 220;
    const m = new THREE.Matrix4().makeBasis(x, up, n).scale(new THREE.Vector3(S, S, 1)).setPosition(c);
    this.plate.matrix.copy(m);
    this.plate.matrixWorldNeedsUpdate = true;
    for (const mat of [this.plateMat, this.lightMat]) {
      mat.uniforms.uWc.value.copy(c);
      mat.uniforms.uWX.value.copy(x);
      mat.uniforms.uWY.value.copy(up);
    }
    this.lightMat.uniforms.uAspect.value = aspect;
    this.group.visible = true;
  }

  /** per sub-frame, after cin.shot(): the camera's position and focus feed the self-defocus */
  update(o: { t: number; amt?: number; breath?: number; aviation?: number; aperture?: number; day?: number }) {
    const cam = this.cin.camera;
    const day = o.day ?? 0;
    for (const mat of [this.plateMat, this.lightMat]) {
      mat.uniforms.uCam.value.copy(cam.position);
      mat.uniforms.uAmt.value = o.amt ?? 1;
      mat.uniforms.uTime.value = o.t;
      mat.uniforms.uAp.value = o.aperture ?? WINDOW_LENS.aperture;
      mat.uniforms.uDay.value = day;
    }
    this.lights.visible = day < 0.999;
    this.lightMat.uniforms.uBreath.value = o.breath ?? 0.5;
    this.lightMat.uniforms.uAvi.value = o.aviation ?? 1;
    this.lightMat.uniforms.uFovT.value = Math.tan(THREE.MathUtils.degToRad(this.cin.lens.fov) / 2);
  }

  /** the opening's centre (world), once placed: where the window's light comes from */
  center(out = new THREE.Vector3()) {
    return out.copy(this.W.c);
  }
}
