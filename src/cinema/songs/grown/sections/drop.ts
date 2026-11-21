import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import type { SubFrame } from '../../../cinema.ts';
import { Atmosphere } from '../../../atmosphere.ts';
import { CrackingShoggoth } from './bridge-shog.ts';
import { blockFont, blockMaterial, type BlockFont, type BlockMaterial } from '../../../heroes/blocktype.ts';
import { clamp01, easeInOutCubic, easeOutExpo, hash, lerp, noise1, seg, smooth, spring } from '../../../kit/anim.ts';
import { HUD, frameMarks, mono } from '../../../hud.ts';
import { TypeTunnel, Streaks, glowDisc, type TunnelRowSpec } from './drop-tunnel.ts';
import { Tower } from './drop-tower.ts';
import { DROP } from '../copy.ts';

/** drop3: a chant line that repeats the one before word for word replaces it in place (no stacked second row) */
const TOWER_REPEAT_IN_PLACE = true;

/**
 * DROPS: type architecture at speed (docs/storyboard-03.md).
 *  drop1 / drop2: a corridor of giant extruded letters rushing past; each sung
 *    chop ("Grown, not crafted") slams to camera as massive letter blocks that
 *    lock into a lockup, then the camera punches through it. The creature is
 *    glimpsed through the slits between rows. drop1 ends with the walls blown
 *    open on the creature; drop2 ends with the whole corridor funnelling into
 *    a single point (the period the bridge begins on).
 *  drop3: the climax tower (drop-tower.ts).
 *
 * Lyrics: drop1 "Grown, not crafted" ×3 (71.10, 72.98, 74.86; the fourth is
 * undetected and skipped); drop2 ×3 (142.20, 144.07, 145.92). The lockups are
 * built from the sung words; the corridor walls read copy.ts DROP.
 * Edit map: ../EDIT.md.
 */

// ---------------------------------------------------------------- timing & tuning
/** base travel speed down the corridor (units per second) */
const TUNNEL_SPEED = 7;
/** extra travel added (eased in) on every beat */
const BEAT_SURGE = 7.5;
/** the snare's light sweep down the corridor: a snare this soon (seconds) after the last sweep's snare launches no new
 *  sweep. Each sweep lights the near walls and ceiling as it passes the lens, and drop1's snare fill (72.29, 72.54,
 *  72.77) flashed the 9:16 frame's top right 3.5 times a second (No. 03 r3); the on-beat sweeps are unchanged */
const SWEEP_MIN_GAP = 0.3;
/** a lockup punches through (the camera flies through it) this long after its sung line ends */
const PUNCH_AFTER = 0.32;
/** song tempo for the beat pulses (beats per minute) */
const BPM = 128.27;
/** a chop lockup: one entry per sung word (scale, block-material mode, x/y in the lockup) */
const CHOP_LAYOUT = [
  { size: 2.3, mode: 2, y: 1.35, x: 0 },
  // NOT: a lit face like its neighbours (it was mode 3, a dark hollow outline, the least visible word of the title)
  { size: 0.85, mode: 0, y: -0.35, x: -1.9 },
  { size: 1.25, mode: 0, y: -1.45, x: 0.55 },
];
/** the walls part to glimpse the creature: [bar into the drop, beat, side (-1 left, 1 right)] */
const BREACHES: Record<'drop1' | 'drop2', [number, number, -1 | 1][]> = {
  drop1: [
    [0, 2.5, 1],
    [1, 1.5, -1],
    [4, 2.2, 1],
  ],
  drop2: [
    [0, 2.5, -1],
    [1, 1.5, 1],
  ],
};
/** the tunnel grade; kick, snare and chop flashes ride on it in updateTunnel */
const GRADE = {
  exposure: 1.05,
  bloom: 0.42,
  halation: 0.18,
  aberration: 0.9,
  vignette: 0.45,
  flashColor: [0.92, 0.9, 0.86] as [number, number, number],
  grain: 0.07,
  contrast: 1.1,
  saturation: 0.85,
};

