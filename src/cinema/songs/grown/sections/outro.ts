import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import { Atmosphere } from '../../../atmosphere.ts';
import { Dust } from '../../../dust.ts';
import { HUD, frameMarks, mono } from '../../../hud.ts';
import { clamp01, easeInOutCubic, lerp, path, seg, shake, smooth } from '../../../kit/anim.ts';
import { smoothPose } from './camsmooth.ts';
import { glyphAtlas, type GlyphAtlas } from './intro-atlas.ts';
import { lamp, lampWarm } from './intro-look.ts';
import { Paper, type TypedChar } from './intro-paper.ts';
import { CHAR_W, LINE_H, NP, P0, Typewriter, UP, barFor, type Strike } from './intro-typewriter.ts';
import { TypewriterBody } from './intro-body.ts';
import { DeskLamp, deskMaterial } from './outro-lamp.ts';
import { dbg, debugCam } from './intro-debug.ts';
import { OUTRO } from '../copy.ts';

/**
 * OUTRO (218.53–225.87 s): the cursor again. The storm is gone. The lamp and
 * the page from the intro, tiny in an infinite dark. "Nobody knows" types
 * itself twice, no hands. On the last (m) the m glows blue, the only light
 * left, and the lamp goes out. The end card sits in the HUD.
 * Lyrics: "Nobody knows" (219.64, typed on row 1), carriage return (~221.3),
 * "Nobody knows" (223.30, row 2), "(m)" (225.42, typed in light).
 * On-screen words: copy.ts OUTRO. Edit map: ../EDIT.md.
 */

// ---------------------------------------------------------------- timing & tuning
// Times are read from the clock in setup(); these are FALLBACKS (seconds).
/** fallback: the carriage return between the two lines */
const FB_RET = 221.5;
/** fallback: the last "(m)" */
const FB_M = 225.42;
/** fallback: the lamp goes out */
const FB_OFF = 225.6;
/** fallback: the section range */
const FB_T0 = 218.53;
const FB_T1 = 225.87;
/** fallback: the second "Nobody knows" (where the read-along goes quiet) */
const FB_L2 = 223.3;
/**
 * 9:16, the second "Nobody knows" (sweep 10 round 8): the read-along's place (fraction of the frame's height). Every
 * strike throws a typebar up from the basket below the print line, its rod down through the whole lower frame, so a
 * caption anywhere under the page is crossed by one strike or another; above the page, on the dark over the platen,
 * nothing crosses it. `?outrocap=0` = the old place under the page (0.78).
 */
const OUTRO_L2_PLACE_P = 0.1;
const OUTRO_CAP_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('outrocap') !== '0';
/**
 * 9:16, the pool under that caption (round 9): the kit's own soft scrim showed as a dark oval round the small type on the
 * smooth out-of-focus paper (223.2-225.0, critic 9). It is turned down to `kitScrim`, and a wider, fainter pool with no
 * edge carries the row instead: `rx` (of the frame's width) and `ry` (of its height) its radii, `a` its centre's
 * darkness, in and out with the caption's look (`fade` s). `?outropool=0` = before.
 */
const OUTRO_CAP_POOL_P = { kitScrim: 0.5, a: 0.3, rx: 0.8, ry: 0.07, fade: 0.25 };
const OUTRO_POOL_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('outropool') !== '0';
/** the carriage returns this long after the first "Nobody knows" ends */
const RETURN_AFTER = 0.55;
/** the lamp goes out this long after the m. It was 0.2: the dark, the blue m alone, then held only the file's last five
 *  frames and read as a glitch as the player stopped (critic 3, sweep 10); at 0 it holds about a third of a second */
const LAMP_OFF_AFTER_M = 0;
/** sub-frames per frame */
const SAMPLES = 16;
/** the descent to the m is averaged over this long (Gaussian sigma, s) so its path's segment joins don't lurch (speed
 * steps at ~221.6 and ~222.5 s); the smoothing eases in and out over DESCENT_SMOOTH_EASE at the move's ends */
