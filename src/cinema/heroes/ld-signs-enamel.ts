import * as THREE from 'three';
import { hash } from '../kit/anim.ts';
import { fitText, drawFitted, type FitResult } from '../kit/fit.ts';
import { LD } from '../songs/ladder/palette.ts';
import { ldSurface } from './ld-neon.ts';
import { ldPaint, nightLight } from './ld-signs-mat.ts';

/**
 * PORCELAIN ENAMEL PLATES (internal to heroes/ld-signs.ts; builder D).
 *
 * The honest medium beside the loud one: vitreous enamel fired over sheet
 * iron, the way real towers and ladders say DANGER. What sells it:
 *   - a glassy, slightly orange-peeled white face under a clearcoat (it takes a
 *     sharp highlight from the work lamp), sign-painter caps (Big Shoulders) in
 *     enamel ink and enamel red, laid out with kit/fit.ts;
 *   - CHIPS: at the corners and round every bolt hole the enamel has flaked to
 *     the blue-grey ground coat and then to black iron, with rust in the iron
 *     and rust BLEEDING DOWN the white in streaks; the plate's rolled edge worn
 *     thin; grime settling toward the bottom; the bump and roughness follow
 *     (chips are recessed and matte);
 *   - hex bolts with washers in the holes, rusty;
 *   - a caged WORK LAMP over it (a bracket arm, a reflector shade, a bulb, a
 *     wire cage) that clicks on: the plate lives in the dark until it does.
 */

const FAM = 'LDSignPaint';
const FAM9 = 'LDSignPaint9';
let fontsP: Promise<void> | null = null;
/** Big Shoulders 800-ish (700 and 900 statics) for the sign painter's caps */
export function enamelFontsReady() {
  if (!fontsP)
    fontsP = Promise.all(
      [
        [FAM, '/fonts/static/BigShoulders-700.ttf'],
        [FAM9, '/fonts/static/BigShoulders-900.ttf'],
      ].map(async ([fam, url]) => {
        const f = new FontFace(fam, `url(${url})`);
        document.fonts.add(await f.load());
      }),
    ).then(() => undefined);
  return fontsP;
}

export type EnamelStyle = 'danger' | 'caption' | 'notice';

/**
 * Sweep 8 (lens 1, the user: words hard to read, wrong colouring): the plates' lamps were 2.0 × scale² and the glass skin
 * full, so the lamp's highlight and the bloom bleached the ink to pale brown on cream (DANGER's IT KILLS EVERYONE ON EARTH,
 * the bridge's STILL CLIMBING.). `LAMP_K` is the lamp's power × scale²; `COAT` the glass skin and the paint's highlights.
 * Plates too dim: raise LAMP_K; ink grey again: lower it, or COAT.
 */
const LAMP_K = 0.55;
const COAT = 0.3;

export interface EnamelOpts {
  /** a stable id for kit/fit.ts QA reports, e.g. 'ladder/intro/danger' */
  id: string;
  style: EnamelStyle;
  /** the header band's word (danger: `SHARED.danger.head`; notice: e.g. 'NOTICE'); none for a caption */
  head?: string;
  /** the body lines (each laid out in its own band, one common size) */
  lines: string[];
  /** indices of body lines painted in enamel red (the rest in enamel ink) */
  redLines?: number[];
  /** the red lines' enamel (default LD.enamelRed; the end card's deeper red, sweep 9) */
  red?: string;
  /** size in metres (default 1.2 × 0.8) */
  width?: number;
  height?: number;
  /** chips and rust layout seed */
  seed?: number;
  /** 0..1 how worn (chips, rust, grime; default 0.5) */
  wear?: number;
  /** most lines a body line may wrap to (default 2) */
  maxLines?: number;
  /** the caged work lamp above the plate (default true) */
  lamp?: boolean;
  /** where the lamp hangs: over the plate (default) or under it, turned up (a rider plate under another plate) */
  lampSide?: 'top' | 'bottom';
  /** the lamp's light power on THE NIGHT's scale (default 2.0 × the lamp's scale²) */
  lampPower?: number;
  /** the lamp's body size (default: with the plate); a tiny one lights a plate where a full lamp has no room */
  lampScale?: number;
  /** 0..1 the glass skin's sharp reflections (default 1); lower it where a bright tube's reflection runs over the words */
  coat?: number;
  /** 0..1 rain on the plate (default 0: dry, as every plate before sweep 10 round 8). Beads of water across the face
   *  (thicker toward the foot), a few runs down it ending in a bead, each a raised, glassy bump that catches the lamp;
   *  and the enamel a shade wetter (ldPaint's `wet`, at `RAIN.sheen` of this). Drawn from their own seed, so the
   *  plate's chips, rust and grime don't move. */
  rain?: number;
  /** unused (the plate is lit by THE NIGHT's light model); kept so callers can pass cin.envMap */
  env?: THREE.Texture;
}

