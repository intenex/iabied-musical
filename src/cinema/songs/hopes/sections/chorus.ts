import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { clamp01, seg, smooth, easeInOutCubic, easeOutExpo, shake, lerp, hash } from '../../../kit/anim.ts';
import { gradeOffice, OFFICE, drawSlate, tubeFlap, tubeThunk } from '../../../heroes/hc-office.ts';
import { pour, heapSlot } from '../../../heroes/hc-letter.ts';
import { slam, inkMotion } from '../../../heroes/hc-stamp.ts';
import { VOICES } from '../look.ts';
import { CHORUS, SHARED, V4 } from '../copy.ts';
import { chTimes, type ChTimes } from './ch-time.ts';
import { getWorld, hideProps, PLACE, type World } from './v4-set.ts';
import { STUDY } from './v4-study.ts';
import { paperTag, EDGE } from './v4-hud.ts';

/**
 * CHORUS (builder C) · 79.6–93.8 · "A hundred hopes and copes".
 * Book: Ch. 5, "... AND SO ON": "We have heard, literally, more than a hundred
 * different hopes and copes"; write a hundred letters to someone with fifty
 * billion dollars and see if it works: "the fifty-billionaire does not want to
 * rationalize giving you 0.2 percent of their wealth, not the same way you
 * rationalize reasons they should want to"; "We would not be its favorite
 * things, among all things it could create."
 *
 * Shots (each cuts CUT_LEAD before its line's first word):
 *   A AVALANCHE  "Oh, we have a hundred hopes and copes, and each one sounds so sweet!" (chorus)
 *                held on v4's verdict (0.2% · DECLINED on the stage boards, and why); letters start
 *                to rain into the theatre on "Oh"; the camera cranes up and back over the desk as the
 *                pneumatic tube goes wild, a paper avalanche, every letter a different hope; hero
 *                letters tumble past the lens; the brass tally spins to 100+ by "copes" (GRANTED: 0)
 *   B WASTEBASKET "And each is like a begging letter to a billionaire you'll never meet!"
 *                the toy stage: his back to us at his desk, letters raining from the flies into his
 *                wastebasket until it overflows; on "billionaire" he flicks one over his shoulder
 *                into it without looking (LETTERS, UNREAD)
 *   C HUNTING    "He isn't hunting for a reason, you're the one who's hunting, though!"
 *                split by the proscenium: on stage he reads THE DAILY FORTUNE (the paper hides his
 *                face), not looking; in front of the stage our magnifying glass, in a black-paper
 *                hand, hunts frantically across the letters; on "you're" focus racks to the glass
 *   D CABINET    "We would not be its favorite things!" (everyone)
 *                THE MACHINE door swings open; behind it, the glass cabinet ITS FAVOURITE THINGS lights
 *                up shelf by shelf; the camera pushes through the doorway to the one empty plinth,
 *                HUMANITY · not selected, picked out on "things"
 *   E NO ×5      "No, no, no, no, no!"
 *                five letters on the blotter, five stamps, one slam per "no", left to right
 *
 * Words: copy.ts CHORUS (+ CABINET, V4.why). Times: ch-time.ts. Set: v4-set.ts (shared with v4).
 * The cabinet: heroes/hc-cabinet.ts. The glass: ch-glass.ts. Edit map: ../EDIT.md.
 */

