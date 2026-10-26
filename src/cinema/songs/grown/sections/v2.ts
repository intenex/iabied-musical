import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { Atmosphere } from '../../../atmosphere.ts';
import { Dust } from '../../../dust.ts';
import { HUD, frameMarks, mono, callout } from '../../../hud.ts';
import { lockToCuts } from './cutlock.ts';
import { seg, smooth, easeInOutCubic, easeOutExpo, easeOutBack, lerp, shake, hit, spring, clamp01 } from '../../../kit/anim.ts';
import { text3d, type Text3D } from '../../../kit/text3d.ts';
import { BakedCurve, curveTexture } from './v2-curve.ts';
import { glyphAtlas } from './v2-atlas.ts';
import { Printout } from './v2-printout.ts';
import { Helix, HelixLetters, RISE, STRAND_OFF } from './v2-helix.ts';
import { Lattice, numberAtlas } from './v2-lattice.ts';
import { chip, label, bracket, line, commas, rolling } from './v2-hud.ts';
import { ChildCloud } from './v2-child.ts';
import { NAVEL } from './v2-childsdf.ts';
import { V2 } from '../copy.ts';

/**
 * VERSE 2 (79.33-94.33): the printout. A mother reads her child's genome on
 * a continuous-feed ribbon three billion letters long; C-A-T-T-C-A lifts off
 * the paper and the ribbon twists into a double helix; the helix streams
 * into a curled child made of letters that nobody can read; the child
 * dissolves into the lattice of numbers, galaxy-sized, 0.000% understood.
 *
 * Shots (cuts in update(); times from the current take):
 *  A1 79.33  macro on the paper feed            Like a mother with a printout
 *  A2 81.21  long lens down the coil (LETTERS)  Three billion letters long
 *  B  83.00  C-A-T-T-C-A lifts off the paper    C-A-T-T-C-A,
 *  C  84.38  the helix; the child assembles     will my baby / Grow up kind or grow up wrong?
 *  D  86.82  down the helix groove (YEAR)       Read it for a hundred years / Still learn nothing in the end
 *  D' 88.69  the face, close
 *  E  89.88  every number, tracked              You can see every number, baby
 *  F  91.98  the galaxy lattice (UNDERSTOOD)    Doesn't mean you comprehend
 * On-screen words: copy.ts V2. Edit map: ../EDIT.md.
 */

// ---------------------------------------------------------------- timing & tuning
/** FALLBACK word onsets (seconds), used only if a line is missing from the aligned timing */
const FB = {
  three: 81.44,
  long: 82.64,
  will: 84.38,
  baby: 84.72,
  kind: 85.42,
  wrong: 86.36,
  read: 86.86,
  years: 87.82,
  still: 88.2,
  end: 89.44,
  you: 89.88,
  doesnt: 91.98,
};
/** fallback: pre-chorus 2's first word, this long before the verse ends */
const FB_NEXT_BEFORE_END = 0.43;
/** shot B (the C-A-T-T-C-A close-up) cuts in this long before the first sung letter */
const CUT_B_LEAD = 0.06;
/** each C-A-T-T-C-A letter lifts this long before its eighth note */
const LETTER_LEAD = 0.02;
/** the helix's spin phase is zero at this time (seconds) */
const HELIX_T0 = 84.4;
/** shot C: after "will" the aim swings from the letters to the child over this window (seconds after "will"), on a
 *  sine ease. It was 0.05-1.3 on a cubic: 60-73 px/frame for 7 frames around "baby", on a word with no hit (No. 03 r3) */
const WILL_AIM_FROM = 0.05;
const WILL_AIM_TO = 1.7;
/** shot C: the camera pulls back from the crane into the wide over this window (seconds after "will"), on a sine ease
 *  (it was a cubic, whose fastest frame is twice the sine's) */
const WILL_PULL_FROM = 0.45;
const WILL_PULL_TO = 1.7;
/** sub-frames per frame */
const SAMPLES = 12;
/** the grade (constant through the verse) */
const GRADE = { bloom: 0.3, exposure: 1.0, vignette: 0.45, grain: 0.07 };

