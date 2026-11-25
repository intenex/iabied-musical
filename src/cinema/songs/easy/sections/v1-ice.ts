import * as THREE from 'three';
import type { SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { IceScene, cubeDepthBelow, splashDrops, riseBubbles, NBUB, GLASS } from '../../../heroes/ice.ts';
import { seg, smooth, easeInOutCubic, easeOutExpo, lerp, shake, hit, clamp01, path } from '../../../kit/anim.ts';
import type { V1Times } from './v1-time.ts';
import { SHARED, V1 } from '../copy.ts';

/**
 * PLATE I: the ice cube in a tumbler of steaming water. Two shots share the
 * raymarched scene:
 *   A  the drop (extreme slow motion): open on the frosted white face (the
 *      intro's white flap match-cuts here), pull back as it tumbles down
 *      through the steam, impact on "wa-", crown and droplets, the plunge,
 *      and the camera dips under the waterline.
 *   D  the time-lapse: from under the water up through the surface to a
 *      three-quarter view; the cube shrinks, rounds and vanishes while the
 *      thermal view shows its cold plume mixing into one even glow.
 *
 * Words and the temperatures: copy.ts (V1). Edit map: ../EDIT.md.
 */

const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export const ICE_S = 1.3;
const AXIS = V3(0.55, 0.35, 0.76).normalize();
const AXIS2 = V3(-0.3, 0.9, 0.2).normalize();
const Q0 = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.42, 0.7, 0.18));
const IMP_XZ = new THREE.Vector2(-0.15, 0.1);
const FALL_V = 2.3; // cm per second of screen time (extreme slow motion)
const Y_EQ = -0.88; // floating: a sliver above the surface
/** shot A: the aim follows the falling cube down to a floor (it keeps the surface in frame); it eases onto the
 * floor over about this height instead of stopping dead the frame it reaches it (mv-01, 2026-10-23) */
const AIM_FLOOR_SOFT = 0.35;
/** shot A's pull-back from the frosted corner out over the glass's rim to eye level outside it. It leaves fast and
 * lands slow (the move's fraction is raised to `lead` before its ease), and its drop toward eye level waits for the
 * first `lag` of the move, so the lens rises a little as it clears the rim and comes down to the rim's level about
 * 6 units outside the glass: the near rim drifts up through the frame at a distance with the rest of the move
 * instead of whipping past the lens edge-on as a dark band (16.8-16.9, it was 1.6 units away, ~1000 px a frame) */
const PULL = { lead: 0.6, lag: 0.41 };
/** shot D's melt starts this long after its downbeat and is done this long after "warm" */
const MELT_FROM = 0.2;
const MELT_DONE_AFTER_WARM = 0.05;

/** portrait: widen the lens so the horizontal coverage holds */
export const pf = (portrait: boolean, fov: number, k = 1.5) => (portrait ? (2 * Math.atan(Math.tan((fov * Math.PI) / 360) * k) * 180) / Math.PI : fov);

function spin(t: number, T: V1Times) {
  // slow tumble while falling; the water grabs it and damps the spin
  const w = 0.75;
  const tau = 0.45;
  const a = t < T.water ? w * (t - T.water) : w * tau * (1 - Math.exp(-(t - T.water) / tau));
  const b = t < T.water ? 0 : 0.35 * (1 - Math.exp(-(t - T.water) / 0.8));
  return Q0.clone().premultiply(new THREE.Quaternion().setFromAxisAngle(AXIS, a)).premultiply(new THREE.Quaternion().setFromAxisAngle(AXIS2, b));
}

export interface CubeState {
  pos: THREE.Vector3;
  quat: THREE.Quaternion;
  melt: number;
}

