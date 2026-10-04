import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { SHARED, E_CURTAIN, E_END } from '../copy.ts';
import { mkCanvas, mkTexture, paperGround, inkTexture, signText, rgba, rng } from './e-art.ts';

/**
 * PASTED BILLS (builder E; the outro). A bill-poster's sheet that unrolls down onto the fire curtain as if brushed
 * on, wet with paste (a gloss that dries over a couple of seconds), then lies flat with a few wrinkles. Three of them:
 *   BAN    the notice pasted across the Freon ad's icebox on "banning": SHARED.freon.ban (+ E_CURTAIN.banHead/banSub)
 *   SNIPE  the red strip slapped diagonally across the notice's corner on "one": SHARED.freon.worked (a "snipe", as
 *          bill-posters pasted TONIGHT! or SOLD OUT across a poster)
 *   END    the end card, a letterpress playbill pasted up over the centre of the curtain (SHARED.endCard, E_END)
 *
 *   const b = new PasteBill(cin, canvas, w, h)    // w × h metres; the canvas is its printed face
 *   parent.add(b.mesh); b.mesh.position/rotation  // on the curtain's face (local +z out of the paper)
 *   b.paste(t0, dur)                              // it unrolls from the top over [t0, t0 + dur]
 *   b.update(t)                                   // pure
 */

const ROLL_R = 0.05;
const DRY = 2.2;

export class PasteBill {
  readonly mesh: THREE.Mesh;
  private readonly u = { uT: { value: 0 }, uP: { value: 0 }, uH: { value: 1 }, uR: { value: ROLL_R }, uDry: { value: 0 } };
  private t0 = Infinity;
  private dur = 0.6;
  constructor(cin: Cinema, cv: HTMLCanvasElement, readonly w: number, readonly h: number) {
    const geo = new THREE.PlaneGeometry(w, h, 2, Math.max(24, Math.round(h * 90)));
    const mat = new THREE.MeshStandardMaterial({
      map: mkTexture(cv),
      roughness: 0.82,
      metalness: 0,
      envMap: cin.envMap,
      envMapIntensity: 0.12,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.u.uH.value = h;
    const U = this.u;
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform float uP, uH, uR; varying float vPasted;`,
        )
        .replace(
          '#include <beginnormal_vertex>',
          `#include <beginnormal_vertex>
          // the bill unrolls from the top: above the paste line it lies flat, below it wraps a roll
          float yL = uH * 0.5 - uP * uH;
          float s = yL - position.y;
          float phi = s / uR;
          if (s > 0.0) objectNormal = vec3(0.0, sin(phi), cos(phi));`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          vPasted = (uH * 0.5 - position.y) / uH;
          if (s > 0.0) {
            // a tightening spiral, so the roll's turns don't sit on one another
            float r = uR * (1.0 - 0.04 * phi / 6.2832);
            transformed.y = yL - r * sin(phi);
            transformed.z = r * (1.0 - cos(phi)) + 0.002;
          }`,
        );
      sh.fragmentShader = sh.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform float uP, uT, uDry; varying float vPasted;`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
          // wet paste: glossy where the sheet has just gone down, drying (matte) over uDry s from the top down
          float wet = clamp(1.0 - (uT - vPasted * 1.0) / max(uDry, 0.01), 0.0, 1.0) * step(vPasted, uP);
          roughnessFactor = mix(roughnessFactor, 0.22, wet * 0.85);`,
        );
    };
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.renderOrder = 2;
  }

  /** unroll from the top over [t0, t0 + dur] */
  paste(t0: number, dur = 0.6) {
    this.t0 = t0;
    this.dur = dur;
    return this;
  }

  update(t: number) {
    const raw = (t - this.t0) / this.dur;
    const p = raw <= 0 ? 0 : raw >= 1 ? 1 : 1 - Math.pow(1 - raw, 2.2);
    this.mesh.visible = raw > 0;
    this.u.uP.value = p;
    // uT in "paste-fraction seconds": how long since each height went down, measured in the shader against vPasted
    // (vPasted · dur is when that height was pasted, relative to t0)
    this.u.uT.value = Math.max(0, t - this.t0) / Math.max(this.dur, 0.01);
    this.u.uDry.value = DRY / Math.max(this.dur, 0.01);
    this.u.uR.value = ROLL_R * (1 - 0.3 * p);
  }

  /** has it finished going down by t */
  done(t: number) {
    return t >= this.t0 + this.dur;
  }
}

// ---------------------------------------------------------------- the prints
const INK = '#16120F';
const RED = '#B0231C';
const PAPER = '#ECE3C8';

