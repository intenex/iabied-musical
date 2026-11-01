import { hash } from '../../../kit/anim.ts';
import { hatch } from '../../../heroes/hc-art.ts';
import { PAINT } from '../../../heroes/hc-theatre.ts';
import { drawSilhouette } from '../../../heroes/hc-silhouette.ts';
import { HC } from '../palette.ts';

/**
 * v3's painted art (builder B): the proposition card's engraved cat on a
 * cushion, and the theatre's three backcloths (a parlour, a meadow at the
 * forest's edge, a show hall), all in the hand-tinted engraving style.
 */

/** the card vignette: a cat curled on a tasselled cushion, engraved */
export function catVignette(c: CanvasRenderingContext2D, w: number, h: number) {
  const cx = w / 2, cy = h * 0.62;
  // cushion
  const cush = new Path2D();
  cush.moveTo(cx - w * 0.36, cy + h * 0.08);
  cush.quadraticCurveTo(cx, cy - h * 0.04, cx + w * 0.36, cy + h * 0.08);
  cush.quadraticCurveTo(cx + w * 0.4, cy + h * 0.2, cx + w * 0.34, cy + h * 0.28);
  cush.quadraticCurveTo(cx, cy + h * 0.34, cx - w * 0.34, cy + h * 0.28);
  cush.quadraticCurveTo(cx - w * 0.4, cy + h * 0.2, cx - w * 0.36, cy + h * 0.08);
  c.fillStyle = 'rgba(160,40,40,0.28)';
  c.fill(cush);
  c.save();
  c.beginPath();
  c.rect(0, 0, w, h);
  c.clip(cush);
  c.beginPath();
  c.rect(0, 0, w, h);
  hatch(c, [0, 0, w, h], 0.5, Math.max(3, w * 0.02), (x, y) => 0.25 + 0.4 * ((y - cy) / (h * 0.3)));
  c.restore();
  c.strokeStyle = HC.ink;
  c.lineWidth = Math.max(2, w * 0.01);
  c.stroke(cush);
  for (const sx of [-1, 1]) {
    c.beginPath();
    c.moveTo(cx + sx * w * 0.35, cy + h * 0.27);
    c.lineTo(cx + sx * w * 0.39, cy + h * 0.38);
    c.lineTo(cx + sx * w * 0.33, cy + h * 0.38);
    c.closePath();
    c.fillStyle = HC.ink;
    c.fill();
  }
  // the cat: a curled loaf, ears, a tail wrapped round
  const cat = new Path2D();
  cat.moveTo(cx - w * 0.22, cy + h * 0.06);
  cat.bezierCurveTo(cx - w * 0.26, cy - h * 0.2, cx + w * 0.1, cy - h * 0.26, cx + w * 0.16, cy - h * 0.08);
  cat.lineTo(cx + w * 0.17, cy - h * 0.2);
  cat.lineTo(cx + w * 0.2, cy - h * 0.1);
  cat.lineTo(cx + w * 0.25, cy - h * 0.2);
  cat.lineTo(cx + w * 0.26, cy - h * 0.06);
  cat.bezierCurveTo(cx + w * 0.3, cy + h * 0.02, cx + w * 0.26, cy + h * 0.08, cx + w * 0.18, cy + h * 0.08);
  cat.closePath();
  c.fillStyle = 'rgba(190,140,80,0.35)';
  c.fill(cat);
  c.save();
  c.clip(cat);
  c.beginPath();
  c.rect(0, 0, w, h);
  hatch(c, [0, 0, w, h], -0.9, Math.max(3, w * 0.016), (x, y) => 0.2 + 0.5 * ((y - (cy - h * 0.2)) / (h * 0.3)));
  c.restore();
  c.stroke(cat);
  c.beginPath();
  c.moveTo(cx - w * 0.2, cy + h * 0.06);
  c.quadraticCurveTo(cx - w * 0.05, cy + h * 0.14, cx + w * 0.12, cy + h * 0.08);
  c.lineWidth = Math.max(4, w * 0.03);
  c.stroke();
  // a closed eye
  c.lineWidth = Math.max(1.5, w * 0.008);
  c.beginPath();
  c.arc(cx + w * 0.21, cy - h * 0.06, w * 0.02, 0.1 * Math.PI, 0.9 * Math.PI);
  c.stroke();
}

