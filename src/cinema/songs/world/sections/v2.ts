import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { Cinema } from '../../../cinema.ts';
import { DAY, NIGHT } from '../look.ts';
import { B_V2 } from '../copy.ts';
import { WD } from '../palette.ts';
import { View, viewState, viewCamPose, ANCHOR, shoot, type Pose } from '../../../heroes/wd-view.ts';
import { printGrade, frame, hdr, hexRGB, keyLine, keyMaterial, setPass, slip, frameInset, darkSheetPaper } from '../../../heroes/wd-print.ts';
import { callout, HUD } from '../../../hud.ts';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { seg, smooth, hit, lerp } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';
import { v2Times, type V2Times } from './v2-time.ts';
import { v1Times } from './intro-time.ts';
import { V1_END, PUSH, PUSH_SHUTTER_PORT, pushK, pushLead, windowPushPose, pushPrintAt, pushBarAt } from './v1-window.ts';
import { Mind, Orb, REGIONS } from './v2-mind.ts';
import { Dust } from '../../../dust.ts';

/**
 * V2 (builder B), 61.31–86.93 on screen: inside the AI's mind. HIM sings.
 * Storyboard: docs/storyboard-12.md › V2. Book: Ch. 9 (the interpretability
 * breakthrough; a stronger self with the same memories and preferences, again
 * and again; the book stops calling it Sable; our reactors look inelegant).
 * On-screen words: copy.ts B_V2. Edit map: ../EDIT.md › B.
 *
 * Shots (chosen from sub.frameT; motion on sub.t):
 *  A  WINDOW   61.31 → "AI"          the print (View 1, as v1 left it): one factory window lights machine blue;
 *                                    the telephoto push begun in v1's tail lands on it (v1-window.ts)   "Three years loose, the AI…"
 *  B  MIND     "AI" → "understood"   No. 03's medium: Sable's orb (No. 11), the grown tangle inside; five
 *                                    regions (the book's list) read one by one (each tag turns blue), UNDERSTOOD 0.000 → 100.000 %   "…reads the last page of its own mind / Every thought now understood"
 *  C  CRAFTED  "understood" → "Smarter"  the tangle redraws itself as a designed diagram; it writes a smarter
 *                                    self (STRONGER / SAME); SAME PREFERENCES ✓ on "refined"   "…it writes a smarter self, refined"
 *  D  REDRAWS  "Smarter" → "It"      three rewrites (on "Smarter", "again", "again"), each smaller, denser and
 *                                    brighter; the SABLE tag dissolves; THE BOOK STOPS CALLING IT SABLE.   "Smarter, and again, and again"
 *  E  REACTOR  "It" → 86.93          the print again: the factory and the reactor cut heavy and clumsy, and
 *                                    beside them a few clean machine-blue strokes (its sketch)   "It looks at our reactors and sees inelegance"
 */

// ───────────────────────────────────────────────────────────── tweakables
/** A: how much the print glows during the push (a bloom veils every dark on the sheet: the key lines and the board went grey), and
 *  in the last `lead` seconds before the mind, when the mind's light takes over */
const A_GLOW = { hold: 0, end: 0.7, lead: 0.5 };
/** shutter per shot: short on the rewrites */
const SHUTTER = { A: 0.3, D: 0.3, other: 0.5 };
/** A-B read-along: the first line keeps its poem slip this long after the cut to the mind (on "AI"), while the
 * whiteout's pale grey darkens: white words with grey unsung ones on that grey were unreadable (63.8-64.3, both aspects) */
const MIND_SLIP_HOLD = 0.6;
/** B: the first line keeps the day's slip (cream, dark words) to its end, and the night's look (pale words on the dark) begins in
 *  the empty moment between it and the next line (sweep 9: the slip vanished in one frame at `ai + MIND_SLIP_HOLD`, 64.3, mid line,
 *  the brightest thing on screen, its words jumping from black to white). The kit's window: a line leaves 0.7 s after its end,
 *  the next comes 0.4 s before its first word; this is midway. */
const mindLookAt = (T: { l1End: number; every: number }) => (T.l1End + 0.7 + T.every - 0.4) / 2;
/**
 * B-D: THE MIND AS A SHEET (sweep 10, round 3). The mind was a glowing screen with no paper round it: the longest stretch
 * of the film that was not a print. Now it is one more view in the series, printed black with the picture left as light:
 * the night frame (margin, key border, the footer's marks), its own cartouche (copy.ts B_V2.cartouche) and seal, and the
 * sheet's paper under the lamp inside it (wd-print `DARK_SHEET`, `darkSheetPaper`). `in`: the frame comes up over this
 * long after the cut (under the cut's flash); `capInset`: how far the captions keep off the cartouche's column (design px);
 * `bloom`, `halation`, `vignette`: the picture's glow, lower than a screen's (the old 0.55, 0.22, 0.38): ink does not
 * glow, and the lamp's falloff does the vignette's work. `?wdmind=0` shows the screen as it was.
 */
