import * as THREE from 'three';
import type { Cinema } from '../cinema.ts';
import { fitText, drawFitted, fitWidth, type FitBox, type FitOptions } from '../kit/fit.ts';
import { clamp01, lerp, hash } from '../kit/anim.ts';
import { loadFonts } from '../../motion/fonts.ts';
import { AL } from '../songs/alarm/palette.ts';
import { SHARED, PRESS } from '../songs/alarm/copy.ts';

/**
 * THE PRESS (No. 16 "I Don't Want to Be Alarmist", builder D; docs/storyboard-16.md › The look). Three printed
 * media of a 1920s picture-palace night, built as real materials any builder can mount on film or in the house:
 *
 *   1. THE NEWSPAPER PAGE: THE EVENING UNDERSTATEMENT (SHARED.press): masthead, ears, the date line between
 *      rules, a condensed banner headline (Big Shoulders), a deck (Fraunces), six justified columns with column
 *      rules (filler from copy.ts › PRESS), a HALFTONE photo (an 85-line-style dot screen at 45°, screened in the
 *      shader from any continuous-tone canvas, ragged with ink spread), newsprint fibre, yellowing at the edges,
 *      uneven inking and the fold; and the newsreel's SPIN-IN (the page whirls toward camera and stops square).
 *   2. THE GLASS LANTERN SLIDE: a 4 × 3¼ in plate, a black paper mask with a rounded window, hand-tinted
 *      transparent dyes (AL.slide*) that pool at their edges and stray past the lines, the photographic ink on
 *      top, the slide's own dust and a thumbprint; seen PROJECTED (a soft-edged window of light, faint keystone,
 *      the lantern's hot-spot, the carrier pushing the next slide in) or as the PLATE itself (glass, binding tape,
 *      the white thumb-spot).
 *   3. PRINTED CARDS on the same paper shader: the lace-doily card, the transcript card, the Titanic re-boarding
 *      pass, a tear-off calendar page; any card takes RUBBER STAMPS that land at a time (uneven ink, a ruled box).
 *
 * Everything on film is authored in SILVER (mode 'film': the paper and ink go to the print's greys,
 * orthochromatic: red stamp ink prints dark); mode 'live' keeps real newsprint, ink and stamp red (the house).
 * Lantern slides keep their dyes in both modes (a slide is the lantern's own colour projection, not film);
 * pass { silver: true } to a slide to film it in silver instead.
 *
 * ── USAGE ──────────────────────────────────────────────────────────────────────────────────────────────────────
 *   import { Newspaper, LanternSlide, PrintedCard, pressReady } from '../../../heroes/al-press.ts';
 *
 *   // THE PAGE (setup):
 *   const page = await Newspaper.create(ctx.cin, {
 *     id: 'alarm/today/page', date: 'NEW YORK, TUESDAY, MARCH 3, 2026', headline: SHARED.facts.today.headline,
 *     deck: SHARED.facts.today.deck, photo: (c, w, h) => { ... continuous tone, white = paper ... }, caption: '…',
 *   }, { mode: 'film' });
 *   ctx.group.add(page.group);              // the page's centre at the group origin, facing +z, PAPER.w × PAPER.h m
 *   // update(sub):
 *   page.spinIn(seg(sub.t, T.today, T.today + 0.9));   // 0 → a speck whirling; 1 → square to camera, at home
 *   page.light(1);                           // overall exposure of the paper (0..∞), for flicker or a flash
 *   page.local('headline')                   // group-local points (m): 'page' 'masthead' 'headline' 'deck' 'photo'
 *   page.rect('photo')                       //   'fold' 'columns' · rect(name) → { x, y, w, h } centre + size (m)
 *   frameDistance(fovDeg, aspect, w, h, fill) → how far from the camera a w × h rect fills `fill` of the frame
 *
 *   // A LANTERN SLIDE (setup): draw the picture/lettering in ink and the hand-tints as flat colour regions
 *   const s = await LanternSlide.create(ctx.cin, {
 *     id: 'alarm/v1/ethyl',
 *     ink: (k) => { k.title('ETHYL', { x: .., y: .., w: .., h: .. }); k.c.stroke(...) },   // black on transparent
 *     dye: (k) => { k.c.fillStyle = AL.slideLemon; k.c.fillRect(...) },                     // flat colour regions
 *   });
 *   ctx.group.add(s.projected);              // the projected image: SLIDE.aspect wide × 1 tall (scale it), unlit
 *   s.project({ gain: 1.4, push: 0, soft: 1, keystone: 1, flicker: 0 });   // per sub-frame
 *   s.plate                                   // the glass plate itself (a Group, SLIDE.plate m), lit
 *   s.face                                    // the finished face (canvas, window + mask) for any other use
 *
 *   // A CARD (setup):
 *   const card = await PrintedCard.create(ctx.cin, { id: 'alarm/today/doily', kind: 'doily', lines: [..] }, { mode: 'film' });
 *   const i = card.addStamp({ text: 'HIGHLY EMOTIONAL', x: 0.5, y: 0.55, rot: -0.12, ink: 'red' });
 *   card.stamp(i, t >= T.emotional ? 1 : 0)   // per sub-frame: the impression's ink (0..1); lands at contact
 *   card.group / card.local(name) / card.light(k) as the page
 *   kinds: 'card' (plain card stock, the caller draws) · 'doily' (die-cut paper lace round a printed centre card)
 *          · 'transcript' (a ruled index card) · 'pass' (a ticket with a perforated stub)
 *          · 'calendar' (a tear-off desk-calendar leaf: year, month, the big day numeral, a note line)
 *
 * Words: SHARED.press (masthead, motto) and copy.ts › PRESS (ears, date-line parts, column heads, filler, the
 * default caption). Callers pass their own headline, deck, caption and card lines from their own copy.ts blocks.
 * Every text is laid out in its box with kit/fit.ts. Pure functions of time: no state carried between frames.
 */

export type PressMode = 'film' | 'live';

/** the newspaper page in metres (a 1920s broadsheet front page, a little narrow) and its canvas */
export const PAPER = { w: 0.5, h: 0.7, px: 4000 };
/** the lantern slide: 4 × 3¼ in (landscape); `aspect` = projected width / height */
export const SLIDE = { w: 0.1016, h: 0.08255, aspect: 4 / 3.25, px: 1600 };

let fontsReady: Promise<void> | null = null;
/** await before drawing any press canvas (create() does it for you) */
export function pressReady() {
  return (fontsReady ??= (async () => {
    await loadFonts();
    await Promise.all([
      document.fonts.load('900 64px "Big Shoulders Display"'),
      document.fonts.load('800 64px "Big Shoulders Display"'),
      document.fonts.load('700 64px "Big Shoulders Display"'),
      document.fonts.load('900 64px "Fraunces"'),
      document.fonts.load('700 64px "Fraunces"'),
      document.fonts.load('400 64px "Fraunces"'),
      document.fonts.load('italic 400 64px "Fraunces"'),
      document.fonts.load('italic 700 64px "Fraunces"'),
    ]);
  })());
}

