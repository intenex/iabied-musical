import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { hash, clamp01 } from '../../../kit/anim.ts';
import { canvas, texture, laidPaper, inkText, font, measure, hatch, noiseAt, paperTone } from '../../../heroes/hc-art.ts';
import { fitText } from '../../../kit/fit.ts';
import type { Theatre } from '../../../heroes/hc-theatre.ts';
import { HC } from '../palette.ts';
import { V2 } from '../copy.ts';

/**
 * THE MAP OF TWO NATIONS (v2 D, builder B): the theatre's painted backdrop, a
 * hand-tinted engraved map. LOWTECHNIA (us) on the left: warm farmland,
 * cottages, a windmill, sheaves. HIGHTECHISTAN (the machine) on the right,
 * washed in the machine's blue, chimneys and gears. On "take your country"
 * Hightechistan's ink floods across the border and swallows the farmland: a
 * wet dark front bleeding through the paper, pure function of `flood` (0..1).
 *
 *   const map = new FloodMap(cin, theatre, slot)   // paints the slot and lays the flood over it
 *   map.update(flood)                              // per sub-frame
 */

const MW = 2048;
const MH = 1400;
/** the two nations' names, each on a map cartouche sized from its text and set inside its own territory (`namePlates`;
 *  sweep 8, the user's note: LOWTECHNIA ran across the coast, HIGHTECHISTAN across the coast and the border). `y` the
 *  plates' centre (canvas fraction), `margin` px kept clear between a plate and the coast or the border, `pad` [x, y] px
 *  from the plate's edge to its ink, `size` the name's largest size and `minSize` its smallest (px; both names take the
 *  size the longer one fits at), `track` letter spacing (fraction of the size), `sub` the second line's size (fraction),
 *  `gap` px between the lines, `notch` px cut from each corner, `rule` px the printed rule sits in from the edge,
 *  `clear` px a cottage, tree, chimney or gear keeps from a plate */
/** the windmill's place (canvas fractions) and size (px): below Lowtechnia's plate */
const WINDMILL = { x: 0.31, y: 0.74, size: 120 };
const LABEL = { y: 0.48, margin: 40, pad: [50, 34] as [number, number], size: 92, minSize: 40, track: 0.05, sub: 0.62, gap: 18, notch: 16, rule: 13, clear: 40 };
/** the plates' paper and ink, per nation */
const PLATE_TONE = {
  low: { paper: '#F4EACF', ink: '#3a2a10', rule: '#7a5a22' },
  high: { paper: '#E8E8E6', ink: '#0f2458', rule: '#2f4a8a' },
};
/** the border's x (px) as a function of y (a meandering river) */
const borderX = (y: number) => MW * 0.56 + Math.sin(y * 0.006) * 60 + Math.sin(y * 0.017 + 1.3) * 26;
/** the coast: the land is an island; inside(x, y) > 0 on land */
const coast = (x: number, y: number) => {
  const nx = (x - MW * 0.5) / (MW * 0.44), ny = (y - MH * 0.56) / (MH * 0.36);
  const wob = 0.08 * (noiseAt(x, y, 120, 3) - 0.5) + 0.05 * (noiseAt(x, y, 40, 5) - 0.5);
  return 1 - (Math.pow(Math.abs(nx), 2.4) + Math.pow(Math.abs(ny), 2.2)) + wob;
};

function landPath(step = 8) {
  // trace the coast as a polygon by marching angles from the centre
  const p = new Path2D();
  const cx = MW * 0.5, cy = MH * 0.56;
  for (let i = 0; i <= 360; i++) {
    const a = (i / 360) * Math.PI * 2;
    let r = 10;
    while (r < MW && coast(cx + Math.cos(a) * r, cy + Math.sin(a) * r) > 0) r += step;
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
    if (i === 0) p.moveTo(x, y);
    else p.lineTo(x, y);
  }
  p.closePath();
  return p;
}

function cottage(c: CanvasRenderingContext2D, x: number, y: number, s: number) {
  c.save();
  c.fillStyle = '#efe0bf';
  c.strokeStyle = HC.ink;
  c.lineWidth = s * 0.08;
  c.beginPath();
  c.rect(x - s * 0.5, y - s * 0.5, s, s * 0.5);
  c.fill();
  c.stroke();
  c.beginPath();
  c.moveTo(x - s * 0.62, y - s * 0.5);
  c.lineTo(x, y - s);
  c.lineTo(x + s * 0.62, y - s * 0.5);
  c.closePath();
  c.fillStyle = '#9c4a2a';
  c.fill();
  c.stroke();
  c.restore();
}