let fontP: Promise<BlockFont> | null = null;
let chopFontP: Promise<BlockFont> | null = null;
const getFont = () => (fontP ??= blockFont({ depth: 0.62, bevel: 0.03, curveSegments: 4, bevelSegments: 1 }));
const getChopFont = () => (chopFontP ??= blockFont({ depth: 0.55, bevel: 0.035, curveSegments: 8, bevelSegments: 2 }));

interface Letter {
  mesh: THREE.Mesh;
  mat: BlockMaterial;
  home: THREE.Vector3;
  w: number;
}
interface ChopWord {
  t0: number;
  t1: number;
  letters: Letter[];
  group: THREE.Group;
}
interface Chop {
  t0: number;
  t1: number;
  words: ChopWord[];
  group: THREE.Group;
  /** when the camera punches through */
  tOut: number;
}

interface TunnelState {
  kind: 'tunnel';
  atmo: Atmosphere;
  tunnel: TypeTunnel;
  streaks: Streaks;
  glow: THREE.Mesh;
  shog: CrackingShoggoth;
  breaches: { t: number; side: -1 | 1 }[];
  chops: Chop[];
  beats: number[];
  t0: number;
  t1: number;
  v: number;
}
interface TowerState {
  kind: 'tower';
  tower: Tower;
}
const states = new Map<string, TunnelState | TowerState>();

/** the corridor rows: L/R walls, F floor, C ceiling (phrases in copy.ts DROP.tunnelRows) */
const ROWS: TunnelRowSpec[] = [
  { surface: 'L', slot: 0, phrase: DROP.tunnelRows.L0, mode: 1 },
  { surface: 'L', slot: 1, phrase: DROP.tunnelRows.L1, mode: 2, emit: -0.55 },
  { surface: 'L', slot: 2, phrase: DROP.tunnelRows.L2, mode: 1 },
  { surface: 'R', slot: 0, phrase: DROP.tunnelRows.R0, mode: 1 },
  { surface: 'R', slot: 1, phrase: DROP.tunnelRows.R1, mode: 1 },
  { surface: 'R', slot: 2, phrase: DROP.tunnelRows.R2, mode: 3 },
  { surface: 'F', slot: 0, phrase: DROP.tunnelRows.F0, mode: 1 },
  { surface: 'F', slot: 1, phrase: DROP.tunnelRows.F1, mode: 3 },
  { surface: 'C', slot: 0, phrase: DROP.tunnelRows.C0, mode: 3 },
];

async function buildChopWord(font: BlockFont, text: string, size: number, mode: number, parent: THREE.Group): Promise<Letter[]> {
  const { xs, width } = font.layout(text, 0.05);
  const letters: Letter[] = [];
  [...text].forEach((ch, i) => {
    if (ch === ' ') return;
    const mat = blockMaterial({ mode, lineFreq: 26, fogDensity: 0.01, rimAmt: 1.1 });
    const mesh = new THREE.Mesh(font.glyph(ch), mat);
    mesh.frustumCulled = false;
    const home = new THREE.Vector3((xs[i] - width / 2) * size, -0.5 * size, 0);
    mesh.scale.setScalar(size);
    parent.add(mesh);
    letters.push({ mesh, mat, home, w: font.adv(ch) * size });
  });
  return letters;
}