// ================================================================ canvas helpers
export function mkCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const cv = document.createElement('canvas');
  cv.width = Math.round(w);
  cv.height = Math.round(h);
  return [cv, cv.getContext('2d')!];
}
function tex(cv: HTMLCanvasElement, srgb = true) {
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.needsUpdate = true;
  return t;
}
/** a deterministic PRNG (mulberry32) for canvas art */
export function rng(seed: number) {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const BS = 'Big Shoulders Display';
const FR = 'Fraunces';

/** fit + draw in the current fill; returns the fit */
function put(c: CanvasRenderingContext2D, text: string, box: FitBox, o: FitOptions) {
  const r = fitText(c, text, box, o);
  drawFitted(c, r);
  return r;
}
/** a horizontal rule (px) */
function rule(c: CanvasRenderingContext2D, x0: number, x1: number, y: number, w: number) {
  c.fillRect(x0, y - w / 2, x1 - x0, w);
}

/**
 * Justified newspaper columns: fills `box` with the sentences (cycled from `start`) at `size` px, every line
 * but a paragraph's last justified, a small indent per paragraph. Returns how many sentences were used.
 */
export function setColumn(c: CanvasRenderingContext2D, box: FitBox, sentences: string[], o: { size: number; start?: number; family?: string; weight?: number; lead?: number }) {
  const size = o.size;
  const lead = o.lead ?? 1.18;
  c.font = `${o.weight ?? 400} ${size}px "${o.family ?? FR}"`;
  c.textBaseline = 'alphabetic';
  c.textAlign = 'left';
  const space = c.measureText(' ').width;
  let y = box.y + size * 0.85;
  let k = o.start ?? 0;
  const bottom = box.y + box.h;
  let used = 0;
  while (y <= bottom && used < 200) {
    const para = sentences[k % sentences.length] + ' ' + sentences[(k + 1) % sentences.length];
    k += 2;
    used += 2;
    const words = para.split(/ +/);
    let line: string[] = [];
    let lw = 0;
    let first = true;
    const indent = size * 1.0;
    const flush = (last: boolean) => {
      const avail = box.w - (first ? indent : 0);
      const x0 = box.x + (first ? indent : 0);
      if (!line.length) return;
      if (last || line.length === 1) {
        c.fillText(line.join(' '), x0, y);
      } else {
        const ws = line.map((w) => c.measureText(w).width);
        const gap = (avail - ws.reduce((a, b) => a + b, 0)) / (line.length - 1);
        let x = x0;
        line.forEach((w, i) => {
          c.fillText(w, x, y);
          x += ws[i] + gap;
        });
      }
      y += size * lead;
      first = false;
    };
    for (const w of words) {
      const ww = c.measureText(w).width;
      const avail = box.w - (first ? indent : 0);
      if (line.length && lw + space + ww > avail) {
        flush(false);
        line = [];
        lw = 0;
        if (y > bottom) break;
      }
      lw = line.length ? lw + space + ww : ww;
      line.push(w);
    }
    if (y <= bottom) flush(true);
  }
  return k;
}

// ================================================================ the paper shader (MeshStandard + halftone)
const PAPER_DECL = /* glsl */ `
  uniform sampler2D apPhoto;
  uniform vec2 apRes;
  uniform float apCell, apAng, apYellow, apSilver, apFibre, apFold, apSpread, apLight, apUneven;
  uniform vec3 apPaper, apInk;
  float ap_h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float ap_n(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(ap_h(i), ap_h(i + vec2(1, 0)), u.x), mix(ap_h(i + vec2(0, 1)), ap_h(i + vec2(1, 1)), u.x), u.y); }
`;
const PAPER_MAP = /* glsl */ `
#ifdef USE_MAP
  {
    vec2 uv = vMapUv;
    vec2 px = uv * apRes;
    // the stock: long fibres along the grain, a cloudy mottle
    float fib = ap_n(px * vec2(0.9, 0.08)) * 0.55 + ap_n(px * vec2(0.12, 0.5)) * 0.25 + ap_n(px * 0.35) * 0.2;
    float mott = ap_n(px * 0.004) * 0.6 + ap_n(px * 0.013) * 0.4;
    vec3 paper = apPaper * (1.0 + apFibre * (0.5 - 0.7 * fib - 0.5 * (mott - 0.5)));
    // yellowing: strongest at the edges, blotchy
    float e = min(min(uv.x, 1.0 - uv.x), min(uv.y * apRes.y / apRes.x, (1.0 - uv.y) * apRes.y / apRes.x));
    float yl = apYellow * (0.35 + 0.9 * (1.0 - smoothstep(0.0, 0.09, e))) * (0.6 + 0.8 * mott);
    paper *= mix(vec3(1.0), vec3(0.96, 0.86, 0.66), clamp(yl, 0.0, 1.0));
    // the fold: a crease across the middle, a shadow line and a lighter ridge
    float fd = (uv.y - 0.5) * apRes.y;
    paper *= 1.0 - apFold * (0.16 * exp(-fd * fd / 18.0) - 0.05 * exp(-(fd - 6.0) * (fd - 6.0) / 40.0));
    // the plate: solid ink (type, rules, line art), spread a hair, inked unevenly
    vec3 pl = texture2D(map, uv).rgb;
    vec2 o = apSpread / apRes;
    vec3 pl2 = min(min(texture2D(map, uv + vec2(o.x, 0.0)).rgb, texture2D(map, uv - vec2(o.x, 0.0)).rgb),
                   min(texture2D(map, uv + vec2(0.0, o.y)).rgb, texture2D(map, uv - vec2(0.0, o.y)).rgb));
    pl = mix(pl, min(pl, pl2), 0.5);
    float uneven = 1.0 - apUneven * (0.25 * ap_n(px * 0.02) + 0.12 * ap_n(px * 0.3));
    // starved ink: pinholes of paper in the solids
    float pin = step(0.9, ap_n(px * 0.7)) * apUneven * 0.6;
    vec3 floorV = apInk / max(apPaper, vec3(0.02));
    vec3 inked = paper * max(pl, floorV);
    vec3 col = mix(paper, inked, clamp(uneven - pin * (1.0 - pl.r), 0.0, 1.0));
    // the halftone: the photo's tone screened as a dot grid at apAng, cells of apCell px
    vec4 ph = texture2D(apPhoto, uv);
    if (ph.a > 0.002) {
      float tone = clamp(1.0 - dot(ph.rgb, vec3(0.299, 0.587, 0.114)), 0.0, 1.0);
      tone = clamp(tone * 1.08 + 0.02, 0.0, 1.0);
      float s = sin(apAng), c = cos(apAng);
      vec2 q = mat2(c, -s, s, c) * px / apCell;
      float v = 0.5 + 0.25 * (cos(6.2831853 * q.x) + cos(6.2831853 * q.y));
      v += (ap_n(px * 0.8) - 0.5) * 0.12;             // ragged dot edges (ink spreading into the fibre)
      float th = 1.0 - tone;
      float aa = fwidth(v) * 0.8 + 0.012;
      float dotInk = smoothstep(th - aa, th + aa, v) * ph.a * clamp(uneven + 0.1, 0.0, 1.0);
      col = mix(col, col * floorV, dotInk);
    }
    // the film's silver: orthochromatic (red prints dark, blue pale), no hue survives
    float L = dot(col, vec3(0.06, 0.50, 0.44));
    col = mix(col, vec3(L), apSilver);
    diffuseColor.rgb *= col * apLight;
  }
#endif
`;

export interface SheetOpts {
  mode?: PressMode;
  /** 'newsprint' (grey-cream, fibrous, yellowed) | 'card' (whiter, smooth board) | 'ticket' (tinted board) */
  stock?: 'newsprint' | 'card' | 'ticket';
  /** the halftone's cell in metres on the sheet (default 2.5 mm: coarse enough to read on screen) */
  cell?: number;
  yellow?: number;
  fold?: number;
  /** plane segments (for the fold and curl) */
  seg?: [number, number];
}

const STOCK = {
  newsprint: { live: '#E6DDC6', film: '#E2DED4', ink: AL.ink, fibre: 0.11, yellow: 0.55, uneven: 1 },
  card: { live: '#F1EBDC', film: '#ECE8DF', ink: AL.ink, fibre: 0.05, yellow: 0.25, uneven: 0.5 },
  ticket: { live: '#E8D9B8', film: '#DCD6CA', ink: AL.ink, fibre: 0.07, yellow: 0.35, uneven: 0.7 },
};

/**
 * A printed sheet: a plate canvas (ink on white, any colour) and a photo canvas (continuous tone, screened by
 * the shader; alpha = where a photo is) on a paper plane of w × h metres, lit by the scene (MeshStandard).
 */
export class PrintSheet {
  readonly group = new THREE.Group();
  /** the spin / flutter pivot (the caller moves `group`) */
  readonly pivot = new THREE.Group();
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.MeshStandardMaterial;
  readonly plate: HTMLCanvasElement;
  readonly pc: CanvasRenderingContext2D;
  readonly photo: HTMLCanvasElement;
  readonly hc: CanvasRenderingContext2D;
  readonly plateTex: THREE.CanvasTexture;
  readonly photoTex: THREE.CanvasTexture;
  readonly u: Record<string, { value: any }>;
  readonly mode: PressMode;

  constructor(
    cin: Cinema | null,
    readonly w: number,
    readonly h: number,
    readonly pxW: number,
    readonly pxH: number,
    o: SheetOpts = {},
  ) {
    this.mode = o.mode ?? 'film';
    const st = STOCK[o.stock ?? 'newsprint'];
    [this.plate, this.pc] = mkCanvas(pxW, pxH);
    this.pc.fillStyle = '#fff';
    this.pc.fillRect(0, 0, pxW, pxH);
    // the photo canvas is half-resolution: the dots are procedural, the tone underneath is soft anyway
    [this.photo, this.hc] = mkCanvas(pxW / 2, pxH / 2);
    this.plateTex = tex(this.plate, true);
    this.photoTex = tex(this.photo, false);
    const film = this.mode === 'film';
    this.u = {
      apPhoto: { value: this.photoTex },
      apRes: { value: new THREE.Vector2(pxW, pxH) },
      apCell: { value: (o.cell ?? 0.0025) * (pxW / w) },
      apAng: { value: Math.PI / 4 },
      apYellow: { value: o.yellow ?? st.yellow },
      apSilver: { value: film ? 1 : 0 },
      apFibre: { value: st.fibre },
      apFold: { value: o.fold ?? 0 },
      apSpread: { value: 0.9 },
      apLight: { value: 1 },
      apUneven: { value: st.uneven },
      apPaper: { value: new THREE.Color(film ? st.film : st.live) },
      apInk: { value: new THREE.Color(film ? AL.silverLo : st.ink) },
    };
    this.mat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: this.plateTex, roughness: 0.92, metalness: 0, side: THREE.DoubleSide });
    if (cin) {
      this.mat.envMap = cin.envMap;
      this.mat.envMapIntensity = 0.12;
    }
    this.mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, this.u);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + PAPER_DECL).replace('#include <map_fragment>', PAPER_MAP);
    };
    this.mat.customProgramCacheKey = () => 'al-press-paper';
    const [sx, sy] = o.seg ?? [24, 32];
    const geo = new THREE.PlaneGeometry(w, h, sx, sy);
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.pivot.add(this.mesh);
    this.group.add(this.pivot);
  }

  /** bend the sheet (static): a horizontal fold `fold` m deep at the middle and a gentle curl at the edges */
  shape(fold: number, curl = 0) {
    const pos = this.mesh.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const fy = Math.abs(y) / (this.h / 2);
      const fx = x / (this.w / 2);
      pos.setZ(i, -fold * (1 - fy) + curl * fx * fx * 0.5 + curl * 0.25 * fy * fy);
    }
    pos.needsUpdate = true;
    this.mesh.geometry.computeVertexNormals();
  }

  /** re-upload the canvases after drawing on them (setup or prepare only) */
  commit() {
    this.plateTex.needsUpdate = true;
    this.photoTex.needsUpdate = true;
  }
  /** overall light on the paper (1 = as lit); use for a flash or a lamp's flicker */
  light(k: number) {
    this.u.apLight.value = k;
  }
  /** canvas px → group-local metres (the sheet's centre is the origin, +y up) */
  toLocal(px: number, py: number, z = 0.001) {
    return new THREE.Vector3((px / this.pxW - 0.5) * this.w, (0.5 - py / this.pxH) * this.h, z);
  }
  /** canvas-px rect → { x, y, w, h } (centre and size, metres) */
  rectM(b: FitBox) {
    const c = this.toLocal(b.x + b.w / 2, b.y + b.h / 2);
    return { x: c.x, y: c.y, w: (b.w / this.pxW) * this.w, h: (b.h / this.pxH) * this.h };
  }
}

