import * as THREE from 'three';
import type { SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { ChorusShot, ShotSpan } from '../shots.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { HUD, frameMarks, mono } from '../../../hud.ts';
import { verdict } from '../../../kit/verdict.ts';
import { Dust } from '../../../dust.ts';
import { clamp01, easeInOutCubic, hit, lerp, path, seg, shake, smooth } from '../../../kit/anim.ts';
import { FallScene, GLASS, TABLE_Y, glassState, type GlassState, type Landing } from './ch-fall-glass.ts';
import { CHIPS, KPLANES, NSD, NSHARD, SPLASH, ShatterRig, chipsAt, splashAt, touchdown } from './ch-fall-shatter.ts';
import { wordT } from './ch-planet-rig.ts';
import { FALL, SHARED } from '../copy.ts';

/**
 * CHORUS · THE FALL: "Don't have to see it coming to see the fall."
 *
 * A cut-crystal tumbler of water at the very edge of a dark table, one lamp.
 * On "Don't" it tips. It falls in speed-ramped slow motion, water curling out
 * of it in a glittering tongue and droplets; the HUD draws its arc to the
 * floor: IMPACT: CERTAIN · TIME: —. On "fall" it hangs an inch above its own
 * reflection, the chip lands EASY CALL, and we cut before it lands. You didn't
 * need to see it. The third time (ch3) it does land, on "fall", and shatters in
 * the same slow motion: the pieces and the splash are ch-fall-shatter.ts (the
 * user's note of 2026-10-29: "The glass should shatter in the end as it falls").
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
/** which chorus's glass breaks (ch1, ch2, ch3): only the last; the first two cut away an inch from the floor */
const SHATTERS = [false, false, true];
/** it lands this long after "fall" starts (the word's attack), still coming down at this end slope (0.6 ≈ 1.7 units/s: the slow motion) */
const IMPACT_AFTER_FALL = 0.03;
const IMPACT_SLOPE = 0.6;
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
/** the landing, for the chorus whose glass breaks */
function landFor(s: ShotSpan): Landing | undefined {
  if (!SHATTERS[variantOf(s)]) return undefined;
  return { at: times(s).tFall + IMPACT_AFTER_FALL, slope: IMPACT_SLOPE };
}
/** what the camera aims at: the glass's centre; once it has landed, that point eases to a stop just above the floor */
function aimAt(s: ShotSpan, t: number, st: GlassState, land?: Landing) {
  if (!land || t <= land.at) return st.centre;
  const { tTip, tFall } = times(s);
  const v = variantOf(s);
  const a = glassState(land.at - 0.004, tTip, tFall, v, land).centre;
  const b = glassState(land.at, tTip, tFall, v, land).centre;
  const vel = b.clone().sub(a).divideScalar(0.004);
  const T = Math.max(0.05, (b.y - CAM_AIM_FLOOR) / Math.max(0.01, -vel.y));
  return b.addScaledVector(vel, T * (1 - Math.exp(-(t - land.at) / T)));
}
/** the one lamp: placed per angle so its pool sits behind the glass (backlit crystal reads clear) */
const LAMP = [new THREE.Vector3(-3.4, 15.5, -2.6), new THREE.Vector3(-1.2, 16.5, -5.2), new THREE.Vector3(-3.0, 15.5, -2.0)];
/** azimuths (atan2(x, z)) of the hidden strips behind the glass, as seen from each camera */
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

export async function buildFallShot(ctx: SectionCtx): Promise<ChorusShot> {
  const group = new THREE.Group();
  const scene = new FallScene();
  // the same room built to break the glass (the chorus whose glass breaks draws its whole shot with it: the whole glass
  // until the instant it lands, then the pieces; the spill's puddle and the splash on the floor)
  const sceneX = new FallScene({ shatter: { ns: NSHARD, kp: KPLANES, nsd: NSD, scallops: SPLASH.scallops, nchip: CHIPS.count } });
  sceneX.mesh.visible = false;
  const rigs = new Map<string, ShatterRig>();
  const rigFor = (s: ShotSpan, land: Landing) => {
    const key = `${s.id}:${land.at.toFixed(4)}`;
    let r = rigs.get(key);
    if (!r) {
      const { tTip, tFall } = times(s);
      r = new ShatterRig(touchdown(tTip, tFall, variantOf(s), land));
      rigs.set(key, r);
    }
    return r;
  };
  const dust = new Dust(ctx.cin.lensUniforms, 1600, new THREE.Vector3(7, 13, 7), new THREE.Color(1.0, 0.86, 0.66));
  dust.points.position.set(-1.0, 7.5, 0.6);
  dust.mat.uniforms.uAmt.value = 0.55;
  dust.mat.uniforms.uScale.value = 0.35;
  dust.mat.uniforms.uRise.value = 0.03;
  group.add(scene.mesh, sceneX.mesh, dust.points);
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

  const shot: ChorusShot = {
    group,
    update(ctx, sub: SubFrame, s: ShotSpan) {
      const cin = ctx.cin;
      const t = sub.t;
      const { tTip, tFall } = times(s);
      const v = variantOf(s);
      const land = landFor(s);
      const st = glassState(t, tTip, tFall, v, land);
      state.st = st;
      const aim = aimAt(s, t, st, land);
      const cam = camFor(s, t, st, cin.portrait, aim);
      state.cam = cam;
      // (a faint drift only: the kicks on the tip and the fall jumped the lens a frame; mv-01 2026-10-23)
      const pos = cam.pos.clone().add(shake(t, 0.006, 17));
      const focus = pos.distanceTo(aim);
      cin.shot(pos, cam.tgt, { fov: cam.fov, focus, aperture: cam.aperture, roll: cam.roll });
      // the backdrop pool sits on the far wall behind the glass as seen from this frame's camera
      const stF = glassState(sub.frameT, tTip, tFall, v, land);
      const aimF = aimAt(s, sub.frameT, stF, land);
      const camF = camFor(s, sub.frameT, stF, cin.portrait, aimF);
      const dz = aimF.z - camF.pos.z;
      const kz = Math.abs(dz) > 1e-3 ? (-9 - camF.pos.z) / dz : 0;
      const wall = camF.pos.clone().addScaledVector(aimF.clone().sub(camF.pos), kz);
      const back = new THREE.Vector4(lerp(wall.x, -1.0, 0.25), Math.max(1.5, lerp(wall.y, 5, 0.2)), BACK_W[v], BACK_I[v]);
      // the glass breaks from the instant it lands (sub-frame by sub-frame, so the frame it lands in blurs across it)
      scene.mesh.visible = !land;
      sceneX.mesh.visible = !!land;
      if (land) {
        const rig = rigFor(s, land);
        const tau = t - land.at;
        sceneX.pieces(rig.tex, rig.poses(tau, st), splashAt(rig.L, tau), rig.L.facing, SPLASH.stretch, SPLASH.phase, tau, tau >= 0 ? chipsAt(rig.L, tau) : []);
      }
      (land ? sceneX : scene).update(st, {
        back,
        edge: EDGE[v],
        t,
        seed: sub.k + Math.floor(sub.frameT * 30) * 0.37,
        lamp: LAMP[v],
        aim: AIM[v],
        strips: STRIPS[v],
        cone: CONE[v],
        beam: BEAM[v],
        lampI: LAMP_I[v],
        floorRefl: 1,
      });
      dust.update(t);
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
      const v = variantOf(s);
      const land = landFor(s);
      const st = glassState(t, tTip, tFall, v, land);
      frameMarks(c, W, H, 0.45 * seg(t, s.t0, s.t0 + 0.2));
      c.save();
      mono(c, 11, 400);
      c.fillStyle = HUD.dim;
      c.globalAlpha = seg(t, s.t0, s.t0 + 0.2);
      c.fillText(SHARED.slate, pad, pad + 6);
      c.restore();
      // ---- the predicted path: the glass's real future, drawn as an arc to the floor (gone once it lands: it came true)
      const aArc = seg(t, tComing - ARC_LEAD, tComing + 0.45) * (land ? 1 - seg(t, land.at, land.at + ARC_FADE) : 1);
      const pts: { x: number; y: number }[] = [];
      const N = 40;
      const tEnd = land ? land.at : tFall + 0.6;
      for (let i = 0; i <= N; i++) {
        const tf = lerp(Math.min(Math.max(t, tTip), tEnd), tEnd, i / N);
        const f = glassState(tf, tTip, tFall, v, land);
        const p = f.centre.clone();
        p.y = Math.max(0.02, p.y - (f.centre.y - f.low.y) * (i / N));
        const pp = cin.project(p);
        if (pp.visible) pts.push(pp);
      }
      const final = glassState(tEnd, tTip, tFall, v, land);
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
      const aRet = seg(t, tComing + RETICLE_AFTER, tComing + 0.55) * (land ? 1 - smooth(seg(t, land.at + 0.1, land.at + RING_OUT)) : 1);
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
        if (land && t > land.at) {
          const k = seg(t, land.at, land.at + RING_OUT);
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
        const ly = Math.min(portrait ? ip.y + 70 : ip.y + 46, H - pad - 56);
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
        c.globalAlpha = aRet * seg(t, tSee2 - 0.1, tSee2 + 0.15);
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
        if (t > tFall - 0.05 && !land) {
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
      void GLASS;
      void TABLE_Y;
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
