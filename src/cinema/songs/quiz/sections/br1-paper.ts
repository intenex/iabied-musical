import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import type { SectionCtx } from '../../../song.ts';
import { clamp01, hash } from '../../../kit/anim.ts';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { canvas, texture } from '../../../heroes/hc-art.ts';
import { QZ } from '../palette.ts';
import { BR1 } from '../copy.ts';
import { stdMat, showMats, kitReady, type ShowMats } from './bonus-kit.ts';
import { Expert, Computer2008, LabBench, nameplate } from './br1-world.ts';
import { Protein } from './br1-protein.ts';

/**
 * THE 2008 FRONT PAGE (builder D; br1 and br2). The bridge goes back to 2008
 * as a halftone newspaper (docs/15-style-fidelity.md, docs/storyboard-09.md ›
 * Style fidelity): a broadsheet front page lying on the exhibit plinth in the
 * spotlight, printing itself element by element as the hostess sings. Its
 * photos are LIVE: a separate little PHOTO WORLD (the experts' panel desk, the
 * three faceless panellists, the beige 2008 computer, the lab bench, the
 * protein string) is rendered once per frame into render targets and printed
 * onto the page as a real halftone screen (45°, dots sized by tone, fixed to
 * the paper), with newsprint fibre, ink squash and a fold.
 *
 * Everything on it is invented (no real paper, no names, no byline); every
 * word comes from copy.ts BR1.paper.
 *
 * API
 *   const P = await newsPage(ctx)            builds (shares the textures through ctx.shared)
 *   P.mesh                                   the page (lies flat; place it with P.place())
 *   P.place(pos, yaw)                        on the plinth top
 *   P.at(x, y, lift?) → Vector3              world point of page coords (x 0..1 left→right, y 0..1 top→bottom)
 *   P.normal() → Vector3                     the page's up
 *   P.update(t, { rev, count, pct, chainGone })   rev: element → 0..1 printed (EL keys)
 *   P.photo.update(t, {...}); P.photo.render(cin, which)   pose and shoot the photo world (prepare())
 *   PAGE.rects                               every element's rect in page coords (for cameras)
 */

export const PAGE = {
  /** a tabloid front page (m): it lies on the plinth's turntable (velvet top r = 0.46 m) */
  w: 0.44,
  h: 0.572,
  /** canvas px per metre of page */
  px: 7600,
  /** the halftone screen: cell size (m) and angle */
  cell: 0.00125,
  angle: Math.PI / 4,
  /** element rects, page coords [x0, y0, x1, y1], top-left origin */
  rects: {
    earL: [0.04, 0.026, 0.19, 0.088],
    masthead: [0.2, 0.018, 0.8, 0.097],
    earR: [0.81, 0.026, 0.96, 0.088],
    folio: [0.04, 0.104, 0.79, 0.126],
    year: [0.81, 0.101, 0.96, 0.129],
    head: [0.04, 0.136, 0.96, 0.236],
    sub: [0.04, 0.24, 0.96, 0.282],
    photo: [0.04, 0.292, 0.64, 0.585],
    photoCap: [0.04, 0.589, 0.64, 0.615],
    boxKicker: [0.665, 0.292, 0.96, 0.322],
    chain: [0.665, 0.327, 0.96, 0.505],
    boxBody: [0.665, 0.508, 0.96, 0.56],
    boxQ: [0.665, 0.563, 0.96, 0.615],
    byline: [0.04, 0.628, 0.64, 0.646],
    col1: [0.04, 0.65, 0.33, 0.93],
    lab: [0.35, 0.65, 0.64, 0.775],
    labCap: [0.35, 0.777, 0.64, 0.795],
    col2: [0.35, 0.802, 0.64, 0.93],
    compHead: [0.665, 0.628, 0.96, 0.672],
    comp: [0.665, 0.676, 0.96, 0.83],
    compCap: [0.665, 0.833, 0.96, 0.862],
    inside: [0.665, 0.872, 0.96, 0.93],
    ticker: [0.04, 0.942, 0.96, 0.972],
  } as Record<string, [number, number, number, number]>,
};

/** the print elements (each prints on its own word; rev[] in update) */
export const EL = ['top', 'year', 'head', 'sub', 'photo', 'box', 'boxQ', 'body', 'lab', 'comp', 'ticker'] as const;
export type El = (typeof EL)[number];
/** which element each rect belongs to */
const RECT_EL: Record<string, El> = {
  earL: 'top',
  masthead: 'top',
  earR: 'top',
  folio: 'top',
  year: 'year',
  head: 'head',
  sub: 'sub',
  photo: 'photo',
  photoCap: 'photo',
  boxKicker: 'box',
  chain: 'box',
  boxBody: 'boxQ',
  boxQ: 'boxQ',
  byline: 'body',
  col1: 'body',
  col2: 'body',
  inside: 'body',
  lab: 'lab',
  labCap: 'lab',
  compHead: 'comp',
  comp: 'comp',
  compCap: 'comp',
  ticker: 'ticker',
};
/** the four live photos: rect, render-target width, and which element prints them */
const PHOTOS = ['photo', 'chain', 'lab', 'comp'] as const;
export type PhotoName = (typeof PHOTOS)[number];

