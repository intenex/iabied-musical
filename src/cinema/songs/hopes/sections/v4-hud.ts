import { HC } from '../palette.ts';

/**
 * HUD for v4 and the chorus (builder C): the film's notes in its own period
 * hand, never sci-fi chrome. A note is a little cream paper TAG (letterpress
 * caps, an italic sub-line, a punched eyelet) hung on a fine thread from the
 * thing it labels (a tracked 3D point); a HAIRLINE is the debunker's dashed
 * vermilion pencil joining two points (the two 0.2% slivers). Design units
 * (short side 1080). Keep everything ≥ 64 px from the frame edge.
 */

export const EDGE = 64;
/** the slate's box (top-left, design units): tags never cover it */
export const SLATE = { w: 400, h: 96 };

/** where the tally's paper tag hangs after v4's verdict (and through the chorus's opening hold), as fractions of the frame */
export const TALLY_TAG = { land: [0.84, 0.34], port: [0.72, 0.3] };

export interface TagOpts {
  /** 0..1 fade/draw-on */
  a: number;
  /** size multiplier (1 = 26 px caps) */
  k?: number;
  /** the point the thread runs to (the labelled thing) */
  anchor?: { x: number; y: number };
  /** tag body colour */
  paper?: string;
  /** ink colour of the main line */
  ink?: string;
  /** tilt of the tag (radians) */
  tilt?: number;
  /** frame size for edge clamping */
  W: number;
  H: number;
}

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

