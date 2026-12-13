import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, clamp01 } from '../../../kit/anim.ts';
import { move } from '../../../kit/motion.ts';
import { VOICES } from '../look.ts';
import { PRE1, SHARED } from '../copy.ts';
/** the night hour of SHARED.log's split pair (LINES OF ATTACK, CHIPS ON TASK), printed in the gap after "free" */
const SPLIT_HOUR = 0.4;
import { nightHour, runClock, nightAnchors } from '../night.ts';
import { HALL, gradeExposure, gradeLog, type ShHall } from '../../../heroes/sh-hall.ts';
import type { Trails } from '../../../heroes/sh-trails.ts';
import type { ShLog } from '../../../heroes/sh-log.ts';
import { buildWorld } from './v1-world.ts';
import { pre1Times, type Pre1Times } from './v1-time.ts';
import { streams } from './v1-trails.ts';
import { maths, curls, WAKE_GLSL, wakeUniforms } from './pre1-trails.ts';
import { HazeGlow } from './pre1-haze.ts';
import { caption, tag, env } from './v1-hud.ts';
import { gradND } from './v2-hud.ts';
import { freshBackground } from './fresh-bg.ts';

/**
 * PRE-CHORUS 1 · 67.4–81.8 · the split (builder B).
 * Storyboard: docs/storyboard-10.md › PRE1. Brief: docs/book/10-sixteen-hours.md (the split; "I wonder"). Book:
 * Ch. 7: only a few hundred lines of attack look promising, so Sable "spends 12,854 brains to pursue those, and
 * that leaves 187,146 brains to spare"; training left it with tendencies to pursue knowledge and skill, probe
 * every boundary and never waste a scarce resource, "nor … for the joy of knowledge"; it isn't human inside.
 *
 * Shots (chosen by the FRAME's time):
 *   P1  "Thirteen thousand on the math"   behind the tripod camera, down the aisle: on "Thirteen" the task
 *                        cluster (exactly 12,854 GPUs, A's hall) flares gold-white and every other GPU dims;
 *                        gold maths is light-painted off it (the zeta function, its first zeros); tag 12,854 ON
 *                        THE MATH
 *   P2  "One eighty-seven thousand free"   the crane pulls back and up to the hall's far corner: a small gold
 *                        cluster in a vast dim field, 187,146 SPARE; on "free" the spare field wakes, a wave
 *                        spreading out from the cluster
 *   P2b (the gap)        the printer, deadpan: GPUs ON TASK: 12,854 · SPARE: 187,146 (SHARED.log, cued here)
 *   P3  "I wonder what I could be"   over the rack tops: the spare field's light curls up in wandering spirals,
 *                        shapes that aren't equations; the honest caption (not curiosity: trained habits)
 *   P4  (the build)      the spirals climb; the camera tilts up the aisle to the skylight and the star clock,
 *                        into chorus 1
 * Words: copy.ts PRE1. Word times: v1-time.ts (pre1Times). World: v1-world.ts. Light: pre1-trails.ts,
 * v1-trails.ts (streams). HUD: v1-hud.ts. Edit map: ../EDIT.md (B · PRE1).
 */

// ---------------------------------------------------------------- tweakables (world metres; l = 16:9, p = 9:16)
/** the spare field's level while the task runs alone, and the wake's speed (m/s) after "free" */
const SPARE_DIM = 0.06;
const WAKE_SPEED = 90;
/** seconds of each curl's path the exposure shows (its period is 5 s, so ~a whole spiral) */
const CURL_EXPOSURE = 4.6;
/** P1: behind the tripod, down the aisle to the cluster; push (m) */
const P1_CAM = {
  l: { pos: new THREE.Vector3(1.55, 2.05, -6.6), tgt: new THREE.Vector3(-0.4, 1.6, -19), fov: 36 },
  p: { pos: new THREE.Vector3(1.2, 2.0, -6.4), tgt: new THREE.Vector3(-0.2, 1.9, -19), fov: 60 },
};
const P1_PUSH = 1.2;
/** P1: where the 12,854 tag's leader lands: a gold rack face on the aisle's right */
const P1_TAG_AT = new THREE.Vector3(2.0, 1.7, -14.5);
/**
 * P1's TAG IN 9:16 (round 8; the critic's defect 2). The tag stood on the light-written formula: it covered the end of
 * RE(S), with ζ(S) left hanging under it. Now it stands in the dark over the formula's left end, and its leader drops
 * down the frame's left side, clear of every glyph, to a gold rack face on the aisle's left.
 *   at   where the leader lands (a gold rack face, the mirror of `P1_TAG_AT`)
 *   up   the tag's height over that point (px of the 1080 x 1920 frame)
 * `on: false`, or `&tagp10=0` on the studio URL, = the tag over the right-hand racks, on the formula (as it was).
 * 16:9 is not touched (its tag stands to the formula's right).
 */
