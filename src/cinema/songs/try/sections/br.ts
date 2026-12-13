import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, hit, noise1, lerp } from '../../../kit/anim.ts';
import { curveV3, type KeyV3 } from '../../../kit/motion.ts';
import { VERSE, SHADOW_MAP } from '../look.ts';
import { BR } from '../copy.ts';
import { brTimes, type BrTimes } from './e-time.ts';
import { BrWorld, SET } from './br-world.ts';
import { BrFlood } from './br-flood.ts';
import { curseCard, printCaption, slate, meter, printMargin } from './br-hud.ts';
import { CH1_LEFT_BASE } from './ch1.ts';

/**
 * BRIDGE · 125.8–144.2 · THE TRAILER (builder E). Half-time, crashing cymbals: a trailer for the next two
 * songs, printed as a white-line woodcut floating in space (br-wood.ts), every image on the AFTER side of
 * THE GAP, the red line hanging in the black. One of the book's curses per line, said on a printed card on
 * the BEFORE side (br-hud.ts); then the alchemist, the chapter in one absurd image; then back on the
 * notebook page, the red line floods the page with red (the book is about to shout).
 * Storyboard: docs/storyboard-13.md › BR. Book: Ch. 10, the synthesis (a probe, a reactor, a computer
 * security problem; grown, not crafted; alchemists from the year 1100 building a reactor in space on the
 * first try). Brief: docs/book/13-first-try.md.
 *
 * Shots (chosen by the FRAME's time; hard cuts on the line onsets, the crashes):
 *   S1 PROBE  start → B2   "AI's a probe you can't call back": Viking's lander drifting off right of the line,
 *                          its antenna cord cut (LINE HOME), the AI a blue light in its hatch on "AI's"; Earth
 *                          small on the BEFORE side. Card I.
 *   S2 GAUGE  B2 → B3      "A reactor that can think": the needle climbs on "reactor", hesitates at the red,
 *                          chooses on "think". Card II. Slate NEXT · No. 14 · PROMPT CRITICAL.
 *   S3 LOCK   B3 → B4      "A lock that's picked by something smarter than the locksmith": the blue pick sets a
 *                          pin on "picked / something / smarter / than", each labelled with a rule; the plug
 *                          turns on "locksmith". Card III.
 *   S4 GROWN  B4 → B5      "And we don't even know how it works, it's grown": the grown tangle, UNDERSTOOD
 *                          0.000%; a push in on "know"; it surges on "grown". Card IV.
 *   S5 ALCH   B5 → "alone"+ "We're alchemists building a reactor, in space, on the first try, alone": close on
 *                          him on "alchemists", out to the reactor on "building a reactor", the stars on
 *                          "space", down to both counters on "first try" (TRY 1 OF 1), far out on "alone".
 *                          The book's comparison as a caption; slate THEN · No. 15 · LEAD INTO GOLD.
 *   S6 FLOOD  → end        the notebook page again: the red line bleeds across the page until the frame is red.
 * Words: copy.ts BR (+ SHARED.rules, SHARED.tries). Word times: e-time.ts. Edit map: ../EDIT.md (E · BR + FINAL).
 */

// ---------------------------------------------------------------- tweakables
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** the print's paper margin round the trailer shots (design px) */
const PRINT_MARGIN = 22;
/** cuts land this long before each line's first word (the crash) */
const CUT_LEAD = 0.08;
/** S6: the flood cuts in this long after "alone" ends, and is complete this long before the section ends */
const FLOOD_LAG = 0.06;
const FLOOD_DONE = 0.25;
/** S5 (9:16): the THEN · No. 15 slate's height (frame fraction): between the counters and the read-along (higher up, the camera's pull-back carries BEFORE | AFTER behind it) */
const NEXT15_Y_P = 0.69;
/**
 * The two coming-next slates (NEXT · No. 14 on the gauge, THEN · No. 15 by the alchemist) are off (sweep 10 round 8,
 * critic 8's list 1 row 1): a viewer who lands on this song can't know they name other songs, so they read as labels
 * with no meaning (in 9:16 the first one read as the gauge's own name plate). The end card still says where the
 * story goes next. `on` true = the slates as before (`&nexttags=0`).
 */
