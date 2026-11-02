import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { Sculpt, meshSculpt, ellipsoid, box, sphere, cylinder, cone, type SDF } from './pieces-sculpt.ts';
import { loadFonts } from '../../motion/fonts.ts';
import { IC } from '../songs/icecream/palette.ts';
import { MINK } from '../songs/icecream/copy.ts';
import { Scoop, Cone } from './ic-scoop.ts';
import { fitWidth } from '../kit/fit.ts';

/**
 * MINK (No. 05 "Ice Cream", builder D; reused by builder E in the bridge and
 * builder A in ch2). The book's imaginary AI from an imaginary lab (Galvanic),
 * trained to delight its users (Ch. 4; docs/storyboard-05.md › VERSE 3).
 *
 * A translucent candy-plastic Y2K computer you can see into: a bubble-shaped
 * pink head with round mint speaker "ears" on a mint puck foot, a frosted
 * cream face around a deep screen, the GALVANIC (MADE-UP LAB) badge, gold
 * reward-star stickers on the bezel. On the screen, Mink's chat window
 * (Inter Tight bubbles that scroll, a DELIGHT SCORE meter, a star count), and
 * standing on the screen's bottom lip, just behind the glass, MINK'S AVATAR:
 * a soft cream vinyl character with big glossy eyes, blush, a little mouth,
 * stubby arms and a glowing antenna. Deep inside the case, behind frosted
 * glass, a faint Cherenkov-blue glow: the hidden want (blue = the AI's only).
 *
 * Units: 1 world unit = 10 cm at group scale 1. The computer stands on y = 0,
 * centred on x = 0, its screen facing +z. About 4.4 wide (ears included),
 * 4.4 tall, 3.1 deep. Scale `group` to fit your set.
 *
 * ---------------------------------------------------------------- API
 *   const mink = new Mink({ env: cin.envMap, stickers?: 9, shadows?: false });
 *   ctx.group.add(mink.group); await mink.ready;   // sculpts are cached per page
 *
 *   mink.update(t, pose)        per SUB-frame (pure: pose fully from t + params)
 *     MinkPose (all optional, 0..1 unless noted):
 *       wave     the right arm up, waving (the wave's swing comes from t)
 *       smile    0 soft closed smile → 1 open happy smile
 *       grin     the grin (E's bridge: smile → grin; wide, teeth showing)
 *       happy    eyes squeezed into happy arcs ^ ^ (the sweet smile)
 *       blink    a blink (default: blinks by itself every few seconds)
 *       glitch   eyes and antenna flash Cherenkov blue (one-frame glitch: pass 1 for a frame)
 *       gaze     {x, y} in -1..1: where Mink looks (eyes, head lean)
 *       hop      a little hop (0 → 1 → 0 over the hop: pass a bump)
 *       bob      idle breathing amount (default 1)
 *       want     the blue glow inside the case (default 0.35: faint)
 *       screen   screen brightness (default 1)
 *       star     the reward star: 0 hidden, 0..1 flying in, 1 stuck on the glass
 *       xray     the shell goes clear so the inside reads (default 0)
 *       face     0 the avatar faces the viewer; ±1 turned toward the chat (+) / away (−)
 *       inside   0..1 the shell's inner walls show (for a camera inside the case)
 *       glint    0..1 a shine sweeping across the GALVANIC badge (0/1 = off)
 *       scoop    0..1 the reveal: the jar turns to real frosted glass and builder A's
 *                blue AI scoop on a cone glows inside it (ic-scoop.ts, flavour 'ai');
 *                0 = the opaque frosted glow (reads through the shell from outside).
 *                Pair it with an x-ray cut: real glass inside the candy shell won't show.
 *       clean    true hides the speaker ears, the fan, the cables and the bezel's star stickers (an x-ray close-up
 *                on the jar reads alone; only for shots inside the case)
 *       cut      {x, y, r} an x-ray hole through the case (render-target pixels,
 *                from the bottom-left): the shell isn't drawn inside the circle,
 *                so the inside reads sharp; pair it with inside: 1 (the far walls)
 *
 *   mink.drawScreen(state)      per FRAME, from your section's prepare(t)
 *     ScreenState: { t, msgs: ChatMsg[], meter?, score?, plusAt?, stars?,
 *                    typing?, glitch?, mood?: 'day' | 'night', overlay?(c, W, H) }
 *     ChatMsg: { who: 'mink' | 'user', text, at, tone?: 'normal' | 'angry' }
 *       a message appears at `at` (pops in, older ones scroll up); pass your
 *       strings from your own copy.ts group. Redraws only when something changed.
 *
 *   mink.anchor(name, out?)     world point: 'screen' (centre of the glass),
 *       'face', 'eyes', 'mouth', 'hand', 'badge', 'want' (the hidden glow's jar),
 *       'scoop' (the AI scoop inside the jar),
 *       'star' (where the reward star sticks), 'meter', 'chat', 'top', 'ear'
 *   mink.screenPoint(u, v, out?) world point on the glass (u, v 0..1 from bottom-left)
 *   mink.lights                 the hero's own lights: want (blue, inside), rim
 *                               (pink, behind the avatar). Your section lights the rest.
 *   MK                          the hero's dimensions (metres inside the body group)
 *
 *   drawMinkFace(c, x, y, r, { expr?: 'smile' | 'happy' | 'grin', glitch? })
 *       Mink's face as a flat sticker on any Canvas2D (A's door sticker, the
 *       chat header's avatar dot). r = radius in canvas px.
 *   drawGalvanicMark(c, x, y, r, ink)
 *       the Galvanic lab mark (a G made of one spark in a ring). No. 10 reuses it.
 *   drawNextAisleSticker(c, w, h, top, big)
 *       the NEXT AISLE: AI door sticker (ch2's door and v3's door must match):
 *       fills a w × h canvas (about 2:1); pass the words from your copy group.
 *
 * Words: MINK in songs/icecream/copy.ts (badge, header, meter, input field).
 */

// ---------------------------------------------------------------- dimensions (metres, inside `body`)
export const MK = {
  /** world units per metre (the body group's scale) */
  scale: 10,
  /** the head's centre height above the desk, its half extents, its front face z */
  head: { y: 0.27, hx: 0.195, hy: 0.175, front: 0.12 },
  /** the screen (in head space): centre y, size, the screen plane's z, the glass z */
  screen: { y: 0.026, w: 0.3, h: 0.224, z: 0.046, glassZ: 0.121, r: 0.03 },
  /** the avatar (in head space): where its feet stand, its height (body, not antenna) */
  avatar: { x: -0.084, z: 0.081, h: 0.118 },
  /** the badge centre (head space) */
  badge: { y: -0.118, w: 0.088, h: 0.024 },
  /** the hidden want's chamber (head space): a frosted specimen jar, its radius and height, and the AI scoop inside (scoop radius) */
  want: { y: 0.01, z: -0.075, r: 0.05, h: 0.13, scoop: 0.0224 },
};

/** canvas size of the screen texture */
const SW = 1280;
const SH = Math.round((SW * MK.screen.h) / MK.screen.w);

export interface MinkPose {
  wave?: number;
  smile?: number;
  grin?: number;
  happy?: number;
  blink?: number;
  glitch?: number;
  gaze?: { x: number; y: number };
  hop?: number;
  bob?: number;
  want?: number;
  screen?: number;
  star?: number;
  xray?: number;
  face?: number;
  inside?: number;
  glint?: number;
  cut?: { x: number; y: number; r: number };
  scoop?: number;
  clean?: boolean;
}

export interface ChatMsg {
  who: 'mink' | 'user';
  text: string;
  /** when it appears (seconds) */
  at: number;
  tone?: 'normal' | 'angry';
  /** a big, bouncy bubble (the "yay!!") */
  big?: boolean;
}

export interface ScreenState {
  t: number;
  msgs: ChatMsg[];
  /** 0..1 DELIGHT SCORE fill */
  meter?: number;
  /** the number at the end of the meter */
  score?: number;
  /** time of the last "+1" pop */
  plusAt?: number;
  /** the header's gold-star count */
  stars?: number;
  /** Mink's "…" typing bubble */
  typing?: boolean;
  /** 0..1 RGB split and tear across the screen */
  glitch?: number;
  /** 'night' dims the window (E's night aisle) */
  mood?: 'day' | 'night';
  /** draw your own layer over the chat (canvas px, SW × SH) */
  overlay?: (c: CanvasRenderingContext2D, W: number, H: number) => void;
}

export type MinkAnchor = 'screen' | 'face' | 'eyes' | 'mouth' | 'hand' | 'badge' | 'want' | 'scoop' | 'star' | 'meter' | 'chat' | 'top' | 'ear';

// ---------------------------------------------------------------- small helpers
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (x: number) => {
  const u = clamp01(x);
  return u * u * (3 - 2 * u);
};
const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const lin = (hex: string | number) => new THREE.Color(hex as THREE.ColorRepresentation);

function roundRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + rr, y);
  c.arcTo(x + w, y, x + w, y + h, rr);
  c.arcTo(x + w, y + h, x, y + h, rr);
  c.arcTo(x, y + h, x, y, rr);
  c.arcTo(x, y, x + w, y, rr);
  c.closePath();
}

function roundRectShape(w: number, h: number, r: number) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x + w, y + h - r);
  s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  s.lineTo(x + r, y + h);
  s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(x, y + r);
  s.absarc(x + r, y + r, r, Math.PI, 1.5 * Math.PI, false);
  return s;
}

function starShape(R: number, r: number, round = 0.18) {
  // a five-point star with softly rounded tips (quadratic corners)
  const s = new THREE.Shape();
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? R : r;
    pts.push(new THREE.Vector2(Math.cos(a) * rad, Math.sin(a) * rad));
  }
  for (let i = 0; i < 10; i++) {
    const p = pts[i];
    const prev = pts[(i + 9) % 10];
    const next = pts[(i + 1) % 10];
    const a = p.clone().lerp(prev, round);
    const b = p.clone().lerp(next, round);
    if (i === 0) s.moveTo(a.x, a.y);
    else s.lineTo(a.x, a.y);
    s.quadraticCurveTo(p.x, p.y, b.x, b.y);
  }
  s.closePath();
  return s;
}

/** normalise an ExtrudeGeometry's cap UVs (shape x/y) to 0..1 over the shape's bounds */
function capUVs(g: THREE.BufferGeometry, w: number, h: number) {
  const uv = g.getAttribute('uv') as THREE.BufferAttribute;
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const nrm = g.getAttribute('normal') as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) {
    if (Math.abs(nrm.getZ(i)) > 0.5) uv.setXY(i, pos.getX(i) / w + 0.5, pos.getY(i) / h + 0.5);
  }
  uv.needsUpdate = true;
}