// ---------------------------------------------------------------- tuning
/** each shot cuts this long before its line's first word */
const CUT_LEAD = 0.14;
/** A: the hold on v4's verdict before the crane starts (from the section's start), and the crane's length */
const A_HOLD = 0.75;
const A_CRANE = 1.7;
/** A: the avalanche: first letter leaves the tube this long after "Oh"; letters per second; where they land */
const POUR = { lag: 0.15, rate: 62, centre: new THREE.Vector3(0.12, 0, 0.06), radius: 0.33, thick: 0.00045 };
/** A: the tally rolls from 4 to 100 between "hundred" and "copes"; the '+' lights on "copes" */
const TALLY_FROM = 4;
/** A: the high wide camera after the crane: [pos, target], landscape / portrait */
const A_WIDE = {
  land: [new THREE.Vector3(0.62, 0.62, 0.95), new THREE.Vector3(0.12, 0.02, -0.04)],
  port: [new THREE.Vector3(0.5, 0.95, 1.1), new THREE.Vector3(0.14, 0.02, -0.02)],
};
/** B: the camera in stage space [pos, target] start → end, landscape / portrait */
const B_CAM = {
  land: { from: [0.08, 0.16, 0.5], to: [0.1, 0.13, 0.4], look: [0.1, 0.07, 0.0] },
  port: { from: [0.08, 0.2, 0.66], to: [0.1, 0.17, 0.56], look: [0.1, 0.07, 0.0] },
};
/** B: he flicks the letter into the basket this long after "billionaire" starts */
const FLICK_LAG = 0.02;
/** C: the letters spread before the stage (offset from the theatre), the glass's hunting area */
const C_SPREAD = { dz: 0.27, radius: 0.16 };
/** C: rack focus from him to the glass starts this long before "you're" and takes RACK_C */
const RACK_C_LEAD = 0.1;
const RACK_C = 0.35;
/** D: the door swings open over DOOR_OPEN s from "We"; the cabinet's shelves light from LIT_LAG after */
const DOOR_OPEN = 0.75;
const LIT_LAG = 0.35;
/** D: the flat blue light behind the door, dropped so the cabinet reads */
const BEHIND_GLOW = 0.1;
/** D: the camera's path: start, through the doorway (by "favorite"), close on the empty plinth (by "things") */
const D_CAM = {
  start: new THREE.Vector3(OFFICE.door.x, 0.3, 0.6),
  door: new THREE.Vector3(OFFICE.door.x - 0.04, 0.15, -1.62),
  closeOff: new THREE.Vector3(0.02, 0.06, 0.42),
};
/** E: the five cards' places on the blotter (zigzag, left to right), the camera over them */
const E_ROW = {
  centre: new THREE.Vector3(OFFICE.slots.card.x, 0.0048, 0.1),
  spots: [
    [-0.23, 0.08],
    [-0.115, -0.09],
    [0, 0.08],
    [0.115, -0.09],
    [0.23, 0.08],
  ],
  cam: { land: new THREE.Vector3(0, 0.6, 0.5), port: new THREE.Vector3(0, 0.95, 0.55) },
};
const E_SLAM = { hover: 0.32, drop: 0.06, hold: 0.09, lift: 0.12 };
/** handheld kick on impacts */
const IMPACT_SHAKE = 0.008;
/** lyric placement per shot: [landscape, portrait] (fraction of the frame height) */
const LYRIC = { A: [0.14, 0.13], B: [0.88, 0.86], C: [0.14, 0.13], D: [0.87, 0.86], E: [0.13, 0.13] } as const;
/** samples per shot */
const SAMPLES = { A: 9, B: 9, C: 10, D: 10, E: 9 } as const;

type Shot = 'A' | 'B' | 'C' | 'D' | 'E';
interface Span {
  shot: Shot;
  t0: number;
  t1: number;
}
let S: { T: ChTimes; spans: Span[]; shots: number[] } | null = null;
let W: World | null = null;

function spanAt(t: number): Span {
  let s = S!.spans[0];
  for (const x of S!.spans) if (t >= x.t0) s = x;
  return s;
}
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const stageWorld = (l: THREE.Vector3Like) => W!.theatre.stageWorld(new THREE.Vector3(l.x, l.y, l.z));
const pick = <A>(P: boolean, o: { land: A; port: A }) => (P ? o.port : o.land);

interface Cam {
  pos: THREE.Vector3;
  tgt: THREE.Vector3;
  fov: number;
  focus: number;
  ap: number;
}

// ---------------------------------------------------------------- the stage, as each shot wants it
function stage(t: number, o: { rain?: number; toB?: number; basket?: number; yaw?: number; paper?: number; toss?: number; letter?: number; foot?: number; laugh?: number }) {
  const w = W!;
  w.theatre.update({ t, curtain: 1, drops: [1], footlights: o.foot ?? 0.3, glow: 0.22 });
  w.study.update({
    t,
    back: 1,
    laugh: o.laugh ?? 0,
    toss: o.toss ?? 1,
    letter: o.letter ?? 1,
    landAt: o.toss !== undefined ? STUDY.basket.clone().add(V(0, 0.03, 0)) : PLACE.stagePrint,
    march: 1,
    ants: 1,
    palace: 1,
    basket: o.basket ?? 0.25,
    paper: o.paper ?? 0,
    yaw: o.yaw,
    rain: o.rain ?? -1,
    rainToBasket: o.toB ?? 0,
  });
}

