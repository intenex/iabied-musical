import * as THREE from 'three';
import { WD } from '../songs/world/palette.ts';
import { SHARED, A_PRINT } from '../songs/world/copy.ts';
import { fitText, drawFitted, fontString } from '../kit/fit.ts';
import { hasCJK } from '../kit/i18n.ts';
import { drawBenchProps, REF as BENCH_REF } from './wd-bench.ts';
import type { Cinema } from '../cinema.ts';

/**
 * THE WOODBLOCK LOOK (No. 12 "The World Doesn't End When You Die"; builder A
 * owns it, every builder's woodblock shots use it). The 3D world renders as a
 * real ukiyo-e print: a sumi KEYBLOCK line with brush-pressure width, FLAT
 * pigment fills with the block's WOOD GRAIN printed into them, BOKASHI (the
 * printer's wiped gradient), REGISTRATION SLIP between colour blocks, WASHI
 * fibre showing through the ink, KARAZURI (blind emboss), and the print's
 * frame: the paper margin, the vertical title CARTOUCHE, the red SEAL, the
 * publisher's mark and the edition note `ONE OF ONE · NO REPRINTS`.
 * Storyboard: docs/storyboard-12.md › The look. Edit map: src/cinema/songs/world/EDIT.md › A.
 *
 * ─── API (published; it may only grow) ────────────────────────────────────
 *
 * COLOUR. Pigments are given as DISPLAY colours (hex, e.g. WD.prussian) and
 * come out on screen exactly as written, because every print material runs
 * its colour through the inverse of the Cinema's AgX curve. For that to hold,
 * call `printGrade(cin)` in update() on every print shot (clean grade: no
 * bloom, no halation, no vignette, no lens fringe, a whisper of grain).
 *   printGrade(cin, o?)            the clean print grade; o.night for night prints (a touch of grain), o.glow
 *                                  (0..1) to let machine light bloom (the probes, the mind)
 *   hdr(hex, gain?)                → THREE.Color in the HDR space that displays as `hex` under printGrade
 *                                  (for a MeshBasicMaterial; gain > 1 = emissive machine light)
 *   PIGMENT                        the woodblock pigments by name (= WD, plus a few mixes)
 *
 * MATERIALS (THREE.ShaderMaterial; uniforms are live, animate them per sub-frame):
 *   fillMaterial(o: FillOpts)      a flat colour block. o.ink (hex); o.ink2 + o.bokashi for the wiped gradient;
 *                                  o.grain (0..1 wood grain), o.grainScale, o.grainAngle; o.pattern
 *                                  ('lines' | 'rows' | 'dots' | 'grid' | 'none') with o.patternInk / Scale / Angle /
 *                                  Amt; o.emboss (karazuri, 0..1); o.slip ([dx, dy] design px of registration slip);
 *                                  o.density (ink load 0..1); o.pass (0..1, the block printing as a baren pass);
 *                                  o.wet (0..1, fresh pigment soaking in); o.alpha; o.paper (the sheet colour under
 *                                  the ink, default WD.washi); o.side (THREE.FrontSide default).
 *     uniforms: uInk, uInk2 (vec3 display colours: set with setInk(m, hex, hex2?)), uDensity, uPass, uWet,
 *               uAlpha (use setAlpha(m, a), which also toggles transparency), uBokA, uBokB, uSlip, uSeed
 *   keyMaterial(o?: KeyOpts)       the sumi keyblock line for ribbons (keyLine): ink, roughness, voids,
 *                                  o.pass (the key printing), o.alpha; uniforms uWide (1 = as cut, 2.5 = a heavy,
 *                                  clumsy line) and uWobble (0..1 a shaky hand) for "clumsy" shapes
 *   setInk(m, ink, ink2?)  setAlpha(m, a)  setPass(m, pass, wet?)   helpers for any print material
 *
 * GEOMETRY:
 *   keyLine(pts, o: LineOpts)      a keyblock line as a ribbon mesh: brush-pressure width along the stroke
 *                                  (o.width world units, o.taper [in, out] fractions, o.pressure 0..1 wobble,
 *                                  o.seed), lying in the plane facing o.normal (default +z, toward a camera on
 *                                  +z). Points are smoothed (Catmull-Rom) unless o.smooth === false.
 *   printShape(pts, o: ShapeOpts)  a closed flat shape: a fill (fillMaterial(o.fill)) and its keyline
 *                                  (o.key, false = none), in the plane z = o.z. → THREE.Group with .fill .key
 *   outline(mesh, o?)              the keyline for a real 3D mesh: an inverted hull in sumi, o.width in design
 *                                  px (constant on screen), o.pressure wobble. Added as a child; returned.
 *   curl(o)                        a Hokusai curl (wave claw / steam): spiral points for keyLine (taper it)
 *   cloudBand(w, h, o?)            a banded woodblock cloud outline (a long rounded band with a scalloped edge)
 *   circle(r, n?)  rect(w, h)  ellipse(rx, ry, n?)   small 2D point helpers (THREE.Vector2[])
 *
 * GLSL (for your own print shaders: sky, sea, ground, glass, …):
 *   PRINT_GLSL                     chunk: wdHash, wdNoise, wdFbm, wdToHDR (display → HDR), wdPaper(designPx)
 *                                  (washi fibre sample), wdGrain(p, scale, angle) (wood grain), wdLay(paper,
 *                                  ink, density) (pigment over paper), wdKeyAA(sdf, widthPx) (an anti-aliased
 *                                  constant-width keyline from any SDF), wdDesignPx(clip) (design px from clip).
 *                                  Needs `uniform sampler2D uPaperTex;` bound to paperTexture() (fillMaterial
 *                                  does it; for your own shader add `uPaperTex: { value: paperTexture() }`),
 *                                  and your vertex shader must write `varying float vWdAsp` =
 *                                  projectionMatrix[1][1] / projectionMatrix[0][0] and `vClip` (PRINT_VERT does both);
 *                                  also bind `uSheet: PRINT_SHARED.uSheet` (the sheet's scale for the baren).
 *   PRINT_VERT                     a vertex shader that fills vLocal, vWorld, vClip, vUv for PRINT_GLSL users
 *   paperTexture()                 the shared washi fibre texture (screen-space, generated once, seeded)
 *   paperCanvas(w, h, o?)          a 2D canvas of washi (fibre, mottling) for slips, cards and HUD paper
 *
 * THE FRAME (Canvas2D on ctx.cin.hud; call in hud()):
 *   frame(cin, o: FrameOpts)       the print's margin of washi, the black border, the vertical cartouche
 *                                  (SHARED.cartouche for o.view; o.title overrides), the red seal, the
 *                                  publisher's mark and SHARED.edition in the margin. o.alpha fades it all,
 *                                  o.parts picks pieces ({margin, border, cartouche, seal, edition, publisher}),
 *                                  o.night = an ink-dark sheet (View 7 / night prints), o.cartoucheReveal and
 *                                  o.sealReveal (0..1) print them on.
 *   frameInset(cin, o?)            → {x, y, w, h} the image area inside the margin (design units) so you can
 *                                  keep text and HUD inside the print
 *                                  o.sheet ({ scale, shift, kento }) lays the whole sheet on the printer's
 *                                  bench (deckle edge, shadow, the kento registration notches); fit the view
 *                                  to it with viewCam(cin, { fit: scale }).
 *   slip(c, box, text, o)          a printed caption slip (pale block, double keyline, fitted caps): the way
 *                                  every caption in the film is set. o.voice 'caption' | 'title' | 'note', o.sub
 *   baren(c, x, y, r, o?)          the printer's rubbing pad; barenAt(cin, pass) = where it is during a pass
 *                                  (the same zigzag path the materials' uPass rubs the pigment on along)
 *   bench(cin, sheet)  sheetRect(cin, sheet)   the bench alone, and the sheet's rectangle
 *   seal(c, x, y, size, o?)        the red seal alone (any 2D canvas)
 *   cartouche(c, box, lines, o?)   a vertical title slip alone (any 2D canvas)
 *
 * Everything is a pure function of its inputs (seeded noise only), so frames
 * render in parallel and out of order.
 */

// ───────────────────────────────────────────────────────────── colour

/** the woodblock pigments (display colours) */
export const PIGMENT = {
  ...WD,
  /** a pale Prussian for the bokashi's light end */
  sky: '#C9D5E2',
  /** dawn horizon */
  dawn: '#F2C9A8',
  /** leaf green, light (the field's sunlit rows) */
  leafPale: '#9DB46A',
  /** distant hills (blue-green) */
  hill: '#6F8F86',
  /** earth (bare field, the road) */
  earth: '#B8935A',
  road: '#D9C59A',
  /** a warm grey for the factory walls */
  stone: '#A99C86',
} as const;

const fromS = (c: number) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
const contrastPoly = (x: number) => {
  const x2 = x * x;
  const x4 = x2 * x2;
  return 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232;
};
const contrastD = (x: number) => {
  const x2 = x * x;
  const x4 = x2 * x2;
  return 93 * x4 * x - 200.7 * x4 + 127.84 * x2 * x - 20.604 * x2 + 0.8596 * x + 0.1191;
};
// column-major (as GLSL): the AgX matrices; inM⁻¹ = outM and outM⁻¹ = inM
const IN_M = [0.842479062253094, 0.0423282422610123, 0.0423756549057051, 0.0784335999999992, 0.878468636469772, 0.0784336, 0.0792237451477643, 0.0791661274605434, 0.879142973793104];
const OUT_M = [1.19687900512017, -0.0528968517574562, -0.0529716355144438, -0.0980208811401368, 1.15190312990417, -0.0980434501171241, -0.0990297440797205, -0.0989611768448433, 1.15107367264116];
const mul3 = (m: number[], v: number[]) => [m[0] * v[0] + m[3] * v[1] + m[6] * v[2], m[1] * v[0] + m[4] * v[1] + m[7] * v[2], m[2] * v[0] + m[5] * v[1] + m[8] * v[2]];

/** display sRGB (0..1) → the HDR linear value that the Cinema's AgX + printGrade shows as that colour */
export function unAgx(rgb: [number, number, number]): [number, number, number] {
  const d = rgb.map((c) => Math.pow(fromS(Math.min(1, Math.max(0, c))), 1 / 2.2));
  const p = mul3(IN_M, d);
  const x = p.map((pp) => {
    let t = 0.5;
    for (let k = 0; k < 24; k++) {
      t -= (contrastPoly(t) - pp) / contrastD(t);
      t = Math.min(1, Math.max(0, t));
    }
    return t;
  });
  const l = x.map((t) => Math.pow(2, t * 16.49999 - 12.47393));
  const o = mul3(OUT_M, l);
  return [Math.max(0, o[0]), Math.max(0, o[1]), Math.max(0, o[2])];
}

export function hexRGB(hex: string): [number, number, number] {
  const c = new THREE.Color(hex);
  // THREE.Color(hex) converts sRGB → linear under ColorManagement; take the sRGB values back
  const s = c.clone().convertLinearToSRGB();
  return [s.r, s.g, s.b];
}

/** a THREE.Color in HDR linear that displays as `hex` under printGrade (gain > 1: brighter, glows) */
export function hdr(hex: string, gain = 1) {
  const [r, g, b] = unAgx(hexRGB(hex));
  return new THREE.Color().setRGB(r * gain, g * gain, b * gain, THREE.LinearSRGBColorSpace);
}

/** display colour as a vec3 uniform value (sRGB 0..1) */
export const disp = (hex: string) => new THREE.Vector3(...hexRGB(hex));

// ───────────────────────────────────────────────────────────── the grade

export interface PrintGradeOpts {
  /** a night print: a touch more grain */
  night?: boolean;
  /** 0..1 allow machine light to bloom (the probes, the mind); prints themselves never bloom */
  glow?: number;
  /** extra fade to black (0..1) */
  fade?: number;
}

/** the clean print grade: set it in update() on every print shot (the colours are exact under it) */
export function printGrade(cin: Cinema, o: PrintGradeOpts = {}) {
  const g = cin.grade;
  g.exposure = 1;
  g.bloom = 0.0 + (o.glow ?? 0) * 0.5;
  g.bloomRadius = 0.8;
  g.halation = 0;
  g.vignette = 0;
  g.aberration = 0;
  g.grain = o.night ? 0.02 : 0.012;
  g.lift = [0, 0, 0];
  g.gamma = [1, 1, 1];
  g.gain = [1, 1, 1];
  g.saturation = 1;
  g.contrast = 1;
  g.fade = o.fade ?? 0;
}

// ───────────────────────────────────────────────────────────── seeded random

export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** smooth 1D value noise in -1..1 */
export function noise1(x: number, seed = 0) {
  const h = (n: number) => {
    const s = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  return (h(i) * (1 - u) + h(i + 1) * u) * 2 - 1;
}

// ───────────────────────────────────────────────────────────── the washi

let PAPER_TEX: THREE.Texture | null = null;
const PAPER_N = 1024;

/**
 * The shared washi texture, sampled in SCREEN space by every print material
 * (each frame is a print: the paper belongs to the sheet, not the world).
 *   R = fibre lightness (0.5 neutral; kozo fibres are long, pale, wispy)
 *   G = ink take (0.5 neutral; mottling where the sheet drinks more or less pigment)
 *   B = inclusions (0 none; bark specks and darker fibres)
 * Generated once with a seeded random, tiling.
 */
export function paperTexture(): THREE.Texture {
  if (PAPER_TEX) return PAPER_TEX;
  const N = PAPER_N;
  const mk = () => {
    const cv = document.createElement('canvas');
    cv.width = N;
    cv.height = N;
    return { cv, c: cv.getContext('2d')! };
  };
  const wrapDraw = (fn: (ox: number, oy: number) => void, x: number, y: number, r: number) => {
    for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) if (x + ox > -r && x + ox < N + r && y + oy > -r && y + oy < N + r) fn(ox, oy);
  };
  const R = rng(1201);
  // R: fibres
  const fr = mk();
  fr.c.fillStyle = 'rgb(128,128,128)';
  fr.c.fillRect(0, 0, N, N);
  fr.c.lineCap = 'round';
  for (let i = 0; i < 2600; i++) {
    const x = R() * N;
    const y = R() * N;
    const len = 14 + Math.pow(R(), 2) * 120;
    const a = R() * Math.PI * 2;
    const bend = (R() - 0.5) * 1.6;
    const light = R() < 0.82;
    const w = 0.35 + R() * (light ? 1.1 : 0.6);
    const al = light ? 0.05 + R() * 0.16 : 0.04 + R() * 0.1;
    wrapDraw(
      (ox, oy) => {
        const c = fr.c;
        c.strokeStyle = light ? `rgba(255,255,255,${al})` : `rgba(0,0,0,${al})`;
        c.lineWidth = w;
        c.beginPath();
        const x0 = x + ox;
        const y0 = y + oy;
        const x1 = x0 + Math.cos(a) * len;
        const y1 = y0 + Math.sin(a) * len;
        const mx = (x0 + x1) / 2 + Math.cos(a + Math.PI / 2) * len * bend * 0.3;
        const my = (y0 + y1) / 2 + Math.sin(a + Math.PI / 2) * len * bend * 0.3;
        c.moveTo(x0, y0);
        c.quadraticCurveTo(mx, my, x1, y1);
        c.stroke();
      },
      x,
      y,
      len + 4,
    );
  }
  // fine short fibres (the felted body of the sheet)
  for (let i = 0; i < 9000; i++) {
    const x = R() * N;
    const y = R() * N;
    const len = 2 + R() * 9;
    const a = R() * Math.PI * 2;
    const light = R() < 0.6;
    fr.c.strokeStyle = light ? `rgba(255,255,255,${0.04 + R() * 0.08})` : `rgba(0,0,0,${0.03 + R() * 0.06})`;
    fr.c.lineWidth = 0.4 + R() * 0.6;
    fr.c.beginPath();
    fr.c.moveTo(x, y);
    fr.c.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    fr.c.stroke();
  }
  // G: ink take (mottling)
  const gm = mk();
  gm.c.fillStyle = 'rgb(128,128,128)';
  gm.c.fillRect(0, 0, N, N);
  for (let i = 0; i < 420; i++) {
    const x = R() * N;
    const y = R() * N;
    const rad = 10 + Math.pow(R(), 1.5) * 150;
    const dark = R() < 0.5;
    const al = 0.05 + R() * 0.09;
    wrapDraw(
      (ox, oy) => {
        const g = gm.c.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rad);
        g.addColorStop(0, dark ? `rgba(0,0,0,${al})` : `rgba(255,255,255,${al})`);
        g.addColorStop(1, 'rgba(128,128,128,0)');
        gm.c.fillStyle = g;
        gm.c.fillRect(x + ox - rad, y + oy - rad, rad * 2, rad * 2);
      },
      x,
      y,
      rad,
    );
  }
  // B: inclusions
  const bi = mk();
  bi.c.fillStyle = 'rgb(0,0,0)';
  bi.c.fillRect(0, 0, N, N);
  for (let i = 0; i < 160; i++) {
    const x = R() * N;
    const y = R() * N;
    const len = 1 + R() * (R() < 0.15 ? 16 : 4);
    const a = R() * Math.PI * 2;
    bi.c.strokeStyle = `rgba(255,255,255,${0.35 + R() * 0.5})`;
    bi.c.lineWidth = 0.6 + R() * 1.1;
    bi.c.lineCap = 'round';
    bi.c.beginPath();
    bi.c.moveTo(x, y);
    bi.c.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    bi.c.stroke();
  }
  const out = mk();
  const A = fr.c.getImageData(0, 0, N, N).data;
  const B = gm.c.getImageData(0, 0, N, N).data;
  const C = bi.c.getImageData(0, 0, N, N).data;
  const img = out.c.createImageData(N, N);
  for (let i = 0; i < N * N * 4; i += 4) {
    img.data[i] = A[i];
    img.data[i + 1] = B[i];
    img.data[i + 2] = C[i];
    img.data[i + 3] = 255;
  }
  out.c.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(out.cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.NoColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  PAPER_TEX = tex;
  return tex;
}

