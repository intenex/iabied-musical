import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { clamp01, smooth, easeOutBack } from '../../../kit/anim.ts';
import { HC } from '../palette.ts';
import { V1 } from '../copy.ts';
import { canvas, texture, laidPaper, deckleMask, inkText, font, hatch, ruleBorder, paperTone } from '../../../heroes/hc-art.ts';
import { officeMat, brassMat } from '../../../heroes/hc-office.ts';
import { drawSilhouette } from '../../../heroes/hc-silhouette.ts';

/**
 * Verse 1's desk props (builder A):
 *   drawPowerStation(c, w, h)  card No. 1's engraved vignette: a power-house, two chimneys, a man at the
 *                              dynamo's lever (humans run the power plants)
 *   GluePot                    a stoneware pot labelled GLUE (copy.ts V1.glue) with its brush
 *   TimelineCard               NEEDED → SUBSTITUTE FOUND → NOT NEEDED; its heading and three picture tiles
 *                              flip over on "robots" (horses → people, the motorcar → its robots, pasture → not kept)
 * Drawings are ink on paper in the house engraving hand (hc-art.ts).
 */

const INK = HC.ink;
/** turns the pot's old all-round label so one GLUE faces a camera at the front-right (radians; `?gluelabel=0` only) */
const LABEL_TURN = -1.03;
/**
 * THE POT'S LABEL (round 8; `?gluelabel=0` shows the old band, GLUE three times round, which read "GLUE G" at the limb).
 * One printed label square to the lens: a ruled border, a small draft horse over the word (the horse of the street, so
 * "or the glue" lands for someone who never heard the saying), and nothing that repeats round the pot.
 *   arc      how far round the pot the paper reaches (radians); the label ends well inside the limb
 *   y0, y1   its foot and head up the pot's wall (m); it follows the pot's shoulder above 30 mm
 *   lift     how far it stands off the stoneware (m)
 *   horse    the horse's head and hooves, word the word's cap line and baseline, as fractions down the label
 *   wordW    the most of the label's width the word may take
 */
const LABEL = { arc: 2.05, y0: 0.012, y1: 0.041, lift: 0.00025, horse: [0.1, 0.44], word: [0.52, 0.87], wordW: 0.66 };
const LABEL_ONE = typeof location === 'undefined' || new URLSearchParams(location.search).get('gluelabel') !== '0';
/** the pot's wall: radius at height y (the lathe profile below, between its foot and its shoulder) */
const POT_WALL: [number, number][] = [
  [0.029, 0.004],
  [0.03, 0.03],
  [0.028, 0.044],
];
function potRadius(y: number): number {
  for (let i = 0; i < POT_WALL.length - 1; i++) {
    const [r0, y0] = POT_WALL[i];
    const [r1, y1] = POT_WALL[i + 1];
    if (y <= y1 || i === POT_WALL.length - 2) return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
  }
  return POT_WALL[0][0];
}

