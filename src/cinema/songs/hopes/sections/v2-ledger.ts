import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { clamp01, smooth, hash } from '../../../kit/anim.ts';
import { canvas, texture, laidPaper, inkText, font, measure, hatch, fleuron, paperTone } from '../../../heroes/hc-art.ts';
import { officeMat } from '../../../heroes/hc-office.ts';
import { HC } from '../palette.ts';
import { V2 } from '../copy.ts';

/**
 * THE ECONOMISTS' LEDGER (v2 B and C, builder B): a bound ledger lying open
 * on the blotter. Left page: the law of comparative advantage with the book's
 * own hotdog-and-bun numbers (Lowtechnia 10 h / 10 h, Hightechistan 2 h / 1 h).
 * Right page: the trade drawn as a diagram, then a dip pen writes BOTH GAIN ✓*
 * (a real theorem) in iron-gall ink, and at the foot the fine print the
 * magnifying glass slides onto: *Assumes both countries go on existing.
 *
 * Units: metres. The ledger lies flat with its spine along local z, the left
 * page at -x, the page tops toward -z (read from a camera on +z).
 *
 *   const L = new Ledger(cin); group.add(L.group); L.group.position.set(...)
 *   L.prepare(write)          // per output frame: 0..1 how much of the verdict the pen has written
 *   L.update({ t, write, mag, magLift })  // per sub-frame: pen and magnifier poses
 *       mag: 0..1 the magnifier's slide from off-page to resting on the fine print's key words
 *   L.pageWorld(page, u, v)   // world point on a page (u 0..1 left→right, v 0..1 bottom→top)
 */

export const LEDGER = {
  pageW: 0.19,
  pageH: 0.26,
  /** page canvas size (px) */
  px: 1536,
  /** gutter dip and page-block thickness */
  block: 0.013,
  gutter: 0.006,
  /** the verdict's box on the right page (canvas px: x, y baseline of line 1, line 2) */
  verdict: { x: 190, y1: 1420, y2: 1560, size: 168, noteSize: 74 },
  /** the fine print (canvas px baseline, size) */
  fine: { y: 1960, size: 50 },
  /** the magnifier: lens radius (m), magnification, where it rests on the fine print (u along the line 0..1).
   *  Sweep 9: 1.7 and 0.72 parked it on "tries go on existi", never a whole word; now it rests on "go on existing" whole */
  lensR: 0.04,
  mag: 1.5,
  lensRestU: 0.81,
  /** where its slide starts (u along the line, and page v below the line) and the line point it sweeps in along: it
   *  comes up from under the line's start and glides right along the sentence to its rest, so the words pass under the
   *  glass in reading order (sweep 9: it came in from the lower right straight onto its rest) */
  lensFrom: { u: 0.12, below: 0.5 },
  lensVia: 0.0,
};

const PX = LEDGER.px;
const PY = Math.round((PX * LEDGER.pageH) / LEDGER.pageW);

/** ledger ruling: faint blue lines, a red double margin */
function ruled(c: CanvasRenderingContext2D, left: boolean) {
  c.save();
  c.strokeStyle = 'rgba(70,110,160,0.28)';
  c.lineWidth = 2;
  for (let y = 300; y < PY - 80; y += 66) {
    c.beginPath();
    c.moveTo(60, y);
    c.lineTo(PX - 60, y);
    c.stroke();
  }
  c.strokeStyle = 'rgba(180,40,30,0.35)';
  c.lineWidth = 2.5;
  const mx = left ? PX - 120 : 120;
  for (const dx of [0, 10]) {
    c.beginPath();
    c.moveTo(mx + dx, 40);
    c.lineTo(mx + dx, PY - 40);
    c.stroke();
  }
  c.restore();
}

