import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, lerp, easeInOutCubic, hash, hit, clamp01 } from '../../../kit/anim.ts';
import { kickAt, kickDip } from './kick.ts';
import { HcOffice, OFFICE, gradeOffice, drawSlate, DAME_POSES } from '../../../heroes/hc-office.ts';
import { LetterPile, Tally, letterReady } from '../../../heroes/hc-letter.ts';
import { Silhouette, type Sitter } from '../../../heroes/hc-silhouette.ts';
import { Theatre, PAINT } from '../../../heroes/hc-theatre.ts';
import { Cabinet } from '../../../heroes/hc-cabinet.ts';
import { VOICES } from '../look.ts';
import { CABINET, CHORUS, FINAL, PATTER, V2, V3, V4 } from '../copy.ts';
import { HC } from '../palette.ts';
import { finalTimes, type FinalTimes, FINAL_LINE } from './final-time.ts';
import { lineTalk, merge, type Talk } from './speech.ts';
import { dameAct } from './dame-act.ts';
import { minJerk } from '../../../kit/motion.ts';
import { wallCaster } from './coda-light.ts';
import { PLACE } from './v4-set.ts';

/**
 * FINAL CHORUS · 136.8–146.9 · "We would not be its favorite things!" ×2, everyone (builder E).
 * Storyboard: docs/storyboard-07.md (FINAL CHORUS). Book: the pets section's line that names the
 * chapter, "We would not be its favorite things, among all things it could create."
 *
 * Shots (chosen by frame time, keyed to the sung words in final-time.ts):
 *   A  136.8 → "We"²-B_LEAD   the full company: the paper chorus on the toy stage in the footlights,
 *                             the debunker's shadow flinging her arm on the wall, and every letter of the
 *                             film lifting off the desk in a slow swirl, rising through the open MACHINE
 *                             door toward the cabinet of ITS FAVOURITE THINGS, which lights them from
 *                             behind; the camera cranes up with them     "We would not be its favorite things!"
 *   B  → 146.9                the empty HUMANITY plinth in close-up as the last letters settle around
 *                             it; the button chord flashes the cabinet; its light sinks toward the
 *                             coda's dark                                 "We would not be its favorite things!"
 * Words: copy.ts FINAL (+ the film's hopes from V2–V4, PATTER, CHORUS; CABINET.empty). Word times:
 * final-time.ts. Edit map: ../EDIT.md (FINAL + CODA).
 */

// ---------------------------------------------------------------- tweakables
/** B starts this long before the second "We" */
const B_LEAD = 0.35;
/** A: the letters lift off over this window from the section's start (the orchestra's swell) */
const LIFT_FROM = 0.15;
const LIFT_SPREAD = 2.2;
/** A: how many letters rise, their size (× a real envelope) */
const SWIRL_N = 110;
const SWIRL_SCALE = 0.46;
/** A: they gather into a vortex round the open doorway: its axis (in front of the door), the
 *  orbit radii (m: a hollow ring, so the cabinet shows through the middle), climb (m/s), turn (rad/s) */
const AXIS = new THREE.Vector3(OFFICE.door.x, 0, OFFICE.wallZ + 0.78);
const ORBIT_R = [0.5, 0.92] as const;
const CLIMB = [0.1, 0.26] as const;
const TURN = [0.55, 1.0] as const;
/** A: a few letters swing out wide, passing close to the camera (fraction of all) */
const WIDE = 0.14;
/** A: every orbit keeps this far in front of the wall (m; the wide letters' ellipse used to dip behind it) */
const WALL_MARGIN = 0.12;
/** A: from the desk into the orbit over this long (s) */
const GATHER = 1.3;
/** B: letters falling past the plinth, and those that glide onto the shelf around it */
const FALL_N = 46;
const SHELF_N = 7;
/** B: the button chord lands this long after "things!"² ends; the cabinet sinks to dark over the tail */
const BUTTON_LAG = 0.12;
const SINK = 0.9;
/** B: the camera's dip on the button chord (m at its bottom, kick.ts; the camera pass, 2026-10-26: was a 3 mm shake
 *  at full on the chord's frame) */
