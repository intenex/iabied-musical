import * as THREE from 'three';
import { fitText, drawFitted, type FitOptions } from '../../../kit/fit.ts';
import { seg, clamp01, hash } from '../../../kit/anim.ts';
import { SHARED, OUTRO } from '../copy.ts';
import { mkCanvas, mkTexture, h2 } from './e-art.ts';
import { PAPER_GLSL, type PageUniforms } from './outro-kettle.ts';

/**
 * THE CATALOGUE PAGE (builder E, outro). A page of an old hardware catalogue, printed in one ink (a steel engraving
 * and letterpress type), lying on a kitchen table under a warm lamp. Two regions, each exactly one frame:
 *   A (top)     the plate: running head DOMESTIC WARES · PLATE 14, the engraved kettle (outro-kettle.ts, in 3D) on an
 *               engraved gas ring, FIG. 14 and its blurb, and the testimonial (SHARED.teakettle), printed in on the words
 *   B (below)   the end card (SHARED.endCard) inside a printer's double rule, its lines printing in on the downbeats
 * Every mark is ink on the page's own paper (PAPER_GLSL), so the kettle, the type and the steam are one print.
 *
 *   const page = new Page(portrait)          layout for the aspect (page units: 1 = the frame's width)
 *   page.group (z = 0 is the paper; the kettle goes in page.group at page.kettleAt, scale page.kettleScale)
 *   page.uniforms → PageUniforms (for the kettle's engraving material)
 *   page.drawAnim(t, o)                       per frame: steam, flame, whistle lines, the testimonial's reveal
 *   page.setEnd([a, b, c])                    the end card's three print-ins (0..1)
 *   page.regionA / regionB → { cx, cy, w, h } (page units) for the camera
 */

export interface Region {
  cx: number;
  cy: number;
  w: number;
  h: number;
}

const INK = '#ffffff';
/** the end card's last image, the song's argument (sweep 8): the two dials, engraved. The reactor's prints with "A reactor has
 *  a red line." and carries the card's one spot of red ink; the AI mind's prints with "Nobody knows where an AI mind's is."
 *  and has no line, only a question. y and r are shares of the card's height, `dx` of its width out from the centre */
export const END_DIALS = {
  l: { y: 0.46, r: 0.105, dx: 0.125, cap: 0.047, capH: 0.05 },
  p: { y: 0.555, r: 0.075, dx: 0.215, cap: 0.04, capH: 0.03 },
  /** the dial: its sweep (270° round, gap at the foot), major and minor ticks; the red line's place on the scale, a hair past
   *  the top (as THE GAUGE's 10,065); the needle's angle (from the top, rad) on each dial */
  sweep: 1.5 * Math.PI,
  majors: 8,
  minors: 5,
  redAt: 0.56,
  needle: { reactor: 0.05, mind: 0.05 },
  /** the needles live through the held card (sweep 9, the critic: a still card through the song's loudest bars): from
   *  `from` s after the card's last print-in, the reactor's creeps up over `reactorDur` s to `reactorTo` (from the top, rad)
   *  and stops a hair short of its red line (redAt: 0.283 rad); the AI mind's creeps on over `mindDur` s (to the film's end)
   *  to `mindTo`, past where a line would be, and never stops (an ease-in, then a steady crawl) */
  live: { from: 0.4, reactorDur: 7, mindDur: 12.5, reactorTo: 0.235, mindTo: 0.6 },
  /** the red ink */
  red: '#B3120C',
};
/** the steam puffs (kettle units × scale): life (s), start and growth radius, drift right and rise over the life */
/** the gas flame's tongues: per side, from x0 to x1 (kettle units, out from the base's centre), height and flicker */
export const FLAME = { n: 5, x0: 0.8, x1: 1.16, h: 0.17, hv: 0.08 };
/** the steam's ceiling: the plate's inner frame line, this far below region A's top (page units; see drawPrint):
 *  the steam may break over the running head (a catalogue cut's licence) but never out of the plate; the same inset
 *  from region A's right side bounds it there */
const STEAM_CEIL = 0.046;
/** the running head's rule: this far below region A's top (page units; drawPrint) */
const HEAD_RULE = 0.1;
/**
 * The rule breaks behind the steam (sweep 7, mv7-14 pass 13): it ran straight through each puff's open middle and the
 * whistle's jet; an engraver stops a line short of what stands in front of it. Each puff's silhouette (its lobes'
 * discs and its middle) and the jet's wedge, grown by `pad` × the steam's line, knock the print out on the anim layer
 * (black = paper, PAGE_FRAG), only in a band `band` page units each side of the rule (the head's type and the rest of
 * the plate keep), fading with the puff.
 */
const KNOCK = { pad: 1.6, band: 0.008 };
export const STEAM = { life: 2.4, r0: 0.1, r1: 0.42, drift: 0.12, rise: 1.7, line: 0.0034 };

