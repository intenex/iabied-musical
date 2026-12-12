import * as THREE from 'three';
import type { Cinema } from '../cinema.ts';
import type { SectionCtx } from '../song.ts';
import { clamp01, seg, smooth, easeOutBack } from '../kit/anim.ts';
import { fitText, drawFitted } from '../kit/fit.ts';
import { MN } from '../songs/mini/palette.ts';
import { CHORUS_KIT } from '../songs/mini/copy.ts';

/**
 * THE CHORUS KIT and THE CROWD OF PHONES (No. 11 "Sable-Mini", builder B; used
 * by B's ch1 + ch2, A's v1 pull out, E's final chorus). Units: metres, y up.
 * Everything is a pure function of the state you pass (frames render out of
 * order and in parallel).
 *
 *   - CROWD: a city at 2 AM seen through a phone camera: hundreds of apartment
 *     buildings, thousands of windows, nearly all dark, and in most of them
 *     the same soft orb glow (lilac to coral) on a ceiling: somebody in bed
 *     with Sable-mini. Every window is a real room by interior mapping (walls,
 *     ceiling, floor, a bed, a sleeper's head and shoulder, the phone's light
 *     pooled on the ceiling and a hot point where the screen is), behind glass
 *     with curtains, sheers or blinds. All the windows BREATHE together with
 *     the orb (`breath`). Any share of them can TAP AT ONCE: a ripple of the
 *     chorus chip's green ✓ runs across the city from an origin (`taps`), and
 *     the CPU knows exactly which window flashes when (`tapTime`), so HUD ✓
 *     marks and cameras land on the same windows. Windows go dark with `lit`.
 *   - CHORUSTIMES / CHORUSSTATE: every hook word found by its LINE's text in a
 *     section (the repeated lines by nth), and the hook's choreography as a
 *     function of (times, t), so every chorus (ch1, ch2, E's final) lands on
 *     its own singing.
 *
 * ---------------------------------------------------------------- API
 *   import { Crowd, chorusTimes, chorusState, chorusChip, CROWD_VIEWS, type ChorusTimes,
 *            type CrowdTap, type WindowRef } from '../../../heroes/mn-chorus.ts';
 *
 *   const crowd = await Crowd.create(cin, { seed?, blocks?, pitch?, clear?, lamps? })
 *     ctx.group.add(crowd.group)            origin = the city's centre at street level; +y up. The city spans
 *                                           about ±(blocks·pitch/2) (default 9 × 36 m = ±162 m); keep every camera
 *                                           within ~380 m of what it sees (the camera's far plane is 400)
 *     crowd.update(cin, {                   call AFTER cin.shot() in your update (the sky follows the camera)
 *       t,                                  song time (taps and breathing are functions of it)
 *       lit?: 0..1                          share of windows with the orb's glow (default 0.55); lowering it turns
 *                                           windows off in a fixed order (E: fewer lit in the final chorus)
 *       glow?: number                       the orb light's strength in every room (default 1)
 *       breath?: 0..1                       the orb's breathing, all windows at once (e.g. clock.audio.kickP)
 *       taps?: CrowdTap[]                   up to 4 ripples of the chip's ✓: { t0, origin?: {x,z} (city coords,
 *                                           default the centre), speed? m/s (default 140), share? 0..1 of lit
 *                                           windows that tap (default 1), jitter? s (default 0.35) }
 *       other?: 0..1                        share of windows with an ordinary warm lamp (default 0.025)
 *       street?: number, sky?: number       street-light and sky-glow strength (default 1, 1)
 *       fog?: number                        haze density per metre (default 0.0032)
 *       exposure?: number                   the whole crowd's brightness (default 1)
 *     })
 *     crowd.windows({ lit?, facing?: Vector3 (world camera point), near?: Vector3, radius?, max?, minFloor? })
 *                                        → WindowRef[]   lit windows (at that `lit`) that face `facing`, nearest
 *                                           to `near` first: for HUD marks and window-to-window drifts
 *     crowd.windowFrame(ref)              → { center, normal, right, up } (world; the window's glass centre,
 *                                           outward normal) for cameras that push into a window
 *     crowd.tapTime(ref, taps)            → song time that window's ✓ flashes (Infinity if it doesn't)
 *     crowd.isLit(ref, lit)               → boolean
 *     crowd.view(name, portrait)          → { pos, target, fov } (world) for CROWD_VIEWS: 'skyline' (a high
 *                                           vantage across the rooftops, long lens), 'over' (looking down
 *                                           into the city), 'street' (low, looking up a canyon of windows)
 *     crowd.buildings                     the layout (x, z, w, d, h, yaw, floorH, bayW, …) if you need it
 *
 *   const T = chorusTimes(ctx, 'ch1')       every hook word by LINE text in that section (nth for the repeats),
 *                                           with ch1's aligned seconds (shifted) as fallbacks; `post` = the
 *                                           post-chorus "I'm here for you." lines (ch1: 2, ch2: 1, final: 0);
 *                                           echoes are NaN when the section has none (E's final)
 *   const c = chorusState(T, t)             the hook's choreography at t:
 *     c.orb      { big 0..1 (huge orb on screen), shrink 0..1 ("(mini)" shrinks it into the phone),
 *                  pocket 0..1 (the phone slides into the pocket, "in your pocket") }
 *     c.crowd    0..1   the city ("I'm here for you, I'm here for you")
 *     c.tool     { show 0..1 (line 5), badge 0..1 (the wrench badge snaps on, "tool") }
 *     c.chip     { show 0..1 ("Everybody"), tTap (the thumb's tap: "AIs"), check 0..1 (the ✓ lands) }
 *     c.ripple   { t0 (the crowd starts tapping: "just"), on 0..1 }
 *     c.post     0..1 inside the post-chorus; c.postI = which "I'm here for you." (-1 before the first)
 *     c.cue      { hook, mini, pocket, here, tool, tap, every } impulses 0..1 for camera kicks
 *   chorusChip(T)                         → { typed, chip, tTap }  the chorus chip for A's suggest() (SHARED
 *                                           words), tapped on "AIs"
 *
 *   THE "TOOL" DISGUISE (the same object in 2D and 3D, so every chorus matches):
 *   toolBadge(c2d, x, y, r, k, words?)    the round enamel lapel badge (lilac enamel, gold rim, a white wrench,
 *                                           JUST A TOOL in raised gold when r ≥ 24 canvas units) drawn into ANY 2D
 *                                           canvas at centre (x, y), radius r; k 0..1 snaps it on (scale overshoot,
 *                                           fade). Words default to copy.ts CHORUS_KIT.badge
 *   const b = new ToolBadge(cin.envMap, words?)   the same badge as a 3D object (domed enamel face, torus rim,
 *                                           metal back); radius 1 at scale 1, face = local +z; place b.group
 *
 *   THE HUD (drawn on cin.hud, design units, so ch1, ch2 and the final match):
 *   drawTally(cin, text, k, o?)           the green-ringed tally pill (a ✓ coin + text), centred at the top;
 *                                           o = { y?: design px from the top, w?, h?, id? }; text is yours (e.g.
 *                                           `AIs are just tools · ${CHORUS_KIT.tally(n)}`)
 *   drawTapMarks(cin, crowd, wins, taps, t, o?) → number   a green ✓ coin pops over each window in `wins` as it
 *                                           flashes (crowd.tapTime), fading after `hold` s; returns how many have
 *                                           tapped so far. o = { lit?, size?, hold?, lift? (px above the window) }
 *
 * Words: the crowd draws no text itself; the badge and tally words live in
 * copy.ts › CHORUS_KIT (callers may pass their own).
 */

// ================================================================ integer hash (identical in JS and GLSL)
/** lowbias32: the same bits in JS and GLSL, so the CPU knows which window does what */
function h32(x: number) {
  x >>>= 0;
  x ^= x >>> 16;
  x = Math.imul(x, 0x7feb352d);
  x ^= x >>> 15;
  x = Math.imul(x, 0x846ca68b);
  x ^= x >>> 16;
  return x >>> 0;
}
const GOLD = 0x9e3779b9;
const MIX2 = 0x85ebca6b;
function winKey(b: number, f: number, fl: number, col: number) {
  let k = h32(b * 4 + f);
  k = h32((k ^ Math.imul(fl + 1, GOLD)) >>> 0);
  k = h32((k ^ Math.imul(col + 1, MIX2)) >>> 0);
  return k;
}
/** a 0..1 value from a key and a channel */
function rnd(k: number, ch: number) {
  return (h32((k ^ Math.imul(ch + 1, 0x27d4eb2d)) >>> 0) & 0xffffff) / 16777216;
}
/** a float hash for layout only (CPU) */
const lh = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

const GLSL_HASH = /* glsl */ `
uint h32(uint x){ x ^= x >> 16u; x *= 0x7feb352du; x ^= x >> 15u; x *= 0x846ca68bu; x ^= x >> 16u; return x; }
uint winKey(uint b, uint f, uint fl, uint col){
  uint k = h32(b * 4u + f);
  k = h32(k ^ ((fl + 1u) * 0x9e3779b9u));
  k = h32(k ^ ((col + 1u) * 0x85ebca6bu));
  return k;
}
float rnd(uint k, uint ch){ return float(h32(k ^ ((ch + 1u) * 0x27d4eb2du)) & 0xffffffu) / 16777216.0; }
`;

// ================================================================ layout
export interface Building {
  /** index (the hash seed of its windows) */
  i: number;
  x: number;
  z: number;
  /** footprint along local x, local z; height */
  w: number;
  d: number;
  h: number;
  yaw: number;
  floorH: number;
  bayW: number;
  /** window width and height (m), sill height above the floor (m) */
  winW: number;
  winH: number;
  sill: number;
  /** ground-floor height (shops, lobby) */
  gH: number;
  color: [number, number, number];
  /** 0 = concrete panels, 1 = brick, 2 = dark glass-and-metal, 3 = render */
  kind: number;
}

export interface CrowdOpts {
  seed?: number;
  /** blocks per side (default 9) */
  blocks?: number;
  /** block pitch, m (default 36) */
  pitch?: number;
  /** no buildings within these circles (city coords), e.g. where a camera stands */
  clear?: { x: number; z: number; r: number }[];
  /** street lamps as bokeh (default true) */
  lamps?: boolean;
}

const FACADES: { c: [number, number, number]; kind: number }[] = [
  { c: [0.3, 0.29, 0.27], kind: 0 },
  { c: [0.36, 0.32, 0.26], kind: 3 },
  { c: [0.24, 0.12, 0.08], kind: 1 },
  { c: [0.07, 0.075, 0.085], kind: 2 },
  { c: [0.42, 0.41, 0.39], kind: 3 },
  { c: [0.2, 0.22, 0.21], kind: 0 },
  { c: [0.3, 0.17, 0.11], kind: 1 },
];

