import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { LIFE } from '../look.ts';
import { WL, setVoid } from '../palette.ts';
import { SHARED } from '../copy.ts';
import { Hall, initDawn, hallGrade, panelFrame, panelPoint, PANELS } from '../../../heroes/wl-hall.ts';
import { hallWarm } from '../../../heroes/wl-hall.ts';
import { Needle, type StitchWork } from '../../../heroes/wl-stitch.ts';
import { WlLabel, LABEL, labelGrade } from '../../../heroes/wl-label.ts';
import { LABEL_W, hemSillIf, hemPose } from './d-label-shot.ts';
import { panel4, P4 } from './v1-panel.ts';
import { v1Times, type V1Times } from './a-time.ts';
import { seg } from '../../../kit/anim.ts';
import { mj, glide, steady } from './cam.ts';

/**
 * V1 (16.73 → ≈44.62; builder A). THE NARRATOR, softly over the piano. PANEL 4 · 1972 (v1-panel.ts), told left
 * to right in the Bayeux's continuous narrative, in the grey light before sunrise.
 *   S1  start → "tore" − CUT        "Nineteen seventy-two, a bomb tore…": square-on on the airliner whole in its
 *                                      cloudy sky, HERE A BOMB TEARS A PLANE APART above it; a slow push
 *   S2  "tore" − CUT → "A" − 0.25        a cut on "tore" to the same airliner parted behind the wing (torn edges; its
 *                                      loose threads stitch in: CUT_IN); "…in the sky", a slow drift (the polish
 *                                      pass, 2026-10-23: a cut, no whip, under the soft piano)
 *   S3  "A" − 0.25 → "she'll" − 0.45    "A flight attendant fell six miles.": the camera falls with the cabin down the
 *                                      cloth through the cloud, the stitched flipbook of the fall (six steps), to the
 *                                      snowy slope; HERE A FLIGHT ATTENDANT FALLS SIX MILES over the first steps
 *   S4  "she'll" − 0.45 → "Easy"        "We'd have called it: "she'll die"": the camera drifts on from the fall to the
 *                                      verdict tag (one glide, no jump) and EASY CALL: SHE'LL DIE stitches itself
 *                                      beside the fall, the needle working its edge (TAG); held to "Easy"
 *   S5  "Easy" → "limp" − CUT           "Easy call. But she lived.": one slow pull back to the tag and the linen beside it,
 *                                      where SHE LIVED is couched in gold on "lived." (the gilt needle at its working
 *                                      edge) and AND LIVES at the fall's caption's end; THE DAWN's first step warms the
 *                                      cloth; held so SHE LIVED reads whole (≈0.9 s) before the cut
 *   S6  "limp" − CUT → "All" − 0.3       "…with a limp all her days": her walk with a stick, the eight figures stitched
 *                                      one after another along the row in a still frame (WALK), so she walks across
 *                                      it step by step and her days pass (the cap off, the hair greying: v1-panel AGE);
 *                                      the needle at the working edge. 9:16: the first four, then a cut to the last four
 *   S7  "All" − 0.3 → LABELS_T           "All who are among the living…": a cut down to the lower border, the living dog
 *                                      trotting past the dead lion (wl-d's border), a slow push to the dog on "living"
 *   S8  LABELS_T → end                   "…have hope, the old book says": a cut to the wall under the panel, the
 *                                      border's label (Ecclesiastes) and the panel's label side by side (16:9); in 9:16
 *                                      the border's label, then a cut to the panel's
 * Words: SHARED.panels.fall (captions, verdict, SHE LIVED, labels) laid out in v1-panel.ts. Times: a-time.ts ›
 * v1Times (every hit keys to a sung word). The dawn's first step is wl-light's ('lived').
 */

