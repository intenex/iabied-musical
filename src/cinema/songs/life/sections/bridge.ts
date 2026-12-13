import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { LIFE } from '../look.ts';
import { Hall, initDawn, hallGrade, hallWarm, panelPoint, panelFrame } from '../../../heroes/wl-hall.ts';
import { Needle, type StitchWork } from '../../../heroes/wl-stitch.ts';
import { seg } from '../../../kit/anim.ts';
import { ease, glide, steady, cutAt } from './cam.ts';
import { WL, setVoid } from '../palette.ts';
import { panel7, type Vignette } from './bridge-panel.ts';
import { flowFigures, stitchInOrder, type FigureFlow, type StitchGroup } from './stitch-order.ts';
import { dTimes, type DTimes } from './d-time.ts';
import { LabelShot, P7_LABEL_X } from './d-label-shot.ts';
import { labelGrade } from '../../../heroes/wl-label.ts';

/**
 * BRIDGE (builder D) · 190.88–216.72 · THE SKEPTIC (`duet`) with the choir's "Live well!"; a joyful double-time
 * gospel groove from ≈191 that stops at ≈214. Panel 7, "Any day", on the north wall (p7, x 36.5–42.5) in the
 * morning sun: the vignettes are stitched in time-lapse as they're sung (bridge-panel.ts). docs/storyboard-19.md ›
 * BRIDGE. Shots (chosen on sub.frameT, moving on sub.t). The polish pass (2026-10-23, docs/progress/mv/19.md › C15):
 * no whips; the camera walks or holds, and every change of picture is a clean cut CUT s before its word.
 *   B0  bridgeOn → "Live"        "And when you've spoken up and done all you can do": HERE THEY SPEAK UP, WRITE AND
 *                                VOTE (two talking, a letter posted, a ballot cast), its last stitch on "done"; a slow
 *                                push (9:16: the talkers, then a cut on "up" to the letter and the ballot)
 *   WALK "Live" → "Let"          16:9: one slow walk east along the panel (WALK keys, a monotone glide, steadied): AND
 *                                THEN THEY LIVE WELL couched in gold on "Live well!", then bath time ("Bathe"),
 *                                reading ("read"), tennis ("play": the ball's flight), teaching ("teach,"), singing
 *                                ("sing") pass the middle of the frame as each is sung and stitched, and the walk
 *                                settles on the pub ("Laugh with friends…"); the lens leans to the darts from "pint";
 *                                the dart lands on "darts". 9:16: one vignette per frame, a cut on each word
 *   FAR "Let" → "doing"          16:9: the wall from the east, every vignette receding in the sun (held, a slow push)
 *   FINDS "doing" → "Not"        the homework, the kitchen dance, the old man and his cat; HERE IT FINDS THEM DOING
 *                                HUMAN THINGS stitched as it's sung (9:16: from "Let", then a cut on "human" to the
 *                                old man and his cat)
 *   SHEEP "Not" → "in"           the frightened sheep huddled in dark wool in the lower border (a slow push)
 *   LABEL "in" → prayerOn        a cut to Panel 7's museum label (Lewis, 1948; he wasn't calling the danger unreal),
 *                                held into the prayer (d-label-shot.ts)
 */

// ---------------------------------------------------------------- tweakables
/** a cut to the next picture lands this long before its word (s) */
const CUT = 0.08;
/**
 * 16:9: the walk east along the panel, as panel-x (m) the frame's centre reaches at a word's time + dt (s): a
 * monotone glide through these keys (still at the first and the last), steadied, so it never stops at a vignette
 * and never races to one; each vignette passes the frame's middle just after its word (it is stitched then). Peak
 * ≈23 px/frame (the camera probe). The last key settles on the pub.
 */