/** the cube: fall, impact, plunge and bob (a damped spring toward floating), then the melt */
export function cube(t: number, T: V1Times): CubeState {
  const q = spin(t, T);
  let y: number;
  if (t < T.water) {
    y = cubeDepthBelow(q, ICE_S) + FALL_V * (T.water - t);
  } else {
    const qi = spin(T.water, T);
    const y0 = cubeDepthBelow(qi, ICE_S);
    const v0 = -FALL_V * 0.8;
    const om = 3.6;
    const z = 0.32;
    const od = om * Math.sqrt(1 - z * z);
    const A = y0 - Y_EQ;
    const B = (v0 + z * om * A) / od;
    const tau = t - T.water;
    y = Y_EQ + Math.exp(-z * om * tau) * (A * Math.cos(od * tau) + B * Math.sin(od * tau));
  }
  // the time-lapse melt (shot D): done by "warm"
  const melt = smooth(seg(t, T.db[3] + MELT_FROM, T.warm + MELT_DONE_AFTER_WARM));
  const drift = V3(Math.sin(t * 0.7) * 0.05, 0, Math.cos(t * 0.5) * 0.05);
  const pos = V3(IMP_XZ.x, y, IMP_XZ.y).add(t > T.water ? drift.multiplyScalar(seg(t, T.water, T.water + 1)) : V3(0, 0, 0));
  return { pos, quat: q, melt };
}

/** D: a side view at the waterline (the plume is seen sinking through the wall), pulling back to a 3/4 */
export function camD(t: number, P: boolean, T: V1Times) {
  const u = seg(t, T.db[3], T.db[4]);
  const e = easeInOutCubic(seg(t, T.db[3], T.db[3] + 1.35));
  const near = P ? V3(1.4, 1.6, 15.5) : V3(1.8, 1.2, 10.5);
  const wide = P ? V3(4.2, 5.2, 27) : V3(5.5, 4.6, 21.5);
  const cam = near.clone().lerp(wide, e).add(V3(Math.sin(u * 1.4) * 0.6, 0, 0));
  const tgt = V3(IMP_XZ.x, lerp(-1.6, P ? -2.4 : -2.6, e), IMP_XZ.y);
  // landscape: the glass sits left of centre so the instruments have the right of frame
  if (!P) {
    const side = new THREE.Vector3().subVectors(tgt, cam).cross(V3(0, 1, 0)).normalize();
    tgt.addScaledVector(side, lerp(1.6, 4.4, e));
  } else tgt.y += lerp(0.6, 3.6, e);
  const fov = pf(P, lerp(34, 30, e), 1.3);
  return { cam, tgt, fov, e };
}

/**
 * 9:16, shot D: the THERMAL VIEW card stops at this share of the frame's height, and the read-along sits under it at
 * `WARM_LYRIC_P` (v1.ts). The card is the glass's own screen box and ran down to 0.97, so "I can tell you it gets warm"
 * lay across its magenta and yellow (critic3 #8, critic4 #5). Below the card's foot the glass's base shows as the naked
 * eye sees it. `&warmp=0` on the studio URL shows it as before (1 = no stop)
 */
export const THERM_FOOT_P = typeof location !== 'undefined' && new URLSearchParams(location.search).get('warmp') === '0' ? 1 : 0.885;
/** the THERMAL VIEW frame: the glass's screen box (design units), from the current camera */
export function thermRectDesign(cin: SectionCtx['cin']) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const x of [-GLASS.ro, GLASS.ro])
    for (const z of [-GLASS.ro, GLASS.ro])
      for (const y of [GLASS.yFoot, GLASS.yRim + 0.2]) {
        const p = cin.project(V3(x, y, z));
        x0 = Math.min(x0, p.x);
        x1 = Math.max(x1, p.x);
        y0 = Math.min(y0, p.y);
        y1 = Math.max(y1, p.y);
      }
  const pad = 26;
  const foot = cin.portrait ? cin.H * THERM_FOOT_P : cin.H;
  return { x0: Math.max(64, x0 - pad), y0: Math.max(64, y0 - pad), x1: Math.min(cin.W - 64, x1 + pad), y1: Math.min(cin.H - 64, y1 + pad, foot) };
}
/** thermal camera on, and the scan bar's position as a fraction of the frame width */
export function thermState(t: number, T: V1Times) {
  const on = smooth(seg(t, T.db[3] + 0.2, T.db[3] + 0.35));
  const wipe = easeInOutCubic(seg(t, T.db[3] + 0.25, T.db[3] + 0.85));
  const split = wipe * (0.6 + 0.07 * Math.sin((t - T.db[3]) * 1.6));
  return { on, split };
}