// ================================================================ 1. THE NEWSPAPER PAGE
export interface FrontPage {
  /** fit ids prefix, e.g. 'alarm/today/page' */
  id: string;
  /** the date line's centre, e.g. 'NEW YORK, TUESDAY, JULY 26, 1921' */
  date: string;
  /** the banner headline (Big Shoulders caps, up to 2 lines) */
  headline: string;
  /** the deck under the banner (Fraunces) */
  deck?: string;
  /** continuous-tone art for the lead photo: draw on c (w × h px), white = paper, black = full ink */
  photo?: (c: CanvasRenderingContext2D, w: number, h: number) => void;
  caption?: string;
  /** first and last column (0..5) the photo spans; default [1, 4] */
  photoCols?: [number, number];
  /** override the ears (copy.ts › PRESS.ears) */
  ears?: [string, string];
  /** the newspaper's seed (filler order, wear) */
  seed?: number;
}

/** easing for the spin-in */
const outCubic = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);

export class Newspaper extends PrintSheet {
  private boxes: Record<string, FitBox> = {};

  static async create(cin: Cinema | null, spec: FrontPage, o: SheetOpts = {}) {
    await pressReady();
    const n = new Newspaper(cin, spec, o);
    return n;
  }

  private constructor(cin: Cinema | null, readonly spec: FrontPage, o: SheetOpts) {
    super(cin, PAPER.w, PAPER.h, Math.round(PAPER.px * PAPER.w), Math.round(PAPER.px * PAPER.h), { stock: 'newsprint', fold: 1, cell: 0.0036, ...o });
    this.shape(0.006, 0.004);
    this.draw();
  }

