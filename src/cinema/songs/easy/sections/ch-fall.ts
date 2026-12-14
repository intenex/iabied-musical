import * as THREE from 'three';
import type { SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { ChorusShot, ShotSpan } from '../shots.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { HUD, frameMarks, mono } from '../../../hud.ts';
import { verdict } from '../../../kit/verdict.ts';
import { Dust } from '../../../dust.ts';
import { clamp01, easeInOutCubic, hit, lerp, path, seg, shake, smooth } from '../../../kit/anim.ts';
import { FallScene, glassState, glassStateAt, type GlassState } from './ch-fall-glass.ts';
import { FallMotion, SLOWMO } from './ch-fall-physics.ts';
import { CHIPS, KPLANES, NSD, NSHARD, SPLASH, ShatterRig, chipsAt, splashAt, touchdown } from './ch-fall-shatter.ts';
import { wordT } from './ch-planet-rig.ts';
import { FALL, SHARED } from '../copy.ts';

/**
 * CHORUS · THE FALL: "Don't have to see it coming to see the fall."
 *
 * A cut-crystal tumbler of water balanced on the very edge of a dark table, one
 * lamp. On "Don't" it is going over: it tips over the edge, slips, slides off and
 * tumbles to the floor, filmed by a high-speed camera (6x slow motion).
 * It is real physics on one clock (ch-fall-physics.ts): the glass flies on a
 * parabola with constant spin, its water floats and is slung out of the mouth as
 * a sheet that pulls into a stream and beads (ch-fall-water.ts); the HUD draws
 * its real arc to the floor: IMPACT: CERTAIN · TIME: —. On "fall" time all but
 * stops an inch above the floor, the chip lands EASY CALL, and we cut before it
 * lands. You didn't need to see it. The third time (ch3) it lands on "fall" and
 * shatters, the slow motion deepening as it strikes: the pieces and the splash
 * are ch-fall-shatter.ts (the user's notes of 2026-10-29: "The glass should
 * shatter in the end as it falls"; the fall and the water must look natural).
 *
 * Three angles: ch1 low and close (it falls past the lens), ch2 straight down
 * from above (the glass shrinks toward its own shadow), ch3 falling alongside it.
 *
 * Words on screen: copy.ts (FALL). Edit map: ../EDIT.md.
 */

// ---------------------------------------------------------------- tuning (seconds)
/** the chip starts landing this long before "fall"; the predicted arc starts drawing this long before "coming"; the impact reticle fades in this long after "coming" */
const CHIP_LEAD = 0.04;
const ARC_LEAD = 0.05;
const RETICLE_AFTER = 0.3;
/**
 * 9:16: the impact label (IMPACT: CERTAIN and its two sub-lines) keeps clear of the read-along under it. While the
 * impact point is above the read-along's top row (`band`, a share of the frame's height), the label's foot stays above
 * `foot`; once the point is `ease` px (design) into the rows or below them, the label hangs under it as before (it is
 * then below the words). The tag sat on the top edge of "DON'T HAVE TO SEE IT" and its sub-lines under the words
 * (chorus 1 49.1-50.0, chorus 2 111.7-112.1; critic8 defect 5). `&impactp=0` on the studio URL = before
 */
const IMPACT_LABEL_P = { on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('impactp') === '0'), band: 0.78, foot: 0.74, ease: 100 };
/**
 * 9:16: the label's two sub-lines (TIME and the small print) fade over the shot's last `fade` s, ending `end` s before
 * the cut: the read-along's leaving line rose into the last sub-line for the shot's last frames (49.8-50.0; critic9
 * defect 3, sweep 10 round 9). `&impactsub=0` on the studio URL = before
 */