function sheaf(c: CanvasRenderingContext2D, x: number, y: number, s: number) {
  c.save();
  c.strokeStyle = '#6a4a12';
  c.lineWidth = s * 0.07;
  for (let i = -3; i <= 3; i++) {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + i * s * 0.12, y - s);
    c.stroke();
  }
  c.strokeStyle = HC.ink;
  c.beginPath();
  c.moveTo(x - s * 0.2, y - s * 0.45);
  c.lineTo(x + s * 0.2, y - s * 0.45);
  c.stroke();
  c.restore();
}

function windmill(c: CanvasRenderingContext2D, x: number, y: number, s: number) {
  c.save();
  c.strokeStyle = HC.ink;
  c.fillStyle = '#e8d6b0';
  c.lineWidth = s * 0.06;
  c.beginPath();
  c.moveTo(x - s * 0.25, y);
  c.lineTo(x - s * 0.15, y - s);
  c.lineTo(x + s * 0.15, y - s);
  c.lineTo(x + s * 0.25, y);
  c.closePath();
  c.fill();
  c.stroke();
  for (let k = 0; k < 4; k++) {
    const a = k * (Math.PI / 2) + 0.4;
    c.beginPath();
    c.moveTo(x, y - s);
    c.lineTo(x + Math.cos(a) * s * 0.8, y - s + Math.sin(a) * s * 0.8);
    c.stroke();
  }
  c.restore();
}

function chimney(c: CanvasRenderingContext2D, x: number, y: number, s: number, col: string) {
  c.save();
  c.fillStyle = col;
  c.strokeStyle = '#0e1a33';
  c.lineWidth = s * 0.07;
  c.beginPath();
  c.rect(x - s * 0.6, y - s * 0.45, s * 0.9, s * 0.45);
  c.fill();
  c.stroke();
  c.beginPath();
  c.rect(x + s * 0.12, y - s * 1.15, s * 0.2, s * 0.7);
  c.fill();
  c.stroke();
  c.strokeStyle = 'rgba(14,26,51,0.5)';
  c.beginPath();
  for (let i = 0; i < 4; i++) c.arc(x + s * 0.25 + i * s * 0.18, y - s * 1.3 - i * s * 0.16, s * 0.12 + i * 0.03 * s, 0, Math.PI * 2);
  c.stroke();
  c.restore();
}

function gear(c: CanvasRenderingContext2D, x: number, y: number, r: number, col: string) {
  c.save();
  c.translate(x, y);
  c.fillStyle = col;
  c.strokeStyle = '#0e1a33';
  c.lineWidth = r * 0.08;
  c.beginPath();
  const n = 10;
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * Math.PI * 2;
    const rr = i % 2 ? r : r * 0.78;
    c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  c.closePath();
  c.fill();
  c.stroke();
  c.beginPath();
  c.arc(0, 0, r * 0.3, 0, Math.PI * 2);
  c.fillStyle = '#e8eef8';
  c.fill();
  c.stroke();
  c.restore();
}