  /** (re)draw the whole page from the spec (setup only: it re-uploads 2000 × 2800 px) */
  draw() {
    const c = this.pc;
    const W = this.pxW;
    const H = this.pxH;
    const s = this.spec;
    const id = s.id;
    const INK = '#000';
    c.fillStyle = '#fff';
    c.fillRect(0, 0, W, H);
    c.fillStyle = INK;
    c.strokeStyle = INK;
    const M = 70;
    const R = W - M;
    // ── the ears and the masthead
    const ears = s.ears ?? (PRESS.ears as unknown as [string, string]);
    const earW = 300;
    const top = 64;
    const earH = 190;
    for (const [i, x] of [[0, M], [1, R - earW]] as const) {
      c.lineWidth = 3;
      c.strokeRect(x, top + 10, earW, earH - 20);
      c.lineWidth = 1.2;
      c.strokeRect(x + 8, top + 18, earW - 16, earH - 36);
      put(c, ears[i], { x: x + 14, y: top + 24, w: earW - 28, h: earH - 48 }, { id: `${id}/ear${i}`, family: BS, weight: 800, maxSize: 44, minSize: 16, upper: true, lineHeight: 1.02, align: 'center' });
    }
    const mast = { x: M + earW + 30, y: top - 6, w: W - 2 * (M + earW + 30), h: 210 };
    this.boxes.masthead = mast;
    put(c, SHARED.press.masthead, mast, { id: `${id}/masthead`, family: FR, weight: 900, maxSize: 200, minSize: 60, maxLines: 2, lineHeight: 0.98, align: 'center', padding: 4 });
    // the motto under it, between short rules
    const mottoY = top + 214;
    const motto = { x: W / 2 - 520, y: mottoY, w: 1040, h: 62 };
    const mr = put(c, SHARED.press.motto, motto, { id: `${id}/motto`, family: FR, weight: 400, italic: true, maxSize: 52, minSize: 20, maxLines: 1, align: 'center', padding: 2 });
    const mw = mr.lines[0]?.w ?? 600;
    rule(c, W / 2 - mw / 2 - 150, W / 2 - mw / 2 - 30, mottoY + 36, 3);
    rule(c, W / 2 + mw / 2 + 30, W / 2 + mw / 2 + 150, mottoY + 36, 3);
    // ── the date line between a thick-thin and a thin-thick rule
    let y = mottoY + 84;
    rule(c, M, R, y, 9);
    rule(c, M, R, y + 14, 2);
    const dl = { y: y + 22, h: 50 };
    put(c, PRESS.volume, { x: M, y: dl.y, w: 420, h: dl.h }, { id: `${id}/vol`, family: FR, weight: 600, maxSize: 34, minSize: 14, maxLines: 1, align: 'left', padding: 4, upper: true });
    put(c, s.date, { x: M + 440, y: dl.y, w: W - 2 * M - 880, h: dl.h }, { id: `${id}/date`, family: FR, weight: 700, maxSize: 36, minSize: 14, maxLines: 1, align: 'center', padding: 4, upper: true });
    put(c, PRESS.price, { x: R - 420, y: dl.y, w: 420, h: dl.h }, { id: `${id}/price`, family: FR, weight: 600, maxSize: 34, minSize: 14, maxLines: 1, align: 'right', padding: 4, upper: true });
    y = dl.y + dl.h + 6;
    rule(c, M, R, y, 2);
    rule(c, M, R, y + 14, 9);
    y += 34;
    // ── the banner headline
    const head = { x: M, y, w: W - 2 * M, h: 400 };
    const hr = put(c, s.headline, head, { id: `${id}/headline`, family: BS, weight: 900, maxSize: 260, minSize: 80, maxLines: 2, upper: true, lineHeight: 0.93, align: 'center', padding: 6 });
    // shrink the box to the ink actually used
    const hUsed = hr.size * (1 + (hr.lines.length - 1) * 0.93) + 24;
    this.boxes.headline = { x: M, y, w: W - 2 * M, h: hUsed };
    y += hUsed + 6;
    rule(c, M + 300, R - 300, y, 3);
    y += 16;
    // ── the deck
    if (s.deck) {
      const deck = { x: M + 120, y, w: W - 2 * M - 240, h: 170 };
      const dr = put(c, s.deck, deck, { id: `${id}/deck`, family: FR, weight: 600, maxSize: 66, minSize: 26, maxLines: 3, lineHeight: 1.12, align: 'center', padding: 6 });
      const used = dr.size * (1 + (dr.lines.length - 1) * 1.12) + 26;
      this.boxes.deck = { x: deck.x, y, w: deck.w, h: used };
      y += used + 4;
    }
    rule(c, M, R, y, 5);
    y += 22;
    // ── six columns with column rules
    const cols = 6;
    const gut = 30;
    const cw = (W - 2 * M - gut * (cols - 1)) / cols;
    const colX = (i: number) => M + i * (cw + gut);
    const bodyTop = y;
    const bodyBot = H - M;
    this.boxes.columns = { x: M, y: bodyTop, w: W - 2 * M, h: bodyBot - bodyTop };
    c.fillStyle = INK;
    for (let i = 1; i < cols; i++) c.fillRect(colX(i) - gut / 2 - 1, bodyTop, 2, bodyBot - bodyTop);
    // the photo spans some columns at the top
    const [p0, p1] = s.photoCols ?? [1, 4];
    const px0 = colX(p0);
    const px1 = colX(p1) + cw;
    const photoH = s.photo ? Math.round((px1 - px0) * 0.66) : 0;
    if (s.photo) {
      const pb = { x: px0, y: bodyTop, w: px1 - px0, h: photoH };
      this.boxes.photo = pb;
      // the photo's own canvas region (half res), clipped
      const hc = this.hc;
      hc.clearRect(0, 0, this.photo.width, this.photo.height);
      hc.save();
      hc.translate(pb.x / 2, pb.y / 2);
      hc.beginPath();
      hc.rect(0, 0, pb.w / 2, pb.h / 2);
      hc.clip();
      hc.fillStyle = '#fff';
      hc.fillRect(0, 0, pb.w / 2, pb.h / 2);
      s.photo(hc, pb.w / 2, pb.h / 2);
      hc.restore();
      // a hairline round the cut
      c.lineWidth = 2;
      c.strokeRect(pb.x, pb.y, pb.w, pb.h);
      // the caption
      const cap = { x: pb.x, y: pb.y + pb.h + 8, w: pb.w, h: 64 };
      put(c, s.caption ?? PRESS.caption, cap, { id: `${id}/caption`, family: FR, weight: 600, italic: true, maxSize: 34, minSize: 16, maxLines: 2, align: 'center', padding: 4 });
    }
    // ── the filler columns: a head, a short rule, justified body
    const r = rng(s.seed ?? 7);
    let k = Math.floor(r() * PRESS.body.length);
    let hk = Math.floor(r() * PRESS.heads.length);
    const bodySize = Math.round(cw / 12.5);
    for (let i = 0; i < cols; i++) {
      const under = s.photo && i >= p0 && i <= p1;
      let cy = under ? bodyTop + photoH + 90 : bodyTop;
      while (cy < bodyBot - 120) {
        const hb = { x: colX(i), y: cy, w: cw, h: 96 };
        const hr2 = put(c, PRESS.heads[hk % PRESS.heads.length], hb, { id: `${id}/head${i}`, family: BS, weight: 800, maxSize: 46, minSize: 20, maxLines: 2, upper: true, lineHeight: 1.0, align: 'center', padding: 4 });
        hk++;
        const hh = hr2.size * (1 + (hr2.lines.length - 1)) + 18;
        rule(c, colX(i) + cw * 0.35, colX(i) + cw * 0.65, cy + hh + 4, 2);
        const storyH = Math.min(bodyBot - (cy + hh + 18), 360 + Math.floor(r() * 500));
        k = setColumn(c, { x: colX(i), y: cy + hh + 16, w: cw, h: storyH }, PRESS.body, { size: bodySize, start: k });
        cy += hh + 16 + storyH + 30;
        if (cy < bodyBot - 120) rule(c, colX(i) + 10, colX(i) + cw - 10, cy - 14, 2);
      }
    }
    // a box round the whole page's type area is not period; the outer edge is plain paper
    this.commit();
  }

  /** the spin-in: u 0 = a speck far back, whirling; u 1 = square to camera at the group's origin (eased, no overshoot) */
  spinIn(u: number, o: { turns?: number; from?: number } = {}) {
    const e = outCubic(u);
    const turns = o.turns ?? 2.25;
    const from = o.from ?? 0.025;
    const s = from * Math.pow(1 / from, e);
    this.pivot.scale.setScalar(Math.max(1e-4, s));
    this.pivot.rotation.set(Math.sin(u * Math.PI) * 0.22 * (1 - e), Math.sin(u * Math.PI * 1.3) * 0.12 * (1 - e), -Math.pow(1 - e, 1.4) * turns * Math.PI * 2);
    this.mesh.visible = u > 0;
  }

  /** group-local points (m): 'page' 'masthead' 'headline' 'deck' 'photo' 'fold' 'columns' */
  local(name: 'page' | 'masthead' | 'headline' | 'deck' | 'photo' | 'fold' | 'columns') {
    if (name === 'page') return new THREE.Vector3(0, 0, 0);
    if (name === 'fold') return new THREE.Vector3(0, 0, 0.001);
    const b = this.boxes[name] ?? this.boxes.headline;
    return this.toLocal(b.x + b.w / 2, b.y + b.h / 2);
  }
  /** a named region as { x, y, w, h } (centre and size, m, group-local) */
  rect(name: 'page' | 'masthead' | 'headline' | 'deck' | 'photo' | 'columns') {
    if (name === 'page') return { x: 0, y: 0, w: this.w, h: this.h };
    return this.rectM(this.boxes[name] ?? this.boxes.headline);
  }
  world(name: Parameters<Newspaper['local']>[0]) {
    return this.group.localToWorld(this.local(name));
  }
}

/** how far from a camera (vertical fov in degrees, frame aspect w/h) a w × h rect must be to fill `fill` of the frame */
export function frameDistance(fovDeg: number, aspect: number, w: number, h: number, fill = 0.9) {
  const tv = Math.tan((fovDeg * Math.PI) / 360);
  const dH = h / (2 * tv * fill);
  const dW = w / (2 * tv * aspect * fill);
  return Math.max(dH, dW);
}

