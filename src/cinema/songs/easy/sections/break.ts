import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { Atmosphere } from '../../../atmosphere.ts';
import { Dust } from '../../../dust.ts';
import { IceScene } from '../../../heroes/ice.ts';
import { HUD, frameMarks, mono } from '../../../hud.ts';
import { verdict } from '../../../kit/verdict.ts';
import { seg, smooth, easeInOutCubic, easeOutExpo, lerp, shake, hit, clamp01 } from '../../../kit/anim.ts';
import { findLine, wordT, wordEnd } from './v1-time.ts';
import { pf } from './v1-ice.ts';
import { BREAK, SHARED } from '../copy.ts';

/**
 * BREAKDOWN (173.70-181.48): the ice city. The verse-1 ice cube comes back
 * as a callback: floating in the void, lit from within, with a tiny engraved
 * town of ordinary life frozen inside it (houses, a school with a clock
 * tower, streetlights, a Ferris wheel that still turns). It melts across the
 * two whispered "Normality always ends" (an easy call, like the melt): one
 * even melt with no pause, the top coming down through the town (the wheel,
 * the spire, then the roofs come out of it), the sides receding, the edges
 * rounding. On "(It always ends)" the last thin film of ice breaks into
 * patches all over the town and is gone on "ends"; the town sits bare in its
 * puddle with every light still on: what comes next isn't written yet.
 *
 * Words on screen: copy.ts (BREAK). Edit map: ../EDIT.md.
 */

// ---------------------------------------------------------------- tuning (seconds)
/** fallbacks, used only if a word is missing from the timing (the aligned take's own values) */
const FB = { normality1: 173.82, ends1: 175.08, normality2: 177.9, always2: 178.68, ends2: 179.1, it3: 179.64, always3: 180.13, ends3: 181.16, ch3: 181.6 };
/** the section opens this long before the first "Normality"; ends this long before the final chorus's first word */
const OPEN_LEAD = 0.12;
const END_LEAD = 0.12;
/** the EASY CALL chip starts landing this long after the first "ends" */
const ENDS_CHIP_AFTER = 0.02;
/** how long before the second "Normality" the read-along's place moves to the top of frame: the first line has left, the second hasn't arrived */
const LYRIC_HIGH_LEAD = 0.9;
/**
 * The melt's pace (meltAt): frozen at the open, it eases in over MELT_IN s, then melts steadily, quickening to
 * MELT_QUICKEN times its early rate by the end, and is gone MELT_GONE_LEAD s before the last "ends". One curve with a
 * rate that only ever rises: no pause anywhere (the user's note of 2026-10-29: it used to stick halfway).
 */
const MELT_IN = 1.4;
const MELT_QUICKEN = 1.7;
const MELT_GONE_LEAD = 0.0;
/**
 * The ice's shape for a melt m (iceShape; unit-cube space: the town's ground is at GY, the plinth's edge at PLINTH):
 * the top comes down evenly from the cube's top to just under the ground (topEnd); the sides recede from 1.0 to just
 * inside the plinth's edge (sideEnd, reached at m = sideBy); the edges round to `round` (never more than the ice left
 * above the ground, so the last film stays flat to its edges); the top roughens from roughFrom to roughTo over the last
 * quarter, so the last film breaks into patches all over the town at once instead of shrinking to the middle.
 */
const SHAPE = { topEnd: -0.735, sideEnd: 0.865, sideBy: 0.6, round: 0.16, roughFrom: 0.006, roughTo: 0.03 };
const GY = -0.7;
const PLINTH = 0.9;
/** the grade */
const GRADE = { bloom: 0.42, bloomRadius: 0.72, halation: 0.18, vignette: 0.55, grain: 0.065, exposure: 1.05, lift: [0.001, 0.0015, 0.004] as [number, number, number], gain: [1.0, 0.98, 1.04] as [number, number, number] };

const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const S = 3; // ice half-size
const POS = V3(0, 0, 0);
const FLOOR = -S - 0.012;

interface Times {
  t0: number;
  w1: number;
  ends1: number;
  w2: number;
  always2: number;
  ends2: number;
  back: number;
  always3: number;
  ends3: number;
  end: number;
}
let T: Times;
let W: { atmo: Atmosphere; ice: IceScene; dust: Dust };

