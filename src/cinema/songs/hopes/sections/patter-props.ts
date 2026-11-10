import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { clamp01, hash } from '../../../kit/anim.ts';
import { canvas, texture, laidPaper, inkText, font, ruleBorder, hatch, deckleMask, noiseAt, blurAlpha, measure, hash2, paperTone } from '../../../heroes/hc-art.ts';
import { officeMat } from '../../../heroes/hc-office.ts';
import { FLEX_RISE } from '../../../heroes/hc-letter.ts';
import { HC } from '../palette.ts';
import { PATTER } from '../copy.ts';

/**
 * The patter's two hopes that aren't proposition cards (builder D):
 *
 *   Valentine  "Won't it choose to love because it's nice?": a Victorian lace valentine
 *              (die-cut paper lace, an embossed red heart, gilt edge), addressed to the
 *              machine "with all our love". It flutters down like a leaf.
 *   Deed       "Won't it honor law and property?": a parchment deed (DEED OF PROPERTY ·
 *              YOUR NEIGHBOURHOOD, an engraved plan of the street) that arrives rolled and
 *              unrolls on the blotter, tied with a red ribbon under a red wax seal (LAW).
 *
 * Both lie flat like hc-letter's objects: group local +y is the face normal, +z toward
 * the reader. set() poses them; faceAnchor carries stamp prints (x right, y up the
 * sheet, z out of the face), exactly like PropositionCard.faceAnchor.
 */

export const VAL = { w: 0.15, h: 0.19 };
/** the valentine's layout (fractions of its height): the heart's centre and size (× width), the words
 *  under it, and the plain panel [top, bottom] where the second SMART ≠ GOOD lands */
export const VAL_LAYOUT = { heartY: 0.345, heartS: 0.22, lineY: 0.565, panel: [0.655, 0.855] as [number, number], toW: 0.29 };
export const DEED = { w: 0.24, h: 0.165 };

// ---------------------------------------------------------------- shared: a plane that bends and flexes
function flexMat(mat: THREE.MeshStandardMaterial, w: number, h: number, extraVert = '', extraUniforms: Record<string, THREE.IUniform> = {}, extraNormal = '') {
  const u = { uBend: { value: 0 }, uFlex: { value: 0 }, uHW: { value: w / 2 }, uHH: { value: h / 2 }, ...extraUniforms };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\nuniform float uBend, uFlex, uHW, uHH;\n${Object.keys(extraUniforms).map((k) => `uniform float ${k};`).join('\n')}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${extraNormal}`)
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        {
          float u = transformed.x / uHW, v = transformed.y / uHH;
          transformed.z += uBend * (u*u*0.7 + v*v*0.3);
          float r = length(vec2(u, v));
          transformed.z += max(uFlex, 0.0) * ${FLEX_RISE.toFixed(5)} * smoothstep(0.0, 1.4, r); // edges up, never below rest (hc-letter FLEX_RISE)
          ${extraVert}
        }`,
      );
  };
  return u;
}