/**
 * A 2D canvas of washi for slips, cards and HUD paper: base colour, kozo fibres,
 * mottling and a few inclusions. Seeded; tile it with createPattern if you like.
 */
export function paperCanvas(w: number, h: number, o: { base?: string; seed?: number; fibres?: number; mottle?: number } = {}) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const c = cv.getContext('2d')!;
  const R = rng(o.seed ?? 77);
  c.fillStyle = o.base ?? WD.washi;
  c.fillRect(0, 0, w, h);
  const mot = o.mottle ?? 1;
  for (let i = 0; i < 60; i++) {
    const x = R() * w;
    const y = R() * h;
    const rad = (0.04 + R() * 0.18) * Math.max(w, h);
    const g = c.createRadialGradient(x, y, 0, x, y, rad);
    const dark = R() < 0.5;
    g.addColorStop(0, dark ? `rgba(120,96,60,${0.04 * mot})` : `rgba(255,252,240,${0.05 * mot})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  const n = Math.round(((o.fibres ?? 1500) * w * h) / 1e6);
  c.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const x = R() * w;
    const y = R() * h;
    const len = 6 + Math.pow(R(), 2) * 70;
    const a = R() * Math.PI * 2;
    const light = R() < 0.8;
    c.strokeStyle = light ? `rgba(255,253,245,${0.12 + R() * 0.22})` : `rgba(110,88,58,${0.06 + R() * 0.1})`;
    c.lineWidth = 0.4 + R() * 1.0;
    c.beginPath();
    c.moveTo(x, y);
    const b = (R() - 0.5) * len * 0.5;
    c.quadraticCurveTo(x + Math.cos(a) * len * 0.5 - Math.sin(a) * b, y + Math.sin(a) * len * 0.5 + Math.cos(a) * b, x + Math.cos(a) * len, y + Math.sin(a) * len);
    c.stroke();
  }
  for (let i = 0; i < (w * h) / 40000; i++) {
    c.fillStyle = `rgba(70,52,30,${0.2 + R() * 0.35})`;
    c.beginPath();
    c.arc(R() * w, R() * h, 0.4 + R() * 0.9, 0, Math.PI * 2);
    c.fill();
  }
  return cv;
}

// ───────────────────────────────────────────────────────────── GLSL

/** the baren's zigzag rows over the frame during a pass (shader coverage and barenAt() agree) */
export const BAREN_ROWS = 5;

/**
 * Uniforms shared by every print material (one object, set once per sub-frame): uSheet = (scale, shift x, shift
 * y in NDC) of the sheet when it lies on the bench smaller than the frame (wd-view's viewCam sets it from
 * o.fit, and resets it to 1 otherwise), so the baren's coverage follows the pad on the sheet.
 */
export const PRINT_SHARED = {
  uSheet: { value: new THREE.Vector3(1, 0, 0) },
  /** the baren's stroke during a pass (setStroke): a.xy -> b.xy in sheet NDC (y up); all zero = the zigzag rows */
  uStroke: { value: new THREE.Vector4(0, 0, 0, 0) },
  /** x = the pad's radius, y = lag (design px at 540 px off the stroke's line), z = tail (share of the pass), w = on */
  uStrokeP: { value: new THREE.Vector4(0, 0, 0, 0) },
};
export function setSheet(scale = 1, shiftX = 0, shiftY = 0) {
  PRINT_SHARED.uSheet.value.set(scale, shiftX, shiftY);
}

/**
 * One baren stroke across the sheet (the intro's colour passes): the pad glides from `a` to `b` (sheet fractions,
 * u right, v down) over the first 1 - `tail` of the pass value; the colour arrives under it and spreads out from
 * its track, lagging `lag` design px at 540 px off the line (quadratic), then fills the rest over the tail.
 * `r` = the pad's radius in design px (the sheet at scale 1). Shader side: wdStroke() in PRINT_GLSL.
 */
export interface BarenStroke {
  a: readonly [number, number];
  b: readonly [number, number];
  r: number;
  lag: number;
  tail: number;
}
/** set the stroke the passes in progress are rubbed along, or null for the zigzag rows (br, the outro) */
export function setStroke(s: BarenStroke | null) {
  const U = PRINT_SHARED.uStroke.value;
  const P = PRINT_SHARED.uStrokeP.value;
  if (!s) {
    U.set(0, 0, 0, 0);
    P.set(0, 0, 0, 0);
    return;
  }
  U.set(s.a[0] * 2 - 1, 1 - s.a[1] * 2, s.b[0] * 2 - 1, 1 - s.b[1] * 2);
  P.set(s.r, s.lag, s.tail, 1);
}

/** a vertex shader for print shaders: vLocal (object space), vWorld, vClip, vUv; slip in design px */
export const PRINT_VERT = /* glsl */ `
uniform vec2 uSlip;
varying vec3 vLocal;
varying vec3 vWorld;
varying vec4 vClip;
varying vec2 vUv;
varying float vWdAsp;
void main(){
  vWdAsp = projectionMatrix[1][1] / projectionMatrix[0][0];
  vLocal = position;
  vUv = uv;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  vec4 clip = projectionMatrix * viewMatrix * w;
  // registration slip: the block lands a hair off the key, in design px (short side = 1080)
  float asp = projectionMatrix[1][1] / projectionMatrix[0][0];
  vec2 k = vec2(1.0 / max(asp, 1.0), min(asp, 1.0)) / 540.0;
  clip.xy += uSlip * k * clip.w;
  vClip = clip;
  gl_Position = clip;
}`;

/**
 * Black ink over a printed block (View 7, br's flood) is printed black-on-black (shomenzuri; sweep 7: a flat fill before,
 * so View 7 read as faint grey lines on a blank black sheet): each block keeps a trace of its own value, a matte sumi
 * where it was dark (`matte` darker) and a glossier black where it was pale (`gloss` lighter, by its value between `from`
 * and `to`), and the glossy black catches a soft warm sheen (`sheen`) from a lamp up to the left of the frame (`lamp`, in
 * screen -1..1; `reach` its falloff). The view is still there under the black, only where the light skims it.
 */
export const INK_TONE = { from: 0.15, to: 0.85, matte: 0.12, gloss: 0.6, sheen: 0.035, lamp: [-0.6, 0.75] as [number, number], reach: 1.7 };
const glf = (v: number) => v.toFixed(4);

/**
 * THE SHEET AS A PHOTOGRAPHED OBJECT (sweep 10). The print system printed block by block already, but what it showed
 * was a flat scan: no surface, no lamp. PHOTO adds, for every print material at once (they all call wdPaper, wdTake
 * and wdToHDR below):
 *   - RELIEF: the washi's laid fibres and its tooth stand up under a raking lamp (lit on the lamp's side, shaded on
 *     the other), on bare paper and under the ink alike;
 *   - FLECKS: the ink sits in the tooth, so the paper's high points stay unprinted where the pressure was light;
 *   - RUB: the baren's hand-wide curved streaks of heavier and lighter ink across each block;
 *   - LAMP: a soft falloff across the sheet from the bench's lamp (the same place as BENCH_LAMP.at), also laid on the
 *     margin in frame().
 * Everything is a function of the SHEET's own design px (through uSheet, so it stays on the sheet when the sheet lies
 * small on the bench) and never of time: nothing can boil or swim. `?wdphoto=0` shows the film as it was before.
 * The lithograph (v3) and the atlas (bd) are other media with their own lamps: they sample wdPaperRaw and gain nothing.
 * Edit map: src/cinema/songs/world/EDIT.md > Look (sweep 10).
 */
export const PHOTO = {
  /** the whole look; `?wdphoto=0` on the studio or render URL turns it off (the before) */
  on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('wdphoto') === '0'),
  /** the lamp, in fractions of the sheet (u right, v down): up and to the left, off the sheet (= BENCH_LAMP.at) */
  lamp: [0.22, -0.12] as [number, number],
  /** how much darker the sheet is at the far corner from the lamp (0..1) */
  fall: 0.07,
  /** where the falloff starts and ends, in sheet diagonals from the lamp */
  near: 0.18,
  far: 0.95,
  /** relief of the laid fibres under the lamp (0 = none) */
  fibre: 0.27,
  /** relief of the paper's tooth (0 = none) and its size (cycles per design px; 0.34 = about 3 px) */
  tooth: 0.07,
  toothF: 0.34,
  /** the most a fibre or a tooth may lighten or darken (so no speck ever reads as a spot) */
  reliefMax: 0.05,
  /** unprinted flecks: how much ink a fleck loses (0..1) and how rare they are (0.6 = many, 0.8 = a few) */
  fleck: 0.22,
  fleckAt: 0.75,
  /** how much of a fleck is left where the ink is far darker than the sheet (a night sky: a full fleck there reads as a star) */
  fleckDark: 0.3,
  /** the baren's rub: the swing in ink density along its streaks (0 = none) and the streaks' width in design px */
  rub: 0.05,
  rubWidth: 150,
};

/** PHOTO's shader half (inside PRINT_GLSL, after wdPaperRaw): wdSheetPx, wdPaper (which also sets wdShade), wdPhotoTake */
const PHOTO_GLSL = /* glsl */ `
// design px in the SHEET's own frame (the sheet may lie smaller on the bench: uSheet)
vec2 wdSheetH(){ return 540.0 * vec2(max(vWdAsp, 1.0), max(1.0 / vWdAsp, 1.0)); }
float wdSheetK(){ return uSheet.x > 0.01 ? uSheet.x : 1.0; }
vec2 wdSheetPx(vec2 px){
  vec2 H = wdSheetH();
  vec2 sh = uSheet.x > 0.01 ? uSheet.yz : vec2(0.0);
  return ((px / H - sh) / wdSheetK()) * H;
}
// the sheet's surface: laid fibres stand proud, and the tooth between them
float wdHeight(vec2 sp){
  float f = texture2D(uPaperTex, sp / 1024.0).r - 0.5;
  float t = (wdNoise(sp * ${glf(PHOTO.toothF)}) - 0.5) + (wdNoise(sp * ${glf(PHOTO.toothF * 2.6)} + 4.2) - 0.5) * 0.5;
  return f * ${glf(PHOTO.fibre)} + t * ${glf(PHOTO.tooth)};
}
// the washi under this fragment (as wdPaperRaw, on the sheet), and the lamp on it: relief and falloff -> wdShade
vec3 wdPaper(vec2 px){
  vec2 sp = wdSheetPx(px);
  vec2 H = wdSheetH();
  vec2 lp = vec2(${glf(PHOTO.lamp[0] * 2 - 1)}, ${glf(1 - PHOTO.lamp[1] * 2)}) * H;
  vec2 L = normalize(lp - sp);
  // the fine relief fades while the sheet lies small on the bench (it would alias there)
  float fine = smoothstep(0.45, 0.85, wdSheetK());
  float relief = (wdHeight(sp) - wdHeight(sp + L * 1.6)) * fine;
  float d = length(sp - lp) / (2.0 * length(H));
  float lamp = 1.0 - ${glf(PHOTO.fall)} * smoothstep(${glf(PHOTO.near)}, ${glf(PHOTO.far)}, d);
  wdShade = lamp * (1.0 + clamp(relief, -${glf(PHOTO.reliefMax)}, ${glf(PHOTO.reliefMax)}));
  return wdPaperRaw(sp);
}
// the baren's rub (-1..1): hand-wide curved streaks from its zig and its zag, and the pressure's slow mottle
float wdRub(vec2 sp){
  vec2 w = vec2(wdNoise(sp * 0.0031 + 2.3), wdNoise(sp * 0.0031 + 8.9)) - 0.5;
  float k = 6.2832 / ${glf(PHOTO.rubWidth)};
  float s = sin(length(sp - vec2(-900.0, -1400.0)) * k + w.x * 5.0) * 0.5 + sin(length(sp - vec2(1300.0, -1700.0)) * k * 0.86 + w.y * 5.0) * 0.5;
  float m = (wdFbm(sp * 0.011 + 3.0) - 0.5) * 2.0;
  return clamp(s * 0.55 + m * 0.6, -1.0, 1.0);
}
// the block's ink take from the hand's pressure: the rub's streaks, and flecks left unprinted on the tooth's high
// points (more of them where the rub was light)
float wdPhotoTake(vec2 px){
  vec2 sp = wdSheetPx(px);
  float rub = wdRub(sp);
  float hi = wdNoise(sp * 0.62 + 31.7) * 0.65 + wdNoise(sp * 0.21 + 5.3) * 0.35;
  float fl = smoothstep(${glf(PHOTO.fleckAt)}, ${glf(PHOTO.fleckAt + 0.14)}, hi + (0.5 - 0.5 * rub) * 0.06) * smoothstep(0.45, 0.85, wdSheetK());
  wdFleckAt = fl;
  return (1.0 + ${glf(PHOTO.rub)} * rub) * (1.0 - ${glf(PHOTO.fleck)} * fl);
}
`;

export const PRINT_GLSL = /* glsl */ `
uniform sampler2D uPaperTex;
uniform vec3 uSheet;
uniform vec4 uStroke, uStrokeP;
varying float vWdAsp;
// PHOTO: the lamp's light on this fragment's bit of sheet (set by wdPaper, laid on by wdToHDR), and the unprinted
// fleck here (set by wdTake, eased by wdLay where the ink is far darker than the sheet)
float wdShade = 1.0;
float wdFleckAt = 0.0;
float wdHash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float wdNoise(vec2 p){
  vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(wdHash(i), wdHash(i + vec2(1, 0)), u.x), mix(wdHash(i + vec2(0, 1)), wdHash(i + vec2(1, 1)), u.x), u.y);
}
float wdFbm(vec2 p){ float a = 0.5, s = 0.0; for(int i = 0; i < 4; i++){ s += a * wdNoise(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
// display sRGB -> HDR linear that the Cinema's AgX shows as that colour (under printGrade)
vec3 wdAgxC(vec3 x){ vec3 x2 = x*x, x4 = x2*x2; return 15.5*x4*x2 - 40.14*x4*x + 31.96*x4 - 6.868*x2*x + 0.4298*x2 + 0.1191*x - 0.00232; }
vec3 wdAgxD(vec3 x){ vec3 x2 = x*x, x4 = x2*x2; return 93.0*x4*x - 200.7*x4 + 127.84*x2*x - 20.604*x2 + 0.8596*x + 0.1191; }
vec3 wdToHDR(vec3 s){
  s = clamp(s${PHOTO.on ? ' * wdShade' : ''}, 0.0, 1.0);
  vec3 lin = mix(s / 12.92, pow((s + 0.055) / 1.055, vec3(2.4)), step(0.04045, s));
  vec3 d = pow(lin, vec3(1.0 / 2.2));
  const mat3 inM = mat3(0.842479062253094, 0.0423282422610123, 0.0423756549057051,
                        0.0784335999999992, 0.878468636469772, 0.0784336,
                        0.0792237451477643, 0.0791661274605434, 0.879142973793104);
  const mat3 outM = mat3(1.19687900512017, -0.0528968517574562, -0.0529716355144438,
                         -0.0980208811401368, 1.15190312990417, -0.0980434501171241,
                         -0.0990297440797205, -0.0989611768448433, 1.15107367264116);
  vec3 p = inM * d;
  // the curve is monotonic on 0..1 but S-shaped (Newton alone oscillates): bisect, then polish with Newton
  vec3 lo = vec3(0.0), hi = vec3(1.0);
  for(int i = 0; i < 14; i++){ vec3 mid = (lo + hi) * 0.5; vec3 above = step(p, wdAgxC(mid)); hi = mix(hi, mid, above); lo = mix(mid, lo, above); }
  vec3 x = (lo + hi) * 0.5;
  for(int i = 0; i < 2; i++){ x -= (wdAgxC(x) - p) / wdAgxD(x); x = clamp(x, lo - 1e-4, hi + 1e-4); }
  vec3 l = exp2(x * 16.49999 - 12.47393);
  return max(outM * l, 0.0);
}
// design px (short side 1080) of this fragment, from its clip position (stable under the lens jitter)
vec2 wdDesignPx(vec4 clip){
  vec2 ndc = clip.xy / clip.w;
  float asp = vWdAsp;
  return ndc * vec2(max(asp, 1.0), max(1.0 / asp, 1.0)) * 540.0;
}
// the washi under this fragment: x = fibre (-1..1, + = pale fibre), y = ink take (-1..1), z = inclusion (0..1)
vec3 wdPaperRaw(vec2 px){
  vec3 a = texture2D(uPaperTex, px / 1024.0).rgb;
  vec3 b = texture2D(uPaperTex, px / 1610.0 + vec2(0.37, 0.71)).rgb;
  return vec3((a.r - 0.5) * 2.0 * 0.75 + (b.r - 0.5) * 0.5, (a.g - 0.5) * 2.0 * 0.6 + (b.g - 0.5) * 0.8, max(a.b, b.b * 0.6));
}
${PHOTO.on ? PHOTO_GLSL : 'vec3 wdPaper(vec2 px){ return wdPaperRaw(px); }'}
// the paper's tooth and the baren's uneven pressure (goma-zuri speckle): -1..1, a few px across
float wdTooth(vec2 px){
  float a = wdNoise(px * 0.55) - 0.5;
  float b = wdNoise(px * 1.3 + 7.1) - 0.5;
  float c = wdNoise(px * 0.08 + 3.3) - 0.5;
  return clamp(a * 1.1 + b * 0.7 + c * 0.9, -1.0, 1.0);
}
// a whole print block's ink take at this fragment: grain, fibre, mottle, tooth (multiply the density by it)
float wdTake(vec2 px, vec3 paper, float grain, float grainAmt){
  float t = 1.0 + grain * 0.16 * grainAmt + paper.y * 0.11 - max(paper.x, 0.0) * 0.22 + wdTooth(px) * 0.07;
  ${PHOTO.on ? 't *= wdPhotoTake(px);' : ''}
  return t;
}
// wood grain: the cherry block's long, wavy, slightly knotted lines (returns -1..1)
float wdGrain(vec2 p, float scale, float ang){
  float c = cos(ang), s = sin(ang);
  vec2 q = vec2(c * p.x - s * p.y, s * p.x + c * p.y) * scale;
  float warp = wdFbm(q * vec2(0.15, 0.6)) * 3.2 + wdNoise(q * vec2(0.05, 0.2)) * 4.0;
  float lines = sin((q.y * 3.1 + warp) * 3.14159);
  float fine = sin((q.y * 11.0 + warp * 2.3) * 3.14159) * 0.35;
  return clamp(lines * 0.75 + fine, -1.0, 1.0);
}
// pigment laid on paper: water-based ink, a little transparent, multiplied into the sheet
vec3 wdLay(vec3 paper, vec3 ink, float d){
  ${PHOTO.on ? `// a fleck shows the sheet through the ink: ease it where that jump is large (dark ink on a pale sheet)
  float fk = mix(1.0, ${glf(PHOTO.fleckDark)}, smoothstep(0.3, 0.7, abs(dot(paper - ink, vec3(0.299, 0.587, 0.114)))));
  d *= (1.0 - ${glf(PHOTO.fleck)} * wdFleckAt * fk) / (1.0 - ${glf(PHOTO.fleck)} * wdFleckAt);` : ''}
  d = clamp(d, 0.0, 1.0);
  vec3 m = paper * clamp(ink / max(paper, vec3(0.05)), 0.0, 1.0);
  // light pigments on light paper: mix; darker ones multiply
  vec3 o = mix(paper, mix(ink, m, 0.35), d);
  return o;
}
// black-on-black (INK_TONE): the black over a block that was \`col\`, for a frame at clip position \`clip\`
vec3 wdBlackOn(vec3 col, vec3 inkc, vec4 clip){
  float l = dot(col, vec3(0.299, 0.587, 0.114));
  float gl = smoothstep(${glf(INK_TONE.from)}, ${glf(INK_TONE.to)}, l);
  vec2 s = clip.xy / clip.w;
  float lamp = 1.0 - smoothstep(0.0, ${glf(INK_TONE.reach)}, length((s - vec2(${glf(INK_TONE.lamp[0])}, ${glf(INK_TONE.lamp[1])})) * vec2(0.75, 1.0)));
  return inkc * (1.0 - ${glf(INK_TONE.matte)} + ${glf(INK_TONE.gloss)} * gl) + vec3(1.0, 0.93, 0.82) * ${glf(INK_TONE.sheen)} * gl * lamp * lamp;
}
// heat: the blue bleached toward white and ochre (docs/storyboard-12.md › Colour and light)
vec3 wdHeat(vec3 c, float h){
  if(h <= 0.0) return c;
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  vec3 bleached = mix(vec3(l), vec3(0.96, 0.93, 0.86), 0.45) + vec3(0.05, 0.03, -0.04);
  // blues lose the most (the sky and the sea go first)
  float blue = clamp((c.b - max(c.r, c.g)) * 3.0, 0.0, 1.0);
  return mix(c, bleached, clamp(h * (0.55 + 0.45 * blue), 0.0, 1.0));
}
// an anti-aliased keyline of constant screen width from a signed distance (any units): 1 on the line
float wdKeyAA(float sdf, float widthPx){
  float fw = max(fwidth(sdf), 1e-6);
  float dpx = abs(sdf) / fw;
  return 1.0 - smoothstep(widthPx * 0.5 - 0.75, widthPx * 0.5 + 0.75, dpx);
}
// the baren's stroke (setStroke in JS): how far this point lies behind the pigment's front, in design px (x; + =
// rubbed), and how soft the front is there (y). The pad glides a -> b over the first 1 - tail of the pass; the
// colour arrives under its front half and spreads out from its track, lagging lag * (d / 540)^2 at d px off the
// line, then catches up and fills to past the pad's far edge over the tail. The front never runs ahead of the pad.
vec2 wdStroke(vec2 p, float pass, float seed){
  vec2 H = 540.0 * vec2(max(vWdAsp, 1.0), max(1.0 / vWdAsp, 1.0));
  vec2 q = ((p / H - uSheet.yz) / max(uSheet.x, 0.05)) * H;
  vec2 a = uStroke.xy * H;
  vec2 ab = uStroke.zw * H - a;
  float L = max(length(ab), 1.0);
  vec2 dir = ab / L;
  vec2 w = q - a;
  float along = dot(w, dir);
  float d = abs(dot(w, vec2(-dir.y, dir.x)));
  float R = max(uStrokeP.x, 1.0);
  float tail = clamp(uStrokeP.z, 0.0, 0.9);
  float k = clamp(pass / (1.0 - tail), 0.0, 1.0);
  float c = smoothstep(1.0 - tail, 1.0, pass);
  float disc = sqrt(max(0.0, 1.0 - (d / R) * (d / R)));
  float lag = uStrokeP.y * (d / 540.0) * (d / 540.0);
  // the hand-rubbed front: ragged, always behind the clean front (so never ahead of the pad)
  float rag = wdFbm(p * 0.012 + seed) * 56.0 + wdNoise(p * 0.08 + seed) * 12.0;
  float front = k * L + R * 0.55 * disc - lag * (1.0 - c) + c * R * 1.25;
  return vec2(front - rag - along, 14.0 + d * 0.12);
}
// the baren's rub: pigment arriving in overlapping circular rubbing strokes (returns 0..1 coverage)
float wdBaren(vec2 p, float pass, float seed){
  if(pass >= 0.999) return 1.0;
  if(pass <= 0.001) return 0.0;
  if(uStrokeP.w > 0.5){
    vec2 s = wdStroke(p, pass, seed);
    return smoothstep(0.0, s.y, s.x);
  }
  // the baren travels in BAREN_ROWS zigzag rows over the frame, top to bottom (barenPath() in JS draws it on the
  // same path): everything above its row is rubbed, and its row is rubbed up to where the pad is now
  float K = ${BAREN_ROWS.toFixed(1)};
  vec2 n = p / (540.0 * vec2(max(vWdAsp, 1.0), max(1.0 / vWdAsp, 1.0)));
  n = (n - uSheet.yz) / max(uSheet.x, 0.05);
  float u = pass * K;
  float row = floor(u);
  float f = u - row;
  float jit = (wdFbm(p * 0.012 + seed) - 0.5) * 0.22 + (wdNoise(p * 0.08 + seed) - 0.5) * 0.05;
  float rowP = (1.0 - n.y) * 0.5 * K + jit * 0.8;
  float rp = floor(rowP);
  float dir = mod(row, 2.0) < 0.5 ? 1.0 : -1.0;
  float x = -1.25 + 2.5 * f;
  float along = dir > 0.0 ? x - n.x : n.x + x;
  float cur = smoothstep(-0.08, 0.08, along + jit);
  // the pad is round: the row's lower and upper edges are rubbed a little behind the centre
  float edge = abs(fract(rowP) - 0.5) * 2.0;
  cur *= smoothstep(-0.25, 0.1, along + jit - edge * edge * 0.18);
  float c = rp < row ? 1.0 : (rp > row ? 0.0 : cur);
  return clamp(c, 0.0, 1.0);
}
`;

// ───────────────────────────────────────────────────────────── fill material

export type BokashiAxis = 'x' | 'y' | 'z' | 'worldY' | 'worldZ' | 'screenY';

export interface FillOpts {
  ink: string;
  /** the bokashi's other colour (default: the paper, i.e. the pigment wiped off to nothing) */
  ink2?: string;
  /** the wiped gradient: along `axis`, from `from` (all ink2) to `to` (all ink); wobble = hand-wiped irregularity */
  bokashi?: { axis: BokashiAxis; from: number; to: number; wobble?: number; pow?: number };
  /** 0..1 wood grain strength (default 0.35) */
  grain?: number;
  /** grain lines per world unit (default 1.4) */
  grainScale?: number;
  /** radians (default 0: horizontal grain) */
  grainAngle?: number;
  pattern?: 'none' | 'lines' | 'rows' | 'dots' | 'grid';
  patternInk?: string;
  /** pattern cells per world unit */
  patternScale?: number;
  patternAngle?: number;
  /** 0..1 */
  patternAmt?: number;
  /** pattern line width as a fraction of a cell (default 0.18) */
  patternWidth?: number;
  /** karazuri: blind-embossed relief (0..1), light from above: raised bands along local x */
  emboss?: number;
  /** emboss bands per world unit (default 0.5) */
  embossScale?: number;
  /** registration slip in design px */
  slip?: [number, number];
  density?: number;
  pass?: number;
  wet?: number;
  alpha?: number;
  /** the sheet under the ink */
  paper?: string;
  side?: THREE.Side;
  seed?: number;
  /** extra depth bias for coplanar layers (polygonOffset units) */
  layer?: number;
  /** 0..1 heat: the pigment bleached toward white and ochre (uniform uHeat) */
  heat?: number;
}

export type PrintMaterial = THREE.ShaderMaterial & { isPrint: true };

const AXIS: Record<BokashiAxis, number> = { x: 0, y: 1, z: 2, worldY: 3, worldZ: 4, screenY: 5 };
const PATTERN = { none: 0, lines: 1, rows: 2, dots: 3, grid: 4 } as const;

const FILL_FRAG = /* glsl */ `
uniform vec3 uInk, uInk2, uPatInk, uPaperCol;
uniform float uDensity, uPass, uWet, uAlpha, uGrainAmt, uGrainScale, uGrainAng;
uniform float uBokAxis, uBokA, uBokB, uBokWob, uBokPow, uHasBok;
uniform float uPat, uPatScale, uPatAng, uPatAmt, uPatW, uEmboss, uEmbScale, uSeed, uHeat;
uniform vec4 uOver;
varying vec3 vLocal;
varying vec3 vWorld;
varying vec4 vClip;
varying vec2 vUv;
${PRINT_GLSL}
void main(){
  vec2 px = wdDesignPx(vClip);
  vec3 paper = wdPaper(px);
  vec3 sheet = uPaperCol * (1.0 + paper.x * 0.06 + paper.y * 0.015) - paper.z * 0.1;
  // bokashi: the printer wipes the block so the pigment fades along an axis
  vec3 ink = uInk;
  if(uHasBok > 0.5){
    float a = uBokAxis < 0.5 ? vLocal.x : uBokAxis < 1.5 ? vLocal.y : uBokAxis < 2.5 ? vLocal.z : uBokAxis < 3.5 ? vWorld.y : uBokAxis < 4.5 ? vWorld.z : px.y;
    a += (wdFbm(vLocal.xy * 0.9 + uSeed) - 0.5) * uBokWob;
    // the wiped pigment streaks along the wipe
    a += (wdNoise(vec2(px.x * 0.02, px.y * 0.6) + uSeed) - 0.5) * abs(uBokB - uBokA) * 0.06;
    float b = clamp((a - uBokA) / (uBokB - uBokA), 0.0, 1.0);
    b = pow(b, uBokPow);
    ink = mix(uInk2, uInk, b);
  }
  // wood grain: density rides the block's grain, plus the sheet's ink take
  vec2 gp = vLocal.xy + vec2(vLocal.z * 0.7, 0.0);
  float grain = wdGrain(gp + uSeed * 13.0, uGrainScale, uGrainAng);
  float dens = uDensity * wdTake(px, paper, grain, uGrainAmt);
  // pattern (a second, finer block printed over the first)
  if(uPat > 0.5){
    float c = cos(uPatAng), s = sin(uPatAng);
    vec2 q = vec2(c * gp.x - s * gp.y, s * gp.x + c * gp.y) * uPatScale;
    float m = 0.0;
    float hw = uPatW * 0.5;
    if(uPat < 1.5){
      // lines along x (waves, rain, heat shimmer), a hand-cut wobble per line
      float w = (wdNoise(vec2(q.x * 0.35, floor(q.y)) + uSeed) - 0.5) * 0.14;
      float d = abs(fract(q.y + w) - 0.5);
      float fw = fwidth(q.y);
      m = 1.0 - smoothstep(hw - fw, hw + fw, d);
      m *= 1.0 - smoothstep(0.25, 0.5, fw); // fade to tone before it aliases
    } else if(uPat < 2.5){
      float d = abs(fract(q.x) - 0.5);
      float fw = fwidth(q.x);
      m = 1.0 - smoothstep(hw - fw, hw + fw, d);
      m *= 1.0 - smoothstep(0.25, 0.5, fw);
    } else if(uPat < 3.5){
      vec2 f = fract(q) - 0.5;
      float fw = fwidth(q.x);
      m = 1.0 - smoothstep(hw - fw, hw + fw, length(f));
    } else {
      vec2 f = abs(fract(q) - 0.5);
      float d = 0.5 - max(f.x, f.y);
      float fw = fwidth(q.x) + fwidth(q.y);
      m = 1.0 - smoothstep(hw, hw + fw, d);
    }
    ink = mix(ink, uPatInk, m * uPatAmt);
  }
  // the baren pass and fresh pigment
  float cover = wdBaren(px, uPass, uSeed);
  dens *= cover;
  dens *= 1.0 + uWet * (0.18 + 0.25 * (wdFbm(px * 0.02 + uSeed) - 0.5));
  vec3 col = wdLay(sheet, ink, clamp(dens, 0.0, 1.06));
  // pigment pools a little darker in the fibre valleys
  col *= 1.0 - 0.025 * clamp(-paper.x, 0.0, 1.0) * dens;
  // karazuri: the block pressed without ink, relief caught by the light
  if(uEmboss > 0.0){
    // raised bands (the cloud's banding, the wave's lines): a lit upper lip, a shaded lower one
    float q = (vLocal.y + sin(vLocal.x * 0.9 * uEmbScale + uSeed) * 0.16 / uEmbScale) * uEmbScale;
    float d = fract(q) - 0.5;
    float fw = max(fwidth(q), 1e-4);
    float w = max(0.1, fw * 1.5);
    float hi = (1.0 - smoothstep(0.0, w, abs(d - w * 0.5))) * step(0.0, d);
    float lo = (1.0 - smoothstep(0.0, w, abs(d + w * 0.5))) * step(d, 0.0);
    float fade = 1.0 - smoothstep(0.15, 0.35, fw);
    col *= 1.0 + (hi * 0.07 - lo * 0.09) * uEmboss * fade;
  }
  col = wdHeat(col, uHeat);
  // an overprint (View 7's black: black-on-black, wdBlackOn; a pale overprint stays flat)
  vec3 over = uOver.rgb * (1.0 + paper.x * 0.05);
  if(dot(uOver.rgb, vec3(0.3333)) < 0.12) over = wdBlackOn(col, over, vClip);
  col = mix(col, over, uOver.a);
  gl_FragColor = vec4(wdToHDR(col), uAlpha);
}`;

export function fillMaterial(o: FillOpts): PrintMaterial {
  const R = rng((o.seed ?? 1) * 7919 + 13);
  const bok = o.bokashi;
  const m = new THREE.ShaderMaterial({
    vertexShader: PRINT_VERT,
    fragmentShader: FILL_FRAG,
    uniforms: {
      uPaperTex: { value: paperTexture() },
      uSheet: PRINT_SHARED.uSheet,
      uStroke: PRINT_SHARED.uStroke,
      uStrokeP: PRINT_SHARED.uStrokeP,
      uInk: { value: disp(o.ink) },
      uInk2: { value: disp(o.ink2 ?? o.paper ?? WD.washi) },
      uPatInk: { value: disp(o.patternInk ?? WD.sumi) },
      uPaperCol: { value: disp(o.paper ?? WD.washi) },
      uDensity: { value: o.density ?? 1 },
      uPass: { value: o.pass ?? 1 },
      uWet: { value: o.wet ?? 0 },
      uAlpha: { value: o.alpha ?? 1 },
      uGrainAmt: { value: o.grain ?? 0.35 },
      uGrainScale: { value: o.grainScale ?? 1.4 },
      uGrainAng: { value: o.grainAngle ?? 0 },
      uHasBok: { value: bok ? 1 : 0 },
      uBokAxis: { value: bok ? AXIS[bok.axis] : 1 },
      uBokA: { value: bok?.from ?? 0 },
      uBokB: { value: bok?.to ?? 1 },
      uBokWob: { value: bok?.wobble ?? 0.08 },
      uBokPow: { value: bok?.pow ?? 1 },
      uPat: { value: PATTERN[o.pattern ?? 'none'] },
      uPatScale: { value: o.patternScale ?? 4 },
      uPatAng: { value: o.patternAngle ?? 0 },
      uPatAmt: { value: o.patternAmt ?? 1 },
      uPatW: { value: o.patternWidth ?? 0.18 },
      uEmboss: { value: o.emboss ?? 0 },
      uEmbScale: { value: o.embossScale ?? 0.5 },
      uSlip: { value: new THREE.Vector2(...(o.slip ?? [(R() - 0.5) * 2.4, (R() - 0.5) * 2.4])) },
      uSeed: { value: (o.seed ?? 1) * 0.618 },
      uHeat: { value: o.heat ?? 0 },
      uOver: { value: new THREE.Vector4(0, 0, 0, 0) },
    },
    side: o.side ?? THREE.FrontSide,
    transparent: (o.alpha ?? 1) < 1,
    depthWrite: (o.alpha ?? 1) >= 1,
    extensions: { derivatives: true } as never,
  }) as PrintMaterial;
  if (o.layer) {
    m.polygonOffset = true;
    m.polygonOffsetFactor = -o.layer;
    m.polygonOffsetUnits = -o.layer * 4;
  }
  m.isPrint = true;
  return m;
}

/** set a print material's pigment (display hex) and optionally its bokashi partner */
export function setInk(m: THREE.ShaderMaterial, ink: string, ink2?: string) {
  m.uniforms.uInk?.value.copy(disp(ink));
  if (ink2 && m.uniforms.uInk2) m.uniforms.uInk2.value.copy(disp(ink2));
}

/** fade a print material (also flips transparency so it sorts and blends) */
export function setAlpha(m: THREE.ShaderMaterial, a: number) {
  if (!m.uniforms.uAlpha) return;
  m.uniforms.uAlpha.value = a;
  const tr = a < 0.999;
  if (m.transparent !== tr) {
    m.transparent = tr;
    m.depthWrite = !tr;
  }
}

/** heat (0..1) and an overprint colour (hex, amount 0..1: e.g. black ink over the sheet) on any print material */
export function setHeat(m: THREE.ShaderMaterial, heat: number) {
  if (m.uniforms.uHeat) m.uniforms.uHeat.value = heat;
}
export function setOver(m: THREE.ShaderMaterial, hex: string, amt: number) {
  const u = m.uniforms.uOver;
  if (!u) return;
  const [r, g, b] = hexRGB(hex);
  u.value.set(r, g, b, amt);
}

/** the block printing as a baren pass (0 = not yet, 1 = printed) and its fresh-pigment wetness */
export function setPass(m: THREE.ShaderMaterial, pass: number, wet = 0) {
  if (m.uniforms.uPass) m.uniforms.uPass.value = pass;
  if (m.uniforms.uWet) m.uniforms.uWet.value = wet;
}

// ───────────────────────────────────────────────────────────── key material + lines

export interface KeyOpts {
  ink?: string;
  /** 0..1 ragged edge (default 0.35) */
  rough?: number;
  /** 0..1 voids where the ink didn't take (default 0.3) */
  voids?: number;
  pass?: number;
  alpha?: number;
  seed?: number;
  /** the sheet colour (for voids) */
  paper?: string;
  side?: THREE.Side;
  layer?: number;
}

/**
 * THE KEY BLOCK'S IMPRESSION (sweep 10, round 3). A key line was one flat black with a hair of squash at its edges. A
 * pressed line is not flat: the block squeezes its ink out to the rim (`rim`: how much darker the edges are), a wide
 * line's middle prints a little starved, the block's grain showing (`starve`: how far it lifts toward the sheet), and
 * the ridge of squeezed ink on the lamp's side catches the bench lamp (`lip`: a warm lift there; the lamp is
 * PHOTO.lamp, up and to the left). All three need room: they come in only where a line is wider than `wide[0]` design
 * px across (full by `wide[1]`), so hairlines and far lines are the pixels they were, and no line is any wider.
 * `?wdkey=0` shows the flat line.
 */
export const KEY_PRESS = {
  on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('wdkey') === '0'),
  rim: 0.2,
  starve: 0.085,
  lip: 0.06,
  wide: [3, 8] as [number, number],
};

const KEY_VERT = /* glsl */ `
attribute float aU;
attribute float aV;
attribute float aLen;
attribute vec3 aSide;
uniform float uWide, uWobble;
varying float vU;
varying float vV;
varying float vLen;
varying vec4 vClip;
varying vec3 vLocal;
varying float vWdAsp;
void main(){
  vWdAsp = projectionMatrix[1][1] / projectionMatrix[0][0];
  vU = aU; vV = aV; vLen = aLen; vLocal = position;
  // a heavier, wobblier hand (uWide > 1 thickens, uWobble shakes the stroke): a clumsy cutter's line
  float wob = uWobble * (sin(aLen * 5.3) * 0.6 + sin(aLen * 13.1 + 1.7) * 0.4);
  vec3 pos = position + aSide * ((uWide - 1.0) + wob * 2.0);
  vec4 clip = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  vClip = clip;
  gl_Position = clip;
}`;

const KEY_FRAG = /* glsl */ `
uniform vec3 uInk, uPaperCol;
uniform float uRough, uVoids, uPass, uAlpha, uSeed, uHeat, uRub;
uniform vec4 uOver;
varying float vU;
varying float vV;
varying float vLen;
varying vec4 vClip;
varying vec3 vLocal;
${PRINT_GLSL}
void main(){
  vec2 px = wdDesignPx(vClip);
  // ragged edge: the cut wood and the paper's tooth
  float e = abs(vV - 0.5) * 2.0;
  float rag = (wdNoise(vec2(vU * 9.0 + uSeed, 0.0)) - 0.5) * 0.5 + (wdNoise(px * 0.35) - 0.5) * 0.6;
  float edge = 1.0 - uRough * 0.22 + rag * uRough * 0.25;
  float fw = max(fwidth(e), 1e-4);
  float a = 1.0 - smoothstep(edge - fw, edge + fw, e);
  // the key prints along its length during a pass; a colour line (grass, crests) on a baren stroke grows from
  // its root as the stroke's front passes over it
  float grow = uPass * 1.02;
  if(uStrokeP.w > 0.5 && uPass > 0.001 && uPass < 0.999) grow = clamp(wdStroke(px, uPass, uSeed).x / 110.0, 0.0, 1.0) * 1.02;
  // uRub (a colour line that belongs to a block: the grass): on the zigzag pass it is rubbed on where the baren has
  // been, as the fills are, instead of growing from its root from the pass's first frame (sheet 3's grass showed as a
  // row of olive stubs at the sheet's foot while the baren was still at its top, 204.93)
  else if(uRub > 0.5 && uPass > 0.001 && uPass < 0.999){ grow = 1.02; a *= wdBaren(px, uPass, uSeed); }
  a *= smoothstep(vU - 0.02, vU, grow);
  if(a < 0.01) discard;
  vec3 paper = wdPaper(px);
  // voids: paper showing through where the ink didn't take (on fibre ridges)
  float v = smoothstep(0.55, 0.95, paper.x * 0.7 + wdNoise(px * 0.6 + uSeed) * 0.5) * uVoids;
  // ink squash: a hair darker at the line's edges
  vec3 ink = uInk * (1.0 - 0.15 * smoothstep(0.5, 0.95, e));
  ${KEY_PRESS.on ? `// KEY_PRESS: the impression, where the line is wide enough on screen to hold it (2 / fwidth(e) = its width in screen px; fwidth(px) turns that into design px)
  {
    float wpx = 2.0 / max(fwidth(e), 1e-4) * max(fwidth(px.x), fwidth(px.y));
    float wide = smoothstep(${glf(KEY_PRESS.wide[0])}, ${glf(KEY_PRESS.wide[1])}, wpx);
    // the rim takes the squeezed ink; the middle prints starved, along the block's grain
    float g = wdGrain(vLocal.xy * 2.0 + uSeed, 1.4, 0.3) * 0.5 + 0.5;
    ink *= 1.0 - ${glf(KEY_PRESS.rim)} * wide * smoothstep(0.45, 0.95, e);
    ink = mix(ink, uPaperCol, ${glf(KEY_PRESS.starve)} * wide * (1.0 - smoothstep(0.1, 0.7, e)) * (0.45 + 0.55 * g));
    // the ridge on the lamp's side: which way across the line this fragment lies (screen), against the lamp's
    vec2 across = vec2(dFdx(vV), dFdy(vV));
    float al = length(across);
    vec2 lamp = normalize(vec2(${glf(PHOTO.lamp[0] - 0.5)}, ${glf(0.5 - PHOTO.lamp[1])}));
    float side = al > 1e-6 ? dot(across / al, lamp) * (vV - 0.5) * 2.0 : 0.0;
    ink += vec3(1.0, 0.93, 0.8) * ${glf(KEY_PRESS.lip)} * wide * smoothstep(0.5, 0.82, side) * (1.0 - smoothstep(0.86, 1.0, e));
  }` : ''}
  vec3 col = mix(ink, uPaperCol, v * 0.55);
  col = wdHeat(col, uHeat * 0.4);
  col = mix(col, uOver.rgb, uOver.a);
  gl_FragColor = vec4(wdToHDR(col), a * uAlpha);
}`;

export function keyMaterial(o: KeyOpts = {}): PrintMaterial {
  const m = new THREE.ShaderMaterial({
    vertexShader: KEY_VERT,
    fragmentShader: KEY_FRAG,
    uniforms: {
      uPaperTex: { value: paperTexture() },
      uSheet: PRINT_SHARED.uSheet,
      uStroke: PRINT_SHARED.uStroke,
      uStrokeP: PRINT_SHARED.uStrokeP,
      uInk: { value: disp(o.ink ?? WD.sumi) },
      uPaperCol: { value: disp(o.paper ?? WD.washi) },
      uRough: { value: o.rough ?? 0.35 },
      uWide: { value: 1 },
      uWobble: { value: 0 },
      uVoids: { value: o.voids ?? 0.3 },
      uPass: { value: o.pass ?? 1 },
      uAlpha: { value: o.alpha ?? 1 },
      uSeed: { value: (o.seed ?? 3) * 0.731 },
      uHeat: { value: 0 },
      uRub: { value: 0 },
      uOver: { value: new THREE.Vector4(0, 0, 0, 0) },
    },
    side: o.side ?? THREE.DoubleSide,
    // ragged edges are alpha: blend them, but keep depth so lines occlude properly
    transparent: true,
    depthWrite: true,
    extensions: { derivatives: true } as never,
  }) as PrintMaterial;
  m.polygonOffset = true;
  m.polygonOffsetFactor = -(o.layer ?? 2);
  m.polygonOffsetUnits = -(o.layer ?? 2) * 4;
  m.isPrint = true;
  return m;
}

export interface LineOpts extends KeyOpts {
  /** line width in world units */
  width: number;
  /** [in, out] taper lengths as fractions of the stroke (default [0.08, 0.12]) */
  taper?: [number, number];
  /** 0..1 brush-pressure wobble along the stroke (default 0.35) */
  pressure?: number;
  /** the plane's normal (default +z) */
  normal?: THREE.Vector3;
  closed?: boolean;
  /** resample with Catmull-Rom (default true) */
  smooth?: boolean;
  /** samples per world unit after smoothing (default: auto) */
  density?: number;
  /** min width as a fraction at the taper tips (default 0.15) */
  tip?: number;
  /** share an existing key material */
  material?: THREE.Material;
  /** width profile override: (u 0..1) → multiplier */
  profile?: (u: number) => number;
}

export type V2 = THREE.Vector2;
export type V3 = THREE.Vector3;

const toV3 = (p: THREE.Vector2 | THREE.Vector3, z = 0) => (p instanceof THREE.Vector3 ? p.clone() : new THREE.Vector3(p.x, p.y, z));

/** resample a polyline smoothly (Catmull-Rom), about `n` points */
export function resample(pts: THREE.Vector3[], n: number, closed = false, smooth = true) {
  if (pts.length < 2) return pts.map((p) => p.clone());
  if (!smooth) {
    // linear resample by arc length
    const L: number[] = [0];
    const P = closed ? [...pts, pts[0]] : pts;
    for (let i = 1; i < P.length; i++) L.push(L[i - 1] + P[i].distanceTo(P[i - 1]));
    const tot = L[L.length - 1];
    const out: THREE.Vector3[] = [];
    let j = 1;
    for (let k = 0; k < n; k++) {
      const s = (k / (n - 1)) * tot;
      while (j < L.length - 1 && L[j] < s) j++;
      const u = (s - L[j - 1]) / Math.max(1e-9, L[j] - L[j - 1]);
      out.push(P[j - 1].clone().lerp(P[j], Math.min(1, Math.max(0, u))));
    }
    return out;
  }
  const curve = new THREE.CatmullRomCurve3(pts, closed, 'centripetal');
  return curve.getSpacedPoints(Math.max(2, n - 1));
}

/** a keyblock line: a ribbon mesh whose width follows the brush's pressure */
export function keyLine(ptsIn: (THREE.Vector2 | THREE.Vector3)[], o: LineOpts): THREE.Mesh {
  const N = o.normal ?? new THREE.Vector3(0, 0, 1);
  const pts0 = ptsIn.map((p) => toV3(p));
  let len0 = 0;
  for (let i = 1; i < pts0.length; i++) len0 += pts0[i].distanceTo(pts0[i - 1]);
  if (o.closed) len0 += pts0[0].distanceTo(pts0[pts0.length - 1]);
  const n = Math.max(8, Math.min(1200, Math.round(len0 * (o.density ?? Math.max(6, 40 / Math.max(o.width, 0.002) / 8)))));
  const pts = resample(pts0, n, !!o.closed, o.smooth !== false);
  if (o.closed) pts.push(pts[0].clone());
  const M = pts.length;
  const cum: number[] = [0];
  for (let i = 1; i < M; i++) cum.push(cum[i - 1] + pts[i].distanceTo(pts[i - 1]));
  const L = cum[M - 1] || 1;
  const [ti, to] = o.closed ? [0, 0] : (o.taper ?? [0.08, 0.12]);
  const tip = o.tip ?? 0.15;
  const pr = o.pressure ?? 0.35;
  const seed = o.seed ?? 1;
  const pos = new Float32Array(M * 2 * 3);
  const aU = new Float32Array(M * 2);
  const aV = new Float32Array(M * 2);
  const aLen = new Float32Array(M * 2);
  const aSide = new Float32Array(M * 2 * 3);
  const T = new THREE.Vector3();
  const S = new THREE.Vector3();
  for (let i = 0; i < M; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(M - 1, i + 1)];
    T.subVectors(b, a).normalize();
    S.crossVectors(N, T).normalize();
    const u = cum[i] / L;
    let w = 1;
    if (ti > 0) w *= tip + (1 - tip) * Math.sin(Math.min(1, u / ti) * Math.PI * 0.5);
    if (to > 0) w *= tip + (1 - tip) * Math.sin(Math.min(1, (1 - u) / to) * Math.PI * 0.5);
    w *= 1 + pr * (0.55 * noise1(cum[i] * 1.7 / Math.max(o.width * 12, 0.05), seed) + 0.25 * noise1(cum[i] * 5.3 / Math.max(o.width * 12, 0.05), seed + 9));
    if (o.profile) w *= o.profile(u);
    const hw = (o.width * Math.max(0.05, w)) / 2;
    const p = pts[i];
    pos.set([p.x + S.x * hw, p.y + S.y * hw, p.z + S.z * hw], i * 6);
    pos.set([p.x - S.x * hw, p.y - S.y * hw, p.z - S.z * hw], i * 6 + 3);
    aSide.set([S.x * hw, S.y * hw, S.z * hw, -S.x * hw, -S.y * hw, -S.z * hw], i * 6);
    aU[i * 2] = aU[i * 2 + 1] = u;
    aV[i * 2] = 0;
    aV[i * 2 + 1] = 1;
    aLen[i * 2] = aLen[i * 2 + 1] = cum[i];
  }
  const idx: number[] = [];
  for (let i = 0; i < M - 1; i++) {
    const a = i * 2;
    idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aU', new THREE.BufferAttribute(aU, 1));
  g.setAttribute('aV', new THREE.BufferAttribute(aV, 1));
  g.setAttribute('aLen', new THREE.BufferAttribute(aLen, 1));
  g.setAttribute('aSide', new THREE.BufferAttribute(aSide, 3));
  g.setIndex(idx);
  g.computeBoundingSphere();
  const mesh = new THREE.Mesh(g, o.material ?? keyMaterial(o));
  mesh.frustumCulled = false;
  return mesh;
}

export interface ShapeOpts {
  /** the fill (false = key only) */
  fill: FillOpts | false;
  /** the keyline (false = none) */
  key?: LineOpts | false;
  /** z of the shape's plane (default 0) */
  z?: number;
  holes?: THREE.Vector2[][];
  /** share materials */
  fillMaterial?: THREE.Material;
  keyMaterial?: THREE.Material;
}

export type PrintShape = THREE.Group & { fill?: THREE.Mesh; key?: THREE.Mesh };

/** a closed flat print shape: a colour block and its keyline */
export function printShape(pts: THREE.Vector2[], o: ShapeOpts): PrintShape {
  const g = new THREE.Group() as PrintShape;
  const z = o.z ?? 0;
  if (o.fill !== false) {
    const sh = new THREE.Shape(pts);
    for (const h of o.holes ?? []) sh.holes.push(new THREE.Path(h));
    const geo = new THREE.ShapeGeometry(sh, 24);
    geo.translate(0, 0, z);
    const m = new THREE.Mesh(geo, o.fillMaterial ?? fillMaterial(o.fill));
    g.add(m);
    g.fill = m;
  }
  if (o.key) {
    const k = keyLine(
      pts.map((p) => new THREE.Vector3(p.x, p.y, z + 0.0005)),
      { closed: true, smooth: false, ...o.key, material: o.keyMaterial ?? o.key.material },
    );
    g.add(k);
    g.key = k;
  }
  return g;
}

// ───────────────────────────────────────────────────────────── inverted-hull outline

const HULL_VERT = /* glsl */ `
uniform float uWidth, uPressure, uSeed;
varying vec4 vClip;
varying float vWdAsp;
float h1(float n){ return fract(sin(n * 127.1 + uSeed) * 43758.5453); }
float n1(float x){ float i = floor(x), f = fract(x); float u = f * f * (3.0 - 2.0 * f); return mix(h1(i), h1(i + 1.0), u) * 2.0 - 1.0; }
void main(){
  vWdAsp = projectionMatrix[1][1] / projectionMatrix[0][0];
  vec4 clip = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  vec3 nv = normalize(normalMatrix * normal);
  vec2 nc = (projectionMatrix * vec4(nv, 0.0)).xy;
  float l = length(nc);
  nc = l > 1e-5 ? nc / l : vec2(0.0);
  float asp = projectionMatrix[1][1] / projectionMatrix[0][0];
  vec2 k = vec2(1.0 / max(asp, 1.0), min(asp, 1.0)) / 540.0;
  float w = uWidth * (1.0 + uPressure * (0.6 * n1(dot(position, vec3(3.1, 2.3, 1.7))) + 0.3 * n1(dot(position, vec3(9.7, 7.1, 5.3)))));
  clip.xy += nc * w * k * clip.w;
  vClip = clip;
  gl_Position = clip;
}`;

const HULL_FRAG = /* glsl */ `
uniform vec3 uInk;
uniform float uAlpha;
varying vec4 vClip;
${PRINT_GLSL}
void main(){
  vec3 paper = wdPaper(wdDesignPx(vClip));
  vec3 col = uInk * (1.0 + max(paper.x, 0.0) * 0.4);
  gl_FragColor = vec4(wdToHDR(col), uAlpha);
}`;

/** the keyline for a real 3D mesh: an inverted hull in sumi, `width` design px on screen */
export function outline(mesh: THREE.Mesh, o: { width?: number; pressure?: number; ink?: string; seed?: number } = {}) {
  const m = new THREE.ShaderMaterial({
    vertexShader: HULL_VERT,
    fragmentShader: HULL_FRAG,
    uniforms: {
      uPaperTex: { value: paperTexture() },
      uSheet: PRINT_SHARED.uSheet,
      uStroke: PRINT_SHARED.uStroke,
      uStrokeP: PRINT_SHARED.uStrokeP,
      uWidth: { value: o.width ?? 2.2 },
      uPressure: { value: o.pressure ?? 0.4 },
      uSeed: { value: o.seed ?? 1 },
      uInk: { value: disp(o.ink ?? WD.sumi) },
      uAlpha: { value: 1 },
    },
    side: THREE.BackSide,
  });
  const hull = new THREE.Mesh(mesh.geometry, m);
  hull.name = 'outline';
  mesh.add(hull);
  return hull;
}

// ───────────────────────────────────────────────────────────── 2D shape helpers

export const circle = (r: number, n = 64, cx = 0, cy = 0) => Array.from({ length: n }, (_, i) => new THREE.Vector2(cx + Math.cos((i / n) * Math.PI * 2) * r, cy + Math.sin((i / n) * Math.PI * 2) * r));
export const ellipse = (rx: number, ry: number, n = 64, cx = 0, cy = 0) => Array.from({ length: n }, (_, i) => new THREE.Vector2(cx + Math.cos((i / n) * Math.PI * 2) * rx, cy + Math.sin((i / n) * Math.PI * 2) * ry));
export const rect = (w: number, h: number, cx = 0, cy = 0) => [new THREE.Vector2(cx - w / 2, cy - h / 2), new THREE.Vector2(cx + w / 2, cy - h / 2), new THREE.Vector2(cx + w / 2, cy + h / 2), new THREE.Vector2(cx - w / 2, cy + h / 2)];

/**
 * A Hokusai curl: a spiral that tightens into a claw (waves) or rises and
 * curls over (steam). Returns points for keyLine (taper the end: [0.02, 0.5]).
 *   o.r = outer radius, o.turns (default 1.25), o.dir (+1 ccw, -1 cw), o.rise (a lead-in tail, world units,
 *   rising from below), o.tight (0..1, how fast it tightens; default 0.75)
 */
export function curl(o: { x?: number; y?: number; r: number; turns?: number; dir?: number; rise?: number; tight?: number; start?: number; n?: number }) {
  const turns = o.turns ?? 1.25;
  const dir = o.dir ?? 1;
  const n = o.n ?? 60;
  const tight = o.tight ?? 0.75;
  const a0 = o.start ?? -Math.PI / 2;
  const cx = o.x ?? 0;
  const cy = o.y ?? 0;
  const pts: THREE.Vector2[] = [];
  const rise = o.rise ?? 0;
  if (rise > 0) {
    // the tail rises into the curl from below, tangent to the spiral's first point
    const sx = cx + Math.cos(a0) * o.r;
    for (let i = 0; i < 8; i++) pts.push(new THREE.Vector2(sx - dir * Math.sin((i / 8) * 1.2) * o.r * 0.12, cy + Math.sin(a0) * o.r - rise * (1 - i / 8)));
  }
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const a = a0 + dir * u * turns * Math.PI * 2;
    const r = o.r * (1 - tight * u);
    pts.push(new THREE.Vector2(cx + Math.cos(a) * r, cy + Math.sin(a) * r));
  }
  return pts;
}

/**
 * A banded woodblock cloud: a long rounded band (the classic flat cloud bar),
 * with a gently scalloped top edge. Centred on 0; w × h world units.
 */
export function cloudBand(w: number, h: number, o: { scallops?: number; seed?: number; n?: number } = {}) {
  const pts: THREE.Vector2[] = [];
  const r = h / 2;
  const sc = o.scallops ?? Math.max(2, Math.round(w / (h * 2.2)));
  const seed = o.seed ?? 1;
  const n = o.n ?? 120;
  const straight = w - h;
  // bottom edge, left → right (straight)
  for (let i = 0; i <= n / 4; i++) pts.push(new THREE.Vector2(-straight / 2 + (i / (n / 4)) * straight, -r));
  // right cap
  for (let i = 1; i < n / 8; i++) {
    const a = -Math.PI / 2 + (i / (n / 8)) * Math.PI;
    pts.push(new THREE.Vector2(straight / 2 + Math.cos(a) * r, Math.sin(a) * r));
  }
  // top edge, right → left, scalloped
  const m = Math.round(n / 2);
  for (let i = 0; i <= m; i++) {
    const u = i / m;
    const x = straight / 2 - u * straight;
    const bump = Math.abs(Math.sin(u * Math.PI * sc + seed)) * h * 0.22 * Math.sin(u * Math.PI);
    pts.push(new THREE.Vector2(x, r + bump));
  }
  // left cap
  for (let i = 1; i < n / 8; i++) {
    const a = Math.PI / 2 + (i / (n / 8)) * Math.PI;
    pts.push(new THREE.Vector2(-straight / 2 + Math.cos(a) * r, Math.sin(a) * r));
  }
  return pts;
}

/**
 * A puff of printed steam (sweep 10, round 6): scallops round an ellipse, flatter underneath as a rising puff is. Each
 * `seed` cuts its own puff (the lobes' depths and where the first one starts), so a column of them is not one shape
 * copied. Centred on 0; rx × ry are its half-sizes.
 */
export function steamPuff(rx: number, ry: number, lobes: number, seed = 1) {
  const h = (i: number) => {
    const x = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453;
    return x - Math.floor(x);
  };
  const pts: THREE.Vector2[] = [];
  const n = lobes * 14;
  const turn = h(1) * Math.PI;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const k = Math.floor(((a + turn) / (Math.PI * 2)) * lobes);
    const r = 0.8 + (0.2 + 0.07 * (h(k + 2) - 0.5)) * Math.pow(Math.abs(Math.sin(((a + turn) * lobes) / 2)), 0.6);
    const sy = Math.sin(a) < 0 ? 0.72 : 1;
    pts.push(new THREE.Vector2(Math.cos(a) * rx * r, Math.sin(a) * ry * r * sy));
  }
  return pts;
}

// ───────────────────────────────────────────────────────────── the frame (HUD)

export interface FrameOpts {
  /** the view number (1–7) for the cartouche */
  view?: number;
  /** override the cartouche's two columns: [series, number + title] */
  title?: [string, string];
  /** 0..1 everything */
  alpha?: number;
  parts?: Partial<Record<'margin' | 'border' | 'cartouche' | 'seal' | 'edition' | 'publisher', boolean>>;
  /** an ink-dark sheet (View 7) */
  night?: boolean;
  /** 0..1 the cartouche printing on */
  cartoucheReveal?: number;
  /** the cartouche prints down with its words (cartouche()'s wipe) instead of fading in ahead of them */
  cartoucheWipe?: boolean;
  /** the cartouche's CJK column fit (CARTOUCHE_CJK; default off) */
  cartoucheFit?: boolean;
  /** 0..1 the seal stamped */
  sealReveal?: number;
  /** margin width override (design units) */
  margin?: number;
  /** which corner the cartouche sits in (default 'right') */
  side?: 'left' | 'right';
  /** the sheet lying on the bench, smaller than the frame (fit the view with viewCam(cin, { fit: scale })) */
  sheet?: SheetOpts;
}

/** the margin width (design units) */
export function frameMargin(cin: Cinema, o: { margin?: number } = {}) {
  return o.margin ?? (cin.portrait ? 34 : 40);
}

/** the image area inside the print's margin (design units) */
export function frameInset(cin: Cinema, o: { margin?: number } = {}) {
  const m = frameMargin(cin, o);
  return { x: m, y: m, w: cin.W - 2 * m, h: cin.H - 2 * m };
}

const PAPER2D = new Map<string, HTMLCanvasElement>();
function paperPattern(c: CanvasRenderingContext2D, base: string) {
  let cv = PAPER2D.get(base);
  if (!cv) {
    cv = paperCanvas(1024, 1024, { base, seed: 91 });
    PAPER2D.set(base, cv);
  }
  return c.createPattern(cv, 'repeat')!;
}

/**
 * PHOTO's relief for the Canvas2D margin: two tiling tiles of the paper's tooth under the lamp (the shader's wdHeight
 * without the fibres), `lit` laid on with 'lighter' and `shade` with source-over. Seeded, made once.
 */
let RELIEF2D: { lit: HTMLCanvasElement; shade: HTMLCanvasElement } | null = null;
function reliefTiles() {
  if (RELIEF2D) return RELIEF2D;
  const N = 512;
  const R = rng(1210);
  const lat = new Float32Array(N * N);
  for (let i = 0; i < lat.length; i++) lat[i] = R();
  // value noise that tiles over N px: `cells` lattice cells across the tile
  const vn = (x: number, y: number, cells: number) => {
    const u = (x / N) * cells;
    const v = (y / N) * cells;
    const i = Math.floor(u);
    const j = Math.floor(v);
    const fu = u - i;
    const fv = v - j;
    const su = fu * fu * (3 - 2 * fu);
    const sv = fv * fv * (3 - 2 * fv);
    const at = (a: number, b: number) => lat[(((a % cells) + cells) % cells) + (((b % cells) + cells) % cells) * N];
    return (at(i, j) * (1 - su) + at(i + 1, j) * su) * (1 - sv) + (at(i, j + 1) * (1 - su) + at(i + 1, j + 1) * su) * sv;
  };
  const c1 = Math.round(N * PHOTO.toothF);
  const c2 = Math.round(N * PHOTO.toothF * 2.6);
  const h = (x: number, y: number) => (vn(x, y, c1) - 0.5 + (vn(x, y, c2) - 0.5) * 0.5) * PHOTO.tooth;
  // toward the lamp, in canvas px (y down): up and to the left
  const lx = -0.5 * 1.6;
  const ly = -0.866 * 1.6;
  const mk = () => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = N;
    return cv;
  };
  const lit = mk();
  const shade = mk();
  const cl = lit.getContext('2d')!;
  const cs = shade.getContext('2d')!;
  const dl = cl.createImageData(N, N);
  const ds = cs.createImageData(N, N);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const r = Math.max(-PHOTO.reliefMax, Math.min(PHOTO.reliefMax, h(x, y) - h(x + lx, y + ly)));
      const k = (y * N + x) * 4;
      // lit: the sheet's own colour added (col * r); shade: black over it (col * (1 - r))
      dl.data[k] = 243;
      dl.data[k + 1] = 233;
      dl.data[k + 2] = 212;
      dl.data[k + 3] = Math.round(Math.max(r, 0) * 255);
      ds.data[k + 3] = Math.round(Math.max(-r, 0) * 255);
    }
  cl.putImageData(dl, 0, 0);
  cs.putImageData(ds, 0, 0);
  RELIEF2D = { lit, shade };
  return RELIEF2D;
}

/**
 * A DARK SHEET'S PAPER (sweep 10, round 3). The film's two pictures made of light on black (the mind, v2 B-D; the Coda)
 * were a glowing screen: no paper, no lamp. Inside a night frame (`frame(cin, { night: true })`) this lays the sheet
 * back under them, as View 7's black has it (INK_TONE): a breath of the washi's own tone under the ink (`lift`), the
 * tooth where the bench lamp catches it (`tooth`: PHOTO's relief, the lit half) and the lamp's soft sheen on the ink,
 * from up left (`sheen` at the lamp, gone `reach` frame diagonals away; the lamp is PHOTO.lamp). Canvas only, fixed to
 * the frame, no time term. Call it in hud() after frame() and BEFORE any words, so no word is veiled.
 */
export const DARK_SHEET = { lift: 0.016, tooth: 0.7, sheen: 0.06, reach: 0.95 };
export function darkSheetPaper(cin: Cinema, o: { alpha?: number; margin?: number } = {}) {
  const a = o.alpha ?? 1;
  if (a <= 0) return;
  const c = cin.hud;
  const r = frameInset(cin, o);
  c.save();
  c.beginPath();
  c.rect(r.x, r.y, r.w, r.h);
  c.clip();
  c.globalAlpha = a * DARK_SHEET.lift;
  c.fillStyle = paperPattern(c, WD.washi);
  c.fillRect(r.x, r.y, r.w, r.h);
  c.globalAlpha = a * DARK_SHEET.tooth;
  c.fillStyle = c.createPattern(reliefTiles().lit, 'repeat')!;
  c.fillRect(r.x, r.y, r.w, r.h);
  const D = Math.hypot(cin.W, cin.H);
  const lx = cin.W * PHOTO.lamp[0];
  const ly = cin.H * PHOTO.lamp[1];
  const g = c.createRadialGradient(lx, ly, 0, lx, ly, D * DARK_SHEET.reach);
  for (const [t, k] of [[0, 1], [0.25, 0.72], [0.5, 0.36], [0.75, 0.1], [1, 0]]) g.addColorStop(t, `rgba(255,236,205,${(DARK_SHEET.sheen * k).toFixed(4)})`);
  c.globalAlpha = a;
  c.fillStyle = g;
  c.fillRect(r.x, r.y, r.w, r.h);
  c.restore();
}

/** the red seal: a square hanko with an original mark (a wire with one bird), stamped unevenly */
export function seal(c: CanvasRenderingContext2D, x: number, y: number, size: number, o: { reveal?: number; alpha?: number; ink?: string; seed?: number } = {}) {
  const rv = o.reveal ?? 1;
  if (rv <= 0) return;
  const R = rng(o.seed ?? 12);
  const s = size;
  c.save();
  c.globalAlpha *= (o.alpha ?? 1) * Math.min(1, rv * 1.6);
  c.translate(x, y);
  c.rotate(-0.02);
  const sc = 1 + (1 - Math.min(1, rv)) * 0.25;
  c.scale(sc, sc);
  // the cinnabar paste: a rounded square, slightly uneven
  c.fillStyle = o.ink ?? WD.vermilion;
  c.beginPath();
  const pts = 28;
  for (let i = 0; i <= pts; i++) {
    const u = i / pts;
    const side = Math.floor(u * 4);
    const f = (u * 4) % 1;
    const j = (R() - 0.5) * s * 0.025;
    let px = 0;
    let py = 0;
    if (side === 0) [px, py] = [-s / 2 + f * s, -s / 2 + j];
    else if (side === 1) [px, py] = [s / 2 + j, -s / 2 + f * s];
    else if (side === 2) [px, py] = [s / 2 - f * s, s / 2 + j];
    else [px, py] = [-s / 2 + j, s / 2 - f * s];
    if (i === 0) c.moveTo(px, py);
    else c.lineTo(px, py);
  }
  c.closePath();
  c.fill();
  // the carved mark, cut out to paper: a frame, the wire, and one bird on it
  c.globalCompositeOperation = 'destination-out';
  c.strokeStyle = '#000';
  c.lineCap = 'round';
  c.lineWidth = s * 0.06;
  c.strokeRect(-s * 0.36, -s * 0.36, s * 0.72, s * 0.72);
  c.lineWidth = s * 0.05;
  c.beginPath();
  c.moveTo(-s * 0.36, s * 0.04);
  c.quadraticCurveTo(0, s * 0.16, s * 0.36, s * 0.02);
  c.stroke();
  // the bird: a teardrop body, a tail, a head
  c.fillStyle = '#000';
  c.beginPath();
  c.ellipse(s * 0.02, -s * 0.05, s * 0.11, s * 0.075, -0.25, 0, Math.PI * 2);
  c.fill();
  c.beginPath();
  c.arc(s * 0.12, -s * 0.13, s * 0.05, 0, Math.PI * 2);
  c.fill();
  c.beginPath();
  c.moveTo(-s * 0.06, -s * 0.03);
  c.lineTo(-s * 0.2, s * 0.03);
  c.lineTo(-s * 0.16, -s * 0.06);
  c.closePath();
  c.fill();
  // the paste's texture: tiny voids where the stamp didn't take
  for (let i = 0; i < 70; i++) {
    c.globalAlpha = 0.25 + R() * 0.5;
    c.beginPath();
    c.arc((R() - 0.5) * s * 0.98, (R() - 0.5) * s * 0.98, s * (0.004 + R() * 0.012), 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

/**
 * A vertical title slip (cartouche): a tall pale slip with a double border,
 * two columns of upright-rotated English text (the main title on the right,
 * the subtitle on the left), laid out with kit/fit.ts.
 */
/**
 * THE CJK COLUMN FIT (sweep 10, round 9; off by default): a column sized for Latin capitals takes a size up to its whole
 * thickness, and a short title fits its length at that size. Japanese and Chinese ink fills the em (capitals do not) and
 * hangs below the baseline, so a short CJK title (the night print's 見る人なき花火 / 没人看的烟花) crossed the slip's
 * inner keyline. With `fit` (cartouche()'s option; frame()'s `cartoucheFit`) a column whose drawn text has CJK in it is
 * capped at `k` of the column's thickness and its ink is centred across the column. Latin text, and every call without
 * `fit`, draws exactly as before.
 */
export const CARTOUCHE_CJK = { k: 0.78 };

export function cartouche(c: CanvasRenderingContext2D, box: { x: number; y: number; w: number; h: number }, lines: [string, string], o: { reveal?: number; alpha?: number; id?: string; night?: boolean; wipe?: boolean; fit?: boolean } = {}) {
  const rv = o.reveal ?? 1;
  if (rv <= 0) return;
  const { x, y, w, h } = box;
  c.save();
  // o.wipe: the slip prints down with its words at full strength (over a dark print, a pale box fading in ahead of
  // its words reads as a blank grey bar); otherwise the box fades in and the words print down it
  if (o.wipe) {
    c.globalAlpha *= o.alpha ?? 1;
    c.beginPath();
    c.rect(x - 2, y - 2, w + 4, h * Math.min(1, rv) + 2);
    c.clip();
  } else c.globalAlpha *= (o.alpha ?? 1) * Math.min(1, rv * 1.5);
  // slip (printed in a pale yellow block, like the classic title slips)
  c.fillStyle = o.night ? '#2A2622' : '#F3E3B3';
  c.fillRect(x, y, w, h);
  c.fillStyle = paperPattern(c, o.night ? '#2A2622' : '#F3E3B3');
  c.globalAlpha *= 0.85;
  c.fillRect(x, y, w, h);
  c.globalAlpha /= 0.85;
  // the double keyline border
  const ink = o.night ? '#CFC4AE' : WD.sumi;
  c.strokeStyle = ink;
  c.lineWidth = Math.max(1.5, w * 0.035);
  c.strokeRect(x + w * 0.04, y + w * 0.04, w - w * 0.08, h - w * 0.08);
  c.lineWidth = Math.max(0.8, w * 0.012);
  c.strokeRect(x + w * 0.12, y + w * 0.12, w - w * 0.24, h - w * 0.24);
  // two columns of text, each rotated to read top-to-bottom
  const innerX = x + w * 0.16;
  const innerW = w - w * 0.32;
  const innerY = y + w * 0.18;
  const innerH = h - w * 0.36;
  const colMain = innerW * 0.58;
  const colSub = innerW * 0.38;
  const reveal = Math.min(1, rv);
  const drawCol = (text: string, cx: number, cw: number, size: number, weight: number, id: string) => {
    c.save();
    c.translate(cx, innerY);
    c.rotate(Math.PI / 2);
    // in rotated space: x runs down the slip, y runs to the left. Fit at the full height; the reveal only
    // clips (the words print down the slip, they never shrink)
    let r = fitText(c, text, { x: 0, y: -cw / 2, w: innerH, h: cw }, { id, family: 'Fraunces', weight, maxSize: size, minSize: 8, align: 'left', valign: 'middle', maxLines: 1, upper: true, tracking: 0.06, padding: 1 });
    if (o.fit && r.lines.some((l) => hasCJK(l.text))) {
      // CARTOUCHE_CJK: a smaller size, then each line's ink centred on the column (y 0 in rotated space)
      r = fitText(c, text, { x: 0, y: -cw / 2, w: innerH, h: cw }, { id, family: 'Fraunces', weight, maxSize: Math.min(size, cw * CARTOUCHE_CJK.k), minSize: 8, align: 'left', valign: 'middle', maxLines: 1, upper: true, tracking: 0.06, padding: 1 });
      c.save();
      c.font = r.font;
      c.textBaseline = 'alphabetic';
      r = { ...r, lines: r.lines.map((l) => { const m = c.measureText(l.text); return { ...l, y: (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2 }; }) };
      c.restore();
    }
    c.beginPath();
    c.rect(-2, -cw, innerH * reveal + 2, cw * 2);
    c.clip();
    c.fillStyle = ink;
    drawFitted(c, r);
    c.restore();
  };
  // main title column on the right, subtitle on the left
  drawCol(lines[0], innerX + innerW - colMain / 2, colMain, colMain * 0.95, 760, (o.id ?? 'world/print/cartouche') + '/main');
  if (lines[1]) drawCol(lines[1], innerX + colSub / 2, colSub, colSub * 0.95, 600, (o.id ?? 'world/print/cartouche') + '/sub');
  c.restore();
}

/** the print's frame: margin, border, cartouche, seal, publisher's mark and edition note */
export function frame(cin: Cinema, o: FrameOpts = {}) {
  const c = cin.hud;
  const a = o.alpha ?? 1;
  if (a <= 0) return;
  const P = { margin: true, border: true, cartouche: true, seal: true, edition: true, publisher: true, ...(o.parts ?? {}) };
  const m = frameMargin(cin, o);
  const W = cin.W;
  const H = cin.H;
  const ink = o.night ? '#CFC4AE' : WD.sumi;
  const sheet = o.night ? WD.ink : WD.washi;
  c.save();
  c.globalAlpha = a;
  if (o.sheet && o.sheet.scale < 0.9995) {
    // the whole sheet, smaller, lying on the bench: draw the frame into its rectangle
    const r = sheetRect(cin, o.sheet);
    c.translate(r.x, r.y);
    c.scale(o.sheet.scale, o.sheet.scale);
  }
  if (P.margin) {
    c.beginPath();
    c.rect(0, 0, W, H);
    c.rect(m, H - m, W - 2 * m, -(H - 2 * m));
    c.fillStyle = sheet;
    c.fill('evenodd');
    c.fillStyle = paperPattern(c, sheet);
    c.fill('evenodd');
    if (PHOTO.on) {
      // the lamp's falloff on the margin: the same lamp and curve as the print's (PHOTO, wdPaper in PHOTO_GLSL)
      const D = Math.hypot(W, H);
      const lx = W * PHOTO.lamp[0];
      const ly = H * PHOTO.lamp[1];
      const g = c.createRadialGradient(lx, ly, D * PHOTO.near, lx, ly, D * PHOTO.far);
      for (const [t, k] of [[0, 0], [0.25, 0.156], [0.5, 0.5], [0.75, 0.844], [1, 1]]) g.addColorStop(t, `rgba(0,0,0,${(PHOTO.fall * k).toFixed(4)})`);
      c.fillStyle = g;
      c.fill('evenodd');
      // and the tooth's relief under it (a day sheet takes both halves; a night sheet is too dark to show the lit half)
      const rt = reliefTiles();
      c.fillStyle = c.createPattern(rt.shade, 'repeat')!;
      c.fill('evenodd');
      if (!o.night) {
        c.globalCompositeOperation = 'lighter';
        c.fillStyle = c.createPattern(rt.lit, 'repeat')!;
        c.fill('evenodd');
        c.globalCompositeOperation = 'source-over';
      }
    }
  }
  if (P.border) {
    // the keyblock's border: one firm line, a hair uneven
    c.strokeStyle = ink;
    c.lineWidth = cin.portrait ? 3.2 : 3.6;
    c.lineJoin = 'miter';
    c.strokeRect(m, m, W - 2 * m, H - 2 * m);
    c.lineWidth = 1;
    c.globalAlpha = a * 0.5;
    c.strokeRect(m - 7, m - 7, W - 2 * m + 14, H - 2 * m + 14);
    c.globalAlpha = a;
  }
  // the cartouche: top right inside the image (vertical slip), the seal under it
  const vw = SHARED.views.find((v) => v.n === o.view);
  const full = o.title ?? (vw ? splitCartouche(SHARED.cartouche(vw.n, vw.title)) : null);
  const cw = cin.portrait ? 74 : 70;
  const chh = cin.portrait ? 470 : 430;
  const right = o.side !== 'left';
  const cxp = right ? W - m - 26 - cw : m + 26;
  const cyp = m + 26;
  if (P.cartouche && full) cartouche(c, { x: cxp, y: cyp, w: cw, h: chh }, full, { reveal: o.cartoucheReveal ?? 1, night: o.night, wipe: o.cartoucheWipe, fit: o.cartoucheFit, id: `world/print/cartouche-${o.view ?? 'x'}` });
  if (P.seal) seal(c, cxp + cw / 2, cyp + chh + 24 + cw * 0.3, cw * 0.6, { reveal: o.sealReveal ?? 1 });
  // the margin: the publisher's mark (bottom left) and the edition note (bottom right)
  const by = H - m / 2;
  if (P.edition) {
    c.fillStyle = ink;
    c.globalAlpha = a * 0.85;
    c.textBaseline = 'middle';
    const size = fitSize(c, SHARED.edition, W * 0.4, { family: 'Fraunces', weight: 600, maxSize: m * 0.36, minSize: 9, tracking: 0.14, id: 'world/print/edition' });
    c.font = fontString({ family: 'Fraunces', weight: 600 }, size);
    (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${size * 0.14}px`;
    c.textAlign = 'right';
    c.fillText(SHARED.edition, W - m - 4, by);
    c.textAlign = 'left';
    (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '0px';
    c.globalAlpha = a;
  }
  if (P.publisher) {
    // a small round publisher's mark and its line
    const r = m * 0.3;
    const px = m + r + 2;
    c.strokeStyle = ink;
    c.globalAlpha = a * 0.85;
    c.lineWidth = 1.4;
    c.beginPath();
    c.arc(px, by, r, 0, Math.PI * 2);
    c.stroke();
    c.beginPath();
    c.moveTo(px - r * 0.6, by + r * 0.1);
    c.quadraticCurveTo(px, by + r * 0.45, px + r * 0.6, by + r * 0.05);
    c.stroke();
    c.beginPath();
    c.arc(px + r * 0.1, by - r * 0.12, r * 0.18, 0, Math.PI * 2);
    c.fillStyle = ink;
    c.fill();
    c.textBaseline = 'middle';
    const size = fitSize(c, A_PRINT.publisher, W * 0.36, { family: 'Fraunces', weight: 500, maxSize: m * 0.34, minSize: 9, tracking: 0.12, id: 'world/print/publisher', italic: true });
    c.font = fontString({ family: 'Fraunces', weight: 500, italic: true }, size);
    (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${size * 0.12}px`;
    c.fillText(A_PRINT.publisher, px + r + 10, by);
    (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '0px';
  }
  c.restore();
  if (o.sheet && o.sheet.scale < 0.9995) bench(cin, o.sheet);
}

function splitCartouche(s: string): [string, string] {
  const i = s.indexOf(' · ');
  return i < 0 ? [s, ''] : [s.slice(0, i), s.slice(i + 3)];
}

function fitSize(c: CanvasRenderingContext2D, s: string, maxW: number, o: { family: string; weight: number; maxSize: number; minSize: number; tracking: number; id: string; italic?: boolean }) {
  const r = fitText(c, s, { x: 0, y: 0, w: maxW, h: o.maxSize * 1.6 }, { id: o.id, family: o.family, weight: o.weight, italic: o.italic, maxSize: o.maxSize, minSize: o.minSize, maxLines: 1, tracking: o.tracking, padding: 0 });
  return r.size;
}

// ───────────────────────────────────────────────────────────── the printing: baren, bench, sheet, slips

/** where the baren's pad is (design units) at pass progress `pass` (0..1): the same path the shader rubs */
export function barenAt(cin: Cinema, pass: number) {
  const K = BAREN_ROWS;
  const u = Math.min(0.99999, Math.max(0, pass)) * K;
  const row = Math.floor(u);
  const f = u - row;
  const x = -1.25 + 2.5 * f;
  const nx = row % 2 === 0 ? x : -x;
  const ny = 1 - ((row + 0.5) * 2) / K;
  return { x: cin.cx + (nx * cin.W) / 2, y: cin.cy - (ny * cin.H) / 2, row, dir: row % 2 === 0 ? 1 : -1 };
}

/**
 * The baren: the printer's round rubbing pad (a coil of cord under a bamboo-sheath wrap, its ends twisted
 * into a knot for the hand). Drawn on any 2D canvas at (x, y), radius r, turned `rot` radians.
 */
export function baren(c: CanvasRenderingContext2D, x: number, y: number, r: number, o: { rot?: number; alpha?: number; lift?: number } = {}) {
  const a = o.alpha ?? 1;
  if (a <= 0) return;
  const lift = o.lift ?? 0;
  c.save();
  c.globalAlpha *= a;
  // shadow on the sheet (larger as it lifts)
  const sh = c.createRadialGradient(x + r * 0.12 + lift * r * 0.2, y + r * 0.18 + lift * r * 0.3, r * 0.6, x + r * 0.12, y + r * 0.18, r * (1.25 + lift * 0.4));
  sh.addColorStop(0, `rgba(40,28,16,${0.35 - lift * 0.15})`);
  sh.addColorStop(1, 'rgba(40,28,16,0)');
  c.fillStyle = sh;
  c.beginPath();
  c.arc(x + r * 0.12, y + r * 0.18, r * 1.3, 0, Math.PI * 2);
  c.fill();
  c.translate(x, y - lift * r * 0.15);
  c.rotate(o.rot ?? 0);
  // the sheath: a warm bamboo-leaf disc with fibre running across it
  const g = c.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r);
  g.addColorStop(0, '#C9A46A');
  g.addColorStop(0.7, '#A57F48');
  g.addColorStop(1, '#6E5230');
  c.fillStyle = g;
  c.beginPath();
  c.arc(0, 0, r, 0, Math.PI * 2);
  c.fill();
  c.save();
  c.clip();
  c.strokeStyle = 'rgba(70,48,24,0.35)';
  c.lineWidth = Math.max(0.6, r * 0.012);
  const R = rng(5);
  for (let i = -24; i <= 24; i++) {
    const yy = (i / 24) * r;
    c.beginPath();
    c.moveTo(-r, yy + (R() - 0.5) * r * 0.02);
    c.bezierCurveTo(-r * 0.3, yy + (R() - 0.5) * r * 0.05, r * 0.3, yy + (R() - 0.5) * r * 0.05, r, yy);
    c.stroke();
  }
  c.strokeStyle = 'rgba(255,236,190,0.18)';
  for (let i = -12; i <= 12; i++) {
    const yy = (i / 12) * r + r * 0.03;
    c.beginPath();
    c.moveTo(-r, yy);
    c.lineTo(r, yy + (R() - 0.5) * r * 0.04);
    c.stroke();
  }
  c.restore();
  // the twisted ends: a band across the top, gathered into a knot
  c.fillStyle = '#7A5A33';
  c.beginPath();
  c.ellipse(0, 0, r * 0.95, r * 0.16, 0, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = 'rgba(40,26,12,0.55)';
  c.lineWidth = Math.max(0.8, r * 0.02);
  for (let i = -6; i <= 6; i++) {
    c.beginPath();
    c.moveTo((i / 6) * r * 0.9 - r * 0.05, -r * 0.14);
    c.lineTo((i / 6) * r * 0.9 + r * 0.05, r * 0.14);
    c.stroke();
  }
  c.fillStyle = '#5E4426';
  c.beginPath();
  c.ellipse(r * 0.05, 0, r * 0.24, r * 0.2, 0.3, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = 'rgba(30,20,10,0.6)';
  c.lineWidth = Math.max(1, r * 0.025);
  c.beginPath();
  c.arc(r * 0.05, 0, r * 0.2, 0, Math.PI * 2);
  c.stroke();
  // rim
  c.strokeStyle = 'rgba(40,26,12,0.7)';
  c.lineWidth = Math.max(1, r * 0.03);
  c.beginPath();
  c.arc(0, 0, r * 0.985, 0, Math.PI * 2);
  c.stroke();
  c.restore();
}

let BENCH: HTMLCanvasElement | null = null;
/** the bench's tile (px; it wraps both ways) and its boards: five planks across a tile, the grain along them */
const BENCH_TILE = 2048;
const BENCH_BOARDS = 5;
/**
 * The printer's bench: old cherry boards, dark with use. A seamless tile (the grain's waves have whole periods
 * across it, the boards' seams fall on its edges, the stains wrap), so no repeat shows: the r1-r6 tile was 1024 px
 * with grain that broke at its edges and 26 round stains that printed as a grid of blotches across the frame.
 * Each board has its own tone; the grain runs along it with a few long cathedral arches, fine pores and the
 * cherry's small flecks; the seams are dark gaps with a lit edge; old pigment (indigo, vermilion, sumi) has soaked
 * in as long rubbed smears along the grain, as a printer's bench gets.
 */
export function benchCanvas() {
  if (BENCH) return BENCH;
  const W = BENCH_TILE;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = W;
  const c = cv.getContext('2d')!;
  const R = rng(321);
  const bh = W / BENCH_BOARDS;
  const TAU = Math.PI * 2;
  // a wave with whole periods across the tile (so it wraps): k cycles, phase ph
  const wave = (x: number, k: number, ph: number) => Math.sin((x / W) * TAU * k + ph);
  for (let b = 0; b < BENCH_BOARDS; b++) {
    const y0 = b * bh;
    // the board's own tone
    const tone = [['#4E3324', '#432B1E'], ['#553827', '#4A3122'], ['#4A2F21', '#3F281C'], ['#523626', '#47301F'], ['#4C3123', '#422A1D']][b];
    const g = c.createLinearGradient(0, y0, 0, y0 + bh);
    g.addColorStop(0, tone[0]);
    g.addColorStop(0.5, tone[1]);
    g.addColorStop(1, tone[0]);
    c.fillStyle = g;
    c.fillRect(0, y0, W, bh);
    c.save();
    c.beginPath();
    c.rect(0, y0 + 2, W, bh - 4);
    c.clip();
    // cathedral arches: a few long nested curves across the board (the plain-sawn figure)
    const archK = 1 + Math.floor(R() * 2);
    const archPh = R() * TAU;
    const archY = y0 + bh * (0.35 + R() * 0.3);
    for (let i = 0; i < 9; i++) {
      const off = (i - 4) * bh * 0.05;
      const amp = bh * (0.16 - Math.abs(i - 4) * 0.022);
      c.strokeStyle = i % 2 ? 'rgba(24,12,7,0.22)' : 'rgba(150,98,64,0.13)';
      c.lineWidth = 1.2 + R() * 2.2;
      c.beginPath();
      for (let x = 0; x <= W; x += 8) {
        const yy = archY + off - Math.max(0, wave(x, archK, archPh)) ** 2 * amp + wave(x, archK * 5, archPh * 3) * 1.5;
        if (x === 0) c.moveTo(x, yy);
        else c.lineTo(x, yy);
      }
      c.stroke();
    }
    // straight grain: many long lines with whole-period waves
    for (let i = 0; i < 70; i++) {
      const y = y0 + R() * bh;
      const k1 = 1 + Math.floor(R() * 3);
      const k2 = 4 + Math.floor(R() * 6);
      const a1 = 1.5 + R() * 6;
      const p1 = R() * TAU;
      const p2 = R() * TAU;
      const light = R() < 0.4;
      c.strokeStyle = light ? `rgba(160,104,68,${0.04 + R() * 0.1})` : `rgba(18,9,5,${0.07 + R() * 0.16})`;
      c.lineWidth = 0.5 + R() * 1.8;
      c.beginPath();
      for (let x = 0; x <= W; x += 8) {
        const yy = y + wave(x, k1, p1) * a1 + wave(x, k2, p2) * a1 * 0.25;
        if (x === 0) c.moveTo(x, yy);
        else c.lineTo(x, yy);
      }
      c.stroke();
    }
    // pores and the cherry's small flecks (short dashes along the grain)
    for (let i = 0; i < 900; i++) {
      const x = R() * W;
      const y = y0 + R() * bh;
      const len = 3 + R() * 14;
      c.fillStyle = R() < 0.7 ? `rgba(16,8,4,${0.12 + R() * 0.2})` : `rgba(176,118,78,${0.08 + R() * 0.12})`;
      c.fillRect(x, y, len, 0.8 + R() * 1.1);
      if (x + len > W) c.fillRect(x - W, y, len, 1);
    }
    c.restore();
    // the seam under the board: a dark gap, the next board's edge catching the lamp
    c.fillStyle = 'rgba(10,5,3,0.85)';
    c.fillRect(0, y0 + bh - 2, W, 3);
    c.fillStyle = 'rgba(190,130,90,0.16)';
    c.fillRect(0, (y0 + bh + 1) % W, W, 1.5);
  }
  // old pigment soaked in along the grain: long, soft, rubbed smears (wrapped at the tile's edges)
  const smear = (x: number, y: number, len: number, th: number, col: string, a: number) => {
    for (const dx of [-W, 0, W])
      for (const dy of [-W, 0, W]) {
        const cx = x + dx;
        const cy = y + dy;
        if (cx + len < 0 || cx - len > W || cy + th < 0 || cy - th > W) continue;
        c.save();
        c.translate(cx, cy);
        c.scale(len / th, 1);
        const g = c.createRadialGradient(0, 0, 0, 0, 0, th);
        g.addColorStop(0, `rgba(${col},${a})`);
        g.addColorStop(0.6, `rgba(${col},${a * 0.45})`);
        g.addColorStop(1, `rgba(${col},0)`);
        c.fillStyle = g;
        c.fillRect(-th, -th, th * 2, th * 2);
        c.restore();
      }
  };
  for (let i = 0; i < 11; i++) {
    const col = R() < 0.45 ? '22,30,58' : R() < 0.5 ? '128,40,22' : '10,8,6';
    smear(R() * W, R() * W, 60 + R() * 220, 6 + R() * 18, col, 0.08 + R() * 0.12);
  }
  BENCH = cv;
  return cv;
}

/** the lamp over the bench (fractions of the frame, both aspects) and how much it falls off */
export const BENCH_LAMP = {
  /** where the light comes from: up and to the left, a little off the frame */
  at: [0.22, -0.12] as const,
  /** the falloff's radius, in frame diagonals */
  reach: 0.95,
  /** the shadow's colour (a warm umber, never grey) */
  dark: '24,14,8',
  /** how dark the bench gets at the far edge of the pool (0..1) */
  benchFar: 0.72,
  /** how dark the sheet gets there (much less: paper is pale and catches the lamp) */
  sheetFar: 0.14,
  /** a warm sheen on the boards near the lamp (screen) */
  sheen: 0.1,
};

/**
 * The lamp's pool of light over the bench and the sheet on it (the intro, the end card): draw it ONCE, after
 * every frame() call and anything else lying on the sheet (the baren, the slip). The bench falls off to the
 * frame's far corner; the sheet falls off much less, and only by `sheetK` (1 while it lies on the bench, 0 once
 * it fills the frame and the print is read under the clean grade). The HUD is an overlay on the 3D print, so the
 * falloff is laid on as a translucent umber (source-over), never `multiply`, which would paint the transparent
 * sheet opaque.
 */
export function benchLight(cin: Cinema, o: SheetOpts, sheetK = 1) {
  if (o.scale >= 0.9995) return;
  const c = cin.hud;
  const a = o.alpha ?? 1;
  const r = sheetRect(cin, o);
  const L = BENCH_LAMP;
  const lx = cin.W * L.at[0];
  const ly = cin.H * L.at[1];
  const reach = Math.hypot(cin.W, cin.H) * L.reach;
  const pool = (far: number) => {
    const g = c.createRadialGradient(lx, ly, 0, lx, ly, reach);
    g.addColorStop(0, `rgba(${L.dark},0)`);
    g.addColorStop(0.35, `rgba(${L.dark},${far * 0.15 * a})`);
    g.addColorStop(0.7, `rgba(${L.dark},${far * 0.6 * a})`);
    g.addColorStop(1, `rgba(${L.dark},${far * a})`);
    return g;
  };
  c.save();
  // the bench (outside the sheet): the pool, and a warm sheen on the varnish near the lamp
  c.save();
  c.beginPath();
  c.rect(0, 0, cin.W, cin.H);
  deckle(c, r, 1);
  c.clip('evenodd');
  c.fillStyle = pool(L.benchFar);
  c.fillRect(0, 0, cin.W, cin.H);
  c.globalCompositeOperation = 'screen';
  const s = c.createRadialGradient(lx, ly + cin.H * 0.25, 0, lx, ly + cin.H * 0.25, reach * 0.42);
  s.addColorStop(0, `rgba(255,196,140,${L.sheen * a})`);
  s.addColorStop(1, 'rgba(255,196,140,0)');
  c.fillStyle = s;
  c.fillRect(0, 0, cin.W, cin.H);
  c.restore();
  // the sheet
  if (sheetK > 0) {
    c.beginPath();
    deckle(c, r, 1);
    c.clip();
    c.fillStyle = pool(L.sheetFar * sheetK);
    c.fillRect(0, 0, cin.W, cin.H);
  }
  c.restore();
}

export interface SheetOpts {
  /** the sheet's scale on screen (1 = it fills the frame; < 1 = it lies on the bench) */
  scale: number;
  /** a registration nudge (design units) as the sheet is laid against the marks */
  shift?: [number, number];
  /** 0..1 the registration marks (kento) cut in the block's margin, beside the sheet's corner */
  kento?: number;
  alpha?: number;
}

/** the rectangle (design units) of a sheet at this scale, centred */
export function sheetRect(cin: Cinema, o: SheetOpts) {
  const s = o.scale;
  const w = cin.W * s;
  const h = cin.H * s;
  return { x: cin.cx - w / 2 + (o.shift?.[0] ?? 0), y: cin.cy - h / 2 + (o.shift?.[1] ?? 0), w, h };
}

/**
 * The bench around a sheet smaller than the frame: dark cherry wood, the sheet's soft shadow, its deckle
 * edge, and the kento (the L-shaped and straight registration notches) at its lower corner. Draw it first
 * in hud(); then frame(cin, { ..., sheet }) draws the margin inside the sheet. The 3D view must be fitted to
 * the sheet: viewCam(cin, { fit: scale }).
 */
/**
 * THE SHEET'S EDGE ON THE BENCH (sweep 10, round 3; the intro, 0-30, and the end card): under the one wide soft shadow the
 * sheet seemed to hover. `contact`: a second, tight shadow under the edges away from the lamp (blur and offset in
 * design px, strength); `lip`: the deckle's thickness catching the lamp along the top and left edges (width, strength).
 * `?wdedge=0` shows the edge as it was.
 */
export const SHEET_EDGE = {
  on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('wdedge') === '0'),
  contact: { blur: 5, dx: 2, dy: 3, a: 0.55 },
  lip: { w: 1.6, a: 0.6 },
};
export function bench(cin: Cinema, o: SheetOpts) {
  if (o.scale >= 0.9995) return;
  const c = cin.hud;
  const r = sheetRect(cin, o);
  c.save();
  c.globalAlpha = o.alpha ?? 1;
  // the bench everywhere outside the sheet
  c.beginPath();
  c.rect(0, 0, cin.W, cin.H);
  deckle(c, r, 1);
  // the boards scale with the sheet, about the frame's centre: it is the camera moving in over them
  const boards = c.createPattern(benchCanvas(), 'repeat')!;
  const bk = o.scale / BENCH_REF;
  boards.setTransform(new DOMMatrix().translate(cin.cx, cin.cy).scale(bk).translate(-cin.cx, -cin.cy));
  c.fillStyle = boards;
  c.fill('evenodd');
  // the printer's things round the sheet (wd-bench)
  c.save();
  c.beginPath();
  c.rect(0, 0, cin.W, cin.H);
  deckle(c, r, 1);
  c.clip('evenodd');
  drawBenchProps(c, cin.W, cin.H, cin.portrait, o.scale, o.alpha ?? 1);
  c.restore();
  // the sheet's shadow on the bench
  c.save();
  c.beginPath();
  c.rect(0, 0, cin.W, cin.H);
  deckle(c, r, 1);
  c.clip('evenodd');
  c.shadowColor = 'rgba(0,0,0,0.5)';
  c.shadowBlur = 24;
  c.shadowOffsetX = 6;
  c.shadowOffsetY = 9;
  c.fillStyle = '#000';
  c.beginPath();
  deckle(c, r, 1);
  c.fill();
  if (SHEET_EDGE.on) {
    // SHEET_EDGE: a tight contact shadow under the edge away from the lamp, so the sheet lies ON the boards
    c.shadowColor = `rgba(0,0,0,${SHEET_EDGE.contact.a})`;
    c.shadowBlur = SHEET_EDGE.contact.blur;
    c.shadowOffsetX = SHEET_EDGE.contact.dx;
    c.shadowOffsetY = SHEET_EDGE.contact.dy;
    c.fill();
  }
  c.restore();
  if (SHEET_EDGE.on) {
    // and the deckle's lip on the lamp's side (the top and left edges): the paper's thickness catching the light,
    // fading round to nothing on the far edges
    c.save();
    const lg = c.createLinearGradient(r.x, r.y, r.x + r.w * 0.55, r.y + r.h * 0.55);
    lg.addColorStop(0, `rgba(255,247,228,${SHEET_EDGE.lip.a})`);
    lg.addColorStop(1, 'rgba(255,247,228,0)');
    c.strokeStyle = lg;
    c.lineWidth = SHEET_EDGE.lip.w;
    c.lineJoin = 'round';
    c.beginPath();
    deckle(c, r, 1);
    c.stroke();
    c.restore();
  }
  // the kento: cut into the block's margin at the sheet's lower right (kagi) and along the bottom (hikitsuke)
  const k = o.kento ?? 1;
  if (k > 0) {
    const nominal = sheetRect(cin, { scale: o.scale });
    const x = nominal.x + nominal.w;
    const y = nominal.y + nominal.h;
    const L = Math.min(cin.W, cin.H) * 0.05;
    c.globalAlpha = (o.alpha ?? 1) * k;
    c.strokeStyle = 'rgba(210,180,140,0.55)';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(x + 4, y - L);
    c.lineTo(x + 4, y + 4);
    c.lineTo(x - L, y + 4);
    c.stroke();
    c.strokeStyle = 'rgba(20,10,6,0.7)';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(x + 7, y - L);
    c.lineTo(x + 7, y + 7);
    c.lineTo(x - L, y + 7);
    c.stroke();
    const hx = nominal.x + nominal.w * 0.3;
    c.strokeStyle = 'rgba(210,180,140,0.55)';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(hx - L * 1.4, y + 4);
    c.lineTo(hx + L * 1.4, y + 4);
    c.stroke();
    c.strokeStyle = 'rgba(20,10,6,0.7)';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(hx - L * 1.4, y + 7);
    c.lineTo(hx + L * 1.4, y + 7);
    c.stroke();
  }
  c.restore();
}

/** a deckled rectangle path (washi's soft, fibrous, uneven edge) */
function deckle(c: CanvasRenderingContext2D, r: { x: number; y: number; w: number; h: number }, amp: number) {
  const pts: [number, number][] = [];
  const step = 6;
  const j = (u: number, side: number) => (noise1(u * 0.08, side * 7.1) * 2.2 + noise1(u * 0.5, side * 3.3) * 0.9) * amp;
  for (let x = 0; x <= r.w; x += step) pts.push([r.x + x, r.y + j(x, 1)]);
  for (let y = 0; y <= r.h; y += step) pts.push([r.x + r.w + j(y, 2), r.y + y]);
  for (let x = r.w; x >= 0; x -= step) pts.push([r.x + x, r.y + r.h + j(x, 3)]);
  for (let y = r.h; y >= 0; y -= step) pts.push([r.x + j(y, 4), r.y + y]);
  c.moveTo(pts[0][0], pts[0][1]);
  for (const p of pts) c.lineTo(p[0], p[1]);
  c.closePath();
}

export interface SlipOpts {
  /** a stable id for the text audit */
  id: string;
  /** 0..1 printed on */
  reveal?: number;
  alpha?: number;
  align?: 'left' | 'center' | 'right';
  /** max type size (design px) */
  size?: number;
  /** 'caption' (the plain sans-serif caps of a caption slip) or 'title' (serif caps) */
  voice?: 'caption' | 'title' | 'note';
  /** the slip's paper (default a pale yellow title-slip block) and ink */
  paper?: string;
  ink?: string;
  /** a second, smaller line under the main text */
  sub?: string;
  maxLines?: number;
}

/**
 * A printed caption slip, in the print's own idiom: a pale slip block with a double keyline, the words
 * fitted inside it (kit/fit.ts). The way every caption in this film is set (it's printed on the print, so
 * no drop shadow). Returns the fitted result.
 */
export function slip(c: CanvasRenderingContext2D, box: { x: number; y: number; w: number; h: number }, text: string, o: SlipOpts) {
  const rv = o.reveal ?? 1;
  if (rv <= 0) return null;
  const { x, y, w, h } = box;
  c.save();
  c.globalAlpha *= (o.alpha ?? 1) * Math.min(1, rv * 1.4);
  const paper = o.paper ?? '#F3E6BF';
  const ink = o.ink ?? WD.sumi;
  c.fillStyle = paper;
  c.fillRect(x, y, w, h);
  c.globalAlpha *= 0.8;
  c.fillStyle = paperPattern(c, paper);
  c.fillRect(x, y, w, h);
  c.globalAlpha /= 0.8;
  const b = Math.max(1.4, Math.min(w, h) * 0.035);
  c.strokeStyle = ink;
  c.lineWidth = b;
  c.strokeRect(x + b * 1.6, y + b * 1.6, w - b * 3.2, h - b * 3.2);
  c.lineWidth = b * 0.4;
  c.strokeRect(x + b * 3.4, y + b * 3.4, w - b * 6.8, h - b * 6.8);
  const pad = b * 6;
  const voice = o.voice ?? 'caption';
  const fam = voice === 'caption' ? 'Inter Tight' : 'Fraunces';
  const weight = voice === 'caption' ? 700 : voice === 'title' ? 680 : 520;
  const subH = o.sub ? (h - pad * 2) * 0.28 : 0;
  c.fillStyle = ink;
  const r = fitText(c, text, { x: x + pad, y: y + pad, w: w - pad * 2, h: h - pad * 2 - subH }, {
    id: o.id,
    family: fam,
    weight,
    italic: voice === 'note',
    maxSize: o.size ?? 40,
    minSize: 12,
    upper: voice !== 'note',
    tracking: voice === 'caption' ? 0.04 : 0.05,
    align: o.align ?? 'center',
    valign: 'middle',
    maxLines: o.maxLines,
    padding: 1,
  });
  // optical centring (sweep 8): a row of capitals centres on the plate by its capitals; the fit centres the ink's box, so a
  // comma's or a Q's tail lifted the whole row (br's ONE WAY OR ANOTHER, … sat 3 px high)
  if (voice !== 'note' && r.lines.length) {
    const was = c.font;
    c.font = r.font;
    const cap = c.measureText('H').actualBoundingBoxAscent;
    c.font = was;
    const mid = (r.lines[0].y - cap + r.lines[r.lines.length - 1].y) / 2;
    const dy = y + pad + (h - pad * 2 - subH) / 2 - mid;
    if (Math.abs(dy) < cap * 0.5) for (const l of r.lines) l.y += dy;
  }
  drawFitted(c, r);
  if (o.sub) {
    const r2 = fitText(c, o.sub, { x: x + pad, y: y + h - pad - subH, w: w - pad * 2, h: subH }, { id: o.id + '/sub', family: 'Fraunces', weight: 460, italic: true, maxSize: (o.size ?? 40) * 0.6, minSize: 10, align: o.align ?? 'center', valign: 'middle', maxLines: 1, padding: 1 });
    c.globalAlpha *= 0.85;
    drawFitted(c, r2);
  }
  c.restore();
  return r;
}