/** the avalanche: every letter poured from the tube up to time t */
function avalanche(t: number, T: ChTimes, show = true) {
  const w = W!;
  w.pile.mesh.visible = show;
  if (!show) return;
  const mouth = w.office.tubeMouth();
  const t0 = T.oh + POUR.lag;
  for (let i = 0; i < w.pile.count; i++) w.pile.pose(i, pour(t, i, t0, POUR.rate, mouth, { centre: POUR.centre, radius: POUR.radius }, { thick: POUR.thick }));
  w.pile.commit();
}

// ---------------------------------------------------------------- shots
function shotA(ctx: SectionCtx, t: number, T: ChTimes, sp: Span): Cam {
  const w = W!;
  const P = ctx.cin.portrait;
  // the stage keeps v4's verdict; letters rain into the theatre from "Oh"
  stage(t, { rain: t - T.oh, toB: 0.25 });
  w.stagePrint.set({ amount: 1, spread: 1 });
  avalanche(t, T);
  // the tally spins up to 100+
  const roll = clamp01((t - T.hundred) / Math.max(0.2, T.copes - T.hundred));
  const received = lerp(TALLY_FROM, 100, roll * roll);
  w.tally.set({ pos: PLACE.tally, yaw: -0.35, received, plus: smooth(seg(t, T.copes, T.copes + 0.2)), granted: 0, glow: 0.4 });
  // hero letters: readable proposition cards tumbling down through the frame near the lens
  const wide = pick(P, A_WIDE);
  const camDir = wide[1].clone().sub(wide[0]).normalize();
  const right = camDir.clone().cross(V(0, 1, 0)).normalize();
  w.heroes.forEach((h, k) => {
    const ts = T.hopes + 0.15 + k * 0.32;
    const a = t - ts;
    if (a < 0 || a > 1.6) return h.set({ show: 0 });
    const along = 0.42 + (k % 3) * 0.1;
    const side = (k % 2 ? 1 : -1) * (0.12 + (k % 3) * 0.05) * (P ? 0.6 : 1);
    const base = wide[0].clone().addScaledVector(camDir, along).addScaledVector(right, side);
    const pos = base.add(V(0, 0.22 - a * 0.3, 0));
    // face the camera, fluttering
    const yaw = Math.atan2(wide[0].x - pos.x, wide[0].z - pos.z);
    h.set({ pos, yaw, tiltX: 1.15 + Math.sin(a * 5 + k) * 0.25, tiltZ: Math.sin(a * 3.7 + k * 2) * 0.35, show: smooth(seg(a, 0, 0.12)) * (1 - seg(a, 1.3, 1.6)), scale: 0.85 });
  });
  // camera: from v4's last framing on the stage, push in a hair, then crane up and back over the desk
  const hold = easeInOutCubic(seg(t, sp.t0, sp.t0 + A_HOLD));
  const v4Pos = stageWorld(V(-0.02, 0.14, P ? 0.58 : 0.42));
  const v4Tgt = stageWorld(V(-0.01, 0.045, -0.01));
  const inPos = v4Pos.clone().lerp(stageWorld(PLACE.stagePrint.clone().add(V(0, 0.12, 0.28))), 0.35 * hold);
  const inTgt = v4Tgt.clone().lerp(stageWorld(PLACE.stagePrint), 0.5 * hold);
  const k = easeInOutCubic(seg(t, sp.t0 + A_HOLD, sp.t0 + A_HOLD + A_CRANE));
  const drift = seg(t, sp.t0 + A_HOLD + A_CRANE, sp.t1);
  const pos = inPos.lerp(wide[0].clone().add(V(-0.04, -0.03, -0.05).multiplyScalar(drift)), k);
  const tgt = inTgt.lerp(wide[1], k);
  pos.add(shake(t, IMPACT_SHAKE * 0.4 * tubeThunk(t, S!.shots) * k, 5));
  const focus = lerp(pos.distanceTo(stageWorld(PLACE.stagePrint)), pos.distanceTo(POUR.centre), k);
  return { pos, tgt, fov: lerp(P ? 50 : 38, P ? 46 : 36, k), focus, ap: lerp(0.0026, 0.004, k) };
}