// ---------------------------------------------------------------- the valentine
function valentineArt() {
  const W = 1200;
  const H = Math.round((W * VAL.h) / VAL.w);
  const [cv, c] = canvas(W, H);
  const [ac, a] = canvas(W, H); // alpha: the die-cut lace
  // lace: a white card with a scalloped edge, rows of punched holes in the border band
  a.fillStyle = '#000';
  a.fillRect(0, 0, W, H);
  a.fillStyle = '#fff';
  const sc = 26; // scallop radius
  a.beginPath();
  a.rect(sc, sc, W - sc * 2, H - sc * 2);
  a.fill();
  for (let x = sc; x <= W - sc; x += sc * 1.6) {
    for (const y of [sc, H - sc]) {
      a.beginPath();
      a.arc(x, y, sc, 0, Math.PI * 2);
      a.fill();
    }
  }
  for (let y = sc; y <= H - sc; y += sc * 1.6) {
    for (const x of [sc, W - sc]) {
      a.beginPath();
      a.arc(x, y, sc, 0, Math.PI * 2);
      a.fill();
    }
  }
  // the punched lace band: rings of holes, teardrops and little diamonds
  a.fillStyle = '#000';
  const band = (inset: number, r: number, gap: number, shape: number) => {
    const x0 = inset;
    const y0 = inset;
    const x1 = W - inset;
    const y1 = H - inset;
    const per = 2 * (x1 - x0 + y1 - y0);
    for (let s = 0; s < per; s += gap) {
      let x: number;
      let y: number;
      if (s < x1 - x0) [x, y] = [x0 + s, y0];
      else if (s < x1 - x0 + y1 - y0) [x, y] = [x1, y0 + s - (x1 - x0)];
      else if (s < 2 * (x1 - x0) + y1 - y0) [x, y] = [x1 - (s - (x1 - x0) - (y1 - y0)), y1];
      else [x, y] = [x0, y1 - (s - 2 * (x1 - x0) - (y1 - y0))];
      a.beginPath();
      if (shape === 0) a.arc(x, y, r, 0, Math.PI * 2);
      else if (shape === 1) a.ellipse(x, y, r * 0.55, r, Math.atan2(y - H / 2, x - W / 2) + Math.PI / 2, 0, Math.PI * 2);
      else {
        a.moveTo(x, y - r);
        a.lineTo(x + r * 0.7, y);
        a.lineTo(x, y + r);
        a.lineTo(x - r * 0.7, y);
        a.closePath();
      }
      a.fill();
    }
  };
  band(sc + 22, 7, 22, 0);
  band(sc + 50, 12, 34, 1);
  band(sc + 82, 8, 26, 2);
  band(sc + 108, 5, 18, 0);
  // colour: cream-white lace, gilt line inside the band, an embossed red heart, the words
  laidPaper(c, W, H, { seed: 31, base: '#F6F0E4', laid: false, mottle: 0.6 });
  c.strokeStyle = '#C9A45C';
  c.lineWidth = 6;
  c.strokeRect(sc + 132, sc + 132, W - 2 * (sc + 132), H - 2 * (sc + 132));
  // the heart (upper half), its words, and a plain panel below it where a verdict can land
  const hx = W / 2;
  const hy = H * VAL_LAYOUT.heartY;
  const hs = W * VAL_LAYOUT.heartS;
  const heart = () => {
    c.beginPath();
    c.moveTo(hx, hy + hs * 0.95);
    c.bezierCurveTo(hx - hs * 1.25, hy + hs * 0.15, hx - hs * 1.05, hy - hs * 0.95, hx, hy - hs * 0.42);
    c.bezierCurveTo(hx + hs * 1.05, hy - hs * 0.95, hx + hs * 1.25, hy + hs * 0.15, hx, hy + hs * 0.95);
    c.closePath();
  };
  c.save();
  heart();
  const g = c.createRadialGradient(hx - hs * 0.3, hy - hs * 0.3, hs * 0.1, hx, hy, hs * 1.2);
  g.addColorStop(0, '#E4473A');
  g.addColorStop(0.6, '#B3241B');
  g.addColorStop(1, '#6E1610');
  c.fillStyle = g;
  c.fill();
  c.lineWidth = 10;
  c.strokeStyle = '#D8B25A';
  c.stroke();
  c.restore();
  const V = PATTER.valentine;
  // (sweep 8: the words set to fit inside the heart: at 70 px they ran past its shoulders)
  const toPx = Math.min(70, Math.floor((70 * VAL_LAYOUT.toW * W) / measure(c, V.to, font('serifItalic', 600, 70))));
  inkText(c, V.to, hx, hy + hs * 0.08, { font: font('serifItalic', 600, toPx), color: '#FFF5E8', align: 'center', uneven: 0.2, seed: 3 });
  inkText(c, V.line, hx, H * VAL_LAYOUT.lineY, { font: font('serifItalic', 500, 56), color: '#8E1B1B', align: 'center', uneven: 0.2, seed: 4 });
  inkText(c, V.from, hx, H * VAL_LAYOUT.lineY + 64, { font: font('serifItalic', 500, 50), color: '#8E1B1B', align: 'center', uneven: 0.2, seed: 5 });
  // the plain panel: a hairline gilt frame round clean card
  c.strokeStyle = 'rgba(201,164,92,0.8)';
  c.lineWidth = 3;
  const py0 = H * VAL_LAYOUT.panel[0];
  const py1 = H * VAL_LAYOUT.panel[1];
  c.strokeRect(W * 0.17, py0, W * 0.66, py1 - py0);
  // the hope on a ribbon banner at the top, the number at the foot
  const by = H * 0.13;
  c.fillStyle = '#EFE6D2';
  c.strokeStyle = '#8E1B1B';
  c.lineWidth = 5;
  c.beginPath();
  c.moveTo(W * 0.16, by - 42);
  c.lineTo(W * 0.84, by - 42);
  c.lineTo(W * 0.8, by);
  c.lineTo(W * 0.84, by + 42);
  c.lineTo(W * 0.16, by + 42);
  c.lineTo(W * 0.2, by);
  c.closePath();
  c.fill();
  c.stroke();
  // (the caps centred on the band, measured)
  c.font = font('display', 900, 54);
  const hopeCap = c.measureText('H').actualBoundingBoxAscent;
  inkText(c, V.hope, W / 2, by + hopeCap / 2, { font: font('display', 900, 54), color: '#7E1A10', align: 'center', track: 3, maxW: W * 0.58, seed: 6 });
  inkText(c, V.kicker, W / 2, H * 0.9, { font: font('display', 700, 34), color: '#5a4a3a', align: 'center', track: 6, seed: 7 });
  // emboss: the heart and the lace holes give the bump
  const [bc, b] = canvas(W, H);
  b.fillStyle = '#000';
  b.fillRect(0, 0, W, H);
  b.fillStyle = '#fff';
  b.save();
  b.beginPath();
  b.moveTo(hx, hy + hs * 0.95);
  b.bezierCurveTo(hx - hs * 1.25, hy + hs * 0.15, hx - hs * 1.05, hy - hs * 0.95, hx, hy - hs * 0.42);
  b.bezierCurveTo(hx + hs * 1.05, hy - hs * 0.95, hx + hs * 1.25, hy + hs * 0.15, hx, hy + hs * 0.95);
  b.fill();
  b.restore();
  return { map: texture(cv, true), alpha: texture(ac, false), bump: texture(blurAlpha(bc, 14), false) };
}

