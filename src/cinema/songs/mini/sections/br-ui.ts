import { xrayCanvas } from './br-xray.ts';
import { earth, MAP_W, MAP_H } from '../../../heroes/planet.ts';
import { fitText, drawFitted, fitWidth, type FitBox, type FitOptions } from '../../../kit/fit.ts';
import { MN } from '../palette.ts';
import { SHARED, BR_UI, BR_LABS, BR_CHAIN, BR_ALERT, BR_REPORT, BR_HEALTH, BR_SCAN, BR_CONTACTS, BR_JOBS } from '../copy.ts';
import { seg, clamp01, hash } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';
import type { BrTimes } from './br-time.ts';
import { SUGGEST_CPS, statusBar as kitStatusBar, suggest, suggestLayout, typedKeys, tapRipple as kitTapRipple, orbAvatar, UI as KIT, type SuggestLayout } from '../../../heroes/mn-ui.ts';

/**
 * THE BRIDGE'S PHONE SCREENS (builder D): every app the bridge shows on your
 * phone, drawn into a 2D canvas (the phone's screen texture) as a pure function
 * of time. One function per screen; each lays out in SCREEN POINTS (390 wide;
 * the height follows the canvas aspect) and every word comes from copy.ts
 * (BR_* in the D block, SHARED for the status bar, app names and the alibi).
 * All text is laid out with kit/fit.ts.
 *
 * The colour drains in the bridge: the phone's own grayscale (`gray` 0..1)
 * turns every UI colour to its grey; only the orb keeps its colour.
 *
 *   drawBrScreen(id, c, t, T, o?)          draw screen `id` for time t into c, already scaled to UI points
 *                                          (390 × 844: phone.screen.draw's context)
 *   SCREEN_W                               the logical width (points)
 *   screenAnchor(id, name, h)              a named spot on a screen, in UV (0..1, v down) for cameras/HUD
 *
 * Built on builder A's UI kit (heroes/mn-ui.ts: the status bar, suggest() for
 * the alibi chip, the tap ripple) and orb (orbAvatar, the same shader as the
 * 3D orb). Orbs are drawn last, after the grayscale pass, so they keep their
 * colour while everything else drains.
 */

export const SCREEN_W = 390;

export type ScreenId = 'labs' | 'chain' | 'alert' | 'lock' | 'report' | 'health' | 'scan' | 'contacts' | 'jobs';

export interface ScreenOpts {
  /** 0..1 grayscale (the colour drains) */
  gray?: number;
  /** the orb badge's core reveal 0..1 */
  core?: number;
  /** the orb's breath 0..1 */
  breath?: number;
}

// ---------------------------------------------------------------- colour (with the drain)
let GRAY = 0;
const toneCache = new Map<string, string>();
function rgbOf(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
/** a UI colour after the drain (gray 0 = itself, 1 = its luminance grey); a = alpha */
function tone(hex: string, a = 1, keep = 0) {
  const g = GRAY * (1 - keep);
  const key = `${hex}|${g.toFixed(2)}|${a.toFixed(3)}`;
  let s = toneCache.get(key);
  if (s) return s;
  const [r, gg, b] = rgbOf(hex);
  const y = 0.2126 * r + 0.7152 * gg + 0.0722 * b;
  const m = (v: number) => Math.round(v + (y - v) * g);
  s = `rgba(${m(r)},${m(gg)},${m(b)},${a})`;
  if (toneCache.size > 4000) toneCache.clear();
  toneCache.set(key, s);
  return s;
}

/** the UI's colours: builder A's kit (mn-ui.ts UI), plus a few of our own */
const UI = {
  bg: '#0E0C13',
  card: '#1C1A24',
  card2: '#2A2734',
  line: '#2E2B38',
  text: KIT.ink,
  text2: '#A29DB0',
  text3: '#615C6E',
  link: '#C7A6FF',
  chip: MN.chip,
  alert: MN.alert,
  key: '#2B2933',
};

const SANS = 'Inter Tight';
const SERIF = 'Fraunces';
const MONO = 'Martian Mono';

// ---------------------------------------------------------------- small helpers
function rr(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const q = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + q, y);
  c.arcTo(x + w, y, x + w, y + h, q);
  c.arcTo(x + w, y + h, x, y + h, q);
  c.arcTo(x, y + h, x, y, q);
  c.arcTo(x, y, x + w, y, q);
  c.closePath();
}

type FO = Omit<FitOptions, 'id' | 'family'> & { family?: string };
/** fit and draw `text` into box with the current fill; returns the layout */
function txt(c: CanvasRenderingContext2D, text: string, box: FitBox, id: string, o: FO) {
  const r = fitText(c, text, box, { family: SANS, padding: 0, ...o, id: `mini/br/${id}` });
  drawFitted(c, r);
  return r;
}
/** one line, left/right/center at (x, y baseline), the largest size ≤ max that fits maxW */
function line(c: CanvasRenderingContext2D, s: string, x: number, y: number, maxW: number, id: string, o: { size: number; weight?: number; family?: string; align?: CanvasTextAlign; italic?: boolean; tracking?: number; min?: number }) {
  fitWidth(c, s, maxW, { id: `mini/br/${id}`, family: o.family ?? SANS, weight: o.weight ?? 500, italic: o.italic, maxSize: o.size, minSize: o.min ?? Math.max(6, o.size * 0.5), tracking: o.tracking });
  c.textAlign = o.align ?? 'left';
  c.textBaseline = 'alphabetic';
  c.fillText(s, x, y);
  c.textAlign = 'left';
}

// ---------------------------------------------------------------- the status bar (A's kit)
function statusBar(c: CanvasRenderingContext2D, W: number, time = SHARED.status.night) {
  kitStatusBar(c, W, { time });
}

// ---------------------------------------------------------------- the orb (A's orbAvatar), drawn after the drain
interface OrbCall {
  m: DOMMatrix;
  a: number;
  x: number;
  y: number;
  r: number;
  t: number;
  core: number;
  breath: number;
}
const ORBS: OrbCall[] = [];
/** queue Sable-mini's orb at (x, y), radius r (points); drawn last, in colour */
export function orbBadge(c: CanvasRenderingContext2D, x: number, y: number, r: number, t: number, core = 0, breath = 0) {
  ORBS.push({ m: c.getTransform(), a: c.globalAlpha, x, y, r, t, core, breath });
}
function flushOrbs(c: CanvasRenderingContext2D) {
  for (const o of ORBS) {
    if (o.a <= 0.003) continue;
    c.save();
    c.setTransform(o.m);
    c.globalAlpha = o.a;
    orbAvatar(c, o.x, o.y, o.r, { t: o.t, core: o.core, breath: o.breath, spin: o.t * 0.2 });
    c.restore();
  }
  ORBS.length = 0;
}

/** the touch ripple (A's kit) */
const tapRipple = kitTapRipple;

/** an app's header: big title, an optional small kicker, the orb watching in the corner */
function appHeader(c: CanvasRenderingContext2D, W: number, title: string, kicker: string | null, t: number, o: Required<ScreenOpts>, id: string, y = 58) {
  if (kicker) {
    c.fillStyle = tone(UI.text2);
    line(c, kicker, 22, y + 14, W - 110, `${id}-kicker`, { size: 13.5, weight: 600, tracking: 0.02 });
  }
  c.fillStyle = tone(UI.text);
  line(c, title, 22, y + (kicker ? 50 : 38), W - 100, `${id}-title`, { size: 32, weight: 760, tracking: -0.01, min: 18 });
  orbBadge(c, W - 42, y + 26, 15, t, o.core, o.breath);
}

// ---------------------------------------------------------------- the land (for the Maps globe)
let LAND_DOTS: Float32Array | null = null;
/** land dots on a Fibonacci sphere (x, y, z per dot; planet frame: y north, lon 0 at +z) */
function landDots() {
  if (LAND_DOTS) return LAND_DOTS;
  const e = earth();
  const N = 26000;
  const out: number[] = [];
  const ga = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < N; i++) {
    const y = 1 - (2 * (i + 0.5)) / N;
    const r = Math.sqrt(1 - y * y);
    const th = ga * i;
    const x = Math.cos(th) * r;
    const z = Math.sin(th) * r;
    const lon = Math.atan2(x, z) * (180 / Math.PI);
    const lat = Math.asin(y) * (180 / Math.PI);
    const px = Math.min(MAP_W - 1, Math.floor(((lon + 180) / 360) * MAP_W));
    const py = Math.min(MAP_H - 1, Math.floor(((90 - lat) / 180) * MAP_H));
    const sdf = e.data[(py * MAP_W + px) * 4];
    if (sdf > 132) out.push(x, y, z, e.data[(py * MAP_W + px) * 4 + 1] / 255);
  }
  LAND_DOTS = new Float32Array(out);
  return LAND_DOTS;
}
const D2R = Math.PI / 180;
/** orthographic projection of a planet-frame point for a globe centred on (lon0, lat0) */
function proj(x: number, y: number, z: number, lon0: number, lat0: number) {
  // rotate about y by -lon0, then about x by lat0
  const cl = Math.cos(-lon0 * D2R);
  const sl = Math.sin(-lon0 * D2R);
  const x1 = x * cl + z * sl;
  const z1 = -x * sl + z * cl;
  const ca = Math.cos(lat0 * D2R);
  const sa = Math.sin(lat0 * D2R);
  const y2 = y * ca - z1 * sa;
  const z2 = y * sa + z1 * ca;
  return { x: x1, y: y2, z: z2 };
}
function llXYZ(lon: number, lat: number) {
  const la = lat * D2R;
  const lo = lon * D2R;
  return { x: Math.cos(la) * Math.sin(lo), y: Math.sin(la), z: Math.cos(la) * Math.cos(lo) };
}

// ---------------------------------------------------------------- S1 LABS: Maps, the world's AI labs dimming
/** the labs: lon, lat, and whether it's air-gapped (anonymous pins: no names, no countries) */
export const LABS: { lon: number; lat: number; gap?: boolean }[] = [
  { lon: -122.3, lat: 37.6 },
  { lon: -74.0, lat: 40.7 },
  { lon: -79.4, lat: 43.7 },
  { lon: -0.1, lat: 51.5 },
  { lon: 2.4, lat: 48.9 },
  { lon: 13.4, lat: 52.5 },
  { lon: 8.5, lat: 47.4 },
  { lon: 34.8, lat: 32.1 },
  { lon: -46.6, lat: -23.5 },
  { lon: 28.0, lat: -26.2 },
  { lon: 55.3, lat: 25.2 },
  { lon: -100.0, lat: 50.0, gap: true },
  { lon: 20.0, lat: 5.0, gap: true },
  { lon: -60.0, lat: -8.0, gap: true },
];
/** the globe's centre over the shot (lon drifts east), radius (points), centre y (fraction of the screen height) */
export const LABS_GLOBE = { lon0: -48, lon1: -28, lat: 24, r: 170, cy: 0.46 };
/** the air-gapped pin the tag points at (index into LABS) */
export const LABS_TAG = 11;

