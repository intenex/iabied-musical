import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import { Atmosphere } from '../../../atmosphere.ts';
import { Dust } from '../../../dust.ts';
import { HUD, callout, frameMarks, mono } from '../../../hud.ts';
import { clamp01, easeInOutCubic, easeOutBack, easeOutExpo, hit, lerp, seg, shake, smooth, spring } from '../../../kit/anim.ts';
import { glyphAtlas, type GlyphAtlas } from './intro-atlas.ts';
import { lamp, lampWarm } from './intro-look.ts';
import { extrudeText, loadTTF, TTF_URL } from './intro-ttf.ts';
import { typeMaterial } from './intro-type.ts';
import { Instrument } from './intro-instrument.ts';
import { debugCam } from './intro-debug.ts';
import { LAYERS, Lattice, PITCH_Z, TILE_D, TILE_T, cardBackMaterial } from './v1-lattice.ts';
import { FlapCard, flapAtlas, type FlapSeq } from './v1-flap.ts';
import { NPANE, PANE_H, PG, Panes, Z0 } from './v1-panes.ts';
import { SHARED, V1 } from '../copy.ts';

/**
 * VERSE 1 (9.68–26.66 s): THE LATTICE. The recipe, made visible.
 *  S1  9.68  a field of face-down cards under one lamp, waiting
 *  S2 12.00  O N C stand up and split-flap into 15 14 03; the numbers slam out
 *  S3 15.76  pull back: a trillion slots flip to random numbers
 *  S4 17.44  the field lifts into stacked sheets; heights become weights
 *  S5 19.54  multiply, add: light climbs the stack layer by layer
 *  S6 21.04  every negative to zero: the shutters close
 *  S7 22.72  out pops a guess: the b
 *  S8 24.72  wrong. red. the gradient points down
 * Lyrics (one shot each, in order): Turn the letters into numbers · Fifteen,
 * fourteen, three · Fill a trillion slots with random · Call 'em weights and
 * let 'em be · Multiply 'em, add 'em up · Every negative to zero · Out pops a
 * guess, "the next letter's b" · Wrong. So here's the hero:
 * On-screen words: copy.ts V1. Edit map: ../EDIT.md.
 */

// ---------------------------------------------------------------- timing & tuning
// Every hit keys off a word onset in `Wt` (read from the clock in setup; the
// numbers in words() are fallbacks). Shot cuts are the S1..S8 word keys above.
/** sub-frames: default, and while the field lifts into the stack (S3 "call" to S5 "multiply") */
const SAMPLES = 16;
const SAMPLES_STACK = 20;
/** S1-S2 (the field of cards, until "Fill"): the near cards are deep out of focus and showed as 5-6 stepped copies at 16
 * lens samples, so these shots get more (No. 03 polish) */
const SAMPLES_FIELD = 40;
/** the read-along switches placement this long before each new line's first word */
const LYRIC_LEAD = 0.4;
/** the recipe checklist rows tick on these word keys (one per copy.ts V1.recipe.steps row) */
const RECIPE_AT = ['turn', 'fill', 'call', 'mult', 'every', 'out', 'wrong', 'hero'];
/** the recipe row that turns red while active (LOSS) */
const LOSS_STEP = 6;
/** the S1 drift hands over to the S2 orbit over this lead before "turn" (+0.8 s after): fov and aperture ease across too */
const S2_BLEND_LEAD = 0.1;
/** the overview's aim sinks this far as it ends; the cascade starts from the overview's own camera (no one-frame drop) */
const OVER_AIM_DROP = 0.3;
/** 9:16 only: the stack's tilt down (aim height, world units) so it sits mid-frame; eased in over the overview and out
 * over the ReLU push (was switched on and off in one frame at the cascade's ends: 93 and 65 px jumps) */
const PORTRAIT_TILT = 1.8;
/** the base grade; the lamp being swallowed by blue (`swallow`) and the red flash on "Wrong" ride on it in update */
const GRADE = {
  exposure: 1.0,
  bloom: 0.34,
  bloomRadius: 0.85,
  halation: 0.4,
  /** halation once the lamp is swallowed by blue */
  halationBlue: 0.25,
  vignette: 0.6,
  grain: 0.06,
  lift: [0.0025, 0.0028, 0.004] as [number, number, number],
  saturation: 0.92,
  contrast: 1.08,
  aberration: 0.7,
  /** "Wrong": flash strength and colour (signal red) */
  wrongFlash: 0.5,
  wrongFlashColor: [1.0, 0.23, 0.18] as [number, number, number],
};

let atlas: GlyphAtlas;
let lat: Lattice;
let panes: Panes;
let cards: FlapCard[] = [];
let digits: THREE.Group[] = [];
let digitMat: THREE.ShaderMaterial;
let bMesh: THREE.Group;
let bMat: THREE.ShaderMaterial;
let nabla: THREE.Group;
let nablaMat: THREE.ShaderMaterial;
let inst: Instrument;
let dust: Dust;
const atmo = new Atmosphere();
let T0 = 9.677;
let T1 = 26.664;

/** word onsets, read from the aligned clock; the third argument of each w() is the FALLBACK (seconds) */
const Wt: Record<string, number> = {};
function words(ctx: SectionCtx) {
  const L = ctx.clock.linesIn('v1');
  const w = (li: number, wi: number, fb: number) => L[li]?.words[wi]?.t0 ?? fb;
  Object.assign(Wt, {
    turn: w(0, 0, 12.0),
    the: w(0, 1, 12.24),
    letters: w(0, 2, 12.38),
    into: w(0, 3, 12.74),
    numbers: w(0, 4, 12.98),
    fif: w(1, 0, 13.84),
    four: w(1, 1, 14.66),
    three: w(1, 2, 14.92),
    fill: w(2, 0, 15.76),
    trillion: w(2, 2, 16.02),
    slots: w(2, 3, 16.42),
    random: w(2, 5, 16.78),
    call: w(3, 0, 17.44),
    weights: w(3, 2, 17.7),
    let: w(3, 4, 18.16),
    be: w(3, 6, 18.62),
    mult: w(4, 0, 19.54),
    em1: w(4, 1, 20.14),
    add: w(4, 2, 20.32),
    em2: w(4, 3, 20.44),
    up: w(4, 4, 20.58),
    every: w(5, 0, 21.04),
    neg: w(5, 1, 21.3),
    to: w(5, 2, 21.78),
    zero: w(5, 3, 21.92),
    out: w(6, 0, 22.72),
    pops: w(6, 1, 22.88),
    guess: w(6, 3, 23.26),
    next: w(6, 5, 23.6),
    lettersB: w(6, 6, 23.86),
    b: w(6, 7, 24.3),
    wrong: w(7, 0, 24.72),
    so: w(7, 1, 25.1),
    hero: w(7, 4, 25.72),
  });
}