// ---------------------------------------------------------------- tweakables
/** S1: the airliner whole: target (panel m), eye distance 16:9 / 9:16, the push (m closer by the whip) */
const S1 = { x: 0.6, y: 0.25, dist: 0.7, pdist: 0.86, push: 0.06, fov: 30, pfov: 52 };
/** a cut lands this long before its word (s) */
const CUT = 0.08;
/** S2: the parted plane's framing */
const S2 = { x: 1.3, y: 0.24, dist: 0.62, pdist: 0.82, drift: 0.04 };
/** S2: the torn edges' loose threads stitch in after "tore" (s after the word, over dur) */
const CUT_IN = { delay: 0.35, dur: 0.9 };
/** S3: the fall: from the first cabin (held `lead` s after the cut) to the last (reached `settle` s before "she'll" −
 * 0.45; copies' centres from P4.fuse), the eye distance, a little roll */
const S3 = { dist: 0.5, pdist: 0.62, roll: 0.035, lead: 0.25, settle: 0.6 };
/** S4: the tag: its framing (the slope and trees below it, room for the lyric tape); the camera arrives on it this long
 * after "she'll" − 0.45 (the fall and the drift to the tag are one glide: S3's keys, then this one) */
const S4 = { x: 2.6, y: 0.21, dist: 0.6, pdist: 0.85, settle: 1.6 };
/** S4: the tag's edge then its words are stitched from "she'll" (edge over EDGE s, words until "Easy" − 0.1) */
const TAG = { edge: 0.5, lead: 1.25, text: 0.72, textEnd: 0.62 };
/** S5: tag + SHE LIVED (16:9 wide enough for both; 9:16 the same pair, further back); the pull back runs from
 * "Easy" to "lived." + PULL_LAND (one slow, eased move) */
const S5 = { x: 2.74, px: 2.8, y: 0.215, dist: 1.0, pdist: 1.35 };
const PULL_LAND = 0.1;
/** …and starts this long before "Easy" (s), on the held tag (window 4: from "Easy" itself the 1.6 s pull kinked as it
 * set off, 2.3 px/frame² in 9:16) */
const PULL_LEAD = 0.7;
/** S5: SHE LIVED stitched from "lived." over this long; AND LIVES from the end of "lived." */
const LIVED = { dur: 0.72, lead: 0.3, lives: 0.7 };
/** S6: the walk in a still frame: its centre's height (panel m; 9:16 `py`, high enough that the labels on the wall
 * below stay out of the tall frame), the frame's width 16:9 (the whole row) and 9:16 (four
 * figures at a time), each figure stitched over `dur` s, the last finished `end` s before the cut to S7 */
const WALK = { y: 0.142, py: 0.2, w16: 1.25, w9: 0.6, dur: 0.34, end: 0.12 };
/** S7: the lower border (panel y of the band's middle), the dog-and-lion's x (P4.dogLion), eye distance */
const S7 = { y: 0.04, dist: 0.34, pdist: 0.4, push: 0.04 };
/** S8: the labels: when the shot starts (s after "hope,"), their panel-x, the eye distance (16:9), how far the aim drops below the cards (m: the cards sit high, the lyric clear under them) */
/** the label shot: 9:16 the border's card, then a cut (at `split` of the hold) to the panel's, each centred on its own
 * card at `pdist` (window 10: 0.56 → 0.40 for the narrower 9:16 cards, LABEL_W). 16:9 (window 11): both cards hang
 * just under the hem (d-label-shot HEM) and the frame holds them with the lower border across its top (`hemShow` m of
 * cloth: the whole border, the dog and lion over the border's card; the cards' span `hemFill` of the width); `dist` and
 * `aimDrop` were the old wall framing's */