export function poseIce(ctx: SectionCtx, sub: SubFrame, ice: IceScene, T: V1Times, shot: 'A' | 'D') {
  const t = sub.t;
  const cin = ctx.cin;
  const P = cin.portrait;
  const c = cube(t, T);
  const impPos = V3(IMP_XZ.x, 0, IMP_XZ.y);
  const drops = splashDrops(t, T.water, impPos);
  let bubbles = riseBubbles(t, T.water + 0.05, c.pos, ICE_S * (1 - 0.8 * c.melt), NBUB);
  if (shot === 'D') {
    // melting releases fine bubble streams (time-lapse: they zip upward)
    bubbles = [];
    for (let i = 0; i < NBUB; i++) {
      const h = (k: number) => {
        const x = Math.sin((i + 1) * 12.9898 + k * 78.233) * 43758.5453;
        return x - Math.floor(x);
      };
      const per = 0.5 + 0.6 * h(1);
      const ph = (t / per + h(2)) % 1;
      const s = ICE_S * (1 - 0.8 * c.melt);
      const a = h(3) * Math.PI * 2;
      const y = c.pos.y - s * 0.6 + ph * (-(c.pos.y - s * 0.6) - 0.05);
      if (c.melt > 0.97) continue;
      bubbles.push(new THREE.Vector4(c.pos.x + Math.cos(a) * s * 0.7, y, c.pos.z + Math.sin(a) * s * 0.7, 0.025 + 0.03 * h(4)));
    }
  }
  const melt = shot === 'D' ? c.melt : 0;
  // frost: the fresh cube is frosted; hot water strips it within a second
  const frost = shot === 'A' ? lerp(0.95, 0.22, smooth(seg(t, T.t0, T.water - 0.3))) * (1 - seg(t, T.water, T.water + 0.5)) : 0.0;
  const thermal = shot === 'D' ? smooth(seg(t, T.db[3] + 0.3, T.db[3] + 0.9)) : 0;
  const thermalMix = shot === 'D' ? smooth(seg(t, T.gets - 0.2, T.warm + 0.2)) : 0;
  ice.update({
    t,
    pos: c.pos,
    quat: c.quat,
    size: ICE_S,
    melt,
    ice: melt < 0.985,
    frost,
    core: shot === 'A' ? 1 : lerp(1, 0.3, melt),
    innerGlow: 0,
    glass: true,
    water: true,
    table: true,
    impT: T.water,
    impXZ: IMP_XZ,
    impAmp: shot === 'A' ? 1 : 0,
    steam: shot === 'A' ? 1 : lerp(0.55, 0.25, smooth(seg(t, T.db[3], T.warm))),
    thermal,
    thermalMix,
    drops: shot === 'A' ? drops : [],
    bubbles,
    caustic: 1,
    env: 1,
    backCol: shot === 'A' ? new THREE.Color(0.9, 1.15, 1.8) : new THREE.Color(0.4, 0.5, 0.75),
    // D: a soft backdrop card behind the glass, so the glass reads dark-edged and the water refracts it
    cardDir: shot === 'D' ? V3(IMP_XZ.x, -3.2, IMP_XZ.y).sub(camD(t, P, T).cam).normalize().add(V3(0, 0.06, 0)) : V3(0, 0, -1),
    cardCol: shot === 'D' ? new THREE.Color(0.17, 0.18, 0.22).multiplyScalar(P ? 0.5 : 1) : new THREE.Color(0, 0, 0),
  });

  // ---- camera
  let cam: THREE.Vector3;
  let tgt: THREE.Vector3;
  let fov = 28;
  let aperture = 0.05;
  let focus: number | undefined;
  let roll = 0;
  if (shot === 'A') {
    // start on a frosted corner (white), pull back as it falls; track it down
    const x = seg(t, T.t0, T.water - 0.15);
    const u = easeInOutCubic(Math.pow(x, PULL.lead));
    const uy = easeInOutCubic(Math.pow(seg(x, PULL.lag, 1), PULL.lead));
    const dir = V3(lerp(0.5, 0.12, u), lerp(0.42, -0.04, uy), lerp(0.76, 1, u)).normalize();
    const dist = lerp(1.95, P ? 14.5 : 10.6, u);
    // keep the cube and the surface both in frame: aim between them as it falls
    const floorY = P ? 0.6 : 0.9;
    const fallY = c.pos.y * 0.5 + 0.35;
    const frameT = V3(-0.1, 0.5 * (floorY + fallY + Math.hypot(fallY - floorY, AIM_FLOOR_SOFT)), 0);
    const look = c.pos.clone().lerp(frameT, easeInOutCubic(seg(t, T.t0 + 0.15, T.t0 + 0.9)));
    cam = look.clone().addScaledVector(dir, dist);
    tgt = look.clone();
    // impact: kick, then dip under the waterline following the plunge
    const dip = easeInOutCubic(seg(t, T.water + 0.32, T.db[1] - 0.06));
    cam.y += lerp(0, -2.5, dip);
    tgt.y += lerp(0, -2.0, dip);
    const push = Math.pow(seg(t, T.db[1] - 0.32, T.db[1]), 2.2);
    cam.lerp(c.pos.clone().add(V3(0.35, 0.1, 4.1)), push * 0.55);
    tgt.lerp(c.pos, push * 0.7);
    fov = pf(P, lerp(32, 27, u) - 6 * push, 1.35);
    focus = cam.distanceTo(c.pos) - ICE_S * lerp(0.9, 0.5, u);
    aperture = lerp(0.012, 0.05, u);
    roll = lerp(-0.08, 0.02, u);
    cam.add(shake(t, 0.004, 11));
  } else {
    const d = camD(t, P, T);
    cam = d.cam;
    tgt = d.tgt;
    fov = d.fov;
    focus = cam.distanceTo(V3(IMP_XZ.x, -2.4, IMP_XZ.y));
    aperture = lerp(0.03, 0.08, d.e);
    roll = lerp(0.04, 0, d.e);
    cam.add(shake(t, 0.004, 13));
  }
  cin.shot(cam, tgt, { fov, focus, aperture, roll });
  if (shot === 'D') {
    // the real water stays clear; the thermal picture is a camera overlay in its frame
    const R = thermRectDesign(cin);
    const st = thermState(t, T);
    ice.update({
      thermal: 0,
      thermCam: st.on,
      thermRect: new THREE.Vector4(R.x0 / cin.W, 1 - R.y1 / cin.H, R.x1 / cin.W, 1 - R.y0 / cin.H),
      thermSplit: (R.x0 + (R.x1 - R.x0) * st.split) / cin.W,
    });
  } else ice.update({ thermCam: 0 });
  return { cube: c, cam, tgt };
}

