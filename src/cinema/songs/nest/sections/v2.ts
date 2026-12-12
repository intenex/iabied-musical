import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, easeInOutCubic, lerp, shake, hit } from '../../../kit/anim.ts';
import { CnWorld, CnSky, groundY, NIGHT_GRADE } from '../../../heroes/cn-world.ts';
import { Bird, profileShot, type BirdPose } from '../../../heroes/cn-birds.ts';
import { Nest } from '../../../heroes/cn-nest.ts';
import { MindInstrument, MindTrail, compassReady, moonEnv } from '../../../heroes/cn-compass.ts';
import { Field, FIELD, FLOCK, fieldToWorld } from './v1-field.ts';
import { AlienWorld } from './v2-aliens.ts';
import { v2Chip } from './v2-hud.ts';
import { v2Times, type V2Times } from './v2-time.ts';
import { V2 } from '../copy.ts';
import { CN } from '../palette.ts';

/**
 * VERSE 2 · ~54.8–78.7 · "Knowing isn't caring" (the girl-bird; builder B).
 * Storyboard: docs/storyboard-06.md (VERSE 2). Book: Ch. 5, the girl-bird:
 * most aliens wouldn't care about correct nests ("an extremely rare thing for
 * intelligent aliens to end up caring about"); most aren't birds with nests at
 * all; "If the aliens asked themselves that question, they'd know the answer in
 * an instant. That's not the same as the aliens caring".
 *
 * Shots (chosen by frame time; each cuts just before its word):
 *   A  t0 → "sky"       back on the hill, close: she turns her head to him on "Oh"      "Oh, I think the"
 *   B  → "Never"        the field round the boy's dream star again; one by one every WANTS needle
 *                        swings off to its own heading and its bearing line follows; the sky and the
 *                        dream cool (no needle ever points back at the warm star)  "sky is full of minds that never cared"
 *   C  → "Ask"          strange, beautiful alien worlds and what they build instead (a ring of
 *                        habitats, a spiral of lights, a geodesic lattice), nothing nest-like; on
 *                        "built" their structures finish and light up        "Never counted stones at all, just built their lives up there"
 *   D  → "Knowing's"    one alien mind (its instrument, the ring world behind): a small four-stone nest
 *                        floats up to it; on "once" it answers instantly: the stones snap into a 2 × 2
 *                        square, 4 = 2 × 2 · INCORRECT ✓                         "Ask them, and they'd know at once that four's the wrong amount"
 *   E  → t1             close on its needle: it never twitches. KNOWS ✓ on "Knowing's", CARES ✗ on
 *                        "caring"; on "don't care to count" the nest drifts away while the mind's
 *                        trail runs on its own heading (ch1 opens on the instrument)
 *                                                                          "Knowing's not the same as caring. They just don't care to count."
 * Words: copy.ts V2. Word times: v2-time.ts. Alien worlds: v2-aliens.ts. The field: v1-field.ts.
 * Edit map: ../EDIT.md (Verse 2).
 */

// ---------------------------------------------------------------- tweakables
/** cuts land this long before their word */
const CUT_LEAD = 0.1;
/** A: the birds (as in v1) and the close two-shot from her side; she turns on "Oh" */
const A_BIRD_X = 0.085;
const A_BIRD_Z = 0.0;
/** A: their yaw (as v1 A: three-quarter, facing across the frame) */
const A_YAW = 0.6;
/** A: builder A's profileShot, closer than v1 A and from further round (azimuth from → to), from just above
 *  their eye line: height (m), distance (m), lens, how far above their heads it aims */
const A_AZ: [number, number] = [0.42, 0.5];
const A_HEIGHT = 0.065;
const A_DIST = { l: 0.85, p: 1.15 };
const A_FOV = { l: 26, p: 40 };
const A_AIM_Y = { l: -0.02, p: 0.01 };
/** A: dew sparkle on the grass (a near-lens blade's dew can streak) */
const A_DEW = 0.5;
const A_TURN_LEAD = 0.15;
/** B: the camera (offsets from the warm star, in star radii) pulls back over the shot; the needles swing
 *  one after another (B_START, B_END, B_SWING below) */