const BUTTON_DIP = 0.0025;
/** B: the pale spot on the empty plinth (× builder C's empty) */
const EMPTY_SPOT = 0.14;
/** the company on the toy stage: who, where (stage-local x), height (m, theatre-local) */
const COMPANY: { kind: Sitter; x: number; h: number; hat?: boolean; facing?: 1 | -1 }[] = [
  { kind: 'man', x: -0.2, h: 0.15, hat: true },
  { kind: 'woman', x: -0.12, h: 0.13 },
  { kind: 'child', x: -0.05, h: 0.085 },
  { kind: 'youth', x: 0.03, h: 0.14 },
  { kind: 'woman', x: 0.11, h: 0.13 },
  { kind: 'man', x: 0.19, h: 0.14 },
];
/** the cabinet behind the door: where builder C places it (v4-set.ts PLACE, read-only) */
const CAB_AT = PLACE.cabinet;
const CAB_H = PLACE.cabinetH;
/** A: where the crane settles (16:9 / 9:16): right of the theatre, on the doorway and the swirl */
const SWIRL_CAM = { l: new THREE.Vector3(0.88, 0.5, 1.45), p: new THREE.Vector3(0.62, 0.55, 2.3) };
/** A: the stage view cuts to the swirl this long before "We" (the polish pass: it was a 1.6 s crane across the
 *  room that whipped at ~130 px a frame); the stage view pushes in STAGE_PUSH of the way meanwhile */
const SWIRL_CUT = 0.06;
const STAGE_PUSH = 0.18;
/** A (9:16): how much of the frame's width the stage opening fills before the cut to the swirl, and the aim's height
 *  (a fraction of the opening's: low enough that the limelit header leaves the top of the frame) */
const STAGE_AIM_P = 0.22;
const STAGE_FILL_P = 1.08;
/** A: before the first "We" the company draws breath: each figure rocks back BREATH rad and settles, a beat
 *  apart (BREATH_STEP s), led by BREATH_LEAD s */
const BREATH = { amp: 0.045, lead: 0.75, step: 0.07, dur: 0.9 };
/** A: the slow push on the swirl (m) and the lens's aperture on it */
const SWIRL_PUSH = 0.22;
const SWIRL_AP = 0.014;
/** A: the dame's limelight and the footlights fall to this as the swirl takes the frame */
const SECONDARY = 0.2;
/** the debunker's shadow on the wall (builder A's DameState x) */
const DAME_X = OFFICE.door.x - OFFICE.door.w / 2 - 0.55;
/** the proscenium's brightness in the limelight (hc-theatre face): the header lit but legible (review r2) */
const THEATRE_FACE = 0.45;
/** her two lines with the company (speech.ts) */
let DAME_TALK: Talk;
/** grade */
const GRADE = { exposure: 0.92, vignette: 0.45, bloom: 0.36 };
/** A: the toy stage's footlights */
const FOOT = 0.32;
/** A: the stage close-up's exposure (× GRADE.exposure) before the crane opens it up */
const STAGE_EXPOSURE = 0.72;
/** A: the stage's own key (builder B's warm spot in the flies): the company read black against the lit backdrop */
const STAGE_KEY = 0.38;

// ---- the film's hopes, on the letters (every letter of the film): copy.ts V2–V4, PATTER, CHORUS
const HOPES = [V2.card.hope, V3.card.hope, V4.card.hope, PATTER.moral.hope, PATTER.valentine.hope, ...CHORUS.copes].slice(0, 16);

// ---------------------------------------------------------------- state
type Shot = 'A' | 'B';
interface World {
  office: HcOffice;
  theatre: Theatre;
  company: Silhouette[];
  cab: Cabinet;
  swirl: LetterPile;
  fall: LetterPile;
  tally: Tally;
  rest: { pos: THREE.Vector3; yaw: number }[];
}
let W: World;
let T: FinalTimes;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

const shotAt = (t: number): Shot => (t < T.we2 - B_LEAD ? 'A' : 'B');
/** A: the crane from the stage to the swirl (0 → 1), done by the first words */
const craneK = (t: number) => (t >= T.we - SWIRL_CUT ? 1 : 0);
const buttonAt = () => T.things2End + BUTTON_LAG;