const P1_TAG_P = { on: true, at: new THREE.Vector3(-2.0, 1.7, -15.4), up: 440 };
let tagPQ: boolean | undefined;
function tagPOn(portrait: boolean) {
  if (tagPQ === undefined) {
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
    tagPQ = !(q && q.get('tagp10') === '0');
  }
  return P1_TAG_P.on && tagPQ && portrait;
}
/** P2: the LEDs' size and gain from high over the field */
const P2_FIELD = { size: 3.2, gain: 2.6, spare: 4 };
/** P2: the reverse angle from high over the far end, back toward the control room: the gold cluster small near
 *  the glass, the vast dim field all round the lens; it rises and pulls back (a → b) */
const P2_CAM = {
  l: { a: new THREE.Vector3(6, 34, -136), b: new THREE.Vector3(6.5, 37, -141), tgt: new THREE.Vector3(0, 0, -68), fov: 54 },
  p: { a: new THREE.Vector3(14, 58, -104), b: new THREE.Vector3(15, 62, -107), tgt: new THREE.Vector3(0, 0, -58), fov: 62 },
};
/**
 * P2 FROM THE GANTRY, 16:9 (round 6; the critic's AAA row 3). The field alone from 34 m over the far end was an orange smudge
 * and blue rails in black: nothing said "racks of chips", and the wake on "free" was a brighter smudge. Now the lens
 * stands under the roof at the hall's far end, at gantry height, looking back down the hall: row on row of racks with
 * their standby LEDs on the doors and in the floor, the 12,854 one warm block with its glow in the haze at the far
 * end, and on "free" the wake runs up the rows toward the lens, rack by rack. Nothing is hidden (the lens is inside).
 *   a → b   the lens's rise and pull back over the shot (m)      tgt, fov   its aim and lens
 *   field   the LEDs' size and gain from here (hall.update's field)
 *   spareAt where the 187,146 tag's leader lands (a rack top in the spare field)
 *   foot    a graduated filter over the foot of the frame under the read-along (0 = none)
 * `on: false`, or `&gantry10=0` on the studio URL, = the field alone from high over the far end (as it was).
 * 9:16 keeps the field alone (`P2_CAM.p`): there it fills the tall frame, the gold cluster small in a vast dim field
 * and the wake a ring round it; the gantry in 9:16 was tried and was not clearly better (a third of the frame roof).
 */
const P2_GANTRY = {
  on: true,
  a: new THREE.Vector3(7, 7.4, -107.2),
  b: new THREE.Vector3(7.15, 7.75, -108.6),
  tgt: new THREE.Vector3(0, 0, -70),
  fov: 46,
  field: { size: 3.2, gain: 2.6, spare: 4 },
  spareAt: new THREE.Vector3(-9, 2.4, -78),
  foot: { from: 0.62, alpha: 0.45 },
};
/**
 * P2 in 9:16 (round 8): the racks stay under the field. The high shot hid the whole hall but its LEDs, so the
 * 187,146 spare chips were dim streaks on black; with the racks left standing the tall frame shows the idle machines
 * themselves, dark blue blocks in rows under their standby LEDs, and the wake on "free" runs over them.
 * Only the racks stay (the hall's first instanced mesh); the walls, roof, floor and sky are hidden as before.
 * `on: false`, or `&rows10=0` on the studio URL, = the field alone (as it was).
 */
