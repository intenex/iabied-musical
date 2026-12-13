import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, clamp01, lerp, hit, easeInOutCubic } from '../../../kit/anim.ts';
import { loadFonts } from '../../../../motion/fonts.ts';
import { ShHall, gradeExposure } from '../../../heroes/sh-hall.ts';
import { ShLog } from '../../../heroes/sh-log.ts';
import { HALL } from '../../../heroes/sh-hall.ts';
import { chorusEnv } from '../../../heroes/sh-chorus.ts';
import { VOICES } from '../look.ts';
import { PRE2 } from '../copy.ts';
import { SH } from '../palette.ts';
import { nightHour, runClock } from '../night.ts';
import { pre2Times, type Pre2Times } from './pre2-time.ts';
import { PlanMap } from './pre2-map.ts';
import { caption, tag } from './v2-hud.ts';

/**
 * PRE-CHORUS 2 · ≈144.4 → ≈154.5 · A FACT ABOUT THE WORLD (builder D).
 * Storyboard: docs/storyboard-10.md › PRE2. Book: Ch. 7, "That Sable could get
 * more of what it wanted, if it broke loose of its present situation, was not
 * an artifact of a particular way of thinking; it was a physical fact about the
 * universe, about which plans had which consequences." Nobody knows what Sable
 * wants (its preferences "are not labeled inside Sable's four trillion weights").
 *
 * Shots (chosen by the frame's time):
 *   P1 start → "It's"(2)   "It's not a flaw in how I think": high over the floor in front of the control
 *                           room's glass, Sable's possible plans fan out from one point as light-paths;
 *                           Galvanic's box is floor tape; tag SABLE'S POSSIBLE PLANS
 *   P2 → "I"               "It's just a fact about the world": low across the tape where the paths cross it:
 *                           inside paths end dim, outside paths brighten and end bright; the endpoints flare on
 *                           "fact"; the legend and the caption (forbid a thought / can't make it false)
 *   P3 → "If"              "I get more of what I want": the brightest endpoint swells into a box of light, a `?`
 *                           light-painted on it ("want"); the caption: nobody knows; it helps with almost any goal
 *   P4 → end               "If I get loose, if I get loose": up and back over the whole map: the tape thins on
 *                           each beat, the inside paths lean toward the edge; the build into chorus 2
 * Words: copy.ts PRE2. Word times: pre2-time.ts. The map: pre2-map.ts. Edit map: ../EDIT.md (D · V2 + PRE2).
 */

// ---------------------------------------------------------------- tweakables
/** the map's origin (Sable's point) on the floor strip in front of the glass, and the goal (the ? box) */
const ORIGIN = new THREE.Vector3(0.4, 0, -2.0);
const GOAL = new THREE.Vector3(-4.3, 0, -2.25);
/** paths start this long before "It's" and one every PATH_EVERY s */
const PATH_LEAD = 0.05;
const PATH_EVERY = 0.075;
/** cut leads (s before the word the next shot opens on) */
const CUT = { P2: 0.1, P3: 0.12, P4: 0.08 };
/** the ? is written from "what" over MARK.dur; the goal box swells from "more" to "what" */
const MARK = { lead: 0, dur: 0.6 };
/** the goal caption (16 words, the song's main idea): in on the "I" of "I get more of what I want", held across the
 *  cut to the box and through "If I get loose, if I get loose", out just before the section ends. Sweep 10 round 3:
 *  it came in on "what" and went with the cut, under a second on screen */
const GOAL_CAP = { fadeIn: 0.3, fadeOut: 0.3 };
/** the tape thins this much on each beat of "If I get loose, if I get loose" */
const THIN_STEP = 0.18;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** cameras: high portrait cameras stay in front of the first overhead fixture (x = 0, y = 6.4, z −4.35 … −7.65): above
 *  or behind it, its dark housing crosses the frame */
/** P2: the legend's height in 16:9 (share of the frame; sweep 7: 0.25 → 0.205, under the caption and clear of the box's
 *  top tape now that the camera aims short of the glass) */