function shotB(ctx: SectionCtx, t: number, T: ChTimes, sp: Span): Cam {
  const P = ctx.cin.portrait;
  // letters rain from the flies into his basket; he flicks one in without looking
  const toss = seg(t, T.billionaire + FLICK_LAG, T.billionaire + FLICK_LAG + 0.3);
  stage(t, { rain: t - (sp.t0 - 1.2), toB: 1, basket: lerp(0.35, 1, seg(t, sp.t0, T.meet)), toss, letter: 1 });
  const c = pick(P, B_CAM);
  const u = easeInOutCubic(seg(t, sp.t0, sp.t1));
  const pos = stageWorld(V(lerp(c.from[0], c.to[0], u), lerp(c.from[1], c.to[1], u), lerp(c.from[2], c.to[2], u)));
  const tgt = stageWorld(V(c.look[0], c.look[1], c.look[2]));
  return { pos, tgt, fov: P ? 46 : 36, focus: pos.distanceTo(stageWorld(V(0.11, 0.06, -0.02))), ap: 0.0028 };
}

function shotC(ctx: SectionCtx, t: number, T: ChTimes, sp: Span): Cam {
  const w = W!;
  const P = ctx.cin.portrait;
  // on stage: facing us behind his newspaper (raised on "He"), not looking
  stage(t, { yaw: STUDY.faceFront, paper: seg(t, T.he - 0.1, T.he + 0.35), letter: 0, basket: 1, foot: 0.4 });
  // before the stage: the letters spread out, our glass hunting across them
  const th = PLACE.theatre;
  const spread = V(th.x, 0, th.z + C_SPREAD.dz);
  w.pile.mesh.visible = true;
  for (let i = 0; i < w.pile.count; i++) w.pile.pose(i, heapSlot(i, spread, { radius: C_SPREAD.radius, thick: 0.0002 }));
  w.pile.commit();
  // the glass: a frantic search (it speeds up once it's "ours")
  const fr = 1 + 0.6 * seg(t, T.youre, T.youre + 0.5);
  const tt = t * fr;
  const gx = Math.sin(tt * 3.1) * 0.09 + Math.sin(tt * 7.7) * 0.025;
  const gz = Math.cos(tt * 2.3) * 0.05 + Math.sin(tt * 5.9) * 0.02;
  const gpos = spread.clone().add(V(gx, 0.035 + Math.abs(Math.sin(tt * 4.1)) * 0.012, gz + 0.02));
  const view = Math.floor((tt * 2.2) % 5);
  w.glass.set({ pos: gpos, yaw: Math.sin(tt * 1.7) * 0.35 + 0.15, tilt: -0.25 + Math.sin(tt * 3.3) * 0.08, view });
  // camera: low over the letters, looking up at the stage; focus racks from him to the glass on "you're"
  const camPos = V(th.x + 0.06, P ? 0.2 : 0.15, th.z + (P ? 0.78 : 0.62));
  const u = seg(t, sp.t0, sp.t1);
  camPos.add(V(-0.02, -0.01, -0.04).multiplyScalar(u));
  const man = stageWorld(V(STUDY.man.x, STUDY.manH * 0.75, STUDY.man.z));
  const tgt = man.clone().lerp(gpos, P ? 0.55 : 0.45);
  const rack = smooth(seg(t, T.youre - RACK_C_LEAD, T.youre - RACK_C_LEAD + RACK_C));
  const focus = lerp(camPos.distanceTo(man), camPos.distanceTo(gpos), rack);
  return { pos: camPos, tgt, fov: P ? 50 : 38, focus, ap: 0.0045 };
}

function shotD(ctx: SectionCtx, t: number, T: ChTimes, sp: Span): Cam {
  const w = W!;
  // the cabinet behind the door
  const lit = seg(t, T.we + LIT_LAG, T.favorite + 0.25);
  const empty = smooth(seg(t, T.things - 0.1, T.things + 0.35));
  w.cabinet.update({ t, glow: 1, lit, open: 0, empty, frost: lerp(0.8, 0.35, empty), flash: 0.3 * Math.exp(-Math.max(0, t - T.things) / 0.25) * (t > T.things ? 1 : 0) });
  // camera: from behind the desk, through the doorway, to the empty plinth
  const close = w.cabinet.emptyWorld();
  const closePos = close.clone().add(D_CAM.closeOff);
  const a = easeInOutCubic(seg(t, sp.t0, T.favorite + 0.1));
  const b = easeInOutCubic(seg(t, T.favorite - 0.1, T.things + 0.25));
  const pos = D_CAM.start.clone().lerp(D_CAM.door, a).lerp(closePos, b);
  const doorTgt = V(OFFICE.door.x, 0.25, OFFICE.wallZ - 0.6);
  const tgt = V(OFFICE.door.x, 0.35, OFFICE.wallZ).lerp(doorTgt, a).lerp(close.clone().add(V(0, 0.01, 0)), b);
  const focus = lerp(pos.distanceTo(V(OFFICE.door.x, 0.35, OFFICE.wallZ)), pos.distanceTo(close), b);
  return { pos, tgt, fov: lerp(36, 34, b), focus, ap: lerp(0.004, 0.0025, b) };
}