const PAGE_FRAG = /* glsl */ `
  uniform sampler2D tPrint, tAnim, tEnd, tEndRed;
  uniform vec3 uEndRedInk;
  uniform vec4 uAnimRect;   // region A in page units: x0, y0, w, h (tAnim covers it)
  uniform vec4 uEndRect;    // region B
  uniform vec3 uEndK;       // print-in of the end card's three channels
  varying vec2 vUv; varying vec2 vP;
  ${PAPER_GLSL}
  void main(){
    vec2 p = vP;
    float ink = texture2D(tPrint, vUv).a;
    vec2 a = (p - uAnimRect.xy) / uAnimRect.zw;
    // the anim layer: white is ink (steam, flame, whistle, testimonial); black is paper knocked out of the print under
    // it (KNOCK: the running head's rule breaks behind the steam)
    if (a.x >= 0.0 && a.x <= 1.0 && a.y >= 0.0 && a.y <= 1.0) {
      vec4 an = texture2D(tAnim, a);
      ink = max(ink * (1.0 - an.a * (1.0 - an.r)), an.a * an.r);
    }
    vec2 e = (p - uEndRect.xy) / uEndRect.zw;
    if (e.x >= 0.0 && e.x <= 1.0 && e.y >= 0.0 && e.y <= 1.0) {
      vec3 c = texture2D(tEnd, e).rgb;
      ink = max(ink, max(c.r * uEndK.x, max(c.g * uEndK.y, c.b * uEndK.z)));
    }
    // letterpress: the ink takes the paper's tooth (a little broken at the edges, solid in the middle)
    float tooth = vnoise(vec3(p * 900.0, 2.0));
    ink = clamp(ink * (0.86 + 0.22 * tooth) + 0.08 * smoothstep(0.6, 1.0, ink), 0.0, 1.0);
    vec3 col = mix(paperAt(p), inkAt(p), ink);
    // the end card's one spot of red ink (END_DIALS): printed with line 1
    if (e.x >= 0.0 && e.x <= 1.0 && e.y >= 0.0 && e.y <= 1.0) {
      float rd = texture2D(tEndRed, e).r * uEndK.x;
      col = mix(col, uEndRedInk, clamp(rd * (0.92 + 0.26 * tooth), 0.0, 1.0));
    }
    gl_FragColor = vec4(col, 1.0);
  }`;
const PAGE_VERT = /* glsl */ `
  varying vec2 vUv; varying vec2 vP;
  void main(){ vUv = uv; vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

const TABLE_FRAG = /* glsl */ `
  uniform vec2 uPageHalf;
  varying vec2 vP;
  ${PAPER_GLSL}
  void main(){
    vec2 p = vP;
    // dark oiled wood: long grain along x, a few darker rings
    float g = fbm3(vec3(p.x * 1.2, p.y * 26.0, 4.0));
    float ring = 0.5 + 0.5 * sin(p.y * 60.0 + g * 9.0);
    vec3 wood = mix(vec3(0.09, 0.05, 0.028), vec3(0.17, 0.1, 0.055), g * 0.7 + ring * 0.3);
    float d = length(p - uLamp) / (uLampR * 1.6);
    float lamp = mix(0.12, 1.0 + uLampK, exp(-d * d));
    // the page's soft shadow on the table
    vec2 q = abs(p - uPageC) - uPageHalf;
    float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
    float sh = 1.0 - 0.6 * (1.0 - smoothstep(0.0, 0.035, sd));
    gl_FragColor = vec4(wood * lamp * sh * uLevel * vec3(1.0, 0.92, 0.82), 1.0);
  }`;
const TABLE_VERT = /* glsl */ `
  varying vec2 vP;
  void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

/** page units → canvas px helpers per texture */
export class Page {
  readonly group = new THREE.Group();
  readonly uniforms: PageUniforms;
  readonly regionA: Region;
  readonly regionB: Region;
  readonly kettleAt: THREE.Vector3;
  readonly kettleScale: number;
  readonly portrait: boolean;
  private print: HTMLCanvasElement;
  private anim: HTMLCanvasElement;
  private actx: CanvasRenderingContext2D;
  private endRed!: HTMLCanvasElement;
  private animTex: THREE.CanvasTexture;
  private endTex: THREE.CanvasTexture;
  private endBase!: HTMLCanvasElement;
  private needles: { cx: number; cy: number; R: number; lw: number; col: string; a: number }[] = [];
  private needleKey = '';
  private pageMat: THREE.ShaderMaterial;
  private pageW = 1.0;
  private pageH: number;
  /** px per page unit for the print and the anim canvases */
  private ppu: number;
  private appu: number;
  private testimonial: { cap: HTMLCanvasElement; quote: HTMLCanvasElement; x: number; y: number; w: number; hCap: number; hQuote: number } | null = null;