const LABELS = { after: 0.35, borderX: 3.97, panelX: 3.6, dist: 0.82, pdist: 0.4, split: 0.52, aimDrop: 0.06, paimDrop: 0.0, hemFill: 0.8, hemShow: 0.1, hem9: true, ptape: 0.3, pborder: { w: 0.27, fill: 0.9, x: 3.954 }, ppanel: { w: 0.27, fill: 0.9, x: 3.62 }, pshow: 0.118 };
/**
 * S8, THE PROVERB'S LABEL ALONE (sweep 10 round 8; critics 3 row 10, 4 #12 and 8 defect 3: on "the old book says" 9:16
 * gave the proverb's card 1.37 s and cut to Panel 4's card, about 30 words, for 1.30 s; 16:9 held both side by side
 * for 2.67 s. Neither could be read, and the proverb is the one thing that explains the standing dog and the lion on
 * its back). Now the border's card (the proverb) holds the whole shot in both aspects, the dog and the lion over it;
 * Panel 4's card is not shown here (its facts are stitched on the cloth: HERE A FLIGHT ATTENDANT FALLS SIX MILES ·
 * AND LIVES). `fill16`: the 16:9 card's share of the frame's width at most; `tape16`: the share of the 16:9 frame's
 * height kept under the card for the read-along's two-line tape (at d-label-shot HEM's own share the tape lay over the
 * card's foot). `on: false` (or `--q "&wlproverb=0"`) =
 * the two cards (16:9 side by side, 9:16 one after the other at LABELS.split).
 */
const PROVERB_ALONE = { on: typeof location === 'undefined' || new URLSearchParams(location.search).get('wlproverb') !== '0', fill16: 0.8, tape16: 0.34 };
/** 9:16, the walk's still frame (S6, "limp" − CUT → "All" − 0.3): the tall frame reaches down the wall to the two wall
 * cards under the dado rail, and they showed cut by its foot under the tape (sweep 10 round 9). In the shots listed here
 * both cards are off the wall in 9:16, so the proverb's card is first seen whole in its own shot (S8). `&wlcards9=0` = before. */
const CARDS_OUT9 = { on: typeof location === 'undefined' || new URLSearchParams(location.search).get('wlcards9') !== '0', shots: [6] };
/** `pborder` (9:16, window 13): the border's card is printed wider (`w`, m; its type scaled with it from LABEL_W, so the
 * layout is the same, bigger) and read in a wider frame (the card `fill` of the width: ~0.30 m), so the dog and the
 * dead lion its title names are both whole over it (~0.25 m of border; at LABEL_W's 0.2 m card the ~0.21 m frame cut
 * the dog at the left edge and the lion's mane at the right, 42.0-43.0); the cell's bars stay off the frame. `x`: the
 * 9:16 card's panel-x, so the dog and the lion sit centred over it (at `borderX` the dog's tail was ~3% off the left edge) */
/** `ppanel` (9:16, window 14): Panel 4's card the same way (printed `w` m wide, type scaled, read with the card `fill` of
 * the width: a ~0.30 m frame), hung at `x`, the mid-height of the yellow bar between two border compartments (wl-border
 * pitch 0.1376 m; the bars either side at ~3.48 and ~3.76), so the lion and the bird pair over it are both whole, a bar
 * at each edge (the 0.2 m card at 3.6, read at fill 0.94, cut the pair's second bird's head at the right edge, 44.3).
 * `pshow` (9:16, window 14): m of cloth over the hem at the frame's top, on the card's plane: the cloth stands 7 cm
 * nearer the lens, so at fov 54 the frame's top falls ~3.6 cm lower on it, and HEM.show's 0.095 cut the band's top
 * (the lion's tail tuft, 44.3); 0.118 holds the whole band, its top edge just under the frame's top, and keeps the
 * walk's ground line and feet ~1 cm above the band out of it (0.13 showed them cut at the top) */
/** sweep 7 (Depth): the cloth shots S1-S7 are seen from `yaw`° west of square-on (9:16 `pyaw`; 0 = square-on): the
 * panel recedes east, the stitches' relief catches the window light at a slant, and the lens is opened (`ap`, the
 * aperture's radius in m; `pap` 9:16) so the near and far cloth soften while the aim stays sharp (clothEye) */
const ANGLE = { yaw: 22, pyaw: 22, ap: 0.008, pap: 0.006 };

let hall: Hall;
let work: StitchWork;
let tagNeedle: Needle;
let goldNeedle: Needle;
let labPanel: WlLabel;
let labBorder: WlLabel;
let T: V1Times;
let shot = 1;