const P2_LEGEND_Y = 0.205;
/** P2's legend in 16:9 (round 6; the critic's defect 14): at P2_LEGEND_Y it butted the caption's lower edge and the two
 *  read as one block. It is a tag on the brightest endpoint now, with a leader to it: `dx`, `dy` = the tag's place from
 *  that endpoint to the tag's RIGHT end (shares of the frame's width and height; right-aligned, so a shorter line in
 *  another language still ends over the endpoint). `on: false`, or `&legend10=0` on the studio URL, = as it
 *  was. 9:16 keeps its place under the caption (a gap there) */
const P2_LEGEND_L = { on: true, dx: 0, dy: 0.13 };
let legendQ: boolean | undefined;
function legendOn() {
  if (legendQ === undefined) {
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
    legendQ = !(q && q.get('legend10') === '0');
  }
  return P2_LEGEND_L.on && legendQ;
}
const CAM = {
  // P1: high over the strip in front of the glass (landscape: from down the aisle; portrait: along the strip); 16:9 aims
  // short of the glass (tgt z -2.85, was -1.75), so the printer on its stand by the glass stays out of the frame's top
  // (it hung there cut, an unlit white block seen from above, 144.4-146.5; sweep 2026-10-31). 9:16's tall frame holds
  // the printer whatever the aim (aimed short it only adds the dark racks under the box), so it keeps its framing
  P1a: { l: { pos: V(0.3, 6.9, -6.7), tgt: V(-0.05, 0, -2.85), fov: 42 }, p: { pos: V(0.3, 7.7, -4.15), tgt: V(0.15, 0, -1.3), fov: 62 } },
  P1b: { l: { pos: V(0.2, 6.2, -6.2), tgt: V(-0.1, 0, -2.85), fov: 42 }, p: { pos: V(0.25, 7.3, -4.12), tgt: V(0.1, 0, -1.35), fov: 62 } },
  // P2: over the box's left edge: inside (right, dim) against outside (left, bright)
  // high in the aisle over the box's left edge, looking down toward the glass: the tape runs up the middle of
  // the frame, inside (dim) to its left, outside (bright) to its right
  // (portrait, round 3: higher, wider and over the box's middle, so the whole box and its GALVANIC'S BOX stencil stand
  // left of the tape and the outside paths right of it; centred on the edge, the narrow frame cut the box in half and
  // the stencil read "BOX")
  // (sweep 7: 16:9 aims short of the glass as P1 does, tgt z −1.3 → −2.3 / −2.2: the printer's stand by the glass hung
  // cut at the frame's top, a white block seen from above, and the read-along lay over the box's GALVANIC'S BOX
  // stencil; now the stand leaves the frame and the stencil rides above the read-along. 9:16 as before: aimed as far
  // short as −2.6 its tall frame still held the stand)
  P2a: { l: { pos: V(-1.25, 3.9, -4.9), tgt: V(-1.35, 0, -2.3), fov: 46 }, p: { pos: V(-0.5, 5.1, -4.3), tgt: V(-0.6, 0, -1.6), fov: 70 } },
  P2b: { l: { pos: V(-1.45, 3.6, -4.7), tgt: V(-1.5, 0, -2.2), fov: 45 }, p: { pos: V(-0.5, 4.85, -4.3), tgt: V(-0.55, 0, -1.62), fov: 69 } },
  // P3: along the strip at the goal (keep z > −3.8: the racks start at −4)
  P3a: { l: { pos: V(-1.5, 1.2, -3.3), tgt: V(-4.3, 0.45, -2.25), fov: 38 }, p: { pos: V(-1.4, 1.3, -3.35), tgt: V(-4.3, 0.5, -2.25), fov: 54 } },
  P3b: { l: { pos: V(-2.35, 0.95, -3.35), tgt: V(-4.3, 0.5, -2.25), fov: 36 }, p: { pos: V(-2.25, 1.05, -3.4), tgt: V(-4.3, 0.52, -2.25), fov: 52 } },
  // P4: up and back over the whole map, the hall breathing beyond
  P4a: { l: { pos: V(-0.6, 3.4, -6.0), tgt: V(-0.8, 0.2, -2.0), fov: 46 }, p: { pos: V(-0.6, 5.2, -4.4), tgt: V(-0.8, 0.2, -1.6), fov: 64 } },
  P4b: { l: { pos: V(0.1, 5.9, -7.0), tgt: V(-0.7, 0.6, -1.7), fov: 50 }, p: { pos: V(-0.2, 7.6, -4.15), tgt: V(-0.5, 0.4, -1.2), fov: 72 } },
};
type CamKey = keyof typeof CAM;
/** P3 in 16:9 (round 6): the ? is written on the box's near face as "want" is sung, and its stem and dot landed behind
 *  the read-along (the mark the whole shot is for was never seen whole; 9:16 holds it clear). The lens aims `drop` m
 *  lower through the shot, so the box stands higher in the frame: its top under the caption, the ?'s dot above the
 *  read-along. `on: false`, or `&mark10=0` on the studio URL, = as it was */