/**
 * THE LOG CLOSE-UPS NEXT TO THE DARK HALL (round 8, second builder; the critic's craft row "light across cuts"). The
 * printer-log close-ups were near-white paper cut straight against near-black hall shots, hard on a phone in a dark
 * room. The paper sits a little lower (`exposure`, a share of the shot's) and its edges fall off more (`vignette`,
 * the grade's: 0.3 in gradeLog), so the cut in and out is a step, not a flash. The words keep their contrast.
 * `on: false`, or `&logcut10=0` on the studio URL, = as it was. (v1.ts S6 and pre1.ts P2b each hold one.)
 */
const LOG_CUT = { on: true, exposure: 0.82, vignette: 0.6 };
let logcutQ: boolean | undefined;
function logCutOn() {
  if (logcutQ === undefined) {
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
    logcutQ = !(q && q.get('logcut10') === '0');
  }
  return LOG_CUT.on && logcutQ;
}
/**
 * THE LOG CLOSE-UPS AS LIT PAPER IN A DARK ROOM (round 9; critic 9's defect 1). After LOG_CUT the paper's mean was
 * still about 135 of 255 against the hall's 14 (16:9; 155 in 9:16): three tenfold flashes in eight seconds on a phone
 * (67.4, 72.9, 74.8). `exposure` (a share per aspect, on top of LOG_CUT's) takes the paper to about 100, lit paper in a dark
 * room; the words keep their contrast. `l` and `p` are per aspect (9:16's close-up is brighter). The two constants are kept equal in v1.ts (S6) and pre1.ts (P2b).
 * `on: false`, or `&logdim10=0` on the studio URL, = round 8's LOG_CUT alone.
 */
const LOG_DIM = { on: true, exposure: { l: 0.4, p: 0.3 } };
let logdimQ: boolean | undefined;
function logDimOn() {
  if (logdimQ === undefined) {
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
    logdimQ = !(q && q.get('logdim10') === '0');
  }
  return LOG_DIM.on && logdimQ;
}
const P2_ROWS_P = { on: true };
let rowsQ: boolean | undefined;
function rowsOn(portrait: boolean) {
  if (rowsQ === undefined) {
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
    rowsQ = !(q && q.get('rows10') === '0');
  }
  return P2_ROWS_P.on && rowsQ && portrait;
}
let gantryQ: boolean | undefined;
function gantryOn(portrait: boolean) {
  if (gantryQ === undefined) {
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
    gantryQ = !(q && q.get('gantry10') === '0');
  }
  return P2_GANTRY.on && gantryQ && !portrait;
}
/** P2b: the printout (s mm up the paper, centre column, lens offset) */
const P2B_CAM = {
  l: { s: 30, col: 25, off: new THREE.Vector3(0.0, 0.05, 0.24), fov: 24 },
  p: { s: 30, col: 24, off: new THREE.Vector3(0.0, 0.06, 0.29), fov: 44 },
};
/** P3: the push (m) down the main aisle into P4's start, as the spare field's curls rise */
const P3_PUSH = 1.6;
/** P4: the tilt up to the skylight */
const P4_CAM = {
  l: { pos: new THREE.Vector3(0.6, 2.2, -27), a: new THREE.Vector3(-1, 3.5, -44), b: new THREE.Vector3(0, 9.6, -37), fov: 50 },
  p: { pos: new THREE.Vector3(0.5, 2.2, -27), a: new THREE.Vector3(-1, 3.8, -44), b: new THREE.Vector3(0, 9.6, -36), fov: 74 },
};
/** P4: how the tilt and the rise start after "be" (easeIO's power: 1 = at full speed on the first frame). They used
 *  the push's linear start and jumped from still to 6 px a frame in one frame (round 3); the push keeps it, since
 *  it carries P3's speed on */
const P4_TILT_IN = 2.2;