/** the ban notice (m): its canvas and size */
export const BAN = { w: 1.65, h: 1.12, PPM: 760 };
export function paintBan(): HTMLCanvasElement {
  const w = Math.round(BAN.w * BAN.PPM), h = Math.round(BAN.h * BAN.PPM);
  const [cv, c] = mkCanvas(w, h);
  paperGround(c, w, h, { base: PAPER, seed: 301, fox: 0.05, fibre: 0.07 });
  const m = h * 0.05;
  // heavy rules top and bottom (wood-type rules)
  c.fillStyle = INK;
  c.fillRect(m, m, w - m * 2, h * 0.025);
  c.fillRect(m, h - m - h * 0.025, w - m * 2, h * 0.025);
  c.fillRect(m, m + h * 0.035, w - m * 2, h * 0.006);
  c.fillRect(m, h - m - h * 0.041, w - m * 2, h * 0.006);
  const [line1, line2] = SHARED.freon.ban.split(' · ');
  signText(c, E_CURTAIN.banHead, { x: m, y: h * 0.1, w: w - m * 2, h: h * 0.17 }, { id: 'alarm/e/ban/head', family: 'Fraunces', weight: 800, maxSize: h * 0.13, minSize: h * 0.05, maxLines: 1, tracking: 0.3, upper: true }, { fill: INK });
  signText(c, line1, { x: m, y: h * 0.27, w: w - m * 2, h: h * 0.33 }, { id: 'alarm/e/ban/line1', family: 'Big Shoulders Display', weight: 900, maxSize: h * 0.3, minSize: h * 0.1, maxLines: 1, tracking: 0.02, upper: true }, { fill: RED });
  signText(c, line2 ?? '', { x: m, y: h * 0.58, w: w - m * 2, h: h * 0.18 }, { id: 'alarm/e/ban/line2', family: 'Big Shoulders Display', weight: 800, maxSize: h * 0.15, minSize: h * 0.05, maxLines: 1, tracking: 0.12, upper: true }, { fill: INK });
  signText(c, E_CURTAIN.banSub, { x: m * 2, y: h * 0.76, w: w - m * 4, h: h * 0.13 }, { id: 'alarm/e/ban/sub', family: 'Fraunces', weight: 600, italic: true, maxSize: h * 0.07, minSize: h * 0.03, maxLines: 1 }, { fill: INK });
  inkTexture(c, 0, 0, w, h, { seed: 302, amount: 1.1 });
  wrinkles(c, w, h, 303);
  return cv;
}

/** the snipe (m) */
export const SNIPE = { w: 1.1, h: 0.24, PPM: 760 };
export function paintSnipe(): HTMLCanvasElement {
  const w = Math.round(SNIPE.w * SNIPE.PPM), h = Math.round(SNIPE.h * SNIPE.PPM);
  const [cv, c] = mkCanvas(w, h);
  paperGround(c, w, h, { base: '#C8302A', seed: 311, fox: 0.0, fibre: 0.05 });
  signText(c, SHARED.freon.worked, { x: 0, y: 0, w, h }, { id: 'alarm/e/snipe', family: 'Big Shoulders Display', weight: 900, maxSize: h * 0.72, minSize: h * 0.3, maxLines: 1, tracking: 0.1, upper: true, padding: h * 0.12 }, { fill: '#F6EBCF' });
  inkTexture(c, 0, 0, w, h, { seed: 312, amount: 0.6 });
  return cv;
}

/** the end card playbill (m), and where it's pasted on the curtain (its centre, in curtain metres from the top-left:
 *  a little left of centre, so it covers the BANNED notice as well as the cartouche) */
