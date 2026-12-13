import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Cinema } from '../cinema.ts';
import { fitText, drawFitted } from '../kit/fit.ts';
import { loadFonts } from '../../motion/fonts.ts';
import { PC } from '../songs/pc/palette.ts';
import { PC_CORE } from '../songs/pc/copy.ts';
import { NOISE } from '../glsl/common.glsl.ts';

/**
 * THE CORE CUTAWAY (No. 14 "Prompt Critical", builder C; docs/storyboard-14.md › The look, V2, BUILD).
 * The only way to see inside the reactor: a sectioned engineering model under glass, like a museum cutaway.
 * Half a cylinder of stacked graphite blocks, cut through its axis so the cut face looks at the viewer. Across
 * the face run vertical channels: FUEL channels (a fuel rod in cooling water that can boil away to steam) and
 * BRAKE-ROD channels (a long dark absorber that swallows sparks, ending in a red SPEED-UP TIP). A steel upper
 * plate on top (it lifts and turns over in the drop), a lower plate and supports below, glass guide tubes and a
 * drive gantry above for the withdrawn rods, a lacquered plinth with an engraved brass plate, a glass case.
 * Inside, sparks fly through the cut face (white fast ones, a few blue slow ones), thick where the reaction is
 * strong and gone where a brake swallows them; the graphite glows with a heat map of the same reaction.
 *
 *   import { PcCore, CORE } from '../../../heroes/pc-core.ts';
 *   const core = await PcCore.create(ctx.cin);     // setup(): ~0.3 s
 *   ctx.group.add(core.group);                       // UNITS: cm. Origin on the floor under the model, x across
 *                                                     // the cut face, +y up, +z out of the cut face (the face is the
 *                                                     // plane z = 0). Scale the group (e.g. 0.01 for metres).
 *   update(ctx, sub) → core.pose(sub.t, { power: 1, rods: 0.3, water: 1, … })   // EVERY sub-frame, pure in t
 *
 * core.pose(t, state) — state is a Partial<CoreState>; anything left out takes CORE_DEFAULT. All values are
 * plain numbers chosen by the caller from its own word times (pure functions of time; no stored history).
 *   power     reaction strength: 0 cold · 1 normal running · 2–3 climbing · 6+ runaway. Drives the spark
 *             density and the heat map (the local reaction = power × the brakes and boosts below)
 *   bias      where the reaction pools vertically: −1 at the BOTTOM (that night: xenon on top; the bottom quarter
 *             glows like embers even at low power) · 0 even · +1 top
 *   glow      how strongly the graphite shows the heat map (0 plain graphite · 1 default · 2 bright)
 *   whiteHot  0..1 a white-hot front climbing from the bottom (1 = the whole core white; the drop)
 *   water     cooling water left in the fuel channels: 1 full (the brake is ON) … 0 boiled away (brake OFF).
 *             A number = every channel; an array = per fuel channel (CORE.fuel.length, left to right).
 *             The liquid fills from the bottom up to that fraction; steam fills the rest
 *   boil      0..1 bubbles rising in the water (number or per fuel channel)
 *   rods      brake-rod insertion: 0 = fully OUT (the brake above the core, the red tip IN the top of the core)
 *             … ≈0.7 (the tip down in the bottom of the core) … 1 = all the way IN (the brake fills the core,
 *             the tip out below it). See rodY(). A number = every rod; an array = per face rod
 *             (CORE.rods.length, left to right). Rods behind the face follow `rodsBack` (default: the mean)
 *   rodsBack  insertion of the rods seen in the back rows above the plate (default: mean of `rods`)
 *   flare     strength of the red tips' speed-up (1 default; the sparks and glow around a tip flare)
 *   xenon     0..1 the grey xenon blanket across the TOP third of the core: a thick grey haze in soft layers
 *             round the rods (XE_BODY) with a soft billowing lower edge; the sparks die out inside it
 *   plate     { lift (cm up), tilt (rad, about x: turning over), roll (rad, about z) } of the upper plate and
 *             everything on it (guide tubes, gantry)
 *   pop       0..1 the guide tubes / channel tops jump loose from the plate (staggered, deterministic)
 *   steam     0..1 steam pouring out of the top of the core (the drop): a raymarched cloud (jets out of the channel
 *             tops merging into billows that rise, spread and thin into wisps), lit from below by the core's own
 *             glow (white when whiteHot), shadowed by the plate, dimmed with the scene's ambient fill; with the glass
 *             case on (glass > 0.5) it stays inside the case. Its height, rise speed, density and light: STEAM_*
 *   shake     cm of jitter on the whole model (deterministic in t)
 *   sparks    spark density multiplier (1 default; 0 none)
 *   glass     0..1 the glass case (1 on; fade it for macro shots)
 *   lit       0..1 the case light, the brass plate's gleam, the water's and xenon's own light (the room's lights
 *             failing: 0)
 *   frame     0..1 the drive gantry over the plate (brass posts, rail, drums) and the glass guide tubes; 0 hides
 *             them (the case's own posts go with glass 0)
 *
 * core.shadows(cast, receive)  opaque meshes cast/receive the room's soft shadows (on by default)
 *
 * Reading the model (core-local cm; turn into world with core.group.localToWorld(v.clone())):
 *   CORE                         every dimension (R, H, y0, y1, pitch, channel x positions, fuel/rod channel lists)
 *   core.anchor(name, i?)        FIXED points: 'center' (the cut face's middle), 'bottom' (the hot zone, low on the
 *                                face), 'top' (the xenon band), 'plate' (the plate's resting centre), 'face' (=center),
 *                                'case' (the whole model's middle), 'label' (the plinth's brass plate),
 *                                'rod' (rod i's channel at mid-height), 'rodTop' (rod i where it enters the core),
 *                                'rodBottom' (rod i at the core's bottom), 'channel' (fuel channel i at mid-height)
 *   core.tip(i, rods) → Vector3  rod i's red tip centre for an insertion value (moving; for focus and labels)
 *   core.reaction(x, v) → number the local reaction at face point (x cm, v 0..1 up the core) for the last pose
 *   core.view(name, aspect, i?)  a framing { pos, target, fov } in core-local cm: 'case', 'face', 'top', 'bottom',
 *                                'rod' (rod i close, absorber and tip), 'plate', 'water' (fuel channel i)
 *   core.rodY(u) → { tipBottom, tipTop, absBottom, absTop }   (cm) where the parts of a rod are at insertion u
 *
 * Words: PC_CORE in copy.ts (builder C's block). Owner: builder C. Stable API; it only grows.
 */

// ---------------------------------------------------------------- dimensions (cm)
const N = 11;
const R = 40;
const PITCH = (2 * R) / N;
export const CORE = {
  /** core radius: the cut face is 2R wide */
  R,
  /** graphite stack height */
  H: 50,
  /** the core's bottom and top (cm above the floor) */
  y0: 25,
  y1: 75,
  /** channels across the cut face, and their spacing */
  n: N,
  pitch: PITCH,
  /** a channel's radius (the groove in the cut face) */
  rc: 0.24 * PITCH,
  /** channel centres across the face (x, cm), left to right */
  x: Array.from({ length: N }, (_, i) => -R + PITCH * (i + 0.5)),
  /** which channel indices hold brake rods (face rod 0..4, left to right); the rest are fuel channels */
  rodCh: [1, 3, 5, 7, 9],
  /** fuel channel indices (left to right) */
  fuel: [] as number[],
  /** face rods (channel index per rod) */
  rods: [] as number[],
  /** graphite block height (4 per column) */
  block: 12.5,
  /** the red speed-up tip's length, the steel coupling above it, the absorber (= H) */
  tipL: 15,
  coupling: 0.8,
  /** the brake rod's radius */
  rodR: 0.2 * PITCH,
  /** plates */
  plateT: 8,
  plateR: R + 3.5,
  lowerT: 4,
  /** plinth (floor to its top) and its footprint */
  plinthH: 9,
  plinthW: 118,
  plinthD: 72,
  /** the drive gantry's top, the glass case's top */
  gantry: 152,
  caseTop: 160,
};
CORE.fuel = CORE.x.map((_, i) => i).filter((i) => !CORE.rodCh.includes(i));
CORE.rods = CORE.rodCh.slice();

/**
 * Where the model stands in builder A's control room (room = world, metres; the benchboard's face is z = 0
 * facing +z): on the hall floor right of the specimen window, clear of the desk, its cut face toward +z so the
 * board and its lamps sit behind it. Shared by v2 (C) and the build/drop (D), so the drop's wide matches:
 *   const core = await PcCore.create(ctx.cin, { stand: CORE_AT.stand });
 *   core.group.position.set(CORE_AT.x, CORE_AT.y, CORE_AT.z); core.group.scale.setScalar(CORE_AT.scale);
 */
export const CORE_AT = { x: 4.4, y: 0, z: 1.8, scale: 0.01, stand: 60 };

export interface CoreOpts {
  /** a steel display stand under the plinth, this tall (cm; default 0 = the plinth sits at the origin) */
  stand?: number;
}

export interface CoreState {
  power: number;
  bias: number;
  glow: number;
  whiteHot: number;
  water: number | ArrayLike<number>;
  boil: number | ArrayLike<number>;
  rods: number | ArrayLike<number>;
  rodsBack?: number;
  flare: number;
  xenon: number;
  plate: { lift: number; tilt: number; roll?: number };
  pop: number;
  steam: number;
  shake: number;
  sparks: number;
  glass: number;
  lit: number;
  /** 0 hides the drive gantry over the plate (its brass posts, rail, drums) and the glass guide tubes */
  frame: number;
  /** 0..1 the upper plate scorched by the blast (the drop): blackened steel, its heads burnt dark, the core's heat glowing
   *  dull orange in its cut edge; the core's uplight rims it (sweep 9: thrown up pale and matt with its heads in rows, it read
   *  as a colander) */
  scorch: number;
  /** 0..1 (sweep 10 round 11, BLAST11; the drop's D1-D3 shots set 1, everything else leaves it unset = 0): the blast's
   *  smoke lit from below by the fire and the lid's cut edge glowing at its lower edge. 0 draws exactly as before */
  blast11?: number;
}
/** the scorched plate: its steel blackened (colour, roughness, metalness), the heads, the glow in its edge and underside */
const SCORCH = { steel: '#141211', rough: 0.78, metal: 0.35, heads: '#0b0a09', glow: '#ff4a12', glowAmt: 0.22, cut: '#1e1714' };
export const CORE_DEFAULT: CoreState = {
  power: 1,
  bias: 0,
  glow: 1,
  whiteHot: 0,
  water: 1,
  boil: 0,
  rods: 0.35,
  flare: 1,
  xenon: 0,
  plate: { lift: 0, tilt: 0, roll: 0 },
  pop: 0,
  steam: 0,
  shake: 0,
  sparks: 1,
  glass: 1,
  lit: 1,
  frame: 1,
  scorch: 0,
};

// ---------------------------------------------------------------- the physics of the picture (tweakables)
/** the museum case light's intensity at lit = 1 (candela, for the model at metre scale 0.01) */
const CASE_LIGHT = 3.2;
/** the heat map's level for a given reaction (1 = running normally shows a dull ember red) */
const HEAT_SHOWN = 0.62;
/** white-hot (the drop): the heat the white front carries (above the usual 4: only the joints and grooves darken
 *  against the faces, so the blocks keep their form; brightness and colour stay as at 4) */
const HEAT_WHITE = 5.6;
/** …and how bright the joints and grooves stay against the faces there (× their glow) */
const HEAT_SEAM = 0.08;
/** above 3.2 (white-hot) the glow climbs this much per unit of heat (mv-14: 5 clipped the white bottom flat, and its
 *  bloom washed the blocks away; lower keeps it white with its block edges) */
const WHITE_AMP = 3.2;
/** the cut face when it runs hot: the crust's mottling (per cm), its dark and bright levels, how much of it stays once
 *  white-hot (the white burns through it), the crack network's cell (cm) and how bright the cracks glow */
const FACE_CRUST = { mottleScale: 0.13, low: 0.14, range: 0.8, whiteKeep: 0.8, crackScale: 4.2, crack: 1.25 };
/** the rods' finish (sweep 7): the absorber sleeve's metalness and roughness, the red tip's enamel roughness under
 *  its clear lacquer and the lacquer's roughness (lower = a crisper gleam down the rod in a key light), and the
 *  enamel's depth (× PC.red: the full red clipped flat in a key light, its round lost) */
const ROD_FINISH = { absMetal: 0.72, absRough: 0.3, tipRough: 0.42, tipCoat: 0.12, tipShade: 0.62 };
/** the graphite blocks' chamfer (cm): the edges and the groove's lips catch a raking light as fine bright lines */
const BLOCK_CHAMFER = 0.34;
/** the curved shell's blocks (sweep 7: it was one smooth glowing sheet, and it read the heat at the core's bottom
 *  row over its whole height, so as the core cooled in D4 it stayed a flat orange slab): staves `stave` cm wide round
 *  the curve in courses of CORE.block, brick-bonded; their joints `joint` cm wide, dark in the albedo (`dark`) and,
 *  like the face's joints, glowing from within (`jointCool`: their glow where the shell runs cool, × the warm one);
 *  the blocks' faces a cooling crust with an ember's glow (`ember`, the cut face's blocks show 0.04), mottled
 *  (`mottle`), hotter patches showing through where it runs warm (`patch`), crazed with fine glowing cracks (`crack`:
 *  their glow × the joints'; `crackScale` cm across a crack cell) */
const SHELL = { stave: 7.27, joint: 0.24, dark: 0.45, ember: 0.16, jointCool: 0.7, mottle: 0.5, patch: 0.35, crack: 0.85, crackScale: 9 };
/** the water's look (sweep 7: it read as flat saturated blue strips): `deep` the colour × at the bottom of the column
 *  (the surface keeps 1: light comes in from the top, so the water deepens below it); `bore` how dark the curve of the
 *  bore goes at the channel's edges; `lip` the bright thin lines just inside each edge (the liner's lip seen through
 *  the water); `glow` the face's own light (× the old 0.35; the room and the key shape it now) */
const WATER_LOOK = { deep: [0.5, 0.62, 0.82] as const, bore: 0.72, lip: 0.5, glow: 0.55 };
/** how much full water brakes the reaction next to a fuel channel (0..1) */
const WATER_BRAKE = 0.42;
/** how hard an inserted absorber swallows sparks next to it (0..1) */
const ABSORB = 0.94;
/** how much a red tip boosts the reaction next to it (× flare) */
const TIP_BOOST = 1.8;
/** a rod's sideways reach (in channel pitches) */
const ROD_REACH = 1.15;
/** the xenon blanket's depth (fraction of the core from the top) and how much it swallows */
const XE_DEPTH = 0.34;
const XE_ABSORB = 0.9;
/** the xenon's body (sweep 7: one flat grey card on the face, its top and sides cut straight, read as a card at an
 *  angle): `z` the depths of its soft layers (cm; behind the face they fill the channels round the rods, in front
 *  they veil the face, so the rods sit IN it, as in a gas), each layer's opacity at full xenon, the feathering of its
 *  sides and top (share of the plane), and how strongly its billows take the case light from the upper left */
const XE_FIX10 = !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('fix10') === '0');
/** (sweep 10 round 3: `foot` is how far below its edge the haze thins out, a share of the plane, and `billow` how far that
 *  edge wanders; at 0.14 / 0.12 with alpha 0.46 it read as a flat grey slab with a ruled lower edge, a compositing
 *  error. Now it thins out downward over twice the distance, hangs unevenly, and the rods show through it.
 *  `&fix10=0` = the slab) */
const XE_BODY = XE_FIX10
  ? { z: [-1.2, -0.5, 0.2, 0.9, 1.6], alpha: 0.37, side: 0.06, top: 0.08, relief: 9, foot: 0.27, billow: 0.22 }
  : { z: [-1.2, -0.5, 0.2, 0.9, 1.6], alpha: 0.46, side: 0.06, top: 0.08, relief: 9, foot: 0.14, billow: 0.12 };
/** THE HAZE AS A GAS (sweep 10 round 6; `&haze12=0` = before). In the stall's close shot (149.8-151.8) the leftovers
 *  were an even grey veil over the model's top half: a band. Now the same layers pool: `puff` is how far the veil thins
 *  between its clumps (0 = even, 1 = down to `thin` of its weight), `wisp` how far fine tendrils hang off its lower edge
 *  (share of the plane), `front` the weight of the layers in front of the cut face against those behind it (the rods
 *  and the blue channels stay readable through it), `top` how much more of the case light its upper side takes than its
 *  underside (1 = even), and `warm` the ember glow from the hot bottom on its underside (linear RGB at full haze). */
const XE_GAS12 = !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('haze12') === '0');
const XE_GAS = XE_GAS12
  ? { puff: 0.8, thin: 0.42, wisp: 0.12, front: 0.74, top: 1.5, warm: [0.085, 0.026, 0.012] as const }
  : { puff: 0, thin: 1, wisp: 0, front: 1, top: 1, warm: [0, 0, 0] as const };