export { clamp01 };

/* ---------------------------------------------------------------- HUD: the drop and the time-lapse */
import { HUD, mono } from '../../../hud.ts';
import { LABEL_SMALL } from './label-ink.ts';
import { verdict } from '../../../kit/verdict.ts';

/** shot A: the two temperatures that will meet, tracked on the cube and the water */
export function hudDrop(ctx: SectionCtx, t: number, T: V1Times) {
  const cin = ctx.cin;
  const c = cin.hud;
  const P = cin.portrait;
  const cb = cube(t, T);
  const a = seg(t, T.ice, T.ice + 0.25) * (1 - seg(t, T.water - 0.1, T.water + 0.1));
  const aw = seg(t, T.cube + 0.1, T.cube + 0.35) * (1 - seg(t, T.water + 0.1, T.water + 0.3));
  const DT = V1.dropTags;
  // [point, label, value, alpha, side, cold (the ice tag: blue, below its point)]
  const tags: [THREE.Vector3, string, string, number, number, boolean][] = [
    [cb.pos.clone().add(V3(1.0, -0.2, 0.6)), DT.ice, DT.iceValue, a, 1, true],
    [V3(-2.3, 0.05, 1.5), DT.water, DT.waterValue, aw, -1, false],
  ];
  for (const [p, lab, val, al, side, cold] of tags) {
    if (al <= 0.01) continue;
    const s = cin.project(p);
    const lx = Math.max(64 + 170, Math.min(cin.W - 64 - 170, s.x + side * (P ? 90 : 160)));
    const ly = cold ? s.y + 30 : s.y - (P ? 70 : 60);
    c.save();
    c.globalAlpha = al;
    c.strokeStyle = cold ? HUD.blue : HUD.bone;
    c.lineWidth = 1.2;
    c.beginPath();
    c.arc(s.x, s.y, 9, 0, Math.PI * 2);
    c.moveTo(s.x + side * 7, s.y - 7);
    c.lineTo(lx, ly);
    c.lineTo(lx + side * 26, ly);
    c.stroke();
    mono(c, 14, 500);
    const tw = c.measureText(lab).width;
    const bx = side > 0 ? lx + 30 : lx - 30 - tw - 16;
    c.fillStyle = cold ? HUD.blue : HUD.bone;
    c.fillRect(bx, ly - 13, tw + 16, 21);
    c.fillStyle = '#05070b';
    c.fillText(lab, bx + 8, ly + 3);
    mono(c, 11, 400);
    c.fillStyle = HUD.dim;
    c.fillText(val, bx, ly + 24);
    c.restore();
  }
}