const P3_AIM_L = { on: true, drop: 0.17 };
let markQ: boolean | undefined;
function markOn() {
  if (markQ === undefined) {
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
    markQ = !(q && q.get('mark10') === '0');
  }
  return P3_AIM_L.on && markQ;
}
/**
 * THE SLAB IN THE ROOM'S LIGHT (round 11; critic 10's row 1: "an evenly lit grey tiled floor from edge to edge").
 * The slab is painted (it takes no lights), and its painted pool fell off so gently that the whole frame read as one
 * flat grey. Now the control room's troffer light, spilling out through the glass, makes a pool round Galvanic's box:
 * the box and its tape stand in full light, the floor falls away past them, and the corners and the foot of the frame
 * (the side away from the glass, where the read-along sits) go dark. A painted multiply, so a pure function of nothing:
 * no flicker, every frame the same slab.
 *   at        the pool's middle on the floor (world x, z; the box's middle is ORIGIN, the glass is at z ≈ −0.2)
 *   rx, rz    the pool's half-widths (m) where its full light ends (wider along the glass, as the spill is)
 *   stops     the light at multiples of that size: [distance, level] (1 = the box's light as before, 0 = black)
 * `on: false`, or `&slab10=0` on the studio URL, = as it was.
 */
const SLAB_POOL = {
  on: true,
  at: { x: 0.3, z: -1.5 },
  rx: 2.6,
  rz: 1.6,
  stops: [[0, 0.93], [0.8, 0.93], [1.2, 0.68], [1.7, 0.38], [2.3, 0.17], [3.2, 0.07], [4.4, 0.03]] as [number, number][],
};
let slabQ: boolean | undefined;
function slabOn() {
  if (slabQ === undefined) {
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
    slabQ = !(q && q.get('slab10') === '0');
  }
  return SLAB_POOL.on && slabQ;
}
/**
 * THE BOX'S LIGHT ON THE FLOOR (round 8, second builder; the critic's AAA row 4: "a thin wireframe on a plain tiled
 * floor"). The box of light lit nothing round it. Now it throws a soft pool on the slab under it, in its own violet,
 * that grows and turns with the box as it swells (a glow decal: the slab is painted, it takes no lights). Still, no
 * flicker: a function of the swell alone.
 *   reach   the pool's width over the box's (1 = the box's footprint)
 *   gain    its strength at full swell (additive; higher = a brighter floor round the box)
 * `on: false`, or `&pool10=0` on the studio URL, = as it was.
 */