async function setupTunnel(ctx: SectionCtx): Promise<TunnelState> {
  const font = await getFont();
  const chopFont = await getChopFont();
  const g = ctx.group;
  const atmo = new Atmosphere();
  atmo.mat.uniforms.uGlowCol.value.setRGB(0.004, 0.007, 0.016);
  atmo.mat.uniforms.uTop.value.setRGB(0.002, 0.003, 0.005);
  atmo.mat.uniforms.uBottom.value.setRGB(0.0005, 0.0007, 0.001);
  atmo.mat.uniforms.uMurk.value = 0.4;
  g.add(atmo.mesh);
  const tunnel = new TypeTunnel(font, ROWS, { L: 3, R: 3, F: 2, C: 1 });
  g.add(tunnel.group);
  const streaks = new Streaks(ctx.cin.lensUniforms);
  g.add(streaks.points);
  const glow = glowDisc(new THREE.Color(0.55, 0.7, 1.3), 60);
  g.add(glow);
  const shog = new CrackingShoggoth();
  g.add(shog.mesh);
  // chops: one lockup per sung line
  const lines = ctx.clock.linesIn(ctx.id).filter((l) => l.detected !== false);
  const chops: Chop[] = [];
  for (const l of lines) {
    const group = new THREE.Group();
    g.add(group);
    const words: ChopWord[] = [];
    const spec = CHOP_LAYOUT;
    for (let i = 0; i < l.words.length && i < 3; i++) {
      const w = l.words[i];
      const text = w.text.replace(/[^A-Za-z']/g, '').toUpperCase();
      const wg = new THREE.Group();
      group.add(wg);
      const s = spec[i];
      const letters = await buildChopWord(chopFont, text, s.size, s.mode, wg);
      wg.position.set(s.x, s.y, 0);
      words.push({ t0: w.t0, t1: w.t1, letters, group: wg });
    }
    const bar = ctx.clock.T(Math.floor(ctx.clock.rel(ctx.id) + 0) + ctx.clock.sec(ctx.id).bar);
    void bar;
    chops.push({ t0: l.t0, t1: l.t1, words, group, tOut: l.t1 + PUNCH_AFTER });
  }
  // drop2 ends by funnelling into a point: its last lockup never punches through
  if (ctx.id === 'drop2' && chops.length) chops[chops.length - 1].tOut = 1e9;
  // glimpses: the walls part on off-beats between the chops
  const T = (b: number, beat: number) => ctx.clock.T(ctx.clock.sec(ctx.id).bar + b, beat);
  const breaches: { t: number; side: -1 | 1 }[] = (ctx.id === 'drop1' ? BREACHES.drop1 : BREACHES.drop2).map(([b, beat, side]) => ({ t: T(b, beat), side }));
  const [t0, t1] = ctx.clock.range(ctx.id);
  const beats: number[] = [];
  const sec = ctx.clock.sec(ctx.id);
  for (let b = 0; b <= sec.bars * 4 + 4; b++) beats.push(ctx.clock.T(sec.bar, b));
  return { kind: 'tunnel', atmo, tunnel, streaks, glow, shog, chops, beats, t0, t1, v: TUNNEL_SPEED, breaches };
}

/** pure travel integral: base speed plus a decaying surge on every beat */
function travelAt(S: TunnelState, t: number, surge: number, tau = 0.13) {
  const dt = t - S.t0;
  let x = S.v * dt;
  for (const b of S.beats) {
    if (b > t) break;
    if (b < S.t0 - 0.01) continue;
    x += surge * (1 - Math.exp(-(t - b) / tau));
  }
  return x;
}

/** the snares that launch a light sweep: each at least SWEEP_MIN_GAP after the last one kept */
const sweepCache = new WeakMap<number[], number[]>();
function sweepSnares(snares: number[]): number[] {
  let out = sweepCache.get(snares);
  if (!out) {
    out = [];
    for (const s of snares) if (!out.length || s - out[out.length - 1] >= SWEEP_MIN_GAP) out.push(s);
    sweepCache.set(snares, out);
  }
  return out;
}

function beatPulse(ctx: SectionCtx, t: number, tau = 0.14) {
  const b = ctx.clock.beat;
  void t;
  const f = b - Math.floor(b);
  const spb = 60 / BPM;
  return Math.exp(-(f * spb) / tau);
}

function updateTunnel(ctx: SectionCtx, S: TunnelState, sub: SubFrame) {
  const { cin, clock } = ctx;
  const t = sub.t;
  const id = ctx.id;
  const portrait = cin.portrait;
  const sb = clock.rel(id); // bars since drop start
  const bars = clock.sec(id).bars;
  const kick = beatPulse(ctx, t, 0.12);
  const snare = clock.audio.snareP(t, 0.09);
  const isD2 = id === 'drop2';
  // ---- the story beats of this drop
  const endBar = bars - 1; // final bar: drop1 opens on the creature, drop2 collapses to a point
  const fin = clamp01(sb - endBar);
  const entry = easeOutExpo(clamp01((t - S.t0) / 0.5));
  let open = 0;
  let collapse = 0;
  const lastChop = S.chops[S.chops.length - 1];
  void lastChop;
  if (!isD2) open = smooth(seg(sb, endBar - 0.4, endBar + 0.35));
  else collapse = smooth(seg(t, (lastChop?.t1 ?? S.t1 - 1) - 0.1, S.t1 - 0.12));
  // glimpses outside: one wall parts
  let breachL = 0;
  let breachR = 0;
  let bSide = 0;
  let bAmt = 0;
  for (const b of S.breaches) {
    const e = smooth(seg(t, b.t - 0.08, b.t + 0.08)) * (1 - smooth(seg(t, b.t + 0.45, b.t + 0.8)));
    if (e > bAmt) {
      bAmt = e;
      bSide = b.side;
    }
    if (b.side < 0) breachL = Math.max(breachL, e);
    else breachR = Math.max(breachR, e);
  }
  // speed: slams in fast, decelerates at the end
  const speedMul = 1 - 0.85 * smooth(fin);
  const travel = travelAt(S, t, BEAT_SURGE);
  const W = portrait ? 3.6 : 6.6;
  const H = portrait ? 6.4 : 3.9;
  // ---- chops
  let roll = 0;
  let punch = 0;
  let shakeAmt = 0.012 + 0.05 * kick;
  let flash = 0;
  for (const c of S.chops) {
    const active = t > c.t0 - 0.4 && t < c.tOut + 0.6;
    c.group.visible = active;
    // camera rolls a step on every chop word
    c.words.forEach((w, i) => {
      const dir = (i % 2 ? -1 : 1) * (hash(c.t0 + i) > 0.5 ? 1 : -1);
      roll += dir * 0.11 * (spring(t, w.t0, 2.2, 0.45) - spring(t, c.tOut + 0.1, 1.5, 0.6));
      flash += 0.35 * Math.exp(-Math.max(0, t - w.t0) / 0.06) * (t >= w.t0 ? 1 : 0);
      shakeAmt += 0.09 * Math.exp(-Math.max(0, t - w.t0) / 0.1) * (t >= w.t0 ? 1 : 0);
    });
    if (!active) continue;
    // lockup sits ahead of the camera; punches through at tOut
    const pt = clamp01((t - c.tOut) / 0.45);
    punch = Math.max(punch, pt);
    const zc = lerp(-7.2 + 12 * pt * pt, -60, collapse);
    c.group.position.set(0, (portrait ? 0.4 : 0.15) * (1 - collapse), zc);
    const lockScale = (portrait ? 0.62 : 1) * (1 - 0.97 * collapse);
    c.group.scale.setScalar(lockScale);
    c.words.forEach((w, wi) => {
      w.letters.forEach((L, li) => {
        const la = w.t0 + li * 0.024;
        const u = clamp01((t - (la - 0.16)) / 0.16);
        // hurled from the depth of the tunnel, accelerating into place
        const approach = 1 - u * u;
        const sp = spring(t, la, 3.2, 0.42);
        const over = t >= la ? 1 + 0.18 * (1 - sp) * -1 : 1;
        const z = -75 * approach;
        const spinY = approach * (hash(li + wi * 7) - 0.5) * 2.2;
        L.mesh.visible = u > 0;
        // punch-through: letters split around the camera
        const side = L.home.x >= 0 ? 1 : -1;
        const ex = pt * pt * side * (2 + 3 * hash(li * 3.1 + wi));
        const ey = pt * pt * (L.home.y + 0.5) * 2.5;
        L.mesh.position.set(L.home.x + ex, L.home.y + ey, z + (over - 1) * 3);
        L.mesh.rotation.set(0, spinY + pt * side * 0.9, pt * side * 0.3);
        const hot = Math.exp(-Math.max(0, t - la) / 0.18) * (t >= la ? 1 : 0);
        L.mat.uniforms.uHot.value = hot * 1.4;
        L.mat.uniforms.uEmit.value = wi === 0 ? 0.25 + 0.3 * kick : 0.0;
        L.mat.uniforms.uGlowEdge.value = wi === 1 ? 0.8 : 0;
        L.mat.uniforms.uOpacity.value = 1;
      });
    });
  }
  // ---- tunnel light: varies per bar
  // colour temperature swaps bone <-> Cherenkov on each bar line (drop2 leans blue)
  const barIdx = Math.floor(sb + 0.02);
  const blueBar = (barIdx + (isD2 ? 1 : 0)) % 2 === 1;
  const swap = smooth(clamp01((sb - barIdx) / 0.06));
  const prevBlue = (barIdx - 1 + (isD2 ? 1 : 0)) % 2 === 1;
  const blueK = lerp(prevBlue ? 1 : 0, blueBar ? 1 : 0, swap);
  const bone = new THREE.Color(1.0, 0.93, 0.84);
  const cher = new THREE.Color(0.32, 0.58, 1.35);
  const lightCol = bone.clone().lerp(cher, blueK);
  // a sweep of light down the corridor on every snare
  const snAge = clock.audio.since(sweepSnares(clock.audio.snare), t);
  const waveZ = 12 - snAge * 260;
  const waveAmt = snAge < 0.7 ? Math.exp(-snAge / 0.35) * 2.2 : 0;
  // one or two rows flare emissive on each kick
  const kIdx = Math.floor(clock.beat + 0.02);
  const kickAge = (clock.beat - kIdx) * (60 / BPM);
  const flick = 0.05 + 0.12 * snare + (isD2 ? 0.05 : 0);
  S.tunnel.update(
    { travel, W: W * (1 + 0.6 * (1 - entry)), H: H * (1 + 0.6 * (1 - entry)), open, collapse, collapseZ: -60, size: 2.3, t, breachL, breachR },
    (r, m) => {
      const lit = hash(kIdx * 7.13 + r.seed * 3.1) > 0.84;
      const flare = lit ? Math.exp(-kickAge / 0.16) : 0;
      m.uniforms.uFlick.value = flick * (r.seed % 3 === 0 ? 1.4 : 0.7);
      m.uniforms.uSeed.value = r.seed * 7.31 + Math.floor(t * 12) * 0.137;
      m.uniforms.uFlickCol.value.copy(lightCol).multiplyScalar(2.0);
      m.uniforms.uWaveZ.value = waveZ;
      m.uniforms.uWaveAmt.value = waveAmt * (1 - collapse);
      m.uniforms.uWaveW.value = 6;
      m.uniforms.uPtPos.value.set(0, 1.0, -16);
      const pl = (0.4 + 0.6 * kick + 0.35 * snare) * (1 - 0.8 * collapse);
      m.uniforms.uPtCol.value.copy(lightCol).multiplyScalar(pl);
      m.uniforms.uPtRange.value = 18;
      m.uniforms.uKeyAmt.value = 0.3;
      m.uniforms.uFogD.value = 0.03;
      m.uniforms.uRimAmt.value = 0.5;
      m.uniforms.uRim.value.copy(cher).multiplyScalar(0.8);
      m.uniforms.uHotCol.value.copy(lightCol);
      m.uniforms.uHot.value = flare * 1.3 + collapse * collapse * 1.6;
      m.uniforms.uOpacity.value = 1;
    },
  );
  const glowM = S.glow.material as THREE.ShaderMaterial;
  glowM.uniforms.uColor.value.copy(lightCol).multiplyScalar(0.9);
  // ---- the thing outside the walls: glimpsed through breaches, revealed when drop1's walls fall
  const rise = smooth(seg(sb, endBar - 0.6, endBar + 0.4));
  const seen = Math.max(bAmt, open);
  S.shog.mesh.visible = seen > 0.001 && collapse < 0.5;
  const sideX = bAmt >= open ? bSide * (W + (portrait ? 5 : 6.5)) : lerp(portrait ? 7.5 : 12.5, portrait ? 2.2 : 6.5, rise);
  const scl = bAmt >= open ? 2.6 : lerp(3.2, 3.8, rise);
  S.shog.noiseK = 1 / scl;
  S.shog.update(t, {
    grow: 0.85 + 0.15 * rise,
    agitation: 0.6, // constant: the rig's tentacle phase is t*agitation
    pulse: kick,
    eyesOpen: bAmt >= open ? smooth(bAmt) : 0.3 + 0.7 * smooth(seg(sb, 0.5, 2)),
    gaze: cin.camera.position,
    glow: 1.2 + 0.8 * kick,
    lines: 0.8,
    pos: { x: sideX, y: bAmt >= open ? 0.2 : lerp(1.2, 0.4, rise), z: bAmt >= open ? -14 : lerp(-30, -22, rise) },
    scale: scl,
    yaw: bAmt >= open ? -bSide * 0.9 : -0.6 + 0.5 * rise,
    mask: 0,
    maskLift: 0,
    crack: 0,
  });
  // ---- streaks, glow, atmosphere
  S.streaks.mat.uniforms.uTravel.value = travel;
  S.streaks.mat.uniforms.uAmt.value = (0.7 + 0.8 * kick) * (1 - fin * 0.7) * (1 - 0.6 * collapse);
  S.streaks.mat.uniforms.uSquash.value = (portrait ? 0.6 : 1) * (1 - 0.97 * collapse);
  S.streaks.mat.uniforms.uColor.value.copy(lightCol).multiplyScalar(0.85);
  if (collapse > 0.6) {
    // the light collapses into the period the bridge begins on: bone, not blue
    glowM.uniforms.uColor.value.lerp(new THREE.Color(1.0, 0.95, 0.88), smooth(seg(collapse, 0.6, 1)));
  }
  S.glow.position.set(0, 0, lerp(-150, -60, collapse));
  S.glow.scale.setScalar(1 - 0.94 * collapse);
  (S.glow.material as THREE.ShaderMaterial).uniforms.uAmt.value = (0.7 + 0.6 * kick) * (1 - open) * (1 - collapse) + collapse * 3.5;
  S.atmo.update(t);
  // the fold ends on black: only the bone point remains (the bridge's period)
  S.atmo.mat.uniforms.uGlowCol.value.setRGB(0.004, 0.007, 0.016).multiplyScalar(1 - collapse);
  S.atmo.mat.uniforms.uMurk.value = 0.4 * (1 - collapse);
  // ---- camera
  const sway = new THREE.Vector3(noise1(t * 0.35, 3) * 1.1, noise1(t * 0.3, 5) * 0.6, 0);
  shakeAmt *= 1 - collapse;
  const sh = new THREE.Vector3(noise1(t * 9, 11), noise1(t * 8.3, 12), 0).multiplyScalar(shakeAmt);
  const back = 2 * (1 - entry);
  const pos = new THREE.Vector3(sway.x + sh.x, sway.y + sh.y, 4 + back);
  pos.x *= 1 - collapse;
  pos.y *= 1 - collapse;
  const look = new THREE.Vector3(sway.x * 0.4 * (1 - collapse), sway.y * 0.3 * (1 - collapse) + (open > 0 ? 0.6 * open : 0), -20);
  if (bAmt > 0) look.x += bSide * 2.2 * bAmt;
  if (open > 0) {
    // turn toward the creature as the walls fall
    look.x = lerp(look.x, S.shog.P.pos.x * 0.8, smooth(open));
    look.z = lerp(look.z, S.shog.P.pos.z, smooth(open));
  }
  const rollBase = (noise1(t * 0.4, 9) * 0.05 + roll + (isD2 ? Math.sin((t - S.t0) * 0.7) * 0.06 : 0)) * (1 - collapse);
  cin.shot(pos, look, { fov: (portrait ? 68 : 52) + 10 * (1 - entry) - 6 * punch + 4 * kick, aperture: 0.035, focus: punch > 0 ? 7 : 11, roll: rollBase });
  // ---- grade
  const G = cin.grade;
  G.exposure = GRADE.exposure + 0.25 * kick;
  G.bloom = GRADE.bloom + 0.3 * kick;
  G.halation = GRADE.halation;
  G.aberration = GRADE.aberration + 2.2 * kick + 3 * flash;
  G.vignette = GRADE.vignette;
  G.flash = Math.min(0.5, flash * 0.5 + 0.2 * snare * 0) + (1 - entry) * 0.6;
  G.flashColor = [...GRADE.flashColor];
  G.grain = GRADE.grain;
  G.contrast = GRADE.contrast;
  G.saturation = GRADE.saturation;
  G.glitch = flash > 0.2 ? 0.25 * flash : 0;
  if (!isD2) G.fade = smooth(seg(t, S.t1 - 0.35, S.t1));
  cin.scene.background = new THREE.Color(0x020306);
}

function hudTunnel(ctx: SectionCtx, S: TunnelState, t: number) {
  const { cin, clock } = ctx;
  const c = cin.hud;
  const W = cin.W;
  const H = cin.H;
  const fadeIn = clamp01((t - S.t0) / 0.4);
  // a graduated dark band at the bottom (a grad filter): calm ground for the read-along line
  {
    const g = c.createLinearGradient(0, H * (cin.portrait ? 0.7 : 0.72), 0, H);
    const k = cin.portrait ? 0.62 : 0.45;
    g.addColorStop(0, 'rgba(2,3,7,0)');
    g.addColorStop(0.45, `rgba(2,3,7,${(k * 0.8).toFixed(3)})`);
    g.addColorStop(1, `rgba(2,3,7,${k.toFixed(3)})`);
    c.fillStyle = g;
    c.fillRect(0, H * 0.7, W, H * 0.3);
  }
  frameMarks(c, W, H, 0.7 * fadeIn);
  const endFade = ctx.id === 'drop2' ? 1 - smooth(seg(t, S.t1 - 0.6, S.t1 - 0.2)) : 1;
  c.globalAlpha = fadeIn * endFade;
  mono(c, 10, 400);
  c.fillStyle = HUD.faint;
  c.fillText(DROP.hud.slate(ctx.id.toUpperCase(), (clock.bar + 1).toFixed(0).padStart(3, '0')), 56, 88);
  // (the chop word chips are gone: the read-along lyric layer carries the words now)
  c.globalAlpha = 1;
}

const section: CinemaSection = {
  async setup(ctx) {
    if (ctx.id === 'drop3') {
      const tower = new Tower();
      await tower.setup(ctx);
      states.set(ctx.id, { kind: 'tower', tower });
    } else states.set(ctx.id, await setupTunnel(ctx));
  },
  prepare(ctx, t) {
    const S = states.get(ctx.id);
    if (S?.kind === 'tower') return S.tower.prepare(ctx, t);
  },
  update(ctx, sub) {
    const S = states.get(ctx.id);
    if (!S) return;
    if (S.kind === 'tunnel') updateTunnel(ctx, S, sub);
    else S.tower.update(ctx, sub);
  },
  /**
   * Read-along lyrics: the chop lockups and the tower tiers spell the sung
   * words in 3D, so the line is 'quiet'; it pulses on the kick. In the
   * tunnel it sits under the lockup; in the tower, high in the sky above the
   * tier being sung.
   */
  lyrics(ctx, t): LyricLook {
    const S = states.get(ctx.id);
    const kick = ctx.clock.audio.kickP(t, 0.12);
    const portrait = ctx.cin.portrait;
    // the tower's chant: each repeat of "We don't know what we made" takes the last one's place (the kit's repeatInPlace)
    // instead of a second row under it (two identical rows read as a doubled caption over the tower; critic 3, sweep 10)
    if (S?.kind === 'tower') return { place: portrait ? 0.14 : 'high', mode: 'quiet', pulse: kick, theme: 'blue', scale: 1.15, width: portrait ? 0.9 : 0.6, repeatInPlace: TOWER_REPEAT_IN_PLACE };
    return { place: portrait ? 0.87 : 'low', mode: 'quiet', pulse: kick, theme: 'night', scale: portrait ? 1.45 : 1.2, width: portrait ? 0.92 : 0.6 };
  },
  hud(ctx, t) {
    const S = states.get(ctx.id);
    if (!S) return;
    if (S.kind === 'tunnel') hudTunnel(ctx, S, t);
    else S.tower.hud(ctx, t);
  },
};
export default section;
