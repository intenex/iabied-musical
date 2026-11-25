import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Cinema } from '../cinema.ts';
import { fitText, drawFitted } from '../kit/fit.ts';
import { clamp01, seg } from '../kit/anim.ts';
import { minJerk, springKick, springStep, wobble } from '../kit/motion.ts';
import { loadFonts } from '../../motion/fonts.ts';
import { PC } from '../songs/pc/palette.ts';
import { PC_GAUGE } from '../songs/pc/copy.ts';

/**
 * THE GAUGE (No. 14 "Prompt Critical", builder B; docs/storyboard-14.md ›
 * Recurring devices). The film's deadpan anchor: a panel instrument reading
 * `SPARKS PER 10,000`. An enamelled steel housing; an engraved Bakelite title
 * plate; a row of five NIXIE TUBES (stacked wire numerals glowing orange
 * behind a honeycomb mesh, in real glass envelopes with a getter flash, mica
 * spacers and a socket); a glass-fronted DIAL (cream enamel face, 9,000 to
 * 11,000 over 270°, a black needle with a counterweight, a chrome bezel)
 * with the RED LINE painted on at 10,065 (paintable over time); SAFE (green)
 * and GONE (red) lamps with faceted lenses. The `AI MIND` twin is the same
 * instrument with a blue title plate and no red line, ever.
 *
 *   import { PcGauge, GAUGE } from '../../../heroes/pc-gauge.ts';
 *   const g = await PcGauge.create(ctx.cin);               // in setup(); { ai: true } = the AI MIND twin
 *   ctx.group.add(g.group);                                 // or mount it in A's room (its gauge slot)
 *   g.power(T.how - 0.4, 1.4);                              // the tubes strike and warm up
 *   g.set(0, 10000);                                        // the reading before anything moves
 *   g.count(T.ten, T.six, 10000, 10006);                    // nixies tick 10,000 → 10,006, the needle creeps
 *   g.lamp('safe', T.safe);                                 // SAFE lights on "Safe."
 *   g.count(T.ten2, T.sixtyFive, 10006, 10050);             // runs up …
 *   g.slam(T.gone, 10065);                                  // … and slams to 10,065 on "Gone." (needle whips, housing judders)
 *   g.lamp('gone', T.gone);
 *   g.pointers(T.hair, [{ v: 10006, color: 'safe' }, { v: 10065, color: 'gone' }]);  // the two positions a hair apart
 *   g.paint(T.line - 0.6, T.line + 0.8);                    // the red line is painted on at 10,065
 *   update(ctx, sub) → g.update(sub.t)
 *
 * Every call takes values or times from the caller (word times, usually).
 * Calls may be made in setup() in any order; update(t) is a pure function of t.
 *
 *   PcGauge.create(cin, { ai?: boolean, spill?: boolean (default true), scale?: number (world units per cm,
 *                           default 1; 0.02 in A's metre room, where the gauge fills room.slots.gauge) }) → Promise<PcGauge>
 *   g.group                 local frame in CENTIMETRES: origin at the housing's BACK centre, +y up, +z out of
 *                           the panel (the front face is at z = GAUGE.d), x right. Size GAUGE.w × GAUGE.h × GAUGE.d.
 *                           With { scale: 0.02 } it is 0.64 × 1.08 × 0.2 m: room.slots.gauge.add(g.group) at the origin.
 *   g.power(t0, dur = 1.2, tOff = Infinity, wake = 0)   dark before t0; the nixies strike (neon flicker) and warm up over
 *                           dur; the dial's lamp warms with them; everything goes dark again from tOff
 *   g.set(t, v)             the reading jumps to v at t (no animation)
 *   g.count(t0, t1, from, to, ease?)   the reading runs from → to between t0 and t1 (the nixies tick through
 *                           every whole number; the needle follows); ease default minJerk
 *   g.slam(t, to, dur = 0.1)   the reading jumps to `to` within dur; the needle whips past it and rings back,
 *                           the nixies blur, the housing judders
 *   g.lamp(name, t0, t1 = Infinity)   'safe' | 'gone' lit from t0 to t1 (the filament strikes with a flicker)
 *   g.paint(t0, t1)         the red line is brushed on at GAUGE.redLine (10,065) from rim inwards between t0 and
 *                           t1, then dries glossy. A no-op on the AI twin (it has no red line).
 *   g.pointers(t0, [{ v, color: 'safe' | 'gone' | hex }], t1 = Infinity)   adjustable set-point flags on the bezel
 *                           at those values, swinging in from 12 o'clock at t0 (gone at t1)
 *   g.hum(t0, t1, amp = 6)  the needle trembles by ±amp sparks between t0 and t1 (a live reading)
 *   g.backlight(t0, level, t1 = Infinity)   the dial's own lamp behind the face (0..1) while powered: a lit dial
 *                           in a dark room
 *   g.kick(t, amp = 600)    a blow: the needle is thrown amp sparks up the scale (to the stop pin) and rings back to
 *                           the reading; the housing judders. ("Gone.")
 *   g.update(t)             call every sub-frame
 *   g.value(t) → number     the reading at t (fractional while running)
 *   g.needle(t) → number    where the needle points at t (in sparks; includes whip and hum)
 *   g.anchor(name) → THREE.Vector3 (local, cm)   'center' | 'top' | 'title' | 'nixies' | 'dial' | 'hub' |
 *                           'needleTip' (at t of the last update) | 'redLine' (mid-stroke) | 'safe' | 'gone'
 *   g.dialPoint(v, r) → THREE.Vector3 (local)    the point on the dial face at value v and radius r (cm; the
 *                           face radius is GAUGE.dial.r): for HUD callouts and brackets (cin.project after
 *                           localToWorld)
 *   g.angleOf(v) → rad      the needle angle for v (0 = 12 o'clock, clockwise positive)
 *   g.light                 the nixies' orange spill (a PointLight inside the group; scale its intensity per shot)
 *
 * Words: PC_GAUGE (builder B's copy.ts block; SETUP, reload to see edits). Colours: PC (palette.ts) plus the
 * SAFE lamp's green below. Owner: builder B. Stable API; it only grows.
 */

// ---------------------------------------------------------------- dimensions (cm)
export const GAUGE = {
  w: 32,
  h: 54,
  d: 10,
  title: { y: 23.4, w: 25, h: 3.8 },
  nixie: { y: 14.2, pitch: 4.7, r: 1.5, glassH: 6.6, digitH: 3.3, count: 5, win: { w: 27.6, h: 10.4, depth: 4.6 } },
  dial: { y: -5, r: 11.4, bezel: 13.0, min: 9000, max: 11000, sweep: (270 * Math.PI) / 180 },
  lamps: { y: -21.2, x: 7.6, r: 1.7 },
  /** the red line's value (src: book; the brief's Facts: 10,065 per 10,000 is prompt critical) */
  redLine: 10065,
} as const;

/** the dial glass's direct-light response: specular, clearcoat and its roughness (low and soft: no glare disc in macro) */
export const DIAL_GLASS = { spec: 0, coat: 0.25, coatRough: 0.22 };

/** the red line's length, as a share of the dial's radius, in from the rim */
export const PAINT_LEN = 0.24;

/** sweep 10 round 4's defect fixes in this hero; `&fix11=0` on the studio URL shows the before */
const FIX11 = !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('fix11') === '0');
/**
 * THE DIAL'S BIG "10,000" stays whole under the needle. The numeral was centred under its tick, so the needle at rest
 * on the red line (10,065, 8.8° right of the tick) lay across its last zero and the dial read "10,00" in every close
 * shot of the hooks; at rest on SAFE's 10,006 it ran through the first of the three zeros. Now the numeral is printed
 * with `right` of its digits standing right of the needle's line at `rest` sparks (1: only the last zero): the needle
 * at `rest` passes between two digits, and on the red line it stands clear of the last. The numeral is never nearer
 * than `clear` (a share of the face's radius) to the needle's left edge at `at` sparks; `needle` is the blade's half
 * width there. `on: false`, or `&fix11=0`, = centred under the tick as before.
 */
export const DIAL_TOP_NUMERAL = { on: FIX11, right: 1, rest: 10006, at: 10065, clear: 0.03, needle: 0.007 };

/** the scale to mount THE GAUGE in A's room (world metres per cm): 0.48 × 0.81 m on room.slots.gauge's 0.62 × 0.86 plate */
export const ROOM_SCALE = 0.015;

/** the SAFE lamp's lens (a signal green; not in the palette because only this lamp uses it) */
export const SAFE_GREEN = '#4FE07A';

/** a power-up's needle wake (power()'s `wake`): the damping of the swing up off the rest pin (0.8: a settle of about
 *  1.5% of the swing, never a bounce) */