// ---------------------------------------------------------------- drawings
/** a draft horse in profile facing right; (x, y) = its front hoof on the ground, h = height to the withers */
export function drawHorse(c: CanvasRenderingContext2D, x: number, y: number, h: number, o: { color?: string; graze?: boolean } = {}) {
  const s = h / 100;
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  c.fillStyle = o.color ?? INK;
  const p = new Path2D();
  // body from the chest round the back, rump, tail root
  p.moveTo(-10, -62);
  p.bezierCurveTo(-4, -82, -20, -98, -40, -100);
  p.bezierCurveTo(-70, -103, -105, -100, -125, -96);
  p.bezierCurveTo(-142, -94, -150, -84, -150, -70);
  p.bezierCurveTo(-150, -60, -146, -52, -142, -48);
  // hind leg (far + near merged)
  p.lineTo(-140, -24);
  p.lineTo(-142, -6);
  p.lineTo(-148, 0);
  p.lineTo(-128, 0);
  p.lineTo(-128, -8);
  p.lineTo(-124, -30);
  p.lineTo(-118, -46);
  // belly
  p.bezierCurveTo(-100, -48, -62, -48, -46, -48);
  // fore leg
  p.lineTo(-40, -26);
  p.lineTo(-38, -6);
  p.lineTo(-44, 0);
  p.lineTo(-22, 0);
  p.lineTo(-24, -8);
  p.lineTo(-24, -30);
  p.lineTo(-18, -50);
  p.closePath();
  c.fill(p);
  // neck and head: up and forward, or down to the grass
  const nk = new Path2D();
  if (o.graze) {
    nk.moveTo(-14, -60);
    nk.bezierCurveTo(4, -64, 16, -44, 22, -22);
    nk.lineTo(30, -6);
    nk.lineTo(18, -2);
    nk.lineTo(10, -16);
    nk.bezierCurveTo(4, -36, -10, -46, -30, -84);
    nk.closePath();
  } else {
    nk.moveTo(-34, -96);
    nk.bezierCurveTo(-26, -126, -10, -140, 6, -142);
    nk.lineTo(22, -132);
    nk.lineTo(30, -116);
    nk.lineTo(24, -110);
    nk.lineTo(12, -114);
    nk.bezierCurveTo(4, -100, -2, -80, -8, -60);
    nk.closePath();
    // ears
    nk.moveTo(0, -142);
    nk.lineTo(4, -152);
    nk.lineTo(8, -141);
  }
  c.fill(nk);
  // tail
  c.strokeStyle = o.color ?? INK;
  c.lineWidth = 7;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(-148, -86);
  c.bezierCurveTo(-162, -76, -160, -50, -158, -36);
  c.stroke();
  // feathered hooves (the draft horse's shaggy fetlocks)
  for (const fx of [-138, -34]) {
    for (let k = 0; k < 6; k++) {
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(fx - 4 + k * 2.2, -10);
      c.lineTo(fx - 7 + k * 3, 0);
      c.stroke();
    }
  }
  c.restore();
}

/** a Model T in profile facing right; (x, y) = ground under the front wheel, len = overall length */
export function drawMotorcar(c: CanvasRenderingContext2D, x: number, y: number, len: number, color = INK) {
  const s = len / 200;
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  c.fillStyle = color;
  c.strokeStyle = color;
  const body = new Path2D();
  body.moveTo(-200, -30);
  body.lineTo(-190, -62);
  body.lineTo(-120, -62);
  body.lineTo(-110, -40);
  body.lineTo(-60, -40);
  body.lineTo(-50, -60);
  body.lineTo(-20, -62);
  body.lineTo(-6, -40);
  body.lineTo(4, -40);
  body.lineTo(6, -28);
  body.lineTo(-200, -28);
  body.closePath();
  c.fill(body);
  // the hood/roof on posts
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(-185, -62);
  c.lineTo(-180, -112);
  c.moveTo(-60, -60);
  c.lineTo(-64, -112);
  c.stroke();
  c.beginPath();
  c.moveTo(-196, -112);
  c.quadraticCurveTo(-130, -124, -56, -112);
  c.lineTo(-56, -106);
  c.quadraticCurveTo(-130, -116, -196, -106);
  c.closePath();
  c.fill();
  // steering wheel post, lamp
  c.beginPath();
  c.moveTo(-62, -60);
  c.lineTo(-74, -86);
  c.stroke();
  c.fillRect(0, -50, 9, 10);
  // wheels with spokes
  for (const wx of [-160, -18]) {
    c.lineWidth = 7;
    c.beginPath();
    c.arc(wx, -22, 22, 0, Math.PI * 2);
    c.stroke();
    c.lineWidth = 2;
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      c.beginPath();
      c.moveTo(wx, -22);
      c.lineTo(wx + Math.cos(a) * 20, -22 + Math.sin(a) * 20);
      c.stroke();
    }
  }
  c.restore();
}

