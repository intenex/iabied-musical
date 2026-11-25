import * as THREE from 'three';
import type { SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { ChorusShot, ShotSpan } from '../shots.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { HUD, frameMarks, mono } from '../../../hud.ts';
import { verdict } from '../../../kit/verdict.ts';
import { clamp01, easeInOutCubic, easeOutExpo, hit, lerp, seg, shake, smooth } from '../../../kit/anim.ts';
import { earth, llDir } from '../../../heroes/planet.ts';
import { PlanetRig, angle, nightLights, orbit, planetRig, wordT } from './ch-planet-rig.ts';
import { PLANET, SHARED } from '../copy.ts';

/**
 * CHORUS · THE PLANET (No. 01 "Easy Call"): "If anyone builds it, everyone dies."
 *
 * The night side of the Earth from orbit, every city light on (bone-warm:
 * human). Modes, keyed to the aligned words of the span:
 *
 *  builders  (2nd line, ch1/ch2) "anyone": dozens of datacenter sites ignite
 *            across every continent (Cherenkov: intelligence), tagged ANY LAB ·
 *            ANY COUNTRY · ANY COMPANY · A GROUP ANYWHERE. "builds": ONE of
 *            them flares into a core (it only takes one). "everyone": a ring
 *            runs out from it over the whole globe and closes around it.
 *  lightsOut (3rd line ch1/ch2, 2nd ch3) a wave of darkness sweeps the city
 *            lights outward from the core, builders' own city first; the last
 *            lights go out on "dies". PROJECTION · IF BUILT. EVERYONE ·
 *            EVERYWHERE. Only the atmosphere's rim is left. Sober.
 *  notYet    (ch3) the wave reverses: the lights come back continent by
 *            continent; PROJECTION is struck through; STATUS: NOT BUILT.
 *  collapse  (ch3, "And I thought you should know") the film's last shot: a
 *            slow push in on the lit night side; the city lights stay where
 *            they are and one light on the Nile warms (END_HOLD), the outro's
 *            first image. (Until sweep 10 round 4 every light flew into that
 *            point and the planet dimmed around it, COLLAPSE_HOLD: `&endhold=0`.)
 *
 * Each chorus is built somewhere else (ch1 Europe, ch2 East Asia, ch3 the
 * Americas): the point is that it doesn't matter who.
 *
 * Words on screen: copy.ts (PLANET). Edit map: ../EDIT.md. Camera framings
 * per mode and chorus: views(); their timing: camAt().
 */

const CHER = new THREE.Color(0.24, 0.48, 1.0);
const RED = '#FF3B2F';
const RING = new THREE.Color(0.6, 0.78, 1.0);

interface View {
  lon: number;
  lat: number;
  d: number;
  ox: number;
  oy: number;
  fov: number;
  roll?: number;
}
const lerpView = (a: View, b: View, u: number): View => ({
  lon: lerp(a.lon, b.lon, u),
  lat: lerp(a.lat, b.lat, u),
  d: Math.exp(lerp(Math.log(a.d), Math.log(b.d), u)),
  ox: lerp(a.ox, b.ox, u),
  oy: lerp(a.oy, b.oy, u),
  fov: lerp(a.fov, b.fov, u),
  roll: lerp(a.roll ?? 0, b.roll ?? 0, u),
});

/** where each chorus's core is built: a different place every time */
const CORE_AT: Record<ShotSpan['id'], [number, number]> = { ch1: [12.7, 53], ch2: [113.5, 30.5], ch3: [-90, 38.5] };
/** the light every light collapses into (ch3): the Nile, the oldest lights in the book's deep time */
export const COLLAPSE_AT: [number, number] = [31.25, 30.05];
/** the night side's sun and air on every planet shot (the outro opens on them, then eases to its own) */
export const NIGHT_AIR = { sunI: 0.5, dawnWarm: 0.15, mie: 0.01 };
/**
 * the collapse's hold, from "...should know" into the outro (mv7-01, 2026-11-02). The planet stays faintly there
 * behind the point: its night limb, engraving and clouds at `vis` of full, under moonlight `moon`, so the point
 * reads as the one light left on the Earth, not a lens flare on black (it faded to nothing: a blue blob on flat
 * black for ~3.5 s). `streak` and `halo` are the point's horizontal streak and glow radius in design px (they were
 * 180 and 60: a stock anamorphic flare and a soft blob that hid the ground under it). `pool` is the light the point
 * casts on the clouds and land around it (the planet's core pool, x the point's intensity), so it lights the ground it
 * stands on. outro.ts opens on exactly these values, then eases to its own.
 */
export const COLLAPSE_HOLD = { vis: 0.26, moon: 0.6, streak: 36, halo: 40, pool: 1.2 };
/**
 * the film's last shot as it is now (sweep 10 round 4, 2026-11-25): on "And I thought you should know" the lens pushes
 * slowly in on the lit night side, the city lights stay where they are as points, and one light on the Nile warms. It
 * holds there into the outro. (Before: every light flew to that point as streaks, which read as a blast on the Earth,
 * then the planet dimmed to COLLAPSE_HOLD: a dark disc with a blue glow for four seconds. `&endhold=0` shows that.)
 * - `push`: how long the push-in lasts from the cut, seconds (the old one took 1.65).
 * - `warm`: the one light's rise, seconds after "And" [start, full]. Slow: it warms, it never flashes.
 * - `i`, `core`, `halo`, `streak`: the light's brightness and its size in design px. `col`: its glow (a lamp's warm
 *   white, the colour of the lights around it; the blue of the builders' core would say "it is being built").
 * - `pool`: its light on the ground around it (the planet draws that pool in the core's blue, so it stays 0).
 * - `vis`, `moon`: how much of the planet and its moonlight the hold keeps (1 = all of it).
 * - `lights`: the city lights' level at the hold; outro.ts opens on it.
 * outro.ts opens on exactly these values (its `HOLD`), then eases to its own.
 */
export const END_HOLD = {
  on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('endhold') === '0'),
  push: 3.5,
  warm: [0.1, 2.3] as [number, number],
  i: 0.8,
  core: 5,
  halo: 30,
  streak: 0,
  col: new THREE.Color(1.0, 0.66, 0.36),
  pool: 0,
  vis: 1,
  moon: 1,
  lights: 1.25,
};

