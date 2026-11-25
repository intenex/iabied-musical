import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import { HUD, frameMarks, mono } from '../../../hud.ts';
import { easeInOutCubic, hit, lerp, seg, shake, smooth } from '../../../kit/anim.ts';
import { llDir } from '../../../heroes/planet.ts';
import { UP, nightLights, orbit, planetRig } from './ch-planet-rig.ts';
import { COLLAPSE_AT, COLLAPSE_HOLD, END_HOLD, NIGHT_AIR } from './ch-planet.ts';
import { OUTRO, SHARED } from '../copy.ts';

/**
 * OUTRO (217.98–227.21) · "Where there's life… there's hope."
 *
 * It opens on the exact frame the final chorus ends on: the lit night side of
 * the Earth, one warm light on the Nile brighter than the rest (ch-planet.ts's
 * END_HOLD). It holds, then drifts as the camera pulls back, and the light
 * settles into one city light among billions: the whole world is lit. Nobody
 * has built it. On "Where there's life…" the lights breathe and the air glows.
 * (With `&endhold=0`, the old opening: one Cherenkov point on the dimmed Earth,
 * COLLAPSE_HOLD, and the rest of the lights come on around it.)
 * On "…there's hope." the sun creeps up behind the limb and a thin line of
 * dawn crests it, barely warm (the finale's dawn, foreshadowed, faint). The
 * end card sits in the HUD; fade.
 *
 * Words on screen (the status readout, the end card): copy.ts (OUTRO, SHARED.slate).
 * Edit map: ../EDIT.md.
 */

const PALE_DAWN = new THREE.Color(1.0, 0.86, 0.68);
const CHER = new THREE.Color(0.24, 0.48, 1.0);

// ---------------------------------------------------------------- tuning (seconds)
/** fallbacks, used only if the timing is missing (the aligned take's own values) */
const FB = { start: 217.98, end: 227.21, life: 222.72, hope: 224.7 };
/** the closing line's height (share of the frame): 16:9 0.81 keeps its ascenders ~20 px under the globe's rim (0.79 touched it) and the end card clear below; 9:16 well under the globe */
const OUTRO_LYRIC_PLACE = { land: 0.81, port: 0.74 };
/** the status readout fades in over [T0 + a, T0 + b] and out after "hope" over [hope + a, hope + b]; the end card fades in over [hope + a, hope + b] */
const STATUS_IN: [number, number] = [2.0, 2.6];
const STATUS_OUT: [number, number] = [0.4, 1.0];
const CARD_IN: [number, number] = [0.55, 1.25];
/** the whole frame fades to black over [end - a, end - b] */
const FADE: [number, number] = [0.9, 0.05];

/**
 * what the final chorus hands over (ch-planet.ts): END_HOLD, the lit night side with one warm light; with `&endhold=0`
 * the old COLLAPSE_HOLD (a dimmed planet, one blue point, the lights off until they spread from it)
 */
const HOLD = END_HOLD.on
  ? { vis: END_HOLD.vis, moon: END_HOLD.moon, pool: END_HOLD.pool, i: END_HOLD.i, core: END_HOLD.core, halo: END_HOLD.halo, streak: END_HOLD.streak, streakTo: END_HOLD.streak, col: END_HOLD.col }
  : { vis: COLLAPSE_HOLD.vis, moon: COLLAPSE_HOLD.moon, pool: COLLAPSE_HOLD.pool, i: 1, core: 6, halo: COLLAPSE_HOLD.halo, streak: COLLAPSE_HOLD.streak, streakTo: 30, col: CHER };
/** the one light settles to this share of its hold brightness as the lens pulls back: one city light among billions */
const POINT_SETTLE = 0.12;

let T0 = FB.start;
let T1 = FB.end;
let tLife = FB.life;
let tHope = FB.hope;