// ---- the names' plates
interface NamePlate {
  name: string;
  sub: string;
  /** the plate (canvas px) */
  x: number;
  y: number;
  w: number;
  h: number;
  /** the name's and the second line's baselines, sizes */
  base: number;
  subBase: number;
  size: number;
  subSize: number;
  tone: (typeof PLATE_TONE)['low'];
}
/** one nation's land across the band y0..y1: the coast's left and right edges and the border (canvas px) */
function territory(y0: number, y1: number, side: 'low' | 'high') {
  let left = -Infinity;
  let right = Infinity;
  for (let y = y0; y <= y1; y += 8) {
    let a = MW * 0.5;
    while (a > 0 && coast(a, y) > 0) a -= 6;
    let b = MW * 0.5;
    while (b < MW && coast(b, y) > 0) b += 6;
    const border = borderX(y);
    left = Math.max(left, side === 'low' ? a : border);
    right = Math.min(right, side === 'low' ? border : b);
  }
  return { left, right };
}
/** both plates, laid out from their text: each fits its own land, with LABEL.margin clear all round (any language) */
function namePlates(c: CanvasRenderingContext2D): NamePlate[] {
  const m = V2.map;
  const nations = [
    { side: 'low' as const, name: m.low, sub: m.lowSub, tone: PLATE_TONE.low },
    { side: 'high' as const, name: m.high, sub: m.highSub, tone: PLATE_TONE.high },
  ];
  const [pw, ph] = LABEL.pad;
  const yc = MH * LABEL.y;
  // the one size both names fit at, each in the land across the plates' own height (two passes: the height follows the size)
  let size = LABEL.size;
  let land = nations.map(() => ({ left: 0, right: MW }));
  for (let pass = 0; pass < 2; pass++) {
    const band = size * 0.8 + size * LABEL.sub * 1.2 + LABEL.gap + 2 * ph + 2 * LABEL.margin;
    land = nations.map((n) => territory(yc - band / 2, yc + band / 2, n.side));
    let next = LABEL.size;
    nations.forEach((n, i) => {
      const room = land[i].right - land[i].left - 2 * LABEL.margin - 2 * pw;
      const r = fitText(c, n.name, { x: 0, y: 0, w: room, h: LABEL.size * 1.2 }, { id: `hopes/v2-map/${n.side}`, family: 'Big Shoulders Display', weight: 900, maxSize: LABEL.size, minSize: LABEL.minSize, tracking: LABEL.track, padding: 0, noWrap: true });
      next = Math.min(next, r.size);
    });
    size = next;
  }
  const subSize = Math.round(size * LABEL.sub);
  return nations.map((n, i) => {
    const nameF = font('display', 900, size);
    const subF = font('serifItalic', 600, subSize);
    const w = Math.max(measure(c, n.name, nameF, LABEL.track * size), measure(c, n.sub, subF)) + 2 * pw;
    c.save();
    c.font = nameF;
    const cap = c.measureText('H').actualBoundingBoxAscent;
    c.font = subF;
    const sm = c.measureText(n.sub);
    c.restore();
    const h = cap + LABEL.gap + sm.actualBoundingBoxAscent + sm.actualBoundingBoxDescent + 2 * ph;
    const x = (land[i].left + land[i].right) / 2 - w / 2;
    const y = yc - h / 2;
    const base = y + ph + cap;
    return { name: n.name, sub: n.sub, x, y, w, h, base, subBase: base + LABEL.gap + sm.actualBoundingBoxAscent, size, subSize, tone: n.tone };
  });
}
/** is a thing of half-size r at (x, y) clear of every plate (LABEL.clear)? */
const clearOfPlates = (plates: NamePlate[], x: number, y: number, r: number) => plates.every((p) => x + r + LABEL.clear < p.x || x - r - LABEL.clear > p.x + p.w || y + r + LABEL.clear < p.y || y - r - LABEL.clear > p.y + p.h);
/** a printed paper cartouche with its name and second line */
function drawPlate(c: CanvasRenderingContext2D, p: NamePlate, nameTrack: number) {
  const outline = (inset: number) => {
    const n = LABEL.notch;
    const x0 = p.x + inset, y0 = p.y + inset, x1 = p.x + p.w - inset, y1 = p.y + p.h - inset;
    c.beginPath();
    c.moveTo(x0 + n, y0);
    c.lineTo(x1 - n, y0);
    c.quadraticCurveTo(x1 - n, y0 + n, x1, y0 + n);
    c.lineTo(x1, y1 - n);
    c.quadraticCurveTo(x1 - n, y1 - n, x1 - n, y1);
    c.lineTo(x0 + n, y1);
    c.quadraticCurveTo(x0 + n, y1 - n, x0, y1 - n);
    c.lineTo(x0, y0 + n);
    c.quadraticCurveTo(x0 + n, y0 + n, x0 + n, y0);
    c.closePath();
  };
  c.save();
  c.shadowColor = 'rgba(20,14,6,0.45)';
  c.shadowBlur = 16;
  c.shadowOffsetY = 6;
  c.fillStyle = p.tone.paper;
  outline(0);
  c.fill();
  c.restore();
  c.save();
  c.strokeStyle = p.tone.rule;
  c.lineWidth = 3;
  outline(LABEL.rule);
  c.stroke();
  c.restore();
  const cx = p.x + p.w / 2;
  inkText(c, p.name, cx, p.base, { font: font('display', 900, p.size), align: 'center', track: nameTrack * p.size, color: p.tone.ink, seed: 41 });
  c.save();
  c.font = font('serifItalic', 600, p.subSize);
  c.fillStyle = p.tone.ink;
  c.textAlign = 'center';
  c.fillText(p.sub, cx, p.subBase);
  c.restore();
}

const BLUE_INK = '#2f5fd0';
const BLUE_WASH = '#6f93e0';