const IMPACT_SUB_OUT_P = { on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('impactsub') === '0'), fade: 0.25, end: 0.03 };
/** which chorus's glass breaks (ch1, ch2, ch3): only the last; the first two hang an inch from the floor on "fall" and cut away */
const SHATTERS = [false, false, true];
/** it lands this long after "fall" starts (the word's attack). Everything else about the fall is ch-fall-physics.ts */
const IMPACT_AFTER_FALL = 0.03;
/** once it has landed, the camera's aim eases down to this height above the floor (units) */
const CAM_AIM_FLOOR = 0.32;
/** the predicted arc fades out over this long after the landing (it came true); the reticle rings once as it lands, over RING_OUT */
const ARC_FADE = 0.25;
const RING_OUT = 0.45;
/** the grade (all three angles) */
const GRADE = {
  exposure: 1.05,
  bloom: 0.48,
  bloomRadius: 0.8,
  halation: 0.35,
  vignette: 0.55,
  grain: 0.06,
  aberration: 0.55,
  lift: [0.004, 0.006, 0.012] as [number, number, number],
  contrast: 1.06,
  saturation: 0.95,
};

interface Cam {
  pos: THREE.Vector3;
  tgt: THREE.Vector3;
  fov: number;
  aperture: number;
  roll: number;
}

function times(s: ShotSpan) {
  const tTip = wordT(s, "don't", 0, s.t0 + 0.08);
  const tComing = wordT(s, 'coming', 0, tTip + 1.2);
  const tSee2 = wordT(s, 'see', 1, tComing + 0.6);
  const tFall = wordT(s, 'fall', 0, s.t1 - 0.7);
  return { tTip, tComing, tSee2, tFall };
}

const variantOf = (s: ShotSpan) => (s.id === 'ch1' ? 0 : s.id === 'ch2' ? 1 : 2);
/** each chorus's clock (film time -> the fall's real time), keyed to its words */
const motions = new Map<string, FallMotion>();
function motionFor(s: ShotSpan) {
  const { tTip, tFall } = times(s);
  const key = `${s.id}:${tTip.toFixed(4)}:${tFall.toFixed(4)}`;
  let M = motions.get(key);
  if (!M) {
    const v = variantOf(s);
    M = new FallMotion(tTip, tFall, v, SHATTERS[v], IMPACT_AFTER_FALL);
    motions.set(key, M);
  }
  return M;
}
/** what the camera aims at: the glass's centre; once it has landed, that point eases to a stop just above the floor */
function aimAt(M: FallMotion, t: number, st: GlassState) {
  if (!M.breaks || t <= M.tLand) return st.centre;
  // the centre's speed as it lands, in film units per film second
  const a = glassStateAt(-0.0008, M.variant).centre;
  const b = glassStateAt(0, M.variant).centre;
  const vel = b.clone().sub(a).divideScalar(0.0008 * SLOWMO);
  const T = Math.max(0.05, (b.y - CAM_AIM_FLOOR) / Math.max(0.01, -vel.y));
  return b.addScaledVector(vel, T * (1 - Math.exp(-(t - M.tLand) / T)));
}
/** the one lamp: placed per angle so its pool sits behind the glass (backlit crystal reads clear) */
const LAMP = [new THREE.Vector3(-3.4, 15.5, -2.6), new THREE.Vector3(-1.2, 16.5, -5.2), new THREE.Vector3(-3.0, 15.5, -2.0)];
/** azimuths (atan2(x, z)) of the hidden strips behind the glass, as seen from each camera (ch3's orbiting camera
 * carries its strips with it: STRIP_SPREAD either side of the way it looks) */