export class Valentine {
  readonly group = new THREE.Group();
  readonly faceAnchor = new THREE.Group();
  private u: ReturnType<typeof flexMat>;
  constructor(cin: Cinema) {
    const art = valentineArt();
    const mat = officeMat(cin, { map: art.map, color: paperTone(), alphaMap: art.alpha, alphaTest: 0.5, bumpMap: art.bump, bumpScale: 2.2, roughness: 0.7, side: THREE.DoubleSide, env: 0.06 });
    this.u = flexMat(mat, VAL.w, VAL.h);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(VAL.w, VAL.h, 24, 30), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaMap: art.alpha, alphaTest: 0.5 });
    mesh.add(this.faceAnchor);
    this.faceAnchor.position.z = 0.0005;
    this.group.add(mesh);
  }
  set(p: { pos: THREE.Vector3Like; yaw?: number; tiltX?: number; tiltZ?: number; bend?: number; flex?: number; show?: number }) {
    const show = p.show ?? 1;
    this.group.visible = show > 0.001;
    this.group.position.set(p.pos.x, p.pos.y, p.pos.z);
    this.group.rotation.set(p.tiltX ?? 0, p.yaw ?? 0, p.tiltZ ?? 0, 'YXZ');
    this.u.uBend.value = p.bend ?? 0;
    this.u.uFlex.value = p.flex ?? 0;
  }
}

/** how far the falling valentine's face leans toward the camera (rad, at the top of its fall) */
const FLUTTER_FACE = 1.95;
/** how many half-swings the valentine makes on its way down (fewer = slower, calmer) */
const FLUTTER_SWAYS = 2.3;