function layout(o: Required<Pick<CrowdOpts, 'seed' | 'blocks' | 'pitch'>> & { clear: { x: number; z: number; r: number }[] }) {
  const out: Building[] = [];
  const N = o.blocks;
  const street = 13;
  const add = (x: number, z: number, w: number, d: number, h: number, s: number) => {
    for (const c of o.clear) if (Math.hypot(x - c.x, z - c.z) < c.r + Math.max(w, d) * 0.5) return;
    const f = FACADES[Math.floor(lh(s * 3.1) * FACADES.length)];
    const floorH = 2.9 + lh(s * 5.7) * 0.45;
    const bayW = f.kind === 2 ? 1.9 + lh(s * 6.1) * 0.6 : 2.7 + lh(s * 6.1) * 1.0;
    const winFrac = f.kind === 2 ? 0.88 : 0.5 + lh(s * 7.9) * 0.28;
    const winH = f.kind === 2 ? floorH - 0.75 : 1.35 + lh(s * 8.3) * 0.45;
    out.push({
      i: out.length,
      x,
      z,
      w,
      d,
      h,
      yaw: 0,
      floorH,
      bayW,
      winW: bayW * winFrac,
      winH,
      sill: f.kind === 2 ? 0.35 : 0.8 + lh(s * 9.1) * 0.15,
      gH: 4.2 + lh(s * 4.3) * 1.0,
      color: [f.c[0] * (0.85 + 0.3 * lh(s * 2.2)), f.c[1] * (0.85 + 0.3 * lh(s * 2.3)), f.c[2] * (0.85 + 0.3 * lh(s * 2.4))],
      kind: f.kind,
    });
  };
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      const s = o.seed * 1000 + i * 37 + j * 101;
      const cx = (i - (N - 1) / 2) * o.pitch;
      const cz = (j - (N - 1) / 2) * o.pitch;
      const r = Math.hypot(cx, cz);
      // downtown in the middle, mid-rise slabs around it
      const base = 16 + 62 * Math.exp(-Math.pow(r / 120, 2));
      const lot = o.pitch - street;
      const pat = lh(s * 1.3);
      if (pat < 0.3) {
        // one slab, long side random
        const long = lh(s * 2.9) < 0.5;
        const w = long ? lot : lot * 0.55;
        const d = long ? lot * 0.55 : lot;
        add(cx + (lh(s * 3.3) - 0.5) * 2, cz + (lh(s * 3.7) - 0.5) * 2, w, d, base * (0.7 + 0.6 * lh(s * 4.1)), s + 1);
      } else if (pat < 0.62) {
        // two towers
        const ax = lh(s * 5.3) < 0.5;
        for (let k = 0; k < 2; k++) {
          const off = (k - 0.5) * lot * 0.52;
          const w = ax ? lot * 0.42 : lot * 0.78;
          const d = ax ? lot * 0.78 : lot * 0.42;
          add(cx + (ax ? off : 0), cz + (ax ? 0 : off), w, d, base * (0.6 + 0.9 * lh(s * 6.7 + k)), s + 2 + k);
        }
      } else if (pat < 0.85) {
        // four mid-rises
        for (let k = 0; k < 4; k++) {
          const ox = (k % 2 - 0.5) * lot * 0.5;
          const oz = (Math.floor(k / 2) - 0.5) * lot * 0.5;
          add(cx + ox, cz + oz, lot * 0.44, lot * 0.44, base * (0.45 + 0.6 * lh(s * 8.9 + k)), s + 5 + k);
        }
      } else {
        // a single tower on a podium-less lot
        add(cx, cz, lot * 0.6, lot * 0.6, base * (1.0 + 0.7 * lh(s * 9.7)), s + 9);
      }
    }
  }
  return out;
}

/**
 * THE CITY'S FINISH (sweep 7, 2026-10-31: the towers read as plain black boxes with lit windows, the roofs as
 * black holes and the sky as a flat grey card). Every value here is baked into the shaders; tweak and reload.
 *   WALL      the night's light on the walls: `sky` (the overcast's glow, linear; more on the upper floors, full
 *             from `upper` m), `street` (sodium bounce from below), `spill` (a lit room's light on its own sill)
 *   RELIEF    the facade's modelling: windows set into the wall by `recess` m (their reveals show at an angle,
 *             the sill catches the sky), slab ledges (a lit edge, a shadow under), the parapet's coping, the
 *             corners' arrises. Each fades out under ~1.5 px, so wide shots don't shimmer
 *   ROOF      on every roof: up to `plantMax` lift overruns and louvred plant rooms and up to `acMax` AC units;
 *             a timber water tank on `tankShare` of the mid-rises (shorter than `crownH`); a setback crown on the
 *             towers over `crownH`; a mast with a red aviation light on the `masts` tallest
 *   AVIATION  the red lights: colour, `period` (s), `on` (the lit share of each period), `strength`
 *   CLOUDS    the low overcast, lit from below by the city: `strength`, `scale` (bigger = smaller clouds), `cover`;
 *             `overhead` (sweep 10 round 3): how much of the city's glow the cloud bases keep high in the sky (0 =
 *             as before: lit only near the horizon, so a shot that looks up between the blocks had a flat black
 *             sky; `?mncity=0` shows that)
 */
export const CITY = {
  /** sweep 10 round 8 (second builder): the rooms' light on their own sills and the wall round them `spill` 0.16 (0.07),
   *  and the street's sodium on the lowest floors `street` 0.26 (0.17), falling off up the wall over the same
   *  `streetFall`; `?mnsill=0` shows the old values */
  WALL: typeof location !== 'undefined' && location.search.includes('mnsill=0')
    ? { sky: [0.072, 0.072, 0.108] as [number, number, number], upper: 70, street: 0.17, streetFall: 15, spill: 0.07 }
    : { sky: [0.072, 0.072, 0.108] as [number, number, number], upper: 70, street: 0.26, streetFall: 15, spill: 0.16 },
  RELIEF: { recess: 0.16, ledge: 1, sill: 1, coping: 0.55, arris: 0.4 },
  ROOF: { plantMax: 3, acMax: 4, tankShare: 0.4, crownH: 58, masts: 9 },
  AVIATION: { color: '#ff2a1c', period: 2.4, on: 0.32, strength: 1.4 },
  CLOUDS: { strength: 1, scale: 1.6, cover: 0.52, overhead: typeof location !== 'undefined' && location.search.includes('mncity=0') ? 0 : 1 },
  /** the air (sweep 8: it was one flat grey): `low` the sodium smog over the streets and along the horizon, `high` the
   *  city-lit violet above it (hex, gain); `zenith` the sky straight up (linear) */
  HAZE: { low: ['#5e4450', 0.17] as [string, number], high: ['#2a2a55', 0.36] as [string, number], zenith: [0.002, 0.0024, 0.0075] as [number, number, number] },
  /** depth in the air (sweep 10 round 8): the haze in front of a far block is lit by the whole city under it, so it is
   *  brighter than the haze in front of a near one. `far` is how many times brighter at `to` metres from the lens (the
   *  horizon's own glow is 2 on this scale, so keep `far` under about 1.8 or the far towers melt into it); the lift
   *  starts at `from` metres, so the near blocks stay as dark as they were. The smog is a low layer, thick seen
   *  edge-on and thin seen from above: `level` is the steepness of the line of sight (0 level, 1 straight down) up
   *  to which the lift is whole and from which there is none, so the shots that look down keep their contrast.
   *  Static: it depends only on where the lens and the wall are. `?mnair=0` shows the city without it */
  AIR: { far: typeof location !== 'undefined' && location.search.includes('mnair=0') ? 1 : 1.75, from: 90, to: 430, level: [0.2, 0.7] as [number, number] },
  /** the traffic at 2 AM: `perLane` cars on each lane of each street, their speed (m/s), headlight / tail-light colours,
   *  the size of a light at 1 m (share of the frame's height) and its gain */
  CARS: { perLane: 3, speed: [7, 13] as [number, number], head: [1, 0.86, 0.68] as [number, number, number], tail: [1, 0.1, 0.06] as [number, number, number], size: 0.14, gain: 5 },
};
const g5 = (x: number) => x.toFixed(5);

/** a box on a roof (plant room, lift overrun, AC unit, crown, mast); y = the roof it stands on */
interface RoofBox {
  x: number;
  y: number;
  z: number;
  w: number;
  d: number;
  h: number;
  /** 0-3 = a setback crown (the tower's own facade and windows, `style`), 4 = louvred plant, 5 = plain steel */
  kind: number;
  color: [number, number, number];
  style?: { floorH: number; bayW: number; winW: number; winH: number; sill: number };
}
interface RoofTank {
  x: number;
  y: number;
  z: number;
  r: number;
  h: number;
}
/** the roofs' furniture for a layout: boxes, tanks and the aviation lights (all city coords, metres) */
function roofs(B: Building[]) {
  const boxes: RoofBox[] = [];
  const tanks: RoofTank[] = [];
  const lights: THREE.Vector3[] = [];
  const R = CITY.ROOF;
  const tallest = new Set([...B].sort((a, b) => b.h - a.h).slice(0, R.masts).map((b) => b.i));
  const steel = (s: number): [number, number, number] => {
    const k = 0.16 + 0.12 * lh(s);
    return [k, k * 1.01, k * 1.05];
  };
  for (const b of B) {
    const s = b.i * 13.7 + 5.3;
    const ins = 1.3; // clear of the parapet
    // a spot on this roof for a w × d footprint (city coords)
    const spot = (w: number, d: number, a: number, c: number) => ({
      x: b.x + (lh(s * a) - 0.5) * Math.max(0, b.w - w - 2 * ins),
      z: b.z + (lh(s * c) - 0.5) * Math.max(0, b.d - d - 2 * ins),
    });
    let top = b.h;
    if (b.h > R.crownH) {
      // a setback crown: the tower's top storeys stepped in, then its plant on that
      const cw = b.w * (0.5 + 0.2 * lh(s * 1.3));
      const cd = b.d * (0.5 + 0.2 * lh(s * 1.7));
      const ch = b.floorH * (2 + Math.floor(lh(s * 1.9) * 3)) + 1.5;
      const p = spot(cw, cd, 2.1, 2.3);
      boxes.push({ x: p.x, y: b.h, z: p.z, w: cw, d: cd, h: ch, kind: b.kind, color: b.color, style: b });
      top = b.h + ch;
      const pw = cw * 0.5, pd = cd * 0.45;
      boxes.push({ x: p.x, y: top, z: p.z, w: pw, d: pd, h: 3.2, kind: 4, color: steel(s * 2.7) });
      if (tallest.has(b.i)) {
        const mh = 9 + 9 * lh(s * 4.1);
        boxes.push({ x: p.x, y: top + 3.2, z: p.z, w: 0.55, d: 0.55, h: mh, kind: 5, color: steel(s * 4.3) });
        lights.push(new THREE.Vector3(p.x, top + 3.2 + mh + 0.3, p.z));
      }
      continue;
    }
    if (b.w < 6 || b.d < 6) continue;
    const n = 1 + Math.floor(lh(s * 2.3) * R.plantMax);
    for (let k = 0; k < n; k++) {
      const w = Math.min(b.w - 2 * ins, 2.4 + 4.2 * lh(s * 3.1 + k));
      const d = Math.min(b.d - 2 * ins, 2.4 + 3.4 * lh(s * 3.7 + k));
      const p = spot(w, d, 4.3 + k, 4.9 + k);
      boxes.push({ x: p.x, y: b.h, z: p.z, w, d, h: 2.3 + 1.7 * lh(s * 5.3 + k), kind: 4, color: steel(s * 5.9 + k) });
    }
    const ac = Math.floor(lh(s * 6.1) * (R.acMax + 1));
    for (let k = 0; k < ac; k++) {
      const p = spot(1.3, 1.1, 6.7 + k, 7.3 + k);
      boxes.push({ x: p.x, y: b.h, z: p.z, w: 1.3, d: 1.1, h: 0.95, kind: 5, color: steel(s * 7.9 + k) });
    }
    if (b.kind !== 2 && lh(s * 8.3) < R.tankShare) {
      const r = 1.5 + 0.7 * lh(s * 8.9);
      const p = spot(2 * r, 2 * r, 9.1, 9.7);
      tanks.push({ x: p.x, y: b.h, z: p.z, r, h: 3.4 + 1.6 * lh(s * 10.3) });
    }
  }
  return { boxes, tanks, lights };
}

/** the aviation lights' strength at song time t: a soft on-phase CITY.AVIATION.on of each period, dim between */
export function aviationPulse(t: number) {
  const A = CITY.AVIATION;
  const ph = (((t / A.period) % 1) + 1) % 1;
  const e = 0.18 * A.on;
  const up = Math.min(1, Math.max(0, ph / e));
  const down = Math.min(1, Math.max(0, (A.on - ph) / e));
  const on = ph < A.on ? Math.min(up, down) : 0;
  const s = on * on * (3 - 2 * on);
  return 0.06 + 0.94 * s;
}