const B_FROM = new THREE.Vector3(0.5, 1.7, 11.5);
const B_TO = new THREE.Vector3(0.9, 2.4, 15.5);
const B_PORTRAIT_BACK = 1.45;
const B_SWING = 0.7;
/** B: the needles turn one after another (the near worlds' and the flock's, in a shuffled order) across
 *  ["minds" + B_START, "Never" - B_END]; as each turns, its line retracts to a short stub (B_STUB of its length) over B_STUB_TIME, so no long line sweeps the sky */
const B_START = 0.0;
const B_END = 0.55;
const B_STUB = 0.16;
const B_STUB_TIME = 0.4;
/** the field's first B_FLYBY worlds are v1's flyby (behind this camera): their lines stay off */
const B_FLYBY = 4;
/** the turning order: needle slot s (0..n-1) turns s-th; slots 0..2 are the near worlds' instruments, the rest the flock */
const ORDER_SEED = 7;
/** the alien set (world space; far from everything else) */
const ALIEN_AT = new THREE.Vector3(0, 6000, 0);
/** C: the three worlds (offsets from ALIEN_AT), radii, and their sun (a direction) */
const C_WORLDS = {
  ring: { at: new THREE.Vector3(0, 0, 0), r: 3.0 },
  spiral: { at: new THREE.Vector3(12.5, -2.6, -9), r: 2.5 },
  lattice: { at: new THREE.Vector3(-11, 4.0, -12), r: 2.0 },
};
const ALIEN_SUN = new THREE.Vector3(-0.7, 0.35, 0.45).normalize();
/** C: the camera's move (offsets from ALIEN_AT): from close on the ring to a wide of all three; look-at */
const C_FROM = new THREE.Vector3(-6.5, 1.6, 11);
const C_FROM_TGT = new THREE.Vector3(0.5, 0, 0);
const C_TO = new THREE.Vector3(2.5, 3.5, 30);
const C_TO_TGT = new THREE.Vector3(1, 0, -10);
const C_FOV = { l: 38, p: 58 };
/** C: portrait (narrow) starts and ends further back, aimed between the worlds */
const C_FROM_P = new THREE.Vector3(-4, 2.5, 19);
const C_TO_P = new THREE.Vector3(1.5, 6, 52);
/** D/E: the alien mind's instrument (offset from ALIEN_AT), its size, and where its WANTS needle points (its own heading) */
const MIND_AT = new THREE.Vector3(4.2, -1.0, 12.5);
const MIND_SCALE = 1.0;
const MIND_HEADING = new THREE.Vector3(-1, 0.22, 0.12).normalize();
/** D: the four-stone nest (scale) floats up from below into its spot beside the instrument */
const NEST_SCALE = 3.2;
const NEST_SPOT = new THREE.Vector3(-0.85, 0.25, 0.35);
const NEST_FROM = new THREE.Vector3(-1.4, -1.6, 0.6);
/** D: the answer: the stones snap into rows over this long from "once"; where the 2 × 2 lands (nest-local metres, beside the nest) and its spacing */
const SNAP = 0.22;
const GRID_AT = new THREE.Vector3(-0.06, 0.0, -0.17);
const GRID_GAP = 0.075;
/** D: the mind's look (a quick ray from its dial to the nest) from "know" */
const RAY_LEN = 0.35;
/** D/E: camera (offsets from the instrument) */
/** D: the camera's kick when the mind answers (m): 0, the camera holds still */
const D_ANSWER_KICK = 0;
/** D, 9:16: the question and the answer stand over the nest, left of the instrument (centred, they lay across its ring) */
const D_CHIP_X_P = 0.3;
/** D, 9:16: the question chip's scale, so its long line clears the instrument */
const D_ASK_K_P = 1.15;
const D_CAM = new THREE.Vector3(0.05, 0.95, 2.6);
const D_TGT = new THREE.Vector3(-0.35, 0.45, 0);
const E_CAM = new THREE.Vector3(0.25, 1.05, 1.35);
const E_TGT = new THREE.Vector3(-0.05, 0.5, 0);
const D_FOV = { l: 34, p: 52 };
/** D/E portrait: further back and aimed between the nest and the instrument */
const D_CAM_P = new THREE.Vector3(-0.3, 1.1, 3.9);
const D_TGT_P = new THREE.Vector3(-0.6, 0.5, 0);
const E_CAM_P = new THREE.Vector3(0.05, 1.25, 2.3);
const E_TGT_P = new THREE.Vector3(-0.15, 0.5, 0);
/** E's burned-in foot, 16:9 only (sweep 10 round 8, critic #2: "Knowing's not the same as caring. They just don't care
 *  to count." lay on the instrument's cream plate and brass, its unsung half grey on gold, the weakest read in the film;
 *  9:16's rows sit on the dark pedestal). The chorus's `NEEDLE_BURN` recipe: the frame's foot burned down like a print, a
 *  full-width smooth falloff from `from` of the height to `full`, holding `k` of the night's deep to the bottom edge. It
 *  comes up over `fade` s from E's start (E is one move out of D, not a cut). `?cnv2eburn=k=0` = before */