// ---------------------------------------------------------------- the swirl (pure functions of t)
/** where letter i lies on the desk before it lifts (the chorus's avalanche, scattered) */
function restOf(i: number) {
  const x = -0.7 + 1.45 * hash(i * 3.17 + 1);
  const z = -0.28 + 0.56 * hash(i * 5.31 + 2);
  return { pos: V(x, 0.006 + 0.0012 * (i % 7), z), yaw: (hash(i * 7.7) - 0.5) * 2.4 };
}
function swirlPose(t: number, i: number) {
  const lift = T.t0 + LIFT_FROM + LIFT_SPREAD * hash(i * 1.93 + 4);
  const r = W.rest[i];
  const u = t - lift;
  if (u <= 0) return { pos: r.pos, yaw: r.yaw, tiltX: 0, tiltZ: 0, flip: 0, scale: SWIRL_SCALE, show: 1 };
  const wide = hash(i * 8.3 + 2) < WIDE;
  const R = wide ? lerp(1.1, 1.6, hash(i * 6.7)) : lerp(ORBIT_R[0], ORBIT_R[1], hash(i * 6.7));
  const y0 = 0.05 + 0.5 * hash(i * 2.2 + 5);
  const y = y0 + lerp(CLIMB[0], CLIMB[1], hash(i * 2.71 + 9)) * u + 0.012 * u * u;
  const a = hash(i * 9.1) * Math.PI * 2 + u * lerp(TURN[0], TURN[1], hash(i * 4.3)) * (wide ? 0.6 : 1);
  // (an ellipse flattened toward the wall, so no letter passes through it)
  const orbit = V(AXIS.x + Math.cos(a) * R, y, AXIS.z + Math.sin(a) * Math.min(R * 0.6, AXIS.z - OFFICE.wallZ - WALL_MARGIN));
  // off the desk and into the orbit
  const e = smooth(clamp01(u / GATHER));
  const pos = r.pos.clone().lerp(orbit, e);
  pos.y += Math.sin(Math.PI * e) * 0.08;
  return {
    pos,
    yaw: lerp(r.yaw, -a + Math.PI / 2, e),
    tiltX: e * (0.9 + 0.45 * Math.sin(u * 2.1 + i)),
    tiltZ: e * 0.5 * Math.sin(u * 1.6 + i * 1.3),
    flip: e * (0.5 + 0.5 * Math.sin(u * 1.1 + i * 0.7)),
    scale: SWIRL_SCALE,
    show: 1,
  };
}

/** B: letter i falling past the plinth (in front of the cabinet) or gliding onto its shelf */
function fallPose(t: number, i: number) {
  const plinth = W.cab.emptyWorld();
  const shelfY = plinth.y - 0.066 * (CAB_H / 2) - 0.002;
  if (i < SHELF_N) {
    // gliders: in from the front and above, landing on the shelf around (never on) the plinth
    const side = i % 2 ? 1 : -1;
    const land = T.we2 + 0.4 + i * 0.42 + 0.2 * hash(i * 3.1);
    const restP = V(plinth.x + side * (0.1 + 0.07 * (i >> 1) + 0.02 * hash(i)), shelfY + 0.0015 * i, plinth.z + 0.06 + 0.06 * hash(i * 5.3));
    const u = clamp01((t - (land - 1.1)) / 1.1);
    if (t < land - 1.1) return { pos: restP, show: 0, scale: SWIRL_SCALE * 0.55 };
    const e = 1 - Math.pow(1 - u, 2.2);
    const from = restP.clone().add(V(side * 0.12, 0.35, 0.55));
    const pos = from.lerp(restP, e);
    pos.y += Math.sin(u * Math.PI) * 0.04;
    return { pos, yaw: (hash(i * 7) - 0.5) * 0.9 + (1 - e) * 1.4 * side, tiltX: (1 - e) * 0.6 * Math.sin(u * 9), tiltZ: (1 - e) * 0.4, show: 1, scale: SWIRL_SCALE * 0.55 };
  }
  // fallers: flutter down in front of the glass, slowing as they settle out of frame
  const j = i - SHELF_N;
  const start = T.we2 - B_LEAD - 0.6 + 4.2 * hash(j * 2.3 + 1);
  const u = t - start;
  const x0 = plinth.x + (hash(j * 4.1) - 0.5) * 0.75;
  const z0 = plinth.z + 0.12 + 0.3 * hash(j * 6.9);
  const y = plinth.y + 0.45 - u * (0.16 + 0.08 * hash(j));
  const fl = Math.sin(u * (2.2 + hash(j * 3) * 1.5) + j);
  return {
    pos: V(x0 + 0.06 * fl, y, z0 + 0.03 * Math.cos(u * 1.7 + j)),
    yaw: hash(j * 9) * 6.28 + u * 0.4,
    tiltX: 0.5 * fl + 0.3,
    tiltZ: 0.4 * Math.cos(u * 2.3 + j),
    flip: 0.5 + 0.5 * fl,
    scale: SWIRL_SCALE * 0.55,
    show: u > 0 && y > plinth.y - 0.5 ? 1 : 0,
  };
}