const DESCENT_SMOOTH = 0.12;
const DESCENT_SMOOTH_EASE = 0.6;
/** the grade (the fade in from the storm's blackout is added in update) */
const GRADE = {
  exposure: 1.0,
  bloom: 0.34,
  bloomRadius: 0.9,
  halation: 0.45,
  vignette: 0.7,
  grain: 0.065,
  lift: [0.002, 0.002, 0.003] as [number, number, number],
  saturation: 0.9,
  contrast: 1.08,
};

let atlas: GlyphAtlas;
let tw: Typewriter;
let body: TypewriterBody;
let paper: Paper;
let deskLamp: DeskLamp;
let desk: THREE.Mesh;
let dust: Dust;
const atmo = new Atmosphere();
let strikes: Strike[] = [];
let tRet = FB_RET;
let tM = FB_M;
let tOff = FB_OFF;
let T0 = FB_T0;
let T1 = FB_T1;
let mCol = 13;
/** x of the typed lines' first column on the page */
const X0 = -1.6;

function buildStrikes(ctx: SectionCtx) {
  const lines = ctx.clock.linesIn('outro');
  const out: Strike[] = [];
  const rows = [lines[0], lines[1]];
  rows.forEach((ln, row) => {
    if (!ln) return;
    let col = 0;
    ln.words.forEach((w, wi) => {
      const txt = w.text.replace(/[^A-Za-z]/g, '');
      const dur = Math.max(0.1, w.t1 - w.t0);
      const step = txt.length > 1 ? Math.min(0.11, (dur * 0.9) / (txt.length - 1)) : 0;
      [...txt].forEach((ch, k) => {
        out.push({ t: w.t0 + k * step, ch: col === 0 ? ch.toUpperCase() : ch, bar: barFor(ch), col: col + row * 100 });
        col++;
      });
      if (wi < ln.words.length - 1) {
        const next = ln.words[wi + 1];
        out.push({ t: (out[out.length - 1].t + next.t0) / 2, ch: ' ', bar: -1, col: col + row * 100 });
        col++;
      }
    });
    if (row === 1) mCol = col + 1;
  });
  const m = lines[2];
  tM = m ? m.t0 : FB_M;
  const tok = OUTRO.modelToken;
  out.push({ t: tM, ch: tok, bar: barFor(tok), col: mCol + 100, emit: true, ghost: true });
  tRet = lines[0] && lines[1] ? lines[0].t1 + RETURN_AFTER : FB_RET;
  return out;
}

/** carriage: steps per strike in the current row; a carriage return between the lines */
function carriageX(t: number) {
  const stepE = (s: Strike) => {
    const u = clamp01((t - (s.t + 0.028)) / 0.035);
    return u <= 0 ? 0 : u >= 1 ? 1 : 1 - Math.pow(1 - u, 3) + Math.sin(u * Math.PI) * 0.12;
  };
  let a = 0;
  let b = 0;
  for (const s of strikes) {
    if (s.ghost) continue;
    if (s.col < 100) a += stepE(s);
    else b += stepE(s);
  }
  // the return: the carriage slides home with a knock at the end
  const r = seg(t, tRet, tRet + 0.42);
  const e = r <= 0 ? 0 : r >= 1 ? 1 : easeInOutCubic(r) + Math.sin(r * Math.PI) * 0.03;
  const col = a * (1 - e) + b;
  return X0 + CHAR_W * (col + 0.5) - P0.x;
}