/** an industrial robot arm, base on (x, y), h tall */
export function drawRobot(c: CanvasRenderingContext2D, x: number, y: number, h: number, color: string) {
  const s = h / 100;
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  c.fillStyle = color;
  c.strokeStyle = color;
  c.fillRect(-26, -10, 52, 10);
  c.fillRect(-14, -24, 28, 14);
  c.beginPath();
  c.arc(0, -28, 12, 0, Math.PI * 2);
  c.fill();
  c.lineCap = 'round';
  c.lineWidth = 12;
  c.beginPath();
  c.moveTo(0, -28);
  c.lineTo(-22, -70);
  c.lineTo(22, -92);
  c.stroke();
  c.beginPath();
  c.arc(-22, -70, 9, 0, Math.PI * 2);
  c.fill();
  c.lineWidth = 5;
  c.beginPath();
  c.moveTo(22, -92);
  c.lineTo(34, -84);
  c.moveTo(22, -92);
  c.lineTo(32, -100);
  c.stroke();
  c.restore();
}

/** card No. 1's vignette: a power-house with two chimneys, smoke, and a man at the dynamo lever */
export function drawPowerStation(c: CanvasRenderingContext2D, w: number, h: number) {
  c.save();
  // the sky: engraved horizontal lines
  c.strokeStyle = INK;
  for (let y = 10; y < h * 0.62; y += 7) {
    c.globalAlpha = 0.25 + 0.35 * (1 - y / (h * 0.62));
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(10, y);
    c.lineTo(w - 10, y);
    c.stroke();
  }
  c.globalAlpha = 1;
  // smoke billows from the chimneys (white cut out of the sky lines, outlined)
  const puff = (cx: number, cy: number, r: number) => {
    c.save();
    c.fillStyle = HC.paper;
    c.beginPath();
    c.arc(cx, cy, r, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 2;
    c.stroke();
    c.restore();
  };
  for (const [cx, cy, r] of [
    [w * 0.3, h * 0.2, 28],
    [w * 0.36, h * 0.12, 34],
    [w * 0.46, h * 0.07, 30],
    [w * 0.62, h * 0.24, 24],
    [w * 0.69, h * 0.15, 30],
    [w * 0.78, h * 0.1, 26],
  ] as const)
    puff(cx, cy, r);
  // chimneys
  for (const cx of [w * 0.3, w * 0.62]) {
    const p = new Path2D();
    p.moveTo(cx - 18, h * 0.62);
    p.lineTo(cx - 12, h * 0.24);
    p.lineTo(cx + 12, h * 0.24);
    p.lineTo(cx + 18, h * 0.62);
    p.closePath();
    c.fillStyle = HC.paper;
    c.fill(p);
    c.beginPath();
    c.moveTo(cx - 18, h * 0.62);
    c.lineTo(cx - 12, h * 0.24);
    c.lineTo(cx + 12, h * 0.24);
    c.lineTo(cx + 18, h * 0.62);
    hatch(c, [cx - 20, h * 0.22, cx + 20, h * 0.64], 0, 5, (xx) => 0.25 + 0.6 * clamp01((xx - (cx - 18)) / 36));
    c.strokeStyle = INK;
    c.lineWidth = 2.5;
    c.stroke(p);
    c.fillStyle = INK;
    c.fillRect(cx - 15, h * 0.24 - 8, 30, 8);
  }
  // the power-house: a long brick hall with arched windows, lit within
  const hall = new Path2D();
  hall.moveTo(w * 0.08, h * 0.92);
  hall.lineTo(w * 0.08, h * 0.6);
  hall.lineTo(w * 0.5, h * 0.44);
  hall.lineTo(w * 0.92, h * 0.6);
  hall.lineTo(w * 0.92, h * 0.92);
  hall.closePath();
  c.fillStyle = HC.paper;
  c.fill(hall);
  c.beginPath();
  c.moveTo(w * 0.08, h * 0.92);
  c.lineTo(w * 0.08, h * 0.6);
  c.lineTo(w * 0.5, h * 0.44);
  c.lineTo(w * 0.92, h * 0.6);
  c.lineTo(w * 0.92, h * 0.92);
  c.closePath();
  hatch(c, [0, h * 0.4, w, h * 0.95], -0.08, 6, 0.42);
  c.lineWidth = 3;
  c.strokeStyle = INK;
  c.stroke(hall);
  // arched windows (light: paper showing through), one framing the dynamo and the man
  const win = (x0: number, ww: number) => {
    const p = new Path2D();
    p.moveTo(x0, h * 0.88);
    p.lineTo(x0, h * 0.7);
    p.arc(x0 + ww / 2, h * 0.7, ww / 2, Math.PI, 0);
    p.lineTo(x0 + ww, h * 0.88);
    p.closePath();
    c.fillStyle = HC.paper;
    c.fill(p);
    c.lineWidth = 2;
    c.stroke(p);
  };
  win(w * 0.13, w * 0.12);
  win(w * 0.31, w * 0.38);
  win(w * 0.75, w * 0.12);
  // the dynamo: a big flywheel and belt inside the great window
  c.lineWidth = 4;
  c.beginPath();
  c.arc(w * 0.44, h * 0.77, h * 0.09, 0, Math.PI * 2);
  c.stroke();
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(w * 0.44, h * 0.77);
    c.lineTo(w * 0.44 + Math.cos(a) * h * 0.09, h * 0.77 + Math.sin(a) * h * 0.09);
    c.stroke();
  }
  // a lever, and the man at it (a black-paper silhouette, B's hero drawing)
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(w * 0.6, h * 0.88);
  c.lineTo(w * 0.57, h * 0.72);
  c.stroke();
  drawSilhouette(c, 'man', w * 0.6, h * 0.885, h * 0.25, { figure: 'full', facing: -1, arm: 1, color: INK });
  // ground line
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(10, h * 0.92);
  c.lineTo(w - 10, h * 0.92);
  c.stroke();
  c.restore();
}