const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// the ribbon's path: out of the dark on the left, flat through the origin
// (the CATTCA row), then up into a coil of loops receding into the fog
const COIL_R = 3.0;
const COIL_P = 5.5;
const COIL_SLOPE = COIL_P / (2 * Math.PI * COIL_R);
const coilAxis = (k: number) => V3(0.35 * Math.sin(k * 0.45) * k * 0.4, COIL_R + 0.3 * k, -COIL_P * k);
function ribbonPoints() {
  const pts: THREE.Vector3[] = [];
  for (let x = -52; x < -0.2; x += 0.6) pts.push(V3(x, 0.0, -x * COIL_SLOPE));
  for (let ph = 0; ph <= Math.PI * 2 * 12; ph += 0.1) {
    const k = ph / (Math.PI * 2);
    const rr = COIL_R * (1 + 0.05 * k);
    const a = coilAxis(k);
    pts.push(V3(a.x + rr * Math.sin(ph), a.y - rr * Math.cos(ph) - 0.3 * k * 0 , a.z));
  }
  return pts;
}
function ribbonHint(p: THREE.Vector3) {
  if (p.z > 0.02) return V3(0, 1, 0);
  const k = -p.z / COIL_P;
  return coilAxis(k).sub(p).normalize();
}
// the helix's path: continues the ribbon's line through the origin, then
// bends gently into the child's navel (the helix is the umbilical cord)
const NAVEL_W = V3(11.8, 0.35, -1.6);
function helixPoints() {
  const d = V3(1, 0, -COIL_SLOPE).normalize();
  const pts: THREE.Vector3[] = [];
  for (let x = -46; x <= 3; x += 2) pts.push(d.clone().multiplyScalar(x));
  pts.push(V3(6, 0.12, -0.9), V3(8.6, 0.26, -1.35), V3(10.6, 0.34, -1.6), NAVEL_W.clone().add(V3(-0.2, 0, 0)));
  return pts;
}
// the child: belly toward the incoming cord, seen in profile from the front
const CHILD_S = 3.0;
function childFrame() {
  const front = V3(-1, 0.05, 0.12).normalize();
  const up = V3(0.12, 1, 0).normalize();
  const x = new THREE.Vector3().crossVectors(up, front).normalize();
  const y = new THREE.Vector3().crossVectors(front, x).normalize();
  const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, front));
  const pos = NAVEL_W.clone().sub(NAVEL.clone().applyQuaternion(q).multiplyScalar(CHILD_S));
  return { q, pos };
}

function nearestS(c: BakedCurve, p: THREE.Vector3) {
  let best = 0;
  let bd = 1e9;
  for (let i = 0; i < c.n; i++) {
    const d = Math.hypot(c.P[i * 3] - p.x, c.P[i * 3 + 1] - p.y, c.P[i * 3 + 2] - p.z);
    if (d < bd) {
      bd = d;
      best = i;
    }
  }
  return (best / (c.n - 1)) * c.length;
}

interface World {
  atmo: Atmosphere;
  dust: Dust;
  R: BakedCurve;
  H: BakedCurve;
  sCR: number;
  sCH: number;
  dsEnd: number;
  paper: Printout;
  helix: Helix;
  letters: HelixLetters;
  child: ChildCloud;
  lattice: Lattice;
  feedEnd: number;
  hiRow: number;
  pairs: { top: Text3D; bot: Text3D; bond: THREE.Mesh }[];
  numStrs: string[];
  galaxyCore: THREE.Vector3;
}
let W: World;

// ---- timing (seconds; lyric-driven hits read the clock in `times`) ----
interface Times {
  t0: number;
  t1: number;
  letters: number[];
  L: { t0: number; t1: number; w: number[] }[];
  db: number[];
  next: number;
}
let TT: Times;

function times(ctx: SectionCtx): Times {
  const c = ctx.clock;
  const [t0, t1] = c.range('v2');
  const lines = c.linesIn('v2');
  const L = lines.map((l) => ({ t0: l.t0, t1: l.t1, w: l.words.map((w) => w.t0) }));
  // C-A-T-T-C-A is sung on straight eighths from bar 3's downbeat (the
  // aligner collapsed the spelled letters into one 90 ms word; onset analysis
  // of the vocal stem puts them on the eighths: 83.01 83.23 83.55 83.78 83.98 84.27)
  const b = c.sec('v2').bar;
  const letters = Array.from({ length: 6 }, (_, k) => c.T(b + 2, k * 0.5) - LETTER_LEAD);
  const db = Array.from({ length: 9 }, (_, k) => c.T(b + k));
  const n = c.linesIn('pre2')[0];
  return { t0, t1, letters, L, db, next: n ? n.t0 : t1 - FB_NEXT_BEFORE_END };
}
/** word onset (line i, word j) with a fallback */
const wt = (i: number, j: number, fb: number) => TT.L[i]?.w[j] ?? fb;

// the printer advances one row per sixteenth note (a quick jerk, then still),
// stopping for good on the downbeat where C-A-T-T-C-A is sung
let B_STOP = 0;
function feedAt(ctx: SectionCtx, t: number) {
  const b = ctx.clock.map.timeToBeat(t);
  const q = (B_STOP - b) * 4;
  if (q <= 0) return W.feedEnd;
  const k = Math.floor(q);
  const f = q - k;
  const x = seg(f, 0.78, 1.0);
  return W.feedEnd + W.paper.rowH * (k + x * x * (3 - 2 * x));
}

