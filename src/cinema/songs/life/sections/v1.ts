import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { LIFE } from '../look.ts';
import { WL } from '../palette.ts';
import { SHARED } from '../copy.ts';
import { Hall, initDawn, hallGrade, panelFrame, panelPoint, PANELS } from '../../../heroes/wl-hall.ts';
import { hallWarm } from '../../../heroes/wl-hall.ts';
import { Needle, type StitchWork } from '../../../heroes/wl-stitch.ts';
import { WlLabel, LABEL, labelGrade } from '../../../heroes/wl-label.ts';
import { panel4, P4 } from './v1-panel.ts';
import { v1Times, type V1Times } from './a-time.ts';
import { smooth, seg } from '../../../kit/anim.ts';

/**
 * V1 (16.73 → ≈44.62; builder A). THE NARRATOR, softly over the piano. PANEL 4 · 1972 (v1-panel.ts), told left
 * to right in the Bayeux's continuous narrative, in the grey light before sunrise.
 *   S1  start → "tore" − WHIP.lead      "Nineteen seventy-two, a bomb tore…": square-on on the airliner whole in its
 *                                      cloudy sky, HERE A BOMB TEARS A PLANE APART above it; a slow push
 *   S2  "tore" → "A" (L2) − 0.25        on "tore" a whip along the cloth to the same airliner parted behind the wing
 *                                      (torn edges; its loose threads stitch in as we arrive: CUT_IN); "…in the sky"
 *   S3  "A" → "she'll" − 0.45           "A flight attendant fell six miles.": the camera falls with the cabin down the
 *                                      cloth through the cloud, the stitched flipbook of the fall (six steps), to the
 *                                      snowy slope; HERE A FLIGHT ATTENDANT FALLS SIX MILES over the first steps
 *   S4  "she'll" − 0.45 → "lived." − 0.2  "We'd have called it: "she'll die"": the verdict tag EASY CALL: SHE'LL DIE
 *                                      stitches itself beside the fall, the needle working its edge (TAG); "Easy
 *                                      call." held on it
 *   S5  "lived." − 0.2 → "Walked" − 0.1  "But she lived.": SHE LIVED in couched gold beside the tag (never over it),
 *                                      the gilt needle at its working edge, AND LIVES at the fall's caption's end;
 *                                      THE DAWN's first step (the warm horizon) warms the cloth
 *   S6  "Walked" − 0.1 → "All" − 0.3     "Walked with a limp all her days": her walk with a stick, the stitched
 *                                      flipbook (twelve figures, the camera stepping from one to the next every
 *                                      WALK.frames frames, short shutter)
 *   S7  "All" − 0.3 → LABELS_T           "All who are among the living…": down to the lower border, the living dog
 *                                      trotting past the dead lion (wl-d's border), a push to the dog on "living"
 *   S8  LABELS_T → end                   "…have hope, the old book says": the wall under the panel, the border's
 *                                      label (Ecclesiastes) and the panel's label side by side (16:9); in 9:16 the
 *                                      border's label, then the panel's
 * Words: SHARED.panels.fall (captions, verdict, SHE LIVED, labels) laid out in v1-panel.ts. Times: a-time.ts ›
 * v1Times (every hit keys to a sung word). The dawn's first step is wl-light's ('lived').
 */

// ---------------------------------------------------------------- tweakables
/** S1: the airliner whole: target (panel m), eye distance 16:9 / 9:16, the push (m closer by the whip) */
const S1 = { x: 0.6, y: 0.25, dist: 0.7, pdist: 0.86, push: 0.06, fov: 30, pfov: 52 };
/** S2: the whip starts this long before "tore" and lasts `dur`; the parted plane's framing */
const WHIP = { lead: 0.12, dur: 0.38 };
const S2 = { x: 1.3, y: 0.24, dist: 0.62, pdist: 0.82, drift: 0.04 };
/** S2: the torn edges' loose threads stitch in after "tore" (s after the word, over dur) */
const CUT_IN = { delay: 0.35, dur: 0.9 };
/** S3: the fall: from the first cabin to the last (copies' centres from P4.fuse), the eye distance, a little roll */
const S3 = { dist: 0.5, pdist: 0.62, roll: 0.035, lead: 0.25, settle: 0.6 };
/** S4: the tag: its framing (the slope and trees below it, room for the lyric tape) */
const S4 = { x: 2.6, y: 0.21, dist: 0.6, pdist: 0.7 };
/** S4: the tag's edge then its words are stitched from "she'll" (edge over EDGE s, words until "Easy" − 0.1) */
const TAG = { edge: 0.85 };
/** S5: tag + SHE LIVED (16:9 wide enough for both; 9:16 the same pair, further back) */
const S5 = { x: 2.74, px: 2.8, y: 0.215, dist: 1.0, pdist: 1.42, ease: 0.6 };
/** S5: SHE LIVED stitched from "lived." over this long; AND LIVES from the end of "lived." */
const LIVED = { dur: 0.8, lives: 0.7 };
/** S6: the walk: a figure every `frames` output frames (30 fps); the eye distance; the figure's height in frame */
const WALK = { frames: 6, dist: 0.5, pdist: 0.6, y: 0.142 };
/** S7: the lower border (panel y of the band's middle), the dog-and-lion's x (P4.dogLion), eye distance */
const S7 = { y: 0.04, dist: 0.34, pdist: 0.4, push: 0.05 };
/** S8: the labels: when the shot starts (s after "hope,"), their panel-x, the eye distance (16:9) */
const LABELS = { after: 0.35, borderX: 3.97, panelX: 3.6, dist: 0.82, pdist: 0.56, split: 0.52 };