// ---------------------------------------------------------------- the glue pot
export class GluePot {
  readonly group = new THREE.Group();
  /** the one-label pot's paper (LABEL); null on the old band */
  private label: THREE.Mesh | null = null;
  constructor(cin: Cinema) {
    const prof = [
      [0, 0],
      [0.026, 0],
      [0.029, 0.004],
      [0.03, 0.03],
      [0.028, 0.044],
      [0.022, 0.05],
      [0.023, 0.055],
      [0.0, 0.055],
    ].map(([r, y]) => new THREE.Vector2(r, y));
    const stone = officeMat(cin, { color: 0x8a6a48, roughness: 0.45, env: 0.25 });
    const pot = new THREE.Mesh(new THREE.LatheGeometry(prof, 40), stone);
    pot.castShadow = pot.receiveShadow = true;
    this.group.add(pot);
    // the glue: a pale amber skin at the rim
    const glue = new THREE.Mesh(new THREE.CircleGeometry(0.021, 32), officeMat(cin, { color: 0xc8a050, roughness: 0.15, env: 0.5 }));
    glue.rotation.x = -Math.PI / 2;
    glue.position.y = 0.053;
    this.group.add(glue);
    if (LABEL_ONE) {
      // one printed label, square to the lens (set({ face })): it follows the wall and bends over the shoulder
      const W = 1024;
      const H = Math.round((W * (LABEL.y1 - LABEL.y0)) / (LABEL.arc * 0.03));
      const [cv, c] = canvas(W, H);
      laidPaper(c, W, H, { seed: 91, base: '#EDE2C8', laid: false });
      c.strokeStyle = INK;
      c.lineWidth = 7;
      c.strokeRect(18, 18, W - 36, H - 36);
      c.lineWidth = 2.5;
      c.strokeRect(32, 32, W - 64, H - 64);
      // the horse over the word, a short rule to each side of it
      const hw = (H * LABEL.horse[1] - H * LABEL.horse[0]) / 1.5; // drawHorse's h is the withers; the head stands half as high again
      drawHorse(c, W / 2 + hw * 0.57, H * LABEL.horse[1], hw);
      c.fillStyle = INK;
      for (const sx of [-1, 1]) c.fillRect(W / 2 + sx * W * 0.25 - W * 0.08, H * (LABEL.horse[0] + LABEL.horse[1]) * 0.5, W * 0.16, 4);
      // a whole number of pixels: inkText reads the size back out of the font string
      const wordPx = Math.round((H * (LABEL.word[1] - LABEL.word[0])) / 0.72);
      inkText(c, V1.glue, W / 2, H * LABEL.word[1], { font: font('display', 900, wordPx), color: INK, align: 'center', track: 10, maxW: W * LABEL.wordW });
      const prof: THREE.Vector2[] = [];
      const N = 10;
      for (let i = 0; i <= N; i++) {
        const y = LABEL.y0 + ((LABEL.y1 - LABEL.y0) * i) / N;
        prof.push(new THREE.Vector2(potRadius(y) + LABEL.lift, y));
      }
      const label = new THREE.Mesh(new THREE.LatheGeometry(prof, 40, -LABEL.arc / 2, LABEL.arc), officeMat(cin, { map: texture(cv, true), roughness: 0.8, env: 0.05, side: THREE.DoubleSide }));
      label.receiveShadow = true;
      this.label = label;
      this.group.add(label);
    } else {
      // a paper label round the belly
      const [cv, c] = canvas(1024, 256);
      laidPaper(c, 1024, 256, { seed: 91, base: '#EDE2C8', laid: false });
      c.strokeStyle = INK;
      c.lineWidth = 6;
      c.strokeRect(10, 10, 1004, 236);
      // the word three times round, so one always faces the lens
      for (let i = 0; i < 3; i++) inkText(c, V1.glue, (1024 / 3) * (i + 0.5), 182, { font: font('display', 900, 170), color: INK, align: 'center', track: 8, maxW: 300 });
      for (let i = 0; i < 3; i++) c.fillRect((1024 / 3) * i - 3, 30, 6, 196);
      const label = new THREE.Mesh(new THREE.CylinderGeometry(0.0302, 0.0302, 0.022, 48, 1, true), officeMat(cin, { map: texture(cv, true), roughness: 0.8, env: 0.05 }));
      label.position.y = 0.02;
      label.rotation.y = LABEL_TURN;
      this.group.add(label);
    }
    // the brush: a wooden handle leaning out of the pot
    const brush = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.0035, 0.09, 12), officeMat(cin, { color: 0x6b4a2a, roughness: 0.6 }));
    brush.position.set(0.006, 0.075, 0);
    brush.rotation.z = -0.32;
    brush.castShadow = true;
    this.group.add(brush);
    const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(0.0042, 0.0042, 0.01, 16), brassMat(cin));
    ferrule.position.set(-0.004, 0.044, 0);
    ferrule.rotation.z = -0.32;
    this.group.add(ferrule);
  }
  /** face: the direction the label looks, as an angle round the desk's up axis from +z toward +x (radians): point it at
   *  the lens. The pot and its brush keep `yaw`. */
  set(p: { pos: THREE.Vector3Like; yaw?: number; show?: number; face?: number }) {
    this.group.visible = (p.show ?? 1) > 0.001;
    this.group.position.set(p.pos.x, p.pos.y, p.pos.z);
    this.group.rotation.y = p.yaw ?? 0;
    if (this.label) this.label.rotation.y = (p.face ?? 0) - (p.yaw ?? 0);
  }
}