// ================================================================ shaders
/** CITY.AIR as a function of the vector from the lens to the surface: how many times brighter the haze in front of it is */
const AIR_GLSL = /* glsl */ `
float airLift(vec3 toF){
  float d = max(length(toF), 1e-3);
  float level = 1.0 - smoothstep(${g5(CITY.AIR.level[0])}, ${g5(CITY.AIR.level[1])}, abs(toF.y) / d);
  return mix(1.0, ${g5(CITY.AIR.far)}, smoothstep(${g5(CITY.AIR.from)}, ${g5(CITY.AIR.to)}, d) * level);
}`;
/** CITY's constants and the anti-aliasing helpers, shared by the facade, tank and sky shaders */
const CITY_GLSL = /* glsl */ `
const vec3 C_WALL_SKY = vec3(${CITY.WALL.sky.map(g5).join(', ')});
const float C_UPPER = ${g5(CITY.WALL.upper)};
const float C_STREET = ${g5(CITY.WALL.street)};
const float C_STREET_FALL = ${g5(CITY.WALL.streetFall)};
const float C_SPILL = ${g5(CITY.WALL.spill)};
${AIR_GLSL}
const float C_RECESS = ${g5(CITY.RELIEF.recess)};
const float C_LEDGE = ${g5(CITY.RELIEF.ledge)};
const float C_SILL = ${g5(CITY.RELIEF.sill)};
const float C_COPING = ${g5(CITY.RELIEF.coping)};
const float C_ARRIS = ${g5(CITY.RELIEF.arris)};
// a band [a, b] of x, box-filtered over one pixel's footprint px (a band under a pixel adds its share, no more)
float bandAA(float x, float a, float b, float px){
  float w = max(px, 1e-4);
  return clamp((x - a) / w + 0.5, 0.0, 1.0) - clamp((x - b) / w + 0.5, 0.0, 1.0);
}
// how much of a repeating feature fw metres wide to draw at px metres a pixel (none under ~0.7 px: no moire)
float keep(float fw, float px){ return smoothstep(0.7, 1.6, fw / max(px, 1e-5)); }
`;

/** a timber water tank on a steel stand with a conical lid (unit radius and height; scaled per instance) */
const TANK_PROFILE = [
  [0.001, 0],
  [0.55, 0],
  [0.55, 0.2],
  [0.98, 0.2],
  [1.0, 0.22],
  [1.0, 0.8],
  [1.06, 0.81],
  [1.04, 0.83],
  [0.06, 0.99],
  [0.001, 1.0],
];
const TANK_VERT = /* glsl */ `
varying vec3 vLocal; varying vec3 vNrm; varying vec3 vWorld; varying float vY;
void main(){
  vLocal = position;
  vec4 c = instanceMatrix * vec4(position, 1.0);
  vY = c.y;
  vNrm = normalize(mat3(modelMatrix * instanceMatrix) * normal);
  vec4 w = modelMatrix * c; vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const TANK_FRAG = /* glsl */ `