/** every string a flap card can show (copy.ts) */
const FLAPS = V1.flaps.glyphs;
let flapSeqs: FlapSeq[] = [];
const GAP = 5.0;
const TOP = GAP * (LAYERS - 1);
const OUT = new THREE.Vector3(0, 3.9, Z0 + (NPANE - 1) * PG + 6.5);
/** the wrong guess's candidates (copy.ts) */
const CANDS = V1.guess.candidates;

function layerTimes() {
  return [Wt.mult, Wt.mult + 0.3, Wt.em1, Wt.add, Wt.em2, Wt.up, Wt.up + 0.2, Wt.every];
}

function standOf(t: number, i: number) {
  const t0 = [Wt.turn, Wt.the, Wt.letters][i];
  const up = easeOutBack(seg(t, t0, t0 + 0.32), 1.4);
  const down = easeInOutCubic(seg(t, Wt.fill - 0.25 + i * 0.05, Wt.fill + 0.2 + i * 0.05));
  return clamp01(up) + down;
}

function slamOf(t: number, i: number) {
  const t0 = [Wt.fif, Wt.four, Wt.three][i];
  const out = t < t0 ? 0 : spring(t, t0, 2.4, 0.45);
  const back = easeInOutCubic(seg(t, Wt.fill - 0.4, Wt.fill - 0.05));
  return out * (1 - back);
}

interface Cam {
  pos: THREE.Vector3;
  tgt: THREE.Vector3;
  fov: number;
  ap: number;
  focus?: number;
  roll?: number;
}