const NEXT_TAGS = { on: typeof location !== 'undefined' && new URLSearchParams(location.search).get('nexttags') === '0' };
/** 9:16: the alchemist's BEFORE | AFTER fades in over this long before "space" */
const SIGN_IN = 0.3;
/** S3: the cut up and back to the whole lock lands this long before "locksmith" */
const LOCK_CUT = 0.25;
/** cameras per shot, set-local (16:9 l / 9:16 p): a slow push from a → b */
const CAM = {
  // (S1: BEFORE | AFTER whole, above the curses card in 16:9 and inside the frame's left edge in 9:16; sweep 7 window
  // 9: the probe larger with it, 16:9 its full height between the sign and the read-along, 9:16 under the sign, from
  // the line to the frame's right edge; its placement per aspect is PROBE_AT in br-world.ts)
  S1: { l: { a: V(0.25, 0.5, 3.5), b: V(0.38, 0.43, 3.05), tgt: V(0.95, 0.22, -1.0), fov: 34 }, p: { a: V(0.35, 0.45, 4.6), b: V(0.4, 0.38, 4.3), tgt: V(0.52, 0.0, -0.9), fov: 52 } },
  S2: { l: { a: V(0.5, 0.2, 2.5), b: V(0.68, 0.12, 1.95), tgt: V(0.85, 0.0, 0), fov: 32 }, p: { a: V(0.7, 0.35, 3.6), b: V(0.75, 0.25, 3.1), tgt: V(0.72, -0.05, 0), fov: 46 } },
  // S3 is close on the body and the rule tags while the pins are picked (a → b), then cuts up and back on
  // "locksmith" to show the shackle spring (c, aimed at tgtC)
  S3: {
    // (a: low enough that the rule tags and their PICKED stand clear above the read-along's slip)
    l: { a: V(1.05, -0.24, 3.0), b: V(1.05, -0.27, 2.8), tgt: V(1.05, -0.32, 0), fov: 34, c: V(0.95, 0.55, 5.4), tgtC: V(0.97, 0.46, 0) },
    p: { a: V(1.12, -0.2, 3.6), b: V(1.12, -0.22, 3.35), tgt: V(1.12, -0.28, 0), fov: 46, c: V(1.12, 0.5, 6.4), tgtC: V(1.12, 0.4, 0) },
  },
  S4: { l: { a: V(0.3, 0.3, 3.1), b: V(0.75, 0.15, 1.9), tgt: V(1.15, 0.0, -0.2), fov: 34 }, p: { a: V(0.55, 0.35, 4.0), b: V(0.9, 0.2, 2.6), tgt: V(1.15, 0.05, -0.2), fov: 50 } },
};
/** S5's camera path, keyed to the words (set-local): close on him → the reactor → space → the counters → alone */
const S5_KEYS = {
  l: [
    // (16:9: far enough out that the robe's hem and the reactor's foot end above the read-along)
    // (and the line well inside the frame: the caption card lay over the sign's BEFORE)
    { at: 'b5', p: V(1.0, 0.7, 6.0), tgt: V(0.7, 0.2, 0), fov: 32 },
    { at: 'building', p: V(0.9, 0.65, 6.3), tgt: V(0.8, 0.15, -0.1), fov: 32 },
    { at: 'reactor2', p: V(0.95, 0.6, 6.6), tgt: V(0.9, 0.06, -0.2), fov: 34 },
    { at: 'space', p: V(1.0, 0.45, 7.4), tgt: V(1.0, 0.1, -0.2), fov: 36 },
    { at: 'first', p: V(0.25, 0.38, 5.2), tgt: V(0.4, 0.3, 0.4), fov: 38 },
    { at: 'alone', p: V(0.7, 0.2, 6.2), tgt: V(0.7, -0.15, 0), fov: 40 },
    { at: 'b5End', p: V(0.85, 0.6, 10.5), tgt: V(0.9, 0.05, 0), fov: 40 },
  ],
  p: [
    // (9:16: framed low so the robe's hem ends above the read-along)
    { at: 'b5', p: V(1.35, 0.3, 4.8), tgt: V(1.1, -0.22, 0), fov: 44 },
    { at: 'building', p: V(1.35, 0.35, 5.0), tgt: V(1.3, -0.16, -0.1), fov: 46 },
    { at: 'reactor2', p: V(1.55, 0.55, 5.4), tgt: V(1.5, 0.12, -0.2), fov: 48 },
    { at: 'space', p: V(1.0, 0.6, 7.6), tgt: V(1.0, 0.2, -0.2), fov: 50 },
    { at: 'first', p: V(0.15, 0.2, 6.8), tgt: V(0.25, 0.12, 0.4), fov: 50 },
    { at: 'alone', p: V(0.5, 0.3, 8.6), tgt: V(0.5, -0.1, 0), fov: 52 },
    { at: 'b5End', p: V(0.7, 0.8, 14), tgt: V(0.8, 0.1, 0), fov: 52 },
  ],
} as const;
/** the woodcut grade: paper bright, ink deep, a touch of print warmth, grain like a rough stock */
const WOOD_GRADE = { exposure: 1.0, contrast: 1.12, saturation: 0.95, grain: 0.09, vignette: 0.42, bloom: 0.3 };
/** where the read-along sits (fraction of frame height) per shot, 16:9 / 9:16 */
const LYRIC_PLACE: Record<Shot, { l: number; p: number }> = {
  S1: { l: 0.86, p: 0.86 },
  S2: { l: 0.86, p: 0.86 },
  S3: { l: 0.88, p: 0.88 },
  S4: { l: 0.86, p: 0.86 },
  S5: { l: 0.88, p: 0.9 },
  S6: { l: 0.82, p: 0.84 },
};