precision highp float;
uniform float uSky, uStreet, uFog, uExposure;
uniform vec3 uAmber, uHaze, uHazeLow;
varying vec3 vLocal; varying vec3 vNrm; varying vec3 vWorld; varying float vY;
${CITY_GLSL}
void main(){
  vec3 n = normalize(vNrm);
  float h = vLocal.y;
  float r = length(vLocal.xz);
  // staves round the barrel, steel hoops across it, a tarred lid, a steel stand
  float st = atan(vLocal.z, vLocal.x) / 6.2831853 * 44.0;
  float pxs = max(fwidth(st), 1e-4);
  float seam = bandAA(fract(st), 0.0, 0.09, pxs) * keep(0.09, pxs);
  float hp = fract(h * 9.0);
  float pxh = max(fwidth(h * 9.0), 1e-4);
  float hoop = bandAA(hp, 0.45, 0.55, pxh) * keep(0.1, pxh);
  vec3 alb = vec3(0.2, 0.13, 0.085) * (1.0 - 0.45 * seam);
  alb = mix(alb, vec3(0.09, 0.09, 0.1), hoop * step(0.22, h) * step(h, 0.8));
  if (h > 0.805) alb = vec3(0.06, 0.058, 0.056);
  if (h < 0.21 && r < 0.6) alb = vec3(0.08, 0.08, 0.085);
  vec3 skyL = C_WALL_SKY * uSky * (0.85 + 0.6 * max(n.y, 0.0));
  vec3 col = alb * (skyL + uAmber * C_STREET * uStreet * exp(-vY / 9.0));
  float f = 1.0 - exp(-length(vWorld - cameraPosition) * uFog);
  col = mix(col, mix(uHazeLow, uHaze, smoothstep(0.0, 140.0, vWorld.y)) * uSky * airLift(vWorld - cameraPosition), f);
  gl_FragColor = vec4(col * uExposure, 1.0);
}`;

const BLDG_VERT = /* glsl */ `
attribute vec3 iSize;
attribute vec4 iStyle;   // floorH, bayW, winW, winH
attribute vec4 iStyle2;  // sill, gH, kind, index
attribute vec3 iColor;
varying vec3 vLocal;
varying vec3 vNrm;
varying vec3 vWorld;
varying vec3 vCity;
varying vec3 vCamL;
flat varying vec4 vStyle;
flat varying vec4 vStyle2;
flat varying vec3 vSize;
flat varying vec3 vColor;
void main(){
  vec3 p = position * iSize;
  p.y += iSize.y * 0.5;
  vLocal = p;
  vNrm = normal;
  vec4 c = instanceMatrix * vec4(p, 1.0);
  vCity = c.xyz;
  vec4 w = modelMatrix * c;
  vWorld = w.xyz;
  mat4 toLocal = inverse(modelMatrix * instanceMatrix);
  vCamL = (toLocal * vec4(cameraPosition, 1.0)).xyz;
  vStyle = iStyle; vStyle2 = iStyle2; vSize = iSize; vColor = iColor;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const BLDG_FRAG = /* glsl */ `
precision highp float;
precision highp int;
uniform float uTime, uLit, uOther, uGlow, uBreath, uFog, uStreet, uSky, uExposure;
uniform vec3 uOrbA, uOrbB, uPearl, uGreen, uHaze, uHazeLow, uAmber, uTeal;
uniform vec4 uTapA[4]; // origin x, z, t0, speed
uniform vec4 uTapB[4]; // share, jitter, unused, active
varying vec3 vLocal;
varying vec3 vNrm;
varying vec3 vWorld;
varying vec3 vCity;
varying vec3 vCamL;
flat varying vec4 vStyle;
flat varying vec4 vStyle2;
flat varying vec3 vSize;
flat varying vec3 vColor;
${GLSL_HASH}

float vhash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0-2.0*f);
  return mix(mix(vhash(i), vhash(i+vec2(1,0)), u.x), mix(vhash(i+vec2(0,1)), vhash(i+vec2(1,1)), u.x), u.y); }

// the phone's light in a room: colour and strength, and its ✓ flash
struct Phone { vec3 col; float I; float flash; };

Phone phoneOf(uint key, vec2 city){
  Phone ph; ph.col = vec3(0.0); ph.I = 0.0; ph.flash = 0.0;
  float r = rnd(key, 0u);
  if (r >= uLit) return ph;
  float hue = rnd(key, 1u);
  vec3 c = mix(uOrbA, uOrbB, smoothstep(0.15, 0.95, hue));
  c = mix(c, uPearl, 0.28);
  float I = uGlow * 9.0 * (0.5 + 0.8 * rnd(key, 2u)) * (1.0 + 0.32 * uBreath);
  float fl = 0.0, gr = 0.0;
  for (int k = 0; k < 4; k++){
    vec4 A = uTapA[k]; vec4 B = uTapB[k];
    if (B.w < 0.5) continue;
    if (rnd(key, uint(7 + k)) > B.x) continue;
    float tt = A.z + length(city - A.xy) / max(A.w, 1.0) + rnd(key, uint(11 + k)) * B.y;
    float dt = uTime - tt;
    if (dt > 0.0){
      fl = max(fl, (1.0 - exp(-dt / 0.04)) * exp(-dt / 0.32));
      gr = max(gr, exp(-dt / 1.1));
    }
  }
  ph.col = mix(c, uGreen, clamp(gr * 0.85 + fl * 0.4, 0.0, 1.0));
  ph.I = I * (1.0 + 2.6 * fl);
  ph.flash = fl;
  return ph;
}

// slab test: entry t and normal of a box, or -1
float boxHit(vec3 ro, vec3 rd, vec3 bmin, vec3 bmax, out vec3 nrm){
  vec3 inv = 1.0 / rd;
  vec3 t0 = (bmin - ro) * inv, t1 = (bmax - ro) * inv;
  vec3 tn = min(t0, t1), tf = max(t0, t1);
  float a = max(max(tn.x, tn.y), tn.z), b = min(min(tf.x, tf.y), tf.z);
  if (b < max(a, 0.0) || a < 0.0) { nrm = vec3(0.0); return -1.0; }
  nrm = a == tn.x ? vec3(-sign(rd.x), 0, 0) : a == tn.y ? vec3(0, -sign(rd.y), 0) : vec3(0, 0, -sign(rd.z));
  return a;
}
float sphHit(vec3 ro, vec3 rd, vec3 c, float r){
  vec3 oc = ro - c; float b = dot(oc, rd); float cc = dot(oc, oc) - r*r; float h = b*b - cc;
  if (h < 0.0) return -1.0; float t = -b - sqrt(h); return t > 0.0 ? t : -1.0;
}
// an ellipsoid (radii r) as a scaled sphere
float ellHit(vec3 ro, vec3 rd, vec3 c, vec3 r, out vec3 nrm){
  vec3 o = (ro - c) / r; vec3 d = rd / r;
  float a = dot(d, d), b = dot(o, d), cc = dot(o, o) - 1.0; float h = b*b - a*cc;
  nrm = vec3(0.0);
  if (h < 0.0) return -1.0;
  float t = (-b - sqrt(h)) / a; if (t <= 0.0) return -1.0;
  nrm = normalize((o + d * t) / r);
  return t;
}

// a room seen through the window (interior mapping). ro: room coords at the glass (x across, y up from the
// floor, z = 0 at the glass, + inward); rd: the view ray in room coords
vec3 room(vec3 ro, vec3 rd, float W, float H, uint key, Phone ph, bool lamp, out float glowAvg){
  float D = 3.6 + 1.6 * rnd(key, 3u);
  float tx = ((rd.x > 0.0 ? W * 0.5 : -W * 0.5) - ro.x) / rd.x;
  float ty = ((rd.y > 0.0 ? H : 0.0) - ro.y) / rd.y;
  float tz = (D - ro.z) / rd.z;
  float t = min(min(tx, ty), tz);
  vec3 N; vec3 alb;
  float wallTint = 0.75 + 0.5 * rnd(key, 4u);
  if (t == tx){ N = vec3(-sign(rd.x), 0, 0); alb = vec3(0.42, 0.40, 0.38) * wallTint; }
  else if (t == ty){ N = vec3(0, -sign(rd.y), 0); alb = rd.y > 0.0 ? vec3(0.62) : vec3(0.16, 0.11, 0.08); }
  else { N = vec3(0, 0, -1); alb = vec3(0.40, 0.39, 0.37) * wallTint; }
  // the bed against one side wall, near the back; the sleeper's head on the pillow at the headboard
  float side = rnd(key, 5u) < 0.5 ? -1.0 : 1.0;
  float bl = min(2.0, W - 0.3);
  vec3 bmin = vec3(side < 0.0 ? -W * 0.5 : W * 0.5 - bl, 0.0, D - 1.75);
  vec3 bmax = vec3(side < 0.0 ? -W * 0.5 + bl : W * 0.5, 0.5, D - 0.25);
  float zMid = (bmin.z + bmax.z) * 0.5;
  float hx = side < 0.0 ? bmin.x + 0.32 : bmax.x - 0.32;
  vec3 head = vec3(hx, 0.64, zMid + 0.1);
  vec3 torsoC = vec3(hx - side * 0.62, 0.52, zMid + 0.05);
  vec3 Lp = vec3(hx - side * 0.5, 0.82, zMid - 0.12);
  vec3 bn; float tb = boxHit(ro, rd, bmin, bmax, bn);
  bool person = rnd(key, 6u) < 0.85;
  if (tb > 0.0 && tb < t){
    t = tb; N = bn;
    vec3 sheet = mix(vec3(0.55, 0.55, 0.6), vec3(0.6, 0.48, 0.45), rnd(key, 8u));
    alb = sheet * 0.8;
  }
  float th = person ? sphHit(ro, rd, head, 0.12) : -1.0;
  if (th > 0.0 && th < t){ t = th; N = normalize(ro + rd * t - head); alb = vec3(0.12, 0.09, 0.08); }
  vec3 tn; float tt2 = person ? ellHit(ro, rd, torsoC, vec3(0.5, 0.15, 0.27), tn) : -1.0;
  if (tt2 > 0.0 && tt2 < t){ t = tt2; N = tn; alb = mix(vec3(0.55, 0.55, 0.6), vec3(0.6, 0.48, 0.45), rnd(key, 8u)) * 0.85; }
  vec3 P = ro + rd * t;
  // light: the phone's screen, facing up and toward the sleeper
  vec3 col = vec3(0.0);
  glowAvg = 0.0;
  if (ph.I > 0.0){
    vec3 L = Lp - P; float d2 = dot(L, L); vec3 Ld = L * inversesqrt(d2);
    vec3 sN = normalize(vec3(side * 0.35, 1.0, 0.1));
    float lobe = 0.2 + 0.8 * max(0.0, dot(-Ld, sN));
    // a soft falloff (the screen is a panel, not a point): no surface next to it blows out
    float E = ph.I * lobe * max(0.0, dot(N, Ld)) / (d2 + 0.5);
    // the bed shades the floor and the lower walls
    if (P.y < 0.5){ vec3 sn; float ts = boxHit(P + N * 0.01, Ld, bmin, bmax, sn); if (ts > 0.0 && ts * ts < d2) E *= 0.08; }
    col += alb * ph.col * E * 1.1;
    // the screen itself: a hot point where the line of sight passes near it
    float s = dot(Lp - ro, rd);
    if (s > 0.0 && s < t){ float dd = length(ro + rd * s - Lp); col += ph.col * min(ph.I * (0.0016 / (dd * dd + 0.0025)), 3.0) * (0.5 + ph.flash); }
    glowAvg = ph.I * 0.05;
  }
  if (lamp){
    vec3 Lq = vec3(-side * (W * 0.5 - 0.4), 1.25, D - 0.5);
    vec3 L = Lq - P; float d2 = dot(L, L);
    float E = 9.0 * max(0.0, dot(N, L * inversesqrt(d2))) / (d2 + 0.3);
    col += alb * vec3(1.0, 0.62, 0.32) * E * 0.5;
    glowAvg += 0.5;
  }
  // the city's faint glow through the window
  col += alb * uTeal * 0.02 * uSky * (1.2 - 0.2 * P.z / D);
  return col;
}

vec3 skyRefl(vec3 d){
  float y = d.y;
  vec3 c = mix(uHazeLow, uHaze, smoothstep(-0.05, 0.25, y));
  return mix(c, vec3(0.002, 0.003, 0.006), smoothstep(0.2, 0.8, y));
}

${CITY_GLSL}

void main(){
  vec3 n = normalize(vNrm);
  float floorH = vStyle.x, bayW = vStyle.y, winW = vStyle.z, winH = vStyle.w;
  float sill = vStyle2.x, gH = vStyle2.y, kind = vStyle2.z;
  uint bi = uint(vStyle2.w + 0.5);
  vec3 vd = normalize(vLocal - vCamL); // view ray in building coords
  vec3 col;
  float distW = length(vWorld - cameraPosition);
  // roof furniture (kind >= 4) has no windows: louvred plant, plain steel (setback crowns are facades, kind 0-3)
  bool plant = kind > 3.5;
  // the night's light: the overcast's glow (the upper floors see more of it), sodium light bouncing up from the
  // street (heights from the street: the roof furniture sits on its roof)
  float y = vCity.y;
  float streetUp = uStreet * exp(-y / C_STREET_FALL);
  vec3 skyL = C_WALL_SKY * uSky * (0.5 + 0.5 * smoothstep(0.0, C_UPPER, y));
  if (abs(n.y) > 0.5){
    // roof: tar and gravel under the whole sky, the parapet's coping a pale line round it
    float edge = min(vSize.x * 0.5 - abs(vLocal.x), vSize.z * 0.5 - abs(vLocal.z));
    float px = max(max(fwidth(vLocal.x), fwidth(vLocal.z)), 1e-4);
    float g = 0.5 + 0.5 * vnoise(vLocal.xz * 1.7);
    vec3 alb = plant ? vColor * 0.85 : vec3(0.1, 0.097, 0.092) * (0.7 + 0.6 * g);
    col = alb * skyL * 1.7;
    col += C_COPING * bandAA(edge, 0.0, 0.3, px) * vec3(0.34) * skyL * 1.3;
    col += alb * uAmber * 0.02 * streetUp;
    if (n.y < -0.5) col = alb * uAmber * 0.05 * streetUp;
  } else {
    uint face; vec3 R; float faceW;
    if (n.x > 0.5){ face = 0u; R = vec3(0, 0, -1); faceW = vSize.z; }
    else if (n.x < -0.5){ face = 1u; R = vec3(0, 0, 1); faceW = vSize.z; }
    else if (n.z > 0.5){ face = 2u; R = vec3(1, 0, 0); faceW = vSize.x; }
    else { face = 3u; R = vec3(-1, 0, 0); faceW = vSize.x; }
    float u = dot(vLocal, R) + faceW * 0.5;
    float v = vLocal.y;
    float px = max(max(fwidth(u), fwidth(v)), 1e-4);
    float nCols = max(1.0, floor((faceW - 1.2) / bayW));
    float u0 = (faceW - nCols * bayW) * 0.5;
    float nFl = max(0.0, floor((vSize.y - gH - 1.4) / floorH));
    float cx = (u - u0) / bayW;
    float col_i = floor(cx);
    float fl_i = floor((v - gH) / floorH);
    bool inGrid = !plant && col_i >= 0.0 && col_i < nCols && fl_i >= 0.0 && fl_i < nFl;
    vec3 alb = vColor;
    // panel seams and grime (the seams fade out under a pixel: no moire in the wides)
    float seam = smoothstep(0.03, 0.0, abs(fract((u - u0) / (bayW * 2.0) + 0.5) - 0.5) * bayW * 2.0) * keep(0.06, px);
    float grime = 0.75 + 0.25 * vnoise(vec2(u * 0.7, v * 0.25) + float(bi));
    if (kind > 0.5 && kind < 1.5){ // brick courses
      float row = floor(v / 0.075); float bx = fract(u / 0.23 + 0.5 * mod(row, 2.0));
      float mortar = step(0.9, fract(v / 0.075)) + step(0.94, bx);
      vec3 brick = alb * mix(0.8 + 0.4 * vhash(vec2(floor(u / 0.23 + 0.5 * mod(row, 2.0)), row)), 1.25, clamp(mortar, 0.0, 1.0));
      alb = mix(alb * 1.02, brick, keep(0.075, px));
    }
    alb *= grime * (1.0 - 0.35 * seam);
    // the wall's light: the overcast (more on faces turned to the brighter horizon), the street's sodium
    float skyFace = 0.75 + 0.25 * dot(n, normalize(vec3(0.35, 0.0, -0.94)));
    vec3 light = skyL * skyFace + uAmber * C_STREET * streetUp;
    // relief: each floor's slab ledge (its top arris catches the sky, the next slab shades the wall under it),
    // the parapet's coping, the corners' arrises
    float topD = vSize.y - v;
    if (!plant && v > gH && v < gH + nFl * floorH + 0.3){
      float slab = fract((v - gH) / floorH) * floorH;
      float kL = keep(0.2, px) * C_LEDGE;
      float lface = bandAA(slab, 0.0, 0.2, px);
      float arrisT = bandAA(slab, 0.15, 0.21, px);
      float under = smoothstep(floorH - 0.5, floorH, slab);
      light *= 1.0 + kL * (0.3 * lface + 1.4 * arrisT - 0.4 * under);
      light += kL * lface * uAmber * 0.05 * streetUp;
    }
    light *= 1.0 + C_COPING * (1.6 * bandAA(topD, 0.0, 0.28, px) - 0.25 * bandAA(topD, 0.28, 0.9, px));
    float ar = min(u, faceW - u);
    light *= 1.0 + C_ARRIS * 0.6 * bandAA(ar, 0.0, 0.16, px);
    col = alb * light;
    if (plant){
      // louvres on plant rooms (kind 4); plain steel on masts and AC units (kind 5)
      if (kind < 4.5){
        float ph = fract(v / 0.34) * 0.34;
        float lv = mix(1.0 - 0.34 * 0.38, 1.0 - 0.34 * bandAA(ph, 0.0, 0.13, px), keep(0.13, px));
        col *= lv;
      }
    } else if (v < gH){
      // the ground floor: shutters, and here and there a lit lobby
      float rib = mix(0.8, 0.6 + 0.4 * step(0.5, fract(v / 0.09)), keep(0.045, px));
      col = alb * 0.6 * rib * light;
      uint lk = h32(bi * 7u + face);
      if (rnd(lk, 1u) < 0.18){
        float lx = fract(u / max(faceW, 1.0)) ;
        float door = step(abs(lx - (0.3 + 0.4 * rnd(lk, 2u))), 0.06) * step(0.3, v) * step(v, 3.2);
        col = mix(col, vec3(1.0, 0.72, 0.45) * 0.35 * uStreet, door);
      }
    }
    if (inGrid){
      uint key = winKey(bi, face, uint(fl_i), uint(col_i));
      float cu = (cx - col_i) * bayW;          // metres across the bay
      float cv = (v - gH) - fl_i * floorH;     // metres above this floor
      float wx0 = (bayW - winW) * 0.5;
      float wx = cu - wx0, wy = cv - sill;
      Phone ph = phoneOf(key, vCity.xz);
      bool lamp = ph.I <= 0.0 && rnd(key, 9u) < uOther;
      if (wx > 0.0 && wx < winW && wy > 0.0 && wy < winH){
        // the window is set into the wall: follow the view ray C_RECESS m in to the glass; at an angle it meets
        // the opening's reveal first (the sill catches the sky, the head is in shade)
        vec3 rd = normalize(vec3(dot(vd, R), vd.y, dot(vd, -n)));
        float rec = C_RECESS * keep(C_RECESS, px);
        vec2 sh = rd.xy / max(rd.z, 0.08) * rec;
        vec2 gp = vec2(wx, wy) + sh;
        vec3 lc = lamp ? vec3(1.0, 0.62, 0.32) : ph.col;
        if (gp.x < 0.0 || gp.x > winW || gp.y < 0.0 || gp.y > winH){
          float tx = rd.x > 0.0 ? (winW - wx) / rd.x : (rd.x < 0.0 ? -wx / rd.x : 1e9);
          float ty = rd.y > 0.0 ? (winH - wy) / rd.y : (rd.y < 0.0 ? -wy / rd.y : 1e9);
          bool sillR = ty < tx && rd.y < 0.0;
          bool head = ty < tx && rd.y > 0.0;
          vec3 rl = sillR ? skyL * 2.2 + uAmber * C_STREET * streetUp * 0.5 : head ? light * 0.3 : light * 0.65;
          col = alb * 1.1 * rl + alb * lc * (lamp ? 0.3 : ph.I * 0.012) * (sillR ? 0.6 : 1.0);
        } else {
          float fr = 0.055;
          float frameD = min(min(gp.x, winW - gp.x), min(gp.y, winH - gp.y));
          float mull = winW > 1.3 ? abs(gp.x - winW * 0.5) : 99.0;
          if (frameD < fr || mull < 0.03){
            col = vec3(0.05, 0.05, 0.055) * (light * 3.0 + 0.004) + vec3(0.01) * ph.I * 0.4;
          } else {
            vec3 ro = vec3(cu - bayW * 0.5 + sh.x, cv + sh.y, 0.0);
            float gAvg;
            vec3 inside = room(ro, rd, bayW, floorH, key, ph, lamp, gAvg);
            float gx = gp.x, gy = gp.y;
            // curtains: open, sheer, half drawn, blinds
            float ct = rnd(key, 10u);
            float fold = 0.75 + 0.25 * sin(gx * 21.0 + rnd(key, 12u) * 6.0) + 0.1 * sin(gx * 57.0);
            if (ct < 0.18){
              inside = mix(inside, lc * gAvg * 0.9 * fold, 0.82);
            } else if (ct < 0.42){
              float k = 0.25 + 0.4 * rnd(key, 13u);
              bool left = rnd(key, 14u) < 0.5;
              float cover = left ? step(gx, k * winW) : step(winW - k * winW, gx);
              vec3 cloth = (lc * gAvg * 0.22 + uTeal * 0.004) * fold * mix(vec3(0.7, 0.62, 0.58), vec3(0.4, 0.45, 0.6), rnd(key, 15u));
              inside = mix(inside, cloth, cover);
            } else if (ct < 0.55){
              float slat = smoothstep(0.62, 0.7, fract(gy / 0.085));
              inside = mix(lc * gAvg * 0.18 + vec3(0.004), inside, slat);
            }
            // glass: a faint reflection of the sky; seen edge-on, the glass is all reflection (and a face seen
            // edge-on must not line up its rooms' phone glows into a streak)
            float cosT = clamp(dot(-vd, n), 0.0, 1.0);
            float F = 0.04 + 0.96 * pow(max(1.0 - cosT, 0.0), 5.0);
            vec3 refl = skyRefl(reflect(vd, n)) * uSky;
            float graze = smoothstep(0.12, 0.4, cosT);
            col = min(inside, vec3(2.5)) * (1.0 - F) * graze + refl * F * 1.4;
          }
        }
      } else {
        // the wall around the window: the sill's top catches the sky; a little of the room's light on it
        float dxw = max(max(-wx, wx - winW), 0.0), dyw = max(max(-wy, wy - winH), 0.0);
        float sillLine = bandAA(wy, -0.075, 0.0, px) * bandAA(wx, -0.09, winW + 0.09, px);
        col += C_SILL * sillLine * alb * skyL * 1.8;
        float dr = length(vec2(dxw, dyw));
        float spill = exp(-dr * 8.0) * (wy < 0.0 ? 1.0 : 0.4);
        vec3 lc = lamp ? vec3(1.0, 0.62, 0.32) * 0.3 : ph.col * ph.I;
        // (the sill catches it from the room; seen edge-on there's nothing to see)
        col += alb * lc * spill * C_SPILL * (1.0 + 1.5 * sillLine) * smoothstep(0.05, 0.3, clamp(dot(-vd, n), 0.0, 1.0));
      }
    }
  }
  // nothing on a facade outshines a phone screen at night (a cap that keeps thin slivers of lit windows, seen
  // through gaps between buildings, from blooming into streaks)
  col = min(col, vec3(1.6));
  // haze: the city's own light in the air
  float f = 1.0 - exp(-distW * uFog);
  vec3 haze = mix(uHazeLow, uHaze, smoothstep(0.0, 140.0, vWorld.y)) * uSky * airLift(vWorld - cameraPosition);
  col = mix(col, haze, f);
  gl_FragColor = vec4(col * uExposure, 1.0);
}`;

const GROUND_FRAG = /* glsl */ `
precision highp float;
uniform float uPitch, uHalf, uStreet, uSky, uFog, uExposure;
uniform vec3 uAmber, uTeal, uHaze, uHazeLow;
${AIR_GLSL}
varying vec3 vWorld; varying vec3 vCity;
float vhash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main(){
  vec2 p = vCity.xz;
  // streets run on the block edges: distance to the nearest street centre line
  vec2 q = abs(fract(p / uPitch + 0.5) - 0.5) * uPitch; // 0 at block centre
  vec2 toStreet = abs(q - uPitch * 0.5);
  float sd = min(toStreet.x, toStreet.y);
  float isStreet = smoothstep(6.8, 6.0, sd);
  vec3 col = mix(vec3(0.004, 0.004, 0.0045), vec3(0.006, 0.006, 0.0065), isStreet);
  // lamp pools every 24 m along each street, both kerbs
  float pool = 0.0;
  for (int a = 0; a < 2; a++){
    float along = a == 0 ? p.x : p.y;
    float across = a == 0 ? toStreet.y : toStreet.x;
    float dl = abs(fract(along / 24.0) - 0.5) * 24.0;
    float dk = abs(across - 5.5);
    pool += exp(-(dl * dl + dk * dk) / 26.0);
  }
  col += uAmber * 0.035 * uStreet * pool * (0.8 + 0.2 * vhash(floor(p)));
  col += uTeal * 0.01 * uSky;
  float edge = smoothstep(uHalf + 40.0, uHalf - 10.0, max(abs(p.x), abs(p.y)));
  col *= edge;
  float distW = length(vWorld - cameraPosition);
  float f = 1.0 - exp(-distW * uFog);
  col = mix(col, uHazeLow * uSky * airLift(vWorld - cameraPosition), f);
  gl_FragColor = vec4(col * uExposure, 1.0);
}`;

const SKY_FRAG = /* glsl */ `
precision highp float;
uniform vec3 uHaze, uHazeLow, uAmber;
uniform float uSky, uExposure;
varying vec3 vDir;
float vhash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0-2.0*f);
  return mix(mix(vhash(i), vhash(i+vec2(1,0)), u.x), mix(vhash(i+vec2(0,1)), vhash(i+vec2(1,1)), u.x), u.y); }
${CITY_GLSL}
// the overcast's density along d: value noise on a cloud deck, each octave dropped as it nears a pixel
float clouds(vec3 d){
  vec2 q = d.xz / (d.y + 0.07) * (0.32 * ${g5(CITY.CLOUDS.scale)});
  float pq = max(length(fwidth(q)), 1e-4);
  float s = 0.0, a = 0.5, fq = 1.0, tot = 0.0;
  for (int i = 0; i < 5; i++){
    float k = 1.0 - smoothstep(0.25, 0.6, pq * fq);
    s += a * k * vnoise(q * fq + vec2(17.0 * float(i), 9.0 * float(i))) + a * (1.0 - k) * 0.5;
    tot += a; a *= 0.5; fq *= 2.03;
  }
  return smoothstep(${g5(CITY.CLOUDS.cover)} - 0.2, ${g5(CITY.CLOUDS.cover)} + 0.24, s / tot);
}
void main(){
  vec3 d = normalize(vDir);
  float y = d.y;
  // the city's light pollution: the horizon glows brighter than the haze in front of the far blocks, so
  // distant towers stand as dark shapes against it
  vec3 c = mix(uHazeLow * 2.0, uHaze * 1.25, pow(smoothstep(-0.015, 0.085, y), 0.8));
  // the smog lies in long uneven bands near the horizon
  float azS = atan(d.z, d.x);
  c *= mix(1.0, 0.8 + 0.4 * vnoise(vec2(azS * 3.0, y * 34.0)), smoothstep(0.16, 0.02, y));
  c = mix(c, vec3(${CITY.HAZE.zenith.map(g5).join(', ')}), smoothstep(0.1, 0.62, y));
  // the low overcast, its bases lit from below by the city (warm over the horizon), the gaps darker
  if (y > 0.0){
    float cl = clouds(d);
    float lift = smoothstep(0.7, 0.03, y);
    vec3 base = c * 1.55 + uAmber * 0.006 * lift + uHazeLow * 0.4 * lift + (uHazeLow * 1.6 + uHaze * 0.5) * ${g5(CITY.CLOUDS.overhead)} * (1.0 - lift);
    c = mix(c, mix(c * 0.62, base, cl), ${g5(CITY.CLOUDS.strength)} * smoothstep(0.0, 0.035, y));
  }
  // the far city: a dark band of rooftops with tiny lit windows along the horizon
  float az = atan(d.z, d.x) * 180.0;
  float roof = 0.012 + 0.018 * vhash(vec2(floor(az * 0.8), 3.0)) * step(0.3, vhash(vec2(floor(az * 0.25), 7.0)));
  if (y < roof && y > -0.02){
    c *= 0.72;
    vec2 cell = vec2(floor(az * 9.0), floor(y * 900.0));
    float lit = step(0.93, vhash(cell));
    c += lit * mix(vec3(0.8, 0.6, 1.0), vec3(1.0, 0.65, 0.4), vhash(cell + 3.1)) * 0.05;
  }
  gl_FragColor = vec4(c * uSky * uExposure, 1.0);
}`;

const LAMP_VERT = /* glsl */ `
attribute float seed; uniform float uFocus, uCoC, uPxH, uStreet, uExposure, uFog;
uniform mat4 uBaseView, uBaseProj; varying float vA; varying float vSoft;
void main(){
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vec4 mv = uBaseView * wp;
  gl_Position = uBaseProj * mv;
  float z = max(0.5, -mv.z);
  float core = (1.4 + 0.6 * seed) * uPxH * 0.12 / z;
  float coc = uCoC * abs(1.0 / z - 1.0 / uFocus);
  float size = max(core, coc);
  gl_PointSize = clamp(size, 1.5, 160.0);
  vA = uStreet * uExposure * clamp((core * core) / (size * size), 0.01, 1.0) * exp(-z * uFog * 0.8);
  vSoft = clamp(coc / max(size, 1.0), 0.0, 1.0);
}`;
const LAMP_FRAG = /* glsl */ `
uniform vec3 uAmber; varying float vA; varying float vSoft;
void main(){
  vec2 c = gl_PointCoord - 0.5; float r = length(c) * 2.0; if (r > 1.0) discard;
  float fall = mix(exp(-r * r * 6.0), 0.8 + 0.2 * smoothstep(0.7, 0.97, r), vSoft) * (1.0 - smoothstep(0.9, 1.0, r));
  gl_FragColor = vec4(uAmber * vA * fall * 3.0, 1.0);
}`;

/** THE TRAFFIC: each car is one soft light on its lane, a pure function of the song's time: headlights when it comes
 *  toward the camera, tail lights when it goes away */
const CAR_VERT = /* glsl */ `
attribute vec4 car; // axis (0: along x, 1: along z), the street's line, lane offset (signed: which way it drives), speed
attribute float seed;
uniform float uTime, uHalf, uPxH, uFocus, uCoC, uExposure, uStreet, uFog;
uniform vec3 uHead, uTail; uniform float uSize, uGain;
uniform mat4 uBaseView, uBaseProj;
varying vec3 vCol; varying float vSoft;
void main(){
  float dir = sign(car.z);
  float along = mod(seed * 7919.0 + dir * car.w * uTime + uHalf, 2.0 * uHalf) - uHalf;
  vec3 p = car.x < 0.5 ? vec3(along, 0.75, car.y + car.z) : vec3(car.y + car.z, 0.75, along);
  vec4 wp = modelMatrix * vec4(p, 1.0);
  vec4 mv = uBaseView * wp;
  gl_Position = uBaseProj * mv;
  float z = max(0.5, -mv.z);
  float core = (0.8 + 0.5 * seed) * uPxH * uSize / z;
  float coc = uCoC * abs(1.0 / z - 1.0 / uFocus);
  float size = max(core, coc);
  gl_PointSize = clamp(size, 2.2, 90.0);
  vec3 vel = (car.x < 0.5 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 0.0, 1.0)) * dir;
  float toward = dot((modelMatrix * vec4(vel, 0.0)).xyz, normalize(cameraPosition - wp.xyz));
  // seen from the side a car shows little of either; the fade at the city's edge hides the wrap
  float show = (0.4 + 0.6 * smoothstep(0.0, 0.2, abs(toward))) * smoothstep(uHalf, uHalf - 30.0, abs(along));
  vCol = mix(uTail, uHead, step(0.0, toward)) * show * uGain * uStreet * uExposure * clamp((core * core) / (size * size), 0.02, 1.0) * exp(-z * uFog * 0.8);
  vSoft = clamp(coc / max(size, 1.0), 0.0, 1.0);
}`;
const CAR_FRAG = /* glsl */ `
varying vec3 vCol; varying float vSoft;
void main(){
  vec2 c = gl_PointCoord - 0.5; float r = length(c) * 2.0; if (r > 1.0) discard;
  float fall = mix(exp(-r * r * 7.0), 0.85, vSoft) * (1.0 - smoothstep(0.85, 1.0, r));
  gl_FragColor = vec4(vCol * fall, 1.0);
}`;

// ================================================================ the crowd
export interface CrowdTap {
  t0: number;
  /** city coords (x, z) where the ripple starts (default the centre) */
  origin?: { x: number; z: number };
  /** m/s (default 140) */
  speed?: number;
  /** share of lit windows that tap (default 1) */
  share?: number;
  /** random delay per window, s (default 0.35) */
  jitter?: number;
}

export interface CrowdState {
  t: number;
  lit?: number;
  glow?: number;
  breath?: number;
  taps?: CrowdTap[];
  other?: number;
  street?: number;
  sky?: number;
  fog?: number;
  exposure?: number;
}

export interface WindowRef {
  b: number;
  face: number;
  floor: number;
  col: number;
  key: number;
}

export const CROWD_VIEWS = ['skyline', 'over', 'street'] as const;
export type CrowdView = (typeof CROWD_VIEWS)[number];

const lin = (hex: string) => new THREE.Color(hex);

export class Crowd {
  readonly group = new THREE.Group();
  readonly buildings: Building[];
  readonly half: number;
  readonly pitch: number;
  private bmat!: THREE.ShaderMaterial;
  private gmat!: THREE.ShaderMaterial;
  private smat!: THREE.ShaderMaterial;
  private lmat?: THREE.ShaderMaterial;
  private tmat!: THREE.ShaderMaterial;
  private amat?: THREE.ShaderMaterial;
  private cmat?: THREE.ShaderMaterial;
  private sky!: THREE.Mesh;

  private constructor(private cin: Cinema, o: CrowdOpts) {
    const blocks = o.blocks ?? 9;
    this.pitch = o.pitch ?? 36;
    this.half = (blocks * this.pitch) / 2;
    this.buildings = layout({ seed: o.seed ?? 11, blocks, pitch: this.pitch, clear: o.clear ?? [] });
  }

  static async create(cin: Cinema, o: CrowdOpts = {}) {
    const c = new Crowd(cin, o);
    c.build(o);
    return c;
  }

  private common() {
    return {
      uExposure: { value: 1 },
      uSky: { value: 1 },
      uStreet: { value: 1 },
      uFog: { value: 0.0032 },
      uHaze: { value: lin(CITY.HAZE.high[0]).multiplyScalar(CITY.HAZE.high[1]) },
      uHazeLow: { value: lin(CITY.HAZE.low[0]).multiplyScalar(CITY.HAZE.low[1]) },
      uAmber: { value: lin(MN.amber) },
      uTeal: { value: lin(MN.teal) },
    };
  }

  private build(o: CrowdOpts) {
    const B = this.buildings;
    const n = B.length;
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const size = new Float32Array(n * 3);
    const st = new Float32Array(n * 4);
    const st2 = new Float32Array(n * 4);
    const colr = new Float32Array(n * 3);
    B.forEach((b, i) => {
      size.set([b.w, b.h, b.d], i * 3);
      st.set([b.floorH, b.bayW, b.winW, b.winH], i * 4);
      st2.set([b.sill, b.gH, b.kind, b.i], i * 4);
      colr.set(b.color, i * 3);
    });
    geo.setAttribute('iSize', new THREE.InstancedBufferAttribute(size, 3));
    geo.setAttribute('iStyle', new THREE.InstancedBufferAttribute(st, 4));
    geo.setAttribute('iStyle2', new THREE.InstancedBufferAttribute(st2, 4));
    geo.setAttribute('iColor', new THREE.InstancedBufferAttribute(colr, 3));
    const common = this.common();
    this.bmat = new THREE.ShaderMaterial({
      vertexShader: BLDG_VERT,
      fragmentShader: BLDG_FRAG,
      uniforms: {
        ...common,
        uTime: { value: 0 },
        uLit: { value: 0.55 },
        uOther: { value: 0.025 },
        uGlow: { value: 1 },
        uBreath: { value: 0 },
        uOrbA: { value: lin(MN.lilac) },
        uOrbB: { value: lin(MN.coral) },
        uPearl: { value: lin(MN.pearl) },
        uGreen: { value: lin(MN.chip) },
        uTapA: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) },
        uTapB: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) },
      },
    });
    const mesh = new THREE.InstancedMesh(geo, this.bmat, n);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    B.forEach((b, i) => {
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), b.yaw);
      m.compose(new THREE.Vector3(b.x, 0, b.z), q, new THREE.Vector3(1, 1, 1));
      mesh.setMatrixAt(i, m);
    });
    mesh.frustumCulled = false;
    this.group.add(mesh);

    // the roofs' furniture (CITY.ROOF): plant rooms, crowns, masts and AC units in the facade shader (no windows),
    // timber water tanks, the masts' red aviation lights
    const rf = roofs(B);
    const rg = new THREE.BoxGeometry(1, 1, 1);
    const rn = rf.boxes.length;
    const rSize = new Float32Array(rn * 3), rSt = new Float32Array(rn * 4), rSt2 = new Float32Array(rn * 4), rCol = new Float32Array(rn * 3);
    rf.boxes.forEach((r, i) => {
      rSize.set([r.w, r.h, r.d], i * 3);
      const st = r.style;
      rSt.set(st ? [st.floorH, st.bayW, st.winW, st.winH] : [3.2, 3, 2, 1.4], i * 4);
      rSt2.set([st?.sill ?? 0.9, 0, r.kind, 5000 + i], i * 4);
      rCol.set(r.color, i * 3);
    });
    rg.setAttribute('iSize', new THREE.InstancedBufferAttribute(rSize, 3));
    rg.setAttribute('iStyle', new THREE.InstancedBufferAttribute(rSt, 4));
    rg.setAttribute('iStyle2', new THREE.InstancedBufferAttribute(rSt2, 4));
    rg.setAttribute('iColor', new THREE.InstancedBufferAttribute(rCol, 3));
    const roofMesh = new THREE.InstancedMesh(rg, this.bmat, rn);
    rf.boxes.forEach((r, i) => {
      m.compose(new THREE.Vector3(r.x, r.y, r.z), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1));
      roofMesh.setMatrixAt(i, m);
    });
    roofMesh.frustumCulled = false;
    this.group.add(roofMesh);
    this.tmat = new THREE.ShaderMaterial({ vertexShader: TANK_VERT, fragmentShader: TANK_FRAG, uniforms: { ...this.common() } });
    const tg = new THREE.LatheGeometry(TANK_PROFILE.map(([x, y]) => new THREE.Vector2(x, y)), 28);
    const tanks = new THREE.InstancedMesh(tg, this.tmat, Math.max(1, rf.tanks.length));
    tanks.count = rf.tanks.length;
    rf.tanks.forEach((tk, i) => {
      m.compose(new THREE.Vector3(tk.x, tk.y, tk.z), new THREE.Quaternion(), new THREE.Vector3(tk.r, tk.h * 1.45, tk.r));
      tanks.setMatrixAt(i, m);
    });
    tanks.frustumCulled = false;
    this.group.add(tanks);
    if (rf.lights.length) {
      const ag = new THREE.BufferGeometry().setFromPoints(rf.lights);
      ag.setAttribute('seed', new THREE.Float32BufferAttribute(rf.lights.map(() => 0.2), 1));
      this.amat = new THREE.ShaderMaterial({
        vertexShader: LAMP_VERT,
        fragmentShader: LAMP_FRAG,
        uniforms: { ...this.cin.lensUniforms, ...this.common(), uAmber: { value: lin(CITY.AVIATION.color).multiplyScalar(CITY.AVIATION.strength) } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const av = new THREE.Points(ag, this.amat);
      av.frustumCulled = false;
      this.group.add(av);
    }

    // the ground: streets with sodium pools
    const gsize = this.half * 2 + 260;
    this.gmat = new THREE.ShaderMaterial({
      vertexShader: /* glsl */ `varying vec3 vWorld; varying vec3 vCity; void main(){ vCity = position; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: GROUND_FRAG,
      uniforms: { ...this.common(), uPitch: { value: this.pitch }, uHalf: { value: this.half } },
    });
    const gg = new THREE.PlaneGeometry(gsize, gsize, 1, 1);
    gg.rotateX(-Math.PI / 2);
    const ground = new THREE.Mesh(gg, this.gmat);
    ground.frustumCulled = false;
    this.group.add(ground);

    // the sky: follows the camera (set in update)
    this.smat = new THREE.ShaderMaterial({
      vertexShader: /* glsl */ `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: SKY_FRAG,
      uniforms: { ...this.common() },
      side: THREE.BackSide,
      depthWrite: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(360, 48, 24), this.smat);
    this.sky.renderOrder = -10;
    this.sky.frustumCulled = false;
    this.group.add(this.sky);

    // street lamps as bokeh points
    if (o.lamps !== false) {
      const pts: number[] = [];
      const seeds: number[] = [];
      const N = Math.round((this.half * 2) / this.pitch);
      for (let a = 0; a < 2; a++) {
        for (let s = 0; s <= N; s++) {
          const line = -this.half + s * this.pitch;
          for (let along = -this.half; along <= this.half; along += 24) {
            for (const kerb of [-5.5, 5.5]) {
              const x = a === 0 ? along : line + kerb;
              const z = a === 0 ? line + kerb : along;
              pts.push(x, 7.2, z);
              seeds.push(lh(pts.length * 0.37));
            }
          }
        }
      }
      const lg = new THREE.BufferGeometry();
      lg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      lg.setAttribute('seed', new THREE.Float32BufferAttribute(seeds, 1));
      this.lmat = new THREE.ShaderMaterial({
        vertexShader: LAMP_VERT,
        fragmentShader: LAMP_FRAG,
        uniforms: { ...this.cin.lensUniforms, ...this.common() },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const lamps = new THREE.Points(lg, this.lmat);
      lamps.frustumCulled = false;
      this.group.add(lamps);

      // the traffic (CITY.CARS)
      const C = CITY.CARS;
      const cars: number[] = [];
      const cs: number[] = [];
      for (let a = 0; a < 2; a++) {
        for (let s = 0; s <= N; s++) {
          const line = -this.half + s * this.pitch;
          for (const lane of [-2.2, 2.2]) {
            for (let k = 0; k < C.perLane; k++) {
              const h = lh(a * 91.3 + s * 17.1 + lane * 3.7 + k * 5.3);
              cars.push(a, line, lane, C.speed[0] + (C.speed[1] - C.speed[0]) * h);
              cs.push(lh(a * 13.7 + s * 41.9 + lane * 7.1 + k * 23.3));
            }
          }
        }
      }
      const cg = new THREE.BufferGeometry();
      cg.setAttribute('position', new THREE.BufferAttribute(new Float32Array((cars.length / 4) * 3), 3));
      cg.setAttribute('car', new THREE.Float32BufferAttribute(cars, 4));
      cg.setAttribute('seed', new THREE.Float32BufferAttribute(cs, 1));
      this.cmat = new THREE.ShaderMaterial({
        vertexShader: CAR_VERT,
        fragmentShader: CAR_FRAG,
        uniforms: {
          ...this.cin.lensUniforms,
          ...this.common(),
          uTime: { value: 0 },
          uHalf: { value: this.half },
          uHead: { value: new THREE.Vector3(...C.head) },
          uTail: { value: new THREE.Vector3(...C.tail) },
          uSize: { value: C.size },
          uGain: { value: C.gain },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const carPts = new THREE.Points(cg, this.cmat);
      carPts.frustumCulled = false;
      this.group.add(carPts);
    }
  }

  update(cin: Cinema, s: CrowdState) {
    const U = this.bmat.uniforms;
    U.uTime.value = s.t;
    U.uLit.value = s.lit ?? 0.55;
    U.uOther.value = s.other ?? 0.025;
    U.uGlow.value = s.glow ?? 1;
    U.uBreath.value = s.breath ?? 0;
    const taps = (s.taps ?? []).slice(0, 4);
    for (let k = 0; k < 4; k++) {
      const tp = taps[k];
      if (tp) {
        U.uTapA.value[k].set(tp.origin?.x ?? 0, tp.origin?.z ?? 0, tp.t0, tp.speed ?? 140);
        U.uTapB.value[k].set(tp.share ?? 1, tp.jitter ?? 0.35, 0, 1);
      } else U.uTapB.value[k].set(0, 0, 0, 0);
    }
    if (this.cmat) this.cmat.uniforms.uTime.value = s.t;
    for (const mat of [this.bmat, this.gmat, this.smat, this.lmat, this.tmat, this.amat, this.cmat]) {
      if (!mat) continue;
      mat.uniforms.uExposure.value = s.exposure ?? 1;
      mat.uniforms.uSky.value = s.sky ?? 1;
      mat.uniforms.uStreet.value = s.street ?? 1;
      mat.uniforms.uFog.value = s.fog ?? 0.0032;
    }
    // the aviation lights pulse slowly (a soft rise and fall, CITY.AVIATION), on a clock of their own
    if (this.amat) this.amat.uniforms.uStreet.value = aviationPulse(s.t);
    // the sky sphere sits on the camera (no parallax: it is far away)
    this.group.updateMatrixWorld(true);
    const local = this.group.worldToLocal(cin.camera.position.clone());
    this.sky.position.copy(local);
  }

  // ---------------------------------------------------------------- CPU mirror of the shader's windows
  private faceInfo(b: Building, f: number) {
    const faceW = f < 2 ? b.d : b.w;
    const nCols = Math.max(1, Math.floor((faceW - 1.2) / b.bayW));
    const nFl = Math.max(0, Math.floor((b.h - b.gH - 1.4) / b.floorH));
    const u0 = (faceW - nCols * b.bayW) * 0.5;
    const n = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, -1)][f];
    const R = [new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(-1, 0, 0)][f];
    return { faceW, nCols, nFl, u0, n, R };
  }

  isLit(r: WindowRef, lit = 0.55) {
    return rnd(r.key, 0) < lit;
  }

  /** world frame of a window: glass centre, outward normal, right, up */
  windowFrame(r: WindowRef) {
    const b = this.buildings[r.b];
    const F = this.faceInfo(b, r.face);
    const u = F.u0 + (r.col + 0.5) * b.bayW;
    const y = b.gH + r.floor * b.floorH + b.sill + b.winH * 0.5;
    const half = r.face < 2 ? b.w / 2 : b.d / 2;
    const local = F.R.clone().multiplyScalar(u - F.faceW / 2).addScaledVector(F.n, half).setY(y);
    const city = local.clone().add(new THREE.Vector3(b.x, 0, b.z));
    this.group.updateMatrixWorld(true);
    const center = this.group.localToWorld(city.clone());
    const rot = new THREE.Quaternion().setFromRotationMatrix(this.group.matrixWorld);
    return {
      center,
      city,
      normal: F.n.clone().applyQuaternion(rot),
      right: F.R.clone().applyQuaternion(rot),
      up: new THREE.Vector3(0, 1, 0).applyQuaternion(rot),
      size: { w: b.winW, h: b.winH },
    };
  }

  /** when this window's ✓ flashes for these taps (the earliest), or Infinity */
  tapTime(r: WindowRef, taps: CrowdTap[], lit = 0.55) {
    if (!this.isLit(r, lit)) return Infinity;
    const c = this.windowFrame(r).city;
    let best = Infinity;
    taps.slice(0, 4).forEach((tp, k) => {
      if (rnd(r.key, 7 + k) > (tp.share ?? 1)) return;
      const d = Math.hypot(c.x - (tp.origin?.x ?? 0), c.z - (tp.origin?.z ?? 0));
      best = Math.min(best, tp.t0 + d / Math.max(tp.speed ?? 140, 1) + rnd(r.key, 11 + k) * (tp.jitter ?? 0.35));
    });
    return best;
  }

  /** lit windows facing a world point, nearest to `near` first */
  windows(o: { lit?: number; facing?: THREE.Vector3; near?: THREE.Vector3; radius?: number; max?: number; minFloor?: number; seed?: number } = {}) {
    const lit = o.lit ?? 0.55;
    const out: { r: WindowRef; d: number }[] = [];
    this.group.updateMatrixWorld(true);
    const inv = this.group.matrixWorld.clone().invert();
    const facing = o.facing?.clone().applyMatrix4(inv);
    const near = o.near?.clone().applyMatrix4(inv) ?? facing ?? new THREE.Vector3();
    const R2 = (o.radius ?? Infinity) ** 2;
    for (const b of this.buildings) {
      for (let f = 0; f < 4; f++) {
        const F = this.faceInfo(b, f);
        const half = f < 2 ? b.w / 2 : b.d / 2;
        const fc = new THREE.Vector3(b.x, 0, b.z).addScaledVector(F.n, half);
        if (facing && F.n.dot(facing.clone().sub(fc)) <= 0) continue;
        for (let fl = o.minFloor ?? 0; fl < F.nFl; fl++) {
          for (let c = 0; c < F.nCols; c++) {
            const key = winKey(b.i, f, fl, c);
            if (rnd(key, 0) >= lit) continue;
            const u = F.u0 + (c + 0.5) * b.bayW;
            const p = fc.clone().addScaledVector(F.R, u - F.faceW / 2).setY(b.gH + fl * b.floorH + b.sill + b.winH / 2);
            const d = p.distanceToSquared(near);
            if (d > R2) continue;
            out.push({ r: { b: b.i, face: f, floor: fl, col: c, key }, d });
          }
        }
      }
    }
    out.sort((a, b) => a.d - b.d);
    return out.slice(0, o.max ?? 64).map((x) => x.r);
  }

  /** named camera views (world) */
  view(name: CrowdView, portrait: boolean) {
    const g = this.group;
    g.updateMatrixWorld(true);
    const W = (x: number, y: number, z: number) => g.localToWorld(new THREE.Vector3(x, y, z));
    const H = this.half;
    if (name === 'over') return { pos: W(-H * 0.55, 150, H * 0.75), target: W(H * 0.05, 0, -H * 0.1), fov: portrait ? 48 : 34 };
    if (name === 'street') return { pos: W(this.pitch * 0.5, 1.7, H * 0.6), target: W(this.pitch * 0.5, 38, -H * 0.2), fov: portrait ? 70 : 52 };
    return { pos: W(-H * 0.35, 78, H * 0.95), target: W(H * 0.08, 24, -H * 0.15), fov: portrait ? 42 : 26 };
  }
}

// ================================================================ the hook's timing
interface Word {
  text: string;
  t0: number;
  t1: number;
}
interface Line {
  text: string;
  t0: number;
  t1: number;
  words: Word[];
  detected?: boolean;
}
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9' -]/g, '').replace(/\s+/g, ' ').trim();

export interface ChorusTimes {
  /** "Sable-mini" (1st) start and end */
  sable1: number;
  sable1End: number;
  /** "(mini)" echo after the 1st "Sable-mini" (NaN if the section has no echoes) */
  mini1: number;
  /** "in your pocket" */
  l2: number;
  pocket: number;
  l2End: number;
  /** "I'm here for you, I'm here for you": 1st "I'm", 1st "you,", 2nd "I'm", 2nd "you", end */
  l3: number;
  you1: number;
  im2: number;
  you2: number;
  l3End: number;
  /** "Sable-mini" (2nd) */
  sable2: number;
  sable2End: number;
  mini2: number;
  /** "I'm just a tool" */
  l5: number;
  tool: number;
  l5End: number;
  /** "(just a tool)" echo (NaN without echoes) */
  echoTool: number;
  echoToolEnd: number;
  /** "Everybody knows that AIs are just tools" */
  l6: number;
  knows: number;
  ais: number;
  just: number;
  tools: number;
  l6End: number;
  /** the post-chorus "I'm here for you." lines in this section */
  post: { t0: number; you: number; t1: number }[];
}

/** ch1's aligned seconds: the fallbacks (shifted by where the section's first "Sable-mini" really is) */
const FB: Omit<ChorusTimes, 'post'> = {
  sable1: 51.26,
  sable1End: 52.83,
  mini1: 52.48,
  l2: 52.84,
  pocket: 53.24,
  l2End: 53.93,
  l3: 54.12,
  you1: 55.32,
  im2: 56.46,
  you2: 57.28,
  l3End: 57.74,
  sable2: 59.21,
  sable2End: 60.03,
  mini2: 59.73,
  l5: 60.04,
  tool: 61.2,
  l5End: 61.89,
  echoTool: 61.64,
  echoToolEnd: 62.64,
  l6: 62.72,
  knows: 63.14,
  ais: 64.04,
  just: 64.68,
  tools: 65.18,
  l6End: 65.48,
};

export function chorusTimes(ctx: SectionCtx, id: string): ChorusTimes {
  const lines = ctx.clock.linesIn(id) as unknown as Line[];
  const all = (text: string) => lines.filter((l) => norm(l.text) === norm(text));
  const sab = all('Sable-mini');
  const minis = all('(mini)');
  const L1 = sab[0];
  const L2 = all('in your pocket')[0];
  const L3 = all("I'm here for you, I'm here for you")[0];
  const L4 = sab[1];
  const L5 = all("I'm just a tool")[0];
  const E4 = all('(just a tool)')[0];
  const L6 = all('Everybody knows that AIs are just tools')[0];
  const posts = all("I'm here for you.");
  const shift = L1 ? L1.t0 - FB.sable1 : 0;
  const F = (k: keyof typeof FB) => FB[k] + shift;
  const wordsOf = (l: Line | undefined, w: string) => (l ? l.words.filter((x) => norm(x.text) === norm(w)) : []);
  const w = (l: Line | undefined, word: string, k: keyof typeof FB, nth = 0) => wordsOf(l, word)[nth]?.t0 ?? F(k);
  const s = (l: Line | undefined, k: keyof typeof FB) => l?.t0 ?? F(k);
  const e = (l: Line | undefined, k: keyof typeof FB) => l?.t1 ?? F(k);
  const echoes = minis.length > 0;
  const im = wordsOf(L3, "i'm");
  const yous = L3 ? L3.words.filter((x) => norm(x.text).startsWith('you')) : [];
  return {
    sable1: s(L1, 'sable1'),
    sable1End: e(L1, 'sable1End'),
    mini1: echoes ? (minis[0]?.t0 ?? F('mini1')) : NaN,
    l2: s(L2, 'l2'),
    pocket: w(L2, 'pocket', 'pocket'),
    l2End: e(L2, 'l2End'),
    l3: s(L3, 'l3'),
    you1: yous[0]?.t0 ?? F('you1'),
    im2: im[1]?.t0 ?? F('im2'),
    you2: yous[1]?.t0 ?? F('you2'),
    l3End: e(L3, 'l3End'),
    sable2: s(L4, 'sable2'),
    sable2End: e(L4, 'sable2End'),
    mini2: echoes ? (minis[1]?.t0 ?? F('mini2')) : NaN,
    l5: s(L5, 'l5'),
    tool: w(L5, 'tool', 'tool'),
    l5End: e(L5, 'l5End'),
    echoTool: E4 ? E4.t0 : echoes ? F('echoTool') : NaN,
    echoToolEnd: E4 ? E4.t1 : echoes ? F('echoToolEnd') : NaN,
    l6: s(L6, 'l6'),
    knows: w(L6, 'knows', 'knows'),
    ais: w(L6, 'AIs', 'ais'),
    just: w(L6, 'just', 'just'),
    tools: w(L6, 'tools', 'tools'),
    l6End: e(L6, 'l6End'),
    post: posts.map((l) => ({ t0: l.t0, you: l.words.find((x) => norm(x.text).startsWith('you'))?.t0 ?? l.t0 + 1, t1: l.t1 })),
  };
}

const imp = (t: number, t0: number, tau = 0.18) => (Number.isFinite(t0) && t >= t0 ? Math.exp(-(t - t0) / tau) : 0);

/** the hook's choreography at t (pure) */
export function chorusState(T: ChorusTimes, t: number) {
  const miniAt = Number.isFinite(T.mini1) ? T.mini1 : T.sable1End - 0.35;
  const orb = {
    big: 1 - smooth(seg(t, T.l3 - 0.15, T.l3 + 0.05)),
    shrink: smooth(seg(t, miniAt - 0.05, T.l2 + 0.1)),
    pocket: smooth(seg(t, T.l2 + 0.05, T.pocket + 0.45)),
  };
  const crowd = smooth(seg(t, T.l3 - 0.2, T.l3)) * (1 - smooth(seg(t, T.sable2 - 0.2, T.sable2)));
  const tool = {
    show: smooth(seg(t, T.sable2 - 0.3, T.sable2)) * (1 - smooth(seg(t, T.l6 - 0.15, T.l6))),
    badge: smooth(seg(t, T.tool - 0.12, T.tool + 0.08)),
  };
  const chip = {
    show: smooth(seg(t, T.l6 - 0.25, T.l6 + 0.1)),
    tTap: T.ais,
    check: smooth(seg(t, T.ais + 0.02, T.ais + 0.18)),
  };
  const ripple = { t0: T.just, on: smooth(seg(t, T.just - 0.1, T.just + 0.1)) };
  const p0 = T.post[0]?.t0 ?? Infinity;
  let postI = -1;
  T.post.forEach((p, i) => {
    if (t >= p.t0 - 0.3) postI = i;
  });
  return {
    orb,
    crowd,
    tool,
    chip,
    ripple,
    post: smooth(seg(t, p0 - 0.3, p0)),
    postI,
    cue: {
      hook: imp(t, T.sable1) + imp(t, T.sable2),
      mini: imp(t, T.mini1) + imp(t, T.mini2),
      pocket: imp(t, T.pocket, 0.14),
      here: imp(t, T.l3) + imp(t, T.im2),
      tool: imp(t, T.tool, 0.14),
      tap: imp(t, T.ais, 0.12),
      every: imp(t, T.l6),
    },
  };
}

/** the chorus chip for A's suggest(): SHARED words, tapped on "AIs" */
export function chorusChip(T: ChorusTimes, words: { label: string; chip: string }) {
  return { typed: words.label, chip: words.chip, tTap: T.ais };
}


// ================================================================ the "tool" disguise
/**
 * The JUST A TOOL badge in any 2D canvas: centre (x, y), radius r (that
 * canvas's units), k 0..1 the snap-on (scale overshoot and fade). The same
 * drawing is the 3D badge's face texture (ToolBadge).
 */
/** the 2D badge's colours: `lit` for a printed texture under real light (the 3D ToolBadge), `screen` for a badge
 *  drawn on the phone's display, where the pale enamel bloomed into a white disc: deeper enamel, pale words */
const BADGE_TONE = {
  lit: { enamel: ['#D8C4FF', '#A684F0', '#7E5BD2'], notch: '#A98CF2', wrench: '#FFFFFF', words: '#2C1763' as string | null, glint: 0.5 },
  screen: { enamel: ['#9C7FE0', '#6E4FBE', '#4F358F'], notch: '#6E4FBE', wrench: '#E9DEFF', words: '#FFE9B0', glint: 0.22 },
};

export function toolBadge(c: CanvasRenderingContext2D, x: number, y: number, r: number, k = 1, words: string = CHORUS_KIT.badge, tone: keyof typeof BADGE_TONE = 'lit') {
  const TN = BADGE_TONE[tone];
  const kk = clamp01(k);
  if (kk <= 0 || r <= 0.5) return;
  const s = kk < 1 ? Math.max(0.01, easeOutBack(kk, 2.0)) : 1;
  const R = r * s;
  c.save();
  c.globalAlpha *= clamp01(kk * 2.5);
  // a soft drop shadow (it sits on the orb's glass)
  c.shadowColor = 'rgba(20,8,40,0.45)';
  c.shadowBlur = R * 0.35;
  c.shadowOffsetY = R * 0.08;
  // the metal back and gold rim
  const rim = c.createLinearGradient(x - R, y - R, x + R, y + R);
  rim.addColorStop(0, '#FFF0C2');
  rim.addColorStop(0.45, '#C9923A');
  rim.addColorStop(0.7, '#FFE4A0');
  rim.addColorStop(1, '#9C6B25');
  c.beginPath();
  c.arc(x, y, R, 0, Math.PI * 2);
  c.fillStyle = rim;
  c.fill();
  c.shadowColor = 'transparent';
  // the enamel: lilac with a radial lift
  const e = c.createRadialGradient(x - R * 0.25, y - R * 0.3, R * 0.05, x, y, R * 0.9);
  e.addColorStop(0, TN.enamel[0]);
  e.addColorStop(0.7, TN.enamel[1]);
  e.addColorStop(1, TN.enamel[2]);
  c.beginPath();
  c.arc(x, y, R * 0.88, 0, Math.PI * 2);
  c.fillStyle = e;
  c.fill();
  // an inner gold cloisonné ring
  c.strokeStyle = rim;
  c.lineWidth = Math.max(0.6, R * 0.035);
  c.beginPath();
  c.arc(x, y, R * 0.76, 0, Math.PI * 2);
  c.stroke();
  // words only once it's big enough to read (R: while it pops in from nothing they can't fit)
  const big = R >= 24;
  // the wrench: an open-end spanner at 45°, white enamel in a gold outline
  c.save();
  c.translate(x, y - (big ? R * 0.14 : 0));
  c.rotate(-Math.PI / 4);
  const sc = big ? 0.78 : 1.05;
  const hw = R * 0.1 * sc;
  const len = R * 0.82 * sc;
  const jawR = R * 0.22 * sc;
  const path = new Path2D();
  path.roundRect(-hw, -len * 0.22, hw * 2, len * 0.72, hw);
  path.arc(0, -len * 0.3, jawR, 0, Math.PI * 2);
  c.fillStyle = TN.wrench;
  c.fill(path);
  c.strokeStyle = '#D9A441';
  c.lineWidth = Math.max(0.5, R * 0.03);
  c.stroke(path);
  // the jaw's notch, cut back to enamel
  c.fillStyle = TN.notch;
  c.beginPath();
  c.roundRect(-jawR * 0.42, -len * 0.3 - jawR * 1.25, jawR * 0.84, jawR * 1.1, jawR * 0.18);
  c.fill();
  c.stroke();
  c.restore();
  // the words in raised gold (only where they can be read)
  if (big && words) {
    const fr = fitText(c, words, { x: x - R * 0.62, y: y + R * 0.2, w: R * 1.24, h: R * 0.36 }, {
      id: 'mini/chorus/badge',
      family: 'Inter Tight',
      weight: 850,
      maxSize: R * 0.24,
      minSize: 2,
      upper: true,
      align: 'center',
      valign: 'middle',
      tracking: 0.04,
      maxLines: 1,
      padding: 0,
    });
    c.fillStyle = 'rgba(60,30,90,0.45)';
    c.save();
    c.translate(0, R * 0.012);
    drawFitted(c, fr);
    c.restore();
    c.fillStyle = TN.words ?? rim;
    drawFitted(c, fr);
  }
  // a glint on the enamel
  const gl = c.createRadialGradient(x - R * 0.35, y - R * 0.45, 0, x - R * 0.35, y - R * 0.45, R * 0.45);
  gl.addColorStop(0, `rgba(255,255,255,${TN.glint})`);
  gl.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = gl;
  c.beginPath();
  c.arc(x, y, R * 0.88, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

/** the JUST A TOOL badge as a 3D object (radius 1 at scale 1, face = local +z): the same drawing as toolBadge() */
export class ToolBadge {
  readonly group = new THREE.Group();

  constructor(env: THREE.Texture, words: string = CHORUS_KIT.badge) {
    const S = 1024;
    const cv = document.createElement('canvas');
    cv.width = S;
    cv.height = S;
    const c = cv.getContext('2d')!;
    c.fillStyle = '#C4A6FA';
    c.fillRect(0, 0, S, S);
    toolBadge(c, S / 2, S / 2, S / 2, 1, words);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    const geo = new THREE.CircleGeometry(1, 96);
    const pos = geo.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      pos.setZ(i, 0.06 * (1 - (x * x + y * y)));
    }
    geo.computeVertexNormals();
    const face = new THREE.Mesh(
      geo,
      new THREE.MeshPhysicalMaterial({ map: tex, emissive: new THREE.Color(1, 1, 1), emissiveMap: tex, emissiveIntensity: 0.55, roughness: 0.35, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.12, envMap: env, envMapIntensity: 0.18 }),
    );
    face.position.z = 0.05;
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(1.0, 0.06, 24, 120),
      new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#E0B060'), metalness: 1, roughness: 0.22, envMap: env, envMapIntensity: 0.45, emissive: new THREE.Color(MN.glassGold), emissiveIntensity: 0.08 }),
    );
    rim.position.z = 0.05;
    const back = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.02, 0.06, 96), new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#8C6A30'), metalness: 1, roughness: 0.4, envMap: env, envMapIntensity: 0.6 }));
    back.rotation.x = Math.PI / 2;
    this.group.add(back, face, rim);
  }
}

// ================================================================ the HUD: the tally and the ✓ marks
/** the green ✓ coin (HUD units) */
function checkCoin(c: CanvasRenderingContext2D, x: number, y: number, s: number, k: number) {
  c.fillStyle = 'rgba(52,199,89,0.92)';
  c.beginPath();
  c.arc(x, y, s, 0, Math.PI * 2);
  c.fill();
  const kk = clamp01(k);
  if (kk <= 0) return;
  c.save();
  c.strokeStyle = '#FFFFFF';
  c.lineWidth = Math.max(1.5, s * 0.2);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  const a = [x - s * 0.45, y + s * 0.02];
  const b = [x - s * 0.1, y + s * 0.36];
  const d = [x + s * 0.5, y - s * 0.34];
  const l1 = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const l2 = Math.hypot(d[0] - b[0], d[1] - b[1]);
  const L = (l1 + l2) * kk;
  c.beginPath();
  c.moveTo(a[0], a[1]);
  if (L <= l1) c.lineTo(a[0] + ((b[0] - a[0]) * L) / l1, a[1] + ((b[1] - a[1]) * L) / l1);
  else {
    c.lineTo(b[0], b[1]);
    const u = (L - l1) / l2;
    c.lineTo(b[0] + (d[0] - b[0]) * u, b[1] + (d[1] - b[1]) * u);
  }
  c.stroke();
  c.restore();
}

/** the tally pill at the top of the frame (cin.hud, design units); k 0..1 */
export function drawTally(cin: Cinema, text: string, k: number, o: { y?: number; w?: number; h?: number; id?: string } = {}) {
  const kk = smooth(clamp01(k));
  if (kk <= 0) return;
  const P = cin.portrait;
  const c = cin.hud;
  const w = o.w ?? (P ? 820 : 760);
  const h = o.h ?? (P ? 96 : 84);
  const x = cin.W / 2 - w / 2;
  const y = (o.y ?? (P ? 170 : 80)) - (1 - kk) * 16;
  c.save();
  c.globalAlpha = kk;
  c.shadowColor = 'rgba(52,199,89,0.35)';
  c.shadowBlur = 24;
  c.fillStyle = 'rgba(14,12,20,0.86)';
  c.beginPath();
  c.roundRect(x, y, w, h, h / 2);
  c.fill();
  c.shadowColor = 'transparent';
  c.strokeStyle = 'rgba(52,199,89,0.8)';
  c.lineWidth = 2.5;
  c.stroke();
  checkCoin(c, x + h / 2, y + h / 2, h * 0.3, 1);
  const r = fitText(c, text, { x: x + h * 0.95, y, w: w - h * 1.25, h }, { id: o.id ?? 'mini/chorus/tally', family: 'Inter Tight', weight: 650, maxSize: P ? 40 : 36, minSize: 16, align: 'left', valign: 'middle', maxLines: 1, padding: 0 });
  c.fillStyle = '#F5F5F7';
  drawFitted(c, r);
  c.restore();
  // the same pill's ring in the glow layer, so it blooms a little like a screen
  const g = cin.glow;
  g.save();
  g.globalAlpha = kk * 0.5;
  g.strokeStyle = 'rgba(52,199,89,0.9)';
  g.lineWidth = 3;
  g.beginPath();
  g.roundRect(x, y, w, h, h / 2);
  g.stroke();
  g.restore();
}

/** green ✓ coins popping over windows as they flash; returns how many of `wins` have tapped by t */
export function drawTapMarks(cin: Cinema, crowd: Crowd, wins: WindowRef[], taps: CrowdTap[], t: number, o: { lit?: number; size?: number; hold?: number; lift?: number } = {}) {
  const c = cin.hud;
  const P = cin.portrait;
  const size = o.size ?? (P ? 13 : 12);
  const hold = o.hold ?? 0.8;
  const lift = o.lift ?? 20;
  let n = 0;
  for (const r of wins) {
    const tt = crowd.tapTime(r, taps, o.lit ?? 0.55);
    if (!(t >= tt)) continue;
    n++;
    const a = 1 - smooth(seg(t, tt + hold, tt + hold + 0.4));
    if (a <= 0) continue;
    const p = cin.project(crowd.windowFrame(r).center);
    if (!p.visible || p.x < 40 || p.x > cin.W - 40 || p.y < 40 || p.y > cin.H - 40) continue;
    const k = clamp01((t - tt) / 0.2);
    const s = size * (0.55 + 0.45 * easeOutBack(k, 1.8));
    c.save();
    c.globalAlpha = a;
    // a hairline from the window up to the coin
    c.strokeStyle = 'rgba(52,199,89,0.6)';
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(p.x, p.y);
    c.lineTo(p.x, p.y - lift + s);
    c.stroke();
    checkCoin(c, p.x, p.y - lift, s, (t - tt) / 0.25);
    c.restore();
  }
  return n;
}

export { clamp01 };