const STRIP_SPREAD = 0.45;
const STRIPS: [number, number][] = [
  [Math.atan2(-0.53, -0.85) + 0.42, Math.atan2(-0.53, -0.85) - 0.5],
  [Math.atan2(-0.2, -1) + 0.9, Math.atan2(-0.2, -1) - 0.9],
  [Math.atan2(-0.8, -0.6) + 0.45, Math.atan2(-0.8, -0.6) - 0.45],
];
const AIM = [new THREE.Vector3(-0.6, 3.5, -1.2), new THREE.Vector3(1.0, 0.0, 0.9), new THREE.Vector3(0.2, 3.0, -0.8)];
const LAMP_I = [1, 1.1, 1.55];
/** backdrop pool: half-width (world) and intensity per angle; glass-edge glow */
const BACK_W = [3.0, 3.0, 3.6];
const BACK_I = [0.13, 0.0, 0.15];
const EDGE = [0.22, 0.2, 0.26];
const CONE: [number, number][] = [
  [0.22, 0.5],
  [0.07, 0.15],
  [0.3, 0.62],
];
const BEAM = [1, 0.12, 1];
/**
 * 16:9, choruses 1 and 2: the table edge and the floor are held dimly in frame through the fall, as chorus 3 has them
 * (its glass opens on the lit table and reads as a place; the first two tumbled in black: critic10 row 3, sweep 10
 * round 11). Two dim lights, the glass's own lamp unchanged in place, strength and core:
 *  - `outer[v]` (radians) replaces CONE[v]'s outer edge (ch1, ch2): the lamp's pool falls off over a wider soft skirt
 *    across the floor round the glass's mark instead of stopping in a hard spot (ch1 keeps its own 0.5; ch3's entries are not used)
 *  - `fill[v]`: a dim fill on the room where the lamp doesn't reach (the table's edge face, its underside, the
 *    floor, the table's top), drawn by a second program of the room (ch-fall-glass.ts FRAG_PLACE); frames without it draw as before
 * 9:16 is untouched. `&eplace=0` on the studio URL = before
 */
const PLACE_L = {
  on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('eplace') === '0'),
  outer: [0.5, 0.16, 0.62],
  fill: [
    [5, 4, 0.4, 0.8],
    [5, 4, 0.15, 0.4],
    [0, 0, 0, 0],
  ] as [number, number, number, number][],
};