function camAt(t: number, portrait: boolean): Cam {
  const pk = portrait ? 1.3 : 1;
  const fovP = portrait ? 1.45 : 1;
  const tgtCards = new THREE.Vector3(0, 0.5, -0.45);
  // S1: drift low over the face-down field
  const s1 = (tt: number): Cam => {
    const u = easeInOutCubic(seg(tt, T0, Wt.turn + 0.2));
    const pos = new THREE.Vector3(-2.6, 1.05, 6.0).lerp(new THREE.Vector3(-1.4, 0.95, 4.4), u).multiplyScalar(portrait ? 1.7 : 1);
    return { pos, tgt: new THREE.Vector3(0.2, 0.15, -0.3), fov: 30 * fovP, ap: 0.06 };
  };
  // S2: orbit the three standing cards; push on every slam
  const s2 = (tt: number): Cam => {
    const u = smooth(seg(tt, Wt.turn, Wt.fill));
    const az = lerp(-0.42, 0.34, u);
    let r = lerp(4.7, 4.1, u) * (portrait ? 1.8 : 1);
    let push = 0;
    for (const k of [Wt.fif, Wt.four, Wt.three]) push += tt > k ? Math.exp(-(tt - k) * 5) * (1 - Math.exp(-(tt - k) * 40)) : 0;
    r -= push * 0.35;
    const pos = tgtCards.clone().add(new THREE.Vector3(Math.sin(az) * r, 0.62 + 0.1 * u, Math.cos(az) * r));
    let slam = 0;
    for (let i = 0; i < 3; i++) slam = Math.max(slam, slamOf(tt, i));
    return { pos, tgt: tgtCards.clone(), fov: 32 * fovP, ap: 0.045, focus: r - 0.55 * slam };
  };
  if (t < Wt.turn - S2_BLEND_LEAD) return s1(t);
  if (t < Wt.fill) {
    // the hand-over starts from S1's own pose (it used to start 3% in, with S2's lens: a 41 px jump on "turn")
    const a = s1(Math.min(t, Wt.turn + 0.2));
    const b = s2(t);
    const k = smooth(seg(t, Wt.turn - S2_BLEND_LEAD, Wt.turn + 0.8));
    return { pos: a.pos.lerp(b.pos, k), tgt: a.tgt.lerp(b.tgt, k), fov: lerp(a.fov, b.fov, k), ap: lerp(a.ap, b.ap, k), focus: lerp(a.pos.distanceTo(a.tgt), b.focus!, k) };
  }
  // S3: pull back fast; the field runs to the horizon
  const s3 = (tt: number): Cam => {
    const u = seg(tt, Wt.fill, Wt.call + 0.3);
    const e = 1 - Math.pow(1 - u, 2.2);
    // starts exactly where the S2 orbit ends (no pop on the cut to the pull-back)
    const d0 = 4.1 * (portrait ? 1.8 : 1);
    const d = d0 * Math.pow((72 * pk) / d0, e);
    const el = lerp(Math.atan2(0.72, d0), 0.5, smooth(e));
    const az = lerp(0.34, 0.62, e);
    const tgt = tgtCards.clone().lerp(new THREE.Vector3(0, 0, -4), smooth(e));
    const pos = tgt.clone().add(new THREE.Vector3(Math.sin(az) * Math.cos(el) * d, Math.sin(el) * d, Math.cos(az) * Math.cos(el) * d));
    return { pos, tgt, fov: lerp(32, 40, e) * fovP, ap: 0.045 * Math.pow(d / 3, 0.5) };
  };
  if (t < Wt.call) return s3(t);
  // S4-S6: the glass layers (a 3/4 view of the row of panes)
  const paneC = (L: number) => new THREE.Vector3(0, 3.6, Z0 + L * PG);
  const orbit = (tgt: THREE.Vector3, az: number, el: number, d: number) =>
    tgt.clone().add(new THREE.Vector3(Math.sin(az) * Math.cos(el) * d, Math.sin(el) * d, Math.cos(az) * Math.cos(el) * d));
  const lead = leadPane(t);
  const focusOn = (pos: THREE.Vector3, L: number) => pos.distanceTo(paneC(L).add(new THREE.Vector3(0, 0, 0.2)));
  const tOver = Wt.let + 0.1;
  const overview = (tt: number) => {
    // arc from the side (the panes stand apart) round to the front of the stack
    const u = easeInOutCubic(seg(tt, tOver, Wt.mult - 0.05));
    const tgt = new THREE.Vector3(0, 3.4, 12).lerp(new THREE.Vector3(-0.8, 3.6, 13), u);
    const d = lerp(31, 24, u) * pk;
    const pos = orbit(tgt, lerp(0.95, 0.52, u), lerp(0.36, 0.22, u), d);
    tgt.y -= OVER_AIM_DROP * u;
    if (portrait) tgt.y -= PORTRAIT_TILT * u;
    return { pos, tgt, fov: 40 * fovP, ap: 0.05, focus: pos.distanceTo(paneC(0)) };
  };
  if (t < tOver) {
    const a = s3(t);
    const o = overview(tOver);
    const k = easeInOutCubic(seg(t, Wt.call, tOver));
    return { pos: a.pos.clone().lerp(o.pos, k), tgt: a.tgt.clone().lerp(o.tgt, k), fov: lerp(a.fov, o.fov, k), ap: lerp(a.ap, o.ap, k), focus: lerp(a.pos.distanceTo(a.tgt), o.focus, k) };
  }
  if (t < Wt.mult - 0.05) return overview(t);
  // S5: truck alongside the cascade as it runs toward us; focus rides the leading pane
  const cascEnd = Wt.up + 0.3;
  const cascade = (tt: number) => {
    // a calm frame looking into the stack from the front; the light marches toward us and the focus racks with it
    const u = easeInOutCubic(seg(tt, Wt.mult - 0.05, cascEnd));
    const tgt = new THREE.Vector3(-0.8, 3.3, 13).lerp(new THREE.Vector3(-0.4, 3.5, 19.5), u);
    const d = lerp(24, 21.5, u) * pk;
    // orbit the overview's last pivot at first (OVER_AIM_DROP above the aim), so the cut-free hand-over has no jump
    const pos = orbit(tgt.clone().setY(tgt.y + OVER_AIM_DROP * (1 - u)), lerp(0.52, 0.47, u), 0.22, d);
    // portrait: tilt down a touch so the stack sits in the middle of the tall frame
    if (portrait) tgt.y -= PORTRAIT_TILT;
    return { pos, tgt, fov: 40 * fovP, ap: 0.06 };
  };
  if (t < cascEnd) {
    const c = cascade(t);
    return { ...c, focus: focusOn(c.pos, lead) };
  }
  // S6: face the last pane for the ReLU
  const relu = (tt: number) => {
    const c = cascade(cascEnd);
    // starts from rest where the cascade ends (it started 0.1 s early: a kink, and in 9:16 a 65 px drop)
    const u = smooth(seg(tt, cascEnd, Wt.zero - 0.05));
    const tgt = c.tgt.clone().lerp(paneC(NPANE - 1).add(new THREE.Vector3(0, 0.1, 0)), u);
    const d = lerp(21.5 * pk, 10.8 * (portrait ? 1.7 : 1), u) - 0.5 * seg(tt, Wt.zero, Wt.out);
    // orbit the cascade's own pivot at first (9:16: the tilt's aim offset eases out)
    const pivot = portrait ? tgt.clone().setY(tgt.y + PORTRAIT_TILT * (1 - u)) : tgt;
    const pos = orbit(pivot, lerp(0.47, 0.42, u), lerp(0.22, 0.08, u), d);
    return { pos, tgt, fov: 40 * fovP, ap: lerp(0.06, 0.05, u), focus: lerp(focusOn(pos, Math.round(leadPane(tt))), focusOn(pos, NPANE - 1), u) };
  };
  if (t < Wt.out) return relu(t);
  // S7: pull round to the output: the b pops in front of the stack
  const bPos = OUT.clone().add(new THREE.Vector3(-2.2 * pk, 0.6, 7.2 * pk));
  const bTgt = OUT.clone().add(new THREE.Vector3(0.1, 0.2, 0));
  if (t < Wt.wrong) {
    const r = relu(Wt.out);
    const u = easeInOutCubic(seg(t, Wt.out, Wt.b + 0.2));
    const pos = r.pos.clone().lerp(bPos, u);
    pos.y += Math.sin(u * Math.PI) * 1.2;
    const tgt = r.tgt.clone().lerp(bTgt, u);
    const drift = seg(t, Wt.b, Wt.wrong + 2);
    pos.z -= drift * 0.8;
    return { pos, tgt, fov: lerp(40, 38, u) * fovP, ap: lerp(0.05, 0.12, u), focus: lerp(r.focus!, pos.distanceTo(OUT), u) };
  }
  // S8: wrong. the gradient forms and sinks toward the field; the camera tilts down after it
  const u = easeInOutCubic(seg(t, Wt.hero, T1 + 0.15));
  const base = bPos.clone().add(new THREE.Vector3(0, 0, -0.8 * seg(t, Wt.b, Wt.wrong + 2)));
  const pos = base.clone().add(new THREE.Vector3(0.8, 1.2, -1.2).multiplyScalar(u));
  const nab = OUT.clone().add(new THREE.Vector3(0, 0.1 - NAB_SINK * u, 1.4));
  const tgt = bTgt.clone().lerp(nab.clone().add(new THREE.Vector3(0, -1.5, 0)), smooth(seg(t, Wt.hero + 0.1, T1)));
  return { pos, tgt, fov: 38 * fovP, ap: 0.1, focus: pos.distanceTo(nab) };
}

const NAB_SINK = 2.6;