/** the map as painted (flooded = Lowtechnia already swallowed by the blue ink) */
function paintMap(c: CanvasRenderingContext2D, flooded: boolean) {
  const plates = namePlates(c);
  laidPaper(c, MW, MH, { seed: 31, base: '#EADFC4', mottle: 1.2 });
  // the sea: engraved wave lines
  c.save();
  c.strokeStyle = 'rgba(40,60,80,0.32)';
  c.lineWidth = 2;
  for (let y = 20; y < MH; y += 22) {
    c.beginPath();
    for (let x = 0; x <= MW; x += 24) c.lineTo(x, y + Math.sin(x * 0.02 + y * 0.3) * 4);
    c.stroke();
  }
  c.restore();
  const land = landPath();
  c.save();
  c.fillStyle = '#E9DDBF';
  c.fill(land);
  c.clip(land);
  // Lowtechnia: patchwork fields left of the border
  const bx = (y: number) => borderX(y);
  for (let i = 0; i < 46; i++) {
    const x = 160 + hash(i * 3.3) * (MW * 0.5), y = 300 + hash(i * 7.9) * (MH * 0.62);
    if (x > bx(y) - 40) continue;
    const w = 90 + hash(i * 1.1) * 140, h = 60 + hash(i * 2.7) * 90;
    c.save();
    c.translate(x, y);
    c.rotate((hash(i * 5.5) - 0.5) * 0.6);
    c.fillStyle = ['#b9c27a', '#d6c27c', '#9fb368', '#c9b064'][i % 4];
    c.globalAlpha = 0.75;
    c.fillRect(-w / 2, -h / 2, w, h);
    c.globalAlpha = 1;
    c.beginPath();
    c.rect(-w / 2, -h / 2, w, h);
    hatch(c, [-w / 2, -h / 2, w / 2, h / 2], i % 2 ? 0 : Math.PI / 2, 9, 0.25, '#4a3a14');
    c.restore();
  }
  for (let i = 0; i < 14; i++) {
    const x = 260 + hash(i * 9.1) * (MW * 0.42), y = 360 + hash(i * 4.3) * (MH * 0.55);
    if (x > bx(y) - 80 || !clearOfPlates(plates, x, y - 20, 40)) continue;
    if (i % 3 === 0) cottage(c, x, y, 54);
    else if (i % 3 === 1) sheaf(c, x, y, 50);
    else {
      c.fillStyle = '#4f6a2c';
      c.beginPath();
      c.arc(x, y - 22, 22, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = HC.ink;
      c.lineWidth = 3;
      c.stroke();
    }
  }
  windmill(c, WINDMILL.x * MW, WINDMILL.y * MH, WINDMILL.size);
  // Hightechistan: the machine's blue wash, chimneys and gears
  const right = new Path2D();
  right.moveTo(MW, 0);
  for (let y = 0; y <= MH; y += 20) right.lineTo(bx(y), y);
  right.lineTo(MW, MH);
  right.closePath();
  c.save();
  c.clip(right);
  c.fillStyle = BLUE_WASH;
  c.globalAlpha = 0.55;
  c.fillRect(0, 0, MW, MH);
  c.globalAlpha = 1;
  c.beginPath();
  c.rect(0, 0, MW, MH);
  hatch(c, [0, 0, MW, MH], -0.7, 12, 0.22, '#17306a');
  for (let i = 0; i < 16; i++) {
    const x = MW * 0.6 + hash(i * 6.1) * (MW * 0.32), y = 340 + hash(i * 8.7) * (MH * 0.55);
    if (!clearOfPlates(plates, x, y - 20, 60)) continue;
    if (i % 2) chimney(c, x, y, 70, '#c9d6f2');
    else gear(c, x, y, 38, '#c9d6f2');
  }
  c.restore();
  // Lowtechnia swallowed: the same blue over the farmland, a few chimneys planted on it
  if (flooded) {
    c.save();
    c.fillStyle = BLUE_INK;
    c.globalAlpha = 0.62;
    c.fillRect(0, 0, MW, MH);
    c.globalAlpha = 1;
    c.beginPath();
    c.rect(0, 0, MW, MH);
    hatch(c, [0, 0, MW, MH], -0.7, 12, 0.3, '#0f2458');
    for (let i = 0; i < 10; i++) {
      const x = 260 + hash(i * 13.1) * (MW * 0.36), y = 380 + hash(i * 2.9) * (MH * 0.5);
      if (!clearOfPlates(plates, x, y - 20, 60)) continue;
      if (i % 2) chimney(c, x, y, 64, '#d6e0f6');
      else gear(c, x, y, 34, '#d6e0f6');
    }
    c.restore();
  }
  c.restore();
  // coast and border
  c.save();
  c.strokeStyle = HC.ink;
  c.lineWidth = 6;
  c.stroke(land);
  c.setLineDash([22, 14]);
  c.lineWidth = 7;
  c.strokeStyle = flooded ? 'rgba(22,18,14,0.25)' : '#7a1a10';
  c.beginPath();
  for (let y = MH * 0.18; y <= MH * 0.95; y += 10) if (coast(bx(y), y) > 0) c.lineTo(bx(y), y);
  c.stroke();
  c.restore();
  // the names, on their plates (drawn last, so nothing crosses them). Lowtechnia's is drowned once flooded: only a ghost
  // of it through the ink
  plates.forEach((p, i) => {
    c.save();
    if (flooded && i === 0) c.globalAlpha = 0.28;
    drawPlate(c, p, LABEL.track);
    c.restore();
  });
  // compass rose
  c.save();
  c.translate(MW * 0.9, MH * 0.84);
  c.strokeStyle = HC.ink;
  c.fillStyle = HC.ink;
  c.lineWidth = 3;
  c.beginPath();
  c.arc(0, 0, 70, 0, Math.PI * 2);
  c.stroke();
  for (let k = 0; k < 4; k++) {
    c.rotate(Math.PI / 2);
    c.beginPath();
    c.moveTo(0, -100);
    c.lineTo(14, 0);
    c.lineTo(-14, 0);
    c.closePath();
    k % 2 ? c.stroke() : c.fill();
  }
  c.restore();
  // stage-paint vignette
  const g = c.createRadialGradient(MW / 2, MH * 0.55, MH * 0.3, MW / 2, MH * 0.55, MW * 0.62);
  g.addColorStop(0, 'rgba(30,18,8,0)');
  g.addColorStop(1, 'rgba(30,18,8,0.5)');
  c.fillStyle = g;
  c.fillRect(0, 0, MW, MH);
}

/** the flood's arrival time over the map (0 at the border … 1 at the far coast), with a dendritic front */
function floodField() {
  const W = 512, H = 350;
  const [cv, c] = canvas(W, H);
  const img = c.createImageData(W, H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const X = (x / W) * MW, Y = (y / H) * MH;
      const d = (borderX(Y) - X) / (MW * 0.5);
      const n = 0.18 * (noiseAt(x, y, 22, 7) - 0.5) + 0.09 * (noiseAt(x, y, 7, 9) - 0.5) + 0.04 * (noiseAt(x, y, 2.5, 11) - 0.5);
      const v = clamp01(d * 0.92 + n + 0.04);
      const i = (y * W + x) * 4;
      const b = Math.round(v * 255);
      img.data[i] = img.data[i + 1] = img.data[i + 2] = b;
      img.data[i + 3] = 255;
    }
  }
  c.putImageData(img, 0, 0);
  const t = texture(cv, false);
  return t;
}