const INK = '#000000';

// ---------------------------------------------------------------- the print (static ink, drawn once)
function drawPrint(c: CanvasRenderingContext2D, W: number, H: number) {
  const P = BR1.paper;
  const R = (k: string) => {
    const r = PAGE.rects[k];
    return { x: r[0] * W, y: r[1] * H, w: (r[2] - r[0]) * W, h: (r[3] - r[1]) * H };
  };
  c.clearRect(0, 0, W, H);
  c.fillStyle = INK;
  c.strokeStyle = INK;
  const rule = (y: number, x0 = 0.04, x1 = 0.96, w = 0.0016) => c.fillRect(x0 * W, y * H, (x1 - x0) * W, w * H);
  // ears
  const ear = (k: string, lines: string[], align: 'left' | 'right') => {
    const b = R(k);
    c.lineWidth = H * 0.0012;
    c.strokeRect(b.x, b.y, b.w, b.h);
    const lh = b.h / lines.length;
    lines.forEach((l, i) =>
      drawFitted(c, fitText(c, l, { x: b.x + b.w * 0.06, y: b.y + i * lh, w: b.w * 0.88, h: lh }, { minSize: 8, id: 'quiz/br1/paper-ear', family: i === 0 ? 'Inter Tight' : 'Fraunces', weight: i === 0 ? 800 : 500, italic: i > 0, maxSize: 90, align, upper: i === 0, padding: 2 })),
    );
  };
  ear('earL', P.earL, 'left');
  ear('earR', P.earR, 'right');
  // the masthead (a heavy old-style serif, the paper's name)
  const m = R('masthead');
  drawFitted(c, fitText(c, P.masthead, m, { minSize: 8, id: 'quiz/br1/paper-masthead', family: 'Fraunces', weight: 900, maxSize: 520, padding: 4 }));
  rule(0.099, 0.04, 0.96, 0.0026);
  rule(0.1018, 0.04, 0.96, 0.0008);
  // the folio line
  drawFitted(c, fitText(c, P.folio, R('folio'), { minSize: 8, id: 'quiz/br1/paper-folio', family: 'Inter Tight', weight: 700, maxSize: 90, align: 'left', upper: true, tracking: 0.06, padding: 2 }));
  rule(0.131, 0.04, 0.96, 0.0012);
  // the year, in a ruled box at the end of the folio line (prints on "eight")
  const yb = R('year');
  c.lineWidth = H * 0.0014;
  c.strokeRect(yb.x, yb.y, yb.w, yb.h);
  drawFitted(c, fitText(c, P.year, yb, { minSize: 8, id: 'quiz/br1/paper-year', family: 'Big Shoulders Display', weight: 900, maxSize: 200, padding: Math.round(yb.h * 0.12), tracking: 0.08 }));
  // the headline (slams in on "Never!")
  drawFitted(c, fitText(c, P.head, R('head'), { minSize: 8, id: 'quiz/br1/paper-head', family: 'Big Shoulders Display', weight: 900, maxSize: 900, upper: true, maxLines: 1, padding: 6, tracking: 0.01 }));
  // the photo's keyline and caption
  const ph = R('photo');
  c.lineWidth = H * 0.0008;
  c.strokeRect(ph.x, ph.y, ph.w, ph.h);
  drawFitted(c, fitText(c, P.photoCaption, R('photoCap'), { minSize: 8, id: 'quiz/br1/paper-photocap', family: 'Inter Tight', weight: 700, maxSize: 60, align: 'left', upper: true, padding: 3 }));
  // the explainer box: a ruled box, kicker, the chain photo with a printed callout, body, the question
  const bx = { x: PAGE.rects.boxKicker[0] * W - W * 0.008, y: PAGE.rects.boxKicker[1] * H - H * 0.004, w: (0.96 - PAGE.rects.boxKicker[0]) * W + W * 0.008, h: (PAGE.rects.boxQ[3] - PAGE.rects.boxKicker[1]) * H + H * 0.008 };
  c.lineWidth = H * 0.0016;
  c.strokeRect(bx.x, bx.y, bx.w, bx.h);
  const bk = R('boxKicker');
  c.fillRect(bk.x, bk.y, bk.w, bk.h);
  c.save();
  c.globalCompositeOperation = 'destination-out';
  drawFitted(c, fitText(c, P.box.kicker, bk, { minSize: 8, id: 'quiz/br1/paper-kicker', family: 'Big Shoulders Display', weight: 900, maxSize: 160, upper: true, tracking: 0.04 }));
  c.restore();
  const ch = R('chain');
  // the callout: a printed label on a white tab with a leader line into the photo
  const tab = { x: ch.x + ch.w * 0.5, y: ch.y + ch.h * 0.72, w: ch.w * 0.48, h: ch.h * 0.24 };
  c.save();
  c.globalCompositeOperation = 'destination-out';
  c.fillRect(tab.x, tab.y, tab.w, tab.h);
  c.restore();
  c.lineWidth = H * 0.0007;
  c.strokeRect(tab.x, tab.y, tab.w, tab.h);
  drawFitted(c, fitText(c, P.box.chain, tab, { minSize: 8, id: 'quiz/br1/paper-chainlabel', family: 'Fraunces', weight: 600, italic: true, maxSize: 70, maxLines: 2 }));
  c.beginPath();
  c.moveTo(tab.x, tab.y + tab.h * 0.4);
  c.lineTo(ch.x + ch.w * 0.36, ch.y + ch.h * 0.55);
  c.stroke();
  c.beginPath();
  c.arc(ch.x + ch.w * 0.36, ch.y + ch.h * 0.55, H * 0.0016, 0, Math.PI * 2);
  c.fill();
  drawFitted(c, fitText(c, P.box.body, R('boxBody'), { minSize: 8, id: 'quiz/br1/paper-boxbody', family: 'Fraunces', weight: 500, maxSize: 70, align: 'left', maxLines: 3, padding: 3 }));
  drawFitted(c, fitText(c, P.box.question, R('boxQ'), { minSize: 8, id: 'quiz/br1/paper-question', family: 'Big Shoulders Display', weight: 900, maxSize: 150, upper: true, maxLines: 2, padding: 3 }));
  // the story: byline and two justified columns of body type (cut at the foot, "continued")
  drawFitted(c, fitText(c, P.byline, R('byline'), { minSize: 8, id: 'quiz/br1/paper-byline', family: 'Inter Tight', weight: 800, maxSize: 54, align: 'left', upper: true, tracking: 0.1, padding: 2 }));
  rule(0.647, 0.04, 0.64, 0.0008);
  const story = P.story.join(' ');
  const left = justify(c, story, R('col1'), true);
  justify(c, left, R('col2'), false, P.more);
  // the lab photo's keyline and caption
  const lb = R('lab');
  c.lineWidth = H * 0.0008;
  c.strokeRect(lb.x, lb.y, lb.w, lb.h);
  drawFitted(c, fitText(c, P.labCaption, R('labCap'), { minSize: 8, id: 'quiz/br1/paper-labcap', family: 'Inter Tight', weight: 700, maxSize: 50, align: 'left', upper: true, padding: 2 }));
  // the computer box
  const chd = R('compHead');
  rule(PAGE.rects.compHead[1] - 0.004, 0.665, 0.96, 0.0016);
  drawFitted(c, fitText(c, P.computerHead, chd, { minSize: 8, id: 'quiz/br1/paper-comphead', family: 'Big Shoulders Display', weight: 900, maxSize: 160, upper: true, maxLines: 2, padding: 2 }));
  const cp = R('comp');
  c.strokeRect(cp.x, cp.y, cp.w, cp.h);
  // the index box
  const ins = R('inside');
  c.lineWidth = H * 0.0012;
  c.strokeRect(ins.x, ins.y, ins.w, ins.h);
  const n = P.inside.length;
  P.inside.forEach((l, i) => {
    const b = { x: ins.x + ins.w * 0.05, y: ins.y + (i * ins.h) / n, w: ins.w * 0.9, h: ins.h / n };
    drawFitted(c, fitText(c, l, b, { minSize: 8, id: 'quiz/br1/paper-inside', family: i === 0 ? 'Inter Tight' : 'Fraunces', weight: i === 0 ? 900 : 500, maxSize: 46, align: 'left', upper: i === 0, padding: 2, maxLines: 1 }));
  });
  // the ticker: ruled band, items between ■
  const tk = R('ticker');
  rule(PAGE.rects.ticker[1] - 0.003, 0.04, 0.96, 0.0016);
  rule(PAGE.rects.ticker[3] + 0.002, 0.04, 0.96, 0.0016);
  const items = P.ticker.join('  ■  ');
  drawFitted(c, fitText(c, `■  ${items}  ■`, tk, { minSize: 8, id: 'quiz/br1/paper-ticker', family: 'Big Shoulders Display', weight: 800, maxSize: 120, upper: true, maxLines: 1, padding: 2 }));
}