function times(ctx: SectionCtx) {
  [T0, T1] = ctx.clock.range('outro');
  const line = ctx.clock.linesIn('outro')[0];
  const w = (txt: string, nth = 0) => {
    let k = 0;
    for (const x of line?.words ?? []) {
      if (x.text.toLowerCase().replace(/[^a-z']/g, '') === txt) {
        if (k === nth) return x.t0;
        k++;
      }
    }
    return undefined;
  };
  tLife = w('where') ?? FB.life;
  tHope = w("there's", 1) ?? FB.hope;
}

interface View {
  lon: number;
  lat: number;
  d: number;
  oy: number;
  fov: number;
}

function camAt(t: number, portrait: boolean) {
  const [lo, la] = COLLAPSE_AT;
  // A matches the final chorus's collapse framing exactly
  const A: View = { lon: lo, lat: la, d: portrait ? 2.6 : 2.9, oy: 0, fov: portrait ? 50 : 30 };
  const B: View = { lon: 14, lat: 20, d: portrait ? 4.6 : 5.7, oy: portrait ? -0.3 : -0.24, fov: portrait ? 50 : 30 };
  // hold on the point, then a long eased pull-back; a slow drift continues to the end
  const u = easeInOutCubic(seg(t, T0 + 0.7, tLife + 0.4));
  const drift = Math.max(0, t - (tLife + 0.4)) * 0.6;
  const v: View = {
    lon: lerp(A.lon, B.lon, u) - drift,
    lat: lerp(A.lat, B.lat, u),
    d: Math.exp(lerp(Math.log(A.d), Math.log(B.d), u)) + drift * 0.04,
    oy: lerp(A.oy, B.oy, u),
    fov: lerp(A.fov, B.fov, u),
  };
  const o = orbit(v.lon, v.lat, v.d, 0, v.oy);
  return { ...o, fov: v.fov, d: v.d, camDir: llDir(v.lon, v.lat), u };
}

const section: CinemaSection = {
  setup(ctx) {
    times(ctx);
    const rig = planetRig(ctx.cin, 'outro');
    ctx.group.add(rig.group);
  },

  samples: 12,

  update(ctx, sub) {
    const cin = ctx.cin;
    const t = sub.t;
    const portrait = cin.portrait;
    const rig = planetRig(cin, 'outro');
    const P = rig.planet;
    const cam = camAt(t, portrait);
    const pointDir = llDir(...COLLAPSE_AT);
    const tp = P.world(pointDir, 0.0015);
    // the target: on the point at first (exactly as the chorus ends), then the planet's centre
    const tgt = tp.clone().lerp(cam.tgt, smooth(seg(t, T0 + 0.7, T0 + 3.2)));
    // ---- the world comes back around the point, from the collapse's hold (COLLAPSE_HOLD: faint, not black)
    const hold = 1 - smooth(seg(t, T0 + 0.9, T0 + 3.4));
    const vis = lerp(1, HOLD.vis, hold);
    // (END_HOLD: the lights never went out, so none come back on)
    const onTheta = END_HOLD.on ? 4 : t < T0 + 1.0 ? 0 : 0.02 + 3.4 * Math.pow(seg(t, T0 + 1.0, tLife - 0.2), 1.6);
    // the sun: well behind the planet, then creeping to just behind the limb on "hope"
    const fwd = cam.camDir.clone().negate();
    const right = new THREE.Vector3().crossVectors(fwd, UP).normalize();
    const upv = new THREE.Vector3().crossVectors(right, fwd);
    const limbAng = Math.asin(1 / cam.d);
    const dawn = smooth(seg(t, tHope - 0.25, tHope + 1.6));
    const sOff = lerp(limbAng * 0.55, limbAng * 0.985, dawn);
    // offset toward the upper right of frame
    const toward = right.clone().multiplyScalar(0.8).addScaledVector(upv, 0.6).normalize();
    const sunDir = fwd.clone().multiplyScalar(Math.cos(sOff)).addScaledVector(toward, Math.sin(sOff)).normalize();
    const nl = nightLights(cam.camDir);
    const ca = camAt(t - 0.02, portrait);
    const cb = camAt(t + 0.02, portrait);
    const angSpeed = Math.acos(Math.min(1, ca.camDir.dot(cb.camDir))) / 0.04;
    const starVis = 1 / (1 + angSpeed * 14);
    const life = seg(t, tLife - 0.05, tLife + 0.6);
    const pI = HOLD.i * (1 + 0.03 * Math.sin(t * 2.1)) * (1 - (1 - POINT_SETTLE) * smooth(seg(t, T0 + 1.4, T0 + 3.6)));
    // (the sun, air and moon open on the chorus's (NIGHT_AIR, COLLAPSE_HOLD) and ease to the outro's as the world comes back)
    P.update({
      t,
      sun: sunDir.clone().lerp(nl.sun, hold).normalize(),
      sunI: lerp(lerp(0.18, 0.9, dawn), NIGHT_AIR.sunI, hold),
      dawnWarm: lerp(lerp(0.25, 0.75, dawn), NIGHT_AIR.dawnWarm, hold),
      mie: lerp(lerp(0.006, 0.022, dawn), NIGHT_AIR.mie, hold),
      moon: nl.moon,
      moonI: lerp(1, HOLD.moon, hold),
      lights: 1.25 + 0.3 * life,
      surfLights: 1,
      vis,
      cloud: 0.9,
      stars: starVis,
      atmo: 1,
      airglow: 1 + 0.9 * life * (1 - 0.4 * dawn),
      rimBoost: 1.4 * hit(t, tLife + 0.2, 0.7) + 0.6 * life,
      engrave: 1,
      grid: 0,
      waveDir: pointDir,
      waveTheta: -1,
      waveSoft: 0.06,
      waveLine: 0,
      relight: [0, 0, 0, 0, 0, 0, 0, 0],
      // the point's light on the ground around it, as the chorus left it, fading with the hold
      coreDir: pointDir,
      coreI: HOLD.pool * pI * hold,
      ringI: 0,
      shimmer: 0.7 * life * (1 - 0.5 * seg(t, tHope + 0.5, T1)),
      shimDir: right.clone().multiplyScalar(-1),
      onTheta,
    });
    rig.sites.update(P, { t: -1 });
    rig.swarm.update(P, { k: 0, target: pointDir });
    rig.motes.update(t);
    rig.motes.points.position.copy(camAt((T0 + T1) / 2, portrait).pos);
    rig.motes.mat.uniforms.uAmt.value = 0.32;
    // ---- camera (the same lens and shake as the chorus planet shots, so the cut is invisible)
    const pos = cam.pos.clone().add(shake(t, 0.004, 31));
    cin.shot(pos, tgt, { fov: cam.fov, aperture: 0.004, focus: pos.distanceTo(tgt) * 0.98 });
    // the point: exactly the chorus's last frame, then it settles into one city light among billions (pI, above)
    rig.point.update(cin.camera, cam.fov, tp, { core: HOLD.core, halo: HOLD.halo, streak: lerp(HOLD.streak, HOLD.streakTo, smooth(seg(t, T0 + 1.2, T0 + 3.4))), i: pI, col: HOLD.col, hUnits: cin.H });
    // the bead of dawn where the sun is about to break the limb (tiny, pale)
    const limbPt = P.P.center.clone().addScaledVector(toward, P.P.radius * 1.012);
    const bead = smooth(seg(t, tHope + 0.15, tHope + 1.4));
    rig.core.update(cin.camera, cam.fov, limbPt, { core: 3, halo: 26, streak: 70, spikes: 0, i: bead * 0.32, col: PALE_DAWN, hUnits: cin.H });
    // ---- grade (matches the chorus planet shots)
    cin.scene.background = new THREE.Color(0x010203);
    const g = cin.grade;
    g.exposure = 1.0;
    g.bloom = 0.42 + 0.06 * dawn;
    g.bloomRadius = 0.85;
    g.halation = 0.28 + 0.08 * dawn;
    g.vignette = 0.5;
    g.grain = 0.06;
    g.aberration = 0.5;
    g.lift = [0.004, 0.006, 0.012];
    g.contrast = 1.05;
    g.saturation = 1.0;
    g.fade = smooth(seg(t, T1 - FADE[0], T1 - FADE[1]));
  },

  /** "Where there's life… there's hope.": the spoken line, serif, calm, under the planet; the end card owns the band below */
  lyrics(ctx) {
    const portrait = ctx.cin.portrait;
    return { place: portrait ? OUTRO_LYRIC_PLACE.port : OUTRO_LYRIC_PLACE.land, font: 'serif', scale: 1.12, theme: 'night' };
  },

  hud(ctx, t) {
    const cin = ctx.cin;
    const c = cin.hud;
    const g = cin.glow;
    const W = cin.W;
    const H = cin.H;
    const portrait = cin.portrait;
    const pad = portrait ? 56 : 64;
    const fadeOut = 1 - seg(t, T1 - FADE[0], T1 - FADE[1]);
    const a0 = seg(t, T0 + 1.6, T0 + 2.4) * fadeOut;
    frameMarks(c, W, H, 0.4 * a0);
    // a sober status readout while the lights come back
    const aS = seg(t, T0 + STATUS_IN[0], T0 + STATUS_IN[1]) * (1 - seg(t, tHope + STATUS_OUT[0], tHope + STATUS_OUT[1]));
    if (aS > 0) {
      c.save();
      c.globalAlpha = aS;
      mono(c, 11, 400);
      c.fillStyle = HUD.dim;
      c.fillText(SHARED.slate, pad, pad + 6);
      c.fillText(OUTRO.status.label, pad, pad + 40);
      mono(c, 13, 500);
      c.fillStyle = HUD.bone;
      c.fillText(OUTRO.status.value, pad, pad + 60);
      mono(c, 11, 400);
      c.fillStyle = HUD.dim;
      c.fillText(OUTRO.status.sub, pad, pad + 80);
      c.restore();
    }
    // the end card
    const aE = seg(t, tHope + CARD_IN[0], tHope + CARD_IN[1]) * fadeOut;
    if (aE > 0.01) {
      const ls = (cx: CanvasRenderingContext2D, px: number) => ((cx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${px}px`);
      const y = H - pad - (portrait ? 40 : 26);
      const big = portrait ? 22 : 24;
      const ty = y - (portrait ? 30 : 22);
      c.save();
      c.globalAlpha = aE;
      c.textAlign = 'center';
      c.font = `500 ${big}px "Martian Mono"`;
      ls(c, portrait ? 4 : 6);
      c.fillStyle = HUD.bone;
      const EC = OUTRO.endCard;
      c.fillText(EC.title, W / 2, ty);
      ls(c, 1);
      mono(c, portrait ? 10 : 11, 400);
      c.fillStyle = HUD.dim;
      if (portrait) {
        c.fillText(EC.show, W / 2, y + 6);
        c.fillText(EC.musical, W / 2, y + 26);
      } else c.fillText(EC.show + EC.joiner + EC.musical, W / 2, y + 8);
      ls(c, 0);
      // a thin rule that draws itself above the card
      const rw = (portrait ? 360 : 520) * easeInOutCubic(seg(t, tHope + 0.5, tHope + 1.5));
      const ry = ty - big - 14;
      c.strokeStyle = HUD.faint;
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(W / 2 - rw / 2, ry);
      c.lineTo(W / 2 + rw / 2, ry);
      c.stroke();
      c.restore();
      // the title glows faintly in the HDR overlay
      g.save();
      g.globalAlpha = aE * 0.25;
      g.textAlign = 'center';
      g.font = `500 ${big}px "Martian Mono"`;
      ls(g, portrait ? 4 : 6);
      g.fillStyle = '#9FC0FF';
      g.fillText(OUTRO.endCard.title, W / 2, ty);
      ls(g, 0);
      g.restore();
    }
  },
};
export default section;
