import { hash } from '../../../kit/anim.ts';
import { hatch, inkText, font } from '../../../heroes/hc-art.ts';
import { PAINT } from '../../../heroes/hc-theatre.ts';
import { drawSilhouette } from '../../../heroes/hc-silhouette.ts';
import { HC } from '../palette.ts';
import { V3 } from '../copy.ts';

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

/** the show hall: bunting, a banner GRAND EXHIBITION is the caller's to letter; a pale painted tent */
export function showHall(c: CanvasRenderingContext2D, w: number, h: number) {
  PAINT.ground(c, w, h, 14);
  // tent stripes
  for (let i = 0; i < 14; i++) {
    const x = (i / 14) * w;
    c.fillStyle = i % 2 ? 'rgba(140,40,40,0.3)' : 'rgba(120,90,60,0.12)';
    c.fillRect(x, 0, w / 14, h * 0.8);
  }
  PAINT.hatch(c, new Path2D(`M0 0H${w}V${h * 0.8}H0Z`), { angle: Math.PI / 2, gap: 8, width: 1, alpha: 0.18 });
  // bunting
  for (let row = 0; row < 2; row++) {
    const y0 = h * (0.14 + row * 0.12);
    for (let i = 0; i < 16; i++) {
      const x = (i / 16) * w + row * 30;
      const sag = Math.sin((i / 16) * Math.PI) * 30;
      c.beginPath();
      c.moveTo(x, y0 + sag);
      c.lineTo(x + w / 16, y0 + Math.sin(((i + 1) / 16) * Math.PI) * 30);
      c.lineTo(x + w / 32, y0 + sag + 60);
      c.closePath();
      c.fillStyle = ['#8a1c1c', '#1d3f8f', '#c9a45c'][(i + row) % 3];
      c.globalAlpha = 0.8;
      c.fill();
      c.globalAlpha = 1;
      c.strokeStyle = HC.ink;
      c.lineWidth = 2;
      c.stroke();
    }
  }
  // the floor
  c.fillStyle = '#5a3a20';
  c.fillRect(0, h * 0.8, w, h * 0.2);
  inkText(c, V3.podium.banner, w / 2, h * 0.5, { font: font('display', 900, 120), align: 'center', track: 18, color: '#3a1a10', seed: 99 });
  PAINT.vignette(c, w, h, 0.7);
}