/** body type set in a justified column at a size proportional to the column; returns the text that didn't fit */
function justify(c: CanvasRenderingContext2D, text: string, b: { x: number; y: number; w: number; h: number }, more: boolean, tail?: string) {
  // about 34 characters a line, like a real broadsheet column
  const size = Math.round(b.w / 17.5);
  const lh = size * 1.18;
  c.font = `400 ${size}px "Fraunces"`;
  const paras = text.split(' ').map((p) => p.split(/ +/).filter(Boolean));
  const lines: { words: string[]; last: boolean; indent: boolean }[] = [];
  for (const words of paras) {
    let cur: string[] = [];
    let first = true;
    for (const w of words) {
      const ind = first ? size * 1.2 : 0;
      const trial = [...cur, w].join(' ');
      if (cur.length && c.measureText(trial).width + ind > b.w) {
        lines.push({ words: cur, last: false, indent: first });
        cur = [w];
        first = false;
      } else cur.push(w);
    }
    if (cur.length) lines.push({ words: cur, last: true, indent: first });
  }
  const maxLines = Math.floor(b.h / lh) - (tail ? 1 : 0);
  const shown = lines.slice(0, maxLines);
  shown.forEach((l, i) => {
    const y = b.y + size + i * lh;
    const ind = l.indent ? size * 1.2 : 0;
    if (l.last || l.words.length === 1) {
      c.fillText(l.words.join(' '), b.x + ind, y);
      return;
    }
    const wsum = l.words.reduce((s, w) => s + c.measureText(w).width, 0);
    const gap = (b.w - ind - wsum) / (l.words.length - 1);
    let x = b.x + ind;
    for (const w of l.words) {
      c.fillText(w, x, y);
      x += c.measureText(w).width + gap;
    }
  });
  if (tail) {
    c.font = `italic 500 ${size}px "Fraunces"`;
    c.fillText(tail, b.x + b.w - c.measureText(tail).width, b.y + size + shown.length * lh);
  }
  void more;
  // what's left (whole paragraphs from the first unshown line)
  const rest = lines.slice(maxLines);
  return rest.map((l) => l.words.join(' ') + (l.last ? ' ' : ' ')).join('').trim();
}