const E_BURN: Record<string, number> = { k: 0.5, from: 0.66, full: 0.84, fade: 0.8 };
{
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('cnv2eburn') : null;
  if (q) for (const kv of q.split(';')) { const [kk, vv] = kv.split('='); if (kk in E_BURN) E_BURN[kk] = Number(vv); }
}
/** E: the nest drifts off from "dont" over this long */
const DRIFT = 1.6;
/** grade */
const GRADE_SPACE = { bloom: 0.34, halation: 0.18, vignette: 0.44, saturation: 0.9, contrast: 1.06 };

// ---------------------------------------------------------------- state
type Shot = 'A' | 'B' | 'C' | 'D' | 'E';
interface World {
  hill: CnWorld;
  him: Bird;
  her: Bird;
  sky: CnSky;
  field: Field;
  alien: THREE.Group;
  worlds: Record<'ring' | 'spiral' | 'lattice', AlienWorld>;
  mind: MindInstrument;
  trail: MindTrail;
  ray: MindTrail;
  nest: Nest;
  sun: THREE.DirectionalLight;
}
let W: World;
/** the pair's resting head points (setup): the A camera frames these, and each bird looks at the other's */
let rest: { him: THREE.Vector3; her: THREE.Vector3; himHead: THREE.Vector3; herHead: THREE.Vector3 };
let T: V2Times;
const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const AL = (v: THREE.Vector3) => v.clone().add(ALIEN_AT);