// ---------------------------------------------------------------- the timeline card
/** the timeline card: landscape lays the three steps left to right; portrait stacks them top to bottom (phone-sized) */
const TL = { w: 0.2, h: 0.115 };
const TL_V = { w: 0.13, h: 0.21 };

/** one flip tile: front = before, back = after; hinged on its own vertical centre line, flips about it */
class Tile {
  readonly group = new THREE.Group();
  readonly flip = new THREE.Group();
  constructor(cin: Cinema, w: number, h: number, front: HTMLCanvasElement, back: HTMLCanvasElement, backGlow?: HTMLCanvasElement) {
    const fm = officeMat(cin, { map: texture(front, true), roughness: 0.8, env: 0.05 });
    const bmParams: THREE.MeshStandardMaterialParameters & { env?: number } = { map: texture(back, true), roughness: 0.8, env: 0.05 };
    if (backGlow) {
      bmParams.emissive = new THREE.Color(HC.cherenkov);
      bmParams.emissiveMap = texture(backGlow, true);
      bmParams.emissiveIntensity = 2.2;
    }
    const bm = officeMat(cin, bmParams);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(w, h), fm);
    const b = new THREE.Mesh(new THREE.PlaneGeometry(w, h), bm);
    f.position.z = 0.0004;
    b.rotation.y = Math.PI;
    b.position.z = 0.0002;
    for (const m of [f, b]) {
      m.castShadow = true;
      m.receiveShadow = true;
    }
    this.flip.add(f, b);
    this.group.add(this.flip);
  }
  /** k 0 = front .. 1 = back; it lifts off the card as it turns */
  set(k: number) {
    const u = clamp01(k);
    this.flip.rotation.y = Math.PI * smooth(u);
    this.flip.position.z = Math.sin(Math.PI * u) * 0.012;
  }
}