const WALK: { at: 'live' | 'bathe' | 'read' | 'play' | 'teach' | 'sing' | 'laugh'; dt: number; x: number }[] = [
  { at: 'live', dt: -0.05, x: 1.08 },
  { at: 'bathe', dt: 0.29, x: 1.66 },
  { at: 'read', dt: 0.36, x: 2.18 },
  { at: 'play', dt: 0.38, x: 2.7 },
  { at: 'teach', dt: 0.46, x: 3.22 },
  { at: 'sing', dt: 0.64, x: 3.64 },
  { at: 'laugh', dt: 1.98, x: 4.44 },
];
/** 16:9: the last vignette's stitching in its close shot: figures from `lead` s before the cut on "doing" to
 * "human" + figs; the caption from the cut to "things" + cap */
const FINDS_STITCH = { lead: 0.1, figs: 0.35, cap: 0.25 };
/** the lens leans from the pub to the darts over "pint … darts" (16:9; 9:16 cuts on "game"), how far (0..1) */
const LEAN = 0.8;
/** each held shot's slow push in (fraction of the eye's distance over the shot) */
const PUSH = 0.05;
/** how long a vignette's caption takes to stitch from its word (s) */
const CAP_DUR = 0.42;
/** AND THEN THEY LIVE WELL in gold: couched from `lead` s before "Live" to `end` s after "well!" (sweep 10 round 3:
 * it was 0 and 0.4, and the walk had left before it could be read) */
const WELL_CAP = { lead: 0.15, end: 0.3 };
/**
 * AND THEN THEY LIVE WELL's walnut band (sweep 10 round 4, critic 4 #6): it took its turn among the vignette's forty
 * items and slapped on behind the gold letters after they had begun (195.07-195.10). Now it is laid in the `lay` s
 * before the cut to the vignette ("Live" - CUT), so the shot opens with the band in place and the gold is couched onto
 * it. `on: false` (or `&wlbands=0`) = as before.
 */
const WELL_BAND = { on: true, lay: 0.002 };
if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('wlbands') === '0') WELL_BAND.on = false;
/**
 * THE BRIDGE'S PEOPLE ARRIVE AS PEOPLE (sweep 10 round 6; critic 4 #10: at 202.07-202.13 the second singer went leg,
 * torso, whole). Every figure of Panel 7 keeps the window its vignette gives it; inside it the outline is stitched
 * first, feet to head, then the wool climbs it (stitch-order `stitchFigure` explains the shares). `on: false` (or
 * `&wlflow=0`) = plan order, as before.
 */
const FIG_FLOW: FigureFlow & { on: boolean } = { on: true, outSpan: 0.2, outLen: 0.16, fillAt: 0.2, fillSpan: 0.45, fillLen: 0.35 };
if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('wlflow') === '0') FIG_FLOW.on = false;
/** sweep 7, the contact lens (stitch-order.ts): what holds a figure up is stitched before the figure. The bath: the
 *  father kneeling, the tub, the children in it, the jug in his hand (shares of the bath's window around "Bathe") */
const BATHE_ORDER: StitchGroup[] = [['life.bathe.dad', 1], ['life.bathe.tub', 0.7], ['life.bathe.child', 1], ['life.bathe.jug', 0.3]];
/** the pub: the table from before "Laugh" to `friendsLead` before "friends"; the friends, one after another, from
 *  there to `friendsTail` after "table"; the pints from `pintLead` before "pint" */
const PUB_ORDER = { friendsLead: 0.1, friendsTail: 0.1, pintLead: 0.25 };
/** IT draws itself in ink beside the old man and his cat from this word, over `dur` s (window 4: "Let what comes find
 * us": the thing that comes, the film's inked IT, never stitched; bridge-panel FINDS_IT places it) */