/** a parlour: damask wallpaper, a window with drapes, picture frames (one a silhouette portrait), a skirting board */
export function parlour(c: CanvasRenderingContext2D, w: number, h: number) {
  c.fillStyle = '#7d5a3a';
  c.fillRect(0, 0, w, h);
  // damask: a repeating ogee
  c.save();
  c.globalAlpha = 0.28;
  c.fillStyle = '#3a2412';
  for (let y = -40; y < h; y += 120)
    for (let x = ((y / 120) % 2) * 60 - 60; x < w; x += 120) {
      c.beginPath();
      c.moveTo(x, y);
      c.bezierCurveTo(x + 30, y + 30, x + 30, y + 60, x, y + 90);
      c.bezierCurveTo(x - 30, y + 60, x - 30, y + 30, x, y);
      c.fill();
    }
  c.restore();
  PAINT.hatch(c, new Path2D(`M0 0H${w}V${h}H0Z`), { angle: Math.PI / 2, gap: 7, width: 1, colour: '#1e1208', alpha: 0.25 });
  // dado rail and skirting
  c.fillStyle = '#3a2010';
  c.fillRect(0, h * 0.7, w, h * 0.3);
  c.fillStyle = '#c9a45c';
  c.fillRect(0, h * 0.7, w, 8);
  c.fillStyle = '#2a170c';
  c.fillRect(0, h * 0.94, w, h * 0.06);
  // the window: night outside, drapes
  const wx = w * 0.62, wy = h * 0.14, ww = w * 0.2, wh = h * 0.42;
  c.fillStyle = '#1a2236';
  c.fillRect(wx, wy, ww, wh);
  for (let i = 0; i < 26; i++) {
    c.fillStyle = 'rgba(236,226,200,0.7)';
    c.beginPath();
    c.arc(wx + hash(i) * ww, wy + hash(i * 3) * wh * 0.8, 1.5 + hash(i * 5) * 2, 0, Math.PI * 2);
    c.fill();
  }
  c.strokeStyle = '#e8dcc0';
  c.lineWidth = 10;
  c.strokeRect(wx, wy, ww, wh);
  c.lineWidth = 6;
  c.beginPath();
  c.moveTo(wx + ww / 2, wy);
  c.lineTo(wx + ww / 2, wy + wh);
  c.moveTo(wx, wy + wh / 2);
  c.lineTo(wx + ww, wy + wh / 2);
  c.stroke();
  for (const s of [-1, 1]) {
    const p = new Path2D();
    const x0 = s < 0 ? wx - 70 : wx + ww + 70;
    p.moveTo(x0, wy - 40);
    p.lineTo(x0 - s * 110, wy - 40);
    p.quadraticCurveTo(x0 - s * 40, wy + wh * 0.5, x0 - s * 90, wy + wh + 60);
    p.lineTo(x0, wy + wh + 60);
    p.closePath();
    c.fillStyle = '#7a1a16';
    c.fill(p);
    PAINT.hatch(c, p, { angle: Math.PI / 2 + s * 0.1, gap: 6, width: 1.5, colour: '#2a0604', alpha: 0.5 });
  }
  // picture frames: a landscape and a silhouette portrait (the family's own)
  const frame = (x: number, y: number, fw: number, fh: number, oval: boolean) => {
    c.save();
    c.fillStyle = '#c9a45c';
    c.fillRect(x - 12, y - 12, fw + 24, fh + 24);
    c.fillStyle = '#e9dfc8';
    if (oval) {
      c.beginPath();
      c.ellipse(x + fw / 2, y + fh / 2, fw / 2, fh / 2, 0, 0, Math.PI * 2);
      c.fill();
      drawSilhouette(c, 'woman', x + fw * 0.52, y + fh * 0.92, fh * 0.7, { color: HC.ink });
    } else {
      c.fillRect(x, y, fw, fh);
      c.fillStyle = '#8aa070';
      c.fillRect(x, y + fh * 0.6, fw, fh * 0.4);
      c.beginPath();
      c.rect(x, y, fw, fh);
      hatch(c, [x, y, x + fw, y + fh], 0.3, 6, 0.25);
    }
    c.restore();
  };
  frame(w * 0.18, h * 0.2, w * 0.13, h * 0.2, false);
  frame(w * 0.38, h * 0.18, w * 0.09, h * 0.24, true);
  PAINT.vignette(c, w, h, 0.55);
}