// ---------------------------------------------------------------- live strips (the counting subhead, the computer caption)
function liveStrip(w: number, h: number) {
  const [cv, c] = canvas(Math.round(w), Math.round(h));
  const tex = texture(cv, true);
  return { cv, c, tex };
}

// ---------------------------------------------------------------- the page shader
const PAGE_FRAG_HEAD = /* glsl */ `
  uniform sampler2D uPrint, uIdMap, uSub, uCap, uPh0, uPh1, uPh2, uPh3;
  uniform vec4 uRect[12];
  uniform float uRev[12];
  uniform vec4 uPhR[4];
  uniform float uPhEl[4];
  uniform vec4 uSubR, uCapR;
  uniform vec2 uPageM;
  uniform float uCell, uTime, uHeadSlam;
  uniform vec3 uPaper, uInk;
  float ph1(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float pn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
    return mix(mix(ph1(i), ph1(i+vec2(1,0)), f.x), mix(ph1(i+vec2(0,1)), ph1(i+vec2(1,1)), f.x), f.y); }
  // how printed element i is at page point pg: a roller sweeps across it left to right
  float printed(int i, vec2 pg){
    vec4 r = uRect[i];
    float lx = clamp((pg.x - r.x) / max(r.z - r.x, 1e-4), 0.0, 1.0);
    float rv = uRev[i];
    return smoothstep(lx - 0.02, lx + 0.02, rv * 1.08 - 0.04);
  }
  float lum(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
  // a 45° halftone of photo k (its texture already sampled at the cell centre)
  float halftone(vec2 pg, vec4 r, int k){
    vec2 m = pg * uPageM;
    float ca = 0.70710678, sa = 0.70710678;
    vec2 q = vec2(ca*m.x + sa*m.y, -sa*m.x + ca*m.y) / uCell;
    vec2 cc = floor(q) + 0.5;
    vec2 mc = vec2(ca*cc.x - sa*cc.y, sa*cc.x + ca*cc.y) * uCell;
    vec2 pc = mc / uPageM;
    vec2 uv = vec2((pc.x - r.x) / (r.z - r.x), 1.0 - (pc.y - r.y) / (r.w - r.y));
    uv = clamp(uv, 0.002, 0.998);
    vec3 col = k == 0 ? texture2D(uPh0, uv).rgb : k == 1 ? texture2D(uPh1, uv).rgb : k == 2 ? texture2D(uPh2, uv).rgb : texture2D(uPh3, uv).rgb;
    // the render is linear HDR: to a print tone (gamma, a press curve with a little punch)
    float L = clamp(pow(lum(col) / (1.0 + lum(col)) * 1.9, 1.0/2.2), 0.0, 1.0);
    L = smoothstep(0.04, 0.96, L);
    float cov = 1.0 - L;
    float rad = sqrt(cov) * 0.62;
    float d = length(q - cc);
    float aa = fwidth(q.x) * 0.9 + 0.02;
    float dot = 1.0 - smoothstep(rad - aa, rad + aa, d);
    // too fine for the lens to resolve: print the average tone (no moiré)
    float fine = smoothstep(0.35, 0.7, fwidth(q.x));
    return mix(dot, cov, fine);
  }
`;
const PAGE_FRAG_BODY = /* glsl */ `
  {
    vec2 pg = vec2(vMapUv.x, 1.0 - vMapUv.y);
    vec2 m = pg * uPageM;
    // newsprint: warm grey with long fibres, mottle, yellowed toward the edges
    float fib = pn(m * vec2(900.0, 160.0)) * 0.6 + pn(m * vec2(2600.0, 420.0)) * 0.4;
    float mot = pn(m * 18.0) * 0.5 + pn(m * 60.0) * 0.5;
    vec3 paper = uPaper * (0.93 + 0.05 * fib + 0.04 * mot);
    float edge = min(min(pg.x, 1.0 - pg.x), min(pg.y, 1.0 - pg.y));
    paper *= mix(vec3(0.88, 0.8, 0.66), vec3(1.0), smoothstep(0.0, 0.06, edge));
    int id = int(floor(texture2D(uIdMap, vMapUv).r * 16.0 + 0.5)) - 1;
    float rev = id >= 0 ? printed(id, pg) : 1.0;
    // the static print, roughened like ink squashed into paper
    float a = texture2D(uPrint, vMapUv).a;
    float rough = (pn(m * 5200.0) - 0.5) * 0.45 * (1.0 - smoothstep(0.00008, 0.0004, fwidth(m.x)));
    // (when the page is far from the lens the mipmaps average small type down under the crisp threshold, so body text
    // faded to pale grey, ~1.2:1, 9:16 from 123.5, 16:9 at 137: the farther the page, the softer and lower the threshold, sweep 8)
    float far = smoothstep(0.00012, 0.0006, fwidth(m.x));
    float ink = mix(smoothstep(0.42, 0.58, a + rough * a * (1.0 - a) * 4.0), smoothstep(0.05, 0.4, a), far);
    ink *= rev;
    // the headline slams in: a heavier kiss of ink for a moment
    // the live strips
    if(pg.x > uSubR.x && pg.x < uSubR.z && pg.y > uSubR.y && pg.y < uSubR.w){
      vec2 su = vec2((pg.x - uSubR.x)/(uSubR.z - uSubR.x), 1.0 - (pg.y - uSubR.y)/(uSubR.w - uSubR.y));
      float s = texture2D(uSub, su).a;
      ink = max(ink, smoothstep(0.42, 0.58, s + rough * s * (1.0 - s) * 4.0) * rev);
    }
    if(pg.x > uCapR.x && pg.x < uCapR.z && pg.y > uCapR.y && pg.y < uCapR.w){
      vec2 su = vec2((pg.x - uCapR.x)/(uCapR.z - uCapR.x), 1.0 - (pg.y - uCapR.y)/(uCapR.w - uCapR.y));
      float s = texture2D(uCap, su).a;
      ink = max(ink, smoothstep(0.42, 0.58, s + rough * s * (1.0 - s) * 4.0) * rev);
    }
    // the photos, as halftone
    for(int k = 0; k < 4; k++){
      vec4 r = uPhR[k];
      if(pg.x > r.x && pg.x < r.z && pg.y > r.y && pg.y < r.w){
        float pr = printed(int(uPhEl[k]), pg);
        ink = max(ink, halftone(pg, r, k) * pr);
      }
    }
    // ink density varies a little (uneven inking), and the paper's tooth shows through it
    float dens = 0.86 + 0.1 * pn(m * 40.0) + 0.06 * fib;
    vec3 inkCol = uInk * (1.0 + 0.6 * (1.0 - dens));
    diffuseColor.rgb = mix(paper, inkCol, clamp(ink * dens, 0.0, 1.0));
  }
`;