function shotE(ctx: SectionCtx, t: number, T: ChTimes, sp: Span): Cam {
  const w = W!;
  const P = ctx.cin.portrait;
  let impact = 0;
  w.noCards.forEach((cd, k) => {
    const [dx, dz] = E_ROW.spots[k];
    const pos = E_ROW.centre.clone().add(V(dx, 0, dz));
    const s = slam(t, T.no[k], E_SLAM);
    impact = Math.max(impact, s.impact);
    cd.set({ pos, yaw: (k % 2 ? 1 : -1) * 0.05, flex: s.flex, show: 1 });
    w.noPrints[k].set(inkMotion(t, T.no[k]));
    const st = w.stamps[k];
    st.set({ pos: pos.clone().add(V(0, 0.001, -0.012)), yaw: Math.PI / 2 + (k % 2 ? 0.05 : -0.05), ...s });
  });
  const off = pick(P, E_ROW.cam);
  const u = easeInOutCubic(seg(t, sp.t0, sp.t1));
  const pos = E_ROW.centre.clone().add(off).add(V(0, -0.06, -0.05).multiplyScalar(u));
  pos.add(shake(t, IMPACT_SHAKE * impact, 9));
  const tgt = E_ROW.centre.clone().add(V(0, 0, -0.01));
  return { pos, tgt, fov: P ? 48 : 36, focus: pos.distanceTo(tgt), ap: 0.003 };
}

