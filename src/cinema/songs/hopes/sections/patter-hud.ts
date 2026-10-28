import { HC } from '../palette.ts';

/**
 * HUD for the patter and the interlude (builder D), in the film's own period
 * hand (the same look as builder C's v4-hud.ts tags): a note is a little cream
 * paper TAG (letterpress caps, an italic sub-line, a punched eyelet) hung on a
 * fine thread from the thing it labels; a COUNTER is a woodtype number with its
 * caption; a CAPTION is a letterpress slip. Design units (short side 1080).
 * Everything stays ≥ EDGE px from the frame edge.
 */

export const EDGE = 64;

type C2 = CanvasRenderingContext2D & { letterSpacing?: string };

const roundRect = (c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
  c.beginPath();
  c.moveTo(x + r, y);
  c.lineTo(x + w - r, y);
  c.quadraticCurveTo(x + w, y, x + w, y + r);
  c.lineTo(x + w, y + h - r);
  c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  c.lineTo(x + r, y + h);
  c.quadraticCurveTo(x, y + h, x, y + h - r);
  c.lineTo(x, y + r);
  c.quadraticCurveTo(x, y, x + r, y);
  c.closePath();
};

export interface TagOpts {
  /** 0..1 fade / draw-on */
  a: number;
  /** size (1 = 26 px caps) */
  k?: number;
  /** the labelled point the thread runs to */
  anchor?: { x: number; y: number };
  /** frame size (clamping into the safe area) */
  W: number;
  H: number;
  /** ink of the main line (default letterpress ink); sub-line ink */
  ink?: string;
  subInk?: string;
  tilt?: number;
}

