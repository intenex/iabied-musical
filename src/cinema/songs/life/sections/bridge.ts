import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { LIFE } from '../look.ts';
import { Hall, initDawn, hallGrade, hallWarm, panelPoint, panelFrame } from '../../../heroes/wl-hall.ts';
import { Needle, type StitchWork } from '../../../heroes/wl-stitch.ts';
import { clamp01, smooth, seg, easeInOutCubic } from '../../../kit/anim.ts';
import { WL } from '../palette.ts';
import { panel7, P7, type Vignette } from './bridge-panel.ts';
import { dTimes, type DTimes } from './d-time.ts';
import { LabelShot, P7_LABEL_X } from './d-label-shot.ts';
import { labelGrade } from '../../../heroes/wl-label.ts';

/**
 * BRIDGE (builder D) · 190.88–216.72 · THE SKEPTIC (`duet`) with the choir's "Live well!"; a joyful double-time
 * gospel groove from ≈191 that stops at ≈214. Panel 7, "Any day", on the north wall (p7, x 36.5–42.5) in the
 * morning sun: the vignettes are stitched in time-lapse as they're sung (bridge-panel.ts). docs/storyboard-19.md ›
 * BRIDGE. Shots (chosen on sub.frameT, moving on sub.t):
 *   B0  bridgeOn → live − WHIP   "And when you've spoken up and done all you can do": HERE THEY SPEAK UP, WRITE AND
 *                                VOTE (a letter posted, a ballot cast, two talking), its last stitch on "done"
 *   B1  → bathe − WHIP           "Live well!": a whip east to AND THEN THEY LIVE WELL, couched in gold on "well!"
 *   B2  → laugh − WHIP           the vignettes whipped to on their words: bath time ("Bathe"), reading ("read"),
 *                                tennis ("play": the ball's flight), teaching ("teach,"), singing ("sing")
 *   B3  → let − WHIP             "Laugh with friends across the table…": the pub; the dart's flight on "game of", the
 *                                dart thuds into the board on "darts"
 *   B4  → not − 0.3              "Let what comes find us doing human things": the homework, the kitchen dance, the
 *                                old man and his cat; HERE IT FINDS THEM DOING HUMAN THINGS stitched by "human";
 *                                then the pull back along the whole panel in the sun
 *   B5  → prayerOn (and on)      "Not huddled, frightened, in the dark": the huddle of sheep in dark wool in the lower
 *                                border, then down to Panel 7's museum label (Lewis, 1948; he wasn't calling the
 *                                danger unreal), held into the prayer (d-label-shot.ts)
 */

// ---------------------------------------------------------------- tweakables
/** a whip between vignettes: how long before the word it starts, and how long it takes (s) */
const WHIP = 0.3;
/** how long a vignette's caption takes to stitch from its word (s) */
const CAP_DUR = 0.42;
/**
 * each vignette's view: panel-x centre and the frame's width in 16:9 (x, w16) and 9:16 (x9, w9), m. 9:16 frames ONE
 * vignette at a time, filling the width (its caption is wrapped narrow to match: bridge-panel.ts › CAP9); the first
 * vignette, the pub and the last are two 9:16 views each, each under its half of the caption
 */
