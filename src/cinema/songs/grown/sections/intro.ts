import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import { Atmosphere } from '../../../atmosphere.ts';
import { Dust } from '../../../dust.ts';
import { HUD, frameMarks, mono } from '../../../hud.ts';
import { smoothPose } from './camsmooth.ts';
import { lockToCuts } from './cutlock.ts';
import { clamp01, easeInOutCubic, easeOutExpo, lerp, path, seg, shake, smooth, spring } from '../../../kit/anim.ts';
import { glyphAtlas, type GlyphAtlas } from './intro-atlas.ts';
import { lamp, lampWarm, LAMP_CATCH_ON, lampCatch } from './intro-look.ts';
import { Paper, type TypedChar } from './intro-paper.ts';
import { CHAR_W, NP, P0, Typewriter, UP, barFor, type Strike } from './intro-typewriter.ts';
import { Instrument } from './intro-instrument.ts';
import { TypewriterBody } from './intro-body.ts';
import { Title, type TitleLine } from './intro-title.ts';
import { loadTTF, TTF_URL, type TTF } from './intro-ttf.ts';
import { loadTTF as loadLendTTF, type TTF as LendTTF } from '../../../heroes/blocktype.ts';
import { text3dTracking } from '../../../kit/i18n.ts';
import { debugCam } from './intro-debug.ts';
import { INTRO } from '../copy.ts';

/**
 * INTRO (0.24–9.68 s): the last keystroke written by a human.
 *  A  0.24–2.12  looking down into the basket of typebars, the lamp warming up
 *  B  2.12–4.50  macro on the print point: "Once upon a ti—", then the model's m
 *  C  4.50–7.55  crane up: the line is one of thousands, the corpus
 *  D  7.05–9.68  GROWN, NOT CRAFTED assembles from the corpus; cut to black
 * Lyrics: "Once upon a ti—" (spoken, 3.04; each letter strikes on its word),
 * "(m)" (4.02; typed in light by the model). On-screen words: copy.ts INTRO.
 * Edit map: ../EDIT.md.
 */

// ---------------------------------------------------------------- timing & tuning
// Lyric-driven times are read from the clock in setup(); the numbers here are
// fallbacks (from the aligned take) and shot boundaries in seconds.
/** fallback: the model's "(m)" onset (line 2) */
const FB_M = 4.02;
/** fallback: shot B starts on bar 1's downbeat (read from the clock in setup) */
const FB_B = 2.124;
/** fallback: the cut to black at the section end (read from the clock in setup) */
const FB_END = 9.677;
/** shot C: the crane-up starts */
const T_C = 4.5;
/** shot B's lens (degrees, 16:9 / 9:16); the crane (C) starts from it */
const FOV_B = { wide: 30, portrait: 40 };
/** shot C: the crane ends (shot D's glide takes over) */
const T_C1 = 7.55;
/** the crane (C) is averaged over this long (Gaussian sigma, s) so its path's segment joins don't lurch (a 28 -> 57
 * px/frame jump at ~5.9 s); the smoothing eases in and out over CRANE_SMOOTH_EASE at the crane's ends */
const CRANE_SMOOTH = 0.08;
const CRANE_SMOOTH_EASE = 0.5;
/** shot D: the title swarm launches (overlaps the end of the crane) */
const T_D = 7.05;
/** the instrument's bars start to rise and jitter ("thinking") before the m */
const T_THINK = 3.93;
/** HUD frame marks + slate fade in from here (seconds) */
const HUD_IN = 0.7;
/** sub-frames: default, during the fast typebar strikes (a smear, not a strobe), and for the title swarm */
const SAMPLES = 16;
const SAMPLES_STRIKES = 32;
const STRIKES_WIN: [number, number] = [2.95, 3.75];
const SAMPLES_TITLE = 20;
/**
 * The title in Japanese and Chinese. BigShoulders has no CJK glyphs (main drew missing-glyph boxes), so a line holding
 * characters it lacks borrows them from heroes/blocktype.ts `loadTTF` (imported, not edited), whose TTF lends the
 * language's 3D face (Noto Sans JP / SC Black), an em standing on the cap band. Loaded in setup, before the first frame.
 * Each such line is fitted to the English line's box, so no line is wider than the English and no glyph taller than its
 * caps; the extrusion, bevel, material, light, swarm and placement are the English title's.
 * `box`: the English lines' measured widths and cap heights, as fractions of the title size S (BigShoulders-900:
 * "GROWN," 3.050 S wide; "NOT CRAFTED" 2.145 S at 0.38 S with its 0.08 tracking; caps are 0.8 of the size, `capOfSize`).
 * `trail`: a line-final 、 or ， advances this many ems (its ink is in the left half: a full em pulls the line off centre).
 * `?titlecjk=0` = before (main's code).
 */