  constructor(portrait: boolean, frameAspect: number) {
    this.portrait = portrait;
    const hA = 1 / frameAspect;
    const gap = portrait ? 0.14 : 0.1;
    this.regionA = { cx: 0, cy: 0, w: 1, h: hA };
    this.regionB = { cx: 0, cy: -(hA + gap), w: 1, h: hA };
    this.pageH = hA * 2 + gap + (portrait ? 0.12 : 0.08);
    const top = hA / 2 + (portrait ? 0.06 : 0.04);
    // the page's centre (page units): it spans [−0.5, 0.5] × [top − pageH, top]
    const pcy = top - this.pageH / 2;
    this.ppu = portrait ? 1500 : 2048;
    this.appu = portrait ? 1200 : 1600;
    // kettle placement (page units; its base sits on the gas ring)
    this.kettleAt = portrait ? new THREE.Vector3(-0.06, 0.1, 0) : new THREE.Vector3(-0.24, -0.075, 0);
    this.kettleScale = portrait ? 0.24 : 0.135;
    this.uniforms = {
      uPageInv: { value: new THREE.Matrix4() },
      uLamp: { value: new THREE.Vector2(portrait ? -0.15 : -0.3, portrait ? 0.45 : 0.12) },
      uLampR: { value: portrait ? 1.1 : 0.8 },
      uLampK: { value: 0.12 },
      uLevel: { value: 1 },
      uPageSize: { value: new THREE.Vector2(this.pageW, this.pageH) },
      uPageC: { value: new THREE.Vector2(0, pcy) },
    };
    // ---- the static print (whole page)
    const [pc] = mkCanvas(this.ppu * this.pageW, this.ppu * this.pageH);
    this.print = pc;
    this.drawPrint(top);
    // ---- the animated layer over region A
    const [ac, actx] = mkCanvas(this.appu * this.regionA.w, this.appu * this.regionA.h);
    this.anim = ac;
    this.actx = actx;
    this.animTex = mkTexture(ac);
    // ---- the end card (region B), its three print-ins in three channels
    const ec = this.drawEnd();
    // the card without its needles, kept to redraw them on (setNeedles)
    const [base, bc] = mkCanvas(ec.width, ec.height);
    bc.drawImage(ec, 0, 0);
    this.endBase = base;
    this.endTex = mkTexture(ec, false);
    this.setNeedles(END_DIALS.needle.reactor, END_DIALS.needle.mind);
    const printTex = mkTexture(pc);
    const RA = this.regionA, RB = this.regionB;
    this.pageMat = new THREE.ShaderMaterial({
      vertexShader: PAGE_VERT,
      fragmentShader: PAGE_FRAG,
      uniforms: {
        ...this.uniforms,
        tPrint: { value: printTex },
        tAnim: { value: this.animTex },
        tEnd: { value: this.endTex },
        tEndRed: { value: mkTexture(this.endRed, false) },
        uEndRedInk: { value: new THREE.Color(END_DIALS.red) },
        uAnimRect: { value: new THREE.Vector4(RA.cx - RA.w / 2, RA.cy - RA.h / 2, RA.w, RA.h) },
        uEndRect: { value: new THREE.Vector4(RB.cx - RB.w / 2, RB.cy - RB.h / 2, RB.w, RB.h) },
        uEndK: { value: new THREE.Vector3() },
      },
      depthWrite: false,
    });
    const geo = new THREE.PlaneGeometry(this.pageW, this.pageH);
    geo.translate(0, pcy, 0);
    const page = new THREE.Mesh(geo, this.pageMat);
    page.renderOrder = -2;
    this.group.add(page);
    // the table under it (its p is page-group units, like the page's)
    const tmat = new THREE.ShaderMaterial({ vertexShader: TABLE_VERT, fragmentShader: TABLE_FRAG, uniforms: { ...this.uniforms, uPageHalf: { value: new THREE.Vector2(this.pageW / 2, this.pageH / 2) } }, depthWrite: false });
    const tgeo = new THREE.PlaneGeometry(8, 8);
    tgeo.translate(0, pcy, -0.002);
    const table = new THREE.Mesh(tgeo, tmat);
    table.renderOrder = -3;
    this.group.add(table);
  }

  /** call when the page group moves (the kettle's engraving reads paper from page-local x, y) */
  syncMatrix() {
    this.group.updateMatrixWorld(true);
    this.uniforms.uPageInv.value.copy(this.group.matrixWorld).invert();
  }

  /** page units → print canvas px */
  private P(x: number, y: number): [number, number] {
    const top = this.regionA.h / 2 + (this.portrait ? 0.06 : 0.04);
    return [(x + 0.5) * this.ppu, (top - y) * this.ppu];
  }
  /** page units (region A) → anim canvas px */
  private A(x: number, y: number): [number, number] {
    const R = this.regionA;
    return [(x - (R.cx - R.w / 2)) * this.appu, (R.cy + R.h / 2 - y) * this.appu];
  }