/** a meadow at the forest's edge, dusk: wolves' country */
export function meadow(c: CanvasRenderingContext2D, w: number, h: number) {
  PAINT.ground(c, w, h, 12);
  PAINT.sky(c, w, h, h * 0.58, '#5a6f8f', '#e8c9a0');
  // far hills
  const hills = new Path2D();
  hills.moveTo(0, h * 0.58);
  for (let x = 0; x <= w; x += 40) hills.lineTo(x, h * 0.5 + Math.sin(x * 0.004) * 30 + Math.sin(x * 0.011) * 14);
  hills.lineTo(w, h);
  hills.lineTo(0, h);
  hills.closePath();
  PAINT.wash(c, hills, '#7f8f6a', 0.6);
  PAINT.hatch(c, hills, { angle: -0.4, gap: 10, width: 1.4, alpha: 0.35 });
  // the forest edge: dark firs on the left
  for (let i = 0; i < 18; i++) {
    const x = (i / 18) * w * 0.45 + hash(i) * 30, s = 120 + hash(i * 3) * 120, y = h * 0.62;
    const tr = new Path2D();
    tr.moveTo(x, y - s);
    tr.lineTo(x + s * 0.28, y);
    tr.lineTo(x - s * 0.28, y);
    tr.closePath();
    PAINT.wash(c, tr, '#2f3f2a', 0.75);
    PAINT.hatch(c, tr, { angle: 0.7, gap: 6, width: 1.6, alpha: 0.6 });
    PAINT.ink(c, tr, 2.5);
  }
  // meadow ground and grass strokes
  const ground = new Path2D(`M0 ${h * 0.62}H${w}V${h}H0Z`);
  PAINT.wash(c, ground, '#9aa35f', 0.55);
  c.save();
  c.strokeStyle = HC.ink;
  c.globalAlpha = 0.35;
  for (let i = 0; i < 260; i++) {
    const x = hash(i * 1.3) * w, y = h * 0.64 + hash(i * 2.1) * h * 0.34;
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + (hash(i * 4) - 0.5) * 10, y - 14 - hash(i) * 14);
    c.stroke();
  }
  c.restore();
  PAINT.vignette(c, w, h, 0.5);
}

/**
 * the show hall (v3 D): a great exhibition hall of iron and glass, hand-tinted engraving. A glazed barrel vault on
 * iron ribs runs back to a bright fan window; galleries on columns down both sides, gas globes along them, prize
 * banners hanging from the ribs, the crowd packed in tiered stands at the foot, bunting across the front
 * (sweep 7: it was pale tent stripes and bunting). SHOW_HALL holds the layout.
 */