// ---------------------------------------------------------------- cameras
interface Cam {
  pos: THREE.Vector3;
  tgt: THREE.Vector3;
  fov: number;
  focus?: number;
  ap: number;
}
function camFor(ctx: SectionCtx, s: Shot, t: number, frameT = t): Cam {
  const P = ctx.cin.portrait;
  if (s === 'A') {
    // the swell: the company in the footlights, the letters lifting off the desk; by the first words the
    // camera has craned up and right onto the hero: the swirl round the open door, lit by the cabinet
    // (the theatre drops out of frame left, the dame's shadow stays soft at the edge); then a slow push
    const k = craneK(frameT);
    // 9:16: the stage opening fills the frame's width, the company at a readable size (review r2: it was tiny under
    // its header); 16:9 as before
    const fs = P ? W.theatre.frontShot({ portrait: true, fill: STAGE_FILL_P, aim: STAGE_AIM_P }) : null;
    const stage = fs ? fs.target.clone() : W.theatre.stageWorld(V(0, 0.06, 0));
    const p0 = (fs ? fs.pos.clone() : V(-0.06, 0.1, 0.78)).lerp(stage, STAGE_PUSH * easeInOutCubic(seg(t, T.t0, T.we - SWIRL_CUT)));
    const p1 = P ? SWIRL_CAM.p : SWIRL_CAM.l;
    const push = smooth(seg(t, T.we + 0.6, T.we2 - B_LEAD)) * SWIRL_PUSH;
    const pos = p0.lerp(p1, k).add(V(0, 0.02, -1).multiplyScalar(push));
    const door = V(OFFICE.door.x, P ? 0.66 : 0.6, AXIS.z - 0.1);
    const tgt = stage.clone().lerp(door, smooth(seg(k, 0.1, 0.9)));
    const focus = lerp(pos.distanceTo(stage), pos.distanceTo(door), k);
    return { pos, tgt, fov: lerp(fs ? fs.fov : 34, P ? 46 : 30, k), focus, ap: lerp(0.006, SWIRL_AP, k) };
  }
  // B: in front of the open cabinet at the empty plinth, a slow push
  const plinth = W.cab.emptyWorld();
  const u = easeInOutCubic(seg(t, T.we2 - B_LEAD, T.t1));
  // aimed at the empty air above the plinth, where something would stand; looking a little down on it
  // (portrait: the plinth low in frame, the favourites on the shelf above it in the top)
  const tgt = plinth.clone().add(V(0, P ? 0.17 : 0.035, 0));
  const pos = tgt.clone().add(P ? V(0.05, 0.05, 0.98) : V(0.06, 0.13, 0.62)).add(V(-0.015, -0.03, -0.12).multiplyScalar(u));
  return { pos, tgt, fov: P ? 44 : 30, focus: pos.distanceTo(plinth), ap: 0.006 };
}