/** hop timing: beams leave pane L at hop0[L] and arrive at pane L+1 at hop1[L] (one pane per word) */
function hops() {
  const s0 = [Wt.mult, Wt.em1, Wt.add, Wt.em2, Wt.up, Wt.out];
  const s1 = [Wt.mult + 0.38, Wt.em1 + 0.15, Wt.add + 0.1, Wt.em2 + 0.12, Wt.up + 0.24, Wt.pops];
  return { s0, s1 };
}
/** time each pane lights */
function litTimes() {
  const { s1 } = hops();
  return [Wt.mult - 0.04, s1[0], s1[1], s1[2], s1[3], s1[4]];
}
/** the leading lit pane, continuous (for the focus pull) */
function leadPane(t: number) {
  const lt = litTimes();
  if (t <= lt[0]) return 0;
  for (let L = 0; L < NPANE - 1; L++) if (t < lt[L + 1]) return L + smooth(clamp01((t - lt[L]) / (lt[L + 1] - lt[L]) * 1.2 - 0.2));
  return NPANE - 1;
}

const section: CinemaSection = {
  async setup(ctx) {
    words(ctx);
    [T0, T1] = ctx.clock.range('v1');
    atlas = await glyphAtlas();
    const display = await loadTTF(TTF_URL.display);
    const serif = await loadTTF(TTF_URL.serifBold);
    lat = new Lattice(atlas);
    panes = new Panes(atlas, OUT);
    const fa = flapAtlas(FLAPS);
    const body = cardBackMaterial();
    flapSeqs = [
      { seq: V1.flaps.sequences[0], t0: Wt.into, step: 0.05 },
      { seq: V1.flaps.sequences[1], t0: Wt.into + 0.1, step: 0.05 },
      { seq: V1.flaps.sequences[2], t0: Wt.into + 0.2, step: 0.05 },
    ];
    cards = [0, 1, 2].map((i) => {
      const c = new FlapCard(fa, body);
      c.pivot.position.x = i - 1;
      return c;
    });
    // extruded digits that slam out of the cards
    digitMat = typeMaterial({ hatch: 64 });
    digits = V1.slamDigits.map((s, i) => {
      const g = new THREE.Group();
      const r = extrudeText(display, s, { size: 0.72, depth: 0.26, bevel: 0.012, bevelSegments: 2, curveSegments: 8 });
      for (const gl of r.glyphs) {
        const m = new THREE.Mesh(gl.geo, digitMat);
        m.position.set(gl.x - r.width / 2, -0.26, 0);
        g.add(m);
      }
      g.position.set(i - 1, TILE_D / 2, -TILE_D / 2);
      return g;
    });
    // the b
    bMat = typeMaterial({ hatch: 7 });
    bMesh = new THREE.Group();
    {
      const r = extrudeText(serif, V1.guess.glyph, { size: 4.2, depth: 0.8, bevel: 0.05, bevelSegments: 3, curveSegments: 14 });
      for (const gl of r.glyphs) {
        const m = new THREE.Mesh(gl.geo, bMat);
        m.position.set(gl.x - r.width / 2, -1.4, 0);
        bMesh.add(m);
      }
    }
    bMesh.position.copy(OUT);
    // the gradient: an open downward triangle
    nablaMat = typeMaterial({ hatch: 10 });
    nabla = new THREE.Group();
    {
      const s = new THREE.Shape();
      const A = 1.6;
      s.moveTo(-A, A * 0.55);
      s.lineTo(A, A * 0.55);
      s.lineTo(0, -A * 1.15);
      s.closePath();
      const hole = new THREE.Path();
      const k = 0.62;
      hole.moveTo(-A * k, A * 0.55 * k + 0.08);
      hole.lineTo(0, -A * 1.15 * k + 0.12);
      hole.lineTo(A * k, A * 0.55 * k + 0.08);
      hole.closePath();
      s.holes.push(hole);
      const geo = new THREE.ExtrudeGeometry(s, { depth: 0.35, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.03, bevelSegments: 2 });
      geo.translate(0, 0, -0.17);
      nabla.add(new THREE.Mesh(geo, nablaMat));
    }
    nabla.position.copy(OUT).add(new THREE.Vector3(0, 0.1, 1.2));
    inst = new Instrument(CANDS, { width: 0.26, depth: 0.26, spacing: 0.62, maxH: 3.2 });
    // landscape: beside the b; portrait: a row under it
    inst.group.position.copy(OUT).add(ctx.cin.portrait ? new THREE.Vector3(-1.5, -3.3, 0.9) : new THREE.Vector3(2.4, -2.2, -0.6));
    dust = new Dust(ctx.cin.lensUniforms, 1600, new THREE.Vector3(40, 26, 40), new THREE.Color(1.0, 0.86, 0.66));
    dust.mat.uniforms.uScale.value = 0.3;
    dust.mat.uniforms.uAmt.value = 0.4;
    ctx.group.add(atmo.mesh, lat.mesh, panes.group, bMesh, nabla, inst.group, dust.points, ...cards.map((c) => c.pivot), ...digits);
  },

  prepare(ctx, t) {
    section.samples = t < Wt.fill ? SAMPLES_FIELD : t > Wt.call && t < Wt.mult ? SAMPLES_STACK : SAMPLES;
  },

  update(ctx, sub) {
    const t = sub.t;
    const cin = ctx.cin;
    const portrait = cin.portrait;
    cin.scene.background = new THREE.Color(0x020203);
    lamp.uTime.value = t;
    atmo.update(t);
    atmo.mat.uniforms.uTop.value.setRGB(0.004, 0.004, 0.005);
    atmo.mat.uniforms.uBottom.value.setRGB(0.001, 0.001, 0.0015);
    atmo.mat.uniforms.uGlowCol.value.setRGB(0.01, 0.014, 0.03);
    atmo.mat.uniforms.uMurk.value = 0.5;
    dust.update(t);

    // ---- the lamp, slowly swallowed by blue
    const warm = lampWarm(t, T0 + 0.12);
    const swallow = smooth(seg(t, Wt.call, Wt.every));
    lamp.uLampPos.value.set(-5.5, 7.5, 4.5);
    lamp.uLampDir.value.copy(new THREE.Vector3(0.2, 0, -0.6).sub(lamp.uLampPos.value).normalize());
    lamp.uLampCone.value.set(Math.cos(lerp(0.25, 0.6, smooth(seg(t, Wt.fill, Wt.call)))), Math.cos(lerp(0.72, 1.25, smooth(seg(t, Wt.fill, Wt.call)))));
    lamp.uLampRange.value = lerp(9, 30, smooth(seg(t, Wt.fill, Wt.call)));
    lamp.uLampCol.value.set(1.0, 0.8, 0.58).multiplyScalar(3.3 * warm * lerp(1, 0.3, swallow));
    lamp.uAmb.value.set(0.01, 0.014, 0.03).multiplyScalar(0.6 + 5 * swallow);
    lamp.uRimCol.value.set(0.24, 0.48, 1.0).multiplyScalar(0.15 + 0.6 * swallow);
    lamp.uFogCol.value.set(0.002, 0.0025, 0.004);
    lamp.uFogD.value = lerp(lerp(0.03, 0.02, smooth(seg(t, Wt.fill, Wt.trillion))), 0.02, swallow);
    // blue emitter: the output cell, then the b
    const popT = Wt.pops;
    const pop = t > popT ? Math.exp(-(t - popT) * 3) * 3 + 0.8 : 0;
    lamp.uGlowPos.value.copy(OUT);
    lamp.uGlowCol.value.set(0.24, 0.48, 1.0).multiplyScalar(pop * (1 - seg(t, Wt.wrong, Wt.wrong + 0.1)));
    lamp.uGlowRange.value = 4;

    // ---- lattice state
    const u = lat.u;
    u.uTimeL.value = t;
    // wrap the grid around the region the camera is looking at (from this sub-frame's pose: pure)
    {
      const cp = camAt(t, portrait);
      const fw = cp.tgt.clone().sub(cp.pos);
      fw.y = 0;
      if (fw.lengthSq() > 1e-6) fw.normalize();
      const reach = Math.min(70, 0.8 * Math.abs(cp.pos.y) + 10);
      u.uCam.value.set(cp.pos.x + fw.x * reach, cp.pos.z + fw.z * reach);
    }
    u.uHide.value = 1;
    const cam = camAt(t, portrait);
    const flipR = t < Wt.fill ? -10 : t < Wt.call + 1 ? 1.5 + 2.6 * cam.pos.distanceTo(cam.tgt) * smooth(seg(t, Wt.fill, Wt.fill + 0.35)) : 900;
    u.uFlip.value.set(0, 0, flipR, 3.5);
    const shocks: [number, number, number, number][] = [
      [0, 0, ctx.clock.T(ctx.clock.sec('v1').bar + 1), 0.12],
      [-1, 0, Wt.fif, 0.4],
      [0, 0, Wt.four, 0.4],
      [1, 0, Wt.three, 0.45],
    ];
    const recent = shocks.filter((s) => s[2] <= t + 0.001).slice(-3);
    while (recent.length < 3) recent.unshift([0, 0, -99, 0]);
    recent.forEach((s, i) => u.uShock.value[i].set(s[0], s[1] * PITCH_Z, s[2], s[3]));
    const rise = smooth(seg(t, Wt.call, Wt.call + 1.0));
    u.uRise.value = rise;
    u.uLayersOn.value = 0;
    u.uTileS.value = 0.62;
    u.uGap.value = GAP;
    u.uNight.value = smooth(seg(t, Wt.call - 0.2, Wt.call + 0.9));
    u.uFar.value = smooth(seg(t, Wt.fill + 0.1, Wt.trillion + 0.2));
    u.uGlowTop.value = 1;
    u.uHeight.value = clamp01(spring(t, Wt.weights, 1.6, 0.5)) * 0.35;
    u.uCasc.value.set(0, 0, 0, 0);
    u.uRelu.value.set(smooth(seg(t, Wt.neg, Wt.neg + 0.35)), lerp(-30, 30, seg(t, Wt.zero - 0.05, Wt.zero + 0.55)), 6, 0);
    u.uBlue.value = 0.55 * smooth(seg(t, Wt.fill + 0.2, Wt.random)) + 0.3 * smooth(seg(t, Wt.mult, Wt.every));
    u.uFlicker.value = 0.22 * (seg(t, Wt.fill + 0.2, Wt.trillion) * (1 - seg(t, Wt.random, Wt.call)));

    // ---- the glass layers
    {
      const { s0, s1 } = hops();
      const fold: number[] = [];
      const appear: number[] = [];
      const front: number[] = [];
      for (let L = 0; L < NPANE; L++) {
        const t0 = Wt.call + 0.02 + L * 0.085;
        fold.push(clamp01(easeOutBack(seg(t, t0, t0 + 0.5), 1.25)));
        appear.push(seg(t, t0 - 0.08, t0 + 0.22));
        // ReLU: the nearest pane first, then back through the stack
        const f0 = Wt.zero - 0.02 + (NPANE - 1 - L) * 0.07;
        front.push(lerp(-6.2, 6.2, easeInOutCubic(seg(t, f0, f0 + 0.5))));
      }
      panes.pose(t, {
        fold,
        appear,
        height: clamp01(spring(t, Wt.weights, 1.8, 0.5)),
        lit: litTimes(),
        hop0: s0,
        hop1: s1,
        cold: smooth(seg(t, Wt.every, Wt.every + 0.25)) * (1 + 0.5 * hit(t, Wt.neg, 0.25)),
        front,
        dim: 1 - 0.7 * smooth(seg(t, Wt.out - 0.35, Wt.out + 0.2)),
        beamGain: 1.3 * (1 - seg(t, Wt.wrong, Wt.wrong + 0.4)),
      });
      panes.group.visible = t > Wt.call - 0.2;
    }

    // ---- hero cards and digits
    cards.forEach((c, i) => {
      // the number physically leaves the card when it slams out, and returns as it settles
      const lift = seg(t, [Wt.fif, Wt.four, Wt.three][i] - 0.02, [Wt.fif, Wt.four, Wt.three][i] + 0.03) * (1 - seg(t, Wt.fill - 0.12, Wt.fill - 0.02));
      c.pose(t, standOf(t, i), flapSeqs[i], 0.25 * seg(t, Wt.fill, Wt.call), 1 - lift);
      const vis = t < Wt.call + 0.6;
      c.pivot.visible = vis;
      const s = 1 - 0.54 * rise;
      c.pivot.scale.setScalar(s);
    });
    digits.forEach((g, i) => {
      const k = slamOf(t, i);
      g.visible = k > 0.001;
      g.position.set(i - 1, TILE_D / 2, -TILE_D / 2 + 0.02 + k * 0.62);
      g.scale.setScalar(0.85 + 0.2 * k);
      g.rotation.y = (1 - k) * 0.4 * (i - 1);
    });
    const dm = digitMat.uniforms;
    dm.uKeyPos.value.set(-4, 5, 5, 12);
    dm.uKeyCol.value.set(1.0, 0.86, 0.68).multiplyScalar(1.0);
    dm.uSolid.value = 0.85;
    dm.uGlow.value = 0.0;

    // ---- output: pops, the instrument, the b
    const bShow = spring(t, Wt.b, 2.2, 0.5);
    bMesh.visible = t > Wt.b - 0.02;
    bMesh.scale.setScalar(Math.max(0.001, bShow));
    bMesh.rotation.y = (1 - bShow) * 0.9 - 0.18 + 0.04 * Math.sin(t * 0.8);
    const shakeW = hit(t, Wt.wrong, 0.25);
    bMesh.position.copy(OUT).add(shake(t * 4, 0.12 * shakeW, 11));
    const bm = bMat.uniforms;
    bm.uKeyPos.value.set(OUT.x - 6, OUT.y + 5, OUT.z + 7, 16);
    bm.uKeyCol.value.set(1.0, 0.9, 0.78).multiplyScalar(1.6);
    bm.uGlow.value = 1.0;
    bm.uEmissive.value = 0.8 * Math.exp(-Math.max(0, t - Wt.b) * 3) * (t > Wt.b ? 1 : 0);
    bm.uRed.value = smooth(seg(t, Wt.wrong, Wt.wrong + 0.15));
    bm.uCrack.value = easeOutExpo(seg(t, Wt.wrong, Wt.wrong + 0.9)) * 1.4;
    bm.uCrackO.value.set(0.4, 2.2, 0.3);
    bm.uReveal.value = 1;
    const riseI = (i: number) => clamp01(spring(t, Wt.guess + i * 0.05, 2.6, 0.45)) * (1 - seg(t, Wt.hero - 0.2, Wt.hero + 0.3));
    inst.pose(t, riseI, easeOutExpo(seg(t, Wt.b, Wt.b + 0.12)), 0, seg(t, Wt.guess, Wt.next) * (1 - seg(t, Wt.lettersB, Wt.b)));
    inst.group.visible = t > Wt.guess - 0.05;
    // the gradient, formed out of light
    const nv = seg(t, Wt.hero - 0.1, Wt.hero + 0.45);
    nabla.visible = nv > 0;
    const nm = nablaMat.uniforms;
    nm.uReveal.value = nv;
    nm.uRevealSpan.value.set(OUT.x - 1.6, OUT.x + 1.6, 0, 0);
    nm.uEmissive.value = 0.9 * (1 - smooth(seg(t, Wt.hero + 0.15, Wt.hero + 0.7))) + 0.06;
    nm.uKeyPos.value.set(OUT.x - 5, OUT.y + 4, OUT.z + 8, 14);
    nm.uKeyCol.value.set(0.8, 0.9, 1.1).multiplyScalar(1.6);
    nabla.position.copy(OUT).add(new THREE.Vector3(0, 0.1 - NAB_SINK * easeInOutCubic(seg(t, Wt.hero, T1 + 0.15)), 1.4));
    nabla.rotation.y = 0.25 * (1 - easeOutExpo(nv));

    // ---------------------------------------------------------------- camera
    const c0 = camAt(t, portrait);
    const pos = c0.pos.clone();
    let jolt = 0;
    for (const k of [Wt.fif, Wt.four, Wt.three]) jolt += hit(t, k, 0.18);
    jolt += hit(t, Wt.wrong, 0.3) * 1.5 + hit(t, Wt.pops, 0.2) * 0.5;
    pos.add(shake(t * 2.5, 0.006 + 0.03 * jolt, 5));
    cin.shot(pos, c0.tgt, { fov: c0.fov, aperture: c0.ap, focus: c0.focus ?? pos.distanceTo(c0.tgt) });
    debugCam(cin);

    // ---------------------------------------------------------------- grade
    const g = cin.grade;
    g.exposure = GRADE.exposure;
    g.bloom = GRADE.bloom + 0.1 * swallow;
    g.bloomRadius = GRADE.bloomRadius;
    g.halation = lerp(GRADE.halation, GRADE.halationBlue, swallow);
    g.vignette = GRADE.vignette;
    g.grain = GRADE.grain;
    g.lift = [...GRADE.lift];
    g.saturation = GRADE.saturation;
    g.contrast = GRADE.contrast;
    // in from black on the downbeat
    g.fade = 1 - seg(t, T0, T0 + 0.35);
    // wrong: a red flash
    const rf = hit(t, Wt.wrong, 0.12);
    g.flash = rf * GRADE.wrongFlash;
    g.flashColor = [...GRADE.wrongFlashColor];
    g.aberration = GRADE.aberration + 2.5 * rf;
  },

  samples: SAMPLES,

  /**
   * Read-along, placed per shot (switches happen as each new line arrives):
   *  cards        under the flip cards (their labels own the top)
   *  field/stack  high in the dark sky (the odometer and the pane grid own the bottom/middle)
   *  ReLU         low, icy blue like the negatives
   *  the b        16:9 low-left, clear of the instrument; 9:16 high, above the b
   *  Wrong        turns signal red on the word
   */
  lyrics(ctx, t) {
    const portrait = ctx.cin.portrait;
    const pulse = 0.7 * ctx.clock.audio.kickP(t, 0.2);
    const arrive = (w: number) => w - LYRIC_LEAD;
    if (t < arrive(Wt.fill)) return { place: portrait ? 0.8 : 0.875, theme: 'night', pulse, scale: 1.06 };
    if (t < arrive(Wt.every)) return { place: 'high', theme: t < arrive(Wt.mult) ? 'night' : 'blue', pulse, scale: 1.06 };
    if (t < arrive(Wt.out)) return { place: portrait ? 0.82 : 0.875, theme: 'blue', pulse, scale: 1.06 };
    const theme = t >= Wt.wrong ? 'red' : 'night';
    if (portrait) return { place: 0.19, theme, pulse, scale: 1.02 };
    return { place: 0.875, x: 0.35, theme, pulse, scale: 1.06, width: 0.56 };
  },

  hud(ctx, t) {
    const c = ctx.cin.hud;
    const cin = ctx.cin;
    const W = cin.W;
    const H = cin.H;
    const pad = cin.portrait ? 56 : 64;
    const a0 = seg(t, T0 + 0.3, T0 + 0.8);
    frameMarks(c, W, H, 0.55 * a0);
    c.save();
    c.globalAlpha = a0;
    mono(c, 11, 400);
    c.fillStyle = HUD.dim;
    c.fillText(SHARED.slate, pad, pad + 6);
    // the recipe: a checklist that ticks as the verse walks through it
    const steps: [string, number][] = V1.recipe.steps.map((name, i) => [name, Wt[RECIPE_AT[i]]]);
    const rx = W - pad - (cin.portrait ? 190 : 210);
    let ry = pad + 6;
    mono(c, 10, 400);
    c.fillStyle = HUD.faint;
    c.fillText(V1.recipe.header, rx, ry);
    ry += 20;
    steps.forEach(([name, ts], i) => {
      const next = steps[i + 1]?.[1] ?? 1e9;
      const active = t >= ts && t < next;
      const done = t >= next;
      const on = seg(t, ts - 0.1, ts + 0.1);
      const col = i === LOSS_STEP && active ? HUD.red : active ? HUD.blue : done ? HUD.dim : HUD.faint;
      c.fillStyle = col;
      mono(c, 11, active ? 500 : 400);
      c.fillText(V1.recipe.row(String(i + 1).padStart(2, '0'), name), rx + 18, ry);
      c.strokeStyle = col;
      c.lineWidth = 1;
      c.strokeRect(rx, ry - 9, 9, 9);
      if (done || active) {
        c.globalAlpha = a0 * (done ? 1 : on);
        c.fillRect(rx + 2, ry - 7, 5, 5);
        c.globalAlpha = a0;
      }
      ry += 18;
    });
    // S2: token -> id callouts on the cards
    const aCards = seg(t, Wt.numbers + 0.2, Wt.numbers + 0.5) * (1 - seg(t, Wt.fill - 0.3, Wt.fill));
    if (aCards > 0.01) {
      V1.cards.letters.forEach((ch, i) => {
        const p = cin.project(new THREE.Vector3(i - 1, TILE_D + 0.12, -TILE_D / 2));
        const ids = V1.cards.ids;
        c.globalAlpha = aCards;
        c.strokeStyle = HUD.bone;
        c.beginPath();
        c.moveTo(p.x, p.y - 6);
        c.lineTo(p.x, p.y - 40);
        c.stroke();
        mono(c, 12, 500);
        const label = V1.cards.token(ch);
        const tw = c.measureText(label).width + 12;
        c.fillStyle = HUD.bone;
        c.fillRect(p.x - tw / 2, p.y - 62, tw, 19);
        c.fillStyle = '#05070b';
        c.fillText(label, p.x - tw / 2 + 6, p.y - 48);
        mono(c, 11, 400);
        c.fillStyle = HUD.dim;
        c.textAlign = 'center';
        c.fillText(V1.cards.id(ids[i]), p.x, p.y - 72);
        c.textAlign = 'left';
      });
    }
    // S3: the parameter odometer
    const aOdo = seg(t, Wt.trillion - 0.1, Wt.trillion + 0.2) * (1 - seg(t, Wt.be, Wt.be + 0.4));
    if (aOdo > 0.01) {
      c.globalAlpha = aOdo;
      const target = V1.odometer.target;
      const p = easeOutExpo(seg(t, Wt.trillion, Wt.random + 0.35));
      const val = Math.floor(Math.pow(10, 12 * p)) * (p >= 1 ? 1 : 1);
      const s = (p >= 0.999 ? target : val).toLocaleString('en-US');
      const size = cin.portrait ? 44 : 56;
      c.font = `700 ${size}px "Martian Mono"`;
      c.textAlign = 'center';
      const y = H - pad - 40;
      // rolling digits: each glyph blurs vertically while it spins
      const tw = c.measureText(s).width;
      let x = W / 2 - tw / 2;
      for (let i = 0; i < s.length; i++) {
        const ch = s[i];
        const cw = c.measureText(ch).width;
        const spin = p < 1 && ch !== ',' ? 1 - (i / s.length) * 0.5 : 0;
        c.globalAlpha = aOdo * (spin > 0 ? 0.55 : 1);
        c.fillStyle = HUD.bone;
        c.textAlign = 'left';
        if (spin > 0) {
          for (let k = -2; k <= 2; k++) {
            c.globalAlpha = aOdo * (0.5 - Math.abs(k) * 0.12);
            c.fillText(ch, x, y + k * 5 * spin);
          }
        } else c.fillText(ch, x, y);
        x += cw;
      }
      c.globalAlpha = aOdo;
      mono(c, 12, 500);
      c.fillStyle = HUD.blue;
      c.textAlign = 'center';
      c.fillText(V1.odometer.units, W / 2, y + 30);
      c.textAlign = 'left';
    }
    // S4-S6: labels ride the top corner of each pane; a callout reads the sum on the newest lit pane
    const aL = seg(t, Wt.weights, Wt.weights + 0.4) * (1 - seg(t, Wt.every - 0.1, Wt.every + 0.25));
    if (aL > 0.01) {
      const lt = litTimes();
      const ops = V1.panes.ops;
      for (let L = 0; L < NPANE; L++) {
        const p = cin.project(panes.paneCorner(L));
        if (!p.visible || p.x < 20 || p.x > W - 20 || p.y < 20 || p.y > H - 20) continue;
        const fired = t >= lt[L];
        c.globalAlpha = aL * (fired ? 1 : 0.55);
        c.strokeStyle = fired ? HUD.blue : HUD.faint;
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(p.x, p.y);
        c.lineTo(p.x, p.y - 22);
        c.lineTo(p.x + 14, p.y - 22);
        c.stroke();
        mono(c, 10, fired ? 500 : 400);
        c.fillStyle = fired ? HUD.blue : HUD.dim;
        c.fillText(V1.panes.label(L + 1, fired ? ops[L] : V1.panes.idle), p.x + 18, p.y - 18.5);
      }
      // the sum callout on the newest lit pane's brightest cell
      let cur = -1;
      for (let L = 0; L < NPANE; L++) if (t >= lt[L]) cur = L;
      const aS = seg(t, Wt.mult, Wt.mult + 0.1) * (1 - seg(t, Wt.every + 0.3, Wt.every + 0.6));
      if (cur >= 0 && aS > 0.01) {
        const k = panes.hero[cur];
        if (k >= 0) {
          const pp = cin.project(panes.cellPos(k));
          const since = t - lt[cur];
          const r = 16 + 10 * Math.exp(-since * 8);
          const val = cur === 0 ? V1.panes.inputValue : V1.panes.sumValue((0.6 + 1.9 * Math.abs(panes.cells[k].w) + cur * 0.37).toFixed(2));
          callout(c, pp.x, pp.y, r, pp.x + (cin.portrait ? 60 : 120), pp.y - 90, cur === 0 ? V1.panes.inputLabel : V1.panes.sumLabel(cur + 1), val, aS);
        }
      }
    }
    // S6: ReLU inset
    const aR = seg(t, Wt.every, Wt.every + 0.3) * (1 - seg(t, Wt.out - 0.6, Wt.out - 0.4));
    if (aR > 0.01) {
      c.globalAlpha = aR;
      const bx = pad;
      const by = H - pad - 120;
      const bw = 150;
      const bh = 90;
      c.strokeStyle = HUD.faint;
      c.strokeRect(bx, by, bw, bh);
      c.beginPath();
      c.moveTo(bx, by + bh * 0.62);
      c.lineTo(bx + bw, by + bh * 0.62);
      c.moveTo(bx + bw / 2, by);
      c.lineTo(bx + bw / 2, by + bh);
      c.stroke();
      const z = smooth(seg(t, Wt.zero - 0.05, Wt.zero + 0.4));
      c.strokeStyle = HUD.blue;
      c.lineWidth = 1.5;
      c.beginPath();
      // the negative half folds up to zero
      c.moveTo(bx + 6, by + bh * 0.62 + (1 - z) * 30);
      c.lineTo(bx + bw / 2, by + bh * 0.62);
      c.lineTo(bx + bw - 6, by + 8);
      c.stroke();
      c.lineWidth = 1;
      mono(c, 11, 500);
      c.fillStyle = HUD.blue;
      c.fillText(V1.relu.formula, bx, by - 8);
      mono(c, 10, 400);
      c.fillStyle = HUD.dim;
      const killed = Math.floor(V1.relu.total * z);
      c.fillText(V1.relu.zeroed(killed.toLocaleString('en-US')), bx, by + bh + 18);
    }
    // S7: the instrument's labels
    const aI = seg(t, Wt.guess + 0.1, Wt.guess + 0.35) * (1 - seg(t, Wt.hero - 0.2, Wt.hero + 0.2));
    inst.hud(cin, aI, 0, V1.guess.header, t, (i) => seg(t, Wt.guess + 0.12 + i * 0.04, Wt.guess + 0.4 + i * 0.04), HUD.blue, t > Wt.wrong ? V1.guess.targetIndex : -1);
    // S8: LOSS
    const aW = seg(t, Wt.wrong, Wt.wrong + 0.06);
    if (aW > 0.01) {
      c.globalAlpha = aW * (1 - seg(t, T1 - 0.1, T1));
      const bp = cin.project(OUT.clone().add(new THREE.Vector3(-1.4, 2.6, 0)));
      const x = Math.max(pad, Math.min(W - 360, bp.x - 300));
      const y = Math.max(pad + 110, bp.y);
      c.font = `900 ${cin.portrait ? 64 : 84}px "Big Shoulders Display"`;
      c.fillStyle = HUD.red;
      const jitter = hit(t, Wt.wrong, 0.1) * 6;
      c.fillText(V1.loss.big, x + jitter, y);
      mono(c, 12, 500);
      c.fillText(V1.loss.detail, x, y + 28);
      mono(c, 11, 400);
      c.fillStyle = HUD.dim;
      c.fillText(V1.loss.formula, x, y + 48);
    }
    const aG = seg(t, Wt.hero, Wt.hero + 0.3);
    if (aG > 0.01) {
      const np = cin.project(nabla.position);
      c.globalAlpha = aG * (1 - seg(t, T1 - 0.1, T1));
      c.strokeStyle = HUD.blue;
      c.beginPath();
      c.arc(np.x, np.y, 70, 0, Math.PI * 2);
      c.stroke();
      c.beginPath();
      c.moveTo(np.x + 50, np.y + 50);
      c.lineTo(np.x + 110, np.y + 110);
      c.lineTo(np.x + 200, np.y + 110);
      c.stroke();
      mono(c, 12, 500);
      c.fillStyle = HUD.blue;
      c.fillRect(np.x + 112, np.y + 92, 118, 19);
      c.fillStyle = '#05070b';
      c.fillText(V1.loss.gradChip, np.x + 120, np.y + 106);
      mono(c, 11, 400);
      c.fillStyle = HUD.dim;
      c.fillText(V1.loss.gradNote, np.x + 112, np.y + 128);
    }
    c.restore();
  },
};
export default section;