/** temperatures over the time-lapse: the ice holds at 0 °C while it melts (latent heat), then its water joins the rest */
export function temps(t: number, T: V1Times) {
  const T_EQ = V1.facts.oneTempC;
  const u = seg(t, T.db[3] + 0.1, T.warm);
  const water = lerp(V1.facts.waterC, T_EQ, smooth(u));
  const melt = cube(t, T).melt;
  const ice = melt < 0.85 ? 0 : lerp(0, water, easeInOutCubic(seg(melt, 0.85, 1.0)));
  return { water, ice: t >= T.warm ? water : Math.min(ice, water), u, T_EQ };
}

/** the thermal camera palette (matches tpal() in heroes/ice.ts), as CSS; k = T / 80 °C */
const PAL: [number, [number, number, number]][] = [
  [0.0, [0.04, 0.38, 1.0]],
  [0.3, [0.38, 0.1, 0.95]],
  [0.6, [1.0, 0.1, 0.34]],
  [0.85, [1.0, 0.45, 0.04]],
  [1.0, [1.0, 0.72, 0.12]],
];
export function thermalCss(k: number) {
  const x = Math.max(0, Math.min(1, k));
  let c = PAL[PAL.length - 1][1];
  for (let i = 0; i < PAL.length - 1; i++) {
    const [ka, ca] = PAL[i];
    const [kb, cb] = PAL[i + 1];
    if (x <= kb) {
      const u = (x - ka) / (kb - ka);
      const e = u * u * (3 - 2 * u);
      c = ca.map((v, j) => v + (cb[j] - v) * e) as [number, number, number];
      break;
    }
  }
  const g = c.map((v) => Math.round(255 * Math.pow(Math.min(1, v), 1 / 2.2)));
  return `rgb(${g[0]},${g[1]},${g[2]})`;
}