export async function buildFallShot(ctx: SectionCtx): Promise<ChorusShot> {
  const group = new THREE.Group();
  // one raymarched room draws all three falls: the whole glass, its water and spill, and (ch3, once it lands) its pieces
  const scene = new FallScene({ ns: NSHARD, kp: KPLANES, nsd: NSD, scallops: SPLASH.scallops, nchip: CHIPS.count, place: PLACE_L.on });
  const rigs = new Map<number, ShatterRig>();
  const rigFor = (M: FallMotion) => {
    let r = rigs.get(M.variant);
    if (!r) {
      r = new ShatterRig(touchdown(M.variant));
      rigs.set(M.variant, r);
    }
    return r;
  };
  const dust = new Dust(ctx.cin.lensUniforms, 1600, new THREE.Vector3(7, 13, 7), new THREE.Color(1.0, 0.86, 0.66));
  dust.points.position.set(-1.0, 7.5, 0.6);
  dust.mat.uniforms.uAmt.value = 0.55;
  dust.mat.uniforms.uScale.value = 0.35;
  dust.mat.uniforms.uRise.value = 0.03;
  group.add(scene.mesh, dust.points);
  const state = { st: null as GlassState | null, cam: null as Cam | null };

  function camFor(s: ShotSpan, t: number, st: GlassState, portrait: boolean, aim?: THREE.Vector3): Cam {
    const { tTip, tFall } = times(s);
    const v = variantOf(s);
    const u = clamp01((t - (tTip - 0.15)) / (tFall + 0.5 - (tTip - 0.15)));
    const e = easeInOutCubic(u);
    const c = aim ?? st.centre;
    const P = portrait ? 1.3 : 1;
    if (v === 1) {
      // straight down from above: the glass falls away from us toward its own shadow on the floor
      const pos = new THREE.Vector3(lerp(1.6, 1.9, e), lerp(11.2, 8.6, e), lerp(1.3, 1.1, e));
      const tgt = new THREE.Vector3(lerp(c.x, 1.0, 0.25), c.y - 0.15, c.z + 0.3 * e);
      return { pos, tgt, fov: portrait ? 46 : 30, aperture: 0.03, roll: lerp(0.25, 0.5, e) };
    }
    if (v === 2) {
      // falling alongside it, orbiting as the floor rushes up
      const a = lerp(0.55, 2.0, e) + 0.1 * Math.sin(t * 0.9);
      const R = lerp(2.6, 3.4, e) * P;
      const pos = new THREE.Vector3(c.x + Math.cos(a) * R, c.y + lerp(0.7, 0.55, e), c.z + Math.sin(a) * R);
      pos.y = Math.max(pos.y, 0.45);
      const tgt = c.clone().add(new THREE.Vector3(0, lerp(portrait ? 0.05 : 0.22, -0.32, smooth(seg(u, 0.55, 1))), 0));
      return { pos, tgt, fov: portrait ? 52 : 36, aperture: 0.022, roll: 0.06 * Math.sin(t * 0.7) };
    }
    // ch1: a medium shot from beyond the edge; it falls past our eye line, the camera craning down less than it falls
    const pos = new THREE.Vector3(lerp(2.5, 2.95, e), 0.8 * c.y + 1.75, lerp(4.3, 4.0, e));
    if (portrait) pos.add(new THREE.Vector3(0.35, 0, 0.7));
    const tgt = c.clone().add(new THREE.Vector3(-0.1 * (1 - e), portrait ? 0.1 : -0.12, 0));
    return { pos, tgt, fov: portrait ? 44 : 34, aperture: 0.022, roll: lerp(-0.03, 0.04, e) };
  }

  /** the strips behind the subject as seen from a camera */
  const stripsBehind = (cam: THREE.Vector3, at: THREE.Vector3): [number, number] => {
    const az = Math.atan2(at.x - cam.x, at.z - cam.z);
    return [az + STRIP_SPREAD, az - STRIP_SPREAD];
  };

  const shot: ChorusShot = {
    group,
    update(ctx, sub: SubFrame, s: ShotSpan) {
      const cin = ctx.cin;
      const t = sub.t;
      const M = motionFor(s);
      const v = variantOf(s);
      const st = glassState(t, M);
      state.st = st;
      const aim = aimAt(M, t, st);
      const cam = camFor(s, t, st, cin.portrait, aim);
      state.cam = cam;
      // (a faint drift only: the kicks on the tip and the fall jumped the lens a frame; mv-01 2026-10-23)
      const pos = cam.pos.clone().add(shake(t, 0.006, 17));
      const focus = pos.distanceTo(aim);
      cin.shot(pos, cam.tgt, { fov: cam.fov, focus, aperture: cam.aperture, roll: cam.roll });
      // the backdrop pool sits on the far wall behind the glass as seen from this frame's camera
      const stF = glassState(sub.frameT, M);
      const aimF = aimAt(M, sub.frameT, stF);
      const camF = camFor(s, sub.frameT, stF, cin.portrait, aimF);
      const dz = aimF.z - camF.pos.z;
      const kz = Math.abs(dz) > 1e-3 ? (-9 - camF.pos.z) / dz : 0;
      const wall = camF.pos.clone().addScaledVector(aimF.clone().sub(camF.pos), kz);
      const back = new THREE.Vector4(lerp(wall.x, -1.0, 0.25), Math.max(1.5, lerp(wall.y, 5, 0.2)), BACK_W[v], BACK_I[v]);
      const place = PLACE_L.on && !cin.portrait && v < 2;
      scene.usePlace(place, place ? PLACE_L.fill[v] : undefined);
      scene.update(st, {
        back,
        edge: EDGE[v],
        seed: sub.k + Math.floor(sub.frameT * 30) * 0.37,
        lamp: LAMP[v],
        aim: AIM[v],
        strips: v === 2 ? stripsBehind(camF.pos, aimF) : STRIPS[v],
        cone: place ? [CONE[v][0], PLACE_L.outer[v]] : CONE[v],
        beam: BEAM[v],
        lampI: LAMP_I[v],
        floorRefl: 1,
      });
      // the glass breaks from the instant it lands (sub-frame by sub-frame, so the frame it lands in blurs across it)
      if (M.breaks && st.sigma >= 0) {
        const rig = rigFor(M);
        const tau = st.sigma;
        scene.pieces(rig.tex, rig.poses(tau, st), splashAt(rig.L, tau), rig.L.facing, SPLASH.stretch, SPLASH.phase, tau, chipsAt(rig.L, tau));
      }
      // the dust drifts on the fall's clock (it all but stops when time does)
      dust.update(st.clock);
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
      const { tTip, tComing, tSee2, tFall } = times(s);
      const M = motionFor(s);
      const land = M.breaks ? M.tLand : null;
      const st = glassState(t, M);
      frameMarks(c, W, H, 0.45 * seg(t, s.t0, s.t0 + 0.2));
      c.save();
      mono(c, 11, 400);
      c.fillStyle = HUD.dim;
      c.globalAlpha = seg(t, s.t0, s.t0 + 0.2);
      c.fillText(SHARED.slate, pad, pad + 6);
      c.restore();
      // ---- the predicted path: the glass's real future, drawn as an arc to the floor (gone once it lands: it came true)
      const aArc = seg(t, tComing - ARC_LEAD, tComing + 0.45) * (land !== null ? 1 - seg(t, land, land + ARC_FADE) : 1);
      const pts: { x: number; y: number }[] = [];
      const N = 40;
      const tEnd = land ?? tFall + 0.6;
      for (let i = 0; i <= N; i++) {
        const tf = lerp(Math.min(Math.max(t, tTip), tEnd), tEnd, i / N);
        const f = glassState(tf, M);
        const p = f.centre.clone();
        p.y = Math.max(0.02, p.y - (f.centre.y - f.low.y) * (i / N));
        const pp = cin.project(p);
        if (pp.visible) pts.push(pp);
      }
      const final = glassState(tEnd, M);
      const impact = new THREE.Vector3(final.low.x, 0.003, final.low.z);
      if (aArc > 0 && pts.length > 2) {
        const nShow = Math.max(2, Math.floor(pts.length * easeInOutCubic(aArc)));
        c.save();
        c.strokeStyle = HUD.bone;
        c.globalAlpha = 0.75;
        c.lineWidth = 1.4;
        c.setLineDash([7, 6]);
        c.lineDashOffset = -t * 30;
        c.beginPath();
        pts.slice(0, nShow).forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)));
        c.stroke();
        c.setLineDash([]);
        c.restore();
      }
      // the impact reticle on the floor (a projected circle), and its label (once the glass lands, it rings and goes)
      const aRet = seg(t, tComing + RETICLE_AFTER, tComing + 0.55) * (land !== null ? 1 - smooth(seg(t, land + 0.1, land + RING_OUT)) : 1);
      if (aRet > 0) {
        c.save();
        c.globalAlpha = aRet;
        c.strokeStyle = '#ECE6D8';
        c.lineWidth = 1.3;
        for (const [rr, a] of [
          [0.55, 1],
          [0.9, 0.5],
        ] as const) {
          c.globalAlpha = aRet * a;
          c.beginPath();
          for (let i = 0; i <= 48; i++) {
            const an = (i / 48) * Math.PI * 2;
            const p = cin.project(impact.clone().add(new THREE.Vector3(Math.cos(an) * rr * (1 + 0.04 * Math.sin(t * 6)), 0, Math.sin(an) * rr)));
            if (i === 0) c.moveTo(p.x, p.y);
            else c.lineTo(p.x, p.y);
          }
          c.stroke();
        }
        // as it lands, the reticle rings once: the call came true
        if (land !== null && t > land) {
          const k = seg(t, land, land + RING_OUT);
          c.globalAlpha = (1 - k) * 0.9;
          c.lineWidth = 1.6;
          c.beginPath();
          for (let i = 0; i <= 64; i++) {
            const an = (i / 64) * Math.PI * 2;
            const rr = lerp(0.55, 1.6, Math.sqrt(k));
            const p = cin.project(impact.clone().add(new THREE.Vector3(Math.cos(an) * rr, 0, Math.sin(an) * rr)));
            if (i === 0) c.moveTo(p.x, p.y);
            else c.lineTo(p.x, p.y);
          }
          c.stroke();
          c.lineWidth = 1.3;
        }
        const ip = cin.project(impact);
        // cross ticks
        c.globalAlpha = aRet;
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          c.beginPath();
          c.moveTo(ip.x + dx * 6, ip.y + dy * 6);
          c.lineTo(ip.x + dx * 16, ip.y + dy * 16);
          c.stroke();
        }
        // label
        const lx = portrait ? Math.min(W - pad - 250, ip.x + 40) : ip.x + 60;
        // (kept inside the frame's margin with its two sub-lines)
        let ly = Math.min(portrait ? ip.y + 70 : ip.y + 46, H - pad - 56);
        if (portrait && IMPACT_LABEL_P.on) {
          // (clear of the read-along: IMPACT_LABEL_P; the block's foot is 52 px under ly)
          const below = smooth(seg(ip.y, H * IMPACT_LABEL_P.band - 20, H * IMPACT_LABEL_P.band - 20 + IMPACT_LABEL_P.ease));
          ly = lerp(Math.min(ly, H * IMPACT_LABEL_P.foot - 52), ly, below);
        }
        c.beginPath();
        c.moveTo(ip.x + 10, ip.y + 8);
        c.lineTo(lx - 8, ly - 4);
        c.stroke();
        mono(c, 14, 500);
        const l1 = FALL.impact.label;
        const tw = c.measureText(l1).width;
        c.fillStyle = HUD.bone;
        c.fillRect(lx, ly - 13, tw + 16, 21);
        c.fillStyle = '#05070B';
        c.fillText(l1, lx + 8, ly + 3);
        mono(c, 13, 500);
        c.fillStyle = HUD.bone;
        const subOut = portrait && IMPACT_SUB_OUT_P.on ? 1 - smooth(seg(t, s.t1 - IMPACT_SUB_OUT_P.end - IMPACT_SUB_OUT_P.fade, s.t1 - IMPACT_SUB_OUT_P.end)) : 1;
        c.globalAlpha = aRet * seg(t, tSee2 - 0.1, tSee2 + 0.15) * subOut;
        c.fillText(FALL.impact.time, lx + 2, ly + 30);
        mono(c, 10, 400);
        c.fillStyle = HUD.dim;
        c.fillText(FALL.impact.sub, lx + 2, ly + 48);
        c.restore();
      }
      // ---- the altimeter: how far above the floor its lowest point is
      const hcm = Math.max(0, st.low.y * 10);
      const aAlt = seg(t, tTip, tTip + 0.2);
      if (aAlt > 0) {
        c.save();
        c.globalAlpha = aAlt;
        const x0 = pad;
        const y0 = portrait ? H * 0.2 : H - pad - 70;
        mono(c, 11, 400);
        c.fillStyle = HUD.dim;
        c.fillText(FALL.altimeter.label, x0, y0);
        mono(c, 30, 500);
        c.fillStyle = HUD.bone;
        const val = hcm >= 10 ? hcm.toFixed(0) : hcm.toFixed(1);
        c.fillText(FALL.altimeter.value(val), x0, y0 + 36);
        if (t > tFall - 0.05 && land === null) {
          mono(c, 11, 500);
          c.fillStyle = HUD.blue;
          c.fillText(FALL.altimeter.inch, x0, y0 + 58);
        }
        // the falling bar
        c.strokeStyle = HUD.faint;
        c.beginPath();
        c.moveTo(x0 + 206, y0 - 8);
        c.lineTo(x0 + 206, y0 + 52);
        c.stroke();
        c.fillStyle = HUD.bone;
        c.fillRect(x0 + 202, y0 - 8 + 60 * (1 - Math.min(1, hcm / 75)), 9, 2);
        c.restore();
      }
      // ---- the verdict lands with the word
      verdict(cin, portrait ? W / 2 : W - pad, portrait ? H * 0.12 : H * 0.78, 'easy', t, tFall - CHIP_LEAD, { align: portrait ? 'center' : 'right', label: SHARED.chip.easy, sub: FALL.chip, scale: portrait ? 0.9 : 1 });
    },

    lyrics(ctx, t, s): LyricLook {
      const portrait = ctx.cin.portrait;
      const v = variantOf(s);
      if (portrait) return { place: v === 1 ? 0.84 : 0.85, width: 0.86 };
      if (v === 1) return { place: 0.88 };
      return { place: 'high' };
    },
  };
  return shot;
}

export const _unused = smooth;