const section: CinemaSection = {
  async setup(ctx) {
    [T0, T1] = ctx.clock.range('outro');
    atlas = await glyphAtlas();
    tw = new Typewriter(atlas);
    body = new TypewriterBody(atlas);
    tw.carriage.add(body.group);
    tw.group.add(body.lever); // the return lever rides with the platen
    paper = new Paper(atlas, { stand: true });
    paper.mat.uniforms.uX0.value = X0;
    paper.mat.uniforms.uCorpusAmt.value = 0;
    paper.mat.uniforms.uSheetOnly.value = 1;
    strikes = buildStrikes(ctx);
    tOff = tM + LAMP_OFF_AFTER_M;
    const rowA: TypedChar[] = [];
    const rowB: TypedChar[] = [];
    for (const s of strikes) {
      if (s.ch === ' ') continue;
      const c = { code: atlas.code(s.ch), t: s.t, emit: s.emit ? 1 : 0, density: 0.9 + 0.1 * Math.abs(Math.sin(s.col * 12.9898)) };
      if (s.col < 100) rowA[s.col] = c;
      else rowB[s.col - 100] = c;
    }
    paper.setTyped([rowA, rowB]);
    paper.mat.uniforms.uRowB.value = -2;
    deskLamp = new DeskLamp();
    desk = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), deskMaterial());
    desk.rotation.x = -Math.PI / 2;
    desk.position.y = P0.y - 10.6;
    dust = new Dust(ctx.cin.lensUniforms, 900, new THREE.Vector3(90, 50, 90), new THREE.Color(1.0, 0.84, 0.64));
    dust.mat.uniforms.uScale.value = 0.25;
    dust.mat.uniforms.uAmt.value = 0.3;
    ctx.group.add(atmo.mesh, tw.group, paper.group, deskLamp.group, desk, dust.points);
  },

  prepare(ctx, t) {
    section.samples = SAMPLES;
  },

  update(ctx, sub) {
    const t = sub.t;
    const cin = ctx.cin;
    const portrait = cin.portrait;
    cin.scene.background = new THREE.Color(0x010102);
    lamp.uTime.value = t;
    atmo.update(t);
    atmo.mat.uniforms.uTop.value.setRGB(0.002, 0.002, 0.0025);
    atmo.mat.uniforms.uBottom.value.setRGB(0.0005, 0.0005, 0.0008);
    atmo.mat.uniforms.uGlowCol.value.setRGB(0.004, 0.003, 0.002);
    atmo.mat.uniforms.uMurk.value = 0.3;
    dust.update(t);

    const cx = carriageX(t);
    const caps = tw.pose(t, strikes, cx);
    body.pose(t, strikes);
    paper.setShadows(caps);
    // line feed with the return
    paper.mat.uniforms.uFeed.value = -2 * LINE_H * smooth(seg(t, tRet + 0.05, tRet + 0.32));
    const P = P0.clone().setX(P0.x + cx);

    // ---- the lamp (warms in from the storm's blackout; goes out after the m)
    const heat = lampWarm(t, T0 - 0.2, tOff);
    const lp = new THREE.Vector3(P0.x + cx - 19, P0.y + 15, P0.z + 9);
    const aim = new THREE.Vector3(P0.x + cx + 1, P0.y - 2.5, P0.z + 1);
    lamp.uLampPos.value.copy(lp);
    lamp.uLampDir.value.copy(aim.clone().sub(lp).normalize());
    lamp.uLampCone.value.set(Math.cos(0.32), Math.cos(0.95));
    lamp.uLampRange.value = 30;
    lamp.uLampCol.value.set(1.0, 0.8, 0.58).multiplyScalar(4.0 * heat);
    lamp.uAmb.value.set(0.003, 0.0035, 0.005).multiplyScalar(heat);
    lamp.uRimCol.value.set(0.24, 0.48, 1.0).multiplyScalar(0.08 * heat);
    lamp.uFogCol.value.set(0.0008, 0.0008, 0.0012);
    lamp.uFogD.value = 0.004;
    // cool filament afterglow
    const fil = t < tOff ? heat : Math.max(0, 1 - (t - tOff) / 0.35) * 0.35;
    deskLamp.beamMat.uniforms.uTime.value = t;
    deskLamp.place(lp.clone().addScaledVector(aim.clone().sub(lp).normalize(), -1.8), aim, new THREE.Vector3(P0.x + cx - 34, P0.y - 10.6, P0.z - 10), fil);
    // the m: the only light left
    const mX = X0 + CHAR_W * (mCol + 0.5);
    const mOn = t >= tM ? Math.min(1, (t - tM) / 0.06) * (0.9 + 0.3 * Math.exp(-(t - tM) * 4)) : 0;
    lamp.uGlowPos.value.copy(P0).setX(mX).addScaledVector(NP, 0.2).addScaledVector(UP, -2 * LINE_H * 0);
    lamp.uGlowCol.value.set(0.24, 0.48, 1.0).multiplyScalar(mOn * 1.1);
    lamp.uGlowRange.value = 0.6;

    // ---------------------------------------------------------------- camera
    const u = seg(t, T0, T1);
    const pk = portrait ? 1.35 : 1;
    // anchored to the page, not the carriage (no whip on the return)
    const A = new THREE.Vector3(X0 + CHAR_W * 6, P0.y, P0.z);
    const M = new THREE.Vector3(mX, P0.y, P0.z);
    const tEnd = portrait ? M.clone().add(new THREE.Vector3(-0.9, 0.25, 0)) : M.clone().add(new THREE.Vector3(0.3, 0.1, 0));
    const camAt = (x: number) => {
      const e = easeInOutCubic(seg(x, T0, tM + 0.15));
      const pos = path(
        [
          A.clone().add(new THREE.Vector3(-30, 42, 105).multiplyScalar(pk)),
          A.clone().add(new THREE.Vector3(-16, 18, 46).multiplyScalar(pk)),
          A.clone().add(new THREE.Vector3(-6, 5, 15).multiplyScalar(pk)),
          portrait ? M.clone().add(new THREE.Vector3(-4.6, 1.1, 2.6)) : M.clone().add(new THREE.Vector3(-2.6, 0.8, 3.4)),
        ],
        e,
      );
      const tgt = path([A.clone().add(new THREE.Vector3(-6, -3, -3)), A.clone().add(new THREE.Vector3(-2, -1.5, -1)), A.clone().add(new THREE.Vector3(0.5, -0.3, 0)), tEnd], e);
      return { pos, tgt };
    };
    const e = easeInOutCubic(seg(t, T0, tM + 0.15));
    const { pos, tgt } = camAt(t);
    // round off the descent's speed corners where its path segments join (camsmooth.ts); none at the move's ends
    const sw = smooth(seg(t, T0, T0 + DESCENT_SMOOTH_EASE)) * (1 - smooth(seg(t, tM + 0.15 - DESCENT_SMOOTH_EASE, tM + 0.15)));
    if (sw > 0) {
      const s = smoothPose(camAt, t, DESCENT_SMOOTH);
      pos.lerp(s.pos, sw);
      tgt.lerp(s.tgt, sw);
    }
    pos.add(shake(t, 0.02 + 0.02 * (1 - e), 13));
    const d = pos.distanceTo(tgt);
    cin.shot(pos, tgt, { fov: portrait ? 46 : 30, aperture: 0.04 * Math.pow(d / 6, 0.7), focus: d });
    debugCam(cin);
    void u;

    const g = cin.grade;
    g.exposure = GRADE.exposure;
    g.bloom = GRADE.bloom;
    g.bloomRadius = GRADE.bloomRadius;
    g.halation = GRADE.halation;
    g.vignette = GRADE.vignette;
    g.grain = GRADE.grain;
    g.lift = [...GRADE.lift];
    g.saturation = GRADE.saturation;
    g.contrast = GRADE.contrast;
    g.fade = 1 - seg(t, T0, T0 + 0.25);
    if (dbg('nograin')) g.grain = 0;
    if (dbg('nopost')) { g.grain = 0; g.bloom = 0; g.halation = 0; g.aberration = 0; }
  },

  samples: SAMPLES,

  /**
   * Read-along: the first "Nobody knows" under the tiny machine in the dark; the
   * second rides just under the page where it is being typed (quiet: the paper
   * already shows the words); the last (m) in Cherenkov blue, the only light left.
   */
  lyrics(ctx, t) {
    const portrait = ctx.cin.portrait;
    const lines = ctx.clock.linesIn('outro');
    const l2 = lines[1]?.words[0]?.t0 ?? FB_L2;
    if (t < l2 - 0.4) return { place: portrait ? 0.8 : 0.86, theme: 'night', scale: 1.08 };
    if (t < tM - 0.4) {
      const look = { place: portrait ? (OUTRO_CAP_ON ? OUTRO_L2_PLACE_P : 0.78) : 0.79, theme: 'night' as const, mode: 'quiet' as const };
      return portrait && OUTRO_CAP_ON && OUTRO_POOL_ON ? { ...look, scrim: OUTRO_CAP_POOL_P.kitScrim } : look;
    }
    return { place: portrait ? 0.78 : 0.79, theme: 'blue', scale: 1.9 };
  },

  hud(ctx, t) {
    const c = ctx.cin.hud;
    const cin = ctx.cin;
    const W = cin.W;
    const H = cin.H;
    const pad = cin.portrait ? 56 : 64;
    const a0 = seg(t, T0 + 0.2, T0 + 0.8) * (1 - seg(t, tOff, tOff + 0.2));
    frameMarks(c, W, H, 0.45 * a0);
    if (cin.portrait && OUTRO_CAP_ON && OUTRO_POOL_ON) {
      // the caption's wide soft pool (OUTRO_CAP_POOL_P), for the look that sets the second "Nobody knows" at the top
      const P = OUTRO_CAP_POOL_P;
      const l2 = ctx.clock.linesIn('outro')[1]?.words[0]?.t0 ?? FB_L2;
      const pa = P.a * smooth(seg(t, l2 - 0.4, l2 - 0.4 + P.fade)) * (1 - smooth(seg(t, tM - 0.4, tM - 0.4 + P.fade)));
      if (pa > 0) {
        const rx = W * P.rx;
        c.save();
        c.translate(W / 2, H * OUTRO_L2_PLACE_P);
        c.scale(1, (H * P.ry) / rx);
        const g = c.createRadialGradient(0, 0, 0, 0, 0, rx);
        g.addColorStop(0, `rgba(4,3,2,${pa})`);
        g.addColorStop(0.35, `rgba(4,3,2,${pa * 0.8})`);
        g.addColorStop(0.7, `rgba(4,3,2,${pa * 0.3})`);
        g.addColorStop(1, 'rgba(4,3,2,0)');
        c.fillStyle = g;
        c.fillRect(-rx, -rx, 2 * rx, 2 * rx);
        c.restore();
      }
    }
    c.save();
    c.globalAlpha = a0;
    mono(c, 11, 400);
    c.fillStyle = HUD.dim;
    c.fillText(OUTRO.hud.slate, pad, pad + 6);
    // the end card
    const aE = seg(t, tM - 0.9, tM - 0.2);
    if (aE > 0.01) {
      c.globalAlpha = aE;
      c.textAlign = 'center';
      // the end card sits at the very bottom; the read-along line owns the band above it
      const y = H - pad - (cin.portrait ? 34 : 22);
      const big = cin.portrait ? 17 : 20;
      c.font = `500 ${big}px "Martian Mono"`;
      c.fillStyle = HUD.bone;
      const line1 = OUTRO.endCard.title;
      if (cin.portrait) {
        c.fillText(OUTRO.endCard.titlePortrait[0], W / 2, y - 26);
        c.fillText(OUTRO.endCard.titlePortrait[1], W / 2, y);
      } else c.fillText(line1, W / 2, y);
      mono(c, 11, 400);
      c.fillStyle = HUD.dim;
      c.fillText(OUTRO.endCard.sub, W / 2, y + 26);
      // a thin rule that draws itself
      const rw = (cin.portrait ? 380 : 520) * easeInOutCubic(seg(t, tM - 0.8, tM + 0.2));
      const ry = (cin.portrait ? y - 26 : y) - big - 14;
      c.strokeStyle = HUD.faint;
      c.beginPath();
      c.moveTo(W / 2 - rw / 2, ry);
      c.lineTo(W / 2 + rw / 2, ry);
      c.stroke();
      c.textAlign = 'left';
    }
    c.restore();
  },
};
export default section;