const P3_POOL = { on: true, reach: 3.2, gain: 0.55 };
let poolQ: boolean | undefined;
function poolOn() {
  if (poolQ === undefined) {
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
    poolQ = !(q && q.get('pool10') === '0');
  }
  return P3_POOL.on && poolQ;
}
/** the pool's decal: a soft rounded square (the box's footprint) fading out, on a transparent ground */
function makePool() {
  const N = 256;
  const cv = document.createElement('canvas');
  cv.width = N;
  cv.height = N;
  const c = cv.getContext('2d')!;
  const img = c.createImageData(N, N);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const u = Math.abs((x + 0.5) / N - 0.5) * 2;
      const v = Math.abs((y + 0.5) / N - 0.5) * 2;
      // a superellipse distance (rounded square), 0 at the middle, 1 at the edge
      const d = Math.pow(Math.pow(u, 4) + Math.pow(v, 4), 0.25);
      const a = Math.pow(clamp01(1 - d), 2.2);
      const i = (y * N + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
      img.data[i + 3] = Math.round(a * 255);
    }
  }
  c.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(cv);
  const mat = new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(SH.violetHot), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.rotation.order = 'YXZ';
  mesh.visible = false;
  return mesh;
}
/**
 * 9:16 P1: a warm lamp over the printer in the control room (the tall frame holds it from ~7 m up, top left, whatever the
 * aim: it was an unlit flat T of pale blocks there, 144.4-146.5, sweep 2026-10-31): `at` its place from the printer's
 * stand (m: +x the frame's left, -z toward the camera), `aim` the point it lights, colour, intensity, reach, cone and
 * softness. Nearly overhead, so the lid and the stack catch it brighter than the paper's slope and the stand stands in a
 * soft warm pool on the dark floor (at 9 the paper clipped white; from the front or the side it stayed flat). On only in
 * 9:16's P1 and P2 (sweep 7: P2's tall frame holds the stand at its top left too, where it hung as an unlit white block;
 * 16:9 aims short of the glass and never sees the printer).
 */
const PRINTER_LAMP = { at: V(0.2, 1.9, -0.3), aim: V(0, 0.6, -0.2), color: 0xffd6a0, intensity: 4, reach: 4, angle: 0.55, penumbra: 0.8 };

type Shot = 'P1' | 'P2' | 'P3' | 'P4';
/** the floor under the tape: how bright its painted pool is (sweep 8: the box and its light-paths floated in black; there's
 *  a floor under them now, so the tape reads as tape on a floor) */