const VIEW: Record<Vignette | 'speakB' | 'pubB' | 'findsB', { x: number; w16: number; x9: number; w9: number }> = {
  speak: { x: 0.43, w16: 1.3, x9: 0.2, w9: 0.46 },
  speakB: { x: 0.43, w16: 1.3, x9: 0.6, w9: 0.46 },
  well: { x: 1.15, w16: 1.22, x9: 1.15, w9: 0.58 },
  bathe: { x: 1.73, w16: 1.22, x9: 1.69, w9: 0.48 },
  read: { x: 2.22, w16: 1.22, x9: 2.2, w9: 0.42 },
  tennis: { x: 2.74, w16: 1.22, x9: 2.74, w9: 0.62 },
  teach: { x: 3.28, w16: 1.22, x9: 3.29, w9: 0.46 },
  sing: { x: 3.72, w16: 1.22, x9: 3.71, w9: 0.42 },
  pub: { x: 4.44, w16: 1.32, x9: 4.15, w9: 0.48 },
  pubB: { x: 4.6, w16: 1.08, x9: 4.71, w9: 0.5 },
  finds: { x: 5.46, w16: 1.32, x9: 5.18, w9: 0.5 },
  findsB: { x: 5.46, w16: 1.32, x9: 5.71, w9: 0.44 },
};
/** the frame's top sits this far above the cloth's top edge (m) in 16:9 (negative: the upper border runs off the top) */
const TOP16 = -0.035;
/** 9:16: the cloth's bottom hem sits at this fraction of the frame's height from the top (the lyric tape just below) */
const HEM9 = 0.66;
/** the exposure meter's key on the cloth (lower = darker; the linen must not wash out) */
const KEY = 0.62;
/** the camera stands off square-on by this much (m, along the wall) for a little relief in the raking light */
const SIDE = 0.2;
/** the final pull back: where it ends (panel-x, distance from the cloth, height above the floor) */
const PULL = { x: 2.6, d: 1.15, y: 1.5, d9: 1.7 };
/** the sheep shot: the lower border's huddle, frame width (m) */
const SHEEP = { w16: 0.62, w9: 0.42, dx: -0.1 };
/** the dart's thud: camera kick (m) */
const DART_KICK = 0.004;
/** the needle at the working edge */
const NEEDLE_ON = true;
/** the hall's sunlit air in the bridge's shots (wl-hall's default) */
const AIR_DEFAULT = 0.014;

// ---------------------------------------------------------------- state
let hall: Hall;
let work: StitchWork;
let needle: Needle;
let labelShot: LabelShot;
let T: DTimes;
const V = new THREE.Vector3();
const N = new THREE.Vector3(0, 0, 1);

type Shot = 'B0' | 'B1' | 'B2' | 'B3' | 'B4' | 'B5';
function shotAt(t: number): Shot {
  if (t < T.live - WHIP) return 'B0';
  if (t < T.bathe - WHIP) return 'B1';
  if (t < T.laugh - WHIP) return 'B2';
  if (t < T.let - WHIP) return 'B3';
  if (t < T.not - 0.3) return 'B4';
  return 'B5';
}

/** a framing of the hanging at panel-x: 16:9 the cloth high with a wall strip under it for the lyric; 9:16 the cloth
 * across the middle of the tall frame, its hem at HEM9, the lyric tape just under it */
function viewAt(cin: SectionCtx['cin'], x: number, w16: number, w9: number, fov: number) {
  const P = cin.portrait;
  const th = Math.tan(THREE.MathUtils.degToRad(fov) / 2);
  const hF = P ? w9 / cin.aspect : w16 / cin.aspect;
  const d = hF / 2 / th;
  const yc = P ? 1.3 + (HEM9 - 0.5) * hF : 1.8 + TOP16 - hF / 2;
  const target = panelPoint('p7', x, yc - 1.3);
  target.z = 0.07;
  const pos = target.clone().addScaledVector(N, d).add(V.set(SIDE, 0.02, 0));
  return { pos, target, d };
}
/** a named view in the current aspect */
function vw(cin: SectionCtx['cin'], name: keyof typeof VIEW, fov: number, k = 1) {
  const v = VIEW[name];
  return viewAt(cin, cin.portrait ? v.x9 : v.x, v.w16 * k, v.w9 * k, fov);
}

function mixView(a: ReturnType<typeof viewAt>, b: ReturnType<typeof viewAt>, k: number) {
  return { pos: a.pos.clone().lerp(b.pos, k), target: a.target.clone().lerp(b.target, k), d: a.d + (b.d - a.d) * k };
}