type Shot = 'S1' | 'S2' | 'S3' | 'S4' | 'S5' | 'S6';
function shotAt(T: BrTimes, ft: number): Shot {
  if (ft < T.b2 - CUT_LEAD) return 'S1';
  if (ft < T.b3 - CUT_LEAD) return 'S2';
  if (ft < T.b4 - CUT_LEAD) return 'S3';
  if (ft < T.b5 - CUT_LEAD) return 'S4';
  if (ft < T.b5End + FLOOD_LAG) return 'S5';
  return 'S6';
}

interface St {
  T: BrTimes;
  W: BrWorld;
  F: BrFlood;
  leftBase: number;
}
const ST = new WeakMap<SectionCtx, St>();

const section: CinemaSection = {
  async setup(ctx) {
    const T = brTimes(ctx);
    const W = await BrWorld.create(ctx.cin);
    ctx.group.add(W.root);
    // the left counter keeps the song's running count (B: one per beat from ch1's downbeat); the right never moves
    const m = ctx.clock.map;
    const leftBase = CH1_LEFT_BASE + Math.floor(m.timeToBeat(T.start) - m.timeToBeat(ctx.clock.range('ch1')[0]));
    const b0 = Math.ceil(m.timeToBeat(T.start));
    W.counterL.click(T.start - 1, leftBase);
    for (let b = b0; m.beatToTime(b) < T.end + 0.5; b++) W.counterL.click(m.beatToTime(b), leftBase + (b - b0) + 1);
    const F = await BrFlood.create(ctx.cin, { t0: T.b5End + FLOOD_LAG, t1: T.end - FLOOD_DONE, leftBase, T });
    ctx.group.add(F.group);
    ST.set(ctx, { T, W, F, leftBase });
  },

  update(ctx, sub: SubFrame) {
    const s = ST.get(ctx);
    if (!s) return;
    const { cin } = ctx;
    const { T, W, F } = s;
    const t = sub.t;
    const shot = shotAt(T, sub.frameT);
    cin.renderer.shadowMap.enabled = SHADOW_MAP.br;
    const P = cin.portrait ? 'p' : 'l';
    cin.camera.near = shot === 'S6' ? 0.5 : 0.02;
    cin.camera.far = 1200;
    const G = cin.grade;
    W.root.visible = shot !== 'S6';
    F.group.visible = shot === 'S6';
    // (9:16: the sign would show as fragments past the curses card and the frame's edge: "ER", "FTER"; it comes in with
    // the wide on "space")
    W.signAlpha('lock', P === 'p' ? 0 : 1);
    W.signAlpha('grown', P === 'p' ? 0 : 1);
    W.signAlpha('alch', P === 'p' ? smooth(seg(t, T.space - SIGN_IN, T.space)) : 1);
    if (shot === 'S6') {
      F.update(cin, t, sub.frameT);
      return;
    }
    cin.scene.background = new THREE.Color('#0B0A09');
    Object.assign(G, { exposure: WOOD_GRADE.exposure, contrast: WOOD_GRADE.contrast, saturation: WOOD_GRADE.saturation, grain: WOOD_GRADE.grain, vignette: WOOD_GRADE.vignette, bloom: WOOD_GRADE.bloom });
    G.lift = [0.004, 0.003, 0.002];
    G.gain = [1.02, 1.0, 0.97];
    let pos: THREE.Vector3, tgt: THREE.Vector3, fov: number;
    const set = shot === 'S1' ? 'probe' : shot === 'S2' ? 'gauge' : shot === 'S3' ? 'lock' : shot === 'S4' ? 'grown' : 'alch';
    const O = SET[set];
    if (shot === 'S5') {
      const keys = S5_KEYS[P];
      const tk = (k: string) => (T as unknown as Record<string, number>)[k];
      const kp: KeyV3[] = keys.map((k) => ({ t: tk(k.at), p: k.p }));
      const kt: KeyV3[] = keys.map((k) => ({ t: tk(k.at), p: k.tgt }));
      const kf: KeyV3[] = keys.map((k) => ({ t: tk(k.at), p: V(k.fov, 0, 0) }));
      pos = curveV3(t, kp).add(O);
      tgt = curveV3(t, kt).add(O);
      fov = curveV3(t, kf).x;
    } else {
      const C = CAM[shot][P];
      const a = shot === 'S1' ? T.start : shot === 'S2' ? T.b2 - CUT_LEAD : shot === 'S3' ? T.b3 - CUT_LEAD : T.b4 - CUT_LEAD;
      const b = shot === 'S1' ? T.b2 : shot === 'S2' ? T.b3 : shot === 'S3' ? T.b4 : T.b5;
      // S4 pushes in on "know" (held), the others creep the whole shot
      const u = shot === 'S4' ? smooth(seg(t, T.know - 0.2, T.knowEnd + 0.3)) * 0.85 + 0.15 * seg(t, a, b) : smooth(seg(t, a, b + 0.3));
      pos = C.a.clone().lerp(C.b, u).add(O);
      tgt = C.tgt.clone().add(O);
      fov = C.fov;
      if (shot === 'S3' && sub.frameT >= T.locksmith - LOCK_CUT) {
        // a cut up and back on "locksmith" to see the shackle spring (held, creeping in)
        const C3 = CAM.S3[P];
        tgt = C3.tgtC.clone().add(O);
        pos = C3.c.clone().add(O).lerp(tgt, 0.04 * seg(t, T.locksmith - LOCK_CUT, T.b4));
      }
    }
    // (the polish pass, 2026-10-23: no handheld float, roll or crash jolt; the slow pushes carry the half-time)
    W.portrait = cin.portrait;
    W.pose(t, set, T, pos);
    cin.shot(pos, tgt, { fov, focus: pos.distanceTo(tgt), aperture: shot === 'S5' ? 0.004 : 0.006 });
  },

  hud(ctx, t) {
    const s = ST.get(ctx);
    if (!s) return;
    const { cin } = ctx;
    const { T, W } = s;
    const shot = shotAt(T, t);
    // the woodcut is a print: its paper margin round every trailer shot
    if (shot !== 'S6') printMargin(cin, 1, PRINT_MARGIN);
    // the curses card, on the BEFORE side, one curse per line as it's sung (it leaves with S4)
    if (shot === 'S1' || shot === 'S2' || shot === 'S3' || shot === 'S4') {
      const shown = 0.001 + seg(t, T.probe - 0.1, T.probe + 0.25) + seg(t, T.reactor - 0.1, T.reactor + 0.25) + seg(t, T.lock - 0.1, T.lock + 0.25) + seg(t, T.dont - 0.1, T.dont + 0.25);
      const a = smooth(seg(t, T.start, T.start + 0.3)) * (1 - smooth(seg(t, T.b5 - 0.3, T.b5 - CUT_LEAD)));
      curseCard(cin, BR.curses.head, BR.curses.items, shown, { id: 'try/br/curses', a });
    }
    if (shot === 'S2' && NEXT_TAGS.on) {
      const a = smooth(seg(t, T.reactor, T.reactor + 0.25));
      slate(cin, BR.next14.kicker, BR.next14.title, { id: 'try/br/next14', a, sign: 'trefoil', x: cin.portrait ? 0.5 : 0.8, y: cin.portrait ? 0.62 : 0.12 });
    }
    if (shot === 'S4') {
      const c = W.at('grown', 1.15, -0.1, -0.2);
      const p = cin.project(c);
      const a = smooth(seg(t, T.b4 - 0.05, T.b4 + 0.3));
      meter(cin, p.x, p.y, BR.grown.meter, BR.grown.value, a, { id: 'try/br/meter' });
    }
    if (shot === 'S5') {
      const a = smooth(seg(t, T.alchemists + 0.1, T.alchemists + 0.4));
      printCaption(cin, BR.alchCap, { id: 'try/br/alch-cap', a, x: cin.portrait ? 0.5 : 0.135, y: cin.portrait ? 0.11 : 0.19, w: cin.portrait ? 0.88 : 0.205, lines: 5 });
      const a2 = NEXT_TAGS.on ? smooth(seg(t, T.first, T.first + 0.3)) : 0;
      slate(cin, BR.next15.kicker, BR.next15.title, { id: 'try/br/next15', a: a2, sign: 'mercury', x: cin.portrait ? 0.5 : 0.2, y: cin.portrait ? NEXT15_Y_P : 0.34 });
    }
  },

  lyrics(ctx, t): LyricLook {
    const s = ST.get(ctx);
    const shot = s ? shotAt(s.T, t) : 'S1';
    const pl = LYRIC_PLACE[shot][ctx.cin.portrait ? 'p' : 'l'];
    // on the slip, the flood too (sweep 8: free light type went grey on the tangle's white branches and the robe, ink on
    // the flood lost its words on the red)
    return { ...VERSE, place: pl, scale: ctx.cin.portrait ? 1.25 : 1.1 };
  },

  shutter: 0.45,
};
export default section;