  private drawPrint(top: number) {
    const c = this.print.getContext('2d')!;
    const u = this.ppu;
    const PT = this.portrait;
    c.clearRect(0, 0, this.print.width, this.print.height);
    c.fillStyle = INK;
    c.strokeStyle = INK;
    const RA = this.regionA, RB = this.regionB;
    const f = (id: string, max: number, o: Partial<FitOptions> = {}): FitOptions => ({ id, family: 'Fraunces', weight: 600, maxSize: max, minSize: 8, upper: true, tracking: 0.12, align: 'center', maxLines: 1, padding: 2, ...o });
    // the plate's frame: a heavy rule and a hairline inside it, round region A
    const frame = (R: Region, inset: number) => {
      const [x0, y0] = this.P(R.cx - R.w / 2 + inset, R.cy + R.h / 2 - inset);
      const [x1, y1] = this.P(R.cx + R.w / 2 - inset, R.cy - R.h / 2 + inset);
      c.lineWidth = u * 0.0045;
      c.strokeRect(x0, y0, x1 - x0, y1 - y0);
      c.lineWidth = u * 0.0012;
      const d = u * 0.009;
      c.strokeRect(x0 + d, y0 + d, x1 - x0 - 2 * d, y1 - y0 - 2 * d);
    };
    frame(RA, 0.035);
    frame(RB, 0.035);
    // the running head: DOMESTIC WARES · · · PLATE 14, with a rule under it
    {
      const yh = RA.cy + RA.h / 2 - 0.075;
      const [hx0, hy] = this.P(-0.44, yh + 0.022);
      const hw = 0.88 * u, hh = 0.04 * u;
      drawFitted(c, fitText(c, OUTRO.head, { x: hx0, y: hy, w: hw * 0.6, h: hh }, f('pc/outro/head', hh * 0.8, { align: 'left' })));
      drawFitted(c, fitText(c, OUTRO.folio, { x: hx0 + hw * 0.6, y: hy, w: hw * 0.4, h: hh }, f('pc/outro/folio', hh * 0.8, { align: 'right' })));
      const ruleY = RA.cy + RA.h / 2 - HEAD_RULE;
      const [rx0, ry] = this.P(-0.44, ruleY);
      const [rx1] = this.P(0.44, ruleY);
      c.lineWidth = u * 0.0018;
      c.beginPath();
      c.moveTo(rx0, ry);
      c.lineTo(rx1, ry);
      c.stroke();
    }
    // the engraved gas ring under the kettle: a cast trivet (radial bars over a ring), drawn in fine line
    {
      const k = this.kettleAt, s = this.kettleScale;
      const [cx, cy] = this.P(k.x, k.y);
      const rx = 1.05 * s * u, ry = 0.2 * s * u;
      c.lineWidth = u * 0.0016;
      // the burner bowl: hatched ellipse band
      for (let i = 0; i < 26; i++) {
        const yy = cy + ry * 0.25 + i * (ry * 0.75 / 26) * 2.2;
        const w = rx * (0.95 - i * 0.012);
        c.globalAlpha = 0.9;
        c.beginPath();
        c.ellipse(cx, yy, w, ry * 0.18, 0, 0.15 * Math.PI, 0.85 * Math.PI);
        c.stroke();
      }
      c.globalAlpha = 1;
      c.lineWidth = u * 0.003;
      c.beginPath();
      c.ellipse(cx, cy + ry * 0.2, rx, ry, 0, 0, Math.PI * 2);
      c.stroke();
      // the trivet's four bars
      for (let b = 0; b < 4; b++) {
        const a = (b / 4) * Math.PI * 2 + 0.4;
        c.lineWidth = u * 0.0045;
        c.beginPath();
        c.moveTo(cx + Math.cos(a) * rx * 0.35, cy + ry * 0.2 + Math.sin(a) * ry * 0.35);
        c.lineTo(cx + Math.cos(a) * rx * 1.08, cy + ry * 0.2 + Math.sin(a) * ry * 1.08);
        c.stroke();
      }
      // the range top's edge, hatched shadow beneath
      c.lineWidth = u * 0.0012;
      for (let i = 0; i < 9; i++) {
        const yy = cy + ry * 1.5 + i * u * 0.004;
        c.beginPath();
        c.moveTo(cx - rx * 1.5, yy);
        c.lineTo(cx + rx * 1.5, yy);
        c.stroke();
      }
    }
    // FIG. 14 and the blurb, and the catalogue's small print
    if (PT) {
      const [x0, y0] = this.P(-0.42, RA.cy - 0.085);
      drawFitted(c, fitText(c, OUTRO.fig, { x: x0, y: y0, w: 0.84 * u, h: 0.055 * u }, f('pc/outro/fig', 0.045 * u, { italic: true, upper: false, tracking: 0.01, weight: 500 })));
      const [x1, y1] = this.P(-0.42, RA.cy - 0.145);
      drawFitted(c, fitText(c, OUTRO.blurb, { x: x1, y: y1, w: 0.84 * u, h: 0.045 * u }, f('pc/outro/blurb', 0.036 * u, { weight: 700 })));
    } else {
      const [x0, y0] = this.P(0.06, RA.cy + 0.19);
      drawFitted(c, fitText(c, OUTRO.fig, { x: x0, y: y0, w: 0.38 * u, h: 0.05 * u }, f('pc/outro/fig', 0.03 * u, { italic: true, upper: false, tracking: 0.01, weight: 500, align: 'left' })));
      const [x1, y1] = this.P(0.06, RA.cy + 0.13);
      drawFitted(c, fitText(c, OUTRO.blurb, { x: x1, y: y1, w: 0.38 * u, h: 0.04 * u }, f('pc/outro/blurb', 0.026 * u, { weight: 700, align: 'left' })));
    }
    void top;
    void h2;
  }