function times(ctx: SectionCtx): Times {
  const L1 = findLine(ctx, 'break', 'Normality always ends', 0);
  const L2 = findLine(ctx, 'break', 'Normality always ends', 1);
  const L3 = findLine(ctx, 'break', '(It always ends)', 0);
  const w1 = wordT(L1, 'normality', FB.normality1);
  const ch3 = ctx.clock.linesIn('ch3')[0];
  return {
    t0: w1 - OPEN_LEAD,
    w1,
    ends1: wordT(L1, 'ends', FB.ends1),
    w2: wordT(L2, 'normality', FB.normality2),
    always2: wordT(L2, 'always', FB.always2),
    ends2: wordT(L2, 'ends', FB.ends2),
    back: wordT(L3, 'it', FB.it3),
    always3: wordT(L3, 'always', FB.always3),
    ends3: wordT(L3, 'ends', FB.ends3),
    end: (ch3?.t0 ?? FB.ch3) - END_LEAD,
  };
}

/** how fast it melts at s seconds in (any units: meltAt normalises it) */
function meltRate(s: number, D: number) {
  return smooth(clamp01(s / MELT_IN)) * (1 + (MELT_QUICKEN - 1) * clamp01(s / D));
}
/** the rate integrated from the open to s seconds in (Simpson's rule on fixed steps: a pure function of time) */
function meltIntegral(s: number, D: number) {
  const n = 48;
  const h = s / n;
  let a = meltRate(0, D) + meltRate(s, D);
  for (let i = 1; i < n; i++) a += meltRate(i * h, D) * (i % 2 ? 4 : 2);
  return (a * h) / 3;
}
/** 0..1, how much of the ice has melted at t: one even, unbroken melt from the open to the last "ends" */
function meltAt(t: number) {
  const t1 = T.ends3 - MELT_GONE_LEAD;
  if (t <= T.t0) return 0;
  if (t >= t1) return 1;
  const D = t1 - T.t0;
  return clamp01(meltIntegral(t - T.t0, D) / meltIntegral(D, D));
}
/** the ice's shape at melt m, for heroes/ice.ts (CITY iceUnit): top height, side half-extent, edge radius, top roughness */
function iceShape(m: number) {
  const top = lerp(1, SHAPE.topEnd, m);
  const side = lerp(1, SHAPE.sideEnd, smooth(clamp01(m / SHAPE.sideBy)));
  const round = Math.min(lerp(0.035, SHAPE.round, smooth(clamp01(m / 0.8))), 0.9 * Math.max(top - GY, 0.004));
  const rough = lerp(SHAPE.roughFrom, SHAPE.roughTo, smooth(clamp01((m - 0.75) / 0.25)));
  return { top, side, round, rough };
}

/**
 * Meltwater drops (world spheres). Each runs down one of the ice's faces and drips into the puddle. Once the faces
 * stand on the plinth (inside its edge), a drop runs down to the plinth's top and soaks into the wet town, and every
 * other drop spills over the plinth's edge instead and runs down its side into the puddle.
 */