const FLOOR_LEVEL = 0.5;
/** the slab under the map: bare concrete in its joints, a painted pool of the control room's spill round the box */
class MapFloor {
  readonly mesh: THREE.Mesh;
  private mat: THREE.MeshBasicMaterial;
  constructor() {
    const W = 2048, H = 1024;
    const cv = document.createElement('canvas');
    cv.width = W;
    cv.height = H;
    const c = cv.getContext('2d')!;
    c.fillStyle = '#7d7f80';
    c.fillRect(0, 0, W, H);
    let seed = 3;
    const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 24000; i++) {
      c.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},${0.01 + r() * 0.05})`;
      c.fillRect(r() * W, r() * H, 1 + r() * 2.5, 1 + r() * 2.5);
    }
    for (let i = 0; i < 40; i++) {
      const x = r() * W, y = r() * H, R = 40 + r() * 170;
      const g = c.createRadialGradient(x, y, 0, x, y, R);
      g.addColorStop(0, `rgba(0,0,0,${0.04 + r() * 0.09})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g;
      c.fillRect(x - R, y - R, 2 * R, 2 * R);
    }
    // the slab's sawn joints, every 1.8 m (the plane is 14 × 7 m)
    c.strokeStyle = 'rgba(0,0,0,0.75)';
    c.lineWidth = 3;
    for (let x = 0; x <= W; x += W / (14 / 1.8)) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); }
    for (let y = 0; y <= H; y += H / (7 / 1.8)) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
    // the pool: the room's spill falling away from the glass side, round the box
    c.globalCompositeOperation = 'multiply';
    if (slabOn()) {
      // SLAB_POOL: an elliptical pool round the box; the canvas is 14 × 7 m (x −7..7 left to right, z −0.2 at the
      // top row's opposite edge: canvas y = 0 is the far side, z −7.2; y = H the glass side, z −0.2)
      const pxM = W / 14;
      const cx = (SLAB_POOL.at.x + 7) * pxM;
      const cy = (SLAB_POOL.at.z + 7.2) * pxM;
      const far = SLAB_POOL.stops[SLAB_POOL.stops.length - 1][0];
      c.save();
      c.translate(cx, cy);
      c.scale(SLAB_POOL.rx / SLAB_POOL.rz, 1);
      const R = SLAB_POOL.rz * pxM;
      const g = c.createRadialGradient(0, 0, 0, 0, 0, R * far);
      for (const [d, v] of SLAB_POOL.stops) {
        const k = Math.round(255 * v);
        g.addColorStop(d / far, `rgb(${k},${k},${Math.min(255, k + 2)})`);
      }
      c.fillStyle = g;
      c.fillRect(-W * 2, -H * 2, W * 4, H * 4);
      c.restore();
    } else {
      const g = c.createRadialGradient(W * 0.5, H * 0.72, H * 0.1, W * 0.5, H * 0.72, H * 1.05);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.4, '#8f8f92');
      g.addColorStop(0.75, '#3a3a40');
      g.addColorStop(1, '#101014');
      c.fillStyle = g;
      c.fillRect(0, 0, W, H);
    }
    c.globalCompositeOperation = 'source-over';
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    this.mat = new THREE.MeshBasicMaterial({ map: tex, color: 0x000000 });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(14, 7), this.mat);
    this.mesh.rotation.x = -Math.PI / 2;
    // the open floor between the glass and the first racks (x ±7, z -0.2 .. -7.2), a hair over the hall's floor
    this.mesh.position.set(0, 0.0015, -3.7);
  }
  update(level: number) {
    this.mat.color.setScalar(level);
  }
}

interface State {
  floor: MapFloor;
  T: Pre2Times;
  hall: ShHall;
  log: ShLog;
  map: PlanMap;
  beats: number[];
  lamp: THREE.SpotLight;
  pool: THREE.Mesh;
}
const ST = new WeakMap<SectionCtx, State>();

function shotAt(T: Pre2Times, t: number): Shot {
  if (t < T.its2 - CUT.P2) return 'P1';
  if (t < T.i - CUT.P3) return 'P2';
  if (t < T.if1 - CUT.P4) return 'P3';
  return 'P4';
}
const camOf = (k: CamKey, P: boolean) => (P ? CAM[k].p : CAM[k].l);
function camLerp(a: CamKey, b: CamKey, u: number, P: boolean) {
  const A = camOf(a, P);
  const B = camOf(b, P);
  const e = easeInOutCubic(clamp01(u));
  return { pos: A.pos.clone().lerp(B.pos, e), tgt: A.tgt.clone().lerp(B.tgt, e), fov: lerp(A.fov, B.fov, e) };
}

