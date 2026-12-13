import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import { Atmosphere } from '../../../atmosphere.ts';
import { Dust } from '../../../dust.ts';
import { HUD, frameMarks, mono } from '../../../hud.ts';
import { Terrain, Needles, Trail, Racks, GlyphRain, descentPath, pathAt, lossH } from '../../../heroes/losscape.ts';
import { lockToShot } from './cutlock.ts';
import { seg, smooth, easeOutExpo, easeInOutCubic, hit, shake, lerp, clamp01 } from '../../../kit/anim.ts';
import { PRE1 } from '../copy.ts';

/** READ BY A HUMAN over the 0 / 1,000,000,000,000 counter, px: it was 12, about 10 px tall, and it is the label that says
 *  what the counter counts (critic 3, sweep 10); about half the counter's height */
const NUMBERS_KEY_PX = 17;
/** the readouts' soft dark shadow (colour, blur px) */
const LABEL_SHADOW = { color: 'rgba(0,0,0,0.9)', blur: 10 };
/**
 * the echoes' hand-off ("Every weight (a little bigger) / Every one (a little smaller) / Nudge it..."): each lead holds,
 * dimmed, over its own echo (the kit's `echoWithLead`), and the next lead ("Every one", "Nudge it") arrives this long (s)
 * before its own first word (`arriveOnCut`, keyed to the word by text), not at the kit's usual 0.4 s: "Every one" came in
 * above "(a little bigger)" while the echo was still sung, 28.6-29.1 and 30.6-30.9 (critic 9, sweep 10 round 9). No word
 * time moves. OFF by default since the round 9 landing review: in 16:9 the old pair rises through the frame's top edge
 * ("Every weight" cut by it, 29.03-29.2) with three rows up at once, worse than the film's normal hand-over
 * (out/review/mv10/critic9/03-review.md). `?echohold=1` = on, for a later run (the kit needs headroom for a pair).
 */
const ECHO_HOLD = { leadIn: 0.1 };
const ECHO_HOLD_ON = typeof location !== 'undefined' && new URLSearchParams(location.search).get('echohold') === '1';
/**
 * ECHO PAIRS (round 10, critic 10's row 2): an echo is on screen only with the line it echoes, call and answer, two rows
 * at most. Each lead holds, dimmed, under the kit's `echoWithLead` while its echo ("(a little bigger)", "(a little
 * smaller)") is sung; the pair leaves as the next lead's first word starts ("Every one", "Nudge it", a `goneBy` at that
 * word), and that lead arrives on that word, whole (`arriveOnCut` + `wholeByFirst`), so no lead ever sits over the
 * wrong echo and no third row pushes the pair through the 16:9 frame's top (what held `echohold` back). The echo still
 * finishes its last word (the kit never trims a line before its end). The kit reads `goneBy` as one number for every
 * line, so it is set only inside each pair's own span and switched where no line it would cut is up:
 *   - pair 1 (`goneBy` = "Every one"'s first word) from the section's start until halfway from "Every one" to
 *     "(a little smaller)": after the old pair's own exit (its kit vanish, ~29.35), before "Every one"'s trimmed exit fade
 *     could start (~29.76);
 *   - pair 2 (`goneBy` = "Nudge"'s first word) from there until "toward": after "Every one" and its echo's own exits
 *     (~31.11), before "Nudge it"'s trimmed exit fade could start (~33.0).
 * From "toward" on the look is main's, flag for flag. No word time moves. `?echopair=0` = off (main's hand-over).
 */
const ECHO_PAIR_ON = !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('echopair') === '0');