const TITLE_CJK_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('titlecjk') !== '0';
const TITLE_CJK = { box: [{ w: 3.05, cap: 0.8 }, { w: 2.145, cap: 0.304 }], capOfSize: 0.8, trail: 0.5 };
/** shot A (the basket, aperture 0.11): the near typebars are deep out of focus; 16 lens samples showed them as stepped
 * copies, so the shot gets more (No. 03 polish) */
const SAMPLES_BASKET = 40;
/** the base grade (the cut to black is added in update) */
const GRADE = {
  exposure: 1.0,
  bloom: 0.32,
  bloomRadius: 0.85,
  halation: 0.4,
  vignette: 0.6,
  grain: 0.06,
  lift: [0.0025, 0.0025, 0.0035] as [number, number, number],
  gain: [1.02, 1.0, 0.97] as [number, number, number],
  saturation: 0.92,
  contrast: 1.08,
  aberration: 0.7,
};

let atlas: GlyphAtlas;
let tw: Typewriter;
let body: TypewriterBody;
let paper: Paper;
let inst: Instrument;
let title: Title;
let backGlow: THREE.Mesh;
let dust: Dust;
const atmo = new Atmosphere();
let strikes: Strike[] = [];
/** x of the typed line's first column on the page */
const X0 = -3.2;
let tM = FB_M;
let tB = FB_B;
let mCol = 14;
let tEnd = FB_END;

/** the instrument's candidates (copy.ts) */
const CANDS = INTRO.instrument.candidates;

function buildStrikes(ctx: SectionCtx) {
  const lines = ctx.clock.linesIn('intro');
  const words = lines[0]?.words ?? [];
  const out: Strike[] = [];
  let col = 0;
  words.forEach((w, wi) => {
    const txt = w.text.replace(/[^A-Za-z]/g, '');
    const dur = Math.max(0.06, w.t1 - w.t0);
    const step = txt.length > 1 ? Math.min(0.06, (dur * 0.85) / (txt.length - 1)) : 0;
    const isLast = wi === words.length - 1;
    [...txt].forEach((ch, k) => {
      const t = w.t0 + k * (isLast ? 0.085 : step);
      out.push({ t, ch: col === 0 ? ch.toUpperCase() : ch, bar: barFor(ch), col: col++ });
    });
    if (!isLast) {
      const next = words[wi + 1];
      const lastT = out[out.length - 1].t;
      out.push({ t: (lastT + next.t0) / 2, ch: ' ', bar: -1, col: col++ });
    }
  });
  const m = lines[1];
  tM = m ? m.t0 : FB_M;
  mCol = col;
  const tok = INTRO.instrument.modelToken;
  out.push({ t: tM + 0.05, ch: tok, bar: barFor(tok), col: col++, emit: true, ghost: true });
  return out;
}

/** carriage x of the print point: steps one column after each strike (escapement) */
function carriageX(t: number) {
  let x = X0 + CHAR_W * 0.5;
  for (const s of strikes) {
    const u = clamp01((t - (s.t + (s.ghost ? 0.12 : 0.028))) / (s.ghost ? 0.2 : 0.03));
    const e = u <= 0 ? 0 : u >= 1 ? 1 : 1 - Math.pow(1 - u, 3) + Math.sin(u * Math.PI) * (s.ghost ? 0.02 : 0.12);
    x += CHAR_W * e;
  }
  return x - P0.x;
}

/** the carriage as the camera sees it: a short moving average (pure) */
function carriageS(t: number) {
  let sx = 0;
  for (let k = 0; k < 6; k++) sx += carriageX(t - 0.02 - k * 0.035);
  return sx / 6;
}