function drops(t: number, m: number) {
  const out: THREE.Vector4[] = [];
  if (m < 0.04 || m > 0.97) return out;
  const sh = iceShape(m);
  const top = sh.top * S;
  const hx = sh.side * S;
  const edge = PLINTH * S;
  const ground = GY * S;
  for (let i = 0; i < 22; i++) {
    const h = (k: number) => {
      const x = Math.sin((i + 1) * 12.9898 + k * 78.233) * 43758.5453;
      return x - Math.floor(x);
    };
    const per = 1.1 + 1.3 * h(1);
    const ph = (t / per + h(2)) % 1;
    // which way this drop runs is settled when it's born (from the ice's shape then), so none jumps paths mid-run
    const onPlinth = iceShape(meltAt(t - ph * per)).side * S < edge - 0.02;
    const face = Math.floor(h(3) * 4);
    const along = (h(4) - 0.5) * 1.6 * Math.min(hx, edge);
    // a new drop swells out of the ice instead of popping on; the drops come in as the melt starts and go as it ends
    let r = (0.05 + 0.06 * h(5)) * smooth(ph / 0.06) * smooth((m - 0.04) / 0.05) * smooth((0.97 - m) / 0.06);
    // a drop on the ice shrinks away as the ice gets too thin to carry it
    if (onPlinth && i % 2 === 0) r *= smooth((top - ground - 0.12) / 0.25);
    const run = ph < 0.8;
    let y: number;
    let off: number;
    if (!onPlinth) {
      // runs down a face, then drops off the bottom edge into the puddle
      y = run ? lerp(top - 0.1, FLOOR + 0.25, Math.pow(ph / 0.8, 1.6)) : lerp(FLOOR + 0.25, FLOOR - 0.2, (ph - 0.8) / 0.2);
      off = hx + 0.06 + (run ? 0 : (ph - 0.8) * 1.5);
    } else if (i % 2 === 0) {
      // runs down the ice to the plinth's top and soaks into the wet town
      y = lerp(Math.max(top - 0.1, ground + r), ground + r * 0.6, Math.pow(Math.min(ph / 0.8, 1), 1.6));
      off = hx + 0.06;
      r *= run ? 1 : 1 - (ph - 0.8) / 0.2;
    } else {
      // spills over the plinth's edge and runs down its side into the puddle
      y = run ? lerp(ground - 0.02, FLOOR + 0.25, Math.pow(ph / 0.8, 1.6)) : lerp(FLOOR + 0.25, FLOOR - 0.2, (ph - 0.8) / 0.2);
      off = edge + 0.06 + (run ? 0 : (ph - 0.8) * 1.5);
    }
    if (r <= 0.001) continue;
    const p = face === 0 ? V3(off, y, along) : face === 1 ? V3(-off, y, along) : face === 2 ? V3(along, y, off) : V3(along, y, -off);
    out.push(new THREE.Vector4(p.x + POS.x, p.y + POS.y, p.z + POS.z, r));
  }
  return out;
}