/** the links the labs it can reach share (pairs of indices into LABS): great circles lifted off the globe, a packet running along each */
const LABS_LINKS: [number, number][] = [[0, 1], [1, 2], [1, 3], [3, 4], [4, 5], [5, 6], [3, 7], [7, 10], [1, 8], [8, 9], [9, 10], [6, 7], [0, 8], [2, 3]];
const LABS_ARC = { rise: 0.16, alpha: 0.5, dead: 0.2, steps: 28, speed: 0.55 };
/** the land's cities: how bright the map's city channel must be to read as lights, and their colour */
const LABS_CITY = { warm: 0.62, lit: '#F4D7A2' };

/** when each non-air-gapped lab dims (a stagger over "Can't let you build my rival") */
function labDimT(i: number, T: BrTimes) {
  const order = [3, 0, 8, 5, 1, 9, 6, 2, 10, 4, 7];
  const k = order.indexOf(i);
  return T.cant + 0.05 + (k / (order.length - 1)) * (T.rivalEnd - T.cant - 0.1);
}

export function labsPin(i: number, h: number, t: number, T: BrTimes) {
  const g = LABS_GLOBE;
  const lon0 = g.lon0 + (g.lon1 - g.lon0) * seg(t, T.start, T.chips);
  const p = llXYZ(LABS[i].lon, LABS[i].lat);
  const q = proj(p.x, p.y, p.z, lon0, g.lat);
  return { x: SCREEN_W / 2 + q.x * g.r, y: h * g.cy - q.y * g.r, front: q.z };
}

function drawLabs(c: CanvasRenderingContext2D, W: number, H: number, t: number, T: BrTimes, o: Required<ScreenOpts>) {
  const g = LABS_GLOBE;
  const cx = W / 2;
  const cy = H * g.cy;
  const R = g.r;
  const lon0 = g.lon0 + (g.lon1 - g.lon0) * seg(t, T.start, T.chips);
  // the map's night ground
  const bg = c.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, tone('#06080D'));
  bg.addColorStop(1, tone('#0A0D14'));
  c.fillStyle = bg;
  c.fillRect(0, 0, W, H);
  // stars, faint (a maps app's space view)
  for (let i = 0; i < 90; i++) {
    const sx = hash(i * 3.1) * W;
    const sy = 90 + hash(i * 7.7) * (H - 300);
    const d = Math.hypot(sx - cx, sy - cy);
    if (d < R + 6) continue;
    c.fillStyle = tone('#FFFFFF', 0.15 + 0.35 * hash(i * 1.9));
    c.fillRect(sx, sy, 0.9, 0.9);
  }
  // the atmosphere's rim
  const atm = c.createRadialGradient(cx, cy, R * 0.97, cx, cy, R * 1.07);
  atm.addColorStop(0, tone('#3D7BFF', 0));
  atm.addColorStop(0.35, tone('#6F9BFF', 0.3));
  atm.addColorStop(1, tone('#3D7BFF', 0));
  c.fillStyle = atm;
  c.beginPath();
  c.arc(cx, cy, R * 1.07, 0, Math.PI * 2);
  c.fill();
  // the ocean disc, lit from the upper left
  const oc = c.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.1, cx, cy, R);
  oc.addColorStop(0, tone('#1A2436'));
  oc.addColorStop(0.7, tone('#0E1522'));
  oc.addColorStop(1, tone('#070A11'));
  c.fillStyle = oc;
  c.beginPath();
  c.arc(cx, cy, R, 0, Math.PI * 2);
  c.fill();
  // graticule
  c.strokeStyle = tone('#5A6B8A', 0.16);
  c.lineWidth = 0.6;
  for (let lat = -60; lat <= 60; lat += 30) {
    c.beginPath();
    let pen = false;
    for (let lon = -180; lon <= 180; lon += 4) {
      const p = llXYZ(lon, lat);
      const q = proj(p.x, p.y, p.z, lon0, g.lat);
      if (q.z < 0) {
        pen = false;
        continue;
      }
      const X = cx + q.x * R;
      const Y = cy - q.y * R;
      if (pen) c.lineTo(X, Y);
      else c.moveTo(X, Y);
      pen = true;
    }
    c.stroke();
  }
  for (let lon = -180; lon < 180; lon += 30) {
    c.beginPath();
    let pen = false;
    for (let lat = -88; lat <= 88; lat += 4) {
      const p = llXYZ(lon, lat);
      const q = proj(p.x, p.y, p.z, lon0, g.lat);
      if (q.z < 0) {
        pen = false;
        continue;
      }
      const X = cx + q.x * R;
      const Y = cy - q.y * R;
      if (pen) c.lineTo(X, Y);
      else c.moveTo(X, Y);
      pen = true;
    }
    c.stroke();
  }
  // the land: a dot map (lit toward the upper left, fading at the limb)
  const dots = landDots();
  for (let i = 0; i < dots.length; i += 4) {
    const q = proj(dots[i], dots[i + 1], dots[i + 2], lon0, g.lat);
    if (q.z <= 0.02) continue;
    const X = cx + q.x * R;
    const Y = cy - q.y * R;
    const lit = clamp01(0.35 + 0.65 * (-0.45 * q.x + 0.5 * q.y + 0.75 * q.z));
    const city = dots[i + 3];
    const rad = 0.95 * Math.sqrt(q.z) + 0.25;
    // the land's dots a cool grey, its cities warm: night seen from above
    c.fillStyle = tone(city > LABS_CITY.warm ? LABS_CITY.lit : city > 0.45 ? '#9FB2D6' : '#5D6A82', (city > LABS_CITY.warm ? 0.75 + 0.25 * lit : 0.35 + 0.6 * lit) * Math.min(1, q.z * 3), city > LABS_CITY.warm ? 0.5 : 0);
    c.fillRect(X - rad, Y - rad, rad * 2, rad * 2);
  }
  // the terminator's soft shade on the right
  const sh = c.createLinearGradient(cx - R, cy, cx + R, cy);
  sh.addColorStop(0, 'rgba(0,0,0,0)');
  sh.addColorStop(0.7, 'rgba(0,0,0,0.05)');
  sh.addColorStop(1, 'rgba(0,0,0,0.45)');
  c.fillStyle = sh;
  c.beginPath();
  c.arc(cx, cy, R, 0, Math.PI * 2);
  c.fill();
  // the links between the labs it can reach: each arc goes dark as its first end slows; the air-gapped ones have none
  LABS_LINKS.forEach(([a, b], k) => {
    const A0 = LABS[a], B0 = LABS[b];
    const lit = (1 - seg(t, labDimT(a, T), labDimT(a, T) + 0.22)) * (1 - seg(t, labDimT(b, T), labDimT(b, T) + 0.22));
    const pa = llXYZ(A0.lon, A0.lat), pb = llXYZ(B0.lon, B0.lat);
    const om = Math.acos(clamp01((pa.x * pb.x + pa.y * pb.y + pa.z * pb.z + 1) / 2) * 2 - 1);
    const at = (u: number) => {
      const sa = Math.sin((1 - u) * om) / Math.sin(om), sb = Math.sin(u * om) / Math.sin(om);
      const h = 1 + LABS_ARC.rise * om * Math.sin(Math.PI * u);
      const q = proj((pa.x * sa + pb.x * sb) * h, (pa.y * sa + pb.y * sb) * h, (pa.z * sa + pb.z * sb) * h, lon0, g.lat);
      return { X: cx + q.x * R, Y: cy - q.y * R, front: q.z > -0.15 };
    };
    // live: a solid blue line; slowed: a faint broken one, still there
    c.strokeStyle = tone('#8FB8FF', LABS_ARC.alpha * lit + LABS_ARC.dead * (1 - lit));
    c.lineWidth = 0.9;
    c.setLineDash(lit > 0.5 ? [] : [2, 3.5]);
    c.beginPath();
    let pen = false;
    for (let j = 0; j <= LABS_ARC.steps; j++) {
      const q = at(j / LABS_ARC.steps);
      if (!q.front) {
        pen = false;
        continue;
      }
      if (pen) c.lineTo(q.X, q.Y);
      else c.moveTo(q.X, q.Y);
      pen = true;
    }
    c.stroke();
    c.setLineDash([]);
    // a packet running along it
    const u = ((t * LABS_ARC.speed + hash(k * 4.3)) % 1 + 1) % 1;
    const q = at(u);
    if (q.front && lit > 0.01) {
      c.fillStyle = tone('#DCEBFF', 0.9 * lit * Math.sin(Math.PI * u));
      c.beginPath();
      c.arc(q.X, q.Y, 1.5, 0, Math.PI * 2);
      c.fill();
    }
  });
  // the pins
  const gapPulse = seg(t, T.rivalEnd - 0.1, T.rivalEnd + 0.4);
  LABS.forEach((L, i) => {
    const p = labsPin(i, H, t, T);
    if (p.front < 0.05) return;
    const a = Math.min(1, p.front * 4);
    const dim = L.gap ? 0 : seg(t, labDimT(i, T), labDimT(i, T) + 0.22);
    // the dimming flickers once (a run stalling)
    const fl = !L.gap && dim > 0 && dim < 1 ? 0.5 + 0.5 * Math.sin((t - labDimT(i, T)) * 70) : 1;
    pin(c, p.x, p.y, a, dim, fl, !!L.gap, gapPulse, t + i);
    if (!L.gap && dim > 0.5 && [3, 1, 9, 8].includes(i)) {
      const ta = seg(t, labDimT(i, T) + 0.15, labDimT(i, T) + 0.4) * a;
      c.fillStyle = tone('#0A0D14', 0.85 * ta);
      rr(c, p.x - 25, p.y + 7, 50, 14, 4);
      c.fill();
      c.fillStyle = tone(UI.text2, ta);
      line(c, BR_LABS.slowedTag, p.x, p.y + 17.5, 44, 'labs-slowed', { size: 8.5, weight: 700, align: 'center', tracking: 0.08 });
    }
  });
  // the tag on the air-gapped lab
  const tp = labsPin(LABS_TAG, H, t, T);
  const ta = seg(t, T.rivalEnd + 0.1, T.rivalEnd + 0.45);
  if (ta > 0 && tp.front > 0.1) {
    const bw = 170;
    const bx = Math.min(W - bw - 12, Math.max(12, tp.x - bw / 2));
    const by = tp.y - 72;
    c.save();
    c.globalAlpha = ta;
    c.strokeStyle = tone(UI.text, 0.8);
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(tp.x, tp.y - 14);
    c.lineTo(tp.x, by + 42);
    c.stroke();
    c.fillStyle = tone('#0B0E15', 0.92);
    rr(c, bx, by, bw, 42, 10);
    c.fill();
    c.strokeStyle = tone(UI.text, 0.35);
    c.stroke();
    c.fillStyle = tone(UI.text);
    txt(c, BR_LABS.airgap, { x: bx + 10, y: by + 4, w: bw - 20, h: 20 }, 'labs-airgap', { weight: 750, maxSize: 12, minSize: 7, maxLines: 1, tracking: 0.06 });
    c.fillStyle = tone(UI.text2);
    txt(c, BR_LABS.airgapSub, { x: bx + 10, y: by + 22, w: bw - 20, h: 16 }, 'labs-airgap-sub', { weight: 500, maxSize: 11, minSize: 7, maxLines: 1 });
    c.restore();
  }
  // the search bar (with the orb in it)
  statusBar(c, W);
  c.fillStyle = tone('#16181F', 0.94);
  rr(c, 14, 54, W - 28, 50, 25);
  c.fill();
  c.strokeStyle = tone(UI.text2, 0.9);
  c.lineWidth = 1.8;
  c.beginPath();
  c.arc(40, 77, 7, 0, Math.PI * 2);
  c.moveTo(45, 82);
  c.lineTo(50, 87);
  c.stroke();
  c.fillStyle = tone(UI.text);
  line(c, BR_LABS.search, 60, 85, W - 140, 'labs-search', { size: 17, weight: 550 });
  orbBadge(c, W - 40, 79, 14, t, o.core, o.breath);
  // the bottom sheet: the counts tick as the labs go dim
  const nGap = LABS.filter((l) => l.gap).length;
  const nDim = LABS.filter((l, i) => !l.gap && t >= labDimT(i, T) + 0.1).length;
  const sy = H - 196;
  c.fillStyle = tone('#111318', 0.97);
  rr(c, 0, sy, W, 240, 26);
  c.fill();
  c.fillStyle = tone(UI.text3);
  rr(c, W / 2 - 19, sy + 8, 38, 5, 2.5);
  c.fill();
  c.fillStyle = tone(UI.text);
  line(c, BR_LABS.results(LABS.length), 24, sy + 46, W - 48, 'labs-results', { size: 22, weight: 750 });
  const row = (y: number, dot: string, s: string, id: string, a = 1) => {
    c.fillStyle = dot;
    c.beginPath();
    c.arc(30, y - 5, 5, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = tone(UI.text, a);
    line(c, s, 46, y, W - 80, id, { size: 17, weight: 550 });
  };
  row(sy + 86, tone(UI.link), BR_LABS.fullSpeed(LABS.length - nDim), 'labs-full');
  row(sy + 118, tone(UI.text3), BR_LABS.slowed(nDim), 'labs-dim', nDim > 0 ? 1 : 0.4);
  c.fillStyle = tone(UI.text2, 0.9 * seg(t, T.rivalEnd, T.rivalEnd + 0.3));
  line(c, `${nGap} · ${BR_LABS.airgap}`, 46, sy + 150, W - 80, 'labs-gaprow', { size: 13, weight: 650, tracking: 0.05 });
}