  /** the end card into region B's own canvas: line 1 in red, line 2 in green, the rest in blue (three print-ins) */
  private drawEnd() {
    const RB = this.regionB;
    const W = Math.round(this.appu * RB.w), H = Math.round(this.appu * RB.h);
    const [cv, c] = mkCanvas(W, H);
    c.fillStyle = '#000';
    c.fillRect(0, 0, W, H);
    c.globalCompositeOperation = 'lighter';
    const E = SHARED.endCard;
    const PT = this.portrait;
    const f = (id: string, max: number, o: Partial<FitOptions> = {}): FitOptions => ({ id, family: 'Fraunces', weight: 800, maxSize: max, minSize: 8, upper: true, tracking: 0.04, align: 'center', maxLines: 2, padding: 4, lineHeight: 1.08, ...o });
    const mx = W * 0.1;
    const block = (txt: string, y: number, h: number, color: string, o: FitOptions) => {
      c.fillStyle = color;
      drawFitted(c, fitText(c, txt, { x: mx, y: y * H, w: W - 2 * mx, h: h * H }, o));
    };
    if (PT) {
      block(E.line1, 0.09, 0.17, '#ff0000', f('pc/outro/end-1', H * 0.062));
      block(E.line2, 0.255, 0.21, '#00ff00', f('pc/outro/end-2', H * 0.062, { maxLines: 3 }));
    } else {
      block(E.line1, 0.085, 0.13, '#ff0000', f('pc/outro/end-1', H * 0.105, { maxLines: 1 }));
      block(E.line2, 0.215, 0.12, '#00ff00', f('pc/outro/end-2', H * 0.08, { maxLines: 1 }));
    }
    // the two dials, the song's argument: the reactor's in line 1's channel with its spot of red; the AI mind's in line 2's
    this.endRed = this.drawEndDials(c, W, H);
    // a printer's ornament rule, then what comes next, the title, the series
    const yR = PT ? 0.725 : 0.665;
    c.fillStyle = '#0000ff';
    c.strokeStyle = '#0000ff';
    c.lineWidth = Math.max(2, H * 0.004);
    c.beginPath();
    c.moveTo(W * 0.3, yR * H);
    c.lineTo(W * 0.46, yR * H);
    c.moveTo(W * 0.54, yR * H);
    c.lineTo(W * 0.7, yR * H);
    c.stroke();
    c.save();
    c.translate(W / 2, yR * H);
    c.rotate(Math.PI / 4);
    c.fillRect(-H * 0.008, -H * 0.008, H * 0.016, H * 0.016);
    c.restore();
    block(E.next, yR + (PT ? 0.015 : 0.012), PT ? 0.06 : 0.07, '#0000ff', f('pc/outro/end-next', H * (PT ? 0.03 : 0.042), { italic: true, upper: false, weight: 500, tracking: 0.01, maxLines: 1 }));
    block(E.title, yR + (PT ? 0.075 : 0.08), PT ? 0.06 : 0.075, '#0000ff', f('pc/outro/end-title', H * (PT ? 0.036 : 0.05), { weight: 900, tracking: 0.08, maxLines: 1, upper: false }));
    block(E.sub, yR + (PT ? 0.14 : 0.155), PT ? 0.04 : 0.05, '#0000ff', f('pc/outro/end-sub', H * (PT ? 0.018 : 0.026), { weight: 600, tracking: 0.14, maxLines: 1 }));
    return cv;
  }