const TAGS = PLANET.tags;
/** how far ANY LAB, ANY COUNTRY... fall once the core ignites on "builds" (they're what "anyone" means; at 0.5 their dark words on the dimmed plates read 1.7:1) */
const TAGS_DIM_ON_BUILDS = 0.12;
/** the grade (every planet shot; matches the board's) */
const GRADE = {
  exposure: 1.0,
  bloom: 0.42,
  bloomRadius: 0.85,
  halation: 0.28,
  vignette: 0.5,
  grain: 0.06,
  aberration: 0.5,
  lift: [0.004, 0.006, 0.012] as [number, number, number],
  contrast: 1.05,
  saturation: 1.0,
};

function views(s: ShotSpan, portrait: boolean): { a: View; b: View } {
  const P = portrait;
  const [clon, clat] = CORE_AT[s.id];
  switch (s.mode) {
    case 'builders':
      if (s.id === 'ch2')
        // low over Asia, the limb across the top of frame
        return {
          a: { lon: 104, lat: 4, d: 1.62, ox: 0, oy: P ? 0.5 : 0.62, fov: P ? 62 : 44, roll: -0.08 },
          b: { lon: 108, lat: 8, d: 1.55, ox: 0, oy: P ? 0.52 : 0.64, fov: P ? 62 : 44, roll: -0.05 },
        };
      // the whole disc: Europe, Africa, Asia, the Americas on the limb
      return {
        a: { lon: 4, lat: 23, d: P ? 4.9 : 6.3, ox: 0, oy: P ? -0.3 : -0.2, fov: P ? 50 : 30 },
        b: { lon: 12, lat: 27, d: P ? 4.6 : 5.85, ox: 0, oy: P ? -0.3 : -0.2, fov: P ? 50 : 30 },
      };
    case 'lightsOut':
      if (s.id === 'ch2')
        return {
          a: { lon: 121, lat: 18, d: 1.5, ox: 0, oy: P ? 0.48 : 0.6, fov: P ? 62 : 44, roll: 0.06 },
          b: { lon: 120, lat: 16, d: 1.62, ox: 0, oy: P ? 0.5 : 0.62, fov: P ? 62 : 44, roll: 0.03 },
        };
      if (s.id === 'ch3')
        return {
          a: { lon: clon + 10, lat: clat - 12, d: P ? 3.4 : 3.9, ox: 0, oy: P ? -0.2 : -0.12, fov: P ? 52 : 32 },
          b: { lon: -46, lat: 24, d: P ? 4.7 : 5.8, ox: 0, oy: P ? -0.28 : -0.18, fov: P ? 52 : 30 },
        };
      // ch1: a three-quarter on the core, pulling back to the whole dark disc
      return {
        a: { lon: clon - 6, lat: clat - 26, d: P ? 2.9 : 3.0, ox: 0, oy: P ? 0.1 : 0.22, fov: P ? 54 : 36, roll: 0.04 },
        b: { lon: clon - 2, lat: clat - 25, d: P ? 4.9 : 6.2, ox: 0, oy: P ? -0.3 : -0.2, fov: P ? 50 : 30, roll: 0 },
      };
    case 'notYet':
      // swing out over the Atlantic: four continents in view to come back one by one
      return {
        a: { lon: -46, lat: 24, d: P ? 4.7 : 5.8, ox: 0, oy: P ? -0.28 : -0.18, fov: P ? 52 : 30 },
        b: { lon: -32, lat: 20, d: P ? 5.0 : 6.2, ox: 0, oy: P ? -0.3 : -0.2, fov: P ? 50 : 30 },
      };
    default: {
      // collapse: square on the light it all collapses into
      const [lo, la] = COLLAPSE_AT;
      return {
        a: { lon: lo - 3, lat: la - 4, d: P ? 4.6 : 5.2, ox: 0, oy: 0, fov: P ? 50 : 30 },
        b: { lon: lo, lat: la, d: P ? 2.6 : 2.9, ox: 0, oy: 0, fov: P ? 50 : 30 },
      };
    }
  }
}