function starts(): Record<Shot, number> {
  return { A: T.t0, B: T.sky - CUT_LEAD, C: T.never2 - CUT_LEAD, D: T.ask - CUT_LEAD, E: T.knowing - CUT_LEAD };
}
const ORDER: Shot[] = ['A', 'B', 'C', 'D', 'E'];
function shotAt(t: number): Shot {
  const s = starts();
  let r: Shot = 'A';
  for (const k of ORDER) if (t >= s[k]) r = k;
  return r;
}
const shotStart = (s: Shot) => starts()[s];
const shotEnd = (s: Shot) => {
  const i = ORDER.indexOf(s);
  return i < ORDER.length - 1 ? starts()[ORDER[i + 1]] : T.t1;
};
const birdPos = (side: -1 | 1) => V3(side * A_BIRD_X, groundY(side * A_BIRD_X, A_BIRD_Z), A_BIRD_Z);
/** needle i's swing: 0 = still on the warm star (v1's dream), 1 = its own way */
/** each needle's turn in the sequence (a deterministic shuffle of all the needles) */
function turnSlot(slot: number, n: number) {
  const keys = Array.from({ length: n }, (_, j) => j).sort((a, b) => Math.sin((a + 1) * 12.9898 + ORDER_SEED) * 43758.5453 % 1 - Math.sin((b + 1) * 12.9898 + ORDER_SEED) * 43758.5453 % 1);
  return keys.indexOf(slot);
}
/** when needle `slot` (of n) starts turning */
function turnAt(slot: number, n: number) {
  const a = T.minds + B_START;
  const b = T.never2 - B_END - B_SWING;
  return a + (turnSlot(slot, n) / Math.max(1, n - 1)) * (b - a);
}
/** needle slot's swing: 0 = still on the warm star (v1's dream), 1 = its own way */
const swing = (t: number, slot: number, n: number) => smooth(seg(t, turnAt(slot, n), turnAt(slot, n) + B_SWING));
/** its line: full while aimed at the star, shrinking to a stub once it has turned */
const lineOf = (t: number, slot: number, n: number) => 1 - (1 - B_STUB) * smooth(seg(t, turnAt(slot, n) - 0.05, turnAt(slot, n) + B_STUB_TIME));
/** the nest's position (world) at time t */
function nestPos(t: number) {
  const up = easeInOutCubic(seg(t, T.ask - 0.05, T.know - 0.1));
  const local = NEST_FROM.clone().lerp(NEST_SPOT, up);
  // after "don't" it drifts away, ignored, slowly turning
  const d = smooth(seg(t, T.dont, T.dont + DRIFT));
  local.add(V3(-1.6 * d, -0.9 * d * d, -1.2 * d));
  local.y += 0.025 * Math.sin(t * 1.3);
  return AL(MIND_AT).add(local);
}

/** A: builder A's profile framing of the pair at time t */
function aProfile(ctx: SectionCtx, t: number) {
  const P = ctx.cin.portrait;
  const u = smooth(seg(t, shotStart('A'), shotEnd('A')));
  const pc = profileShot(ctx.cin, [rest.him, rest.her], { az: lerp(A_AZ[0], A_AZ[1], u), height: A_HEIGHT, dist: (P ? A_DIST.p : A_DIST.l) * (1 - 0.06 * u), fov: P ? A_FOV.p : A_FOV.l });
  // framed on where their heads REST (not their moving heads: a camera keyed to a turning head pops)
  const heads = rest.himHead.clone().lerp(rest.herHead, 0.5);
  pc.target.copy(heads).add(V3(0, P ? A_AIM_Y.p : A_AIM_Y.l, 0));
  return pc;
}

// ---------------------------------------------------------------- cameras
interface Cam {
  pos: THREE.Vector3;
  tgt: THREE.Vector3;
  fov: number;
  focus?: number;
  ap: number;
}
function camFor(ctx: SectionCtx, s: Shot, t: number): Cam {
  const P = ctx.cin.portrait;
  const a = shotStart(s);
  const b = shotEnd(s);
  const u = seg(t, a, b);
  switch (s) {
    case 'A': {
      // builder A's profile two-shot of the pair, closer than v1's; a slow drift round them
      const pc = aProfile(ctx, t);
      return { pos: pc.pos, tgt: pc.target, fov: pc.fov, focus: pc.pos.distanceTo(W.her.headWorld()), ap: pc.aperture };
    }
    case 'B': {
      const k = easeInOutCubic(u);
      const end = P ? B_TO.clone().multiplyScalar(B_PORTRAIT_BACK) : B_TO;
      const start = P ? B_FROM.clone().multiplyScalar(B_PORTRAIT_BACK) : B_FROM;
      const S = FIELD.nestScale;
      const pos = fieldToWorld(FIELD.nest.clone().add(start.clone().lerp(end, k).multiplyScalar(S)));
      const tgt = fieldToWorld(FIELD.nest.clone().add(V3(0, 0.15 * S, 0)));
      return { pos, tgt, fov: P ? 58 : 40, focus: pos.distanceTo(tgt), ap: 0 };
    }
    case 'C': {
      const k = easeInOutCubic(u);
      const pos = AL((P ? C_FROM_P : C_FROM).clone().lerp(P ? C_TO_P : C_TO, k));
      const tgt = AL(C_FROM_TGT.clone().lerp(C_TO_TGT, smooth(k)));
      return { pos, tgt, fov: P ? C_FOV.p : C_FOV.l, focus: 14, ap: 0 };
    }
    case 'D': {
      const m = AL(MIND_AT);
      const k = easeInOutCubic(u);
      const pos = m.clone().add((P ? D_CAM_P : D_CAM).clone().add(V3(0.15 * (1 - k), 0, 0.25 * (1 - k))));
      // a small kick when it answers
      pos.add(shake(t * 3, D_ANSWER_KICK * hit(t, T.once, 0.15), 3));
      const tgt = m.clone().add(P ? D_TGT_P : D_TGT);
      return { pos, tgt, fov: P ? D_FOV.p : D_FOV.l, focus: pos.distanceTo(m.clone().add(V3(-0.4, 0.5, 0.2))), ap: 0.01 };
    }
    default: {
      // E: push in on the needle; it never twitches
      const m = AL(MIND_AT);
      const k = easeInOutCubic(seg(t, a, a + 2.2));
      const pos = m.clone().add((P ? D_CAM_P : D_CAM).clone().lerp(P ? E_CAM_P : E_CAM, k));
      const tgt = m.clone().add((P ? D_TGT_P : D_TGT).clone().lerp(P ? E_TGT_P : E_TGT, k));
      return { pos, tgt, fov: P ? D_FOV.p : D_FOV.l, focus: pos.distanceTo(W.mind.anchor('needle')), ap: 0.012 };
    }
  }
}