/** the vignettes in order with the word that whips to each */
function steps(): { v: Vignette; t: number }[] {
  return [
    { v: 'bathe', t: T.bathe },
    { v: 'read', t: T.read },
    { v: 'tennis', t: T.play },
    { v: 'teach', t: T.teach },
    { v: 'sing', t: T.sing },
  ];
}

const section: CinemaSection = {
  async setup(ctx) {
    const { cin, clock, group } = ctx;
    initDawn(clock);
    T = dTimes(ctx);
    hall = new Hall({ motes: { n: 2200 } });
    group.add(hall.group);
    // debug aid: ?wlskip=<id prefixes> / ?wlonly=<id prefixes | kind:<kind>> filter Panel 7's plan (bisecting the kit)
    const skip = typeof location !== 'undefined' ? (new URLSearchParams(location.search).get('wlskip') ?? '').split(',').filter(Boolean) : [];
    const only = typeof location !== 'undefined' ? (new URLSearchParams(location.search).get('wlonly') ?? '').split(',').filter(Boolean) : [];
    const plan = panel7(cin.portrait);
    const items = plan.items.filter((it) => !skip.some((k) => (it.id ?? '').startsWith(k)) && (!only.length || only.some((k) => (it.id ?? '').startsWith(k)) || (only.includes('kind:' + it.kind))));
    work = hall.addWork({ items }, 'p7', { seed: 7 });
    // the time-lapse, keyed to the sung words (everything else on the panel stitched long ago: the borders, the ink)
    // the talkers on "spoken up", then the letter and the ballot to "done" (the captions with them)
    work.schedule('life.speak', T.bridgeOn - 0.4, T.done);
    work.schedule('life.speak.talk', T.bridgeOn - 0.4, T.up);
    work.schedule('life.speak.cap', T.bridgeOn - 0.1, T.spoken + 0.35);
    for (const id of ['life.speak.letter', 'life.speak.pillar', 'life.speak.voter', 'life.speak.ballot']) work.schedule(id, T.up, T.done);
    work.schedule('life.speak.vote.cap', T.up + 0.05, T.done + 0.35);
    work.schedule('life.well', T.live - 0.35, T.live + 0.25);
    work.schedule('life.well.cap', T.live, T.well + 0.4);
    // each vignette: its figures stitched around the word, its caption with the word (so it reads while the shot holds)
    const vig = (id: string, w: number, a = 0.3, b = 0.8) => {
      work.schedule(`life.${id}`, w - a, w + b);
      work.schedule(`life.${id}.cap`, w - 0.12, w + CAP_DUR);
    };
    vig('bathe', T.bathe);
    vig('read', T.read, 0.25, 0.7);
    vig('tennis', T.play, 0.3, 0.55);
    work.schedule('life.tennis.ball', T.play + 0.1, T.tennis + 0.35);
    vig('teach', T.teach, 0.3, 0.5);
    vig('sing', T.sing, 0.25, 0.5);
    work.schedule('life.pub', T.laugh - 0.35, T.pint + 0.2);
    work.schedule('life.pub.cap', T.laugh - 0.1, T.laugh + 0.6);
    // 9:16 only: the caption's second half over the darts, stitched as the lens arrives on "game"
    work.schedule('life.pub.game.cap', T.game - 0.1, T.game + CAP_DUR);
    work.schedule('life.pub.flight', T.game, T.darts - 0.03);
    work.schedule('life.pub.dart', T.darts - 0.03, T.darts + 0.02);
    work.schedule('life.finds', T.let - 0.35, T.find + 0.45);
    work.schedule('life.finds.cap', T.let, T.human + 0.2);
    // 9:16 only: the caption's second half over the old man and his cat, as the lens arrives on "human"
    work.schedule('life.finds.human.cap', T.human - 0.25, T.human + CAP_DUR);
    needle = new Needle({ thread: WL.walnut, len: 0.042 });
    group.add(needle.group);
    labelShot = await LabelShot.create(cin, group);
    // compile every shader up front (a heavy section's first frame must never come back blank)
    await hallWarm(ctx);
  },

  update(ctx: SectionCtx, sub: SubFrame) {
    const { cin } = ctx;
    const t = sub.t;
    const ft = sub.frameT;
    const shot = shotAt(ft);
    const P = cin.portrait;
    hall.update(t, cin);
    // the sunlit air: as wl-hall sets it, except on the Lewis label's read (clean type)
    hall.air = shot === 'B5' && t > T.inW ? 0 : AIR_DEFAULT;
    work.update(ft);
    // the needle where the stitching is
    const e = work.edge('life', ft);
    if (NEEDLE_ON && e.active && shot !== 'B4' && shot !== 'B5') {
      const tip = e.world.clone().addScaledVector(e.normal, 0.001);
      const eyeDir = e.normal.clone().multiplyScalar(0.7).add(V.set(0.35, 0.55, 0)).normalize();
      const eye = tip.clone().addScaledVector(eyeDir, needle.len * 0.93);
      needle.pose({ tip, eyeDir, threadTo: [eye.clone().add(V.set(0.012, -0.02, 0.01)), e.world.clone().add(V.set(0.004, -0.012, 0.002)), e.world.clone().addScaledVector(e.normal, 0.0006)] });
    } else needle.pose({ tip: V.set(0, -9, 0), eyeDir: N, visible: false });

    // ---------------------------------------------------------------- camera
    const fov = P ? 40 : 30;
    let f = vw(cin, 'speak', fov);
    let ap = 0.003;
    let meterX = VIEW.speak.x;
    if (shot === 'B0') {
      // the speak vignette, a slow push in; 9:16: the talkers ("spoken up"), then a whip to the letter and the
      // ballot ("and done")
      const k = easeInOutCubic(clamp01((t - T.bridgeOn) / (T.live - T.bridgeOn)));
      f = vw(cin, 'speak', fov, 1 - 0.08 * k);
      if (P) f = mixView(vw(cin, 'speak', fov), vw(cin, 'speakB', fov), easeInOutCubic(seg(t, T.up + 0.12, T.up + 0.12 + WHIP)));
    } else if (shot === 'B1') {
      const a = vw(cin, P ? 'speakB' : 'speak', fov, P ? 1 : 0.92);
      const b = vw(cin, 'well', fov);
      f = mixView(a, b, easeInOutCubic(seg(t, T.live - WHIP, T.live - 0.02)));
      meterX = VIEW.well.x;
    } else if (shot === 'B2') {
      // whip from vignette to vignette, arriving on each word
      const st = steps();
      let cur: Vignette = st[0].v;
      let tw = st[0].t;
      for (const s of st) {
        if (ft >= s.t - WHIP) {
          cur = s.v;
          tw = s.t;
        }
      }
      const idx = st.findIndex((s) => s.v === cur);
      const prev: Vignette = idx > 0 ? st[idx - 1].v : 'well';
      const a = vw(cin, prev, fov);
      const b = vw(cin, cur, fov);
      const k = easeInOutCubic(seg(t, tw - WHIP, tw - 0.02));
      f = mixView(a, b, k);
      // a slow drift in while it holds
      f.pos.addScaledVector(N, -0.04 * (P ? 0.5 : 1) * seg(t, tw, tw + 1.6));
      meterX = VIEW[cur].x;
    } else if (shot === 'B3') {
      const a = vw(cin, 'sing', fov);
      const b = vw(cin, 'pub', fov);
      f = mixView(a, b, easeInOutCubic(seg(t, T.laugh - WHIP, T.laugh - 0.02)));
      // the lens moves to the darts: in 16:9 it leans over "pint … game of"; in 9:16 it whips to the thrower and the
      // board on "game" (under the caption's second half); the dart thuds in on "darts"
      const lean = P ? easeInOutCubic(seg(t, T.game - WHIP, T.game - 0.02)) : smooth(seg(t, T.pint, T.darts)) * 0.8;
      f = mixView(f, vw(cin, 'pubB', fov), lean);
      const kick = t >= T.darts ? Math.exp(-(t - T.darts) * 10) * Math.sin((t - T.darts) * 60) : 0;
      f.pos.add(V.set(kick * DART_KICK * 0.5, kick * DART_KICK, 0));
      meterX = VIEW.pub.x;
    } else if (shot === 'B4') {
      // "Let what comes find us": the pull back along every vignette in the sun, then in to the No. 17 vignettes
      // as HERE IT FINDS THEM DOING HUMAN THINGS is stitched by "human", held to "Not"
      const a = vw(cin, 'pubB', fov);
      // the far view: along the wall from the east end, the vignettes receding in the raking sun
      const tgt = panelPoint('p7', PULL.x, 0.22);
      tgt.z = 0.07;
      const ox = panelFrame('p7').origin.x;
      const far = { pos: new THREE.Vector3(ox + PULL.x + (P ? 2.2 : 2.6), PULL.y, P ? PULL.d9 : PULL.d), target: tgt, d: 3 };
      const b = vw(cin, 'finds', fov);
      const out = easeInOutCubic(seg(t, T.let - WHIP, T.find + 0.1));
      const back = easeInOutCubic(seg(t, T.find + 0.35, P ? T.find + 0.95 : T.human - 0.05));
      f = mixView(mixView(a, far, out), b, back);
      // 9:16: then on to the old man and his cat under DOING HUMAN THINGS, arriving on "human"
      if (P) f = mixView(f, vw(cin, 'findsB', fov), easeInOutCubic(seg(t, T.human - WHIP, T.human - 0.02)));
      ap = 0.003 + 0.004 * out * (1 - back);
      meterX = back > 0.5 ? VIEW.finds.x : PULL.x;
    } else {
      // the sheep in the lower border, then down to the label (the same pose the prayer holds)
      const sx = P7_LABEL_X + SHEEP.dx;
      const sh = viewAt(cin, sx, SHEEP.w16, SHEEP.w9, fov);
      const st = panelPoint('p7', sx, 0.07);
      st.z = 0.07;
      sh.target.copy(st);
      sh.pos.copy(st).addScaledVector(N, sh.d * 0.92).add(V.set(SIDE * 0.5, 0.01, 0));
      const lp = labelShot.pose(cin, t);
      const k = easeInOutCubic(seg(t, T.frightened + 0.2, T.inW + 0.05));
      f = { pos: sh.pos.clone().lerp(lp.pos, k), target: sh.target.clone().lerp(lp.target, k), d: 0 };
      meterX = sx;
    }
    const meterP = panelPoint('p7', meterX, 0.25);
    if (shot === 'B5') {
      cin.shot(f.pos, f.target, { fov, focus: f.pos.distanceTo(f.target), aperture: ap });
      const lp = labelShot.lab.face();
      hallGrade(cin, t, { meter: t > T.inW ? { p: lp, n: N, k: 1, key: 0.5 } : { p: panelPoint('p7', P7_LABEL_X, 0.05), n: N, key: KEY } });
      if (t > T.inW) labelGrade(cin);
    } else {
      cin.shot(f.pos, f.target, { fov, focus: f.pos.distanceTo(f.target), aperture: ap });
      hallGrade(cin, t, { meter: { p: meterP, n: N, key: KEY } });
    }
    // detail levels and culling for the camera just set
    hall.lod(cin.camera.position);
  },

  lyrics(_ctx, t) {
    if (!T) return { ...LIFE, place: 'low' };
    return { ...LIFE, place: 'low', pulse: shotAt(t) === 'B2' || shotAt(t) === 'B3' ? 0.4 : 0 };
  },
};
export default section;