export const END = { w: 3.1, h: 4.3, PPM: 455, cx: 13.0 / 2 - 0.32, cy: 1.95 + 5.2 * 0.52 };
export function paintEnd(): HTMLCanvasElement {
  const w = Math.round(END.w * END.PPM), h = Math.round(END.h * END.PPM);
  const [cv, c] = mkCanvas(w, h);
  paperGround(c, w, h, { base: PAPER, seed: 321, fox: 0.07, fibre: 0.07 });
  const E = SHARED.endCard;
  const m = w * 0.06;
  // a printed border: a thick and a thin rule
  c.strokeStyle = INK;
  c.lineWidth = w * 0.012;
  c.strokeRect(m, m, w - m * 2, h - m * 2);
  c.lineWidth = w * 0.003;
  c.strokeRect(m + w * 0.018, m + w * 0.018, w - m * 2 - w * 0.036, h - m * 2 - w * 0.036);
  const iw = w - m * 2 - w * 0.08, ix = m + w * 0.04;
  // the playbill's head: the house, small and spaced
  signText(c, SHARED.house.name, { x: ix, y: h * 0.07, w: iw, h: h * 0.06 }, { id: 'alarm/e/end/house', family: 'Big Shoulders Display', weight: 800, maxSize: h * 0.04, minSize: h * 0.015, maxLines: 1, tracking: 0.4, upper: true }, { fill: INK });
  star(c, w / 2, h * 0.145, w * 0.018);
  // the two lines: the big red wood type and the black
  signText(c, E.line1, { x: ix, y: h * 0.17, w: iw, h: h * 0.34 }, { id: 'alarm/e/end/line1', family: 'Big Shoulders Display', weight: 900, maxSize: h * 0.15, minSize: h * 0.05, maxLines: 3, lineHeight: 0.92, upper: true }, { fill: RED });
  rule(c, w, h * 0.525);
  signText(c, E.line2, { x: ix, y: h * 0.54, w: iw, h: h * 0.17 }, { id: 'alarm/e/end/line2', family: 'Big Shoulders Display', weight: 800, maxSize: h * 0.075, minSize: h * 0.03, maxLines: 2, lineHeight: 0.98, upper: true }, { fill: INK });
  rule(c, w, h * 0.725);
  signText(c, E.next, { x: ix, y: h * 0.74, w: iw, h: h * 0.07 }, { id: 'alarm/e/end/next', family: 'Fraunces', weight: 600, italic: true, maxSize: h * 0.034, minSize: h * 0.015, maxLines: 2 }, { fill: INK });
  signText(c, E.title, { x: ix, y: h * 0.815, w: iw, h: h * 0.05 }, { id: 'alarm/e/end/title', family: 'Big Shoulders Display', weight: 800, maxSize: h * 0.032, minSize: h * 0.014, maxLines: 1, tracking: 0.08, upper: true }, { fill: RED });
  signText(c, E.sub, { x: ix, y: h * 0.86, w: iw, h: h * 0.04 }, { id: 'alarm/e/end/sub', family: 'Fraunces', weight: 700, maxSize: h * 0.022, minSize: h * 0.01, maxLines: 1, tracking: 0.12, upper: true }, { fill: INK });
  signText(c, E_END.printer, { x: ix, y: h * 0.905, w: iw, h: h * 0.03 }, { id: 'alarm/e/end/printer', family: 'Fraunces', weight: 500, maxSize: h * 0.014, minSize: h * 0.007, maxLines: 1, tracking: 0.1, upper: true }, { fill: rgba(INK, 0.75) });
  inkTexture(c, 0, 0, w, h, { seed: 322, amount: 1.0 });
  wrinkles(c, w, h, 323);
  return cv;
}

function rule(c: CanvasRenderingContext2D, w: number, y: number) {
  c.fillStyle = INK;
  c.fillRect(w * 0.3, y, w * 0.4, Math.max(2, w * 0.004));
  star(c, w / 2, y + w * 0.002, w * 0.012);
}

function star(c: CanvasRenderingContext2D, x: number, y: number, r: number) {
  c.save();
  c.fillStyle = RED;
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    i ? c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : c.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  c.closePath();
  c.fill();
  c.restore();
}

/** a pasted sheet's wrinkles and paste blisters: soft light-and-dark diagonal creases */
function wrinkles(c: CanvasRenderingContext2D, w: number, h: number, seed: number) {
  const R = rng(seed);
  c.save();
  for (let i = 0; i < 14; i++) {
    const x = R() * w, y = R() * h, a = (R() - 0.5) * 1.2 + (R() < 0.5 ? 0 : Math.PI / 2), l = (0.1 + R() * 0.3) * Math.max(w, h);
    const dx = Math.cos(a) * l, dy = Math.sin(a) * l;
    const lw = Math.max(w, h) * (0.002 + R() * 0.004);
    c.lineCap = 'round';
    c.strokeStyle = 'rgba(255,255,255,0.18)';
    c.lineWidth = lw;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + dx * 0.5 + (R() - 0.5) * l * 0.1, y + dy * 0.5, x + dx, y + dy);
    c.stroke();
    c.strokeStyle = 'rgba(40,30,20,0.12)';
    c.translate(lw * 1.2, lw * 1.2);
    c.stroke();
    c.translate(-lw * 1.2, -lw * 1.2);
  }
  c.restore();
}