export class FloodMap {
  private u = { uFlood: { value: 0 }, uField: { value: null as THREE.Texture | null } };
  readonly overlay: THREE.Mesh;

  constructor(cin: Cinema, th: Theatre, slot: number) {
    th.paint(slot, (c, w, h) => {
      const [cv, cc] = canvas(MW, MH);
      paintMap(cc, false);
      c.drawImage(cv, 0, 0, w, h);
    });
    const [fcv, fc] = canvas(MW, MH);
    paintMap(fc, true);
    this.u.uField.value = floodField();
    const mat = new THREE.MeshStandardMaterial({ map: texture(fcv), color: paperTone(), roughness: 0.82, envMap: cin.envMap, envMapIntensity: 0.05, transparent: false });
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uFlood = this.u.uFlood;
      sh.uniforms.uField = this.u.uField;
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uFlood; uniform sampler2D uField;')
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
          {
            float f = texture2D(uField, vMapUv).r;
            float edge = uFlood * 1.12 - 0.04;
            if (f > edge || uFlood <= 0.001) discard;
            // the wet front: darker, glossier ink pooling at the edge
            float wet = smoothstep(0.06, 0.0, edge - f);
            diffuseColor.rgb *= 1.0 - 0.55 * wet;
          }`,
        )
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n{ float f2 = texture2D(uField, vMapUv).r; roughnessFactor = mix(roughnessFactor, 0.5, smoothstep(0.08, 0.0, uFlood * 1.12 - 0.04 - f2)); }');
    };
    mat.customProgramCacheKey = () => 'hc-b-flood';
    const { w, h } = th.slotSize;
    this.overlay = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    this.overlay.position.z = 0.0012;
    this.overlay.receiveShadow = true;
    th.slotMesh(slot)?.add(this.overlay);
  }

  update(flood: number) {
    this.u.uFlood.value = clamp01(flood);
    this.overlay.visible = flood > 0.001;
  }
}