/** sparks: slots, and the fraction of slots alive at reaction 1 */
const SPARKS_N = 900;
const SPARK_DENSITY = 0.32;
/** a slow spark hangs in place for this much of its life before it flies */
const SLOW_HANG = 0.72;
/** the chance a fast spark that flies into a channel's water is caught there (the water brake, made visible) */
const WATER_CATCH = 0.6;
/** one spark in this many is a slow (blue) one */
const SLOW_EVERY = 28;
/**
 * the steam cloud out of the top (`steam`, the drop): its height above the core's top (cm) at steam 0 → 1; how fast it
 * rises (cm/s at steam 0, and the extra at 1); how thick it is (extinction per cm at full density × steam); the core's
 * light on it (× the core's own glow colour from its heat map) and how far that light reaches (cm); the soft glow of
 * light diffusing through the thick of it; the room's fill on it (× the scene's hemisphere/ambient lights)
 */
const STEAM_TOP = [25, 90];
const STEAM_RISE = [16, 26];
const STEAM_SIGMA = 0.075;
const STEAM_LIGHT = 1.75;
const STEAM_REACH = 36;
const STEAM_MS = 0.3;
const STEAM_AMB = 0.07;
/** (sweep 10 round 3; `&boom10=0` = before) the drop's cloud read as cotton: one beige brightness from its underside to
 *  its top. Now the core's light on it falls off sooner (`reach` cm, was STEAM_REACH), less of it diffuses through the
 *  thick of the cloud (`ms`, was STEAM_MS), so the underside is hot and the body above it is in its own shade, and the
 *  top takes a dim cool grey from the room (`cool`, linear RGB at full steam) instead of going to nothing. `thick` × the
 *  cloud's extinction: with the board lit behind it (build.ts BOOM.room) a thin cloud was lost; a thicker one hides the
 *  board behind it, as smoke does */
const STEAM10 = !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('boom10') === '0')
  ? { reach: 30, ms: 0.22, cool: [0.06, 0.058, 0.062], thick: 1.45 }
  : { reach: STEAM_REACH, ms: STEAM_MS, cool: [0, 0, 0], thick: 1 };
/** the cloud's pattern rises at ONE speed (cm/s; sweep 10 round 4, `&fix11=0` = before). The speed was
 *  STEAM_RISE[0] + STEAM_RISE[1] × steam, multiplied by the film's time in the shader: whenever the amount of steam
 *  changed, the whole pattern slid by (time × the change), 56 cm in one frame at 183.8 s, so through every ramp of the
 *  drop each frame drew a different cloud (at 183.80-183.87 a thin one: the smoke vanished for two frames and came
 *  back whole). At a steady speed the amount only changes the cloud's height and thickness */
const STEAM_RISE_STEADY = !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('fix11') === '0') ? 27 : 0;
/** the white-hot core's light on the steam (linear RGB × brightness; PC.heatWhite's warm white) */
const STEAM_WHITE = [3.6, 2.35, 1.3];
/** Sweep 10 round 11 (`&pcblast11=0` = before; only where the state's `blast11` is 1: build's D1-D3, 179.41-186.25): the
 *  blast's smoke read as one pale tone and the lid as a flat red bar. Now the smoke is lit from below by the fire:
 *  - `foot` / `top`: the fire's light on the cloud at its foot and at its top (× before), `pow` how fast it falls with height
 *    (lower = sooner); `warm` the extra colour of the fire at the foot (linear RGB ×, fading to 1 at the top);
 *  - `shadow`: × the cloud's own shadow toward the fire (higher = darker bodies behind the lit undersides);
 *  - `near`: the fire's light on the billows nearest the camera (× at `n1` cm toward the camera from the core's axis,
 *    1 at `n0`): nearer billows darker against the lit ones behind them;
 *  - `cool`: the dim cool grey the top takes from the room (linear RGB, added at the top);
 *  The lid's cut face (`edge`): its glow `gain` × at the lower edge, falling to `floor` × over `fall` of its height
 *  (0..1, the face's height), and toward its ends to `ends` × (the heat is over the core, under the middle); the face's
 *  own colour × `dark` above that edge (the core's front key lit it flat: the red bar), × 1 at the edge. */
const BLAST11 = {
  on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('pcblast11') === '0'),
  foot: 1.1, top: 0.14, pow: 0.7, warm: [1.2, 0.84, 0.58],
  shadow: 3,
  near: 0.42, n0: -8, n1: 28,
  cool: [0.03, 0.034, 0.042],
  edge: { gain: 3.2, floor: 0.06, fall: 0.28, ends: 0.55, dark: 0.22 },
};
const f3 = (v: number) => v.toFixed(4);
const v3s = (a: number[]) => `vec3(${a.map(f3).join(', ')})`;
/** BLAST11's smoke shading: the light on one sample, replacing `Li` by the weight `uB11` (only compiled in when on) */
const BLAST11_GLSL = `
        if (uB11 > 0.0) {
          float hg11 = smoothstep(0.0, 1.0, (p.y - Y1) / uTop);
          float lift11 = mix(${f3(BLAST11.foot)}, ${f3(BLAST11.top)}, pow(hg11, ${f3(BLAST11.pow)}));
          vec3 warm11 = mix(${v3s(BLAST11.warm)}, vec3(1.0), hg11);
          vec2 cd11 = normalize(uCam.xz + vec2(1e-4, 0.0));
          float near11 = mix(1.0, ${f3(BLAST11.near)}, smoothstep(${f3(BLAST11.n0)}, ${f3(BLAST11.n1)}, dot(p.xz, cd11)));
          float sk11 = od * sigK * ${f3(BLAST11.shadow)};
          vec3 core11 = uLightCol * warm11 * att * sh * (exp(-sk11) * ph + uMS * exp(-sk11 * 0.25)) * lift11 * near11;
          vec3 room11 = uAmb * (0.55 + 0.45 * smoothstep(0.0, uTop, p.y - Y1)) + ${v3s(BLAST11.cool)} * hg11 * uAmt;
          Li = mix(Li, core11 + room11, uB11);
        }`;

// ---------------------------------------------------------------- the model as a museum miniature (sweep 10 round 4)
/** `&model11=0` shows the model as it was before this pass (the close shots 120-146, 149.8-151.8, 172-176, and
 *  wherever the model is in frame) */
const MODEL11 = !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('model11') === '0');
/** machined graphite on the cut face. Each block was faced on a mill: the cutter's passes sweep across it as arcs
 *  round a centre off to one side (`arc` cm away, its side and height different per block), `pitch` cm apart, with
 *  the feed's fine lines `fine` cm apart between them (each fades out before it is finer than a pixel, so nothing
 *  crawls in a push). The marks tilt the surface (`bump`, rad per unit of slope) and change its polish (`roughMark`),
 *  so the key rakes across them as a soft sheen. `rough`: the face's polish, ± `roughBlock` from block to block;
 *  `tone`: ± its grey from block to block; `mark`: how much the marks show in the grey; `gain` × the face's grey;
 *  `fineK`: the fine lines' depth against the passes'; `metal`: graphite's pencil-lead lustre (it was 0.3 with a
 *  tight gloss that never showed). First try (gain 1.2, metal 0.5, rough 0.5, mark 0.16, bump 0.025): the face went
 *  pale warm grey with a grain like canvas; the blocks must stay dark. `rough` sets how far the key's sheen spreads
 *  over the face: at 0.58 the rods shots (130, 142) were still a stop paler than before, 0.42 keeps it to a soft
 *  gradient (the old gloss, 0.3, never showed at these angles). */
const GRAPHITE11 = { gain: 0.92, metal: 0.38, rough: 0.42, roughBlock: 0.06, roughMark: 0.1, tone: 0.1, mark: 0.07, pitch: 0.45, fine: 0.16, fineK: 0.35, arc: [13, 24] as const, bump: 0.016 };
/** water in glass. `bore`: how dark the water goes toward the tube's walls (the darkening a round column of water
 *  shows at its edges); `glow` × the water's own blue light (1 = the lit blue paint it was); `lines`: the glass
 *  tube's bright lines across each channel, [place 0..1 from the left wall, width, brightness]: the wall's outer
 *  and inner edge on each side, the key's long glint off-centre with its soft skirt, a fainter second glint;
 *  `glint` × them all. The meniscus: `menH` cm tall, the water climbing `menRise` of that up the walls, `menDark`
 *  the dark band under the surface. */
const GLASS11 = {
  bore: 0.9, glow: 0.62, glint: 0.8, menH: 1.3, menRise: 0.3, menDark: 0.62,
  lines: [[0.014, 0.006, 0.5], [0.075, 0.004, 0.22], [0.29, 0.008, 0.6], [0.29, 0.04, 0.09], [0.82, 0.006, 0.18], [0.925, 0.004, 0.14], [0.986, 0.006, 0.28]] as const,
};
/** sparks as small hot points. `core`: how tight the point is (22 was the soft dot) and `gain` × its heat; `glow`
 *  and `glowFall`: the short glow round it, tinted `glowTint` on the white sparks (the blue ones keep their blue);
 *  `pool` and `poolFall`: the faint light a spark lays on the graphite beside it, out to `quad` × the old dot;
 *  `stretch`: how much longer than wide a flying spark is drawn along its flight (0 = round); `sizeVar`: ± size
 *  from spark to spark. Every term is a pure function of the film's time. First try (glow 0.2, an orange tint,
 *  stretch 0.9): at the boil (123.5) the face was a swarm of orange dashes. */
const SPARK11 = { quad: 3.4, core: 30, gain: 1.5, glow: 0.12, glowFall: 3.4, glowTint: [1, 0.76, 0.48] as const, pool: 0.02, poolFall: 0.36, stretch: 0.4, sizeVar: 0.3 };
/** the glass case's brass posts (and the gantry's two posts, for the finish and the cap): round (`r` cm) with a collar
 *  at the foot and the head ([radius, height] cm), brushed
 *  along their length, aged (`tone` × the brass), satin (`rough`), and never brighter than `cap` (scene light; the
 *  sparks' points are about 3.6): they were square, polished and blown to a white streak by the key. */
const POST11 = { r: 0.5, tone: 0.6, rough: 0.5, env: 0.45, cap: 0.6, collar: [0.85, 1.6] as const };
/** the model's contact shadow on the plinth: `dark` under the core's footprint, `foot` under each pipe and leg,
 *  `blur` its softness (of the shadow's width) */
const GROUND11 = { dark: 0.68, foot: 0.85, blur: 0.07 };

// ---------------------------------------------------------------- deterministic helpers
const h1 = (n: number) => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const h2 = (x: number, y: number, s = 0) => {
  const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
  return v - Math.floor(v);
};
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smoothstep = (a: number, b: number, x: number) => {
  const u = clamp01((x - a) / (b - a));
  return u * u * (3 - 2 * u);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const at = (v: number | ArrayLike<number>, i: number) => (typeof v === 'number' ? v : v[i] ?? 0);
function mkCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const cv = document.createElement('canvas');
  cv.width = Math.max(2, Math.round(w));
  cv.height = Math.max(2, Math.round(h));
  return [cv, cv.getContext('2d', { willReadFrequently: true })!];
}
function mkTexture(cv: HTMLCanvasElement, srgb = true, repeat = false) {
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 16;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.needsUpdate = true;
  return t;
}

/**
 * where the parts of a rod are (cm, model frame) at insertion u. As the book tells it (Ch. 10, curse 4): pulled
 * OUT (u = 0), the brake (absorber) sits above the core and the red speed-up tip (graphite) sits IN the top of the
 * core; lowering it brings the brake in from the top and pushes the tip down through the bottom (at u ≈ 0.7 the
 * tip is in the bottom of the core, where it was hottest that night); all the way IN (u = 1), the brake fills the
 * core and the tip is out below it.
 */
export function rodY(u: number) {
  const { y1, H, tipL, coupling } = CORE;
  const absBottom = y1 - clamp01(u) * H;
  const tipTop = absBottom - coupling;
  const tipBottom = tipTop - tipL;
  return { tipBottom, tipTop, absBottom, absTop: absBottom + H };
}

// ---------------------------------------------------------------- textures
/** the water in a channel, as a model maker paints clear resin: deeper blue below, lighter toward the surface, with
 *  faint wavering caustic lines (tiled vertically; scrolled slowly so it shimmers) */