/** a paper tag centred at (x, y); returns its box (after clamping into the safe area) */
export function paperTag(c: CanvasRenderingContext2D, x: number, y: number, text: string, sub: string | undefined, o: TagOpts) {
  if (o.a <= 0.01) return null;
  const k = o.k ?? 1;
  const px = Math.round(26 * k);
  const spx = Math.round(17 * k);
  c.save();
  c.font = `800 ${px}px "Big Shoulders Display"`;
  (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${(1.5 * k).toFixed(1)}px`;
  const tw = c.measureText(text).width;
  c.font = `italic 500 ${spx}px "Fraunces"`;
  (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '0px';
  const sw = sub ? c.measureText(sub).width : 0;
  const padX = 18 * k;
  const eyelet = 22 * k;
  const w = Math.max(tw, sw) + padX * 2 + eyelet;
  const h = (sub ? 64 : 42) * k;
  let bx = x - w / 2;
  let by = y - h / 2;
  bx = Math.min(Math.max(bx, EDGE), o.W - EDGE - w);
  by = Math.min(Math.max(by, EDGE), o.H - EDGE - h);
  // keep clear of the film's slate (top-left)
  if (bx < SLATE.w && by < SLATE.h) by = SLATE.h;
  const pop = 0.85 + 0.15 * Math.min(1, o.a * 1.4);
  c.globalAlpha = Math.min(1, o.a * 1.5);
  // the thread
  if (o.anchor) {
    const ex = bx + eyelet * 0.6;
    const ey = by + h / 2;
    c.strokeStyle = 'rgba(236,230,216,0.75)';
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(ex, ey);
    const mx = (ex + o.anchor.x) / 2;
    const my = Math.max(ey, o.anchor.y) + 18;
    c.quadraticCurveTo(mx, my, o.anchor.x, o.anchor.y);
    c.stroke();
    c.fillStyle = 'rgba(236,230,216,0.9)';
    c.beginPath();
    c.arc(o.anchor.x, o.anchor.y, 3.2, 0, Math.PI * 2);
    c.fill();
  }
  c.translate(bx + w / 2, by + h / 2);
  c.rotate(o.tilt ?? -0.03);
  c.scale(pop, pop);
  c.translate(-(bx + w / 2), -(by + h / 2));
  // the tag: a card with clipped corners on the eyelet end, a soft drop shadow
  c.shadowColor = 'rgba(0,0,0,0.55)';
  c.shadowBlur = 14;
  c.shadowOffsetY = 4;
  c.fillStyle = o.paper ?? HC.paper;
  c.beginPath();
  const cut = 12 * k;
  c.moveTo(bx + cut, by);
  c.lineTo(bx + w, by);
  c.lineTo(bx + w, by + h);
  c.lineTo(bx + cut, by + h);
  c.lineTo(bx, by + h - cut);
  c.lineTo(bx, by + cut);
  c.closePath();
  c.fill();
  c.shadowColor = 'transparent';
  // a thin ruled border, the eyelet
  c.strokeStyle = 'rgba(22,18,14,0.55)';
  c.lineWidth = 1;
  roundRect(c, bx + 5 * k, by + 5 * k, w - 10 * k, h - 10 * k, 3);
  c.stroke();
  c.fillStyle = '#5a4630';
  c.beginPath();
  c.arc(bx + eyelet * 0.6, by + h / 2, 5 * k, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = o.paper ?? HC.paper;
  c.beginPath();
  c.arc(bx + eyelet * 0.6, by + h / 2, 2.4 * k, 0, Math.PI * 2);
  c.fill();
  // text
  c.fillStyle = o.ink ?? HC.ink;
  c.font = `800 ${px}px "Big Shoulders Display"`;
  (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${(1.5 * k).toFixed(1)}px`;
  c.textBaseline = 'alphabetic';
  c.fillText(text, bx + eyelet + padX * 0.6, by + (sub ? 31 : 30) * k);
  if (sub) {
    c.font = `italic 500 ${spx}px "Fraunces"`;
    (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '0px';
    c.fillStyle = 'rgba(22,18,14,0.78)';
    c.fillText(sub, bx + eyelet + padX * 0.6, by + 52 * k);
  }
  c.restore();
  return { x: bx, y: by, w, h };
}

/** the debunker's dashed vermilion pencil from a to b (drawn on over `draw` 0..1), with a label at the middle */
export function hairline(c: CanvasRenderingContext2D, a: { x: number; y: number }, b: { x: number; y: number }, label: string, o: { labelX?: number; a: number; draw: number; k?: number; lift?: number; labelAt?: number }) {
  if (o.a <= 0.01) return;
  const k = o.k ?? 1;
  c.save();
  c.globalAlpha = o.a;
  const lift = o.lift ?? 90 * k;
  const mx = (a.x + b.x) / 2;
  const my = Math.min(a.y, b.y) - lift;
  // a quadratic arc; draw it on with the dash offset trick (sampled polyline)
  const N = 48;
  const n = Math.max(1, Math.round(N * Math.min(1, o.draw)));
  c.strokeStyle = '#E04A35';
  c.lineWidth = 2.6 * k;
  c.setLineDash([12 * k, 9 * k]);
  c.lineCap = 'round';
  c.beginPath();
  for (let i = 0; i <= n; i++) {
    const u = i / N;
    const x = (1 - u) * (1 - u) * a.x + 2 * (1 - u) * u * mx + u * u * b.x;
    const y = (1 - u) * (1 - u) * a.y + 2 * (1 - u) * u * my + u * u * b.y;
    if (i === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
  c.stroke();
  c.setLineDash([]);
  for (const p of [a, o.draw >= 1 ? b : null]) {
    if (!p) continue;
    c.beginPath();
    c.arc(p.x, p.y, 6 * k, 0, Math.PI * 2);
    c.stroke();
  }
  if (o.draw > 0.5) {
    const la = Math.min(1, (o.draw - 0.5) * 3);
    c.globalAlpha = o.a * la;
    c.font = `900 ${Math.round(30 * k)}px "Big Shoulders Display"`;
    (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${(3 * k).toFixed(1)}px`;
    c.textAlign = 'center';
    // the label sits on the curve at labelAt (0 = at a, 1 = at b), lifted a little above it
    const u = o.labelAt ?? 0.5;
    const onX = (1 - u) * (1 - u) * a.x + 2 * (1 - u) * u * mx + u * u * b.x;
    const tx = o.labelX ?? onX;
    const ty = (1 - u) * (1 - u) * a.y + 2 * (1 - u) * u * my + u * u * b.y - (u === 0.5 ? 0 : 34 * k);
    if (o.labelX !== undefined) {
      // a label set aside: a dashed tie back to the line
      c.setLineDash([12 * k, 9 * k]);
      c.beginPath();
      c.moveTo(onX, ty - 12 * k);
      c.lineTo(tx, ty - 12 * k);
      c.stroke();
      c.setLineDash([]);
    }
    const tw = c.measureText(label).width;
    c.fillStyle = 'rgba(12,8,6,0.72)';
    // (the plate centred on the caps, the tracking's trailing gap taken off: it sat 4 px low of them)
    const cap = c.measureText('H').actualBoundingBoxAscent;
    c.fillRect(tx - tw / 2 - 14 * k, ty - cap / 2 - 21 * k, tw + 28 * k, 42 * k);
    c.fillStyle = '#FF6A55';
    c.fillText(label, tx + 1.5 * k, ty);
  }
  c.restore();
}