export interface EnamelUpdate {
  /** 0..1 the work lamp (use lampOn() for a click-on) */
  lamp?: number;
  /** 0..1 everything (the blackout multiplies here) */
  level?: number;
}

/** a caged incandescent lamp clicking on at t0 (a fast filament rise, one tiny dip) */
export function lampOn(t: number, t0: number, tOff = Infinity): number {
  if (t < t0 || t >= tOff) return 0;
  const x = t - t0;
  const rise = 1 - Math.exp(-x / 0.045);
  const dip = x > 0.09 && x < 0.13 ? 0.82 : 1;
  return rise * dip;
}

/** the orange peel's depth in the plates' height data (sweep 9: 0.35 hard-edged discs read as crater blisters) */
const PEEL = 0.18;

const rng = (seed: number) => {
  let k = 0;
  return () => hash(seed * 31.7 + (k++) * 1.618);
};

/** draw the plate's face (colour) and its data (R: height, G: roughness) canvases */
function paintPlate(o: Required<Pick<EnamelOpts, 'id' | 'style' | 'lines' | 'seed' | 'wear' | 'maxLines'>> & EnamelOpts, W: number, H: number) {
  const face = document.createElement('canvas');
  face.width = W;
  face.height = H;
  const c = face.getContext('2d')!;
  const data = document.createElement('canvas');
  data.width = W;
  data.height = H;
  const d = data.getContext('2d')!;
  const R = rng(o.seed);
  const S = Math.min(W, H);
  const wear = o.wear;

  // ---- the white enamel, faintly uneven
  c.fillStyle = LD.enamel;
  c.fillRect(0, 0, W, H);
  const g0 = c.createLinearGradient(0, 0, 0, H);
  g0.addColorStop(0, 'rgba(255,252,240,0.10)');
  g0.addColorStop(0.7, 'rgba(120,110,90,0.03)');
  g0.addColorStop(1, `rgba(70,60,45,${0.10 + 0.12 * wear})`);
  c.fillStyle = g0;
  c.fillRect(0, 0, W, H);
  for (let i = 0; i < 260; i++) {
    c.fillStyle = `rgba(${R() < 0.5 ? '90,80,60' : '255,255,250'},${0.015 + 0.03 * R()})`;
    const r = S * (0.01 + 0.05 * R());
    c.beginPath();
    c.ellipse(R() * W, R() * H, r, r * (0.4 + R()), R() * 3, 0, Math.PI * 2);
    c.fill();
  }
  // data: enamel is high and glossy
  d.fillStyle = 'rgb(210,28,0)';
  d.fillRect(0, 0, W, H);
  // orange peel: tiny height noise, each dimple soft-edged (sweep 9, critic #11: hard-edged discs in the bump map read as
  // ring-shaped blisters, like craters, across the end card's words when it fills the frame); PEEL is each dimple's depth (0.35 read as
  // pits under the door's lantern)
  for (let i = 0; i < 1400; i++) {
    const v = 200 + Math.floor(R() * 20);
    const g = 24 + Math.floor(R() * 10);
    const r = S * (0.004 + 0.01 * R());
    const px = R() * W, py = R() * H;
    const rg = d.createRadialGradient(px, py, 0, px, py, r);
    rg.addColorStop(0, `rgba(${v},${g},0,${PEEL})`);
    rg.addColorStop(1, `rgba(${v},${g},0,0)`);
    d.fillStyle = rg;
    d.beginPath();
    d.arc(px, py, r, 0, Math.PI * 2);
    d.fill();
  }

  // ---- the rolled edge: a thin keyline border painted inside, and the edge worn toward the ground coat
  const edge = S * 0.018;
  c.strokeStyle = `rgba(60,72,84,${0.35 + 0.3 * wear})`;
  c.lineWidth = edge;
  c.strokeRect(edge / 2, edge / 2, W - edge, H - edge);
  const kl = S * 0.055;
  const klW = S * 0.012;

  // ---- layout bands
  const head = o.head && o.style !== 'caption' ? o.head : '';
  const bandH = head ? H * (o.lines.length > 2 ? 0.27 : 0.33) : 0;
  const ink = LD.enamelInk;
  const red = LD.enamelRed;
  const redInk = o.red ?? red;
  // where the lettering's ink is (for the rain: water keeps a letter's width clear of every word)
  const inkBoxes: InkBox[] = [];
  const inkOf = (r: FitResult) => r.lines.forEach((l) => inkBoxes.push({ x: l.x, y: l.y - r.size * 0.8, w: l.w, h: r.size * 0.9, m: r.size * RAIN.clear }));
  if (head) {
    const bandCol = o.style === 'danger' ? red : ink;
    c.fillStyle = bandCol;
    c.fillRect(kl, kl, W - kl * 2, bandH);
    // a fine white rule inside the band, as painted
    c.strokeStyle = LD.enamel;
    c.lineWidth = klW * 0.6;
    c.strokeRect(kl + klW * 1.6, kl + klW * 1.6, W - kl * 2 - klW * 3.2, bandH - klW * 3.2);
    c.fillStyle = LD.enamel;
    const r = fitText(c, head, { x: kl + klW * 3, y: kl + klW * 2.2, w: W - kl * 2 - klW * 6, h: bandH - klW * 4.4 }, {
      id: `${o.id}/head`,
      family: FAM9,
      weight: 900,
      maxSize: bandH * 0.8,
      minSize: 12,
      upper: true,
      align: 'center',
      tracking: 0.08,
      maxLines: 1,
      padding: klW,
    });
    drawFitted(c, r);
    inkOf(r);
  }
  // keyline around the whole plate (ink), as sign plates carry
  c.strokeStyle = ink;
  c.lineWidth = klW;
  c.strokeRect(kl - klW * 1.6, kl - klW * 1.6, W - (kl - klW * 1.6) * 2, H - (kl - klW * 1.6) * 2);

  // body lines: one common size, the largest at which every line fits the body's width (wrapping up to
  // maxLines) and all of them together fit its height; then each line is laid out with kit/fit.ts in its own box
  const bx = kl + klW * 2.5;
  const by = kl + bandH + klW * 2;
  const bw = W - bx * 2;
  const bh = H - by - kl - klW * 2;
  const n = Math.max(1, o.lines.length);
  const LH = 1.0;
  const TR = 0.02;
  const pad = 4;
  const setF = (size: number) => {
    c.font = `700 ${size}px "${FAM}"`;
    (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${TR * size}px`;
  };
  const inkW = (t: string) => {
    const m = c.measureText(t);
    return Math.max(m.width, (m.actualBoundingBoxLeft ?? 0) + (m.actualBoundingBoxRight ?? m.width));
  };
  const count = (text: string, size: number) => {
    setF(size);
    const words = text.toUpperCase().split(/ +/);
    let lines = 1;
    let cur = '';
    for (const w of words) {
      const next = cur ? `${cur} ${w}` : w;
      if (!cur || inkW(next) <= bw - pad * 2 - 2) cur = next;
      else {
        lines++;
        cur = w;
      }
      if (inkW(w) > bw - pad * 2 - 2) return 99;
    }
    return lines;
  };
  let size = Math.floor(bh * 0.4);
  let counts: number[] = [];
  for (; size > 10; size -= 2) {
    counts = o.lines.map((t) => count(t, size));
    const gap = size * 0.55;
    const total = counts.reduce((a, k) => a + size * (1 + (k - 1) * LH) + pad * 2, 0) + gap * (n - 1);
    if (counts.every((k) => k <= o.maxLines) && total <= bh) break;
  }
  const gap = size * 0.55;
  const total = counts.reduce((a, k) => a + size * (1 + (k - 1) * LH) + pad * 2, 0) + gap * (n - 1);
  /** a two-line wrap split where the halves are most even (a sign painter's break), after punctuation if it can */
  const balance = (text: string, k: number) => {
    if (k !== 2) return text;
    setF(size);
    const words = text.toUpperCase().split(/ +/);
    let best = text;
    let score = Infinity;
    for (let j = 1; j < words.length; j++) {
      const a = words.slice(0, j).join(' ');
      const b = words.slice(j).join(' ');
      const wa = inkW(a), wb = inkW(b);
      if (Math.max(wa, wb) > bw - pad * 2 - 2) continue;
      const sc = Math.abs(wa - wb) - (/[?:,.;]$/.test(a) ? bw * 0.25 : 0);
      if (sc < score) {
        score = sc;
        best = `${a}\n${b}`;
      }
    }
    return best;
  };
  let y = by + (bh - total) / 2;
  o.lines.forEach((raw, i) => {
    const text = balance(raw, counts[i]);
    const h = size * (1 + (counts[i] - 1) * LH) + pad * 2;
    const r: FitResult = fitText(c, text, { x: bx, y, w: bw, h: h + 2 }, {
      id: `${o.id}/line${i}`, family: FAM, weight: 700, maxSize: size, minSize: Math.max(10, Math.floor(size * 0.9)),
      upper: true, align: 'center', tracking: TR, maxLines: o.maxLines, lineHeight: LH, padding: pad,
    });
    c.fillStyle = o.redLines?.includes(i) ? redInk : ink;
    drawFitted(c, r);
    inkOf(r);
    y += h + gap;
  });

  // ---- bolt holes (corners; and the long sides' middles on a long plate)
  const inset = S * 0.06 + kl * 0.15;
  const holes: [number, number][] = [
    [inset, inset],
    [W - inset, inset],
    [inset, H - inset],
    [W - inset, H - inset],
  ];
  if (W / H > 2.4) holes.push([W / 2, inset], [W / 2, H - inset]);
  const holeR = S * 0.022;

  // ---- chips: ragged flakes, ground coat ring, black iron, rust; recessed and matte in the data
  const chip = (x: number, y: number, r: number, k: number) => {
    const pts: [number, number][] = [];
    const m = 9 + Math.floor(R() * 6);
    for (let i = 0; i < m; i++) {
      const a = (i / m) * Math.PI * 2 + R() * 0.4;
      const rr = r * (0.55 + 0.6 * R());
      pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr * (0.7 + 0.5 * R())]);
    }
    const poly = (ctx: CanvasRenderingContext2D, s: number) => {
      ctx.beginPath();
      pts.forEach(([px, py], i) => {
        const qx = x + (px - x) * s, qy = y + (py - y) * s;
        if (i) ctx.lineTo(qx, qy);
        else ctx.moveTo(qx, qy);
      });
      ctx.closePath();
    };
    // ground coat (blue-grey) ring, then iron
    c.fillStyle = '#3d4650';
    poly(c, 1.0);
    c.fill();
    c.fillStyle = '#141414';
    poly(c, 0.78);
    c.fill();
    // rust in the iron
    for (let i = 0; i < 6; i++) {
      c.fillStyle = `rgba(${110 + Math.floor(R() * 40)},${50 + Math.floor(R() * 20)},${20 + Math.floor(R() * 12)},${0.35 + 0.4 * R()})`;
      c.beginPath();
      c.arc(x + (R() - 0.5) * r, y + (R() - 0.5) * r, r * (0.12 + 0.25 * R()), 0, Math.PI * 2);
      c.fill();
    }
    // a hairline of chipped enamel lip
    c.strokeStyle = 'rgba(255,255,250,0.35)';
    c.lineWidth = S * 0.0025;
    poly(c, 1.02);
    c.stroke();
    d.fillStyle = 'rgb(110,170,0)';
    poly(d, 1.0);
    d.fill();
    d.fillStyle = 'rgb(40,215,0)';
    poly(d, 0.78);
    d.fill();
    // rust bleeding down the white
    const streaks = 2 + Math.floor(R() * 4 * (0.4 + wear));
    for (let i = 0; i < streaks; i++) {
      const sx = x + (R() - 0.5) * r * 1.2;
      const len = r * (2 + 7 * R()) * (0.4 + wear);
      const w = r * (0.08 + 0.25 * R());
      const g = c.createLinearGradient(sx, y, sx, y + len);
      g.addColorStop(0, `rgba(120,58,26,${0.35 + 0.25 * k})`);
      g.addColorStop(0.5, `rgba(130,70,30,${0.12 + 0.1 * k})`);
      g.addColorStop(1, 'rgba(130,70,30,0)');
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(sx - w / 2, y);
      c.quadraticCurveTo(sx + (R() - 0.5) * w * 2, y + len * 0.5, sx + (R() - 0.5) * w, y + len);
      c.quadraticCurveTo(sx + w * 0.5, y + len * 0.5, sx + w / 2, y);
      c.fill();
      d.fillStyle = 'rgba(205,60,0,0.6)';
      d.fillRect(sx - w / 3, y, w * 0.66, len * 0.6);
    }
  };
  for (const [x, y] of holes) chip(x, y, holeR * (1.8 + 1.6 * R() * (0.5 + wear)), 1);
  // corner chips and a few edge chips
  const corners: [number, number][] = [
    [0, 0],
    [W, 0],
    [0, H],
    [W, H],
  ];
  for (const [x, y] of corners) if (R() < 0.45 + 0.5 * wear) chip(x, y, S * (0.03 + 0.05 * R() * wear), 0.8);
  const edges = Math.floor(2 + 6 * wear);
  for (let i = 0; i < edges; i++) {
    const side = Math.floor(R() * 4);
    const u = 0.1 + 0.8 * R();
    const [x, y] = side === 0 ? [u * W, 0] : side === 1 ? [W, u * H] : side === 2 ? [u * W, H] : [0, u * H];
    chip(x, y, S * (0.012 + 0.025 * R()), 0.6);
  }
  // the holes themselves (black, recessed to the bottom)
  for (const [x, y] of holes) {
    c.fillStyle = '#050505';
    c.beginPath();
    c.arc(x, y, holeR, 0, Math.PI * 2);
    c.fill();
    d.fillStyle = 'rgb(0,240,0)';
    d.beginPath();
    d.arc(x, y, holeR, 0, Math.PI * 2);
    d.fill();
  }
  // grime: fine specks and a few water runs
  for (let i = 0; i < 500 * (0.3 + wear); i++) {
    c.fillStyle = `rgba(40,34,26,${0.05 + 0.12 * R()})`;
    c.fillRect(R() * W, H * (0.3 + 0.7 * Math.sqrt(R())), 1 + R() * 2.5, 1 + R() * 2.5);
  }
  if (o.rain) paintRain(c, d, W, H, o.seed, o.rain, inkBoxes, head ? { x: kl, y: kl, w: W - kl * 2, h: bandH } : null);
  return { face, data, holes: holes.map(([x, y]) => [x / W, y / H] as [number, number]) };
}

/** rain on a plate (EnamelOpts.rain): `beads` at rain 1, their radius (of the plate's short side), `runs` and their
 *  length (of its height), `sheen` = ldPaint's `wet` at rain 1. `clear` = how far every bead and run keeps from the
 *  lettering, in letter sizes (0.45 = a letter's width: the words stay clean; round 8's check). `lip` = the share of
 *  the beads that gather along the plate's lower lip, where water collects before it drips. `gloss` = the lamp's soft,
 *  streaked shine in the wet header band at rain 1 (the one place a wet enamel plate shows its sheen head on: the
 *  black), reaching `glossFall` of the band's height down it */
export const RAIN = { beads: 45, r: [0.006, 0.014] as [number, number], runs: 4, run: [0.14, 0.34] as [number, number], sheen: 0.22, clear: 0.45, lip: 0.34, gloss: 0.3, glossFall: [0.3, 0.8] as [number, number] };

/** a line of lettering's ink on the plate's canvas, and the margin (px) water keeps from it */
interface InkBox { x: number; y: number; w: number; h: number; m: number }

/** beads and runs of water: raised and glassy in the data (R height, G roughness), a faint dark rim and a small lit
 *  cap on the face (the lamp hangs above, so the bead's top takes it). None nearer a letter than its line's margin */
function paintRain(c: CanvasRenderingContext2D, d: CanvasRenderingContext2D, W: number, H: number, seed: number, rain: number, ink: InkBox[], band: { x: number; y: number; w: number; h: number } | null) {
  const R = rng(seed * 7 + 13);
  const S = Math.min(W, H);
  /** true where a mark of radius r at (x, y) stands clear of all lettering */
  const clear = (x: number, y: number, r: number) =>
    ink.every((b) => Math.hypot(Math.max(b.x - x, 0, x - (b.x + b.w)), Math.max(b.y - y, 0, y - (b.y + b.h))) > r + b.m);
  if (band && RAIN.gloss > 0) {
    // the lamp in the wet black band: a soft shine from its top edge, brightest under the lamp, broken into the
    // streaks of the water sheeting down it (two octaves of value noise across the band; still)
    const cell = (k: number) => Array.from({ length: k + 2 }, () => R());
    const n1 = cell(11), n2 = cell(37);
    const at = (a: number[], u: number) => {
      const x = u * (a.length - 2), i = Math.floor(x), f = x - i, sf = f * f * (3 - 2 * f);
      return a[i] + (a[i + 1] - a[i]) * sf;
    };
    c.save();
    c.beginPath();
    c.rect(band.x, band.y, band.w, band.h);
    c.clip();
    const step = Math.max(1, Math.round(W / 700));
    for (let px = 0; px < band.w; px += step) {
      const u = px / band.w;
      const nz = 0.62 * at(n1, u) + 0.38 * at(n2, u);
      const fall = Math.exp(-(((u - 0.5) / 0.4) ** 2));
      const a = RAIN.gloss * rain * fall * (0.12 + 1.9 * nz * nz * nz);
      const len = band.h * (RAIN.glossFall[0] + (RAIN.glossFall[1] - RAIN.glossFall[0]) * at(n1, u));
      const g = c.createLinearGradient(0, band.y, 0, band.y + len);
      g.addColorStop(0, `rgba(255,236,206,${a.toFixed(4)})`);
      g.addColorStop(0.45, `rgba(255,236,206,${(a * 0.4).toFixed(4)})`);
      g.addColorStop(1, 'rgba(255,236,206,0)');
      c.fillStyle = g;
      c.fillRect(band.x + px, band.y, step, len);
    }
    c.restore();
  }
  const bead = (x: number, y: number, r: number) => {
    const gd = d.createRadialGradient(x, y - r * 0.2, 0, x, y, r);
    gd.addColorStop(0, 'rgba(238,8,0,1)');
    gd.addColorStop(0.75, 'rgba(230,10,0,0.9)');
    gd.addColorStop(1, 'rgba(225,14,0,0)');
    d.fillStyle = gd;
    d.beginPath();
    d.ellipse(x, y, r, r * 1.08, 0, 0, Math.PI * 2);
    d.fill();
    // the face, as a drop lit from above looks: a thin darker rim, the lamp's glint at the top, and the light it
    // gathers as a soft bright crescent at its foot
    const gf = c.createRadialGradient(x, y, r * 0.7, x, y, r * 1.05);
    gf.addColorStop(0, 'rgba(0,0,0,0)');
    gf.addColorStop(1, 'rgba(30,24,18,0.10)');
    c.fillStyle = gf;
    c.beginPath();
    c.ellipse(x, y, r, r * 1.08, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = 'rgba(255,252,242,0.6)';
    c.beginPath();
    c.ellipse(x - r * 0.12, y - r * 0.5, r * 0.26, r * 0.17, -0.3, 0, Math.PI * 2);
    c.fill();
    const gc = c.createRadialGradient(x, y + r * 0.45, 0, x, y + r * 0.45, r * 0.6);
    gc.addColorStop(0, 'rgba(255,250,236,0.35)');
    gc.addColorStop(1, 'rgba(255,250,236,0)');
    c.fillStyle = gc;
    c.beginPath();
    c.ellipse(x, y + r * 0.45, r * 0.6, r * 0.4, 0, 0, Math.PI * 2);
    c.fill();
  };
  const n = Math.round(RAIN.beads * rain);
  for (let i = 0; i < n; i++) {
    const r = S * (RAIN.r[0] + (RAIN.r[1] - RAIN.r[0]) * R() * R());
    const onLip = i < n * RAIN.lip;
    for (let k = 0; k < 30; k++) {
      const x = W * (0.03 + 0.94 * R());
      const y = onLip ? H - S * (0.012 + 0.05 * R() * R()) : H * (0.05 + 0.9 * Math.sqrt(R()));
      if (!clear(x, y, r)) continue;
      bead(x, y, onLip ? r * 1.15 : r);
      break;
    }
  }
  const runs = Math.round(RAIN.runs * rain);
  for (let i = 0; i < runs; i++) {
    for (let k = 0; k < 60; k++) {
      // most start under the top edge at a side, where the bolts and the rolled edge shed their water
      const side = R() < 0.75;
      const x0 = W * (side ? (R() < 0.5 ? 0.05 + 0.1 * R() : 0.85 + 0.1 * R()) : 0.04 + 0.92 * R());
      const y0 = H * (0.1 + 0.45 * R());
      const len = H * (RAIN.run[0] + (RAIN.run[1] - RAIN.run[0]) * R());
      const w = S * (0.005 + 0.003 * R());
      const wig = (R() - 0.5) * S * 0.02;
      const bx = [x0, x0 + wig, x0 - wig * 0.6, x0 + wig * 0.3];
      const by = [y0, y0 + len * 0.35, y0 + len * 0.7, y0 + len];
      let ok = y0 + len + w * 4 < H * 0.97 && clear(bx[3], by[3] + w, w * 1.9);
      for (let q = 0; q <= 14 && ok; q++) {
        const t = q / 14, m = 1 - t;
        const B = (p: number[]) => m * m * m * p[0] + 3 * m * m * t * p[1] + 3 * m * t * t * p[2] + t * t * t * p[3];
        ok = clear(B(bx), B(by), w);
      }
      if (!ok) continue;
      const path = (g: CanvasRenderingContext2D) => {
        g.beginPath();
        g.moveTo(bx[0], by[0]);
        g.bezierCurveTo(bx[1], by[1], bx[2], by[2], bx[3], by[3]);
      };
      d.lineCap = 'round';
      d.strokeStyle = 'rgba(238,12,0,0.95)';
      d.lineWidth = w;
      path(d);
      d.stroke();
      c.lineCap = 'round';
      c.strokeStyle = 'rgba(30,24,18,0.06)';
      c.lineWidth = w * 1.3;
      path(c);
      c.stroke();
      c.strokeStyle = 'rgba(255,250,236,0.3)';
      c.lineWidth = w * 0.35;
      c.save();
      c.translate(-w * 0.25, 0);
      path(c);
      c.stroke();
      c.restore();
      bead(bx[3], by[3] + w, w * 1.9);
      break;
    }
  }
}

let BOLT_MAT: THREE.ShaderMaterial | null = null;

/**
 * The caged work lamp: a bracket arm back to the wall, a reflector shade, a bulb, a wire cage. It is a light on
 * THE NIGHT's model (a point light every ld surface catches: the plate under it, the tower's steel, the rain).
 * `power` scales with the lamp's size (a bigger plate's lamp hangs further off).
 */
export class WorkLamp {
  readonly group = new THREE.Group();
  /** the bulb's centre (lamp-local) */
  readonly bulbAt = new THREE.Vector3(0, -0.005, 0);
  power: number;
  /** keep this lamp's light in the night's light set whenever it is lit (ld-neon NightLight.pin) */
  pin = false;
  private level = 0;
  private bulb: THREE.MeshBasicMaterial;
  private glowMat: THREE.MeshBasicMaterial;
  private col = new THREE.Color(LD.workLamp);
  constructor(o: { power?: number; scale?: number } = {}) {
    const s = o.scale ?? 1;
    this.bulbAt.multiplyScalar(s);
    const steel = ldSurface({ color: '#1d2125', rough: 0.4, metal: 0.6, wet: 0.4 });
    const shadeOut = ldSurface({ color: '#23302a', rough: 0.35, f0: 0.05, wet: 0.5 });
    const shadeIn = ldSurface({ color: '#d8d4c8', rough: 0.3, side: THREE.BackSide, emissive: '#000000' });
    this.shadeIn = shadeIn;
    // shade: a cone opening downward (its mouth at y = 0)
    const shadeGeo = new THREE.CylinderGeometry(0.035 * s, 0.11 * s, 0.1 * s, 24, 1, true);
    const shade = new THREE.Mesh(shadeGeo, shadeOut);
    shade.position.y = 0.05 * s;
    const inner = new THREE.Mesh(shadeGeo, shadeIn);
    inner.position.y = 0.05 * s;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.02 * s, 0.035 * s, 0.03 * s, 16), steel);
    cap.position.y = 0.115 * s;
    this.bulb = new THREE.MeshBasicMaterial({ color: new THREE.Color(LD.workLamp).multiplyScalar(0.05) });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.03 * s, 16, 12), this.bulb);
    bulb.position.copy(this.bulbAt);
    this.glowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(LD.workLamp), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    const glow = new THREE.Mesh(new THREE.SphereGeometry(0.07 * s, 16, 12), this.glowMat);
    glow.position.copy(this.bulbAt);
    // the wire cage: rings and ribs under the mouth
    const wire = ldSurface({ color: '#2a2d30', rough: 0.45, metal: 0.7 });
    const cage = new THREE.Group();
    for (const [y, r] of [
      [-0.01, 0.105],
      [-0.06, 0.085],
      [-0.1, 0.04],
    ] as const) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r * s, 0.0025 * s, 6, 32), wire);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = y * s;
      cage.add(ring);
    }
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const pts = [
        new THREE.Vector3(Math.cos(a) * 0.105 * s, -0.01 * s, Math.sin(a) * 0.105 * s),
        new THREE.Vector3(Math.cos(a) * 0.085 * s, -0.06 * s, Math.sin(a) * 0.085 * s),
        new THREE.Vector3(Math.cos(a) * 0.04 * s, -0.1 * s, Math.sin(a) * 0.04 * s),
        new THREE.Vector3(0, -0.108 * s, 0),
      ];
      cage.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 8, 0.0022 * s, 5), wire));
    }
    // bracket arm back to the wall (−z) and its plate
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.008 * s, 0.008 * s, 0.32 * s, 8), steel);
    arm.rotation.x = Math.PI / 2;
    arm.position.set(0, 0.13 * s, -0.16 * s);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.06 * s, 0.09 * s, 0.01 * s), steel);
    plate.position.set(0, 0.13 * s, -0.32 * s);
    // its cable
    const cable = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.13 * s, 0), new THREE.Vector3(0, 0.2 * s, -0.08 * s), new THREE.Vector3(0.02 * s, 0.24 * s, -0.3 * s)]), 12, 0.004 * s, 6),
      ldSurface({ color: '#0b0b0c', rough: 0.4, wet: 0.5 }),
    );
    this.group.add(shade, inner, cap, bulb, glow, cage, arm, plate, cable);
    this.power = o.power ?? 2.0 * s * s;
    const w = new THREE.Vector3();
    nightLight(this.group, (out) => {
      if (this.level <= 0.001) return;
      this.group.updateWorldMatrix(true, false);
      w.copy(this.bulbAt).applyMatrix4(this.group.matrixWorld);
      out.push({ p0: w.clone(), p1: w.clone(), c: this.col.clone().multiplyScalar(this.power * this.level), pin: this.pin });
    });
  }
  private shadeIn: THREE.ShaderMaterial;
  setLevel(l: number) {
    this.level = l;
    this.bulb.color.set(LD.workLamp).multiplyScalar(0.05 + 9 * l);
    this.glowMat.opacity = 0.16 * l;
    // the inside of the reflector glows with the bulb
    this.shadeIn.uniforms.uEmissive.value.set(LD.workLamp).multiplyScalar(0.25 * l);
  }
}

export class EnamelPlate {
  /** origin at the plate's centre, face toward +z */
  readonly group = new THREE.Group();
  readonly width: number;
  readonly height: number;
  readonly lamp?: WorkLamp;
  private mat: THREE.ShaderMaterial;
  private constructor(o: EnamelOpts, painted: ReturnType<typeof paintPlate>) {
    const w = (this.width = o.width ?? 1.2);
    const h = (this.height = o.height ?? 0.8);
    const mk = (cv: HTMLCanvasElement) => {
      const t = new THREE.CanvasTexture(cv);
      t.colorSpace = THREE.NoColorSpace;
      t.anisotropy = 8;
      t.generateMipmaps = true;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      return t;
    };
    this.mat = ldPaint({ map: mk(painted.face), data: mk(painted.data), clearcoat: o.coat ?? COAT, spec: o.coat ?? COAT, bump: 0.6, env: 0.6, ...(o.rain ? { wet: RAIN.sheen * o.rain } : {}) });
    // a thin plate with a rolled (bevelled) edge; the face's UVs span the plate
    const r = Math.min(w, h) * 0.035;
    const s = new THREE.Shape();
    s.moveTo(-w / 2 + r, -h / 2);
    s.lineTo(w / 2 - r, -h / 2);
    s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
    s.lineTo(w / 2, h / 2 - r);
    s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
    s.lineTo(-w / 2 + r, h / 2);
    s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
    s.lineTo(-w / 2, -h / 2 + r);
    s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
    const bev = Math.min(w, h) * 0.008;
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.002, bevelEnabled: true, bevelThickness: bev * 0.6, bevelSize: bev, bevelSegments: 3, curveSegments: 6 });
    geo.translate(0, 0, -0.001);
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + w / 2) / w, (pos.getY(i) + h / 2) / h);
    uv.needsUpdate = true;
    geo.computeVertexNormals();
    this.group.add(new THREE.Mesh(geo, this.mat));
    // bolts in the holes (hex heads on washers, rusty)
    if (!BOLT_MAT) BOLT_MAT = ldSurface({ color: '#3a2a20', rough: 0.75, metal: 0.4, grit: 300 });
    const S = Math.min(w, h);
    const washer = new THREE.CylinderGeometry(S * 0.03, S * 0.03, S * 0.004, 16);
    washer.rotateX(Math.PI / 2);
    const head = new THREE.CylinderGeometry(S * 0.019, S * 0.019, S * 0.012, 6);
    head.rotateX(Math.PI / 2);
    painted.holes.forEach(([u, v], i) => {
      const x = (u - 0.5) * w;
      const y = (0.5 - v) * h;
      const ws = new THREE.Mesh(washer, BOLT_MAT!);
      ws.position.set(x, y, bev * 0.6 + S * 0.002);
      const hd = new THREE.Mesh(head, BOLT_MAT!);
      hd.position.set(x, y, bev * 0.6 + S * 0.009);
      hd.rotation.z = hash(i + (o.seed ?? 0) * 3.1) * 1.05;
      this.group.add(ws, hd);
    });
    if (o.lamp !== false) {
      const k = Math.max(0.6, Math.min(2.4, w / 1.2));
      const lamp = (this.lamp = new WorkLamp({ power: o.lampPower ?? LAMP_K * k * k, scale: o.lampScale ?? k }));
      // a plate's lamp always lights its plate: at this power it would lose its place in the night's strongest lights
      // (hook 2's and hook 3's plates went dark) and flicker in and out of the set beside neon
      lamp.pin = true;
      lamp.group.position.set(0, h / 2 + 0.2 * k, 0.34 * k);
      if (o.lampSide === 'bottom') {
        lamp.group.position.y = -(h / 2 + 0.2 * k);
        lamp.group.rotation.z = Math.PI;
      }
      this.group.add(lamp.group);
    }
  }
  static async create(o: EnamelOpts) {
    await enamelFontsReady();
    const w = o.width ?? 1.2;
    const h = o.height ?? 0.8;
    const W = 2048;
    const H = Math.max(256, Math.round((W * h) / w));
    const painted = paintPlate({ ...o, seed: o.seed ?? 1, wear: o.wear ?? 0.5, maxLines: o.maxLines ?? 2, lines: o.lines }, W, Math.min(2048, H));
    return new EnamelPlate(o, painted);
  }
  update(_t: number, u: EnamelUpdate = {}) {
    const lv = u.level ?? 1;
    this.lamp?.setLevel((u.lamp ?? 1) * lv);
    // the blackout takes the plate too (nothing lights it, and nothing glows on it)
    this.mat.uniforms.uLevel.value = lv;
  }
}
