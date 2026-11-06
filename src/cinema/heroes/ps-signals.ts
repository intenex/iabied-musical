import * as THREE from 'three';
import type { Cinema } from '../cinema.ts';
import { loadFonts } from '../../motion/fonts.ts';
import { clamp01, lerp, smooth, seg, hash } from '../kit/anim.ts';
import { parsePath } from './gh-professor.ts';
import { PS } from '../songs/stick/palette.ts';

/**
 * THE BRIDGE'S DIAGRAMS (No. 08 "Point a Stick", builder E; used by br1 + br2).
 * The lookout's answer to "it's trapped in a box with no hands", drawn the
 * codex way: painted bark paper (amate) with bold black contours, standing in
 * a real 3D diorama at night, and signals as running points of light.
 *
 * Colour code (palette.ts PS): a HUMAN signal (nerves, an email, a phone call)
 * is warm fire-gold light; the AI's signals are LATTICE blue (the mind's own
 * colour, and nothing else's). The codex world is ink on amate.
 *
 * Units: metres, y up. Drawings are authored in centimetres (y-up) and scaled
 * by 0.01. Pure functions of the params you pass; build once in setup.
 *
 * ---------------------------------------------------------------- API
 *   await signalsReady()                       fonts for the canvas art (once, before building)
 *   SIG                                        colours (THREE.Color, HDR-ready) and sizes
 *
 *   paperMat(cin, { map?, color?, rough?, env?, bump?, side? })   lit paper (env controlled)
 *   amate(c, w, h, { tone: 'light'|'dark'|'night', seed })        bark-paper fibre texture on a canvas
 *
 *   new PaperPiece(cin, {                      a cut paper/card piece with real thickness
 *     outline: THREE.Vector2[] (m, local; or rect: [w, h] centred),
 *     thick (m, 0.004), px (canvas px per m), seed,
 *     draw(c, u) front face art: c is a canvas in piece space; u.x(m)/u.y(m) map metres → px,
 *     back?(c, u) back face art (default the front's), backFlip: 'x' | 'y' (how it is turned to show its back),
 *     glow?(c, u) light-emitting art (drawn on black; e.g. a phone's screen) → .setGlow(k),
 *     paper: 'light' | 'dark' | 'night' (the base under draw), edge, contour (an ink outline, m),
 *     anchor: [ax, ay] (m) where the piece's origin sits (its pivot / hinge),
 *   })
 *     .root (Group; place/rotate it), .mesh, .front/.backMat (materials), .w/.h (m)
 *     .redraw()                                re-run draw (live text; call from prepare)
 *
 *   new Thread(cin, points: Vector3[], { radius, color, intensity, dash, straight })
 *     a glowing signal line (a thin emissive tube) that draws itself and carries pulses
 *     .set({ draw 0..1 (front), tail 0..1, base (glow of the drawn line), head (the bright front),
 *            pulses?: number[] (positions 0..1), pulseAmp, pulseW (m), show, color? })
 *     .at(u) world point at arc-length fraction u, .length (m), .mesh
 *
 *   new Glints(cin, n, { color, size })        additive points of light that defocus themselves
 *     .set(i, pos | null, amp = 1, size?) per point, .clear(), then .commit()
 *
 *   new AnatomyFigure(cin, { scale = 1, seat = true, words: { skull } })
 *     A codex person in profile (facing +x of its root, feet on y = 0), an anatomy
 *     cut-away: the skull with the brain inside, the spine, nerves to the limbs in
 *     cochineal ink, leg bones with a knee hinge, a heart. Cut paper with thickness;
 *     jointed like a paper puppet, on a reed seat (icpalli).
 *     .root                                    place / turn it (faces +x; the card faces +z)
 *     .update({ t, stand 0..1 (seated on its reed seat → standing), lean (rad), nod,
 *               point: Vector3 | null + pointAmt (the near arm aims its hand at a world target),
 *               pulses: { t0, speed?, branches? ('legs' | 'arm' | 'all') }[] (each leaves the brain at t0),
 *               brain 0..1 (the brain's own glow), nerves 0..1 (the drawn nerves' glow),
 *               skullBox 0..1 (a codex frame draws itself round the head, with its tag),
 *               regions?: { body, head } paper brightness (the knowledge map),
 *               seat? (show the reed seat), stone? 0..1 (a stone held in the near fist) })
 *     .finger() world fingertip, .brainWorld(), .headWorld(), .hipWorld(), .stoneWorld()
 *     AnatomyFigure.fingerTime(pulse) → when a pulse reaches the fingertip; PULSE_SPEED (cm/s)
 *
 *   new SignalMap(cin, { w, centre, earth: planet.ts earth(), height?: (x, z) => y })
 *     the world as a dark codex map (night amate, land in bark-brown, coasts in pale ink),
 *     draped over `height`; .ll(lon, lat, y?) world point on it, .route([[lon, lat]...]) dense points
 *   cargoShip(cin, len)                         a codex container ship standee (bow +x, keel y = 0)
 *   clayStamp(cin, w, d)                        a terracotta stamp (sello): origin at the die face, knob +y
 *   new Hands(cin, n, size)                     pop-up paper hands holding a coin: .set(i, { pos, yaw, up, scale, sway })
 *   new Fans(cin, n)                            round avatar cards cheering with maize scrolls: .set(i, { pos, yaw, up, cheer, t, scale })
 *   tagPiece(cin, word, o)                      a word on a small paper tag
 *   GLYPH.envelope/handset/order/launch/coin/botBrain(c, ...) canvas glyphs; amate(), paperMat(), fibreBump()
 *
 * All visible words come in from the caller (copy.ts BR1 / BR2); defaults live
 * in copy.ts SIGNALS.
 */

// ---------------------------------------------------------------- colours, units
const C = (hex: string) => new THREE.Color(hex);
export const SIG = {
  /** human signals: warm fire-gold light */
  gold: C('#FFB45A'),
  goldHot: C('#FFE2B0'),
  /** the AI's signals: the lattice */
  lattice: C(PS.lattice),
  latticeCore: C(PS.latticeCore),
  ink: PS.ink,
  /** codex paints (sRGB strings for canvases) */
  skin: '#B4703E',
  skinDeep: '#93552B',
  brain: '#D98C86',
  brainDeep: '#B05A57',
  bone: PS.cotton,
  nerve: PS.cochineal,
  /** cm → m */
  CM: 0.01,
};

// ---------------------------------------------------------------- fonts
let fontsP: Promise<void> | null = null;
export function signalsReady(): Promise<void> {
  fontsP ??= (async () => {
    await loadFonts();
    await Promise.all(
      [
        '900 100px "Big Shoulders Display"',
        '800 100px "Big Shoulders Display"',
        '700 100px "Big Shoulders Display"',
        '600 100px "Fraunces"',
        'italic 500 100px "Fraunces"',
        '500 40px "Martian Mono"',
        '700 40px "Martian Mono"',
        '600 40px "Inter Tight"',
        '800 40px "Inter Tight"',
      ].map((f) => document.fonts.load(f)),
    );
  })();
  return fontsP;
}

// ---------------------------------------------------------------- canvas art
export function cnv(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const cv = document.createElement('canvas');
  cv.width = Math.max(2, Math.round(w));
  cv.height = Math.max(2, Math.round(h));
  return [cv, cv.getContext('2d', { willReadFrequently: true })!];
}
export function tex(cv: HTMLCanvasElement, srgb = true): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 16;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.needsUpdate = true;
  return t;
}
const h2 = (x: number, y: number, s = 0) => {
  const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
  return v - Math.floor(v);
};

export type PaperTone = 'light' | 'dark' | 'night';
const TONES: Record<PaperTone, { base: string; light: string; dark: string; fib: number }> = {
  light: { base: PS.amate, light: PS.amateLight, dark: PS.amateDeep, fib: 0.32 },
  dark: { base: '#3A2C1E', light: '#6B5238', dark: '#1C140D', fib: 0.3 },
  night: { base: '#1A1712', light: '#3B3226', dark: '#0B0907', fib: 0.34 },
};

/**
 * Amate (bark paper): beaten fibres crossing in a loose net, mottled, with
 * darker knots. Draws over the whole canvas. Deterministic.
 */