export const NEEDLE_WAKE_DAMP = 0.8;

// ---------------------------------------------------------------- deterministic helpers
const h2 = (x: number, y: number, s = 0) => {
  const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
  return v - Math.floor(v);
};
function vnoise2(x: number, y: number, s = 0) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = h2(ix, iy, s), b = h2(ix + 1, iy, s), c = h2(ix, iy + 1, s), d = h2(ix + 1, iy + 1, s);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}
function mkCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const cv = document.createElement('canvas');
  cv.width = Math.max(2, Math.round(w));
  cv.height = Math.max(2, Math.round(h));
  return [cv, cv.getContext('2d', { willReadFrequently: true })!];
}
function mkTexture(cv: HTMLCanvasElement, srgb = true, repeat = false) {
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 16;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.needsUpdate = true;
  return t;
}
const fmt = (n: number) => Math.round(n).toLocaleString('en-US');

let fontsP: Promise<void> | null = null;
function fontsReady() {
  fontsP ??= (async () => {
    await loadFonts();
    await Promise.all(
      ['700 80px "Big Shoulders Display"', '800 80px "Big Shoulders Display"', '500 40px "Martian Mono"', '600 40px "Inter Tight"'].map((f) => document.fonts.load(f)),
    );
  })();
  return fontsP;
}

// ---------------------------------------------------------------- nixie numerals (wire paths)
/** a digit's strokes in a unit box: x −0.5..0.5, y −0.8..0.8 (polylines, dense on arcs) */
type Stroke = [number, number][];
function arc(cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, n = 28): Stroke {
  const out: Stroke = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    out.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  return out;
}
const D2R = Math.PI / 180;
/** the IN-18-like numeral shapes; 6 and 9 share a cathode shape turned over (as real tubes do) */
function digitStrokes(d: number): Stroke[] {
  switch (d) {
    case 0:
      return [arc(0, 0, 0.44, 0.78, 0, Math.PI * 2, 56)];
    case 1:
      return [[[0.04, -0.78], [0.04, 0.78], [-0.24, 0.5]]];
    case 2: {
      const top = arc(0, 0.36, 0.42, 0.42, 160 * D2R, -38 * D2R, 30);
      return [[...top, [-0.44, -0.78], [0.46, -0.78]]];
    }
    case 3: {
      const a = arc(0, 0.4, 0.38, 0.38, 155 * D2R, -90 * D2R, 26);
      const b = arc(0, -0.37, 0.42, 0.41, 90 * D2R, -155 * D2R, 28);
      return [[...a, ...b.slice(1)]];
    }
    case 4:
      return [[[0.18, -0.78], [0.18, 0.78], [-0.46, -0.22], [0.46, -0.22]]];
    case 5: {
      const b = arc(-0.02, -0.33, 0.44, 0.45, 128 * D2R, -150 * D2R, 30);
      return [[[0.4, 0.78], [-0.34, 0.78], [-0.4, 0.06], ...b.slice(1)]];
    }
    case 6: {
      const loop = arc(0, -0.34, 0.42, 0.44, 0, Math.PI * 2, 40);
      const stem = arc(0.62, -0.1, 1.04, 0.86, 128 * D2R, 180 * D2R, 18);
      return [stem, loop];
    }
    case 7:
      return [[[-0.46, 0.78], [0.46, 0.78], [-0.08, -0.78]]];
    case 8:
      return [arc(0, 0.42, 0.34, 0.36, -Math.PI / 2, Math.PI * 1.5, 36), arc(0, -0.36, 0.42, 0.42, Math.PI / 2, Math.PI * 2.5, 40)];
    case 9:
      return digitStrokes(6).map((s) => s.map(([x, y]) => [-x, -y] as [number, number]));
    default:
      return [];
  }
}
/** the front-to-back stack order of the cathodes (as in a real IN-18-type tube) */
const STACK = [1, 6, 2, 7, 5, 0, 4, 9, 8, 3];

