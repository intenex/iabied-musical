import * as THREE from 'three';
import type { Cinema } from '../cinema.ts';
import { loadFonts } from '../../motion/fonts.ts';
import { NOISE } from '../glsl/common.glsl.ts';
import { fitText, drawFitted } from '../kit/fit.ts';
import { seg, clamp01 } from '../kit/anim.ts';
import { strokeText } from './sh-trails.ts';
import { FT } from '../songs/try/palette.ts';
import { SHARED, FT_PAGE } from '../songs/try/copy.ts';

/**
 * THE PAGE AND THE GAP (No. 13 "First Try", builder A; docs/storyboard-13.md ›
 * Recurring devices 1). The film's world: an engineer's squared computation
 * pad on a dark walnut desk under an anglepoise lamp. The top sheet has a pale
 * blue 5 mm grid with heavier centimetre lines, a wire-o binding along its top
 * edge, the pad's printed header (PROJECT / DATE / WITNESSED BY / PAGE), a
 * coffee ring, fibre, cockle, and THE GAP: a red line down the middle of the
 * page, BEFORE printed left of it and AFTER right of it at its top. On it: ink
 * that draws itself (a technical pen's strokes along stroke lists, with a little
 * bleed into the fibre and a wet sheen while fresh), rubber stamps that slam
 * (uneven ink, a doubled edge; optionally the stamp itself coming down), masking
 * tape, and any canvas as a paper object on the page (a clipping, a card, a
 * cyanotype) dropping in and taped down. Everything is a pure function of song
 * time: declare it all in setup(), then call update(t) every sub-frame.
 *
 *   import { FtPage, PAGE, ftRedLine } from '../../../heroes/ft-page.ts';
 *   const page = await FtPage.create(ctx.cin, { lampOn: T.one });   // in setup()
 *   ctx.group.add(page.group);
 *   page.writeHeader(2.2, 6.0);                       // ink SHARED.header into the printed blanks
 *   page.ink('STIFFER DECK', { x: -12, y: 2, size: 0.8, t0: 11.4, t1: 12.6 });
 *   page.stamp('BREAK', { x: -10, y: -4, w: 5, h: 2, t: T.break, tool: true });
 *   const clip = page.paper(myCanvas, { x: -8, y: 4, w: 9, h: 7, rot: -0.05, t: 10.6 });
 *   update(ctx, sub) → page.update(sub.t);  ctx.cin.shot(...page.framing('left', ctx.cin.portrait))
 *
 * UNITS AND FRAMES. Centimetres. World (page.group): the desk top is y = 0, the
 * pad's centre at x = z = 0, the page's top edge toward -z (away from a seated
 * viewer at +z). Page-local (page.sheet, the space every page call uses): origin
 * at the centre of the top sheet, x right, y up the page (toward the header),
 * z out of the paper. PAGE.w × PAGE.h = 30 × 38 cm; THE GAP is x = PAGE.lineX
 * (0). The cin camera's default near plane (0.05) is fine for macro at this
 * scale; sections that left it changed should set cin.camera.near = 0.05 and
 * cin.camera.far = 400 (FT_CAM).
 *
 * LAYOUT ANCHORS (page-local cm, PAGE.*): left / right (half centres of the
 * content area), lineTop, header, counterL / counterR (where ft-gap's counters
 * sit), content (the content box: x -14…14, y -18…11). page.point(x, y, z?) →
 * world point on the (cockled) sheet. page.framing(name, portrait) → { pos,
 * target, fov } (world) for 'page' | 'left' | 'right' | 'line' | 'lineDown' |
 * 'header' | 'top' | 'counterL' | 'counterR'; spread into cin.shot(pos, target,
 * { fov }).
 *
 * CONTENT (all times are song seconds; key them to sung words; declare in setup):
 *   page.ink(text | Strokes, o) → Ink     the pen draws it between o.t0 and o.t1.
 *       text: the single-stroke block capitals (sh-trails STROKE_FONT: A–Z 0–9 . , : ; - + = / ' " ? ! ✓ × % ( ));
 *       Strokes: [x, y][][] polylines in page cm (o.x/o.y offset them; o.size is ignored).
 *       o = { x, y (left baseline for text, offset for strokes), size (cap height cm, 0.6), t0, t1,
 *             color ('ink' | 'red' | 'blue' | 'pencil' | '#hex'), weight (line width cm, 0.035),
 *             align ('left' | 'center' | 'right'), rot (rad), slant (0.12), jitter (0.04 hand wobble, cap units),
 *             until (ink vanishes at this time), liftCost (0.35), order (stacking), z (extra lift: ink on a card) }
 *       Ink = { t0, t1, penAt(t) → { x, y, down, active } (page cm), width (cm, text), mesh }
 *   page.stamp(content, o) → Stamp       a rubber stamp impression that lands at o.t.
 *       content: string ('\n' for lines) or a canvas you drew. o = { x, y, w, h, t, rot, color ('red' | 'ink' | 'blue'
 *       | '#hex'), border (true), tool (false: true brings the wooden stamp down onto it), hover (10 cm: the tool's
 *       height before/after), until, seed }
 *       Stamp = { impact(t) → 0..1 landing impulse (feed it to camera shake), mesh, tool? }
 *   page.tape(o) → THREE.Mesh            masking tape: { x, y, len (cm), w (1.9), rot, t (appears; default always), until }
 *   page.paper(src, o) → Paper           any canvas as a paper object on the page (clipping, card, photo).
 *       src: a canvas, or (c, w, h) => void to draw into a new one (o.px = px per cm, 60).
 *       o = { x, y, w, h (cm), rot, t (lands at; default always there), until, drop (0.45 s fall), lift (z cm), curl (0.15 cm),
 *             tape ('corners' | 'top' | 'none'), stock ('newsprint' | 'card' | 'photo' | 'none': grain/tone added over src) }
 *       Paper = { group (page-local), mesh, tex (CanvasTexture: redraw your canvas then tex.needsUpdate = true in prepare) }
 *   page.writeHeader(t0, t1, only?)      ink the header values (SHARED.header) into the printed blanks; DATE and PAGE from FT_PAGE
 *                                        (only = the fields written in [t0, t1]; the rest are already filled in).
 *   page.lamp(t) → 0..1                  the lamp's level (snaps on at create's lampOn with a filament flicker;
 *                                        create's { dim: (t) => 0..1 } dims it, e.g. so a glow reads)
 *   page.pen                             a technical pen (THREE.Group, page-local; its tip at the origin, +z the barrel).
 *       page.penFollow(ink, o?) makes it ride an Ink while it draws (o = { lead: 0.25 s in, tail: 0.35 s out });
 *       page.penRest(x, y, rot, t) lays it down on the page from t (the pen with no hand).
 *   page.skip(n)                         take n stacking slots without drawing anything (every ink, stamp and paper
 *                                        takes one): where a mark is taken off a page, the marks after it keep the
 *                                        layering, lift and hand-jitter they had
 *   page.turn(t0, dur)                   the top sheet (base print only: grid, line, header) curls up and away from
 *                                        the bottom-right corner, revealing a fresh page beneath (contents vanish
 *                                        with it unless their `until` says otherwise: give them until = t0 + dur/2)
 *   page.update(t)                       every sub-frame
 *
 * THE PAGE AS AN IMAGE (for a photocopy, a print, a zine: B's chorus scan, E's final):
 *   page.art(t, o?) → HTMLCanvasElement  the page as it stands at song time t, flat: the printed sheet (paper,
 *       grid, THE GAP, BEFORE | AFTER, the header form) and everything on it, stacked in the order it arrived:
 *       ink drawn up to t, stamps landed, papers (clippings, cards, slips) with their tape and a lifted-edge
 *       shadow, tape, the resting pen, the counters' faces (ft-gap's placeOn adds them, tag 'counters') and any
 *       artLayer. Header at the top; the canvas is PAGE.w × PAGE.h (30 × 38) × px, THE GAP at its centre column.
 *       o = { px (px per cm, 40 → 1200 × 1520), holes ('dark' default | 'clear' | '#hex'), skip (tags, e.g.
 *       ['counters']), canvas (redraw into it) }. Synchronous; ~0.1–0.2 s at px 40: call it in setup().
 *   page.artTexture(t, o?) → THREE.CanvasTexture   the same as a texture.
 *   page.artLayer(draw(c, S, t), { t?, until?, tag? })   add 2D art for something you built in 3D on the page
 *       (S.x(x), S.y(y), S.s(cm) map page cm to canvas px).
 *   The page exactly as builder A's V1 or PRE left it: sections/a-pages.ts › await aPageArt(ctx, 'v1' | 'pre', o?).
 *
 * THE LINE INTO THE WORLD:
 *   ftRedLine(o) → THREE.Group           a literal red line hanging in space (or a datacenter), with BEFORE /
 *       AFTER printed at its top. Its own units: o = { height (100), width (0.6), labels (true), label size
 *       (labelH, height × 0.05), glow (0.6: emissive strength, for black space) }. The line runs from y = 0 up
 *       its local y, centred on x = 0, facing +z; BEFORE sits at -x, AFTER at +x.
 *
 * GRADE: deskGrade(cin.grade, k) sets the warm desk-lamp look (k = 1 full).
 *
 * Words: SHARED.gap, SHARED.header (director), FT_PAGE (builder A's block of copy.ts: the pad's own print,
 * the DATE and PAGE values). Owner: builder A. Stable API; it only grows.
 */

// ---------------------------------------------------------------- dimensions (cm)
export const PAGE = {
  w: 30,
  h: 38,
  /** the grid: 5 mm squares, heavier every 1 cm */
  grid: 0.5,
  /** THE GAP: the red line, page-local x */
  lineX: 0,
  /** the pad's thickness under the top sheet */
  padT: 0.55,
  /** where things go (page-local cm) */
  left: new THREE.Vector2(-7.25, -3.5),
  right: new THREE.Vector2(7.25, -3.5),
  lineTop: new THREE.Vector2(0, 13.9),
  header: new THREE.Vector2(0, 16.3),
  counterL: new THREE.Vector2(-7.25, 10.3),
  counterR: new THREE.Vector2(7.25, 10.3),
  /** the content box (below the counters) */
  content: { x0: -14, x1: 14, y0: -18, y1: 8.2 },
  /** the grid box */
  gridBox: { x0: -14, x1: 14, y0: -18.2, y1: 15.2 },
  /** the binding holes' row (y) */
  holesY: 18.35,
};
export const FT_CAM = { near: 0.05, far: 400 };

/** canvas px per cm for the page print */
const PX = 96;
/** lamp colour (a warm 2900 K bulb) and the room's moonlight */
const LAMP_COLOR = 0xffe2c0;
const LAMP_INTENSITY = 3400;
const ROOM_AMBIENT = 0.05;
/** the share of a material's own envMapIntensity it keeps under the lamp (the room's reflections) */
const ENV_ADOPT = 0.35;

/**
 * THE LAMP AS A KEY (sweep 10). The room lamp was one wide spot with no shadow: the verses' page sat at an even
 * grey-beige and nothing on it threw a shadow from the lamp. Now it is a desk lamp's key: a brighter, tighter pool
 * that lands up and left of the page's centre and falls off toward the far corner, and it casts soft shadows (the pad
 * on the desk, the rule, the pencil, the pen, and whatever a section marks `castShadow`).
 * Before frame: add `&lamp=0` to the studio URL (the sweep 9 lamp and grade).
 */
export const LAMP_KEY = {
  /** false = the sweep 9 lamp (`&lamp=0`) */
  on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('lamp') === '0'),
  /** x LAMP_INTENSITY: how bright the pool's centre is (1 = sweep 9) */
  gain: 1.4,
  /** the cone's half angle (rad; sweep 9: 0.55) and its soft edge (0..1; sweep 9: 0.95) */
  angle: 0.5,
  penumbra: 1,
  /** where the pool's centre lands on the desk (world cm; sweep 9: 1, 0, 1 = the page's centre) */
  aim: [-3, 0, -3] as const,
  /** the lamp's shadows: map size (px), blur radius, biases (as the sections' own keys) */
  shadow: { on: true, map: 2048, radius: 5, bias: -0.0002, normalBias: 0.02 },
};
/**
 * The shared look on every lamp-lit shot (laid by deskGrade; docs/progress/mv/sweep10/look.md): ambient occlusion and
 * contact shadows so props sit on the paper, a warm dark in the creases, and the film curve (0.6: the paper's whites
 * are near clip). 0 on any of them = off.
 */
export const DESK_LOOK = { ao: 0.5, contact: 0.6, film: 0.6, aoTint: [0.3, 0.2, 0.14] as [number, number, number] };

/**
 * Sweep 10, round 3 (critic 3's defect 1): in 9:16 the pad stops part way down the frame in the whole-page wides
 * (v2 70-81.5, v3's odometer shots 103.9-110) and the desk below it was black: the read-along card hung alone in a void.
 * The room now lays a dim warm fill on the desk in front of the pad (the lens's side), on the walnut only: its grain
 * runs to the frame's foot under the card. It follows the lamp's level (off with the lamp, dim when a section dims it).
 * 9:16 only: 16:9 keeps its frames. Before frame: `&apron=0`.
 */