  /**
   * The two engraved dials on the end card (END_DIALS), onto the card's canvas (line 1's and line 2's channels). Returns the
   * red ink's own canvas (the shader lays it over the print, in line 1's print-in).
   */
  private drawEndDials(c: CanvasRenderingContext2D, W: number, H: number) {
    const D = this.portrait ? END_DIALS.p : END_DIALS.l;
    this.needles = [];
    const E = SHARED.endCard;
    const [redCv, rc] = mkCanvas(W, H);
    rc.fillStyle = '#000';
    rc.fillRect(0, 0, W, H);
    const dial = (cx: number, col: string, needleA: number) => {
      const cy = D.y * H, R = D.r * H;
      const lw = Math.max(1.5, R * 0.016);
      c.strokeStyle = col;
      c.fillStyle = col;
      // the bezel: a heavy ring and a fine one, hatched between them like the kettle's engraving
      c.lineWidth = lw * 2.2;
      c.beginPath();
      c.arc(cx, cy, R, 0, Math.PI * 2);
      c.stroke();
      c.lineWidth = lw * 0.8;
      c.beginPath();
      c.arc(cx, cy, R * 0.93, 0, Math.PI * 2);
      c.stroke();
      for (let k = 0; k < 96; k++) {
        const a = (k / 96) * Math.PI * 2;
        c.lineWidth = lw * 0.5;
        c.beginPath();
        c.moveTo(cx + Math.cos(a) * R * 0.94, cy + Math.sin(a) * R * 0.94);
        c.lineTo(cx + Math.cos(a) * R * 0.99, cy + Math.sin(a) * R * 0.99);
        c.stroke();
      }
      // the scale: an arc and its ticks
      const S = END_DIALS.sweep, a0 = Math.PI / 2 + (Math.PI * 2 - S) / 2;
      c.lineWidth = lw;
      c.beginPath();
      c.arc(cx, cy, R * 0.74, a0, a0 + S);
      c.stroke();
      const n = END_DIALS.majors * END_DIALS.minors;
      for (let k = 0; k <= n; k++) {
        const a = a0 + (k / n) * S, big = k % END_DIALS.minors === 0;
        c.lineWidth = big ? lw * 1.5 : lw * 0.7;
        c.beginPath();
        c.moveTo(cx + Math.cos(a) * R * 0.74, cy + Math.sin(a) * R * 0.74);
        c.lineTo(cx + Math.cos(a) * R * (big ? 0.86 : 0.8), cy + Math.sin(a) * R * (big ? 0.86 : 0.8));
        c.stroke();
      }
      // the hub; the needle is drawn live over the card (setNeedles)
      c.beginPath();
      c.arc(cx, cy, R * 0.065, 0, Math.PI * 2);
      c.fill();
      this.needles.push({ cx, cy, R, lw, col, a: needleA });
    };
    const cap = (txt: string, cx: number, col: string, id: string) => {
      c.fillStyle = col;
      drawFitted(c, fitText(c, txt, { x: cx - D.r * H * 1.6, y: (D.y + D.r + D.cap - D.capH / 2) * H, w: D.r * H * 3.2, h: D.capH * H }, { id, family: 'Fraunces', weight: 800, maxSize: D.capH * H * 0.8, minSize: 8, upper: true, tracking: 0.12, align: 'center', valign: 'middle', maxLines: 1, padding: 1 }));
    };
    const xL = W * (0.5 - D.dx), xR = W * (0.5 + D.dx);
    dial(xL, '#ff0000', END_DIALS.needle.reactor);
    cap(E.dialReactor, xL, '#ff0000', 'pc/outro/end-dial-reactor');
    dial(xR, '#00ff00', END_DIALS.needle.mind);
    cap(E.dialMind, xR, '#00ff00', 'pc/outro/end-dial-mind');
    // the AI mind's dial has no line, only a question, set low on its face under the hub
    c.fillStyle = '#00ff00';
    drawFitted(c, fitText(c, E.dialUnknown, { x: xR - D.r * H * 0.4, y: (D.y + D.r * 0.12) * H, w: D.r * H * 0.8, h: D.r * H * 0.56 }, { id: 'pc/outro/end-dial-unknown', family: 'Fraunces', weight: 900, maxSize: D.r * H * 0.5, minSize: 8, align: 'center', valign: 'middle', maxLines: 1, padding: 1 }));
    // the reactor's red line: a loaded stroke across the scale, the card's one spot of red
    {
      const S = END_DIALS.sweep, a0 = Math.PI / 2 + (Math.PI * 2 - S) / 2;
      const a = a0 + END_DIALS.redAt * S;
      const R = D.r * H, cy = D.y * H;
      rc.fillStyle = '#ff0000';
      rc.save();
      rc.translate(xL, cy);
      rc.rotate(a);
      const r0 = R * 0.58, r1 = R * 0.92, hw = R * 0.07;
      rc.beginPath();
      const steps = 22;
      for (let k = 0; k <= steps; k++) {
        const x = r0 + ((r1 - r0) * k) / steps;
        const w = hw * (0.55 + 0.45 * (k / steps)) * (0.88 + 0.24 * h2(k, 3.1));
        if (k === 0) rc.moveTo(x, -w);
        else rc.lineTo(x, -w);
      }
      for (let k = steps; k >= 0; k--) {
        const x = r0 + ((r1 - r0) * k) / steps;
        const w = hw * (0.55 + 0.45 * (k / steps)) * (0.88 + 0.24 * h2(k, 7.7));
        rc.lineTo(x, w);
      }
      rc.closePath();
      rc.fill();
      rc.restore();
    }
    return redCv;
  }

  /** the two dials' needles (from the top, rad): the card is redrawn from its base only when they move */
  setNeedles(reactor: number, mind: number) {
    const key = `${reactor.toFixed(5)}|${mind.toFixed(5)}`;
    if (key === this.needleKey) return;
    this.needleKey = key;
    const cv = this.endTex.image as HTMLCanvasElement;
    const c = cv.getContext('2d')!;
    c.globalCompositeOperation = 'copy';
    c.drawImage(this.endBase, 0, 0);
    c.globalCompositeOperation = 'lighter';
    this.needles.forEach((n, i) => {
      const na = -Math.PI / 2 + (i === 0 ? reactor : mind);
      c.strokeStyle = n.col;
      c.lineWidth = n.lw * 1.8;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(n.cx - Math.cos(na) * n.R * 0.14, n.cy - Math.sin(na) * n.R * 0.14);
      c.lineTo(n.cx + Math.cos(na) * n.R * 0.7, n.cy + Math.sin(na) * n.R * 0.7);
      c.stroke();
    });
    c.globalCompositeOperation = 'source-over';
    this.endTex.needsUpdate = true;
  }

  setEnd(k: [number, number, number]) {
    (this.pageMat.uniforms.uEndK.value as THREE.Vector3).set(...k);
  }