function strokeGeometry(strokes: Stroke[], sx: number, sy: number, z: number, radius: number) {
  const geos: THREE.BufferGeometry[] = [];
  for (const s of strokes) {
    const path = new THREE.CurvePath<THREE.Vector3>();
    for (let i = 0; i < s.length - 1; i++) {
      path.add(new THREE.LineCurve3(new THREE.Vector3(s[i][0] * sx, s[i][1] * sy, z), new THREE.Vector3(s[i + 1][0] * sx, s[i + 1][1] * sy, z)));
    }
    geos.push(new THREE.TubeGeometry(path, Math.max(8, (s.length - 1) * 3), radius, 6, false));
  }
  return mergeGeos(geos);
}
function mergeGeos(geos: THREE.BufferGeometry[]) {
  // minimal merge (position, normal, uv; all non-indexed)
  const parts = geos.map((g) => (g.index ? g.toNonIndexed() : g));
  const n = parts.reduce((a, g) => a + g.attributes.position.count, 0);
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  let o = 0;
  for (const g of parts) {
    pos.set(g.attributes.position.array as Float32Array, o * 3);
    nor.set(g.attributes.normal.array as Float32Array, o * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array as Float32Array, o * 2);
    o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return out;
}

// ---------------------------------------------------------------- textures
/** blurred numerals (the neon sheath around a lit cathode): 10 cells in a row */
let glowAtlasP: THREE.CanvasTexture | null = null;
function glowAtlas() {
  if (glowAtlasP) return glowAtlasP;
  const CW = 128, CH = 192;
  const [cv, c] = mkCanvas(CW * 10, CH);
  c.fillStyle = '#000';
  c.fillRect(0, 0, cv.width, cv.height);
  for (let d = 0; d < 10; d++) {
    const ox = d * CW + CW / 2, oy = CH / 2;
    const S = 0.62 * CW, SY = 0.62 * CW;
    c.save();
    c.lineCap = 'round';
    c.lineJoin = 'round';
    for (const [lw, a, blur] of [[16, 0.35, 14], [8, 0.6, 6], [3, 1, 1]] as const) {
      c.strokeStyle = `rgba(255,255,255,${a})`;
      c.lineWidth = lw;
      c.filter = `blur(${blur}px)`;
      for (const s of digitStrokes(d)) {
        c.beginPath();
        s.forEach(([x, y], i) => (i ? c.lineTo(ox + x * S, oy - y * SY) : c.moveTo(ox + x * S, oy - y * SY)));
        c.stroke();
      }
    }
    c.restore();
  }
  glowAtlasP = mkTexture(cv, false);
  return glowAtlasP;
}

/** a honeycomb mesh (the nixie's anode) as an alpha mask, tiling */
let hexP: THREE.CanvasTexture | null = null;
function hexMesh() {
  if (hexP) return hexP;
  const W = 256, H = Math.round(256 * Math.sqrt(3));
  const [cv, c] = mkCanvas(W, H);
  c.fillStyle = '#000';
  c.fillRect(0, 0, W, H);
  c.strokeStyle = '#fff';
  c.lineWidth = 10;
  const r = W / 6;
  const hx = r * 1.5, hy = r * Math.sqrt(3);
  for (let i = -1; i < 6; i++)
    for (let j = -1; j < 4; j++) {
      const x = i * hx, y = j * hy + (i % 2 ? hy / 2 : 0);
      c.beginPath();
      for (let k = 0; k <= 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
        k ? c.lineTo(px, py) : c.moveTo(px, py);
      }
      c.stroke();
    }
  hexP = mkTexture(cv, false, true);
  return hexP;
}

/** enamelled steel: mottled gloss, orange peel, chipped edges showing dark steel */
function enamelTextures(seed: number, base: string) {
  const W = 1024, H = 1024;
  const [cv, c] = mkCanvas(W, H);
  const [rv, r] = mkCanvas(W, H);
  c.fillStyle = base;
  c.fillRect(0, 0, W, H);
  r.fillStyle = 'rgb(105,105,105)';
  r.fillRect(0, 0, W, H);
  const img = c.getImageData(0, 0, W, H), rim = r.getImageData(0, 0, W, H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      const m = vnoise2(x / 90, y / 90, seed) * 0.6 + vnoise2(x / 18, y / 18, seed + 1) * 0.3 + h2(x, y, seed) * 0.1;
      const k = (m - 0.5) * 18;
      img.data[i] += k;
      img.data[i + 1] += k;
      img.data[i + 2] += k;
      const peel = vnoise2(x / 3.2, y / 3.2, seed + 2);
      rim.data[i] = rim.data[i + 1] = rim.data[i + 2] = 80 + 50 * m + 30 * peel;
    }
  c.putImageData(img, 0, 0);
  r.putImageData(rim, 0, 0);
  // chips along the edges (bare dark steel, rough) and a few scuffs
  for (let k = 0; k < 26; k++) {
    const side = Math.floor(h2(k, 1, seed) * 4);
    const u = h2(k, 2, seed) * W;
    const d = 2 + h2(k, 3, seed) * 14;
    const x = side === 0 ? u : side === 1 ? u : side === 2 ? d : W - d;
    const y = side === 0 ? d : side === 1 ? H - d : u;
    const rr = 1.5 + h2(k, 4, seed) * 4;
    c.fillStyle = `rgba(52,56,54,${0.35 + 0.3 * h2(k, 5, seed)})`;
    c.beginPath();
    c.ellipse(x, y, rr * (1 + h2(k, 6, seed)), rr, h2(k, 7, seed) * 3, 0, 6.283);
    c.fill();
    r.fillStyle = 'rgb(220,220,220)';
    r.beginPath();
    r.ellipse(x, y, rr * (1 + h2(k, 6, seed)), rr, h2(k, 7, seed) * 3, 0, 6.283);
    r.fill();
  }
  for (let k = 0; k < 24; k++) {
    c.strokeStyle = `rgba(255,255,255,${0.03 + 0.04 * h2(k, 8, seed)})`;
    c.lineWidth = 1;
    const x = h2(k, 9, seed) * W, y = h2(k, 10, seed) * H, a = h2(k, 11, seed) * 6.28, l = 20 + 90 * h2(k, 12, seed);
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    c.stroke();
  }
  return { map: mkTexture(cv), rough: mkTexture(rv, false) };
}

/** an engraved label plate: black laminate, white core showing through the cut letters, two screws */
function plateTexture(text: string, o: { id: string; w: number; h: number; base?: string; ink?: string; maxSize?: number; screws?: boolean }) {
  const PX = 64; // px per cm
  const W = Math.round(o.w * PX), H = Math.round(o.h * PX);
  const [cv, c] = mkCanvas(W, H);
  c.fillStyle = o.base ?? '#151311';
  c.fillRect(0, 0, W, H);
  // laminate sheen and fine scratches
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(255,255,255,0.07)');
  g.addColorStop(0.5, 'rgba(255,255,255,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.2)');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  for (let k = 0; k < 60; k++) {
    c.strokeStyle = `rgba(255,255,255,${0.02 + 0.04 * h2(k, 21, W)})`;
    c.lineWidth = 1;
    const x = h2(k, 22, W) * W, y = h2(k, 23, W) * H, l = 10 + 50 * h2(k, 24, W);
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + l, y + (h2(k, 25, W) - 0.5) * 6);
    c.stroke();
  }
  const sc = o.screws !== false;
  const pad = sc ? H * 0.95 : H * 0.25;
  const r = fitText(c, text, { x: pad, y: H * 0.1, w: W - pad * 2, h: H * 0.8 }, {
    id: o.id,
    family: 'Big Shoulders Display',
    weight: 800,
    maxSize: o.maxSize ?? H * 0.62,
    minSize: 10,
    upper: true,
    align: 'center',
    valign: 'middle',
    maxLines: 1,
    tracking: 0.08,
    padding: 2,
  });
  // the engraving: a dark cut wall offset up-left, then the white core
  c.save();
  c.fillStyle = 'rgba(0,0,0,0.85)';
  c.translate(-1.5, -1.5);
  drawFitted(c, r);
  c.restore();
  c.fillStyle = o.ink ?? '#ECE8DC';
  drawFitted(c, r);
  // core grain: the router's marks
  c.globalCompositeOperation = 'source-atop';
  for (let k = 0; k < 400; k++) {
    c.fillStyle = `rgba(0,0,0,${0.1 * h2(k, 26, W)})`;
    c.fillRect(h2(k, 27, W) * W, h2(k, 28, W) * H, 2, 1);
  }
  c.globalCompositeOperation = 'source-over';
  if (sc) {
    for (const x of [H * 0.45, W - H * 0.45]) {
      const sr = H * 0.17;
      const gg = c.createRadialGradient(x - sr * 0.3, H / 2 - sr * 0.3, 1, x, H / 2, sr);
      gg.addColorStop(0, '#f2f2f0');
      gg.addColorStop(0.6, '#9a9c9c');
      gg.addColorStop(1, '#3a3b3b');
      c.fillStyle = gg;
      c.beginPath();
      c.arc(x, H / 2, sr, 0, 6.283);
      c.fill();
      c.strokeStyle = 'rgba(20,20,20,0.9)';
      c.lineWidth = sr * 0.22;
      const a = h2(x, 29, W) * 3;
      c.beginPath();
      c.moveTo(x - Math.cos(a) * sr * 0.8, H / 2 - Math.sin(a) * sr * 0.8);
      c.lineTo(x + Math.cos(a) * sr * 0.8, H / 2 + Math.sin(a) * sr * 0.8);
      c.stroke();
    }
  }
  return mkTexture(cv);
}

/** the dial face: cream enamel, the printed scale (9,000 – 11,000 over 270°), the unit line, the maker's print */
function dialTexture(ai: boolean) {
  const S = 2048;
  const [cv, c] = mkCanvas(S, S);
  const R = S / 2;
  const cx = R, cy = R;
  // enamel with a soft radial falloff and mottling
  const g = c.createRadialGradient(cx, cy * 0.9, R * 0.1, cx, cy, R);
  g.addColorStop(0, '#E4DCC4');
  g.addColorStop(0.8, '#D8CEB2');
  g.addColorStop(1, '#BBAF92');
  c.fillStyle = g;
  c.fillRect(0, 0, S, S);
  const img = c.getImageData(0, 0, S, S);
  for (let y = 0; y < S; y += 1)
    for (let x = 0; x < S; x += 1) {
      const i = (y * S + x) * 4;
      const m = (vnoise2(x / 160, y / 160, 3) - 0.5) * 10 + (h2(x, y, 4) - 0.5) * 5;
      img.data[i] += m;
      img.data[i + 1] += m;
      img.data[i + 2] += m * 0.8;
    }
  c.putImageData(img, 0, 0);
  const D = GAUGE.dial;
  const ang = (v: number) => -D.sweep / 2 + ((v - D.min) / (D.max - D.min)) * D.sweep; // 0 = up, clockwise
  const P = (v: number, r: number) => {
    const a = ang(v);
    return [cx + Math.sin(a) * r, cy - Math.cos(a) * r] as const;
  };
  const ink = '#16140F';
  // the scale arc
  c.strokeStyle = ink;
  c.lineWidth = 5;
  c.beginPath();
  c.arc(cx, cy, R * 0.8, -Math.PI / 2 - D.sweep / 2, -Math.PI / 2 + D.sweep / 2);
  c.stroke();
  for (let v: number = D.min; v <= D.max + 0.1; v += 20) {
    const major = v % 500 === 0, mid = v % 100 === 0;
    const r0 = R * 0.8, r1 = R * (major ? 0.9 : mid ? 0.865 : 0.835);
    const [x0, y0] = P(v, r0), [x1, y1] = P(v, r1);
    c.lineWidth = major ? 9 : mid ? 5 : 2.6;
    c.beginPath();
    c.moveTo(x0, y0);
    c.lineTo(x1, y1);
    c.stroke();
  }
  // numerals at the major ticks, upright, inside the arc
  c.fillStyle = ink;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  for (let v: number = D.min; v <= D.max + 0.1; v += 500) {
    const [x, y] = P(v, R * 0.68);
    const big = v === 10000;
    c.font = `800 ${big ? 104 : 84}px "Big Shoulders Display"`;
    if (big && DIAL_TOP_NUMERAL.on) {
      // DIAL_TOP_NUMERAL: `right` digits right of the needle's line at `rest`, and the right edge short of the needle resting at
      // the red line (taken at the numeral's foot, where the leaning blade comes nearest)
      const foot = R * 0.68 - 104 * 0.36;
      const limit = cx + Math.sin(ang(DIAL_TOP_NUMERAL.at)) * foot - (DIAL_TOP_NUMERAL.needle + DIAL_TOP_NUMERAL.clear) * R;
      const edge = Math.min(limit, cx + Math.sin(ang(DIAL_TOP_NUMERAL.rest)) * R * 0.68 + DIAL_TOP_NUMERAL.right * c.measureText('0').width);
      c.textAlign = 'right';
      c.fillText(fmt(v), Math.min(edge, x + c.measureText(fmt(v)).width / 2), y);
      c.textAlign = 'center';
      continue;
    }
    c.fillText(fmt(v), x, y);
  }
  // the two halves of the scale, small caps along the arc
  const arcText = (text: string, v: number, r: number, size: number) => {
    c.save();
    c.font = `700 ${size}px "Big Shoulders Display"`;
    const chars = [...text];
    const widths = chars.map((ch) => c.measureText(ch).width + size * 0.12);
    const total = widths.reduce((a, b) => a + b, 0);
    let a = ang(v) - total / r / 2;
    for (let i = 0; i < chars.length; i++) {
      const w = widths[i];
      const am = a + w / r / 2;
      c.save();
      c.translate(cx + Math.sin(am) * r, cy - Math.cos(am) * r);
      c.rotate(am);
      c.fillText(chars[i], 0, 0);
      c.restore();
      a += w / r;
    }
    c.restore();
  };
  c.fillStyle = 'rgba(22,20,15,0.8)';
  arcText(ai ? PC_GAUGE.aiLow : PC_GAUGE.diesOut, 9500, R * 0.53, 54);
  arcText(ai ? PC_GAUGE.aiHigh : PC_GAUGE.grows, 10500, R * 0.53, 54);
  // the unit line and the maker's print under the hub
  c.fillStyle = ink;
  const u = fitText(c, ai ? PC_GAUGE.aiUnit : PC_GAUGE.dialUnit, { x: R * 0.5, y: R * 1.3, w: R, h: R * 0.16 }, {
    id: `pc/gauge/dial-unit${ai ? '-ai' : ''}`,
    family: 'Big Shoulders Display',
    weight: 800,
    maxSize: 96,
    minSize: 20,
    upper: true,
    align: 'center',
    valign: 'middle',
    maxLines: 1,
    tracking: 0.06,
  });
  drawFitted(c, u);
  c.fillStyle = 'rgba(22,20,15,0.7)';
  const m = fitText(c, PC_GAUGE.maker, { x: R * 0.62, y: R * 1.5, w: R * 0.76, h: R * 0.09 }, {
    id: 'pc/gauge/dial-maker',
    family: 'Martian Mono',
    weight: 500,
    maxSize: 40,
    minSize: 12,
    upper: true,
    align: 'center',
    valign: 'middle',
    maxLines: 1,
  });
  drawFitted(c, m);
  // the hub's mounting ring printed on the face, and a fingerprint smudge
  c.strokeStyle = 'rgba(22,20,15,0.5)';
  c.lineWidth = 3;
  c.beginPath();
  c.arc(cx, cy, R * 0.09, 0, 6.283);
  c.stroke();
  for (let k = 0; k < 18; k++) {
    c.strokeStyle = `rgba(80,70,50,${0.025})`;
    c.lineWidth = 6;
    c.beginPath();
    c.ellipse(R * 1.42, R * 1.36, 40 + k * 7, 28 + k * 5, 0.6, 0, 6.283);
    c.stroke();
  }
  return mkTexture(cv);
}