export function amate(c: CanvasRenderingContext2D, w: number, h: number, o: { tone?: PaperTone; seed?: number; scale?: number } = {}) {
  const T = TONES[o.tone ?? 'light'];
  const seed = o.seed ?? 1;
  const k = o.scale ?? Math.max(w, h) / 1024;
  c.save();
  c.fillStyle = T.base;
  c.fillRect(0, 0, w, h);
  // large mottle
  for (let i = 0; i < 26; i++) {
    const x = h2(i, 1, seed) * w;
    const y = h2(i, 2, seed) * h;
    const r = (0.15 + 0.3 * h2(i, 3, seed)) * Math.max(w, h);
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    const col = h2(i, 4, seed) > 0.5 ? T.light : T.dark;
    g.addColorStop(0, col);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.globalAlpha = 0.18;
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  }
  // the fibre net: long wavy strands in two loose directions
  const n = Math.round(260 * Math.sqrt((w * h) / (1024 * 1024)));
  c.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const vert = h2(i, 5, seed) > 0.5;
    const x0 = h2(i, 6, seed) * w;
    const y0 = h2(i, 7, seed) * h;
    const len = (0.25 + 0.6 * h2(i, 8, seed)) * (vert ? h : w);
    const ang = (vert ? Math.PI / 2 : 0) + (h2(i, 9, seed) - 0.5) * 0.5;
    const dark = h2(i, 10, seed) > 0.45;
    c.strokeStyle = dark ? T.dark : T.light;
    c.globalAlpha = T.fib * (0.35 + 0.65 * h2(i, 11, seed));
    c.lineWidth = (0.8 + 2.6 * h2(i, 12, seed) * h2(i, 13, seed)) * k;
    c.beginPath();
    const steps = 14;
    for (let s = 0; s <= steps; s++) {
      const u = s / steps;
      const wob = Math.sin(u * 7 + i) * 6 * k + Math.sin(u * 19 + i * 3) * 2 * k;
      const x = x0 + Math.cos(ang) * len * (u - 0.5) - Math.sin(ang) * wob;
      const y = y0 + Math.sin(ang) * len * (u - 0.5) + Math.cos(ang) * wob;
      if (s === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.stroke();
  }
  // knots and specks
  for (let i = 0; i < n * 0.6; i++) {
    c.globalAlpha = 0.25 * h2(i, 14, seed);
    c.fillStyle = T.dark;
    const r = (0.6 + 2.2 * h2(i, 15, seed) ** 3) * k;
    c.beginPath();
    c.ellipse(h2(i, 16, seed) * w, h2(i, 17, seed) * h, r * 1.8, r, h2(i, 18, seed) * 3, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

/** maps a piece's metres (y up, origin at the anchor) to canvas px */
export interface PieceUV {
  x: (m: number) => number;
  y: (m: number) => number;
  /** metres → px (lengths) */
  s: (m: number) => number;
  w: number;
  h: number;
}

/** trace an absolute SVG-ish path (cm, y-up) onto a canvas through a cm → px map */
export function tracePath(c: CanvasRenderingContext2D, d: string, u: PieceUV, close = true, seg = 10) {
  const pts = parsePath(d, seg);
  c.beginPath();
  pts.forEach((p, i) => {
    const x = u.x(p.x * SIG.CM);
    const y = u.y(p.y * SIG.CM);
    if (i === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
  });
  if (close) c.closePath();
}
/** an ink line through cm points (y-up), with a faint bleed under it */
export function inkLine(c: CanvasRenderingContext2D, pts: [number, number][], u: PieceUV, widthCm: number, color: string = PS.ink, smoothIt = true) {
  const P = smoothIt ? catmull(pts, 6) : pts;
  for (const pass of [0, 1]) {
    c.save();
    c.strokeStyle = color;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.lineWidth = u.s(widthCm * SIG.CM) * (pass ? 1 : 1.5);
    c.globalAlpha = pass ? 0.95 : 0.25;
    if (!pass) c.filter = `blur(${Math.max(0.5, u.s(widthCm * SIG.CM) * 0.4).toFixed(1)}px)`;
    c.beginPath();
    P.forEach(([x, y], i) => (i ? c.lineTo(u.x(x * SIG.CM), u.y(y * SIG.CM)) : c.moveTo(u.x(x * SIG.CM), u.y(y * SIG.CM))));
    c.stroke();
    c.restore();
  }
}
/** a smooth polyline through points (centripetal-ish Catmull-Rom, 2D) */
export function catmull(pts: [number, number][], per = 8): [number, number][] {
  if (pts.length < 3) return pts;
  const out: [number, number][] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let k = 0; k < per; k++) {
      const t = k / per;
      const t2 = t * t;
      const t3 = t2 * t;
      const f = (a: number, b: number, c2: number, d: number) => 0.5 * (2 * b + (-a + c2) * t + (2 * a - 5 * b + 4 * c2 - d) * t2 + (-a + 3 * b - 3 * c2 + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}
/** text set on a canvas with tracking; returns its width */
export function setText(c: CanvasRenderingContext2D, str: string, x: number, y: number, font: string, color: string, o: { track?: number; align?: CanvasTextAlign; base?: CanvasTextBaseline; maxW?: number } = {}) {
  c.save();
  c.font = font;
  (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${o.track ?? 0}px`;
  c.textAlign = o.align ?? 'left';
  c.textBaseline = o.base ?? 'alphabetic';
  c.fillStyle = color;
  let w = c.measureText(str).width;
  if (o.maxW && w > o.maxW) {
    c.translate(x, y);
    c.scale(o.maxW / w, 1);
    c.fillText(str, 0, 0);
    w = o.maxW;
  } else c.fillText(str, x, y);
  c.restore();
  return w;
}

// ---------------------------------------------------------------- materials
export function paperMat(cin: Cinema, o: { map?: THREE.Texture; color?: THREE.ColorRepresentation; rough?: number; env?: number; bump?: THREE.Texture; bumpScale?: number; side?: THREE.Side; emissive?: THREE.ColorRepresentation; emissiveMap?: THREE.Texture; emissiveIntensity?: number } = {}) {
  const m = new THREE.MeshStandardMaterial({
    map: o.map ?? null,
    color: new THREE.Color(o.color ?? 0xffffff),
    roughness: o.rough ?? 0.9,
    metalness: 0,
    side: o.side ?? THREE.FrontSide,
    bumpMap: o.bump ?? null,
    bumpScale: o.bumpScale ?? 0.6,
    emissive: new THREE.Color(o.emissive ?? 0x000000),
    emissiveMap: o.emissiveMap ?? null,
    emissiveIntensity: o.emissiveIntensity ?? 1,
  });
  // the r186 environment gotcha (docs/07-cinema.md): own envMap, near-zero fill
  m.envMap = cin.envMap;
  m.envMapIntensity = o.env ?? 0.025;
  return m;
}

let fibreTex: THREE.CanvasTexture | null = null;
/** a shared tileable fibre bump (grey) for every paper face */
export function fibreBump(): THREE.CanvasTexture {
  if (fibreTex) return fibreTex;
  const [cv, c] = cnv(512, 512);
  amate(c, 512, 512, { tone: 'light', seed: 77, scale: 0.7 });
  const img = c.getImageData(0, 0, 512, 512);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const v = 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2];
    d[i] = d[i + 1] = d[i + 2] = v;
  }
  c.putImageData(img, 0, 0);
  fibreTex = tex(cv, false);
  fibreTex.wrapS = fibreTex.wrapT = THREE.RepeatWrapping;
  return fibreTex;
}

// ---------------------------------------------------------------- a cut paper piece
export interface PieceOpts {
  outline?: THREE.Vector2[];
  rect?: [number, number];
  thick?: number;
  /** canvas px per metre (capped to 2048 px a side) */
  px?: number;
  seed?: number;
  draw?: (c: CanvasRenderingContext2D, u: PieceUV) => void;
  back?: (c: CanvasRenderingContext2D, u: PieceUV) => void;
  backFlip?: 'x' | 'y';
  paper?: PaperTone;
  edge?: THREE.ColorRepresentation;
  /** where the piece's origin sits, in the outline's own metres (default: as given) */
  anchor?: [number, number];
  /** hand-cut wobble of a rect's edge (m) */
  wobble?: number;
  rough?: number;
  env?: number;
  shadows?: boolean;
  /** draw an ink contour round the face (codex), width in m */
  contour?: number;
  /** light-emitting art on the face (drawn on black; e.g. a lattice avatar): .setGlow(k) */
  glow?: (c: CanvasRenderingContext2D, u: PieceUV) => void;
}

function wobbleRect(w: number, h: number, wob: number, seed: number) {
  const pts: THREE.Vector2[] = [];
  const per = 10;
  const corners: [number, number][] = [
    [-w / 2, -h / 2],
    [w / 2, -h / 2],
    [w / 2, h / 2],
    [-w / 2, h / 2],
  ];
  for (let s = 0; s < 4; s++) {
    const a = corners[s];
    const b = corners[(s + 1) % 4];
    for (let k = 0; k < per; k++) {
      const u = k / per;
      const x = lerp(a[0], b[0], u);
      const y = lerp(a[1], b[1], u);
      const nx = s === 1 ? 1 : s === 3 ? -1 : 0;
      const ny = s === 0 ? -1 : s === 2 ? 1 : 0;
      const d = k === 0 ? 0 : (Math.sin(u * 9 + seed + s) * 0.6 + (hash(seed * 7 + s * 31 + k) - 0.5) * 0.8) * wob;
      pts.push(new THREE.Vector2(x + nx * d, y + ny * d));
    }
  }
  return pts;
}

export class PaperPiece {
  readonly root = new THREE.Group();
  readonly mesh: THREE.Mesh;
  readonly front: THREE.MeshStandardMaterial;
  readonly backMat: THREE.MeshStandardMaterial;
  readonly w: number;
  readonly h: number;
  readonly outline: THREE.Vector2[];
  private cv: HTMLCanvasElement;
  private c: CanvasRenderingContext2D;
  private u: PieceUV;
  private map: THREE.CanvasTexture;
  private base: HTMLCanvasElement;
  constructor(readonly cin: Cinema, readonly o: PieceOpts) {
    const seed = o.seed ?? 3;
    let outline = o.outline ?? wobbleRect(o.rect![0], o.rect![1], o.wobble ?? 0.0012, seed);
    if (o.anchor) outline = outline.map((p) => new THREE.Vector2(p.x - o.anchor![0], p.y - o.anchor![1]));
    this.outline = outline;
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (const p of outline) {
      x0 = Math.min(x0, p.x);
      y0 = Math.min(y0, p.y);
      x1 = Math.max(x1, p.x);
      y1 = Math.max(y1, p.y);
    }
    // a little margin so the contour isn't clipped at the texture's edge
    const pad = 0.002;
    x0 -= pad;
    y0 -= pad;
    x1 += pad;
    y1 += pad;
    this.w = x1 - x0;
    this.h = y1 - y0;
    const px = Math.min(o.px ?? 2400, 2048 / Math.max(this.w, this.h));
    const W = Math.ceil(this.w * px);
    const H = Math.ceil(this.h * px);
    const u: PieceUV = { x: (m) => (m - x0) * px, y: (m) => (y1 - m) * px, s: (m) => m * px, w: W, h: H };
    this.u = u;
    [this.cv, this.c] = cnv(W, H);
    // the paper under the art (kept, so redraw() is cheap)
    const [bcv, bc] = cnv(W, H);
    amate(bc, W, H, { tone: o.paper ?? 'light', seed, scale: Math.max(0.5, px / 2400) });
    this.base = bcv;
    this.paint();
    this.map = tex(this.cv);
    let backMap: THREE.CanvasTexture | null = null;
    if (o.back) {
      const [kcv, kc] = cnv(W, H);
      kc.drawImage(bcv, 0, 0);
      o.back(kc, u);
      if (o.contour) this.contourOn(kc, u, o.contour);
      backMap = tex(kcv);
    }
    const bump = fibreBump();
    let glowMap: THREE.CanvasTexture | null = null;
    if (o.glow) {
      const [gcv, gc] = cnv(W, H);
      gc.fillStyle = '#000';
      gc.fillRect(0, 0, W, H);
      o.glow(gc, u);
      glowMap = tex(gcv);
    }
    this.front = paperMat(cin, { map: this.map, bump, bumpScale: 0.35, rough: o.rough ?? 0.88, env: o.env, emissive: glowMap ? 0xffffff : 0x000000, emissiveMap: glowMap ?? undefined, emissiveIntensity: 0 });
    this.backMat = paperMat(cin, { map: backMap ?? this.map, bump, bumpScale: 0.35, rough: o.rough ?? 0.88, env: o.env });
    const edgeCol = new THREE.Color(o.edge ?? (o.paper === 'night' || o.paper === 'dark' ? '#2a2118' : PS.amateLight));
    const edge = paperMat(cin, { color: edgeCol, rough: 0.95, env: o.env });
    const geo = pieceGeometry(outline, o.thick ?? 0.004, [x0, y0, this.w, this.h], !!o.back, o.backFlip ?? 'y');
    this.mesh = new THREE.Mesh(geo, [this.front, this.backMat, edge]);
    this.mesh.castShadow = o.shadows ?? true;
    this.mesh.receiveShadow = o.shadows ?? true;
    this.root.add(this.mesh);
  }
  private paint() {
    const { c, u } = this;
    c.clearRect(0, 0, u.w, u.h);
    c.drawImage(this.base, 0, 0);
    this.o.draw?.(c, u);
    if (this.o.contour) this.contourOn(c, u, this.o.contour);
  }
  private contourOn(c: CanvasRenderingContext2D, u: PieceUV, wM: number) {
    c.save();
    c.strokeStyle = PS.ink;
    c.lineJoin = 'round';
    c.lineWidth = u.s(wM) * 2;
    c.beginPath();
    this.outline.forEach((p, i) => (i ? c.lineTo(u.x(p.x), u.y(p.y)) : c.moveTo(u.x(p.x), u.y(p.y))));
    c.closePath();
    c.stroke();
    c.restore();
  }
  /** the emissive art's strength (HDR; 0 = off) */
  setGlow(k: number) {
    this.front.emissiveIntensity = k;
  }
  /** re-run the face art (live text): call from prepare(), never per sub-frame */
  redraw() {
    this.paint();
    this.map.needsUpdate = true;
  }
}

/**
 * front face (group 0, uv over the box), back face (group 1; mirrored so its
 * art reads when the piece is turned about `flip`), and the cut edge (group 2)
 */
function pieceGeometry(outline: THREE.Vector2[], thick: number, box: [number, number, number, number], ownBack: boolean, flip: 'x' | 'y') {
  const shape = new THREE.Shape(outline);
  const sg = new THREE.ShapeGeometry(shape, 4);
  const sp = sg.getAttribute('position');
  const idx = sg.getIndex()!;
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const groups: [number, number][] = [];
  const [x0, y0, w, h] = box;
  // front
  let start = 0;
  for (let i = 0; i < idx.count; i++) {
    const k = idx.getX(i);
    const x = sp.getX(k);
    const y = sp.getY(k);
    pos.push(x, y, 0);
    nor.push(0, 0, 1);
    uv.push((x - x0) / w, (y - y0) / h);
  }
  groups.push([start, idx.count]);
  start += idx.count;
  // back (reversed winding)
  for (let i = 0; i < idx.count; i += 3) {
    for (const j of [0, 2, 1]) {
      const k = idx.getX(i + j);
      const x = sp.getX(k);
      const y = sp.getY(k);
      pos.push(x, y, -thick);
      nor.push(0, 0, -1);
      const uu = (x - x0) / w;
      const vv = (y - y0) / h;
      if (!ownBack) uv.push(uu, vv);
      else if (flip === 'y') uv.push(1 - uu, vv);
      else uv.push(uu, 1 - vv);
    }
  }
  groups.push([start, idx.count]);
  start += idx.count;
  // edge
  const n = outline.length;
  let area = 0;
  for (let i = 0; i < n; i++) {
    const a = outline[i];
    const b = outline[(i + 1) % n];
    area += a.x * b.y - b.x * a.y;
  }
  const ccw = area > 0;
  let per = 0;
  let edgeCount = 0;
  for (let i = 0; i < n; i++) {
    const a = outline[i];
    const b = outline[(i + 1) % n];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const L = Math.hypot(dx, dy) || 1e-6;
    const nx = (ccw ? dy : -dy) / L;
    const ny = (ccw ? -dx : dx) / L;
    const quad = [
      [a.x, a.y, 0, per],
      [b.x, b.y, 0, per + L],
      [b.x, b.y, -thick, per + L],
      [a.x, a.y, -thick, per],
    ];
    const order = ccw ? [0, 3, 1, 1, 3, 2] : [0, 1, 3, 1, 2, 3];
    for (const j of order) {
      pos.push(quad[j][0], quad[j][1], quad[j][2]);
      nor.push(nx, ny, 0);
      uv.push(quad[j][3] * 20, quad[j][2] * 20);
    }
    per += L;
    edgeCount += 6;
  }
  groups.push([start, edgeCount]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  groups.forEach(([s, c], i) => g.addGroup(s, c, i));
  sg.dispose();
  return g;
}

/** a rounded capsule outline from a (ra) to b (rb), cm */
export function capsule(a: [number, number], b: [number, number], ra: number, rb: number, seg = 10): THREE.Vector2[] {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const L = Math.hypot(dx, dy);
  const ang = Math.atan2(dy, dx);
  const off = Math.asin(clamp01(Math.abs(ra - rb) / L)) * Math.sign(ra - rb);
  const pts: THREE.Vector2[] = [];
  // around b (from one tangent to the other), then around a
  for (let i = 0; i <= seg; i++) {
    const t = ang - Math.PI / 2 - off + ((Math.PI + 2 * off) * i) / seg;
    pts.push(new THREE.Vector2(b[0] + Math.cos(t) * rb, b[1] + Math.sin(t) * rb));
  }
  for (let i = 0; i <= seg; i++) {
    const t = ang + Math.PI / 2 - off + ((Math.PI - 2 * off) * i) / seg;
    pts.push(new THREE.Vector2(a[0] + Math.cos(t) * ra, a[1] + Math.sin(t) * ra));
  }
  return pts.map((p) => p.multiplyScalar(SIG.CM));
}
/** an SVG-ish path (cm) as an outline in metres */
export function outlineOf(d: string, seg = 10): THREE.Vector2[] {
  return parsePath(d, seg).map((p) => p.multiplyScalar(SIG.CM));
}

// ---------------------------------------------------------------- threads of light
export interface ThreadState {
  draw?: number;
  tail?: number;
  base?: number;
  head?: number;
  pulses?: number[];
  pulseAmp?: number;
  /** pulse half-width (m) */
  pulseW?: number;
  show?: number;
  color?: THREE.Color;
}
const MAXP = 8;
export class Thread {
  readonly mesh: THREE.Mesh;
  readonly curve: THREE.CatmullRomCurve3 | THREE.CurvePath<THREE.Vector3>;
  readonly length: number;
  private mat: THREE.ShaderMaterial;
  constructor(readonly cin: Cinema, points: THREE.Vector3[], o: { radius?: number; color?: THREE.Color; intensity?: number; dash?: number; segments?: number; tension?: number; straight?: boolean } = {}) {
    let curve: THREE.CatmullRomCurve3 | THREE.CurvePath<THREE.Vector3>;
    if (o.straight) {
      const cp = new THREE.CurvePath<THREE.Vector3>();
      for (let i = 0; i < points.length - 1; i++) cp.add(new THREE.LineCurve3(points[i], points[i + 1]));
      curve = cp;
    } else curve = new THREE.CatmullRomCurve3(points, false, 'centripetal', o.tension ?? 0.5);
    this.curve = curve;
    this.length = curve.getLength();
    const segs = o.segments ?? Math.max(16, Math.min(900, Math.round(this.length * 160)));
    const geo = new THREE.TubeGeometry(curve as THREE.Curve<THREE.Vector3>, segs, o.radius ?? 0.004, 6, false);
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        uDraw: { value: 1 },
        uTail: { value: 0 },
        uBase: { value: 0.6 },
        uHead: { value: 2 },
        uHeadW: { value: 0.03 },
        uLen: { value: this.length },
        uDash: { value: o.dash ?? 0 },
        uP: { value: new Array(MAXP).fill(-10) },
        uPA: { value: 3 },
        uPW: { value: 0.04 },
        uColor: { value: (o.color ?? SIG.gold).clone().multiplyScalar(o.intensity ?? 1) },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv; varying vec3 vN; varying vec3 vV;
        void main(){ vUv = uv; vec4 mv = modelViewMatrix*vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
      fragmentShader: /* glsl */ `
        uniform float uDraw, uTail, uBase, uHead, uHeadW, uLen, uDash, uPA, uPW; uniform float uP[${MAXP}]; uniform vec3 uColor;
        varying vec2 vUv; varying vec3 vN; varying vec3 vV;
        void main(){
          float u = vUv.x;
          if(u > uDraw || u < uTail) discard;
          float d = u*uLen;
          if(uDash > 0.0 && fract(d/uDash) > 0.62) discard;
          float head = exp(-pow((uDraw - u)*uLen/max(uHeadW,1e-4), 2.0)) * uHead;
          float p = 0.0;
          for(int i=0;i<${MAXP};i++){ float x = (u - uP[i])*uLen/uPW; p += exp(-x*x); }
          // a round tube: brighter on its axis (reads as a filament)
          float axis = 0.55 + 0.45*pow(abs(dot(vN, vV)), 0.7);
          gl_FragColor = vec4(uColor*(uBase + head + p*uPA)*axis, 1.0);
        }`,
    });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.frustumCulled = false;
  }
  at(u: number, out = new THREE.Vector3()) {
    return out.copy((this.curve as THREE.Curve<THREE.Vector3>).getPointAt(clamp01(u)));
  }
  set(s: ThreadState) {
    const U = this.mat.uniforms;
    const show = s.show ?? 1;
    this.mesh.visible = show > 0.001 && (s.draw ?? 1) > (s.tail ?? 0);
    U.uDraw.value = s.draw ?? 1;
    U.uTail.value = s.tail ?? 0;
    U.uBase.value = (s.base ?? 0.6) * show;
    U.uHead.value = (s.head ?? 2) * show;
    U.uPA.value = (s.pulseAmp ?? 3) * show;
    U.uPW.value = s.pulseW ?? 0.04;
    const P = U.uP.value as number[];
    for (let i = 0; i < MAXP; i++) P[i] = s.pulses?.[i] ?? -10;
    if (s.color) (U.uColor.value as THREE.Color).copy(s.color);
  }
}

// ---------------------------------------------------------------- glints (points of light)
export class Glints {
  readonly points: THREE.Points;
  private pos: Float32Array;
  private amp: Float32Array;
  private size: Float32Array;
  constructor(readonly cin: Cinema, readonly n: number, o: { color?: THREE.Color; size?: number } = {}) {
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(n * 3).fill(0);
    this.amp = new Float32Array(n).fill(0);
    this.size = new Float32Array(n).fill(o.size ?? 0.02);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('amp', new THREE.BufferAttribute(this.amp, 1));
    g.setAttribute('psize', new THREE.BufferAttribute(this.size, 1));
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...cin.lensUniforms, uColor: { value: (o.color ?? SIG.goldHot).clone() } },
      vertexShader: /* glsl */ `
        attribute float amp; attribute float psize; uniform float uFocus, uCoC, uPxH; uniform mat4 uBaseView, uBaseProj;
        varying float vA; varying float vSoft;
        void main(){
          vec4 mv = uBaseView * modelMatrix * vec4(position, 1.0);
          gl_Position = uBaseProj * mv;
          float z = max(0.05, -mv.z);
          float core = psize * uPxH * uBaseProj[1][1] * 0.5 / z;
          float coc = uCoC * abs(1.0/z - 1.0/uFocus);
          float size = max(core, coc);
          gl_PointSize = clamp(size, 1.0, 220.0);
          vA = amp * clamp((core*core)/(size*size), 0.02, 1.0);
          vSoft = clamp(coc / max(size, 1.0), 0.0, 1.0);
          if(amp <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor; varying float vA; varying float vSoft;
        void main(){
          vec2 c = gl_PointCoord - 0.5; float r = length(c)*2.0; if(r > 1.0) discard;
          float core = exp(-r*r*7.0)*1.6 + exp(-r*r*2.2)*0.5;
          float fall = mix(core, 0.8 + 0.2*smoothstep(0.7, 0.98, r), vSoft) * (1.0 - smoothstep(0.9, 1.0, r));
          gl_FragColor = vec4(uColor*vA*fall*2.0, 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(g, mat);
    this.points.frustumCulled = false;
  }
  set(i: number, p: THREE.Vector3Like | null, amp = 1, size?: number) {
    if (!p || amp <= 0) {
      this.amp[i] = 0;
      return;
    }
    this.pos[i * 3] = p.x;
    this.pos[i * 3 + 1] = p.y;
    this.pos[i * 3 + 2] = p.z;
    this.amp[i] = amp;
    if (size !== undefined) this.size[i] = size;
  }
  clear() {
    this.amp.fill(0);
  }
  commit() {
    const g = this.points.geometry;
    g.getAttribute('position').needsUpdate = true;
    g.getAttribute('amp').needsUpdate = true;
    g.getAttribute('psize').needsUpdate = true;
  }
}

// ================================================================ THE ANATOMY FIGURE
// Drawing space: cm, y up, ground at y = 0, the standing rest pose, facing +x.
type Pt = [number, number];
const J = {
  hip: [0, 84] as Pt,
  neck: [0, 129] as Pt,
  shoulder: [-1, 123] as Pt,
  elbow: [3, 97] as Pt,
  wrist: [6, 74] as Pt,
  knee: [3, 46] as Pt,
  ankle: [2, 9] as Pt,
  /** the brain's centre (where every pulse starts) */
  brain: [-1.5, 153] as Pt,
  /** the index fingertip (rest pose) */
  finger: [9.5, 54.9] as Pt,
};
/** where the held stone sits in the near fist (cm, the hand's rest drawing) */
const STONE_AT: Pt = [10.4, 64.5];
/** how fast a signal runs down a nerve, cm/s (slow enough to follow by eye) */
export const PULSE_SPEED = 120;
const THIGH = Math.hypot(J.knee[0] - J.hip[0], J.knee[1] - J.hip[1]);
const SHIN = Math.hypot(J.ankle[0] - J.knee[0], J.ankle[1] - J.knee[1]);

/** the nerve tree: each branch is a list of [part, cm points]; distances run from the brain */
type Branch = 'trunk' | 'legs' | 'arm';
interface NerveSeg {
  part: string;
  pts: Pt[];
  branch: Branch;
  /** distance from the brain at the segment's first point (cm), filled at build */
  d0?: number;
  len?: number;
}
const NERVES: NerveSeg[] = [
  { part: 'head', branch: 'trunk', pts: [J.brain, [-3, 146], [-4.5, 138], [-4, 130]] },
  { part: 'torso', branch: 'trunk', pts: [[-4, 130], [-7.5, 121]] },
  { part: 'torso', branch: 'legs', pts: [[-7.5, 121], [-9, 108], [-8.5, 96], [-5.5, 86]] },
  { part: 'thighF', branch: 'legs', pts: [[-5.5, 86], [-3.5, 70], [0, 48]] },
  { part: 'shinF', branch: 'legs', pts: [[0, 48], [-0.5, 30], [0, 12]] },
  { part: 'footF', branch: 'legs', pts: [[0, 12], [5, 4], [15, 2.5]] },
  { part: 'torso', branch: 'arm', pts: [[-7.5, 121], [-3, 123.5]] },
  { part: 'armF', branch: 'arm', pts: [[-3, 123.5], [0.5, 110], [3, 97]] },
  { part: 'foreF', branch: 'arm', pts: [[3, 97], [5, 84], [6.5, 74]] },
  { part: 'handF', branch: 'arm', pts: [[6.5, 74], [8.4, 63], J.finger] },
];
(() => {
  // distances from the brain along the tree (trunk → legs / arm)
  let trunkEnd = 0;
  let legD = 0;
  let armD = 0;
  for (const s of NERVES) {
    let L = 0;
    for (let i = 1; i < s.pts.length; i++) L += Math.hypot(s.pts[i][0] - s.pts[i - 1][0], s.pts[i][1] - s.pts[i - 1][1]);
    s.len = L;
    if (s.branch === 'trunk') {
      s.d0 = trunkEnd;
      trunkEnd += L;
      legD = armD = trunkEnd;
    } else if (s.branch === 'legs') {
      s.d0 = legD;
      legD += L;
    } else {
      s.d0 = armD;
      armD += L;
    }
  }
})();
const BRANCH_END: Record<Branch, number> = { trunk: 0, legs: 0, arm: 0 };
for (const s of NERVES) BRANCH_END[s.branch] = Math.max(BRANCH_END[s.branch], s.d0! + s.len!);

export interface Pulse {
  /** when it leaves the brain */
  t0: number;
  /** cm per second along the nerve (default PULSE_SPEED) */
  speed?: number;
  branches?: 'legs' | 'arm' | 'all';
}
export interface FigurePose {
  t: number;
  stand?: number;
  lean?: number;
  point?: THREE.Vector3 | null;
  pointAmt?: number;
  pulses?: Pulse[];
  brain?: number;
  nerves?: number;
  skullBox?: number;
  /** light multipliers by region (the knowledge map) */
  regions?: { body?: number; head?: number };
  /** head turn (rad, + = chin up) */
  nod?: number;
  /** show the reed seat (default true) */
  seat?: boolean;
  /** 0..1 a stone held in the near hand (the knowledge map's PHYSICS: a thing whose rules we know) */
  stone?: number;
}

interface PartDef {
  id: string;
  parent?: string;
  pivot: Pt;
  z: number;
  outline: THREE.Vector2[];
  paint: (c: CanvasRenderingContext2D, u: PieceUV) => void;
}

const SKIN_CONTOUR = 0.011;

export class AnatomyFigure {
  readonly root = new THREE.Group();
  /** the hip (root of the jointed body) */
  private pelvis = new THREE.Group();
  readonly parts: Record<string, THREE.Group> = {};
  private pieces: Record<string, PaperPiece> = {};
  private pivots: Record<string, Pt> = {};
  private seat: PaperPiece | null = null;
  private brainGlow: THREE.Mesh;
  private brainMat: THREE.MeshBasicMaterial;
  private nerveMats: THREE.ShaderMaterial[] = [];
  private glints: Glints;
  private frame: Thread;
  private tag: PaperPiece;
  private lastPose: FigurePose = { t: 0 };
  private stone: PaperPiece;
  readonly SEAT_Y = 44;

  constructor(readonly cin: Cinema, o: { scale?: number; seat?: boolean; words?: { skull?: string }; seed?: number } = {}) {
    this.root.add(this.pelvis);
    this.root.scale.setScalar(o.scale ?? 1);
    const defs = figureParts();
    for (const d of defs) {
      const parentPivot = d.parent ? this.pivots[d.parent] : J.hip;
      this.pivots[d.id] = d.pivot;
      const g = new THREE.Group();
      g.name = d.id;
      const pz = d.parent ? defs.find((x) => x.id === d.parent)!.z : 0;
      g.position.set((d.pivot[0] - parentPivot[0]) * SIG.CM, (d.pivot[1] - parentPivot[1]) * SIG.CM, (d.z - pz) * SIG.CM);
      (d.parent ? this.parts[d.parent] : this.pelvis).add(g);
      this.parts[d.id] = g;
      const piece = new PaperPiece(cin, {
        outline: d.outline,
        anchor: [d.pivot[0] * SIG.CM, d.pivot[1] * SIG.CM],
        thick: 0.004,
        px: 2600,
        seed: (o.seed ?? 5) + defs.indexOf(d) * 3,
        draw: (c, u) => {
          // the art is authored in figure cm; the piece's metres are relative to its pivot
          const uu: PieceUV = { ...u, x: (m) => u.x(m - d.pivot[0] * SIG.CM), y: (m) => u.y(m - d.pivot[1] * SIG.CM) };
          d.paint(c, uu);
        },
        contour: SKIN_CONTOUR,
      });
      g.add(piece.root);
      this.pieces[d.id] = piece;
    }
    // the reed seat (icpalli), behind the figure, on the ground
    if (o.seat ?? true) {
      this.seat = new PaperPiece(cin, {
        outline: outlineOf('M -34 0 L -34 96 C -34 99 -31 101 -28 100 L -22 98 L -20 44 L 6 44 L 7 0 Z'),
        thick: 0.006,
        px: 1600,
        seed: 41,
        draw: (c, u) => paintSeat(c, u),
        contour: SKIN_CONTOUR,
      });
      this.seat.root.position.z = -0.12;
      this.root.add(this.seat.root);
    }
    // the brain's glow: an additive card over the brain (head space)
    const bg = new THREE.PlaneGeometry(0.3, 0.26);
    this.brainMat = new THREE.MeshBasicMaterial({ map: glowDisc(), color: SIG.gold.clone(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    this.brainGlow = new THREE.Mesh(bg, this.brainMat);
    this.brainGlow.position.set((J.brain[0] - J.neck[0]) * SIG.CM, (J.brain[1] - J.neck[1]) * SIG.CM, 0.006);
    this.parts.head.add(this.brainGlow);
    // nerve ribbons (glow where a pulse is), one per segment, in the part's plane just in front of the face
    for (const s of NERVES) {
      const mat = nerveMaterial();
      this.nerveMats.push(mat);
      const mesh = new THREE.Mesh(ribbon(s, this.pivots[s.part]), mat);
      mesh.position.z = 0.0012;
      mesh.renderOrder = 3;
      mesh.userData.branch = s.branch;
      this.parts[s.part].add(mesh);
    }
    this.glints = new Glints(cin, 24, { color: SIG.goldHot, size: 0.045 });
    this.root.add(this.glints.points);
    // the skull's codex frame (head space): an ink cartouche that draws itself on
    const fr: THREE.Vector3[] = [];
    const fx0 = -20;
    const fx1 = 23;
    const fy0 = 124;
    const fy1 = 171;
    const r = 6;
    const corner = (cx: number, cy: number, a0: number) => {
      for (let i = 0; i <= 6; i++) {
        const a = a0 + (i / 6) * (Math.PI / 2);
        fr.push(new THREE.Vector3((cx + Math.cos(a) * r - J.neck[0]) * SIG.CM, (cy + Math.sin(a) * r - J.neck[1]) * SIG.CM, 0.02));
      }
    };
    corner(fx1 - r, fy1 - r, 0);
    corner(fx0 + r, fy1 - r, Math.PI / 2);
    corner(fx0 + r, fy0 + r, Math.PI);
    corner(fx1 - r, fy0 + r, (3 * Math.PI) / 2);
    fr.push(fr[0].clone());
    this.frame = new Thread(cin, fr, { radius: 0.0055, color: new THREE.Color(SIG.bone), intensity: 0.5, straight: true });
    this.parts.head.add(this.frame.mesh);
    const word = o.words?.skull ?? 'SKULL';
    this.tag = new PaperPiece(cin, {
      rect: [0.22, 0.075],
      thick: 0.002,
      px: 2400,
      seed: 61,
      paper: 'light',
      draw: (c, u) => {
        setText(c, word, u.w / 2, u.h * 0.72, `800 ${Math.round(u.h * 0.62)}px "Big Shoulders Display"`, PS.ink, { align: 'center', track: u.h * 0.05 });
      },
      contour: 0.0025,
      shadows: false,
    });
    this.tag.root.position.set((fx1 + 13.5 - J.neck[0]) * SIG.CM, (fy1 - 20 - J.neck[1]) * SIG.CM, 0.022);
    this.parts.head.add(this.tag.root);
    // the held stone (a river stone of grey basalt, codex-drawn), in the front of the near fist
    const so: THREE.Vector2[] = [];
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      const r = 5.2 * (1 + 0.1 * Math.sin(a * 3 + 1) + 0.06 * Math.sin(a * 5));
      so.push(new THREE.Vector2(Math.cos(a) * r * 1.15 * SIG.CM, Math.sin(a) * r * 0.85 * SIG.CM));
    }
    this.stone = new PaperPiece(cin, {
      outline: so,
      thick: 0.012,
      px: 5000,
      seed: 141,
      draw: (c, u) => {
        c.fillStyle = '#6E6A66';
        c.fillRect(0, 0, u.w, u.h);
        const g = c.createRadialGradient(u.x(-0.015), u.y(0.015), 0, u.x(0), u.y(0), u.s(0.06));
        g.addColorStop(0, 'rgba(255,255,255,0.25)');
        g.addColorStop(1, 'rgba(0,0,0,0.25)');
        c.fillStyle = g;
        c.fillRect(0, 0, u.w, u.h);
        c.fillStyle = 'rgba(23,17,11,0.55)';
        for (let i = 0; i < 40; i++) {
          c.beginPath();
          c.arc(u.x((hash(i * 3.1) - 0.5) * 0.1), u.y((hash(i * 5.7) - 0.5) * 0.08), u.s(0.0018 + 0.003 * hash(i)), 0, Math.PI * 2);
          c.fill();
        }
      },
      contour: 0.0028,
    });
    this.stone.root.position.set((STONE_AT[0] - J.wrist[0]) * SIG.CM, (STONE_AT[1] - J.wrist[1]) * SIG.CM, 0.006);
    this.stone.root.visible = false;
    this.parts.handF.add(this.stone.root);
  }

  /** world centre of the held stone */
  stoneWorld(out = new THREE.Vector3()) {
    return this.world('handF', STONE_AT, out);
  }
  /** world point of a drawing point (cm) carried by a part */
  world(part: string, p: Pt, out = new THREE.Vector3()) {
    const pv = this.pivots[part];
    out.set((p[0] - pv[0]) * SIG.CM, (p[1] - pv[1]) * SIG.CM, 0.003);
    return out.applyMatrix4(this.parts[part].matrixWorld);
  }
  finger(out = new THREE.Vector3()) {
    return this.world('handF', J.finger, out);
  }
  brainWorld(out = new THREE.Vector3()) {
    return this.world('head', J.brain, out);
  }
  headWorld(out = new THREE.Vector3()) {
    return this.world('head', [2, 148], out);
  }
  hipWorld(out = new THREE.Vector3()) {
    return this.world('torso', [0, 90], out);
  }
  /** the time a pulse leaving the brain at t0 reaches the fingertip */
  static fingerTime(p: Pulse) {
    return p.t0 + BRANCH_END.arm / (p.speed ?? PULSE_SPEED);
  }

  update(p: FigurePose) {
    this.lastPose = p;
    const t = p.t;
    const k = clamp01(p.stand ?? 0);
    // ---- the hip travels from the seat's front edge to above the planted feet
    const ankle: Pt = [20, 9];
    const H0: Pt = [-17, this.SEAT_Y + 4];
    const H1: Pt = [ankle[0] - 2, J.hip[1] - 0.3];
    const e = smooth(seg(k, 0.12, 1));
    const bz = (a: number, b: number, c: number, d: number, u: number) => (1 - u) ** 3 * a + 3 * (1 - u) ** 2 * u * b + 3 * (1 - u) * u * u * c + u ** 3 * d;
    const hx = bz(H0[0], 2, H1[0], H1[0], e);
    const hy = bz(H0[1], H0[1] + 2, H1[1] - 10, H1[1], e);
    this.pelvis.position.set(hx * SIG.CM, hy * SIG.CM, 0);
    // the torso leans forward to rise, then straightens
    const leanRise = 0.5 * Math.sin(Math.PI * smooth(seg(k, 0.0, 0.85)));
    const lean = (p.lean ?? 0) + lerp(0.06, 0, k) + leanRise;
    this.parts.torso.rotation.z = -lean;
    this.parts.head.rotation.z = lean * 0.75 + (p.nod ?? 0);
    // ---- legs: two-bone IK from the hip to the planted ankle (knee forward)
    const leg = (thigh: string, shin: string, foot: string, ax: number) => {
      const dx = ax - hx;
      const dy = ankle[1] - hy;
      const d = Math.min(THIGH + SHIN - 0.01, Math.hypot(dx, dy));
      const base = Math.atan2(dy, dx);
      const a = Math.acos(clamp01((THIGH * THIGH + d * d - SHIN * SHIN) / (2 * THIGH * d)));
      const th = base + a; // knee forward (+x) of the hip→ankle line
      const kx = hx + Math.cos(th) * THIGH;
      const ky = hy + Math.sin(th) * THIGH;
      const sh = Math.atan2(ankle[1] - ky, ax - kx);
      const thRest = Math.atan2(J.knee[1] - J.hip[1], J.knee[0] - J.hip[0]);
      const shRest = Math.atan2(J.ankle[1] - J.knee[1], J.ankle[0] - J.knee[0]);
      this.parts[thigh].rotation.z = th - thRest;
      this.parts[shin].rotation.z = sh - shRest - (th - thRest);
      // the foot stays flat on the ground
      this.parts[foot].rotation.z = -(sh - shRest);
    };
    leg('thighF', 'shinF', 'footF', ankle[0]);
    leg('thighB', 'shinB', 'footB', ankle[0] - 7);
    // ---- arms: seated, forearms rest toward the knees; standing, they hang
    const restArm = lerp(0.55, 0.06, smooth(seg(k, 0.2, 1)));
    const restFore = lerp(0.95, 0.12, smooth(seg(k, 0.2, 1)));
    // the far arm rests lower (its hand on the lap), so it never doubles the near hand
    this.parts.armB.rotation.z = lerp(0.15, -0.12, smooth(seg(k, 0.2, 1))) + lean * 0.6;
    this.parts.foreB.rotation.z = lerp(0.75, 0.05, smooth(seg(k, 0.2, 1)));
    this.parts.armF.rotation.z = restArm + lean * 0.6;
    this.parts.foreF.rotation.z = restFore;
    this.parts.handF.rotation.z = lerp(0.3, 0, k);
    this.parts.handB.rotation.z = lerp(0.3, 0, k);
    this.root.updateMatrixWorld(true);
    if (p.point && (p.pointAmt ?? 0) > 0) {
      // aim the whole front arm (straight, a little elbow) at the target
      const sh = this.world('torso', J.shoulder);
      const local = this.parts.torso.worldToLocal(p.point.clone());
      const sl = this.parts.torso.worldToLocal(sh.clone());
      const ang = Math.atan2(local.y - sl.y, local.x - sl.x);
      const rest = Math.atan2(J.finger[1] - J.shoulder[1], J.finger[0] - J.shoulder[0]);
      const a = p.pointAmt ?? 0;
      this.parts.armF.rotation.z = lerp(this.parts.armF.rotation.z, ang - rest + 0.08, a);
      this.parts.foreF.rotation.z = lerp(this.parts.foreF.rotation.z, -0.12, a);
      this.parts.handF.rotation.z = lerp(this.parts.handF.rotation.z, 0.06, a);
      this.root.updateMatrixWorld(true);
    }
    // ---- light: the brain glows, nerves glow where pulses run
    const pulses = p.pulses ?? [];
    const now = pulses.map((q) => ({ d: (t - q.t0) * (q.speed ?? PULSE_SPEED), b: q.branches ?? 'all' }));
    const reg = p.regions ?? {};
    const brainFlash = pulses.reduce((m, q) => Math.max(m, t >= q.t0 - 0.25 ? Math.exp(-Math.max(0, t - q.t0) / 0.35) * smooth(seg(t, q.t0 - 0.25, q.t0)) : 0), 0);
    const bA = clamp01((p.brain ?? 0) * 0.22 + brainFlash * 0.5) * (reg.head ?? 1);
    this.brainMat.opacity = bA;
    this.brainMat.color.copy(SIG.gold).multiplyScalar(0.9);
    this.brainGlow.visible = bA > 0.003;
    NERVES.forEach((s, i) => {
      const U = this.nerveMats[i].uniforms;
      const arr = U.uP.value as number[];
      for (let j = 0; j < MAXP; j++) {
        const q = now[j];
        arr[j] = q && (s.branch === 'trunk' || q.b === 'all' || q.b === s.branch) ? q.d : -1e4;
      }
      U.uBase.value = (p.nerves ?? 0) * 0.35 * (s.part === 'head' ? reg.head ?? 1 : reg.body ?? 1);
    });
    // glints at each pulse's front on every branch it runs down
    this.glints.clear();
    let gi = 0;
    for (const q of now) {
      for (const br of ['legs', 'arm'] as Branch[]) {
        if (q.b !== 'all' && q.b !== br) continue;
        const end = BRANCH_END[br];
        if (q.d < -10 || q.d > end + 6) continue;
        const pos = this.pointAt(br, Math.min(q.d, end));
        if (!pos || gi >= 24) continue;
        const fade = q.d > end ? 1 - (q.d - end) / 6 : 1;
        this.glints.set(gi++, this.root.worldToLocal(pos), 1.4 * fade * smooth(seg(q.d, -10, 0)), 0.05);
      }
    }
    this.glints.commit();
    // ---- the skull frame and its tag
    if (this.seat) this.seat.root.visible = p.seat ?? true;
    const sto = clamp01(p.stone ?? 0);
    this.stone.root.visible = sto > 0.001;
    this.stone.root.scale.setScalar(Math.max(0.001, sto));
    const sb = clamp01(p.skullBox ?? 0);
    this.frame.set({ draw: smooth(sb / 0.85), base: 1, head: 1.5, pulseAmp: 0, show: sb > 0 ? 1 : 0 });
    const tg = smooth(seg(sb, 0.7, 1));
    this.tag.root.visible = tg > 0.01;
    this.tag.root.scale.setScalar(Math.max(0.001, tg));
    this.tag.root.rotation.z = (1 - tg) * 0.4 - 0.06;
    // region darkening (the knowledge map): dim the paper itself
    const dimHead = reg.head ?? 1;
    const dimBody = reg.body ?? 1;
    for (const [id, pc] of Object.entries(this.pieces)) {
      const v = id === 'head' ? dimHead : dimBody;
      pc.front.color.setScalar(v);
      pc.backMat.color.setScalar(v);
    }
  }

  /** world point at distance d (cm from the brain) along a branch */
  private pointAt(br: Branch, d: number) {
    for (const s of NERVES) {
      if (s.branch !== 'trunk' && s.branch !== br) continue;
      if (d < s.d0! || d > s.d0! + s.len!) continue;
      let rem = d - s.d0!;
      for (let i = 1; i < s.pts.length; i++) {
        const a = s.pts[i - 1];
        const b = s.pts[i];
        const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (rem <= L) {
          const u = rem / L;
          return this.world(s.part, [lerp(a[0], b[0], u), lerp(a[1], b[1], u)]);
        }
        rem -= L;
      }
    }
    return null;
  }
}

/** an additive soft disc texture (shared) */
let discTex: THREE.CanvasTexture | null = null;
export function glowDisc(): THREE.CanvasTexture {
  if (discTex) return discTex;
  const [cv, c] = cnv(256, 256);
  const g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,255,255,0.55)');
  g.addColorStop(0.6, 'rgba(255,255,255,0.12)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 256, 256);
  discTex = tex(cv, false);
  return discTex;
}

function nerveMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uP: { value: new Array(MAXP).fill(-1e4) }, uBase: { value: 0 }, uColor: { value: SIG.gold.clone().multiplyScalar(3.2) } },
    vertexShader: /* glsl */ `attribute float aD; varying float vD; varying float vS; void main(){ vD = aD; vS = uv.y; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uP[${MAXP}]; uniform float uBase; uniform vec3 uColor; varying float vD; varying float vS;
      void main(){
        float p = 0.0;
        for(int i=0;i<${MAXP};i++){
          float x = vD - uP[i];
          // a bright head and a trail that fades behind it
          p += x < 0.0 ? exp(x/9.0) * 0.9 : exp(-x*x/4.0);
        }
        float a = clamp(uBase + p, 0.0, 3.0);
        float edge = 1.0 - smoothstep(0.55, 1.0, abs(vS - 0.5)*2.0);
        if(a*edge < 0.004) discard;
        gl_FragColor = vec4(uColor*a*edge, 1.0);
      }`,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

/** a flat ribbon along a nerve segment (part space, m), with distance-from-brain per vertex */
function ribbon(s: NerveSeg, pivot: Pt) {
  const P = catmull(s.pts, 6);
  const pos: number[] = [];
  const uv: number[] = [];
  const dd: number[] = [];
  const idx: number[] = [];
  let d = s.d0!;
  const w = 1.25;
  for (let i = 0; i < P.length; i++) {
    if (i) d += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
    const a = P[Math.max(0, i - 1)];
    const b = P[Math.min(P.length - 1, i + 1)];
    const tx = b[0] - a[0];
    const ty = b[1] - a[1];
    const L = Math.hypot(tx, ty) || 1;
    const nx = -ty / L;
    const ny = tx / L;
    for (const sd of [-1, 1]) {
      pos.push((P[i][0] + nx * w * sd - pivot[0]) * SIG.CM, (P[i][1] + ny * w * sd - pivot[1]) * SIG.CM, 0);
      uv.push(d, sd < 0 ? 0 : 1);
      dd.push(d);
    }
    if (i) {
      const k = i * 2;
      idx.push(k - 2, k - 1, k, k - 1, k + 1, k);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aD', new THREE.Float32BufferAttribute(dd, 1));
  g.setIndex(idx);
  return g;
}

// ---------------------------------------------------------------- the figure's drawing
/** flat paint with a little brush grain left in it (multiply over the amate) */
function wash(c: CanvasRenderingContext2D, o: THREE.Vector2[], u: PieceUV, color: string, alpha = 0.9) {
  c.save();
  c.beginPath();
  o.forEach((p, i) => (i ? c.lineTo(u.x(p.x), u.y(p.y)) : c.moveTo(u.x(p.x), u.y(p.y))));
  c.closePath();
  c.clip();
  c.globalAlpha = alpha;
  c.fillStyle = color;
  c.fillRect(0, 0, u.w, u.h);
  // brush streaks: the amate shows through a little
  c.globalCompositeOperation = 'multiply';
  c.globalAlpha = 0.12;
  for (let i = 0; i < 40; i++) {
    c.strokeStyle = i % 2 ? '#000' : '#fff';
    c.lineWidth = 2 + 6 * hash(i * 3.1);
    c.beginPath();
    const y = hash(i * 7.7) * u.h;
    c.moveTo(0, y);
    c.lineTo(u.w, y + (hash(i) - 0.5) * u.h * 0.2);
    c.stroke();
  }
  c.restore();
}
const P2 = (x: number, y: number) => [x, y] as Pt;

/** the parts (rest pose, standing): outlines in metres (figure space), art in figure cm */
function figureParts(): PartDef[] {
  const cm = (d: string) => outlineOf(d);
  const torsoO = cm('M -5 131 L 6 131 C 8 127 12 124 14 118 C 15.5 111 13.5 103 12.5 97 C 12 91 13 87 13 82 L 13 74 L -12 74 C -14 79 -14 86 -12.5 92 C -10.5 100 -13 110 -12.5 118 C -11.5 124 -8.5 128 -5 131 Z');
  const headO = cm('M -5 126 L 6 126 L 6.5 132 C 9 132.5 12 133 13 135 C 14 136.5 14.5 138 14 139 L 13 139.6 C 14 140 15 140.6 15 141.5 C 15 142.5 14.5 143 14 143.6 C 16 144.2 19 145 19.2 146.2 C 18.8 148.2 16.2 150 14.6 152 C 14.6 155 13.2 158 11 160.5 C 7 165.5 0 167.5 -5.5 166.5 C -11.5 164.5 -15.5 158.5 -16 151.5 C -16 145.5 -12.5 139.5 -9.5 136.5 C -7.5 134.5 -5.5 132 -5 126 Z');
  const armU = capsule(J.shoulder, J.elbow, 5.8, 4.3);
  const fore = capsule(J.elbow, J.wrist, 4.3, 3.2);
  const hand = cm('M 3 76 C 2.4 72 2.4 68.5 3.2 65.6 C 3.8 63.6 5.2 62.2 7 62.2 L 8 62.4 L 8.4 56.2 C 8.6 54.4 10.6 54.4 10.7 56.2 L 10.6 62.8 C 11.6 63.6 12 65.6 11.6 67.6 C 11.2 69.8 10.6 72.4 9.8 76 Z');
  const thigh = capsule(J.hip, J.knee, 8.2, 5.6);
  const shin = cm('M -3.4 47 C -4.2 40 -5 33 -3.4 26 C -2.4 20 -1.2 14 -1.4 9 L 5.4 9 C 5.2 14 5.6 20 6 26 C 7 33 8.4 40 8.6 47 C 8.6 52 -3.4 52 -3.4 47 Z');
  const foot = cm('M -3.8 12 L -5.4 2.6 C -5.4 0.6 -4 0 -2 0 L 17 0 C 19.4 0 20.4 1.6 19.6 3 C 18.4 4.8 13 6.6 8.4 8.2 C 6.4 9 5.6 11 5.4 12 Z');
  const back = (o: THREE.Vector2[]) => o.map((p) => p.clone().add(new THREE.Vector2(-0.03, 0)));
  const skinPaint = (o: THREE.Vector2[], extra?: (c: CanvasRenderingContext2D, u: PieceUV) => void, deep = false) => (c: CanvasRenderingContext2D, u: PieceUV) => {
    wash(c, o, u, deep ? SIG.skinDeep : SIG.skin);
    extra?.(c, u);
  };
  const defs: PartDef[] = [
    // back limbs first (behind the body)
    { id: 'thighB', pivot: J.hip, z: -3, outline: back(thigh), paint: skinPaint(back(thigh), undefined, true) },
    { id: 'shinB', parent: 'thighB', pivot: J.knee, z: -3.1, outline: back(shin), paint: skinPaint(back(shin), (c, u) => sandalTies(c, u, -3), true) },
    { id: 'footB', parent: 'shinB', pivot: J.ankle, z: -3.2, outline: back(foot), paint: (c, u) => paintFoot(c, u, back(foot), -3, true) },
    { id: 'armB', parent: 'torso', pivot: J.shoulder, z: -2, outline: armU, paint: skinPaint(armU, undefined, true) },
    { id: 'foreB', parent: 'armB', pivot: J.elbow, z: -2.1, outline: fore, paint: skinPaint(fore, (c, u) => wristBand(c, u), true) },
    { id: 'handB', parent: 'foreB', pivot: J.wrist, z: -2.2, outline: hand, paint: (c, u) => paintHand(c, u, hand, true) },
    {
      id: 'torso',
      pivot: J.hip,
      z: 0,
      outline: torsoO,
      paint: (c, u) => paintTorso(c, u, torsoO),
    },
    { id: 'head', parent: 'torso', pivot: J.neck, z: 0.4, outline: headO, paint: (c, u) => paintHead(c, u, headO) },
    { id: 'thighF', pivot: J.hip, z: 0.8, outline: thigh, paint: skinPaint(thigh, (c, u) => (bone(c, u, [1, 80], [3, 50], 1.6), nerveInk(c, u, 'thighF'))) },
    { id: 'shinF', parent: 'thighF', pivot: J.knee, z: 0.85, outline: shin, paint: skinPaint(shin, (c, u) => (sandalTies(c, u, 0), bone(c, u, [3.4, 43], [2.4, 13], 1.3), hinge(c, u, J.knee, 3.2), nerveInk(c, u, 'shinF'))) },
    { id: 'footF', parent: 'shinF', pivot: J.ankle, z: 0.9, outline: foot, paint: (c, u) => (paintFoot(c, u, foot, 0, false), nerveInk(c, u, 'footF')) },
    { id: 'armF', parent: 'torso', pivot: J.shoulder, z: 2, outline: armU, paint: skinPaint(armU, (c, u) => nerveInk(c, u, 'armF')) },
    { id: 'foreF', parent: 'armF', pivot: J.elbow, z: 2.1, outline: fore, paint: skinPaint(fore, (c, u) => (wristBand(c, u), nerveInk(c, u, 'foreF'))) },
    { id: 'handF', parent: 'foreF', pivot: J.wrist, z: 2.2, outline: hand, paint: (c, u) => (paintHand(c, u, hand, false), nerveInk(c, u, 'handF')) },
  ];
  // parents must be built before children: order by dependency
  const order: PartDef[] = [];
  const done = new Set<string>();
  while (order.length < defs.length) {
    for (const d of defs) {
      if (done.has(d.id)) continue;
      if (!d.parent || done.has(d.parent)) {
        order.push(d);
        done.add(d.id);
      }
    }
  }
  return order;
}

/** an x-ray bone (cotton white, inked) from a to b, cm */
function bone(c: CanvasRenderingContext2D, u: PieceUV, a: Pt, b: Pt, r: number, knob = 1.5) {
  const o = capsule(a, b, r * knob, r * knob * 0.9);
  const shaft = capsule(a, b, r, r);
  c.save();
  for (const sh of [o, shaft]) {
    c.beginPath();
    sh.forEach((p, i) => (i ? c.lineTo(u.x(p.x), u.y(p.y)) : c.moveTo(u.x(p.x), u.y(p.y))));
    c.closePath();
    c.fillStyle = '#E9DCC0';
    c.fill();
  }
  c.lineWidth = u.s(0.0028);
  c.strokeStyle = PS.ink;
  c.beginPath();
  shaft.forEach((p, i) => (i ? c.lineTo(u.x(p.x), u.y(p.y)) : c.moveTo(u.x(p.x), u.y(p.y))));
  c.closePath();
  c.stroke();
  for (const e of [a, b]) {
    c.beginPath();
    c.arc(u.x(e[0] * SIG.CM), u.y(e[1] * SIG.CM), u.s(r * knob * SIG.CM), 0, Math.PI * 2);
    c.fillStyle = '#E9DCC0';
    c.fill();
    c.stroke();
  }
  c.restore();
}
/** the knee as a hinge (a codex-drawn pin joint): the body's mechanics, physics we know */
function hinge(c: CanvasRenderingContext2D, u: PieceUV, p: Pt, r: number) {
  c.save();
  c.beginPath();
  c.arc(u.x(p[0] * SIG.CM), u.y(p[1] * SIG.CM), u.s(r * SIG.CM), 0, Math.PI * 2);
  c.fillStyle = PS.maize;
  c.fill();
  c.lineWidth = u.s(0.003);
  c.strokeStyle = PS.ink;
  c.stroke();
  c.beginPath();
  c.arc(u.x(p[0] * SIG.CM), u.y(p[1] * SIG.CM), u.s(r * 0.35 * SIG.CM), 0, Math.PI * 2);
  c.fillStyle = PS.ink;
  c.fill();
  c.restore();
}

/** the nerve lines drawn in cochineal ink on a part (the glowing ribbon runs over them) */
function nerveInk(c: CanvasRenderingContext2D, u: PieceUV, part: string) {
  for (const s of NERVES) if (s.part === part) inkLine(c, s.pts, u, 0.55, SIG.nerve);
}
function wristBand(c: CanvasRenderingContext2D, u: PieceUV) {
  // a jade-bead band at the wrist
  for (let i = 0; i < 4; i++) {
    const x = 3 + i * 1.6;
    const y = 76.5 + i * 0.3;
    c.beginPath();
    c.fillStyle = PS.jade;
    c.arc(u.x(x * SIG.CM), u.y(y * SIG.CM), u.s(0.0085), 0, Math.PI * 2);
    c.fill();
    c.lineWidth = u.s(0.0025);
    c.strokeStyle = PS.ink;
    c.stroke();
  }
}
function sandalTies(c: CanvasRenderingContext2D, u: PieceUV, dx: number) {
  inkLine(c, [P2(-2.6 + dx, 15), P2(5.4 + dx, 18)], u, 0.7);
  inkLine(c, [P2(-2.6 + dx, 18.5), P2(5.6 + dx, 21.5)], u, 0.7);
}
function paintFoot(c: CanvasRenderingContext2D, u: PieceUV, o: THREE.Vector2[], dx: number, deep: boolean) {
  wash(c, o, u, deep ? SIG.skinDeep : SIG.skin);
  // the sandal: a thick sole and a heel guard in maize, ties in ink
  c.save();
  c.fillStyle = PS.maize;
  c.fillRect(u.x((-6 + dx) * SIG.CM), u.y(2.4 * SIG.CM), u.s(0.27), u.s(0.024));
  c.restore();
  inkLine(c, [P2(-5.6 + dx, 2.4), P2(19.5 + dx, 2.4)], u, 0.55, PS.ink, false);
  inkLine(c, [P2(-4.4 + dx, 9.5), P2(-4.8 + dx, 2.6)], u, 0.6, PS.ink, false);
  inkLine(c, [P2(-4.2 + dx, 8), P2(8 + dx, 6.6)], u, 0.6);
  // toes
  for (let i = 0; i < 3; i++) inkLine(c, [P2(14 + i * 1.8 + dx, 2.6), P2(13.4 + i * 1.8 + dx, 4.4)], u, 0.35);
}
function paintHand(c: CanvasRenderingContext2D, u: PieceUV, o: THREE.Vector2[], deep: boolean) {
  wash(c, o, u, deep ? SIG.skinDeep : SIG.skin);
  // the curled fingers (three lobes under the knuckles) and the thumb laid along the index
  inkLine(c, [P2(3.6, 66.6), P2(5.2, 65.8), P2(6.4, 63.4)], u, 0.38);
  inkLine(c, [P2(3.2, 69.2), P2(5.6, 68.6), P2(7.4, 66.2)], u, 0.38);
  inkLine(c, [P2(11.2, 66.8), P2(9.6, 65.2), P2(9.2, 62.8)], u, 0.42);
  // a fingernail
  inkLine(c, [P2(8.9, 56.6), P2(10.1, 56.6)], u, 0.3);
}

/** the torso: bare skin, a hip band, a jade necklace; the spine drawn in a cut-away band down the back */
function paintTorso(c: CanvasRenderingContext2D, u: PieceUV, o: THREE.Vector2[]) {
  wash(c, o, u, SIG.skin);
  // the hip band (maxtlatl), white cotton with a cochineal edge
  c.save();
  c.beginPath();
  o.forEach((p, i) => (i ? c.lineTo(u.x(p.x), u.y(p.y)) : c.moveTo(u.x(p.x), u.y(p.y))));
  c.closePath();
  c.clip();
  c.fillStyle = PS.cotton;
  c.fillRect(0, u.y(0.84), u.w, u.y(0.74) - u.y(0.84));
  c.fillStyle = PS.cochineal;
  c.fillRect(0, u.y(0.84), u.w, u.s(0.022));
  c.restore();
  inkLine(c, [P2(-14, 84), P2(14, 84)], u, 0.5, PS.ink, false);
  inkLine(c, [P2(-14, 81.8), P2(14, 81.8)], u, 0.4, PS.ink, false);
  // the cut-away down the back: a cotton-white band where the spine shows
  const band: Pt[] = [P2(-12, 124), P2(-6.6, 128.5), P2(-4.4, 121), P2(-5.8, 108), P2(-5.2, 96), P2(-2.6, 86), P2(-11.2, 86), P2(-13.6, 96), P2(-12.4, 110)];
  c.save();
  c.beginPath();
  band.forEach(([x, y], i) => (i ? c.lineTo(u.x(x * SIG.CM), u.y(y * SIG.CM)) : c.moveTo(u.x(x * SIG.CM), u.y(y * SIG.CM))));
  c.closePath();
  c.fillStyle = '#E9DCC0';
  c.globalAlpha = 0.96;
  c.fill();
  c.globalAlpha = 1;
  c.lineWidth = u.s(0.004);
  c.strokeStyle = PS.ink;
  c.setLineDash([u.s(0.006), u.s(0.005)]);
  c.stroke();
  c.restore();
  // vertebrae along the spinal cord
  const spine = catmull([P2(-4.6, 129), P2(-7.6, 121), P2(-9, 108), P2(-8.5, 96), P2(-5.5, 86)], 10);
  let acc = 0;
  for (let i = 1; i < spine.length; i++) {
    const [x0, y0] = spine[i - 1];
    const [x1, y1] = spine[i];
    acc += Math.hypot(x1 - x0, y1 - y0);
    if (acc < 3.6) continue;
    acc = 0;
    const ang = Math.atan2(y1 - y0, x1 - x0);
    c.save();
    c.translate(u.x(x1 * SIG.CM), u.y(y1 * SIG.CM));
    c.rotate(-ang + Math.PI / 2);
    c.fillStyle = PS.cotton;
    c.strokeStyle = PS.ink;
    c.lineWidth = u.s(0.0028);
    c.beginPath();
    c.roundRect(-u.s(0.032), -u.s(0.013), u.s(0.05), u.s(0.026), u.s(0.008));
    c.fill();
    c.stroke();
    // the spinous process (to the back)
    c.beginPath();
    c.moveTo(-u.s(0.03), 0);
    c.lineTo(-u.s(0.048), u.s(0.006));
    c.stroke();
    c.restore();
  }
  // the spinal cord itself (cochineal), over the vertebrae
  for (const s of NERVES) if (s.part === 'torso') inkLine(c, s.pts, u, 0.75, SIG.nerve);
  // the heart (cochineal) and its vessels, in the chest
  {
    const hx = 4.5;
    const hy = 111;
    c.save();
    c.beginPath();
    c.moveTo(u.x(hx * SIG.CM), u.y((hy - 6) * SIG.CM));
    c.bezierCurveTo(u.x((hx - 6) * SIG.CM), u.y((hy - 1) * SIG.CM), u.x((hx - 5) * SIG.CM), u.y((hy + 5) * SIG.CM), u.x((hx - 1.5) * SIG.CM), u.y((hy + 4) * SIG.CM));
    c.bezierCurveTo(u.x(hx * SIG.CM), u.y((hy + 3.6) * SIG.CM), u.x((hx + 0.6) * SIG.CM), u.y((hy + 3) * SIG.CM), u.x((hx + 1.2) * SIG.CM), u.y((hy + 4.4) * SIG.CM));
    c.bezierCurveTo(u.x((hx + 5) * SIG.CM), u.y((hy + 5.4) * SIG.CM), u.x((hx + 5.6) * SIG.CM), u.y((hy - 1) * SIG.CM), u.x(hx * SIG.CM), u.y((hy - 6) * SIG.CM));
    c.fillStyle = PS.cochineal;
    c.fill();
    c.lineWidth = u.s(0.0035);
    c.strokeStyle = PS.ink;
    c.stroke();
    c.restore();
    inkLine(c, [P2(hx - 0.8, hy + 4), P2(hx - 2, hy + 8), P2(hx - 4.5, hy + 10)], u, 0.5, SIG.nerve);
    inkLine(c, [P2(hx + 1, hy + 4.2), P2(hx + 2, hy + 8.4)], u, 0.5, SIG.nerve);
  }
  // jade necklace
  for (let i = 0; i < 7; i++) {
    const a = i / 6;
    const x = lerp(-2, 10.5, a);
    const y = 125 - Math.sin(a * Math.PI) * 4.5 - a * 1.5;
    c.beginPath();
    c.fillStyle = PS.jade;
    c.arc(u.x(x * SIG.CM), u.y(y * SIG.CM), u.s(0.011), 0, Math.PI * 2);
    c.fill();
    c.lineWidth = u.s(0.0025);
    c.strokeStyle = PS.ink;
    c.stroke();
  }
  // a nipple and navel, minimal codex marks
  inkLine(c, [P2(11.6, 112), P2(12.6, 111.6)], u, 0.4);
  inkLine(c, [P2(10.6, 92.6), P2(11.4, 92)], u, 0.4);
}

/** the head: codex profile face; the cranium cut away to show the skull and the brain */
function paintHead(c: CanvasRenderingContext2D, u: PieceUV, o: THREE.Vector2[]) {
  wash(c, o, u, SIG.skin);
  const X = (x: number) => u.x(x * SIG.CM);
  const Y = (y: number) => u.y(y * SIG.CM);
  const S = (cm: number) => u.s(cm * SIG.CM);
  // the skull: bone, following the head's back and crown
  const skull = catmull([P2(12, 158.5), P2(7, 164), P2(0, 165.6), P2(-6, 164.6), P2(-12.6, 159.5), P2(-14.4, 151.5), P2(-13.2, 144), P2(-9.5, 139), P2(-5.5, 137.5), P2(-1.5, 140), P2(3, 146), P2(8.5, 150.5), P2(12.6, 154)], 8);
  c.save();
  c.beginPath();
  skull.forEach(([x, y], i) => (i ? c.lineTo(X(x), Y(y)) : c.moveTo(X(x), Y(y))));
  c.closePath();
  c.fillStyle = '#EADFC6';
  c.fill();
  c.lineWidth = S(0.9);
  c.strokeStyle = PS.ink;
  c.stroke();
  c.restore();
  // the brain inside it: a soft cochineal pink with folds in ink
  const brain = catmull([P2(9, 157), P2(4, 162), P2(-3, 163), P2(-9.5, 159.5), P2(-12, 153), P2(-11, 146.5), P2(-6.5, 143.8), P2(-1, 145.2), P2(4.5, 149), P2(9.6, 152.6)], 8);
  c.save();
  c.beginPath();
  brain.forEach(([x, y], i) => (i ? c.lineTo(X(x), Y(y)) : c.moveTo(X(x), Y(y))));
  c.closePath();
  const g = c.createRadialGradient(X(-2), Y(156), 0, X(-2), Y(154), S(13));
  g.addColorStop(0, SIG.brain);
  g.addColorStop(1, SIG.brainDeep);
  c.fillStyle = g;
  c.fill();
  c.clip();
  // the folds, drawn like an anatomy plate: the lateral sulcus, the central sulcus, then smooth
  // gyri that run with the brain's long curve (never scribbles)
  c.strokeStyle = 'rgba(23,17,11,0.82)';
  c.lineCap = 'round';
  c.lineJoin = 'round';
  const curve = (pts: Pt[], w: number) => {
    c.lineWidth = S(w);
    c.beginPath();
    catmull(pts, 8).forEach(([x, y], i) => (i ? c.lineTo(X(x), Y(y)) : c.moveTo(X(x), Y(y))));
    c.stroke();
  };
  // lateral sulcus (the long fold above the temporal lobe) and the central sulcus
  curve([P2(5.5, 150.2), P2(1, 151.6), P2(-4, 151.2), P2(-7.6, 152.8)], 0.55);
  curve([P2(-1.2, 162.6), P2(-0.4, 159), P2(-2, 155.6), P2(-1, 152.4)], 0.55);
  // gyri: arcs that follow the outline, nested, with a gentle wave
  for (let k = 0; k < 7; k++) {
    const f = 0.32 + k * 0.1;
    const pts: Pt[] = [];
    const a0 = 0.15 + (k % 2) * 0.12;
    const a1 = Math.PI - 0.1 - (k % 3) * 0.1;
    for (let i = 0; i <= 9; i++) {
      const a = lerp(a0, a1, i / 9);
      const wob = 0.55 * Math.sin(i * 1.9 + k * 2.3);
      pts.push(P2(-1.5 + Math.cos(a) * (10.2 * f + wob), 153.2 + Math.sin(a) * (8.4 * f + wob * 0.8)));
    }
    curve(pts, 0.38);
  }
  // the temporal lobe's folds (below the lateral sulcus)
  for (let k = 0; k < 3; k++) curve([P2(4.2 - k * 0.6, 148.6 - k * 1.3), P2(0, 148.9 - k * 1.2 + 0.4 * Math.sin(k)), P2(-4.5, 149.6 - k * 1.1), P2(-8.2, 150.6 - k * 1.5)], 0.36);
  c.restore();
  c.save();
  c.beginPath();
  brain.forEach(([x, y], i) => (i ? c.lineTo(X(x), Y(y)) : c.moveTo(X(x), Y(y))));
  c.closePath();
  c.lineWidth = S(0.7);
  c.strokeStyle = PS.ink;
  c.stroke();
  c.restore();
  // the cerebellum and the brain stem
  c.save();
  c.beginPath();
  c.ellipse(X(-8.6), Y(143.8), S(3.6), S(2.4), -0.3, 0, Math.PI * 2);
  c.fillStyle = SIG.brainDeep;
  c.fill();
  c.lineWidth = S(0.55);
  c.strokeStyle = PS.ink;
  c.stroke();
  c.restore();
  for (const s of NERVES) if (s.part === 'head') inkLine(c, s.pts.slice(1), u, 1.0, SIG.nerve);
  // hair: a black fringe and a nape lock (codex), outside the skull
  c.save();
  c.fillStyle = PS.ink;
  c.beginPath();
  c.moveTo(X(12.2), Y(158.8));
  c.quadraticCurveTo(X(9), Y(163.5), X(5), Y(165.4));
  c.lineTo(X(6.5), Y(161));
  c.lineTo(X(9), Y(158.5));
  c.closePath();
  c.fill();
  c.beginPath();
  c.moveTo(X(-14.2), Y(146));
  c.quadraticCurveTo(X(-15.5), Y(139), X(-10.5), Y(134.5));
  c.lineTo(X(-7.5), Y(137));
  c.quadraticCurveTo(X(-12), Y(140), X(-12.4), Y(146));
  c.closePath();
  c.fill();
  c.restore();
  // the codex eye: an almond with the pupil at its front
  c.save();
  c.beginPath();
  c.moveTo(X(5.2), Y(149.6));
  c.quadraticCurveTo(X(8.6), Y(152.4), X(11.6), Y(149.8));
  c.quadraticCurveTo(X(8.6), Y(148.2), X(5.2), Y(149.6));
  c.fillStyle = PS.cotton;
  c.fill();
  c.lineWidth = S(0.5);
  c.strokeStyle = PS.ink;
  c.stroke();
  c.beginPath();
  c.arc(X(10), Y(149.9), S(0.95), 0, Math.PI * 2);
  c.fillStyle = PS.ink;
  c.fill();
  c.restore();
  // brow, nostril, mouth
  inkLine(c, [P2(5, 153.2), P2(9, 154.4), P2(12.6, 153.6)], u, 0.55);
  inkLine(c, [P2(15.6, 144.6), P2(16.8, 145.6)], u, 0.45);
  inkLine(c, [P2(10.4, 139.7), P2(13.4, 139.8)], u, 0.5);
  // the ear and a jade ear spool
  c.save();
  c.beginPath();
  c.arc(X(-2.2), Y(146.4), S(2.6), 0, Math.PI * 2);
  c.fillStyle = PS.jade;
  c.fill();
  c.lineWidth = S(0.55);
  c.strokeStyle = PS.ink;
  c.stroke();
  c.beginPath();
  c.arc(X(-2.2), Y(146.4), S(1.1), 0, Math.PI * 2);
  c.fillStyle = PS.turquoise;
  c.fill();
  c.stroke();
  c.restore();
}

function paintSeat(c: CanvasRenderingContext2D, u: PieceUV) {
  // the icpalli: a reed seat with a tall back, woven maize-yellow reed (twill blocks)
  c.save();
  c.fillStyle = PS.maize;
  c.globalAlpha = 0.92;
  c.fillRect(0, 0, u.w, u.h);
  c.globalAlpha = 1;
  const cell = 4;
  for (let gx = -36; gx < 10; gx += cell) {
    for (let gy = 0; gy < 102; gy += cell) {
      const vert = (Math.floor(gx / cell) + Math.floor(gy / cell)) % 2 === 0;
      c.strokeStyle = 'rgba(23,17,11,0.5)';
      c.lineWidth = u.s(0.0022);
      for (let k = 1; k < 4; k++) {
        c.beginPath();
        if (vert) {
          const x = gx + (k * cell) / 4;
          c.moveTo(u.x(x * SIG.CM), u.y(gy * SIG.CM));
          c.lineTo(u.x(x * SIG.CM), u.y((gy + cell) * SIG.CM));
        } else {
          const y = gy + (k * cell) / 4;
          c.moveTo(u.x(gx * SIG.CM), u.y(y * SIG.CM));
          c.lineTo(u.x((gx + cell) * SIG.CM), u.y(y * SIG.CM));
        }
        c.stroke();
      }
    }
  }
  c.restore();
  // a cochineal top rail and a band of jade studs (pattern only)
  c.fillStyle = PS.cochineal;
  c.fillRect(u.x(-0.21), u.y(0.47), u.s(0.27), u.s(0.03));
  c.fillRect(u.x(-0.34), u.y(1.0), u.s(0.12), u.s(0.03));
  for (let i = 0; i < 6; i++) {
    c.beginPath();
    c.fillStyle = PS.jade;
    c.arc(u.x((-17 + i * 4) * SIG.CM), u.y(0.4), u.s(0.009), 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = PS.ink;
    c.lineWidth = u.s(0.002);
    c.stroke();
  }
}


// ================================================================ THE MAP (bridge 2)
/**
 * The world as a dark codex map on night amate: sea a deep indigo wash, land a
 * dark bark-brown with fibres, coasts in a pale ink line. Lies flat (y = 0),
 * north toward -z, east toward +x. Coastlines are planet.ts's hand-traced ones.
 *   const map = new SignalMap(cin, { w: 9, centre: new Vector3(5, 0, 0.6), earth: earth(), height?: (x, z) => y })
 *   (height drapes the sheet over uneven ground, e.g. the beach's dunes)
 *   map.mesh, map.ll(lon, lat, y?) → world point on the sheet, map.route([[lon, lat], ...], lift?) → dense points on it
 */
export class SignalMap {
  readonly mesh: THREE.Mesh;
  readonly w: number;
  readonly h: number;
  readonly centre: THREE.Vector3;
  readonly height: (x: number, z: number) => number;
  constructor(readonly cin: Cinema, o: { w?: number; centre?: THREE.Vector3; px?: number; earth: { data: Uint8Array }; mapW?: number; mapH?: number; height?: (x: number, z: number) => number }) {
    this.height = o.height ?? (() => 0);
    this.w = o.w ?? 9;
    this.h = this.w / 2;
    this.centre = (o.centre ?? new THREE.Vector3()).clone();
    const W = o.px ?? 4096;
    const H = W / 2;
    const [cv, c] = cnv(W, H);
    amate(c, W, H, { tone: 'night', seed: 31, scale: 1.6 });
    const img = c.getImageData(0, 0, W, H);
    const d = img.data;
    const E = o.earth.data;
    const EW = o.mapW ?? 2048;
    const EH = o.mapH ?? 1024;
    const sea = [16, 26, 40];
    const land = [62, 47, 31];
    const coast = [196, 160, 104];
    const R = (x: number, y: number) => {
      // bilinear sample of the signed distance (degrees)
      const fx = (x / W) * EW - 0.5;
      const fy = (y / H) * EH - 0.5;
      const x0 = Math.floor(fx);
      const y0 = Math.max(0, Math.min(EH - 1, Math.floor(fy)));
      const y1 = Math.min(EH - 1, y0 + 1);
      const ax = fx - x0;
      const ay = fy - Math.floor(fy);
      const xa = ((x0 % EW) + EW) % EW;
      const xb = (xa + 1) % EW;
      const g = (xx: number, yy: number) => (E[(yy * EW + xx) * 4] / 255 - 0.5) * 8;
      return lerp(lerp(g(xa, y0), g(xb, y0), ax), lerp(g(xa, y1), g(xb, y1), ax), ay);
    };
    const pxDeg = W / 360;
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        const s = R(x, y);
        const fib = d[i] / 40; // the amate's own fibre brightness, reused as texture
        const onLand = clamp01((s * pxDeg + 1) / 2);
        let r = lerp(sea[0], land[0], onLand) * (0.75 + 0.5 * fib);
        let g = lerp(sea[1], land[1], onLand) * (0.75 + 0.5 * fib);
        let b = lerp(sea[2], land[2], onLand) * (0.75 + 0.5 * fib);
        // the coast: a pale ink line, and a faint second line offshore (codex water edge)
        const dpx = Math.abs(s) * pxDeg;
        const line = Math.exp(-dpx * dpx / 3.2);
        const off = s < 0 ? Math.exp(-Math.pow((-s * pxDeg - 9) / 1.6, 2)) * 0.35 : 0;
        const k = Math.min(1, line + off);
        r = lerp(r, coast[0], k);
        g = lerp(g, coast[1], k);
        b = lerp(b, coast[2], k);
        d[i] = r;
        d[i + 1] = g;
        d[i + 2] = b;
      }
    c.putImageData(img, 0, 0);
    // faint graticule (every 30°), the map-maker's guide lines
    c.save();
    c.strokeStyle = 'rgba(196,160,104,0.10)';
    c.lineWidth = 2;
    for (let lon = -150; lon < 180; lon += 30) {
      c.beginPath();
      c.moveTo(((lon + 180) / 360) * W, 0);
      c.lineTo(((lon + 180) / 360) * W, H);
      c.stroke();
    }
    for (let lat = -60; lat <= 60; lat += 30) {
      c.beginPath();
      c.moveTo(0, ((90 - lat) / 180) * H);
      c.lineTo(W, ((90 - lat) / 180) * H);
      c.stroke();
    }
    c.restore();
    const map = tex(cv);
    const mat = paperMat(cin, { map, bump: fibreBump(), bumpScale: 0.4, rough: 0.93 });
    if (mat.bumpMap) {
      mat.bumpMap = fibreBump().clone();
      mat.bumpMap.repeat.set(10, 5);
      mat.bumpMap.wrapS = mat.bumpMap.wrapT = THREE.RepeatWrapping;
      mat.bumpMap.needsUpdate = true;
    }
    const geo = new THREE.PlaneGeometry(this.w, this.h, Math.round(this.w * 28), Math.round(this.h * 28));
    geo.rotateX(-Math.PI / 2);
    const gp = geo.getAttribute('position');
    for (let i = 0; i < gp.count; i++) gp.setY(i, this.height(gp.getX(i) + this.centre.x, gp.getZ(i) + this.centre.z));
    geo.computeVertexNormals();
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.position.set(this.centre.x, this.centre.y, this.centre.z);
    this.mesh.receiveShadow = true;
  }
  /** a lon/lat as a world point on the sheet (y above it) */
  ll(lon: number, lat: number, y = 0, out = new THREE.Vector3()) {
    const x = this.centre.x + (lon / 360) * this.w;
    const z = this.centre.z - (lat / 180) * this.h;
    return out.set(x, this.centre.y + this.height(x, z) + y, z);
  }
  /** a smooth sea route through lon/lat waypoints, resampled densely so it hugs the sheet */
  route(pts: [number, number][], lift = 0.004, step = 0.6) {
    const ll2 = pts.map(([lo, la]) => [lo, la] as [number, number]);
    const dense = catmull(ll2, 1);
    // resample: about one point per `step` degrees
    const out: THREE.Vector3[] = [];
    const fine = catmull(ll2, 24);
    let acc = 0;
    out.push(this.ll(fine[0][0], fine[0][1], lift));
    for (let i = 1; i < fine.length; i++) {
      acc += Math.hypot(fine[i][0] - fine[i - 1][0], fine[i][1] - fine[i - 1][1]);
      if (acc >= step || i === fine.length - 1) {
        out.push(this.ll(fine[i][0], fine[i][1], lift));
        acc = 0;
      }
    }
    void dense;
    return out;
  }
}

// ================================================================ cards (bridge 2)
/** fill a card with a codex frame: a thin ink rule inset from the edge, with a cochineal corner tick */
export function cardFrame(c: CanvasRenderingContext2D, u: PieceUV, inset = 0.012) {
  c.save();
  c.strokeStyle = PS.ink;
  c.lineWidth = u.s(0.0022);
  const m = u.s(inset);
  c.strokeRect(m, m, u.w - 2 * m, u.h - 2 * m);
  c.restore();
}
/** centred word in the card's display type */
export function cardWord(c: CanvasRenderingContext2D, u: PieceUV, str: string, yFrac: number, hFrac: number, color: string = PS.ink, weight = 800, family = 'Big Shoulders Display', track = 0.06) {
  const px = Math.round(u.h * hFrac);
  setText(c, str, u.w / 2, u.h * yFrac, `${weight} ${px}px "${family}"`, color, { align: 'center', track: px * track, maxW: u.w * 0.88 });
}

/** codex glyphs for the signal chain, drawn in ink on a card (cx, cy, size in px) */
export const GLYPH = {
  envelope(c: CanvasRenderingContext2D, cx: number, cy: number, s: number) {
    const w = s;
    const h = s * 0.66;
    c.save();
    c.lineJoin = 'round';
    c.fillStyle = PS.cotton;
    c.strokeStyle = PS.ink;
    c.lineWidth = s * 0.05;
    c.beginPath();
    c.rect(cx - w / 2, cy - h / 2, w, h);
    c.fill();
    c.stroke();
    c.beginPath();
    c.moveTo(cx - w / 2, cy - h / 2);
    c.lineTo(cx, cy + h * 0.08);
    c.lineTo(cx + w / 2, cy - h / 2);
    c.stroke();
    c.lineWidth = s * 0.03;
    c.beginPath();
    c.moveTo(cx - w / 2, cy + h / 2);
    c.lineTo(cx - w * 0.12, cy - h * 0.02);
    c.moveTo(cx + w / 2, cy + h / 2);
    c.lineTo(cx + w * 0.12, cy - h * 0.02);
    c.stroke();
    // the seal
    c.beginPath();
    c.fillStyle = PS.cochineal;
    c.arc(cx, cy + h * 0.06, s * 0.09, 0, Math.PI * 2);
    c.fill();
    c.lineWidth = s * 0.02;
    c.stroke();
    c.restore();
  },
  handset(c: CanvasRenderingContext2D, cx: number, cy: number, s: number) {
    c.save();
    c.translate(cx, cy);
    c.rotate(-0.5);
    c.fillStyle = PS.ink;
    c.strokeStyle = PS.ink;
    c.lineWidth = s * 0.04;
    // grip
    c.beginPath();
    c.moveTo(-s * 0.36, -s * 0.06);
    c.quadraticCurveTo(0, -s * 0.2, s * 0.36, -s * 0.06);
    c.lineTo(s * 0.32, s * 0.04);
    c.quadraticCurveTo(0, -s * 0.06, -s * 0.32, s * 0.04);
    c.closePath();
    c.fill();
    // ear and mouth cups
    for (const sx of [-1, 1]) {
      c.beginPath();
      c.ellipse(sx * s * 0.38, s * 0.08, s * 0.13, s * 0.09, sx * 0.4, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
    // the cord: a coil
    c.save();
    c.strokeStyle = PS.ink;
    c.lineWidth = s * 0.025;
    c.beginPath();
    for (let i = 0; i <= 60; i++) {
      const u = i / 60;
      const x = cx + s * 0.2 + u * s * 0.25 + Math.cos(u * 28) * s * 0.04;
      const y = cy + s * 0.25 + u * s * 0.18 + Math.sin(u * 28) * s * 0.04;
      if (i) c.lineTo(x, y);
      else c.moveTo(x, y);
    }
    c.stroke();
    c.restore();
  },
  order(c: CanvasRenderingContext2D, cx: number, cy: number, s: number) {
    const w = s * 0.7;
    const h = s * 0.9;
    c.save();
    c.fillStyle = PS.cotton;
    c.strokeStyle = PS.ink;
    c.lineWidth = s * 0.035;
    c.fillRect(cx - w / 2, cy - h / 2, w, h);
    c.strokeRect(cx - w / 2, cy - h / 2, w, h);
    c.lineWidth = s * 0.03;
    for (let i = 0; i < 5; i++) {
      const y = cy - h * 0.32 + i * h * 0.13;
      c.beginPath();
      c.moveTo(cx - w * 0.36, y);
      c.lineTo(cx + w * (i === 4 ? 0.0 : 0.36), y);
      c.stroke();
    }
    c.beginPath();
    c.fillStyle = PS.cochineal;
    c.arc(cx + w * 0.2, cy + h * 0.3, s * 0.1, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.restore();
  },
  launch(c: CanvasRenderingContext2D, cx: number, cy: number, s: number) {
    c.save();
    c.strokeStyle = PS.ink;
    c.fillStyle = PS.cotton;
    c.lineWidth = s * 0.035;
    c.lineJoin = 'round';
    // a launch frame (two rails and a base), the missile standing in it: sober, nothing fired
    c.beginPath();
    c.moveTo(cx - s * 0.32, cy + s * 0.44);
    c.lineTo(cx + s * 0.32, cy + s * 0.44);
    c.stroke();
    c.beginPath();
    c.moveTo(cx - s * 0.2, cy + s * 0.44);
    c.lineTo(cx - s * 0.12, cy - s * 0.2);
    c.moveTo(cx + s * 0.2, cy + s * 0.44);
    c.lineTo(cx + s * 0.12, cy - s * 0.2);
    c.stroke();
    c.beginPath();
    c.moveTo(cx, cy - s * 0.46);
    c.quadraticCurveTo(cx + s * 0.08, cy - s * 0.34, cx + s * 0.07, cy - s * 0.2);
    c.lineTo(cx + s * 0.07, cy + s * 0.26);
    c.lineTo(cx + s * 0.14, cy + s * 0.36);
    c.lineTo(cx - s * 0.14, cy + s * 0.36);
    c.lineTo(cx - s * 0.07, cy + s * 0.26);
    c.lineTo(cx - s * 0.07, cy - s * 0.2);
    c.quadraticCurveTo(cx - s * 0.08, cy - s * 0.34, cx, cy - s * 0.46);
    c.fill();
    c.stroke();
    c.fillStyle = PS.cochineal;
    c.fillRect(cx - s * 0.07, cy - s * 0.14, s * 0.14, s * 0.06);
    c.restore();
  },
  coin(c: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
    c.save();
    c.beginPath();
    c.arc(cx, cy, r, 0, Math.PI * 2);
    c.fillStyle = PS.maize;
    c.fill();
    c.lineWidth = r * 0.14;
    c.strokeStyle = PS.ink;
    c.stroke();
    c.beginPath();
    c.arc(cx, cy, r * 0.62, 0, Math.PI * 2);
    c.lineWidth = r * 0.08;
    c.stroke();
    c.restore();
  },
  /** a generic chatbot avatar drawn as a little lattice brain (stroke in the glow layer) */
  botBrain(c: CanvasRenderingContext2D, cx: number, cy: number, r: number, color = '#CFE6FF') {
    c.save();
    c.strokeStyle = color;
    c.lineWidth = Math.max(1, r * 0.045);
    c.beginPath();
    c.arc(cx, cy, r, 0, Math.PI * 2);
    c.stroke();
    // two hemispheres' folds as ruled polylines (the lattice is ruled, never brushed)
    const rings = 4;
    for (let k = 1; k <= rings; k++) {
      const rr = r * 0.78 * (k / rings);
      c.beginPath();
      for (let i = 0; i <= 14; i++) {
        const a = Math.PI * 0.08 + (i / 14) * Math.PI * 1.84;
        const wob = 1 + 0.12 * Math.sin(i * 2.7 + k);
        const x = cx + Math.cos(a) * rr * wob * 1.12;
        const y = cy - r * 0.05 + Math.sin(a) * rr * wob * 0.78 * -1;
        if (i) c.lineTo(x, y);
        else c.moveTo(x, y);
      }
      c.stroke();
    }
    c.beginPath();
    c.moveTo(cx, cy - r * 0.62);
    c.lineTo(cx, cy + r * 0.36);
    c.lineTo(cx + r * 0.12, cy + r * 0.62);
    c.stroke();
    c.restore();
  },
};

/** a small paper tag with a word (labels in the scene: A RICH INVESTOR, COMPUTER...) */
export function tagPiece(cin: Cinema, word: string, o: { h?: number; paper?: PaperTone; color?: string; seed?: number; family?: string; weight?: number } = {}) {
  const h = o.h ?? 0.06;
  // measure first: the tag fits the word
  const [, mc] = cnv(8, 8);
  const px = 800;
  mc.font = `${o.weight ?? 800} ${Math.round(h * px * 0.6)}px "${o.family ?? 'Big Shoulders Display'}"`;
  (mc as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${h * px * 0.6 * 0.06}px`;
  const tw = mc.measureText(word).width / px;
  const w = tw + h * 0.9;
  return new PaperPiece(cin, {
    rect: [w, h],
    thick: 0.0015,
    px: 2200,
    seed: o.seed ?? 71,
    paper: o.paper ?? 'light',
    draw: (c, u) => setText(c, word, u.w / 2, u.h * 0.73, `${o.weight ?? 800} ${Math.round(u.h * 0.6)}px "${o.family ?? 'Big Shoulders Display'}"`, o.color ?? PS.ink, { align: 'center', track: u.h * 0.6 * 0.06 }),
    contour: Math.min(0.002, h * 0.04),
    shadows: false,
  });
}

/** the container ship (a codex-drawn paper standee), bow toward +x, keel at y = 0 */
export function cargoShip(cin: Cinema, len = 0.16) {
  const k = len / 100;
  const hull = [
    [0, 8], [4, 0], [88, 0], [100, 12], [100, 16], [0, 16],
  ];
  const outline: THREE.Vector2[] = [];
  // hull + stacked containers + the bridge tower, one outline (cm-ish units scaled to len)
  const pts: [number, number][] = [[2, 6], [6, 0], [90, 0], [100, 12], [97, 16], [92, 16], [92, 26], [20, 26], [20, 30], [8, 30], [8, 44], [2, 44], [2, 16]];
  for (const [x, y] of pts) outline.push(new THREE.Vector2(x * k, y * k));
  void hull;
  return new PaperPiece(cin, {
    outline,
    anchor: [len / 2, 0],
    thick: 0.0025,
    px: 6000,
    seed: 83,
    draw: (c, u) => {
      const X = (x: number) => u.x(x * k - len / 2);
      const Y = (y: number) => u.y(y * k);
      // the hull: ink black with a cochineal waterline band
      c.fillStyle = '#231a12';
      c.fillRect(X(0), Y(16), X(100) - X(0), Y(0) - Y(16));
      c.fillStyle = PS.cochineal;
      c.fillRect(X(0), Y(5), X(100) - X(0), Y(0) - Y(5));
      // containers in codex paints
      const cols = [PS.cochineal, PS.turquoise, PS.maize, PS.jade, PS.mayaBlue];
      for (let i = 0; i < 9; i++)
        for (let j = 0; j < 2; j++) {
          c.fillStyle = cols[(i * 3 + j * 2) % cols.length];
          c.fillRect(X(21 + i * 7.8), Y(21 + j * 5), X(7.2) - X(0), Y(0) - Y(4.6));
          c.strokeStyle = PS.ink;
          c.lineWidth = u.s(0.0004);
          c.strokeRect(X(21 + i * 7.8), Y(21 + j * 5), X(7.2) - X(0), Y(0) - Y(4.6));
        }
      // the bridge tower and its windows
      c.fillStyle = PS.cotton;
      c.fillRect(X(8), Y(44), X(12) - X(0), Y(0) - Y(28));
      c.fillStyle = PS.ink;
      for (let r = 0; r < 3; r++) c.fillRect(X(9.2), Y(41 - r * 5), X(9.6) - X(0), Y(0) - Y(1.8));
    },
    contour: len * 0.012,
  });
}

// ================================================================ the clay stamp (ALREADY HAPPENED)
/**
 * A Mesoamerican clay stamp (a sello): a fired terracotta block with a knob
 * handle, its carved face inked codex red. Pair it with hc-stamp's slam() for
 * the drop and InkPrint for the impression. Origin at the centre of its die
 * face (the contact point); the die is w × d (m).
 */
export function clayStamp(cin: Cinema, w = 0.3, d = 0.12) {
  const g = new THREE.Group();
  // the band round the block: a step-fret (xicalcoliuhqui) painted in ink on the clay
  const [bcv, bc] = cnv(1024, 128);
  bc.fillStyle = '#A4532F';
  bc.fillRect(0, 0, 1024, 128);
  bc.fillStyle = 'rgba(23,17,11,0.85)';
  for (let x = 0; x < 1024; x += 64) {
    bc.beginPath();
    bc.moveTo(x, 104);
    bc.lineTo(x + 40, 104);
    bc.lineTo(x + 40, 40);
    bc.lineTo(x + 18, 40);
    bc.lineTo(x + 18, 64);
    bc.lineTo(x + 28, 64);
    bc.lineTo(x + 28, 80);
    bc.lineTo(x + 8, 80);
    bc.lineTo(x + 8, 28);
    bc.lineTo(x + 52, 28);
    bc.lineTo(x + 52, 104);
    bc.lineTo(x + 64, 104);
    bc.lineTo(x + 64, 116);
    bc.lineTo(x, 116);
    bc.closePath();
    bc.fill();
  }
  const band = tex(bcv);
  band.wrapS = THREE.RepeatWrapping;
  const clay = paperMat(cin, { color: '#B8643A', rough: 0.82, env: 0.05, bump: fibreBump(), bumpScale: 1.6 });
  const side = paperMat(cin, { map: band, rough: 0.85, env: 0.05, bump: fibreBump(), bumpScale: 1.6 });
  const h = w * 0.17;
  const blockGeo = new THREE.BoxGeometry(w, h, d, 1, 1, 1);
  const block = new THREE.Mesh(blockGeo, [side, side, clay, clay, side, side]);
  block.position.y = h / 2 + w * 0.012;
  const ink = paperMat(cin, { color: '#7E140D', rough: 0.35, env: 0.15 });
  const face = new THREE.Mesh(new THREE.BoxGeometry(w * 0.97, w * 0.024, d * 0.94), ink);
  face.position.y = w * 0.012;
  // the handle: a waisted knob, turned like a spindle whorl
  const prof: THREE.Vector2[] = [];
  const kh = w * 0.42;
  for (let i = 0; i <= 16; i++) {
    const u = i / 16;
    const r = d * (0.42 - 0.2 * Math.sin(Math.PI * Math.min(1, u * 1.15)) + 0.12 * Math.pow(u, 6));
    prof.push(new THREE.Vector2(Math.max(0.002, r), u * kh));
  }
  prof.push(new THREE.Vector2(0.0001, kh));
  const knob = new THREE.Mesh(new THREE.LatheGeometry(prof, 28), clay);
  knob.position.y = h + w * 0.012;
  for (const m of [block, face, knob]) {
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
  }
  return g;
}

// ================================================================ hands for hire
/**
 * Paper hands (codex, open, palm up) that pop up from the map like a pop-up
 * book, each holding up a coin. Instances share one texture.
 *   const hands = new Hands(cin, n)    group: hands.group
 *   hands.set(i, { pos, yaw, up 0..1 (pop-up), scale })
 */
export class Hands {
  readonly group = new THREE.Group();
  private items: THREE.Group[] = [];
  readonly size: number;
  constructor(readonly cin: Cinema, readonly n: number, size = 0.12) {
    this.size = size;
    const S = size;
    const proto = new PaperPiece(cin, {
      outline: outlineOf('M -3 0 L -3.4 10 C -6.4 12 -8 15 -7.2 17.6 C -6.6 19 -5.4 18.6 -4.8 17 L -3.8 14.6 L -3.6 22.6 C -3.6 24.4 -1.6 24.4 -1.4 22.6 L -1.2 15 L -0.8 25 C -0.8 26.8 1.4 26.8 1.4 25 L 1.6 15 L 2.2 24 C 2.2 25.8 4.4 25.8 4.4 24 L 4.2 14.4 L 4.8 21.4 C 5 23 6.8 23 6.8 21.2 L 6.4 11 C 6.4 7 5.4 3 4.6 0 Z').map((p) => p.multiplyScalar(S / 0.27)),
      thick: 0.002,
      px: 5000,
      seed: 91,
      draw: (c, u) => {
        c.save();
        c.globalAlpha = 0.95;
        c.fillStyle = SIG.skin;
        c.fillRect(0, 0, u.w, u.h);
        c.restore();
        // a cotton cuff, and the coin held up in the palm (drawing units: hand cm × k → m)
        const k = S / 0.27 / 100;
        c.fillStyle = PS.cotton;
        c.fillRect(0, u.y(3.2 * k), u.w, u.y(0) - u.y(3.2 * k));
        inkLine(c, [[-3.4 * 100 * k, 3.2 * 100 * k], [5 * 100 * k, 3.2 * 100 * k]] as Pt[], u, 0.25);
        GLYPH.coin(c, u.x(0.9 * k), u.y(15.5 * k), u.s(5.2 * k));
      },
      contour: 0.0016,
    });
    for (let i = 0; i < n; i++) {
      const it = new THREE.Group();
      const m = new THREE.Mesh(proto.mesh.geometry, proto.mesh.material);
      m.castShadow = true;
      it.add(m);
      it.visible = false;
      this.group.add(it);
      this.items.push(it);
    }
  }
  set(i: number, p: { pos: THREE.Vector3; yaw?: number; up: number; scale?: number; sway?: number }) {
    const it = this.items[i];
    it.visible = p.up > 0.002;
    if (!it.visible) return;
    it.position.copy(p.pos);
    // pop-up: hinged at the wrist, lying flat (pointing away) until it stands
    const e = p.up;
    it.rotation.set(-(1 - e) * Math.PI / 2 + (p.sway ?? 0), p.yaw ?? 0, 0, 'YXZ');
    it.scale.setScalar((p.scale ?? 1) * (0.5 + 0.5 * e));
  }
}

// ================================================================ the cheering crowd
/**
 * Small avatar cards on stems (a round codex face, smiling or laughing) with a
 * maize speech scroll that pops up as each one cheers.
 *   const fans = new Fans(cin, n)  fans.group;  fans.set(i, { pos, yaw, up, cheer, t })
 */
export class Fans {
  readonly group = new THREE.Group();
  private items: { g: THREE.Group; scroll: THREE.Mesh }[] = [];
  constructor(readonly cin: Cinema, readonly n: number) {
    const faces = Array.from({ length: 4 }, (_, v) =>
      new PaperPiece(cin, {
        outline: fanOutline(),
        thick: 0.0015,
        px: 9000,
        seed: 101 + v,
        draw: (c, u) => paintFan(c, u, v),
        contour: 0.0012,
      }),
    );
    const scrollTex = (() => {
      const [cv, c] = cnv(256, 256);
      // a codex speech scroll (volute), maize with an ink edge: a cheer
      c.lineCap = 'round';
      c.lineWidth = 34;
      c.strokeStyle = PS.ink;
      const path = () => {
        c.beginPath();
        c.moveTo(60, 230);
        c.bezierCurveTo(40, 150, 150, 110, 180, 150);
        c.bezierCurveTo(200, 180, 150, 205, 130, 180);
        c.bezierCurveTo(115, 160, 140, 140, 155, 155);
      };
      path();
      c.stroke();
      c.lineWidth = 20;
      c.strokeStyle = PS.maize;
      path();
      c.stroke();
      // three cheer marks
      c.strokeStyle = PS.ink;
      c.lineWidth = 9;
      for (let i = 0; i < 3; i++) {
        const a = -1.9 + i * 0.5;
        c.beginPath();
        c.moveTo(150 + Math.cos(a) * 60, 140 + Math.sin(a) * 60);
        c.lineTo(150 + Math.cos(a) * 95, 140 + Math.sin(a) * 95);
        c.stroke();
      }
      return tex(cv);
    })();
    const scrollMat = new THREE.MeshStandardMaterial({ map: scrollTex, transparent: true, alphaTest: 0.4, roughness: 0.9, side: THREE.DoubleSide });
    scrollMat.envMap = cin.envMap;
    scrollMat.envMapIntensity = 0.03;
    const scrollGeo = new THREE.PlaneGeometry(0.05, 0.05);
    scrollGeo.translate(0.018, 0.025, 0);
    for (let i = 0; i < n; i++) {
      const g = new THREE.Group();
      const f = faces[i % faces.length];
      const m = new THREE.Mesh(f.mesh.geometry, f.mesh.material);
      m.castShadow = true;
      g.add(m);
      const scroll = new THREE.Mesh(scrollGeo, scrollMat);
      scroll.position.set(0.012, 0.112, 0.002);
      g.add(scroll);
      g.visible = false;
      this.group.add(g);
      this.items.push({ g, scroll });
    }
  }
  set(i: number, p: { pos: THREE.Vector3; yaw?: number; up: number; cheer: number; t: number; scale?: number }) {
    const it = this.items[i];
    it.g.visible = p.up > 0.002;
    if (!it.g.visible) return;
    it.g.position.copy(p.pos);
    const bounce = p.cheer * Math.abs(Math.sin(p.t * 7.5 + i * 1.7)) * 0.012;
    it.g.position.y += bounce;
    it.g.rotation.set(-(1 - p.up) * Math.PI / 2, p.yaw ?? 0, p.cheer * 0.08 * Math.sin(p.t * 6 + i), 'YXZ');
    it.g.scale.setScalar(p.scale ?? 1);
    const sc = smooth(p.cheer);
    it.scroll.visible = sc > 0.01;
    it.scroll.scale.setScalar(Math.max(0.001, sc));
  }
}
/** a cheering fan: a little paper person, feet at the origin, both arms flung up (metres, counter-clockwise from the right
 *  foot). Sweep 8: they were a face in a disc on a stem, the film's only lollipops */
function fanOutline(): THREE.Vector2[] {
  const P: [number, number][] = [
    [0.015, 0], [0.012, 0.03], [0.015, 0.05], [0.017, 0.078], [0.034, 0.108], [0.04, 0.126],
    [0.046, 0.13], [0.0475, 0.137], [0.043, 0.1425], [0.037, 0.1415], [0.0335, 0.135], [0.0275, 0.117], [0.014, 0.094],
  ];
  const head: [number, number][] = [];
  for (let i = 0; i <= 16; i++) {
    const a = (-40 + (i / 16) * 260) * (Math.PI / 180);
    head.push([0.002 + Math.cos(a) * 0.0165, 0.105 + Math.sin(a) * 0.0165]);
  }
  const L: [number, number][] = [
    [-0.0125, 0.092], [-0.0235, 0.117], [-0.0295, 0.135], [-0.033, 0.1415], [-0.039, 0.1425], [-0.0435, 0.137], [-0.042, 0.13],
    [-0.036, 0.126], [-0.03, 0.108], [-0.015, 0.078], [-0.013, 0.05], [-0.01, 0.03], [-0.013, 0],
  ];
  return [...P, ...head, ...L].map(([x, y]) => new THREE.Vector2(x, y));
}
function paintFan(c: CanvasRenderingContext2D, u: PieceUV, v: number) {
  const X = (m: number) => u.x(m);
  const Y = (m: number) => u.y(m);
  const shirt = [PS.turquoise, PS.maize, PS.jade, PS.cochineal][v];
  // skin everywhere first (arms, head, legs), then what they wear
  c.fillStyle = SIG.skin;
  c.fillRect(0, 0, u.w, u.h);
  const poly = (pts: [number, number][]) => {
    c.beginPath();
    pts.forEach(([x, y], i) => (i ? c.lineTo(X(x), Y(y)) : c.moveTo(X(x), Y(y))));
    c.closePath();
  };
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.strokeStyle = PS.ink;
  c.lineWidth = u.s(0.0012);
  // a tunic from the shoulders to the thighs, its sleeves short on the raised arms
  poly([[-0.02, 0.085], [-0.014, 0.094], [0.016, 0.094], [0.022, 0.085], [0.016, 0.07], [0.019, 0.038], [-0.017, 0.038], [-0.015, 0.07]]);
  c.fillStyle = shirt;
  c.fill();
  c.stroke();
  // the hem and neck in cotton
  c.strokeStyle = '#F3E9D2';
  c.lineWidth = u.s(0.002);
  c.beginPath();
  c.moveTo(X(-0.015), Y(0.042));
  c.lineTo(X(0.017), Y(0.042));
  c.stroke();
  c.strokeStyle = PS.ink;
  c.lineWidth = u.s(0.0012);
  // between the legs, the sandals
  c.beginPath();
  c.moveTo(X(0.001), Y(0));
  c.lineTo(X(0.001), Y(0.036));
  c.stroke();
  c.fillStyle = PS.ink;
  c.fillRect(X(-0.016), Y(0.004), u.s(0.034), u.s(0.004));
  // the fingers on each raised hand (a crease between each)
  c.lineWidth = u.s(0.0007);
  for (const sx of [1, -1]) {
    const cx = sx > 0 ? 0.041 : -0.0375;
    for (const k of [-0.0028, 0, 0.0028]) {
      c.beginPath();
      c.moveTo(X(cx + k), Y(0.1405));
      c.lineTo(X(cx + k * 0.8), Y(0.134));
      c.stroke();
    }
  }
  // a codex face in profile, laughing (open mouth), hair
  c.fillStyle = PS.ink;
  c.beginPath();
  c.ellipse(X(-0.002), Y(0.113), u.s(0.0165), u.s(0.0085), 0, Math.PI, 0);
  c.fill();
  c.lineWidth = u.s(0.0012);
  c.beginPath();
  c.arc(X(0.01), Y(0.108), u.s(0.0018), 0, Math.PI * 2);
  c.fill();
  c.beginPath();
  c.arc(X(0.012), Y(0.098), u.s(0.0042), 0, Math.PI);
  c.fill();
}