// the camera: B framing and the crane, as functions of time
const B_OFF = new THREE.Vector3(-2.7, 0.75, 3.0);
const B_OFF_P = new THREE.Vector3(-4.3, 0.95, 2.3);
function camB(t: number, P: THREE.Vector3, portrait = false) {
  const u = easeInOutCubic(seg(t, tB, 3.04));
  // portrait: look along the line from the left, so the typed words run diagonally through the tall frame
  const tgt = P.clone().add(portrait ? new THREE.Vector3(-0.2, 0.14, 0) : new THREE.Vector3(0.6, 0.14, 0));
  // after the m: widen a touch and lift to include the instrument
  const k = easeInOutCubic(seg(t, tM - 0.05, tM + 0.5));
  tgt.add(new THREE.Vector3(0.55 * k, 0.55 * k, 0));
  const off = (portrait ? B_OFF_P : B_OFF).clone().multiplyScalar(lerp(1.22, 1.0, u) * (1 + 0.35 * k));
  return { pos: tgt.clone().add(off), tgt };
}

interface Cam {
  pos: THREE.Vector3;
  tgt: THREE.Vector3;
  fov: number;
  aperture: number;
  focus: number;
}

let camCEnd: Cam | null = null;
let titleCenter = new THREE.Vector3();
let titleQ = new THREE.Quaternion();

function camC(t: number, P0x: THREE.Vector3, portrait: boolean): Cam {
  // P0x: the print point at the end of typing (fixed through the crane)
  const b = camB(T_C, P0x, portrait);
  const u = easeInOutCubic(seg(t, T_C, T_C1));
  const pk = portrait ? 1.25 : 1;
  const P = P0x;
  const pos = path(
    [
      b.pos,
      P.clone().add(new THREE.Vector3(-3.4, 3.6, 9.5)),
      P.clone().add(new THREE.Vector3(-6, 11, 26).multiplyScalar(pk)),
      P.clone().add(new THREE.Vector3(-7, 23, 62).multiplyScalar(pk)),
    ],
    u,
  );
  const tgt = path(
    [b.tgt, P.clone().add(new THREE.Vector3(1.2, 0.6, -2)), P.clone().add(new THREE.Vector3(2, 1, -22)), P.clone().add(new THREE.Vector3(3, 2, -70))],
    u,
  );
  // the crane starts at B's own fov (FOV_B): in 9:16 it started at 30 against B's 40, a jump inside the shot at T_C
  const fov = lerp(portrait ? FOV_B.portrait : FOV_B.wide, portrait ? 50 : 36, smooth(u));
  const d = pos.distanceTo(P);
  return { pos, tgt, fov, aperture: 0.05 * Math.pow(Math.max(1, d / 5.2), 0.45), focus: lerp(pos.distanceTo(tgt) * 0.8, d, 1 - smooth(seg(u, 0.4, 1))) };
}

function titleLayout(portrait: boolean, latin?: TTF, lend?: LendTTF | null): TitleLine[] {
  const S = portrait ? 29 : 42;
  const lines: TitleLine[] = [
    { text: INTRO.title[0], size: S, y: S * 0.12 },
    { text: INTRO.title[1], size: S * 0.38, y: -S * 0.42, spacing: 0.08 },
  ];
  if (!latin || !lend?.other) return lines;
  return lines.map((ln, i) => {
    if (![...ln.text].some((ch) => ch !== ' ' && latin.glyphIndex(ch) === 0)) return ln;
    // a solid script's space is a marked break, drawn as nothing
    const text = ln.text.replace(/ /g, '');
    const chars = [...text];
    const box = TITLE_CJK.box[i] ?? TITLE_CJK.box[TITLE_CJK.box.length - 1];
    const sp = text3dTracking(ln.spacing ?? 0, text);
    // the line's width in caps (blocktype's advances: a lent em = a cap), tracking included
    let caps = 0;
    chars.forEach((ch, k) => (caps += lend.adv(ch) * (k === chars.length - 1 && /[、。，．,.]/.test(ch) ? TITLE_CJK.trail : 1)));
    caps += (chars.length - 1) * (sp / TITLE_CJK.capOfSize);
    const cap = Math.min(box.cap * S, (box.w * S) / caps);
    return { ...ln, text, size: cap / TITLE_CJK.capOfSize, lend, lendCap: TITLE_CJK.capOfSize, lendSpacing: sp, lendTrail: TITLE_CJK.trail };
  });
}