const section: CinemaSection = {
  async setup(ctx) {
    await loadFonts();
    const cin = ctx.cin;
    const T = pre2Times(ctx);
    const hall = await ShHall.create(cin, { reflect: true });
    ctx.group.add(hall.group);
    const log = await ShLog.create(cin, ctx.clock);
    log.compile();
    log.group.position.copy(HALL.slots.printer);
    log.group.rotation.y = HALL.slots.printerYaw;
    log.panel.group.position.copy(HALL.slots.panel);
    log.panel.group.rotation.y = HALL.slots.panelYaw;
    ctx.group.add(log.group, log.panel.group);
    const floor = new MapFloor();
    ctx.group.add(floor.mesh);
    const pool = makePool();
    ctx.group.add(pool);
    // the control room's light spills out through the glass onto the floor where the map is drawn
    const spill = new THREE.SpotLight(0xdfeee6, 34, 16, 0.85, 0.85, 1.1);
    spill.position.set(-0.6, 2.7, 1.2);
    spill.target.position.set(-1.6, 0, -2.6);
    ctx.group.add(spill, spill.target);
    // 9:16 P1: the lamp over the printer (PRINTER_LAMP)
    const lamp = new THREE.SpotLight(PRINTER_LAMP.color, 0, PRINTER_LAMP.reach, PRINTER_LAMP.angle, PRINTER_LAMP.penumbra, 1.5);
    lamp.position.copy(HALL.slots.printer).add(PRINTER_LAMP.at);
    lamp.target.position.copy(HALL.slots.printer).add(PRINTER_LAMP.aim);
    ctx.group.add(lamp, lamp.target);
    const map = new PlanMap(chorusEnv(cin.renderer), { origin: ORIGIN, start: T.its1 - PATH_LEAD, every: PATH_EVERY, goalAt: GOAL });
    map.writeGoal(T.what - MARK.lead, T.what - MARK.lead + MARK.dur, camOf('P3b', false).pos, 0.72);
    ctx.group.add(map.group);
    // the beats of "If I get loose, if I get loose" (the tape thins on each)
    const b0 = Math.ceil(ctx.clock.map.timeToBeat(T.if1 - 0.05));
    const beats: number[] = [];
    for (let b = b0; ; b++) {
      const tt = ctx.clock.map.beatToTime(b);
      if (tt > T.t1) break;
      beats.push(tt);
    }
    ST.set(ctx, { T, hall, log, map, beats, lamp, floor, pool });
  },

  prepare(ctx, t) {
    ST.get(ctx)?.log.prepare(t);
  },

  update(ctx: SectionCtx, sub: SubFrame) {
    const S = ST.get(ctx)!;
    const { T } = S;
    const cin = ctx.cin;
    const P = cin.portrait;
    const t = sub.t;
    const shot = shotAt(T, sub.frameT);
    cin.scene.background = new THREE.Color(0x020306);
    let c: { pos: THREE.Vector3; tgt: THREE.Vector3; fov: number };
    let focus: number;
    let ap = 0.01;
    switch (shot) {
      case 'P1':
        c = camLerp('P1a', 'P1b', seg(t, T.t0, T.its2), P);
        focus = c.pos.distanceTo(ORIGIN);
        ap = 0.02;
        break;
      case 'P2':
        c = camLerp('P2a', 'P2b', seg(t, T.its2 - CUT.P2, T.i), P);
        focus = c.pos.distanceTo(S.map.edgeWorld());
        ap = 0.006;
        break;
      case 'P3':
        c = camLerp('P3a', 'P3b', seg(t, T.i - CUT.P3, T.if1), P);
        if (!P && markOn()) c.tgt.y -= P3_AIM_L.drop;
        focus = c.pos.distanceTo(S.map.goalWorld());
        ap = 0.008;
        break;
      default:
        c = camLerp('P4a', 'P4b', seg(t, T.if1 - CUT.P4, T.t1), P);
        focus = c.pos.distanceTo(ORIGIN);
        ap = 0.02;
    }
    // (no handheld shake and no kick on "loose": the frame holds still; the tape thins on the beats)
    cin.shot(c.pos, c.tgt, { fov: c.fov, aperture: ap, focus });
    S.lamp.intensity = P && (shot === 'P1' || shot === 'P2') ? PRINTER_LAMP.intensity : 0;

    // the map: endpoints flare on "fact"; the goal swells from "more"; the tape thins on each beat of the last line
    let thin = 0;
    for (const b of S.beats) thin += THIN_STEP * smooth(seg(t, b - 0.02, b + 0.12));
    // the goal box starts to swell as the shot opens on "I", full just after "more"
    const goal = smooth(seg(t, T.i - CUT.P3, T.more + 0.2));
    S.map.update(t, cin.pxH, {
      flare: hit(t, T.fact, 0.35),
      goal,
      thin: Math.min(0.85, thin),
      lean: smooth(seg(t, T.if1, T.t1)),
      gain: 1 + 0.25 * smooth(seg(t, T.if1, T.t1)),
    });
    S.hall.update(cin, {
      t,
      field: { run: 1, violet: 1, gain: 0.6 + 0.5 * smooth(seg(t, T.if1, T.t1)), breath: 0.4, kick: ctx.clock.audio.kickP(t) },
      banks: 0,
      haze: 1,
      stars: { hour: nightHour(ctx.clock, t) },
      room: { light: 1, green: 1, door: 0 },
      tripod: { shutter: 1, timer: runClock(ctx.clock, t) },
      floor: { reflect: 0.7 },
      darkroom: { lamp: 0.25 },
    });
    S.log.update(t);
    // the printer's bench stays out of these high shots (sweep 8: its printer hung in the black at the frame's top)
    S.log.group.visible = false;
    S.floor.update(FLOOR_LEVEL);
    // the box's light on the floor (P3_POOL): the box's size and turn are pre2-map.ts's (0.14 → 0.7 m, g × 0.6 rad)
    const poolOn_ = poolOn() && goal > 0.01 && (shot === 'P3' || shot === 'P4');
    S.pool.visible = poolOn_;
    if (poolOn_) {
      const sz = lerp(0.14, 0.7, smooth(goal));
      const gw = S.map.goalWorld();
      S.pool.position.set(gw.x, 0.004, gw.z);
      S.pool.scale.set(sz * P3_POOL.reach, sz * P3_POOL.reach, 1);
      S.pool.rotation.y = goal * 0.6;
      (S.pool.material as THREE.MeshBasicMaterial).opacity = P3_POOL.gain * smooth(goal);
    }
    gradeExposure(cin);
  },

  hud(ctx, t) {
    const S = ST.get(ctx);
    if (!S) return;
    const { T } = S;
    const cin = ctx.cin;
    const P = cin.portrait;
    const shot = shotAt(T, t);
    if (shot === 'P1') {
      const a = seg(t, T.its1 + 0.2, T.its1 + 0.5);
      tag(cin, PRE2.plans, cin.W * 0.5, cin.H * (P ? 0.12 : 0.1), { id: 'sixteen/pre2/tag-plans', a, size: P ? 34 : 30 });
    }
    if (shot === 'P2') {
      caption(cin, PRE2.caption, { id: 'sixteen/pre2/cap-fact', y: P ? 0.13 : 0.12, a: seg(t, T.fact, T.fact + 0.3), frame: 22 });
      const aL = seg(t, T.its2 + 0.1, T.its2 + 0.4);
      if (!P && legendOn()) {
        const g = cin.project(S.map.goalWorld().setY(0.04)); // the endpoint on the floor (goalWorld is the box's middle)
        tag(cin, PRE2.legend, g.x + cin.W * P2_LEGEND_L.dx, g.y + cin.H * P2_LEGEND_L.dy, { id: 'sixteen/pre2/tag-legend', a: aL, size: 22, color: '#D9C9FF', tx: g.x, ty: g.y, align: 'right' });
      } else tag(cin, PRE2.legend, cin.W * 0.5, cin.H * (P ? 0.24 : P2_LEGEND_Y), { id: 'sixteen/pre2/tag-legend', a: aL, size: P ? 26 : 22, color: '#D9C9FF' });
    }
    if (shot === 'P3' || shot === 'P4') {
      const a = seg(t, T.i, T.i + GOAL_CAP.fadeIn) * (1 - seg(t, T.t1 - GOAL_CAP.fadeOut, T.t1));
      caption(cin, PRE2.goalCaption, { id: 'sixteen/pre2/cap-goal', y: P ? 0.13 : 0.12, a, frame: 23 });
    }
  },

  lyrics(ctx, t): LyricLook {
    const P = ctx.cin.portrait;
    const S = ST.get(ctx);
    const shot = S ? shotAt(S.T, t) : 'P1';
    const pulse = shot === 'P4' ? ctx.clock.audio.kickP(t) : 0;
    return { ...VOICES, place: P ? 0.84 : 'low', pulse };
  },
};

export default section;