const ease = (a: number, b: number, t: number) => mj(seg(t, a, b));
/** when the walk's k-th figure starts to be stitched: evenly from the cut on "limp" to just before "All" */
function walkStart(k: number) {
  const w0 = T.limp - CUT;
  const w1 = T.all - 0.3 - WALK.end - WALK.dur;
  return w0 + ((w1 - w0) * k) / (P4.walk.n - 1);
}
const P = (x: number, y: number) => panelPoint('p4', x, y);
const normal = () => panelFrame('p4').normal;
/** a square-on eye `dist` m out from panel point (x, y) */
function squareEye(x: number, y: number, dist: number) {
  const t = P(x, y);
  return { pos: t.clone().addScaledVector(normal(), dist), target: t };
}
/**
 * The eye of a cloth shot (S1-S7): the square-on shot `squareEye(x, y, dist)` would frame, seen from `ANGLE.yaw`°
 * west of square-on, so the panel recedes east (the story's way) and the near and far cloth soften. The aim moves west
 * by T²·dist·tan(yaw) (T: the frame's horizontal half-width over its distance) and the eye stays `dist` from it, so the
 * frame's edges land a few cm beyond the square-on shot's (the near side's cloth reads ≤ 1.2× larger at the edge, the
 * far side smaller) and every framing constant still means what it did.
 */
function clothEye(x: number, y: number, dist: number, por: boolean, aspect: number, fov: number) {
  const yaw = THREE.MathUtils.degToRad(por ? ANGLE.pyaw : ANGLE.yaw);
  if (yaw === 0) return squareEye(x, y, dist);
  const T = Math.tan(THREE.MathUtils.degToRad(fov) / 2) * aspect;
  const c = -T * T * dist * Math.tan(yaw);
  const f = panelFrame('p4');
  const t = P(x + c, y);
  const dir = f.normal.clone().multiplyScalar(Math.cos(yaw)).addScaledVector(f.right, -Math.sin(yaw));
  return { pos: t.clone().addScaledVector(dir, dist), target: t };
}

function poseNeedle(nd: Needle, prefix: string, t: number, show: boolean) {
  const e = work.edge(prefix, t);
  if (!show || !e.active) {
    nd.pose({ tip: new THREE.Vector3(), eyeDir: new THREE.Vector3(0, 1, 0), visible: false });
    return;
  }
  const f = panelFrame('p4');
  // the needle has just come up beside the last stitch: its point in the cloth, the shaft leaning out and up-right
  const tip = e.world.clone().addScaledVector(e.normal, -0.003);
  const dir = e.normal.clone().multiplyScalar(0.75).addScaledVector(f.up, 0.5).addScaledVector(f.right, 0.35).normalize();
  const eye = tip.clone().addScaledVector(dir, nd.len * 0.93);
  const mid = eye.clone().addScaledVector(e.normal, 0.012).addScaledVector(f.up, -0.02);
  nd.pose({ tip, eyeDir: dir, threadTo: [mid, e.world.clone().addScaledVector(e.normal, 0.0012)] });
}