/** the THERMAL VIEW frame in the HUD: corner brackets, its label, the scan bar, spot readings */
export function hudThermFrame(ctx: SectionCtx, t: number, T: V1Times) {
  const cin = ctx.cin;
  const c = cin.hud;
  const g = cin.glow;
  const st = thermState(t, T);
  // the frame's chrome appears once the scan has opened a visible strip
  const a = st.on * seg(st.split, 0.04, 0.16) * (1 - seg(t, T.db[4] - 0.15, T.db[4]));
  if (a <= 0.01) return;
  const R = thermRectDesign(cin);
  const sx = R.x0 + (R.x1 - R.x0) * st.split;
  c.save();
  c.globalAlpha = a;
  // brackets around the thermal part only (it ends at the scan bar)
  c.strokeStyle = HUD.bone;
  c.lineWidth = 1.6;
  const L = 22;
  const box = (x0: number, y0: number, x1: number, y1: number) => {
    c.beginPath();
    for (const [px, py, dx, dy] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]] as [number, number, number, number][]) {
      c.moveTo(px, py + dy * L);
      c.lineTo(px, py);
      c.lineTo(px + dx * L, py);
    }
    c.stroke();
  };
  box(R.x0, R.y0, Math.max(R.x0 + 2 * L, sx), R.y1);
  // the label chip on the frame's top edge
  mono(c, 12, 500);
  const lab = V1.thermFrame.label;
  const tw = c.measureText(lab).width;
  c.fillStyle = thermalCss(0.85);
  c.fillRect(R.x0 + 10, R.y0 - 10, tw + 14, 20);
  c.fillStyle = '#05070b';
  c.fillText(lab, R.x0 + 17, R.y0 + 4);
  // REC dot
  if (Math.floor(t * 2) % 2 === 0) {
    c.fillStyle = HUD.red;
    c.beginPath();
    c.arc(R.x0 + tw + 38, R.y0, 4, 0, Math.PI * 2);
    c.fill();
  }
  // "real" label on the clear side
  mono(c, 11, 500);
  c.fillStyle = HUD.dim;
  if (R.x1 - sx > 120) c.fillText(V1.thermFrame.nakedEye, Math.min(R.x1 - 90, sx + 14), R.y0 + 4);
  c.restore();
  // the scan bar: a bright vertical line with a soft glow
  for (const k of [c, g]) {
    k.save();
    k.globalAlpha = a * (k === g ? 0.6 : 0.95);
    const grd = k.createLinearGradient(0, R.y0, 0, R.y1);
    grd.addColorStop(0, 'rgba(255,255,255,0)');
    grd.addColorStop(0.15, 'rgba(255,236,210,1)');
    grd.addColorStop(0.85, 'rgba(255,236,210,1)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    k.fillStyle = grd;
    k.fillRect(sx - (k === g ? 3 : 1), R.y0, k === g ? 6 : 2, R.y1 - R.y0);
    k.restore();
  }
  // spot readings inside the thermal view: the cold sheet, then the water
  const tt = temps(t, T);
  const spot = (p: THREE.Vector3, deg: number, al: number) => {
    const s = cin.project(p);
    if (s.x > sx - 20 || al <= 0.01) return;
    c.save();
    c.globalAlpha = a * al;
    c.strokeStyle = HUD.bone;
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(s.x - 9, s.y);
    c.lineTo(s.x + 9, s.y);
    c.moveTo(s.x, s.y - 9);
    c.lineTo(s.x, s.y + 9);
    c.stroke();
    mono(c, 13, 500);
    c.fillStyle = HUD.bone;
    c.fillText(V1.thermFrame.spot(deg.toFixed(0)), s.x + 12, s.y - 10);
    c.restore();
  };
  const merged = t >= T.warm;
  spot(V3(-0.5, -2.2, 0.4), merged ? tt.T_EQ : V1.facts.coldSheetC, seg(t, T.db[3] + 0.7, T.db[3] + 0.9));
  spot(V3(-2.4, -4.6, 0.6), merged ? tt.T_EQ : tt.water, seg(t, T.db[3] + 0.8, T.db[3] + 1.0));
}