function waterTex() {
  if (MODEL11) return waterTex11();
  const W = 64, H = 512;
  const [cv, c] = mkCanvas(W, H);
  c.fillStyle = '#5d95c6';
  c.fillRect(0, 0, W, H);
  // across the channel: darker at the edges (the curve of the bore), a soft highlight off-centre
  const g = c.createLinearGradient(0, 0, W, 0);
  const b = WATER_LOOK.bore;
  g.addColorStop(0, `rgba(6,22,48,${b})`);
  g.addColorStop(0.16, `rgba(8,28,58,${b * 0.35})`);
  g.addColorStop(0.3, 'rgba(255,255,255,0.10)');
  g.addColorStop(0.42, 'rgba(255,255,255,0.22)');
  g.addColorStop(0.6, 'rgba(0,0,0,0)');
  g.addColorStop(0.84, `rgba(8,28,58,${b * 0.4})`);
  g.addColorStop(1, `rgba(6,22,48,${b})`);
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  // the liner's lip seen through the water: a bright thin line just inside each edge
  c.fillStyle = `rgba(225,242,255,${WATER_LOOK.lip})`;
  c.fillRect(Math.round(W * 0.06), 0, 1.5, H);
  c.fillStyle = `rgba(225,242,255,${WATER_LOOK.lip * 0.6})`;
  c.fillRect(Math.round(W * 0.93), 0, 1.5, H);
  // caustic lines: thin bright wavering threads running up
  c.lineWidth = 1.3;
  for (let k = 0; k < 9; k++) {
    c.strokeStyle = `rgba(220,240,255,${0.12 + 0.18 * h2(k, 71)})`;
    c.beginPath();
    const x0 = 6 + h2(k, 72) * (W - 12);
    for (let y = 0; y <= H; y += 8) {
      const x = x0 + Math.sin((y / H) * Math.PI * 2 * (2 + Math.floor(h2(k, 73) * 3)) + k) * (3 + 4 * h2(k, 74));
      if (y === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.stroke();
  }
  return mkTexture(cv, true, true);
}

/** (MODEL11) the water as it shows in a glass tube: dark toward the walls, clear in the middle, faint threads of
 *  light running up (tiled vertically, scrolled slowly) */
function waterTex11() {
  const W = 128, H = 512;
  const [cv, c] = mkCanvas(W, H);
  c.fillStyle = '#5490c2';
  c.fillRect(0, 0, W, H);
  const g = c.createLinearGradient(0, 0, W, 0);
  const b = GLASS11.bore;
  g.addColorStop(0, `rgba(4,14,34,${b})`);
  g.addColorStop(0.1, `rgba(5,18,42,${b * 0.78})`);
  g.addColorStop(0.24, `rgba(8,28,58,${b * 0.2})`);
  g.addColorStop(0.36, 'rgba(255,255,255,0.03)');
  g.addColorStop(0.46, 'rgba(255,255,255,0.07)');
  g.addColorStop(0.6, 'rgba(0,0,0,0)');
  g.addColorStop(0.78, `rgba(8,28,58,${b * 0.24})`);
  g.addColorStop(0.92, `rgba(5,18,42,${b * 0.8})`);
  g.addColorStop(1, `rgba(4,14,34,${b})`);
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  c.lineWidth = 1.6;
  for (let k = 0; k < 7; k++) {
    c.strokeStyle = `rgba(220,240,255,${0.05 + 0.08 * h2(k, 71)})`;
    c.beginPath();
    const x0 = 30 + h2(k, 72) * (W - 60);
    for (let y = 0; y <= H; y += 8) {
      const x = x0 + Math.sin((y / H) * Math.PI * 2 * (2 + Math.floor(h2(k, 73) * 3)) + k) * (5 + 6 * h2(k, 74));
      if (y === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.stroke();
  }
  return mkTexture(cv, true, true);
}

/** (MODEL11) a channel's glass tube: its walls' edges and the key's glints as bright lines down its length (added on
 *  top of whatever is in the channel: water below, steam above) */
function tubeGlassTex() {
  const W = 256, H = 4;
  const [cv, c] = mkCanvas(W, H);
  c.fillStyle = '#000';
  c.fillRect(0, 0, W, H);
  c.globalCompositeOperation = 'lighter';
  for (const [u, sg, a] of GLASS11.lines) {
    const x0 = (u - 3 * sg) * W, x1 = (u + 3 * sg) * W;
    const g = c.createLinearGradient(x0, 0, x1, 0);
    for (let k = 0; k <= 12; k++) {
      const q = (k / 12) * 6 - 3;
      g.addColorStop(k / 12, `rgba(226,240,255,${(a * Math.exp(-0.5 * q * q)).toFixed(4)})`);
    }
    c.fillStyle = g;
    c.fillRect(x0, 0, x1 - x0, H);
  }
  return mkTexture(cv, true, false);
}

/** (MODEL11) the meniscus: the water's surface climbing the glass at both walls, its lit edge, the dark band under it */
function meniscusTex() {
  const W = 128, H = 48;
  const [cv, c] = mkCanvas(W, H);
  c.clearRect(0, 0, W, H);
  for (let x = 0; x < W; x++) {
    const u = ((x + 0.5) / W) * 2 - 1;
    const yc = H * 0.5 - GLASS11.menRise * H * Math.abs(u) ** 3;
    const g = c.createLinearGradient(0, yc, 0, yc + H * 0.42);
    g.addColorStop(0, `rgba(3,12,28,${GLASS11.menDark})`);
    g.addColorStop(1, 'rgba(3,12,28,0)');
    c.fillStyle = g;
    c.fillRect(x, yc, 1, H * 0.42);
    c.fillStyle = 'rgba(170,205,238,0.32)';
    c.fillRect(x, yc - 4.4, 1, 3);
    c.fillStyle = 'rgba(228,242,255,0.95)';
    c.fillRect(x, yc - 1.6, 1, 2.4);
  }
  return mkTexture(cv, true, false);
}

/** (MODEL11) the model's shadow on the plinth's lacquer, seen from above: the core's half-round footprint, the pipes
 *  under each channel and the four legs (gw × gd cm, the cut face's line `front` cm in front of its middle) */
function groundTex(gw: number, gd: number, front: number) {
  const W = 256, H = Math.round((256 * gd) / gw), k = W / gw;
  const [cv, c] = mkCanvas(W, H);
  c.clearRect(0, 0, W, H);
  const cx = W / 2, zf = H / 2 + front * k;
  c.filter = `blur(${(GROUND11.blur * W).toFixed(1)}px)`;
  c.fillStyle = `rgba(0,0,0,${GROUND11.dark})`;
  c.beginPath();
  c.arc(cx, zf, CORE.R * k, Math.PI, 2 * Math.PI);
  c.closePath();
  c.fill();
  c.filter = `blur(${(GROUND11.blur * W * 0.3).toFixed(1)}px)`;
  c.fillStyle = `rgba(0,0,0,${GROUND11.foot})`;
  for (const x of CORE.x) {
    c.beginPath();
    c.arc(cx + x * k, zf - CORE.rc * 0.6 * k, 1.4 * k, 0, 2 * Math.PI);
    c.fill();
  }
  for (const x of [-CORE.R * 0.75, -CORE.R * 0.25, CORE.R * 0.25, CORE.R * 0.75]) c.fillRect(cx + (x - 1.9) * k, zf - (CORE.R * 0.45 + 1.9) * k, 3.8 * k, 3.8 * k);
  c.filter = 'none';
  return mkTexture(cv, true, false);
}

/** machined graphite: fine horizontal tool marks, faint mottling (albedo + roughness) */
function graphiteTex() {
  const W = 512, H = 512;
  const [cv, c] = mkCanvas(W, H);
  const [rv, r] = mkCanvas(W, H);
  c.fillStyle = '#4c5054';
  c.fillRect(0, 0, W, H);
  r.fillStyle = '#8c8c8c';
  r.fillRect(0, 0, W, H);
  for (let y = 0; y < H; y++) {
    const k = h2(0, y, 3) * 0.6 + h2(0, Math.floor(y / 3), 4) * 0.4;
    c.fillStyle = `rgba(${k > 0.5 ? '255,255,255' : '0,0,0'},${Math.abs(k - 0.5) * 0.12})`;
    c.fillRect(0, y, W, 1);
    r.fillStyle = `rgba(${k > 0.5 ? '0,0,0' : '255,255,255'},${Math.abs(k - 0.5) * 0.3})`;
    r.fillRect(0, y, W, 1);
  }
  for (let k = 0; k < 900; k++) {
    c.fillStyle = `rgba(${h2(k, 1) > 0.5 ? '200,205,210' : '10,10,12'},${0.05 + 0.08 * h2(k, 2)})`;
    c.fillRect(h2(k, 3) * W, h2(k, 4) * H, 1 + 3 * h2(k, 5), 1);
  }
  return { map: mkTexture(cv, true, true), rough: mkTexture(rv, false, true) };
}

/** the engraving convention for a cut through steel: thin diagonal hatching on bare metal */
function hatchTex() {
  const [cv, c] = mkCanvas(256, 256);
  c.fillStyle = '#6f7477';
  c.fillRect(0, 0, 256, 256);
  c.strokeStyle = 'rgba(30,32,34,0.55)';
  c.lineWidth = 3;
  for (let k = -256; k < 512; k += 22) {
    c.beginPath();
    c.moveTo(k, 256);
    c.lineTo(k + 256, 0);
    c.stroke();
  }
  return mkTexture(cv, true, true);
}

/** the engraved brass plate on the plinth's front */
function plateLabelTex() {
  const W = 1024, H = 160;
  const [cv, c] = mkCanvas(W, H);
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#c9a25e');
  g.addColorStop(0.5, '#a9834a');
  g.addColorStop(1, '#8e6b3a');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  // brushed grain
  for (let y = 0; y < H; y++) {
    c.fillStyle = `rgba(${h2(0, y, 21) > 0.5 ? '255,240,200' : '60,40,10'},${0.06 * h2(1, y, 22)})`;
    c.fillRect(0, y, W, 1);
  }
  // bevel edge
  c.strokeStyle = 'rgba(60,40,15,0.6)';
  c.lineWidth = 6;
  c.strokeRect(8, 8, W - 16, H - 16);
  // screws
  for (const x of [34, W - 34]) {
    c.fillStyle = '#7a5c30';
    c.beginPath();
    c.arc(x, H / 2, 11, 0, 6.283);
    c.fill();
    c.strokeStyle = 'rgba(30,20,8,0.8)';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(x - 8, H / 2 - 3);
    c.lineTo(x + 8, H / 2 + 3);
    c.stroke();
  }
  // engraved letters: dark fill with a light lower lip (cut into the brass)
  const t1 = fitText(c, PC_CORE.plinth, { x: 70, y: 18, w: W - 140, h: 78 }, {
    id: 'pc/core/plinth', family: 'Inter Tight', weight: 700, maxSize: 64, minSize: 24, upper: true, align: 'center', maxLines: 1, tracking: 0.08,
  });
  const t2 = fitText(c, PC_CORE.plinthSub, { x: 70, y: 96, w: W - 140, h: 48 }, {
    id: 'pc/core/plinth-sub', family: 'Inter Tight', weight: 600, maxSize: 30, minSize: 14, upper: true, align: 'center', maxLines: 1, tracking: 0.12,
  });
  for (const r of [t1, t2]) {
    c.save();
    c.translate(0, 2);
    c.fillStyle = 'rgba(255,236,190,0.55)';
    drawFitted(c, r);
    c.restore();
    c.fillStyle = '#2a1d0c';
    drawFitted(c, r);
  }
  return mkTexture(cv);
}

// ---------------------------------------------------------------- the heat glow on graphite
/** the heat map's glow colour × brightness for a heat value hh (0..4), as heatPatch draws it on the face */
function heatRGB(hh: number): [number, number, number] {
  const c1 = [0.35, 0.03, 0.0], c2 = [1.0, 0.2, 0.03], c3 = [1.0, 0.34, 0.05], c4 = [1.0, 0.9, 0.7];
  const mix = (a: number[], b: number[], u: number) => [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * clamp01(u));
  const hc = hh < 1 ? mix([0, 0, 0], c1, hh) : hh < 2 ? mix(c1, c2, hh - 1) : hh < 3.2 ? mix(c2, c3, (hh - 2) / 1.2) : mix(c3, c4, (hh - 3.2) / 1.3);
  const amp = hh < 3.2 ? 1 : 1 + (hh - 3.2) * 5;
  return [hc[0] * amp, hc[1] * amp, hc[2] * amp];
}
const HEAT_W = 64, HEAT_H = 40;
function heatPatch(mat: THREE.MeshStandardMaterial, heat: THREE.DataTexture, u: { uGlow: THREE.IUniform; uEmber: THREE.IUniform }, shell = false) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.uHeat = { value: heat };
    s.uniforms.uGlow = u.uGlow;
    s.uniforms.uEmber = u.uEmber;
    s.uniforms.uY0 = { value: CORE.y0 };
    s.uniforms.uHt = { value: CORE.H };
    s.uniforms.uR = { value: CORE.R };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vHeatUV; varying vec3 vObjN; varying vec2 vShell; varying vec3 vTx; varying vec3 vTy;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec4 hp = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          hp = instanceMatrix * hp;
        #endif
        vHeatUV = vec2((hp.x + ${CORE.R.toFixed(2)}) / ${(2 * CORE.R).toFixed(2)}, (hp.y - ${CORE.y0.toFixed(2)}) / ${CORE.H.toFixed(2)});
        vObjN = normal;
        vTx = normalize(normalMatrix * vec3(1.0, 0.0, 0.0)); vTy = normalize(normalMatrix * vec3(0.0, 1.0, 0.0));
        // the shell: cm round the curve from its right edge, and cm up from the core's bottom
        float ph = atan(hp.x, hp.z);
        if (ph < 0.0) ph += 6.2831853;
        vShell = vec2((ph - 1.5707963) * ${CORE.R.toFixed(2)}, hp.y - ${CORE.y0.toFixed(2)});`,
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D uHeat; uniform float uGlow, uEmber; varying vec2 vHeatUV; varying vec3 vObjN; varying vec2 vShell; varying vec3 vTx; varying vec3 vTy;
        float pcH(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float pcN(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0-2.0*f);
          return mix(mix(pcH(i), pcH(i+vec2(1,0)), u.x), mix(pcH(i+vec2(0,1)), pcH(i+vec2(1,1)), u.x), u.y); }
        float pcF(vec2 p){ float a = 0.5, s = 0.0; for (int k = 0; k < 4; k++) { s += a * pcN(p); p = p * 2.07 + 5.3; a *= 0.5; } return s; }
        // the distance (in cells) to the nearest edge of a cellular (Voronoi) pattern: a crack network
        float pcCrack(vec2 p){ vec2 i = floor(p), f = fract(p); float d1 = 8.0, d2 = 8.0;
          for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(float(x), float(y));
            vec2 o = vec2(pcH(i + g), pcH(i + g + 17.3)); float d = length(g + o - f);
            if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
          return d2 - d1; }
        // (MODEL11) the mill's marks at radius q (cm) from the cutter's centre: the passes (kC) and the feed's fine lines (kF)
        float pcTM(float q, float kC, float kF, float sC, float sF){
          return kC * pcN(vec2(q / ${GRAPHITE11.pitch.toFixed(3)} + sC, sC)) + ${GRAPHITE11.fineK.toFixed(3)} * kF * pcN(vec2(q / ${GRAPHITE11.fine.toFixed(3)} + sF, sF)); }`,
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
        vec2 pcTool = vec2(0.0);
        #ifdef PC_M11
        if (abs(normalize(vObjN).z) > 0.9) {
          vec2 fcm = vHeatUV * vec2(${(2 * CORE.R).toFixed(2)}, ${CORE.H.toFixed(2)});
          vec2 bsz = vec2(${PITCH.toFixed(4)}, ${CORE.block.toFixed(2)});
          vec2 bid = floor(fcm / bsz);
          float b1 = pcH(bid + 3.1), b2 = pcH(bid + 11.7);
          vec2 cc = (bid + 0.5) * bsz + vec2((b1 < 0.5 ? -1.0 : 1.0) * mix(${GRAPHITE11.arc[0].toFixed(1)}, ${GRAPHITE11.arc[1].toFixed(1)}, b2), (pcH(bid + 5.9) - 0.5) * 14.0);
          vec2 dv = fcm - cc;
          float rr = length(dv);
          float px = max(fwidth(fcm.x), fwidth(fcm.y));
          float kC = 1.0 - smoothstep(0.22, 0.55, px / ${GRAPHITE11.pitch.toFixed(3)}), kF = 1.0 - smoothstep(0.22, 0.55, px / ${GRAPHITE11.fine.toFixed(3)});
          float sC = b1 * 31.0, sF = b2 * 17.0, e = ${(0.25 * GRAPHITE11.fine).toFixed(4)};
          float tm = pcTM(rr, kC, kF, sC, sF) - 0.5 * kC - ${(GRAPHITE11.fineK / 2).toFixed(3)} * kF;
          float dtm = (pcTM(rr + e, kC, kF, sC, sF) - pcTM(rr - e, kC, kF, sC, sF)) / (2.0 * e);
          diffuseColor.rgb *= ${GRAPHITE11.gain.toFixed(3)} * (1.0 + ${(2 * GRAPHITE11.tone).toFixed(3)} * (b2 - 0.5)) * (1.0 + ${GRAPHITE11.mark.toFixed(3)} * tm);
          metalnessFactor = ${GRAPHITE11.metal.toFixed(3)};
          roughnessFactor = clamp(${GRAPHITE11.rough.toFixed(3)} + ${(2 * GRAPHITE11.roughBlock).toFixed(3)} * (b1 - 0.5) + ${GRAPHITE11.roughMark.toFixed(3)} * tm, 0.2, 0.95);
          pcTool = (dv / rr) * dtm;
        }
        #endif`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        #ifdef PC_M11
        normal = normalize(normal - ${GRAPHITE11.bump.toFixed(4)} * (vTx * pcTool.x + vTy * pcTool.y));
        #endif`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        {
          // the heat (0..4; white-hot regions carry headroom above 4 that only darkens the joints, below)
          float hhRaw = texture2D(uHeat, clamp(vHeatUV, 0.0, 1.0)).r;
          float hh = min(hhRaw, 4.0);
          // the cut face shows a little; grooves and block joints (faces not looking out) glow more
          vec3 on = normalize(vObjN);
          // the cut face shows a little; the grooves (and the joints between blocks, top and bottom) more; the
          // vertical joints between columns least (they read as stripes)
          // the face itself only glows once it runs hot (above ~2); the joints between blocks always show embers
          float hf = smoothstep(1.8, 3.6, hh);
          // white-hot: the joints and grooves stay a shade darker than the face, so the blocks keep their form
          float hw = smoothstep(3.4, 5.0, hh);
          // above 4 (only ever white-hot, the drop) the joints and grooves go dark against the faces: seams
          float seam = mix(1.0, ${HEAT_SEAM.toFixed(3)}, smoothstep(4.0, ${HEAT_WHITE.toFixed(2)}, hhRaw));
          // the reaction pooled low (bias < 0): the face itself shows a dim ember glow where it's pooled
          float ember = uEmber * smoothstep(0.05, 0.6, hh);
          #ifdef PC_SHELL
          // the shell (SHELL): brick-bonded staves; the joints glow like the face's (from within), the blocks' faces
          // like the cut face's blocks, as a mottled crust crazed with fine glowing cracks as it cools
          float course = floor(vShell.y / ${CORE.block.toFixed(2)});
          vec2 cell = vec2(vShell.x / ${SHELL.stave.toFixed(2)} + 0.5 * mod(course, 2.0), vShell.y / ${CORE.block.toFixed(2)});
          vec2 fc = fract(cell);
          float jd = min(min(fc.x, 1.0 - fc.x) * ${SHELL.stave.toFixed(2)}, min(fc.y, 1.0 - fc.y) * ${CORE.block.toFixed(2)});
          float joint = 1.0 - smoothstep(${(SHELL.joint * 0.4).toFixed(3)}, ${SHELL.joint.toFixed(3)}, jd);
          float mott = pcF(vShell * 0.22 + course * 3.1);
          float crk = 1.0 - smoothstep(0.02, 0.07, pcCrack(vShell / ${SHELL.crackScale.toFixed(2)} + course * 7.7));
          diffuseColor.rgb *= (1.0 - ${SHELL.dark.toFixed(2)} * joint) * (0.85 + 0.3 * mott);
          // the crust: as the face's blocks, mottled, with hotter patches showing through where it runs warm
          float warm = smoothstep(0.8, 2.4, hh) * (1.0 - hw);
          float wCrust = (${SHELL.ember.toFixed(2)} + 0.7 * hf + 0.5 * ember + 0.3 * hw) * (1.0 - ${SHELL.mottle.toFixed(2)} * 0.5 + ${SHELL.mottle.toFixed(2)} * mott)
            + ${SHELL.patch.toFixed(2)} * smoothstep(0.38, 0.72, mott) * warm;
          // the joints: dim where the shell runs cool, glowing where warm, uneven along their length
          float wJoint = mix(${SHELL.jointCool.toFixed(2)}, 1.0, smoothstep(0.6, 2.2, hh)) * mix(1.0, 0.45, hw) * seam * (0.7 + 0.5 * pcN(vShell * 0.45));
          float w = max(mix(wCrust, wJoint, joint), ${SHELL.crack.toFixed(2)} * crk * warm);
          #else
          // the cut face running hot is graphite, not a lit card: a dark mottled crust crazed with cracks that glow from
          // within, the crust burning off as it goes white (FACE_CRUST; sweep 8: it read as flat tan boards in the drop)
          float w;
          if (abs(on.z) > 0.9) {
            vec2 fcm = vHeatUV * vec2(${(2 * CORE.R).toFixed(2)}, ${CORE.H.toFixed(2)});
            float fMott = pcF(fcm * ${FACE_CRUST.mottleScale.toFixed(3)});
            vec2 fw = fcm / ${FACE_CRUST.crackScale.toFixed(2)} + 3.7;
            fw += 0.5 * vec2(pcF(fcm * 0.09), pcF(fcm * 0.09 + 9.1));
            float fCrk = 1.0 - smoothstep(0.008, 0.045, pcCrack(fw));
            float crust = mix(1.0, ${FACE_CRUST.low.toFixed(3)} + ${FACE_CRUST.range.toFixed(3)} * smoothstep(0.32, 0.72, fMott), hf * (1.0 - ${FACE_CRUST.whiteKeep.toFixed(3)} * hw));
            w = (0.04 + 0.7 * hf + 0.5 * ember + 0.3 * hw) * crust + ${FACE_CRUST.crack.toFixed(3)} * fCrk * hf * (1.0 - 0.7 * hw);
          } else w = (abs(on.y) > 0.7 ? mix(1.0, 0.45, hw) : abs(on.x) > 0.9 ? mix(0.1 + 0.55 * hf, 0.35, hw) : mix(1.0, 0.5, hw)) * seam;
          #endif
          // ember red → orange → amber; white only when it's really running away (above ~3.5)
          vec3 c1 = vec3(0.35, 0.03, 0.0), c2 = vec3(1.0, 0.2, 0.03), c3 = vec3(1.0, 0.34, 0.05), c4 = vec3(1.0, 0.9, 0.7);
          vec3 hc = hh < 1.0 ? mix(vec3(0.0), c1, hh) : hh < 2.0 ? mix(c1, c2, hh - 1.0) : hh < 3.2 ? mix(c2, c3, (hh - 2.0) / 1.2) : mix(c3, c4, clamp((hh - 3.2) / 1.3, 0.0, 1.0));
          float amp = hh < 3.2 ? 1.0 : 1.0 + (hh - 3.2) * ${WHITE_AMP.toFixed(2)};
          totalEmissiveRadiance += hc * amp * w * uGlow;
        }`,
      );
    if (shell) s.fragmentShader = '#define PC_SHELL\n' + s.fragmentShader;
    else if (MODEL11) s.fragmentShader = '#define PC_M11\n' + s.fragmentShader;
  };
  mat.customProgramCacheKey = () => (shell ? 'pc-core-heat-shell' : MODEL11 ? 'pc-core-heat-m11' : 'pc-core-heat');
}

// ---------------------------------------------------------------- spark sprites (camera-facing, additive)
const SPARK_VERT = /* glsl */ `
  attribute vec3 iPos; attribute vec3 iCol; attribute float iSize; attribute vec2 corner;
  uniform float uPxH, uWorldPx;
  varying vec3 vCol; varying vec2 vC;
  void main(){
    vec4 mv = modelViewMatrix * vec4(iPos, 1.0);
    // a size in px at 1080 rows, turned into view-space units at this depth
    float s = iSize * (-mv.z) * uWorldPx;
    mv.xy += corner * s;
    vCol = iCol; vC = corner;
    gl_Position = projectionMatrix * mv;
  }`;
const SPARK_FRAG = /* glsl */ `
  varying vec3 vCol; varying vec2 vC;
  void main(){
    float r = length(vC);
    if (r > 1.0) discard;
    float core = exp(-r * r * 22.0);
    float halo = exp(-r * r * 4.0) * 0.35;
    gl_FragColor = vec4(vCol * (core + halo) * (1.0 - smoothstep(0.75, 1.0, r)), 1.0);
  }`;

/** (MODEL11, SPARK11) a spark as a small hot point: a tight core, a short warm glow, a faint pool of light on what
 *  lies beside it, drawn a little long along its flight */
const SPARK_VERT11 = /* glsl */ `
  attribute vec3 iPos; attribute vec3 iCol; attribute float iSize; attribute vec3 iDir; attribute vec2 corner;
  uniform float uPxH, uWorldPx;
  varying vec3 vCol; varying vec2 vC;
  void main(){
    vec4 mv = modelViewMatrix * vec4(iPos, 1.0);
    float s = iSize * (-mv.z) * uWorldPx * ${SPARK11.quad.toFixed(2)};
    vec2 a = (modelViewMatrix * vec4(iDir.xy, 0.0, 0.0)).xy;
    float al = length(a);
    float st = al > 1e-5 ? iDir.z : 0.0;
    a = al > 1e-5 ? a / al : vec2(1.0, 0.0);
    vec2 c = corner * vec2(1.0 + st, 1.0);
    mv.xy += (a * c.x + vec2(-a.y, a.x) * c.y) * s;
    vCol = iCol; vC = corner * ${SPARK11.quad.toFixed(2)};
    gl_Position = projectionMatrix * mv;
  }`;
const SPARK_FRAG11 = /* glsl */ `
  varying vec3 vCol; varying vec2 vC;
  void main(){
    float r2 = dot(vC, vC), q2 = ${(SPARK11.quad * SPARK11.quad).toFixed(3)};
    if (r2 > q2) discard;
    float core = exp(-r2 * ${SPARK11.core.toFixed(2)}) * ${SPARK11.gain.toFixed(3)};
    float glow = exp(-r2 * ${SPARK11.glowFall.toFixed(3)}) * ${SPARK11.glow.toFixed(3)};
    float pool = exp(-r2 * ${SPARK11.poolFall.toFixed(3)}) * ${SPARK11.pool.toFixed(4)};
    vec3 tint = mix(vec3(1.0), vec3(${SPARK11.glowTint.map((v) => v.toFixed(3)).join(', ')}), step(vCol.b, vCol.r));
    gl_FragColor = vec4((vCol * core + vCol * tint * (glow + pool)) * (1.0 - smoothstep(0.5 * q2, q2, r2)), 1.0);
  }`;

class SparkSprites {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  private pos: THREE.InstancedBufferAttribute;
  private col: THREE.InstancedBufferAttribute;
  private size: THREE.InstancedBufferAttribute;
  private dir: THREE.InstancedBufferAttribute;
  constructor(readonly n: number) {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3));
    g.setAttribute('corner', new THREE.BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const mk = (k: number) => new THREE.InstancedBufferAttribute(new Float32Array(n * k), k).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
    this.pos = mk(3);
    this.col = mk(3);
    this.size = mk(1);
    this.dir = mk(3);
    g.setAttribute('iPos', this.pos);
    g.setAttribute('iCol', this.col);
    g.setAttribute('iSize', this.size);
    g.setAttribute('iDir', this.dir);
    g.instanceCount = n;
    this.mat = new THREE.ShaderMaterial({
      vertexShader: MODEL11 ? SPARK_VERT11 : SPARK_VERT,
      fragmentShader: MODEL11 ? SPARK_FRAG11 : SPARK_FRAG,
      uniforms: { uPxH: { value: 1080 }, uWorldPx: { value: 0.001 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    this.mesh.onBeforeRender = (_r, _s, cam) => {
      const pc = cam as THREE.PerspectiveCamera;
      // view-space half-size per unit depth for 1 px at 1080 rows
      this.mat.uniforms.uWorldPx.value = Math.tan(THREE.MathUtils.degToRad(pc.fov) / 2) / 540;
    };
  }
  /** `dx, dy`: the spark's flight direction in the model's plane, `st`: how much longer than wide it is drawn along it (MODEL11) */
  set(i: number, x: number, y: number, z: number, r: number, g: number, b: number, size: number, dx = 0, dy = 0, st = 0) {
    this.dir.setXYZ(i, dx, dy, st);
    this.pos.setXYZ(i, x, y, z);
    this.col.setXYZ(i, r, g, b);
    this.size.setX(i, size);
  }
  commit() {
    this.pos.needsUpdate = this.col.needsUpdate = this.size.needsUpdate = this.dir.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- steam inside a channel (above the water)
const STEAM_VERT = /* glsl */ `
  varying vec2 vUv; varying vec3 vP;
  void main(){ vUv = uv; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const STEAM_FRAG = /* glsl */ `
  uniform float uT, uAmt, uSeed, uLo;
  varying vec2 vUv; varying vec3 vP;
  float hs(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0-2.0*f);
    return mix(mix(hs(i), hs(i+vec2(1,0)), u.x), mix(hs(i+vec2(0,1)), hs(i+vec2(1,1)), u.x), u.y); }
  void main(){
    if (vUv.y < uLo) discard;
    // rising wisps: noise stretched up the channel, advected upward and swirled sideways
    float y = vUv.y * 7.0 - uT * 1.9;
    vec2 q = vec2(vUv.x * 2.2 + uSeed + 0.35 * sin(y * 1.7 + uSeed), y);
    float n = vn(q) * 0.55 + vn(q * 2.1 + 4.0) * 0.3 + vn(q * 4.3 + 9.0) * 0.15;
    float wisp = smoothstep(0.38, 0.78, n);
    float edge = smoothstep(0.0, 0.3, vUv.x) * smoothstep(1.0, 0.7, vUv.x);
    float fadeIn = smoothstep(uLo, uLo + 0.05, vUv.y);
    float a = uAmt * edge * fadeIn * (0.12 + 0.75 * wisp);
    gl_FragColor = vec4(vec3(0.9, 0.93, 0.96) * (0.75 + 0.45 * wisp), clamp(a, 0.0, 0.8));
  }`;

// ---------------------------------------------------------------- the steam cloud out of the top (a raymarched volume)
/**
 * Steam pouring out of the top of the core (the drop): a raymarched volume in a box over the core, in model cm.
 * Density is noise, not spheres: jets out of the channel heads that merge into a billowing cloud, rising (the noise
 * is advected up), spreading (its features grow with height) and thinning into wisps at its edges and top. It never
 * makes a stem and cap (no mushroom cloud: it starts as wide as the core and thins out, it doesn't tower). Lit from
 * BELOW by the core itself (its heat map's colour: ember red → orange → white-hot) with self-shadowing toward the core,
 * a forward-scattering phase (thin steam between the camera and the glow shines), the plate's shadow, and the room's
 * own fill (the scene's hemisphere/ambient lights, so it dims with the tubes). Pure in t: no stored state.
 * The plate, the rods and the core occlude it analytically (they sit inside the box; the box's faces are depth tested
 * against everything else). With the glass case on, the steam stays inside the case.
 */
const STEAM_BOX = { x0: -92, x1: 92, y0: CORE.y1 - 1, y1: CORE.y1 + 112, z0: -92, z1: 48 };
const STEAM_RODS = 24;
const STEAM_VOL_VERT = /* glsl */ `
  varying vec3 vLocal;
  void main(){ vLocal = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const STEAM_VOL_FRAG = /* glsl */ `
  uniform float uT, uAmt, uTop, uRise, uSigma, uClipK, uLR, uMS;
  uniform vec3 uCam, uLightCol, uAmb, uBoxMin, uBoxMax;
  uniform vec4 uClip;
  uniform float uClipTop;
  uniform mat4 uPlateInv;
  uniform vec4 uRods[${STEAM_RODS}];
  uniform int uRodN;${BLAST11.on ? ' uniform float uB11;' : ''}
  varying vec3 vLocal;
  ${NOISE}
  const float Y0 = ${CORE.y0.toFixed(2)}, Y1 = ${CORE.y1.toFixed(2)}, RR = ${CORE.R.toFixed(2)}, PIT = ${CORE.pitch.toFixed(4)};
  const float PT = ${(CORE.plateT / 2).toFixed(2)}, PR = ${CORE.plateR.toFixed(2)}, PC = ${(CORE.R * 0.42).toFixed(3)};
  const float FREQ = 1.0 / 12.0;
  const float STEAM_GAIN = 1.25, STEAM_ERODE = 0.62;
  const int STEPS = 48;

  // the upper plate (a half-disc slab; plate-local: |y| < PT, z < PC, x² + (z − PC)² < PR²): entry distance or 1e9
  float hitPlate(vec3 ro, vec3 rd){
    vec3 o = (uPlateInv * vec4(ro, 1.0)).xyz;
    vec3 d = mat3(uPlateInv) * rd;
    float tn = -1e9, tf = 1e9;
    if (abs(d.y) < 1e-6) { if (abs(o.y) > PT) return 1e9; }
    else { float a = (-PT - o.y) / d.y, b = (PT - o.y) / d.y; tn = max(tn, min(a, b)); tf = min(tf, max(a, b)); }
    if (abs(d.z) < 1e-6) { if (o.z > PC) return 1e9; }
    else { float a = (PC - o.z) / d.z; if (d.z > 0.0) tf = min(tf, a); else tn = max(tn, a); }
    vec2 oc = vec2(o.x, o.z - PC), dc = vec2(d.x, d.z);
    float A = dot(dc, dc), B = dot(oc, dc), C = dot(oc, oc) - PR * PR;
    if (A < 1e-8) { if (C > 0.0) return 1e9; }
    else { float disc = B * B - A * C; if (disc < 0.0) return 1e9; float s = sqrt(disc); tn = max(tn, (-B - s) / A); tf = min(tf, (-B + s) / A); }
    if (tn > tf || tf < 0.0) return 1e9;
    return max(tn, 0.0);
  }
  // the rods standing up out of the core (vertical cylinders x, z, radius, top y)
  float hitRods(vec3 ro, vec3 rd){
    float best = 1e9;
    vec2 d = rd.xz;
    float A = dot(d, d);
    if (A < 1e-8) return best;
    for (int i = 0; i < ${STEAM_RODS}; i++) {
      if (i >= uRodN) break;
      vec4 r = uRods[i];
      vec2 oc = ro.xz - r.xy;
      float B = dot(oc, d), C = dot(oc, oc) - r.z * r.z;
      float disc = B * B - A * C;
      if (disc < 0.0) continue;
      float t = (-B - sqrt(disc)) / A;
      if (t > 0.0 && ro.y + rd.y * t < r.w) best = min(best, t);
    }
    return best;
  }
  // the nearest point of the core's solid (the half cylinder under the top): where its light comes from
  vec3 coreNear(vec3 p){
    vec2 xz = vec2(p.x, min(p.z, 0.0));
    float l = length(xz);
    if (l > RR) xz *= RR / l;
    return vec3(xz.x, clamp(p.y, Y0, Y1), xz.y);
  }
  // steam density at p (model cm). lod 0: full detail; 1: cheap (the light's shadow march)
  float density(vec3 p, int lod){
    float h = p.y - Y1;
    float hn = h / uTop;
    if (h < 0.0 || hn >= 1.0) return 0.0;
    // the outline: the core's top half-disc, spreading as it rises and rolling forward out of the cut face
    float sd = max(length(p.xz) - (RR * (1.0 + 0.45 * hn) + 2.0), p.z - (2.0 + 22.0 * hn));
    // how far (cm) the noise may push the outline in or out: more as it rises
    float sdN = sd / (18.0 + 26.0 * hn);
    if (sdN > 1.7) return 0.0;
    // features grow as it rises (spreading), and the whole pattern rises at uRise cm/s
    float sp = 1.0 + 0.6 * hn;
    vec3 q = vec3(p.x / sp, h * 0.8 - uT * uRise, p.z / sp) * FREQ;
    vec3 w;
    if (lod == 0) w = vec3(vnoise(q * 0.5 + vec3(0.0, 0.0, uT * 0.23)), vnoise(q * 0.5 + vec3(5.2, 1.3, -uT * 0.19)), vnoise(q * 0.5 + vec3(9.7, 7.1, uT * 0.17))) - 0.5;
    else w = vec3(vnoise(q * 0.5 + vec3(0.0, 0.0, uT * 0.23)) - 0.5, 0.0, 0.0);
    // big lobes rising to their own heights: a low noise breaks up the outline and the top (no box, no flat lid)
    float lowN = vnoise(q * 0.32 + vec3(1.7, 0.0, uT * 0.07)) - 0.5;
    float cov = clamp(0.55 - sdN * 0.85 + lowN * 1.3 + w.x * 0.7, 0.0, 1.0);
    cov *= smoothstep(1.0, 0.5, hn + lowN * 0.55 - w.y * 0.2);
    if (uClipK > 0.5) {
      float inside = min(min(p.x - uClip.x, uClip.y - p.x), min(min(p.z - uClip.z, uClip.w - p.z), uClipTop - p.y));
      cov *= smoothstep(0.0, 5.0, inside);
    }
    if (cov <= 0.001) return 0.0;
    // dense at the source, thinning as it rises
    // (it only spreads past the core's top as it rises: outside the footprint its underside slopes up, no flat floor)
    float outside = max(max(length(p.xz) - RR, p.z - 1.0), 0.0);
    float prof = smoothstep(0.0, 4.0, h - outside * 0.9) * pow(max(1.0 - hn, 0.0), 1.4) * (0.4 + 0.6 * exp(-h / 30.0));
    // near the source: jets out of the channel heads (a grid at the channel pitch) that merge as they rise
    vec2 g = vec2(p.x / PIT, -p.z / PIT - 0.5);
    vec2 f = g - floor(g + 0.5);
    float jr = (1.2 + 0.42 * h) / PIT;
    float jet = exp(-dot(f, f) / (jr * jr));
    prof *= mix(1.0, 0.15 + 1.7 * jet, smoothstep(16.0, 2.0, h));
    vec3 qd = q + w * 1.7;
    // the body: billows (the noise remapped against the coverage: thick inside, only the peaks at the edges)
    float n = lod == 0 ? fbm3(qd) : (vnoise(qd) * 0.5 + vnoise(qd * 2.03 + 17.1) * 0.25 + 0.11);
    float lo = 1.0 - cov * 0.86 - 0.06;
    float d = clamp((n - lo) / max(0.05, 1.0 - lo) * STEAM_GAIN, 0.0, 1.0);
    if (lod == 0 && d > 0.0) {
      // wisps: a fine, vertically stretched noise eats the thin parts (torn, streaky edges), and less the thick core
      vec3 qe = vec3(qd.x * 4.3, qd.y * 2.2, qd.z * 4.3) + vec3(3.1, uT * 0.9, 7.7);
      float det = vnoise(qe) * 0.65 + vnoise(qe * 2.3 + 5.5) * 0.35;
      d = clamp((d - det * STEAM_ERODE * (1.0 - 0.6 * d)) / (1.0 - 0.5 * STEAM_ERODE), 0.0, 1.0);
      // the thin parts go to fibres (a ridged noise stretched up the plume): torn, streaky wisps, not soft cotton
      float fib = 1.0 - abs(2.0 * vnoise(vec3(qd.x * 6.1, qd.y * 1.9, qd.z * 6.1) + vec3(11.0, uT * 1.3, 2.0)) - 1.0);
      d *= mix(fib * fib * 1.5, 1.0, smoothstep(0.08, 0.6, d));
    }
    return d * prof;
  }
  float hg(float c, float g){ float g2 = g * g; return (1.0 - g2) / pow(1.0 + g2 - 2.0 * g * c, 1.5); }

  void main(){
    vec3 ro = uCam;
    vec3 rd = normalize(vLocal - uCam);
    vec3 inv = 1.0 / rd;
    vec3 a0 = (uBoxMin - ro) * inv, a1 = (uBoxMax - ro) * inv;
    vec3 mn = min(a0, a1), mx = max(a0, a1);
    float tn = max(max(mn.x, mn.y), max(mn.z, 0.0));
    float tf = min(min(mx.x, mx.y), mx.z);
    tf = min(tf, hitPlate(ro, rd));
    tf = min(tf, hitRods(ro, rd));
    if (tf <= tn) discard;
    float dt = max((tf - tn) / float(STEPS), 1.5);
    float t = tn + dt * hash12(gl_FragCoord.xy + fract(uT * 13.7) * 211.0);
    float Tr = 1.0;
    vec3 col = vec3(0.0);
    float sigK = uSigma * uAmt;
    for (int i = 0; i < STEPS; i++) {
      if (t >= tf || Tr < 0.015) break;
      vec3 p = ro + rd * t;
      float d = density(p, 0);
      if (d > 0.002) {
        // the core's light: from the nearest point of the core, falling off with distance
        vec3 c = coreNear(p);
        vec3 Lv = c - p;
        float dl = length(Lv);
        vec3 L = dl > 0.01 ? Lv / dl : vec3(0.0, -1.0, 0.0);
        float att = 1.0 / (1.0 + dl * dl / (uLR * uLR));
        // self-shadow toward the core (3 taps), and the plate's shadow
        float od = 0.0;
        if (dl > 3.0) od += density(p + L * 3.0, 1) * 6.0;
        if (dl > 12.0) od += density(p + L * 12.0, 1) * 11.0;
        float Tl = exp(-od * sigK);
        float sh = hitPlate(p, L) < dl ? 0.4 : 1.0;
        // forward scattering: looking toward the glow through thin steam is bright (normalised: isotropic = 1)
        float cosT = dot(rd, L);
        float ph = mix(hg(cosT, 0.6), hg(cosT, -0.2), 0.35);
        // single scattering + a soft multiple-scattering glow (light diffusing through the cloud) + the room's fill
        vec3 Li = uLightCol * att * sh * (Tl * ph + uMS * exp(-od * sigK * 0.25)) + uAmb * (0.55 + 0.45 * smoothstep(0.0, uTop, p.y - Y1));${BLAST11.on ? BLAST11_GLSL : ''}
        float s = d * sigK;
        float a = 1.0 - exp(-s * dt);
        col += Tr * Li * 0.96 * a;
        Tr *= 1.0 - a;
      }
      t += dt;
    }
    float A = 1.0 - Tr;
    if (A < 0.002) discard;
    gl_FragColor = vec4(col, A);
  }`;

// ---------------------------------------------------------------- xenon (a grey felt blanket on top)
const XENON_VERT = /* glsl */ `
  varying vec2 vUv;
  void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const XENON_FRAG = /* glsl */ `
  uniform float uAmt, uT, uLit, uEdge, uSeed, uAlpha, uSide, uTop, uRelief, uFoot, uBillow;
  uniform float uPuff, uThin, uWisp, uTopLit;
  uniform vec3 uWarm;
  varying vec2 vUv;
  float hs(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0-2.0*f);
    return mix(mix(hs(i), hs(i+vec2(1,0)), u.x), mix(hs(i+vec2(0,1)), hs(i+vec2(1,1)), u.x), u.y); }
  float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int k = 0; k < 5; k++) { s += a * vn(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }
  void main(){
    vec2 o = vec2(uSeed * 3.17, uSeed * 1.31);
    // the lower edge (uEdge of the plane up from its bottom) billows slowly; above it the layer is thick
    float e = uEdge + uBillow * (fbm(vec2(vUv.x * 5.0 + o.x, uT * 0.07)) - 0.5) + 0.04 * sin(vUv.x * 9.0 + uT * 0.4 + uSeed);
    // XE_GAS: fine tendrils hang off the lower edge
    e += uWisp * (fbm(vec2(vUv.x * 7.5 + o.y, vUv.y * 2.6 - uT * 0.045 + o.x)) - 0.5);
    float cov = smoothstep(e - uFoot, e + 0.1, vUv.y);
    // feathered sides and top: a haze filling the core's top, never a cut card
    float side = smoothstep(0.0, uSide, vUv.x) * smoothstep(1.0, 1.0 - uSide, vUv.x);
    float top = smoothstep(1.0, 1.0 - uTop, vUv.y);
    // billows: a soft cloudy body whose relief takes the case light from the upper left; matted fibres over it
    vec2 q = vec2(vUv.x * 3.6, vUv.y * 1.9) + o + vec2(0.0, uT * 0.03);
    float n = fbm(q);
    float gx = fbm(q + vec2(0.04, 0.0)) - n, gy = fbm(q + vec2(0.0, 0.04)) - n;
    float lit = clamp(0.82 + (-gx + gy) * uRelief, 0.45, 1.25);
    // a heavy gas, cold and dark (sweep 8: a fine fibre noise and a pale grey read as a strip of felt)
    vec3 col = vec3(0.115, 0.12, 0.15) * (0.7 + 0.6 * n) * lit * uLit;
    // XE_GAS: its upper side takes the case light, its underside the glow of the hot bottom; it pools in clumps
    float hgt = clamp((vUv.y - uEdge + uFoot) / (1.0 - uEdge + uFoot), 0.0, 1.0);
    col *= mix(2.0 - uTopLit, uTopLit, hgt);
    col += uWarm * (1.0 - hgt) * (1.0 - hgt) * (0.6 + 0.8 * n);
    float puff = smoothstep(0.3, 0.72, fbm(vec2(vUv.x * 2.3 + o.x * 0.61, vUv.y * 1.25 + o.y * 0.83 + uT * 0.018)));
    float a = uAmt * uAlpha * cov * side * top * (0.45 + 0.8 * n) * mix(1.0, uThin + (1.25 - uThin) * puff, uPuff);
    gl_FragColor = vec4(col, clamp(a, 0.0, 0.94));
  }`;

// ---------------------------------------------------------------- the hero
export class PcCore {
  /** the whole model (cm); add to your scene, scale it as you like */
  readonly group = new THREE.Group();
  /** everything that shakes (all but the plinth and the case) */
  readonly model = new THREE.Group();
  /** the upper plate and everything riding on it (guide tubes, gantry) */
  readonly plate = new THREE.Group();
  private plateMats!: { steel: THREE.MeshStandardMaterial; heads: THREE.MeshStandardMaterial; cut: THREE.MeshStandardMaterial; base: { steel: THREE.Color; heads: THREE.Color; cut: THREE.Color; rough: number; metal: number } };
  /** the glass case */
  readonly glassCase = new THREE.Group();
  private heat: THREE.DataTexture;
  /** the shown heat per texel (CPU copy, 0..4, up to HEAT_WHITE where white-hot) and its half-float texture data */
  private heatHH: Float32Array;
  private heatData: Uint16Array;
  private glowU = { uGlow: { value: 1 }, uEmber: { value: 0 } };
  private sparks = new SparkSprites(SPARKS_N);
  private rodMeshes: { abs: THREE.Mesh; tip: THREE.Mesh; cup: THREE.Mesh; hanger: THREE.Mesh }[] = [];
  private backRods!: THREE.InstancedMesh;
  private backRodPos: { x: number; z: number }[] = [];
  private water: { body: THREE.Mesh; face: THREE.Mesh; mat: THREE.MeshStandardMaterial; faceMat: THREE.MeshStandardMaterial; men: THREE.Mesh; tex: THREE.Texture }[] = [];
  private steamMats: THREE.ShaderMaterial[] = [];
  private bubbles!: THREE.InstancedMesh;
  private standMat?: THREE.MeshPhysicalMaterial;
  private xenon: THREE.Mesh[] = [];
  private xenonMats: THREE.ShaderMaterial[] = [];
  private steamVol!: THREE.Mesh;
  private steamVolMat!: THREE.ShaderMaterial;
  /** BLAST11: the lid's cut-face edge glow's weight (0 = before) */
  private edge11 = { value: 0 };
  /** the scene's ambient fill for the steam (found at render time; it dims with the room's tubes) */
  private steamAmbScene: THREE.Light[] | null = null;
  private tubes: THREE.Object3D[] = [];
  private glassMats: THREE.Material[] = [];
  private menMat11: THREE.MeshBasicMaterial | null = null;
  private tubeMat11: THREE.MeshBasicMaterial | null = null;
  private gantry!: THREE.Group;
  private labelMat!: THREE.MeshStandardMaterial;
  /** the museum case light (its intensity at lit = 1; scaled by the group's world scale at pose time) */
  caseLight!: THREE.SpotLight;
  private s: CoreState = { ...CORE_DEFAULT };
  private tmpM = new THREE.Matrix4();
  /** channel index → fuel channel number (or −1 for a rod channel) */
  private fuelOf = CORE.x.map((_, i) => CORE.fuel.indexOf(i));
  private tmpV = new THREE.Vector3();

  static async create(cin: Cinema, o: CoreOpts = {}) {
    await loadFonts();
    await document.fonts.load('700 40px "Inter Tight"');
    const c = new PcCore(o.stand ?? 0);
    c.build();
    c.takeEnv(cin);
    c.shadows();
    return c;
  }

  /**
   * Every material takes the Cinema's environment explicitly (so its reflections are ours to set, not the
   * scene's milky default): each material's share is in userData.env; `k` scales them all (1 = as designed).
   */
  envLevel(k: number) {
    this.group.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (m && (m as THREE.MeshStandardMaterial).isMeshStandardMaterial) m.envMapIntensity = (m.userData.env ?? 0.3) * k;
    });
  }
  /**
   * Shadows (builder A's room casts soft shadows from an overhead key): every opaque mesh casts and receives, so
   * the stand and plinth sit on the floor and the plate shades the top of the face. Transparent parts never do.
   */
  shadows(cast = true, receive = true) {
    this.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const mat = m.material as THREE.Material;
      const opaque = mat && !mat.transparent && !(mat as THREE.ShaderMaterial).isShaderMaterial;
      m.castShadow = cast && opaque;
      m.receiveShadow = receive && opaque;
    });
  }
  private takeEnv(cin: Cinema) {
    this.group.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (m && (m as THREE.MeshStandardMaterial).isMeshStandardMaterial) m.envMap = cin.envMap;
    });
    this.envLevel(1);
  }

  /** the display stand's enamel, × k (the drop: lit by the core's fake front lamp its cut-flat green face filled 9:16's foot) */
  standShade(k: number) {
    this.standMat?.color.set(PC.enamel).multiplyScalar(k);
  }
  /** the model's own frame inside group (raised by the stand) */
  readonly lift = new THREE.Group();
  private constructor(readonly stand: number) {
    this.heatHH = new Float32Array(HEAT_W * HEAT_H);
    this.heatData = new Uint16Array(HEAT_W * HEAT_H);
    this.heat = new THREE.DataTexture(this.heatData, HEAT_W, HEAT_H, THREE.RedFormat, THREE.HalfFloatType);
    this.heat.magFilter = THREE.LinearFilter;
    this.heat.minFilter = THREE.LinearFilter;
    this.heat.needsUpdate = true;
    this.group.add(this.lift);
    this.lift.position.y = stand;
    this.lift.add(this.model, this.glassCase);
    this.model.add(this.plate);
  }

  // ---------------------------------------------------------------- build
  private build() {
    const { R, H, y0, y1, pitch, rc } = CORE;
    const gt = graphiteTex();
    const graphite = new THREE.MeshStandardMaterial({ color: '#b4b9be', map: gt.map, roughnessMap: gt.rough, roughness: 0.55, metalness: 0.3, emissive: '#000000' });
    graphite.userData.env = 0.22;
    gt.map.repeat.set(0.08, 0.08);
    gt.rough.repeat.set(0.08, 0.08);
    heatPatch(graphite, this.heat, this.glowU);
    const steel = new THREE.MeshStandardMaterial({ color: '#8d9396', metalness: 0.85, roughness: 0.38 });
    steel.userData.env = 0.55;
    const darkSteel = new THREE.MeshStandardMaterial({ color: '#4a4f53', metalness: 0.8, roughness: 0.45 });
    darkSteel.userData.env = 0.45;
    const brass = new THREE.MeshStandardMaterial({ color: PC.brass, metalness: 0.9, roughness: 0.32 });
    brass.userData.env = 0.7;
    // (MODEL11, POST11) the brass of the case's posts and the gantry's: brushed along its length, aged and satin, and
    // capped so the key and the case light can't blow it out (the case's posts are also round, with collars)
    let caseBrass = brass;
    if (MODEL11) {
      const [bv, bc] = mkCanvas(64, 4);
      for (let x = 0; x < 64; x++) {
        const v = Math.round(255 * (0.62 + 0.38 * h2(x, 5, 91)));
        bc.fillStyle = `rgb(${v},${v},${v})`;
        bc.fillRect(x, 0, 1, 4);
      }
      const brush = mkTexture(bv, false, true);
      caseBrass = new THREE.MeshStandardMaterial({ color: new THREE.Color(PC.brass).multiplyScalar(POST11.tone), metalness: 0.9, roughness: POST11.rough, roughnessMap: brush, userData: { env: POST11.env } });
      caseBrass.onBeforeCompile = (s) => {
        s.fragmentShader = s.fragmentShader.replace(
          '#include <opaque_fragment>',
          `{ float pl = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b)); outgoingLight *= ${POST11.cap.toFixed(3)} * (1.0 - exp(-pl / ${POST11.cap.toFixed(3)})) / max(pl, 1e-4); }
          #include <opaque_fragment>`,
        );
      };
      caseBrass.customProgramCacheKey = () => 'pc-core-post11';
    }
    const hatch = new THREE.MeshStandardMaterial({ map: hatchTex(), metalness: 0.6, roughness: 0.45 });
    hatch.userData.env = 0.35;
    (hatch.map as THREE.Texture).repeat.set(0.12, 0.12);

    // --- the graphite: front-row half blocks with a groove (a channel cut through its axis)
    const shape = new THREE.Shape();
    const g = 0.12, bev = BLOCK_CHAMFER, w2 = pitch / 2 - g - bev, d = pitch * 0.5;
    const ra = rc + bev, aa = Math.asin(bev / ra);
    shape.moveTo(-w2, bev);
    shape.lineTo(-Math.sqrt(ra * ra - bev * bev), bev);
    shape.absarc(0, 0, ra, Math.PI - aa, aa, true);
    shape.lineTo(w2, bev);
    shape.lineTo(w2, d);
    shape.lineTo(-w2, d);
    shape.closePath();
    const bh = CORE.block;
    const blockGeo = new THREE.ExtrudeGeometry(shape, { depth: bh - 2 * bev - g, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 2, curveSegments: 20 });
    blockGeo.rotateX(-Math.PI / 2); // shape y (depth into the core) → −z; extrusion → +y
    blockGeo.translate(0, bev, 0);
    const perCol = Math.round(H / bh);
    const blocks = new THREE.InstancedMesh(blockGeo, graphite, N * perCol);
    let k = 0;
    for (let i = 0; i < N; i++)
      for (let j = 0; j < perCol; j++) {
        this.tmpM.makeTranslation(CORE.x[i], y0 + j * bh + g / 2, 0);
        blocks.setMatrixAt(k++, this.tmpM);
      }
    this.model.add(blocks);
    // the back of the core: a dark backer behind the front row, the curved reflector wall and the top under the plate
    const backer = new THREE.Mesh(new THREE.PlaneGeometry(2 * R, H), new THREE.MeshStandardMaterial({ color: '#0d0e0f', roughness: 1, userData: { env: 0 } }));
    backer.position.set(0, y0 + H / 2, -pitch * 0.5 - 0.05);
    this.model.add(backer);
    // (sweep 7) its own heat patch (SHELL), and its geometry in the model's cm, so the heat map reads at each height
    // (placed with the mesh, it read the bottom row's heat all the way up)
    const shellMat = graphite.clone();
    heatPatch(shellMat, this.heat, this.glowU, true);
    const shellGeo = new THREE.CylinderGeometry(R, R, H, 72, 8, true, Math.PI / 2, Math.PI);
    shellGeo.translate(0, y0 + H / 2, 0);
    const shell = new THREE.Mesh(shellGeo, shellMat);
    this.model.add(shell);
    // shell block joints: thin dark rings and staves drawn as geometry would be heavy; a joint texture instead
    // (the shell is mostly seen at the edges of the frame)

    // --- channel liners (zirconium tubes) in every groove: thin half tubes
    const liner = new THREE.MeshStandardMaterial({ color: '#80868a', metalness: 0.7, roughness: 0.42, side: THREE.DoubleSide, userData: { env: 0.4 } });
    const linerGeo = new THREE.CylinderGeometry(rc * 0.97, rc * 0.97, H, 28, 1, true, Math.PI / 2, Math.PI);
    // an empty brake-rod channel reads as a dark bore (so only the rod itself reads as a rod)
    const boreMat = new THREE.MeshStandardMaterial({ color: '#16181a', metalness: 0.5, roughness: 0.55, side: THREE.DoubleSide, userData: { env: 0.15 } });
    for (let i = 0; i < N; i++) {
      const m = new THREE.Mesh(linerGeo, CORE.rodCh.includes(i) ? boreMat : liner);
      m.position.set(CORE.x[i], y0 + H / 2, 0);
      this.model.add(m);
    }

    // --- fuel channels: the fuel rod, the water (a back half-cylinder and its cut face), the steam above it
    const fuelMat = new THREE.MeshStandardMaterial({ color: '#5d6266', metalness: 0.7, roughness: 0.4, userData: { env: 0.5 } });
    const fuelGeo = new THREE.CylinderGeometry(rc * 0.36, rc * 0.36, H - 1, 16);
    const waterBodyGeo = new THREE.CylinderGeometry(rc * 0.94, rc * 0.94, 1, 28, 1, false, Math.PI / 2, Math.PI);
    waterBodyGeo.translate(0, 0.5, 0);
    const waterFaceGeo = new THREE.PlaneGeometry(rc * 1.88, 1);
    waterFaceGeo.translate(0, 0.5, 0);
    // the column deepens below its surface (WATER_LOOK.deep): vertex colours from the surface (y 1) to the bottom
    {
      const pos = waterFaceGeo.attributes.position;
      const col = new Float32Array(pos.count * 3);
      for (let v = 0; v < pos.count; v++) {
        const k = pos.getY(v);
        for (let ch = 0; ch < 3; ch++) col[v * 3 + ch] = WATER_LOOK.deep[ch] + (1 - WATER_LOOK.deep[ch]) * k;
      }
      waterFaceGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    }
    const steamGeo = new THREE.PlaneGeometry(rc * 1.9, H);
    const wTex = waterTex();
    const menGeo = new THREE.PlaneGeometry(rc * 1.9, 0.32);
    const menMat = new THREE.MeshBasicMaterial({ color: '#d8ecff', transparent: true, opacity: 0.85, depthWrite: false });
    // (MODEL11, GLASS11) water in glass: the meniscus as a curved lit edge over its dark band, and each channel's glass tube
    const menGeo11 = new THREE.PlaneGeometry(rc * 1.9, GLASS11.menH);
    const menMat11 = (this.menMat11 = MODEL11 ? new THREE.MeshBasicMaterial({ map: meniscusTex(), transparent: true, depthWrite: false }) : null);
    const tubeGeo11 = new THREE.PlaneGeometry(rc * 1.9, H);
    const tubeMat11 = (this.tubeMat11 = MODEL11 ? new THREE.MeshBasicMaterial({ map: tubeGlassTex(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }) : null);
    for (const i of CORE.fuel) {
      const x = CORE.x[i];
      const f = new THREE.Mesh(fuelGeo, fuelMat);
      f.position.set(x, y0 + H / 2, -rc * 0.25);
      this.model.add(f);
      const mat = new THREE.MeshStandardMaterial({ color: PC.water, emissive: PC.water, emissiveIntensity: 0.25, transparent: true, opacity: 0.62, roughness: 0.06, metalness: 0.1, depthWrite: false, userData: { env: 0.9 } });
      const wt = wTex.clone();
      wt.needsUpdate = true;
      const faceMat = new THREE.MeshStandardMaterial({ color: '#9ec2e6', map: wt, vertexColors: true, emissive: '#1d4f82', emissiveIntensity: 0.3, transparent: true, opacity: 0.82, roughness: 0.14, metalness: 0.05, depthWrite: false, userData: { env: 0.6 } });
      if (MODEL11) {
        mat.emissive.multiplyScalar(GLASS11.glow);
        faceMat.emissive.multiplyScalar(GLASS11.glow);
      }
      const body = new THREE.Mesh(waterBodyGeo, mat);
      const face = new THREE.Mesh(waterFaceGeo, faceMat);
      body.position.set(x, y0, 0);
      face.position.set(x, y0, 0.02);
      body.renderOrder = face.renderOrder = 2;
      // the meniscus: a thin bright line where the water meets the steam
      const men = new THREE.Mesh(menMat11 ? menGeo11 : menGeo, menMat11 ?? menMat);
      men.position.set(x, y0 + H, 0.05);
      men.renderOrder = 3;
      this.model.add(body, face, men);
      if (tubeMat11) {
        const tg = new THREE.Mesh(tubeGeo11, tubeMat11);
        tg.position.set(x, y0 + H / 2, 0.07);
        tg.renderOrder = 3;
        this.model.add(tg);
      }
      this.water.push({ body, face, mat, faceMat, men, tex: wt });
      const sm = new THREE.ShaderMaterial({
        vertexShader: STEAM_VERT,
        fragmentShader: STEAM_FRAG,
        uniforms: { uT: { value: 0 }, uAmt: { value: 0 }, uSeed: { value: i * 3.7 }, uLo: { value: 1 } },
        transparent: true,
        depthWrite: false,
      });
      const st = new THREE.Mesh(steamGeo, sm);
      st.position.set(x, y0 + H / 2, 0.05);
      st.renderOrder = 3;
      this.model.add(st);
      this.steamMats.push(sm);
    }
    // bubbles: 16 per fuel channel
    const bubMat = new THREE.MeshStandardMaterial({ color: '#e8f2ff', emissive: '#9cc4ff', emissiveIntensity: 0.3, transparent: true, opacity: 0.75, roughness: 0.1, depthWrite: false, userData: { env: 0.6 } });
    this.bubbles = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), bubMat, CORE.fuel.length * 16);
    this.bubbles.renderOrder = 3;
    this.model.add(this.bubbles);

    // --- brake rods in the face: absorber (dark, ringed), steel coupling, red speed-up tip, hanger rod up to the drive
    // the brake: a long stack of dark absorber segments in a steel sleeve (a fine joint every 5 cm)
    const absTex = (() => {
      const [cv, c] = mkCanvas(64, 1024);
      c.fillStyle = '#26282b';
      c.fillRect(0, 0, 64, 1024);
      for (let k = 0; k < 1024; k += 2) {
        c.fillStyle = `rgba(${h2(1, k, 51) > 0.5 ? '255,255,255' : '0,0,0'},${0.04 * h2(2, k, 52)})`;
        c.fillRect(0, k, 64, 2);
      }
      for (let k = 0; k <= 10; k++) {
        const y = Math.round((k / 10) * 1024);
        c.fillStyle = '#0a0b0c';
        c.fillRect(0, y - 3, 64, 4);
        c.fillStyle = 'rgba(160,166,172,0.55)';
        c.fillRect(0, y + 1, 64, 2);
      }
      return mkTexture(cv);
    })();
    // (sweep 7) the absorber's steel sleeve is satin (a soft gleam runs down it in a key light) and the tip is red
    // enamel under a clear lacquer (a crisp gleam down its length), so the rods read round, never flat bars
    const absMat = new THREE.MeshStandardMaterial({ color: '#ffffff', map: absTex, metalness: ROD_FINISH.absMetal, roughness: ROD_FINISH.absRough, userData: { env: 0.25 } });
    const tipMat = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(PC.red).multiplyScalar(ROD_FINISH.tipShade), metalness: 0, roughness: ROD_FINISH.tipRough, clearcoat: 1, clearcoatRoughness: ROD_FINISH.tipCoat, emissive: PC.red, emissiveIntensity: 0.06, userData: { env: 0.35 } });
    const chrome = new THREE.MeshStandardMaterial({ color: PC.chrome, metalness: 1, roughness: 0.15, userData: { env: 0.98 } });
    const rr = CORE.rodR;
    const absGeo = new THREE.CylinderGeometry(rr, rr, H, 24);
    absGeo.translate(0, H / 2, 0);
    const tipGeo = new THREE.CylinderGeometry(rr, rr, CORE.tipL, 24);
    tipGeo.translate(0, CORE.tipL / 2, 0);
    const cupGeo = new THREE.CylinderGeometry(rr * 0.8, rr * 0.8, CORE.coupling, 16);
    cupGeo.translate(0, CORE.coupling / 2, 0);
    const hangGeo = new THREE.CylinderGeometry(rr * 0.25, rr * 0.25, 1, 8);
    hangGeo.translate(0, 0.5, 0);
    for (const i of CORE.rods) {
      const abs = new THREE.Mesh(absGeo, absMat);
      const tip = new THREE.Mesh(tipGeo, tipMat);
      const cup = new THREE.Mesh(cupGeo, chrome);
      const hanger = new THREE.Mesh(hangGeo, chrome);
      for (const m of [abs, tip, cup, hanger]) m.position.x = CORE.x[i];
      for (const m of [abs, tip, cup, hanger]) m.position.z = -rc * 0.12;
      this.model.add(abs, tip, cup, hanger);
      this.rodMeshes.push({ abs, tip, cup, hanger });
    }
    // rod channels continue below the core as glass sleeves (so a tip below the core still shows)
    const sleeveMat = new THREE.MeshPhysicalMaterial({ color: '#000000', roughness: 0.05, metalness: 0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, userData: { env: 1.4 } });
    for (const i of CORE.rods) {
      const sl = new THREE.Mesh(new THREE.CylinderGeometry(rc * 0.9, rc * 0.9, y0 - CORE.plinthH, 20, 1, true), sleeveMat);
      sl.position.set(CORE.x[i], (y0 + CORE.plinthH) / 2, -rc * 0.12);
      this.model.add(sl);
    }

    // --- lower plate and supports
    const halfDisc = (r: number, t: number) => {
      const s = new THREE.Shape();
      s.moveTo(-r, 0);
      s.absarc(0, 0, r, Math.PI, 0, true);
      s.lineTo(-r, 0);
      const geo = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 64 });
      geo.rotateX(-Math.PI / 2);
      return geo;
    };
    const lower = new THREE.Mesh(halfDisc(R + 2, CORE.lowerT), steel);
    lower.position.y = y0 - CORE.lowerT;
    this.model.add(lower);
    const lowerCut = new THREE.Mesh(new THREE.PlaneGeometry(2 * R + 4, CORE.lowerT), hatch);
    lowerCut.position.set(0, y0 - CORE.lowerT / 2, 0.02);
    this.model.add(lowerCut);
    // the cross-shaped support and legs (steel), with the lower water pipes
    for (const x of [-R * 0.75, -R * 0.25, R * 0.25, R * 0.75]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(2.2, y0 - CORE.lowerT - CORE.plinthH, 2.2), darkSteel);
      leg.position.set(x, CORE.plinthH + (y0 - CORE.lowerT - CORE.plinthH) / 2, -R * 0.45);
      this.model.add(leg);
    }
    for (const i of CORE.fuel) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, y0 - CORE.lowerT - CORE.plinthH, 8), steel);
      pipe.position.set(CORE.x[i], CORE.plinthH + (y0 - CORE.lowerT - CORE.plinthH) / 2, -rc * 0.6);
      this.model.add(pipe);
    }

    // --- the upper plate (pivot at its resting centre) with standpipe holes, guide tubes and the drive gantry
    const pc = this.anchorModel('plate', 0);
    this.plate.position.copy(pc);
    // the plate's own materials, so the blast can scorch it alone (SCORCH)
    const plateSteel = steel.clone(), plateHeads = darkSteel.clone(), plateCut = hatch.clone();
    this.plateMats = { steel: plateSteel, heads: plateHeads, cut: plateCut, base: { steel: steel.color.clone(), heads: darkSteel.color.clone(), cut: hatch.color.clone(), rough: steel.roughness, metal: steel.metalness } };
    const top = new THREE.Mesh(halfDisc(CORE.plateR, CORE.plateT), plateSteel);
    top.position.set(-pc.x, y1 - pc.y, -pc.z);
    this.plate.add(top);
    if (BLAST11.on) {
      // BLAST11: the cut face's glow at its lower edge (the side that faced the fire), dark above, cooler toward its ends
      const E = BLAST11.edge;
      const w = this.edge11;
      plateCut.onBeforeCompile = (sh) => {
        sh.uniforms.uEdge11 = w;
        // the face's own 0..1 (the hatch map's uv is repeated)
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec2 vUv11;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvUv11 = uv;');
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>\nuniform float uEdge11;\nvarying vec2 vUv11;')
          .replace(
            '#include <map_fragment>',
            `#include <map_fragment>
            {
              float v11 = clamp(vUv11.y, 0.0, 1.0);
              diffuseColor.rgb *= mix(1.0, mix(${f3(E.dark)}, 1.0, exp(-v11 / ${f3(E.fall)})), uEdge11);
            }`,
          )
          .replace(
            '#include <emissivemap_fragment>',
            `#include <emissivemap_fragment>
            {
              float v11 = clamp(vUv11.y, 0.0, 1.0), u11 = abs(vUv11.x * 2.0 - 1.0);
              float g11 = mix(${f3(E.floor)}, ${f3(E.gain)}, exp(-v11 / ${f3(E.fall)})) * mix(1.0, ${f3(E.ends)}, u11 * u11);
              totalEmissiveRadiance *= mix(1.0, g11, uEdge11);
            }`,
          );
      };
      plateCut.customProgramCacheKey = () => 'pc-plate-cut-edge11';
    }
    const topCut = new THREE.Mesh(new THREE.PlaneGeometry(2 * CORE.plateR, CORE.plateT), plateCut);
    topCut.position.set(-pc.x, y1 + CORE.plateT / 2 - pc.y, 0.02 - pc.z);
    this.plate.add(topCut);
    // standpipe heads on the plate's top: a grid over the half disc
    const headGeo = new THREE.CylinderGeometry(rc * 0.62, rc * 0.62, 1.4, 14);
    const heads: THREE.Vector3[] = [];
    for (let gx = -5; gx <= 5; gx++)
      for (let gz = 0; gz <= 6; gz++) {
        const x = (gx + 0.0) * pitch, z = -(gz + 0.5) * pitch;
        if (x * x + z * z > (R - pitch * 0.4) ** 2) continue;
        heads.push(new THREE.Vector3(x, y1 + CORE.plateT + 0.7, z));
      }
    const headMesh = new THREE.InstancedMesh(headGeo, plateHeads, heads.length);
    heads.forEach((p, i) => {
      this.tmpM.makeTranslation(p.x - pc.x, p.y - pc.y, p.z - pc.z);
      headMesh.setMatrixAt(i, this.tmpM);
    });
    this.plate.add(headMesh);
    // glass guide tubes over the face rods (the withdrawn rods ride up inside them) and the gantry
    const tubeH = CORE.gantry - (y1 + CORE.plateT);
    const tubeGeo = new THREE.CylinderGeometry(rc * 0.85, rc * 0.85, tubeH, 20, 1, true);
    for (const i of CORE.rods) {
      const tb = new THREE.Mesh(tubeGeo, sleeveMat);
      tb.position.set(CORE.x[i] - pc.x, y1 + CORE.plateT + tubeH / 2 - pc.y, -rc * 0.12 - pc.z);
      this.plate.add(tb);
      this.tubes.push(tb);
    }
    // back-row rods (seen over the plate): instanced absorbers poking up when withdrawn
    for (let gx = -4; gx <= 4; gx += 2)
      for (let gz = 1; gz <= 5; gz += 2) {
        const x = gx * pitch, z = -(gz + 0.5) * pitch;
        if (x * x + z * z > (R - pitch) ** 2) continue;
        this.backRodPos.push({ x, z });
      }
    this.backRods = new THREE.InstancedMesh(absGeo, absMat, this.backRodPos.length);
    this.model.add(this.backRods);
    const gantry = (this.gantry = new THREE.Group());
    const rail = new THREE.Mesh(new RoundedBoxGeometry(2 * R + 6, 2.4, 3.2, 2, 0.4), brass);
    rail.position.set(0, CORE.gantry + 1.2, -rc * 0.12);
    gantry.add(rail);
    for (const x of [-R - 1.5, R + 1.5]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, CORE.gantry - (y1 + CORE.plateT), 12), caseBrass);
      post.position.set(x, (CORE.gantry + y1 + CORE.plateT) / 2, -rc * 0.12);
      gantry.add(post);
    }
    for (const i of CORE.rods) {
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 2.6, 18), darkSteel);
      drum.rotation.z = Math.PI / 2;
      drum.position.set(CORE.x[i], CORE.gantry + 3.6, -rc * 0.12);
      gantry.add(drum);
    }
    gantry.position.sub(pc);
    this.plate.add(gantry);

    // --- the plinth: black lacquer, a brass edge, the engraved brass plate
    const plinth = new THREE.Mesh(
      new RoundedBoxGeometry(CORE.plinthW, CORE.plinthH, CORE.plinthD, 3, 0.8),
      new THREE.MeshPhysicalMaterial({ color: PC.bakelite, roughness: 0.28, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.12, userData: { env: 0.5 } }),
    );
    plinth.position.set(0, CORE.plinthH / 2, -R + CORE.plinthD / 2 - 12);
    this.lift.add(plinth);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(CORE.plinthW + 0.4, 0.6, CORE.plinthD + 0.4), brass);
    edge.position.set(0, CORE.plinthH - 0.3, plinth.position.z);
    this.lift.add(edge);
    if (MODEL11) {
      // (GROUND11) the model stands on the lacquer: a soft shadow under the core's footprint, darker under the pipes and legs
      const gw = 2 * R + 28, gd = R + 30, front = R / 2 - 1;
      const sh = new THREE.Mesh(new THREE.PlaneGeometry(gw, gd), new THREE.MeshBasicMaterial({ map: groundTex(gw, gd, front), transparent: true, depthWrite: false }));
      sh.rotation.x = -Math.PI / 2;
      sh.position.set(0, CORE.plinthH + 0.08, -front);
      sh.renderOrder = 1;
      this.lift.add(sh);
    }
    this.labelMat = new THREE.MeshStandardMaterial({ map: plateLabelTex(), metalness: 0.75, roughness: 0.35, userData: { env: 0.6 } });
    const label = new THREE.Mesh(new THREE.PlaneGeometry(56, 8.75), this.labelMat);
    const la = this.anchor('label');
    label.position.copy(la).y -= this.stand;
    this.lift.add(label);
    // the display stand: an enamelled steel cabinet with a recessed kick plate
    if (this.stand > 0) {
      const enamel = new THREE.MeshPhysicalMaterial({ color: PC.enamel, roughness: 0.42, metalness: 0.05, clearcoat: 0.6, clearcoatRoughness: 0.3, userData: { env: 0.35 } });
      const cab = new THREE.Mesh(new RoundedBoxGeometry(CORE.plinthW - 6, this.stand - 6, CORE.plinthD - 6, 3, 1.2), enamel);
      cab.position.set(0, 6 + (this.stand - 6) / 2, plinth.position.z);
      this.standMat = enamel;
      const kick = new THREE.Mesh(new THREE.BoxGeometry(CORE.plinthW - 12, 6, CORE.plinthD - 12), darkSteel);
      kick.position.set(0, 3, plinth.position.z);
      this.group.add(cab, kick);
    }

    // --- xenon: a thick grey haze over the top third of the face, in soft layers through the rods (XE_BODY), its
    // lower edge soft and billowing
    {
      const xh = H * XE_DEPTH * 1.4;
      const geo = new THREE.PlaneGeometry(2 * R + 1, xh, 1, 1);
      XE_BODY.z.forEach((z, k) => {
        const mat = new THREE.ShaderMaterial({
          vertexShader: XENON_VERT,
          fragmentShader: XENON_FRAG,
          uniforms: {
            uAmt: { value: 0 }, uT: { value: 0 }, uLit: { value: 1 }, uEdge: { value: 1 - 1 / 1.4 }, uSeed: { value: k * 1.7 },
            uAlpha: { value: XE_BODY.alpha * (z > 0 ? XE_GAS.front : 1) }, uSide: { value: XE_BODY.side }, uTop: { value: XE_BODY.top }, uRelief: { value: XE_BODY.relief },
            uFoot: { value: XE_BODY.foot }, uBillow: { value: XE_BODY.billow },
            uPuff: { value: XE_GAS.puff }, uThin: { value: XE_GAS.thin }, uWisp: { value: XE_GAS.wisp }, uTopLit: { value: XE_GAS.top },
            uWarm: { value: new THREE.Vector3(...XE_GAS.warm) },
          },
          transparent: true,
          depthWrite: false,
        });
        const m = new THREE.Mesh(geo, mat);
        m.position.set(0, y1 - xh / 2, z);
        // back to front, so the nearer layers veil the farther
        m.renderOrder = 4 + k * 0.01;
        this.model.add(m);
        this.xenon.push(m);
        this.xenonMats.push(mat);
      });
    }

    // --- the case light: a small museum spot in the top front corner of the case, raking across the cut face so
    // the blocks' chamfers and the rods catch it (s.lit dims it with the room)
    this.caseLight = new THREE.SpotLight('#fff4e6', 0, 0, 0.62, 0.65, 2);
    this.caseLight.position.set(-34, CORE.caseTop - 6, 26);
    this.caseLight.target.position.set(4, y0 + H * 0.45, 0);
    this.lift.add(this.caseLight, this.caseLight.target);

    // --- sparks
    this.model.add(this.sparks.mesh);

    // --- the steam cloud out of the top (the drop): a raymarched volume in a box over the core
    this.buildSteam();

    // --- the glass case: thin panes with brass corner posts and a top frame
    // glass: no diffuse at all, only the Fresnel reflection, added on top (so it never fogs what's behind it;
    // faint face-on, bright at grazing angles along the case's edges, as real glass is)
    const glass = new THREE.MeshPhysicalMaterial({ color: '#000000', roughness: 0.04, metalness: 0, specularIntensity: 0.35, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, userData: { env: 0.9 } });
    this.glassMats.push(glass);
    const cx0 = -CORE.plinthW / 2 + 3, cx1 = CORE.plinthW / 2 - 3;
    const cz0 = plinth.position.z - CORE.plinthD / 2 + 3, cz1 = plinth.position.z + CORE.plinthD / 2 - 3;
    const ch = CORE.caseTop - CORE.plinthH;
    const pane = (w: number, h: number, x: number, y: number, z: number, ry: number) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glass);
      m.position.set(x, y, z);
      m.rotation.y = ry;
      m.renderOrder = 7;
      this.glassCase.add(m);
    };
    const cy = CORE.plinthH + ch / 2;
    pane(cx1 - cx0, ch, (cx0 + cx1) / 2, cy, cz1, 0);
    pane(cx1 - cx0, ch, (cx0 + cx1) / 2, cy, cz0, 0);
    pane(cz1 - cz0, ch, cx0, cy, (cz0 + cz1) / 2, Math.PI / 2);
    pane(cz1 - cz0, ch, cx1, cy, (cz0 + cz1) / 2, Math.PI / 2);
    const topPane = new THREE.Mesh(new THREE.PlaneGeometry(cx1 - cx0, cz1 - cz0), glass);
    topPane.rotation.x = -Math.PI / 2;
    topPane.position.set((cx0 + cx1) / 2, CORE.caseTop, (cz0 + cz1) / 2);
    this.glassCase.add(topPane);
    for (const x of [cx0, cx1])
      for (const z of [cz0, cz1]) {
        const post = new THREE.Mesh(MODEL11 ? new THREE.CylinderGeometry(POST11.r, POST11.r, ch, 20) : new THREE.BoxGeometry(0.9, ch, 0.9), caseBrass);
        post.position.set(x, cy, z);
        this.glassCase.add(post);
        if (MODEL11)
          for (const yc of [CORE.plinthH + POST11.collar[1] / 2, CORE.caseTop - 0.45 - POST11.collar[1] / 2]) {
            const collar = new THREE.Mesh(new THREE.CylinderGeometry(POST11.collar[0], POST11.collar[0], POST11.collar[1], 20), caseBrass);
            collar.position.set(x, yc, z);
            this.glassCase.add(collar);
          }
      }
    for (const z of [cz0, cz1]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(cx1 - cx0, 0.9, 0.9), caseBrass);
      bar.position.set((cx0 + cx1) / 2, CORE.caseTop, z);
      this.glassCase.add(bar);
    }
    for (const x of [cx0, cx1]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, cz1 - cz0), caseBrass);
      bar.position.set(x, CORE.caseTop, (cz0 + cz1) / 2);
      this.glassCase.add(bar);
    }
  }

  // ---------------------------------------------------------------- reading the model
  anchor(name: 'center' | 'face' | 'bottom' | 'top' | 'plate' | 'case' | 'label' | 'rod' | 'rodTop' | 'rodBottom' | 'channel', i = 0): THREE.Vector3 {
    const p = this.anchorModel(name, i);
    p.y += this.stand;
    return p;
  }
  /** the same point in the model's frame (inside `lift`, before the stand) */
  private anchorModel(name: Parameters<PcCore['anchor']>[0], i: number): THREE.Vector3 {
    const { y0, y1, H, R } = CORE;
    switch (name) {
      case 'center':
      case 'face':
        return new THREE.Vector3(0, y0 + H / 2, 0);
      case 'bottom':
        return new THREE.Vector3(0, y0 + H * 0.14, 0);
      case 'top':
        return new THREE.Vector3(0, y1 - H * XE_DEPTH * 0.45, 0);
      case 'plate':
        return new THREE.Vector3(0, y1 + CORE.plateT / 2, -R * 0.42);
      case 'case':
        return new THREE.Vector3(0, CORE.caseTop / 2, -R * 0.4);
      case 'label':
        return new THREE.Vector3(0, CORE.plinthH / 2, -R + CORE.plinthD - 12 + 0.05);
      case 'rod':
        return new THREE.Vector3(CORE.x[CORE.rods[i] ?? 5], y0 + H / 2, 0);
      case 'rodTop':
        return new THREE.Vector3(CORE.x[CORE.rods[i] ?? 5], y1, 0);
      case 'rodBottom':
        return new THREE.Vector3(CORE.x[CORE.rods[i] ?? 5], y0, 0);
      case 'channel':
        return new THREE.Vector3(CORE.x[CORE.fuel[i] ?? 0], y0 + H / 2, 0);
    }
  }

  /** rod i's red tip centre for insertion u */
  tip(i: number, u: number) {
    const r = rodY(u);
    return new THREE.Vector3(CORE.x[CORE.rods[i] ?? 5], (r.tipBottom + r.tipTop) / 2 + this.stand, 0);
  }

  /** where a rod's parts are at insertion u, in the group's frame (cm, stand included) */
  rodY(u: number) {
    const r = rodY(u);
    return { tipBottom: r.tipBottom + this.stand, tipTop: r.tipTop + this.stand, absBottom: r.absBottom + this.stand, absTop: r.absTop + this.stand };
  }

  /**
   * A framing in core-local cm for this aspect (w/h): the camera sits in front of the cut face (+z), a little
   * above, looking at the target. Fixed points only, so callers can blend between framings on their own clock.
   */
  view(name: 'case' | 'face' | 'top' | 'bottom' | 'rod' | 'plate' | 'water', aspect: number, i = 2) {
    const { y0, y1, H, R, pitch } = CORE;
    let cx = 0, cy = y0 + H / 2, hw = R + 4, hh = H / 2 + 6, fov = 30, up = 0.12;
    switch (name) {
      case 'case':
        // the whole model, its stand included
        cy = (CORE.caseTop + this.stand) / 2 - this.stand + 2;
        hw = CORE.plinthW / 2 + 4;
        hh = (CORE.caseTop + this.stand) / 2 + 4;
        up = 0.18;
        break;
      case 'face':
        cy = y0 + H / 2 + 3;
        hw = R + 5;
        hh = H / 2 + 10;
        break;
      case 'top':
        cy = y1 - 2;
        hw = R * 0.62;
        hh = H * 0.3;
        up = 0.2;
        break;
      case 'bottom':
        cy = y0 + H * 0.18;
        hw = R * 0.62;
        hh = H * 0.3;
        up = 0.05;
        break;
      case 'rod':
        cx = CORE.x[CORE.rods[i] ?? 5];
        cy = y0 + H * 0.6;
        hw = pitch * 2.2;
        hh = H * 0.62;
        fov = 26;
        up = 0.06;
        break;
      case 'plate':
        cy = y1 + 12;
        hw = R + 8;
        hh = 24;
        up = 0.3;
        break;
      case 'water':
        cx = CORE.x[CORE.fuel[i] ?? 5];
        cy = y0 + H / 2;
        hw = pitch * 2.2;
        hh = H * 0.56;
        fov = 26;
        break;
    }
    const tan = Math.tan(THREE.MathUtils.degToRad(fov) / 2);
    const dist = Math.max(hh / tan, hw / (tan * aspect));
    const target = new THREE.Vector3(cx, cy + this.stand, name === 'case' ? -R * 0.3 : 0);
    const pos = new THREE.Vector3(cx, target.y + dist * up, target.z + dist);
    return { pos, target, fov };
  }

  /** the local reaction at face point x (cm), v (0..1 up the core) for the last pose */
  reaction(x: number, v: number) {
    const s = this.s;
    const { R, pitch } = CORE;
    let a = s.power;
    const vv = clamp01(v);
    const even = 0.6 + 0.4 * Math.sin(Math.PI * (0.08 + 0.84 * vv));
    const b = s.bias;
    const prof = b < 0 ? lerp(even, 0.08 + 2.4 * Math.pow(1 - vv, 3), -b) : lerp(even, 0.08 + 2.4 * Math.pow(vv, 3), b);
    a *= prof * (0.72 + 0.28 * Math.cos(((x / R) * Math.PI) / 2));
    // the water brake: liquid in the fuel channels near x at height v
    let wsum = 0, gsum = 0;
    for (let k = 0; k < CORE.fuel.length; k++) {
      const dx = (x - CORE.x[CORE.fuel[k]]) / pitch;
      if (dx * dx > 6) continue;
      const gk = Math.exp(-dx * dx * 1.2);
      const level = clamp01(at(s.water, k));
      wsum += gk * smoothstep(level + 0.04, level - 0.04, vv);
      gsum += gk;
    }
    if (gsum > 0) a *= 1 - WATER_BRAKE * (wsum / gsum);
    // the brake rods: absorber swallows, the red tip boosts
    const H = CORE.H, tl = CORE.tipL / H, cp = CORE.coupling / H;
    for (let j = 0; j < CORE.rods.length; j++) {
      const dx = (x - CORE.x[CORE.rods[j]]) / (pitch * ROD_REACH);
      if (dx * dx > 9) continue;
      const gj = Math.exp(-dx * dx);
      const u = clamp01(at(s.rods, j));
      const absB = 1 - u, tipT = absB - cp, tipB = tipT - tl;
      const inTip = smoothstep(tipB - 0.03, tipB + 0.03, vv) * smoothstep(tipT + 0.03, tipT - 0.03, vv);
      const inAbs = smoothstep(absB - 0.03, absB + 0.05, vv);
      a *= (1 - ABSORB * gj * inAbs) * (1 + TIP_BOOST * s.flare * gj * inTip);
    }
    // xenon on top
    a *= 1 - XE_ABSORB * clamp01(s.xenon) * smoothstep(1 - XE_DEPTH, 1 - XE_DEPTH * 0.35, vv);
    // the white-hot front climbing from the bottom
    if (s.whiteHot > 0) a = Math.max(a, 5 * smoothstep(s.whiteHot * 1.15, s.whiteHot * 1.15 - 0.15, vv));
    return Math.max(0, a);
  }

  // ---------------------------------------------------------------- the steam cloud
  private buildSteam() {
    const B = STEAM_BOX;
    const geo = new THREE.BoxGeometry(B.x1 - B.x0, B.y1 - B.y0, B.z1 - B.z0);
    geo.translate((B.x0 + B.x1) / 2, (B.y0 + B.y1) / 2, (B.z0 + B.z1) / 2);
    const cx0 = -CORE.plinthW / 2 + 3, cx1 = CORE.plinthW / 2 - 3;
    const pz = -CORE.R + CORE.plinthD / 2 - 12;
    const mat = (this.steamVolMat = new THREE.ShaderMaterial({
      vertexShader: STEAM_VOL_VERT,
      fragmentShader: STEAM_VOL_FRAG,
      uniforms: {
        uT: { value: 0 },
        uAmt: { value: 0 },
        uTop: { value: STEAM_TOP[0] },
        uRise: { value: STEAM_RISE[0] },
        uSigma: { value: STEAM_SIGMA * STEAM10.thick },
        uLR: { value: STEAM10.reach },
        uMS: { value: STEAM10.ms },
        uClipK: { value: 1 },
        uClip: { value: new THREE.Vector4(cx0, cx1, pz - CORE.plinthD / 2 + 3, pz + CORE.plinthD / 2 - 3) },
        uClipTop: { value: CORE.caseTop },
        uCam: { value: new THREE.Vector3() },
        uLightCol: { value: new THREE.Vector3() },
        uAmb: { value: new THREE.Vector3() },
        uBoxMin: { value: new THREE.Vector3(B.x0, B.y0, B.z0) },
        uBoxMax: { value: new THREE.Vector3(B.x1, B.y1, B.z1) },
        uPlateInv: { value: new THREE.Matrix4() },
        uRods: { value: Array.from({ length: STEAM_RODS }, () => new THREE.Vector4()) },
        uRodN: { value: 0 },
        ...(BLAST11.on ? { uB11: { value: 0 } } : {}),
      },
      transparent: true,
      depthWrite: false,
      depthTest: true,
      // premultiplied: the march returns in-scattered light and coverage
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.OneFactor,
      blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    }));
    const vol = (this.steamVol = new THREE.Mesh(geo, mat));
    vol.renderOrder = 6;
    vol.frustumCulled = false;
    vol.visible = false;
    const U = mat.uniforms;
    const inv = new THREE.Matrix4();
    const cam = new THREE.Vector3();
    vol.onBeforeRender = (_r, scene, camera) => {
      // the camera (this sub-frame's lens position) in the model's cm
      cam.setFromMatrixPosition(camera.matrixWorld);
      vol.worldToLocal(cam);
      U.uCam.value.copy(cam);
      // a camera inside the box sees its back faces (and the analytic occluders do the work)
      const m = 3;
      const inside = cam.x > B.x0 - m && cam.x < B.x1 + m && cam.y > B.y0 - m && cam.y < B.y1 + m && cam.z > B.z0 - m && cam.z < B.z1 + m;
      mat.side = inside ? THREE.BackSide : THREE.FrontSide;
      mat.depthTest = !inside;
      // the plate: model → plate-local
      this.plate.updateMatrix();
      U.uPlateInv.value.copy(inv.copy(this.plate.matrix).invert());
      // the room's fill: the scene's hemisphere and ambient lights (they follow the tubes)
      if (!this.steamAmbScene || this.steamAmbScene.some((l) => !l.parent)) {
        const ls: THREE.Light[] = [];
        scene.traverse((o) => {
          if ((o as THREE.HemisphereLight).isHemisphereLight || (o as THREE.AmbientLight).isAmbientLight) ls.push(o as THREE.Light);
        });
        this.steamAmbScene = ls;
      }
      const amb = U.uAmb.value as THREE.Vector3;
      amb.set(0, 0, 0);
      for (const l of this.steamAmbScene) {
        if (!l.visible) continue;
        const hl = l as THREE.HemisphereLight;
        const k = l.intensity * STEAM_AMB;
        if (hl.isHemisphereLight) amb.add(new THREE.Vector3(hl.color.r + hl.groundColor.r, hl.color.g + hl.groundColor.g, hl.color.b + hl.groundColor.b).multiplyScalar(0.5 * k));
        else amb.add(new THREE.Vector3(l.color.r, l.color.g, l.color.b).multiplyScalar(k));
      }
      // the room's dim cool fill on the cloud's top (STEAM10.cool)
      amb.x += STEAM10.cool[0];
      amb.y += STEAM10.cool[1];
      amb.z += STEAM10.cool[2];
    };
    this.model.add(vol);
  }
  private poseSteam(t: number, s: CoreState) {
    const amt = clamp01(s.steam);
    this.steamVol.visible = amt > 0.002;
    if (!this.steamVol.visible) return;
    const U = this.steamVolMat.uniforms;
    U.uT.value = t;
    U.uAmt.value = amt;
    U.uTop.value = STEAM_TOP[0] + (STEAM_TOP[1] - STEAM_TOP[0]) * Math.pow(amt, 0.75);
    U.uRise.value = STEAM_RISE_STEADY > 0 ? STEAM_RISE_STEADY : STEAM_RISE[0] + STEAM_RISE[1] * amt;
    U.uClipK.value = s.glass > 0.5 ? 1 : 0;
    if (BLAST11.on) U.uB11.value = clamp01(s.blast11 ?? 0);
    // the core's light: its heat map's colour where the steam is (the top band weighted over the whole face)
    let top = 0, all = 0, nt = 0, na = 0;
    for (let j = 0; j < HEAT_H; j++)
      for (let i = 0; i < HEAT_W; i += 2) {
        const hh = Math.min(4, this.heatHH[j * HEAT_W + i]);
        all += hh;
        na++;
        if (j >= HEAT_H * 0.75) {
          top += hh;
          nt++;
        }
      }
    const hh = 0.7 * (top / nt) + 0.3 * (all / na);
    const c = heatRGB(hh);
    // white-hot, it lights the steam the colour it looks: a warm white (PC.heatWhite), not the heat ramp's amber
    const wh = clamp01(s.whiteHot);
    // (it follows the core's glow, softly: a brighter or dimmer grade of the face shouldn't swing the steam as much)
    const k = STEAM_LIGHT * Math.sqrt(Math.max(0, s.glow));
    (U.uLightCol.value as THREE.Vector3).set(
      lerp(c[0], STEAM_WHITE[0], wh) * k,
      lerp(c[1], STEAM_WHITE[1], wh) * k,
      lerp(c[2], STEAM_WHITE[2], wh) * k,
    );
    // the rods standing up out of the core occlude it: the face rods and the back rows (x, z, radius, top)
    const rods = U.uRods.value as THREE.Vector4[];
    let n = 0;
    for (let j = 0; j < CORE.rods.length && n < STEAM_RODS; j++) rods[n++].set(CORE.x[CORE.rods[j]], -CORE.rc * 0.12, CORE.rodR, rodY(at(s.rods, j)).absTop);
    let mean = 0;
    for (let j = 0; j < CORE.rods.length; j++) mean += clamp01(at(s.rods, j));
    mean /= CORE.rods.length;
    const bt = rodY(s.rodsBack ?? mean).absTop;
    for (const p of this.backRodPos) if (n < STEAM_RODS) rods[n++].set(p.x, p.z, CORE.rodR, bt);
    U.uRodN.value = n;
  }

  // ---------------------------------------------------------------- pose (every sub-frame)
  pose(t: number, state: Partial<CoreState> = {}) {
    const s: CoreState = { ...CORE_DEFAULT, ...state, plate: { ...CORE_DEFAULT.plate, ...(state.plate ?? {}) } };
    this.s = s;
    const { R, H, y0, y1, pitch, rc } = CORE;

    // shake: the whole model (not the plinth or the case)
    const sh = s.shake;
    this.model.position.set(
      sh * (Math.sin(t * 61.3) * 0.6 + Math.sin(t * 37.1 + 1.3) * 0.4),
      sh * 0.5 * (Math.sin(t * 53.7 + 2.1) * 0.6 + Math.sin(t * 29.3) * 0.4),
      sh * 0.4 * Math.sin(t * 47.9 + 0.7),
    );

    // heat map (pooled low at low power, the embers are shown brighter than the reaction alone would make them, so
    // "stalling, but still burning down here" reads)
    const gl = s.glow;
    const lowBoost = 1 + 1.6 * clamp01(-s.bias) * clamp01(1 - s.power);
    this.glowU.uGlow.value = gl;
    this.glowU.uEmber.value = clamp01(-s.bias);
    // white-hot (the drop): the front carries heat above the usual cap of 4, which only darkens the block joints and
    // grooves against the faces (heatPatch's hw), so the white core keeps its blocks; colour and brightness stay capped
    const wh = clamp01(s.whiteHot);
    for (let j = 0; j < HEAT_H; j++) {
      const v = (j + 0.5) / HEAT_H;
      const front = wh > 0 ? HEAT_WHITE * 63.75 * smoothstep(wh * 1.15, wh * 1.15 - 0.15, v) : 0;
      for (let i = 0; i < HEAT_W; i++) {
        const x = -R + ((i + 0.5) / HEAT_W) * 2 * R;
        const a = this.reaction(x, v);
        const o = j * HEAT_W + i;
        // shown heat: a little below 1 at normal running (a dull red-orange), white from ~3 (in 1/63.75 steps, as an
        // 8-bit map up to 4 always was)
        // (the headroom only where the map was already at its cap, so nothing gets brighter than it was)
        const b = Math.round(a * HEAT_SHOWN * lowBoost * 64);
        const q = b < 255 || wh <= 0 ? Math.min(255, b) : Math.min(HEAT_WHITE * 63.75, Math.max(b, front));
        this.heatHH[o] = q / 63.75;
        this.heatData[o] = THREE.DataUtils.toHalfFloat(q / 63.75);
      }
    }
    this.heat.needsUpdate = true;

    // water level, bubbles, steam in each fuel channel
    let bi = 0;
    for (let k = 0; k < CORE.fuel.length; k++) {
      const x = CORE.x[CORE.fuel[k]];
      const level = clamp01(at(s.water, k));
      const w = this.water[k];
      const hgt = Math.max(0.001, level * H);
      w.body.scale.y = w.face.scale.y = hgt;
      // the paint's caustics tile every 20 cm and drift up slowly; the meniscus rides the surface
      w.tex.repeat.set(1, hgt / 20);
      w.tex.offset.set(0, (-t * 0.04 + k * 0.37) % 1);
      w.men.position.y = y0 + hgt;
      w.men.visible = level > 0.01 && level < 0.995;
      w.body.visible = w.face.visible = level > 0.002;
      // the surface trembles while boiling
      const boil = clamp01(at(s.boil, k));
      w.mat.emissiveIntensity = 0.25 + 0.2 * boil;
      w.faceMat.emissiveIntensity = (0.35 * WATER_LOOK.glow + 0.2 * boil) * (0.3 + 0.7 * clamp01(s.lit));
      const sm = this.steamMats[k];
      sm.uniforms.uT.value = t;
      sm.uniforms.uLo.value = level;
      sm.uniforms.uAmt.value = clamp01((1 - level) * 1.4) * (0.35 + 0.65 * Math.max(boil, s.steam));
      for (let q = 0; q < 16; q++) {
        const seed = k * 16 + q;
        const speed = 7 + 9 * h1(seed * 3.1);
        const ph = h1(seed * 7.7);
        const u = (t * speed / Math.max(4, hgt) + ph) % 1;
        const by = y0 + u * hgt;
        const bx = x + (h1(seed * 1.3) - 0.5) * rc * 1.3 + Math.sin(t * 9 + seed) * 0.15;
        const vis = boil > h1(seed * 5.3) ? 1 : 0;
        const r = vis * (0.22 + 0.32 * h1(seed * 2.9)) * (0.6 + 0.6 * u) * (level > 0.01 ? 1 : 0);
        this.tmpM.makeScale(r || 1e-4, r || 1e-4, r || 1e-4).setPosition(bx, by, 0.25 + 0.4 * h1(seed * 4.1));
        this.bubbles.setMatrixAt(bi++, this.tmpM);
      }
    }
    this.bubbles.instanceMatrix.needsUpdate = true;

    // rods in the face
    for (let j = 0; j < CORE.rods.length; j++) {
      const r = rodY(at(s.rods, j));
      const m = this.rodMeshes[j];
      m.tip.position.y = r.tipBottom;
      m.cup.position.y = r.tipTop;
      m.abs.position.y = r.absBottom;
      m.hanger.position.y = r.absTop;
      m.hanger.scale.y = Math.max(0.01, CORE.gantry + 2 - r.absTop + s.plate.lift);
      // the hangers run up to the drive gantry: with the gantry gone (frame 0), so are they
      m.hanger.visible = s.frame > 0.5;
    }
    // back-row rods: poke up above the plate as much as they're withdrawn
    let mean = 0;
    for (let j = 0; j < CORE.rods.length; j++) mean += clamp01(at(s.rods, j));
    mean /= CORE.rods.length;
    const ub = s.rodsBack ?? mean;
    const rb = rodY(ub);
    this.backRodPos.forEach((p, i) => {
      this.tmpM.makeTranslation(p.x, rb.absBottom, p.z);
      this.backRods.setMatrixAt(i, this.tmpM);
    });
    this.backRods.instanceMatrix.needsUpdate = true;

    // the upper plate: lift, turn over, roll; the guide tubes pop loose
    const pc = this.anchorModel('plate', 0);
    this.plate.position.set(pc.x, pc.y + s.plate.lift, pc.z);
    this.plate.rotation.set(s.plate.tilt, 0, s.plate.roll ?? 0);
    this.tubes.forEach((tb, i) => {
      const p = clamp01(s.pop * 1.6 - h1(i * 9.1) * 0.6);
      tb.userData.base ??= tb.position.clone();
      const b = tb.userData.base as THREE.Vector3;
      tb.position.set(b.x + (h1(i * 2.3) - 0.5) * 8 * p, b.y + 22 * p * (0.6 + h1(i * 4.4)), b.z + 6 * p * h1(i * 6.6));
      tb.rotation.set((h1(i * 1.7) - 0.5) * 1.2 * p, 0, (h1(i * 3.3) - 0.5) * 1.6 * p);
    });

    // xenon
    for (let k = 0; k < this.xenon.length; k++) {
      const u = this.xenonMats[k].uniforms;
      u.uAmt.value = clamp01(s.xenon);
      u.uT.value = t;
      u.uLit.value = 0.35 + 0.65 * clamp01(s.lit);
      this.xenon[k].visible = s.xenon > 0.002;
    }

    // sparks: each slot lives a short cycle, born where the reaction is (alive with a probability that follows
    // the local reaction), flies a few cm, and fades where a brake swallows it
    const dens = SPARK_DENSITY * s.sparks;
    for (let i = 0; i < SPARKS_N; i++) {
      const slow = i % SLOW_EVERY === 0;
      const P = slow ? 2.6 + 0.8 * h1(i * 1.9) : 0.32 + 0.3 * h1(i * 1.9);
      const ph = h1(i * 2.7);
      const cyc = t / P + ph;
      const kc = Math.floor(cyc);
      const u = cyc - kc;
      const x0 = -R + 1 + (2 * R - 2) * h2(i, kc, 1);
      const v0 = 0.02 + 0.96 * h2(i, kc, 2);
      const a0 = this.reaction(x0, v0);
      const alive = h2(i, kc, 3) < clamp01(a0 * dens);
      if (!alive || s.sparks <= 0) {
        this.sparks.set(i, 0, -1e4, 0, 0, 0, 0, 0);
        continue;
      }
      const ang = h2(i, kc, 4) * Math.PI * 2;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      // slow sparks hang where they were born, glowing, for most of their life, then fly (as on builder A's CRT)
      const fly = slow ? smoothstep(SLOW_HANG, 1, u) : u;
      const dist = slow ? 9 : 3 + 6 * h2(i, kc, 5);
      // the water brake made visible: a fast spark whose flight runs into a channel's water may be caught there
      // (it stops with a small blue pop) — the brake swallowing sparks
      let uStop = 2;
      if (!slow) {
        for (let q = 1; q <= 8; q++) {
          const uu = q / 8;
          const xs = x0 + ca * dist * uu, vs = v0 + (sa * dist * uu) / H;
          const ci = Math.round((xs + R) / PITCH - 0.5);
          const fk = this.fuelOf[ci] ?? -1;
          if (fk < 0 || Math.abs(xs - CORE.x[ci]) > rc * 0.9) continue;
          const level = clamp01(at(s.water, fk));
          if (vs < level && h2(i, kc, 6) < WATER_CATCH) uStop = uu;
          break;
        }
      }
      const uf = Math.min(fly, uStop);
      const x = x0 + ca * dist * uf;
      const v = v0 + (sa * dist * uf) / H;
      const y = y0 + clamp01(v) * H;
      if (u > uStop) {
        const since = (u - uStop) * P;
        const pop = Math.exp(-since / 0.07) * (since < 0.3 ? 1 : 0);
        if (pop < 0.01) this.sparks.set(i, 0, -1e4, 0, 0, 0, 0, 0);
        else this.sparks.set(i, x, y, 0.6, 0.45 * 2.6 * pop, 0.8 * 2.6 * pop, 1.0 * 2.6 * pop, 6 + 10 * (1 - pop));
        continue;
      }
      const aHere = this.reaction(x, v);
      const env = smoothstep(0, 0.12, u) * smoothstep(1, 0.7, u);
      const swallow = smoothstep(0.08, 0.45, aHere / Math.max(0.05, s.power));
      const br = env * swallow * Math.min(2.2, 0.8 + 0.25 * aHere);
      if (slow) this.sparks.set(i, x, y, 0.35, 0.37 * 2.4 * br, 0.66 * 2.4 * br, 1.0 * 2.4 * br, 9 * (1 + 0.15 * Math.sin(t * 7 + i)), ca, sa, SPARK11.stretch * 0.6 * clamp01(fly * 6));
      else if (MODEL11) this.sparks.set(i, x, y, 0.35, 2.6 * br, 2.45 * br, 2.1 * br, 6.5 * (1 - SPARK11.sizeVar / 2 + SPARK11.sizeVar * h1(i * 5.3)), ca, sa, SPARK11.stretch * Math.min(1.2, Math.max(0.3, dist / P / 20)));
      else this.sparks.set(i, x, y, 0.35, 2.6 * br, 2.45 * br, 2.1 * br, 6.5);
    }
    this.sparks.commit();

    // the steam cloud out of the top of the core (the drop)
    this.poseSteam(t, s);

    // glass and the room's light on the model
    for (const m of this.glassMats) (m as THREE.MeshPhysicalMaterial).opacity = clamp01(s.glass);
    this.glassCase.visible = s.glass > 0.002;
    this.gantry.visible = s.frame > 0.5;
    {
      // the blast scorches the plate: blackened, its cut edge glowing dull orange with the core's heat
      const k = s.scorch, M = this.plateMats;
      M.steel.color.copy(M.base.steel).lerp(new THREE.Color(SCORCH.steel), k);
      M.steel.roughness = M.base.rough + (SCORCH.rough - M.base.rough) * k;
      M.steel.metalness = M.base.metal + (SCORCH.metal - M.base.metal) * k;
      M.heads.color.copy(M.base.heads).lerp(new THREE.Color(SCORCH.heads), k);
      M.cut.color.copy(M.base.cut).lerp(new THREE.Color(SCORCH.cut), k);
      M.cut.emissive.set(SCORCH.glow).multiplyScalar(SCORCH.glowAmt * k);
      this.edge11.value = BLAST11.on ? clamp01(s.blast11 ?? 0) : 0;
    }
    for (const tb of this.tubes) tb.visible = s.frame > 0.5;
    this.labelMat.color.setScalar(0.25 + 0.75 * clamp01(s.lit));
    if (this.tubeMat11) this.tubeMat11.color.setScalar(GLASS11.glint * (0.25 + 0.75 * clamp01(s.lit)));
    if (this.menMat11) this.menMat11.color.setScalar(0.3 + 0.7 * clamp01(s.lit));
    // the case light: CASE_LIGHT candela at lit 1; physically based falloff, so scale for the model's world size
    const ws = this.group.getWorldScale(this.tmpV).x || 1;
    this.caseLight.intensity = CASE_LIGHT * clamp01(s.lit) * ws * ws * 1e4;
  }
}