  /** the testimonial's layout (page units), built once */
  private buildTestimonial() {
    if (this.testimonial) return this.testimonial;
    const PT = this.portrait;
    const u = this.appu;
    const w = PT ? 0.8 : 0.38;
    const hCap = PT ? 0.07 : 0.07, hQuote = PT ? 0.2 : 0.13;
    const x = PT ? -0.4 : 0.06;
    const y = PT ? -0.2 : 0.075;
    const mk = (txt: string, hh: number, id: string, o: Partial<FitOptions>) => {
      const [cv, c] = mkCanvas(w * u, hh * u);
      c.fillStyle = INK;
      drawFitted(c, fitText(c, txt, { x: 0, y: 0, w: w * u, h: hh * u }, { id, family: 'Fraunces', weight: 600, maxSize: hh * u * 0.5, minSize: 8, upper: true, tracking: 0.06, align: PT ? 'center' : 'left', maxLines: 2, padding: 2, lineHeight: 1.1, ...o }));
      return cv;
    };
    this.testimonial = {
      cap: mk(SHARED.teakettle.caption, hCap, 'pc/outro/testimonial-cap', { weight: 600, tracking: 0.08 }),
      quote: mk(SHARED.teakettle.quote, hQuote, 'pc/outro/testimonial-quote', { weight: 900, italic: true, upper: true, tracking: 0.02, maxLines: 2 }),
      x,
      y,
      w,
      hCap,
      hQuote,
    };
    return this.testimonial;
  }

  /**
   * The animated print over region A at t:
   *   capA, quoteA   the testimonial's print-in (0..1)
   *   flame          the gas flame's height (0..1)
   *   puffs          steam puffs: birth times (each rises and spreads from the spout over ~1.6 s)
   *   jet            the whistle's jet 0..1 (a straight plume and sound lines), jetPulse 0..1 on the beat
   *   spout          the spout tip (page units)
   */
  drawAnim(t: number, o: { capA: number; quoteA: number; flame: number; puffs: number[]; jet: number; jetPulse: number; spout: THREE.Vector2; hush: number }) {
    const c = this.actx;
    const W = this.anim.width, H = this.anim.height;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, W, H);
    c.strokeStyle = INK;
    c.fillStyle = INK;
    const u = this.appu;
    const s = this.kettleScale;
    // ---- the testimonial
    const T = this.buildTestimonial();
    const [tx, ty] = this.A(T.x, T.y);
    if (o.capA > 0) {
      c.globalAlpha = o.capA;
      c.drawImage(T.cap, 0, 0, T.cap.width * clamp01(o.capA * 1.4), T.cap.height, tx, ty, T.cap.width * clamp01(o.capA * 1.4), T.cap.height);
    }
    if (o.quoteA > 0) {
      c.globalAlpha = clamp01(o.quoteA * 1.5);
      c.drawImage(T.quote, tx, ty + T.hCap * u);
    }
    c.globalAlpha = 1;
    // ---- the gas flame: engraved tongues licking out from under the kettle's base on both sides (the ones in front
    // are hidden by the kettle itself), leaning outward, flickering
    if (o.flame > 0) {
      const k = this.kettleAt;
      const [cx, cy] = this.A(k.x, k.y);
      c.lineWidth = Math.max(1.6, u * 0.0019);
      for (const side of [-1, 1])
        for (let i = 0; i < FLAME.n; i++) {
          const f = i / (FLAME.n - 1);
          const fx = cx + side * (FLAME.x0 + (FLAME.x1 - FLAME.x0) * f) * s * u;
          const hgt = (FLAME.h + FLAME.hv * hash(i * 3.7 + side + Math.floor(t * 18) * 0.13)) * s * u * o.flame * (1 - 0.35 * f);
          const lean = side * (0.03 + 0.06 * f) * s * u;
          const wob = Math.sin(t * 23 + i * 1.3 + side) * 0.012 * s * u;
          const bw = 0.04 * s * u;
          const tipX = fx + lean + wob, tipY = cy - hgt;
          // the tongue: an outline and two inner strokes (the hotter core), like a cut in the plate
          c.beginPath();
          c.moveTo(fx - bw, cy + 0.015 * s * u);
          c.quadraticCurveTo(fx - bw * 0.8 + lean * 0.4, cy - hgt * 0.55, tipX, tipY);
          c.quadraticCurveTo(fx + bw * 0.8 + lean * 0.4, cy - hgt * 0.55, fx + bw, cy + 0.015 * s * u);
          c.stroke();
          for (let h = 1; h < 3; h++) {
            c.beginPath();
            c.moveTo(fx - bw * (1 - h * 0.3), cy);
            c.quadraticCurveTo(fx + lean * 0.5 + wob * 0.5, cy - hgt * (0.35 + 0.18 * h), fx + bw * (1 - h * 0.3), cy);
            c.stroke();
          }
        }
    }
    // ---- steam and the whistle stay inside the plate's frame (the billows thin out as they reach its top; at its right
    // side, which 9:16's puffs reach, they end at the inner hairline: they ran out over both frame lines)
    const ruleY = STEAM_CEIL * u;
    c.save();
    c.beginPath();
    c.rect(0, ruleY, W - STEAM_CEIL * u, H - ruleY);
    c.clip();
    // ---- steam puffs: billows of engraved curls rising from the spout
    const [sx, sy] = this.A(o.spout.x, o.spout.y);
    const lw = Math.max(2.4, u * STEAM.line);
    const puffs: { px: number; py: number; r: number; seed: number; alpha: number }[] = [];
    for (let i = 0; i < o.puffs.length; i++) {
      const a = t - o.puffs[i];
      if (a < 0 || a > STEAM.life) continue;
      const k = a / STEAM.life;
      const seed = Math.round(o.puffs[i] * 100);
      const r = (STEAM.r0 + STEAM.r1 * Math.sqrt(k)) * s * u;
      const px = sx + (0.1 + STEAM.drift * k + 0.1 * Math.sin(seed)) * s * u;
      const py = sy - (0.12 + STEAM.rise * k) * s * u;
      const under = clamp01((py - r * 0.5 - ruleY) / (0.05 * u));
      puffs.push({ px, py, r, seed, alpha: Math.min(1, a * 6) * Math.pow(1 - k, 0.7) * (1 - o.hush) * under });
    }
    const dir = new THREE.Vector2(0.55, -0.83);
    const len = (0.5 + 0.6 * o.jet) * s * u;
    // the running head's rule breaks behind the steam and the jet (KNOCK): their silhouettes in black, in a band round it
    {
      const [, ky] = this.A(0, this.regionA.cy + this.regionA.h / 2 - HEAD_RULE);
      const kb = KNOCK.band * u, pad = KNOCK.pad * lw;
      c.save();
      c.beginPath();
      c.rect(0, ky - kb, W, 2 * kb);
      c.clip();
      c.fillStyle = '#000000';
      for (const q of puffs) {
        c.globalAlpha = q.alpha;
        billowFill(c, q.px, q.py, q.r, q.seed, pad);
      }
      if (o.jet > 0) {
        c.globalAlpha = o.jet * (1 - o.hush);
        const w0 = 0.056 * s * u + pad, w1 = 0.112 * s * u + pad;
        const nx = -dir.y, ny = dir.x;
        c.beginPath();
        c.moveTo(sx - nx * w0, sy - ny * w0);
        c.lineTo(sx + nx * w0, sy + ny * w0);
        c.lineTo(sx + dir.x * len + nx * w1, sy + dir.y * len + ny * w1);
        c.lineTo(sx + dir.x * len - nx * w1, sy + dir.y * len - ny * w1);
        c.closePath();
        c.fill();
      }
      c.restore();
    }
    for (const q of puffs) {
      c.globalAlpha = q.alpha;
      billow(c, q.px, q.py, q.r, q.seed, lw);
    }
    c.globalAlpha = 1;
    // ---- the whistle: a hard plume straight out of the cap and sound lines radiating from it
    if (o.jet > 0) {
      c.globalAlpha = o.jet * (1 - o.hush);
      c.lineWidth = Math.max(1.2, u * 0.0016);
      for (let l = 0; l < 9; l++) {
        const off = (l - 4) * 0.014 * s * u;
        const wav = Math.sin(t * 60 + l * 1.7) * 0.01 * s * u;
        const L = len * (0.65 + 0.35 * hash(l * 5.1 + Math.floor(t * 24)));
        c.beginPath();
        c.moveTo(sx + -dir.y * off, sy + dir.x * off);
        c.lineTo(sx + dir.x * L + -dir.y * (off * 1.8 + wav), sy + dir.y * L + dir.x * (off * 1.8 + wav));
        c.stroke();
      }
      // sound lines: three arcs pulsing outward on the beat
      for (let a = 0; a < 3; a++) {
        const ph = (o.jetPulse + a / 3) % 1;
        const R = (0.2 + 0.55 * ph) * s * u;
        c.globalAlpha = o.jet * (1 - ph) * (1 - o.hush);
        c.lineWidth = Math.max(1.5, u * 0.0022);
        c.beginPath();
        c.arc(sx + 0.05 * s * u, sy - 0.08 * s * u, R, -Math.PI * 0.62, -Math.PI * 0.1);
        c.stroke();
      }
      c.globalAlpha = 1;
    }
    c.restore();
    this.animTex.needsUpdate = true;
  }
}