// ---------------------------------------------------------------- the photo world
export const PHOTO_DESK = {
  pos: new THREE.Vector3(0, 0, -1.7),
  w: 3.9,
  h: 0.78,
  d: 0.78,
  seats: [-1.25, 0, 1.25],
};
export const PHOTO_CHAIN = { hook: new THREE.Vector3(0.05, 4.4, -0.2) };

export class PhotoWorld {
  readonly scene = new THREE.Scene();
  readonly rts: Record<PhotoName, THREE.WebGLRenderTarget>;
  readonly cams: Record<PhotoName, THREE.PerspectiveCamera>;
  readonly experts: Expert[] = [];
  readonly computer: Computer2008;
  readonly lab: LabBench;
  readonly protein: Protein;
  readonly backdrop: THREE.Mesh;
  readonly chainCard: THREE.Mesh;
  readonly key: THREE.SpotLight;
  readonly rim: THREE.SpotLight;
  constructor(cin: Cinema, M: ShowMats) {
    const s = this.scene;
    s.background = new THREE.Color('#5E5A52');
    // a grey seamless backdrop behind the panel (press photos need midtones)
    this.backdrop = new THREE.Mesh(new THREE.PlaneGeometry(14, 7), stdMat(cin, { color: '#6E685E', roughness: 0.95, env: 0.05 }));
    this.backdrop.position.set(0, 3.2, -3.6);
    this.backdrop.receiveShadow = true;
    s.add(this.backdrop);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 10), stdMat(cin, { color: '#3A362F', roughness: 0.6, env: 0.1 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    s.add(floor);
    // the panel desk
    const D = PHOTO_DESK;
    const desk = new THREE.Group();
    desk.position.copy(D.pos);
    const top = new THREE.Mesh(new THREE.BoxGeometry(D.w, 0.05, D.d), M.walnut);
    top.position.y = D.h - 0.025;
    top.castShadow = top.receiveShadow = true;
    desk.add(top);
    const front = new THREE.Mesh(new THREE.BoxGeometry(D.w, D.h - 0.05, 0.04), stdMat(cin, { color: '#4A3020', roughness: 0.4, env: 0.15 }));
    front.position.set(0, (D.h - 0.05) / 2, D.d / 2 - 0.02);
    front.receiveShadow = true;
    desk.add(front);
    // a skirt with the show's starburst cut into it, in brass
    const rail = new THREE.Mesh(new THREE.BoxGeometry(D.w + 0.02, 0.03, 0.03), M.brass);
    rail.position.set(0, D.h - 0.065, D.d / 2 + 0.01);
    desk.add(rail);
    s.add(desk);
    // the three faceless panellists
    const velvet = stdMat(cin, { color: '#070707', roughness: 0.95, env: 0.02 });
    D.seats.forEach((x, i) => {
      const e = new Expert(cin, i as 0 | 1 | 2, velvet);
      e.group.position.set(D.pos.x + x, D.h - 0.12, D.pos.z - 0.38);
      s.add(e.group);
      this.experts.push(e);
      const np = nameplate(cin, M);
      np.position.set(D.pos.x + x, D.h, D.pos.z + D.d / 2 - 0.12);
      s.add(np);
      // a water glass and papers in front of each (period panel detail)
      const papers = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.006, 0.29), stdMat(cin, { color: '#E8E2D2', roughness: 0.9 }));
      papers.position.set(D.pos.x + x - 0.28, D.h + 0.003, D.pos.z + 0.08);
      papers.rotation.y = 0.2 * (i - 1) + 0.1;
      s.add(papers);
    });
    // the 2008 computer at the right end, the lab bench at the left end
    this.computer = new Computer2008(cin, M);
    this.computer.group.position.set(D.pos.x + 1.55, D.h, D.pos.z + 0.05);
    this.computer.group.rotation.y = -0.5;
    s.add(this.computer.group);
    this.lab = new LabBench(cin, M);
    this.lab.group.position.set(D.pos.x - 1.55, D.h, D.pos.z + 0.08);
    this.lab.group.rotation.y = 0.4;
    s.add(this.lab.group);
    // the protein model hanging in front of the panel on a fly line
    this.protein = new Protein(cin);
    s.add(this.protein.group);
    // a pale card behind the chain for its own diagram photo (shown only for that shot)
    this.chainCard = new THREE.Mesh(new THREE.PlaneGeometry(3, 3), stdMat(cin, { color: '#C9C3B4', roughness: 0.95, env: 0.05 }));
    this.chainCard.position.set(0.05, 2.2, -1.1);
    this.chainCard.receiveShadow = false;
    s.add(this.chainCard);
    // light: a hard key from front right, a rim from behind (silhouettes), a little fill
    this.key = new THREE.SpotLight('#FFF4E2', 28, 20, 0.42, 0.35, 1.4);
    this.key.position.set(2.2, 5.5, 4.2);
    this.key.target.position.set(0, 1.0, -1.2);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(1024, 1024);
    this.key.shadow.bias = -0.0005;
    s.add(this.key, this.key.target);
    this.rim = new THREE.SpotLight('#FFFFFF', 18, 12, 0.6, 0.5, 1.4);
    this.rim.position.set(0, 3.6, -3.2);
    this.rim.target.position.set(0, 1.2, -1.6);
    s.add(this.rim, this.rim.target);
    s.add(new THREE.HemisphereLight('#B8B0A0', '#202020', 0.18));
    // a bright pool on the backdrop behind the panel: the panellists read as black silhouettes against it
    const pool = new THREE.SpotLight('#FFFFFF', 40, 14, 0.5, 0.8, 1.2);
    pool.position.set(0, 6.5, -1.0);
    pool.target.position.set(0, 1.6, -3.6);
    s.add(pool, pool.target);
    // the cameras and their film
    const mk = (w: number, r: [number, number, number, number]) => {
      const aspect = ((r[2] - r[0]) * PAGE.w) / ((r[3] - r[1]) * PAGE.h);
      const h = Math.round(w / aspect);
      const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4, colorSpace: THREE.LinearSRGBColorSpace });
      const cam = new THREE.PerspectiveCamera(30, aspect, 0.05, 60);
      return { rt, cam };
    };
    const p0 = mk(900, PAGE.rects.photo);
    const p1 = mk(560, PAGE.rects.chain);
    const p2 = mk(560, PAGE.rects.lab);
    const p3 = mk(560, PAGE.rects.comp);
    this.rts = { photo: p0.rt, chain: p1.rt, lab: p2.rt, comp: p3.rt };
    this.cams = { photo: p0.cam, chain: p1.cam, lab: p2.cam, comp: p3.cam };
    // framings (fixed press-photo set-ups; update() drifts them a touch)
    const C = this.cams;
    C.photo.position.set(0.5, 1.5, 3.1);
    C.photo.lookAt(0, 1.08, -1.45);
    C.photo.fov = 40;
    C.chain.position.set(0.05, 1.95, 1.35);
    C.chain.lookAt(0.05, 1.95, -0.2);
    C.chain.fov = 46;
    const lw = this.lab.group.position;
    C.lab.position.set(lw.x + 0.25, D.h + 0.42, lw.z + 1.05);
    C.lab.lookAt(lw.x - 0.15, D.h + 0.15, lw.z);
    C.lab.fov = 34;
    const cw = this.computer.group.position;
    C.comp.position.set(cw.x - 0.55, D.h + 0.55, cw.z + 0.95);
    C.comp.lookAt(cw.x + 0.05, D.h + 0.3, cw.z);
    C.comp.fov = 34;
    for (const k of PHOTOS) C[k].updateProjectionMatrix();
    s.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && m !== this.backdrop && m !== this.chainCard) m.castShadow = true;
    });
  }
  /** shoot the photo world into its render targets (call from prepare(), once per frame) */
  render(cin: Cinema, which: PhotoName[] = [...PHOTOS]) {
    const r = cin.renderer;
    const prev = r.getRenderTarget();
    const ac = r.autoClear;
    r.autoClear = true;
    for (const k of which) {
      this.chainCard.visible = k === 'chain';
      this.backdrop.visible = k !== 'chain';
      r.setRenderTarget(this.rts[k]);
      r.render(this.scene, this.cams[k]);
    }
    r.setRenderTarget(prev);
    r.autoClear = ac;
  }
}