// ---------------------------------------------------------------- the section
const section: CinemaSection = {
  async setup(ctx) {
    T = v2Times(ctx);
    const cin = ctx.cin;
    // ---- A: the hill
    const hill = new CnWorld(cin, { stones: 24, fireflies: 90 });
    await hill.ready;
    ctx.group.add(hill.group);
    const him = new Bird('him', { env: cin.envMap });
    const her = new Bird('her', { env: cin.envMap });
    await Promise.all([him.ready, her.ready]);
    ctx.group.add(him.group, her.group);
    // ---- out there
    const sky = new CnSky(cin);
    ctx.group.add(sky.mesh);
    const field = await Field.build(cin);
    ctx.group.add(field.group);
    // ---- the alien set
    await compassReady();
    const env = moonEnv(cin.renderer);
    const alien = new THREE.Group();
    alien.position.copy(ALIEN_AT);
    ctx.group.add(alien);
    const mk = (k: 'ring' | 'spiral' | 'lattice') => {
      const a = new AlienWorld(k, env, { radius: C_WORLDS[k].r });
      a.group.position.copy(C_WORLDS[k].at);
      alien.add(a.group);
      return a;
    };
    const worlds = { ring: mk('ring'), spiral: mk('spiral'), lattice: mk('lattice') };
    const mind = new MindInstrument({ variant: 'alien' });
    mind.setEnv(env, 1);
    await mind.ready;
    mind.group.position.copy(MIND_AT);
    mind.group.scale.setScalar(MIND_SCALE);
    mind.group.rotation.set(0.32, -0.35, 0);
    alien.add(mind.group);
    const trail = new MindTrail(cin.lensUniforms, { color: CN.moon, width: 4, head: 1 });
    ctx.group.add(trail.mesh);
    const ray = new MindTrail(cin.lensUniforms, { color: CN.moon, width: 3, head: 1.2 });
    ctx.group.add(ray.mesh);
    const nest = new Nest({ n: 4, env: cin.envMap, seed: 7, light: false });
    nest.group.scale.setScalar(NEST_SCALE);
    ctx.group.add(nest.group);
    const sun = new THREE.DirectionalLight(new THREE.Color('#e8eeff'), 2.2);
    sun.position.copy(ALIEN_SUN).multiplyScalar(40);
    alien.add(sun, sun.target);
    const amb = new THREE.HemisphereLight(0x1d2740, 0x06080d, 0.5);
    alien.add(amb);
    W = { hill, him, her, sky, field, alien, worlds, mind, trail, ray, nest, sun };
    // the pair's resting heads (lying, gazing up), for the camera's framing and their looks at each other
    W.him.pose({ t: T.t0, pos: birdPos(-1), yaw: A_YAW, action: 'lie' });
    W.her.pose({ t: T.t0, pos: birdPos(1), yaw: A_YAW, action: 'lie' });
    rest = {
      him: W.him.headWorld().lerp(W.him.chestWorld(), 0.4),
      her: W.her.headWorld().lerp(W.her.chestWorld(), 0.4),
      himHead: W.him.headWorld(),
      herHead: W.her.headWorld(),
    };
  },

  update(ctx, sub: SubFrame) {
    const t = sub.t;
    const cin = ctx.cin;
    const s = shotAt(sub.frameT);
    cin.scene.background = new THREE.Color(0x000000);
    const onHill = s === 'A';
    if (onHill) {
      // she turns her head to him on "Oh"; he stays on the sky a beat, then glances back
      const turn = smooth(seg(t, T.oh - A_TURN_LEAD, T.oh + 0.3));
      const back = smooth(seg(t, T.think, T.think + 0.4));
      // each head turn is a blend from the sky gaze to the other's head (it used to snap at the turn's
      // start, and the camera, framed on their heads, popped with it)
      const herLie: BirdPose = { t, pos: birdPos(1), yaw: A_YAW, action: 'lie' };
      const himLie: BirdPose = { t, pos: birdPos(-1), yaw: A_YAW, action: 'lie' };
      W.her.poseBlend(herLie, { ...herLie, look: rest.himHead }, turn);
      W.him.poseBlend(himLie, { ...himLie, look: rest.herHead }, back);
    }
    // ---- camera (the skies ride on it)
    const cam = camFor(ctx, s, t);
    cin.shot(cam.pos, cam.tgt, { fov: cam.fov, focus: cam.focus ?? cam.pos.distanceTo(cam.tgt), aperture: cam.ap });
    const dbg = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('cncam') : null;
    if (dbg) {
      const v = dbg.split(',').map(Number);
      cin.shot(V3(v[0], v[1], v[2]), V3(v[3], v[4], v[5]), { fov: v[6] ?? 30, aperture: v[7] ?? 0 });
    }
    W.hill.group.visible = W.him.group.visible = W.her.group.visible = onHill;
    W.sky.mesh.visible = !onHill;
    W.field.group.visible = s === 'B';
    W.alien.visible = s === 'C' || s === 'D' || s === 'E';
    W.trail.mesh.visible = s === 'E';
    W.ray.mesh.visible = s === 'D';
    W.nest.group.visible = s === 'D' || s === 'E';
    W.mind.group.visible = s === 'D' || s === 'E';
    const G = cin.grade;
    Object.assign(G, NIGHT_GRADE);
    if (onHill) {
      const ph = birdPos(-1);
      const pr = birdPos(1);
      const u = seg(t, shotStart('A'), shotEnd('A'));
      const sight = aProfile(ctx, t).clear;
      void u;
      W.hill.update(cin, { t, sub, grassAt: { x: 0, z: 0 }, clear: [{ x: ph.x, z: ph.z, r: 0.15, press: 1 }, { x: pr.x, z: pr.z, r: 0.15, press: 1 }, ...sight], shadowAt: { x: 0, z: 0 }, shadowSize: 1.2, wind: 0.7, dew: A_DEW, sky: { cool: 0.5 } });
      return;
    }
    Object.assign(G, GRADE_SPACE);
    if (s === 'B') {
      // the sky cools as the needles leave the warm star
      const cool = smooth(seg(t, T.minds, T.cared + 0.4));
      W.sky.update(cin, t, { space: 1, moons: 0, glow: 0, defocus: 0.15, cool }, sub);
      const nF = FLOCK.length;
      const nW = FIELD.worlds.length - B_FLYBY;
      const n = nW + nF;
      W.field.pose(t, cin, {
        warm: 1 - 0.8 * cool,
        toward: (i) => (i >= B_FLYBY ? 1 - swing(t, i - B_FLYBY, n) : 1),
        line: (i) => (i >= B_FLYBY ? lineOf(t, i - B_FLYBY, n) : 0),
        stones: 1,
        star: 1 - 0.35 * cool,
        dials: 1,
        flock: 1,
        flockToward: (i) => 1 - swing(t, nW + i, n),
        flockLine: (i) => lineOf(t, nW + i, n),
      });
      G.saturation = lerp(GRADE_SPACE.saturation, 0.78, cool);
      G.gain = [lerp(1, 0.94, cool), 1, lerp(1, 1.06, cool)];
      return;
    }
    // ---- the alien set (C, D, E)
    W.sky.update(cin, t, { space: 1, moons: 0, glow: 0, defocus: s === 'C' ? 0.15 : 0.5, cool: 1, exposure: s === 'C' ? 1 : 0.8 }, sub);
    const sunW = ALIEN_SUN.clone();
    const builtAt = smooth(seg(t, T.built - 0.15, T.built + 1.0));
    W.worlds.ring.update(t, { sun: sunW, built: 1, lights: 1 });
    W.worlds.spiral.update(t, { sun: sunW, built: s === 'C' ? 0.45 + 0.55 * builtAt : 1, lights: s === 'C' ? builtAt : 1 });
    W.worlds.lattice.update(t, { sun: sunW, built: s === 'C' ? 0.35 + 0.65 * builtAt : 1, lights: s === 'C' ? builtAt : 1 });
    if (s === 'D' || s === 'E') {
      // the mind: its needle on its own heading, dead still (twitch 0), whatever it's asked
      const head = W.mind.anchor('needle').addScaledVector(MIND_HEADING, 40);
      W.mind.update(t, { wantsAt: head, smart: 0.9, twitch: 0, glow: 1, kick: hit(t, T.once, 0.25), sway: 0.06 });
      // the nest: up to the mind, then (on "once") its four stones snap into two rows of two
      W.nest.group.position.copy(nestPos(t));
      W.nest.group.rotation.set(0.55, 0.4 + 0.15 * Math.sin(t * 0.4), 0);
      const done = 2 * smooth(seg(t, T.once, T.once + SNAP));
      W.nest.update({ t, count: 4, glow: 0, cool: 1, grid: { rows: 2, cols: 2, done }, gridAt: GRID_AT, gridGap: GRID_GAP, rim: 1 - 0.5 * smooth(seg(t, T.once, T.once + SNAP)) });
      // its look: a quick ray from the dial to the nest on "know", gone by "once"
      if (s === 'D') {
        const from = W.mind.anchor('dial');
        const to = W.nest.centreWorld();
        W.ray.setPoints([from, from.clone().lerp(to, 0.5), to]);
        const r = smooth(seg(t, T.know, T.know + RAY_LEN));
        W.ray.update({ draw: r, tail: smooth(seg(t, T.once - 0.05, T.once + 0.35)), bright: 2.6 });
      }
      // E: its trail runs on along its own heading
      if (s === 'E') {
        // from just outside the glass, along the needle's heading
        const from = W.mind.anchor('needle').addScaledVector(MIND_HEADING, 0.32).add(V3(0, 0.05, 0));
        W.trail.setPoints([from, from.clone().addScaledVector(MIND_HEADING, 3), from.clone().addScaledVector(MIND_HEADING, 9).add(V3(0, 0.6, 0)), from.clone().addScaledVector(MIND_HEADING, 22).add(V3(0, 2.5, 0))]);
        W.trail.update({ draw: smooth(seg(t, T.they - 0.2, T.count + 0.3)), bright: 3.2, width: 6 });
      }
    }
  },

  hud(ctx, t) {
    const cin = ctx.cin;
    const c = cin.hud;
    const P = cin.portrait;
    const s = shotAt(t);
    const k = P ? 1.3 : 1.05;
    if (s === 'D' || s === 'E') {
      // the question (at the nest's spot), then the instant answer over the 2 × 2 square it makes
      const spot = cin.project(AL(MIND_AT).add(NEST_SPOT.clone().multiplyScalar(MIND_SCALE)));
      const qa = smooth(seg(t, T.ask, T.ask + 0.3)) * (1 - smooth(seg(t, T.once - 0.05, T.once + 0.1)));
      if (qa > 0.01) v2Chip(c, P ? cin.W * D_CHIP_X_P : spot.x, spot.y - 120 * k, V2.ask.q, [], qa, { k: P ? D_ASK_K_P : k, align: 'center' });
      // gone just before the cut to the needle (E), so the verdict owns the frame
      const aa = smooth(seg(t, T.once, T.once + 0.12)) * (1 - smooth(seg(t, T.knowing - 0.35, T.knowing - 0.1)));
      if (aa > 0.01) {
        // the mathematician's hairline box round the square
        const grid = { rows: 2, cols: 2 };
        const g = [0, 1, 2, 3].map((i) => cin.project(W.nest.gridWorld(i, grid, GRID_GAP, GRID_AT)));
        const pad = 34 * k;
        const x0 = Math.min(...g.map((p) => p.x)) - pad;
        const x1 = Math.max(...g.map((p) => p.x)) + pad;
        const y0 = Math.min(...g.map((p) => p.y)) - pad;
        const y1 = Math.max(...g.map((p) => p.y)) + pad;
        c.save();
        c.globalAlpha = aa * 0.85;
        c.strokeStyle = CN.note;
        c.lineWidth = 1.4;
        c.setLineDash([6, 5]);
        c.strokeRect(x0, y0, (x1 - x0) * Math.min(1, aa * 1.4), (y1 - y0) * Math.min(1, aa * 1.4));
        c.restore();
        v2Chip(c, P ? cin.W * D_CHIP_X_P : (x0 + x1) / 2, y0 - 22 * k, V2.ask.answer, [V2.ask.verdict], aa, { k: k * 1.25, align: 'center', kicker: V2.ask.speed });
      }
    }
    if (s === 'E' && !P && E_BURN.k > 0) {
      // the frame's foot burned down under the read-along (E_BURN; drawn first, under the notes)
      const kb = E_BURN.k * smooth(seg(t, shotStart('E'), shotStart('E') + E_BURN.fade));
      const y0 = cin.H * E_BURN.from;
      const y1 = cin.H * E_BURN.full;
      const g = c.createLinearGradient(0, y0, 0, y1);
      // a smooth (ease-in-out) ramp, sampled, so the falloff has no visible start or end line
      for (let i = 0; i <= 8; i++) { const u = i / 8; g.addColorStop(u, `rgba(3,5,10,${(kb * u * u * (3 - 2 * u)).toFixed(4)})`); }
      c.save();
      c.fillStyle = g;
      c.fillRect(0, y0, cin.W, y1 - y0);
      c.fillStyle = `rgba(3,5,10,${kb.toFixed(4)})`;
      c.fillRect(0, y1, cin.W, cin.H - y1);
      c.restore();
    }
    if (s === 'E') {
      // the verdict: KNOWS ✓ · CARES ✗
      const ka = smooth(seg(t, T.knowing, T.knowing + 0.25));
      const ca = smooth(seg(t, T.caring, T.caring + 0.25));
      const vx = P ? cin.W / 2 : cin.W / 2;
      const vy = P ? 360 : 190;
      v2Chip(c, vx, vy, V2.verdict.knows, [], ka, { k: k * 1.5, align: 'right', tick: 'yes', gapRight: 20 });
      v2Chip(c, vx, vy, V2.verdict.cares, [], ca, { k: k * 1.5, align: 'left', tick: 'no', gapLeft: 20 });
    }
  },

  lyrics(ctx): LyricLook {
    const P = ctx.cin.portrait;
    return { theme: 'night', place: P ? 0.86 : 'low', scale: P ? 0.95 : 1, width: 0.9 };
  },
};
export default section;