/**
 * PRE-CHORUS 1: THE LOSS LANDSCAPE. One terrain, seven shots:
 *  needles (every weight a little bigger / smaller) -> the nudge (chase the
 *  bead) -> again, again, again (jump cuts, the surface flattening) -> text
 *  rain (trillions of words) -> the data centre (hundreds of millions) ->
 *  skimming the numbers (nobody reads them) -> and then... (only the bead).
 * The last frame hands the bead to the chorus, framed the same way.
 *
 * Shots (cuts key off the first word of each line, see shotAt()):
 *  needles 26.66  Every weight (a little bigger) / Every one (a little smaller)
 *  nudge   30.88  Nudge it toward the answer
 *  again   33.24  Do it again and again and again
 *  rain    34.66  Trillions of words, months on end
 *  racks   36.52  Hundreds of millions to spend
 *  numbers 38.20  Nobody reads the numbers / Nobody could.
 *  then    40.64  And then... (only the bead; the chorus pickup cuts in at 41.22)
 * On-screen words: copy.ts PRE1. Edit map: ../EDIT.md.
 */

// ---------------------------------------------------------------- timing & tuning
/**
 * FALLBACK word onsets, in bars from the section downbeat, used only when a
 * line is missing from the aligned timing (one entry per word of the line).
 */
const FB_BARS = {
  ew: [0.25, 0.5],
  big: [0.75, 0.8, 0.95],
  eo: [1.25, 1.5],
  small: [1.75, 1.8, 1.95],
  nudge: [2.25, 2.4, 2.5, 2.7, 2.9],
  again: [3.3, 3.37, 3.45, 3.5, 3.6, 3.7, 3.8],
  tril: [4.05, 4.3, 4.5, 4.7, 4.85, 5.0],
  hund: [5.05, 5.25, 5.4, 5.55, 5.65],
  nob1: [6.2, 6.6, 6.75, 6.9],
  nob2: [7.0, 7.25, 7.4, 7.5],
};
/** sub-frames per frame */
const SAMPLES = 16;
/** the base grade every shot starts from (shots add flashes / vignette in pose()) */
const GRADE = {
  bloom: 0.3,
  exposure: 1.0,
  vignette: 0.5,
  lift: [0.0005, 0.0008, 0.0016] as [number, number, number],
  grain: 0.045,
  contrast: 1.14,
};

interface Times {
  D0: number;
  end: number;
  ew: number;
  weight: number;
  big: number;
  bigger: number;
  eo: number;
  one: number;
  small: number;
  smaller: number;
  nudge: number[];
  again: number[];
  tril: number[];
  hund: number[];
  nob1: number[];
  nob2: number[];
  talk: number;
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z ]/g, '').trim();

function timesFor(ctx: SectionCtx): Times {
  const c = ctx.clock;
  const sec = c.sec(ctx.id);
  const D0 = c.T(sec.bar);
  const end = c.T(sec.bar + sec.bars);
  const L = c.linesIn(ctx.id);
  const f = (s: string) => L.find((l) => norm(l.text).startsWith(s));
  const ws = (s: string, fb: number[]) => f(s)?.words.map((w) => w.t0) ?? fb;
  const bar = (k: number) => c.T(sec.bar + k);
  const ew = ws('every weight', FB_BARS.ew.map(bar));
  const big = ws('a little bigger', FB_BARS.big.map(bar));
  const eo = ws('every one', FB_BARS.eo.map(bar));
  const small = ws('a little smaller', FB_BARS.small.map(bar));
  const nextCh = c.score.sections[c.score.sections.indexOf(sec) + 1];
  const talkL = nextCh ? c.linesIn(nextCh.id)[0] : undefined;
  return {
    D0,
    end,
    ew: ew[0],
    weight: ew[1],
    big: big[0],
    bigger: big[big.length - 1],
    eo: eo[0],
    one: eo[1],
    small: small[0],
    smaller: small[small.length - 1],
    nudge: ws('nudge it', FB_BARS.nudge.map(bar)),
    again: ws('do it again', FB_BARS.again.map(bar)),
    tril: ws('trillions', FB_BARS.tril.map(bar)),
    hund: ws('hundreds', FB_BARS.hund.map(bar)),
    nob1: ws('nobody reads', FB_BARS.nob1.map(bar)),
    nob2: ws('nobody could', FB_BARS.nob2.map(bar)),
    talk: talkL && norm(talkL.text).startsWith('it talks') ? talkL.t0 : end,
  };
}