let hall: Hall;
let work: StitchWork;
let tagNeedle: Needle;
let goldNeedle: Needle;
let labPanel: WlLabel;
let labBorder: WlLabel;
let T: V1Times;
let shot = 1;

const ease = (a: number, b: number, t: number) => smooth(seg(t, a, b));
const P = (x: number, y: number) => panelPoint('p4', x, y);
const normal = () => panelFrame('p4').normal;
/** a square-on eye `dist` m out from panel point (x, y) */
function squareEye(x: number, y: number, dist: number) {
  const t = P(x, y);
  return { pos: t.clone().addScaledVector(normal(), dist), target: t };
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
    work.schedule('fall.tag.edge', T.shell, T.shell + TAG.edge);
    work.schedule('fall.tag.eyelet', T.shell + TAG.edge, T.shell + TAG.edge + 0.1);
    work.schedule('fall.tag.text', T.shell + TAG.edge + 0.1, T.easy - 0.1);
    work.schedule('fall.lived', T.lived, T.lived + LIVED.dur);
    work.schedule('fall.cap.lives', T.livedEnd, T.livedEnd + LIVED.lives);
    tagNeedle = new Needle({ thread: WL.walnut });
    goldNeedle = new Needle({ thread: WL.gold, gilt: true });
    ctx.group.add(tagNeedle.group, goldNeedle.group);
    // the labels on the wall under the panel: the border's (Ecclesiastes) under the dog and lion, the panel's beside it
    labBorder = await WlLabel.create(ctx.cin, { label: SHARED.panels.fall.border.label, id: 'life/v1/label-border', medium: null });
    labPanel = await WlLabel.create(ctx.cin, { label: SHARED.panels.fall.label, id: 'life/v1/label-panel' });
    hall.hangLabel(labBorder, 'p4', LABELS.borderX);
    hall.hangLabel(labPanel, 'p4', LABELS.panelX);

    await hallWarm(ctx);
  },
  update(ctx: SectionCtx, sub: SubFrame) {
    const cin = ctx.cin;
    const t = sub.t;
    const ft = sub.frameT;
    hall.update(t, cin);
    // time-lapse stitching steps with the frame (as the real thing), never smeared across the shutter
    work.update(ft);
    const labelsT = T.hope + LABELS.after;
    shot = ft < T.tore - WHIP.lead ? 1 : ft < T.a - 0.25 ? 2 : ft < T.shell - 0.45 ? 3 : ft < T.lived - 0.2 ? 4 : ft < T.walked - 0.1 ? 5 : ft < T.all - 0.3 ? 6 : ft < labelsT ? 7 : 8;
    const por = cin.portrait;
    const fov = por ? S1.pfov : S1.fov;
    let pos: THREE.Vector3;
    let target: THREE.Vector3;
    let roll = 0;
    let meterAt = P(S1.x, S1.y);
    if (shot === 1) {
      const k = ease(T.start, T.tore, t);
      const e = squareEye(S1.x, S1.y, (por ? S1.pdist : S1.dist) - S1.push * k);
      pos = e.pos;
      target = e.target;
    } else if (shot === 2) {
      // the whip: from the whole plane to the parted one, fast and eased, then a slow drift
      const k = ease(T.tore - WHIP.lead, T.tore - WHIP.lead + WHIP.dur, t);
      const x = S1.x + (S2.x - S1.x) * k + S2.drift * ease(T.tore, T.a, t);
      const d = (por ? S1.pdist : S1.dist) - S1.push + ((por ? S2.pdist : S2.dist) - (por ? S1.pdist : S1.dist) + S1.push) * k;
      const e = squareEye(x, S1.y + (S2.y - S1.y) * k, d);
      pos = e.pos;
      target = e.target;
      meterAt = P(S2.x, S2.y);
    } else if (shot === 3) {
      // fall with the cabin: along its six steps, easing into the slope
      const k = ease(T.a - 0.25, T.shell - 0.45 - S3.settle, t);
      const F = P4.fuse;
      const x = F.at[0] + F.step[0] * (F.n - 1) * k;
      const y = F.at[1] + F.step[1] * (F.n - 1) * k + 0.02 * (1 - k);
      const e = squareEye(x + 0.05, y, por ? S3.pdist : S3.dist);
      pos = e.pos;
      target = e.target;
      roll = S3.roll * Math.sin(k * Math.PI);
      meterAt = P(x, y);
    } else if (shot === 4) {
      const k = ease(T.shell - 0.45, T.shell + 0.4, t);
      const from = P4.fuse.at[0] + P4.fuse.step[0] * (P4.fuse.n - 1) + 0.05;
      const x = from + (S4.x - from) * k;
      const e = squareEye(x, S4.y, por ? S4.pdist : S4.dist);
      pos = e.pos;
      target = e.target;
      meterAt = P(S4.x, S4.y);
    } else if (shot === 5) {
      const k = ease(T.lived - 0.2, T.lived - 0.2 + S5.ease, t);
      const x = S4.x + ((por ? S5.px : S5.x) - S4.x) * k;
      const y = S4.y + (S5.y - S4.y) * k;
      const d = (por ? S4.pdist : S4.dist) + ((por ? S5.pdist : S5.dist) - (por ? S4.pdist : S4.dist)) * k;
      const e = squareEye(x, y, d);
      pos = e.pos;
      target = e.target;
      meterAt = P(S5.x, S5.y);
    } else if (shot === 6) {
      // the stitched flipbook: the eye steps to the next figure every WALK.frames frames
      const W = P4.walk;
      const k = Math.max(0, Math.min(W.n - 1, Math.floor(((ft - (T.walked - 0.1)) * 30) / WALK.frames)));
      const x = W.x0 + W.dx * k;
      const e = squareEye(x, WALK.y, por ? WALK.pdist : WALK.dist);
      pos = e.pos;
      target = e.target;
      meterAt = P(x, WALK.y);
    } else if (shot === 7) {
      // down to the lower border: the dog trots past the lion; on "living" a push to the dog
      const W = P4.walk;
      const lastX = W.x0 + W.dx * (W.n - 1);
      const k = ease(T.all - 0.3, T.all + 0.7, t);
      const x = lastX + (P4.dogLion - lastX) * k;
      const y = WALK.y + (S7.y - WALK.y) * k;
      const d = (por ? WALK.pdist : WALK.dist) + ((por ? S7.pdist : S7.dist) - (por ? WALK.pdist : WALK.dist)) * k - S7.push * ease(T.living - 0.2, T.living + 0.8, t);
      const e = squareEye(x - 0.03 * ease(T.living - 0.2, T.living + 0.8, t), y, d);
      pos = e.pos;
      target = e.target;
      meterAt = P(P4.dogLion, S7.y);
    } else {
      // the labels on the wall
      const f = panelFrame('p4');
      const wallY = LABEL.sill - labBorder.h / 2;
      let cx: number;
      let dist = LABELS.dist;
      if (!por) cx = (LABELS.borderX + LABELS.panelX) / 2;
      else {
        // 9:16: the border's label, then the panel's
        const k = ease(labelsT + LABELS.split * (T.end - labelsT), labelsT + LABELS.split * (T.end - labelsT) + 0.5, t);
        cx = LABELS.borderX + (LABELS.panelX - LABELS.borderX) * k;
        dist = LABELS.pdist;
      }
      const k0 = ease(labelsT - 0.05, labelsT + 0.55, t);
      const centre = f.origin.clone().addScaledVector(f.right, cx).setY(wallY + (S7.y + 1.3 - wallY) * (1 - k0));
      centre.z = 0.02;
      target = centre;
      pos = centre.clone().addScaledVector(f.normal, dist);
      meterAt = labBorder.face(0.5, 0.5);
    }
    cin.shot(pos, target, { fov: shot === 8 ? (por ? 54 : 32) : fov, aperture: shot === 8 ? 0.0015 : 0.002, roll });
    hall.lod(cin.camera.position);
    hall.motes(new THREE.Box3(new THREE.Vector3(target.x - 1.2, target.y - 0.6, 0.08), new THREE.Vector3(target.x + 1.2, target.y + 0.6, pos.z + 0.4)));
    hallGrade(cin, t, { meter: { p: meterAt, n: normal() } });
    if (shot === 8) labelGrade(cin);
    // the needles at their working edges (only while that stitching runs)
    poseNeedle(tagNeedle, 'fall.tag', ft, shot === 4);
    poseNeedle(goldNeedle, 'fall.lived', ft, shot === 5);
  },
  // a stepped flipbook wants a short shutter (each figure crisp); the whip keeps the long one
  shutter: (ctx: SectionCtx, t: number) => (t >= T.walked - 0.1 && t < T.all - 0.3 ? 0.2 : 0.5),
  lyrics: (ctx: SectionCtx, t: number): LyricLook => {
    // the line sits on the clean linen or wall under each picture, never over a caption, the tag or a label
    const por = ctx.cin.portrait;
    const s = t < T.a - 0.25 ? 1 : t < T.shell - 0.45 ? 3 : t < T.walked - 0.1 ? 4 : t < T.all - 0.3 ? 6 : t < T.hope + LABELS.after ? 7 : 8;
    // the border shot and the labels' wall: the line sits low on the clean lime-wash below
    if (s === 8 || s === 7) return { ...LIFE, place: por ? 0.88 : 0.9 };
    return { ...LIFE, place: por ? 0.86 : 0.88 };
  },
};
export default section;