// ---------------------------------------------------------------- the page
export interface NewsPage {
  mesh: THREE.Mesh;
  photo: PhotoWorld;
  place(pos: THREE.Vector3, yaw: number): void;
  at(x: number, y: number, lift?: number): THREE.Vector3;
  normal(): THREE.Vector3;
  update(t: number, o: { rev: Partial<Record<El, number>>; count?: string; pct?: string }): void;
}

interface PageAssets {
  print: THREE.CanvasTexture;
  idMap: THREE.CanvasTexture;
}

function pageAssets(ctx: SectionCtx): PageAssets {
  const hit = ctx.shared.qzD_page as PageAssets | undefined;
  if (hit) return hit;
  const W = Math.round(PAGE.w * PAGE.px);
  const H = Math.round(PAGE.h * PAGE.px);
  const [pc, px] = canvas(W, H);
  drawPrint(px, W, H);
  const print = texture(pc, true);
  // the element map: each rect painted with its element's id
  const IW = 240;
  const IH = Math.round((IW * PAGE.h) / PAGE.w);
  const [ic, ix] = canvas(IW, IH);
  ix.fillStyle = '#000';
  ix.fillRect(0, 0, IW, IH);
  for (const [k, r] of Object.entries(PAGE.rects)) {
    const el = RECT_EL[k];
    const id = EL.indexOf(el) + 1;
    const v = Math.round((id / 16) * 255);
    ix.fillStyle = `rgb(${v},${v},${v})`;
    ix.fillRect(Math.floor(r[0] * IW) - 1, Math.floor(r[1] * IH) - 1, Math.ceil((r[2] - r[0]) * IW) + 2, Math.ceil((r[3] - r[1]) * IH) + 2);
  }
  const idMap = new THREE.CanvasTexture(ic);
  idMap.colorSpace = THREE.NoColorSpace;
  idMap.minFilter = idMap.magFilter = THREE.NearestFilter;
  idMap.generateMipmaps = false;
  const a = { print, idMap };
  ctx.shared.qzD_page = a;
  return a;
}