// ================================================================ 2. THE GLASS LANTERN SLIDE
export interface SlideKit {
  /** the layer being drawn (ink: black on transparent · dye: flat colour regions on transparent) */
  c: CanvasRenderingContext2D;
  W: number;
  H: number;
  /** the mask's window (px): draw inside it */
  win: FitBox;
  /** period ad lettering (Big Shoulders caps, fitted): solid with a drop shade */
  title(text: string, box: FitBox, o?: Partial<FitOptions> & { shade?: boolean }): void;
  /** Fraunces lettering (fitted) */
  text(text: string, box: FitBox, o?: Partial<FitOptions>): void;
  /** a deterministic random for the art */
  rnd: () => number;
}
export interface SlideSpec {
  id: string;
  ink?: (k: SlideKit) => void;
  dye?: (k: SlideKit) => void;
  /** the mask's window: 'round' (rounded rectangle, the default) | 'oval' | 'arch' | 'rect' */
  window?: 'round' | 'oval' | 'arch' | 'rect';
  seed?: number;
  /** film the slide in silver (the dyes go to grey) */
  silver?: boolean;
}

const SLIDE_VS = /* glsl */ `
  uniform float uKey;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec3 p = position;
    // the lantern is up in the booth: the bottom of the picture lands a touch wider
    p.x *= 1.0 + uKey * (0.5 - uv.y);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;
const SLIDE_FS = /* glsl */ `
  uniform sampler2D uFace;
  uniform sampler2D uNext;
  uniform float uGain, uSoft, uPush, uFlicker, uSilver, uHot, uHasNext;
  uniform vec4 uWin;     // window rect in uv (x0, y0, x1, y1)
  uniform float uRad;    // window corner radius (uv of height)
  uniform float uAspect;
  varying vec2 vUv;
  float sdRound(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
  void main() {
    vec2 uv = vUv;
    // the carrier pushes the next slide in from the right: both faces slide left
    vec3 col;
    vec2 a = uv + vec2(uPush, 0.0);
    vec3 cur = texture2D(uFace, a).rgb * step(a.x, 1.0);
    vec2 b = uv + vec2(uPush - 1.0, 0.0);
    vec3 nxt = uHasNext * texture2D(uNext, b).rgb * step(0.0, b.x);
    col = a.x <= 1.0 ? cur : nxt;
    // the window is out of focus on the screen: a soft edge (the mask is in the face; soften by blending a blurred copy)
    vec2 c = (uWin.xy + uWin.zw) * 0.5;
    vec2 hb = (uWin.zw - uWin.xy) * 0.5;
    vec2 p = (uv - c) * vec2(uAspect, 1.0);
    float d = sdRound(p, hb * vec2(uAspect, 1.0), uRad);
    float edge = 1.0 - smoothstep(-0.012 * uSoft, 0.010 * uSoft, d);
    // the lantern's hot-spot and falloff, and the condenser's faint mottle (the light is never quite even)
    float r = length((uv - 0.5) * vec2(uAspect, 1.0));
    float hot = mix(1.0, 1.12 - 0.42 * r * r, uHot);
    vec2 mp = uv * vec2(uAspect, 1.0) * 5.0;
    vec2 mi = floor(mp), mf = fract(mp); mf = mf * mf * (3.0 - 2.0 * mf);
    float h00 = fract(sin(dot(mi, vec2(127.1, 311.7))) * 43758.5), h10 = fract(sin(dot(mi + vec2(1, 0), vec2(127.1, 311.7))) * 43758.5);
    float h01 = fract(sin(dot(mi + vec2(0, 1), vec2(127.1, 311.7))) * 43758.5), h11 = fract(sin(dot(mi + vec2(1, 1), vec2(127.1, 311.7))) * 43758.5);
    float mot = mix(mix(h00, h10, mf.x), mix(h01, h11, mf.x), mf.y);
    hot *= 0.965 + 0.07 * mot;
    // the lens's colour fringe at the mask's soft edge: warm just outside, a hair cool just inside
    float fr = exp(-abs(d) / (0.008 * uSoft + 0.002));
    col *= mix(vec3(1.0), d > 0.0 ? vec3(1.12, 0.92, 0.7) : vec3(0.94, 0.98, 1.06), fr * 0.8);
    col *= edge * hot * uGain * (1.0 + uFlicker);
    float L = dot(col, vec3(0.06, 0.50, 0.44));
    col = mix(col, vec3(L), uSilver);
    gl_FragColor = vec4(col, 1.0);
  }
`;

/** the window rect (px) for a slide canvas W × H */
function slideWindow(W: number, H: number) {
  const mx = W * 0.085;
  const my = H * 0.1;
  return { x: mx, y: my, w: W - 2 * mx, h: H - 2 * my };
}

export class LanternSlide {
  /** the finished face as projected light (window + mask), W × H px */
  readonly face: HTMLCanvasElement;
  readonly faceTex: THREE.CanvasTexture;
  /** the projected picture: a plane SLIDE.aspect wide × 1 tall, unlit (scale/place it on the screen) */
  readonly projected: THREE.Mesh;
  /** the glass plate itself (SLIDE.w × SLIDE.h m, lit): binding tape, mask, the white thumb-spot */
  readonly plate = new THREE.Group();
  readonly win: FitBox;
  readonly u: Record<string, { value: any }>;

  static async create(cin: Cinema | null, spec: SlideSpec) {
    await pressReady();
    return new LanternSlide(cin, spec);
  }

  private constructor(cin: Cinema | null, readonly spec: SlideSpec) {
    const W = SLIDE.px;
    const H = Math.round(SLIDE.px / SLIDE.aspect);
    this.win = slideWindow(W, H);
    this.face = composeSlide(spec, W, H, this.win);
    this.faceTex = tex(this.face, true);
    const wv = this.win;
    this.u = {
      uFace: { value: this.faceTex },
      uNext: { value: this.faceTex },
      uHasNext: { value: 0 },
      uGain: { value: 1.4 },
      uSoft: { value: 1 },
      uPush: { value: 0 },
      uFlicker: { value: 0 },
      uSilver: { value: spec.silver ? 1 : 0 },
      uHot: { value: 1 },
      uKey: { value: 0.03 },
      uWin: { value: new THREE.Vector4(wv.x / W, 1 - (wv.y + wv.h) / H, (wv.x + wv.w) / W, 1 - wv.y / H) },
      uRad: { value: spec.window === 'rect' ? 0.01 : spec.window === 'oval' ? 0.4 : 0.09 },
      uAspect: { value: W / H },
    };
    this.projected = new THREE.Mesh(
      new THREE.PlaneGeometry(SLIDE.aspect, 1, 8, 8),
      new THREE.ShaderMaterial({ vertexShader: SLIDE_VS, fragmentShader: SLIDE_FS, uniforms: this.u, depthWrite: true }),
    );
    this.buildPlate(cin);
  }

  /** per sub-frame: gain (brightness of the lantern), push (0..1: the carrier slides this face out to the left and
   *  `next` in), soft (edge softness), keystone (1 = the faint default), flicker (± fraction), hot (hot-spot amount) */
  project(o: { gain?: number; push?: number; soft?: number; keystone?: number; flicker?: number; hot?: number; next?: LanternSlide | null }) {
    if (o.gain != null) this.u.uGain.value = o.gain;
    if (o.push != null) this.u.uPush.value = clamp01(o.push);
    if (o.soft != null) this.u.uSoft.value = o.soft;
    if (o.keystone != null) this.u.uKey.value = 0.03 * o.keystone;
    if (o.flicker != null) this.u.uFlicker.value = o.flicker;
    if (o.hot != null) this.u.uHot.value = o.hot;
    if (o.next !== undefined) {
      this.u.uHasNext.value = o.next ? 1 : 0;
      if (o.next) this.u.uNext.value = o.next.faceTex;
    }
  }

  private buildPlate(cin: Cinema | null) {
    // the face as a lit object: the mask's black paper, the glass's picture where light comes through (seen
    // against a light source it glows; on a desk it reads darker) and the white thumb-spot at the lower left
    const W = this.face.width;
    const H = this.face.height;
    const [cv, c] = mkCanvas(W, H);
    c.drawImage(this.face, 0, 0);
    // binding tape round the edge (black paper tape, a little lifted at one corner)
    c.strokeStyle = '#111';
    c.lineWidth = W * 0.035;
    c.strokeRect(0, 0, W, H);
    // the thumb-spot: a white paper dot on the mask, lower left, showing which way up it goes in the carrier
    c.fillStyle = '#F4F1E8';
    c.beginPath();
    c.arc(W * 0.045, H * 0.92, W * 0.018, 0, Math.PI * 2);
    c.fill();
    const t = tex(cv, true);
    const mat = new THREE.MeshStandardMaterial({ map: t, roughness: 0.25, metalness: 0, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0 });
    if (cin) {
      mat.envMap = cin.envMap;
      mat.envMapIntensity = 0.6;
    }
    const front = new THREE.Mesh(new THREE.PlaneGeometry(SLIDE.w, SLIDE.h), mat);
    front.position.z = 0.0016;
    const glass = new THREE.Mesh(
      new THREE.BoxGeometry(SLIDE.w, SLIDE.h, 0.003),
      new THREE.MeshPhysicalMaterial({ color: 0xdfe8e2, roughness: 0.05, metalness: 0, transmission: 0, transparent: true, opacity: 0.35, envMap: cin?.envMap ?? null, envMapIntensity: 1 }),
    );
    this.plate.add(glass, front);
    this.plate.userData.face = mat;
  }
  /** the plate on a light box / held to the lamp: 0 = seen by reflected light, 1 = glowing with light behind it */
  backlight(k: number) {
    (this.plate.userData.face as THREE.MeshStandardMaterial).emissiveIntensity = k * 1.2;
  }
}

/** compose a slide face: glass (warm white) · the dyes (transparent, pooling at the edges, straying) · the ink · dust · the mask */
function composeSlide(spec: SlideSpec, W: number, H: number, win: FitBox) {
  const rnd = rng(spec.seed ?? 11);
  const kit = (c: CanvasRenderingContext2D): SlideKit => ({
    c,
    W,
    H,
    win,
    rnd,
    title(text, box, o = {}) {
      const { shade, ...fo } = o;
      const r = fitText(c, text, box, { id: `${spec.id}/title`, family: BS, weight: 900, maxSize: 400, minSize: 30, upper: true, lineHeight: 0.92, align: 'center', ...fo });
      if (shade !== false) {
        c.save();
        c.globalAlpha *= 0.55;
        c.translate(r.size * 0.05, r.size * 0.05);
        drawFitted(c, r);
        c.restore();
      }
      drawFitted(c, r);
    },
    text(text, box, o = {}) {
      put(c, text, box, { id: `${spec.id}/text`, family: FR, weight: 600, maxSize: 200, minSize: 20, align: 'center', ...o });
    },
  });
  const [cv, c] = mkCanvas(W, H);
  // the glass, lit by the lantern: a warm white
  c.fillStyle = '#FBF6EA';
  c.fillRect(0, 0, W, H);
  // ── the dyes
  if (spec.dye) {
    const [dv, d] = mkCanvas(W, H);
    spec.dye(kit(d));
    // stray: the colourist's brush wanders a few px off the lines, unevenly
    const [sv, s] = mkCanvas(W, H);
    for (let i = 0; i < 3; i++) {
      s.globalAlpha = 0.5;
      s.drawImage(dv, (rnd() - 0.5) * 14, (rnd() - 0.5) * 14);
    }
    s.globalAlpha = 1;
    s.drawImage(dv, 0, 0);
    // pooling: dye collects at the edge of each stroke
    const [bv, b] = mkCanvas(W, H);
    b.filter = 'blur(7px)';
    b.drawImage(sv, 0, 0);
    const [ev, e] = mkCanvas(W, H);
    e.drawImage(sv, 0, 0);
    e.globalCompositeOperation = 'destination-out';
    e.drawImage(bv, 0, 0);
    e.drawImage(bv, 0, 0);
    // lay them: a transparent wash, the pooled edge darker, a granulation
    c.globalCompositeOperation = 'multiply';
    c.globalAlpha = 0.78;
    c.drawImage(sv, 0, 0);
    c.globalAlpha = 0.8;
    c.drawImage(ev, 0, 0);
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
    // granulation: speckle the dye a little lighter and darker
    c.save();
    c.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < 2600; i++) {
      const x = rnd() * W;
      const y = rnd() * H;
      c.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.06)';
      c.fillRect(x, y, 2 + rnd() * 3, 2 + rnd() * 3);
    }
    c.restore();
  }
  // ── the ink (the photographic positive: a warm black)
  if (spec.ink) {
    const [iv, i] = mkCanvas(W, H);
    i.fillStyle = '#171310';
    i.strokeStyle = '#171310';
    spec.ink(kit(i));
    c.drawImage(iv, 0, 0);
  }
  // ── the slide's own dust, hairs and a thumbprint (dark on the projected light)
  c.save();
  for (let i = 0; i < 70; i++) {
    const x = rnd() * W;
    const y = rnd() * H;
    const r = 0.6 + rnd() * rnd() * 4;
    c.fillStyle = `rgba(20,16,12,${0.25 + rnd() * 0.5})`;
    c.beginPath();
    c.ellipse(x, y, r, r * (0.5 + rnd() * 0.6), rnd() * 3, 0, Math.PI * 2);
    c.fill();
  }
  c.strokeStyle = 'rgba(20,16,12,0.35)';
  c.lineWidth = 1.2;
  for (let i = 0; i < 3; i++) {
    let x = rnd() * W;
    let y = rnd() * H;
    c.beginPath();
    c.moveTo(x, y);
    for (let k = 0; k < 6; k++) {
      x += (rnd() - 0.5) * 40;
      y += (rnd() - 0.3) * 40;
      c.lineTo(x, y);
    }
    c.stroke();
  }
  // a thumbprint near a corner of the glass: faint concentric ridges
  const tx = W * (0.12 + rnd() * 0.1);
  const ty = H * (0.7 + rnd() * 0.15);
  c.strokeStyle = 'rgba(60,50,40,0.06)';
  c.lineWidth = 2;
  for (let r = 6; r < 70; r += 5) {
    c.beginPath();
    c.ellipse(tx, ty, r * 1.25, r, 0.5, 0, Math.PI * 2);
    c.stroke();
  }
  c.restore();
  // ── the black paper mask with its window
  c.save();
  c.fillStyle = '#060504';
  c.beginPath();
  c.rect(0, 0, W, H);
  const shape = spec.window ?? 'round';
  const { x, y, w, h } = win;
  if (shape === 'oval') c.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2, true);
  else if (shape === 'arch') {
    c.moveTo(x, y + h);
    c.lineTo(x + w, y + h);
    c.lineTo(x + w, y + w / 2 * 0.6);
    c.ellipse(x + w / 2, y + (w / 2) * 0.6, w / 2, (w / 2) * 0.6, 0, 0, Math.PI, true);
    c.closePath();
  } else {
    const r = shape === 'rect' ? 4 : Math.min(w, h) * 0.09;
    c.moveTo(x + r, y);
    c.arcTo(x, y, x, y + h, r);
    c.arcTo(x, y + h, x + w, y + h, r);
    c.arcTo(x + w, y + h, x + w, y, r);
    c.arcTo(x + w, y, x, y, r);
    c.closePath();
  }
  c.fill('evenodd');
  c.restore();
  return cv;
}

// ================================================================ 3. PRINTED CARDS
export type CardKind = 'card' | 'doily' | 'transcript' | 'pass' | 'calendar';
export interface CardSpec {
  id: string;
  kind: CardKind;
  /** the card's lines of type, by kind:
   *  card: [text] (the caller may draw instead) · doily: [heading, line] · transcript: [heading, quote, source]
   *  pass: [line, small line, serial] · calendar: [year, month, day numeral, note] */
  lines?: string[];
  /** extra drawing on the plate after the kind's own (ink on white, px; W × H of the card's canvas) */
  draw?: (c: CanvasRenderingContext2D, W: number, H: number) => void;
  /** size in metres (defaults per kind) */
  w?: number;
  h?: number;
  seed?: number;
}
export interface StampSpec {
  text: string;
  /** centre on the card (0..1, from the top-left) */
  x: number;
  y: number;
  rot?: number;
  /** 'red' (a red ink pad: prints dark on film) | 'ink' (black) */
  ink?: 'red' | 'ink';
  /** the impression's width as a fraction of the card's width */
  size?: number;
  /** 'box' (a double-ruled rectangle) | 'none' */
  frame?: 'box' | 'none';
  seed?: number;
}

const CARD_SIZE: Record<CardKind, [number, number]> = {
  card: [0.2, 0.13],
  doily: [0.24, 0.24],
  transcript: [0.2, 0.127],
  pass: [0.17, 0.08],
  calendar: [0.11, 0.14],
};
const CARD_PX = 6000; // px per metre on cards

/** (sweep 9) the pass's bands (fractions of its height: top, height): the big line, then the small line under it; the
 *  band below them (from ~0.6) is left clear for a stamp */
export const PASS_LAYOUT = { line: [0.1, 0.34] as [number, number], small: [0.44, 0.14] as [number, number] };

export class PrintedCard extends PrintSheet {
  private stamps: { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial }[] = [];
  private boxes: Record<string, FitBox> = {};

  static async create(cin: Cinema | null, spec: CardSpec, o: SheetOpts = {}) {
    await pressReady();
    return new PrintedCard(cin, spec, o);
  }

  private constructor(private cin: Cinema | null, readonly spec: CardSpec, o: SheetOpts) {
    const [w, h] = [spec.w ?? CARD_SIZE[spec.kind][0], spec.h ?? CARD_SIZE[spec.kind][1]];
    super(cin, w, h, Math.round(w * CARD_PX), Math.round(h * CARD_PX), { stock: spec.kind === 'pass' ? 'ticket' : 'card', seg: [8, 8], ...o });
    this.drawKind();
    spec.draw?.(this.pc, this.pxW, this.pxH);
    if (spec.kind === 'doily') this.lace();
    this.commit();
  }

  private drawKind() {
    const c = this.pc;
    const W = this.pxW;
    const H = this.pxH;
    const L = this.spec.lines ?? [];
    const id = this.spec.id;
    c.fillStyle = '#000';
    c.strokeStyle = '#000';
    const k = this.spec.kind;
    if (k === 'card') {
      if (L[0]) {
        const b = { x: W * 0.08, y: H * 0.12, w: W * 0.84, h: H * 0.76 };
        this.boxes.text = b;
        put(c, L[0], b, { id: `${id}/text`, family: FR, weight: 700, maxSize: H * 0.3, minSize: 20, align: 'center' });
      }
    } else if (k === 'doily') {
      // the printed centre card (an oval cartouche) inside the lace
      const cx = W / 2;
      const cy = H / 2;
      c.lineWidth = W * 0.004;
      c.beginPath();
      c.ellipse(cx, cy, W * 0.3, H * 0.22, 0, 0, Math.PI * 2);
      c.stroke();
      c.lineWidth = W * 0.0015;
      c.beginPath();
      c.ellipse(cx, cy, W * 0.285, H * 0.205, 0, 0, Math.PI * 2);
      c.stroke();
      if (L[0]) {
        const b = { x: cx - W * 0.22, y: cy - H * 0.16, w: W * 0.44, h: H * 0.09 };
        this.boxes.heading = b;
        put(c, L[0], b, { id: `${id}/heading`, family: FR, weight: 600, italic: true, maxSize: H * 0.07, minSize: 14, maxLines: 1, align: 'center' });
      }
      if (L[1]) {
        const b = { x: cx - W * 0.25, y: cy - H * 0.07, w: W * 0.5, h: H * 0.2 };
        this.boxes.text = b;
        put(c, L[1], b, { id: `${id}/line`, family: BS, weight: 800, maxSize: H * 0.09, minSize: 16, maxLines: 3, upper: true, lineHeight: 1.0, align: 'center' });
      }
    } else if (k === 'transcript') {
      // a ruled index card: a red head rule (dark on film), blue lines (pale on film), the quote typed in
      c.fillStyle = '#C23A30';
      c.fillRect(0, H * 0.2, W, H * 0.008);
      c.fillStyle = '#9DB8D8';
      for (let y = H * 0.32; y < H * 0.95; y += H * 0.105) c.fillRect(0, y, W, H * 0.004);
      c.fillStyle = '#000';
      if (L[0]) put(c, L[0], { x: W * 0.05, y: H * 0.04, w: W * 0.9, h: H * 0.15 }, { id: `${id}/heading`, family: BS, weight: 800, maxSize: H * 0.12, minSize: 14, maxLines: 1, upper: true, align: 'left' });
      if (L[1]) {
        const b = { x: W * 0.07, y: H * 0.26, w: W * 0.86, h: H * 0.5 };
        this.boxes.text = b;
        put(c, L[1], b, { id: `${id}/quote`, family: FR, weight: 700, maxSize: H * 0.2, minSize: 16, maxLines: 3, align: 'center' });
      }
      if (L[2]) put(c, L[2], { x: W * 0.3, y: H * 0.78, w: W * 0.65, h: H * 0.13 }, { id: `${id}/source`, family: FR, weight: 400, italic: true, maxSize: H * 0.08, minSize: 12, maxLines: 1, align: 'right' });
    } else if (k === 'pass') {
      // a ticket: a keyline border, the stub to the right of a perforation
      const stub = W * 0.74;
      c.lineWidth = H * 0.012;
      c.strokeRect(H * 0.05, H * 0.05, W - H * 0.1, H * 0.9);
      c.lineWidth = H * 0.004;
      c.strokeRect(H * 0.08, H * 0.08, W - H * 0.16, H * 0.84);
      for (let y = H * 0.06; y < H * 0.94; y += H * 0.045) {
        c.beginPath();
        c.arc(stub, y, H * 0.008, 0, Math.PI * 2);
        c.fill();
      }
      if (L[0]) {
        // (sweep 9) the line and the small line in the top 0.62 (PASS_LAYOUT), so a stamp in the lower band lands on
        // clear ground: No. 16's TOMORROW MORNING was stamped across "to the unsinkable ship" (both garbled)
        const P = PASS_LAYOUT;
        const b = { x: H * 0.14, y: H * P.line[0], w: stub - H * 0.24, h: H * P.line[1] };
        this.boxes.text = b;
        put(c, L[0], b, { id: `${id}/line`, family: BS, weight: 900, maxSize: H * 0.32, minSize: 16, maxLines: 2, upper: true, lineHeight: 0.95, align: 'center' });
      }
      if (L[1]) put(c, L[1], { x: H * 0.14, y: H * PASS_LAYOUT.small[0], w: stub - H * 0.24, h: H * PASS_LAYOUT.small[1] }, { id: `${id}/small`, family: FR, weight: 600, italic: true, maxSize: H * 0.12, minSize: 12, maxLines: 1, align: 'center' });
      if (L[2]) {
        c.save();
        c.translate(stub + (W - stub) / 2, H / 2);
        c.rotate(-Math.PI / 2);
        put(c, L[2], { x: -H * 0.4, y: -(W - stub) * 0.32, w: H * 0.8, h: (W - stub) * 0.64 }, { id: `${id}/serial`, family: BS, weight: 800, maxSize: H * 0.2, minSize: 12, maxLines: 1, align: 'center' });
        c.restore();
      }
    } else if (k === 'calendar') {
      // a tear-off desk-calendar leaf: the binding's torn stubs at the top, year and month, the big numeral, a note
      for (let x = W * 0.08; x < W * 0.92; x += W * 0.06) c.fillRect(x, 0, W * 0.025, H * 0.02);
      c.fillRect(W * 0.06, H * 0.05, W * 0.88, H * 0.005);
      if (L[0]) put(c, L[0], { x: W * 0.06, y: H * 0.06, w: W * 0.88, h: H * 0.1 }, { id: `${id}/year`, family: BS, weight: 800, maxSize: H * 0.09, minSize: 12, maxLines: 1, upper: true, align: 'center' });
      if (L[1]) put(c, L[1], { x: W * 0.06, y: H * 0.16, w: W * 0.88, h: H * 0.1 }, { id: `${id}/month`, family: FR, weight: 700, maxSize: H * 0.09, minSize: 12, maxLines: 1, upper: true, align: 'center' });
      if (L[2]) {
        const b = { x: W * 0.08, y: H * 0.26, w: W * 0.84, h: H * 0.5 };
        this.boxes.text = b;
        put(c, L[2], b, { id: `${id}/day`, family: BS, weight: 900, maxSize: H * 0.5, minSize: 30, maxLines: 1, align: 'center', padding: 2 });
      }
      c.fillRect(W * 0.1, H * 0.79, W * 0.8, H * 0.004);
      if (L[3]) put(c, L[3], { x: W * 0.06, y: H * 0.8, w: W * 0.88, h: H * 0.16 }, { id: `${id}/note`, family: FR, weight: 600, italic: true, maxSize: H * 0.07, minSize: 10, maxLines: 2, align: 'center' });
    }
  }

  /** the doily: die-cut paper lace round the card (an alpha map: scalloped rim, rings of pierced holes, petals) */
  private lace() {
    const W = this.pxW;
    const H = this.pxH;
    const [av, a] = mkCanvas(W / 2, H / 2);
    const s = 0.5;
    const cx = (W / 2) * s;
    const cy = (H / 2) * s;
    const R = Math.min(W, H) * 0.5 * s * 0.98;
    a.fillStyle = '#000';
    a.fillRect(0, 0, av.width, av.height);
    // the paper: a scalloped disc
    a.fillStyle = '#fff';
    a.beginPath();
    const sc = 48;
    for (let i = 0; i <= sc * 8; i++) {
      const t = (i / (sc * 8)) * Math.PI * 2;
      const r = R * (0.955 + 0.045 * Math.pow(Math.abs(Math.sin(t * sc * 0.5)), 0.6));
      const x = cx + Math.cos(t) * r;
      const y = cy + Math.sin(t) * r;
      if (i) a.lineTo(x, y);
      else a.moveTo(x, y);
    }
    a.closePath();
    a.fill();
    // the piercings: rings of holes and teardrop petals (black = cut away)
    a.fillStyle = '#000';
    const ring = (rr: number, n: number, size: number, shape: 'dot' | 'drop' | 'slot', phase = 0) => {
      for (let i = 0; i < n; i++) {
        const t = ((i + phase) / n) * Math.PI * 2;
        const x = cx + Math.cos(t) * rr;
        const y = cy + Math.sin(t) * rr;
        a.save();
        a.translate(x, y);
        a.rotate(t);
        a.beginPath();
        if (shape === 'dot') a.arc(0, 0, size, 0, Math.PI * 2);
        else if (shape === 'slot') a.ellipse(0, 0, size * 2.2, size * 0.55, 0, 0, Math.PI * 2);
        else {
          a.moveTo(-size * 1.8, 0);
          a.quadraticCurveTo(0, -size * 1.2, size * 1.4, 0);
          a.quadraticCurveTo(0, size * 1.2, -size * 1.8, 0);
        }
        a.fill();
        a.restore();
      }
    };
    ring(R * 0.92, sc, R * 0.022, 'dot', 0.5);
    ring(R * 0.85, sc, R * 0.03, 'drop');
    ring(R * 0.77, sc * 2, R * 0.008, 'dot', 0.25);
    ring(R * 0.72, sc, R * 0.022, 'slot', 0.5);
    ring(R * 0.66, sc * 2, R * 0.007, 'dot');
    ring(R * 0.61, sc, R * 0.018, 'drop', 0.5);
    const tex2 = tex(av, false);
    this.mat.alphaMap = tex2;
    this.mat.alphaTest = 0.5;
    this.mat.needsUpdate = true;
    // emboss the lace on the plate: faint grey rings round the cut-outs read as pressed paper
    const c = this.pc;
    c.save();
    c.globalAlpha = 0.18;
    c.strokeStyle = '#000';
    c.lineWidth = 3;
    for (const rr of [0.81, 0.69, 0.585]) {
      c.beginPath();
      c.arc(W / 2, H / 2, (rr * Math.min(W, H)) / 2, 0, Math.PI * 2);
      c.stroke();
    }
    c.restore();
  }

  /** add a rubber stamp's impression (a decal on the card, invisible until stamp(i, k) inks it); returns its index */
  addStamp(o: StampSpec) {
    const sw = this.w * (o.size ?? 0.6);
    const pxw = 1400;
    const [cv, c] = mkCanvas(pxw, pxw * 0.32);
    const sh = sw * 0.32;
    drawStamp(c, cv.width, cv.height, o, `${this.spec.id}/stamp${this.stamps.length}`);
    const t = tex(cv, true);
    const film = this.mode === 'film';
    const red = o.ink !== 'ink';
    const colour = film ? (red ? '#3A3634' : '#1C1A19') : red ? '#B8262A' : AL.ink;
    const mat = new THREE.MeshStandardMaterial({ color: colour, alphaMap: t, transparent: true, opacity: 0, roughness: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    if (this.cin) {
      mat.envMap = this.cin.envMap;
      mat.envMapIntensity = 0.12;
    }
    const m = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), mat);
    m.position.set((o.x - 0.5) * this.w, (0.5 - o.y) * this.h, 0.0006);
    m.rotation.z = o.rot ?? 0;
    m.renderOrder = 2;
    this.pivot.add(m);
    this.stamps.push({ mesh: m, mat });
    return this.stamps.length - 1;
  }
  /** a stamp's ink 0..1 (1 = fully printed); set per sub-frame */
  stamp(i: number, k: number) {
    const s = this.stamps[i];
    if (!s) return;
    s.mat.opacity = clamp01(k);
    s.mesh.visible = k > 0.001;
  }
  /** a stamp's centre, group-local (m) */
  stampLocal(i: number) {
    return this.stamps[i]?.mesh.position.clone() ?? new THREE.Vector3();
  }
  /** group-local points: 'card' (centre) · 'text' (the main line) · 'heading' */
  local(name: 'card' | 'text' | 'heading') {
    if (name === 'card') return new THREE.Vector3();
    const b = this.boxes[name] ?? this.boxes.text;
    return b ? this.toLocal(b.x + b.w / 2, b.y + b.h / 2) : new THREE.Vector3();
  }
  world(name: 'card' | 'text' | 'heading') {
    return this.group.localToWorld(this.local(name));
  }
}

/** draw a rubber stamp's impression as ALPHA on a transparent canvas: caps in a double-ruled box, inked unevenly */
export function drawStamp(c: CanvasRenderingContext2D, W: number, H: number, o: StampSpec, id: string) {
  const r = rng(o.seed ?? 5);
  c.clearRect(0, 0, W, H);
  c.fillStyle = '#fff';
  c.strokeStyle = '#fff';
  const pad = H * 0.08;
  if ((o.frame ?? 'box') === 'box') {
    c.lineWidth = H * 0.06;
    c.strokeRect(pad, pad, W - 2 * pad, H - 2 * pad);
    c.lineWidth = H * 0.02;
    c.strokeRect(pad + H * 0.09, pad + H * 0.09, W - 2 * pad - H * 0.18, H - 2 * pad - H * 0.18);
  }
  put(c, o.text, { x: pad + H * 0.14, y: pad + H * 0.12, w: W - 2 * pad - H * 0.28, h: H - 2 * pad - H * 0.24 }, { id, family: BS, weight: 900, maxSize: H * 0.7, minSize: 20, maxLines: 1, upper: true, align: 'center', tracking: 0.04, padding: 2 });
  // uneven ink: the rubber misses in patches, heavier at one side (the stamp rocked as it landed)
  c.save();
  c.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 900; i++) {
    const x = r() * W;
    const y = r() * H;
    const side = x / W;
    c.fillStyle = `rgba(0,0,0,${(0.15 + 0.6 * r() * r()) * (0.4 + 0.8 * side)})`;
    c.beginPath();
    c.ellipse(x, y, 2 + r() * 10, 1 + r() * 5, r() * 3, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

// re-exported conveniences for callers
export { lerp, hash };