/** a falling leaf: the valentine's flutter from `from` down to `rest` over [t0, t1] (pure) */
export function flutter(t: number, t0: number, t1: number, from: THREE.Vector3, rest: { pos: THREE.Vector3; yaw: number }) {
  const u = clamp01((t - t0) / (t1 - t0));
  // ease into the landing; a side-to-side pendulum that dies out as it settles
  const fall = 1 - Math.pow(1 - u, 1.6);
  const sway = Math.sin(u * Math.PI * FLUTTER_SWAYS) * (1 - u) ;
  const pos = from.clone().lerp(rest.pos, fall);
  pos.x += sway * 0.06;
  pos.z += Math.cos(u * Math.PI * FLUTTER_SWAYS) * (1 - u) * 0.025;
  pos.y = rest.pos.y + (from.y - rest.pos.y) * (1 - fall) + Math.abs(sway) * 0.01;
  const tiltZ = sway * 0.35;
  // while it falls its face leans toward the camera (+z), so the heart reads; it lies flat as it lands
  const tiltX = FLUTTER_FACE * (1 - fall) + Math.cos(u * Math.PI * FLUTTER_SWAYS) * (1 - u) * 0.3;
  const yaw = rest.yaw + (1 - u) * 0.9 * Math.sin(u * 4.1);
  const landed = u >= 1 ? 1 : 0;
  const bend = (1 - u) * 0.012 * Math.sin(u * Math.PI * 6.4);
  return { pos, yaw, tiltX, tiltZ, bend, landed, show: t >= t0 ? 1 : 0, impact: t >= t1 ? Math.exp(-(t - t1) / 0.08) : 0 };
}

// ---------------------------------------------------------------- the deed
function deedArt() {
  const W = 1800;
  const H = Math.round((W * DEED.h) / DEED.w);
  const [cv, c] = canvas(W, H);
  laidPaper(c, W, H, { seed: 61, base: '#E8D7AE', mottle: 1.6 });
  // aged edges
  const g = c.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, W * 0.62);
  g.addColorStop(0, 'rgba(120,80,30,0)');
  g.addColorStop(1, 'rgba(120,80,30,0.32)');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  ruleBorder(c, W, H, 46, HC.ink, 1.8);
  const D = PATTER.deed;
  inkText(c, D.kicker, W / 2, 140, { font: font('display', 700, 40), color: HC.ink, align: 'center', track: 8, seed: 62 });
  inkText(c, D.title, W / 2, 270, { font: font('display', 900, 128), color: HC.ink, align: 'center', track: 10, seed: 63 });
  c.fillStyle = HC.ink;
  c.fillRect(W * 0.2, 300, W * 0.6, 5);
  inkText(c, D.what, W / 2, 380, { font: font('serif', 600, 72), color: '#4a1a10', align: 'center', track: 6, seed: 64 });
  D.body.forEach((l, i) => inkText(c, l, W / 2, 470 + i * 52, { font: font('serifItalic', 400, 40), color: '#2a2018', align: 'center', seed: 65 + i, uneven: 0.6 }));
  // the engraved plan: a street of little houses with gardens and trees
  const px0 = W * 0.26;
  const px1 = W * 0.9;
  const py0 = 650;
  const py1 = H - 110;
  c.save();
  c.strokeStyle = HC.ink;
  c.lineWidth = 3;
  c.strokeRect(px0, py0, px1 - px0, py1 - py0);
  // the street
  const sy = (py0 + py1) / 2 + 30;
  c.beginPath();
  c.rect(px0, sy - 26, px1 - px0, 52);
  hatch(c, [px0, sy - 26, px1, sy + 26], 0, 7, 0.2);
  inkText(c, D.street, (px0 + px1) / 2, sy + 12, { font: font('display', 700, 30), color: HC.ink, align: 'center', track: 10, seed: 70 });
  // houses either side
  const houses = 8;
  for (let i = 0; i < houses; i++) {
    for (const side of [-1, 1]) {
      const hw = (px1 - px0) / houses * 0.62;
      const hx = px0 + ((i + 0.5) * (px1 - px0)) / houses - hw / 2;
      const base = side < 0 ? sy - 40 : sy + 40 + hw * 0.9;
      const hh = hw * 0.62;
      c.beginPath();
      c.rect(hx, base - hh, hw, hh);
      hatch(c, [hx, base - hh, hx + hw, base], side < 0 ? -0.7 : 0.7, 5, 0.42);
      c.strokeRect(hx, base - hh, hw, hh);
      c.beginPath();
      c.moveTo(hx - 6, base - hh);
      c.lineTo(hx + hw / 2, base - hh - hw * 0.4);
      c.lineTo(hx + hw + 6, base - hh);
      c.closePath();
      hatch(c, [hx - 6, base - hh - hw * 0.4, hx + hw + 6, base - hh], 1.2, 4, 0.7);
      c.beginPath();
      c.moveTo(hx - 6, base - hh);
      c.lineTo(hx + hw / 2, base - hh - hw * 0.4);
      c.lineTo(hx + hw + 6, base - hh);
      c.stroke();
      // a tree beside every other house
      if ((i + (side > 0 ? 1 : 0)) % 2 === 0) {
        const tx = hx + hw + ((px1 - px0) / houses) * 0.2;
        c.beginPath();
        c.arc(tx, base - hh * 0.9, hw * 0.18, 0, Math.PI * 2);
        hatch(c, [tx - hw * 0.2, base - hh * 1.1, tx + hw * 0.2, base - hh * 0.7], 0.3, 4, 0.6);
      }
    }
  }
  c.restore();
  // ageing stains
  for (let i = 0; i < 9; i++) {
    const x = hash(i * 3.3) * W;
    const y = hash(i * 7.7) * H;
    const r = 40 + 120 * hash(i * 5.1);
    const sg = c.createRadialGradient(x, y, r * 0.2, x, y, r);
    sg.addColorStop(0, 'rgba(110,70,20,0.10)');
    sg.addColorStop(1, 'rgba(110,70,20,0)');
    c.fillStyle = sg;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  void noiseAt;
  const alpha = deckleMask(W, H, 18, 61);
  return { map: texture(cv, true), alpha: texture(alpha, false) };
}