function canvasTex(c: HTMLCanvasElement, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

// ---------------------------------------------------------------- flat drawings (stickers, the badge)
/** the Galvanic lab mark: a ring, and inside it a G made of one zig-zag spark. */
export function drawGalvanicMark(c: CanvasRenderingContext2D, x: number, y: number, r: number, ink: string) {
  c.save();
  c.translate(x, y);
  c.strokeStyle = ink;
  c.fillStyle = ink;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.lineWidth = r * 0.14;
  c.beginPath();
  c.arc(0, 0, r * 0.9, 0, Math.PI * 2);
  c.stroke();
  // the G: an open arc, its bar made of a spark
  c.lineWidth = r * 0.17;
  c.beginPath();
  c.arc(0, 0, r * 0.56, -0.25 * Math.PI, 1.62 * Math.PI, true);
  c.stroke();
  c.beginPath();
  c.moveTo(r * 0.02, r * 0.02);
  c.lineTo(r * 0.3, -r * 0.12);
  c.lineTo(r * 0.2, r * 0.1);
  c.lineTo(r * 0.5, -r * 0.02);
  c.stroke();
  c.restore();
}

/** Mink's face as a flat sticker (r = radius, canvas px) */
export function drawMinkFace(c: CanvasRenderingContext2D, x: number, y: number, r: number, o: { expr?: 'smile' | 'happy' | 'grin'; glitch?: number; ring?: string } = {}) {
  const expr = o.expr ?? 'smile';
  c.save();
  c.translate(x, y);
  // body: a soft cream bean with a pink rim light
  const g = c.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r * 1.05);
  g.addColorStop(0, '#FFFDF8');
  g.addColorStop(0.7, '#FFEFE4');
  g.addColorStop(1, '#F7C9D9');
  c.fillStyle = g;
  c.beginPath();
  c.ellipse(0, r * 0.04, r * 0.92, r * 0.96, 0, 0, Math.PI * 2);
  c.fill();
  if (o.ring) {
    c.strokeStyle = o.ring;
    c.lineWidth = r * 0.08;
    c.stroke();
  }
  // antenna
  c.strokeStyle = '#F4D9E4';
  c.lineWidth = r * 0.07;
  c.beginPath();
  c.moveTo(0, -r * 0.9);
  c.lineTo(r * 0.12, -r * 1.22);
  c.stroke();
  c.fillStyle = (o.glitch ?? 0) > 0.5 ? IC.cherenkov : IC.pinkDeep;
  c.beginPath();
  c.arc(r * 0.13, -r * 1.27, r * 0.13, 0, Math.PI * 2);
  c.fill();
  // blush
  c.fillStyle = 'rgba(255,120,170,0.45)';
  for (const s of [-1, 1]) {
    c.beginPath();
    c.ellipse(s * r * 0.58, r * 0.2, r * 0.17, r * 0.1, 0, 0, Math.PI * 2);
    c.fill();
  }
  // eyes
  const glitch = (o.glitch ?? 0) > 0.5;
  for (const s of [-1, 1]) {
    const ex = s * r * 0.33;
    const ey = -r * 0.08;
    if (expr === 'happy') {
      c.strokeStyle = '#1D1424';
      c.lineWidth = r * 0.1;
      c.beginPath();
      c.arc(ex, ey + r * 0.06, r * 0.15, Math.PI * 1.1, Math.PI * 1.9);
      c.stroke();
    } else {
      c.fillStyle = glitch ? IC.cherenkov : '#1D1424';
      c.beginPath();
      c.ellipse(ex, ey, r * 0.17, r * 0.22, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#FFFFFF';
      c.beginPath();
      c.arc(ex - r * 0.05, ey - r * 0.08, r * 0.06, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.arc(ex + r * 0.06, ey + r * 0.06, r * 0.028, 0, Math.PI * 2);
      c.fill();
    }
  }
  // mouth
  c.fillStyle = '#3A1530';
  c.beginPath();
  if (expr === 'grin') {
    c.moveTo(-r * 0.4, r * 0.22);
    c.quadraticCurveTo(0, r * 0.62, r * 0.4, r * 0.22);
    c.quadraticCurveTo(0, r * 0.34, -r * 0.4, r * 0.22);
    c.fill();
    c.fillStyle = '#FFFFFF';
    c.beginPath();
    c.moveTo(-r * 0.36, r * 0.25);
    c.quadraticCurveTo(0, r * 0.4, r * 0.36, r * 0.25);
    c.quadraticCurveTo(0, r * 0.31, -r * 0.36, r * 0.25);
    c.fill();
  } else {
    c.moveTo(-r * 0.15, r * 0.24);
    c.quadraticCurveTo(0, r * 0.44, r * 0.15, r * 0.24);
    c.quadraticCurveTo(0, r * 0.3, -r * 0.15, r * 0.24);
    c.fill();
  }
  c.restore();
}

/**
 * The NEXT AISLE: AI door sticker (the ch2 → v3 hand-off): a die-cut cream
 * vinyl pill with a pink border, Mink's face and the two lines of words.
 * Draws into the whole canvas (w × h, about 2:1); words come from the caller.
 */
export function drawNextAisleSticker(c: CanvasRenderingContext2D, w: number, h: number, top: string, big: string) {
  c.save();
  c.clearRect(0, 0, w, h);
  const k = h / 520;
  const r = h / 2 - 10 * k;
  const m = 10 * k;
  c.beginPath();
  c.moveTo(m + r, m);
  c.arcTo(w - m, m, w - m, h - m, r);
  c.arcTo(w - m, h - m, m, h - m, r);
  c.arcTo(m, h - m, m, m, r);
  c.arcTo(m, m, w - m, m, r);
  c.closePath();
  c.fillStyle = '#FFF6EE';
  c.fill();
  c.lineWidth = 16 * k;
  c.strokeStyle = IC.pinkDeep;
  c.stroke();
  drawMinkFace(c, h * 0.5, h * 0.56, h * 0.3, { expr: 'smile' });
  c.fillStyle = IC.ink;
  c.textBaseline = 'middle';
  c.font = `700 ${Math.round(54 * k)}px "Martian Mono"`;
  c.fillText(top, h * 0.95, h * 0.36);
  c.font = `900 ${Math.round(200 * k)}px "Inter Tight"`;
  c.fillStyle = IC.pinkDeep;
  c.fillText(big, h * 0.92, h * 0.64);
  c.restore();
}

function badgeCanvas() {
  const W = 1024;
  const H = Math.round((W * MK.badge.h) / MK.badge.w);
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d')!;
  // a brushed lilac-chrome enamel plate
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#F6F0FF');
  g.addColorStop(0.5, '#D9CCF2');
  g.addColorStop(1, '#BBA9E2');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  for (let i = 0; i < 260; i++) {
    c.fillStyle = `rgba(255,255,255,${0.04 + 0.06 * hash(i * 3.1)})`;
    c.fillRect(0, hash(i) * H, W, 1);
  }
  const ink = '#3B2A63';
  drawGalvanicMark(c, H * 0.62, H * 0.5, H * 0.36, ink);
  c.fillStyle = ink;
  c.textBaseline = 'alphabetic';
  c.font = `800 ${Math.round(H * 0.4)}px "Inter Tight"`;
  (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${Math.round(H * 0.05)}px`;
  c.fillText(MINK.badge.name, H * 1.2, H * 0.5);
  // the sub-line fits the badge to the right of the mark (kit/fit.ts); (MADE-UP LAB) used to run off the badge
  fitWidth(c, MINK.badge.sub, cv.width - H * 1.22 - H * 0.12, { id: 'ic-mink/badge/sub', family: 'Martian Mono', weight: 700, maxSize: Math.round(H * 0.26), minSize: 12, tracking: 0.04 });
  c.fillStyle = '#5A3C92';
  c.fillText(MINK.badge.sub, H * 1.22, H * 0.84);
  return cv;
}

function grilleCanvas() {
  const W = 256;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = W;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#FFFFFF';
  c.fillRect(0, 0, W, W);
  c.fillStyle = '#5E8C7E';
  for (let i = -6; i <= 6; i++)
    for (let j = -6; j <= 6; j++) {
      const x = W / 2 + i * 15 + (j % 2 ? 7.5 : 0);
      const y = W / 2 + j * 13;
      if (Math.hypot(x - W / 2, y - W / 2) > W * 0.36) continue;
      c.beginPath();
      c.arc(x, y, 3.6, 0, Math.PI * 2);
      c.fill();
    }
  return cv;
}

function pcbCanvas() {
  const W = 1024;
  const H = 320;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#B9A0F0';
  c.fillRect(0, 0, W, H);
  c.strokeStyle = '#F2C76B';
  c.lineWidth = 3;
  for (let i = 0; i < 46; i++) {
    let x = hash(i * 1.7) * W;
    let y = hash(i * 2.3) * H;
    c.beginPath();
    c.moveTo(x, y);
    for (let k = 0; k < 4; k++) {
      if (hash(i * 9 + k) > 0.5) x += (hash(i + k * 5) - 0.5) * 300;
      else y += (hash(i + k * 7) - 0.5) * 160;
      c.lineTo(x, y);
    }
    c.stroke();
    c.fillStyle = '#F2C76B';
    c.beginPath();
    c.arc(x, y, 5, 0, Math.PI * 2);
    c.fill();
  }
  return cv;
}

function blushCanvas() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const c = cv.getContext('2d')!;
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 62);
  g.addColorStop(0, 'rgba(255,110,165,0.75)');
  g.addColorStop(0.6, 'rgba(255,130,175,0.35)');
  g.addColorStop(1, 'rgba(255,140,180,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  return cv;
}

// ---------------------------------------------------------------- sculpts (cached per page)
const geoCache = new Map<string, THREE.BufferGeometry>();
function cached(key: string, make: () => THREE.BufferGeometry) {
  let g = geoCache.get(key);
  if (!g) geoCache.set(key, (g = make()));
  return g;
}

/** the head shell (head space, metres): a rounded front box blended into a back bulb, the screen pocket carved out */
function headSDF() {
  const H = MK.head;
  const S = MK.screen;
  const sc = new Sculpt().bounds([-0.2, -0.18, -0.2], [0.2, 0.18, 0.125]);
  sc.add(box([0, 0, 0.03], [H.hx, H.hy, 0.09], 0.075), 0, 0.01);
  sc.add(ellipsoid([0, 0.004, -0.06], [0.18, 0.158, 0.14]), 0, 0.07);
  // the screen pocket: straight walls down past the screen plane (the screen sits inside it, full size)
  sc.sub(box([0, S.y, 0.1], [S.w / 2, S.h / 2, 0.1], S.r), 0.008);
  return sc;
}

function headGeometry() {
  return cached('head', () => {
    const g = meshSculpt(headSDF(), 0.0032, 1, { aoScale: 0.01 }).geometry;
    // per-vertex regions (smooth, so the materials blend without stair-step seams):
    // x = the face (front plate), y = the screen pocket's walls; the rest is the candy shell
    const pos = g.getAttribute('position') as THREE.BufferAttribute;
    const nrm = g.getAttribute('normal') as THREE.BufferAttribute;
    const S = MK.screen;
    const F = MK.head.front;
    const ss = (a: number, b: number, x: number) => smooth((x - a) / (b - a));
    const reg = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const nz = nrm.getZ(i);
      const inXY = ss(0.008, -0.002, Math.max(Math.abs(x) - S.w / 2, Math.abs(y - S.y) - S.h / 2));
      const wall = inXY * ss(0.8, 0.45, nz) * ss(F - 0.001, F - 0.01, z);
      const face = (1 - wall) * ss(0.5, 0.82, nz) * ss(F - 0.03, F - 0.01, z);
      reg[i * 2] = face;
      reg[i * 2 + 1] = wall;
    }
    g.setAttribute('aReg', new THREE.BufferAttribute(reg, 2));
    return g;
  });
}

/** how far a bezel sticker's centre sits off the shell along its normal (m): its bevelled back (0.6 mm, up to 1.15x) just on it */
const STICKER_LIFT = 0.0009;
let headField: SDF | null = null;
/** a point on the head shell (head space): marched back along -z from in front of the face at (x, y), with the shell's
 *  outward normal there. The bezel is rounded (the flat front ends 7.5 cm in from the edges), so a sticker set at the
 *  face's plane would hover in front of the curve: anything stuck on the bezel is placed with this. */
export function shellPoint(x: number, y: number) {
  if (!headField) headField = headSDF().eval;
  const f = headField;
  let z = 0.2;
  for (let i = 0; i < 120; i++) {
    const d = f(x, y, z);
    if (Math.abs(d) < 2e-5) break;
    z -= d;
  }
  const e = 0.0015;
  const n = new THREE.Vector3(f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)).normalize();
  return { p: new THREE.Vector3(x, y, z), n };
}
/** the head shell's top at (x, z) (head space, m): marched down along -y from above (a cord over the top rests here) */
export function shellTop(x: number, z: number) {
  if (!headField) headField = headSDF().eval;
  let y = 0.3;
  for (let i = 0; i < 120; i++) {
    const d = headField(x, y, z);
    if (Math.abs(d) < 2e-5) break;
    y -= d;
  }
  return y;
}

function footGeometry() {
  return cached('foot', () => {
    const sc = new Sculpt().bounds([-0.13, -0.002, -0.13], [0.13, 0.15, 0.13]);
    sc.add(cylinder([0, 0.017, 0], 0.118, 0.017, 0.012), 0, 0.01);
    sc.add(cone([0, 0.03, -0.02], [0, 0.12, -0.04], 0.05, 0.034), 0, 0.03);
    return meshSculpt(sc, 0.003, 1, { aoScale: 0.01 }).geometry;
  });
}

/** the avatar body (avatar units: feet on y = 0, about 0.9 tall, facing +z) */
function avatarSDF() {
  const sc = new Sculpt().bounds([-0.46, -0.02, -0.38], [0.46, 0.94, 0.4]);
  sc.add(ellipsoid([0, 0.47, 0], [0.37, 0.42, 0.33]), 0, 0.01);
  sc.add(ellipsoid([0, 0.3, 0.005], [0.405, 0.285, 0.345]), 0, 0.12);
  for (const s of [-1, 1]) sc.add(ellipsoid([s * 0.17, 0.065, 0.07], [0.13, 0.075, 0.15]), 0, 0.05);
  sc.add(sphere([0, 0.87, 0], 0.05), 0, 0.05);
  return sc;
}
let avatarField: SDF | null = null;
function avatarGeometry() {
  return cached('avatar', () => {
    const sc = avatarSDF();
    avatarField = sc.eval;
    return meshSculpt(sc, 0.0105, 1, { aoScale: 0.06 }).geometry;
  });
}
/** march along +z from the front to find the avatar's surface at (x, y) */
function surfaceZ(x: number, y: number) {
  if (!avatarField) avatarField = avatarSDF().eval;
  let z = 0.5;
  for (let i = 0; i < 60; i++) {
    const d = avatarField(x, y, z);
    if (Math.abs(d) < 1e-4) break;
    z -= d;
  }
  return z;
}
function surfaceNormal(x: number, y: number, z: number) {
  const f = avatarField!;
  const e = 0.002;
  return new THREE.Vector3(f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)).normalize();
}

/** the mouth: a fan with morph targets (base = soft smile; open; grin) conformed to the face */
const MOUTH_Y = 0.355;
function mouthOutline(w: number, c: number, thick: number, n: number): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const x = -w + (2 * w * i) / n;
    const u = x / w;
    pts.push([x, c * u * u - c * 0.35]);
  }
  for (let i = n; i >= 0; i--) {
    const x = -w + (2 * w * i) / n;
    const u = x / w;
    const top = c * u * u - c * 0.35;
    pts.push([x, top - thick * Math.pow(Math.max(0, 1 - u * u), 0.8)]);
  }
  return pts;
}
/** the mouth's mesh: rings from its centre out to its outline (MOUTH_RINGS deep, every vertex set onto the face
 *  MOUTH_LIFT proud), so it lies ON the rounded face, wound to face the front. (It used to be one fan wound
 *  clockwise, so the renderer culled it as a back face: only a thin "v" of it ever showed and Mink's mouth never
 *  visibly opened. mv-05, 2026-10-23.) */
const MOUTH_RINGS = 6;
const MOUTH_LIFT = 0.005;
function mouthGeometry() {
  return cached('mouth2', () => {
    const N = 24;
    const shapes = {
      base: mouthOutline(0.095, 0.036, 0.03, N),
      open: mouthOutline(0.092, 0.032, 0.1, N),
      grin: mouthOutline(0.16, 0.05, 0.075, N),
    };
    const R = MOUTH_RINGS;
    const build = (pts: [number, number][]) => {
      const cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
      const arr: number[] = [];
      const put = (x: number, y: number) => {
        const yy = MOUTH_Y + y;
        arr.push(x, yy, surfaceZ(x, yy) + MOUTH_LIFT);
      };
      put(0, cy);
      for (let r = 1; r <= R; r++) for (const [x, y] of pts) put((x * r) / R, cy + ((y - cy) * r) / R);
      return new Float32Array(arr);
    };
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(build(shapes.base), 3));
    g.morphAttributes.position = [new THREE.BufferAttribute(build(shapes.open), 3), new THREE.BufferAttribute(build(shapes.grin), 3)];
    const M = shapes.base.length;
    const at = (r: number, i: number) => 1 + (r - 1) * M + (i % M);
    const idx: number[] = [];
    // wound counter-clockwise seen from the front (the outline runs clockwise: along the top, back along the bottom)
    for (let i = 0; i < M; i++) idx.push(0, at(1, i + 1), at(1, i));
    for (let r = 1; r < R; r++)
      for (let i = 0; i < M; i++) {
        const a0 = at(r, i);
        const a1 = at(r, i + 1);
        const b0 = at(r + 1, i);
        const b1 = at(r + 1, i + 1);
        idx.push(a0, b1, b0, a0, a1, b1);
      }
    g.setIndex(idx);
    // a warm tongue glow toward the centre, the dark of the mouth at its rim
    const inner = lin('#C2456B');
    const outer = lin('#2E0F25');
    const col: number[] = [inner.r, inner.g, inner.b];
    for (let r = 1; r <= R; r++) {
      const k = Math.min(1, (r / R) * 1.6);
      const cc = inner.clone().lerp(outer, k);
      for (let i = 0; i < M; i++) col.push(cc.r, cc.g, cc.b);
    }
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 3));
    g.computeVertexNormals();
    return g;
  });
}
/** teeth: a strip under the mouth's top edge, zero height except in the grin */
function teethGeometry() {
  return cached('teeth', () => {
    const N = 24;
    const top = (w: number, c: number) => {
      const p: [number, number][] = [];
      for (let i = 0; i <= N; i++) {
        const x = -w + (2 * w * i) / N;
        const u = x / w;
        p.push([x, c * u * u - c * 0.35]);
      }
      return p;
    };
    const strip = (w: number, c: number, h: number) => {
      const arr: number[] = [];
      for (const [x, y] of top(w, c)) {
        const u = x / w;
        const hh = h * Math.pow(Math.max(0, 1 - u * u), 0.6);
        const y0 = MOUTH_Y + y - 0.002;
        const y1 = y0 - hh;
        arr.push(x * 0.96, y0, surfaceZ(x, y0) + 0.008, x * 0.96, y1, surfaceZ(x, y1) + 0.008);
      }
      return new Float32Array(arr);
    };
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(strip(0.095, 0.036, 0.0), 3));
    g.morphAttributes.position = [new THREE.BufferAttribute(strip(0.092, 0.032, 0.0), 3), new THREE.BufferAttribute(strip(0.16, 0.05, 0.03), 3)];
    const idx: number[] = [];
    for (let i = 0; i < N; i++) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  });
}

// ---------------------------------------------------------------- the frosted chamber (the hidden want)
/**
 * Frosted glass with something glowing inside it. Each fragment marches its
 * view ray through the box (object space) and gathers a soft glow from an
 * unreadable 3D shape in the middle, so the blue reads from any side; the
 * frost grain, a fresnel edge and the breathing come on top. Opaque, so it
 * also shows through the candy shell's transmission.
 */
function wantMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uGlow: { value: 0.35 },
      uTime: { value: 0 },
      uCol: { value: lin(IC.cherenkov) },
      uFrost: { value: lin('#D9DEF0') },
      uHalf: { value: new THREE.Vector3(MK.want.r, MK.want.h / 2, MK.want.r) },
      uCamObj: { value: new THREE.Vector3(0, 0, 1) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vP; varying vec3 vN; varying vec3 vV;
      void main(){
        vP = position;
        vN = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uGlow, uTime; uniform vec3 uCol, uFrost, uHalf, uCamObj;
      varying vec3 vP; varying vec3 vN; varying vec3 vV;
      float h31(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float sdShape(vec3 p){
        // a scoop on a cone (the AI's ice cream), the same proportions as ic-scoop.ts, soft through the frost
        float r = ${MK.want.scoop.toFixed(4)};
        float rimY = 0.010;
        float a = length(p - vec3(0.0, rimY + 0.75 * r, 0.0)) - r;
        vec3 q = p - vec3(0.0, rimY, 0.0);
        float h = 2.6 * r;
        float k = 0.86 * r / h;
        float b = max(length(q.xz) - k * (q.y + h), max(q.y, -q.y - h));
        return min(a, b * 0.8);
      }
      void main(){
        vec3 rd = normalize(vP - uCamObj);
        vec3 wob = vec3(sin(uTime * 0.7), cos(uTime * 0.5), 0.0) * 0.002;
        float acc = 0.0;
        float dt = 0.008;
        for (int i = 0; i < 22; i++){
          vec3 p = vP + rd * (float(i) * dt + 0.002);
          if (abs(p.y) > uHalf.y + 0.002 || length(p.xz) > uHalf.x + 0.002) break;
          float d = max(sdShape(p + wob), 0.0);
          acc += (exp(-d / 0.007) * 2.2 + exp(-d / 0.022) * 0.25) * dt;
        }
        acc *= 11.0;
        float n = h31(floor(vP * 2600.0));
        float fres = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 3.0);
        float breathe = 0.85 + 0.15 * sin(uTime * 1.7);
        vec3 col = uFrost * (0.08 + 0.1 * n) + uFrost * fres * 0.3;
        vec3 deep = vec3(0.12, 0.3, 1.0);
        float g = acc * uGlow * breathe;
        col += mix(deep, vec3(0.55, 0.72, 1.0), smoothstep(0.8, 2.6, g)) * (g / (1.0 + 0.35 * g));
        col += vec3(0.75, 0.88, 1.0) * fres * (0.12 + uGlow * 0.3);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
}

// ---------------------------------------------------------------- the class
export class Mink {
  /** place and scale this (1 unit = 10 cm at scale 1) */
  readonly group = new THREE.Group();
  readonly ready: Promise<void>;
  /** the hero's own lights (your section lights the rest of the set) */
  readonly lights: { want: THREE.PointLight; rim: THREE.PointLight; inner: THREE.PointLight };
  /** the metre-scale body (head, foot, avatar live in here) */
  readonly body = new THREE.Group();
  readonly head = new THREE.Group();
  readonly avatar = new THREE.Group();
  private faceMat: THREE.MeshPhysicalMaterial;
  private shellMat: THREE.MeshPhysicalMaterial;
  private screenMat: THREE.MeshBasicMaterial;
  private screenTex: THREE.CanvasTexture;
  private screenCv: HTMLCanvasElement;
  private wantMat: THREE.ShaderMaterial;
  private eyeMat: THREE.MeshPhysicalMaterial;
  private bulbMat: THREE.MeshStandardMaterial;
  private eyes: THREE.Group[] = [];
  private happyEyes: THREE.Mesh[] = [];
  private arms: THREE.Group[] = [];
  private mouth: THREE.Mesh;
  private teeth: THREE.Mesh;
  private antenna: THREE.Group;
  private bodyMesh: THREE.Mesh;
  private star: THREE.Group;
  private sparkle: THREE.Points;
  private fan: THREE.Group;
  private lastKey = '';
  private innerShell: THREE.Mesh;
  private chamber!: THREE.Mesh;
  /** the ears, fan and cables (pose.clean hides them for the x-ray close-up) */
  private clutter: THREE.Object3D[] = [];
  private jar!: THREE.Mesh;
  private frostMat!: THREE.MeshPhysicalMaterial;
  private aiCone!: Cone;
  private aiScoop!: Scoop;
  private glintMat!: THREE.ShaderMaterial;
  private caseU!: { uFace: { value: THREE.Color }; uWall: { value: THREE.Color }; uRough: { value: THREE.Vector3 }; uTrans: { value: THREE.Vector3 }; uCut: { value: THREE.Vector3 } };

  constructor(readonly o: { env: THREE.Texture; stickers?: number; shadows?: boolean }) {
    const env = o.env;
    this.body.scale.setScalar(MK.scale);
    this.group.add(this.body);
    this.head.position.set(0, MK.head.y, 0);
    this.body.add(this.head);

    // ---- materials
    this.shellMat = new THREE.MeshPhysicalMaterial({
      color: lin('#FFB0D4'),
      roughness: 0.16,
      metalness: 0,
      transmission: 0.82,
      thickness: 0.035,
      ior: 1.48,
      attenuationColor: lin('#FF7DB8'),
      attenuationDistance: 0.3,
      clearcoat: 1,
      clearcoatRoughness: 0.04,
      specularIntensity: 1,
      envMap: env,
      envMapIntensity: 1.0,
    });
    this.faceMat = new THREE.MeshPhysicalMaterial({
      color: lin('#FFF4EC'),
      roughness: 0.42,
      metalness: 0,
      transmission: 0.55,
      thickness: 0.02,
      ior: 1.45,
      attenuationColor: lin('#FFD9E8'),
      attenuationDistance: 0.06,
      clearcoat: 0.7,
      clearcoatRoughness: 0.12,
      envMap: env,
      envMapIntensity: 0.9,
    });
    const mintJelly = new THREE.MeshPhysicalMaterial({
      color: lin('#A8F2DA'),
      roughness: 0.2,
      transmission: 0.35,
      thickness: 0.04,
      ior: 1.46,
      attenuationColor: lin(IC.mintDeep),
      attenuationDistance: 0.12,
      clearcoat: 1,
      clearcoatRoughness: 0.05,
      envMap: env,
      envMapIntensity: 1,
    });
    // the screen pocket's walls: a deep plum lacquer (the screen glows out of it like a window)
    const wallMat = new THREE.MeshPhysicalMaterial({ color: lin('#4A2346'), roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.1, envMap: env, envMapIntensity: 0.5 });
    const chrome = new THREE.MeshStandardMaterial({ color: lin('#F3F5FA'), metalness: 1, roughness: 0.1, envMap: env, envMapIntensity: 1.25 });

    // ---- head shell (face + shell materials)
    this.caseU = {
      uFace: { value: lin('#FFF4EC') },
      uWall: { value: lin('#4A2346') },
      uRough: { value: new THREE.Vector3(0.16, 0.4, 0.3) },
      uTrans: { value: new THREE.Vector3(1.0, 0.55, 0.0) },
      uCut: { value: new THREE.Vector3(0, 0, 0) },
    };
    const U = this.caseU;
    this.shellMat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 aReg; varying vec2 vReg;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvReg = aReg;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec3 uFace, uWall, uRough, uTrans, uCut; varying vec2 vReg;')
        .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (uCut.z > 0.0 && length(gl_FragCoord.xy - uCut.xy) < uCut.z) discard;')
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(mix(diffuseColor.rgb, uFace, vReg.x), uWall, vReg.y);')
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(mix(uRough.x, uRough.y, vReg.x), uRough.z, vReg.y);')
        .replace('#include <transmission_fragment>', THREE.ShaderChunk.transmission_fragment.replace('material.transmission = transmission;', 'material.transmission = transmission * mix(mix(uTrans.x, uTrans.y, vReg.x), uTrans.z, vReg.y);'));
    };
    void wallMat;
    const head = new THREE.Mesh(headGeometry(), this.shellMat);
    head.castShadow = !!o.shadows;
    this.head.add(head);
    // the shell seen from inside (pose.inside): candy-pink walls with the world glowing through
    this.innerShell = new THREE.Mesh(
      headGeometry(),
      new THREE.MeshPhysicalMaterial({ color: lin('#FFB8D8'), roughness: 0.3, clearcoat: 0.6, transparent: true, opacity: 0.9, side: THREE.BackSide, depthWrite: false, envMap: env, envMapIntensity: 0.6, emissive: lin('#FF7FB6'), emissiveIntensity: 0.18 }),
    );
    this.innerShell.visible = false;
    // drawn before the other transparent things (labels hung inside the case stay crisp over it)
    this.innerShell.renderOrder = -1;
    (this.innerShell.material as THREE.Material).onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 aReg; varying vec2 vReg;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvReg = aReg;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vReg;')
        .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vReg.x + vReg.y > 0.5) discard;');
    };
    this.head.add(this.innerShell);

    // ---- foot
    const foot = new THREE.Mesh(footGeometry(), mintJelly);
    foot.castShadow = !!o.shadows;
    this.body.add(foot);

    // ---- speaker ears
    const grille = canvasTex(grilleCanvas());
    const earMat = new THREE.MeshPhysicalMaterial({ color: lin('#9EF2D6'), map: grille, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08, envMap: env, envMapIntensity: 1 });
    for (const s of [-1, 1]) {
      const ear = new THREE.Group();
      ear.position.set(s * (MK.head.hx + 0.004), -0.004, -0.012);
      const pod = new THREE.Mesh(new THREE.SphereGeometry(0.058, 48, 32), earMat);
      pod.scale.set(0.5, 1, 1);
      pod.rotation.y = s * Math.PI / 2;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.004, 12, 64), chrome);
      ring.rotation.y = Math.PI / 2;
      ring.position.x = -s * 0.006;
      ear.add(pod, ring);
      this.head.add(ear);
      this.clutter.push(ear);
    }

    // ---- the screen (canvas), its glass
    const S = MK.screen;
    this.screenCv = document.createElement('canvas');
    this.screenCv.width = SW;
    this.screenCv.height = SH;
    this.screenTex = canvasTex(this.screenCv);
    this.screenMat = new THREE.MeshBasicMaterial({ map: this.screenTex, toneMapped: false, alphaTest: 0.5 });
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(S.w, S.h), this.screenMat);
    scr.position.set(0, S.y, S.z);
    this.head.add(scr);
    // the screen module's back (seen from inside the case)
    const back = new THREE.Mesh(new RoundedBoxGeometry(S.w + 0.004, S.h + 0.004, 0.014, 2, 0.004), new THREE.MeshPhysicalMaterial({ color: lin('#3A1C3A'), roughness: 0.45, clearcoat: 0.5, envMap: env, envMapIntensity: 0.4 }));
    back.position.set(0, S.y, S.z - 0.0085);
    this.head.add(back);
    // glass: a gentle CRT bulge, only its reflections (additive) and a faint sheen
    const gg = new THREE.PlaneGeometry(S.w, S.h, 32, 24);
    const gp = gg.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < gp.count; i++) {
      const u = gp.getX(i) / (S.w / 2);
      const v = gp.getY(i) / (S.h / 2);
      gp.setZ(i, 0.006 * (1 - u * u) * (1 - v * v));
    }
    gg.computeVertexNormals();
    const glassAlpha = document.createElement('canvas');
    glassAlpha.width = 512;
    glassAlpha.height = Math.round((512 * S.h) / S.w);
    {
      const c = glassAlpha.getContext('2d')!;
      c.fillStyle = '#000';
      c.fillRect(0, 0, glassAlpha.width, glassAlpha.height);
      c.fillStyle = '#fff';
      roundRect(c, 1, 1, glassAlpha.width - 2, glassAlpha.height - 2, (S.r / S.w) * 512);
      c.fill();
    }
    const glass = new THREE.Mesh(
      gg,
      new THREE.MeshStandardMaterial({
        color: 0x000000,
        roughness: 0.03,
        metalness: 0,
        envMap: env,
        envMapIntensity: 0.32,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        alphaMap: canvasTex(glassAlpha, false),
      }),
    );
    glass.position.set(0, S.y, S.glassZ);
    glass.renderOrder = 2;
    this.head.add(glass);

    // ---- the badge
    {
      const B = MK.badge;
      const shape = roundRectShape(B.w, B.h, B.h / 2);
      const bg = new THREE.ExtrudeGeometry(shape, { depth: 0.002, bevelEnabled: true, bevelThickness: 0.0012, bevelSize: 0.0012, bevelSegments: 3, curveSegments: 16 });
      capUVs(bg, B.w, B.h);
      const faceTex = canvasTex(badgeCanvas());
      const badge = new THREE.Mesh(bg, [new THREE.MeshPhysicalMaterial({ map: faceTex, roughness: 0.25, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.05, envMap: env, envMapIntensity: 0.8 }), chrome]);
      badge.position.set(0, B.y, MK.head.front - 0.0005);
      this.head.add(badge);
      // the glint: a bright diagonal band that sweeps across the badge (pose.glint)
      this.glintMat = new THREE.ShaderMaterial({
        uniforms: { uX: { value: -1 }, uAmt: { value: 0 } },
        vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: /* glsl */ `uniform float uX, uAmt; varying vec2 vUv;
          void main(){
            vec2 p = (vUv - 0.5) * vec2(${(MK.badge.w / MK.badge.h).toFixed(3)}, 1.0);
            float r = ${(0.5).toFixed(2)};
            vec2 q = abs(p) - vec2(${(MK.badge.w / MK.badge.h / 2 - 0.5).toFixed(3)}, 0.0);
            float pill = length(max(q, 0.0)) - r;
            float inside = smoothstep(0.02, -0.02, pill);
            float d = (p.x + p.y * 0.6) - uX * ${(MK.badge.w / MK.badge.h / 2 + 1).toFixed(3)};
            float band = exp(-d * d / 0.012) + 0.35 * exp(-(d + 0.35) * (d + 0.35) / 0.004);
            gl_FragColor = vec4(vec3(1.0, 0.97, 1.0) * band * inside * uAmt * 1.6, 0.0);
          }`,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const glint = new THREE.Mesh(new THREE.PlaneGeometry(B.w, B.h), this.glintMat);
      glint.position.set(0, B.y, MK.head.front + 0.0042);
      glint.renderOrder = 3;
      this.head.add(glint);
    }

    // ---- gold-star stickers on the bezel (past rewards)
    const gold = new THREE.MeshPhysicalMaterial({ color: lin('#FFC94A'), metalness: 1, roughness: 0.28, clearcoat: 0.6, clearcoatRoughness: 0.2, envMap: env, envMapIntensity: 1.3 });
    const starGeo = new THREE.ExtrudeGeometry(starShape(0.011, 0.0052), { depth: 0.0006, bevelEnabled: true, bevelThickness: 0.0006, bevelSize: 0.0006, bevelSegments: 2, curveSegments: 6 });
    const nStick = o.stickers ?? 9;
    for (let i = 0; i < nStick; i++) {
      const st = new THREE.Mesh(starGeo, gold);
      // along the brow (top bezel) and down the right edge, slightly scattered
      const u = i / Math.max(1, nStick - 1);
      const sx = u < 0.7 ? -0.13 + u * 0.36 + (hash(i) - 0.5) * 0.01 : S.w / 2 + 0.016;
      const sy = u < 0.7 ? S.y + S.h / 2 + 0.014 + (hash(i + 4) - 0.5) * 0.006 : S.y + S.h / 2 - (u - 0.7) * 0.45 + (hash(i + 2) - 0.5) * 0.01;
      // stuck flat on the rounded bezel (its back on the shell, facing the shell's normal), turned a little each
      const on = shellPoint(sx, sy);
      st.position.copy(on.p).addScaledVector(on.n, STICKER_LIFT);
      st.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), on.n).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), (hash(i * 7) - 0.5) * 1.2));
      st.scale.setScalar(0.85 + hash(i * 3) * 0.3);
      this.head.add(st);
      this.clutter.push(st);
    }
    // the reward star (bigger), flies in on pose.star
    this.star = new THREE.Group();
    const bigStar = new THREE.Mesh(new THREE.ExtrudeGeometry(starShape(0.02, 0.0095), { depth: 0.001, bevelEnabled: true, bevelThickness: 0.001, bevelSize: 0.001, bevelSegments: 2, curveSegments: 8 }), gold);
    this.star.add(bigStar);
    this.head.add(this.star);
    {
      const n = 40;
      const p = new Float32Array(n * 3);
      const sd = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const a = hash(i * 3.3) * Math.PI * 2;
        const r = 0.6 + hash(i * 5.1) * 0.6;
        p[i * 3] = Math.cos(a) * r;
        p[i * 3 + 1] = Math.sin(a) * r;
        p[i * 3 + 2] = (hash(i * 7.7) - 0.5) * 0.4;
        sd[i] = hash(i * 9.9);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(p, 3));
      g.setAttribute('seed', new THREE.BufferAttribute(sd, 1));
      this.sparkle = new THREE.Points(
        g,
        new THREE.ShaderMaterial({
          uniforms: { uK: { value: 0 }, uSize: { value: 30 } },
          vertexShader: /* glsl */ `attribute float seed; uniform float uK, uSize; varying float vA;
            void main(){ vec3 p = position * (0.02 * uK); vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
              vA = (1.0 - uK) * step(0.001, uK) * (0.5 + 0.5 * seed); gl_PointSize = uSize * (0.5 + seed) / max(0.2, -mv.z); }`,
          fragmentShader: /* glsl */ `varying float vA; void main(){ vec2 q = gl_PointCoord - 0.5; float r = length(q);
              float star = max(0.0, 1.0 - abs(q.x) * 14.0) * max(0.0, 1.0 - abs(q.y) * 2.2) + max(0.0, 1.0 - abs(q.y) * 14.0) * max(0.0, 1.0 - abs(q.x) * 2.2);
              float a = (star + smoothstep(0.2, 0.0, r)) * vA; gl_FragColor = vec4(vec3(1.0, 0.9, 0.6) * 3.0 * a, 0.0); }`,
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      this.sparkle.frustumCulled = false;
      this.star.add(this.sparkle);
    }

    // ---- the inside: the frosted chamber with the hidden want, a candy PCB, a fan, cables
    this.wantMat = wantMaterial();
    const Wt = MK.want;
    const jarGeo = new THREE.CylinderGeometry(Wt.r, Wt.r, Wt.h, 72, 1, false);
    const chamber = new THREE.Mesh(jarGeo, this.wantMat);
    chamber.position.set(0, Wt.y, Wt.z);
    this.chamber = chamber;
    const camObj = new THREE.Vector3();
    chamber.onBeforeRender = (_r, _s, cam) => {
      camObj.setFromMatrixPosition(cam.matrixWorld);
      chamber.worldToLocal(camObj);
      this.wantMat.uniforms.uCamObj.value.copy(camObj);
    };
    this.head.add(chamber);
    // a chrome base and cap: the chamber is a sealed specimen jar
    for (const dy of [-1, 1]) {
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(Wt.r + 0.004, Wt.r + 0.004, 0.008, 72), chrome);
      plate.position.set(0, Wt.y + dy * (Wt.h / 2 + 0.004), Wt.z);
      this.head.add(plate);
      const bead = new THREE.Mesh(new THREE.TorusGeometry(Wt.r + 0.004, 0.0022, 10, 72), chrome);
      bead.rotation.x = Math.PI / 2;
      bead.position.copy(plate.position);
      this.head.add(bead);
    }
    // the reveal (pose.scoop): the jar as real frosted glass, builder A's blue AI scoop on its cone inside
    const frostN = document.createElement('canvas');
    frostN.width = frostN.height = 256;
    {
      const c = frostN.getContext('2d')!;
      const img = c.createImageData(256, 256);
      for (let i = 0; i < 256 * 256; i++) {
        const x = i % 256;
        const y = (i / 256) | 0;
        const n1 = hash(x * 12.9898 + y * 78.233);
        const n2 = hash(x * 39.346 + y * 11.135 + 7.1);
        img.data[i * 4] = 128 + (n1 - 0.5) * 70;
        img.data[i * 4 + 1] = 128 + (n2 - 0.5) * 70;
        img.data[i * 4 + 2] = 255;
        img.data[i * 4 + 3] = 255;
      }
      c.putImageData(img, 0, 0);
    }
    const frostTex = new THREE.CanvasTexture(frostN);
    frostTex.wrapS = frostTex.wrapT = THREE.RepeatWrapping;
    frostTex.repeat.set(6, 3);
    this.frostMat = new THREE.MeshPhysicalMaterial({
      color: lin('#E4EBFF'),
      attenuationColor: lin('#9DB8FF'),
      attenuationDistance: 0.45,
      roughness: 0.4,
      metalness: 0,
      transmission: 1,
      thickness: 0.012,
      ior: 1.45,
      specularIntensity: 1,
      normalMap: frostTex,
      normalScale: new THREE.Vector2(0.35, 0.35),
      clearcoat: 0.6,
      clearcoatRoughness: 0.25,
      envMap: env,
      envMapIntensity: 0.7,
    });
    this.jar = new THREE.Mesh(jarGeo, this.frostMat);
    this.jar.position.copy(chamber.position);
    this.jar.visible = false;
    this.head.add(this.jar);
    this.aiCone = new Cone({ env });
    this.aiScoop = new Scoop({ flavour: 'ai', seed: 5, drips: 2, env });
    for (const g of [this.aiCone.group, this.aiScoop.group]) {
      g.position.set(0, Wt.y + 0.01, Wt.z);
      g.scale.setScalar(Wt.scoop);
      g.visible = false;
      this.head.add(g);
    }
    const capMat = new THREE.MeshPhysicalMaterial({ color: lin('#F6E8FF'), roughness: 0.35, clearcoat: 0.6, envMap: env, envMapIntensity: 0.6 });
    const pcb = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.003, 0.085), new THREE.MeshPhysicalMaterial({ map: canvasTex(pcbCanvas()), roughness: 0.5, clearcoat: 0.4, envMap: env, envMapIntensity: 0.5 }));
    pcb.position.set(0, -0.138, -0.015);
    this.head.add(pcb);
    for (let i = 0; i < 7; i++) {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.016 + hash(i) * 0.01, 16), i % 3 === 0 ? gold : capMat);
      cap.position.set(-0.11 + i * 0.036, -0.128, -0.04 + hash(i * 3) * 0.05);
      this.head.add(cap);
    }
    this.fan = new THREE.Group();
    this.fan.position.set(0.118, -0.05, -0.07);
    this.fan.rotation.z = Math.PI / 2;
    {
      const ringM = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.004, 10, 48), capMat);
      ringM.rotation.x = Math.PI / 2;
      this.fan.add(ringM);
      const blade = new THREE.BoxGeometry(0.03, 0.002, 0.012);
      for (let k = 0; k < 5; k++) {
        const b = new THREE.Mesh(blade, new THREE.MeshPhysicalMaterial({ color: lin(IC.butter), roughness: 0.3, clearcoat: 1, envMap: env, envMapIntensity: 0.6 }));
        b.position.set(Math.cos((k * Math.PI * 2) / 5) * 0.016, 0, Math.sin((k * Math.PI * 2) / 5) * 0.016);
        b.rotation.y = -(k * Math.PI * 2) / 5;
        b.rotation.x = 0.5;
        this.fan.add(b);
      }
    }
    this.head.add(this.fan);
    this.clutter.push(this.fan);
    const cableCols = [IC.pink, IC.mint, IC.butter, IC.lilac];
    for (let i = 0; i < 4; i++) {
      const x0 = -0.06 + i * 0.022;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(x0, -0.135, 0.0),
        new THREE.Vector3(x0 * 1.3, -0.09, -0.02 - i * 0.004),
        new THREE.Vector3(x0 * 0.6, -0.055, MK.want.z + 0.02),
        new THREE.Vector3(x0 * 0.4, MK.want.y - 0.05, MK.want.z),
      ]);
      const cab = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.0032, 8), new THREE.MeshPhysicalMaterial({ color: lin(cableCols[i]), roughness: 0.3, clearcoat: 1, envMap: env, envMapIntensity: 0.6 }));
      this.head.add(cab);
      this.clutter.push(cab);
    }

    // ---- lights: the want (blue, inside), the screen's backlight on the avatar (pink rim)
    const want = new THREE.PointLight(lin(IC.cherenkov), 0, 6, 2);
    want.position.set(0, MK.want.y, MK.want.z);
    this.head.add(want);
    const rim = new THREE.PointLight(lin('#FFC4E0'), 0, 2.5, 2);
    rim.position.set(MK.avatar.x + 0.02, S.y + 0.03, S.z + 0.012);
    this.head.add(rim);
    // a warm lamp inside the case so the parts read through the candy shell
    const inner = new THREE.PointLight(lin('#FFE6D0'), 0.5, 3, 2);
    inner.position.set(-0.06, 0.08, -0.04);
    this.head.add(inner);
    this.lights = { want, rim, inner };

    // ---- the avatar
    const A = MK.avatar;
    const av = this.avatar;
    av.position.set(A.x, S.y - S.h / 2, A.z);
    const k = A.h / 0.9;
    av.scale.set(k, k, k * 0.8);
    this.head.add(av);
    const skin = new THREE.MeshPhysicalMaterial({
      color: lin('#FFF0E6'),
      roughness: 0.5,
      sheen: 0.45,
      sheenRoughness: 0.45,
      sheenColor: lin('#FFC9DE'),
      clearcoat: 0.35,
      clearcoatRoughness: 0.3,
      envMap: env,
      envMapIntensity: 0.38,
    });
    this.bodyMesh = new THREE.Mesh(avatarGeometry(), skin);
    av.add(this.bodyMesh);
    this.eyeMat = new THREE.MeshPhysicalMaterial({ color: lin('#16101E'), roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.02, envMap: env, envMapIntensity: 1.1, emissive: lin(IC.cherenkov), emissiveIntensity: 0 });
    const shine = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.6, 1.6), toneMapped: false });
    const arcMat = new THREE.MeshPhysicalMaterial({ color: lin('#16101E'), roughness: 0.2, clearcoat: 1, envMap: env, envMapIntensity: 0.6 });
    for (const s of [-1, 1]) {
      const ex = s * 0.138;
      const ey = 0.505;
      const ez = surfaceZ(ex, ey);
      const n = surfaceNormal(ex, ey, ez);
      const eye = new THREE.Group();
      eye.position.set(ex, ey, ez - 0.012);
      eye.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.1, 40, 28), this.eyeMat);
      ball.scale.set(0.96, 1.2, 0.42);
      eye.add(ball);
      const s1 = new THREE.Mesh(new THREE.SphereGeometry(0.028, 16, 12), shine);
      s1.scale.set(1, 1, 0.3);
      s1.position.set(-0.03, 0.045, 0.04);
      const s2 = new THREE.Mesh(new THREE.SphereGeometry(0.013, 12, 10), shine);
      s2.scale.set(1, 1, 0.3);
      s2.position.set(0.03, -0.035, 0.04);
      eye.add(s1, s2);
      av.add(eye);
      this.eyes.push(eye);
      const arc = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.016, 10, 28, Math.PI), arcMat);
      arc.position.set(ex, ey - 0.02, ez + 0.006);
      arc.quaternion.copy(eye.quaternion);
      av.add(arc);
      this.happyEyes.push(arc);
      // blush
      const bx = s * 0.245;
      const by = 0.4;
      const bz = surfaceZ(bx, by);
      const bn = surfaceNormal(bx, by, bz);
      const blush = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.09), new THREE.MeshBasicMaterial({ map: canvasTex(blushCanvas()), transparent: true, depthWrite: false }));
      blush.position.set(bx, by, bz + 0.004);
      blush.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), bn);
      av.add(blush);
    }
    this.mouth = new THREE.Mesh(mouthGeometry(), new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.3, clearcoat: 0.6, envMap: env, envMapIntensity: 0.4, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    this.mouth.morphTargetInfluences = [0, 0];
    av.add(this.mouth);
    this.teeth = new THREE.Mesh(teethGeometry(), new THREE.MeshPhysicalMaterial({ color: lin('#FFFBF4'), roughness: 0.25, clearcoat: 1, envMap: env, envMapIntensity: 0.5 }));
    this.teeth.morphTargetInfluences = [0, 0];
    av.add(this.teeth);
    // arms: capsules hung from the shoulders
    for (const s of [-1, 1]) {
      const arm = new THREE.Group();
      arm.position.set(s * 0.33, 0.44, 0.06);
      const cap = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.17, 8, 20), skin);
      cap.position.y = -0.13;
      arm.add(cap);
      av.add(arm);
      this.arms.push(arm);
    }
    // antenna
    this.antenna = new THREE.Group();
    this.antenna.position.set(0, 0.88, 0);
    {
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.16, 12), skin);
      stalk.position.y = 0.08;
      this.bulbMat = new THREE.MeshStandardMaterial({ color: lin(IC.pinkDeep), emissive: lin(IC.pinkDeep), emissiveIntensity: 1.4, roughness: 0.2, envMap: env, envMapIntensity: 0.5 });
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 24, 16), this.bulbMat);
      bulb.position.y = 0.18;
      this.antenna.add(stalk, bulb);
    }
    av.add(this.antenna);

    this.ready = loadFonts().then(() => {
      this.drawScreen({ t: 0, msgs: [] });
    });
  }

  /** pose for one sub-frame (pure function of t and the pose) */
  update(t: number, p: MinkPose = {}) {
    const wave = clamp01(p.wave ?? 0);
    const smile = clamp01(p.smile ?? 0);
    const grin = clamp01(p.grin ?? 0);
    const happy = clamp01(p.happy ?? 0);
    const glitch = clamp01(p.glitch ?? 0);
    const gx = p.gaze?.x ?? 0;
    const gy = p.gaze?.y ?? 0;
    const bob = p.bob ?? 1;
    const hop = p.hop ?? 0;
    // auto blink: a quick close every ~3.1 s (hash-jittered), unless told
    let blink = p.blink;
    if (blink === undefined) {
      const period = 3.1;
      const k = Math.floor(t / period);
      const tb = k * period + hash(k) * 1.6;
      const u = (t - tb) / 0.14;
      blink = u > 0 && u < 1 ? Math.sin(u * Math.PI) : 0;
    }
    // body: breathe, hop, lean toward the gaze / the waving side, face turn
    const av = this.avatar;
    const A = MK.avatar;
    const S = MK.screen;
    const k = A.h / 0.9;
    const breath = Math.sin(t * Math.PI * 2 * 0.45) * 0.012 * bob;
    av.position.set(A.x, S.y - S.h / 2 + hop * 0.022, A.z);
    av.scale.set(k * (1 - breath * 0.5), k * (1 + breath + hop * 0.05), k * 0.8);
    av.rotation.set(-gy * 0.12, gx * 0.35 + (p.face ?? 0) * 0.45, -gx * 0.06 - wave * 0.07 + Math.sin(t * 2.8 * Math.PI * 2) * wave * 0.025);
    // eyes
    const eyeY = Math.max(0.06, (1 - blink) * (1 - smooth(happy / 0.2)));
    this.eyes.forEach((e) => {
      e.scale.set(1 + grin * 0.08, eyeY * (1 - grin * 0.12), 1);
      e.visible = eyeY > 0.07;
    });
    this.happyEyes.forEach((a) => {
      a.visible = happy > 0.12;
      a.scale.setScalar(Math.max(0.001, smooth((happy - 0.12) / 0.18)));
    });
    this.eyeMat.emissiveIntensity = glitch * 1.1;
    this.eyeMat.color.copy(glitch > 0.5 ? lin('#0A1A4A') : lin('#16101E'));
    // mouth: base smile → open → grin
    const mi = this.mouth.morphTargetInfluences!;
    mi[0] = smile * (1 - grin);
    mi[1] = grin;
    const ti = this.teeth.morphTargetInfluences!;
    ti[0] = mi[0];
    ti[1] = grin;
    this.teeth.visible = grin > 0.02;
    // arms: the +x arm waves; the other sways
    const swing = Math.sin(t * 2.8 * Math.PI * 2);
    const rightUp = wave * (1.75 + swing * 0.42);
    this.arms[1].rotation.set(0, 0, 0.42 + rightUp - Math.sin(t * 1.3) * 0.04 * bob);
    this.arms[0].rotation.set(0, 0, -0.42 - Math.sin(t * 1.3 + 1) * 0.05 * bob - grin * 0.2);
    // antenna: a springy lag on the body's motion
    this.antenna.rotation.set(Math.sin(t * 3.1) * 0.05 * bob, 0, -av.rotation.z * 1.6 + Math.sin(t * 2.3) * 0.08 * bob - wave * swing * 0.12);
    const pink = lin(IC.pinkDeep);
    const blue = lin(IC.cherenkov);
    this.bulbMat.emissive.copy(pink.lerp(blue, glitch > 0.5 ? 1 : 0));
    this.bulbMat.color.copy(this.bulbMat.emissive);
    this.bulbMat.emissiveIntensity = 1.4 + glitch * 2.5 + Math.sin(t * 4) * 0.2;
    // the case
    const xray = clamp01(p.xray ?? 0);
    this.caseU.uRough.value.set(0.16 * (1 - xray) + 0.03 * xray, 0.4 * (1 - xray) + 0.12 * xray, 0.3);
    this.caseU.uTrans.value.set(1, 0.55 + 0.4 * xray, 0);
    this.shellMat.transmission = 0.82 + 0.16 * xray;
    this.shellMat.attenuationDistance = 0.3 + xray * 0.6;
    const cut = p.cut;
    this.caseU.uCut.value.set(cut?.x ?? 0, cut?.y ?? 0, cut ? Math.max(0, cut.r) : 0);
    const inside = clamp01(p.inside ?? 0);
    this.innerShell.visible = inside > 0.001;
    (this.innerShell.material as THREE.MeshStandardMaterial).opacity = 0.9 * inside;
    // the hidden want
    const w = p.want ?? 0.35;
    this.wantMat.uniforms.uGlow.value = w;
    this.wantMat.uniforms.uTime.value = t;
    this.lights.want.intensity = w * 1.6;
    for (const o of this.clutter) o.visible = !p.clean;
    const sc = clamp01(p.scoop ?? 0);
    const reveal = sc > 0;
    this.chamber.visible = !reveal;
    this.jar.visible = reveal;
    this.aiCone.group.visible = reveal;
    this.aiScoop.set({ pos: { x: 0, y: MK.want.y + 0.01, z: MK.want.z }, scale: MK.want.scoop, glow: sc, time: t, drip: 1, visible: reveal, rimDir: { x: 0, y: 0.3, z: 1 } });
    if (reveal) this.lights.want.intensity = 0.25 + sc * 0.6;
    // the screen
    const scr = p.screen ?? 1;
    this.screenMat.color.setScalar(scr * 0.84);
    this.lights.rim.intensity = scr * 0.35;
    // the badge glint
    const gl = p.glint ?? 0;
    this.glintMat.uniforms.uX.value = gl * 2 - 1;
    this.glintMat.uniforms.uAmt.value = gl > 0 && gl < 1 ? Math.sin(gl * Math.PI) : 0;
    // the fan spins
    this.fan.rotation.x = t * 9;
    // the reward star: arcs in from above-front, spins, slaps onto the glass, a sparkle burst
    const st = p.star ?? 0;
    const spot = this.starSpot();
    this.star.visible = st > 0;
    if (st > 0) {
      const u = Math.min(1, st);
      const e = 1 - Math.pow(1 - u, 3);
      const from = new THREE.Vector3(spot.x + 0.12, spot.y + 0.2, spot.z + 0.25);
      const pos = from.lerp(spot, e);
      pos.y += Math.sin(u * Math.PI) * 0.03;
      this.star.position.copy(pos);
      this.star.rotation.set((1 - e) * 2.2, (1 - e) * -3.5, -0.25 + (1 - e) * 4);
      const slap = u >= 1 ? Math.exp(-(st - 1) * 8) : 0;
      this.star.scale.set(1 + slap * 0.25, 1 - slap * 0.18, 1);
      (this.sparkle.material as THREE.ShaderMaterial).uniforms.uK.value = st >= 1 ? clamp01((st - 1) * 1.6) : 0;
    }
  }

  /** where the reward star sticks (head space) */
  private starSpot() {
    const S = MK.screen;
    return new THREE.Vector3(-0.036, S.y + 0.045, S.glassZ + 0.004);
  }

  /** redraw the chat window (call from prepare; skips if nothing changed) */
  drawScreen(s: ScreenState) {
    const shown = s.msgs.filter((m) => m.at <= s.t);
    const newest = shown.length ? shown[shown.length - 1].at : -1;
    const anim = Math.min(1, (s.t - newest) / 0.35);
    const plus = s.plusAt !== undefined && s.t >= s.plusAt ? Math.min(1, (s.t - s.plusAt) / 0.8) : 1;
    const key = [shown.length, anim.toFixed(2), (s.meter ?? 0).toFixed(3), s.score ?? 0, plus.toFixed(2), s.stars ?? 0, s.typing ? Math.floor(s.t * 6) : 0, (s.glitch ?? 0).toFixed(2), s.mood ?? 'day', s.overlay ? s.t.toFixed(3) : ''].join('|');
    if (key === this.lastKey) return;
    this.lastKey = key;
    drawChat(this.screenCv.getContext('2d')!, s, shown, anim, plus);
    this.screenTex.needsUpdate = true;
  }

  /** a world point (see MinkAnchor) */
  anchor(name: MinkAnchor, out = new THREE.Vector3()): THREE.Vector3 {
    const S = MK.screen;
    const A = MK.avatar;
    this.group.updateWorldMatrix(true, true);
    switch (name) {
      case 'screen':
        return this.head.localToWorld(out.set(0, S.y, S.glassZ));
      case 'face':
      case 'eyes':
        return this.avatar.localToWorld(out.set(0, name === 'eyes' ? 0.505 : 0.45, 0.33));
      case 'mouth':
        return this.avatar.localToWorld(out.set(0, MOUTH_Y, 0.34));
      case 'hand':
        return this.arms[1].localToWorld(out.set(0, -0.3, 0));
      case 'top':
        return this.avatar.localToWorld(out.set(0, 1.1, 0));
      case 'badge':
        return this.head.localToWorld(out.set(0, MK.badge.y, MK.head.front + 0.003));
      case 'want':
        return this.head.localToWorld(out.set(0, MK.want.y, MK.want.z));
      case 'scoop':
        return this.head.localToWorld(out.set(0, MK.want.y + 0.01 + 0.75 * MK.want.scoop, MK.want.z));
      case 'star':
        return this.head.localToWorld(out.copy(this.starSpot()));
      case 'meter':
        return this.screenPoint(0.62, 0.8, out);
      case 'chat':
        return this.screenPoint(0.68, 0.45, out);
      case 'ear':
        return this.head.localToWorld(out.set(MK.head.hx + 0.03, 0, -0.01));
    }
    void A;
    return out;
  }

  /** a world point on the glass, u/v 0..1 from the screen's bottom-left */
  screenPoint(u: number, v: number, out = new THREE.Vector3()) {
    const S = MK.screen;
    this.group.updateWorldMatrix(true, true);
    return this.head.localToWorld(out.set((u - 0.5) * S.w, S.y + (v - 0.5) * S.h, S.glassZ + 0.004));
  }
}

// ---------------------------------------------------------------- the chat window (canvas)
const UI = {
  pad: 34,
  head: 118,
  meterY: 150,
  meterH: 64,
  stageW: 470,
  chatX: 500,
  inputH: 84,
  bubbleFont: 44,
  bubbleW: 600,
};

function wrap(c: CanvasRenderingContext2D, text: string, maxW: number) {
  const words = text.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const tryL = cur ? cur + ' ' + w : w;
    if (c.measureText(tryL).width > maxW && cur) {
      lines.push(cur);
      cur = w;
    } else cur = tryL;
  }
  if (cur) lines.push(cur);
  return lines;
}

function drawChat(c: CanvasRenderingContext2D, s: ScreenState, shown: ChatMsg[], anim: number, plus: number) {
  const W = SW;
  const H = SH;
  const night = s.mood === 'night';
  c.save();
  c.clearRect(0, 0, W, H);
  // the window (rounded corners: the material's alphaTest cuts them)
  roundRect(c, 0, 0, W, H, (MK.screen.r / MK.screen.w) * W);
  c.clip();
  const bg = c.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, night ? '#2A2235' : '#F9C8E2');
  bg.addColorStop(0.55, night ? '#221E30' : '#E3C4F4');
  bg.addColorStop(1, night ? '#16202A' : '#B9D9F7');
  c.fillStyle = bg;
  c.fillRect(0, 0, W, H);
  // a faint dot grid (Y2K desktop)
  c.fillStyle = night ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.16)';
  for (let x = 20; x < W; x += 40) for (let y = 20; y < H; y += 40) c.fillRect(x, y, 3, 3);
  // the avatar's stage (left): a soft pink-lilac glow and a floor ellipse
  const sg = c.createRadialGradient(UI.stageW / 2, H * 0.62, 20, UI.stageW / 2, H * 0.62, UI.stageW * 0.62);
  sg.addColorStop(0, night ? 'rgba(120,90,170,0.55)' : 'rgba(255,236,246,0.85)');
  sg.addColorStop(0.6, night ? 'rgba(80,60,120,0.25)' : 'rgba(255,190,225,0.35)');
  sg.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = sg;
  c.fillRect(0, UI.head, UI.stageW + 60, H - UI.head);
  c.fillStyle = night ? 'rgba(0,0,0,0.25)' : 'rgba(180,90,150,0.18)';
  c.beginPath();
  c.ellipse(UI.stageW / 2 + 6, H - 40, 150, 26, 0, 0, Math.PI * 2);
  c.fill();
  // header bar
  const hg = c.createLinearGradient(0, 0, W, 0);
  hg.addColorStop(0, night ? '#5A3550' : '#FF8FC4');
  hg.addColorStop(1, night ? '#3F3360' : '#C7A6FF');
  c.fillStyle = hg;
  c.fillRect(0, 0, W, UI.head);
  c.fillStyle = 'rgba(255,255,255,0.35)';
  c.fillRect(0, 0, W, 6);
  drawMinkFace(c, 72, UI.head / 2 + 4, 36, { expr: 'smile', ring: '#FFFFFF' });
  c.fillStyle = '#FFFFFF';
  c.textBaseline = 'middle';
  c.font = '800 54px "Inter Tight"';
  c.fillText(MINK.name, 130, UI.head / 2 - 8);
  c.font = '600 26px "Inter Tight"';
  c.fillStyle = 'rgba(255,255,255,0.92)';
  c.beginPath();
  c.arc(140, UI.head / 2 + 28, 7, 0, Math.PI * 2);
  c.fillStyle = '#7BFFC9';
  c.fill();
  c.fillStyle = 'rgba(255,255,255,0.95)';
  c.fillText(MINK.status, 156, UI.head / 2 + 29);
  // star count (header right)
  const stars = s.stars ?? 0;
  c.font = '800 46px "Inter Tight"';
  const st = String(stars);
  const stw = c.measureText(st).width;
  c.fillStyle = '#FFFFFF';
  c.fillText(st, W - UI.pad - stw, UI.head / 2);
  drawFlatStar(c, W - UI.pad - stw - 40, UI.head / 2, 26, '#FFD34D');
  // the DELIGHT SCORE meter
  const my = UI.meterY;
  c.font = '600 26px "Martian Mono"';
  c.fillStyle = night ? 'rgba(255,255,255,0.7)' : '#6A2752';
  c.textBaseline = 'alphabetic';
  c.fillText(MINK.meter, UI.chatX, my + 6);
  const bx = UI.chatX;
  const bw = W - UI.pad - bx - 120;
  const by = my + 22;
  const bh = 34;
  roundRect(c, bx, by, bw, bh, bh / 2);
  c.fillStyle = night ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.55)';
  c.fill();
  const m = clamp01(s.meter ?? 0);
  if (m > 0.005) {
    roundRect(c, bx, by, Math.max(bh, bw * m), bh, bh / 2);
    const mg = c.createLinearGradient(bx, 0, bx + bw, 0);
    mg.addColorStop(0, '#FF8FC4');
    mg.addColorStop(1, '#FFD34D');
    c.fillStyle = mg;
    c.fill();
    c.fillStyle = 'rgba(255,255,255,0.45)';
    roundRect(c, bx + 8, by + 5, Math.max(0, bw * m - 16), 8, 4);
    c.fill();
    // hearts riding the fill
    for (let i = 0; i < Math.floor(m * 10); i++) drawHeart(c, bx + 26 + i * (bw / 10), by + bh / 2 + 1, 9, 'rgba(255,255,255,0.8)');
  }
  c.font = '800 48px "Inter Tight"';
  c.fillStyle = night ? '#FFFFFF' : '#C2185B';
  c.textBaseline = 'middle';
  c.fillText(String(s.score ?? 0), bx + bw + 22, by + bh / 2 + 2);
  if (plus < 1) {
    const a = 1 - plus;
    c.globalAlpha = a;
    c.font = '900 56px "Inter Tight"';
    c.fillStyle = '#FF4FA0';
    c.fillText('+1', bx + bw + 30, by - 36 - plus * 40);
    c.globalAlpha = 1;
  }
  // bubbles: newest at the bottom, older ones scroll up as a new one pops in
  const top = my + 80;
  const bottom = H - UI.inputH - 30;
  c.font = `500 ${UI.bubbleFont}px "Inter Tight"`;
  const lay: { m: ChatMsg; lines: string[]; h: number; w: number; fs: number }[] = shown.map((msg) => {
    const fs = msg.big ? UI.bubbleFont * 2 : UI.bubbleFont;
    c.font = `${msg.big ? 800 : 500} ${fs}px "Inter Tight"`;
    const lines = wrap(c, msg.text, UI.bubbleW - 60);
    const w = Math.max(...lines.map((l) => c.measureText(l).width)) + 56 + (msg.big ? 24 : 0);
    return { m: msg, lines, h: lines.length * (fs * 1.18) + 36, w, fs };
  });
  if (s.typing) lay.push({ m: { who: 'mink', text: '', at: s.t }, lines: [], h: 76, w: 140, fs: UI.bubbleFont });
  const gap = 20;
  const lastH = lay.length ? lay[lay.length - 1].h + gap : 0;
  const easeA = 1 - Math.pow(1 - anim, 3);
  let y = bottom + (1 - easeA) * lastH;
  for (let i = lay.length - 1; i >= 0; i--) {
    const L = lay[i];
    y -= L.h;
    if (y + L.h < top - 10) break;
    const mine = L.m.who === 'mink';
    const x = mine ? UI.chatX : W - UI.pad - L.w;
    const isNew = i === lay.length - 1 && !s.typing ? 1 : 0;
    const pop = isNew ? Math.min(1, anim * 1.4) : 1;
    const back = (x: number, k: number) => 1 + (k + 1) * Math.pow(x - 1, 3) + k * Math.pow(x - 1, 2);
    const sc = isNew && pop < 1 ? 0.45 + 0.55 * back(pop, L.m.big ? 2.6 : 1.7) : 1;
    c.save();
    c.globalAlpha = Math.min(1, pop * 1.5) * (y < top ? clamp01((y - top + 60) / 60) : 1);
    const ox = mine ? x : x + L.w;
    const oy = y + L.h;
    c.translate(ox, oy);
    c.scale(sc, sc);
    c.translate(-ox, -oy);
    const angry = L.m.tone === 'angry';
    roundRect(c, x, y, L.w, L.h, 34);
    c.fillStyle = angry ? '#FF3B2F' : mine ? (night ? '#5B3A5A' : '#FFFFFF') : night ? '#2F5A4E' : '#7BEBC4';
    c.shadowColor = 'rgba(160,60,120,0.18)';
    c.shadowBlur = 16;
    c.shadowOffsetY = 6;
    c.fill();
    c.shadowColor = 'transparent';
    // the bubble's tail
    c.beginPath();
    if (mine) {
      c.moveTo(x + 8, y + L.h - 30);
      c.quadraticCurveTo(x - 10, y + L.h + 4, x + 34, y + L.h - 6);
    } else {
      c.moveTo(x + L.w - 8, y + L.h - 30);
      c.quadraticCurveTo(x + L.w + 10, y + L.h + 4, x + L.w - 34, y + L.h - 6);
    }
    c.fill();
    if (L.lines.length) {
      c.fillStyle = angry ? '#FFFFFF' : night ? '#F2EAF7' : '#33102A';
      c.font = `${angry || L.m.big ? 800 : 500} ${L.fs}px "Inter Tight"`;
      c.textBaseline = 'alphabetic';
      L.lines.forEach((ln, j) => c.fillText(ln, x + 28 + (L.m.big ? 12 : 0), y + 18 + L.fs * 0.95 + j * L.fs * 1.18));
    } else {
      // typing dots
      for (let d = 0; d < 3; d++) {
        const ph = Math.sin(s.t * 9 - d * 0.9) * 0.5 + 0.5;
        c.fillStyle = `rgba(242,85,154,${0.35 + 0.6 * ph})`;
        c.beginPath();
        c.arc(x + 40 + d * 30, y + L.h / 2 - ph * 6, 10, 0, Math.PI * 2);
        c.fill();
      }
    }
    c.restore();
  }
  // the input field
  const iy = H - UI.inputH - 14;
  roundRect(c, UI.chatX, iy, W - UI.pad - UI.chatX - 100, UI.inputH, UI.inputH / 2);
  c.fillStyle = night ? 'rgba(255,255,255,0.08)' : '#FFFFFF';
  c.fill();
  c.strokeStyle = night ? 'rgba(255,255,255,0.15)' : 'rgba(242,85,154,0.3)';
  c.lineWidth = 3;
  c.stroke();
  c.font = '500 34px "Inter Tight"';
  c.fillStyle = night ? 'rgba(255,255,255,0.4)' : 'rgba(43,26,46,0.38)';
  c.textBaseline = 'middle';
  c.fillText(MINK.input, UI.chatX + 34, iy + UI.inputH / 2 + 2);
  c.beginPath();
  c.arc(W - UI.pad - 46, iy + UI.inputH / 2, 40, 0, Math.PI * 2);
  c.fillStyle = '#FF8FC4';
  c.fill();
  drawHeart(c, W - UI.pad - 46, iy + UI.inputH / 2 + 2, 16, '#FFFFFF');
  if (s.overlay) s.overlay(c, W, H);
  // glitch: an RGB tear across a band
  const gl = s.glitch ?? 0;
  if (gl > 0.01) {
    const img = c.getImageData(0, 0, W, H);
    const d = img.data;
    const out = c.createImageData(W, H);
    const o = out.data;
    const shift = Math.round(18 * gl);
    for (let yy = 0; yy < H; yy++) {
      const band = Math.floor(yy / 40);
      const off = hash(band * 7.1 + Math.floor(s.t * 30)) > 0.7 ? Math.round((hash(band) - 0.5) * 60 * gl) : 0;
      for (let xx = 0; xx < W; xx++) {
        const i = (yy * W + xx) * 4;
        const xr = Math.min(W - 1, Math.max(0, xx + off + shift));
        const xb = Math.min(W - 1, Math.max(0, xx + off - shift));
        const xg = Math.min(W - 1, Math.max(0, xx + off));
        o[i] = d[(yy * W + xr) * 4];
        o[i + 1] = d[(yy * W + xg) * 4 + 1];
        o[i + 2] = Math.min(255, d[(yy * W + xb) * 4 + 2] + 40 * gl);
        o[i + 3] = d[i + 3];
      }
    }
    c.putImageData(out, 0, 0);
  }
  c.restore();
}

function drawFlatStar(c: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string) {
  c.save();
  c.translate(x, y);
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 === 0 ? r : r * 0.46;
    if (i === 0) c.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    else c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  c.closePath();
  c.fillStyle = fill;
  c.fill();
  c.restore();
}

function drawHeart(c: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string) {
  c.save();
  c.translate(x, y);
  c.beginPath();
  c.moveTo(0, r * 0.9);
  c.bezierCurveTo(-r * 1.4, -r * 0.1, -r * 0.6, -r * 1.2, 0, -r * 0.4);
  c.bezierCurveTo(r * 0.6, -r * 1.2, r * 1.4, -r * 0.1, 0, r * 0.9);
  c.fillStyle = fill;
  c.fill();
  c.restore();
}