/** each element's bounding rect (union of its rects), page coords */
function elRects() {
  const out: [number, number, number, number][] = EL.map(() => [1, 1, 0, 0]);
  for (const [k, r] of Object.entries(PAGE.rects)) {
    const i = EL.indexOf(RECT_EL[k]);
    const o = out[i];
    o[0] = Math.min(o[0], r[0]);
    o[1] = Math.min(o[1], r[1]);
    o[2] = Math.max(o[2], r[2]);
    o[3] = Math.max(o[3], r[3]);
  }
  return out;
}

export async function newsPage(ctx: SectionCtx): Promise<NewsPage> {
  const cin = ctx.cin;
  await kitReady();
  const M = showMats(cin);
  const A = pageAssets(ctx);
  const photo = new PhotoWorld(cin, M);
  const subR = PAGE.rects.sub;
  const capR = PAGE.rects.compCap;
  const sub = liveStrip((subR[2] - subR[0]) * PAGE.w * PAGE.px * 0.5, (subR[3] - subR[1]) * PAGE.h * PAGE.px * 0.5);
  const cap = liveStrip((capR[2] - capR[0]) * PAGE.w * PAGE.px * 0.6, (capR[3] - capR[1]) * PAGE.h * PAGE.px * 0.6);
  let lastSub = '';
  let lastCap = '';
  const paintSub = (n: string) => {
    if (n === lastSub) return;
    lastSub = n;
    const { c, cv } = sub;
    c.clearRect(0, 0, cv.width, cv.height);
    c.fillStyle = INK;
    drawFitted(c, fitText(c, BR1.paper.sub(n), { x: 0, y: 0, w: cv.width, h: cv.height }, { minSize: 8, id: 'quiz/br1/paper-sub', family: 'Fraunces', weight: 600, italic: true, maxSize: 200, padding: 3 }));
    sub.tex.needsUpdate = true;
  };
  const paintCap = (p: string) => {
    if (p === lastCap) return;
    lastCap = p;
    const { c, cv } = cap;
    c.clearRect(0, 0, cv.width, cv.height);
    c.fillStyle = INK;
    drawFitted(c, fitText(c, BR1.paper.computerCaption(p), { x: 0, y: 0, w: cv.width, h: cv.height }, { minSize: 8, id: 'quiz/br1/paper-compcap', family: 'Inter Tight', weight: 700, maxSize: 70, align: 'left', upper: true, maxLines: 2, padding: 3 }));
    cap.tex.needsUpdate = true;
  };
  paintSub(BR1.paper.subFinal);
  paintCap(BR1.paper.computerPct);
  const ER = elRects();
  const rev = new Array(12).fill(1);
  const extra = {
    uPrint: { value: A.print as THREE.Texture },
    uIdMap: { value: A.idMap as THREE.Texture },
    uSub: { value: sub.tex as THREE.Texture },
    uCap: { value: cap.tex as THREE.Texture },
    uPh0: { value: photo.rts.photo.texture as THREE.Texture },
    uPh1: { value: photo.rts.chain.texture as THREE.Texture },
    uPh2: { value: photo.rts.lab.texture as THREE.Texture },
    uPh3: { value: photo.rts.comp.texture as THREE.Texture },
    uRect: { value: [...ER, ...new Array(12 - ER.length).fill([0, 0, 0, 0])].map((r) => new THREE.Vector4(...r)) },
    uRev: { value: rev },
    uPhR: { value: PHOTOS.map((k) => new THREE.Vector4(...PAGE.rects[k])) },
    uPhEl: { value: PHOTOS.map((k) => EL.indexOf(RECT_EL[k])) },
    uSubR: { value: new THREE.Vector4(...subR) },
    uCapR: { value: new THREE.Vector4(...capR) },
    uPageM: { value: new THREE.Vector2(PAGE.w, PAGE.h) },
    uCell: { value: PAGE.cell },
    uTime: { value: 0 },
    uHeadSlam: { value: 0 },
    uPaper: { value: new THREE.Color(QZ.newsprint) },
    uInk: { value: new THREE.Color('#17130F') },
  };
  const mat = stdMat(cin, { map: A.print, roughness: 0.88, env: 0.06, side: THREE.DoubleSide });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, extra);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${PAGE_FRAG_HEAD}`)
      .replace('#include <map_fragment>', PAGE_FRAG_BODY);
  };
  mat.customProgramCacheKey = () => 'qzD-newspage';
  // the sheet: a broadsheet folded once across the middle, its corners lifting a little
  const geo = new THREE.PlaneGeometry(PAGE.w, PAGE.h, 90, 118);
  const p = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const u = x / PAGE.w + 0.5;
    const v = 0.5 - y / PAGE.h;
    const fold = 0.0035 * Math.exp(-Math.pow((v - 0.5) / 0.012, 2)) - 0.0012 * Math.abs(v - 0.5);
    const corner = (cu: number, cv: number, amt: number) => amt * Math.pow(clamp01(1 - Math.hypot(u - cu, (v - cv) * 0.8) / 0.22), 2.2);
    const lift = corner(1, 1, 0.012) + corner(0, 0, 0.006) + corner(1, 0, 0.004) + 0.0015 * Math.sin(u * 7.1 + 1.3) * Math.sin(v * 5.3);
    p.setZ(i, fold + lift + 0.002);
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  // lie flat: local +z (the face) → world up; the page's top edge → world −z
  const holder = new THREE.Group();
  mesh.rotation.x = -Math.PI / 2;
  holder.add(mesh);
  const api: NewsPage = {
    mesh: holder as unknown as THREE.Mesh,
    photo,
    place(pos, yaw) {
      holder.position.copy(pos);
      holder.rotation.y = yaw;
      holder.updateMatrixWorld(true);
    },
    at(x, y, lift = 0) {
      const v = new THREE.Vector3((x - 0.5) * PAGE.w, (0.5 - y) * PAGE.h, 0.004 + lift);
      return mesh.localToWorld(v);
    },
    normal() {
      return new THREE.Vector3(0, 0, 1).transformDirection(mesh.matrixWorld);
    },
    update(t, o) {
      EL.forEach((k, i) => (rev[i] = clamp01(o.rev[k] ?? 0)));
      extra.uTime.value = t;
      if (o.count !== undefined) paintSub(o.count);
      if (o.pct !== undefined) paintCap(o.pct);
    },
  };
  void hash;
  return api;
}