// ---------------------------------------------------------------- the section
const section: CinemaSection = {
  async setup(ctx) {
    T = finalTimes(ctx);
    DAME_TALK = merge([lineTalk(ctx, 'final', FINAL_LINE, 0), lineTalk(ctx, 'final', FINAL_LINE, 1)]);
    const cin = ctx.cin;
    await letterReady();
    const office = await HcOffice.create(cin, { dust: 700 });
    ctx.group.add(office.group);
    // the lamp stops at the back wall: only what passes the doorway reaches the machine's room
    ctx.group.add(wallCaster());
    const theatre = await Theatre.create({ env: cin.envMap });
    theatre.root.position.copy(OFFICE.theatre.pos);
    theatre.root.scale.setScalar(OFFICE.theatre.scale);
    // a night sky behind the company: the finale's backdrop
    theatre.paint(0, (c, w, h) => {
      PAINT.ground(c, w, h, 5);
      PAINT.sky(c, w, h, h * 0.86, '#0f1a3a', '#3a4d7a');
      for (let i = 0; i < 70; i++) {
        const x = hash(i * 3.3) * w;
        const y = hash(i * 7.1) * h * 0.8;
        const r = 3 + 9 * hash(i * 1.7) * hash(i * 2.9);
        c.fillStyle = '#EFE6D2';
        c.beginPath();
        c.moveTo(x, y - r * 2);
        c.lineTo(x + r * 0.35, y);
        c.lineTo(x, y + r * 2);
        c.lineTo(x - r * 0.35, y);
        c.fill();
      }
      PAINT.vignette(c, w, h, 0.6);
    });
    ctx.group.add(theatre.root);
    const company = COMPANY.map((p, i) => {
      const s = new Silhouette({ kind: p.kind, figure: 'full', mode: 'standee', height: p.h, hat: p.hat, facing: p.facing, env: cin.envMap, seed: 70 + i });
      s.root.position.set(p.x, 0, 0.02 - 0.02 * (i % 2));
      theatre.stage.add(s.root);
      return s;
    });
    const cab = new Cabinet({ env: cin.envMap, height: CAB_H });
    await cab.ready;
    cab.group.position.copy(CAB_AT);
    office.behind.add(cab.group);
    const swirl = new LetterPile(cin, { count: SWIRL_N, kind: 'envelope', copes: HOPES, seed: 7 });
    ctx.group.add(swirl.mesh);
    const fall = new LetterPile(cin, { count: FALL_N, kind: 'envelope', copes: HOPES, seed: 9 });
    office.behind.add(fall.mesh);
    const tally = new Tally(cin);
    ctx.group.add(tally.group);
    const rest = Array.from({ length: SWIRL_N }, (_, i) => restOf(i));
    W = { office, theatre, company, cab, swirl, fall, tally, rest };
  },

  update(ctx, sub: SubFrame) {
    const t = sub.t;
    const cin = ctx.cin;
    const s = shotAt(sub.frameT);
    const bT = buttonAt();
    const sink = smooth(seg(t, bT + 0.35, bT + 0.35 + SINK));
    const button = hit(t, bT, 0.16);
    // ---- the office: lamp on, the door wide open on the machine's room; her shadow in full cry
    W.office.set(
      {
        t,
        lamp: 0,
        door: 1,
        doorOpen: 1,
        behindGlow: 0.2,
        limelight: s === 'A' ? lerp(1, SECONDARY, craneK(sub.frameT)) : 0,
        // she sings with the company ("in full cry"): the jaw, the head into the words, the arm's lift (dame-act.ts)
        dame: { x: DAME_X, pose: dameAct(t, { talk: DAME_TALK, base: () => DAME_POSES.mc }), time: t },
        jolt: 0.4 * button,
        show: { tray: false, tube: false, pigeonholes: false, lamp: false },
      },
      sub,
    );
    // ---- the theatre: curtain up, footlights blazing, the company singing (a gentle sway on the beat)
    W.theatre.update({ t, face: THEATRE_FACE, curtain: 1, drops: [1, 0, 0], footlights: FOOT * lerp(1, SECONDARY, s === 'A' ? craneK(sub.frameT) : 1) * (1 - 0.8 * sink), glow: 0.15, stageKey: STAGE_KEY });
    // (the polish pass: no metronome sway; the cast draws breath together before the first "We", a beat apart)
    W.company.forEach((c, i) => {
      c.update({ t });
      const a = T.we - BREATH.lead + i * BREATH.step;
      c.paper.rotation.z += BREATH.amp * Math.sin(Math.PI * minJerk(seg(t, a, a + BREATH.dur))) * (c.paper.scale.x < 0 ? -1 : 1);
    });
    // ---- the cabinet: lit, doors open, the empty plinth's pale spot; the button flashes it
    W.cab.update({ t, glow: 1 - 0.7 * sink, lit: 1, open: 1, empty: (s === 'B' ? smooth(seg(t, T.we2 - B_LEAD, T.we2 + 0.6)) : 0.3) * EMPTY_SPOT, flash: button, frost: 0.4 });
    // ---- the letters
    for (let i = 0; i < SWIRL_N; i++) W.swirl.pose(i, s === 'A' ? swirlPose(t, i) : { pos: V(0, -5, 0), show: 0 });
    W.swirl.commit();
    for (let i = 0; i < FALL_N; i++) W.fall.pose(i, s === 'B' ? fallPose(t, i) : { pos: V(0, -5, 0), show: 0 });
    W.fall.commit();
    // ---- the tally: every hope in, none granted
    W.tally.set({ pos: OFFICE.slots.tally, received: FINAL.tally.received, plus: FINAL.tally.plus, granted: 0, show: s === 'A' ? 1 : 0, glow: 0.6 });
    // ---- camera
    const cam = camFor(ctx, s, t, sub.frameT);
    const sh = kickDip(kickAt(t, bT), BUTTON_DIP);
    cin.shot(cam.pos.clone().add(sh), cam.tgt, { fov: cam.fov, focus: cam.focus, aperture: cam.ap });
    const dbg = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('hccam') : null;
    if (dbg) {
      const v = dbg.split(',').map(Number);
      cin.shot(V(v[0], v[1], v[2]), V(v[3], v[4], v[5]), { fov: v[6] ?? 40, aperture: 0 });
    }
    // ---- grade: the finale's glow; the button's flash; sinking toward the coda's dark
    gradeOffice(cin, GRADE);
    cin.grade.flash = 0.18 * button;
    cin.grade.flashColor = [0.55, 0.7, 1.0];
    // the footlit stage close-up sits lower; the exposure opens as the crane reaches the blue doorway
    const open = s === 'A' ? craneK(sub.frameT) : 1;
    cin.grade.exposure = GRADE.exposure * lerp(STAGE_EXPOSURE, 1, open) * (1 - 0.45 * sink);
  },

  shutter: (ctx, t) => (shotAt(t) === 'A' ? 0.45 : 0.5),

  hud(ctx, t) {
    const cin = ctx.cin;
    const c = cin.hud;
    const P = cin.portrait;
    drawSlate(cin, 0.75);
    // B: a hairline note at the empty plinth (the label, large enough for a phone)
    if (shotAt(t) !== 'B') return;
    const a = smooth(seg(t, T.not2, T.not2 + 0.4)) * (1 - smooth(seg(t, buttonAt() + 0.5, buttonAt() + 1.1)));
    if (a < 0.01) return;
    const p = cin.project(W.cab.emptyWorld().clone().add(V(0, 0.02, 0)));
    if (!p.visible) return;
    const k = P ? 1.5 : 1.2;
    const str = FINAL.note(CABINET.empty.name, CABINET.empty.note);
    c.save();
    c.globalAlpha = a;
    c.font = `500 ${Math.round(22 * k)}px "Martian Mono"`;
    (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${3 * k}px`;
    const tw = c.measureText(str).width;
    // above the empty plinth, where something would stand
    const lx = Math.min(cin.W - 64 - tw, Math.max(64, p.x - tw / 2));
    const ly = Math.max(64 + 30 * k, p.y - (P ? 200 : 170) * k);
    c.strokeStyle = 'rgba(236,230,216,0.55)';
    c.lineWidth = 1.5;
    c.setLineDash([6, 6]);
    c.beginPath();
    c.moveTo(p.x, p.y - 8);
    c.lineTo(p.x, ly + 14 * k);
    c.stroke();
    c.setLineDash([]);
    c.fillStyle = 'rgba(5,7,11,0.6)';
    c.fillRect(lx - 14 * k, ly - 24 * k, tw + 28 * k, 36 * k);
    c.fillStyle = HC.paper;
    c.fillText(str, lx, ly);
    c.restore();
  },

  lyrics(ctx, t): LyricLook {
    const P = ctx.cin.portrait;
    if (shotAt(t) === 'A') return { ...VOICES, place: P ? 0.84 : 'low', pulse: 0.6 };
    // B: above the plinth (its label stays clear below)
    return { ...VOICES, place: P ? 0.16 : 'high', pulse: 0.4 };
  },
};
export default section;