const SHOW_HALL = { vx: 0.5, vy: 0.42, ribs: 9, near: 1.25, far: 0.2, spring: 0.62, floor: 0.8, crowdRows: 7 };
export function showHall(c: CanvasRenderingContext2D, w: number, h: number) {
  const S = SHOW_HALL;
  PAINT.ground(c, w, h, 14);
  const vx = w * S.vx, vy = h * S.vy;
  // an arch at depth scale k: half-width and its springing line
  const arch = (k: number) => ({ a: w * 0.42 * k, y: vy + (h * S.spring - vy) * k, b: h * 0.5 * k });
  const archPath = (k: number) => {
    const { a, y, b } = arch(k);
    const p = new Path2D();
    p.ellipse(vx, y, a, b, 0, Math.PI, Math.PI * 2);
    return p;
  };
  // the vault: dusk through the glass, slate blue over everything above the gallery floor, warm toward the far end
  const vault = new Path2D(`M0 0H${w}V${h * S.floor}H0Z`);
  PAINT.wash(c, vault, '#34425a', 0.95);
  PAINT.wash(c, vault, '#2a3448', 0.5);
  const glow = c.createRadialGradient(vx, vy, 0, vx, vy, w * 0.36);
  glow.addColorStop(0, 'rgba(255,232,186,0.95)');
  glow.addColorStop(0.3, 'rgba(240,200,140,0.5)');
  glow.addColorStop(1, 'rgba(240,200,140,0)');
  c.fillStyle = glow;
  c.fillRect(0, 0, w, h);
  // the far end: a fan window, its glazing bars radiating from the sill
  {
    const { a, y, b } = arch(S.far);
    const fan = new Path2D();
    fan.ellipse(vx, y, a, b, 0, Math.PI, Math.PI * 2);
    fan.closePath();
    PAINT.wash(c, fan, '#fff1cf', 0.7);
    c.save();
    c.strokeStyle = HC.ink;
    c.globalAlpha = 0.55;
    c.lineWidth = 2;
    for (let i = 1; i < 12; i++) {
      const th = Math.PI + (i / 12) * Math.PI;
      c.beginPath();
      c.moveTo(vx, y);
      c.lineTo(vx + Math.cos(th) * a, y + Math.sin(th) * b);
      c.stroke();
    }
    for (const r of [0.35, 0.7]) {
      c.beginPath();
      c.ellipse(vx, y, a * r, b * r, 0, Math.PI, Math.PI * 2);
      c.stroke();
    }
    c.restore();
    PAINT.ink(c, fan, 4);
  }
  // the glazing: bars running back along the vault (from each near rib point to the far arch), catching the light
  c.save();
  c.strokeStyle = '#c9b48a';
  for (let i = 1; i < 26; i++) {
    const th = Math.PI + (i / 26) * Math.PI;
    const n = arch(S.near), f = arch(S.far);
    c.globalAlpha = 0.5;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(vx + Math.cos(th) * f.a, f.y + Math.sin(th) * f.b);
    c.lineTo(vx + Math.cos(th) * n.a, n.y + Math.sin(th) * n.b);
    c.stroke();
  }
  c.restore();
  // engraved shade in the vault's crown and sides (darker away from the far light)
  PAINT.hatch(c, new Path2D(`M0 0H${w}V${h * 0.16}H0Z`), { angle: 0.12, gap: 7, width: 1.2, alpha: 0.35 });
  for (const sd of [-1, 1]) {
    const side = new Path2D();
    side.moveTo(vx + sd * w * 0.5, 0);
    side.lineTo(vx + sd * arch(S.far).a, arch(S.far).y - arch(S.far).b * 0.6);
    side.lineTo(vx + sd * arch(S.far).a, arch(S.far).y);
    side.lineTo(vx + sd * w * 0.5, h * S.spring);
    side.closePath();
    PAINT.hatch(c, side, { angle: sd * 0.9, gap: 8, width: 1.3, alpha: 0.3 });
  }
  // the ribs: iron arches, thicker as they come near, each with a lattice girder (two curves and a zigzag)
  for (let r = 0; r < S.ribs; r++) {
    const k = S.far * Math.pow(S.near / S.far, (r + 1) / S.ribs);
    const { a, y, b } = arch(k);
    const th0 = 2.2 + 6 * k;
    c.save();
    c.strokeStyle = '#2a2622';
    c.lineWidth = th0;
    c.beginPath();
    c.ellipse(vx, y, a, b, 0, Math.PI, Math.PI * 2);
    c.stroke();
    c.lineWidth = th0 * 0.5;
    c.beginPath();
    c.ellipse(vx, y, a * 0.965, b * 0.95, 0, Math.PI, Math.PI * 2);
    c.stroke();
    c.lineWidth = Math.max(1, th0 * 0.25);
    c.globalAlpha = 0.8;
    c.beginPath();
    const n = 40;
    for (let i = 0; i <= n; i++) {
      const th = Math.PI + (i / n) * Math.PI;
      const f = i % 2 ? 0.965 : 1;
      const px = vx + Math.cos(th) * a * f, py = y + Math.sin(th) * b * (i % 2 ? 0.95 : 1);
      if (i === 0) c.moveTo(px, py);
      else c.lineTo(px, py);
    }
    c.stroke();
    c.restore();
    // its columns down to the gallery floor, and a gas globe on a bracket at each
    for (const sd of [-1, 1]) {
      const x = vx + sd * a;
      const yb = vy + (h * S.floor - vy) * Math.min(1, k * 1.05);
      c.fillStyle = '#2a2622';
      c.fillRect(x - th0 * 0.9, y, th0 * 1.8, yb - y);
      const gy = y + (yb - y) * 0.25;
      const gx = x - sd * 14 * k * 3;
      const gl = c.createRadialGradient(gx, gy, 0, gx, gy, 46 * k * 2);
      gl.addColorStop(0, 'rgba(255,236,190,0.95)');
      gl.addColorStop(0.25, 'rgba(255,220,150,0.5)');
      gl.addColorStop(1, 'rgba(255,220,150,0)');
      c.fillStyle = gl;
      c.beginPath();
      c.arc(gx, gy, 46 * k * 2, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#fff6e0';
      c.beginPath();
      c.arc(gx, gy, 6 * k * 2, 0, Math.PI * 2);
      c.fill();
    }
  }
  // the galleries: a rail and a balustrade at the springing, receding to the far end on each side
  for (const sd of [-1, 1]) {
    const n = arch(S.near), f = arch(S.far);
    for (const dy of [0, 0.07]) {
      c.save();
      c.strokeStyle = '#2a2622';
      c.lineWidth = dy ? 2 : 5;
      c.beginPath();
      c.moveTo(vx + sd * n.a, n.y + h * dy * S.near);
      c.lineTo(vx + sd * f.a, f.y + h * dy * S.far);
      c.stroke();
      c.restore();
    }
    const bal = new Path2D();
    bal.moveTo(vx + sd * n.a, n.y);
    bal.lineTo(vx + sd * f.a, f.y);
    bal.lineTo(vx + sd * f.a, f.y + h * 0.07 * S.far);
    bal.lineTo(vx + sd * n.a, n.y + h * 0.07 * S.near);
    bal.closePath();
    PAINT.hatch(c, bal, { angle: Math.PI / 2, gap: 9, width: 1.4, alpha: 0.5 });
  }
  // prize banners hanging from the nearer ribs, in the show's colours
  const cols = ['#8a1c1c', '#1d3f8f', '#a07a2a'];
  for (let r = S.ribs - 5; r < S.ribs - 1; r++) {
    const k = S.far * Math.pow(S.near / S.far, (r + 1) / S.ribs);
    const { a, y, b } = arch(k);
    for (const sd of [-1, 1]) {
      const th = sd < 0 ? Math.PI * 1.28 : Math.PI * 1.72;
      const x = vx + Math.cos(th) * a, y0 = y + Math.sin(th) * b;
      const bw = 34 * k, bh = 150 * k;
      const ban = new Path2D(`M${x - bw} ${y0}H${x + bw}V${y0 + bh}L${x} ${y0 + bh * 0.82}L${x - bw} ${y0 + bh}Z`);
      PAINT.wash(c, ban, cols[(r + (sd > 0 ? 1 : 0)) % 3], 0.85);
      PAINT.hatch(c, ban, { angle: Math.PI / 2, gap: 6, width: 1, alpha: 0.25 });
      PAINT.ink(c, ban, 2 * k + 1);
      c.save();
      c.strokeStyle = HC.gilt;
      c.lineWidth = 2.5 * k;
      c.strokeRect(x - bw * 0.7, y0 + bh * 0.12, bw * 1.4, bh * 0.5);
      c.restore();
    }
  }
  // the floor of the hall, receding (boards toward the far end), darker toward us
  const floor = new Path2D(`M0 ${h * S.floor}H${w}V${h}H0Z`);
  // (the floor runs between the galleries' feet: at depth k a wall's foot is at x = vx ± 0.42 w k, y = fy(k))
  const fy = (k: number) => vy + (h * S.floor - vy) * k;
  const fFar = arch(S.far);
  const yFar = fy(S.far);
  // the far end wall under the fan window, lit, with the hall's far doorway
  const farWall = new Path2D(`M${vx - fFar.a} ${fFar.y}H${vx + fFar.a}V${yFar}H${vx - fFar.a}Z`);
  PAINT.wash(c, farWall, '#b08a58', 0.9);
  const door = new Path2D();
  door.moveTo(vx - fFar.a * 0.22, yFar);
  door.lineTo(vx - fFar.a * 0.22, yFar - (yFar - fFar.y) * 0.55);
  door.ellipse(vx, yFar - (yFar - fFar.y) * 0.55, fFar.a * 0.22, fFar.a * 0.22, 0, Math.PI, Math.PI * 2);
  door.lineTo(vx + fFar.a * 0.22, yFar);
  door.closePath();
  PAINT.wash(c, door, '#fff0c8', 0.95);
  PAINT.ink(c, door, 2);
  PAINT.ink(c, farWall, 3);
  const hallFloor = new Path2D();
  hallFloor.moveTo(vx - fFar.a, yFar);
  hallFloor.lineTo(vx + fFar.a, yFar);
  hallFloor.lineTo(vx + w * 0.42, h * S.floor);
  hallFloor.lineTo(vx - w * 0.42, h * S.floor);
  hallFloor.closePath();
  PAINT.wash(c, hallFloor, '#7a5634', 0.95);
  const pool = c.createRadialGradient(vx, yFar, 0, vx, yFar, w * 0.3);
  pool.addColorStop(0, 'rgba(255,226,170,0.55)');
  pool.addColorStop(1, 'rgba(255,226,170,0)');
  c.fillStyle = pool;
  c.fill(hallFloor);
  c.save();
  c.clip(hallFloor);
  c.strokeStyle = HC.ink;
  c.globalAlpha = 0.3;
  c.lineWidth = 1.4;
  for (let i = -12; i <= 12; i++) {
    c.beginPath();
    c.moveTo(vx + (i / 12) * fFar.a, yFar);
    c.lineTo(vx + (i / 12) * w * 0.42, h * S.floor);
    c.stroke();
  }
  c.restore();
  // the red carpet down the aisle to the far end, gilt-edged
  {
    const run = new Path2D();
    run.moveTo(vx - fFar.a * 0.16, yFar);
    run.lineTo(vx + fFar.a * 0.16, yFar);
    run.lineTo(vx + w * 0.11, h * S.floor);
    run.lineTo(vx - w * 0.11, h * S.floor);
    run.closePath();
    PAINT.wash(c, run, '#8a1c1c', 0.9);
    PAINT.hatch(c, run, { angle: Math.PI / 2, gap: 7, width: 1.2, alpha: 0.3 });
    PAINT.ink(c, run, 3, HC.gilt);
  }
  // the exhibitors' stands under the galleries, receding: a booth each side between the columns, a striped awning,
  // and its exhibit glowing on the counter (drawn far to near)
  const cols3 = ['#8a1c1c', '#1d3f8f', '#a07a2a'];
  for (let r = 0; r < S.ribs - 1; r++) {
    const k0 = S.far * Math.pow(S.near / S.far, (r + 1) / S.ribs);
    const k1 = S.far * Math.pow(S.near / S.far, (r + 2) / S.ribs);
    const k = (k0 + k1) / 2;
    if (k > 0.95) break;
    for (const sd of [-1, 1]) {
      const fyk = fy(k);
      const xo = vx + sd * w * 0.42 * k * 0.86;
      const bw = w * 0.42 * (k1 - k0) * 0.8;
      const bh = h * 0.13 * k;
      const x0 = sd < 0 ? xo : xo - bw;
      const booth = new Path2D(`M${x0} ${fyk}V${fyk - bh * 0.55}H${x0 + bw}V${fyk}Z`);
      PAINT.wash(c, booth, '#4a3020', 0.95);
      PAINT.ink(c, booth, 1.5 + 2 * k);
      // the awning: a striped valance
      const n = 6;
      for (let i = 0; i < n; i++) {
        const a = new Path2D(`M${x0 + (i / n) * bw} ${fyk - bh}H${x0 + ((i + 1) / n) * bw}V${fyk - bh * 0.78}L${x0 + ((i + 0.5) / n) * bw} ${fyk - bh * 0.72}L${x0 + (i / n) * bw} ${fyk - bh * 0.78}Z`);
        c.fillStyle = i % 2 ? '#efe2c2' : cols3[(r + (sd > 0 ? 1 : 0)) % 3];
        c.fill(a);
      }
      PAINT.ink(c, new Path2D(`M${x0} ${fyk - bh}H${x0 + bw}`), 1 + 2 * k);
      // its posts, and the exhibit on the counter: a small glow
      c.fillStyle = '#2a2622';
      c.fillRect(x0, fyk - bh, 2 + 3 * k, bh);
      c.fillRect(x0 + bw - 2 - 3 * k, fyk - bh, 2 + 3 * k, bh);
      const ex = x0 + bw / 2, ey = fyk - bh * 0.62;
      const gl = c.createRadialGradient(ex, ey, 0, ex, ey, bw * 0.4);
      gl.addColorStop(0, 'rgba(255,236,196,0.9)');
      gl.addColorStop(1, 'rgba(255,236,196,0)');
      c.fillStyle = gl;
      c.fillRect(ex - bw * 0.4, ey - bw * 0.4, bw * 0.8, bw * 0.8);
    }
  }
  // the crowd in the stands: rows of heads and shoulders, hats and bonnets, rising from the front
  PAINT.wash(c, floor, '#3a2414', 0.9);
  for (let row = 0; row < S.crowdRows; row++) {
    const y = h * S.floor + 14 + row * (h * (1 - S.floor) / S.crowdRows);
    const sc = 0.7 + row * 0.09;
    const step = 30 * sc;
    for (let x = -10 + (row % 2) * step * 0.5; x < w + 20; x += step * (0.85 + hash(row * 31 + x) * 0.3)) {
      const hx = x + (hash(x * 0.7 + row) - 0.5) * 6;
      const hy = y - 22 * sc + (hash(x * 1.3 + row) - 0.5) * 6;
      c.fillStyle = row % 2 ? '#1f140c' : '#26180e';
      c.beginPath();
      c.ellipse(hx, y + 6 * sc, 15 * sc, 16 * sc, 0, Math.PI, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.arc(hx, hy, 8 * sc, 0, Math.PI * 2);
      c.fill();
      const hat = hash(x * 2.9 + row * 7);
      if (hat < 0.3) {
        // a top hat
        c.fillRect(hx - 6 * sc, hy - 20 * sc, 12 * sc, 14 * sc);
        c.fillRect(hx - 10 * sc, hy - 7 * sc, 20 * sc, 3 * sc);
      } else if (hat < 0.5) {
        // a bonnet
        c.beginPath();
        c.ellipse(hx, hy - 4 * sc, 12 * sc, 7 * sc, 0, Math.PI, Math.PI * 2);
        c.fill();
      }
      // the gaslight catching a cheek and a shoulder
      c.fillStyle = 'rgba(240,200,140,0.18)';
      c.beginPath();
      c.arc(hx + 3 * sc, hy - 2 * sc, 3 * sc, 0, Math.PI * 2);
      c.fill();
    }
  }
  PAINT.hatch(c, floor, { angle: 0.3, gap: 6, width: 1, alpha: 0.25 });
  // bunting across the front, two swags
  for (let row = 0; row < 2; row++) {
    const y0 = h * (0.08 + row * 0.1);
    const n = 18;
    for (let i = 0; i < n; i++) {
      const sag = (u: number) => Math.sin(u * Math.PI) * 50;
      const x = (i / n) * w + row * 28;
      c.beginPath();
      c.moveTo(x, y0 + sag(i / n));
      c.lineTo(x + w / n, y0 + sag((i + 1) / n));
      c.lineTo(x + w / n / 2, y0 + sag((i + 0.5) / n) + 58);
      c.closePath();
      c.fillStyle = cols[(i + row) % 3];
      c.globalAlpha = 0.85;
      c.fill();
      c.globalAlpha = 1;
      c.strokeStyle = HC.ink;
      c.lineWidth = 2;
      c.stroke();
    }
    c.save();
    c.strokeStyle = HC.ink;
    c.lineWidth = 2.5;
    c.beginPath();
    for (let i = 0; i <= 36; i++) {
      const u = i / 36;
      const x = u * w + row * 28;
      const y = y0 + Math.sin(u * Math.PI) * 50;
      if (i === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.stroke();
    c.restore();
  }
  PAINT.vignette(c, w, h, 0.6);
}