function sealTexture() {
  const S = 512;
  const [cv, c] = canvas(S, S);
  c.fillStyle = '#000';
  c.fillRect(0, 0, S, S);
  // the embossed die: a ring, a laurel of dots, LAW
  c.strokeStyle = '#fff';
  c.lineWidth = 18;
  c.beginPath();
  c.arc(S / 2, S / 2, S * 0.36, 0, Math.PI * 2);
  c.stroke();
  c.fillStyle = '#fff';
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    c.beginPath();
    c.arc(S / 2 + Math.cos(a) * S * 0.29, S / 2 + Math.sin(a) * S * 0.29, 9, 0, Math.PI * 2);
    c.fill();
  }
  c.font = font('serif', 700, 120);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(PATTER.deed.seal, S / 2, S / 2 + 6);
  return texture(blurAlpha(cv, 6), false);
}

export class Deed {
  readonly group = new THREE.Group();
  readonly faceAnchor = new THREE.Group();
  private mesh: THREE.Mesh;
  private u: ReturnType<typeof flexMat>;
  private seal = new THREE.Group();
  private sealX: number;
  constructor(cin: Cinema) {
    const art = deedArt();
    const mat = officeMat(cin, { map: art.map, color: paperTone(), alphaMap: art.alpha, alphaTest: 0.5, roughness: 0.78, side: THREE.DoubleSide, env: 0.06 });
    // the unroll: the sheet is wound round a shrinking spiral to the right of the roll front
    this.u = flexMat(
      mat,
      DEED.w,
      DEED.h,
      `{
        float xf = -uHW + uUnroll * 2.0 * uHW;
        if (transformed.x > xf) {
          float s = transformed.x - xf;
          float R = 0.011;
          float ang = s / R;
          float r = R * max(0.35, 1.0 - ang * 0.012);
          transformed.x = xf + r * sin(ang);
          transformed.z += r * (1.0 - cos(ang));
        }
      }`,
      { uUnroll: { value: 1 } },
      // the rolled part's normals turn with the paper, so the roll is lit like a roll (not a black rod)
      `{
        float xf = -uHW + uUnroll * 2.0 * uHW;
        if (position.x > xf) {
          float ang = (position.x - xf) / 0.011;
          objectNormal = vec3(-sin(ang), 0.0, cos(ang));
        }
      }`,
    );
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(DEED.w, DEED.h, 160, 8), mat);
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaMap: art.alpha, alphaTest: 0.5 });
    this.mesh.add(this.faceAnchor);
    this.faceAnchor.position.z = 0.0005;
    this.group.add(this.mesh);
    // the ribbon (two silk tails) and the wax seal, bottom left of the sheet
    this.sealX = -DEED.w * 0.36;
    const sy = -DEED.h * 0.3;
    const silk = officeMat(cin, { color: new THREE.Color('#8E1B1B'), roughness: 0.35, env: 0.2, side: THREE.DoubleSide });
    for (const [ang, len] of [
      [-0.5, 0.06],
      [-1.2, 0.055],
    ] as const) {
      const tail = new THREE.Mesh(new THREE.PlaneGeometry(0.011, len), silk);
      tail.position.set(Math.sin(ang) * len * 0.5, -Math.cos(ang) * len * 0.5, 0.0006);
      tail.rotation.z = ang;
      tail.castShadow = true;
      this.seal.add(tail);
    }
    const bump = sealTexture();
    const wax = officeMat(cin, { color: new THREE.Color('#9E1C14'), roughness: 0.32, bumpMap: bump, bumpScale: 3, env: 0.25 });
    const shape = new THREE.Shape();
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      const r = 0.017 * (1 + 0.06 * Math.sin(a * 7 + 1) + 0.04 * Math.sin(a * 13));
      if (i === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.0025, bevelEnabled: true, bevelThickness: 0.0012, bevelSize: 0.0016, bevelSegments: 3 });
    // planar UVs over the face for the emboss
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / 0.04 + 0.5, pos.getY(i) / 0.04 + 0.5);
    const disc = new THREE.Mesh(geo, wax);
    disc.position.z = 0.0008;
    disc.castShadow = true;
    this.seal.add(disc);
    this.seal.position.set(this.sealX, sy, 0);
    this.mesh.add(this.seal);
  }
  set(p: { pos: THREE.Vector3Like; yaw?: number; tiltX?: number; tiltZ?: number; unroll?: number; flex?: number; bend?: number; show?: number; scale?: number }) {
    const show = p.show ?? 1;
    this.group.visible = show > 0.001;
    this.group.position.set(p.pos.x, p.pos.y, p.pos.z);
    this.group.rotation.set(p.tiltX ?? 0, p.yaw ?? 0, p.tiltZ ?? 0, 'YXZ');
    this.group.scale.setScalar(p.scale ?? 1);
    const un = clamp01(p.unroll ?? 1);
    (this.u as unknown as { uUnroll: { value: number } }).uUnroll.value = un;
    this.u.uFlex.value = p.flex ?? 0;
    this.u.uBend.value = p.bend ?? 0;
    // the seal shows once the paper under it has unrolled
    const front = -DEED.w / 2 + un * DEED.w;
    this.seal.visible = front > this.sealX + 0.024;
  }
}