const section: CinemaSection = {
  samples: 10,
  setup(ctx) {
    T = times(ctx);
    const atmo = new Atmosphere();
    const ice = new IceScene({ city: true });
    const dust = new Dust(ctx.cin.lensUniforms, 700, V3(30, 16, 30), new THREE.Color(0.5, 0.7, 1.0));
    ctx.group.add(atmo.mesh, ice.mesh, dust.points);
    W = { atmo, ice, dust };
  },

  update(ctx, sub) {
    const t = sub.t;
    const cin = ctx.cin;
    const P = cin.portrait;
    cin.scene.background = new THREE.Color(0x020306);
    W.atmo.update(t);
    W.dust.update(t);
    const m = meltAt(t);
    const sh = iceShape(m);
    const flick = t > T.always2 - 0.2 && t < T.ends2 + 0.5 ? (Math.sin(t * 61) > 0.2 ? 1 : 0) * (Math.sin(t * 23 + 1) > -0.3 ? 1 : 0) : 0;
    W.ice.update({
      t,
      pos: POS,
      quat: new THREE.Quaternion(),
      size: S,
      melt: m,
      // (gone when m reaches 1: by then the last film is under the town's ground, inside the plinth, so nothing pops)
      ice: m < 0.999,
      cityIce: new THREE.Vector4(sh.top, sh.side, sh.round, sh.rough),
      frost: 0.2 * (1 - smooth(seg(m, 0.0, 0.3))),
      core: 0.035,
      innerGlow: 1.0,
      glass: false,
      water: false,
      table: false,
      steam: 0,
      drops: drops(t, m),
      bubbles: [],
      keyDir: V3(-0.45, 0.8, 0.4).normalize(),
      keyCol: new THREE.Color(3.2, 3.1, 3.0),
      rimDir: V3(0.55, 0.3, -0.78).normalize(),
      rimCol: new THREE.Color(0.9, 1.6, 3.2),
      fillCol: new THREE.Color(0.22, 0.22, 0.24),
      backCol: new THREE.Color(0.5, 0.7, 1.2),
      backY: 0.15,
      direct: 0,
      env: 1,
      cityGlow: 1,
      flicker: flick,
      wheel: t * 0.22,
      puddleR: S * (0.95 + 1.5 * smooth(m)),
      floorY: FLOOR,
    });
    // ---- camera: a slow orbit that closes in and comes down to the town's eye level
    const u = seg(t, T.t0, T.end);
    const e = easeInOutCubic(u);
    const yaw = lerp(0.35, -0.4, e) + 0.12 * smooth(seg(t, T.back, T.end));
    const R = lerp(P ? 25 : 23, P ? 15 : 12.5, e) - 1.5 * smooth(seg(t, T.ends3 - 0.3, T.end));
    const ht = lerp(3.4, -0.6, smooth(seg(t, T.w2 - 0.5, T.end)));
    const cam = V3(Math.sin(yaw) * R, ht, Math.cos(yaw) * R).add(POS);
    const tgt = V3(0, lerp(-0.4, -1.4, e), 0).add(POS);
    cam.add(shake(t, 0.02, 41));
    const focus = cam.distanceTo(V3(0, -1.6, 0.6).add(POS));
    cin.shot(cam, tgt, { fov: pf(P, lerp(30, 34, e), 1.5), focus, aperture: lerp(0.08, 0.16, e), roll: 0.02 * Math.sin(t * 0.4) });
    W.dust.points.position.copy(cam).addScaledVector(tgt.clone().sub(cam).normalize(), 9);
    W.dust.mat.uniforms.uScale.value = 0.35;
    W.dust.mat.uniforms.uAmt.value = 0.25;
    const G = cin.grade;
    G.bloom = GRADE.bloom;
    G.bloomRadius = GRADE.bloomRadius;
    G.halation = GRADE.halation;
    G.vignette = GRADE.vignette;
    G.grain = GRADE.grain;
    G.exposure = GRADE.exposure;
    G.lift = GRADE.lift;
    G.gain = GRADE.gain;
  },

  hud(ctx, t) {
    const cin = ctx.cin;
    const c = cin.hud;
    const P = cin.portrait;
    frameMarks(c, cin.W, cin.H, 0.5);
    const mx = 64;
    const m = meltAt(t);
    // NORMALITY: a gauge that drains with the ice
    const a = seg(t, T.t0 + 0.2, T.t0 + 0.6);
    const y = P ? 140 : 80;
    const bw = P ? 300 : 340;
    c.save();
    c.globalAlpha = a;
    mono(c, 12, 500);
    c.fillStyle = HUD.dim;
    c.fillText(BREAK.normality.label, mx, y);
    const pct = Math.round((1 - m) * 100);
    c.fillStyle = HUD.bone;
    c.textAlign = 'right';
    c.fillText(BREAK.normality.pct(String(pct).padStart(3, ' ')), mx + bw, y);
    c.textAlign = 'left';
    c.fillStyle = 'rgba(236,230,216,0.12)';
    c.fillRect(mx, y + 10, bw, 4);
    c.fillStyle = HUD.blue;
    c.fillRect(mx, y + 10, bw * (1 - m), 4);
    c.restore();
    // (no labels on the town: everyone knows a school, a streetlight and a Ferris wheel; the user's note, 2026-10-29)
    // the calls: that it ends is easy; what comes next is not
    const vx = P ? cin.W / 2 : cin.W - 74;
    const al = P ? 'center' : 'right';
    verdict(cin, vx, P ? cin.H * 0.2 : 120, 'easy', t, T.ends1 + ENDS_CHIP_AFTER, { label: SHARED.chip.easy, sub: BREAK.endsChip, align: al, scale: P ? 1.25 : 1.15, out: T.w2 - 0.3 });
    verdict(cin, vx, P ? cin.H * 0.2 : 120, 'hard', t, T.always3, { label: SHARED.chip.hard, sub: BREAK.nextChip, align: al, scale: P ? 1.25 : 1.15 });
  },

  lyrics(ctx, t): LyricLook {
    // the second "Normality always ends" and the last whisper sit at the top of frame, clear of the final chorus pickup
    // arriving low. The move happens in the empty gap between the first line and the second (LYRIC_HIGH_LEAD before it):
    // from the whisper's own pre-roll it jumped in one frame, the sung line and all, on "ends" (mv8-01, 2026-11-06)
    if (T && t >= T.w2 - LYRIC_HIGH_LEAD) return { theme: 'red', font: 'mono', place: ctx.cin.portrait ? 0.3 : 'high', scale: 1.05 };
    return { theme: 'red', font: 'mono', place: ctx.cin.portrait ? 0.84 : 0.88, scale: 1.05 };
  },
};
export default section;