// ---------------------------------------------------------------- section
const section: CinemaSection = {
  async setup(ctx) {
    W = await getWorld(ctx);
    const T = chTimes(ctx);
    const L = T.L;
    const cuts: { t0: number; shot: Shot }[] = [
      { t0: T.start, shot: 'A' },
      { t0: L[1] - CUT_LEAD, shot: 'B' },
      { t0: L[2] - CUT_LEAD, shot: 'C' },
      { t0: L[3] - CUT_LEAD, shot: 'D' },
      { t0: L[4] - CUT_LEAD, shot: 'E' },
    ];
    const t0 = T.oh + POUR.lag;
    const shots = Array.from({ length: W.pile.count }, (_, i) => t0 + i / POUR.rate + (hash(i * 1.7) - 0.5) * (0.6 / POUR.rate));
    S = { T, spans: cuts.map((c, i) => ({ shot: c.shot, t0: c.t0, t1: cuts[i + 1]?.t0 ?? T.end })), shots };
  },
  samples: (_ctx, t) => (S ? SAMPLES[spanAt(t).shot] : 8),
  shutter: (_ctx, t) => {
    if (!S) return 0.5;
    const sp = spanAt(t);
    // the avalanche, the dolly through the door and the five slams are fast: keep them crisp
    if (sp.shot === 'A' || sp.shot === 'E') return 0.25;
    if (sp.shot === 'D') return 0.3;
    if (sp.shot === 'C') return 0.3;
    return 0.45;
  },
  update(ctx, sub: SubFrame) {
    const w = W;
    if (!w || !S) return;
    if (w.root.parent !== ctx.group) ctx.group.add(w.root);
    const t = sub.t;
    const cin = ctx.cin;
    const T = S.T;
    const sp = spanAt(sub.frameT);
    hideProps(w);
    w.orrery.group.visible = false;
    const door = sp.shot === 'D' ? easeOutExpo(seg(t, T.we, T.we + DOOR_OPEN)) : 0;
    let jolt = 0;
    if (sp.shot === 'E') for (const tn of T.no) jolt = Math.max(jolt, slam(t, tn, E_SLAM).jolt);
    w.office.set({ t, jolt, flap: sp.shot === 'A' ? tubeFlap(t, S.shots) : 0, doorOpen: door, behindGlow: BEHIND_GLOW, show: { tray: sp.shot !== 'E' } }, sub);
    let cam: Cam;
    switch (sp.shot) {
      case 'A':
        cam = shotA(ctx, t, T, sp);
        break;
      case 'B':
        cam = shotB(ctx, t, T, sp);
        break;
      case 'C':
        cam = shotC(ctx, t, T, sp);
        break;
      case 'D':
        stage(t, { basket: 1, yaw: STUDY.faceFront, paper: 1, letter: 0 });
        cam = shotD(ctx, t, T, sp);
        break;
      default:
        stage(t, { basket: 1, letter: 0 });
        cam = shotE(ctx, t, T, sp);
    }
    if (sp.shot !== 'D') w.cabinet.update({ t, glow: 0, lit: 0 });
    cin.shot(cam.pos, cam.tgt, { fov: cam.fov, focus: cam.focus, aperture: cam.ap });
    gradeOffice(cin, { exposure: sp.shot === 'B' || sp.shot === 'C' ? 0.85 : sp.shot === 'D' ? 0.95 : 1 });
  },
  hud(ctx, t) {
    const w = W;
    if (!w || !S) return;
    const cin = ctx.cin;
    const c = cin.hud;
    const T = S.T;
    const sp = spanAt(t);
    const P = cin.portrait;
    const k = P ? 1.35 : 1.15;
    drawSlate(cin);
    if (sp.shot === 'A') {
      // v4's "why", held a beat longer, then the tally's readout
      const wa = 1 - seg(t, sp.t0 + A_HOLD - 0.1, sp.t0 + A_HOLD + 0.2);
      if (wa > 0.01) {
        c.save();
        c.globalAlpha = wa;
        c.font = `italic 500 ${Math.round(30 * k)}px "Fraunces"`;
        c.textAlign = 'center';
        const tw = c.measureText(V4.why).width;
        const y = cin.H * (P ? 0.78 : 0.8);
        c.fillStyle = 'rgba(8,5,3,0.6)';
        c.fillRect(cin.W / 2 - tw / 2 - 20, y - 36 * k, tw + 40, 50 * k);
        c.fillStyle = '#F2EDE2';
        c.fillText(V4.why, cin.W / 2, y);
        c.restore();
      }
      const ta = seg(t, T.hundred, T.hundred + 0.25);
      const roll = clamp01((t - T.hundred) / Math.max(0.2, T.copes - T.hundred));
      const n = t >= T.copes ? CHORUS.tally : String(Math.round(lerp(TALLY_FROM, 100, roll * roll)));
      const tl = SHARED.tally(n, 0);
      const tp = cin.project(PLACE.tally.clone().add(V(0, 0.02, 0)));
      paperTag(c, tp.x - (P ? 180 : 260), tp.y - (P ? 260 : 190), tl.received, tl.granted, { a: ta, k: k * 1.05, anchor: tp, W: cin.W, H: cin.H, tilt: 0.02 });
    }
    if (sp.shot === 'B') {
      const bp = cin.project(stageWorld(STUDY.basket.clone().add(V(0, 0.035, 0))));
      const a = seg(t, T.letter, T.letter + 0.25);
      paperTag(c, bp.x + (P ? 30 : 190), bp.y - (P ? 260 : 180), CHORUS.wastebasket, undefined, { a, k, anchor: bp, W: cin.W, H: cin.H, tilt: 0.03 });
    }
    if (sp.shot === 'C') {
      const hp = cin.project(stageWorld(V(STUDY.man.x, STUDY.manH * 0.85, STUDY.man.z + 0.03)));
      const a1 = seg(t, T.isnt, T.isnt + 0.25) * (1 - seg(t, T.youre - 0.05, T.youre + 0.2) * 0.65);
      paperTag(c, hp.x + (P ? 40 : 220), hp.y - (P ? 150 : 90), CHORUS.split.him, undefined, { a: a1, k, anchor: hp, W: cin.W, H: cin.H, tilt: -0.02 });
      const gp = cin.project(w.glass.lensWorld());
      const a2 = seg(t, T.youre, T.youre + 0.25);
      paperTag(c, gp.x + (P ? -60 : -380), gp.y + (P ? 230 : 150), CHORUS.split.us, undefined, { a: a2, k: k * 1.1, anchor: gp, W: cin.W, H: cin.H, tilt: 0.03 });
    }
    void EDGE;
  },
  lyrics(ctx, t) {
    if (!S) return { ...VOICES };
    const sp = spanAt(t);
    const P = ctx.cin.portrait ? 1 : 0;
    const pulse = clamp01(ctx.clock.audio.kickP(t) * (sp.shot === 'E' || sp.shot === 'D' ? 0.8 : 0.5));
    return { ...VOICES, place: LYRIC[sp.shot][P], pulse };
  },
};
export default section;