// ---------------------------------------------------------------- the solid verdict: SMART ≠ GOOD
/**
 * The verdict's impression: heavy woodtype words in vermilion with the ≠ drawn as a heavy glyph (two
 * thick bars and a slash, not a font character) inside a double-ruled border, made to land on a CLEAN
 * patch of paper (card No. 101's empty print band, the valentine's plain panel) so it reads at a
 * glance. style 'solid' knocks the words out of a filled field instead (only for plain paper). Same
 * frame and controls as hc-stamp's InkPrint: the mesh faces local +z (put it on a faceAnchor);
 * set({ amount, spread }) from inkMotion(t, tSlam).
 */
export class SolidPrint {
  readonly mesh: THREE.Mesh;
  private u: { uAmt: { value: number }; uSpread: { value: number } };
  constructor(cin: Cinema, words: { left: string; right: string }, o: { w: number; h: number; seed?: number; style?: 'solid' | 'letters' }) {
    const seed = o.seed ?? 5;
    const solid = (o.style ?? 'letters') === 'solid';
    const tw = 1400;
    const th = Math.round((tw * o.h) / o.w);
    const [cv, c] = canvas(tw, th);
    // the border ring, then the solid field inside it
    const m = th * 0.05;
    c.strokeStyle = '#fff';
    c.lineWidth = th * 0.045;
    c.beginPath();
    c.roundRect(m, m, tw - 2 * m, th - 2 * m, th * 0.08);
    c.stroke();
    const fm = m + th * 0.09;
    c.fillStyle = '#fff';
    if (solid) {
      c.beginPath();
      c.roundRect(fm, fm, tw - 2 * fm, th - 2 * fm, th * 0.05);
      c.fill();
      // the words and the ≠, knocked out of the field
      c.globalCompositeOperation = 'destination-out';
    } else {
      // a fine inner rule
      c.lineWidth = th * 0.016;
      c.beginPath();
      c.roundRect(fm - th * 0.03, fm - th * 0.03, tw - 2 * fm + th * 0.06, th - 2 * fm + th * 0.06, th * 0.06);
      c.stroke();
    }
    const availW = tw - 2 * fm - th * 0.1;
    let size = th * 0.78;
    const neW = (sz: number) => sz * 0.5;
    const gap = (sz: number) => sz * 0.13;
    const width = (sz: number) => measure(c, words.left, font('display', 900, sz), sz * 0.03) + measure(c, words.right, font('display', 900, sz), sz * 0.03) + neW(sz) + gap(sz) * 2;
    while (width(size) > availW && size > 10) size *= 0.96;
    c.font = font('display', 900, size);
    (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${size * 0.03}px`;
    c.textBaseline = 'alphabetic';
    c.textAlign = 'left';
    const base = th / 2 + size * 0.36;
    let x = (tw - width(size)) / 2;
    c.fillText(words.left, x, base);
    x += measure(c, words.left, font('display', 900, size), size * 0.03) + gap(size);
    // the ≠: two heavy bars and a slash through them
    const bw = neW(size);
    const bt = size * 0.12;
    const cy = th / 2;
    c.fillRect(x, cy - bt * 1.4, bw, bt);
    c.fillRect(x, cy + bt * 0.4, bw, bt);
    c.save();
    c.translate(x + bw / 2, cy);
    c.rotate(-0.45);
    c.fillRect(-bt * 0.45, -size * 0.32, bt * 0.9, size * 0.64);
    c.restore();
    x += bw + gap(size);
    c.fillText(words.right, x, base);
    c.globalCompositeOperation = 'source-over';
    // rubber texture: uneven pressure (one end lighter), voids, speckle
    const img = c.getImageData(0, 0, tw, th);
    const d = img.data;
    for (let y = 0; y < th; y++)
      for (let xx = 0; xx < tw; xx++) {
        const i = (y * tw + xx) * 4;
        if (d[i + 3] === 0) continue;
        const press = 0.9 + 0.1 * (xx / tw) + (noiseAt(xx, y, 70, seed) - 0.5) * 0.18;
        let k = press * (0.92 + 0.12 * noiseAt(xx, y, 3, seed + 3));
        if (noiseAt(xx, y, 22, seed + 7) > 0.84) k *= 0.55;
        if (hash2(xx, y, seed) > 0.988) k *= 0.25;
        const v = Math.round(255 * Math.min(1, Math.max(0, k)) * (d[i + 3] / 255));
        d[i] = d[i + 1] = d[i + 2] = v;
        d[i + 3] = 255;
      }
    c.putImageData(img, 0, 0);
    const crisp = texture(cv, false);
    const soft = texture(blurAlpha(cv, 6), false);
    const mat = officeMat(cin, { color: new THREE.Color(HC.stamp), roughness: 0.55, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, env: 0.06 });
    const u = { uAmt: { value: 0 }, uSpread: { value: 0 }, uCrisp: { value: crisp }, uSoft: { value: soft }, uDeep: { value: new THREE.Color(HC.stampDeep) } };
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vInkUv;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvInkUv = uv;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vInkUv; uniform float uAmt, uSpread; uniform sampler2D uCrisp, uSoft; uniform vec3 uDeep;')
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          {
            float cr = texture2D(uCrisp, vInkUv).r;
            float so = texture2D(uSoft, vInkUv).r;
            float a = max(cr, smoothstep(0.05, 0.6, so) * uSpread * 0.3) * uAmt;
            diffuseColor.rgb = mix(diffuseColor.rgb, uDeep, 0.2 + 0.35 * uSpread);
            diffuseColor.a *= clamp(a, 0.0, 1.0) * 0.97;
          }`,
        );
    };
    mat.customProgramCacheKey = () => 'hc-solid-print';
    this.u = u;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(o.w, o.h), mat);
    this.mesh.receiveShadow = true;
    this.mesh.renderOrder = 2;
  }
  set(p: { amount?: number; spread?: number; show?: number }) {
    const show = p.show ?? 1;
    this.mesh.visible = show > 0.001 && (p.amount ?? 0) > 0.001;
    this.u.uAmt.value = clamp01(p.amount ?? 0) * show;
    this.u.uSpread.value = clamp01(p.spread ?? 0);
  }
}