const IT_INK = { word: 'comes', dur: 1.1 } as const;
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
  findsB: { x: 5.46, w16: 1.32, x9: 5.79, w9: 0.5 },
};
/** the frame's top sits this far above the cloth's top edge (m) in 16:9 (negative: the upper border runs off the top) */
const TOP16 = -0.035;
/** 9:16: the cloth's bottom hem sits at this fraction of the frame's height from the top (the lyric tape just below) */
const HEM9 = 0.66;
/** the exposure meter's key on the cloth (lower = darker; the linen must not wash out) */
const KEY = 0.5;
/** the camera stands off square-on by this much (m, along the wall) for a little relief in the raking light */
const SIDE = 0.2;
/** the final pull back: where it ends (panel-x, distance from the cloth, height above the floor) */
const PULL = { x: 2.6, d: 1.15, y: 1.5, d9: 1.7 };
/** the sheep shot: the lower border's huddle, frame width (m) */
const SHEEP = { w16: 0.62, w9: 0.42, dx: -0.1 };
/** the dart's thud: camera kick (m); 0 since the polish pass (calm: the dart lands in a still frame) */
const DART_KICK = 0;
/** the needle at the working edge */
const NEEDLE_ON = true;
/** the hall's sunlit air in the bridge's shots (wl-hall's default) */
const AIR_DEFAULT = 0.0025;

// ---------------------------------------------------------------- state
let hall: Hall;
let work: StitchWork;
let needle: Needle;
let labelShot: LabelShot;
let T: DTimes;
const V = new THREE.Vector3();
const N = new THREE.Vector3(0, 0, 1);