/** the dial glass's sheen: one soft diagonal streak, a fainter second, a rim catch, a few dust motes */
function sheenTexture() {
  const S = 512;
  const [cv, c] = mkCanvas(S, S);
  c.fillStyle = '#000';
  c.fillRect(0, 0, S, S);
  c.save();
  c.translate(S / 2, S / 2);
  c.rotate(-0.7);
  for (const [x, w, a] of [[-120, 70, 0.12], [-30, 26, 0.07]] as const) {
    const g = c.createLinearGradient(x - w, 0, x + w, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.5, `rgba(255,255,255,${a})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(x - w, -S, w * 2, S * 2);
  }
  c.restore();
  const rim = c.createRadialGradient(S / 2, S / 2, S * 0.44, S / 2, S / 2, S * 0.5);
  rim.addColorStop(0, 'rgba(255,255,255,0)');
  rim.addColorStop(0.8, 'rgba(255,255,255,0.1)');
  rim.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = rim;
  c.fillRect(0, 0, S, S);
  for (let k = 0; k < 60; k++) {
    c.fillStyle = `rgba(255,250,240,${0.1 + 0.2 * h2(k, 51)})`;
    c.fillRect(h2(k, 52) * S, h2(k, 53) * S, 1 + h2(k, 54) * 1.5, 1 + h2(k, 55) * 1.5);
  }
  return mkTexture(cv, false);
}

/**
 * the red line: a hand-brushed enamel stroke in the alpha channel. u (canvas x) runs from the inner end (0) to the
 * rim end (1), where the brush landed: a fat loaded blob there, ragged sides all along, ridges of bristle, and a
 * dry-brush lift-off at the inner end.
 */
function paintTexture() {
  const W = 1024, H = 96;
  const [cv, c] = mkCanvas(W, H);
  c.fillStyle = '#000';
  c.fillRect(0, 0, W, H);
  const half = (x: number) => {
    const u = x / W;
    const load = 0.36 + 0.08 * Math.exp(-(((1 - u) / 0.06) ** 2)) - 0.12 * Math.max(0, 0.12 - u) / 0.12;
    return H * load;
  };
  // the body: ragged edges (noise on each side)
  c.fillStyle = '#fff';
  c.beginPath();
  for (let x = 0; x <= W; x += 4) {
    const y = H / 2 - half(x) * (0.92 + 0.12 * vnoise2(x / 23, 0, 61));
    x ? c.lineTo(x, y) : c.moveTo(x, y);
  }
  for (let x = W; x >= 0; x -= 4) c.lineTo(x, H / 2 + half(x) * (0.92 + 0.12 * vnoise2(x / 19, 3, 62)));
  c.closePath();
  c.fill();
  // bristle ridges and the dry-brush streaks at the lift-off (knocked back out of the body)
  c.globalCompositeOperation = 'destination-out';
  for (let k = 0; k < 26; k++) {
    const y = H / 2 + (h2(k, 63) - 0.5) * H * 0.62;
    const x1 = W * (0.02 + 0.22 * h2(k, 64));
    c.strokeStyle = `rgba(0,0,0,${0.5 + 0.5 * h2(k, 65)})`;
    c.lineWidth = 1 + 2.5 * h2(k, 66);
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(x1, y + (h2(k, 67) - 0.5) * 3);
    c.stroke();
  }
  for (let k = 0; k < 40; k++) {
    const y = H / 2 + (h2(k, 68) - 0.5) * H * 0.7;
    c.strokeStyle = `rgba(0,0,0,${0.08 + 0.12 * h2(k, 69)})`;
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(W * 0.1, y);
    c.lineTo(W * (0.6 + 0.4 * h2(k, 70)), y + (h2(k, 71) - 0.5) * 2);
    c.stroke();
  }
  return mkTexture(cv, false);
}

/**
 * thin clear glass: a black, additive physical material, so only its specular reflections (fresnel-weighted) add.
 * `coat` / `coatRough`: the clearcoat layer (a near-mirror by default; rougher spreads a lamp's highlight thin).
 */
function thinGlass(env: THREE.Texture, k: number, spec = 1, coat = 0.6, coatRough = 0.02) {
  return new THREE.MeshPhysicalMaterial({
    color: '#000000',
    metalness: 0,
    roughness: 0.03,
    envMap: env,
    envMapIntensity: 1.4 * k,
    specularIntensity: spec,
    clearcoat: coat,
    clearcoatRoughness: coatRough,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

// ---------------------------------------------------------------- the timeline
type Ev =
  | { k: 'set'; t: number; v: number }
  | { k: 'count'; t: number; t1: number; from: number; to: number; ease: (u: number) => number }
  | { k: 'slam'; t: number; to: number; dur: number };

interface Span {
  t0: number;
  t1: number;
}

export interface GaugeOpts {
  /** the AI MIND twin: blue title plate, no red line ever */
  ai?: boolean;
  /** the nixies' orange spill light (default true) */
  spill?: boolean;
  /**
   * world units per centimetre (default 1: a centimetre world). In A's metre room use 0.02 (the gauge is then
   * 0.64 × 1.08 m, sized for room.slots.gauge); the group is scaled and the lights' reach and power follow.
   */
  scale?: number;
}

export class PcGauge {
  readonly group = new THREE.Group();
  readonly ai: boolean;
  readonly light: THREE.PointLight;
  /** the housing and everything on it (judders on a slam) */
  private body = new THREE.Group();
  private evs: Ev[] = [];
  private powers: { t0: number; dur: number; off: number; wake: number }[] = [];
  private lamps: Record<'safe' | 'gone', Span[]> = { safe: [], gone: [] };
  private paints: Span[] = [];
  private flags: { t0: number; t1: number; items: { v: number; color: string }[] }[] = [];
  private hums: { t0: number; t1: number; amp: number }[] = [];
  private kicks: { t: number; amp: number }[] = [];
  private backs: { t0: number; t1: number; level: number }[] = [];
  private digitMats: THREE.MeshStandardMaterial[][] = [];
  private glowMats: THREE.ShaderMaterial[] = [];
  private commaMat!: THREE.MeshStandardMaterial;
  private needlePivot = new THREE.Group();
  private lampMats: Record<'safe' | 'gone', { lens: THREE.MeshPhysicalMaterial; bulb: THREE.MeshBasicMaterial; light: THREE.PointLight }> = {} as never;
  private paintU = { uPaint: { value: 0 }, uWet: { value: 0 } };
  private paintMesh?: THREE.Mesh;
  private flagMeshes: THREE.Mesh[] = [];
  private faceMat!: THREE.MeshStandardMaterial;
  private lastNeedle = 10000;
  /** world units per cm */
  readonly k: number;

  private constructor(cin: Cinema, o: GaugeOpts) {
    this.ai = !!o.ai;
    this.k = o.scale ?? 1;
    this.group.scale.setScalar(this.k);
    this.group.add(this.body);
    this.light = new THREE.PointLight(PC.nixie, 0, 60 * this.k, 2);
    this.light.position.set(0, GAUGE.nixie.y, GAUGE.d + GAUGE.nixie.win.depth * 0.6);
    if (o.spill !== false) this.body.add(this.light);
    this.build(cin);
    // take part in A's room shadows: opaque parts cast and receive; glass, glow and additive layers don't
    this.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      const opaque = mats.every((x) => !x.transparent && x.blending === THREE.NormalBlending);
      m.castShadow = opaque;
      m.receiveShadow = opaque;
    });
  }

  static async create(cin: Cinema, o: GaugeOpts = {}) {
    await fontsReady();
    return new PcGauge(cin, o);
  }

  // ------------------------------------------------------------ timeline API
  /** `wake` (s, 0 = off): the needle swings up off its rest pin to the reading, peaking this long after t0 (else it is
   *  on the reading as the tubes strike) */
  power(t0: number, dur = 1.2, tOff = Infinity, wake = 0) {
    this.powers.push({ t0, dur, off: tOff, wake });
    return this;
  }
  set(t: number, v: number) {
    this.evs.push({ k: 'set', t, v });
    this.evs.sort((a, b) => a.t - b.t);
    return this;
  }
  count(t0: number, t1: number, from: number, to: number, ease: (u: number) => number = minJerk) {
    this.evs.push({ k: 'count', t: t0, t1, from, to, ease });
    this.evs.sort((a, b) => a.t - b.t);
    return this;
  }
  slam(t: number, to: number, dur = 0.1) {
    this.evs.push({ k: 'slam', t, to, dur });
    this.evs.sort((a, b) => a.t - b.t);
    return this;
  }
  lamp(name: 'safe' | 'gone', t0: number, t1 = Infinity) {
    this.lamps[name].push({ t0, t1 });
    return this;
  }
  paint(t0: number, t1: number) {
    if (!this.ai) this.paints.push({ t0, t1 });
    return this;
  }
  pointers(t0: number, items: { v: number; color: 'safe' | 'gone' | string }[], t1 = Infinity) {
    this.flags.push({ t0, t1, items: items.map((i) => ({ v: i.v, color: i.color === 'safe' ? SAFE_GREEN : i.color === 'gone' ? PC.red : i.color })) });
    return this;
  }
  hum(t0: number, t1: number, amp = 6) {
    this.hums.push({ t0, t1, amp });
    return this;
  }
  /** the dial's own lamp (behind the face) at `level` (0..1) from t0 to t1, while powered: for a dark room */
  backlight(t0: number, level: number, t1 = Infinity) {
    this.backs.push({ t0, t1, level });
    return this;
  }
  /** a blow at t: the needle is thrown amp sparks up the scale (past the stop if it must) and rings back; the housing judders */
  kick(t: number, amp = 600) {
    this.kicks.push({ t, amp });
    return this;
  }

  /** the reading at t */
  value(t: number): number {
    let v = 10000;
    for (const e of this.evs) {
      if (t < e.t) break;
      if (e.k === 'set') v = e.v;
      else if (e.k === 'count') v = t >= e.t1 ? e.to : e.from + (e.to - e.from) * e.ease(seg(t, e.t, e.t1));
      else {
        const from = v;
        v = t >= e.t + e.dur ? e.to : from + (e.to - from) * seg(t, e.t, e.t + e.dur);
      }
    }
    return v;
  }
  /** where the needle points (sparks): the reading, plus the whip after a slam and any hum */
  needle(t: number): number {
    let v = this.value(t);
    for (const e of this.evs) {
      if (e.k !== 'slam' || t < e.t) continue;
      const from = this.value(e.t - 1e-4);
      v += (e.to - from) * 0.9 * springKick(t, e.t + e.dur * 0.5, 2.6, 0.22);
    }
    for (const k of this.kicks) if (t >= k.t) v += k.amp * springKick(t, k.t, 2.2, 0.32);
    for (const h of this.hums) {
      if (t < h.t0 || t > h.t1) continue;
      const k = Math.min(seg(t, h.t0, h.t0 + 0.4), 1 - seg(t, h.t1 - 0.4, h.t1));
      v += h.amp * k * (Math.sin(t * 23.1) * 0.5 + Math.sin(t * 37.7 + 1) * 0.3 + Math.sin(t * 11.3 + 2) * 0.2);
    }
    return v;
  }
  angleOf(v: number) {
    const D = GAUGE.dial;
    const u = (Math.min(D.max + 60, Math.max(D.min - 60, v)) - D.min) / (D.max - D.min);
    return -D.sweep / 2 + u * D.sweep;
  }
  dialPoint(v: number, r: number) {
    const a = this.angleOf(v);
    return new THREE.Vector3(Math.sin(a) * r, GAUGE.dial.y + Math.cos(a) * r, GAUGE.d + 0.1);
  }
  anchor(name: 'center' | 'top' | 'title' | 'nixies' | 'dial' | 'hub' | 'needleTip' | 'redLine' | 'safe' | 'gone') {
    const z = GAUGE.d;
    switch (name) {
      case 'center':
        return new THREE.Vector3(0, 0, z);
      case 'top':
        return new THREE.Vector3(0, GAUGE.h / 2, z);
      case 'title':
        return new THREE.Vector3(0, GAUGE.title.y, z + 0.3);
      case 'nixies':
        return new THREE.Vector3(0, GAUGE.nixie.y, z + GAUGE.nixie.win.depth / 2);
      case 'dial':
      case 'hub':
        return new THREE.Vector3(0, GAUGE.dial.y, z + 0.6);
      case 'needleTip':
        return this.dialPoint(this.lastNeedle, GAUGE.dial.r * 0.9);
      case 'redLine':
        return this.dialPoint(GAUGE.redLine, GAUGE.dial.r * 0.875);
      case 'safe':
        return new THREE.Vector3(-GAUGE.lamps.x, GAUGE.lamps.y, z + 1);
      case 'gone':
        return new THREE.Vector3(GAUGE.lamps.x, GAUGE.lamps.y, z + 1);
    }
  }

  // ------------------------------------------------------------ per sub-frame
  update(t: number) {
    // power: strike flicker then warm glow
    let pw = 0;
    // the needle's swing up off the rest pin (1 = on the reading)
    let wake = 1;
    for (const p of this.powers) {
      if (t < p.t0 || t >= p.off) continue;
      if (p.wake > 0) wake = Math.min(wake, springStep(t, p.t0, (Math.PI / Math.sqrt(1 - NEEDLE_WAKE_DAMP ** 2)) / (2 * Math.PI * p.wake), NEEDLE_WAKE_DAMP));
      const u = seg(t, p.t0, p.t0 + p.dur);
      const flick = u < 0.55 ? (h2(Math.floor(t * 30), 7) > 0.45 + 0.4 * (1 - u) ? 1 : 0.15) : 1;
      pw = Math.max(pw, (0.25 + 0.75 * minJerk(u)) * flick * (u > 0 ? 1 : 0));
      if (t >= p.off - 0.15) pw *= seg(p.off - t, 0, 0.15);
    }
    // reading → digits
    const v = this.value(t);
    const n = Math.max(0, Math.round(v));
    const s = String(n).padStart(GAUGE.nixie.count, ' ').slice(-GAUGE.nixie.count);
    const slamBlur = this.evs.some((e) => e.k === 'slam' && t >= e.t && t < e.t + e.dur);
    for (let i = 0; i < GAUGE.nixie.count; i++) {
      const ch = s[i];
      const d = ch === ' ' ? -1 : Number(ch);
      // a running count lights a random neighbour for a moment (the cathodes switch, not roll)
      const mats = this.digitMats[i];
      for (let k = 0; k < 10; k++) {
        const lit = k === d ? 1 : slamBlur && h2(k, Math.floor(t * 240) + i, 3) > 0.8 ? 0.6 : 0;
        mats[k].emissiveIntensity = lit * pw * 12;
        mats[k].color.setScalar(lit * pw > 0.05 ? 0.3 : 0.09);
      }
      const gm = this.glowMats[i];
      gm.uniforms.uDigit.value = Math.max(0, d);
      gm.uniforms.uAmt.value = d < 0 ? 0 : pw;
    }
    this.commaMat.emissiveIntensity = n >= 1000 ? pw * 6.5 : 0;
    this.light.intensity = pw * 260 * this.k * this.k;

    // the needle
    const park = GAUGE.dial.min - 40;
    const nv = pw > 0 || this.powers.length === 0 ? park + (this.needle(t) - park) * wake : park;
    this.lastNeedle = nv;
    this.needlePivot.rotation.z = -this.angleOf(nv);
    // dial back-lamp warms with the power
    let back = 0.02;
    for (const b of this.backs) if (t >= b.t0 && t < b.t1) back = Math.max(back, b.level * minJerk(seg(t, b.t0, b.t0 + 0.6)));
    this.faceMat.emissiveIntensity = back * 0.55 * pw;

    // lamps
    for (const name of ['safe', 'gone'] as const) {
      let on = 0;
      for (const sp of this.lamps[name]) {
        if (t < sp.t0 || t >= sp.t1) continue;
        const u = t - sp.t0;
        on = Math.max(on, u < 0.12 ? (h2(Math.floor(t * 60), name === 'safe' ? 11 : 12) > 0.4 ? 1 : 0.2) : 1);
      }
      // a lamp needs the instrument powered (when it has a power schedule at all)
      if (this.powers.length && pw <= 0.02) on = 0;
      const L = this.lampMats[name];
      L.bulb.color.set(name === 'safe' ? SAFE_GREEN : PC.red).multiplyScalar(0.02 + on * 4);
      L.lens.emissiveIntensity = on * 2.4;
      // an unlit lens is dark coloured glass, not a lit one
      L.lens.color.set(name === 'safe' ? SAFE_GREEN : PC.red).multiplyScalar(0.2 + 0.8 * on);
      L.light.intensity = on * 140 * this.k * this.k;
    }

    // the red line
    if (this.paintMesh) {
      let p = 0, wet = 0;
      for (const sp of this.paints) {
        if (t < sp.t0) continue;
        p = Math.max(p, minJerk(seg(t, sp.t0, sp.t1)));
        wet = Math.max(wet, 1 - seg(t, sp.t1, sp.t1 + 3));
      }
      this.paintU.uPaint.value = p;
      this.paintU.uWet.value = wet;
      // the enamel takes the dial lamp's glow through the face (a backlit dial in a dark room)
      (this.paintMesh.material as THREE.MeshPhysicalMaterial).emissiveIntensity = this.faceMat.emissiveIntensity * 1.4;
      this.paintMesh.visible = p > 0;
    }

    // set-point flags
    let fi = 0;
    for (const f of this.flags) {
      if (t < f.t0 || t >= f.t1 + 0.5) continue;
      // swing out from 12 o'clock over 0.7 s; at t1 swing back and away over 0.5 s
      const u = minJerk(seg(t, f.t0, f.t0 + 0.7)) * (1 - minJerk(seg(t, f.t1, f.t1 + 0.5)));
      if (u <= 0.001) continue;
      for (const it of f.items) {
        const m = this.flagMeshes[fi++];
        if (!m) break;
        m.visible = true;
        m.rotation.z = -this.angleOf(10000 + (it.v - 10000) * u) ;
        (m.material as THREE.MeshStandardMaterial).color.set(it.color).multiplyScalar(0.7);
        (m.material as THREE.MeshStandardMaterial).emissive.set(it.color);
      }
    }
    for (; fi < this.flagMeshes.length; fi++) this.flagMeshes[fi].visible = false;

    // judder on a slam
    let j = 0;
    for (const e of this.evs) if (e.k === 'slam' && t >= e.t) j += wobble(t, e.t, 17, 0.09);
    for (const k of this.kicks) if (t >= k.t) j += 2 * wobble(t, k.t, 15, 0.12);
    this.body.position.set(j * 0.05, j * 0.12, 0);
    this.body.rotation.z = j * 0.003;
  }

  // ------------------------------------------------------------ construction
  private build(cin: Cinema) {
    const env = cin.envMap;
    const B = this.body;
    const G = GAUGE;

    // housing
    const en = enamelTextures(this.ai ? 23 : 17, PC.enamel);
    const housing = new THREE.Mesh(
      new RoundedBoxGeometry(G.w, G.h, G.d, 6, 0.8),
      new THREE.MeshPhysicalMaterial({ map: en.map, roughnessMap: en.rough, roughness: 1, metalness: 0, clearcoat: 0.35, clearcoatRoughness: 0.35, envMap: env, envMapIntensity: 0.55 }),
    );
    housing.position.z = G.d / 2;
    B.add(housing);
    // corner screws
    const chrome = new THREE.MeshStandardMaterial({ color: '#c9ccce', metalness: 1, roughness: 0.24, envMap: env, envMapIntensity: 0.75 });
    const screwGeo = new THREE.CylinderGeometry(0.55, 0.6, 0.3, 24);
    screwGeo.rotateX(Math.PI / 2);
    const slotGeo = new THREE.BoxGeometry(0.9, 0.12, 0.1);
    const dark = new THREE.MeshStandardMaterial({ color: '#111', roughness: 0.6 });
    for (const [sx, sy] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
      const s = new THREE.Mesh(screwGeo, chrome);
      s.position.set(sx * (G.w / 2 - 1.5), sy * (G.h / 2 - 1.5), G.d + 0.12);
      B.add(s);
      const sl = new THREE.Mesh(slotGeo, dark);
      sl.position.copy(s.position).add(new THREE.Vector3(0, 0, 0.15));
      sl.rotation.z = h2(sx, sy, 5) * 3;
      B.add(sl);
    }

    // title plate
    const title = this.ai ? PC_GAUGE.aiTitle : PC_GAUGE.title;
    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(G.title.w, G.title.h, 0.3),
      [
        new THREE.MeshStandardMaterial({ color: '#111' }),
        new THREE.MeshStandardMaterial({ color: '#111' }),
        new THREE.MeshStandardMaterial({ color: '#111' }),
        new THREE.MeshStandardMaterial({ color: '#111' }),
        new THREE.MeshPhysicalMaterial({
          map: plateTexture(title, { id: `pc/gauge/title${this.ai ? '-ai' : ''}`, w: G.title.w, h: G.title.h, base: this.ai ? '#1A3E8F' : undefined }),
          roughness: 0.45,
          clearcoat: 0.5,
          envMap: env,
          envMapIntensity: 0.5,
        }),
        new THREE.MeshStandardMaterial({ color: '#111' }),
      ],
    );
    plate.position.set(0, G.title.y, G.d + 0.15);
    B.add(plate);

    this.buildNixies(env, chrome);
    this.buildDial(env, chrome);
    this.buildLamps(env, chrome);
  }

  private buildNixies(env: THREE.Texture, chrome: THREE.Material) {
    const B = this.body;
    const N = GAUGE.nixie;
    const W = N.win;
    const zFront = GAUGE.d;
    // the recessed window: a black box cut into the housing, a chrome trim frame, a back wall
    // (a hooded display box standing proud of the housing face: its back wall sits on the face)
    const recess = new THREE.Group();
    recess.position.set(0, N.y, zFront + W.depth);
    B.add(recess);
    const blackMat = new THREE.MeshStandardMaterial({ color: '#0b0a09', roughness: 0.85, envMap: env, envMapIntensity: 0.1, side: THREE.DoubleSide });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(W.w, W.h), blackMat);
    back.position.z = -W.depth + 0.01;
    recess.add(back);
    for (const [w, h, x, y, ry, rx] of [
      [W.depth, W.h, -W.w / 2, 0, Math.PI / 2, 0],
      [W.depth, W.h, W.w / 2, 0, -Math.PI / 2, 0],
      [W.w, W.depth, 0, W.h / 2, 0, Math.PI / 2],
      [W.w, W.depth, 0, -W.h / 2, 0, -Math.PI / 2],
    ]) {
      const wall = new THREE.Mesh(new THREE.PlaneGeometry(w, h), blackMat);
      wall.position.set(x, y, -W.depth / 2);
      wall.rotation.set(rx, ry, 0);
      recess.add(wall);
    }
    // the frame (four chrome bars with a rounded profile)
    const barH = new THREE.CapsuleGeometry(0.32, W.w, 4, 12);
    barH.rotateZ(Math.PI / 2);
    const barV = new THREE.CapsuleGeometry(0.32, W.h, 4, 12);
    for (const y of [W.h / 2 + 0.25, -W.h / 2 - 0.25]) {
      const b = new THREE.Mesh(barH, chrome);
      b.position.set(0, y, 0.15);
      recess.add(b);
    }
    for (const x of [W.w / 2 + 0.25, -W.w / 2 - 0.25]) {
      const b = new THREE.Mesh(barV, chrome);
      b.position.set(x, 0, 0.15);
      recess.add(b);
    }
    // tubes
    const zTube = -W.depth / 2;
    // thin glass: only its reflections add light (black body, additive), so the envelope reads as clear
    // glass with bright fresnel edges and the room's highlights, never milky
    const glassMat = thinGlass(env, 1.0);
    const getterMat = new THREE.MeshStandardMaterial({ color: '#9aa0a6', metalness: 1, roughness: 0.25, envMap: env, envMapIntensity: 1, transparent: true, opacity: 0.55, depthWrite: false });
    const meshMat = new THREE.MeshStandardMaterial({
      color: '#4a4744',
      metalness: 0.7,
      roughness: 0.45,
      alphaMap: hexMesh(),
      alphaTest: 0.5,
      side: THREE.DoubleSide,
      envMap: env,
      envMapIntensity: 0.4,
    });
    (meshMat.alphaMap as THREE.Texture).repeat.set(8, 9);
    const micaMat = new THREE.MeshStandardMaterial({ color: '#d8d0bc', roughness: 0.5, metalness: 0.2, transparent: true, opacity: 0.7, envMap: env, envMapIntensity: 0.6 });
    const socketMat = new THREE.MeshPhysicalMaterial({ color: PC.bakelite, roughness: 0.4, clearcoat: 0.6, envMap: env, envMapIntensity: 0.4 });
    const pinMat = new THREE.MeshStandardMaterial({ color: '#c9a35a', metalness: 1, roughness: 0.3, envMap: env });

    const digitGeos: THREE.BufferGeometry[] = [];
    const DH = N.digitH;
    for (let d = 0; d < 10; d++) {
      const zi = STACK.indexOf(d);
      digitGeos[d] = strokeGeometry(digitStrokes(d), DH * 0.62, DH / 1.6, 0.5 - zi * 0.11, 0.034);
    }
    const commaGeo = strokeGeometry([[[0.5, -0.74], [0.5, -0.8], [0.44, -0.92]]], DH * 0.62, DH / 1.6, 0.62, 0.05);
    const glassH = N.glassH;
    const cyl = new THREE.CylinderGeometry(N.r, N.r, glassH, 48, 1, true);
    const dome = new THREE.SphereGeometry(N.r, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2);
    const tip = new THREE.ConeGeometry(0.22, 0.6, 16);
    const getter = new THREE.SphereGeometry(N.r * 0.985, 32, 8, Math.PI * 0.15, Math.PI * 0.7, 0, Math.PI * 0.32);
    const anode = new THREE.CylinderGeometry(N.r * 0.82, N.r * 0.82, DH * 1.18, 40, 1, true, -Math.PI / 2, Math.PI);
    const anodeBack = new THREE.PlaneGeometry(N.r * 1.6, DH * 1.18);
    const mica = new THREE.CylinderGeometry(N.r * 0.9, N.r * 0.9, 0.05, 32);
    const socket = new THREE.CylinderGeometry(N.r * 1.12, N.r * 1.18, 1.1, 40);
    const pin = new THREE.CylinderGeometry(0.035, 0.035, 0.9, 6);
    const glowGeo = new THREE.PlaneGeometry(DH * 0.9, DH * 1.35);
    const atlas = glowAtlas();
    for (let i = 0; i < N.count; i++) {
      const tube = new THREE.Group();
      const x = (i - (N.count - 1) / 2) * N.pitch + (i >= 2 ? 0.45 : -0.45) * 0.6;
      tube.position.set(x, -0.6, zTube);
      recess.add(tube);
      const yBase = -glassH / 2 - 0.3;
      const sock = new THREE.Mesh(socket, socketMat);
      sock.position.y = yBase - 0.45;
      tube.add(sock);
      const g = new THREE.Mesh(cyl, glassMat);
      g.renderOrder = 3;
      tube.add(g);
      const dm = new THREE.Mesh(dome, glassMat);
      dm.position.y = glassH / 2;
      dm.renderOrder = 3;
      tube.add(dm);
      const tp = new THREE.Mesh(tip, glassMat);
      tp.position.y = glassH / 2 + N.r + 0.15;
      tp.renderOrder = 3;
      tube.add(tp);
      const gt = new THREE.Mesh(getter, getterMat);
      gt.position.y = glassH / 2;
      gt.rotation.y = Math.PI + (h2(i, 3) - 0.5) * 0.8;
      gt.renderOrder = 2;
      tube.add(gt);
      const an = new THREE.Mesh(anode, meshMat);
      tube.add(an);
      const ab = new THREE.Mesh(anodeBack, meshMat);
      ab.position.z = -N.r * 0.7;
      tube.add(ab);
      for (const y of [DH * 0.62, -DH * 0.62]) {
        const m = new THREE.Mesh(mica, micaMat);
        m.position.y = y;
        tube.add(m);
      }
      // the pins through the glass foot
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        const p = new THREE.Mesh(pin, pinMat);
        p.position.set(Math.cos(a) * N.r * 0.6, -glassH / 2 + 0.3, Math.sin(a) * N.r * 0.6);
        tube.add(p);
      }
      // the cathodes
      const mats: THREE.MeshStandardMaterial[] = [];
      for (let d = 0; d < 10; d++) {
        const m = new THREE.MeshStandardMaterial({ color: '#5a5650', metalness: 0.75, roughness: 0.4, emissive: PC.nixie, emissiveIntensity: 0, envMap: env, envMapIntensity: 0.5 });
        mats.push(m);
        const dm2 = new THREE.Mesh(digitGeos[d], m);
        tube.add(dm2);
      }
      this.digitMats.push(mats);
      if (i === 1) {
        this.commaMat = new THREE.MeshStandardMaterial({ color: '#5a5650', metalness: 0.75, roughness: 0.4, emissive: PC.nixie, emissiveIntensity: 0, envMap: env });
        tube.add(new THREE.Mesh(commaGeo, this.commaMat));
      }
      // the neon sheath glow (additive, the lit numeral blurred)
      const gm = new THREE.ShaderMaterial({
        uniforms: { tAtlas: { value: atlas }, uDigit: { value: 0 }, uAmt: { value: 0 }, uColor: { value: new THREE.Color(PC.nixie) } },
        vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: /* glsl */ `
          uniform sampler2D tAtlas; uniform float uDigit; uniform float uAmt; uniform vec3 uColor; varying vec2 vUv;
          void main(){
            vec2 uv = vec2((uDigit + vUv.x) / 10.0, vUv.y);
            float a = texture2D(tAtlas, uv).r;
            gl_FragColor = vec4(uColor * a * uAmt * 2.2, 1.0);
          }`,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const glow = new THREE.Mesh(glowGeo, gm);
      glow.position.z = 0.0;
      glow.renderOrder = 4;
      tube.add(glow);
      this.glowMats.push(gm);
    }
  }

  private buildDial(env: THREE.Texture, chrome: THREE.Material) {
    const B = this.body;
    const D = GAUGE.dial;
    const z = GAUGE.d;
    const dial = new THREE.Group();
    dial.position.set(0, D.y, z + 0.9);
    B.add(dial);
    // the bezel: a lathe profile (outer lip, a step, the inner chamfer)
    const prof: THREE.Vector2[] = [];
    const pts: [number, number][] = [
      [D.r - 0.1, -0.9],
      [D.r - 0.1, 0.7],
      [D.r + 0.3, 1.25],
      [D.bezel - 0.5, 1.35],
      [D.bezel - 0.05, 1.05],
      [D.bezel, 0.4],
      [D.bezel, 0],
    ];
    for (const [r, y] of pts) prof.push(new THREE.Vector2(r, y));
    const bezel = new THREE.Mesh(new THREE.LatheGeometry(prof, 96), chrome);
    bezel.rotation.x = Math.PI / 2;
    dial.add(bezel);
    // the face (recessed)
    this.faceMat = new THREE.MeshStandardMaterial({ map: dialTexture(this.ai), roughness: 0.82, metalness: 0, envMap: env, envMapIntensity: 0.12, emissive: '#fff4dc', emissiveIntensity: 0 });
    this.faceMat.emissiveMap = this.faceMat.map;
    const face = new THREE.Mesh(new THREE.CircleGeometry(D.r, 96), this.faceMat);
    face.position.z = -0.8;
    dial.add(face);
    // the red line (reactor only): a brushed stroke along the 10,065 radius, revealed from the rim inwards
    if (!this.ai) {
      // a bold enamel stroke from the rim across the scale, stopping short of the numerals (0.95 cm wide; sweep 8: it ran
      // on in over 10,000 and hid the numeral's last 0 whenever the dial was close)
      const len = D.r * PAINT_LEN;
      const geo = new THREE.PlaneGeometry(len, 0.95);
      geo.translate(-len / 2, 0, 0); // x = 0 at the rim end, extends inwards
      const ptex = paintTexture();
      const pm = new THREE.MeshPhysicalMaterial({ color: '#C8231C', emissive: '#7A0804', emissiveIntensity: 0, roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.35, transparent: true, alphaMap: ptex, envMap: env, envMapIntensity: 0.06, depthWrite: false });
      pm.onBeforeCompile = (sh) => {
        sh.uniforms.uPaint = this.paintU.uPaint;
        sh.uniforms.uWet = this.paintU.uWet;
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>\nuniform float uPaint; uniform float uWet;')
          .replace(
            '#include <alphamap_fragment>',
            `#include <alphamap_fragment>
            // vAlphaMapUv.x: 0 inner end → 1 rim end; the brush travels from the rim inwards
            float reach = 1.0 - vAlphaMapUv.x;
            diffuseColor.a *= smoothstep(uPaint * 1.04, uPaint * 1.04 - 0.04, reach);`,
          );
      };
      const pmesh = new THREE.Mesh(geo, pm);
      const a = this.angleOf(GAUGE.redLine);
      const pivot = new THREE.Group();
      pivot.rotation.z = Math.PI / 2 - a;
      pmesh.position.set(D.r * 0.985, 0, -0.78);
      pivot.add(pmesh);
      dial.add(pivot);
      pmesh.renderOrder = 1;
      this.paintMesh = pmesh;
      pmesh.visible = false;
    }
    // set-point flags (riding on the bezel's inner lip): up to 4
    const flagShape = new THREE.Shape();
    flagShape.moveTo(-0.42, 0);
    flagShape.lineTo(0.42, 0);
    flagShape.lineTo(0, -1.1);
    flagShape.closePath();
    const flagGeo = new THREE.ExtrudeGeometry(flagShape, { depth: 0.12, bevelEnabled: false });
    flagGeo.translate(0, D.r - 0.05, 0);
    for (let k = 0; k < 4; k++) {
      const m = new THREE.Mesh(flagGeo, new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.5, emissive: '#fff', emissiveIntensity: 0.08, envMap: env, envMapIntensity: 0.2 }));
      m.position.z = -0.35;
      m.visible = false;
      dial.add(m);
      this.flagMeshes.push(m);
    }
    // the needle: a tapered black blade, a counterweight tail, a chrome hub
    const ns = new THREE.Shape();
    const L = D.r * 0.93, tail = D.r * 0.24;
    ns.moveTo(-0.16, 0);
    ns.lineTo(-0.05, L * 0.97);
    ns.lineTo(0, L);
    ns.lineTo(0.05, L * 0.97);
    ns.lineTo(0.16, 0);
    ns.lineTo(0.12, -tail);
    ns.lineTo(-0.12, -tail);
    ns.closePath();
    const needleMat = new THREE.MeshPhysicalMaterial({ color: '#0a0908', roughness: 0.4, clearcoat: 0.5, envMap: env, envMapIntensity: 0.25 });
    const needle = new THREE.Mesh(new THREE.ExtrudeGeometry(ns, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 1 }), needleMat);
    this.needlePivot.add(needle);
    const cw = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.22, 32), needleMat);
    cw.rotation.x = Math.PI / 2;
    cw.position.set(0, -tail, 0.05);
    this.needlePivot.add(cw);
    this.needlePivot.position.z = -0.45;
    dial.add(this.needlePivot);
    const hub = new THREE.Mesh(new THREE.SphereGeometry(0.75, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), chrome);
    hub.rotation.x = Math.PI / 2;
    hub.position.z = -0.35;
    dial.add(hub);
    // the zero-adjust screw (black Bakelite, slotted) set in the face under the hub, as on every panel meter
    const zs = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.18, 24), new THREE.MeshPhysicalMaterial({ color: PC.bakelite, roughness: 0.35, clearcoat: 0.6, envMap: env, envMapIntensity: 0.3 }));
    zs.rotation.x = Math.PI / 2;
    zs.position.set(0, -D.r * 0.63, -0.7);
    dial.add(zs);
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.08, 0.05), new THREE.MeshBasicMaterial({ color: '#050505' }));
    slot.position.set(0, -D.r * 0.63, -0.6);
    slot.rotation.z = 0.5;
    dial.add(slot);
    // the glass: a gently domed cap with reflections and dust
    // (its env reflection is kept very low: the dome otherwise mirrors a bright box of the environment right
    // over 10,000, where the action is; a painted-in sheen streak and dust carry the glass instead. No mirror-sharp
    // coat either: the tubes' spill and the lamps above made a hot point on the dome that the macro lens blew up
    // into a glare disc over the flags (director r2 note 3); a soft coat spreads them into a faint sheen)
    const glass = new THREE.Mesh(new THREE.SphereGeometry(60, 64, 8, 0, Math.PI * 2, 0, Math.asin((D.r + 0.2) / 60)), thinGlass(env, 0.045, DIAL_GLASS.spec, DIAL_GLASS.coat, DIAL_GLASS.coatRough));
    glass.rotation.x = Math.PI / 2;
    glass.position.z = 0.75 - 60;
    glass.renderOrder = 5;
    dial.add(glass);
    const sheen = new THREE.Mesh(
      new THREE.CircleGeometry(D.r + 0.1, 64),
      new THREE.MeshBasicMaterial({ map: sheenTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.25 }),
    );
    sheen.position.z = 0.7;
    sheen.renderOrder = 6;
    dial.add(sheen);
  }

  private buildLamps(env: THREE.Texture, chrome: THREE.Material) {
    const B = this.body;
    const Lp = GAUGE.lamps;
    for (const name of ['safe', 'gone'] as const) {
      const g = new THREE.Group();
      g.position.set((name === 'safe' ? -1 : 1) * Lp.x, Lp.y, GAUGE.d);
      B.add(g);
      const col = name === 'safe' ? SAFE_GREEN : PC.red;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(Lp.r + 0.25, 0.32, 16, 48), chrome);
      ring.position.z = 0.25;
      g.add(ring);
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(Lp.r + 0.1, Lp.r + 0.3, 0.6, 40), chrome);
      cup.rotation.x = Math.PI / 2;
      cup.position.z = 0.2;
      g.add(cup);
      const bulb = new THREE.MeshBasicMaterial({ color: col });
      const b = new THREE.Mesh(new THREE.SphereGeometry(Lp.r * 0.55, 24, 12), bulb);
      b.position.z = 0.25;
      g.add(b);
      const lensGeo = new THREE.IcosahedronGeometry(Lp.r, 1);
      lensGeo.scale(1, 1, 0.55);
      const lens = new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.12, metalness: 0, transparent: true, opacity: 0.72, flatShading: true, emissive: col, emissiveIntensity: 0.04, clearcoat: 1, envMap: env, envMapIntensity: 1.1 });
      const l = new THREE.Mesh(lensGeo, lens);
      l.position.z = 0.55;
      g.add(l);
      const light = new THREE.PointLight(col, 0, 40 * this.k, 2);
      light.position.set(0, 0, 3);
      g.add(light);
      this.lampMats[name] = { lens, bulb, light };
      // the label plate under it
      const text = name === 'safe' ? PC_GAUGE.lampSafe : PC_GAUGE.lampGone;
      const pw = 9, ph = 2.3;
      const plate = new THREE.Mesh(
        new THREE.BoxGeometry(pw, ph, 0.25),
        new THREE.MeshPhysicalMaterial({ map: plateTexture(text, { id: `pc/gauge/lamp-${name}`, w: pw, h: ph }), roughness: 0.45, clearcoat: 0.5, envMap: env, envMapIntensity: 0.5 }),
      );
      plate.position.set(0, -Lp.r - 2.0, 0.12);
      g.add(plate);
    }
  }
}

/** the reading as the nixies show it (for HUD readouts that must agree with the tubes) */
export const gaugeText = (v: number) => fmt(v);
export { clamp01 };