const MIND_SHEET = {
  on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('wdmind') === '0'),
  in: 0.45,
  capInset: 104,
  bloom: 0.42,
  halation: 0.14,
  vignette: 0.22,
};
/** A: the window lights this long before "Three" */
const WINDOW_LEAD = 0.35;
/** A: the print's frame fades out over the last part of the push (fractions of the push) */
const FRAME_OUT = [0.55, 0.9] as const;
/** B: the meter: 0 until "reads", MID_PCT by "mind", 1.000 on "understood" (the last region reads slowly) */
const MID_PCT = 0.86;
/** B–D: the mind's camera distance (both aspects) and fov */
const MIND = { near: 12.0, far: 12.6, pnear: 13.5, pfar: 14.2, fov: 38, pfov: 50, aperture: 0.04, aim: -1.0, paim: -0.4 };
/** C: the redraw from grown to crafted (seconds after "understood") */
const MORPH_DUR = 1.5;
/** D: the three rewrites: scale, copies (k-fold), glow, tube thinness */
const REWRITES = [
  { scale: 0.8, copies: 1, glow: 1.3, thin: 0.9, keep: 12 },
  { scale: 0.64, copies: 3, glow: 1.6, thin: 0.8, keep: 30 },
  { scale: 0.62, copies: 7, glow: 1.5, thin: 0.7, keep: 70 },
];
/** D: the last self turning strange ("again" → "It"; the book stops calling it Sable): its filaments stretch and shiver;
 *  `glow` adds this much glow and `shrink` takes this much off its size at the end (sweep 7: 1.5 and 0.25 bloomed it
 *  into a small fuzzy ball; now it stays crisp line work, the 8-fold structure readable), `push` how far the camera eases
 *  in from "smarter" to "It" (x the mind's distance; 0.12 before) so the smaller self keeps its size in the frame,
 *  `blue` the machine blue it takes on (v2-mind `uStrangeBlue`; 0.6 before) */
const STRANGE = { glow: 0.35, shrink: 0.1, push: 0.35, blue: 0.25 };
/** C: the crafted diagram (and the smarter self written on "writes") before the rewrites */
const SELF = { scale: 1, copies: 0, glow: 1.12, thin: 0.92, keep: 5 };
/** C: the grown-then-crafted diagram as it stands before "writes" (it recedes as a ghost behind the smarter self) */
const PRE_SELF = { scale: 1, copies: 0, glow: 1, thin: 1, keep: SELF.keep };
/** D: the previous self receding behind each rewrite: how far back, how long, how bright at first (1: it starts as
 * bright as it was, so the redraw never dims the frame in one step) */
const GHOST = { depth: 1.5, grow: 0.7, dur: 1.4, alpha: 1 };
/** E: framing of the factory, the reactor and its sketch (landscape / portrait) */
const E_CAM = {
  land: { pos: new THREE.Vector3(15.5, 3.8, -49), target: new THREE.Vector3(21.5, 5.4, -79), fov: 36 },
  port: { pos: new THREE.Vector3(19, 4.4, -48), target: new THREE.Vector3(21, 9.4, -79), fov: 58 },
};
/** E: where its clean sketch hangs (landscape: right of the reactor; portrait: above it) */
const SKETCH_AT = { land: new THREE.Vector3(35.5, 7.6, -81), port: new THREE.Vector3(23.5, 17.6, -81) };
/** E: what is laid over the read-along and the frame on the cut back to the print (it was a white flash) */
const E_FLASH = { amt: 0.55, dur: 0.25 };
/** D: the caption that explains the name tag's dissolving letters comes in this long after "Smarter" (the third) */
const CAPTION3_LEAD = 0.15;
/**
 * The way out of the mind goes THROUGH THE PAPER, never through white (sweep 10's critic: the dark screen ramped to
 * pure white in four frames, brighter than the sheet ever is). The mind dissolves to the blank sheet's cream over
 * `out` s before the cut on "It"; the print then comes up out of that blank sheet over `in` s. The brightest frame
 * is the sheet itself.
 */
const PAPER_CUT = { out: 0.34, in: 0.42 };
const PAPER_RGB = hexRGB(WD.washi);
const WHITE: [number, number, number] = [1, 1, 1];
/** E: the sketch's size */
const SKETCH_SCALE = 1.2;
/** E: the sketch's ink and stroke widths (rings, then coils and axis): a deep machine blue printed as ink, so the
 * clean strokes read against pale sky and cloud */
const SKETCH_INK = '#2A4FB4';
const SKETCH_W = [0.22, 0.15] as const;
/** E: the print's bloom (0, as every print shot): r2's 0.35 spread the pale paper over the sketch's thin strokes
 * and washed them to a faint lavender, worst over the 9:16 clouds */
const E_GLOW = 0;
/** E: the sketch draws after everything in the print (over the smoke and clouds) */
const SKETCH_ORDER = 30;