type Shot = 'B0' | 'WALK' | 'FAR' | 'FINDS' | 'SHEEP' | 'LABEL';
function shotAt(t: number): Shot {
  if (t < T.live - CUT) return 'B0';
  if (t < T.let - CUT) return 'WALK';
  if (t < T.doing - CUT) return 'FAR';
  if (t < T.not - 0.3) return 'FINDS';
  if (t < T.inW - CUT) return 'SHEEP';
  return 'LABEL';
}
/** 9:16: the picture held in each cut (one vignette per frame), with the word it cuts on */
function cuts9(): { v: keyof typeof VIEW; t: number }[] {
  return [
    { v: 'speak', t: -Infinity },
    { v: 'speakB', t: T.up + 0.12 },
    { v: 'well', t: T.live - CUT },
    { v: 'bathe', t: T.bathe - CUT },
    { v: 'read', t: T.read - CUT },
    { v: 'tennis', t: T.play - CUT },
    { v: 'teach', t: T.teach - CUT },
    { v: 'sing', t: T.sing - CUT },
    { v: 'pub', t: T.laugh - CUT },
    { v: 'pubB', t: T.game - CUT },
    { v: 'finds', t: T.let - CUT },
    { v: 'findsB', t: T.human - CUT },
  ];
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
    work.schedule('life.well.cap', T.live - WELL_CAP.lead, T.well + WELL_CAP.end);
    // the caption's walnut band is whole on the cut's first frame (WELL_BAND)
    if (WELL_BAND.on) work.schedule('life.well.band', T.live - CUT - WELL_BAND.lay, T.live - CUT);
    // each vignette: its figures stitched around the word, its caption with the word (so it reads while the shot holds)
    const vig = (id: string, w: number, a = 0.3, b = 0.8) => {
      work.schedule(`life.${id}`, w - a, w + b);
      work.schedule(`life.${id}.cap`, w - 0.12, w + CAP_DUR);
    };
    vig('bathe', T.bathe);
    // the tub before the children in it (sweep 7: their tops were stitched floating, the tub under them after)
    stitchInOrder(work, T.bathe - 0.3, T.bathe + 0.8, BATHE_ORDER);
    vig('read', T.read, 0.25, 0.7);
    vig('tennis', T.play, 0.3, 0.55);
    work.schedule('life.tennis.ball', T.play + 0.1, T.tennis + 0.35);
    vig('teach', T.teach, 0.3, 0.5);
    vig('sing', T.sing, 0.25, 0.5);
    work.schedule('life.pub', T.laugh - 0.35, T.pint + 0.2);
    // the table on "Laugh", the friends behind it on "friends", the pints on "pint" (sweep 7: the three friends were
    // stitched as torsos floating over nothing, the table under them after)
    work.schedule('life.pub.table', T.laugh - 0.35, T.friends - PUB_ORDER.friendsLead);
    stitchInOrder(work, T.friends - PUB_ORDER.friendsLead, T.table + PUB_ORDER.friendsTail, [['life.pub.a.', 1], ['life.pub.b.', 1], ['life.pub.c.', 1]]);
    work.schedule('life.pub.pint', T.pint - PUB_ORDER.pintLead, T.pint + 0.15);
    work.schedule('life.pub.cap', T.laugh - 0.1, T.laugh + 0.6);
    // 9:16 only: the caption's second half over the darts, stitched as the lens arrives on "game"
    work.schedule('life.pub.game.cap', T.game - 0.1, T.game + CAP_DUR);
    work.schedule('life.pub.flight', T.game, T.darts - 0.03);
    work.schedule('life.pub.dart', T.darts - 0.03, T.darts + 0.02);
    // 16:9 sees the wall from the east on "Let what comes", then cuts in on "doing": the figures and the caption are
    // stitched in that close shot (FINDS_STITCH); 9:16 holds the vignette from "Let"
    if (cin.portrait) {
      work.schedule('life.finds', T.let - 0.35, T.find + 0.45);
      work.schedule('life.finds.cap', T.let, T.human + 0.2);
    } else {
      work.schedule('life.finds', T.doing - CUT - FINDS_STITCH.lead, T.human + FINDS_STITCH.figs);
      work.schedule('life.finds.cap', T.doing - CUT, T.things + FINDS_STITCH.cap);
    }
    // 9:16 only: the caption's second half over the old man and his cat, as the lens arrives on "human"
    work.schedule('life.finds.human.cap', T.human - 0.25, T.human + CAP_DUR);
    // IT (only ever ink) draws itself beside the old man and his cat on "what comes" (bridge-panel FINDS_IT)
    work.schedule('life.it', T[IT_INK.word], T[IT_INK.word] + IT_INK.dur);
    // last, after every schedule above: inside each person, the outline first, then the wool from the feet up
    if (FIG_FLOW.on) flowFigures(work, 'life.', FIG_FLOW);
    needle = new Needle({ thread: WL.walnut, len: 0.042 });
    group.add(needle.group);
    labelShot = await LabelShot.create(cin, group);
    // compile every shader up front (a heavy section's first frame must never come back blank)
    await hallWarm(ctx);
  },

  update(ctx: SectionCtx, sub: SubFrame) {
    setVoid(ctx.cin); // frame order: the void by name (palette VOID)
    const { cin } = ctx;
    const t = sub.t;
    const ft = sub.frameT;
    const shot = shotAt(ft);
    const P = cin.portrait;
    hall.update(t, cin);
    // 16:9: Panel 7's card under the hem only in its own read (a cut in on "in"; under the dado rail in the sheep shot)
    labelShot.hang(cin, shot === 'LABEL');
    // the sunlit air: as wl-hall sets it, except on the Lewis label's read (clean type)
    hall.air = shot === 'LABEL' ? 0 : AIR_DEFAULT;
    work.update(ft);
    // the needle where the stitching is
    const e = work.edge('life', ft);
    if (NEEDLE_ON && e.active && (shot === 'B0' || shot === 'WALK' || (shot === 'FINDS' && !P))) {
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
    if (shot === 'SHEEP' || shot === 'LABEL') {
      // the sheep in the lower border (a slow push), then a cut on "in" to the label (the pose the prayer holds)
      const sx = P7_LABEL_X + SHEEP.dx;
      const sh = viewAt(cin, sx, SHEEP.w16, SHEEP.w9, fov);
      const st = panelPoint('p7', sx, 0.07);
      st.z = 0.07;
      sh.target.copy(st);
      const push = 1 - PUSH * ease(t, T.not - 0.3, T.inW - CUT);
      sh.pos.copy(st).addScaledVector(N, sh.d * 0.92 * push).add(V.set(SIDE * 0.5, 0.01, 0));
      f = sh;
      meterX = sx;
      if (shot === 'LABEL') {
        const lp = labelShot.pose(cin, t, ft);
        f = { pos: lp.pos, target: lp.target, d: 0 };
      }
    } else if (P) {
      // 9:16: one vignette per frame, a clean cut on each word, each held with a slow push
      const c = cuts9();
      const i = Math.max(0, cutAt(ft, c.map((x) => x.t)));
      const t0 = i === 0 ? T.bridgeOn : c[i].t;
      const t1 = i + 1 < c.length ? c[i + 1].t : T.not - 0.3;
      f = vw(cin, c[i].v, fov, 1 - PUSH * 0.6 * ease(t, t0, t1));
      meterX = VIEW[c[i].v].x9;
    } else if (shot === 'B0') {
      // the speak vignette, a slow push in
      f = vw(cin, 'speak', fov, 1 - 0.08 * ease(t, T.bridgeOn, T.live - CUT));
    } else if (shot === 'WALK') {
      // the walk east: the frame's centre along WALK's keys (a monotone glide, steadied), the frame widening a little
      // onto the pub as it arrives; then the lean to the darts
      const keys = WALK.map((k) => ({ t: T[k.at] + k.dt, v: k.x }));
      const lo = T.live - CUT;
      const x = steady((u) => glide(u, keys), t, lo, T.let);
      const pubK = seg(x, VIEW.sing.x, VIEW.pub.x);
      const w = VIEW.well.w16 + (VIEW.pub.w16 - VIEW.well.w16) * pubK;
      f = viewAt(cin, x, w, VIEW.well.w9, fov);
      f = mixView(f, vw(cin, 'pubB', fov), LEAN * ease(t, T.pint, T.darts));
      const kick = t >= T.darts ? Math.exp(-(t - T.darts) * 10) * Math.sin((t - T.darts) * 60) : 0;
      f.pos.add(V.set(kick * DART_KICK * 0.5, kick * DART_KICK, 0));
      meterX = x;
    } else if (shot === 'FAR') {
      // "Let what comes find us": the wall from the east, every vignette receding in the raking sun, held (a slow push)
      const tgt = panelPoint('p7', PULL.x, 0.22);
      tgt.z = 0.07;
      const ox = panelFrame('p7').origin.x;
      const pos = new THREE.Vector3(ox + PULL.x + (P ? 2.2 : 2.6), PULL.y, P ? PULL.d9 : PULL.d);
      pos.lerp(tgt, PUSH * ease(t, T.let - CUT, T.doing - CUT));
      f = { pos, target: tgt, d: pos.distanceTo(tgt) };
      ap = 0.007;
      meterX = PULL.x;
    } else {
      // FINDS: the homework, the dance, the old man and his cat, HERE IT FINDS THEM DOING HUMAN THINGS stitched
      f = vw(cin, 'finds', fov, 1 - PUSH * ease(t, T.doing - CUT, T.not - 0.3));
      meterX = VIEW.finds.x;
    }
    const meterP = panelPoint('p7', meterX, 0.25);
    if (shot === 'LABEL' || shot === 'SHEEP') {
      cin.shot(f.pos, f.target, { fov, focus: f.pos.distanceTo(f.target), aperture: ap });
      const lp = labelShot.lab.face();
      hallGrade(cin, t, { meter: shot === 'LABEL' ? { p: lp, n: N, k: 1, key: 0.5 } : { p: panelPoint('p7', P7_LABEL_X, 0.05), n: N, key: KEY } });
      if (shot === 'LABEL') labelGrade(cin);
    } else {
      cin.shot(f.pos, f.target, { fov, focus: f.pos.distanceTo(f.target), aperture: ap });
      hallGrade(cin, t, { meter: { p: meterP, n: N, key: KEY } });
    }
    // detail levels and culling for the camera just set
    hall.lod(cin.camera.position);
  },

  lyrics(_ctx, t) {
    if (!T) return { ...LIFE, place: 'low' };
    // "Live well!" is gone as the skeptic's next line (straight after it) arrives on its own tape: goneBy
    return { ...LIFE, place: 'low', pulse: shotAt(t) === 'WALK' ? 0.4 : 0, goneBy: T.wellEnd };
  },
};
export default section;
