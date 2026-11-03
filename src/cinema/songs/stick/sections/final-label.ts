import { PS } from '../palette.ts';

/**
 * A codex label for the final's board (builder D, sweep 7): a slip of cut paper with the name inked on it, as the
 * film's own boards and labels print their words (br2's stake labels, the ladder's placards): a Big Shoulders title in
 * ink, a cochineal rule, a Fraunces italic gloss. 'light' is amate with ink type (what we know: THE LIT CIRCLE),
 * 'dark' is ink-black paper with cotton type (what we don't: THE BOARD, as br2's THE BRAIN). Its leader is a pen line
 * from a hand-inked ring or dot on what it names. It replaces the generic HUD callout (a mono label in a filled box,
 * a ring with tick marks), which read as an interface laid over the painted board.
 *
 * Draws on the HUD canvas (design units). Words come from copy.ts FINAL; this only draws.
 */
export interface PaperLabelOpts {
  label: string;
  sub?: string;
  /** opacity 0..1 */
  a: number;
  /** the point it names (design units) */
  x: number;
  y: number;
  /** where the leader ends (design units): the slip sits beyond it, on that side of the point */
  lx: number;
  ly: number;
  tone: 'light' | 'dark';
  /** type scale: 1 = a 17 px title */
  k: number;
  /** a hand-inked ring round the point (radius, design units); 0 = a dot */
  ring?: number;
  /** the leader's and ring's colour (default: amate light, which reads on the night board) */
  pen?: string;
}

/** the label's sizes at k = 1 (design px) */
const TITLE_PX = 17;
const SUB_PX = 12;
const PAD = 9;
/** labels keep this fraction of the frame's shorter side clear of every edge (hud.ts's CALLOUT_SAFE) */
const SAFE = 0.059;

const papers: Partial<Record<'light' | 'dark', HTMLCanvasElement>> = {};
/** a tileable paper (fibres and mottling), drawn once per tone */
function paper(tone: 'light' | 'dark') {
  const have = papers[tone];
  if (have) return have;
  const S = 256;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const g = cv.getContext('2d')!;
  g.fillStyle = tone === 'light' ? PS.amateLight : '#1C150F';
  g.fillRect(0, 0, S, S);
  let seed = tone === 'light' ? 11 : 29;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 26; i++) {
    const x = rnd() * S;
    const y = rnd() * S;
    const r = 20 + rnd() * 60;
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    grd.addColorStop(0, tone === 'light' ? (rnd() < 0.5 ? 'rgba(142,107,62,0.12)' : 'rgba(255,236,190,0.14)') : rnd() < 0.5 ? 'rgba(120,90,55,0.16)' : 'rgba(0,0,0,0.25)');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd;
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) g.fillRect(x - r + ox, y - r + oy, 2 * r, 2 * r);
  }
  for (let i = 0; i < 260; i++) {
    const x = rnd() * S;
    const y = rnd() * S;
    const l = 6 + rnd() * 30;
    const a = (rnd() - 0.5) * 0.9 + (rnd() < 0.5 ? 0 : Math.PI / 2);
    g.strokeStyle = tone === 'light' ? (rnd() < 0.5 ? 'rgba(142,107,62,0.2)' : 'rgba(255,240,205,0.22)') : rnd() < 0.5 ? 'rgba(160,122,78,0.18)' : 'rgba(0,0,0,0.3)';
    g.lineWidth = 0.5 + rnd() * 1.2;
    for (const ox of [-S, 0, S])
      for (const oy of [-S, 0, S]) {
        g.beginPath();
        g.moveTo(x + ox, y + oy);
        g.quadraticCurveTo(x + ox + Math.cos(a) * l * 0.5 + (rnd() - 0.5) * 4, y + oy + Math.sin(a) * l * 0.5 + (rnd() - 0.5) * 4, x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l);
        g.stroke();
      }
  }
  papers[tone] = cv;
  return cv;
}

/** a word's seed (so each slip's cut edge is its own and holds still) */
const seedOf = (s: string) => [...s].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 9973, 7);

/** the slip's outline: a rectangle with a cut edge's small wobble */
function slipPath(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, seed: number, k: number) {
  const wob = (i: number, f: number) => Math.sin(i * 1.7 + seed * f) * 0.9 * k + Math.sin(i * 0.53 + seed) * 0.6 * k;
  const n = 12;
  c.beginPath();
  for (let i = 0; i <= n; i++) c[i ? 'lineTo' : 'moveTo'](x + (w * i) / n, y + wob(i, 0.3));
  for (let i = 1; i <= 4; i++) c.lineTo(x + w + wob(i + 20, 0.7), y + (h * i) / 4);
  for (let i = n - 1; i >= 0; i--) c.lineTo(x + (w * i) / n, y + h + wob(i + 40, 1.1));
  for (let i = 3; i >= 1; i--) c.lineTo(x + wob(i + 60, 1.3), y + (h * i) / 4);
  c.closePath();
}

/** a pen circle: a little uneven, the stroke's ends overlapping as a hand closes a ring */
function penRing(c: CanvasRenderingContext2D, x: number, y: number, r: number, seed: number) {
  c.beginPath();
  const n = 72;
  for (let i = 0; i <= n + 4; i++) {
    const th = (i / n) * Math.PI * 2 + seed;
    const rr = r * (1 + 0.018 * Math.sin(3 * th + seed) + 0.01 * Math.sin(7 * th));
    c[i ? 'lineTo' : 'moveTo'](x + Math.cos(th) * rr, y + Math.sin(th) * rr);
  }
  c.stroke();
}