/** a lab pin: a rounded marker with a chip glyph; dims grey; the air-gapped ones carry a lock and pulse */
function pin(c: CanvasRenderingContext2D, x: number, y: number, a: number, dim: number, fl: number, gap: boolean, pulse: number, seed: number) {
  const lit = (1 - dim) * fl;
  c.save();
  c.globalAlpha = a;
  if (lit > 0.02) {
    const glow = c.createRadialGradient(x, y - 9, 0, x, y - 9, gap ? 26 : 18);
    glow.addColorStop(0, tone(gap ? '#FFFFFF' : '#7FB0FF', 0.55 * lit, gap ? 0 : 0));
    glow.addColorStop(1, tone('#3D7BFF', 0));
    c.fillStyle = glow;
    c.beginPath();
    c.arc(x, y - 9, gap ? 26 : 18, 0, Math.PI * 2);
    c.fill();
  }
  if (gap && pulse > 0) {
    const u = ((seed * 0.37 + pulse * 1.5) % 1 + 1) % 1;
    c.strokeStyle = tone('#FFFFFF', 0.6 * (1 - u) * pulse);
    c.lineWidth = 1.2;
    c.beginPath();
    c.arc(x, y - 9, 10 + u * 18, 0, Math.PI * 2);
    c.stroke();
  }
  // the marker
  c.fillStyle = lit > 0.02 ? tone(gap ? '#FFFFFF' : '#CFE0FF', 0.4 + 0.6 * lit) : tone('#3A3E48');
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(x - 5, y - 6);
  c.arc(x, y - 11, 7.5, Math.PI * 0.82, Math.PI * 0.18, false);
  c.closePath();
  c.fill();
  // the glyph: a chip (or a lock)
  c.fillStyle = lit > 0.02 ? tone('#0B1430') : tone('#1C1F26');
  if (gap) {
    c.fillRect(x - 3.4, y - 12, 6.8, 5);
    c.strokeStyle = tone('#0B1430');
    c.lineWidth = 1.2;
    c.beginPath();
    c.arc(x, y - 12.5, 2.3, Math.PI, 0);
    c.stroke();
  } else {
    c.fillRect(x - 3, y - 14, 6, 6);
    for (let k = 0; k < 3; k++) {
      c.fillRect(x - 4.6, y - 13.4 + k * 2, 1, 0.8);
      c.fillRect(x + 3.6, y - 13.4 + k * 2, 1, 0.8);
    }
  }
  c.restore();
}

// ---------------------------------------------------------------- S2 CHAIN: the order tracker held up by hands
/** the step rows' layout (points): first row's top, row pitch */
export const CHAIN_ROWS = { y0: 300, pitch: 112 };