export const DESK_APRON = {
  /** false = the black desk (`&apron=0`) */
  on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('apron') === '0'),
  /** how bright (x the walnut's own colour) and what colour */
  gain: 1.5,
  color: [1.0, 0.92, 0.8] as const,
  /** where it rises: from z0 to z1 (cm toward the lens from the page's centre; the pad's foot is at 19), and where it
   *  falls off to the sides (|x| from x0 to x1 cm) */
  z0: 12,
  z1: 34,
  x0: 30,
  x1: 75,
  /** the same fill as a pool on the desk all round the pad, for a section that asks for it (`deskPool`; off by
   *  default): whole within `r0` cm of the page's centre, gone by `r1` (the lamp's spill on the walnut) */
  pool: { r0: 30, r1: 110 },
};

/** 16:9's desk pool (`deskPoolL`): false = no pool in 16:9 (`&poolwide=0`) */
export const POOL_L = { on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('poolwide') === '0') };

/** The desk pencil in 16:9's pool (sweep 10 round 8, third stretch; the picture check's "unlit bar across the ruler"):
 *  an emissive term, the pool's level x `gain`, in the pencil's own painted colour, so it reads as a lit green pencil
 *  where the pool lights the walnut round it. Zero wherever there is no 16:9 pool. false = the old pencil (`&pencilpool=0`) */
export const PENCIL_POOL = {
  on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('pencilpool') === '0'),
  gain: 0.14,
  color: [0.3, 0.42, 0.3] as const,
};

/** The walnut's grain (sweep 10 round 8, fourth stretch; critic 8's "evenly spaced bands wherever the desk is lifted"):
 *  the rings were one fixed spacing (a sine every 57 px of the print, tiled five times over the desk) and did not wrap
 *  at the tile's edge. On: the spacing wanders (`drift` cycles of slow noise round the tile, so rings bunch and
 *  open like flat-sawn walnut), `rings` whole rings a tile so the print wraps without a seam. Tone and contrast are
 *  the old ones. false = the old print (`&walnut=0`) */
export const WALNUT = {
  on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('walnut') === '0'),
  rings: 17,
  drift: 2.2,
  cathedral: 0.45,
};

export type Strokes = [number, number][][];
type InkColor = 'ink' | 'red' | 'blue' | 'pencil' | string;
const INK_HEX: Record<string, string> = { ink: '#0B0C10', red: FT.gapDeep, blue: '#1F3E8C', pencil: FT.pencil };
const inkHex = (c: InkColor | undefined) => INK_HEX[c ?? 'ink'] ?? c ?? FT.ink;

// ---------------------------------------------------------------- deterministic helpers
export const h2 = (x: number, y: number, s = 0) => {
  const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
  return v - Math.floor(v);
};
export function vnoise2(x: number, y: number, s = 0) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = h2(ix, iy, s), b = h2(ix + 1, iy, s), c = h2(ix, iy + 1, s), d = h2(ix + 1, iy + 1, s);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}
export function mkCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const cv = document.createElement('canvas');
  cv.width = Math.max(2, Math.round(w));
  cv.height = Math.max(2, Math.round(h));
  return [cv, cv.getContext('2d', { willReadFrequently: true })!];
}
export function mkTexture(cv: HTMLCanvasElement, srgb = true, repeat = false) {
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 16;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.needsUpdate = true;
  return t;
}

let fontsP: Promise<void> | null = null;
/** the faces the page's print draws with (once) */
export function pageFontsReady() {
  fontsP ??= (async () => {
    await loadFonts();
    await Promise.all(
      ['900 80px "Big Shoulders Display"', '700 80px "Big Shoulders Display"', '500 40px "Martian Mono"', '300 40px "Martian Mono"', '600 40px "Inter Tight"', '800 40px "Inter Tight"', '400 40px "Fraunces"', 'italic 400 40px "Fraunces"'].map((f) =>
        document.fonts.load(f),
      ),
    );
  })();
  return fontsP;
}

/** the sheet's cockle (z, cm) at page point (x, y): a few soft waves, a lifted bottom-right corner */
export function warpZ(x: number, y: number) {
  const nx = x / PAGE.w, ny = y / PAGE.h;
  let z = 0.028 * Math.sin(nx * 9.1 + ny * 3.3) * Math.sin(ny * 7.7 - nx * 2.1);
  z += 0.02 * (vnoise2(nx * 6 + 3, ny * 6 + 1) - 0.5);
  // the corner curl (bottom right), and the lower edge lifting a hair
  const cx = clamp01((x - (PAGE.w / 2 - 7)) / 7), cy = clamp01((-PAGE.h / 2 + 6 - y) / 6);
  z += 0.38 * Math.pow(cx * cy, 1.8);
  z += 0.05 * Math.pow(clamp01((-PAGE.h / 2 + 2.5 - y) / 2.5), 2);
  return Math.max(0, z);
}

// ---------------------------------------------------------------- shared print (built once per page load)
interface PrintSet {
  map: THREE.CanvasTexture;
  under: THREE.CanvasTexture;
  fibre: THREE.CanvasTexture;
  wood: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  edge: THREE.CanvasTexture;
  tape: THREE.CanvasTexture;
}
let printP: Promise<PrintSet> | null = null;
function prints(): Promise<PrintSet> {
  printP ??= (async () => {
    await pageFontsReady();
    return {
      map: mkTexture(drawSheet(true)),
      under: mkTexture(drawSheet(false)),
      fibre: mkTexture(drawFibre(), false, true),
      wood: mkTexture(drawWood(false), true, true),
      woodBump: mkTexture(drawWood(true), false, true),
      edge: mkTexture(drawPadEdge(), true, true),
      tape: mkTexture(drawTape(), true, false),
    };
  })();
  return printP;
}

/** page cm → canvas px (y flips: canvas y grows down) */
const cX = (x: number) => (x + PAGE.w / 2) * PX;
const cY = (y: number) => (PAGE.h / 2 - y) * PX;
/** where THE GAP's printed rule starts (page y, cm): just under the header's last row */
const GAP_TOP = 15.25;

/** paper fibre: a tileable height field (2.5 cm tile) */
function drawFibre() {
  const N = 512;
  const [cv, c] = mkCanvas(N, N);
  const img = c.createImageData(N, N);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      // tileable: noise on a torus
      const u = x / N, v = y / N;
      let n = 0, a = 0.5, f = 8;
      for (let o = 0; o < 4; o++) {
        const px = Math.cos(u * 6.2832) * f, py = Math.sin(u * 6.2832) * f, pz = Math.cos(v * 6.2832) * f, pw = Math.sin(v * 6.2832) * f;
        n += a * vnoise2(px + pz * 0.7, py + pw * 0.7, o);
        a *= 0.5;
        f *= 2.1;
      }
      const g = Math.round(110 + 110 * n + 30 * (h2(x, y, 9) - 0.5));
      const i = (y * N + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = g;
      img.data[i + 3] = 255;
    }
  c.putImageData(img, 0, 0);
  // long fibres (wrapped so the tile stays seamless)
  c.lineCap = 'round';
  for (let k = 0; k < 420; k++) {
    const x = h2(k, 1) * N, y = h2(k, 2) * N, a = h2(k, 3) * 6.28, L = 10 + 34 * h2(k, 4);
    c.strokeStyle = h2(k, 5) < 0.5 ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.16)';
    c.lineWidth = 0.6 + h2(k, 6);
    for (const [ox, oy] of [[0, 0], [-N, 0], [N, 0], [0, -N], [0, N]]) {
      c.beginPath();
      c.moveTo(x + ox, y + oy);
      c.quadraticCurveTo(x + ox + Math.cos(a + 0.6) * L * 0.5, y + oy + Math.sin(a + 0.6) * L * 0.5, x + ox + Math.cos(a) * L, y + oy + Math.sin(a) * L);
      c.stroke();
    }
  }
  return cv;
}

