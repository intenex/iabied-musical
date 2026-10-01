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
 * two whispered "Normality always ends" (an easy call, like the melt); on
 * "(It always ends)" the last sliver slides off and the town sits bare in its
 * puddle with every light still ON: what comes next isn't written yet.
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

/** the melt: slow through the first whisper, faster through the second, gone on the last "ends" */
function meltAt(t: number) {
  const a = 0.18 * smooth(seg(t, T.t0, T.w2));
  const b = 0.45 * easeInOutCubic(seg(t, T.w2 - 0.6, T.ends2 + 0.3));
  const c = 0.37 * smooth(seg(t, T.ends2, T.ends3 - 0.1));
  return clamp01(a + b + c);
}

function drops(t: number, m: number) {
  const out: THREE.Vector4[] = [];
  if (m < 0.04 || m > 0.985) return out;
  const top = lerp(1.0, -0.66, m) * S;
  const hx = (1 - 0.3 * m) * S;
  for (let i = 0; i < 22; i++) {
    const h = (k: number) => {
      const x = Math.sin((i + 1) * 12.9898 + k * 78.233) * 43758.5453;
      return x - Math.floor(x);
    };
    const per = 1.1 + 1.3 * h(1);
    const ph = (t / per + h(2)) % 1;
    const face = Math.floor(h(3) * 4);
    const along = (h(4) - 0.5) * 1.6 * hx;
    const run = ph < 0.8;
    // runs down a face, then drops off the bottom edge into the puddle
    const y = run ? lerp(top - 0.1, FLOOR + 0.25, Math.pow(ph / 0.8, 1.6)) : lerp(FLOOR + 0.25, FLOOR - 0.2, (ph - 0.8) / 0.2);
    const off = hx + 0.06 + (run ? 0 : (ph - 0.8) * 1.5);
    const r = 0.05 + 0.06 * h(5);
    const p = face === 0 ? V3(off, y, along) : face === 1 ? V3(-off, y, along) : face === 2 ? V3(along, y, off) : V3(along, y, -off);
    out.push(new THREE.Vector4(p.x + POS.x, p.y + POS.y, p.z + POS.z, r));
  }
  return out;
}

const unitToWorld = (x: number, y: number, z: number) => V3(x * S, y * S, z * S).add(POS);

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
    // the last sliver slides off on "ends"
    const sl = seg(t, T.ends3 - 0.05, T.ends3 + 0.32);
    const slOn = m > 0.82 ? (1 - smooth(seg(t, T.ends3 + 0.2, T.end))) : 0;
    const flick = t > T.always2 - 0.2 && t < T.ends2 + 0.5 ? (Math.sin(t * 61) > 0.2 ? 1 : 0) * (Math.sin(t * 23 + 1) > -0.3 ? 1 : 0) : 0;
    W.ice.update({
      t,
      pos: POS,
      quat: new THREE.Quaternion(),
      size: S,
      melt: Math.min(m, 0.995),
      ice: m < 0.99,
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
      sliver: new THREE.Vector4(0, -S * 0.9 * sl * sl, S * 2.2 * easeInOutCubic(sl), slOn),
    });
    // ---- camera: a slow orbit that closes in and comes down to the town's eye level
    const u = seg(t, T.t0, T.end);
    const e = easeInOutCubic(u);
    const yaw = lerp(0.35, -0.4, e) + 0.12 * smooth(seg(t, T.back, T.end));
    const R = lerp(P ? 25 : 23, P ? 15 : 12.5, e) - 1.5 * smooth(seg(t, T.ends3 - 0.3, T.end));
    const ht = lerp(3.4, -0.6, smooth(seg(t, T.w2 - 0.5, T.end)));
    const cam = V3(Math.sin(yaw) * R, ht, Math.cos(yaw) * R).add(POS);
    const tgt = V3(0, lerp(-0.4, -1.4, e), 0).add(POS);
    cam.add(shake(t, 0.02 + 0.05 * hit(t, T.ends3, 0.3), 41));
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
    // the lights hold
    const la = seg(t, T.ends3 + 0.05, T.ends3 + 0.25);
    if (la > 0) {
      c.globalAlpha = a * la;
      mono(c, 12, 500);
      c.fillStyle = HUD.bone;
      c.fillText(BREAK.lightsOn, mx, y + 36);
    }
    c.restore();
    // a quiet survey of ordinary life, between the whispers
    const sa = seg(t, T.ends1 + 0.4, T.ends1 + 0.8) * (1 - seg(t, T.w2 - 0.3, T.w2 + 0.1));
    if (sa > 0) {
      const tags: [THREE.Vector3, string][] = [
        [unitToWorld(-0.45, -0.42, 0.45), BREAK.tags.school],
        [unitToWorld(0.44, -0.34, -0.46), BREAK.tags.wheel],
        [unitToWorld(0.15, -0.55, 0.13), BREAK.tags.light],
      ];
      tags.forEach(([p, lab], k) => {
        const s = cin.project(p);
        const ka = sa * seg(t, T.ends1 + 0.4 + k * 0.25, T.ends1 + 0.65 + k * 0.25);
        if (ka <= 0 || !s.visible) return;
        const lx = Math.max(240, Math.min(cin.W - 240, s.x + (k === 1 ? 120 : -150)));
        const ly = s.y - 90 - k * 10;
        c.save();
        c.globalAlpha = ka;
        c.strokeStyle = HUD.faint;
        c.lineWidth = 1.1;
        c.beginPath();
        c.arc(s.x, s.y, 8, 0, Math.PI * 2);
        c.moveTo(s.x + (lx > s.x ? 6 : -6), s.y - 6);
        c.lineTo(lx, ly);
        c.lineTo(lx + (lx > s.x ? 30 : -30), ly);
        c.stroke();
        mono(c, 12, 500);
        c.fillStyle = HUD.bone;
        c.textAlign = lx > s.x ? 'left' : 'right';
        c.fillText(lab, lx + (lx > s.x ? 36 : -36), ly + 4);
        c.restore();
      });
      c.save();
      c.globalAlpha = sa;
      mono(c, 11, 400);
      c.fillStyle = HUD.faint;
      c.fillText(BREAK.survey, mx, (P ? 140 : 80) + 36);
      c.restore();
    }
    // the calls: that it ends is easy; what comes next is not
    const vx = P ? cin.W / 2 : cin.W - 74;
    const al = P ? 'center' : 'right';
    verdict(cin, vx, P ? cin.H * 0.2 : 120, 'easy', t, T.ends1 + ENDS_CHIP_AFTER, { label: SHARED.chip.easy, sub: BREAK.endsChip, align: al, scale: P ? 1.25 : 1.15, out: T.w2 - 0.3 });
    verdict(cin, vx, P ? cin.H * 0.2 : 120, 'hard', t, T.always3, { label: SHARED.chip.hard, sub: BREAK.nextChip, align: al, scale: P ? 1.25 : 1.15 });
  },

  lyrics(ctx, t): LyricLook {
    // the last whisper rises to the top of frame, clear of the final chorus pickup arriving low
    if (T && t >= T.back - 0.45) return { theme: 'red', font: 'mono', place: ctx.cin.portrait ? 0.3 : 'high', scale: 1.05 };
    return { theme: 'red', font: 'mono', place: ctx.cin.portrait ? 0.84 : 0.88, scale: 1.05 };
  },
};
export default section;