/** a paper tag centred at (x, y); returns its box after clamping */
export function paperTag(c: CanvasRenderingContext2D, x: number, y: number, text: string, sub: string | undefined, o: TagOpts) {
  if (o.a <= 0.01) return null;
  const k = o.k ?? 1;
  const px = Math.round(26 * k);
  const spx = Math.round(18 * k);
  const cc = c as C2;
  c.save();
  c.font = `800 ${px}px "Big Shoulders Display"`;
  cc.letterSpacing = `${(1.5 * k).toFixed(1)}px`;
  const tw = c.measureText(text).width;
  c.font = `italic 500 ${spx}px "Fraunces"`;
  cc.letterSpacing = '0px';
  const sw = sub ? c.measureText(sub).width : 0;
  const padX = 18 * k;
  const eyelet = 22 * k;
  const w = Math.max(tw, sw) + padX * 2 + eyelet;
  const h = (sub ? 66 : 42) * k;
  let bx = x - w / 2;
  let by = y - h / 2;
  bx = Math.min(Math.max(bx, EDGE), o.W - EDGE - w);
  by = Math.min(Math.max(by, EDGE), o.H - EDGE - h);
  c.globalAlpha = Math.min(1, o.a * 1.5);
  if (o.anchor) {
    const ex = o.anchor.x < bx ? bx + eyelet * 0.6 : o.anchor.x > bx + w ? bx + w - 6 : bx + w / 2;
    const ey = o.anchor.y > by + h ? by + h : o.anchor.y < by ? by : by + h / 2;
    c.strokeStyle = 'rgba(236,230,216,0.8)';
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(ex, ey);
    const mx = (ex + o.anchor.x) / 2;
    const my = Math.max(ey, o.anchor.y) + 16;
    const u = Math.min(1, o.a * 1.2);
    // the thread draws out from the tag to the thing
    c.quadraticCurveTo(mx, my, ex + (o.anchor.x - ex) * u, ey + (o.anchor.y - ey) * u);
    c.stroke();
    c.fillStyle = 'rgba(236,230,216,0.9)';
    c.beginPath();
    c.arc(o.anchor.x, o.anchor.y, 3.2 * Math.min(1.4, k), 0, Math.PI * 2);
    if (u >= 1) c.fill();
  }
  c.translate(bx + w / 2, by + h / 2);
  c.rotate(o.tilt ?? 0);
  c.translate(-(bx + w / 2), -(by + h / 2));
  // tag body: cream card with a soft shadow
  c.shadowColor = 'rgba(0,0,0,0.55)';
  c.shadowBlur = 14;
  c.shadowOffsetY = 4;
  c.fillStyle = HC.paper;
  roundRect(c, bx, by, w, h, 6 * k);
  c.fill();
  c.shadowColor = 'transparent';
  c.strokeStyle = 'rgba(22,18,14,0.35)';
  c.lineWidth = 1;
  roundRect(c, bx + 4 * k, by + 4 * k, w - 8 * k, h - 8 * k, 4 * k);
  c.stroke();
  // eyelet
  c.fillStyle = '#7a6a50';
  c.beginPath();
  c.arc(bx + eyelet * 0.6, by + h / 2, 6 * k, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#2a2018';
  c.beginPath();
  c.arc(bx + eyelet * 0.6, by + h / 2, 3 * k, 0, Math.PI * 2);
  c.fill();
  c.textBaseline = 'alphabetic';
  c.textAlign = 'left';
  c.fillStyle = o.ink ?? HC.ink;
  c.font = `800 ${px}px "Big Shoulders Display"`;
  cc.letterSpacing = `${(1.5 * k).toFixed(1)}px`;
  const tx = bx + eyelet + padX * 0.6;
  c.fillText(text, tx, by + (sub ? 32 * k : 30 * k));
  if (sub) {
    c.font = `italic 500 ${spx}px "Fraunces"`;
    cc.letterSpacing = '0px';
    c.fillStyle = o.subInk ?? 'rgba(22,18,14,0.78)';
    c.fillText(sub, tx, by + 54 * k);
  }
  c.restore();
  return { x: bx, y: by, w, h };
}

/** a woodtype counter: a caption over a big number, with a sub-line; (x, y) = top-left (align left) or top-right */
export function counter(c: CanvasRenderingContext2D, x: number, y: number, label: string, value: string, sub: string | undefined, o: { a: number; k?: number; align?: 'left' | 'right' | 'center'; pop?: number; color?: string }) {
  if (o.a <= 0.01) return;
  const k = o.k ?? 1;
  const cc = c as C2;
  c.save();
  c.globalAlpha = Math.min(1, o.a * 1.4);
  c.textAlign = o.align ?? 'left';
  c.textBaseline = 'alphabetic';
  c.shadowColor = 'rgba(0,0,0,0.7)';
  c.shadowBlur = 18;
  c.fillStyle = 'rgba(236,230,216,0.86)';
  c.font = `500 ${Math.round(17 * k)}px "Martian Mono"`;
  cc.letterSpacing = `${(3 * k).toFixed(1)}px`;
  c.fillText(label, x, y + 18 * k);
  const pop = 1 + 0.12 * (o.pop ?? 0);
  c.save();
  c.translate(x, y + 112 * k);
  c.scale(pop, pop);
  c.font = `900 ${Math.round(104 * k)}px "Big Shoulders Display"`;
  cc.letterSpacing = `${(1 * k).toFixed(1)}px`;
  c.fillStyle = o.color ?? HC.paper;
  c.fillText(value, 0, 0);
  c.restore();
  if (sub) {
    c.font = `italic 500 ${Math.round(22 * k)}px "Fraunces"`;
    cc.letterSpacing = '0px';
    c.fillStyle = 'rgba(236,230,216,0.8)';
    c.fillText(sub, x, y + 148 * k);
  }
  c.restore();
}

/** a letterpress caption slip, centred at (x, y): cream paper, ink caps, one or two parts joined by a dot */
export function captionSlip(c: CanvasRenderingContext2D, x: number, y: number, parts: string[], shown: number[], o: { k?: number; W: number }) {
  const a = Math.max(...shown, 0);
  if (a <= 0.01) return;
  const k = o.k ?? 1;
  const cc = c as C2;
  const px = Math.round(54 * k);
  c.save();
  c.font = `900 ${px}px "Big Shoulders Display"`;
  cc.letterSpacing = `${(4 * k).toFixed(1)}px`;
  const sep = '  ·  ';
  const widths = parts.map((p) => c.measureText(p).width);
  const sw = c.measureText(sep).width;
  const total = widths.reduce((s, w) => s + w, 0) + sw * (parts.length - 1);
  const stack = total + 80 * k > o.W - EDGE * 2;
  const padX = 34 * k;
  const lineH = px * 1.05;
  const w = (stack ? Math.max(...widths) : total) + padX * 2;
  const h = (stack ? lineH * parts.length : lineH) + 36 * k;
  const bx = x - w / 2;
  const by = y - h / 2;
  c.globalAlpha = Math.min(1, a * 1.4);
  c.shadowColor = 'rgba(0,0,0,0.6)';
  c.shadowBlur = 22;
  c.shadowOffsetY = 6;
  c.fillStyle = HC.paper;
  c.fillRect(bx, by, w, h);
  c.shadowColor = 'transparent';
  c.strokeStyle = 'rgba(22,18,14,0.8)';
  c.lineWidth = 3 * k;
  c.strokeRect(bx + 9 * k, by + 9 * k, w - 18 * k, h - 18 * k);
  c.lineWidth = 1;
  c.strokeRect(bx + 15 * k, by + 15 * k, w - 30 * k, h - 30 * k);
  c.textBaseline = 'middle';
  c.fillStyle = HC.ink;
  if (stack) {
    c.textAlign = 'center';
    parts.forEach((p, i) => {
      c.globalAlpha = Math.min(1, (shown[i] ?? 0) * 1.4);
      c.fillText(p, x, by + 18 * k + lineH * (i + 0.55));
    });
  } else {
    c.textAlign = 'left';
    let cx = bx + padX;
    parts.forEach((p, i) => {
      c.globalAlpha = Math.min(1, (shown[i] ?? 0) * 1.4);
      c.fillText(p, cx, by + h / 2 + 2 * k);
      cx += widths[i];
      if (i < parts.length - 1) {
        c.globalAlpha = Math.min(1, (shown[i + 1] ?? 0) * 1.4);
        c.fillStyle = HC.stamp;
        c.fillText(sep, cx, by + h / 2 + 2 * k);
        c.fillStyle = HC.ink;
        cx += sw;
      }
    });
  }
  c.restore();
}