const PITCH = RISE * 10.5;
const phaseAt = (t: number) => (t - HELIX_T0) * 0.55;
const helixTh = (ds: number, t: number) => -((Math.PI * 2 * ds) / PITCH + phaseAt(t));
function strandJS(ds: number, strand: number, t: number) {
  const f = W.H.at(W.sCH + ds);
  const th = helixTh(ds, t) + strand * STRAND_OFF;
  return f.P.clone().addScaledVector(f.B, Math.cos(th) * 0.8).addScaledVector(f.N, Math.sin(th) * 0.8);
}
/** portrait: widen the lens so the horizontal coverage holds */
const pf = (cin: { portrait: boolean }, fov: number, k = 1.55) => (cin.portrait ? (2 * Math.atan(Math.tan((fov * Math.PI) / 360) * k) * 180) / Math.PI : fov);

/** the six letters that lift off the paper, and their complements (copy.ts V2.basePairs) */
const PAIR = [...V2.basePairs.top];
const COMP = [...V2.basePairs.bottom];

const section: CinemaSection = {
  samples: SAMPLES,
  async setup(ctx) {
    const atlas = await glyphAtlas('ACGT0123456789.-', { weight: 500, scale: 0.86 });
    const R = new BakedCurve(ribbonPoints(), 4096, { hint: ribbonHint });
    const H = new BakedCurve(helixPoints(), 4096);
    const tex = curveTexture([R, H]);
    const sCR = nearestS(R, V3(0, 0, 0));
    const sCH = nearestS(H, V3(0, 0, 0));
    const paper = new Printout(tex, 4096, R.length, H.length, sCR, sCH, atlas, ctx.cin.lensUniforms, { s0: 0, s1: R.length });
    const atmo = new Atmosphere();
    const dust = new Dust(ctx.cin.lensUniforms, 700, V3(10, 5, 10), new THREE.Color(1.0, 0.72, 0.45));
    const dsEnd = H.length - sCH;
    const helix = new Helix(tex, 4096, H.length, sCH, { dsMin: -sCH + 0.5, dsMax: dsEnd - 0.05, taperS: dsEnd - 3.5, taperR: 0.4 });
    const letters = new HelixLetters(helix, ctx.cin.lensUniforms, atlas);
    const cf = childFrame();
    const child = new ChildCloud(ctx.cin.lensUniforms, helix.uniforms, atlas, { position: cf.pos, quat: cf.q, scale: CHILD_S, srcDs: [dsEnd - 9, dsEnd - 0.5] });
    const na = await numberAtlas();
    const lattice = new Lattice(ctx.cin.lensUniforms, na, child.local, child.model, {
      gridH: 0.25,
      center: child.world({ x: 0, y: 0.35, z: 0.2 }),
      galaxyNormal: V3(0.22, 1, 0.3),
    });
    // C-A-T-T-C-A and their complements: 3D glyphs that lift off the paper
    const pairs = PAIR.map((ch, k) => {
      const top = text3d(ch, { font: 'monoMed', size: 0.07, color: 0x6fa0ff, intensity: 3.2, anchorX: 'center', anchorY: 'middle' });
      const bot = text3d(COMP[k], { font: 'monoMed', size: 0.07, color: 0xece6d8, intensity: 1.3, anchorX: 'center', anchorY: 'middle' });
      const bond = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 1, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 0.75, 2.2) }));
      ctx.group.add(top, bot, bond);
      return { top, bot, bond };
    });
    ctx.group.add(atmo.mesh, paper.mesh, dust.points, helix.group, letters.points, child.points, lattice.points, lattice.ring);
    const feedEnd = 0;
    const hiRow = Math.floor((sCR - feedEnd) / paper.rowH);
    W = { atmo, dust, R, H, sCR, sCH, dsEnd, paper, helix, letters, child, lattice, feedEnd, hiRow, pairs, numStrs: na.strs, galaxyCore: lattice.core };
    TT = times(ctx);
    B_STOP = (ctx.clock.sec('v2').bar + 2) * ctx.clock.score.beatsPerBar - 0.25;
  },

  update(ctx, sub) {
    // the hard cuts (A1|A2|B, C|D|D'|E|F) never blend two shots in one frame (cutlock.ts)
    const t = lockToCuts(sub.t, sub.frameT, [TT.db[1], TT.letters[0] - CUT_B_LEAD, TT.db[4], TT.db[5], wt(6, 0, FB.you), wt(7, 0, FB.doesnt)]);
    const cin = ctx.cin;
    cin.scene.background = new THREE.Color(0x05070b);
    W.atmo.update(t);
    W.dust.update(t);
    const [L0, L1, L2, L3, L4, L5, L6, L7] = [0, 1, 2, 3, 4, 5, 6, 7];
    const tB = TT.letters[0] - CUT_B_LEAD; // cut to the CATTCA close-up
    const tC = wt(L2, 1, FB.will); // "will": the ribbon twists into the helix
    const tBaby = wt(L2, 3, FB.baby);
    const tKind = wt(L3, 2, FB.kind);
    const tWrong = wt(L3, 6, FB.wrong);
    const tD = TT.db[4]; // downbeat before "Read it for a hundred years"
    const tStill = wt(L5, 0, FB.still);
    const tEnd = wt(L5, 5, FB.end);
    const tE = wt(L6, 0, FB.you);
    const tF = wt(L7, 0, FB.doesnt);
    const tFace = TT.db[5];
    const tNext = TT.next;
    const A2 = t >= TT.db[1] && t < tB;

    // ---- the printout ----
    const lampPos = A2 ? V3(-10, 7.5, -3) : V3(-3.6, 5.2, 2.6);
    const lampAim = A2 ? V3(-2, 2.5, -9) : V3(-0.6, 0.6, -1.0);
    const tw = seg(t, tC, tC + 0.52);
    const front = t < tC ? -1 : 0.4 + 14 * Math.pow(tw, 1.5) + 300 * Math.pow(seg(t, tC + 0.52, tC + 1.6), 2.0);
    const burn = t < tC + 0.2 ? -1 : front - 2.6;
    W.paper.mesh.visible = t < tC + 1.3;
    W.paper.update({
      feed: feedAt(ctx, t),
      time: t,
      hiRow: W.hiRow,
      hi: smooth(seg(t, tB - 0.1, TT.letters[0] + 0.05)),
      lift: TT.letters.map((lt) => smooth(seg(t, lt - 0.01, lt + 0.09))),
      front,
      frontW: 3,
      burn,
      dsEnd: W.dsEnd,
      phase: phaseAt(t),
      lampPos,
      lampDir: lampAim.clone().sub(lampPos),
      cone: [0.3, 0.9],
      fill: 0.006,
      lampPow: A2 ? 4.0 : t >= tB ? 1.25 : 1.5,
      rim: A2 ? 0.14 : 0.2,
    });

    // ---- the helix: ignites behind the burn front ----
    const reveal = t < tC + 0.2 ? 0 : Math.max(0, burn + 0.6);
    W.helix.update({ phase: phaseAt(t), reveal, frontW: 0.45, time: t, glow: 1, flash: 0.5 * hit(t, tC + 0.2, 0.2), bright: t >= tD && t < tFace ? 0.5 : 1 });
    W.letters.mat.uniforms.uAmt.value = smooth(seg(t, tD - 0.1, tD + 0.2)) * (t < tFace ? 1 : 0);

    // ---- the child ----
    const kick = ctx.clock.audio.kickP(t, 0.12);
    W.child.update({
      time: t,
      a0: tC + 0.5,
      spread: 1.15,
      fly: 0.5,
      kind: 1.0 * hit(t, tKind, 0.35),
      wrong: seg(t, tWrong - 0.02, tWrong + 0.05) * (1 - seg(t, tWrong + 0.45, tWrong + 0.75)),
      wrongY: lerp(2.3, -1.4, seg(t, tWrong, tWrong + 0.6)),
      pulse: kick,
      bright: t < tF ? 1 : lerp(1, 0.12, smooth(seg(t, tF, TT.t1))),
      scramble: 0,
      l0: tE + 0.08,
      lSpread: 1.1,
      gridH: 0.25,
    });
    W.child.points.visible = t >= tC + 0.45;
    // ---- the lattice ----
    const tWave = tNext;
    const fp = seg(t, tF, tNext + 0.3);
    W.lattice.update({
      time: t,
      l0: tE + 0.08,
      lSpread: 1.1,
      front: t < tE + 0.9 ? 0 : 2 + 16 * easeInOutCubic(seg(t, tE + 0.9, tF + 0.2)) + 260 * Math.pow(fp, 1.6),
      bright: 1,
      wave: smooth(seg(t, tWave - 0.25, tWave)),
      waveR: 2 + 170 * Math.pow(seg(t, tWave - 0.02, TT.t1 + 0.05), 0.85),
    });
    W.lattice.points.visible = t >= tE;
    W.lattice.ring.visible = t >= tE;

    // ---- the letter pairs (B) ----
    const rowS = (W.hiRow + 0.5) * W.paper.rowH + W.feedEnd;
    const rf = W.R.at(rowS);
    W.pairs.forEach((pr, k) => {
      const lt = TT.letters[k];
      const vK = ((9.5 + k) / 52) * 1.56 - 0.78;
      const printed = rf.P.clone().addScaledVector(rf.B, vK * 0.8).addScaledVector(rf.N, 0.002);
      const up = seg(t, lt, lt + 0.22);
      const sp = spring(t, lt, 2.6, 0.45);
      const spread = (k - 2.5) * 0.085 + (-0.42 * 0.8 - (vK * 0.8));
      let pos = printed.clone().addScaledVector(rf.N, 0.19 * sp).addScaledVector(rf.B, spread * easeOutExpo(up));
      // stand up and face the camera
      const tilt = (Math.PI / 2) * smooth(seg(t, lt, lt + 0.18));
      const basis = new THREE.Matrix4().makeBasis(rf.B, rf.T.clone().multiplyScalar(-1).applyAxisAngle(rf.B, 0).clone(), rf.N);
      const qFlat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(rf.B, rf.T, rf.N));
      const qStand = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(rf.B, rf.N, rf.T.clone().negate()));
      void basis;
      const q = qFlat.clone().slerp(qStand, tilt / (Math.PI / 2));
      // complement snaps in beneath, a beat of an eighth later
      const cb = spring(t, lt + 0.09, 3.2, 0.5);
      let posB = pos.clone().addScaledVector(rf.N, -0.085);
      // at "will" they fly to their rungs on the new helix and hand over to it
      const fly = easeInOutCubic(seg(t, tC + 0.05, tC + 0.5));
      if (fly > 0) {
        const ds = (k + 0.5) * RISE;
        pos = pos.lerp(strandJS(ds, 0, t), fly);
        posB = posB.lerp(strandJS(ds, 1, t), fly);
      }
      const vis = t >= lt - 0.02 && t < tC + 0.62;
      const fade = 1 - seg(t, tC + 0.35, tC + 0.6);
      pr.top.visible = vis;
      pr.bot.visible = vis && t >= lt + 0.08;
      pr.bond.visible = vis && t >= lt + 0.12;
      pr.top.position.copy(pos);
      pr.top.quaternion.copy(q);
      pr.top.scale.setScalar((0.35 + 0.65 * clamp01(sp)) * fade * (1 + 0.35 * hit(t, lt, 0.08)));
      pr.bot.position.copy(posB);
      pr.bot.quaternion.copy(q);
      pr.bot.scale.setScalar(Math.max(0.001, cb) * fade);
      const mid = pos.clone().add(posB).multiplyScalar(0.5);
      const dir = posB.clone().sub(pos);
      const len = Math.max(0.001, dir.length() - 0.09 * (1 - fly));
      pr.bond.position.copy(mid);
      pr.bond.quaternion.setFromUnitVectors(V3(0, 1, 0), dir.normalize());
      pr.bond.scale.set(1 + 2 * fly, len * smooth(seg(t, lt + 0.12, lt + 0.2)) * fade, 1 + 2 * fly);
      (pr.bond.material as THREE.MeshBasicMaterial).color.setRGB(0.5, 0.85, 2.6).multiplyScalar(1.4 + 4 * hit(t, lt + 0.12, 0.1));
    });

    // ---- atmosphere & grade by shot ----
    const G = cin.grade;
    const au = W.atmo.mat.uniforms;
    au.uTop.value.setRGB(0.0035, 0.004, 0.0055);
    au.uBottom.value.setRGB(0.0008, 0.0009, 0.0012);
    au.uMurk.value = 0.5;
    if (t < TT.db[1]) {
      au.uGlowCol.value.setRGB(0.03, 0.02, 0.012);
      au.uGlowDir.value.set(-0.4, 0.5, 0.75).normalize();
    } else if (t < tB) {
      au.uGlowCol.value.setRGB(0.004, 0.008, 0.02);
      au.uGlowDir.value.set(0.55, 0.35, -1).normalize();
    } else {
      au.uGlowCol.value.setRGB(0.004, 0.008, 0.02);
      au.uGlowDir.value.set(0.3, 0.2, -1).normalize();
      au.uTop.value.setRGB(0.0022, 0.003, 0.0048);
      au.uMurk.value = 0.35;
    }
    G.bloom = GRADE.bloom;
    G.exposure = GRADE.exposure;
    G.vignette = GRADE.vignette;
    G.grain = GRADE.grain;

    // ---- camera ----
    let cam: THREE.Vector3;
    let tgt: THREE.Vector3;
    let fov = 36;
    let aperture = 0.03;
    let focus: number | undefined;
    let roll = 0;
    const lettersC = rf.P.clone().addScaledVector(rf.B, -0.42 * 0.8).addScaledVector(rf.N, 0.13);
    const childC = W.child.world({ x: 0, y: 0.3, z: 0.25 });
    if (t < TT.db[1]) {
      // A1: macro, grazing the paper as it feeds toward us; the coil rises ahead
      const u = seg(t, TT.t0, TT.db[1]);
      const x = lerp(-2.9, -2.55, smooth(u));
      cam = V3(x, lerp(0.5, 0.58, smooth(u)), -x * COIL_SLOPE + 0.36);
      tgt = V3(x + 0.95, 0.0, -(x + 0.95) * COIL_SLOPE + 0.0);
      fov = pf(cin, 36);
      aperture = 0.012;
      focus = cam.distanceTo(V3(x + 0.62, 0, -(x + 0.62) * COIL_SLOPE + 0.08));
      roll = -0.12;
      cam.add(shake(t, 0.004, 3));
    } else if (t < tB) {
      // A2: long lens down the coil; the printout goes on forever
      const u = seg(t, TT.db[1], tB);
      const e = easeInOutCubic(u);
      cam = V3(lerp(-8.5, -6.4, e), lerp(1.2, 2.4, e), lerp(11, 5.5, e));
      tgt = V3(lerp(-0.4, -0.6, e), lerp(3.0, 3.6, e), -24);
      fov = pf(cin, lerp(24, 20, e));
      aperture = 0.08;
      focus = cam.distanceTo(V3(0, 2.5, -2));
      cam.add(shake(t, 0.01, 5));
    } else if (t < tD) {
      // B: close on the row as C-A-T-T-C-A lifts off; C: pull back as the ribbon
      // becomes the helix and the child assembles out of its letters
      const u = seg(t, tB, tC);
      const camB0 = lettersC.clone().addScaledVector(rf.T, lerp(-0.86, -0.72, u)).addScaledVector(rf.N, lerp(0.3, 0.26, u)).addScaledVector(rf.B, lerp(0.16, 0.1, u));
      const camB = cin.portrait ? lettersC.clone().lerp(camB0, 1.75) : camB0;
      // at "will" the camera cranes straight up and back out of the twisting sheet,
      // then settles into the wide as the child assembles
      const up = easeOutExpo(seg(t, tC, tC + 0.7));
      const camUp = camB.clone().addScaledVector(rf.N, 3.4 * up).addScaledVector(rf.T, -3.0 * up).addScaledVector(rf.B, 2.6 * up);
      const pc = 0.5 - 0.5 * Math.cos(Math.PI * seg(t, tC + WILL_PULL_FROM, tC + WILL_PULL_TO));
      const u2 = seg(t, tC + 1.5, tD);
      const camC = cin.portrait ? V3(lerp(9.0, 9.8, u2), lerp(2.6, 2.8, u2), lerp(24, 22, u2)) : V3(lerp(6.0, 7.2, u2), lerp(2.4, 2.6, u2), lerp(17.5, 15.6, u2));
      const tgtC = cin.portrait ? V3(lerp(10.4, 10.8, u2), 1.9, -1.4) : V3(lerp(8.8, 9.4, u2), 1.75, -1.4);
      cam = camUp.lerp(camC, pc);
      tgt = lettersC.clone().lerp(tgtC, 0.5 - 0.5 * Math.cos(Math.PI * seg(t, tC + WILL_AIM_FROM, tC + WILL_AIM_TO)));
      const e = pc;
      fov = pf(cin, lerp(30, 34, e));
      aperture = lerp(0.012, 0.06, e);
      focus = lerp(cam.distanceTo(lettersC), cam.distanceTo(childC) - 1.5, easeInOutCubic(seg(t, tC, tC + 1.0)));
      cam.add(shake(t, 0.004 + 0.02 * hit(t, tWrong, 0.2), 7));
    } else if (t < tFace) {
      // D: down the major groove of the helix, spinning with it, reading
      const u = seg(t, tD, tFace);
      const ds = lerp(-34, 6, easeInOutCubic(u) * 0.8 + u * 0.2);
      const f = W.H.at(W.sCH + ds);
      const th = helixTh(ds, t) + STRAND_OFF / 2 + Math.PI;
      const radial = f.B.clone().multiplyScalar(Math.cos(th)).addScaledVector(f.N, Math.sin(th));
      cam = f.P.clone().addScaledVector(radial, 0.52);
      const fa = W.H.at(W.sCH + ds + 2.6);
      tgt = fa.P.clone().addScaledVector(radial, 0.12);
      fov = pf(cin, 50, 1.3);
      aperture = 0.02;
      focus = 1.4;
      roll = th + Math.PI / 2;
    } else if (t < tE) {
      // D': the face, close. Every letter of it is there; it will not resolve
      const u = seg(t, tFace, tE);
      const e = easeInOutCubic(u);
      const face = W.child.world({ x: 0.02, y: 1.06, z: 0.9 });
      cam = W.child.world({ x: lerp(1.0, 0.55, e), y: lerp(1.34, 1.2, e), z: lerp(3.5, 2.35, e) });
      tgt = face;
      fov = pf(cin, 30);
      aperture = 0.035;
      focus = cam.distanceTo(face);
      roll = -0.06;
    } else if (t < tF) {
      // E: every number visible; slow pull-back from the face
      const u = seg(t, tE, tF);
      const e = easeInOutCubic(u);
      const face = W.child.world({ x: 0, y: 1.02, z: 0.9 });
      const near = W.child.world({ x: 0.7, y: 1.2, z: 2.9 });
      const far = W.child.world({ x: 3.4, y: 1.0, z: 6.6 });
      cam = near.lerp(far, e);
      tgt = face.clone().lerp(childC, e);
      fov = pf(cin, 30);
      aperture = 0.03;
      focus = cam.distanceTo(tgt);
    } else {
      // F: the lattice is the size of a galaxy; nothing is understood
      const u = seg(t, tF, TT.t1);
      const k = easeInOutCubic(u) * 0.75 + u * 0.25;
      const dist = 14 * Math.pow(16, k);
      const dir = V3(0.45, lerp(0.3, 1.6, smooth(u)), 0.7).normalize();
      const drift = W.galaxyCore.clone().sub(childC).multiplyScalar(0.9 * smooth(seg(u, 0.25, 1)));
      tgt = childC.clone().add(drift);
      cam = childC.clone().addScaledVector(dir, dist).add(drift);
      fov = pf(cin, lerp(30, 40, u));
      aperture = 0.02;
      focus = cam.distanceTo(childC);
      roll = 0.2 * smooth(u);
    }
    cin.shot(cam, tgt, { fov, focus, aperture, roll });
    W.dust.points.position.copy(cam).addScaledVector(tgt.clone().sub(cam).normalize(), 7.5);
    W.dust.mat.uniforms.uScale.value = 0.35;
    W.dust.mat.uniforms.uAmt.value = t < tB ? 0.35 : 0.15;
    void L0; void L1; void L4;
  },

  lyrics(ctx, t): LyricLook {
    const P = ctx.cin.portrait;
    const tB = TT.letters[0] - CUT_B_LEAD;
    const tC = wt(2, 1, FB.will);
    const tD = TT.db[4];
    const pulse = 0.35 * ctx.clock.audio.kickP(t, 0.12);
    // the printout: dark ink on the bone paper
    if (t < TT.db[1]) return { theme: 'paper', place: 'low', pulse };
    // the coil: in the dark below the loops
    if (t < tB) return { theme: 'night', place: 'low', pulse };
    // C-A-T-T-C-A close-up: on the paper, under the lifting letters
    if (t < tC + 0.35) return { theme: 'paper', place: 'low', pulse };
    // the child assembling: in the dark above the helix, beside the fetus
    if (t < tD) return P ? { theme: 'blue', place: 'low', pulse } : { theme: 'blue', place: 'high', x: 0.4, width: 0.56, pulse };
    return { theme: t < TT.db[5] ? 'night' : 'blue', place: 'low', pulse };
  },

  hud(ctx, t) {
    const c = ctx.cin.hud;
    const cin = ctx.cin;
    const Wd = cin.W, Hd = cin.H;
    frameMarks(c, Wd, Hd, 0.7);
    const P = cin.portrait;
    const mx = P ? 48 : 64;
    const tB = TT.letters[0] - CUT_B_LEAD;
    const tC = wt(2, 1, FB.will);
    const tD = TT.db[4];
    const tE = wt(6, 0, FB.you);
    const tF = wt(7, 0, FB.doesnt);
    const tWrong = wt(3, 6, FB.wrong);
    // top-left: the document
    const a0 = seg(t, TT.t0 + 0.15, TT.t0 + 0.5);
    if (t < tB) {
      chip(c, mx, 76, V2.sequence.chip, a0, HUD.bone);
      label(c, mx + 102, 80, V2.sequence.source, a0, HUD.dim, 12);
      label(c, mx, 106, V2.sequence.sheet(commas(1 + Math.floor((83 - Math.min(t, 83)) * 8.5) + 20417)), a0 * 0.8, HUD.faint, 11);
    }
    // "Three billion letters long": the count
    const tThree = wt(1, 0, FB.three);
    const tLong = wt(1, 3, FB.long);
    if (t > tThree - 0.1 && t < tB + 0.1) {
      const u = seg(t, tThree, tLong);
      const a = seg(t, tThree - 0.1, tThree + 0.1) * (1 - seg(t, tB - 0.05, tB + 0.05));
      const n = V2.genomeLetters * easeOutExpo(u);
      // top-left, clear of the read-along lyrics
      const x = mx, y = P ? 250 : 236;
      label(c, x, y - 64, V2.count.label, a, HUD.dim, 13, 500, 'left', 3);
      c.save();
      c.globalAlpha = a;
      c.font = `300 ${P ? 64 : 76}px "Martian Mono"`;
      c.fillStyle = HUD.bone;
      c.fillText(rolling(n, t, u < 1), x - 4, y);
      c.restore();
      line(c, x, y + 22, x + (P ? 560 : 720) * clamp01(u), y + 22, a, HUD.blue, 2);
      label(c, x, y + 48, V2.count.note, a * 0.8, HUD.faint, 11, 400, 'left', 2);
    }
    // B: the pairs, labelled
    if (t >= tB && t < tC + 0.3) {
      const a = seg(t, tB, tB + 0.2) * (1 - seg(t, tC, tC + 0.3));
      label(c, mx, 76, V2.basePairs.label, a, HUD.blue, 13, 500, 'left', 2);
      const k = TT.letters.filter((x) => t >= x).length;
      label(c, mx, 100, `${V2.basePairs.top.slice(0, k).split('').join(' ')}`, a, HUD.bone, 20, 500);
      label(c, mx, 126, `${V2.basePairs.bottom.slice(0, Math.max(0, TT.letters.filter((x) => t >= x + 0.09).length)).split('').join(' ')}`, a * 0.7, HUD.dim, 20, 500);
    }
    // C: the prediction that can't be made
    const tBaby = wt(2, 3, FB.baby);
    if (t > tBaby && t < tD) {
      const a = seg(t, tBaby, tBaby + 0.3) * (1 - seg(t, tD - 0.25, tD));
      const head = cin.project(W.child.world({ x: 0, y: 1.4, z: 0.3 }));
      const rx = P ? Wd - 330 : Math.min(Wd - 360, head.x + 260);
      const ry = P ? 190 : Math.max(120, head.y - 120);
      label(c, rx, ry, V2.phenotype.label, a, HUD.dim, 12, 500, 'left', 2);
      const flick = Math.floor(t * 14) % 7;
      const kind = 0.5 + (flick - 3) * 0.004;
      const wrongP = t > tWrong ? 1 : 0;
      label(c, rx, ry + 30, V2.phenotype.kind(kind.toFixed(3)), a, HUD.bone, 16, 400);
      label(c, rx, ry + 56, V2.phenotype.wrong((1 - kind).toFixed(3)), a, wrongP ? HUD.red : HUD.bone, 16, 400);
      label(c, rx, ry + 84, V2.phenotype.confidence, a * 0.8, HUD.faint, 11, 400, 'left', 1);
      if (t > tWrong) chip(c, rx, ry + 116, V2.phenotype.verdict, a * (1 - seg(t, tWrong + 0.6, tWrong + 0.9)) * (Math.floor(t * 20) % 2 ? 1 : 0.6), HUD.red, '#05070b');
      const p = cin.project(W.child.world({ x: 0, y: 0.3, z: 0.3 }));
      if (!P) bracket(c, p.x - 260, p.y - 330, 520, 640, a * 0.6, HUD.faint);
    }
    // D: reading it
    const tRead = wt(4, 0, FB.read);
    const tYears = wt(4, 5, FB.years);
    const tStill = wt(5, 0, FB.still);
    if (t > tD && t < tE) {
      const a = seg(t, tD, tD + 0.2) * (1 - seg(t, TT.db[5] + 0.25, TT.db[5] + 0.6));
      const yr = 1 + Math.floor(99 * easeInOutCubic(seg(t, tRead, tYears + 0.9)));
      const x = mx, y = P ? 250 : 196;
      label(c, x, y - 70, V2.reading.label, a, HUD.dim, 13, 500, 'left', 3);
      c.save();
      c.globalAlpha = a;
      c.font = `300 ${P ? 70 : 84}px "Martian Mono"`;
      c.fillStyle = HUD.bone;
      c.fillText(V2.reading.year(String(yr).padStart(3, '0')), x - 4, y);
      c.restore();
      const read = V2.genomeLetters * easeInOutCubic(seg(t, tRead, tYears + 0.9));
      label(c, x, y + 36, V2.reading.lettersRead(commas(read)), a, HUD.dim, 13);
      label(c, x, y + 60, V2.reading.understood(V2.reading.understoodValue), a, t > tStill ? HUD.red : HUD.dim, 13);
    }
    // E: every number, tracked
    if (t > tE && t < tF + 0.4) {
      const a = seg(t, tE + 0.5, tE + 0.9) * (1 - seg(t, tF, tF + 0.4));
      const cells = W.lattice.cells0;
      const picks = [cells.length * 0.13, cells.length * 0.47, cells.length * 0.81].map((x) => cells[Math.floor(x)]);
      picks.forEach((cp, i) => {
        if (!cp) return;
        const s = cin.project(cp);
        if (!s.visible) return;
        const v = W.numStrs[(i * 17 + 5) % W.numStrs.length];
        const lx = s.x + (i % 2 ? -160 : 160);
        const ly = s.y - 70 - i * 16;
        callout(c, s.x, s.y, 14, lx, ly, V2.cells.index(3 + i, 118 + i * 51, 204 - i * 37), V2.cells.value(v), clamp01(a - i * 0.15), HUD.blue);
      });
    }
    // F: the verdict
    if (t > tF - 0.2) {
      const a = seg(t, tF + 0.3, tF + 0.8);
      // top-left in landscape (clear of the child and the lyrics), top-centre in portrait
      const al: CanvasTextAlign = P ? 'center' : 'left';
      const cx = P ? Wd / 2 : mx;
      const y = P ? 290 : 196;
      label(c, cx, y - 64, V2.verdict.visible, a, HUD.dim, 14, 400, al, 2);
      c.save();
      c.globalAlpha = a;
      c.textAlign = al;
      c.font = `300 ${P ? 58 : 72}px "Martian Mono"`;
      c.fillStyle = HUD.bone;
      c.fillText(V2.verdict.understood, cx, y);
      c.restore();
      line(c, P ? cx - 300 : cx, y + 26, P ? cx + 300 : cx + 640, y + 26, a * 0.6, HUD.faint, 1);
      label(c, cx, y + 54, V2.verdict.cells(commas(V2.genomeLetters * Math.min(1, seg(t, tF, TT.t1) * 1.4))), a * 0.8, HUD.faint, 12, 400, al, 2);
    }
    mono(c, 11);
    c.fillStyle = HUD.faint;
    const f = Math.floor(t * 30);
    c.fillText(V2.timecode(`${String(Math.floor(t / 60)).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}:${String(f % 30).padStart(2, '0')}`), Wd - (P ? 240 : 260), Hd - 50);
  },
};
export default section;