const section: CinemaSection = {
  async setup(ctx: SectionCtx) {
    initDawn(ctx.clock);
    T = v1Times(ctx);
    hall = new Hall({ motes: { n: 1600 } });
    ctx.group.add(hall.group);
    const p4 = PANELS.p4;
    hall.addBorders('R1', { x0: p4.x0 - 1.2, x1: p4.x1 + 1.5 });
    work = hall.addWork(panel4(), 'p4', { inkUnder: 0.3 });
    // what the song stitches as it's sung
    work.schedule('fall.plane.parted.cut', T.tore + CUT_IN.delay, T.tore + CUT_IN.delay + CUT_IN.dur);
    // the tag's words land as they're sung: its edge before "she'll", EASY CALL: leading in, SHE'LL DIE on "she'll die"
    work.schedule('fall.tag.edge', T.shell - TAG.lead, T.shell - TAG.lead + TAG.edge);
    work.schedule('fall.tag.eyelet', T.shell - TAG.lead + TAG.edge, T.shell - TAG.lead + TAG.edge + 0.08);
    work.schedule('fall.tag.text', T.shell - TAG.text, T.shell + TAG.textEnd);
    work.schedule('fall.lived', T.lived - LIVED.lead, T.lived - LIVED.lead + LIVED.dur);
    work.schedule('fall.cap.lives', T.livedEnd, T.livedEnd + LIVED.lives);
    // her walk: the eight figures stitched one after another along the row in S6's still frame
    for (let k = 0; k < P4.walk.n; k++) work.schedule(`fall.walk.${k}`, walkStart(k), walkStart(k) + WALK.dur);
    tagNeedle = new Needle({ thread: WL.walnut });
    goldNeedle = new Needle({ thread: WL.gold, gilt: true });
    ctx.group.add(tagNeedle.group, goldNeedle.group);
    // the labels on the wall under the panel: the border's (Ecclesiastes) under the dog and lion, the panel's beside it
    // 9:16 prints both cards with d-label-shot LABEL_W's layout (as ch1/ch2/the bridge; window 10) scaled to the width
    // their reads need to hold whole border motifs (LABELS.pborder, window 13; LABELS.ppanel, window 14)
    const wp = ctx.cin.portrait ? { width: LABELS.ppanel.w, body: (LABEL_W.body * LABELS.ppanel.w) / LABEL_W.w9 } : {};
    const wb = ctx.cin.portrait ? { width: LABELS.pborder.w, body: (LABEL_W.body * LABELS.pborder.w) / LABEL_W.w9 } : {};
    labBorder = await WlLabel.create(ctx.cin, { label: SHARED.panels.fall.border.label, id: 'life/v1/label-border', medium: null, ...wb });
    labPanel = await WlLabel.create(ctx.cin, { label: SHARED.panels.fall.label, id: 'life/v1/label-panel', ...wp });
    // under the dado rail; 16:9 raises them under the hem in their own shot (update, S8)
    hall.hangLabel(labBorder, 'p4', ctx.cin.portrait ? LABELS.pborder.x : LABELS.borderX);
    hall.hangLabel(labPanel, 'p4', ctx.cin.portrait ? LABELS.ppanel.x : LABELS.panelX);

    await hallWarm(ctx);
  },
  update(ctx: SectionCtx, sub: SubFrame) {
    setVoid(ctx.cin); // frame order: the void by name (palette VOID)
    const cin = ctx.cin;
    const t = sub.t;
    const ft = sub.frameT;
    hall.update(t, cin);
    // time-lapse stitching steps with the frame (as the real thing), never smeared across the shutter
    work.update(ft);
    const labelsT = T.hope + LABELS.after;
    shot = ft < T.tore - CUT ? 1 : ft < T.a - 0.25 ? 2 : ft < T.shell - 0.45 ? 3 : ft < T.easy ? 4 : ft < T.limp - CUT ? 5 : ft < T.all - 0.3 ? 6 : ft < labelsT ? 7 : 8;
    const por = cin.portrait;
    // 16:9: the two cards hang just under the hem (d-label-shot HEM: the border's card under its dog and lion) only in
    // their own shot, a cut in and out; in every other shot under the dado rail (raised, they showed at the foot of the
    // walk's whole-row frame S6 under the read-along, 36.8)
    hall.hangLabel(labBorder, 'p4', por ? LABELS.pborder.x : LABELS.borderX, hemSillIf(por, shot === 8, LABELS.hem9));
    hall.hangLabel(labPanel, 'p4', por ? LABELS.ppanel.x : LABELS.panelX, hemSillIf(por, shot === 8, LABELS.hem9));
    // the proverb's card alone in its shot (PROVERB_ALONE): Panel 4's card is not on the wall beside it
    labPanel.group.visible = !(PROVERB_ALONE.on && shot === 8);
    // 9:16: no wall card in the walk's frame (CARDS_OUT9)
    const out9 = CARDS_OUT9.on && por && CARDS_OUT9.shots.includes(shot);
    labBorder.group.visible = !out9;
    if (out9) labPanel.group.visible = false;
    const fov = por ? S1.pfov : S1.fov;
    let pos: THREE.Vector3;
    let target: THREE.Vector3;
    let roll = 0;
    let meterAt = P(S1.x, S1.y);
    if (shot === 1) {
      const k = ease(T.start, T.tore, t);
      const e = clothEye(S1.x, S1.y, (por ? S1.pdist : S1.dist) - S1.push * k, por, cin.aspect, fov);
      pos = e.pos;
      target = e.target;
    } else if (shot === 2) {
      // a cut on "tore" to the parted plane, then a slow drift
      const x = S2.x + S2.drift * ease(T.tore - CUT, T.a, t);
      const e = clothEye(x, S2.y, por ? S2.pdist : S2.dist, por, cin.aspect, fov);
      pos = e.pos;
      target = e.target;
      meterAt = P(S2.x, S2.y);
    } else if (shot === 3 || shot === 4 || shot === 5) {
      // S3 → S4 as ONE move: the camera falls with the cabin along its six steps, then drifts on to the verdict tag
      // (a monotone glide through FALL_KEYS, steadied: no stop on the slope, no jump to the tag); S5 from "call." one
      // slow pull back to the tag and the linen beside it, where SHE LIVED is couched in gold on "lived."
      const F = P4.fuse;
      const d3 = por ? S3.pdist : S3.dist;
      const d4 = por ? S4.pdist : S4.dist;
      const kt = [T.a - 0.25 + S3.lead, T.shell - 0.45 - S3.settle, T.shell - 0.45 + S4.settle];
      const kx = [F.at[0] + 0.05, F.at[0] + F.step[0] * (F.n - 1) + 0.05, S4.x];
      const ky = [F.at[1] + 0.02, F.at[1] + F.step[1] * (F.n - 1), S4.y];
      const kd = [d3, d3, d4];
      const lo = T.a - 0.25;
      const hi = T.limp - CUT;
      const G = (v: number[]) => steady((u) => glide(u, kt.map((tt, i) => ({ t: tt, v: v[i] }))), t, lo, hi);
      const k5 = ease(T.easy - PULL_LEAD, T.lived + PULL_LAND, t);
      const x = G(kx) + ((por ? S5.px : S5.x) - S4.x) * k5;
      const y = G(ky) + (S5.y - S4.y) * k5;
      const d = G(kd) + ((por ? S5.pdist : S5.dist) - d4) * k5;
      const e = clothEye(x, y, d, por, cin.aspect, fov);
      pos = e.pos;
      target = e.target;
      const kf = seg(t, kt[0], kt[1]);
      roll = S3.roll * Math.sin(kf * Math.PI);
      meterAt = shot === 3 ? P(x, y) : P(S4.x + (S5.x - S4.x) * k5, S4.y + (S5.y - S4.y) * k5);
    } else if (shot === 6) {
      // the walk in a still frame: the whole row (16:9); 9:16 the first four figures, then a cut to the last four
      const W = P4.walk;
      const half = por && ft >= walkStart(Math.floor(W.n / 2)) - CUT ? 1 : 0;
      const x = por ? W.x0 + W.dx * (half ? (W.n - 1) - (W.n / 2 - 1) / 2 : (W.n / 2 - 1) / 2) : W.x0 + (W.dx * (W.n - 1)) / 2;
      const w = por ? WALK.w9 : WALK.w16;
      const dist = w / cin.aspect / 2 / Math.tan(THREE.MathUtils.degToRad(fov) / 2);
      const e = clothEye(x, por ? WALK.py : WALK.y, dist, por, cin.aspect, fov);
      pos = e.pos;
      target = e.target;
      meterAt = P(x, WALK.y);
    } else if (shot === 7) {
      // a cut down to the lower border: the dog trots past the lion; a slow push to the dog from "living"
      const kp = ease(T.living - 0.2, T.hope + LABELS.after, t);
      const d = (por ? S7.pdist : S7.dist) - S7.push * kp;
      const e = clothEye(P4.dogLion - 0.03 * kp, S7.y, d, por, cin.aspect, fov);
      pos = e.pos;
      target = e.target;
      meterAt = P(P4.dogLion, S7.y);
    } else {
      // the labels on the wall
      const f = panelFrame('p4');
      let wallY = LABEL.sill - labBorder.h / 2;
      let cx: number;
      let dist = LABELS.dist;
      if (!por) cx = (LABELS.borderX + LABELS.panelX) / 2;
      else {
        // 9:16: the border's label, then a cut to the panel's (each centred on its own card)
        const second = !PROVERB_ALONE.on && ft >= labelsT + LABELS.split * (T.end - labelsT);
        cx = second ? LABELS.ppanel.x : LABELS.pborder.x;
        wallY = LABEL.sill - (second ? labPanel : labBorder).h / 2;
        dist = LABELS.pdist;
      }
      const centre = f.origin.clone().addScaledVector(f.right, cx).setY(wallY - (por ? LABELS.paimDrop : LABELS.aimDrop));
      centre.z = 0.02;
      target = centre;
      pos = centre.clone().addScaledVector(f.normal, dist);
      if (!por) {
        // 16:9: both cards under the hem, the lower border's dog and lion across the frame's top (d-label-shot HEM)
        const h = PROVERB_ALONE.on
          ? hemPose([labBorder], 32, cin.aspect, { fill: PROVERB_ALONE.fill16, show: LABELS.hemShow, tape: PROVERB_ALONE.tape16 })
          : hemPose([labBorder, labPanel], 32, cin.aspect, { fill: LABELS.hemFill, show: LABELS.hemShow });
        pos = h.pos;
        target = h.target;
      } else if (LABELS.hem9) {
        // 9:16 (window 12): each card under the hem in turn, the lower border across the frame's top (the dog and the
        // dead lion over the border's card), the read-along under it; was the card at the top over bare wall
        const second = !PROVERB_ALONE.on && ft >= labelsT + LABELS.split * (T.end - labelsT);
        const h = hemPose([second ? labPanel : labBorder], 54, cin.aspect, { fill: second ? LABELS.ppanel.fill : LABELS.pborder.fill, tape: LABELS.ptape, show: LABELS.pshow });
        pos = h.pos;
        target = h.target;
      }
      meterAt = labBorder.face(0.5, 0.5);
    }
    cin.shot(pos, target, { fov: shot === 8 ? (por ? 54 : 32) : fov, aperture: shot === 8 ? 0.0015 : por ? ANGLE.pap : ANGLE.ap, roll });
    hall.lod(cin.camera.position);
    hall.motes(new THREE.Box3(new THREE.Vector3(target.x - 1.2, target.y - 0.6, 0.08), new THREE.Vector3(target.x + 1.2, target.y + 0.6, pos.z + 0.4)));
    hallGrade(cin, t, { meter: { p: meterAt, n: normal() } });
    if (shot === 8) labelGrade(cin);
    // the needles at their working edges (only while that stitching runs)
    poseNeedle(tagNeedle, shot === 6 ? 'fall.walk' : 'fall.tag', ft, shot === 4 || shot === 6);
    poseNeedle(goldNeedle, 'fall.lived', ft, shot === 5);
  },
  shutter: () => 0.5,
  lyrics: (ctx: SectionCtx, t: number): LyricLook => {
    // the line sits on the clean linen or wall under each picture, never over a caption, the tag or a label
    const por = ctx.cin.portrait;
    const s = t < T.a - 0.25 ? 1 : t < T.shell - 0.45 ? 3 : t < T.limp - CUT ? 4 : t < T.all - 0.3 ? 6 : t < T.hope + LABELS.after ? 7 : 8;
    // the border shot and the labels' wall: the line sits low on the clean lime-wash below
    if (s === 8 || s === 7) return { ...LIFE, place: por ? 0.88 : 0.9 };
    return { ...LIFE, place: por ? 0.86 : 0.88 };
  },
};
export default section;