/** lights-out schedule for a span: start, the word the last lights die on, and the wave's full radius */
function waveTimes(s: ShotSpan) {
  const tIf = wordT(s, 'if', 0, s.t0 + 0.08);
  const tAny = wordT(s, 'anyone', 0, tIf + 0.1);
  const tB = wordT(s, 'builds', 0, tAny + 0.4);
  const tD = wordT(s, 'dies', 0, s.t1 - 1);
  // ch3 has no builders shot before it: the core flares on "anyone" and the dark runs from "builds"
  const w0 = s.id === 'ch3' ? tB - 0.1 : tAny - 0.05;
  return { tIf, tAny, tB, tD, w0 };
}

export async function buildPlanetShot(ctx: SectionCtx): Promise<ChorusShot> {
  const rig: PlanetRig = planetRig(ctx.cin, 'chorus');
  const group = new THREE.Group();
  group.add(rig.group);
  const coreIdx: Record<string, number> = {};
  for (const id of ['ch1', 'ch2', 'ch3'] as const) coreIdx[id] = rig.nearestSite(...CORE_AT[id]);
  const camState = { pos: new THREE.Vector3(), tgt: new THREE.Vector3(), fov: 30 };

  /** camera for span s at time t (also used by the HUD for projections) */
  function camAt(s: ShotSpan, t: number, portrait: boolean) {
    const { a, b } = views(s, portrait);
    let u: number;
    if (s.mode === 'collapse') u = easeInOutCubic(seg(t, s.t0 + 0.05, s.t0 + (END_HOLD.on ? END_HOLD.push : 1.7)));
    else if (s.mode === 'lightsOut' && s.id === 'ch1') u = easeInOutCubic(seg(t, s.t0 + 0.4, s.t1 - 0.2));
    else if (s.mode === 'notYet') u = smooth(seg(t, s.t0 - 0.3, s.t1 + 0.3));
    else if (s.mode === 'lightsOut' && s.id === 'ch3') u = easeInOutCubic(seg(t, s.t0 + 0.1, s.t1 + 0.3)) * 0.92 + 0.08 * seg(t, s.t0, s.t1);
    else u = smooth(seg(t, s.t0, s.t1 + 0.6));
    const v = lerpView(a, b, u);
    const o = orbit(v.lon, v.lat, v.d, v.ox, v.oy);
    return { ...o, fov: v.fov, roll: v.roll ?? 0, d: v.d, camDir: llDir(v.lon, v.lat) };
  }

  function coreDir(s: ShotSpan) {
    const site = rig.siteLL[coreIdx[s.id]];
    return llDir(site.lon, site.lat);
  }

  const shot: ChorusShot = {
    group,
    update(ctx, sub: SubFrame, s: ShotSpan) {
      const cin = ctx.cin;
      const t = sub.t;
      const portrait = cin.portrait;
      const P = rig.planet;
      const cd = coreDir(s);
      const cam = camAt(s, t, portrait);
      // ------------------------------------------------ defaults: the lit night side
      const nl = nightLights(cam.camDir);
      // stars smear into nothing under a fast pan (instead of dotted sub-frame copies)
      const va = camAt(s, t - 0.02, portrait);
      const vb = camAt(s, t + 0.02, portrait);
      const da = va.tgt.clone().sub(va.pos).normalize();
      const db = vb.tgt.clone().sub(vb.pos).normalize();
      const angSpeed = Math.acos(Math.min(1, da.dot(db))) / 0.04;
      const starVis = 1 / (1 + angSpeed * 14);
      const pp = {
        t,
        sun: nl.sun,
        sunI: NIGHT_AIR.sunI,
        dawnWarm: NIGHT_AIR.dawnWarm,
        moon: nl.moon,
        moonI: 1,
        lights: 1,
        surfLights: 1,
        vis: 1,
        cloud: 0.9,
        stars: starVis,
        atmo: 1,
        airglow: 1,
        engrave: 1,
        grid: 0,
        waveDir: cd,
        waveTheta: -1,
        waveSoft: 0.06,
        waveLine: 0,
        relight: [0, 0, 0, 0, 0, 0, 0, 0],
        coreDir: cd,
        coreI: 0,
        ringTheta: 0,
        ringI: 0,
        shimmer: 0,
        mie: NIGHT_AIR.mie,
        rimBoost: 0,
        ringCol: RING,
        ringW: 0.007,
      };
      let siteT = -1;
      let siteI = 1;
      let siteOff = -1;
      let coreF = 0;
      let swarmK = 0;
      let pointI = 0;
      const corePos = P.world(cd, 0.004);
      if (s.mode === 'builders') {
        const tAny = wordT(s, 'anyone', 0, s.t0 + 0.2);
        const tB = wordT(s, 'builds', 0, tAny + 0.4);
        const tE = wordT(s, 'everyone', 0, tB + 0.5);
        const tD = wordT(s, 'dies', 0, tE + 0.5);
        siteT = t - (tAny - 0.04);
        siteI = 1 - 0.45 * smooth(seg(t, tB, tB + 0.3));
        coreF = easeOutExpo(seg(t, tB - 0.03, tB + 0.28)) * (1 + 1.6 * hit(t, tB, 0.1));
        pp.coreI = coreF * 0.8;
        // the ring: out from the core, over the limb, around the whole planet
        const lim = angle(cd, cam.camDir) + Math.acos(1 / cam.d);
        const ringAt = (x: number) => lim * (1 - Math.pow(1 - seg(x, tE - 0.04, tE + 0.5), 2.2)) + 0.6 * Math.max(0, x - tE - 0.5);
        pp.ringTheta = ringAt(t);
        // the distance it covers during one shutter, as its width (true motion blur, no strobing)
        pp.ringW = Math.max(0.007, Math.abs(ringAt(t + 0.009) - ringAt(t - 0.009)) * 0.75);
        pp.ringCol = RING;
        pp.ringI = t > tE - 0.04 ? (0.9 + 0.8 * hit(t, tE, 0.15)) * (1 - 0.6 * smooth(seg(t, tE + 0.45, tD + 0.3))) : 0;
        pp.rimBoost = 2.2 * hit(t, tE + 0.42, 0.3) + 0.8 * smooth(seg(t, tE + 0.3, tD));
      } else if (s.mode === 'lightsOut') {
        const { tAny, tB, tD, w0 } = waveTimes(s);
        const camD = camAt(s, tD, portrait);
        // the last strong lights in view (not the bare limb) go out exactly on "dies"
        const thMax = lastLightAngle(`${s.id}/${portrait ? 'p' : 'l'}`, cd, camD.pos, camD.camDir, cin.camera.aspect, camD.fov);
        const u = seg(t, w0, tD);
        pp.waveTheta = t < w0 ? -1 : thMax * Math.pow(u, 1.35) + Math.max(0, t - tD) * 0.9;
        pp.waveSoft = 0.07;
        pp.waveLine = (t > w0 ? 0.26 : 0) * (1 - smooth(seg(t, tD, tD + 0.5)));
        // the core: on from the cut (ch1/ch2), or flaring on "anyone" (ch3); it goes dark with its own city
        const on = s.id === 'ch3' ? easeOutExpo(seg(t, tAny - 0.03, tAny + 0.25)) * (1 + 1.4 * hit(t, tAny, 0.1)) : 1;
        coreF = on * (1 - smooth(seg(t, w0 + 0.15, w0 + 0.75)));
        pp.coreI = coreF * 0.8;
        siteT = s.id === 'ch3' ? -1 : 10;
        siteI = 0.55;
        siteOff = t - w0;
        // after "dies": the moon dims, only the atmosphere's rim is left
        const after = smooth(seg(t, tD, tD + 0.9));
        pp.moonI = 1 - 0.72 * after;
        pp.engrave = 1 - 0.45 * after;
        pp.cloud = 0.9 - 0.3 * after;
        pp.airglow = 1 + 0.25 * after;
      } else if (s.mode === 'notYet') {
        const tBut = wordT(s, 'but', 0, s.t0 + 0.08);
        const tNob = wordT(s, "nobody's", 0, tBut + 0.1);
        const tBuilt = wordT(s, 'built', 0, tNob + 0.4);
        const tIt = wordT(s, 'it', 0, tBuilt + 0.2);
        const tYet = wordT(s, 'yet', 0, tIt + 0.2);
        const tNot = wordT(s, 'not', 0, tYet + 0.38);
        const tYet2 = wordT(s, 'yet', 1, tNot + 0.3);
        pp.waveTheta = 4;
        // continent by continent, the far side of the world first, the builders' own continent last
        const order: [number, number][] = [
          [4, tNob - 0.05], // Asia (beyond the limb)
          [5, tNob - 0.05], // Oceania
          [3, tNob], // Africa
          [2, tNob + 0.16], // Europe
          [1, tBuilt], // South America
          [6, tIt], // the Arctic, Greenland
          [7, tIt],
          [0, tYet], // North America, the builders' own, last
        ];
        for (const [c, tc] of order) pp.relight[c] = smooth(seg(t, tc - 0.04, tc + 0.22)) * (1 + 0.35 * hit(t, tc + 0.1, 0.18));
        pp.moonI = lerp(0.28, 1, smooth(seg(t, tBut, tYet)));
        pp.lights = 1.3;
        pp.engrave = lerp(0.55, 1, smooth(seg(t, tBut, tYet)));
        pp.shimmer = 0.6 * hit(t, tYet2, 0.5) + 0.4 * hit(t, tNot, 0.4);
      } else if (s.mode === 'collapse' && END_HOLD.on) {
        // the lit night side, one light warming (END_HOLD): no swarm, nothing dims, nothing flies
        const tAnd = wordT(s, 'and', 0, s.t0 + 0.08);
        const target = llDir(...COLLAPSE_AT);
        const warm = smooth(seg(t, tAnd + END_HOLD.warm[0], tAnd + END_HOLD.warm[1]));
        pp.vis = lerp(1, END_HOLD.vis, warm);
        pp.moonI = lerp(1, END_HOLD.moon, warm);
        pp.lights = lerp(1, END_HOLD.lights, warm);
        pointI = END_HOLD.i * warm * (1 + 0.03 * Math.sin(t * 2.1));
        pp.coreDir = target;
        pp.coreI = END_HOLD.pool * pointI;
        const tp = P.world(target, 0.0015);
        cam.tgt.lerp(tp, smooth(seg(t, s.t0, s.t0 + END_HOLD.push)));
      } else if (s.mode === 'collapse') {
        const tAnd = wordT(s, 'and', 0, s.t0 + 0.08);
        const tKnow = wordT(s, 'know', 0, tAnd + 0.96);
        const target = llDir(...COLLAPSE_AT);
        swarmK = seg(t, tAnd - 0.02, tKnow + 0.2);
        pp.surfLights = 1 - smooth(seg(t, tAnd - 0.04, tAnd + 0.22));
        // the world dims to its hold (COLLAPSE_HOLD), not to nothing: the point stays on the planet
        const fade = smooth(seg(t, tKnow - 0.45, tKnow + 0.45));
        pp.vis = 1 - (1 - COLLAPSE_HOLD.vis) * fade;
        pp.moonI = 1 - (1 - COLLAPSE_HOLD.moon) * smooth(seg(t, tAnd, tKnow));
        pointI = 0.15 * smooth(seg(t, tAnd, tAnd + 0.4)) + 0.85 * smooth(seg(t, tAnd + 0.3, tKnow + 0.2)) + 0.25 * hit(t, tKnow + 0.2, 0.3) + 0.03 * Math.sin(t * 2.1) * seg(t, tKnow + 0.3, tKnow + 1);
        // the point lights the clouds and land around it
        pp.coreDir = target;
        pp.coreI = COLLAPSE_HOLD.pool * pointI;
        rig.swarm.update(P, { k: swarmK, i: 0.75, target, lift: 0.05, trail: 0.05 });
        const tp = P.world(target, 0.0015);
        cam.tgt.lerp(tp, smooth(seg(t, tAnd, tKnow)));
      }
      P.update(pp);
      if (s.mode !== 'collapse' || END_HOLD.on) rig.swarm.update(P, { k: 0, target: cd });
      rig.sites.update(P, { t: siteT, i: siteI, size: portrait ? 0.8 : 1, off: siteOff });
      rig.motes.update(t);
      // ice motes fixed in space along the shot's path (real parallax as the camera moves through them)
      rig.motes.points.position.copy(camAt(s, (s.t0 + s.t1) / 2, portrait).pos);
      rig.motes.mat.uniforms.uAmt.value = 0.32;
      // ------------------------------------------------ camera
      // (a faint drift only: the word kicks it used to add jumped the lens a frame on each hit; mv-01 2026-10-23)
      const pos = cam.pos.clone().add(shake(t, 0.004, 31));
      cin.shot(pos, cam.tgt, { fov: cam.fov, roll: cam.roll, aperture: 0.004, focus: pos.distanceTo(cam.tgt) * 0.98 });
      // flares (sized in design units; they face the shot's camera)
      rig.core.update(cin.camera, cam.fov, corePos, { core: 5, halo: 46, spikes: 1, i: coreF * 0.75, col: CHER, hUnits: cin.H });
      const pt = P.world(llDir(...COLLAPSE_AT), 0.0015);
      if (END_HOLD.on) rig.point.update(cin.camera, cam.fov, pt, { core: END_HOLD.core, halo: END_HOLD.halo, streak: END_HOLD.streak, i: pointI, col: END_HOLD.col, hUnits: cin.H });
      else rig.point.update(cin.camera, cam.fov, pt, { core: 6, halo: COLLAPSE_HOLD.halo, streak: COLLAPSE_HOLD.streak, i: pointI, col: CHER, hUnits: cin.H });
      camState.pos.copy(pos);
      camState.tgt.copy(cam.tgt);
      camState.fov = cam.fov;
      // ------------------------------------------------ grade (matches the board's)
      cin.scene.background = new THREE.Color(0x010203);
      const g = cin.grade;
      g.exposure = GRADE.exposure;
      g.bloom = GRADE.bloom;
      g.bloomRadius = GRADE.bloomRadius;
      g.halation = GRADE.halation;
      g.vignette = GRADE.vignette;
      g.grain = GRADE.grain;
      g.aberration = GRADE.aberration;
      g.lift = GRADE.lift;
      g.contrast = GRADE.contrast;
      g.saturation = GRADE.saturation;
    },

    hud(ctx, t, s) {
      const cin = ctx.cin;
      const c = cin.hud;
      const W = cin.W;
      const H = cin.H;
      const portrait = cin.portrait;
      const pad = portrait ? 56 : 64;
      const P = rig.planet;
      const cd = coreDir(s);
      const camPos = camState.pos;
      const fadeIn = seg(t, s.t0, s.t0 + 0.2);
      if (s.mode === 'collapse') {
        frameMarks(c, W, H, 0.4 * (1 - seg(t, s.t0 + 1.2, s.t0 + 1.8)));
        return;
      }
      frameMarks(c, W, H, 0.45 * fadeIn);
      c.save();
      c.globalAlpha = fadeIn;
      mono(c, 11, 400);
      c.fillStyle = HUD.dim;
      c.fillText(SHARED.slate, pad, pad + 6);
      c.restore();
      if (s.mode === 'builders') {
        placed = [];
        const tAny = wordT(s, 'anyone', 0, s.t0 + 0.2);
        const tB = wordT(s, 'builds', 0, tAny + 0.4);
        const tE = wordT(s, 'everyone', 0, tB + 0.5);
        const tD = wordT(s, 'dies', 0, tE + 0.5);
        // the count of sites that could build it
        const lit = rig.siteLL.filter((_, i) => t - (tAny - 0.04) - hashSeed(i) * 0.34 > 0).length;
        c.save();
        const y0 = pad + 40;
        mono(c, 11, 400);
        c.fillStyle = HUD.dim;
        c.globalAlpha = seg(t, tAny - 0.1, tAny + 0.05);
        c.fillText(PLANET.count.label, pad, y0);
        mono(c, 30, 500);
        c.fillStyle = HUD.bone;
        c.fillText(String(lit).padStart(2, '0'), pad, y0 + 36);
        mono(c, 11, 400);
        c.fillStyle = HUD.dim;
        c.fillText(PLANET.count.sub, pad + 62, y0 + 34);
        c.restore();
        // tags on four sites in view
        const vis = rig.siteLL
          .map((sl, i) => ({ i, d: llDir(sl.lon, sl.lat) }))
          .filter(({ i, d }) => i !== coreIdx[s.id] && P.facing(d, camPos) > 0.35)
          .map((o) => ({ ...o, p: cin.project(P.world(o.d, 0.004)) }))
          .filter((o) => o.p.x > W * 0.12 && o.p.x < W * 0.88 && o.p.y > H * 0.14 && o.p.y < H * 0.74);
        const sil = silhouette(cin, camPos, P.P.center, P.P.radius);
        const picks = pickSpread(vis, 4, W, H).sort((p1, p2) => Math.atan2(p1.p.y - (sil?.y ?? 0), p1.p.x - (sil?.x ?? 0)) - Math.atan2(p2.p.y - (sil?.y ?? 0), p2.p.x - (sil?.x ?? 0)));
        picks.forEach((o, k) => {
          const ta = tAny + 0.06 + k * 0.09;
          const a = seg(t, ta, ta + 0.08) * (1 - TAGS_DIM_ON_BUILDS * seg(t, tB, tB + 0.3)) * (1 - seg(t, tE + 0.2, tE + 0.4));
          if (a <= 0 || !sil) return;
          // the label sits just outside the disc, along the ray from the centre through the site
          const ang = Math.atan2(o.p.y - sil.y, o.p.x - sil.x);
          const R = sil.r + (portrait ? 40 : 60);
          let lx = sil.x + Math.cos(ang) * R;
          let ly = sil.y + Math.sin(ang) * R;
          ly = Math.max(pad + 150, Math.min(H * 0.74, ly));
          lx = Math.max(pad + 200, Math.min(W - pad - 200, lx));
          ly = freeY(lx, ly, 230, lx >= o.p.x, H);
          tag(c, o.p.x, o.p.y, lx, ly, TAGS[k], a, HUD.blue);
        });
        // site markers: thin rings on every lit site in view
        c.save();
        c.strokeStyle = 'rgba(111,160,255,0.7)';
        c.lineWidth = 1;
        for (const o of vis) {
          const a = seg(t - hashSeed(o.i) * 0.34, tAny - 0.04, tAny + 0.1) * (1 - 0.6 * seg(t, tB, tB + 0.3));
          if (a <= 0) continue;
          c.globalAlpha = a * 0.8;
          c.beginPath();
          c.arc(o.p.x, o.p.y, 9, 0, Math.PI * 2);
          c.stroke();
        }
        c.restore();
        // the core: it only takes one
        const cp = cin.project(rig.planet.world(cd, 0.004));
        const ac = seg(t, tB + 0.05, tB + 0.2) * (1 - seg(t, tE + 0.3, tE + 0.5));
        if (ac > 0) {
          const sl = silhouette(cin, camPos, P.P.center, P.P.radius);
          let lx = sl ? sl.x + sl.r + (portrait ? -120 : 70) : cp.x + 120;
          let ly = portrait ? (sl ? sl.y - sl.r - 60 : cp.y - 120) : cp.y - 30;
          lx = Math.max(cp.x + 60, Math.min(W - pad - 280, lx));
          ly = Math.max(pad + 150, Math.min(H * 0.7, ly));
          ly = freeY(lx, ly, 300, lx >= cp.x, H);
          tag(c, cp.x, cp.y, lx, ly, PLANET.core.label, ac, RED, PLANET.core.sub, 22);
        }
        // the ring around the whole planet
        const ce = cin.project(P.P.center);
        const rimP = silhouette(cin, camPos, P.P.center, P.P.radius * 1.035);
        const ar = seg(t, tE + 0.38, tE + 0.62);
        if (ar > 0 && rimP) {
          c.save();
          if (rimP.r > H * 0.6) c.globalAlpha = 0;
          c.strokeStyle = RED;
          if (rimP.r <= H * 0.6) c.globalAlpha = 0.85 * seg(t, tE + 0.38, tE + 0.5);
          c.lineWidth = 1.3;
          c.beginPath();
          c.ellipse(rimP.x, rimP.y, rimP.r, rimP.r, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * easeInOutCubic(ar));
          c.stroke();
          c.restore();
          let lx = portrait ? W / 2 : rimP.x + rimP.r * 0.74;
          let ly = portrait ? rimP.y + rimP.r + 70 : rimP.y - rimP.r * 0.74;
          // a disc bigger than the frame (low orbit): the chip sits in the space above the limb
          if (lx > W - pad - 420 || ly < pad + 140 || ly > H * 0.75) {
            lx = portrait ? W / 2 : W - pad - 420;
            ly = portrait ? H * 0.2 : pad + 150;
          }
          chip(c, lx, ly, PLANET.everyone.label, seg(t, tE + 0.5, tE + 0.62), RED, portrait ? 'center' : 'left', PLANET.everyone.sub, seg(t, tD - 0.1, tD + 0.1));
        }
        void ce;
      } else if (s.mode === 'lightsOut' || s.mode === 'notYet') {
        const isOut = s.mode === 'lightsOut';
        const y = pad + 40;
        // PROJECTION · IF BUILT (it hasn't happened)
        const tNob = isOut ? Infinity : wordT(s, "nobody's", 0, s.t0 + 0.2);
        const tBuilt = isOut ? Infinity : wordT(s, 'built', 0, tNob + 0.3);
        const tYet = isOut ? Infinity : wordT(s, 'yet', 0, tBuilt + 0.3);
        const strike = easeInOutCubic(seg(t, tNob, tBuilt + 0.05));
        c.save();
        c.globalAlpha = fadeIn;
        const label = PLANET.projection.label;
        mono(c, 13, 500);
        const tw = c.measureText(label).width;
        c.fillStyle = strike > 0.99 ? 'rgba(255,59,47,0.28)' : RED;
        c.fillRect(pad, y - 13, tw + 16, 20);
        c.fillStyle = '#05070B';
        c.fillText(label, pad + 8, y + 2);
        mono(c, 11, 400);
        c.fillStyle = HUD.dim;
        c.fillText(PLANET.projection.sub, pad, y + 24);
        if (strike > 0) {
          c.strokeStyle = HUD.bone;
          c.lineWidth = 2;
          c.beginPath();
          c.moveTo(pad - 4, y - 3);
          c.lineTo(pad - 4 + (tw + 24) * strike, y - 3);
          c.stroke();
        }
        c.restore();
        if (isOut) {
          const { tB, tD, w0 } = waveTimes(s);
          const tE = wordT(s, 'everyone', 0, tB + 0.5);
          // the builders' own city goes dark first
          const cp = cin.project(rig.planet.world(cd, 0.004));
          const ab = seg(t, w0 + 0.1, w0 + 0.25) * (1 - seg(t, w0 + 1.3, w0 + 1.6));
          if (ab > 0 && P.facing(cd, camPos) > 0.1) tag(c, cp.x, cp.y, cp.x + (portrait ? 50 : 96), cp.y - 60, PLANET.builders.label, ab, RED, PLANET.builders.sub, 18);
          // EVERYONE · EVERYWHERE, under the planet
          const ae = seg(t, tE - 0.05, tE + 0.25);
          if (ae > 0) {
            c.save();
            c.globalAlpha = ae;
            c.textAlign = 'center';
            mono(c, portrait ? 20 : 22, 500);
            c.fillStyle = HUD.bone;
            const yy = portrait ? H * 0.665 : H * 0.735;
            const txt = PLANET.everywhere.label;
            (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${(portrait ? 5 : 7) * (1 - 0.4 * seg(t, tE, tD + 1))}px`;
            c.fillText(txt, W / 2, yy);
            (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '0px';
            mono(c, 11, 400);
            c.fillStyle = HUD.dim;
            c.globalAlpha = ae * seg(t, tD, tD + 0.3);
            c.fillText(PLANET.everywhere.sub, W / 2, yy + 26);
            c.restore();
          }
        } else {
          verdict(cin, pad, y + 74, 'easy', t, tBuilt - 0.04, { label: PLANET.notBuiltChip.label, align: 'left', sub: PLANET.notBuiltChip.sub, scale: portrait ? 0.9 : 1 });
        }
      }
    },

    lyrics(ctx, t, s): LyricLook {
      const portrait = ctx.cin.portrait;
      const kick = ctx.clock.audio.kickP(t);
      if (s.mode === 'collapse') return { place: portrait ? 0.8 : 0.84, font: 'serif', scale: 1.05, theme: 'night' };
      if (s.mode === 'builders' && s.id === 'ch2') return { place: portrait ? 0.86 : 0.88, pulse: kick };
      if (s.mode === 'lightsOut' && s.id === 'ch2') return { place: portrait ? 0.86 : 0.88, pulse: kick * 0.5 };
      return { place: portrait ? 0.86 : 0.885, pulse: s.mode === 'lightsOut' ? kick * 0.4 : kick };
    },
  };
  return shot;
}

/**
 * The angle from the core of the farthest bright city light that is actually
 * on screen when "dies" is sung (98th percentile), so the dark front reaches
 * the last visible lights on the word. Cached per span and aspect.
 */
const lastCache = new Map<string, number>();
function lastLightAngle(key: string, core: THREE.Vector3, camPos: THREE.Vector3, camDir: THREE.Vector3, aspect: number, fov: number) {
  const hit = lastCache.get(key);
  if (hit !== undefined) return hit;
  const sw = earth().swarm;
  const fwd = camPos.clone().negate().normalize();
  const tanV = Math.tan(THREE.MathUtils.degToRad(fov) / 2);
  const angs: number[] = [];
  const p = new THREE.Vector3();
  for (let i = 0; i < sw.length; i += 4) {
    if (sw[i + 3] < 0.6) continue;
    p.set(sw[i], sw[i + 1], sw[i + 2]);
    // facing the camera, and inside the frame (roughly)
    const toCam = camPos.clone().sub(p).normalize();
    if (p.dot(toCam) < 0.42) continue;
    const v = p.clone().sub(camPos);
    const z = v.dot(fwd);
    if (z <= 0) continue;
    const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize();
    const up = new THREE.Vector3().crossVectors(right, fwd);
    const x = v.dot(right) / (z * tanV * aspect);
    const y = v.dot(up) / (z * tanV);
    if (Math.abs(x) > 0.95 || Math.abs(y) > 0.95) continue;
    angs.push(angle(core, p));
  }
  angs.sort((a, b) => a - b);
  const v = angs.length ? angs[Math.floor(angs.length * 0.95)] + 0.02 : 1.2;
  void camDir;
  lastCache.set(key, v);
  return v;
}

// ---------------------------------------------------------------- HUD bits
const hashSeed = (i: number) => {
  const x = Math.sin((i * 3.7 + 1.1) * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** choose n items spread out over the frame (deterministic) */
function pickSpread<T extends { p: { x: number; y: number } }>(items: T[], n: number, W: number, H: number): T[] {
  const out: T[] = [];
  const pool = [...items];
  // start nearest the upper left, then farthest-point sampling
  pool.sort((a, b) => a.p.x + a.p.y - (b.p.x + b.p.y));
  if (pool.length) out.push(pool.shift()!);
  while (out.length < n && pool.length) {
    let bi = 0;
    let bd = -1;
    pool.forEach((it, i) => {
      const d = Math.min(...out.map((o) => Math.hypot((o.p.x - it.p.x) / W, (o.p.y - it.p.y) / H)));
      if (d > bd) {
        bd = d;
        bi = i;
      }
    });
    out.push(pool.splice(bi, 1)[0]);
  }
  return out;
}

/** label boxes placed this frame: tags step down until they don't collide */
let placed: { x0: number; y0: number; x1: number; y1: number }[] = [];
function freeY(lx: number, ly: number, w: number, right: boolean, H: number) {
  const x0 = right ? lx : lx - w;
  const x1 = right ? lx + w : lx;
  let y = ly;
  for (let k = 0; k < 12; k++) {
    const hitB = placed.some((b) => x0 < b.x1 && x1 > b.x0 && y - 14 < b.y1 && y + 30 > b.y0);
    if (!hitB) break;
    y += 46;
  }
  y = Math.min(y, H - 60);
  placed.push({ x0, y0: y - 14, x1, y1: y + 30 });
  return y;
}

/** a filled chip with a leader line to a tracked point */
function tag(c: CanvasRenderingContext2D, x: number, y: number, lx: number, ly: number, label: string, a: number, color: string, value?: string, ring = 12) {
  c.save();
  c.globalAlpha = a;
  c.strokeStyle = color;
  c.lineWidth = 1.2;
  c.beginPath();
  c.arc(x, y, ring, 0, Math.PI * 2);
  c.stroke();
  const dx = lx - x;
  const dy = ly - y;
  const L = Math.hypot(dx, dy) || 1;
  c.beginPath();
  c.moveTo(x + (dx / L) * ring, y + (dy / L) * ring);
  c.lineTo(lx, ly);
  const right = lx >= x;
  c.lineTo(lx + (right ? 18 : -18), ly);
  c.stroke();
  mono(c, 12, 500);
  const tw = c.measureText(label).width;
  const bx = right ? lx + 20 : lx - 20 - tw - 14;
  c.fillStyle = color;
  c.fillRect(bx, ly - 10, tw + 14, 18);
  c.fillStyle = '#05070B';
  c.fillText(label, bx + 7, ly + 3.5);
  if (value) {
    mono(c, 10, 400);
    c.fillStyle = HUD.dim;
    c.fillText(value, bx, ly + 22);
  }
  c.restore();
}

function chip(c: CanvasRenderingContext2D, x: number, y: number, label: string, a: number, color: string, align: 'left' | 'center', value?: string, va = 1) {
  if (a <= 0) return;
  c.save();
  c.globalAlpha = a;
  mono(c, 14, 500);
  const tw = c.measureText(label).width;
  const bx = align === 'center' ? x - (tw + 16) / 2 : x;
  c.fillStyle = color;
  c.fillRect(bx, y - 12, tw + 16, 21);
  c.fillStyle = '#05070B';
  c.fillText(label, bx + 8, y + 4);
  if (value && va > 0) {
    mono(c, 11, 400);
    c.fillStyle = HUD.bone;
    c.globalAlpha = a * va;
    c.textAlign = align === 'center' ? 'center' : 'left';
    c.fillText(value, align === 'center' ? x : bx, y + 28);
  }
  c.restore();
}

/** the planet's silhouette on screen as a circle (centre + radius in design units) */
function silhouette(cin: SectionCtx['cin'], cam: THREE.Vector3, center: THREE.Vector3, r: number) {
  const pc = cin.project(center);
  if (!pc.visible) return null;
  const toC = center.clone().sub(cam);
  const d = toC.length();
  if (d <= r) return null;
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(cin.camera.quaternion);
  // the tangent point's offset perpendicular to the view ray
  const sinA = r / d;
  const edge = center.clone().addScaledVector(up, r * Math.sqrt(1 - sinA * sinA)).addScaledVector(toC.normalize(), -r * sinA);
  const pe = cin.project(edge);
  return { x: pc.x, y: pc.y, r: Math.hypot(pe.x - pc.x, pe.y - pc.y) };
}

export const _clamp = clamp01;