function tileCanvas(draw: (c: CanvasRenderingContext2D, w: number, h: number) => void, caption: string, seed: number, glowOnly = false) {
  const W = 560;
  const H = 520;
  const [cv, c] = canvas(W, H);
  if (!glowOnly) {
    laidPaper(c, W, H, { seed, laid: false });
    c.strokeStyle = INK;
    c.lineWidth = 5;
    c.strokeRect(12, 12, W - 24, H - 24);
  } else {
    c.fillStyle = '#000';
    c.fillRect(0, 0, W, H);
  }
  draw(c, W, H);
  if (!glowOnly) inkText(c, caption, W / 2, H - 40, { font: font('serifItalic', 600, 60), color: INK, align: 'center', seed, uneven: 0.5 });
  return cv;
}

export class TimelineCard {
  readonly group = new THREE.Group();
  readonly mesh: THREE.Mesh;
  readonly vertical: boolean;
  private tiles: Tile[] = [];
  private head: Tile;
  /** vertical: stack the steps top to bottom (for 9:16) */
  constructor(cin: Cinema, o: { vertical?: boolean } = {}) {
    const V = (this.vertical = !!o.vertical);
    const S = V ? TL_V : TL;
    const tw = V ? 1400 : 2000;
    const th = Math.round((tw * S.h) / S.w);
    const T = V1.timeline;
    const [pc, p] = canvas(tw, th);
    laidPaper(p, tw, th, { seed: 61 });
    ruleBorder(p, tw, th, 40, INK, 1.6);
    // where each tile sits (card uv, 0..1 from the top-left) and its size (fraction of the card)
    const tileW = V ? 0.46 : 0.25;
    const tileH = V ? 0.22 : 0.58;
    const slots: [number, number][] = V
      ? [
          [0.3, 0.27],
          [0.3, 0.55],
          [0.3, 0.83],
        ]
      : [
          [0.19, 0.5],
          [0.5, 0.5],
          [0.81, 0.5],
        ];
    // step labels (beside the tile in portrait, under it in landscape) and the arrows between steps
    slots.forEach(([u, v], i) => {
      if (V) inkText(p, T.steps[i], tw * 0.77, th * v + 30, { font: font('display', 800, 92), color: INK, align: 'center', track: 4, seed: 62 + i, maxW: tw * 0.38 });
      else inkText(p, T.steps[i], tw * u, th * 0.92, { font: font('display', 800, 78), color: INK, align: 'center', track: 6, seed: 62 + i, maxW: tw * 0.29 });
    });
    if (V) for (const v of [0.41, 0.69]) inkText(p, '↓', tw * 0.3, th * v + 40, { font: font('display', 900, 120), color: INK, align: 'center', uneven: 0.3 });
    else for (const u of [0.345, 0.655]) inkText(p, '→', tw * u, th * 0.56, { font: font('display', 900, 150), color: INK, align: 'center', uneven: 0.3 });
    const alpha = texture(deckleMask(tw, th, 16, 61), false);
    const mat = officeMat(cin, { map: texture(pc, true), color: paperTone(), alphaMap: alpha, alphaTest: 0.5, roughness: 0.82, side: THREE.DoubleSide, env: 0.05 });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(S.w, S.h), mat);
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaMap: alpha, alphaTest: 0.5 });
    this.group.add(this.mesh);
    // tiles: before / after art
    const blue = '#2B5BD9';
    const fronts = [
      tileCanvas((c, w, h) => drawHorse(c, w * 0.74, h * 0.8, h * 0.44), T.captionsBefore[0], 63),
      tileCanvas((c, w, h) => drawMotorcar(c, w * 0.88, h * 0.8, w * 0.76), T.captionsBefore[1], 64),
      tileCanvas(
        (c, w, h) => {
          // a horse grazing behind a field fence
          c.strokeStyle = INK;
          c.lineWidth = 4;
          for (const y of [h * 0.62, h * 0.72]) {
            c.beginPath();
            c.moveTo(30, y);
            c.lineTo(w - 30, y);
            c.stroke();
          }
          for (let x = 60; x < w - 30; x += 110) {
            c.beginPath();
            c.moveTo(x, h * 0.56);
            c.lineTo(x, h * 0.8);
            c.stroke();
          }
          drawHorse(c, w * 0.66, h * 0.8, h * 0.34, { graze: true });
        },
        T.captionsBefore[2],
        65,
      ),
    ];
    const backs = [
      tileCanvas((c, w, h) => drawSilhouette(c, 'man', w * 0.5, h * 0.8, h * 0.62, { figure: 'bust', color: INK }), T.captionsAfter[0], 66),
      tileCanvas((c, w, h) => drawRobot(c, w * 0.5, h * 0.8, h * 0.6, blue), T.captionsAfter[1], 67),
      tileCanvas(
        (c, w, h) => {
          // where a person used to stand: a faded ghost of the silhouette
          c.save();
          c.globalAlpha = 0.16;
          drawSilhouette(c, 'man', w * 0.5, h * 0.8, h * 0.62, { figure: 'bust', color: INK });
          c.restore();
        },
        T.captionsAfter[2],
        68,
      ),
    ];
    const glow = tileCanvas((c, w, h) => drawRobot(c, w * 0.5, h * 0.8, h * 0.6, '#ffffff'), '', 67, true);
    slots.forEach(([u, v], i) => {
      const tile = new Tile(cin, S.w * tileW, S.h * tileH, fronts[i], backs[i], i === 1 ? glow : undefined);
      tile.group.position.set((u - 0.5) * S.w, (0.5 - v) * S.h, 0.0012);
      this.mesh.add(tile.group);
      this.tiles.push(tile);
    });
    // the heading tile: HORSES → PEOPLE
    const headCv = (word: string, seed: number) => {
      const [cv, c] = canvas(900, 200);
      laidPaper(c, 900, 200, { seed, laid: false, base: '#F1E8D4' });
      inkText(c, word, 450, 160, { font: font('display', 900, 170), color: INK, align: 'center', track: 14, seed });
      return cv;
    };
    const hw = V ? 0.7 : 0.4;
    this.head = new Tile(cin, S.w * hw, S.w * hw * (200 / 900), headCv(T.before, 69), headCv(T.after, 70));
    this.head.group.position.set(0, V ? S.h * 0.5 - S.w * 0.14 : S.h * 0.38, 0.0012);
    this.mesh.add(this.head.group);
  }
  /** flip 0..1 per element: [head, tile1, tile2, tile3] (or one value for all); show slides it in */
  set(p: { pos: THREE.Vector3Like; yaw?: number; flip: number | number[]; show?: number; lift?: number }) {
    this.group.visible = (p.show ?? 1) > 0.001;
    this.group.position.set(p.pos.x, p.pos.y + (p.lift ?? 0), p.pos.z);
    this.group.rotation.set(0, p.yaw ?? 0, 0);
    const f = Array.isArray(p.flip) ? p.flip : [p.flip, p.flip, p.flip, p.flip];
    this.head.set(f[0] ?? 0);
    this.tiles.forEach((t, i) => t.set(f[i + 1] ?? 0));
  }
  /** the card's size (m) for this layout */
  get size() {
    return this.vertical ? TL_V : TL;
  }
}

void easeOutBack;