// ───────────────────────────────────────────────────────────── state
let view: View;
let mind: Mind;
let orb: Orb;
let dust: Dust;
let ghost: ReturnType<Mind['makeGhost']>;
const mindRoot = new THREE.Group();
const sketch = { land: new THREE.Group(), port: new THREE.Group() };
const sketchMats: { land: THREE.ShaderMaterial[]; port: THREE.ShaderMaterial[] } = { land: [], port: [] };

type Shot = 'A' | 'B' | 'C' | 'D' | 'E';
function shotAt(T: V2Times, t: number): Shot {
  if (t < T.ai) return 'A';
  if (t < T.understood) return 'B';
  if (t < T.smarter3) return 'C';
  if (t < T.it4) return 'D';
  return 'E';
}

/** its sketch: a torus in clean machine-blue strokes (drafted: even width, no wobble), drawn on in order */
function buildSketch(g: THREE.Group, mats: THREE.ShaderMaterial[], at: THREE.Vector3) {
  const strokes: THREE.Vector3[][] = [];
  const ell = (rx: number, ry: number, cy = 0, n = 72) => Array.from({ length: n + 1 }, (_, i) => new THREE.Vector3(Math.cos((i / n) * Math.PI * 2) * rx, cy + Math.sin((i / n) * Math.PI * 2) * ry, 0));
  strokes.push(ell(4.2, 1.55));
  strokes.push(ell(2.2, 0.62, 0.18));
  // the coils around the ring
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2 + 0.13;
    const o = new THREE.Vector3(Math.cos(a) * 4.75, Math.sin(a) * 1.85, 0);
    const i = new THREE.Vector3(Math.cos(a) * 1.85, 0.18 + Math.sin(a) * 0.5, 0);
    strokes.push([o, o.clone().lerp(i, 0.5).add(new THREE.Vector3(0, 0.12, 0)), i]);
  }
  // the axis and a dimension line
  strokes.push([new THREE.Vector3(0, -3.0, 0), new THREE.Vector3(0, 3.2, 0)]);
  strokes.push([new THREE.Vector3(-4.2, -2.6, 0), new THREE.Vector3(4.2, -2.6, 0)]);
  strokes.push([new THREE.Vector3(-4.2, -2.3, 0), new THREE.Vector3(-4.2, -2.9, 0)]);
  strokes.push([new THREE.Vector3(4.2, -2.3, 0), new THREE.Vector3(4.2, -2.9, 0)]);
  strokes.forEach((pts, k) => {
    const m = keyMaterial({ ink: SKETCH_INK, rough: 0.04, voids: 0.05, seed: 300 + k });
    const line = keyLine(pts, { width: k < 2 ? SKETCH_W[0] : SKETCH_W[1], taper: [0.02, 0.02], pressure: 0, material: m, smooth: pts.length > 3, seed: 300 + k });
    // printed last, over the print (an overprinted block): r2's strokes sat behind the factory's pale smoke bands
    // and the 9:16 cloud, which washed them out
    m.depthTest = false;
    line.renderOrder = SKETCH_ORDER;
    g.add(line);
    mats.push(m);
  });
  g.position.copy(at);
  g.scale.setScalar(SKETCH_SCALE);
}

// ───────────────────────────────────────────────────────────── helpers
const mixPose = (a: Pose, b: Pose, k: number): Pose => ({ pos: a.pos.clone().lerp(b.pos, k), target: a.target.clone().lerp(b.target, k), fov: lerp(a.fov, b.fov, k) });

/** the UNDERSTOOD meter (0..1) at t */
function meter(T: V2Times, t: number) {
  if (t < T.reads) return 0;
  if (t < T.mind) return MID_PCT * (1 - Math.pow(1 - seg(t, T.reads, T.mind), 2));
  if (t < T.understood) {
    const u = seg(t, T.mind, T.understood - 0.12);
    return MID_PCT + (0.9985 - MID_PCT) * (1 - Math.pow(1 - u, 2.2));
  }
  return 1;
}

/** which rewrite (0 = none) and how far into it */
function rewriteAt(T: V2Times, t: number) {
  const at = [T.smarter3, T.again1, T.again2];
  let g = 0;
  for (let i = 0; i < 3; i++) if (t >= at[i]) g = i + 1;
  return { g, since: g ? t - at[g - 1] : 0, at };
}

function mindGrade(cin: Cinema, flash = 0) {
  const g = cin.grade;
  g.exposure = 1.0;
  g.bloom = MIND_SHEET.on ? MIND_SHEET.bloom : 0.55;
  g.bloomRadius = 0.7;
  g.halation = MIND_SHEET.on ? MIND_SHEET.halation : 0.22;
  g.vignette = MIND_SHEET.on ? MIND_SHEET.vignette : 0.38;
  g.aberration = 0.0018;
  g.grain = 0.035;
  g.contrast = 1.06;
  g.saturation = 1.0;
  g.flash = flash;
}