export function paperLabel(c: CanvasRenderingContext2D, o: PaperLabelOpts) {
  if (o.a <= 0.01) return;
  const k = o.k;
  const seed = seedOf(o.label);
  const dark = o.tone === 'dark';
  const ink = dark ? PS.cotton : PS.ink;
  const pen = o.pen ?? '#F1E3C2';
  const tPx = Math.round(TITLE_PX * k);
  const sPx = Math.round(SUB_PX * k);
  const pad = PAD * k;
  c.save();
  c.globalAlpha = Math.min(1, o.a);
  type Ctx = CanvasRenderingContext2D & { letterSpacing?: string };
  c.font = `800 ${tPx}px "Big Shoulders Display"`;
  (c as Ctx).letterSpacing = `${(tPx * 0.04).toFixed(1)}px`;
  const tw = c.measureText(o.label).width;
  (c as Ctx).letterSpacing = '0px';
  c.font = `italic 500 ${sPx}px "Fraunces"`;
  const sw = o.sub ? c.measureText(o.sub).width : 0;
  const w = Math.max(tw, sw) + pad * 2;
  const h = tPx * 0.95 + (o.sub ? sPx * 1.5 : 0) + pad * 1.3;
  // the frame in design units (the HUD draws under the cinema's scale transform)
  const tf = c.getTransform();
  const Wc = c.canvas.width / (Math.abs(tf.a) || 1);
  const Hc = c.canvas.height / (Math.abs(tf.d) || 1);
  const m = Math.round(Math.min(Wc, Hc) * SAFE);
  let right = o.lx >= o.x;
  const gapX = 6 * k;
  const fits = (rt: boolean) => (rt ? o.lx + gapX + w <= Wc - m : o.lx - gapX - w >= m);
  if (!fits(right) && fits(!right)) right = !right;
  let bx = right ? o.lx + gapX : o.lx - gapX - w;
  bx = Math.min(Math.max(bx, m), Wc - m - w);
  let by = o.ly - h * 0.5;
  by = Math.min(Math.max(by, m), Hc - m - h);
  // the pen: a ring (or a dot) on the thing named, a line to the slip's near edge
  c.strokeStyle = pen;
  c.fillStyle = pen;
  c.lineWidth = 1.6 * Math.max(1, k * 0.75);
  c.lineCap = 'round';
  const r = o.ring ?? 0;
  if (r > 0) penRing(c, o.x, o.y, r, seed * 0.01);
  else {
    c.beginPath();
    c.arc(o.x, o.y, 3.2 * k, 0, Math.PI * 2);
    c.fill();
  }
  const ex = right ? bx : bx + w;
  const ey = by + h * 0.5;
  const ang = Math.atan2(ey - o.y, ex - o.x);
  const sx = o.x + Math.cos(ang) * (r > 0 ? r : 3.2 * k);
  const sy = o.y + Math.sin(ang) * (r > 0 ? r : 3.2 * k);
  // a hand's line bows a little
  const mx = (sx + ex) / 2 - (ey - sy) * 0.06;
  const my = (sy + ey) / 2 + (ex - sx) * 0.06;
  c.beginPath();
  c.moveTo(sx, sy);
  c.quadraticCurveTo(mx, my, ex, ey);
  c.stroke();
  // the slip: a soft shadow, the paper, an ink contour
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.5)';
  c.shadowBlur = 9 * k;
  c.shadowOffsetY = 2.5 * k;
  slipPath(c, bx, by, w, h, seed, k);
  c.fillStyle = dark ? '#1C150F' : PS.amateLight;
  c.fill();
  c.restore();
  slipPath(c, bx, by, w, h, seed, k);
  const pat = c.createPattern(paper(o.tone), 'repeat');
  if (pat) {
    c.save();
    c.fillStyle = pat;
    c.fill();
    c.restore();
  }
  c.lineWidth = 1.5 * Math.max(1, k * 0.7);
  c.strokeStyle = dark ? 'rgba(227,201,149,0.55)' : PS.ink;
  c.lineJoin = 'round';
  slipPath(c, bx, by, w, h, seed, k);
  c.stroke();
  // the words: the title inked (a faint bleed under it), a cochineal rule, the gloss
  c.textAlign = 'left';
  c.textBaseline = 'alphabetic';
  const tx = bx + pad;
  const ty = by + pad * 0.6 + tPx * 0.86;
  c.font = `800 ${tPx}px "Big Shoulders Display"`;
  (c as Ctx).letterSpacing = `${(tPx * 0.04).toFixed(1)}px`;
  c.fillStyle = dark ? 'rgba(239,231,214,0.18)' : 'rgba(23,17,11,0.22)';
  c.fillText(o.label, tx + 0.8 * k, ty + 0.5 * k);
  c.fillStyle = ink;
  c.fillText(o.label, tx, ty);
  (c as Ctx).letterSpacing = '0px';
  if (o.sub) {
    c.fillStyle = PS.cochineal;
    c.fillRect(tx, ty + tPx * 0.16, tw * 0.94, Math.max(1.5, 1.4 * k));
    c.font = `italic 500 ${sPx}px "Fraunces"`;
    c.fillStyle = dark ? 'rgba(239,231,214,0.88)' : 'rgba(23,17,11,0.88)';
    c.fillText(o.sub, tx, ty + tPx * 0.16 + sPx * 1.3);
  }
  c.restore();
}