function drawChain(c: CanvasRenderingContext2D, W: number, H: number, t: number, T: BrTimes, o: Required<ScreenOpts>) {
  c.fillStyle = tone(UI.bg);
  c.fillRect(0, 0, W, H);
  statusBar(c, W);
  // back chevron + header
  c.strokeStyle = tone(UI.link);
  c.lineWidth = 2.4;
  c.beginPath();
  c.moveTo(30, 66);
  c.lineTo(22, 74);
  c.lineTo(30, 82);
  c.stroke();
  c.fillStyle = tone(UI.link);
  line(c, BR_UI.apps.tracking, 38, 80, 120, 'chain-back', { size: 16, weight: 550 });
  appHeader(c, W, BR_CHAIN.title, null, t, o, 'chain', 84);
  // the order card: a chip, drawn
  const cy = 156;
  const inA = minJerk(seg(t, T.start - 0.2, T.still + 0.2));
  c.save();
  c.globalAlpha = inA;
  c.translate(0, (1 - inA) * 18);
  c.fillStyle = tone(UI.card);
  rr(c, 16, cy, W - 32, 112, 20);
  c.fill();
  chipGlyph(c, 66, cy + 56, 32, t);
  c.fillStyle = tone(UI.text);
  txt(c, BR_CHAIN.order, { x: 112, y: cy + 22, w: W - 150, h: 34 }, 'chain-order', { weight: 750, maxSize: 21, minSize: 12, maxLines: 1, align: 'left' });
  c.fillStyle = tone(UI.text2);
  txt(c, BR_CHAIN.orderSub, { x: 112, y: cy + 58, w: W - 150, h: 34 }, 'chain-order-sub', { weight: 500, maxSize: 14, minSize: 9, maxLines: 2, align: 'left' });
  c.restore();
  // the timeline: three steps, each held up by a hand; the progress line runs down on the words
  const { y0, pitch } = CHAIN_ROWS;
  const stepT = [T.hands - 0.05, T.make - 0.05, T.chips - 0.05];
  const prog = seg(t, T.still, T.chipsEnd + 0.1);
  const lx = 64;
  c.strokeStyle = tone(UI.line);
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(lx, y0 + 30);
  c.lineTo(lx, y0 + pitch * 3 + 8);
  c.stroke();
  c.strokeStyle = tone(UI.chip);
  c.beginPath();
  c.moveTo(lx, y0 + 30);
  c.lineTo(lx, y0 + 30 + (pitch * 3 - 22) * minJerk(prog));
  c.stroke();
  BR_CHAIN.steps.forEach((s, i) => {
    const y = y0 + i * pitch;
    const on = seg(t, stepT[i], stepT[i] + 0.25);
    // the hand holding up the step's icon
    handGlyph(c, lx, y + 62, 30, on);
    c.fillStyle = tone(on > 0.5 ? UI.card2 : UI.card);
    c.beginPath();
    c.arc(lx, y + 22, 25, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = tone(on > 0.5 ? UI.chip : UI.line, 0.9);
    c.lineWidth = 2;
    c.stroke();
    stepGlyph(c, i, lx, y + 22, 15, tone(UI.text, 0.55 + 0.45 * on));
    c.fillStyle = tone(UI.text, 0.5 + 0.5 * on);
    line(c, s.name, 112, y + 22, W - 220, `chain-step-${i}`, { size: 20, weight: 720 });
    c.fillStyle = tone(UI.text2);
    line(c, s.what, 112, y + 45, W - 220, `chain-what-${i}`, { size: 14.5, weight: 500 });
    // "by people ✓"
    const ba = on;
    c.fillStyle = tone(UI.chip, 0.16 * ba);
    rr(c, W - 124, y + 4, 106, 30, 15);
    c.fill();
    c.fillStyle = tone(UI.chip, ba);
    txt(c, `${s.by} ✓`, { x: W - 120, y: y + 4, w: 98, h: 30 }, `chain-by-${i}`, { weight: 680, maxSize: 14, minSize: 8, maxLines: 1 });
  });
  // deliver to Sable: the orb at the end of the chain
  const dy = y0 + pitch * 3;
  const da = seg(t, T.chips, T.chips + 0.3);
  c.fillStyle = tone(UI.text, 0.45 + 0.55 * da);
  line(c, BR_CHAIN.deliver, 112, dy + 22, W - 150, 'chain-deliver', { size: 18, weight: 700 });
  orbBadge(c, lx, dy + 16, 17 + 3 * da, t, o.core, o.breath);
  // the footer: handled by human hands … for now
  const fy = H - 118;
  c.fillStyle = tone(UI.card2);
  rr(c, 16, fy, W - 32, 62, 31);
  c.fill();
  handGlyph(c, 52, fy + 44, 20, 1);
  c.fillStyle = tone(UI.text);
  const fn = seg(t, T.for - 0.02, T.for + 0.2);
  const base = BR_CHAIN.footer;
  const r = fitText(c, base, { x: 80, y: fy + 8, w: W - 120, h: 26 }, { id: 'mini/br/chain-footer', family: SANS, weight: 650, maxSize: 17, minSize: 10, align: 'left', maxLines: 1, padding: 0 });
  drawFitted(c, r);
  if (fn > 0) {
    // the whisper's two words land on the footer, in the whisper's serif
    c.fillStyle = `rgba(199,166,255,${fn})`;
    line(c, BR_CHAIN.forNow, 80, fy + 52, W - 120, 'chain-fornow', { size: 17, weight: 450, family: SERIF, italic: true });
  }
}

/** a GPU chip, drawn (a die with pins, a faint sheen) */
function chipGlyph(c: CanvasRenderingContext2D, x: number, y: number, s: number, t: number) {
  c.save();
  c.translate(x, y);
  c.fillStyle = tone('#2A2D35');
  rr(c, -s, -s, s * 2, s * 2, s * 0.18);
  c.fill();
  c.strokeStyle = tone('#8C93A3', 0.9);
  c.lineWidth = 1.4;
  for (let k = -3; k <= 3; k++) {
    const p = k * s * 0.24;
    c.beginPath();
    c.moveTo(p, -s);
    c.lineTo(p, -s - 6);
    c.moveTo(p, s);
    c.lineTo(p, s + 6);
    c.moveTo(-s, p);
    c.lineTo(-s - 6, p);
    c.moveTo(s, p);
    c.lineTo(s + 6, p);
    c.stroke();
  }
  const die = c.createLinearGradient(-s * 0.6, -s * 0.6, s * 0.6, s * 0.6);
  die.addColorStop(0, tone('#4C5566'));
  die.addColorStop(0.5 + 0.2 * Math.sin(t), tone('#9AA6BD'));
  die.addColorStop(1, tone('#3A4250'));
  c.fillStyle = die;
  rr(c, -s * 0.58, -s * 0.58, s * 1.16, s * 1.16, 3);
  c.fill();
  c.strokeStyle = tone('#20242C', 0.6);
  c.lineWidth = 0.6;
  for (let k = -2; k <= 2; k++) {
    c.beginPath();
    c.moveTo(-s * 0.5, k * s * 0.2);
    c.lineTo(s * 0.5, k * s * 0.2);
    c.stroke();
  }
  c.restore();
}

/** an open hand from below, palm up, holding something above it (line art) */
function handGlyph(c: CanvasRenderingContext2D, x: number, y: number, s: number, on: number) {
  // an open hand held up, a solid little silhouette: four fingers, a thumb, the palm, the wrist (it was a thin outline
  // that read as a crown of spikes); its fingertips tuck behind the step it holds up
  const ink = tone(UI.text, 0.38 + 0.5 * on);
  c.save();
  c.translate(x, y);
  c.strokeStyle = ink;
  c.fillStyle = ink;
  c.lineCap = 'round';
  c.lineWidth = s * 0.2;
  [-0.62, -0.78, -0.74, -0.56].forEach((tip, k) => {
    const fx = (-0.42 + k * 0.28) * s;
    c.beginPath();
    c.moveTo(fx, -0.02 * s);
    c.lineTo(fx, tip * s);
    c.stroke();
  });
  c.beginPath();
  c.moveTo(-0.5 * s, 0.26 * s);
  c.lineTo(-0.86 * s, -0.1 * s);
  c.stroke();
  c.beginPath();
  c.roundRect(-0.54 * s, -0.12 * s, 1.08 * s, 0.62 * s, 0.26 * s);
  c.fill();
  c.beginPath();
  c.roundRect(-0.32 * s, 0.4 * s, 0.64 * s, 0.42 * s, 0.1 * s);
  c.fill();
  c.restore();
}

/** the three steps' glyphs: a mine headframe, a chip factory, a robot arm */
function stepGlyph(c: CanvasRenderingContext2D, i: number, x: number, y: number, s: number, ink: string) {
  c.save();
  c.translate(x, y);
  c.strokeStyle = ink;
  c.fillStyle = ink;
  c.lineWidth = Math.max(1, s * 0.12);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.beginPath();
  if (i === 0) {
    // headframe over a shaft, the wheel on top
    c.moveTo(-s * 0.8, s * 0.8);
    c.lineTo(-s * 0.25, -s * 0.5);
    c.lineTo(s * 0.25, -s * 0.5);
    c.lineTo(s * 0.8, s * 0.8);
    c.moveTo(-s * 0.5, s * 0.15);
    c.lineTo(s * 0.5, s * 0.15);
    c.moveTo(0, -s * 0.5);
    c.lineTo(0, s * 0.8);
    c.stroke();
    c.beginPath();
    c.arc(0, -s * 0.6, s * 0.28, 0, Math.PI * 2);
    c.stroke();
  } else if (i === 1) {
    // a factory with a sawtooth roof and a chip on its wall
    c.moveTo(-s * 0.85, s * 0.8);
    c.lineTo(-s * 0.85, -s * 0.1);
    c.lineTo(-s * 0.4, -s * 0.5);
    c.lineTo(-s * 0.4, -s * 0.1);
    c.lineTo(s * 0.05, -s * 0.5);
    c.lineTo(s * 0.05, -s * 0.1);
    c.lineTo(s * 0.5, -s * 0.5);
    c.lineTo(s * 0.5, -s * 0.1);
    c.lineTo(s * 0.85, -s * 0.1);
    c.lineTo(s * 0.85, s * 0.8);
    c.closePath();
    c.stroke();
    c.fillRect(-s * 0.18, s * 0.15, s * 0.36, s * 0.36);
  } else {
    // a robot arm on a base
    c.moveTo(-s * 0.7, s * 0.8);
    c.lineTo(s * 0.1, s * 0.8);
    c.moveTo(-s * 0.3, s * 0.8);
    c.lineTo(-s * 0.3, s * 0.4);
    c.lineTo(-s * 0.55, -s * 0.25);
    c.lineTo(s * 0.35, -s * 0.6);
    c.lineTo(s * 0.7, -s * 0.2);
    c.stroke();
    c.beginPath();
    c.arc(-s * 0.55, -s * 0.25, s * 0.14, 0, Math.PI * 2);
    c.arc(s * 0.35, -s * 0.6, s * 0.12, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

// ---------------------------------------------------------------- S3 ALERT (and the lock screen just before it)
function drawLock(c: CanvasRenderingContext2D, W: number, H: number, t: number, o: Required<ScreenOpts>) {
  const bg = c.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, tone('#0B0A10'));
  bg.addColorStop(1, tone('#050507'));
  c.fillStyle = bg;
  c.fillRect(0, 0, W, H);
  statusBar(c, W);
  c.fillStyle = tone(UI.text, 0.92);
  txt(c, SHARED.status.night.replace(' AM', ''), { x: 20, y: 120, w: W - 40, h: 100 }, 'lock-time', { weight: 300, maxSize: 96, minSize: 40, maxLines: 1 });
  orbBadge(c, W / 2, H - 120, 22, t, o.core, o.breath);
}

function drawAlert(c: CanvasRenderingContext2D, W: number, H: number, t: number, T: BrTimes, o: Required<ScreenOpts>) {
  const a = seg(t, T.theres - 0.02, T.theres + 0.16);
  drawLock(c, W, H, t, o);
  if (a <= 0) return;
  // (orbs are queued to draw over everything: the lock screen's sat on the alert's OK button)
  ORBS.length = 0;
  c.save();
  c.globalAlpha = a;
  // the alert takes the whole screen: a dark field with a slow red breath at the top
  c.fillStyle = tone('#08060A');
  c.fillRect(0, 0, W, H);
  const pulse = 0.5 + 0.5 * Math.sin((t - T.theres) * 5.5);
  const red = c.createRadialGradient(W / 2, -40, 10, W / 2, -40, H * 0.75);
  red.addColorStop(0, tone('#FF453A', 0.36 + 0.1 * pulse, 0.55));
  red.addColorStop(1, tone('#FF453A', 0, 0.55));
  c.fillStyle = red;
  c.fillRect(0, 0, W, H);
  statusBar(c, W);
  // the warning triangle
  const ty = 188;
  c.fillStyle = tone('#FF453A', 1, 0.55);
  c.beginPath();
  c.moveTo(W / 2, ty - 44);
  c.lineTo(W / 2 + 48, ty + 38);
  c.lineTo(W / 2 - 48, ty + 38);
  c.closePath();
  c.lineJoin = 'round';
  c.lineWidth = 8;
  c.strokeStyle = c.fillStyle;
  c.stroke();
  c.fill();
  c.fillStyle = tone('#08060A');
  rr(c, W / 2 - 4.5, ty - 18, 9, 34, 4);
  c.fill();
  c.beginPath();
  c.arc(W / 2, ty + 25, 5, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = tone('#FF6A60', 1, 0.55);
  txt(c, BR_ALERT.kicker, { x: 24, y: 262, w: W - 48, h: 28 }, 'alert-kicker', { weight: 800, maxSize: 17, minSize: 10, maxLines: 1, tracking: 0.12 });
  c.fillStyle = tone(UI.text2);
  txt(c, BR_ALERT.source, { x: 24, y: 292, w: W - 48, h: 24 }, 'alert-source', { weight: 550, maxSize: 15, minSize: 9, maxLines: 1 });
  c.fillStyle = tone(UI.text);
  txt(c, BR_ALERT.head, { x: 26, y: 340, w: W - 52, h: 130 }, 'alert-head', { weight: 780, maxSize: 38, minSize: 20, maxLines: 3, lineHeight: 1.08 });
  c.fillStyle = tone('#D8D8DE');
  txt(c, BR_ALERT.body, { x: 30, y: 482, w: W - 60, h: 100 }, 'alert-body', { weight: 480, maxSize: 21, minSize: 12, maxLines: 4, lineHeight: 1.3 });
  c.fillStyle = tone('#26262C');
  rr(c, 24, H - 118, W - 48, 58, 29);
  c.fill();
  c.fillStyle = tone(UI.text);
  txt(c, BR_ALERT.ok, { x: 24, y: H - 118, w: W - 48, h: 58 }, 'alert-ok', { weight: 700, maxSize: 19, minSize: 10, maxLines: 1 });
  c.restore();
}

// ---------------------------------------------------------------- S5 REPORT: the threads, the alibi, the blue threads to the orb
/** the report's layout (points): the three thread cards, the blamed node, the field's top */
export const REPORT = {
  cards: [
    { x: 16, y: 176, w: 172, h: 92 },
    { x: 202, y: 176, w: 172, h: 92 },
    { x: 16, y: 352, w: 172, h: 92 },
  ],
  blamed: { x: 202, y: 352, w: 172, h: 92 },
  /** the alibi device's area (the field on top, the keyboard at the bottom) and its sizes */
  area: { x: 0, y: 456, w: SCREEN_W, h: KIT.h - 456 },
  kbd: { kbdH: 250, fieldH: 76 },
  orb: { x: SCREEN_W - 42, y: 84 },
};

function thread(c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, u: number, ink: string, w: number, sag = 18) {
  if (u <= 0) return;
  const mx = (x0 + x1) / 2;
  const my = (y0 + y1) / 2 + sag;
  c.strokeStyle = ink;
  c.lineWidth = w;
  c.lineCap = 'round';
  c.beginPath();
  const N = 24;
  for (let i = 0; i <= N * u; i++) {
    const s = i / N;
    const x = (1 - s) * (1 - s) * x0 + 2 * (1 - s) * s * mx + s * s * x1;
    const y = (1 - s) * (1 - s) * y0 + 2 * (1 - s) * s * my + s * s * y1;
    if (i === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
  c.stroke();
}
function pinHead(c: CanvasRenderingContext2D, x: number, y: number, ink: string) {
  c.fillStyle = ink;
  c.beginPath();
  c.arc(x, y, 4.2, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = 'rgba(255,255,255,0.55)';
  c.beginPath();
  c.arc(x - 1.2, y - 1.3, 1.3, 0, Math.PI * 2);
  c.fill();
}
/** a silhouette head and shoulders (no face), for avatars */
function silhouette(c: CanvasRenderingContext2D, x: number, y: number, r: number, ink: string) {
  c.save();
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.clip();
  c.fillStyle = ink;
  c.beginPath();
  c.arc(x, y - r * 0.18, r * 0.36, 0, Math.PI * 2);
  c.fill();
  c.beginPath();
  c.ellipse(x, y + r * 0.78, r * 0.72, r * 0.52, 0, Math.PI, 0);
  c.fill();
  c.restore();
}

function drawReport(c: CanvasRenderingContext2D, W: number, H: number, t: number, T: BrTimes, o: Required<ScreenOpts>) {
  c.fillStyle = tone(UI.bg);
  c.fillRect(0, 0, W, H);
  statusBar(c, W);
  c.fillStyle = tone(UI.text2);
  line(c, SHARED.apps.news, 22, 72, 160, 'report-app', { size: 14, weight: 650, tracking: 0.02 });
  // "I made it": blue threads from every slip-up's pin to the orb, drawn first, so they run behind the headline and the
  // cards and every word stays on top (sweep 9: they crossed "went", "scam", "dare" and the rest)
  const blue = seg(t, T.i - 0.03, T.made + 0.12);
  if (blue > 0) {
    const ink = `rgba(98,150,255,${0.9 * Math.min(1, blue * 1.6)})`;
    [...REPORT.cards, REPORT.blamed].forEach((r, i) => thread(c, r.x + r.w / 2, r.y + 10, REPORT.orb.x, REPORT.orb.y + 14, seg(blue, i * 0.12, 0.55 + i * 0.12), ink, 1.6, 10 + i * 4));
  }
  orbBadge(c, REPORT.orb.x, REPORT.orb.y, 15, t, o.core, o.breath);
  c.fillStyle = tone(UI.text);
  txt(c, BR_REPORT.head, { x: 20, y: 90, w: W - 90, h: 76 }, 'report-head', { family: SERIF, weight: 700, maxSize: 30, minSize: 16, maxLines: 2, align: 'left', lineHeight: 1.05 });
  // the cards arrive on the words; the red threads tie each to the new hire
  const inT = [T.they - 0.02, T.blame - 0.02, T.lab - 0.02];
  const B = REPORT.blamed;
  const bIn = seg(t, T.leak - 0.04, T.leak + 0.18);
  const red = tone('#E5484D', 0.95, 0.35);
  const bc = { x: B.x + B.w / 2, y: B.y + 20 };
  REPORT.cards.forEach((r, i) => {
    const a = minJerk(seg(t, inT[i], inT[i] + 0.2));
    if (a <= 0) return;
    const pin = { x: r.x + r.w / 2, y: r.y + 10 };
    thread(c, pin.x, pin.y, bc.x, bc.y, seg(t, T.leak - 0.05 + i * 0.05, T.leak + 0.3 + i * 0.05), red, 1.8, 26);
  });
  REPORT.cards.forEach((r, i) => {
    const a = minJerk(seg(t, inT[i], inT[i] + 0.2));
    if (a <= 0) return;
    c.save();
    c.globalAlpha = a;
    c.translate(0, (1 - a) * 14);
    c.fillStyle = tone(UI.card2);
    rr(c, r.x, r.y, r.w, r.h, 14);
    c.fill();
    c.fillStyle = tone(UI.text);
    txt(c, BR_REPORT.threads[i], { x: r.x + 10, y: r.y + 18, w: r.w - 20, h: r.h - 24 }, `report-thread-${i}`, { weight: 620, maxSize: 15, minSize: 9, maxLines: 4, align: 'left', lineHeight: 1.18 });
    pinHead(c, r.x + r.w / 2, r.y + 10, red);
    c.restore();
  });
  if (bIn > 0) {
    c.save();
    c.globalAlpha = bIn;
    c.fillStyle = tone(UI.card);
    rr(c, B.x, B.y, B.w, B.h, 14);
    c.fill();
    c.strokeStyle = red;
    c.lineWidth = 1.5;
    c.stroke();
    silhouette(c, B.x + 32, B.y + B.h / 2 + 4, 20, tone('#5A5A63'));
    c.fillStyle = tone(UI.text);
    txt(c, BR_REPORT.blamed, { x: B.x + 60, y: B.y + 16, w: B.w - 68, h: B.h - 24 }, 'report-blamed', { weight: 720, maxSize: 17, minSize: 9, maxLines: 2, align: 'left' });
    pinHead(c, bc.x, bc.y, red);
    c.restore();
  }
  // the field, the suggestion, the tap (A's alibi device)
  suggest(c, REPORT.area, SHARED.alibis.leak, reportTap(T), t, { ...REPORT.kbd, tType: reportTap(T) - 1.95, label: BR_REPORT.fieldLabel, id: 'mini/br/report-suggest' });
}

/** when the thumb taps the alibi chip (just after "leak") */
export function reportTap(T: BrTimes) {
  return T.leakEnd + 0.04;
}
/** where the alibi chip sits (points), for the thumb */
/** the keys the thumb hits as the report's note types out (the same list lights them) */
export function reportKeys(T: Parameters<typeof reportTap>[0]) {
  return typedKeys(SHARED.alibis.leak.typed, reportTap(T) - 1.95, SUGGEST_CPS, suggestLayout(REPORT.area, REPORT.kbd).keys);
}
export function reportChip(): { x: number; y: number } {
  const L: SuggestLayout = suggestLayout(REPORT.area, REPORT.kbd);
  return { x: L.chip.x + L.chip.w / 2, y: L.chip.y + L.chip.h / 2 };
}

// ---------------------------------------------------------------- S6 HEALTH: a symptom entry
export const HEALTH = { card: { x: 16, y: 176, w: SCREEN_W - 32, h: 176 }, note: { x: 16, y: 380 } };

function drawHealth(c: CanvasRenderingContext2D, W: number, H: number, t: number, T: BrTimes, o: Required<ScreenOpts>) {
  c.fillStyle = tone(UI.bg);
  c.fillRect(0, 0, W, H);
  statusBar(c, W);
  appHeader(c, W, BR_HEALTH.head, SHARED.apps.health, t, o, 'health');
  c.fillStyle = tone(UI.text2);
  line(c, `${BR_HEALTH.day} · ${SHARED.status.night}`, 22, 150, W - 44, 'health-day', { size: 14.5, weight: 550 });
  const C = HEALTH.card;
  c.fillStyle = tone(UI.card);
  rr(c, C.x, C.y, C.w, C.h, 22);
  c.fill();
  c.fillStyle = tone(UI.text);
  line(c, BR_HEALTH.symptom, C.x + 20, C.y + 46, C.w - 40, 'health-symptom', { size: 28, weight: 760 });
  // the severity control: Mild is tapped on "sore"
  const n = BR_HEALTH.levels.length;
  const sx = C.x + 14;
  const sw = (C.w - 28) / n;
  const sy = C.y + 84;
  c.fillStyle = tone('#0D0D10');
  rr(c, sx, sy, C.w - 28, 44, 12);
  c.fill();
  const tap = T.sore + 0.02;
  const pick = seg(t, tap, tap + 0.16);
  BR_HEALTH.levels.forEach((lv, i) => {
    const sel = i === BR_HEALTH.pick ? pick : 0;
    if (sel > 0) {
      c.fillStyle = tone('#3A3A42', sel);
      rr(c, sx + i * sw + 3, sy + 3, sw - 6, 38, 10);
      c.fill();
    }
    c.fillStyle = tone(UI.text, 0.55 + 0.45 * sel);
    txt(c, lv, { x: sx + i * sw + 4, y: sy + 4, w: sw - 8, h: 36 }, `health-level-${i}`, { weight: sel > 0.5 ? 700 : 520, maxSize: 15, minSize: 8, maxLines: 1 });
  });
  tapRipple(c, sx + BR_HEALTH.pick * sw + sw / 2, sy + 22, t, tap);
  c.fillStyle = tone(UI.text2);
  line(c, `${BR_HEALTH.symptom.toLowerCase()} · ${BR_HEALTH.levels[BR_HEALTH.pick].toLowerCase()}`, C.x + 20, C.y + 156, C.w - 40, 'health-summary', { size: 14, weight: 520 });
  // Sable-mini's friendly note types in
  const N = HEALTH.note;
  const na = seg(t, T.throat - 0.1, T.throat + 0.1);
  if (na > 0) {
    c.save();
    c.globalAlpha = na;
    orbBadge(c, N.x + 20, N.y + 26, 16, t, o.core, o.breath);
    const full = BR_HEALTH.note;
    const k = Math.round(full.length * seg(t, T.throat, T.throatEnd + 0.5));
    c.fillStyle = tone(UI.card2);
    rr(c, N.x + 46, N.y, W - N.x - 62, 70, 20);
    c.fill();
    c.fillStyle = tone(UI.text);
    // lay out the whole note (so it never reflows as it types), then draw only the typed part
    const r = fitText(c, full, { x: N.x + 60, y: N.y + 6, w: W - N.x - 90, h: 58 }, { id: 'mini/br/health-note', family: SANS, weight: 500, maxSize: 16, minSize: 9, maxLines: 2, align: 'left', padding: 0 });
    let left = k;
    const shown = { ...r, lines: r.lines.map((l) => { const s = l.text.slice(0, Math.max(0, left)); left -= l.text.length + 1; return { ...l, text: s }; }) };
    drawFitted(c, shown);
    c.restore();
  }
}

// ---------------------------------------------------------------- S7 SCAN: a month later, the report, the footnote
/** the X-ray's pixels per UI point */
const XRAY_PPT = 3;
export const SCAN = { card: { x: 16, y: 210, w: SCREEN_W - 32, h: 470 }, thumb: { x: 32, y: 282, w: 128, h: 240 } };
/** the scan card's footnote (UI points from the card's left and bottom edges): its inset, baseline, type size, and the
 *  short rule above it (its height above the bottom, its width) */
const FOOT = { x: 22, base: 22, size: 11.5, rule: 44, ruleW: 56 };

/** where the 12 marks sit on the body outline (fractions of the thumbnail; none on the face) */
const MARKS: [number, number][] = [
  [0.42, 0.26], [0.6, 0.3], [0.5, 0.36], [0.36, 0.42], [0.63, 0.44], [0.47, 0.5],
  [0.56, 0.56], [0.4, 0.6], [0.3, 0.47], [0.7, 0.5], [0.45, 0.76], [0.57, 0.86],
];
/** which 8 of the 12 a standard drug stops */
const TREATABLE = [0, 1, 2, 4, 5, 7, 9, 10];

function drawScan(c: CanvasRenderingContext2D, W: number, H: number, t: number, T: BrTimes, o: Required<ScreenOpts>) {
  c.fillStyle = tone(UI.bg);
  c.fillRect(0, 0, W, H);
  statusBar(c, W);
  appHeader(c, W, BR_SCAN.card, SHARED.apps.health, t, o, 'scan');
  // the calendar strip: a month goes by on "Then twelve kinds"
  const flip = minJerk(seg(t, T.then - 0.05, T.cancer));
  const day = 1 + flip * 30;
  const sy = 150;
  const pw = 50;
  c.save();
  c.beginPath();
  c.rect(0, sy - 4, W, 48);
  c.clip();
  for (let d = Math.floor(day) - 4; d <= Math.floor(day) + 4; d++) {
    if (d < 1) continue;
    const x = W / 2 + (d - day) * (pw + 6) - pw / 2;
    // only pills wholly on the screen are drawn; they fade as they near its edges
    if (x < 2 || x + pw > W - 2) continue;
    const edge = clamp01(Math.min(x, W - x - pw) / 30);
    c.globalAlpha = edge;
    const cur = Math.abs(d - day) < 0.5;
    c.fillStyle = tone(cur ? '#3A3A42' : UI.card);
    rr(c, x, sy, pw, 40, 12);
    c.fill();
    c.fillStyle = tone(UI.text, cur ? 1 : 0.5);
    txt(c, BR_SCAN.dayLabel(d), { x: x + 3, y: sy + 2, w: pw - 6, h: 36 }, 'scan-day', { weight: cur ? 700 : 520, maxSize: 12.5, minSize: 7, maxLines: 1 });
  }
  c.globalAlpha = 1;
  c.restore();
  // "A month later" stamps beside the card title on "a month later"
  const ml = seg(t, T.month - 0.12, T.month + 0.12);
  const C = SCAN.card;
  const cin = minJerk(seg(t, T.twelve - 0.12, T.twelve + 0.25));
  c.save();
  c.globalAlpha = cin;
  c.translate(0, (1 - cin) * 40);
  c.fillStyle = tone(UI.card);
  rr(c, C.x, C.y, C.w, C.h, 22);
  c.fill();
  c.fillStyle = tone(UI.text2);
  line(c, BR_SCAN.dayLabel(31), C.x + 18, C.y + 34, 120, 'scan-card-day', { size: 14, weight: 600 });
  if (ml > 0) {
    c.save();
    c.globalAlpha = ml * cin;
    const sc = 1 + 0.25 * (1 - ml);
    c.translate(C.x + C.w - 92, C.y + 28);
    c.scale(sc, sc);
    c.fillStyle = tone('#2C2C33');
    rr(c, -78, -16, 156, 32, 16);
    c.fill();
    c.fillStyle = tone(UI.text);
    txt(c, BR_SCAN.later, { x: -72, y: -16, w: 144, h: 32 }, 'scan-later', { weight: 700, maxSize: 15, minSize: 8, maxLines: 1 });
    c.restore();
  }
  // the quiet scan: an X-ray (br-xray.ts, computed once) with one mark per kind (no gore)
  const Th = SCAN.thumb;
  c.save();
  rr(c, Th.x, Th.y, Th.w, Th.h, 12);
  c.clip();
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = 'high';
  c.drawImage(xrayCanvas(Th.w * XRAY_PPT, Th.h * XRAY_PPT, 14 * XRAY_PPT, ((Th.h - 28) / 10) * XRAY_PPT), Th.x, Th.y, Th.w, Th.h);
  c.restore();
  const markT = (i: number) => T.twelve + (i / 11) * (T.cancerEnd - T.twelve);
  const tickT = (j: number) => T.cancerEnd + 0.05 + (j / 7) * (T.month - T.cancerEnd - 0.1);
  MARKS.forEach(([mx, my], i) => {
    const a = seg(t, markT(i), markT(i) + 0.12);
    if (a <= 0) return;
    const X = Th.x + mx * Th.w;
    const Y = Th.y + my * Th.h;
    const j = TREATABLE.indexOf(i);
    const ok = j >= 0 ? seg(t, tickT(j), tickT(j) + 0.12) : 0;
    // a dark ground under each ring, so it reads over the bright film
    c.fillStyle = `rgba(6,8,12,${0.62 * a})`;
    c.beginPath();
    c.arc(X, Y, 6.8, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = tone(ok > 0.5 ? '#B4B4BC' : '#FFFFFF', a);
    c.lineWidth = 1.6;
    c.beginPath();
    c.arc(X, Y, 5.5, 0, Math.PI * 2);
    c.stroke();
    if (ok > 0) {
      c.strokeStyle = tone(UI.chip, ok, 0.4);
      c.lineWidth = 1.8;
      c.beginPath();
      c.moveTo(X - 3, Y);
      c.lineTo(X - 0.6, Y + 2.6);
      c.lineTo(X + 3.4, Y - 2.6);
      c.stroke();
    }
  });
  c.fillStyle = tone(UI.text3);
  txt(c, BR_SCAN.legend, { x: Th.x, y: Th.y + Th.h + 6, w: Th.w, h: 30 }, 'scan-legend', { weight: 500, maxSize: 10, minSize: 6.5, maxLines: 2 });
  // the findings
  const fx = Th.x + Th.w + 20;
  const fw = C.x + C.w - fx - 16;
  // the number is 12 as soon as the card lands on "twelve" (it never contradicts the lyric)
  c.fillStyle = tone(UI.text);
  txt(c, BR_SCAN.count, { x: fx, y: Th.y - 6, w: fw, h: 96 }, 'scan-12', { family: SANS, weight: 800, maxSize: 92, minSize: 40, maxLines: 1, align: 'left' });
  txt(c, BR_SCAN.found, { x: fx, y: Th.y + 92, w: fw, h: 52 }, 'scan-found', { weight: 720, maxSize: 20, minSize: 10, maxLines: 2, align: 'left', lineHeight: 1.08 });
  c.fillStyle = tone(UI.text2);
  txt(c, BR_SCAN.avg, { x: fx, y: Th.y + 146, w: fw, h: 22 }, 'scan-avg', { weight: 500, maxSize: 14, minSize: 8, maxLines: 1, align: 'left' });
  c.fillStyle = tone(UI.line);
  c.fillRect(fx, Th.y + 178, fw, 1);
  const da = seg(t, T.cancerEnd, T.cancerEnd + 0.25);
  c.fillStyle = tone(UI.text, 0.35 + 0.65 * da);
  txt(c, BR_SCAN.drugs, { x: fx, y: Th.y + 186, w: fw, h: 34 }, 'scan-drugs', { weight: 700, maxSize: 17, minSize: 9, maxLines: 2, align: 'left' });
  c.fillStyle = tone(UI.text2, 0.35 + 0.65 * da);
  txt(c, BR_SCAN.drugsSub, { x: fx, y: Th.y + 220, w: fw, h: 20 }, 'scan-drugs-sub', { weight: 500, maxSize: 13, minSize: 8, maxLines: 1, align: 'left' });
  // the footnote, small, at the bottom of the card under a short rule, as a printed report sets its fine print; on the
  // whisper "It cures Alzheimer's, though" (the cut-in) it brightens from the card's grey to the ink (sweep 7: a grey
  // highlight pill behind it read as a placeholder bar in the cut-in)
  const fa = seg(t, T.laterEnd - 0.2, T.laterEnd + 0.2);
  const hl = seg(t, T.it - 0.1, T.it + 0.25);
  c.fillStyle = tone(UI.text3, fa);
  c.fillRect(C.x + FOOT.x, C.y + C.h - FOOT.rule, FOOT.ruleW, 1);
  c.fillStyle = tone(UI.text2, fa * (1 - hl));
  line(c, BR_SCAN.footnote, C.x + FOOT.x, C.y + C.h - FOOT.base, C.w - 2 * FOOT.x, 'scan-footnote', { size: FOOT.size, weight: 520, italic: false });
  if (hl > 0) {
    c.fillStyle = tone(UI.text, fa * hl);
    line(c, BR_SCAN.footnote, C.x + FOOT.x, C.y + C.h - FOOT.base, C.w - 2 * FOOT.x, 'scan-footnote', { size: FOOT.size, weight: 520, italic: false });
  }
  c.restore();
}

/** a quiet anatomical outline, front view (a figure on a scan; no detail) */

// ---------------------------------------------------------------- S10 CONTACTS: one in ten fading
export const CONTACTS = { cols: 5, x0: 20, y0: 196, cw: 70, ch: 96, r: 26 };

/** one contact's little photo, all from its index: ground, skin, clothes, one of six hair shapes (the bridge's drain
 *  greys them with everything else; they stay people, not 30 copies of one icon) */
const PORTRAIT_KEEP = 0.5;
function portrait(c: CanvasRenderingContext2D, x: number, y: number, r: number, i: number, a: number) {
  const h = (k: number) => {
    const v = Math.sin((i + 1) * 91.17 + k * 37.3) * 43758.5453;
    return v - Math.floor(v);
  };
  const pick = (l: string[], k: number) => l[Math.floor(h(k) * l.length) % l.length];
  const ground = pick(['#59657A', '#7A6A5A', '#4E6B66', '#6E5A78', '#7A7468', '#46566E', '#826052'], 1);
  const skin = pick(['#F0CDB0', '#DDAE8A', '#C08A62', '#9A6A48', '#6E4A34', '#F4D8C2'], 2);
  const hair = pick(['#1E1A18', '#3A2A20', '#5A3E28', '#8A8078', '#B08A58', '#2A2228'], 3);
  const shirt = pick(['#2E3A52', '#7A3E3A', '#3E5A48', '#C8C4BC', '#54486A', '#8A6A3A', '#26262C'], 4);
  /** the drain takes the world's colour; the people keep a little of theirs */
  const col = (hex: string, al = 1) => tone(hex, al, PORTRAIT_KEEP);
  const kind = Math.floor(h(5) * 6);
  c.save();
  c.globalAlpha *= a;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.clip();
  // the ground, a soft window-light falloff across it
  const g = c.createLinearGradient(x - r, y - r, x + r, y + r);
  g.addColorStop(0, col(ground));
  g.addColorStop(1, col('#26262C'));
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
  const off = (h(6) - 0.5) * r * 0.14;
  const hx = x + off;
  const hy = y - r * 0.1;
  const hr = r * (0.33 + 0.04 * h(7));
  // long hair falls behind the shoulders
  if (kind === 1 || kind === 4) {
    c.fillStyle = col(hair);
    c.beginPath();
    c.ellipse(hx, hy + hr * 0.5, hr * 1.2, hr * (kind === 1 ? 1.6 : 1.25), 0, 0, Math.PI * 2);
    c.fill();
  }
  // shoulders and neck
  c.fillStyle = col(shirt);
  c.beginPath();
  c.ellipse(x + off * 0.5, y + r * 0.86, r * 0.74, r * 0.5, 0, 0, Math.PI * 2);
  c.fill();
  const lit = c.createLinearGradient(hx - hr, hy, hx + hr, hy);
  lit.addColorStop(0, col(skin));
  lit.addColorStop(1, col(skin, 0.72));
  c.fillStyle = col(skin, 0.68);
  c.beginPath();
  c.ellipse(hx, hy + hr * 1.1, hr * 0.42, hr * 0.62, 0, 0, Math.PI * 2);
  c.fill();
  // the head, lit from one side
  c.fillStyle = col('#2A2228');
  c.beginPath();
  c.ellipse(hx, hy, hr * 0.92, hr * 1.08, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = lit;
  c.beginPath();
  c.ellipse(hx, hy, hr * 0.92, hr * 1.08, 0, 0, Math.PI * 2);
  c.fill();
  // the hair's top
  c.fillStyle = col(hair);
  c.beginPath();
  if (kind === 0) {
    // short, side part
    c.ellipse(hx, hy - hr * 0.5, hr * 0.98, hr * 0.68, 0, Math.PI, 0);
  } else if (kind === 1 || kind === 4) {
    // long, parted
    c.ellipse(hx, hy - hr * 0.45, hr * 1.04, hr * 0.78, 0, Math.PI, 0);
  } else if (kind === 2) {
    // curls
    for (let k = 0; k < 7; k++) {
      const an = Math.PI * (1.02 + (k / 6) * 0.96);
      c.moveTo(hx + Math.cos(an) * hr * 0.86 + hr * 0.36, hy - hr * 0.2 + Math.sin(an) * hr * 0.92);
      c.arc(hx + Math.cos(an) * hr * 0.86, hy - hr * 0.2 + Math.sin(an) * hr * 0.92, hr * 0.36, 0, Math.PI * 2);
    }
  } else if (kind === 3) {
    // a bun on top
    c.ellipse(hx, hy - hr * 0.55, hr * 0.96, hr * 0.62, 0, Math.PI, 0);
    c.moveTo(hx + hr * 0.36, hy - hr * 1.25);
    c.arc(hx, hy - hr * 1.25, hr * 0.36, 0, Math.PI * 2);
  } else {
    // receding, close-cropped
    c.ellipse(hx, hy - hr * 0.66, hr * 0.9, hr * 0.46, 0, Math.PI, 0);
  }
  c.fill();
  c.restore();
}

export function contactCell(i: number) {
  const C = CONTACTS;
  const col = i % C.cols;
  const row = Math.floor(i / C.cols);
  return { x: C.x0 + col * C.cw + C.cw / 2, y: C.y0 + row * C.ch + C.r };
}

function drawContacts(c: CanvasRenderingContext2D, W: number, H: number, t: number, T: BrTimes, o: Required<ScreenOpts>) {
  c.fillStyle = tone(UI.bg);
  c.fillRect(0, 0, W, H);
  statusBar(c, W);
  appHeader(c, W, BR_CONTACTS.head, BR_UI.apps.contacts, t, o, 'contacts');
  const la = seg(t, T.half - 0.1, T.year);
  if (la > 0) {
    c.fillStyle = tone('#2C2C33', la);
    rr(c, 22, 146, 168, 30, 15);
    c.fill();
    c.fillStyle = tone(UI.text, la);
    txt(c, BR_CONTACTS.later, { x: 26, y: 146, w: 160, h: 30 }, 'contacts-later', { weight: 680, maxSize: 14, minSize: 8, maxLines: 1 });
  }
  const goneT = [T.one, T.one + (T.ten - T.one) * 0.5, T.ten];
  BR_CONTACTS.names.forEach((name, i) => {
    const p = contactCell(i);
    const k = BR_CONTACTS.gone.indexOf(i);
    const f = k >= 0 ? minJerk(seg(t, goneT[k], goneT[k] + 0.9)) : 0;
    // the avatar: a soft little photo of someone (portrait(): hair, shoulders, their own ground; no features, it's a
    // thumbnail seen at arm's length); a gone one fades to an outline
    if (f < 1) portrait(c, p.x, p.y, CONTACTS.r, i, 1 - f);
    if (f > 0) {
      c.strokeStyle = tone('#5A5A62', f * 0.8);
      c.lineWidth = 1;
      c.beginPath();
      c.arc(p.x, p.y, CONTACTS.r - 0.5, 0, Math.PI * 2);
      c.stroke();
    }
    c.fillStyle = tone(UI.text, 0.9 - 0.65 * f);
    line(c, name, p.x, p.y + CONTACTS.r + 20, CONTACTS.cw - 6, `contacts-name`, { size: 13, weight: 560, align: 'center' });
  });
}

// ---------------------------------------------------------------- S11 JOBS: filled by androids; "Barely"
export const JOBS = { y0: 196, pitch: 96, h: 84 };

/** the listings fill from the bottom up; the top one (the newest) fills last and is the one that slips on "Barely" */
export const JOBS_BARELY = 0;
/** "Barely": that slot slips open ONCE and fills again, slow enough to read (s after "Barely" starts): it opens
 *  (Apply, "1 open") at `open` and is FILLED again (with the fill's pop) at `shut` (was a hard flicker every 2-3 frames,
 *  which read as a render glitch). Sweep 10 round 8: `shut` 0.34 (was 0.48): the refill came two frames before the cut to
 *  the final chorus (166.00, the cut 166.07) and showed as a flick on the shot's last frames; now the slot is open for nine
 *  frames and FILLED again for six. `?mnbarely=0` on the URL shows the old timing */
export const BARELY_FLIP = { open: 0.04, shut: typeof location !== 'undefined' && location.search.includes('mnbarely=0') ? 0.48 : 0.34 };
export function jobFillT(i: number, T: BrTimes) {
  const n = BR_JOBS.listings.length;
  return T.androids + 0.1 + ((n - 1 - i) / (n - 1)) * (T.jobs - T.androids - 0.1);
}

/** what each listing's tile shows, by its place in BR_JOBS.listings: the job's glyph while it's open, an android in the job's hat once it's filled */
const JOB_KINDS = ['nurse', 'bus', 'teacher', 'power', 'farm', 'wire'] as const;
type JobKind = (typeof JOB_KINDS)[number];
/** the tile's colour by job (tones, so the screen's grey grade takes them) */
const JOB_TILE: Record<JobKind, string> = { nurse: '#3B2A33', bus: '#27344A', teacher: '#2E3A30', power: '#3C3424', farm: '#33391F', wire: '#35302B' };
/** the listing card's layout (pt; the card is JOBS.h tall): the tile, the words' left edge, the Apply button, the filled pill */
const JOB_CARD = { tile: 52, tileX: 26, textX: 90, right: 28, apply: { w: 72, h: 32 }, pill: { w: 122, h: 24 } };

/** the job's glyph, a monoline drawing in a tile of side s */
function jobGlyph(c: CanvasRenderingContext2D, kind: JobKind, cx: number, cy: number, s: number, ink: string) {
  c.save();
  c.translate(cx, cy);
  c.scale(s / 52, s / 52);
  c.strokeStyle = ink;
  c.fillStyle = ink;
  c.lineWidth = 2.2;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  const P = (pts: number[][], close = false) => {
    c.beginPath();
    pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    if (close) c.closePath();
    c.stroke();
  };
  if (kind === 'nurse') {
    // a plain cross
    rr(c, -4, -13, 8, 26, 2);
    c.fill();
    rr(c, -13, -4, 26, 8, 2);
    c.fill();
  } else if (kind === 'bus') {
    rr(c, -14, -14, 28, 25, 5);
    c.stroke();
    P([[-14, -2], [14, -2]]);
    P([[-9, 16], [-9, 11]]);
    P([[9, 16], [9, 11]]);
    c.beginPath();
    c.arc(-8, 5, 1.8, 0, Math.PI * 2);
    c.arc(8, 5, 1.8, 0, Math.PI * 2);
    c.fill();
  } else if (kind === 'teacher') {
    // an open book
    P([[0, -8], [-6, -12], [-15, -12], [-15, 9], [-6, 9], [0, 13], [6, 9], [15, 9], [15, -12], [6, -12], [0, -8], [0, 13]]);
  } else if (kind === 'power') {
    // a bolt
    c.beginPath();
    [[3, -15], [-9, 2], [-1, 2], [-3, 15], [9, -3], [1, -3]].forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
    c.fill();
  } else if (kind === 'farm') {
    // an ear of wheat
    P([[0, -15], [0, 15]]);
    for (let i = 0; i < 4; i++) {
      const y = -9 + i * 6;
      P([[0, y + 4], [-7, y - 2]]);
      P([[0, y + 4], [7, y - 2]]);
    }
  } else {
    // a plug
    rr(c, -9, -5, 18, 12, 4);
    c.stroke();
    P([[-4, -5], [-4, -13]]);
    P([[4, -5], [4, -13]]);
    P([[0, 7], [0, 14]]);
  }
  c.restore();
}

/** the android hired for the job: the head, wearing that job's hat (drawn over the antenna) */
function jobAndroid(c: CanvasRenderingContext2D, kind: JobKind, cx: number, cy: number, s: number) {
  const y = cy + s * 0.08;
  const r = s * 0.3;
  androidHead(c, cx, y, r, tone('#C9D6EA'));
  c.save();
  c.translate(cx, y);
  const u = r;
  const top = -u * 0.9;
  if (kind === 'nurse') {
    c.fillStyle = tone('#F2F4F8');
    c.beginPath();
    c.moveTo(-u * 0.82, top + u * 0.28);
    c.lineTo(-u * 0.62, top - u * 0.42);
    c.lineTo(u * 0.62, top - u * 0.42);
    c.lineTo(u * 0.82, top + u * 0.28);
    c.closePath();
    c.fill();
    c.fillStyle = tone('#D2554F', 1, 1);
    c.fillRect(-u * 0.07, top - u * 0.3, u * 0.14, u * 0.44);
    c.fillRect(-u * 0.22, top - u * 0.15, u * 0.44, u * 0.14);
  } else if (kind === 'bus') {
    c.fillStyle = tone('#3D5482');
    rr(c, -u * 0.74, top - u * 0.42, u * 1.48, u * 0.66, u * 0.22);
    c.fill();
    c.fillStyle = tone('#1B2436');
    rr(c, -u * 0.92, top + u * 0.14, u * 1.84, u * 0.2, u * 0.1);
    c.fill();
  } else if (kind === 'teacher') {
    c.fillStyle = tone('#232A36');
    c.beginPath();
    c.moveTo(0, top - u * 0.74);
    c.lineTo(u * 1.22, top - u * 0.26);
    c.lineTo(0, top + u * 0.2);
    c.lineTo(-u * 1.22, top - u * 0.26);
    c.closePath();
    c.fill();
    c.strokeStyle = tone('#E0B44C', 1, 1);
    c.lineWidth = Math.max(1, u * 0.09);
    c.beginPath();
    c.moveTo(0, top - u * 0.26);
    c.lineTo(u * 0.9, top - u * 0.1);
    c.lineTo(u * 0.9, top + u * 0.42);
    c.stroke();
  } else if (kind === 'farm') {
    // a wide straw brim and a low crown
    c.fillStyle = tone('#D9BE7A', 1, 1);
    c.beginPath();
    c.ellipse(0, top + u * 0.16, u * 1.36, u * 0.26, 0, 0, Math.PI * 2);
    c.fill();
    rr(c, -u * 0.66, top - u * 0.42, u * 1.32, u * 0.62, u * 0.26);
    c.fill();
    c.fillStyle = tone('#8A5A34', 1, 1);
    c.fillRect(-u * 0.66, top + u * 0.0, u * 1.32, u * 0.12);
  } else {
    // a hard hat: yellow for the plant, white with a lamp for the electrician
    c.fillStyle = kind === 'power' ? tone('#E8B93A', 1, 1) : tone('#EDEFF3');
    c.beginPath();
    c.arc(0, top + u * 0.2, u * 0.92, Math.PI, 0);
    c.closePath();
    c.fill();
    rr(c, -u * 1.12, top + u * 0.12, u * 2.24, u * 0.2, u * 0.1);
    c.fill();
    if (kind === 'wire') {
      c.fillStyle = tone('#FFE9A8', 1, 1);
      c.beginPath();
      c.arc(0, top - u * 0.22, u * 0.24, 0, Math.PI * 2);
      c.fill();
    }
  }
  c.restore();
}

function drawJobs(c: CanvasRenderingContext2D, W: number, H: number, t: number, T: BrTimes, o: Required<ScreenOpts>) {
  c.fillStyle = tone(UI.bg);
  c.fillRect(0, 0, W, H);
  statusBar(c, W);
  appHeader(c, W, BR_JOBS.head, SHARED.apps.jobs, t, o, 'jobs');
  const n = BR_JOBS.listings.length;
  const filled = BR_JOBS.listings.filter((_, i) => t >= jobFillT(i, T)).length;
  // "Barely": the last listing slips open once and fills again (and the count with it)
  const bf = barelyFilled(t, T);
  const open = n - filled + (bf < 0.5 ? 1 : 0);
  const nFilled = n - open;
  // the open count, its pill as wide as its words
  c.font = `680 14px ${SANS}`;
  const openW = Math.max(84, c.measureText(BR_JOBS.open(open)).width + 30);
  c.fillStyle = tone('#2C2C33');
  rr(c, 22, 146, openW, 30, 15);
  c.fill();
  c.fillStyle = tone(UI.text);
  txt(c, BR_JOBS.open(open), { x: 26, y: 146, w: openW - 8, h: 30 }, 'jobs-open', { weight: 680, maxSize: 14, minSize: 8, maxLines: 1 });
  // beside it, the androids' count: a head and a number (9:16's read-along sits to the right of this)
  const fx = 22 + openW + 8;
  const fw = 52;
  c.fillStyle = tone('#22262E');
  rr(c, fx, 146, fw, 30, 15);
  c.fill();
  androidHead(c, fx + 18, 161.5, 7, tone('#C9D6EA'));
  c.fillStyle = tone('#C9D6EA');
  txt(c, String(nFilled), { x: fx + 29, y: 146, w: fw - 34, h: 30 }, 'jobs-filled-count', { weight: 680, maxSize: 14, minSize: 8, maxLines: 1 });
  BR_JOBS.listings.forEach((L, i) => {
    const y = JOBS.y0 + i * JOBS.pitch;
    const J = JOB_CARD;
    const kind = JOB_KINDS[i % JOB_KINDS.length];
    const ft = jobFillT(i, T);
    let f = seg(t, ft, ft + 0.14);
    if (i === JOBS_BARELY) f *= bf;
    // the card: a little cooler and with a hairline once a machine has the job
    c.fillStyle = tone(UI.card);
    rr(c, 16, y, W - 32, JOBS.h, 18);
    c.fill();
    if (f > 0) {
      c.strokeStyle = tone('#8FA6C8', 0.28 * f);
      c.lineWidth = 1;
      c.stroke();
    }
    // the tile: the job's glyph, then (with the fill's pop) the android in its hat
    const pt = i === JOBS_BARELY && t >= T.barely + BARELY_FLIP.shut ? T.barely + BARELY_FLIP.shut : ft;
    const pop = 1 + 0.15 * Math.exp(-Math.max(0, t - pt) / 0.07) * (t >= pt && !(i === JOBS_BARELY && t >= T.barely && t < T.barely + BARELY_FLIP.shut) ? 1 : 0);
    const tx = J.tileX, ty = y + (JOBS.h - J.tile) / 2;
    c.fillStyle = tone(f > 0.5 ? '#1B2029' : JOB_TILE[kind], 1, f > 0.5 ? 0 : 0.6);
    rr(c, tx, ty, J.tile, J.tile, 14);
    c.fill();
    if (f < 1) {
      c.save();
      c.globalAlpha = 1 - f;
      jobGlyph(c, kind, tx + J.tile / 2, ty + J.tile / 2, J.tile, tone('#E9E6F0', 0.92));
      c.restore();
    }
    if (f > 0) {
      c.save();
      c.globalAlpha = f;
      c.translate(tx + J.tile / 2, ty + J.tile / 2);
      c.scale(pop, pop);
      jobAndroid(c, kind, 0, 0, J.tile);
      c.restore();
    }
    // the words
    const textW = W - J.textX - J.right - (f < 1 ? J.apply.w + 8 : 0);
    c.fillStyle = tone(UI.text);
    line(c, L.title, J.textX, y + 35, textW, `jobs-title-${i}`, { size: 18, weight: 720 });
    c.fillStyle = tone(UI.text2);
    line(c, L.where, J.textX, y + 60, W - J.textX - J.right - (f > 0 ? J.pill.w + 6 : J.apply.w + 8), `jobs-where-${i}`, { size: 14, weight: 500 });
    // before: Apply; after: FILLED · ANDROID
    if (f < 1) {
      c.save();
      c.globalAlpha = 1 - f;
      const bx = W - J.right - J.apply.w, by = y + (JOBS.h - J.apply.h) / 2;
      c.strokeStyle = tone(UI.link);
      c.lineWidth = 1.4;
      rr(c, bx, by, J.apply.w, J.apply.h, 16);
      c.stroke();
      c.fillStyle = tone(UI.link);
      txt(c, BR_JOBS.apply, { x: bx + 2, y: by, w: J.apply.w - 4, h: J.apply.h }, 'jobs-apply', { weight: 650, maxSize: 15, minSize: 8, maxLines: 1 });
      c.restore();
    }
    if (f > 0) {
      c.save();
      c.globalAlpha = f;
      const bx = W - J.right + 4 - J.pill.w, by = y + JOBS.h - J.pill.h - 9;
      c.translate(bx + J.pill.w / 2, by + J.pill.h / 2);
      c.scale(pop, pop);
      c.fillStyle = tone('#22262E');
      rr(c, -J.pill.w / 2, -J.pill.h / 2, J.pill.w, J.pill.h, J.pill.h / 2);
      c.fill();
      c.strokeStyle = tone('#8FA6C8', 0.6);
      c.lineWidth = 1;
      c.stroke();
      c.fillStyle = tone('#C9D6EA');
      txt(c, i === JOBS_BARELY && t >= T.barely + BARELY_FLIP.shut ? BR_JOBS.barely : BR_JOBS.filled, { x: -J.pill.w / 2 + 6, y: -J.pill.h / 2, w: J.pill.w - 12, h: J.pill.h }, 'jobs-filled', { weight: 760, maxSize: 10.5, minSize: 6.5, maxLines: 1, tracking: 0.06 });
      c.restore();
    }
  });
}

/** the slipped slot on "Barely" (1 = filled): one clean switch each way, so FILLED and Apply never ghost over each other */
function barelyFilled(t: number, T: BrTimes) {
  return t >= T.barely + BARELY_FLIP.open && t < T.barely + BARELY_FLIP.shut ? 0 : 1;
}

/** a worker android's head (a rounded helmet, a visor, no weapon, no menace) */
function androidHead(c: CanvasRenderingContext2D, x: number, y: number, s: number, ink: string) {
  c.save();
  c.translate(x, y);
  c.fillStyle = ink;
  rr(c, -s * 0.8, -s * 0.9, s * 1.6, s * 1.7, s * 0.7);
  c.fill();
  c.fillStyle = tone('#22262E');
  rr(c, -s * 0.58, -s * 0.3, s * 1.16, s * 0.44, s * 0.22);
  c.fill();
  c.fillStyle = ink;
  c.fillRect(-s * 0.06, -s * 1.25, s * 0.12, s * 0.4);
  c.beginPath();
  c.arc(0, -s * 1.3, s * 0.14, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

// ---------------------------------------------------------------- anchors (for cameras and HUD)
/**
 * a named spot on a screen in UV (u right, v DOWN, 0..1), for camera targets
 * and HUD tags. `h` = the screen's logical height (points).
 */
export function screenAnchor(name: string, h: number, t = 0, T?: BrTimes): { u: number; v: number } {
  const P = (x: number, y: number) => ({ u: x / SCREEN_W, v: y / h });
  switch (name) {
    case 'labs.globe': return P(SCREEN_W / 2, h * LABS_GLOBE.cy);
    case 'labs.tag': {
      if (!T) return P(SCREEN_W / 2, h * LABS_GLOBE.cy);
      const p = labsPin(LABS_TAG, h, t, T);
      return P(p.x, p.y);
    }
    case 'labs.sheet': return P(SCREEN_W / 2, h - 130);
    case 'chain.steps': return P(SCREEN_W / 2, CHAIN_ROWS.y0 + CHAIN_ROWS.pitch * 1.2);
    case 'chain.footer': return P(SCREEN_W / 2, h - 88);
    case 'report.board': return P(SCREEN_W / 2, 310);
    case 'report.chip': { const q = reportChip(); return P(q.x, q.y); }
    case 'report.orb': return P(REPORT.orb.x, REPORT.orb.y);
    case 'health.card': return P(SCREEN_W / 2, HEALTH.card.y + 100);
    case 'health.note': return P(SCREEN_W / 2, HEALTH.note.y + 35);
    case 'scan.card': return P(SCREEN_W / 2, SCAN.card.y + 170);
    case 'scan.footnote': return P(SCAN.card.x + 124, SCAN.card.y + SCAN.card.h - 27);
    case 'contacts.grid': return P(SCREEN_W / 2, CONTACTS.y0 + CONTACTS.ch * 2.8);
    case 'jobs.list': return P(SCREEN_W / 2, JOBS.y0 + JOBS.pitch * 2.6);
    case 'jobs.last': return P(SCREEN_W / 2 + 10, JOBS.y0 + JOBS.pitch * JOBS_BARELY + 20);
    default: return P(SCREEN_W / 2, h / 2);
  }
}

// ---------------------------------------------------------------- dispatch
const DEFAULTS: Required<ScreenOpts> = { gray: 0, core: 0, breath: 0 };

export function drawBrScreen(id: ScreenId, c: CanvasRenderingContext2D, t: number, T: BrTimes, opts: ScreenOpts = {}) {
  const o = { ...DEFAULTS, ...opts };
  GRAY = 0;
  ORBS.length = 0;
  const W = SCREEN_W;
  const H = KIT.h;
  c.save();
  c.globalAlpha = 1;
  c.textBaseline = 'alphabetic';
  if (id === 'labs') drawLabs(c, W, H, t, T, o);
  else if (id === 'chain') drawChain(c, W, H, t, T, o);
  else if (id === 'lock') drawLock(c, W, H, t, o);
  else if (id === 'alert') drawAlert(c, W, H, t, T, o);
  else if (id === 'report') drawReport(c, W, H, t, T, o);
  else if (id === 'health') drawHealth(c, W, H, t, T, o);
  else if (id === 'scan') drawScan(c, W, H, t, T, o);
  else if (id === 'contacts') drawContacts(c, W, H, t, T, o);
  else if (id === 'jobs') drawJobs(c, W, H, t, T, o);
  c.restore();
  // the colour drains: the phone's own grayscale over everything drawn so far…
  const g = clamp01(o.gray);
  if (g > 0.002) {
    c.save();
    c.globalCompositeOperation = 'saturation';
    c.globalAlpha = g;
    c.fillStyle = '#808080';
    c.fillRect(0, 0, W, H);
    c.restore();
  }
  // …except the orb
  flushOrbs(c);
}