const section: CinemaSection = {
  async setup(ctx) {
    atlas = await glyphAtlas();
    const font = await loadTTF(TTF_URL.display);
    tw = new Typewriter(atlas);
    body = new TypewriterBody(atlas);
    tw.carriage.add(body.group);
    tw.group.add(body.lever); // the return lever rides with the platen
    paper = new Paper(atlas);
    paper.mat.uniforms.uX0.value = X0;
    paper.mat.uniforms.uCorpusRow0.value = 4;
    paper.mat.uniforms.uGrowA.value = 9;
    paper.mat.uniforms.uGrowV.value = 12;
    paper.mat.uniforms.uSheetTop.value = -1;
    tB = ctx.clock.T(1);
    tEnd = ctx.clock.range('intro')[1];
    strikes = buildStrikes(ctx);
    const rowArr: TypedChar[] = [];
    for (const s of strikes) {
      if (s.ch === ' ') continue;
      rowArr[s.col] = { code: atlas.code(s.ch), t: s.t, emit: s.emit ? 1 : 0, density: 0.9 + 0.1 * Math.abs(Math.sin(s.col * 12.9898)) };
    }
    paper.setTyped([rowArr, []]);
    // instrument: glass bars standing on the line, right of the m
    inst = new Instrument(CANDS, { width: 0.13, depth: 0.13, spacing: 0.3, maxH: 1.25 });
    const mX = X0 + CHAR_W * (mCol + 0.5);
    inst.group.position.copy(P0).setX(mX + CHAR_W * 2.2).addScaledVector(NP, 0.22).addScaledVector(UP, -0.12);
    inst.group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), UP);
    // title
    const portrait = ctx.cin.portrait;
    const lend = TITLE_CJK_ON && [...INTRO.title.join('')].some((ch) => ch !== ' ' && font.glyphIndex(ch) === 0) ? await loadLendTTF(TTF_URL.display) : null;
    title = new Title(font, atlas, titleLayout(portrait, font, lend), 12000);
    // where the crane ends, and the title above the horizon ahead of it
    const Pend = P0.clone().setX(P0.x + carriageS(T_C));
    camCEnd = camC(T_C1, Pend, portrait);
    titleCenter = Pend.clone().add(new THREE.Vector3(3, portrait ? 40 : 30, -150));
    const m = new THREE.Matrix4().lookAt(camCEnd.pos.clone().add(new THREE.Vector3(0, 0, -40)), titleCenter, new THREE.Vector3(0, 1, 0));
    titleQ = new THREE.Quaternion().setFromRotationMatrix(m);
    title.group.position.copy(titleCenter);
    title.group.quaternion.copy(titleQ);
    // the backlight's bloom in the haze behind the letters (a soft elongated glow card)
    {
      const cv = document.createElement('canvas');
      cv.width = 256;
      cv.height = 256;
      const c = cv.getContext('2d')!;
      const gr = c.createRadialGradient(128, 128, 0, 128, 128, 127);
      gr.addColorStop(0, 'rgba(255,255,255,1)');
      gr.addColorStop(0.15, 'rgba(255,255,255,0.6)');
      gr.addColorStop(0.4, 'rgba(255,255,255,0.16)');
      gr.addColorStop(0.7, 'rgba(255,255,255,0.03)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = gr;
      c.fillRect(0, 0, 256, 256);
      const tex = new THREE.CanvasTexture(cv);
      const m = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: new THREE.Color(0, 0, 0) });
      backGlow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m);
      backGlow.scale.set(title.width * 2.0, title.width * 0.95, 1);
      backGlow.position.copy(new THREE.Vector3(0, portrait ? 6 : 4, -26).applyQuaternion(titleQ).add(titleCenter));
      backGlow.quaternion.copy(titleQ);
      backGlow.renderOrder = -5;
    }
    dust = new Dust(ctx.cin.lensUniforms, 700, new THREE.Vector3(60, 30, 60), new THREE.Color(1.0, 0.82, 0.6));
    dust.mat.uniforms.uScale.value = 0.18;
    dust.mat.uniforms.uRise.value = 0.3;
    dust.mat.uniforms.uAmt.value = 0.35;
    ctx.group.add(atmo.mesh, tw.group, paper.group, inst.group, backGlow, title.group, title.swarm, dust.points);
  },

  prepare(ctx, t) {
    // fast typebars need more sub-frames to read as a smear, not a strobe
    section.samples = t < tB ? SAMPLES_BASKET : t > STRIKES_WIN[0] && t < STRIKES_WIN[1] ? SAMPLES_STRIKES : t > T_D + 0.2 ? SAMPLES_TITLE : SAMPLES;
  },

  update(ctx, sub) {
    // the cut from the basket (A) to the macro (B) never blends the two (cutlock.ts)
    const t = lockToCuts(sub.t, sub.frameT, [tB]);
    const cin = ctx.cin;
    const portrait = cin.portrait;
    cin.scene.background = new THREE.Color(0x020203);
    lamp.uTime.value = t;
    atmo.update(t);
    atmo.mat.uniforms.uTop.value.setRGB(0.004, 0.0035, 0.003);
    atmo.mat.uniforms.uBottom.value.setRGB(0.001, 0.001, 0.0012);
    // behind the title: the backlight's glow in the haze
    const kT = smooth(seg(t, T_D + 0.3, T_D + 1.8));
    atmo.mat.uniforms.uGlowCol.value.setRGB(lerp(0.02, 0.003, kT), lerp(0.016, 0.006, kT), lerp(0.014, 0.018, kT));
    (backGlow.material as THREE.MeshBasicMaterial).color.setRGB(0.035, 0.08, 0.26).multiplyScalar(kT * (1 - seg(t, tEnd - 0.03, tEnd)));
    backGlow.visible = kT > 0.001;
    if (camCEnd) atmo.mat.uniforms.uGlowDir.value.copy(titleCenter.clone().add(new THREE.Vector3(0, 8, 0)).sub(camCEnd.pos).normalize()).lerp(new THREE.Vector3(0.05, 0.06, -1).normalize(), 1 - kT).normalize();
    atmo.mat.uniforms.uMurk.value = 0.4;
    dust.update(t);

    const cx = carriageX(t);
    const caps = tw.pose(t, strikes, cx);
    body.pose(t, strikes);
    paper.setShadows(caps);
    const P = P0.clone().setX(P0.x + cx);

    // ---- lamp: one warm desk lamp, cheated per shot (as a DP would)
    const warm = LAMP_CATCH_ON ? lampCatch(t, 0.3) : lampWarm(t, 0.3);
    const open = smooth(seg(t, T_C + 0.3, T_C1));
    if (t < tB) {
      // A: high and behind-left, raking across the basket so every bar catches a line of light
      lamp.uLampPos.value.set(P0.x + cx - 14, P0.y + 16, P0.z - 6);
      lamp.uLampDir.value.copy(new THREE.Vector3(P0.x + cx + 1, P0.y - 6.5, P0.z + 6.5).sub(lamp.uLampPos.value).normalize());
      lamp.uLampCone.value.set(Math.cos(0.3), Math.cos(0.75));
      lamp.uLampRange.value = 30;
      lamp.uLampCol.value.set(1.0, 0.8, 0.58).multiplyScalar(3.4 * warm);
    } else {
      const lp = new THREE.Vector3(-22, 8, 9).lerp(new THREE.Vector3(-34, 48, 26), open);
      lamp.uLampPos.value.set(P0.x + cx + lp.x, P0.y + lp.y, P0.z + lp.z);
      const aim = new THREE.Vector3(P0.x + cx + 1.5, P0.y - 1.0, P0.z - 1.0).lerp(new THREE.Vector3(P0.x + cx + 6, P0.y + 1.6, P0.z - 40), open);
      lamp.uLampDir.value.copy(aim.sub(lamp.uLampPos.value).normalize());
      lamp.uLampRange.value = lerp(30, 90, open);
      lamp.uLampCone.value.set(Math.cos(lerp(0.012, 0.3, open)), Math.cos(lerp(0.12, 0.85, open)));
      lamp.uLampCol.value.set(1.0, 0.8, 0.58).multiplyScalar(4.8 * warm * lerp(1, 0.66, open) * (1 - 0.72 * smooth(seg(t, T_D + 0.4, T_D + 1.8))));
    }
    lamp.uAmb.value.set(0.006, 0.007, 0.01).multiplyScalar(1 + 5 * open);
    // the page bounces warm light back at the metal (toward the typist side and up)
    lamp.uBounceDir.value.set(0, -0.35, -1).normalize();
    lamp.uBounceCol.value.set(0.55, 0.45, 0.34).multiplyScalar(warm * (t < tB ? 0.25 : 0.6) * (1 - open));
    lamp.uRimCol.value.set(0.24, 0.48, 1.0).multiplyScalar(0.1 * warm);
    lamp.uFogD.value = lerp(0.003, 0.0065, open);
    lamp.uFogCol.value.set(0.0025, 0.0024, 0.003);

    // ---- the model's m: the instrument decides, the m is typed in light
    const mX = X0 + CHAR_W * (mCol + 0.5);
    const mOn = t >= tM + 0.05 ? Math.exp(-(t - tM - 0.05) * 2.5) * 0.9 + 0.3 : 0;
    lamp.uGlowPos.value.copy(P0).setX(mX).addScaledVector(NP, 0.2);
    lamp.uGlowCol.value.set(0.24, 0.48, 1.0).multiplyScalar(mOn * 0.9 * (1 - seg(t, T_C1 - 1, T_C1)));
    lamp.uGlowRange.value = 0.45;
    const think = seg(t, T_THINK, tM) * (1 - seg(t, tM, tM + 0.02));
    const riseAll = (i: number) => {
      const t0 = T_THINK + i * 0.012;
      const pre = 0.25 * smooth(seg(t, t0, tM));
      const snap = spring(t, tM + i * 0.02, 3.2, 0.42);
      return clamp01(pre + (1 - 0.25) * snap) * (1 - seg(t, T_C1 - 0.8, T_C1 - 0.1));
    };
    inst.pose(t, riseAll, easeOutExpo(seg(t, tM, tM + 0.12)) * (0.85 + 0.15 * Math.sin(t * 30)), 0, think);

    // ---- corpus: sparks wake as we rise
    const uC = seg(t, T_C, T_C1);
    paper.mat.uniforms.uSpark.value = 0.1 + 0.5 * smooth(seg(uC, 0.15, 0.7));
    paper.mat.uniforms.uSparkDensity.value = 0.002 + 0.006 * smooth(uC);
    paper.mat.uniforms.uFill.value = 0.1 * smooth(seg(uC, 0.3, 1));

    // ---- title swarm
    const tt = t - T_D;
    title.swarmMat.uniforms.uT.value = tt;
    title.swarmMat.uniforms.uDur.value = 0.95;
    title.swarmMat.uniforms.uSpread.value = 0.8;
    title.swarmMat.uniforms.uFuse.value = 1;
    title.swarmMat.uniforms.uGlyph.value = portrait ? 0.9 : 0.8;
    title.group.updateMatrixWorld(true);
    title.swarmMat.uniforms.uTitleM.value.copy(title.group.matrixWorld);
    title.swarmMat.uniforms.uGround.value.set(titleCenter.z + 70, P0.y + 1.61, 170, 110);
    title.swarm.visible = tt > -0.1;
    title.group.visible = tt > 0.3;
    // solid type dissolves in behind the swarm, left to right
    const rev = seg(t, T_D + 0.7, T_D + 1.75);
    const tm = title.mat.uniforms;
    tm.uReveal.value = rev;
    const hw = title.width / 2;
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(titleQ);
    tm.uRevealSpan.value.set(titleCenter.x - hw * Math.abs(right.x), titleCenter.x + hw * Math.abs(right.x), 0, 0);
    // a warm key hung up and left of the title: light falls off across the letters
    const kp = new THREE.Vector3(-120, 80, 95).applyQuaternion(titleQ).add(titleCenter);
    tm.uKeyPos.value.set(kp.x, kp.y, kp.z, 130);
    tm.uKeyCol.value.set(1.0, 0.86, 0.68).multiplyScalar(portrait ? 3.0 : 2.5);
    tm.uGlow.value = 0.35;
    // a hard Cherenkov backlight from behind and above: separates the type from the dark
    tm.uBackDir.value.copy(new THREE.Vector3(0.25, 0.85, -0.9).applyQuaternion(titleQ).normalize());
    tm.uBackCol.value.set(0.3, 0.55, 1.2).multiplyScalar(2.2 * smooth(seg(t, T_D + 0.6, T_D + 1.6)));
    tm.uSeam.value.set(0.16, 8.0);

    // ---------------------------------------------------------------- camera
    let cam: Cam;
    if (t < tB) {
      // A: a slow arc across the basket as the lamp warms: the sunburst of bars sweeps past
      // under the camera and the focus runs along the bars toward the print point
      const u = seg(t, 0.15, tB + 0.05);
      const e = easeInOutCubic(u);
      const S = P0.clone().add(new THREE.Vector3(cx, -6.2, 0.4));
      const pk = portrait ? 1.3 : 1;
      const C = S.clone().add(new THREE.Vector3(0, 0.6, 3.2));
      const az = lerp(-0.95, -0.28, e);
      const el = lerp(1.08, 0.9, e);
      const R = lerp(20, 15, e) * pk;
      const pos = C.clone().add(new THREE.Vector3(Math.sin(az) * Math.cos(el) * R, Math.sin(el) * R, Math.cos(az) * Math.cos(el) * R));
      const tgt = C.clone().lerp(P0.clone().setX(P0.x + cx).add(new THREE.Vector3(0, -1.6, 0.6)), 0.25 + 0.25 * e);
      pos.add(shake(t, 0.02, 1));
      // focus pulls from the near bars out to the slugs gathered under the print point
      const fNear = C.clone().add(new THREE.Vector3(Math.sin(az) * 5.5, 0.4, Math.cos(az) * 5.5));
      const fFar = P0.clone().setX(P0.x + cx).add(new THREE.Vector3(0, -1.2, 0.8));
      const focus = lerp(pos.distanceTo(fNear), pos.distanceTo(fFar), smooth(seg(u, 0.2, 0.95)));
      cam = { pos, tgt, fov: portrait ? 44 : 32, aperture: 0.11, focus };
    } else if (t < T_C) {
      // the camera glides after the cursor (a smoothed carriage), while the paper steps under it
      const Ps = P0.clone().setX(P0.x + carriageS(t));
      const b = camB(t, Ps, portrait);
      let j = 0;
      for (const s of strikes) if (!s.ghost && s.bar >= 0 && t > s.t) j += Math.exp(-(t - s.t) * 40);
      const pos = b.pos.clone().add(shake(t * 3, 0.008 + 0.01 * Math.min(1, j), 3));
      const fov = portrait ? FOV_B.portrait : FOV_B.wide;
      const mHold = smooth(seg(t, tM - 0.1, tM + 0.3));
      cam = { pos, tgt: b.tgt, fov, aperture: lerp(0.05, 0.032, mHold), focus: pos.distanceTo(P) };
    } else if (t < T_C1 || !camCEnd) {
      const Pend = P0.clone().setX(P0.x + carriageS(T_C));
      cam = camC(t, Pend, portrait);
      // round off the crane's speed corners (camsmooth.ts): full strength mid-move, none at its ends
      const w = smooth(seg(t, T_C, T_C + CRANE_SMOOTH_EASE)) * (1 - smooth(seg(t, T_C1 - CRANE_SMOOTH_EASE, T_C1)));
      if (w > 0) {
        const s = smoothPose((x) => camC(x, Pend, portrait), t, CRANE_SMOOTH);
        cam.pos.lerp(s.pos, w);
        cam.tgt.lerp(s.tgt, w);
      }
    } else {
      // D: glide forward over the plain, rising toward the title
      const u = easeInOutCubic(seg(t, T_C1, tEnd + 0.4));
      const pos = camCEnd.pos.clone().add(new THREE.Vector3(1.5, 6, -52).multiplyScalar(u));
      const k = smooth(seg(t, T_D, T_C1 + 0.8));
      const tgt = camCEnd.tgt.clone().lerp(titleCenter.clone().add(new THREE.Vector3(0, -3, 0)), k);
      pos.add(shake(t, 0.18 * seg(t, T_C1, T_C1 + 0.6), 7));
      cam = { pos, tgt, fov: camCEnd.fov, aperture: lerp(camCEnd.aperture, 0.28, smooth(seg(t, T_C1, T_C1 + 0.8))), focus: pos.distanceTo(titleCenter) };
    }
    // the D push starts inside the crane: blend its target toward the title
    if (t >= T_D && t < T_C1 && camCEnd) {
      const k = smooth(seg(t, T_D, T_C1 + 0.8));
      cam.tgt.lerp(titleCenter.clone().add(new THREE.Vector3(0, -3, 0)), k);
      cam.focus = lerp(cam.focus, cam.pos.distanceTo(titleCenter), smooth(seg(t, T_D, T_C1)));
    }
    cin.shot(cam.pos, cam.tgt, { fov: cam.fov, aperture: cam.aperture, focus: cam.focus });
    debugCam(cin);

    // ---------------------------------------------------------------- grade
    const g = cin.grade;
    g.exposure = GRADE.exposure;
    g.bloom = GRADE.bloom;
    g.bloomRadius = GRADE.bloomRadius;
    g.halation = GRADE.halation;
    g.vignette = GRADE.vignette;
    g.grain = GRADE.grain;
    g.lift = [...GRADE.lift];
    g.gain = [...GRADE.gain];
    g.saturation = GRADE.saturation;
    g.contrast = GRADE.contrast;
    g.aberration = GRADE.aberration;
    // cut to black on the downbeat into verse 1
    g.fade = seg(t, tEnd - 0.03, tEnd);
  },

  samples: SAMPLES,

  /**
   * Read-along: the spoken line sits ON the bone paper above the typed line, in ink
   * (paper theme, the sung word filling in Cherenkov-blue ink); the model's (m)
   * lands under it in the same blue as the m it types.
   */
  lyrics(ctx) {
    const portrait = ctx.cin.portrait;
    return { place: portrait ? 0.3 : 0.25, theme: 'paper', scale: portrait ? 1.15 : 1.35 };
  },

  hud(ctx, t) {
    const c = ctx.cin.hud;
    const cin = ctx.cin;
    const W = cin.W;
    const H = cin.H;
    const a0 = clamp01((t - HUD_IN) / 0.5) * (1 - seg(t, tEnd - 0.05, tEnd));
    frameMarks(c, W, H, 0.55 * a0);
    const pad = cin.portrait ? 56 : 64;
    mono(c, 11, 400);
    c.globalAlpha = a0;
    c.fillStyle = HUD.dim;
    c.fillText(INTRO.hud.slate, pad, pad + 6);
    c.fillStyle = HUD.faint;
    const tc = `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}:${String(Math.floor((t % 1) * 30)).padStart(2, '0')}`;
    c.textAlign = 'right';
    c.fillText(INTRO.hud.timecode(tc), W - pad, pad + 6);
    c.textAlign = 'left';
    // after the model's m: the last keystroke a person wrote
    const aK = seg(t, tB + 0.2, tB + 0.6) * (1 - seg(t, T_C + 0.5, T_C + 0.9));
    if (aK > 0.01 && t >= tM + 0.05) {
      c.globalAlpha = aK;
      mono(c, 11, 400);
      c.fillStyle = HUD.faint;
      c.fillText(INTRO.keystrokes.lastHuman, pad, H - pad - 20);
    }
    // the instrument's labels
    const aI = seg(t, tM, tM + 0.25) * (1 - seg(t, T_C + 0.5, T_C + 1.1));
    inst.hud(cin, aI, 0, (i) => seg(t, tM + 0.04 + i * 0.03, tM + 0.3 + i * 0.03));
    // crane: a tracker stays on our line as it becomes one of thousands
    const aT = seg(t, T_C + 1.0, T_C + 1.4) * (1 - seg(t, T_D + 0.3, T_D + 0.8));
    if (aT > 0.01) {
      const lp = cin.project(P0.clone().setX(X0 + CHAR_W * 7));
      c.globalAlpha = aT;
      c.strokeStyle = HUD.bone;
      c.lineWidth = 1;
      const r = 14;
      c.beginPath();
      c.arc(lp.x, lp.y, r, 0, Math.PI * 2);
      c.stroke();
      c.beginPath();
      c.moveTo(lp.x + r, lp.y);
      c.lineTo(lp.x + 90, lp.y - 60);
      c.lineTo(lp.x + 190, lp.y - 60);
      c.stroke();
      mono(c, 12, 500);
      c.fillStyle = HUD.bone;
      c.fillRect(lp.x + 96, lp.y - 78, 150, 19);
      c.fillStyle = '#05070b';
      c.fillText(INTRO.crane.lineChip, lp.x + 103, lp.y - 64);
      mono(c, 11, 400);
      c.fillStyle = HUD.dim;
      const n = Math.floor(Math.pow(10, 1 + 12 * smooth(seg(t, T_C + 1, T_C1 - 0.2))));
      c.fillText(INTRO.crane.lineOf(n.toLocaleString('en-US')), lp.x + 103, lp.y - 42);
    }
    c.globalAlpha = 1;
  },
};
export default section;