/** a little engraved bun (a soft dome, sesame flecks, hatched shadow) */
function bun(c: CanvasRenderingContext2D, x: number, y: number, s: number) {
  c.save();
  c.translate(x, y);
  c.beginPath();
  c.ellipse(0, 0, s, s * 0.55, 0, Math.PI, 0);
  c.lineTo(s, s * 0.12);
  c.quadraticCurveTo(0, s * 0.3, -s, s * 0.12);
  c.closePath();
  c.fillStyle = '#e6c58c';
  c.fill();
  hatch(c, [-s, -s * 0.6, s, s * 0.3], -0.5, s * 0.09, (px, py) => clamp01((px - x) / s * 0.4 + 0.25 + (py - y) / s * 0.6));
  c.beginPath();
  c.ellipse(0, 0, s, s * 0.55, 0, Math.PI, 0);
  c.lineTo(s, s * 0.12);
  c.quadraticCurveTo(0, s * 0.3, -s, s * 0.12);
  c.closePath();
  c.strokeStyle = HC.ink;
  c.lineWidth = s * 0.06;
  c.stroke();
  c.fillStyle = HC.ink;
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * (0.15 + 0.7 * hash(i * 3.1));
    c.beginPath();
    c.ellipse(-Math.cos(a) * s * 0.7, -Math.sin(a) * s * 0.38, s * 0.05, s * 0.025, a, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

/** a little engraved hotdog (sausage in a split bun) */
function hotdog(c: CanvasRenderingContext2D, x: number, y: number, s: number) {
  c.save();
  c.translate(x, y);
  c.rotate(-0.12);
  // sausage
  c.beginPath();
  c.ellipse(0, -s * 0.12, s * 1.15, s * 0.2, 0, 0, Math.PI * 2);
  c.fillStyle = '#b35a3c';
  c.fill();
  c.strokeStyle = HC.ink;
  c.lineWidth = s * 0.06;
  c.stroke();
  // bun halves
  c.beginPath();
  c.moveTo(-s, -s * 0.05);
  c.quadraticCurveTo(0, s * 0.55, s, -s * 0.05);
  c.quadraticCurveTo(s * 1.05, s * 0.25, 0, s * 0.42);
  c.quadraticCurveTo(-s * 1.05, s * 0.25, -s, -s * 0.05);
  c.closePath();
  c.fillStyle = '#e6c58c';
  c.fill();
  hatch(c, [-s, -s * 0.1, s, s * 0.5], 0.6, s * 0.09, 0.32);
  c.beginPath();
  c.moveTo(-s, -s * 0.05);
  c.quadraticCurveTo(0, s * 0.55, s, -s * 0.05);
  c.quadraticCurveTo(s * 1.05, s * 0.25, 0, s * 0.42);
  c.quadraticCurveTo(-s * 1.05, s * 0.25, -s, -s * 0.05);
  c.closePath();
  c.stroke();
  // a squiggle of mustard
  c.strokeStyle = '#c99a1e';
  c.lineWidth = s * 0.05;
  c.beginPath();
  for (let i = 0; i <= 12; i++) c.lineTo(-s * 0.85 + (i / 12) * s * 1.7, -s * 0.22 + Math.sin(i * 1.6) * s * 0.06);
  c.stroke();
  c.restore();
}

function arrow(c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, bend: number, w: number) {
  c.save();
  c.strokeStyle = HC.ink;
  c.fillStyle = HC.ink;
  c.lineWidth = w;
  c.lineCap = 'round';
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2 + bend;
  c.beginPath();
  c.moveTo(x0, y0);
  c.quadraticCurveTo(mx, my, x1, y1);
  c.stroke();
  const a = Math.atan2(y1 - my, x1 - mx);
  c.beginPath();
  c.moveTo(x1, y1);
  c.lineTo(x1 - Math.cos(a - 0.4) * w * 7, y1 - Math.sin(a - 0.4) * w * 7);
  c.lineTo(x1 - Math.cos(a + 0.4) * w * 7, y1 - Math.sin(a + 0.4) * w * 7);
  c.closePath();
  c.fill();
  c.restore();
}

/** the left page: the theorem and the book's table */
function drawLeft(c: CanvasRenderingContext2D) {
  laidPaper(c, PX, PY, { seed: 21, base: '#F1E8D3', laid: false, mottle: 0.7 });
  ruled(c, true);
  const L = V2.ledger;
  inkText(c, L.title, PX / 2, 200, { font: font('display', 800, 92), align: 'center', track: 3, maxW: PX - 220, seed: 4 });
  c.save();
  c.font = font('serifItalic', 400, 46);
  c.fillStyle = '#3a2c1c';
  c.textAlign = 'center';
  c.fillText(L.gloss, PX / 2, 282, PX - 200);
  c.restore();
  // the table
  const x0 = 110, x1 = 690, x2 = 1060, x3 = PX - 150;
  const y0 = 440, y1 = 700, y2 = 980, y3 = 1260;
  c.save();
  c.font = font('serifItalic', 400, 44);
  c.fillStyle = '#3a2c1c';
  c.textAlign = 'center';
  c.fillText(L.head, (x1 + x3) / 2, y0 - 22);
  c.restore();
  c.save();
  c.strokeStyle = HC.ink;
  c.lineWidth = 5;
  c.strokeRect(x0, y0, x3 - x0, y3 - y0);
  c.lineWidth = 3;
  for (const y of [y1, y2]) {
    c.beginPath();
    c.moveTo(x0, y);
    c.lineTo(x3, y);
    c.stroke();
  }
  for (const x of [x1, x2]) {
    c.beginPath();
    c.moveTo(x, y0);
    c.lineTo(x, y3);
    c.stroke();
  }
  c.restore();
  bun(c, (x1 + x2) / 2, y0 + 120, 74);
  hotdog(c, (x2 + x3) / 2, y0 + 112, 92);
  inkText(c, L.cols[0], (x1 + x2) / 2, y1 - 30, { font: font('display', 800, 64), align: 'center', track: 2, seed: 6 });
  inkText(c, L.cols[1], (x2 + x3) / 2, y1 - 30, { font: font('display', 800, 64), align: 'center', track: 2, seed: 7 });
  const rowY = [(y1 + y2) / 2, (y2 + y3) / 2];
  L.rows.forEach((r, i) => {
    inkText(c, r[0], x0 + 30, rowY[i] + 26, { font: font('display', 800, 74), track: 2, seed: 8 + i, maxW: x1 - x0 - 60 });
    for (let k = 0; k < 2; k++) {
      c.save();
      c.font = font('serifItalic', 600, 132);
      c.fillStyle = '#20160c';
      c.textAlign = 'center';
      c.fillText(r[k + 1], [(x1 + x2) / 2, (x2 + x3) / 2][k], rowY[i] + 46);
      c.restore();
    }
  });
  fleuron(c, PX / 2, y3 + 150, 60);
  fleuron(c, PX / 2 - 90, y3 + 150, 40, HC.ink, -0.6);
  fleuron(c, PX / 2 + 90, y3 + 150, 40, HC.ink, 0.6);
}

/** the right page (without the handwritten verdict): the trade diagram and the fine print */
function drawRight(c: CanvasRenderingContext2D) {
  laidPaper(c, PX, PY, { seed: 22, base: '#F1E8D3', laid: false, mottle: 0.7 });
  ruled(c, false);
  const L = V2.ledger;
  inkText(c, L.tradeTitle, PX / 2, 200, { font: font('display', 800, 92), align: 'center', track: 4, seed: 11 });
  // the two nations as cartouches, hotdogs one way, buns the other
  const lx = 330, rx = PX - 330, cy = 640;
  for (const [x, name] of [
    [rx, V2.map.high],
    [lx, V2.map.low],
  ] as [number, string][]) {
    c.save();
    c.beginPath();
    c.ellipse(x, cy, 250, 110, 0, 0, Math.PI * 2);
    c.fillStyle = 'rgba(255,250,235,0.6)';
    c.fill();
    c.strokeStyle = HC.ink;
    c.lineWidth = 5;
    c.stroke();
    c.restore();
    inkText(c, name, x, cy + 22, { font: font('display', 800, 62), align: 'center', track: 2, seed: 12, maxW: 440 });
  }
  arrow(c, rx - 120, cy - 120, lx + 120, cy - 120, -150, 6);
  arrow(c, lx + 120, cy + 120, rx - 120, cy + 120, 150, 6);
  hotdog(c, PX / 2, cy - 290, 70);
  bun(c, PX / 2, cy + 280, 56);
  c.save();
  c.font = font('serifItalic', 400, 46);
  c.fillStyle = '#2a1e12';
  c.textAlign = 'center';
  c.fillText(L.trade[0], PX / 2, cy - 380 + 600 - 600 + 0);
  c.restore();
  c.save();
  c.font = font('serifItalic', 400, 46);
  c.fillStyle = '#2a1e12';
  c.textAlign = 'center';
  c.fillText(L.trade[1], PX / 2, cy + 400);
  c.fillText(L.trade[2], PX / 2, cy + 470);
  c.restore();
  // the fine print at the foot
  c.save();
  c.font = font('serifItalic', 400, LEDGER.fine.size);
  c.fillStyle = '#20160c';
  c.textAlign = 'center';
  c.fillText(L.fine, PX / 2, LEDGER.fine.y);
  c.restore();
}

/** the handwritten verdict, revealed left to right by `w` (0..1 across both lines) */
function drawVerdict(c: CanvasRenderingContext2D, w: number) {
  const V = LEDGER.verdict;
  const L = V2.ledger;
  if (w <= 0) return { x: V.x, y: V.y1 };
  c.save();
  c.font = font('serifItalic', 600, V.size);
  const w1 = c.measureText(L.verdict).width;
  c.font = font('serifItalic', 400, V.noteSize);
  const w2 = c.measureText(L.verdictNote).width;
  c.restore();
  const share = w1 / (w1 + w2 * 0.8);
  const a = clamp01(w / share), b = clamp01((w - share) / (1 - share));
  let tip = { x: V.x + a * w1, y: V.y1 - 30 };
  c.save();
  c.beginPath();
  c.rect(0, V.y1 - V.size, V.x + a * w1, V.size * 1.4);
  c.clip();
  c.font = font('serifItalic', 600, V.size);
  c.fillStyle = '#1c130a';
  c.fillText(L.verdict, V.x, V.y1);
  c.restore();
  if (b > 0) {
    c.save();
    c.beginPath();
    c.rect(0, V.y2 - V.noteSize, V.x + 40 + b * w2, V.noteSize * 1.5);
    c.clip();
    c.font = font('serifItalic', 400, V.noteSize);
    c.fillStyle = '#2a1d10';
    c.fillText(L.verdictNote, V.x + 40, V.y2);
    c.restore();
    tip = { x: V.x + 40 + b * w2, y: V.y2 - 20 };
  }
  return tip;
}

export class Ledger {
  readonly group = new THREE.Group();
  private pages: { mesh: THREE.Mesh; tex: THREE.CanvasTexture; cv: HTMLCanvasElement; c: CanvasRenderingContext2D }[] = [];
  private rightBase: HTMLCanvasElement;
  private lastWrite = -1;
  private tip = { x: 0, y: 0 };
  private pen: THREE.Group;
  private lens: THREE.Group;
  private lensFrame: THREE.Group;
  private lensTex: THREE.CanvasTexture;
  private fineSpan: [number, number] = [0.2, 0.8];

  constructor(cin: Cinema) {
    const { pageW: W, pageH: H, block } = LEDGER;
    // the cover: dark red leather boards with a gilt fillet
    const [ccv, cc] = canvas(1024, 720);
    cc.fillStyle = '#4a1712';
    cc.fillRect(0, 0, 1024, 720);
    for (let i = 0; i < 9000; i++) {
      cc.fillStyle = `rgba(0,0,0,${0.03 + hash(i * 1.7) * 0.05})`;
      cc.fillRect(hash(i * 3.3) * 1024, hash(i * 7.1) * 720, 3, 2);
    }
    cc.strokeStyle = HC.gilt;
    cc.lineWidth = 4;
    cc.strokeRect(14, 14, 996, 692);
    const cover = new THREE.Mesh(new THREE.BoxGeometry(W * 2 + 0.03, 0.006, H + 0.016), officeMat(cin, { map: texture(ccv), roughness: 0.55, env: 0.1 }));
    cover.position.y = 0.003;
    cover.castShadow = cover.receiveShadow = true;
    this.group.add(cover);
    // page blocks: stacked paper edges
    const [ecv, ec] = canvas(256, 64);
    ec.fillStyle = '#e8dcc0';
    ec.fillRect(0, 0, 256, 64);
    for (let y = 0; y < 64; y += 2) {
      ec.fillStyle = `rgba(120,100,70,${0.15 + hash(y) * 0.2})`;
      ec.fillRect(0, y, 256, 1);
    }
    const edgeM = officeMat(cin, { map: texture(ecv), roughness: 0.8, env: 0.05 });
    for (const s of [-1, 1]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(W - 0.004, block - 0.0012, H - 0.004), edgeM);
      b.position.set(s * (W / 2 + 0.002), 0.006 + (block - 0.0012) / 2, 0);
      b.castShadow = b.receiveShadow = true;
      this.group.add(b);
    }
    // the pages: curved down into the gutter, each with its printed canvas
    const [lcv, lc] = canvas(PX, PY);
    drawLeft(lc);
    const [bcv, bc] = canvas(PX, PY);
    drawRight(bc);
    this.rightBase = bcv;
    const [rcv, rc] = canvas(PX, PY);
    rc.drawImage(bcv, 0, 0);
    for (const [s, cv, c] of [
      [-1, lcv, lc],
      [1, rcv, rc],
    ] as [number, HTMLCanvasElement, CanvasRenderingContext2D][]) {
      const g = new THREE.PlaneGeometry(W, H, 48, 4);
      const p = g.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i);
        const d = s < 0 ? W / 2 - x : x + W / 2; // distance from the spine
        p.setZ(i, this.pageY(d));
      }
      g.computeVertexNormals();
      const tex = texture(cv);
      const mesh = new THREE.Mesh(g, officeMat(cin, { map: tex, color: paperTone(), roughness: 0.85, env: 0.05 }));
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(s * (W / 2), 0.006 + block, 0);
      mesh.receiveShadow = true;
      mesh.castShadow = true;
      this.group.add(mesh);
      this.pages.push({ mesh, tex, cv, c });
    }
    // a silk ribbon bookmark across the right page
    const rib = new THREE.Mesh(new THREE.PlaneGeometry(0.008, H * 0.95), officeMat(cin, { color: new THREE.Color('#7a1414'), roughness: 0.4, env: 0.15, side: THREE.DoubleSide }));
    rib.rotation.x = -Math.PI / 2;
    rib.rotation.z = 0.08;
    rib.position.set(0.012, 0.006 + block + 0.0012, 0.01);
    rib.receiveShadow = true;
    this.group.add(rib);
    // the dip pen: black lacquered holder, brass ferrule, steel nib
    this.pen = new THREE.Group();
    const holder = new THREE.Mesh(
      new THREE.LatheGeometry([new THREE.Vector2(0.0, 0.0), new THREE.Vector2(0.0032, 0.004), new THREE.Vector2(0.0042, 0.03), new THREE.Vector2(0.0036, 0.15), new THREE.Vector2(0.0, 0.165)], 24),
      officeMat(cin, { color: new THREE.Color('#120c08'), roughness: 0.25, env: 0.4 }),
    );
    holder.position.y = 0.022;
    const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(0.0034, 0.0038, 0.012, 20), officeMat(cin, { color: new THREE.Color(HC.brass), metalness: 1, roughness: 0.3, env: 0.6 }));
    ferrule.position.y = 0.02;
    const nib = new THREE.Mesh(new THREE.ConeGeometry(0.003, 0.016, 12, 1, false), officeMat(cin, { color: new THREE.Color('#8a8f96'), metalness: 1, roughness: 0.25, env: 0.7 }));
    nib.rotation.x = Math.PI;
    nib.scale.z = 0.35;
    nib.position.y = 0.008;
    this.pen.add(holder, ferrule, nib);
    this.pen.traverse((o) => ((o as THREE.Mesh).castShadow = true));
    this.group.add(this.pen);
    // the magnifier: a brass rim, a turned rosewood handle, glass, and the magnified page inside
    this.lens = new THREE.Group();
    this.lensFrame = new THREE.Group();
    const R = LEDGER.lensR;
    const brass = officeMat(cin, { color: new THREE.Color(HC.brass), metalness: 1, roughness: 0.22, env: 0.7 });
    const rim = new THREE.Mesh(new THREE.TorusGeometry(R, 0.0028, 14, 72), brass);
    rim.rotation.x = Math.PI / 2;
    const handle = new THREE.Mesh(
      new THREE.LatheGeometry(
        [0, 0.0035, 0.0045, 0.0042, 0.005, 0.0052, 0.0046, 0.0].map((r, i) => new THREE.Vector2(r, i * 0.014)),
        20,
      ),
      officeMat(cin, { color: new THREE.Color('#3b1a0e'), roughness: 0.35, env: 0.25 }),
    );
    handle.rotation.z = -Math.PI / 2;
    handle.position.set(R + 0.012, 0, 0);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.014, 16), brass);
    collar.rotation.z = Math.PI / 2;
    collar.position.set(R + 0.006, 0, 0);
    this.lensTex = this.pages[1].tex.clone();
    this.lensTex.wrapS = this.lensTex.wrapT = THREE.ClampToEdgeWrapping;
    const view = new THREE.Mesh(new THREE.CircleGeometry(R * 0.985, 64), officeMat(cin, { map: this.lensTex, roughness: 0.85, env: 0.05 }));
    view.rotation.x = -Math.PI / 2;
    view.position.y = -0.0006;
    const glass = new THREE.Mesh(
      new THREE.CircleGeometry(R, 64),
      new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.12, roughness: 0.04, metalness: 0, clearcoat: 1, envMap: cin.envMap, envMapIntensity: 0.6, depthWrite: false }),
    );
    glass.rotation.x = -Math.PI / 2;
    glass.position.y = 0.0012;
    // a soft dark ring inside the rim (the lens's edge)
    const [gcv, gc] = canvas(256, 256);
    const rg = gc.createRadialGradient(128, 128, 90, 128, 128, 128);
    rg.addColorStop(0, 'rgba(0,0,0,0)');
    rg.addColorStop(1, 'rgba(20,12,4,0.55)');
    gc.fillStyle = rg;
    gc.fillRect(0, 0, 256, 256);
    const edge = new THREE.Mesh(new THREE.CircleGeometry(R, 64), new THREE.MeshBasicMaterial({ map: texture(gcv), transparent: true, depthWrite: false }));
    edge.rotation.x = -Math.PI / 2;
    edge.position.y = 0.0004;
    rim.castShadow = handle.castShadow = collar.castShadow = true;
    this.lensFrame.add(rim, handle, collar);
    this.lens.add(view, edge, glass, this.lensFrame);
    this.group.add(this.lens);
    // where the fine print's key words sit along its line (u), for the lens's rest
    const [, mc] = canvas(8, 8);
    const full = measure(mc, V2.ledger.fine, font('serifItalic', 400, LEDGER.fine.size));
    this.fineSpan = [(PX - full) / 2 / PX, (PX + full) / 2 / PX];
    this.update({ t: 0 });
  }

  /** page surface height above the page block at distance d from the spine */
  private pageY(d: number) {
    // the page rises out of the gutter (never below the page block's top) and bellies a touch
    return LEDGER.gutter * (1 - Math.exp(-d / 0.022)) + 0.0015 * Math.sin(Math.min(1, d / LEDGER.pageW) * Math.PI);
  }

  /** a point on a page (page -1 left, 1 right; u 0..1 left→right, v 0..1 bottom→top) in world space */
  pageWorld(page: -1 | 1, u: number, v: number, lift = 0, out = new THREE.Vector3()) {
    const { pageW: W, pageH: H, block } = LEDGER;
    const x = page < 0 ? -W + u * W : u * W;
    const d = page < 0 ? W - u * W : u * W;
    out.set(x, 0.006 + block + this.pageY(d) + lift, H / 2 - v * H);
    this.group.updateWorldMatrix(true, false);
    return out.applyMatrix4(this.group.matrixWorld);
  }

  /** the fine print's position along its line (0..1 of the sentence) as a page u */
  fineU(k: number) {
    return this.fineSpan[0] + (this.fineSpan[1] - this.fineSpan[0]) * k;
  }
  /** the fine print's baseline as a page v */
  fineV() {
    return 1 - (LEDGER.fine.y - LEDGER.fine.size * 0.32) / PY;
  }
  /** the verdict's first line (page v) */
  verdictV() {
    return 1 - (LEDGER.verdict.y1 - LEDGER.verdict.size * 0.3) / PY;
  }

  /** once per output frame: write the verdict up to `write` (0..1) */
  prepare(write: number) {
    const w = Math.round(clamp01(write) * 400) / 400;
    if (w === this.lastWrite) return;
    this.lastWrite = w;
    const P = this.pages[1];
    P.c.drawImage(this.rightBase, 0, 0);
    this.tip = drawVerdict(P.c, w);
    P.tex.needsUpdate = true;
    this.lensTex.needsUpdate = true;
  }

  update(p: { t: number; write?: number; pen?: number; mag?: number; magLift?: number }) {
    const t = p.t;
    // the pen: it hovers in from the right, writes (its nib on the reveal edge), then lifts away
    const w = clamp01(p.write ?? 0);
    const pen = clamp01(p.pen ?? 0);
    const writing = w > 0 && w < 1;
    const tipU = this.tip.x / PX, tipV = 1 - this.tip.y / PY;
    const rest = this.pageWorld(1, 0.95, 0.35, 0.05);
    const nib = this.pageWorld(1, w > 0 ? tipU : LEDGER.verdict.x / PX, w > 0 ? tipV : this.verdictV(), writing ? 0.0006 + 0.0012 * Math.abs(Math.sin(t * 31)) : 0.004);
    const k = smooth(pen);
    const at = rest.clone().lerp(nib, k);
    this.group.updateWorldMatrix(true, false);
    const inv = this.group.matrixWorld.clone().invert();
    this.pen.position.copy(at.applyMatrix4(inv));
    this.pen.rotation.set(-0.55, 0.0, -0.5 + 0.05 * Math.sin(t * 9) * (writing ? 1 : 0));
    this.pen.visible = pen > 0.001;
    // the magnifier: slides in from the lower right and settles over the fine print's key words
    const m = clamp01(p.mag ?? 0);
    const mk = smooth(m);
    const u = this.fineU(LEDGER.lensRestU), v = this.fineV();
    const lift = p.magLift ?? 0.012;
    const from = this.pageWorld(1, this.fineU(LEDGER.lensFrom.u), v - LEDGER.lensFrom.below, 0.03);
    const via = this.pageWorld(1, this.fineU(LEDGER.lensVia), v, lift);
    const to = this.pageWorld(1, u, v, lift);
    // a quadratic curve: up from under the line's start, then along the line to the rest
    const lp = from.multiplyScalar((1 - mk) * (1 - mk)).addScaledVector(via, 2 * mk * (1 - mk)).addScaledVector(to, mk * mk).applyMatrix4(inv);
    this.lens.position.copy(lp);
    this.lensFrame.rotation.set(0, -0.45 + 0.35 * mk, 0);
    this.lens.visible = m > 0.001;
    // the magnified view: the page texture around the point under the lens, scaled up
    const { pageW: W, pageH: H, lensR: R, mag } = LEDGER;
    const cu = (lp.x - 0) / W; // right page spans x 0..W
    const cv = 0.5 - lp.z / H;
    const ru = (2 * R) / W / mag, rv = (2 * R) / H / mag;
    this.lensTex.repeat.set(ru, rv);
    this.lensTex.offset.set(cu - ru / 2, cv - rv / 2);
    this.lensTex.center.set(0, 0);
  }
}