/** corrupt a name glyph by glyph (k 0..1): the letters turn to marks no one can read */
const MARKS = '⟟⌇⍜⎍⏃⟒⊑⋔⍀⌰⎅⟊';
function corrupt(s: string, k: number, seed: number) {
  return s
    .split('')
    .map((ch, i) => {
      const h = Math.abs(Math.sin((i + 1) * 12.9898 + seed * 78.233) * 43758.5453) % 1;
      return h < k ? MARKS[Math.floor(h * 997) % MARKS.length] : ch;
    })
    .join('');
}

// ───────────────────────────────────────────────────────────── the section
const section: CinemaSection = {
  async setup(ctx) {
    view = new View();
    ctx.group.add(view.group);
    mind = new Mind(ctx.cin.lensUniforms as unknown as Record<string, THREE.IUniform>);
    orb = new Orb(3.7);
    ghost = mind.makeGhost();
    dust = new Dust(ctx.cin.lensUniforms as unknown as Record<string, THREE.IUniform>, 700, new THREE.Vector3(30, 18, 26), new THREE.Color(0.25, 0.42, 1.0));
    mindRoot.add(mind.group, ghost.group, orb.mesh, dust.points);
    ctx.group.add(mindRoot);
    buildSketch(sketch.land, sketchMats.land, SKETCH_AT.land);
    buildSketch(sketch.port, sketchMats.port, SKETCH_AT.port);
    ctx.group.add(sketch.land, sketch.port);
  },

  update(ctx, sub) {
    const cin = ctx.cin;
    const T = v2Times(ctx);
    const T1 = v1Times(ctx);
    const t = sub.t;
    const shot = shotAt(T, sub.frameT);
    const inPrint = shot === 'A' || shot === 'E';
    view.group.visible = inPrint;
    mindRoot.visible = !inPrint;
    sketch.land.visible = shot === 'E' && !cin.portrait;
    sketch.port.visible = shot === 'E' && cin.portrait;

    if (shot === 'A') {
      // ── A: the window lights; the push off the locked view, under the birds, into it
      const glow = smooth(seg(t, T.three - WINDOW_LEAD, T.three + 0.6));
      // the print as v1 left it (no cut between them), the window lighting
      const k = pushK(t, T1.die4End + pushLead(cin), T.ai - PUSH.land);
      view.update(viewState(1, { ...V1_END, windowGlow: glow, pushPrint: pushPrintAt(cin, k), pushBar: pushBarAt(cin, k, t, T.ai) }), t);
      const p = windowPushPose(cin, k);
      shoot(cin, p, { focus: p.focus });
      // (the print itself stays crisp: only the last moments before the mind glow; sweep 8: the whole push bloomed, washing
      // the figures' key lines off)
      printGrade(cin, { glow: glow * (A_GLOW.hold + (A_GLOW.end - A_GLOW.hold) * smooth(seg(t, T.ai - A_GLOW.lead, T.ai + 0.3))) });
      cin.scene.background = hdr(WD.washi);
      return;
    }

    if (shot === 'E') {
      // ── E: the print again: the factory and the reactor cut clumsy; its clean sketch beside them
      const clumsy = smooth(seg(t, T.looks, T.reactors + 0.5));
      view.update(viewState(1, { ...V1_END, reactor: 1, factory: 1.25, clumsy, windowGlow: 0 }), t);
      const c = cin.portrait ? E_CAM.port : E_CAM.land;
      const k = smooth(seg(t, T.it4, T.end + 0.6));
      const a: Pose = { pos: c.pos.clone().add(new THREE.Vector3(-1.0, 0.3, 2.5)), target: c.target.clone().add(new THREE.Vector3(-1.5, 0, 0)), fov: c.fov + 2 };
      const b: Pose = { pos: c.pos.clone(), target: c.target.clone(), fov: c.fov };
      shoot(cin, mixPose(a, b, k));
      const mats = cin.portrait ? sketchMats.port : sketchMats.land;
      const n = mats.length;
      mats.forEach((m, i) => {
        // ellipses first, then the coils one by one, then the axis and the dimension line
        const s0 = lerp(T.sees - 0.1, T.inelegance + 0.6, i / n);
        setPass(m, smooth(seg(t, s0, s0 + (i < 2 ? 0.55 : 0.22))));
      });
      const flash = Math.max(0, 1 - (t - T.it4) / E_FLASH.dur) * E_FLASH.amt;
      // the print comes up out of the blank sheet: the picture from full cream (under the read-along and the frame),
      // the words and the frame from E_FLASH.amt of it, as before
      const paper = t >= T.it4 ? 1 - smooth(seg(t, T.it4, T.it4 + PAPER_CUT.in)) : 0;
      printGrade(cin, { glow: E_GLOW });
      cin.grade.flash = t >= T.it4 ? flash : 0;
      cin.grade.flashUnder = paper;
      cin.grade.flashColor = paper > 0 || flash > 0 ? PAPER_RGB : WHITE;
      cin.scene.background = hdr(WD.washi);
      return;
    }

    // ── B–D: inside the mind (No. 03's medium)
    const m = meter(T, t);
    const und = Array.from({ length: REGIONS }, (_, b) => seg(m, b / REGIONS, (b + 1) / REGIONS));
    const morph = smooth(seg(t, T.understood, T.understood + MORPH_DUR));
    const rw = rewriteAt(T, t);
    // a redraw: the drawing front sweeps out again from the centre ("writes", and each rewrite)
    let grown = 1;
    const redrawAt = [T.writes, ...rw.at];
    for (const r0 of redrawAt) if (t >= r0 && t < r0 + 0.7) grown = 0.04 + 0.96 * smooth(seg(t, r0, r0 + 0.6));
    const R = rw.g ? REWRITES[rw.g - 1] : null;
    const Rp = rw.g > 1 ? REWRITES[rw.g - 2] : SELF;
    const kk = rw.g ? smooth(seg(rw.since, 0, 0.45)) : 0;
    const scale = R ? lerp(Rp.scale, R.scale, kk) + 0.03 * Math.sin(rw.since * 18) * Math.exp(-rw.since * 5) : 1;
    const selfGlow = t >= T.writes ? 1.12 : 1;
    const glowV = R ? lerp(Rp.glow, R.glow, kk) : selfGlow;
    const thin = R ? lerp(Rp.thin, R.thin, kk) : t >= T.writes ? SELF.thin : 1;
    const keep = R ? R.keep : SELF.keep;
    const strange = smooth(seg(t, T.again2 + 0.6, T.it4 - 0.05));
    // the SAME PREFERENCES region's warmth (the receding self keeps it as it fades, so it never vanishes in a frame)
    const focusV = smooth(seg(t, T.refined - 0.1, T.refined + 0.4)) * (1 - smooth(seg(t, T.smarter3, T.smarter3 + 0.5)));
    mind.group.scale.setScalar(scale * (1 - strange * STRANGE.shrink));
    mind.update(
      {
        t,
        morph,
        und,
        glow: glowV * (1 + strange * STRANGE.glow),
        thin,
        act: (1 - morph) * 1.0,
        grown,
        focus: focusV,
        focusRegion: 4,
        strange,
        strangeBlue: STRANGE.blue,
        keep,
      },
      R ? R.copies : 0,
    );
    orb.update(t, (1 - smooth(seg(t, T.ai + 0.3, T.mind))) * 0.9);
    // the previous self recedes behind each rewrite (smaller and brighter in front, the old one dimming back)
    // "writes" too: r1 redrew it with no ghost, so the whole diagram vanished in one frame (71.16) and regrew
    const redraws = [T.writes, ...rw.at];
    let last = -1;
    for (let i = 0; i < redraws.length; i++) if (t >= redraws[i]) last = i;
    if (last >= 0) {
      const P = last === 0 ? PRE_SELF : last === 1 ? SELF : REWRITES[last - 2];
      const since = t - redraws[last];
      const back = 1 - Math.pow(1 - seg(since, 0, GHOST.dur), 2);
      ghost.group.position.z = -GHOST.depth * back;
      ghost.group.scale.setScalar(P.scale * (1 + back * GHOST.grow));
      ghost.update({ t, morph: 1, und: [1, 1, 1, 1, 1], glow: P.glow, thin: P.thin, act: 0, grown: 1, keep: P.keep, focus: last === 1 ? smooth(seg(t, T.refined - 0.1, T.refined + 0.4)) : 0, focusRegion: 4 }, P.copies, GHOST.alpha * Math.pow(1 - back, 1.5));
    } else ghost.update({ t, morph: 1, und: [1, 1, 1, 1, 1], glow: 1, thin: 1, act: 0, grown: 1 }, 0, 0);
    dust.mat.uniforms.uTime.value = t;
    dust.mat.uniforms.uAmt.value = 0.5;
    // camera: push through the orb's light, orbit while the regions are read, settle front-on for the diagram
    const pr = cin.portrait;
    const near = pr ? MIND.pnear : MIND.near;
    const far = pr ? MIND.pfar : MIND.far;
    const fov = pr ? MIND.pfov : MIND.fov;
    const ctr = new THREE.Vector3(0, pr ? MIND.paim : MIND.aim, 0);
    let pose: Pose;
    // every move is min-jerk (it starts and lands at rest) and each starts where the last one landed; no shake on
    // the rewrites (r1 kicked the camera with a 50 Hz wobble on each, and its settle began 0.1 s before its shot)
    if (t < T.understood) {
      const u = minJerk(seg(t, T.ai, T.mind));
      const ang = lerp(0.2, -0.16, minJerk(seg(t, T.ai, T.understood)));
      const dist = lerp(far * 1.45, near, u);
      pose = { pos: new THREE.Vector3(Math.sin(ang) * dist, lerp(0.9, 0.35, u), Math.cos(ang) * dist), target: ctr, fov };
    } else {
      const u = minJerk(seg(t, T.understood, T.understood + 1.9));
      const ang = lerp(-0.16, 0, u);
      const dist = lerp(near, far, u) - lerp(0, far * STRANGE.push, minJerk(seg(t, T.smarter3, T.it4)));
      pose = { pos: new THREE.Vector3(Math.sin(ang) * dist, lerp(0.35, 0.0, u), Math.cos(ang) * dist), target: ctr, fov };
    }
    cin.shot(pose.pos, pose.target, { fov: pose.fov, aperture: shot === 'B' ? MIND.aperture : MIND.aperture * 0.4, focus: pose.pos.length() });
    const fIn = Math.max(0, 1 - (t - T.ai) / 0.5) * 0.7;
    const fOut = smooth(seg(t, T.it4 - PAPER_CUT.out, T.it4));
    mindGrade(cin, Math.max(fIn, fOut));
    cin.grade.flashUnder = 0;
    cin.grade.flashColor = fOut > 0 ? PAPER_RGB : WHITE;
    cin.scene.background = new THREE.Color(0.0035, 0.0045, 0.008);
  },

  hud(ctx, t) {
    const cin = ctx.cin;
    const c = cin.hud;
    const T = v2Times(ctx);
    const shot = shotAt(T, t);
    const W = cin.W;
    const H = cin.H;
    const pr = cin.portrait;
    if (shot === 'A') {
      const t0 = v1Times(ctx).die4End + PUSH.lead;
      const u = seg(t, t0, T.ai);
      frame(cin, { view: 1, alpha: 1 - smooth(seg(u, FRAME_OUT[0], FRAME_OUT[1])) });
      // the printed label: what's in there
      const a = smooth(seg(t, T.three - 0.1, T.three + 0.35)) * (1 - smooth(seg(t, T.ai - 0.75, T.ai - 0.3)));
      if (a > 0.01) {
        const p = cin.project(ANCHOR.window);
        const bw = pr ? 560 : 520;
        const bh = pr ? 132 : 118;
        const bx = Math.min(W - bw - 70, Math.max(70, p.x - bw * 0.5));
        const by = Math.max(80, p.y - bh - (pr ? 190 : 150));
        c.save();
        c.globalAlpha = a;
        c.strokeStyle = WD.sumi;
        c.lineWidth = 2.4;
        c.beginPath();
        c.moveTo(bx + bw * 0.5, by + bh);
        c.lineTo(p.x, p.y - 10);
        c.stroke();
        c.restore();
        slip(c, { x: bx, y: by, w: bw, h: bh }, B_V2.window, { id: 'world/v2/window', reveal: a, size: pr ? 34 : 30, maxLines: 2 });
      }
      return;
    }
    if (shot === 'E') {
      frame(cin, { view: 1 });
      const inset = frameInset(cin);
      const ar = smooth(seg(t, T.reactors - 0.2, T.reactors + 0.3));
      const as = smooth(seg(t, T.sees + 0.2, T.sees + 0.7));
      const tag = (anchor: THREE.Vector3, text: string, a: number, id: string, dx: number, dy: number) => {
        if (a <= 0.01) return;
        const p = cin.project(anchor);
        const bw = pr ? 300 : 280;
        const bh = pr ? 78 : 70;
        const bx = Math.min(inset.x + inset.w - bw - 110, Math.max(inset.x + 30, p.x + dx - bw / 2));
        const by = Math.min(inset.y + inset.h - bh - 240, Math.max(inset.y + 160, p.y + dy));
        c.save();
        c.globalAlpha = a;
        c.strokeStyle = WD.sumi;
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(bx + bw / 2, dy < 0 ? by + bh : by);
        c.lineTo(p.x, p.y);
        c.stroke();
        c.restore();
        slip(c, { x: bx, y: by, w: bw, h: bh }, text, { id, reveal: a, size: pr ? 30 : 28, maxLines: 1 });
      };
      const sk = pr ? SKETCH_AT.port : SKETCH_AT.land;
      tag(ANCHOR.reactor.clone().add(new THREE.Vector3(-2, 1.5, 0)), B_V2.ours, ar, 'world/v2/ours', pr ? -140 : -260, pr ? -230 : -260);
      tag(sk.clone().add(new THREE.Vector3(0, 2.2, 0)), B_V2.its, as, 'world/v2/its', 0, pr ? -170 : -200);
      return;
    }
    // ── B–D: the mind's sheet (MIND_SHEET): the night frame, its cartouche and seal, the paper under the lamp; then
    // No. 03's HUD (Martian Mono instruments) on it
    if (MIND_SHEET.on) {
      const fa = smooth(seg(t, T.ai, T.ai + MIND_SHEET.in));
      darkSheetPaper(cin, { alpha: fa });
      frame(cin, { night: true, title: B_V2.cartouche, alpha: fa });
    }
    const m = meter(T, t);
    const morph = smooth(seg(t, T.understood, T.understood + MORPH_DUR));
    const rw = rewriteAt(T, t);
    const safe = 64;
    // the UNDERSTOOD readout (top-left), climbing; it holds at 100.000 % after
    const ra = smooth(seg(t, T.ai + 0.2, T.ai + 0.7)) * (1 - smooth(seg(t, T.it4 - 0.4, T.it4)));
    if (ra > 0.01) {
      c.save();
      c.globalAlpha = ra;
      const lbl = { x: safe, y: safe + 10, w: pr ? 520 : 460, h: pr ? 38 : 32 };
      c.fillStyle = HUD.blue;
      drawFitted(c, fitText(c, B_V2.understood, lbl, { id: 'world/v2/und-label', family: 'Martian Mono', weight: 500, maxSize: lbl.h * 0.8, minSize: 10, maxLines: 1, tracking: 0.08, valign: 'middle', padding: 1 }));
      const val = { x: safe, y: lbl.y + lbl.h + 4, w: pr ? 560 : 520, h: pr ? 86 : 76 };
      const done = m >= 1;
      c.fillStyle = done ? '#FFFFFF' : HUD.bone;
      drawFitted(c, fitText(c, B_V2.pct((m * 100).toFixed(3).padStart(7, '0')), val, { id: 'world/v2/und-value', family: 'Martian Mono', weight: 500, maxSize: val.h * 0.82, minSize: 14, maxLines: 1, valign: 'middle', padding: 1 }));
      // a thin bar under it
      const by = val.y + val.h + 6;
      c.fillStyle = HUD.faint;
      c.fillRect(safe, by, val.w, 3);
      c.fillStyle = done ? '#FFFFFF' : HUD.blue;
      c.fillRect(safe, by, val.w * m, 3);
      c.restore();
    }
    // captions (top right in 16:9, under the readout in 9:16)
    // captions: top right (16:9, beside the mind, above the PREFERENCES callout) or under the readout (9:16)
    // (MIND_SHEET: both keep off the cartouche's column at the top right)
    const capIn = MIND_SHEET.on ? MIND_SHEET.capInset : 0;
    const capBox = pr ? { x: safe, y: 300, w: W - 2 * safe - capIn, h: 150 } : { x: Math.round(W * 0.645) - capIn, y: safe + 4, w: Math.round(W * 0.355) - safe, h: 190 };
    const cap = (text: string, a: number, id: string) => {
      if (a <= 0.01) return;
      c.save();
      c.globalAlpha = a;
      c.fillStyle = HUD.bone;
      drawFitted(c, fitText(c, text, capBox, { id, family: 'Martian Mono', weight: 500, maxSize: pr ? 34 : 28, minSize: 14, maxLines: pr ? 3 : 5, align: pr ? 'left' : 'right', tracking: 0.02, valign: 'top', padding: 2 }));
      c.restore();
    };
    cap(B_V2.caption1, smooth(seg(t, T.reads, T.reads + 0.5)) * (1 - smooth(seg(t, T.understood - 0.4, T.understood))), 'world/v2/caption1');
    cap(B_V2.caption2, smooth(seg(t, T.understood + 0.8, T.understood + 1.3)) * (1 - smooth(seg(t, T.smarter3 - 0.4, T.smarter3))), 'world/v2/caption2');
    // (sweep 10: it came in on the second "again", 3.7 s after the name began to turn to marks, and until then the tag
    // read as a broken font; now it arrives with "Smarter", as the first letters go: CAPTION3_LEAD)
    cap(B_V2.caption3, smooth(seg(t, T.smarter3 + CAPTION3_LEAD, T.smarter3 + CAPTION3_LEAD + 0.45)) * (1 - smooth(seg(t, T.it4 - 0.35, T.it4))), 'world/v2/caption3');

    // region callouts: the names (B; read, they turn blue); STRONGER / SAME under them after "writes" (C); gone in D
    const regA = smooth(seg(t, T.reads - 0.2, T.reads + 0.4)) * (1 - smooth(seg(t, T.smarter3 - 0.3, T.smarter3)));
    if (regA > 0.01) {
      const ctr = cin.project(new THREE.Vector3(0, 0, 0));
      for (let b = 0; b < REGIONS; b++) {
        const und = seg(m, b / REGIONS, (b + 1) / REGIONS);
        const p = cin.project(mind.anchor(b, morph));
        const dx = p.x - ctr.x;
        const dy = p.y - ctr.y;
        const L = Math.hypot(dx, dy) || 1;
        const out = pr ? 150 : 210;
        const lx = p.x + (dx / L) * out;
        const ly = Math.max(pr ? 505 : 60, Math.min(H - (pr ? 420 : 335), p.y + (dy / L) * out * 0.75));
        const value = t >= T.writes + 0.9 ? (b < 3 ? B_V2.stronger : B_V2.same) : '';
        const col = und >= 1 ? (b === 4 && t >= T.refined - 0.1 ? '#F2D9A6' : HUD.blue) : 'rgba(150,165,195,0.85)';
        // the stamp takes over from the PREFERENCES callout on "refined"
        const stampOver = b === 4 ? smooth(seg(t, T.refined - 0.1, T.refined + 0.1)) : 0;
        const a = regA * (0.45 + 0.55 * Math.max(und >= 1 ? 1 : 0.6, 0)) * (1 - stampOver);
        callout(c, p.x, p.y, 10, lx, ly, B_V2.regions[b], value, a, col, pr ? 1.75 : 1.55);
      }
    }
    // C: the diagram's title and the stamp
    const ct = smooth(seg(t, T.understood + 1.0, T.understood + 1.5)) * (1 - smooth(seg(t, T.smarter3 - 0.3, T.smarter3)));
    if (ct > 0.01) {
      c.save();
      c.globalAlpha = ct;
      c.fillStyle = HUD.dim;
      const box = { x: safe, y: pr ? 228 : 206, w: pr ? 600 : 520, h: pr ? 40 : 34 };
      drawFitted(c, fitText(c, B_V2.crafted, box, { id: 'world/v2/crafted', family: 'Martian Mono', weight: 500, maxSize: box.h * 0.75, minSize: 12, maxLines: 1, align: 'left', tracking: 0.12, valign: 'middle', padding: 1 }));
      c.restore();
    }
    const st = smooth(seg(t, T.refined - 0.05, T.refined + 0.12));
    if (st > 0.01 && t < T.smarter3) {
      const p = cin.project(mind.anchor(4, 1));
      const ctr = cin.project(new THREE.Vector3(0, 0, 0));
      const k = 1 + 0.6 * (1 - st);
      const sw = (pr ? 520 : 470) * k;
      const sh = (pr ? 100 : 88) * k;
      const sx = Math.min(W - safe - sw, Math.max(safe, p.x + (p.x < ctr.x ? -sw - 40 : 40)));
      const sy = Math.min(H - safe - 260 - sh, Math.max(safe + 180, p.y - sh / 2));
      c.save();
      c.globalAlpha = st * (1 - smooth(seg(t, T.smarter3 - 0.3, T.smarter3)));
      c.translate(sx + sw / 2, sy + sh / 2);
      c.rotate(-0.06);
      c.fillStyle = 'rgba(5,7,11,0.82)';
      c.fillRect(-sw / 2, -sh / 2, sw, sh);
      c.strokeStyle = '#F2D9A6';
      c.lineWidth = 4;
      c.strokeRect(-sw / 2, -sh / 2, sw, sh);
      c.lineWidth = 1.5;
      c.strokeRect(-sw / 2 + 8, -sh / 2 + 8, sw - 16, sh - 16);
      c.fillStyle = '#F2D9A6';
      drawFitted(c, fitText(c, B_V2.stamp, { x: -sw / 2 + 14, y: -sh / 2 + 10, w: sw - 28, h: sh - 20 }, { id: 'world/v2/stamp', family: 'Martian Mono', weight: 600, maxSize: sh * 0.5, minSize: 12, maxLines: 1, align: 'center', valign: 'middle', tracking: 0.06, padding: 2 }));
      c.restore();
    }
    // the name tag on the orb / the mind's centre: SABLE, dissolving through the rewrites
    const na = Math.max(
      smooth(seg(t, T.ai + 0.25, T.ai + 0.6)) * (1 - smooth(seg(t, T.reads + 0.1, T.reads + 0.5))),
      smooth(seg(t, T.smarter3 - 0.1, T.smarter3 + 0.3)) * (1 - smooth(seg(t, T.again2 + 0.9, T.again2 + 1.6))),
    );
    if (na > 0.01) {
      const p = cin.project(new THREE.Vector3(0, 0, 0));
      const k = rw.g === 0 ? 0 : rw.g === 1 ? 0.3 : rw.g === 2 ? 0.65 : 1;
      const name = corrupt(B_V2.name, k, rw.g + Math.floor(t * 6) * (rw.g >= 2 ? 1 : 0));
      const onOrb = t < T.understood;
      const ly = onOrb ? p.y + (pr ? 380 : 120) : p.y - (pr ? 330 : 180);
      const lx = onOrb ? p.x - (pr ? 160 : 520) : p.x + (pr ? 200 : 420);
      callout(c, p.x, p.y, 16, lx, ly, name, k >= 1 ? corrupt(B_V2.nameSub, 1, 9) : B_V2.nameSub, na, rw.g >= 2 ? 'rgba(120,150,220,0.85)' : HUD.blue, pr ? 1.9 : 1.7);
    }
  },

  shutter: (ctx: SectionCtx, t: number) => {
    const s = shotAt(v2Times(ctx), t);
    return s === 'A' ? (ctx.cin.portrait ? PUSH_SHUTTER_PORT : SHUTTER.A) : s === 'D' ? SHUTTER.D : SHUTTER.other;
  },

  lyrics: (ctx: SectionCtx, t: number) => {
    const T = v2Times(ctx);
    const shot = shotAt(T, t);
    if (shot === 'A' || shot === 'E' || (shot === 'B' && t < Math.max(T.ai + MIND_SLIP_HOLD, mindLookAt(T)))) return { ...DAY, place: 'low' };
    return { ...NIGHT, place: 'low' };
  },
};
export default section;