// ---------------------------------------------------------------- world
interface World {
  root: THREE.Group;
  atmo: Atmosphere;
  dust: Dust;
  terrain: Terrain;
  needles: Needles;
  trail: Trail;
  racks: Racks;
  rain: GlyphRain;
  path: Float32Array;
  bead: THREE.Mesh;
  halo: THREE.Mesh;
}

let world: World | null = null;
let TT: Times | null = null;

function haloMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(0.25, 0.5, 1.2) }, uAmt: { value: 1 }, uStreak: { value: 0.5 } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(0.0,0.0,0.0,1.0); mv.xy += position.xy * vec2(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz)); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `uniform vec3 uColor; uniform float uAmt; uniform float uStreak; varying vec2 vUv;
      void main(){ vec2 q = (vUv - 0.5)*2.0; float r = length(q);
        float g = exp(-r*r*90.0)*0.4 + exp(-r*120.0)*3.0 + exp(-r*r*12.0)*0.04;
        float st = exp(-abs(q.y)*260.0) * exp(-abs(q.x)*2.2) * uStreak;
        gl_FragColor = vec4(uColor * (g + st) * uAmt * (1.0 - smoothstep(0.9, 1.0, max(r, abs(q.x)))), 1.0); }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

function build(ctx: SectionCtx): World {
  const root = new THREE.Group();
  const atmo = new Atmosphere();
  const au = atmo.mat.uniforms;
  au.uTop.value.setRGB(0.003, 0.004, 0.007);
  au.uBottom.value.setRGB(0.0006, 0.0008, 0.0015);
  au.uGlowCol.value.setRGB(0.003, 0.006, 0.014);
  au.uGlowDir.value.set(0.4, 0.12, -1).normalize();
  au.uMurk.value = 0.6;
  root.add(atmo.mesh);
  const dust = new Dust(ctx.cin.lensUniforms, 2400, new THREE.Vector3(40, 14, 40));
  dust.mat.uniforms.uAmt.value = 0.3;
  root.add(dust.points);
  const terrain = new Terrain(220, 700);
  root.add(terrain.mesh);
  const path = descentPath(900);
  const p0 = { x: path[0], z: path[1] };
  const needles = new Needles({ x: p0.x + 1.0, z: p0.z + 1.8 }, 7.5, 0.12);
  console.log(`[pre1] weights ${needles.count}`);
  root.add(needles.mesh);
  const trail = new Trail(path, 4);
  root.add(trail.mesh);
  const racks = new Racks();
  root.add(racks.mesh);
  const rain = new GlyphRain({ x: 2, z: 4 }, 22, 60000);
  root.add(rain.mesh);
  const bead = new THREE.Mesh(new THREE.SphereGeometry(0.035, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 0.8, 1.6).multiplyScalar(14) }));
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), haloMaterial());
  root.add(bead, halo);
  return { root, atmo, dust, terrain, needles, trail, racks, rain, path, bead, halo };
}

// ---------------------------------------------------------------- the bead's schedule (fractional step index)
function idxAt(T: Times, t: number) {
  if (t < T.nudge[0]) return 0;
  if (t < T.again[0]) {
    // each stressed word is a nudge: one eased step
    const hits = [T.nudge[0], T.nudge[2], T.nudge[3], T.nudge[4], (T.nudge[4] + T.again[0]) / 2];
    let s = 0;
    for (const h of hits) s += easeInOutCubic(seg(t, h - 0.04, h + 0.3));
    return s;
  }
  // time-lapse: hundreds of steps per "again"
  const keys: [number, number][] = [
    [T.again[0], 5],
    [T.again[1], 30],
    [T.again[3], 150],
    [T.again[5] ?? T.again[3] + 0.4, 330],
    [T.tril[0], 470],
    [T.hund[0], 600],
    [T.nob1[0], 700],
    [T.nob2[2] ?? T.nob2[0] + 0.7, 870],
    [T.end, 899],
  ];
  for (let i = 0; i < keys.length - 1; i++) {
    const [ta, ia] = keys[i];
    const [tb, ib] = keys[i + 1];
    if (t < tb) return lerp(ia, ib, smooth(clamp01((t - ta) / (tb - ta))) * 0.35 + clamp01((t - ta) / (tb - ta)) * 0.65);
  }
  return 899;
}
const morphAt = (idx: number) => Math.min(1, idx / 250);

type Shot = 'needles' | 'nudge' | 'again' | 'rain' | 'racks' | 'numbers' | 'then';
function shotAt(T: Times, t: number): Shot {
  if (t < T.nudge[0] - 0.02) return 'needles';
  if (t < T.again[0]) return 'nudge';
  if (t < T.tril[0] - 0.02) return 'again';
  if (t < T.hund[0] - 0.02) return 'rain';
  if (t < T.nob1[0] - 0.02) return 'racks';
  if (t < T.nob2[2] - 0.02) return 'numbers';
  return 'then';
}

/** the 'again' time-lapse's jump cuts, each deeper */
function againCuts(T: Times) {
  return [T.again[0], T.again[1], T.again[3], T.again[5] ?? T.again[3] + 0.4];
}

/** every hard cut in the section: the shots, and the time-lapse's jump cuts */
function cutKey(T: Times, t: number): string {
  const s = shotAt(T, t);
  if (s !== 'again') return s;
  const cuts = againCuts(T);
  let ci = 0;
  for (let i = 0; i < cuts.length; i++) if (t >= cuts[i] - 0.001) ci = i;
  return s + ci;
}

function baseGrade(ctx: SectionCtx) {
  const G = ctx.cin.grade;
  G.bloom = GRADE.bloom;
  G.exposure = GRADE.exposure;
  G.vignette = GRADE.vignette;
  G.lift = [...GRADE.lift];
  G.grain = GRADE.grain;
  G.contrast = GRADE.contrast;
  return G;
}

// ---------------------------------------------------------------- update
function pose(ctx: SectionCtx, W: World, T: Times, t: number) {
  const cin = ctx.cin;
  const portrait = cin.portrait;
  const shot = shotAt(T, t);
  const idx = idxAt(T, t);
  const m = morphAt(idx);
  const bead = pathAt(W.path, idx, m, 0.07);
  const tu = W.terrain.u;
  tu.uMorph.value = m;
  tu.uTime.value = t;
  tu.uBead.value.copy(bead);
  tu.uBeadI.value = 1;
  tu.uDigits.value = 0;
  tu.uDrain.value = 0;
  tu.uExpose.value = 1;
  tu.uWave.value = 0;
  tu.uGridAmt.value = 0.55;
  tu.uContourAmt.value = 1;
  tu.uFogD.value = 0.034;
  tu.uDigitCell.value = 0.32;
  W.terrain.mesh.visible = true;
  W.needles.mesh.visible = false;
  W.racks.mesh.visible = false;
  W.rain.mesh.visible = false;
  W.trail.mesh.visible = idx > 0.05;
  const tr = W.trail.u;
  tr.uMorph.value = m;
  tr.uHead.value = idx;
  tr.uTail.value = idx < 8 ? 1.6 : 40;
  tr.uAmt.value = 1;
  tr.uWidth.value = idx < 8 ? 0.028 : 0.06;
  // the bead
  W.bead.position.copy(bead);
  W.halo.position.copy(bead);
  const bm = W.bead.material as THREE.MeshBasicMaterial;
  const hu = (W.halo.material as THREE.ShaderMaterial).uniforms;
  let beadK = 1;
  W.bead.visible = W.halo.visible = true;

  let pos: THREE.Vector3;
  let tgt: THREE.Vector3;
  let fov = portrait ? 58 : 36;
  let focus: number | undefined;
  let aperture = 0.04;
  let roll = 0;
  const G = baseGrade(ctx);

  if (shot === 'needles') {
    // a close-up of the surface: a field of needles, one per weight, lit by the bead
    W.needles.mesh.visible = true;
    const nu = W.needles.u;
    nu.uMorph.value = m;
    nu.uTime.value = t;
    nu.uBead.value.copy(bead);
    const bigK = t > T.big ? hit(t, T.big, 0.6) : 0;
    const smK = t > T.small ? hit(t, T.small, 0.6) : 0;
    nu.uTilt.value = 0;
    nu.uGrowK.value = 0;
    nu.uBigT.value = T.big + 0.05;
    nu.uSmallT.value = T.small + 0.05;
    nu.uAmp.value = 0.7;
    // light waves on "every weight" / "every one"
    const w1 = t < T.eo - 0.2 ? T.ew : T.eo;
    nu.uWaveT.value = w1;
    nu.uLightW.value = 1.0;
    nu.uWaveO.value.set(bead.x, bead.y, bead.z);
    nu.uGlow.value = 0.05 + 0.15 * (bigK + smK);
    nu.uFade.value = smooth(seg(t, T.D0 - 0.1, T.D0 + 0.5));
    tu.uWave.value = 0.12 * (hit(t, T.ew, 0.3) + hit(t, T.eo, 0.3));
    // the far ridge only smears at this focus: let it sink into the dark
    tu.uFogD.value = 0.085;
    tu.uContourAmt.value = 0.75;
    nu.uFogD.value = 0.06;
    const p0 = new THREE.Vector3(W.path[0], 0, W.path[1]);
    const k = smooth(seg(t, T.D0, T.nudge[0]));
    const cx = lerp(p0.x + 3.6, p0.x + 1.9, k);
    const cz = lerp(p0.z + 3.9, p0.z + 4.5, k);
    pos = new THREE.Vector3(cx, lossH(cx, cz, m) + lerp(0.62, 0.85, k), cz);
    tgt = bead.clone().add(new THREE.Vector3(0, -0.12, 0));
    focus = pos.distanceTo(bead) * 0.92;
    aperture = 0.009;
    fov = portrait ? 56 : 34;
    roll = -0.04 + 0.02 * Math.sin(t * 0.5);
    pos.add(shake(t, 0.003 + 0.006 * (hit(t, T.big, 0.2) + hit(t, T.small, 0.2)), 2));
    beadK = 0.75 + 0.25 * Math.sin(t * 2.2);
  } else if (shot === 'nudge') {
    // chase the bead downhill; every stressed word a step
    const behind = pathAt(W.path, Math.max(0, idx - 1.3), m, 0);
    const ahead = pathAt(W.path, idx + 2.5, m, 0);
    const dir = ahead.clone().sub(behind).setY(0).normalize();
    const side = new THREE.Vector3(-dir.z, 0, dir.x);
    pos = bead.clone().addScaledVector(dir, -2.3).addScaledVector(side, 0.55);
    pos.y = Math.max(lossH(pos.x, pos.z, m), bead.y) + 0.75;
    tgt = bead.clone().addScaledVector(dir, 2.2).add(new THREE.Vector3(0, -0.15, 0));
    focus = pos.distanceTo(bead);
    aperture = 0.035;
    const step = [T.nudge[0], T.nudge[2], T.nudge[3], T.nudge[4]].reduce((s, h) => s + hit(t, h, 0.12), 0);
    pos.add(shake(t, 0.006 + 0.02 * step, 4));
    roll = 0.05 * Math.sin(t * 0.8);
    beadK = 1 + 0.6 * step;
    W.needles.mesh.visible = t < T.nudge[0] + 0.6;
    if (W.needles.mesh.visible) {
      const nu = W.needles.u;
      nu.uMorph.value = m;
      nu.uTime.value = t;
      nu.uBead.value.copy(bead);
      nu.uTilt.value = 0.1;
      nu.uGrowK.value = 0;
      nu.uFade.value = 1 - seg(t, T.nudge[0], T.nudge[0] + 0.6);
    }
  } else if (shot === 'again') {
    // time-lapse: three jump cuts, each deeper; the surface flattens under the trail
    const cuts = againCuts(T);
    let ci = 0;
    for (let i = 0; i < cuts.length; i++) if (t >= cuts[i] - 0.001) ci = i;
    const lt = t - cuts[ci];
    const setups = [
      { off: new THREE.Vector3(-2.2, 0.8, 1.6), look: 2.5, fov: 36 },
      { off: new THREE.Vector3(7.5, 8.5, 6.5), look: 0, fov: 38 },
      { off: new THREE.Vector3(-5.5, 2.4, -4.8), look: 0, fov: 34 },
      { off: new THREE.Vector3(13, 17, 15), look: 0, fov: 40 },
    ];
    const S = setups[ci];
    pos = bead.clone().add(S.off.clone().multiplyScalar(1 - 0.08 * lt));
    tgt = bead.clone();
    if (ci === 0) {
      const ahead = pathAt(W.path, idx + 2.5, m, 0);
      tgt = ahead;
    }
    fov = portrait ? S.fov + 20 : S.fov;
    focus = pos.distanceTo(bead);
    aperture = ci === 0 ? 0.035 : 0.06;
    pos.add(shake(t, 0.006 + 0.03 * hit(t, cuts[ci], 0.1), 5));
    roll = [0.02, -0.08, 0.06, -0.03][ci];
    G.flash = 0.12 * hit(t, cuts[ci], 0.05) * (ci > 0 ? 1 : 0);
    G.flashColor = [0.6, 0.75, 1.0];
    beadK = 1.2;
  } else if (shot === 'rain') {
    // trillions of words fall like snow into the landscape
    W.rain.mesh.visible = true;
    const ru = W.rain.u;
    ru.uTime.value = t;
    ru.uMorph.value = m;
    ru.uAmt.value = smooth(seg(t, T.tril[0] - 0.1, T.tril[0] + 0.3)) * (1 + 0.8 * hit(t, T.tril[2], 0.3));
    ru.uSpeed.value = 3.5 + 2.5 * seg(t, T.tril[3], T.tril[5] ?? T.tril[3] + 0.6);
    const k = easeInOutCubic(seg(t, T.tril[0], T.hund[0]));
    pos = new THREE.Vector3(lerp(11, 6, k), lerp(4.8, 3.6, k), lerp(15, 11, k));
    tgt = bead.clone().add(new THREE.Vector3(0, lerp(1.6, 0.8, k), 0));
    focus = pos.distanceTo(bead) * 0.8;
    aperture = 0.022;
    fov = portrait ? 60 : 40;
    roll = 0.03;
    pos.add(shake(t, 0.005, 6));
  } else if (shot === 'racks') {
    // the valley floor is a data centre
    W.racks.mesh.visible = true;
    const rk = W.racks.u;
    rk.uMorph.value = m;
    rk.uTime.value = t;
    rk.uRise.value = (t - T.hund[0] + 0.15) * 1.0;
    rk.uRiseSpeed.value = 22;
    rk.uLed.value = smooth(seg(t, T.hund[0] + 0.2, T.hund[0] + 0.8));
    const k = easeInOutCubic(seg(t, T.hund[0] - 0.05, T.nob1[0] + 0.1));
    const e = easeOutExpo(seg(t, T.hund[0], T.hund[0] + 0.5));
    pos = new THREE.Vector3(lerp(3.5, 16, k), lerp(0.9, 30, k * k * 0.3 + k * 0.7), lerp(9, 26, k));
    pos.y += lossH(pos.x, pos.z, m);
    tgt = new THREE.Vector3(lerp(bead.x, -2, k), lerp(bead.y + 0.8, 0, k), lerp(bead.z, -6, k));
    focus = pos.distanceTo(tgt);
    aperture = lerp(0.04, 0.12, k);
    fov = portrait ? 60 : lerp(36, 42, k);
    roll = lerp(0.05, -0.12, k);
    pos.add(shake(t, 0.006 + 0.03 * hit(t, T.hund[0], 0.2) * e, 7));
    tu.uGridAmt.value = 0.35;
  } else if (shot === 'numbers') {
    // skim the ocean of numbers, low and fast: nobody reads them
    tu.uDigits.value = smooth(seg(t, T.nob1[0] - 0.05, T.nob1[0] + 0.3));
    W.trail.u.uAmt.value = 0.45;
    tu.uGridAmt.value = 0.2;
    tu.uContourAmt.value = 0.55;
    const k = seg(t, T.nob1[0], T.nob2[2]);
    const e = 1 - Math.pow(1 - k, 2.2);
    const a = new THREE.Vector3(26, 0, -22);
    const b = bead.clone().add(new THREE.Vector3(1.2, 0, 1.9));
    pos = a.clone().lerp(b, e);
    const hgt = lerp(0.38, 0.75, smooth(seg(t, T.nob2[0], T.nob2[2])));
    pos.y = lossH(pos.x, pos.z, m) + hgt;
    const fwd = b.clone().sub(a).setY(0).normalize();
    tgt = pos.clone().addScaledVector(fwd, 6).setY(lossH(pos.x + fwd.x * 6, pos.z + fwd.z * 6, m) + 0.1);
    tgt.lerp(bead, smooth(seg(t, T.nob2[0], T.nob2[2])));
    focus = 2.6;
    aperture = 0.02;
    fov = portrait ? 64 : 44;
    tu.uDigitCell.value = 0.2;
    roll = 0.1 * (1 - k) + 0.03 * Math.sin(t * 2);
    pos.add(shake(t, 0.012 * (1 - k), 8));
  } else {
    // and then... everything drains to black except the bead
    const t0 = T.nob2[2] ?? T.nob2[0] + 0.7;
    const d = smooth(seg(t, t0 - 0.05, t0 + 0.45));
    tu.uDigits.value = 1 - d;
    tu.uDrain.value = d;
    tu.uDrainC.value.copy(bead);
    tu.uDrainR.value = lerp(40, 0.3, d);
    tu.uExpose.value = 1 - 0.85 * d;
    W.trail.u.uAmt.value = 1 - d;
    const k = easeInOutCubic(seg(t, t0 - 0.2, t0 + 0.4));
    const from = bead.clone().add(new THREE.Vector3(1.2, 0.8, 1.9));
    const to = bead.clone().add(new THREE.Vector3(0.28, 0.1, 2.0));
    pos = from.lerp(to, k);
    tgt = bead.clone();
    focus = pos.distanceTo(bead);
    aperture = lerp(0.035, 0.02, k);
    fov = portrait ? 56 : 36;
    beadK = 1 + 0.9 * hit(t, T.nob2[3] ?? t0 + 0.14, 0.18);
    G.vignette = 0.6;
  }
  // bead look
  const bi = 6.5 * beadK;
  bm.color.setRGB(0.5, 0.8, 1.6).multiplyScalar(bi);
  W.bead.scale.setScalar(0.8 + 0.4 * beadK);
  const hs = 2.4 * (0.8 + 0.3 * beadK);
  W.halo.scale.set(hs, hs, 1);
  hu.uAmt.value = beadK;
  tu.uBeadI.value = 0.6 + 0.6 * beadK;
  if (portrait && shot !== 'then' && shot !== 'needles') pos.add(pos.clone().sub(tgt).multiplyScalar(0.2));
  cin.shot(pos, tgt, { fov, focus, aperture, roll });
}

// ---------------------------------------------------------------- section
const section: CinemaSection = {
  setup(ctx) {
    const t0 = performance.now();
    world = build(ctx);
    ctx.group.add(world.root);
    TT = timesFor(ctx);
    console.log(`[pre1] setup ${(performance.now() - t0).toFixed(0)}ms`);
  },
  update(ctx, sub) {
    if (!world || !TT) return;
    const T = TT;
    // the shot is the output frame's: a cut never blends two shots (cutlock.ts)
    const t = lockToShot(sub.t, sub.frameT, (x) => cutKey(T, x));
    ctx.cin.scene.background = new THREE.Color(0x010204);
    world.atmo.update(t);
    world.dust.update(t);
    pose(ctx, world, T, t);
  },
  samples: SAMPLES,
  /** read-along: always high, in the sky above the landscape (one placement, so lines never jump) */
  lyrics(ctx, t) {
    const look = { place: ctx.cin.portrait ? 0.14 : 0.15, theme: 'night' as const, scale: ctx.cin.portrait ? 1.1 : 1.15 };
    if (!TT) return look;
    if (ECHO_HOLD_ON) return { ...look, echoWithLead: true, wholeByFirst: true, arriveOnCut: [TT.eo - ECHO_HOLD.leadIn, TT.nudge[0] - ECHO_HOLD.leadIn] };
    // ECHO PAIRS: each pair leaves as the next lead's first word starts, and that lead arrives on it (see the header)
    const pair2From = (TT.eo + TT.small) / 2;
    const mainFrom = TT.nudge[2] ?? TT.nudge[0] + 0.45;
    if (!ECHO_PAIR_ON || t >= mainFrom) return look;
    const goneBy = t < pair2From ? TT.eo : TT.nudge[0];
    return { ...look, echoWithLead: true, wholeByFirst: true, arriveOnCut: [TT.eo, TT.nudge[0]], goneBy };
  },
  hud(ctx, t) {
    if (!world || !TT) return;
    const T = TT;
    const cin = ctx.cin;
    const c = cin.hud;
    const shot = shotAt(T, t);
    frameMarks(c, cin.W, cin.H, 0.6 * (shot === 'then' ? 1 - seg(t, T.nob2[2], T.nob2[2] + 0.4) : 1));
    const L = 56;
    const B = cin.H - 50;
    const idx = idxAt(T, t);
    mono(c, 11);
    c.fillStyle = HUD.faint;
    if (shot !== 'then') c.fillText(PRE1.slate, L, 62);
    const label = (k: string, v: string, a: number, big = 34, keyPx = 12) => {
      c.save();
      // a soft dark shadow, so the readout holds over the pale numbers skimming past under it (LABEL_SHADOW)
      c.shadowColor = LABEL_SHADOW.color;
      c.shadowBlur = LABEL_SHADOW.blur;
      c.globalAlpha = a;
      mono(c, keyPx, 500);
      c.fillStyle = HUD.blue;
      c.fillText(k, L, B - big - 10);
      mono(c, big, 300);
      c.fillStyle = HUD.bone;
      c.fillText(v, L, B);
      c.restore();
    };
    if (shot === 'nudge') {
      const a = smooth(seg(t, T.nudge[0], T.nudge[0] + 0.25));
      label(PRE1.nudge.stepLabel, String(Math.floor(idx + 1)).padStart(6, '0'), a);
    }
    if (shot === 'again') {
      const steps = Math.floor(idx * idx * 28 + idx * 90);
      label(PRE1.again.stepLabel, steps.toLocaleString('en-US'), 1, 44);
    }
    if (shot === 'numbers') {
      const a = smooth(seg(t, T.nob1[0], T.nob1[0] + 0.3)) * (1 - seg(t, T.nob2[2] - 0.2, T.nob2[2]));
      label(PRE1.numbers.label, PRE1.numbers.value, a, 30, NUMBERS_KEY_PX);
    }
  },
};

export default section;