/** a billow's silhouette (its lobes' discs and its middle), grown by `pad` px: filled, for KNOCK */
function billowFill(c: CanvasRenderingContext2D, x: number, y: number, r: number, seed: number, pad: number) {
  const lobes = 5;
  c.beginPath();
  c.ellipse(x, y, r * 0.55 + pad, r * 0.42 + pad, 0, 0, Math.PI * 2);
  c.fill();
  for (let i = 0; i < lobes; i++) {
    const a = (i / lobes) * Math.PI * 2 + seed * 0.37;
    const lr = r * (0.42 + 0.22 * hash(seed + i * 1.9));
    c.beginPath();
    c.arc(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.42, lr + pad, 0, Math.PI * 2);
    c.fill();
  }
}
/** an engraved steam billow: a cluster of lobes, each an outline arc with two or three inner hatch arcs */
function billow(c: CanvasRenderingContext2D, x: number, y: number, r: number, seed: number, lw: number) {
  c.lineWidth = lw;
  const lobes = 5;
  for (let i = 0; i < lobes; i++) {
    const a = (i / lobes) * Math.PI * 2 + seed * 0.37;
    const lr = r * (0.42 + 0.22 * hash(seed + i * 1.9));
    const lx = x + Math.cos(a) * r * 0.55;
    const ly = y + Math.sin(a) * r * 0.42;
    c.beginPath();
    c.arc(lx, ly, lr, a - 1.5, a + 1.5);
    c.stroke();
    for (let h = 1; h <= 2; h++) {
      c.beginPath();
      c.arc(lx, ly, lr * (1 - h * 0.22), a - 1.0 + h * 0.15, a + 1.0 - h * 0.15);
      c.stroke();
    }
  }
}