// ---------------------------------------------------------------- state
interface St {
  T: Pre1Times;
  hall: ShHall;
  log: ShLog;
  wake: ReturnType<typeof wakeUniforms>;
  streams: Trails;
  maths: Trails;
  curls: Trails;
  haze: HazeGlow;
  /** the hall's parts P2 hid this frame */
  p2Hidden: THREE.Object3D[];
  begin: number;
  splitLine: number;
}
const ST = new WeakMap<SectionCtx, St>();

type ShotId = 'P1' | 'P2' | 'P2b' | 'P3' | 'P4';
function shotAt(T: Pre1Times, ft: number): { s: ShotId; a: number; b: number } {
  const cuts: [ShotId, number][] = [
    ['P1', -Infinity],
    ['P2', T.one - 0.1],
    ['P2b', T.freeEnd + 0.18],
    ['P3', T.i - 0.12],
    ['P4', T.beEnd + 0.05],
  ];
  let i = 0;
  while (i + 1 < cuts.length && ft >= cuts[i + 1][1]) i++;
  return { s: cuts[i][0], a: cuts[i][1], b: cuts[i + 1]?.[1] ?? T.t1 };
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

const section: CinemaSection = {
  async setup(ctx) {
    const T = pre1Times(ctx);
    const wake = wakeUniforms();
    const { hall, log } = await buildWorld(ctx, { fieldGlsl: WAKE_GLSL, fieldUniforms: wake });
    // the log records the split, deadpan, in the gap after "free" (SHARED.log's hour-0.4 entries, cued here)
    // (the hour-0.4 pair, LINES OF ATTACK and CHIPS ON TASK, found by their hour, not their words: every language matches)
    const splitTexts = SHARED.log.filter((e) => e.at === SPLIT_HOUR).map((e) => e.text);
    splitTexts.forEach((s) => log.cue(s, T.freeEnd + 0.1));
    log.feed(2, T.freeEnd + 0.12);
    log.compile();
    const split = log.jobs.find((j) => j.text === splitTexts[splitTexts.length - 1]);
    const st = streams();
    const mt = maths(PRE1.maths, HALL.slots.task.clone(), T.thirteen + 0.15, T.freeEnd);
    const cu = curls(hall, T.i - 1.2, T.be, 200);
    const haze = new HazeGlow();
    ctx.group.add(st.mesh, mt.mesh, cu.mesh, haze.group);
    ST.set(ctx, { T, hall, log, p2Hidden: [], wake, streams: st, maths: mt, curls: cu, haze, begin: nightAnchors(ctx.clock)[0][0], splitLine: split?.lines[0] ?? -1 });
  },

  prepare(ctx, t) {
    ST.get(ctx)?.log.prepare(t);
  },

  update(ctx, sub: SubFrame) {
    freshBackground(ctx.cin); // the void as a fresh page draws it (fresh-bg.ts, &bg10=0)
    const st = ST.get(ctx)!;
    const { T, hall, log } = st;
    const cin = ctx.cin;
    const t = sub.t;
    const k = cin.portrait ? 'p' : 'l';
    const { s, a, b } = shotAt(T, sub.frameT);
    log.update(t);

    // ---- camera
    if (s === 'P1') {
      const c = P1_CAM[k];
      const dir = c.tgt.clone().sub(c.pos).normalize();
      const pos = c.pos.clone().addScaledVector(dir, P1_PUSH * move(t, T.t0 - 0.3, b + 0.4, { pIn: 1.3, pOut: 1.5 }));
      cin.shot(pos, c.tgt, { fov: c.fov, aperture: 0.03, focus: pos.distanceTo(c.tgt) });
    } else if (s === 'P2') {
      const c = gantryOn(cin.portrait) ? P2_GANTRY : P2_CAM[k];
      const pos = c.a.clone().lerp(c.b, move(t, a - 0.2, b + 0.6, { pIn: 1.4, pOut: 1.2 }));
      cin.shot(pos, c.tgt, { fov: c.fov, aperture: 0.02, focus: pos.distanceTo(HALL.slots.task) });
    } else if (s === 'P2b') {
      const c = P2B_CAM[k];
      const tgt = log.paperPoint(c.s, c.col);
      const drift = move(t, a, b, { pIn: 1.3, pOut: 1.3 });
      const pos = tgt.clone().add(c.off).add(V(-0.01 * drift, 0, -0.02 * drift));
      cin.shot(pos, tgt, { fov: c.fov, aperture: 0.0007, focus: pos.distanceTo(tgt) });
    } else if (s === 'P3') {
      // low in the main aisle among the waking racks, pushing in as the curls rise (P4 continues the move)
      const c = P4_CAM[k];
      const u = move(t, a - 0.2, b, { pIn: 1.3, pOut: 1 });
      const pos = c.pos.clone().add(V(0, 0, P3_PUSH * (1 - u)));
      cin.shot(pos, c.a, { fov: c.fov, aperture: 0.015, focus: 12 });
    } else {
      const c = P4_CAM[k];
      // the push carries on from P3 at its speed (a linear start); the tilt and the rise ease in from rest
      const u = move(t, a, b - 0.4, { pIn: 1, pOut: 1.8 });
      const lift = move(t, a, b - 0.4, { pIn: P4_TILT_IN, pOut: 1.8 });
      const tgt = c.a.clone().lerp(c.b, lift);
      const pos = c.pos.clone().add(V(0, 0.6 * lift, -1.5 * u));
      cin.shot(pos, tgt, { fov: c.fov, aperture: 0.015, focus: 12 });
    }

    // ---- grade
    if (s === 'P2b') {
      gradeLog(cin, { exposure: 0.95 });
      if (logCutOn()) {
        cin.grade.exposure *= LOG_CUT.exposure;
        cin.grade.vignette = LOG_CUT.vignette;
        if (logDimOn()) cin.grade.exposure *= cin.portrait ? LOG_DIM.exposure.p : LOG_DIM.exposure.l;
      }
    } else gradeExposure(cin);

    // ---- the field: the task cluster flares gold on "Thirteen", the rest dims; on "free" the wake
    const split = smooth(seg(t, T.thirteen - 0.05, T.thirteen + 0.35));
    st.wake.uDim.value = 1 - (1 - SPARE_DIM) * split;
    st.wake.uGoldTint.value = split;
    st.wake.uWakeR.value = t < T.free ? 0 : (t - T.free) * WAKE_SPEED;
    const rise = smooth(seg(t, T.beEnd, T.t1));
    // the haze glow is seen from above only (P2); from below its sheets would read as a ceiling
    st.haze.update({ gold: split, dim: st.wake.uDim.value, wakeR: st.wake.uWakeR.value, gain: s === 'P3' ? 0.28 : 1.3 });
    st.haze.group.visible = s === 'P2';
    // P2 is the field alone: every chip a dot, seen from high over the hall (`P2_FIELD`): the walls, roof, racks and floor
    // are hidden for the shot (restored first, as a frame can come after any other)
    for (const o of st.p2Hidden) o.visible = true;
    st.p2Hidden.length = 0;
    hall.update(cin, {
      t,
      field: {
        run: 1,
        task: 1 + 2.2 * split,
        taskGold: split,
        // P2: seen from high over the hall, every spare chip must still show: the vast field is the shot's point (sweep 8: a
        // dark floor with white dashes and black over its top half)
        ...(s === 'P2' ? (gantryOn(cin.portrait) ? P2_GANTRY.field : P2_FIELD) : {}),
        breath: 0.3 + 0.4 * rise,
        kick: ctx.clock.audio.kickP(t),
        gain: 1 + 0.4 * rise,
      },
      banks: 0,
      haze: 1,
      stars: { hour: nightHour(ctx.clock, t) },
      room: { light: 1, green: 1, door: 0 },
      tripod: { shutter: 1, timer: runClock(ctx.clock, t) },
    });

    if (s === 'P2' && !gantryOn(cin.portrait)) {
      let racksSeen = false;
      for (const o of hall.group.children) {
        if ((o as THREE.Points).isPoints || !o.visible) continue;
        // 9:16 (round 8, `P2_ROWS_P`): the racks themselves stay under the field
        if (rowsOn(cin.portrait) && (o as THREE.InstancedMesh).isInstancedMesh && !racksSeen) {
          racksSeen = true;
          continue;
        }
        o.visible = false;
        st.p2Hidden.push(o);
      }
    }
    log.group.visible = log.panel.group.visible = s !== 'P2' || gantryOn(cin.portrait);

    // ---- the light
    const open = st.begin;
    const woke = t < T.free ? 1 - 0.75 * split : 0.25 + 0.75 * smooth(seg(t, T.free, T.free + 1.2));
    st.streams.update(t, { exposure: 2.4, open, gain: 1.3 * woke, tailFade: 0.5 }, cin.pxH);
    st.maths.update(t, { exposure: 99, open, gain: s === 'P1' || s === 'P2' ? 1 : 0, tailFade: 0 }, cin.pxH);
    st.maths.mesh.visible = s === 'P1' || s === 'P2';
    (st.curls.mat.uniforms.uRise as { value: number }).value = rise;
    st.curls.update(t, { exposure: CURL_EXPOSURE, open, gain: 1 + 0.6 * rise, tailFade: 0.5 }, cin.pxH);
    st.curls.mesh.visible = s === 'P3' || s === 'P4';
  },

  hud(ctx, t) {
    const st = ST.get(ctx);
    if (!st) return;
    const cin = ctx.cin;
    const P = cin.portrait;
    const { T } = st;
    const { s, b } = shotAt(T, t);
    if (s === 'P2b') gradND(cin, { from: 0.6, alpha: 0.82 });
    if (s === 'P2' && gantryOn(P) && P2_GANTRY.foot.alpha > 0) gradND(cin, P2_GANTRY.foot);
    if (s === 'P1' || s === 'P2') {
      // (P1: on a gold rack face; the cluster's centre is the empty aisle: the leader ended in the black, sweep 8)
      // (9:16, P1: over the formula's left end, the leader down the frame's left side: `P1_TAG_P`)
      const tp = s === 'P1' && tagPOn(P);
      const cl = cin.project(s === 'P1' ? (tp ? P1_TAG_P.at : P1_TAG_AT) : HALL.slots.task.clone().add(V(0, 1.4, 0)));
      const aT = env(t, T.thirteen + 0.3, s === 'P1' ? b + 1 : T.freeEnd + 0.15);
      if (tp) tag(cin, PRE1.task, cl.x - 30, cl.y - P1_TAG_P.up, { id: 'sixteen/pre1/task', a: aT, tx: cl.x, ty: cl.y, align: 'left' });
      else tag(cin, PRE1.task, cl.x + (P ? 0 : 220), cl.y - (P ? 260 : 190), { id: 'sixteen/pre1/task', a: aT, tx: cl.x, ty: cl.y, align: P ? 'center' : 'left' });
    }
    if (s === 'P2') {
      const far = cin.project(gantryOn(P) ? P2_GANTRY.spareAt : P ? V(4, 1.2, -82) : V(-9, 1.2, -78));
      tag(cin, PRE1.spare, far.x, far.y - (P ? 230 : 160), { id: 'sixteen/pre1/spare', a: env(t, T.eighty, T.freeEnd + 0.15), tx: far.x, ty: far.y });
    }
    if (s === 'P3') caption(cin, PRE1.wonder, { id: 'sixteen/pre1/wonder', y: P ? 0.2 : 0.16, a: env(t, T.wonder, b - 0.1), frame: 17 });
  },

  lyrics(ctx, t): LyricLook {
    const st = ST.get(ctx);
    if (!st) return { ...VOICES };
    const { s } = shotAt(st.T, t);
    if (s === 'P2b') return { ...VOICES, place: ctx.cin.portrait ? 0.78 : 0.86 };
    return { ...VOICES, place: 'low' };
  },
};
export default section;