/** the printed sheet: paper tone, fibre flecks, the grid, THE GAP, the header form, holes (alpha), coffee ring */
function drawSheet(top: boolean) {
  const W = PAGE.w * PX, H = PAGE.h * PX;
  const [cv, c] = mkCanvas(W, H);
  // paper: a warm off-white with a faint mottle (formation) and flecks
  c.fillStyle = FT.paper;
  c.fillRect(0, 0, W, H);
  const [mv, mc] = mkCanvas(W / 16, H / 16);
  const mi = mc.createImageData(mv.width, mv.height);
  for (let y = 0; y < mv.height; y++)
    for (let x = 0; x < mv.width; x++) {
      const n = vnoise2(x / 9, y / 9, 3) * 0.6 + vnoise2(x / 3, y / 3, 4) * 0.4;
      const i = (y * mv.width + x) * 4;
      mi.data[i] = 120; mi.data[i + 1] = 100; mi.data[i + 2] = 70;
      mi.data[i + 3] = Math.round(18 * n);
    }
  mc.putImageData(mi, 0, 0);
  c.imageSmoothingEnabled = true;
  c.drawImage(mv, 0, 0, W, H);
  for (let k = 0; k < 2600; k++) {
    const x = h2(k, 11) * W, y = h2(k, 12) * H;
    c.fillStyle = h2(k, 13) < 0.7 ? 'rgba(90,70,50,0.18)' : 'rgba(40,40,60,0.25)';
    c.beginPath();
    c.ellipse(x, y, 0.6 + 1.6 * h2(k, 14), 0.4 + 0.6 * h2(k, 15), h2(k, 16) * 3, 0, 6.28);
    c.fill();
  }
  // a slight age/yellowing toward the edges
  const g = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
  g.addColorStop(0, 'rgba(180,150,90,0)');
  g.addColorStop(1, 'rgba(180,150,90,0.10)');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);

  // the grid (printed pale blue, slightly uneven ink)
  const B = PAGE.gridBox;
  const nX = Math.round((B.x1 - B.x0) / PAGE.grid), nY = Math.round((B.y1 - B.y0) / PAGE.grid);
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i <= nX; i++) {
      const heavy = i % 2 === 0;
      if ((pass === 1) !== heavy) continue;
      const x = cX(B.x0 + i * PAGE.grid);
      c.strokeStyle = heavy ? 'rgba(79,127,178,0.62)' : 'rgba(127,166,207,0.55)';
      c.lineWidth = heavy ? 2.1 : 1.2;
      c.beginPath();
      c.moveTo(x, cY(B.y1));
      c.lineTo(x, cY(B.y0));
      c.stroke();
    }
    for (let j = 0; j <= nY; j++) {
      const heavy = j % 2 === 0;
      if ((pass === 1) !== heavy) continue;
      const y = cY(B.y0 + j * PAGE.grid);
      c.strokeStyle = heavy ? 'rgba(79,127,178,0.62)' : 'rgba(127,166,207,0.55)';
      c.lineWidth = heavy ? 2.1 : 1.2;
      c.beginPath();
      c.moveTo(cX(B.x0), y);
      c.lineTo(cX(B.x1), y);
      c.stroke();
    }
  }
  // the printed border of the grid
  c.strokeStyle = 'rgba(79,127,178,0.85)';
  c.lineWidth = 3.2;
  c.strokeRect(cX(B.x0), cY(B.y1), (B.x1 - B.x0) * PX, (B.y1 - B.y0) * PX);
  // ink unevenness: knock the print back in blotches (as offset printing on bond does)
  c.save();
  c.globalCompositeOperation = 'destination-out';
  for (let k = 0; k < 900; k++) {
    c.fillStyle = `rgba(0,0,0,${0.08 + 0.12 * h2(k, 21)})`;
    c.beginPath();
    c.ellipse(h2(k, 22) * W, h2(k, 23) * H, 6 + 30 * h2(k, 24), 4 + 12 * h2(k, 25), h2(k, 26) * 3, 0, 6.28);
    c.fill();
  }
  c.restore();
  // re-lay the paper under the knocked-out print
  c.save();
  c.globalCompositeOperation = 'destination-over';
  c.fillStyle = FT.paper;
  c.fillRect(0, 0, W, H);
  c.restore();

  if (top) {
    // THE GAP: one bold red rule down the middle (printed, so very slightly uneven), from under the header to the sheet's
    // foot (sweep 8: from the sheet's top it ran through the header's writing: NOBODY, IF IT GOES WRONG)
    const lx = cX(PAGE.lineX);
    const red = c.createLinearGradient(0, 0, 0, H);
    red.addColorStop(0, FT.gap);
    red.addColorStop(0.5, '#D9232A');
    red.addColorStop(1, FT.gap);
    c.fillStyle = red;
    const lw = 0.085 * PX;
    for (let y = cY(GAP_TOP); y < H; y += 6) {
      const wob = (vnoise2(y / 90, 0, 31) - 0.5) * 1.2;
      c.fillRect(lx - lw / 2 + wob, y, lw, 6.5);
    }
    // BEFORE | AFTER, printed in red at its top
    const lab = (s: string, right: boolean) => {
      const box = { x: right ? lx + 0.35 * PX : lx - 6.35 * PX, y: cY(14.75), w: 6 * PX, h: 1.05 * PX };
      const r = fitText(c, s, box, { id: `try/page/${right ? 'after' : 'before'}`, family: 'Big Shoulders Display', weight: 900, maxSize: 1.0 * PX, minSize: 40, tracking: 0.12, align: right ? 'left' : 'right', valign: 'middle', upper: true, padding: 2 });
      c.fillStyle = FT.gap;
      drawFitted(c, r);
    };
    lab(SHARED.gap.before, false);
    lab(SHARED.gap.after, true);
    // small arrows under the labels pointing away from the line
    c.strokeStyle = FT.gap;
    c.lineWidth = 3;
    for (const s of [-1, 1]) {
      const y = cY(13.45), x0 = lx + s * 0.45 * PX, x1 = lx + s * 3.2 * PX;
      c.beginPath();
      c.moveTo(x0, y);
      c.lineTo(x1, y);
      c.moveTo(x1 - s * 14, y - 9);
      c.lineTo(x1, y);
      c.lineTo(x1 - s * 14, y + 9);
      c.stroke();
    }

    // the header form (printed in the grid's blue)
    drawHeaderForm(c);
  } else {
    // the sheet beneath: a hint of the previous page's writing pressed through (embossed ghost lines)
    c.strokeStyle = 'rgba(120,110,95,0.07)';
    c.lineWidth = 2;
    for (let k = 0; k < 40; k++) {
      const y = cY(10 - k * 0.7), x0 = cX(-13 + 3 * h2(k, 41)), L = (4 + 8 * h2(k, 42)) * PX;
      c.beginPath();
      c.moveTo(x0, y);
      for (let s = 0; s < L; s += 18) c.lineTo(x0 + s, y + Math.sin(s * 0.13 + k) * 4);
      c.stroke();
    }
  }

  // the coffee ring (bottom right, half off the corner): a darker rim where the coffee dried
  const rx = cX(11.2), ry = cY(-15.6), rr = 4.1 * PX;
  for (let k = 0; k < 3; k++) {
    c.strokeStyle = `rgba(130,82,40,${0.05 + 0.03 * k})`;
    c.lineWidth = 10 - k * 3;
    c.beginPath();
    for (let a = 0; a <= 6.30; a += 0.02) {
      const r = rr * (1 + 0.012 * Math.sin(a * 5 + k) + 0.01 * (vnoise2(a * 3, k, 51) - 0.5));
      const x = rx + Math.cos(a) * r, y = ry + Math.sin(a) * r;
      if (a === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.stroke();
  }
  const cf = c.createRadialGradient(rx, ry, rr * 0.2, rx, ry, rr);
  cf.addColorStop(0, 'rgba(150,100,50,0.025)');
  cf.addColorStop(0.92, 'rgba(150,100,50,0.05)');
  cf.addColorStop(1, 'rgba(150,100,50,0)');
  c.fillStyle = cf;
  c.beginPath();
  c.arc(rx, ry, rr, 0, 6.28);
  c.fill();

  // the binding holes (alpha 0): wire-o, 3:1 pitch, rectangular with rounded corners
  c.save();
  c.globalCompositeOperation = 'destination-out';
  c.fillStyle = '#000';
  for (const x of holeXs()) {
    const hx = cX(x), hy = cY(PAGE.holesY);
    roundRect(c, hx - 0.2 * PX, hy - 0.26 * PX, 0.4 * PX, 0.52 * PX, 0.08 * PX);
    c.fill();
  }
  c.restore();
  return cv;
}

function holeXs() {
  const pitch = 2.54 / 3;
  const n = Math.floor((PAGE.w - 1.6) / pitch);
  const x0 = -((n - 1) * pitch) / 2;
  return Array.from({ length: n }, (_, i) => x0 + i * pitch);
}

function roundRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

/** header blanks (page cm): label box and the rule the value is written on */
export const HEADER = {
  project: { label: { x0: -14, x1: -10.2 }, rule: { x0: -10.0, x1: 1.6 }, y: 16.85 },
  date: { label: { x0: 2.2, x1: 4.6 }, rule: { x0: 4.8, x1: 14 }, y: 16.85 },
  witnessed: { label: { x0: -14, x1: -8.4 }, rule: { x0: -8.2, x1: 9.6 }, y: 15.75 },
  page: { label: { x0: 10.0, x1: 11.9 }, rule: { x0: 12.1, x1: 14 }, y: 15.75 },
};
const splitLabel = (s: string) => {
  const i = s.indexOf(':');
  return i < 0 ? [s, ''] : [s.slice(0, i).trim(), s.slice(i + 1).trim()];
};

function drawHeaderForm(c: CanvasRenderingContext2D) {
  const blue = 'rgba(52,96,150,0.92)';
  const fields: [keyof typeof HEADER, string][] = [
    ['project', splitLabel(SHARED.header.project)[0]],
    ['date', FT_PAGE.print.date],
    ['witnessed', splitLabel(SHARED.header.witnessed)[0]],
    ['page', FT_PAGE.print.page],
  ];
  for (const [k, label] of fields) {
    const f = HEADER[k];
    const r = fitText(c, label, { x: cX(f.label.x0), y: cY(f.y + 0.55), w: (f.label.x1 - f.label.x0) * PX, h: 0.62 * PX }, { id: `try/page/header-${k}`, family: 'Martian Mono', weight: 500, maxSize: 0.34 * PX, minSize: 14, tracking: 0.08, align: 'left', valign: 'bottom', upper: true, padding: 1 });
    c.fillStyle = blue;
    drawFitted(c, r);
    c.fillRect(cX(f.rule.x0), cY(f.y) - 1, (f.rule.x1 - f.rule.x0) * PX, 2.2);
  }
  // the pad's own name, small, top right, and a printed rule under the header
  const brand = fitText(c, FT_PAGE.print.brand, { x: cX(4), y: cY(18.0), w: 10 * PX, h: 0.42 * PX }, { id: 'try/page/brand', family: 'Martian Mono', weight: 300, maxSize: 0.24 * PX, minSize: 10, tracking: 0.18, align: 'right', valign: 'middle', upper: true, padding: 1 });
  c.fillStyle = 'rgba(52,96,150,0.75)';
  drawFitted(c, brand);
  c.fillRect(cX(-14), cY(15.35), 28 * PX, 3);
}

/** dark walnut: long grain with rays and pores, tileable along the grain (x), 1 tile = 60 cm */
function drawWood(bump: boolean) {
  const W = 2048, H = 1024;
  const [cv, c] = mkCanvas(W, H);
  const img = c.createImageData(W, H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const warp = 18 * vnoise2(Math.cos(u * 6.2832) * 2 + 5, y / 140, 61) + 7 * vnoise2(Math.sin(u * 6.2832) * 3, y / 40, 62);
      let ring = 0.5 + 0.5 * Math.sin((y + warp) * 0.11 + 3 * vnoise2(Math.cos(u * 6.2832) * 1.5, y / 300, 63));
      if (WALNUT.on) {
        // ring phase in cycles, periodic in both u and v (noise sampled on circles), spacing wandering along the board
        const v = y / H, cv = Math.cos(v * 6.2832), sv = Math.sin(v * 6.2832), cu = Math.cos(u * 6.2832), su = Math.sin(u * 6.2832);
        const drift = WALNUT.drift * (vnoise2(cv * 1.3 + 11, sv * 1.3 + 4, 66) + 0.35 * vnoise2(cv * 3.1 + 2, sv * 3.1 + 9, 67));
        const cath = WALNUT.cathedral * vnoise2(cu * 1.2 + 5 + cv * 0.6, su * 1.2 + sv * 0.6, 68) + 0.06 * vnoise2(cu * 3 + 1, su * 3 + cv * 2, 69);
        ring = 0.5 + 0.5 * Math.sin(6.2832 * (WALNUT.rings * v + drift + cath));
      }
      const fine = vnoise2(Math.cos(u * 6.2832) * 40 + 7, y / 1.6, 64);
      const pore = h2(Math.floor(x / 3), Math.floor(y / 1.5), 65) > 0.985 ? 1 : 0;
      const i = (y * W + x) * 4;
      if (bump) {
        const v = 140 + 40 * ring + 30 * fine - 90 * pore;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      } else {
        // (sweep 8: at 0.55 + 0.3 ring the grain's dark bands, defocused at the lamp pool's edge and crushed by the grade,
        // read as red and black sawteeth round the page)
        const k = 0.6 + 0.2 * ring + 0.15 * fine - 0.25 * pore;
        // (and less red: in the falloff only the red channel survived the grade's lift; the warm lamp brings the walnut back)
        img.data[i] = 56 * k + 8;
        img.data[i + 1] = 40 * k + 6;
        img.data[i + 2] = 29 * k + 5;
      }
      img.data[i + 3] = 255;
    }
  c.putImageData(img, 0, 0);
  return cv;
}

/** the pad's edge: stacked sheets (fine horizontal lines) */
function drawPadEdge() {
  const [cv, c] = mkCanvas(1024, 64);
  c.fillStyle = '#E9E3D3';
  c.fillRect(0, 0, 1024, 64);
  for (let y = 0; y < 64; y += 1.6) {
    c.fillStyle = `rgba(110,95,70,${0.08 + 0.18 * h2(y, 71)})`;
    c.fillRect(0, y, 1024, 0.6);
  }
  // the cardboard back (bottom)
  c.fillStyle = '#6E5B44';
  c.fillRect(0, 52, 1024, 12);
  return cv;
}

/** the steel rule's face: satin steel with an etched mm / cm scale and numbers along one edge (2.6 × 31 cm) */
function drawRule() {
  const k = 48; // px per cm
  const W = Math.round(2.6 * k), H = Math.round(31 * k);
  const [cv, c] = mkCanvas(W, H);
  c.fillStyle = '#C9CDD2';
  c.fillRect(0, 0, W, H);
  for (let y = 0; y < H; y += 2) {
    c.fillStyle = `rgba(${h2(0, y, 141) > 0.5 ? '255,255,255' : '0,0,0'},${0.04 + 0.05 * h2(1, y, 142)})`;
    c.fillRect(0, y, W, 1);
  }
  c.fillStyle = '#1B1C1F';
  c.font = `500 ${Math.round(k * 0.34)}px "Martian Mono"`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  for (let mm = 0; mm <= 300; mm++) {
    const y = H - (0.5 + mm / 10) * k;
    const len = mm % 10 === 0 ? 0.62 : mm % 5 === 0 ? 0.42 : 0.26;
    c.fillRect(0, y - 0.6, len * k, mm % 10 === 0 ? 1.6 : 1.1);
    if (mm % 10 === 0 && mm > 0) {
      c.save();
      c.translate(0.95 * k, y);
      c.rotate(-Math.PI / 2);
      c.fillText(String(mm / 10), 0, 0);
      c.restore();
    }
  }
  return cv;
}

/** masking tape: crepe texture, cream, torn ends (alpha) */
function drawTape() {
  const W = 512, H = 128;
  const [cv, c] = mkCanvas(W, H);
  c.fillStyle = 'rgba(232,214,168,0.86)';
  c.fillRect(0, 0, W, H);
  // crepe: fine crossways creases
  for (let x = 0; x < W; x += 1.5) {
    c.fillStyle = `rgba(160,130,80,${0.05 + 0.1 * h2(x, 81)})`;
    c.fillRect(x, 0, 0.8, H);
  }
  for (let k = 0; k < 300; k++) {
    c.fillStyle = `rgba(255,250,235,${0.1 * h2(k, 82)})`;
    c.fillRect(h2(k, 83) * W, h2(k, 84) * H, 2 + 6 * h2(k, 85), 1);
  }
  // edge darkening along the long sides
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(150,120,70,0.25)');
  g.addColorStop(0.1, 'rgba(150,120,70,0)');
  g.addColorStop(0.9, 'rgba(150,120,70,0)');
  g.addColorStop(1, 'rgba(150,120,70,0.25)');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  // torn ends: zig-zag alpha cut on both short ends
  c.save();
  c.globalCompositeOperation = 'destination-out';
  for (const side of [0, 1]) {
    c.beginPath();
    const x0 = side ? W : 0, dir = side ? -1 : 1;
    c.moveTo(x0, 0);
    for (let y = 0; y <= H; y += 6) c.lineTo(x0 + dir * (3 + 10 * h2(y, 86 + side)), y);
    c.lineTo(x0, H);
    c.closePath();
    c.fill();
  }
  c.restore();
  return cv;
}

// ---------------------------------------------------------------- ink
const INK_VERT_HEAD = /* glsl */ `
attribute float aT;
attribute vec2 aInk;
varying float vT;
varying vec2 vInk;
varying vec2 vPage;
`;
const INK_FRAG_HEAD = /* glsl */ `
uniform float uTime;
uniform float uUntil;
varying float vT;
varying vec2 vInk;
varying vec2 vPage;
${NOISE}
`;

function inkMaterial(color: string, uTime: { value: number }, until = 1e9) {
  const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(color), roughness: 0.72, metalness: 0, side: THREE.DoubleSide, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  m.envMapIntensity = 0.12;
  const uUntil = { value: until };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uTime;
    sh.uniforms.uUntil = uUntil;
    sh.vertexShader = INK_VERT_HEAD + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vT = aT; vInk = aInk; vPage = position.xy;');
    sh.fragmentShader = INK_FRAG_HEAD + sh.fragmentShader
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
        if (vT > uTime || uTime >= uUntil) discard;
        float age = uTime - vT;
        // the edge feathers into the fibre: fine noise moves the edge, a little more on fresh (wet) ink
        float n = vnoise(vec3(vPage * 260.0, 1.0)) * 0.6 + vnoise(vec3(vPage * 70.0, 2.0)) * 0.4;
        float wet = exp(-age / 0.35);
        float edge = 0.78 + 0.22 * n + 0.08 * wet;
        float a = 1.0 - smoothstep(edge - 0.18, edge, abs(vInk.x));
        // the pen's head: a fresh blob for the first instant
        a *= 0.82 + 0.18 * n;
        diffuseColor.a *= a;
        diffuseColor.rgb *= 1.0 - 0.25 * wet;`,
      )
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 0.18, exp(-(uTime - vT) / 0.5));');
  };
  m.customProgramCacheKey = () => 'ft-ink';
  return m;
}

interface PenSample {
  x: number;
  y: number;
  t: number;
}
export interface InkOpts {
  x?: number;
  y?: number;
  size?: number;
  t0: number;
  t1: number;
  color?: InkColor;
  weight?: number;
  align?: 'left' | 'center' | 'right';
  rot?: number;
  slant?: number;
  jitter?: number;
  until?: number;
  liftCost?: number;
  order?: number;
  tracking?: number;
  /** extra lift above the sheet (cm): ink on a card that lies on the page (a card's top is at about its paper lift) */
  z?: number;
}
export interface Ink {
  t0: number;
  t1: number;
  width: number;
  mesh: THREE.Mesh;
  penAt(t: number): { x: number; y: number; down: boolean; active: boolean };
}

/** resample a polyline at a spacing (cm) */
function resample(p: [number, number][], step: number): [number, number][] {
  if (p.length < 2) return p.slice();
  const out: [number, number][] = [p[0]];
  for (let i = 1; i < p.length; i++) {
    const [ax, ay] = p[i - 1], [bx, by] = p[i];
    const L = Math.hypot(bx - ax, by - ay);
    const n = Math.max(1, Math.ceil(L / step));
    for (let k = 1; k <= n; k++) out.push([ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n]);
  }
  return out;
}

/** time each stroke point (constant pen speed, pen-up travel at liftCost of drawing time) */
function timeStrokes(strokes: [number, number][][], t0: number, t1: number, liftCost: number): PenSample[][] {
  let draw = 0, travel = 0;
  const len = (s: [number, number][]) => s.reduce((a, p, i) => (i ? a + Math.hypot(p[0] - s[i - 1][0], p[1] - s[i - 1][1]) : 0), 0);
  strokes.forEach((s, i) => {
    draw += len(s);
    if (i) {
      const a = strokes[i - 1][strokes[i - 1].length - 1], b = s[0];
      travel += Math.hypot(b[0] - a[0], b[1] - a[1]);
    }
  });
  const total = Math.max(1e-6, draw + travel * liftCost);
  const k = (t1 - t0) / total;
  let acc = 0;
  return strokes.map((s, i) => {
    if (i) {
      const a = strokes[i - 1][strokes[i - 1].length - 1], b = s[0];
      acc += Math.hypot(b[0] - a[0], b[1] - a[1]) * liftCost;
    }
    return s.map((p, j) => {
      if (j) acc += Math.hypot(p[0] - s[j - 1][0], p[1] - s[j - 1][1]);
      return { x: p[0], y: p[1], t: t0 + acc * k };
    });
  });
}

function ribbonGeometry(strokes: PenSample[][], width: number, zLift: number) {
  const pos: number[] = [], aT: number[] = [], aInk: number[] = [], idx: number[] = [];
  const hw = width / 2;
  for (let s of strokes) {
    if (s.length === 1) s = [s[0], { x: s[0].x + 0.001, y: s[0].y, t: s[0].t }];
    const base = pos.length / 3;
    const n = s.length;
    for (let i = 0; i < n; i++) {
      const a = s[Math.max(0, i - 1)], b = s[Math.min(n - 1, i + 1)];
      let tx = b.x - a.x, ty = b.y - a.y;
      const L = Math.hypot(tx, ty) || 1;
      tx /= L;
      ty /= L;
      let px = s[i].x, py = s[i].y;
      // extend the ends by half a width (a round-ish cap)
      if (i === 0) {
        px -= tx * hw;
        py -= ty * hw;
      } else if (i === n - 1) {
        px += tx * hw;
        py += ty * hw;
      }
      const nx = -ty, ny = tx;
      for (const side of [-1, 1]) {
        const x = px + nx * hw * side, y = py + ny * hw * side;
        pos.push(x, y, warpZ(x, y) + zLift);
        aT.push(s[i].t);
        aInk.push(side, 0);
      }
    }
    for (let i = 0; i < n - 1; i++) {
      const v = base + i * 2;
      idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aT', new THREE.Float32BufferAttribute(aT, 1));
  g.setAttribute('aInk', new THREE.Float32BufferAttribute(aInk, 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(pos.length).fill(0).map((_, i) => (i % 3 === 2 ? 1 : 0)), 3));
  g.setIndex(idx);
  return g;
}

/** block capitals in the single-stroke font as page-cm strokes (left baseline at 0,0), hand-jittered */
export function letterStrokes(str: string, size: number, o: { slant?: number; jitter?: number; tracking?: number; seed?: number } = {}) {
  const st = strokeText(str, { tracking: o.tracking ?? 0.6 });
  const k = size / 6;
  const slant = o.slant ?? 0.12;
  const jit = o.jitter ?? 0.04;
  const seed = o.seed ?? 1;
  const out: [number, number][][] = [];
  st.glyphs.forEach((g, gi) => {
    const dy = (h2(gi, seed, 5) - 0.5) * jit * 6, dx = (h2(gi, seed, 6) - 0.5) * jit * 3;
    const sc = 1 + (h2(gi, seed, 7) - 0.5) * jit * 1.5;
    const cx = g.x + 2;
    for (const s of g.strokes)
      out.push(s.map(([x, y]) => {
        const xx = cx + (x - cx) * sc + dx, yy = y * sc + dy;
        return [(xx + yy * slant) * k, yy * k] as [number, number];
      }));
  });
  return { strokes: out, width: st.width * k };
}

// ---------------------------------------------------------------- the stamp
export interface StampOpts {
  x: number;
  y: number;
  w: number;
  h: number;
  t: number;
  rot?: number;
  color?: 'red' | 'ink' | 'blue' | string;
  border?: boolean;
  tool?: boolean;
  until?: number;
  seed?: number;
  /** font weight family for string content: 'display' (default) or 'mono' */
  face?: 'display' | 'mono';
  /** with tool: how high (cm) the wooden stamp hovers before and after the slam (10; lower keeps it out of low shots) */
  hover?: number;
  /** printing on a paper that lies on the page: its lift (paper.lift + a hair), or the impression lies UNDER that paper
   *  and nothing shows when the head lifts (sweep 8: PASSED, 32.2 s) */
  z?: number;
}
export interface Stamp {
  mesh: THREE.Mesh;
  tool?: THREE.Group;
  impact(t: number): number;
}
const STAMP_RED = '#C4161C';
const stampHex = (c?: string) => (c === undefined || c === 'red' ? STAMP_RED : c === 'ink' ? FT.ink : c === 'blue' ? '#2348A8' : c);

/** the least ink a stamp's strokes print with (0..1): uneven, but every letter whole */
const STAMP_INK_FLOOR = 0.78;
/** a rubber-stamp impression canvas: uneven ink (mottle, voids, a heavier rim), a doubled edge */
export function stampCanvas(content: string | HTMLCanvasElement, wcm: number, hcm: number, o: { color?: string; border?: boolean; seed?: number; face?: 'display' | 'mono'; id?: string } = {}) {
  const pxcm = 80;
  const W = Math.round(wcm * pxcm), H = Math.round(hcm * pxcm);
  const [art, a] = mkCanvas(W, H);
  a.fillStyle = '#000';
  a.strokeStyle = '#000';
  const pad = Math.min(W, H) * 0.08;
  if (o.border !== false) {
    a.lineWidth = Math.min(W, H) * 0.055;
    roundRect(a, pad, pad, W - 2 * pad, H - 2 * pad, Math.min(W, H) * 0.08);
    a.stroke();
  }
  if (typeof content === 'string') {
    const inner = o.border !== false ? pad * 2.2 : pad * 0.6;
    const r = fitText(a, content, { x: inner, y: inner, w: W - 2 * inner, h: H - 2 * inner }, { id: o.id ?? `try/stamp/${content.slice(0, 16)}`, family: o.face === 'mono' ? 'Martian Mono' : 'Big Shoulders Display', weight: o.face === 'mono' ? 500 : 900, maxSize: H, minSize: 8, tracking: 0.06, align: 'center', valign: 'middle', upper: true, lineHeight: 0.95 });
    drawFitted(a, r);
  } else a.drawImage(content, 0, 0, W, H);
  // ink the art unevenly
  const [cv, c] = mkCanvas(W, H);
  const seed = o.seed ?? 3;
  // the doubled edge: a faint second impression offset (the stamp rocked)
  c.globalAlpha = 0.28;
  c.drawImage(art, W * 0.006 + 1.5, -H * 0.006 - 1);
  c.globalAlpha = 1;
  c.drawImage(art, 0, 0);
  const img = c.getImageData(0, 0, W, H);
  const d = img.data;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      if (!d[i + 3]) continue;
      const m = vnoise2(x / 26, y / 26, seed) * 0.55 + vnoise2(x / 7, y / 7, seed + 1) * 0.3 + vnoise2(x / 2.2, y / 2.2, seed + 2) * 0.15;
      // a pressure gradient across the stamp (one side inks heavier)
      const press = 0.75 + 0.35 * (x / W) * (1 - 0.4 * (y / H)) + 0.12 * Math.sin(seed + y / H * 3);
      // (sweep 8: the mottle ate whole strokes, PASSED and FIX read as patches: it may thin the ink, never lose the letter)
      let k = STAMP_INK_FLOOR + (1 - STAMP_INK_FLOOR) * clamp01((m * press - 0.08) * 3.2);
      if (h2(x, y, seed + 3) > 0.985) k *= 0.35; // pinholes where the rubber missed
      d[i + 3] = Math.round(d[i + 3] * k);
    }
  c.putImageData(img, 0, 0);
  // colour it
  c.globalCompositeOperation = 'source-in';
  c.fillStyle = o.color ?? STAMP_RED;
  c.fillRect(0, 0, W, H);
  c.globalCompositeOperation = 'source-over';
  return cv;
}

/** the motion of a hand stamp coming down onto paper at tSlam (heights in cm) */
export function slam(t: number, tSlam: number, o: { hover?: number; fall?: number; hold?: number; lift?: number } = {}) {
  // (sweep 8: the head hung frozen at its hover height for 0.14 s, then dropped in 0.06 s; now one accelerating fall)
  const hover = o.hover ?? 10, fall = o.fall ?? 0.2, hold = o.hold ?? 0.12, lift = o.lift ?? 0.22;
  const a = t - tSlam;
  let height: number, show = 1;
  if (a < -fall) {
    height = hover;
    show = 0;
  } else if (a < 0) height = hover * (1 - Math.pow(seg(a, -fall, 0), 2.4));
  else if (a < hold) height = 0;
  else {
    const u = seg(a, hold, hold + lift);
    height = hover * Math.pow(u, 1.6);
    show = u < 1 ? 1 : 0;
  }
  const impact = a >= 0 ? Math.exp(-a / 0.09) : 0;
  const squash = a >= 0 && a < 0.1 ? Math.sin(Math.PI * (a / 0.1)) : 0;
  return { height, show, impact, squash, after: a };
}

function buildStampTool(w: number, h: number) {
  const g = new THREE.Group();
  const k = Math.min(1, h / 1.6) * 0.6;
  const rubber = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.25), new THREE.MeshStandardMaterial({ color: 0x3a1512, roughness: 0.8 }));
  rubber.position.z = 0.125;
  const foam = new THREE.Mesh(new THREE.BoxGeometry(w * 1.02, h * 1.02, 0.25), new THREE.MeshStandardMaterial({ color: 0x1c1a18, roughness: 0.95 }));
  foam.position.z = 0.375;
  const woodMat = new THREE.MeshPhysicalMaterial({ color: 0x9a6a3c, roughness: 0.45, clearcoat: 0.6, clearcoatRoughness: 0.3 });
  const mount = new THREE.Mesh(new THREE.BoxGeometry(w * 1.08, h * 1.12, 1.6), woodMat);
  mount.position.z = 1.3;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.6 * k, 0.9 * k, 3.2, 32), woodMat);
  neck.rotation.x = Math.PI / 2;
  neck.position.z = 3.6;
  const knob = new THREE.Mesh(new THREE.SphereGeometry(1.5 * k, 32, 20), woodMat);
  knob.scale.set(1, 1, 0.8);
  knob.position.z = 5.8;
  g.add(rubber, foam, mount, neck, knob);
  return g;
}

// ---------------------------------------------------------------- paper objects
/** a falling paper's drift (page cm at the top of a 10 cm fall): from up the page and a little left */
export const PAPER_FROM = [-2.5, 4] as const;
/** from the left, level with its landing spot: for a paper that lands just in front of a counter (the counters stand at
 *  the top of the page, so a fall from up the page sweeps through them) */
export const PAPER_FROM_SIDE = [-5.5, -0.4] as const;
export interface PaperOpts {
  x: number;
  y: number;
  w: number;
  h: number;
  rot?: number;
  t?: number;
  until?: number;
  drop?: number;
  /** how high above the page it starts falling (cm, default 10: lower it when the lens is close above the landing spot) */
  height?: number;
  /** where it drifts in from (page cm off its landing spot at the top of the fall, per 10 cm of height; default
   *  PAPER_FROM, from up the page). A paper landing just in front of a counter comes from the side instead
   *  (PAPER_FROM_SIDE), or its fall sweeps through the counter (sweep 7, lens A) */
  from?: readonly [number, number];
  /** how far it is turned in the paper's plane at the top of its fall (rad, default 0.4: its right end swings up the
   *  page). A wide slip in front of a counter turns the other way (−), or its right end swings in behind the counter */
  spin?: number;
  lift?: number;
  curl?: number;
  tape?: 'corners' | 'top' | 'none';
  stock?: 'newsprint' | 'card' | 'photo' | 'none';
  px?: number;
}
export interface Paper {
  group: THREE.Group;
  mesh: THREE.Mesh;
  tex: THREE.CanvasTexture;
  canvas: HTMLCanvasElement;
  /** its resting height above the sheet at its centre (cm): pass z: paper.lift + 0.003 to ink on it (use curl: 0) */
  lift: number;
  /** page-local point at card-local (u, v) in cm from its centre (its rotation applied) */
  at(u: number, v: number): [number, number];
}

/** a soft contact shadow texture (one, shared) */
let shadowTex: THREE.CanvasTexture | null = null;
function softShadow() {
  if (shadowTex) return shadowTex;
  const [cv, c] = mkCanvas(256, 256);
  c.filter = 'blur(18px)';
  c.fillStyle = '#000';
  c.fillRect(40, 40, 176, 176);
  c.filter = 'none';
  shadowTex = mkTexture(cv, false);
  return shadowTex;
}

// ---------------------------------------------------------------- the pen
function buildPen() {
  const g = new THREE.Group();
  const black = new THREE.MeshPhysicalMaterial({ color: 0x111214, roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.2 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xd8dade, metalness: 1, roughness: 0.18 });
  const red = new THREE.MeshStandardMaterial({ color: 0xb3141a, roughness: 0.4 });
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, z: number) => {
    const me = new THREE.Mesh(geo, m);
    me.rotation.x = Math.PI / 2;
    me.position.z = z;
    g.add(me);
    return me;
  };
  // the tip tube (0.35 mm), its cone, the barrel, the clip band, the cap end
  add(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 12), chrome, 0.45);
  add(new THREE.CylinderGeometry(0.09, 0.32, 1.3, 24), chrome, 1.55);
  add(new THREE.CylinderGeometry(0.42, 0.36, 2.6, 32), black, 3.5);
  add(new THREE.CylinderGeometry(0.43, 0.43, 0.25, 32), red, 4.9);
  add(new THREE.CylinderGeometry(0.44, 0.44, 7.5, 32), black, 8.8);
  add(new THREE.CylinderGeometry(0.38, 0.44, 0.6, 32), black, 12.8);
  const clip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 4.2), chrome);
  clip.position.set(0, 0.5, 10.4);
  g.add(clip);
  return g;
}

// ---------------------------------------------------------------- the lamp
function buildLamp() {
  const g = new THREE.Group();
  const enamel = new THREE.MeshPhysicalMaterial({ color: 0x2a2d31, roughness: 0.35, metalness: 0.3, clearcoat: 0.7 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x9aa0a6, metalness: 1, roughness: 0.3 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(8, 9, 2.2, 48), enamel);
  base.position.y = 1.1;
  g.add(base);
  const arm = (a: THREE.Vector3, b: THREE.Vector3) => {
    const d = b.clone().sub(a);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, d.length(), 16), steel);
    m.position.copy(a).addScaledVector(d, 0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    g.add(m);
  };
  const p0 = new THREE.Vector3(0, 2.2, 0), p1 = new THREE.Vector3(4, 38, 4), p2 = new THREE.Vector3(26, 46, 18);
  arm(p0, p1);
  arm(p0.clone().add(new THREE.Vector3(1.2, 0, 0)), p1.clone().add(new THREE.Vector3(1.2, 0, 0)));
  arm(p1, p2);
  arm(p1.clone().add(new THREE.Vector3(0, -1.2, 0)), p2.clone().add(new THREE.Vector3(0, -1.2, 0)));
  // the shade: an open cone pointing down toward the page
  const shade = new THREE.Group();
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 7.5, 9, 48, 1, true), new THREE.MeshPhysicalMaterial({ color: 0x2a2d31, roughness: 0.35, metalness: 0.3, clearcoat: 0.7, side: THREE.DoubleSide }));
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(2.4, 24, 16), new THREE.MeshBasicMaterial({ color: 0x000000 }));
  bulb.position.y = -2.5;
  const cap = new THREE.Mesh(new THREE.SphereGeometry(2.3, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), enamel);
  cap.position.y = 4.4;
  shade.add(cone, bulb, cap);
  shade.position.copy(p2);
  g.add(shade);
  return { group: g, shade, bulb: bulb.material as THREE.MeshBasicMaterial };
}

// ---------------------------------------------------------------- the page
export interface PageOpts {
  /** the lamp snaps on at this song time (default: always on) */
  lampOn?: number;
  /** show the lamp's body (default true) */
  lampBody?: boolean;
  /** the desk props (ruler, pencil; default true) */
  props?: boolean;
  /** a dimmer on the lamp (0..1 at song time t), e.g. to let a glow read */
  dim?: (t: number) => number;
  /** the 9:16 fill on the desk in front of the pad (DESK_APRON; default true) */
  apron?: boolean;
  /** the 9:16 fill as a pool on the desk all round the pad at time t, x the apron's own level (default: none;
   *  DESK_APRON.pool): for a shot that looks across the desk beside or beyond the pad (v3's SEARCH_ROOM_P) */
  deskPool?: (t: number) => number;
  /** the same pool in 16:9 (sweep 10 round 8, critic 8's AAA gap 3: the pad was an island between black sides in
   *  v2's last wides and the final's last shot); compiles the desk's fill even with `apron: false` */
  deskPoolL?: (t: number) => number;
}

// ---------------------------------------------------------------- the page as an image (art)
export interface PageArtOpts {
  /** canvas px per page cm (40 → 1200 × 1520) */
  px?: number;
  /** the binding holes: 'dark' (default), 'clear' (alpha 0) or a colour */
  holes?: 'dark' | 'clear' | string;
  /** artLayer tags to leave out (e.g. 'counters') */
  skip?: string[];
  /** redraw into this canvas (reused when its size matches) */
  canvas?: HTMLCanvasElement;
}
/** page cm → canvas px for art layers: x right, y up the page (S.y flips it), s = a length */
export interface PageArtSpace {
  px: number;
  W: number;
  H: number;
  x(x: number): number;
  y(y: number): number;
  s(cm: number): number;
}
interface ArtItem {
  key: number;
  seq: number;
  t?: number;
  until?: number;
  tag?: string;
  draw: (c: CanvasRenderingContext2D, S: PageArtSpace, t: number) => void;
}
/** move the canvas origin to page (x, y) with a page rotation (page y is up, canvas y is down) */
function placeCm(c: CanvasRenderingContext2D, S: PageArtSpace, x: number, y: number, rot: number) {
  c.translate(S.x(x), S.y(y));
  c.rotate(-rot);
}
/** a timed ink ribbon as 2D strokes up to time t (a faint bleed under a crisp line) */
function drawInkArt(c: CanvasRenderingContext2D, S: PageArtSpace, timed: PenSample[][], weight: number, hex: string, t: number) {
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.strokeStyle = hex;
  for (const [wk, a] of [[1.6, 0.18], [1, 0.92]] as const) {
    c.lineWidth = Math.max(0.6, S.s(weight) * wk);
    c.globalAlpha = a;
    c.beginPath();
    for (const s of timed) {
      if (!s.length || s[0].t > t) continue;
      c.moveTo(S.x(s[0].x), S.y(s[0].y));
      let i = 1;
      for (; i < s.length && s[i].t <= t; i++) c.lineTo(S.x(s[i].x), S.y(s[i].y));
      if (i < s.length && i > 0) {
        const a0 = s[i - 1], b0 = s[i];
        const u = seg(t, a0.t, b0.t);
        c.lineTo(S.x(a0.x + (b0.x - a0.x) * u), S.y(a0.y + (b0.y - a0.y) * u));
      } else if (s.length === 1) c.lineTo(S.x(s[0].x) + 0.5, S.y(s[0].y));
    }
    c.stroke();
  }
  c.restore();
}
/** a strip of masking tape (len × w cm) centred at page (x, y) */
function drawTapeArt(c: CanvasRenderingContext2D, S: PageArtSpace, tape: HTMLCanvasElement, x: number, y: number, len: number, w: number, rot: number) {
  c.save();
  placeCm(c, S, x, y, rot);
  c.drawImage(tape, -S.s(len) / 2, -S.s(w) / 2, S.s(len), S.s(w));
  c.restore();
}
/** the technical pen lying on the page (tip at x, y; barrel along rot), seen from above */
function drawPenArt(c: CanvasRenderingContext2D, S: PageArtSpace, x: number, y: number, rot: number) {
  c.save();
  placeCm(c, S, x, y, rot);
  c.shadowColor = 'rgba(20,14,8,0.45)';
  c.shadowBlur = S.s(0.3);
  c.shadowOffsetY = S.s(0.15);
  const seg2 = (x0: number, x1: number, r0: number, r1: number, fill: string | CanvasGradient) => {
    c.fillStyle = fill;
    c.beginPath();
    c.moveTo(S.s(x0), -S.s(r0));
    c.lineTo(S.s(x1), -S.s(r1));
    c.lineTo(S.s(x1), S.s(r1));
    c.lineTo(S.s(x0), S.s(r0));
    c.closePath();
    c.fill();
  };
  const barrel = c.createLinearGradient(0, -S.s(0.44), 0, S.s(0.44));
  barrel.addColorStop(0, '#2a2c30');
  barrel.addColorStop(0.3, '#55585e');
  barrel.addColorStop(0.45, '#141518');
  barrel.addColorStop(1, '#08090a');
  const chrome = c.createLinearGradient(0, -S.s(0.3), 0, S.s(0.3));
  chrome.addColorStop(0, '#9a9ea4');
  chrome.addColorStop(0.35, '#f2f3f5');
  chrome.addColorStop(1, '#5d6066');
  seg2(0, 0.9, 0.03, 0.03, chrome);
  seg2(0.9, 2.2, 0.09, 0.32, chrome);
  seg2(2.2, 4.8, 0.36, 0.42, barrel);
  seg2(4.8, 5.05, 0.43, 0.43, '#B3141A');
  seg2(5.05, 12.55, 0.44, 0.44, barrel);
  seg2(12.55, 13.1, 0.44, 0.38, barrel);
  c.shadowColor = 'transparent';
  c.fillStyle = chrome;
  c.fillRect(S.s(8.3), -S.s(0.55), S.s(4.2), S.s(0.16));
  c.restore();
}

interface Timed {
  obj: THREE.Object3D;
  t?: number;
  until?: number;
  fn?: (t: number) => void;
}

export class FtPage {
  /** the world: desk (y = 0), pad, lamp */
  readonly group = new THREE.Group();
  /** page-local space (cm): x right, y up the page, z out of the paper */
  readonly sheet = new THREE.Group();
  readonly pen: THREE.Group;
  readonly lampLight: THREE.SpotLight;
  readonly ambient: THREE.HemisphereLight;
  /** the walnut desk (y = 0): a section can light it on its own, e.g. the intro's lit desk band (deskLight) */
  desk!: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshPhysicalMaterial>;
  private uTime = { value: 0 };
  private timed: Timed[] = [];
  private envMats: THREE.MeshStandardMaterial[] = [];
  private top!: THREE.Mesh;
  private turnU = { value: 0 };
  private turnWin: [number, number] | null = null;
  private lampOnT: number;
  private lampBulb!: THREE.MeshBasicMaterial;
  private penPlan: ((t: number) => { pos: THREE.Vector3; yaw: number; tilt: number; show: boolean } | null)[] = [];
  private order = 0;
  private set!: PrintSet;
  private penShadow!: THREE.Mesh;
  /** everything on the page, for art(): each item draws itself in 2D (page cm → px) */
  private artItems: ArtItem[] = [];
  private artSeq = 0;
  private pushArt(key: number, it: Omit<ArtItem, 'key' | 'seq'>) {
    this.artItems.push({ ...it, key, seq: this.artSeq++ });
  }

  private constructor(readonly cin: Cinema, readonly opts: PageOpts) {
    this.lampOnT = opts.lampOn ?? -1e9;
    this.pen = buildPen();
    this.lampLight = LAMP_KEY.on ? new THREE.SpotLight(LAMP_COLOR, 0, 0, LAMP_KEY.angle, LAMP_KEY.penumbra, 1.8) : new THREE.SpotLight(LAMP_COLOR, 0, 0, 0.55, 0.95, 1.8);
    this.ambient = new THREE.HemisphereLight(0x8aa0c8, 0x1a120c, ROOM_AMBIENT);
  }

  static async create(cin: Cinema, opts: PageOpts = {}) {
    const p = new FtPage(cin, opts);
    p.set = await prints();
    p.build();
    return p;
  }

  private envMat<T extends THREE.MeshStandardMaterial>(m: T, k = 0.04) {
    // an explicit envMap: envMapIntensity only scales material.envMap (scene.environment ignores it)
    m.envMap = this.cin.envMap;
    m.envMapIntensity = k;
    m.userData.envBase = k;
    this.envMats.push(m);
    return m;
  }

  private build() {
    const S = this.set;
    // the desk
    S.wood.repeat.set(5, 5);
    S.woodBump.repeat.set(5, 5);
    const desk = new THREE.Mesh(
      new THREE.PlaneGeometry(300, 300),
      this.envMat(new THREE.MeshPhysicalMaterial({ map: S.wood, bumpMap: S.woodBump, bumpScale: 0.6, roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.4 }), 0.02),
    );
    desk.rotation.x = -Math.PI / 2;
    this.group.add(desk);
    this.desk = desk;
    if (DESK_APRON.on && (this.opts.apron !== false || (POOL_L.on && this.opts.deskPoolL))) {
      // the fill on the desk in front of the pad (9:16; update() sets its level): on this material only
      const A = DESK_APRON;
      const uApron = this.uApron;
      const uPool = this.uPool;
      desk.material.onBeforeCompile = (sh) => {
        sh.uniforms.uApron = uApron;
        sh.uniforms.uDeskPool = uPool;
        sh.vertexShader = 'varying vec2 vDeskP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vDeskP = vec2(position.x, -position.y);');
        sh.fragmentShader =
          'uniform float uApron;\nuniform float uDeskPool;\nvarying vec2 vDeskP;\n' +
          sh.fragmentShader.replace(
            '#include <emissivemap_fragment>',
            `#include <emissivemap_fragment>
            totalEmissiveRadiance += diffuseColor.rgb * vec3(${A.color[0].toFixed(3)}, ${A.color[1].toFixed(3)}, ${A.color[2].toFixed(3)}) * uApron * smoothstep(${A.z0.toFixed(1)}, ${A.z1.toFixed(1)}, vDeskP.y) * (1.0 - smoothstep(${A.x0.toFixed(1)}, ${A.x1.toFixed(1)}, abs(vDeskP.x)));
            totalEmissiveRadiance += diffuseColor.rgb * vec3(${A.color[0].toFixed(3)}, ${A.color[1].toFixed(3)}, ${A.color[2].toFixed(3)}) * uDeskPool * (1.0 - smoothstep(${A.pool.r0.toFixed(1)}, ${A.pool.r1.toFixed(1)}, length(vDeskP)));`,
          );
      };
      desk.material.customProgramCacheKey = () => 'ft-desk-apron';
    }

    // the pad: edges (stacked sheets), the sheet beneath, the top sheet
    const edgeMat = this.envMat(new THREE.MeshStandardMaterial({ map: S.edge, roughness: 0.95 }));
    const padH = PAGE.padT;
    const sides: [number, number, number, number, number][] = [
      [0, padH / 2, PAGE.h / 2, PAGE.w, 0],
      [0, padH / 2, -PAGE.h / 2, PAGE.w, Math.PI],
      [PAGE.w / 2, padH / 2, 0, PAGE.h, Math.PI / 2],
      [-PAGE.w / 2, padH / 2, 0, PAGE.h, -Math.PI / 2],
    ];
    for (const [x, y, z, L, ry] of sides) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(L, padH), edgeMat);
      m.position.set(x, y, z);
      m.rotation.y = ry;
      this.group.add(m);
    }
    // the cardboard back peeking out beneath
    const board = new THREE.Mesh(new THREE.BoxGeometry(PAGE.w + 0.3, 0.12, PAGE.h + 0.3), this.envMat(new THREE.MeshStandardMaterial({ color: 0x5e4c38, roughness: 0.9 })));
    board.position.y = 0.06;
    this.group.add(board);
    const under = new THREE.Mesh(
      new THREE.PlaneGeometry(PAGE.w, PAGE.h),
      this.envMat(new THREE.MeshStandardMaterial({ map: S.under, roughness: 0.92, alphaTest: 0.5, bumpMap: S.fibre, bumpScale: 0.25 })),
    );
    under.rotation.x = -Math.PI / 2;
    under.position.y = padH - 0.02;
    this.group.add(under);

    this.sheet.rotation.x = -Math.PI / 2;
    this.sheet.position.y = padH;
    this.group.add(this.sheet);

    S.fibre.repeat.set(PAGE.w / 2.5, PAGE.h / 2.5);
    const topGeo = new THREE.PlaneGeometry(PAGE.w, PAGE.h, 150, 190);
    const P = topGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < P.count; i++) P.setZ(i, warpZ(P.getX(i), P.getY(i)));
    topGeo.computeVertexNormals();
    const topMat = this.envMat(new THREE.MeshStandardMaterial({ map: S.map, roughness: 0.9, alphaTest: 0.5, bumpMap: S.fibre, bumpScale: 0.35, side: THREE.DoubleSide }));
    this.installTurn(topMat);
    this.top = new THREE.Mesh(topGeo, topMat);
    this.sheet.add(this.top);

    // the wire-o binding: a double loop of steel wire through every hole, round the top edge
    const wire = new THREE.MeshStandardMaterial({ color: 0xb9bcc2, metalness: 1, roughness: 0.28 });
    const loops: THREE.BufferGeometry[] = [];
    const R = 0.62;
    for (const x of holeXs())
      for (const dx of [-0.09, 0.09]) {
        const pts: THREE.Vector3[] = [];
        for (let a = -0.9; a <= Math.PI * 1.55; a += 0.12) pts.push(new THREE.Vector3(x + dx, PAGE.holesY + 0.0 + Math.sin(a) * R * 0.95, -padH / 2 + Math.cos(a) * R));
        loops.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.045, 8, false));
      }
    const binding = new THREE.Mesh(mergeGeos(loops), wire);
    this.sheet.add(binding);

    // the lamp and its light
    const lamp = buildLamp();
    this.lampBulb = lamp.bulb;
    lamp.group.position.set(-44, 0, -34);
    lamp.group.rotation.y = 0.55;
    if (this.opts.lampBody === false) lamp.group.visible = false;
    this.group.add(lamp.group);
    lamp.group.updateMatrixWorld(true);
    const bulbW = new THREE.Vector3();
    lamp.shade.localToWorld(bulbW.set(0, -2.5, 0));
    this.lampLight.position.copy(bulbW);
    this.lampLight.target.position.set(1, 0, 1);
    if (LAMP_KEY.on) {
      this.lampLight.target.position.set(LAMP_KEY.aim[0], LAMP_KEY.aim[1], LAMP_KEY.aim[2]);
      if (LAMP_KEY.shadow.on) {
        const sh = this.lampLight.shadow;
        this.lampLight.castShadow = true;
        sh.mapSize.set(LAMP_KEY.shadow.map, LAMP_KEY.shadow.map);
        sh.camera.near = 8;
        sh.camera.far = 180;
        sh.bias = LAMP_KEY.shadow.bias;
        sh.normalBias = LAMP_KEY.shadow.normalBias;
        sh.radius = LAMP_KEY.shadow.radius;
        // the pad's own surfaces take the lamp's shadows; the sheet beneath (flat, hidden under the top sheet) throws the pad's
        for (const m of [desk, board, under, this.top]) m.receiveShadow = true;
        under.castShadow = true;
        board.castShadow = true;
      }
    }
    this.group.add(this.lampLight, this.lampLight.target, this.ambient);
    // aim the shade at the page
    lamp.shade.lookAt(lamp.group.worldToLocal(new THREE.Vector3(1, 0, 1)).add(new THREE.Vector3(0, 0, 0)));
    lamp.shade.rotateX(-Math.PI / 2);

    // desk props: a steel rule and a pencil, right of the pad
    if (this.opts.props !== false) {
      const rule = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.08, 31), new THREE.MeshStandardMaterial({ map: mkTexture(drawRule()), color: 0xffffff, metalness: 1, roughness: 0.34 }));
      rule.position.set(PAGE.w / 2 + 4.2, 0.04, 2);
      rule.rotation.y = 0.06;
      const pencil = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 17.5, 6), this.envMat(new THREE.MeshStandardMaterial({ color: 0x2f3a2f, roughness: 0.5 })));
      pencil.rotation.z = Math.PI / 2;
      pencil.rotation.y = -0.4;
      pencil.position.set(PAGE.w / 2 + 8, 0.36, 11);
      this.group.add(rule, pencil);
      this.pencilMat = pencil.material as THREE.MeshStandardMaterial;
      if (LAMP_KEY.on && LAMP_KEY.shadow.on) {
        rule.castShadow = pencil.castShadow = true;
        rule.receiveShadow = true;
      }
    }

    // the pen (hidden unless planned), and the soft shadow it lays on the paper when it lies there
    this.pen.visible = false;
    this.sheet.add(this.pen);
    this.penShadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: softShadow(), transparent: true, opacity: 0.5, depthWrite: false, color: 0x000000 }));
    this.penShadow.renderOrder = 1;
    this.penShadow.visible = false;
    this.sheet.add(this.penShadow);
  }

  /** the page turn: the top sheet curls up round a moving axis from its bottom-right corner */
  private installTurn(m: THREE.MeshStandardMaterial) {
    const uTurn = this.turnU;
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTurn = uTurn;
      sh.vertexShader = 'uniform float uTurn;\n' + sh.vertexShader.replace(
        '#include <begin_vertex>',
        /* glsl */ `#include <begin_vertex>
        if (uTurn > 0.0) {
          // the fold axis sweeps from the bottom-right corner to beyond the top-left, diagonally
          vec2 dir = normalize(vec2(-0.62, 0.78));
          vec2 c0 = vec2(${(PAGE.w / 2).toFixed(2)}, ${(-PAGE.h / 2).toFixed(2)});
          float span = ${(Math.hypot(PAGE.w, PAGE.h) * 1.15).toFixed(2)};
          float d = dot(transformed.xy - c0, dir);
          float front = uTurn * span * 1.6;
          float R = 2.5 + 3.0 * uTurn;
          float s = front - d;
          if (s > 0.0) {
            float ang = s / R;
            vec2 base = transformed.xy + dir * s;
            float lift = R - R * cos(min(ang, 3.14159));
            float back = ang < 3.14159 ? R * sin(ang) : -(s - 3.14159 * R);
            transformed.xy = base - dir * back;
            transformed.z += lift + max(0.0, s - 3.14159 * R) * 0.35 * uTurn;
          }
        }`,
      );
    };
    m.customProgramCacheKey = () => 'ft-page-top';
  }

  // ------------------------------------------------------------ anchors and framings
  /** world point of page-local (x, y, z above the cockled sheet) */
  point(x: number, y: number, z = 0, out = new THREE.Vector3()) {
    this.group.updateMatrixWorld();
    return this.sheet.localToWorld(out.set(x, y, warpZ(x, y) + z));
  }

  framing(name: 'page' | 'left' | 'right' | 'line' | 'lineDown' | 'header' | 'top' | 'counterL' | 'counterR', portrait = false) {
    const P = (x: number, y: number, z: number) => this.point(x, y, z);
    // the camera stands in front (page -y) and above (page +z)
    const F: Record<string, { tgt: [number, number, number]; off: [number, number, number]; fov: number; pOff?: [number, number, number]; pFov?: number }> = {
      page: { tgt: [0, -1, 0], off: [0, -30, 52], fov: 38, pOff: [0, -34, 74], pFov: 44 },
      left: { tgt: [-7.25, -3.5, 0], off: [1.5, -16, 26], fov: 36, pOff: [0.5, -20, 34], pFov: 46 },
      right: { tgt: [7.25, -3.5, 0], off: [-1.5, -16, 26], fov: 36, pOff: [-0.5, -20, 34], pFov: 46 },
      line: { tgt: [0, 2, 0], off: [0, -28, 9], fov: 34, pOff: [0, -30, 12], pFov: 50 },
      lineDown: { tgt: [0, -4, 0], off: [0, -6, 22], fov: 40, pOff: [0, -8, 30], pFov: 56 },
      header: { tgt: [-2, 16.2, 0], off: [0, -9, 12], fov: 36, pOff: [0, -12, 18], pFov: 50 },
      top: { tgt: [0, 11.8, 1.5], off: [0, -16, 15], fov: 38, pOff: [0, -20, 22], pFov: 52 },
      counterL: { tgt: [-7.25, 10.3, 1.6], off: [0, -11, 6], fov: 30, pOff: [0, -12, 8], pFov: 44 },
      counterR: { tgt: [7.25, 10.3, 1.6], off: [0, -11, 6], fov: 30, pOff: [0, -12, 8], pFov: 44 },
    };
    const f = F[name];
    const o = portrait && f.pOff ? f.pOff : f.off;
    const tgt = P(f.tgt[0], f.tgt[1], f.tgt[2]);
    const pos = P(f.tgt[0] + o[0], f.tgt[1] + o[1], f.tgt[2] + o[2]);
    return { pos, target: tgt, fov: portrait ? f.pFov ?? f.fov : f.fov };
  }

  // ------------------------------------------------------------ content
  ink(src: string | Strokes, o: InkOpts): Ink {
    const size = o.size ?? 0.6;
    let strokes: [number, number][][];
    let width = 0;
    if (typeof src === 'string') {
      const ls = letterStrokes(src, size, { slant: o.slant, jitter: o.jitter, tracking: o.tracking, seed: this.order + 1 });
      strokes = ls.strokes;
      width = ls.width;
      const ax = o.align === 'center' ? -width / 2 : o.align === 'right' ? -width : 0;
      strokes = strokes.map((s) => s.map(([x, y]) => [x + ax, y] as [number, number]));
    } else strokes = src.map((s) => s.slice());
    const rot = o.rot ?? 0, cr = Math.cos(rot), sr = Math.sin(rot);
    const ox = o.x ?? 0, oy = o.y ?? 0;
    strokes = strokes.map((s) => resample(s.map(([x, y]) => [ox + x * cr - y * sr, oy + x * sr + y * cr] as [number, number]), 0.04));
    const timed = timeStrokes(strokes, o.t0, o.t1, o.liftCost ?? 0.35);
    const weight = o.weight ?? 0.045;
    const zl = 0.004 + (o.z ?? 0) + 0.0004 * (o.order ?? this.order++);
    const geo = ribbonGeometry(timed, weight, zl);
    const mat = inkMaterial(inkHex(o.color), this.uTime, o.until);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = 2;
    mesh.frustumCulled = false;
    this.sheet.add(mesh);
    const artHex = inkHex(o.color);
    this.pushArt(o.t0, { t: o.t0, until: o.until, draw: (c, S, t) => drawInkArt(c, S, timed, weight, artHex, t) });
    const flat = timed.flat();
    const penAt = (t: number) => {
      if (!flat.length) return { x: ox, y: oy, down: false, active: false };
      if (t <= flat[0].t) return { x: flat[0].x, y: flat[0].y, down: false, active: t >= o.t0 - 0.0001 && t <= o.t1 };
      // find the stroke and sample
      for (let si = 0; si < timed.length; si++) {
        const s = timed[si];
        if (t < s[0].t) {
          const a = timed[si - 1][timed[si - 1].length - 1], b = s[0];
          const u = seg(t, a.t, b.t);
          return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, down: false, active: true };
        }
        if (t <= s[s.length - 1].t) {
          let lo = 0, hi = s.length - 1;
          while (hi - lo > 1) {
            const mid = (lo + hi) >> 1;
            if (s[mid].t <= t) lo = mid;
            else hi = mid;
          }
          const u = seg(t, s[lo].t, s[hi].t);
          return { x: s[lo].x + (s[hi].x - s[lo].x) * u, y: s[lo].y + (s[hi].y - s[lo].y) * u, down: true, active: true };
        }
      }
      const e = flat[flat.length - 1];
      return { x: e.x, y: e.y, down: false, active: false };
    };
    return { t0: o.t0, t1: o.t1, width, mesh, penAt };
  }

  /** `only`: the fields written in [t0, t1] (shared by length); the others are already filled in (written at -20) */
  writeHeader(t0: number, t1: number, only?: readonly (keyof typeof HEADER)[]) {
    const vals: [keyof typeof HEADER, string][] = [
      ['project', splitLabel(SHARED.header.project)[1]],
      ['date', FT_PAGE.date],
      ['witnessed', splitLabel(SHARED.header.witnessed)[1]],
      ['page', FT_PAGE.pageNo],
    ];
    const live = (k: keyof typeof HEADER) => !only || only.includes(k);
    // share the window by length
    const total = vals.reduce((a, [k, v]) => a + (live(k) ? v.length + 3 : 0), 0);
    let acc = 0;
    const out: Ink[] = [];
    for (const [k, v] of vals) {
      const f = HEADER[k];
      let a = -20, b = -19.9;
      if (live(k)) {
        a = t0 + ((t1 - t0) * acc) / total;
        acc += v.length + 3;
        b = t0 + ((t1 - t0) * (acc - 3)) / total;
      }
      // fit the value to its rule
      const room = f.rule.x1 - f.rule.x0 - 0.3;
      let size = 0.5;
      const w = letterStrokes(v, size).width;
      if (w > room) size *= room / w;
      out.push(this.ink(v, { x: f.rule.x0 + 0.15, y: f.y + 0.1, size, t0: a, t1: b, weight: 0.07, slant: 0.1 })); // (0.05 read pale grey in the wides: the film's two jokes)
    }
    return out;
  }

  stamp(content: string | HTMLCanvasElement, o: StampOpts): Stamp {
    const color = stampHex(o.color);
    const cv = stampCanvas(content, o.w, o.h, { color, border: o.border, seed: o.seed ?? this.order + 7, face: o.face });
    const tex = mkTexture(cv);
    const mat = new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    this.envMat(mat, 0.04);
    const geo = new THREE.PlaneGeometry(o.w, o.h, 16, 8);
    const rot = o.rot ?? 0;
    const P = geo.attributes.position as THREE.BufferAttribute;
    // (`z`: printing on a paper that lies on the page, the impression stands on that paper, not on the page under it)
    const zl = (o.z ?? 0) + 0.006 + 0.0004 * this.order++;
    for (let i = 0; i < P.count; i++) {
      const lx = P.getX(i), ly = P.getY(i);
      const x = o.x + lx * Math.cos(rot) - ly * Math.sin(rot), y = o.y + lx * Math.sin(rot) + ly * Math.cos(rot);
      P.setXYZ(i, x, y, warpZ(x, y) + zl);
    }
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = 3;
    this.sheet.add(mesh);
    this.pushArt(o.t, {
      t: o.t,
      until: o.until,
      draw: (c, S, t) => {
        c.save();
        c.globalAlpha = 0.55 + 0.45 * seg(t, o.t, o.t + 0.08);
        c.globalCompositeOperation = 'multiply';
        placeCm(c, S, o.x, o.y, rot);
        c.drawImage(cv, -S.s(o.w) / 2, -S.s(o.h) / 2, S.s(o.w), S.s(o.h));
        c.restore();
      },
    });
    const st: Stamp = { mesh, impact: (t: number) => slam(t, o.t).impact };
    let tool: THREE.Group | undefined;
    if (o.tool) {
      tool = buildStampTool(o.w, o.h);
      this.sheet.add(tool);
      st.tool = tool;
    }
    this.timed.push({
      obj: mesh,
      fn: (t) => {
        const on = t >= o.t && (o.until === undefined || t < o.until);
        mesh.visible = on;
        // the ink lands with the press: a quick soak to full
        mat.opacity = on ? 0.55 + 0.45 * seg(t, o.t, o.t + 0.08) : 0;
        if (tool) {
          const s = slam(t, o.t, { hover: o.hover });
          tool.visible = s.show > 0;
          tool.position.set(o.x, o.y, warpZ(o.x, o.y) + (o.z ?? 0) + 0.01 + s.height - 0.06 * s.squash);
          tool.rotation.set(0.25 * clamp01(s.height / 10), 0, rot);
        }
      },
    });
    return st;
  }

  tape(o: { x: number; y: number; len: number; w?: number; rot?: number; t?: number; until?: number; z?: number }) {
    const w = o.w ?? 1.9;
    const geo = new THREE.PlaneGeometry(o.len, w, 8, 2);
    const rot = o.rot ?? 0;
    const P = geo.attributes.position as THREE.BufferAttribute;
    const zl = (o.z ?? 0.05) + 0.0004 * this.order++;
    for (let i = 0; i < P.count; i++) {
      const lx = P.getX(i), ly = P.getY(i);
      const x = o.x + lx * Math.cos(rot) - ly * Math.sin(rot), y = o.y + lx * Math.sin(rot) + ly * Math.cos(rot);
      P.setXYZ(i, x, y, warpZ(x, y) + zl);
    }
    const mat = this.envMat(new THREE.MeshStandardMaterial({ map: this.set.tape, transparent: true, roughness: 0.75, depthWrite: false }), 0.04);
    const tapeCv = this.set.tape.image as HTMLCanvasElement;
    this.pushArt(o.t ?? -1e9, { t: o.t, until: o.until, draw: (c, S) => drawTapeArt(c, S, tapeCv, o.x, o.y, o.len, w, rot) });
    const m = new THREE.Mesh(geo, mat);
    m.renderOrder = 5;
    this.sheet.add(m);
    if (o.t !== undefined || o.until !== undefined) this.timed.push({ obj: m, t: o.t, until: o.until });
    return m;
  }

  paper(src: HTMLCanvasElement | ((c: CanvasRenderingContext2D, w: number, h: number) => void), o: PaperOpts): Paper {
    const pxcm = o.px ?? 60;
    let cv: HTMLCanvasElement;
    if (typeof src === 'function') {
      const [c2, c] = mkCanvas(o.w * pxcm, o.h * pxcm);
      src(c, c2.width, c2.height);
      cv = c2;
    } else cv = src;
    if (o.stock && o.stock !== 'none') addStock(cv, o.stock);
    const tex = mkTexture(cv);
    const curl = o.curl ?? 0.15;
    const geo = new THREE.PlaneGeometry(o.w, o.h, 24, 24);
    const P = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < P.count; i++) {
      const u = P.getX(i) / (o.w / 2), v = P.getY(i) / (o.h / 2);
      P.setZ(i, curl * (u * u * 0.6 + Math.max(0, -v) ** 2 * 0.8));
    }
    geo.computeVertexNormals();
    const mat = this.envMat(new THREE.MeshStandardMaterial({ map: tex, roughness: o.stock === 'photo' ? 0.35 : 0.88, side: THREE.DoubleSide }), 0.04);
    mat.bumpMap = this.set.fibre;
    mat.bumpScale = 0.25;
    const mesh = new THREE.Mesh(geo, mat);
    const group = new THREE.Group();
    group.add(mesh);
    // contact shadow under it
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(o.w * 1.25, o.h * 1.25), new THREE.MeshBasicMaterial({ map: softShadow(), transparent: true, opacity: 0.35, depthWrite: false, color: 0x000000 }));
    sh.renderOrder = 1;
    this.sheet.add(sh);
    const tapes: THREE.Mesh[] = [];
    if ((o.tape ?? 'corners') !== 'none') {
      const corners = (o.tape ?? 'corners') === 'top' ? [[0, 1]] : [[-1, 1], [1, 1], [-1, -1], [1, -1]];
      for (const [sx, sy] of corners) {
        const tg = new THREE.PlaneGeometry(o.tape === 'top' ? o.w * 0.45 : 3.2, 1.5);
        const tm = new THREE.Mesh(tg, this.envMat(new THREE.MeshStandardMaterial({ map: this.set.tape, transparent: true, roughness: 0.75, depthWrite: false }), 0.04));
        tm.position.set(sx * (o.w / 2 - (o.tape === 'top' ? 0 : 0.4)), sy * (o.h / 2 - 0.1), 0.06);
        tm.rotation.z = o.tape === 'top' ? 0.02 : sx * sy * -0.75 + (h2(sx, sy, this.order) - 0.5) * 0.25;
        tm.renderOrder = 6;
        group.add(tm);
        tapes.push(tm);
      }
    }
    this.sheet.add(group);
    const rot = o.rot ?? 0;
    {
      // art(): the paper with a thin lifted-edge shadow, then its tape (card-local positions, as in 3D)
      const tapeCv = this.set.tape.image as HTMLCanvasElement;
      const tapeArt = tapes.map((tm) => ({ u: tm.position.x, v: tm.position.y, len: (tm.geometry as THREE.PlaneGeometry).parameters.width, rot: tm.rotation.z }));
      this.pushArt(o.t ?? -1e9, {
        t: o.t,
        until: o.until,
        draw: (c, S) => {
          c.save();
          placeCm(c, S, o.x, o.y, rot);
          c.shadowColor = 'rgba(20,14,8,0.42)';
          c.shadowBlur = S.s(0.22);
          c.shadowOffsetX = S.s(0.06);
          c.shadowOffsetY = S.s(0.1);
          c.drawImage(cv, -S.s(o.w) / 2, -S.s(o.h) / 2, S.s(o.w), S.s(o.h));
          c.restore();
          const cr = Math.cos(rot), sr = Math.sin(rot);
          for (const tp of tapeArt) drawTapeArt(c, S, tapeCv, o.x + tp.u * cr - tp.v * sr, o.y + tp.u * sr + tp.v * cr, tp.len, 1.5, rot + tp.rot);
        },
      });
    }
    const lift = (o.lift ?? 0.02) + 0.01 * this.order++;
    const drop = o.drop ?? 0.45;
    this.timed.push({
      obj: group,
      fn: (t) => {
        const on = (o.t === undefined || t >= o.t - drop) && (o.until === undefined || t < o.until);
        group.visible = on;
        sh.visible = on;
        if (!on) return;
        // falling onto the page: it drifts down in a swoop and settles, tape slaps on after
        const u = o.t === undefined ? 1 : seg(t, o.t - drop, o.t);
        const fall = 1 - u * u;
        const settle = o.t === undefined ? 0 : t > o.t ? Math.exp(-(t - o.t) / 0.08) * Math.sin((t - o.t) * 40) * 0.08 : 0;
        const hf = (o.height ?? 10) / 10;
        const [fx, fy] = o.from ?? PAPER_FROM;
        const z = warpZ(o.x, o.y) + lift + fall * 10 * hf + Math.abs(settle);
        group.position.set(o.x + fall * fx * hf, o.y + fall * fy * hf, z);
        group.rotation.set(fall * 0.5, -fall * 0.3, rot + fall * (o.spin ?? 0.4));
        for (const tm of tapes) tm.visible = o.t === undefined || t >= o.t + 0.12;
        sh.position.set(o.x + fall * fx * 0.48, o.y + fall * fy * 0.5, warpZ(o.x, o.y) + 0.003);
        sh.rotation.z = rot;
        (sh.material as THREE.MeshBasicMaterial).opacity = 0.32 * (1 - fall * 0.7);
        sh.scale.setScalar(1 + fall * 0.6);
      },
    });
    const cr = Math.cos(rot), sr = Math.sin(rot);
    return { group, mesh, tex, canvas: cv, lift, at: (u: number, v: number) => [o.x + u * cr - v * sr, o.y + u * sr + v * cr] as [number, number] };
  }

  /** the pen rides an Ink while it draws */
  penFollow(ink: Ink, o: { lead?: number; tail?: number } = {}) {
    const lead = o.lead ?? 0.25, tail = o.tail ?? 0.35;
    this.penPlan.push((t) => {
      if (t < ink.t0 - lead || t > ink.t1 + tail) return null;
      const p = ink.penAt(Math.min(Math.max(t, ink.t0), ink.t1));
      const away = t < ink.t0 ? seg(t, ink.t0 - lead, ink.t0) : t > ink.t1 ? 1 - seg(t, ink.t1, ink.t1 + tail) : 1;
      const lift = (p.down ? 0 : 0.35) + (1 - away) * 8;
      const pos = new THREE.Vector3(p.x, p.y, warpZ(p.x, p.y) + lift);
      return { pos, yaw: -0.5, tilt: 0.5, show: true };
    });
  }

  /** take n stacking slots without drawing anything (a removed mark's slots, so the marks after it don't move) */
  skip(n = 1) {
    this.order += n;
  }

  /** the pen lies on the page (no hand) from t */
  penRest(x: number, y: number, rot: number, t: number, until = Infinity) {
    this.pushArt(t, { t, until, draw: (c, S) => drawPenArt(c, S, x, y, rot) });
    this.penPlan.push((tt) => (tt >= t && tt < until ? { pos: new THREE.Vector3(x, y, warpZ(x, y) + 0.44), yaw: rot, tilt: -1, show: true } : null));
  }

  /** turn the top sheet away (t0 → t0 + dur) */
  turn(t0: number, dur: number) {
    this.turnWin = [t0, dur];
  }

  // ------------------------------------------------------------ the page as an image
  /**
   * The page's art at song time t, as a flat 2D canvas: the printed sheet (paper, the grid, THE GAP with
   * BEFORE | AFTER, the header form), then everything on it in the order it arrived (ink up to t, stamps
   * that have landed, paper objects with their tape and a lifted-edge shadow, tape, the resting pen, and
   * any artLayer()). Use it for a photocopy (B's scan, E's final) or a print. Page orientation: the
   * header at the top, THE GAP at the centre column; the canvas is PAGE.w × PAGE.h (30 × 38) × px.
   * o = { px (px per cm, 40 → 1200 × 1520), holes ('dark' (default: the binding holes read dark) | 'clear'
   *       (alpha 0) | '#hex'), skip (tags to leave out, e.g. ['counters']), canvas (redraw into this one) }
   */
  art(t: number, o: PageArtOpts = {}): HTMLCanvasElement {
    const px = o.px ?? 40;
    const W = Math.round(PAGE.w * px), H = Math.round(PAGE.h * px);
    let cv = o.canvas;
    if (!cv || cv.width !== W || cv.height !== H) cv = mkCanvas(W, H)[0];
    const c = cv.getContext('2d')!;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, W, H);
    const holes = o.holes ?? 'dark';
    if (holes !== 'clear') {
      c.fillStyle = holes === 'dark' ? '#17130F' : holes;
      c.fillRect(0, 0, W, H);
    }
    const turned = this.turnWin && t >= this.turnWin[0] + this.turnWin[1];
    const base = (turned ? this.set.under : this.set.map).image as HTMLCanvasElement;
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = 'high';
    // the sheet's binding holes are alpha 0 in its print: the fill above shows through them
    c.drawImage(base, 0, 0, W, H);
    const S: PageArtSpace = { px, W, H, x: (x) => (x + PAGE.w / 2) * px, y: (y) => (PAGE.h / 2 - y) * px, s: (cm) => cm * px };
    const items = this.artItems.filter((it) => (it.t === undefined || t >= it.t) && (it.until === undefined || t < it.until) && !(it.tag && o.skip?.includes(it.tag)));
    items.sort((a, b) => a.key - b.key || a.seq - b.seq);
    for (const it of items) it.draw(c, S, t);
    c.restore();
    return cv;
  }

  /** art(t, o) as a CanvasTexture (sRGB, mipmapped) */
  artTexture(t: number, o: PageArtOpts = {}) {
    return mkTexture(this.art(t, o));
  }

  /**
   * Add your own 2D drawing to art() for something you built in 3D on the page (a book, a prop, a glow):
   * draw(c, S, t) in page cm through S.x(x), S.y(y), S.s(len) (canvas px). It stacks by arrival time `t`
   * (default: there from the start); `until` hides it; `tag` lets art({ skip }) leave it out.
   */
  artLayer(draw: (c: CanvasRenderingContext2D, S: PageArtSpace, t: number) => void, o: { t?: number; until?: number; tag?: string } = {}) {
    this.pushArt(o.t ?? -1e9, { t: o.t, until: o.until, tag: o.tag, draw });
    return this;
  }

  /** the lamp's level 0..1 at t (a filament flicker as it snaps on) */
  lamp(t: number) {
    const a = t - this.lampOnT;
    if (a < 0) return 0;
    if (a < 0.03) return 0.6;
    if (a < 0.06) return 0.15;
    if (a < 0.09) return 1.1;
    if (a < 0.12) return 0.7;
    return 1 - 0.02 * Math.exp(-(a - 0.12) / 0.3);
  }

  /**
   * Bind the room's reflections to the lamp: every standard material under the page's world (counters, props,
   * the hand, your own meshes) gets an explicit envMap whose strength follows the lamp (ENV_ADOPT × its own
   * envMapIntensity). Runs once on the first update(); call it again for meshes added later.
   */
  adoptEnv(root: THREE.Object3D = this.group) {
    root.traverse((o) => {
      const mats = (o as THREE.Mesh).material;
      if (!mats) return;
      for (const m of Array.isArray(mats) ? mats : [mats]) {
        const sm = m as THREE.MeshStandardMaterial;
        if (!(sm as { isMeshStandardMaterial?: boolean }).isMeshStandardMaterial || sm.userData.envBase !== undefined) continue;
        sm.envMap = this.cin.envMap;
        sm.userData.envBase = sm.envMapIntensity * ENV_ADOPT;
        this.envMats.push(sm);
      }
    });
  }
  private adopted = false;
  /** the desk fill's level (DESK_APRON) */
  private uApron = { value: 0 };
  private uPool = { value: 0 };
  private pencilMat: THREE.MeshStandardMaterial | null = null;

  update(t: number) {
    if (!this.adopted) {
      this.adopted = true;
      this.adoptEnv();
    }
    this.uTime.value = t;
    const L = this.lamp(t) * (this.opts.dim ? this.opts.dim(t) : 1);
    this.lampLight.intensity = LAMP_INTENSITY * L * (LAMP_KEY.on ? LAMP_KEY.gain : 1);
    this.lampBulb.color.setRGB(4 * L, 3.3 * L, 2.4 * L);
    const env = 0.25 + 0.75 * L;
    for (const m of this.envMats) m.envMapIntensity = (m.userData.envBase ?? 0.1) * env;
    this.ambient.intensity = ROOM_AMBIENT * (0.4 + 0.6 * L);
    this.uApron.value = this.cin.portrait && this.opts.apron !== false ? DESK_APRON.gain * L : 0;
    const pool = this.cin.portrait ? this.opts.deskPool : POOL_L.on ? this.opts.deskPoolL : undefined;
    this.uPool.value = pool ? DESK_APRON.gain * L * pool(t) : 0;
    // 16:9's pool also lights the pencil lying on the walnut (PENCIL_POOL), so it is not a flat black bar on a lit desk
    if (this.pencilMat && PENCIL_POOL.on && !this.cin.portrait) this.pencilMat.emissive.setRGB(PENCIL_POOL.color[0], PENCIL_POOL.color[1], PENCIL_POOL.color[2]).multiplyScalar(PENCIL_POOL.gain * this.uPool.value);
    for (const it of this.timed) {
      if (it.fn) it.fn(t);
      else it.obj.visible = (it.t === undefined || t >= it.t) && (it.until === undefined || t < it.until);
    }
    // the turn
    if (this.turnWin) {
      const [t0, d] = this.turnWin;
      const u = seg(t, t0, t0 + d);
      this.turnU.value = u * u * (3 - 2 * u);
      this.top.visible = u < 1;
    }
    // the pen
    let pose = null;
    for (const f of this.penPlan) {
      pose = f(t);
      if (pose) break;
    }
    this.pen.visible = !!pose;
    this.penShadow.visible = !!pose && pose.tilt < 0;
    if (pose) {
      this.pen.position.copy(pose.pos);
      if (pose.tilt < 0) {
        // lying flat: barrel along the page, rolled onto its clip side
        this.pen.rotation.set(0, Math.PI / 2, pose.yaw, 'ZYX');
        // its shadow: a soft bar under the barrel, nudged away from the lamp (it stands behind-left)
        const c = Math.cos(pose.yaw), sn = Math.sin(pose.yaw);
        this.penShadow.position.set(pose.pos.x + c * 6.8 + 0.25, pose.pos.y + sn * 6.8 - 0.35, warpZ(pose.pos.x + c * 6.8, pose.pos.y + sn * 6.8) + 0.004);
        this.penShadow.rotation.set(0, 0, pose.yaw);
        this.penShadow.scale.set(17, 2.4, 1);
      } else {
        this.pen.rotation.set(0, 0, 0);
        this.pen.rotateZ(pose.yaw);
        this.pen.rotateX(-pose.tilt);
      }
    }
  }
}

/** newsprint / card / photo stock over a drawn canvas: tone, grain, a yellowed edge */
function addStock(cv: HTMLCanvasElement, stock: 'newsprint' | 'card' | 'photo') {
  const c = cv.getContext('2d')!;
  const W = cv.width, H = cv.height;
  c.save();
  c.globalCompositeOperation = 'multiply';
  c.fillStyle = stock === 'newsprint' ? 'rgba(232,220,190,0.55)' : stock === 'card' ? 'rgba(245,238,220,0.35)' : 'rgba(240,235,225,0.2)';
  c.fillRect(0, 0, W, H);
  for (let k = 0; k < (W * H) / 900; k++) {
    c.fillStyle = `rgba(120,100,70,${0.05 + 0.1 * h2(k, 91)})`;
    c.fillRect(h2(k, 92) * W, h2(k, 93) * H, 1 + 2 * h2(k, 94), 1);
  }
  const g = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.72);
  g.addColorStop(0, 'rgba(200,170,110,0)');
  g.addColorStop(1, stock === 'newsprint' ? 'rgba(200,160,90,0.35)' : 'rgba(200,170,110,0.15)');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  c.restore();
}

function mergeGeos(geos: THREE.BufferGeometry[]) {
  // positions + normals + index only (tubes)
  let nV = 0, nI = 0;
  for (const g of geos) {
    nV += g.attributes.position.count;
    nI += g.index ? g.index.count : g.attributes.position.count;
  }
  const pos = new Float32Array(nV * 3), nor = new Float32Array(nV * 3), idx = new Uint32Array(nI);
  let v = 0, i = 0;
  for (const g of geos) {
    pos.set(g.attributes.position.array as Float32Array, v * 3);
    nor.set(g.attributes.normal.array as Float32Array, v * 3);
    const gi = g.index ? (g.index.array as ArrayLike<number>) : Array.from({ length: g.attributes.position.count }, (_, k) => k);
    for (let k = 0; k < gi.length; k++) idx[i + k] = gi[k] + v;
    v += g.attributes.position.count;
    i += gi.length;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}

// ---------------------------------------------------------------- the red line in the world
export function ftRedLine(o: { height?: number; width?: number; labels?: boolean; labelH?: number; glow?: number } = {}) {
  const H = o.height ?? 100, W = o.width ?? 0.6;
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: FT.gap, emissive: new THREE.Color(FT.gap), emissiveIntensity: o.glow ?? 0.6, roughness: 0.6 });
  const line = new THREE.Mesh(new THREE.BoxGeometry(W, H, W * 0.25), mat);
  line.position.y = H / 2;
  g.add(line);
  if (o.labels !== false) {
    const lh = o.labelH ?? H * 0.05;
    for (const [s, right] of [[SHARED.gap.before, false], [SHARED.gap.after, true]] as const) {
      const [cv, c] = mkCanvas(1024, 200);
      const r = fitText(c, s, { x: 0, y: 0, w: 1024, h: 200 }, { id: `try/redline/${right ? 'after' : 'before'}`, family: 'Big Shoulders Display', weight: 900, maxSize: 190, minSize: 40, tracking: 0.12, align: right ? 'left' : 'right', valign: 'middle', upper: true, padding: 6 });
      c.fillStyle = FT.gap;
      drawFitted(c, r);
      const tex = mkTexture(cv);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(lh * 5.12, lh), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, color: new THREE.Color(1.6, 1.6, 1.6) }));
      m.position.set((right ? 1 : -1) * (W * 1.5 + lh * 2.56), H - lh * 0.7, 0);
      g.add(m);
    }
  }
  return g;
}

// ---------------------------------------------------------------- grade
/** the warm desk-lamp grade (k = 0..1) */
export function deskGrade(g: Cinema['grade'], k = 1) {
  g.exposure = 1;
  g.lift = [0.0, 0.0, 0.002];
  g.gamma = [1, 1, 1];
  g.gain = [1 + 0.05 * k, 1 + 0.005 * k, 1 - 0.06 * k];
  g.grain = 0.05;
  g.vignette = 0.5;
  g.bloom = 0.05;
  g.bloomRadius = 0.5;
  g.halation = 0.08;
  g.aberration = 0.4;
  g.contrast = 1.12;
  g.saturation = 1.0;
  if (LAMP_KEY.on) {
    // sweep 10: props sit on the paper, and the film curve (DESK_LOOK)
    g.ao = DESK_LOOK.ao;
    g.aoTint = DESK_LOOK.aoTint;
    g.contact = DESK_LOOK.contact;
    g.film = DESK_LOOK.film;
  }
}