export function hudMelt(ctx: SectionCtx, t: number, T: V1Times) {
  const cin = ctx.cin;
  const c = cin.hud;
  const g = cin.glow;
  const P = cin.portrait;
  const M = 64;
  const a = seg(t, T.db[3] + 0.15, T.db[3] + 0.45) * (1 - seg(t, T.db[4] - 0.15, T.db[4]));
  if (a <= 0) return;
  // the panel (labels live inside it, so nothing crosses the 64 px margin)
  const pw = P ? cin.W - 2 * M - 40 : 500;
  const ph = P ? 230 : 250;
  const x0 = P ? M + 40 : cin.W - M - pw;
  const y0 = P ? 330 : 330;
  const yOf = (deg: number) => y0 + ph - (deg / 100) * ph;
  const t0 = T.db[3] + 0.1;
  const t1 = T.db[4] - 0.2;
  const plotW = pw * 0.62;
  const xOf = (tt: number) => x0 + ((tt - t0) / (t1 - t0)) * plotW;
  const xr = x0 + pw;
  c.save();
  c.globalAlpha = a;
  mono(c, 12, 500);
  c.fillStyle = HUD.dim;
  const GR = V1.graph;
  c.fillText(GR.title, x0, y0 - 40);
  // the book's "ten minutes later": a time-lapse clock
  const mins = V1.facts.timeLapseMin * seg(t, t0, T.warm + 0.15);
  c.textAlign = 'right';
  c.fillStyle = HUD.bone;
  c.fillText(GR.clock(String(Math.floor(mins)).padStart(2, '0'), String(Math.floor((mins % 1) * 60)).padStart(2, '0')), xr, y0 - 40);
  c.textAlign = 'left';
  // axes
  c.strokeStyle = HUD.faint;
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(x0, y0);
  c.lineTo(x0, y0 + ph);
  c.lineTo(xr, y0 + ph);
  c.stroke();
  mono(c, 10, 400);
  c.fillStyle = LABEL_SMALL;
  for (const d of [0, 20, 40, 60, 80, 100]) {
    c.fillText(GR.axisTick(String(d)), x0 - 34, yOf(d) + 4);
    c.fillRect(x0, yOf(d), 6, 1);
  }
  // the traces up to now, each in its thermal colour
  const now = Math.min(t, t1);
  const steps = 60;
  const draw = (key: 'water' | 'ice') => {
    c.lineWidth = 2.2;
    for (let k = 0; k < steps; k++) {
      const ta = lerp(t0, now, k / steps);
      const tb = lerp(t0, now, (k + 1) / steps);
      const va = temps(ta, T)[key];
      const vb = temps(tb, T)[key];
      c.strokeStyle = thermalCss(((va + vb) / 2) / 80);
      c.beginPath();
      c.moveTo(xOf(ta), yOf(va));
      c.lineTo(xOf(tb), yOf(vb));
      c.stroke();
    }
  };
  draw('water');
  draw('ice');
  const cur = temps(now, T);
  const merged = t >= T.warm;
  mono(c, 11, 500);
  if (!merged) {
    c.fillStyle = thermalCss(cur.water / 80);
    c.fillText(GR.water(cur.water.toFixed(0)), xOf(now) + 10, yOf(cur.water) - 8);
    c.fillStyle = thermalCss(cur.ice / 80);
    c.fillText(GR.ice(cur.ice.toFixed(0)) + (cur.ice < 0.5 ? GR.melting : ''), xOf(now) + 10, yOf(cur.ice) + 16);
  }
  c.restore();
  if (merged) {
    // one line: the endpoint, glowing in the same colour as the water now is
    const hx = xOf(T.warm);
    const fl = hit(t, T.warm, 0.18);
    const col = thermalCss(cur.T_EQ / 80);
    for (const ctx2 of [c, g]) {
      ctx2.save();
      ctx2.globalAlpha = a * (ctx2 === g ? 0.5 + 0.5 * fl : 1);
      ctx2.strokeStyle = col;
      ctx2.lineWidth = ctx2 === g ? 5 : 2.6;
      ctx2.beginPath();
      ctx2.moveTo(hx, yOf(cur.T_EQ));
      ctx2.lineTo(xr, yOf(cur.T_EQ));
      ctx2.stroke();
      ctx2.restore();
    }
    c.save();
    c.globalAlpha = a * seg(t, T.warm, T.warm + 0.15);
    mono(c, 12, 500);
    c.fillStyle = col;
    c.textAlign = 'right';
    c.fillText(GR.oneTemp(String(cur.T_EQ)), xr, yOf(cur.T_EQ) - 14);
    c.restore();
  }
  // thermal view scale: the colours in the water
  c.save();
  c.globalAlpha = a;
  const ly = y0 + ph + 44;
  mono(c, 11, 500);
  c.fillStyle = HUD.dim;
  c.fillText(GR.scale, x0, ly);
  const bx = x0 + 120;
  const bw = pw - 120;
  for (let i = 0; i < 40; i++) {
    c.fillStyle = thermalCss(i / 39);
    c.fillRect(bx + (bw * i) / 40, ly - 9, bw / 40 + 0.5, 9);
  }
  mono(c, 10, 400);
  c.fillStyle = LABEL_SMALL;
  c.fillText(GR.scaleMin, bx, ly + 16);
  c.textAlign = 'right';
  c.fillText(GR.scaleMax, bx + bw, ly + 16);
  c.restore();
  verdict(cin, P ? cin.W / 2 : xr - 10, P ? y0 - 130 : y0 - 150, 'easy', t, T.warm, { label: SHARED.chip.easy, sub: V1.meltChip, align: P ? 'center' : 'right', scale: P ? 1.3 : 1.25 });
}
