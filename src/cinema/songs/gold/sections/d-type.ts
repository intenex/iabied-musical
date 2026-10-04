import type { GdPage, Scale } from '../../../heroes/gd-book.ts';
import { INKC } from '../../../heroes/gd-book.ts';
import { burin, keyline, h1, type P2 } from './d-art.ts';

/**
 * Builder D's book typography (letterpress on gd-book's pages): running heads and folios, justified body text
 * that flows round a historiated initial (the size found by fitting the text to its boxes; never a fixed size),
 * catchwords and signatures at the foot, printer's rules and fleurons. Page cm (gd-book's page frame).
 */

const FAMILY = 'Fraunces';
const font = (size: number, o: { italic?: boolean; weight?: number } = {}) => `${o.italic ? 'italic ' : ''}${o.weight ?? 430} ${size}px "${FAMILY}"`;

/** a running head (italic, centred) and the folio at the outer corner */
export function furniture(page: GdPage, head: string, folio: string, id: string) {
  page.text(head, { x: -6, y: 15.1, w: 12, h: 0.7 }, { italic: true, size: 0.36, lines: 1, id: `${id}-head` });
  const outer = page.side < 0 ? -9.6 : 7.6;
  page.text(folio, { x: outer, y: 15.1, w: 2, h: 0.7 }, { size: 0.34, align: page.side < 0 ? 'left' : 'right', lines: 1, id: `${id}-folio` });
}

/** the signature mark and catchword at the foot of a page */
export function foot(page: GdPage, sig: string, catchword: string, id: string) {
  if (sig) page.text(sig, { x: -2, y: -14.4, w: 4, h: 0.6 }, { size: 0.32, lines: 1, id: `${id}-sig` });
  if (catchword) page.text(catchword, { x: 5.2, y: -14.4, w: 4.2, h: 0.6 }, { size: 0.34, align: 'right', lines: 1, id: `${id}-catch` });
}

export interface FlowBox {
  /** page cm: left x, top y, width, height */
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Justified letterpress flowed through boxes in order (e.g. beside an initial, then full width below). The size is
 * the largest (≤ maxCap cm cap height) at which every word fits; the last line of the paragraph is set flush left.
 * Returns the size used (cm) and whether it fit.
 */
export function flow(page: GdPage, text: string, boxes: FlowBox[], o: { maxCap: number; minCap?: number; lead?: number; italic?: boolean; weight?: number; ink?: 'black' | 'red' }) {
  const S = page.S;
  const words = text.split(/\s+/).filter(Boolean);
  const lead = o.lead ?? 1.32;
  let fit: { size: number; lines: { words: string[]; x: number; y: number; w: number; last: boolean }[] } | null = null;
  page.draw((c) => {
    const tryAt = (sizePx: number) => {
      c.font = font(sizePx, o);
      const sp = c.measureText(' ').width;
      const lines: { words: string[]; x: number; y: number; w: number; last: boolean }[] = [];
      let wi = 0;
      for (const b of boxes) {
        const lh = sizePx * lead;
        const n = Math.floor(S.s(b.h) / lh + 1e-6);
        for (let li = 0; li < n && wi < words.length; li++) {
          const W = S.s(b.w);
          const cur: string[] = [];
          let w = 0;
          while (wi < words.length) {
            const ww = c.measureText(words[wi]).width;
            const add = cur.length ? sp + ww : ww;
            if (cur.length && w + add > W) break;
            if (!cur.length && ww > W) return null;
            cur.push(words[wi]);
            w += add;
            wi++;
          }
          lines.push({ words: cur, x: S.x(b.x), y: S.y(b.y) + sizePx * 0.95 + li * lh, w: W, last: false });
        }
      }
      if (wi < words.length) return null;
      if (lines.length) lines[lines.length - 1].last = true;
      return lines;
    };
    // cap height ≈ 0.7 of the em
    const maxPx = S.s(o.maxCap) / 0.7;
    const minPx = S.s(o.minCap ?? o.maxCap * 0.5) / 0.7;
    for (let s = maxPx; s >= minPx; s *= 0.97) {
      const l = tryAt(s);
      if (l) {
        fit = { size: s, lines: l };
        break;
      }
    }
    if (!fit) {
      const l = tryAt(minPx);
      fit = { size: minPx, lines: l ?? [] };
    }
    const F = fit;
    c.font = font(F.size, o);
    c.fillStyle = o.ink === 'red' ? INKC.red : INKC.black;
    c.textBaseline = 'alphabetic';
    c.textAlign = 'left';
    for (const L of F.lines) {
      const ws = L.words.map((w) => c.measureText(w).width);
      const tot = ws.reduce((a, b) => a + b, 0);
      const gaps = L.words.length - 1;
      const sp = L.last || gaps === 0 ? c.measureText(' ').width : (L.w - tot) / gaps;
      let x = L.x;
      for (let i = 0; i < L.words.length; i++) {
        // the press: each sort sits a hair off the line
        const jy = (h1(L.y * 0.37 + i * 3.1) - 0.5) * F.size * 0.025;
        c.fillText(L.words[i], x, L.y + jy);
        x += ws[i] + sp;
      }
    }
  });
  return fit;
}

/** a printer's rule: a thick and a thin line (cm) */
export function rule(page: GdPage, x0: number, x1: number, y: number, o: { thick?: number; double?: boolean } = {}) {
  page.draw((c, S) => {
    const t = o.thick ?? 0.035;
    c.fillRect(S.x(x0), S.y(y) - S.s(t) / 2, S.s(x1 - x0), Math.max(1, S.s(t)));
    if (o.double) c.fillRect(S.x(x0), S.y(y - 0.12) - S.s(0.012) / 2, S.s(x1 - x0), Math.max(1, S.s(0.012)));
  });
}

/** a small printer's fleuron (an ivy leaf, the hedera) centred at (x, y), width w (cm) */
export function fleuron(c: CanvasRenderingContext2D, S: Scale, x: number, y: number, w: number) {
  const P = (px: number, py: number): P2 => [S.x(x + px * w), S.y(y + py * w)];
  c.beginPath();
  const leaf: P2[] = [];
  for (let i = 0; i <= 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    const r = 0.32 * (1 - 0.35 * Math.cos(a * 2)) * (1 + 0.25 * Math.sin(a));
    leaf.push(P(Math.cos(a) * r * 0.9, 0.05 + Math.sin(a) * r * 0.75 - 0.08 * Math.cos(a) * Math.cos(a)));
  }
  c.moveTo(leaf[0][0], leaf[0][1]);
  for (const p of leaf) c.lineTo(p[0], p[1]);
  c.fill();
  // the stem curling away
  burin(c, Array.from({ length: 20 }, (_, i) => {
    const t = i / 19;
    return P(0.25 + 0.25 * t, -0.2 - 0.25 * Math.sin(t * 2.4));
  }), S.s(w * 0.06), { taper: 0.4 });
}

/** a headpiece band: an engraved strip of scrolling vine round a central oval cartouche (cm) */
export function headpiece(c: CanvasRenderingContext2D, S: Scale, x0: number, y0: number, x1: number, y1: number, label?: (c: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number) => void) {
  const P = (x: number, y: number): P2 => [S.x(x), S.y(y)];
  const lw = S.s(0.03);
  const cy = (y0 + y1) / 2, hh = (y1 - y0) / 2;
  keyline(c, [P(x0, y0), P(x1, y0), P(x1, y1), P(x0, y1)], S.s(0.05), { lit: 0.2 });
  keyline(c, [P(x0 + 0.12, y0 + 0.12), P(x1 - 0.12, y0 + 0.12), P(x1 - 0.12, y1 - 0.12), P(x0 + 0.12, y1 - 0.12)], S.s(0.018), { lit: 0 });
  // the ground: close horizontal hatching (a dark field the vine stands out of)
  const cx = (x0 + x1) / 2;
  const rx = Math.min(1.6, (x1 - x0) * 0.1), ry = hh * 0.78;
  c.save();
  const clip = new Path2D();
  clip.rect(P(x0 + 0.14, 0)[0], P(0, y1 - 0.14)[1], S.s(x1 - x0 - 0.28), S.s(y1 - y0 - 0.28));
  c.clip(clip);
  for (let y = y0 + 0.16; y < y1 - 0.14; y += 0.075) burin(c, [P(x0, y), P(x1, y)], S.s(0.03), { taper: 0 });
  c.restore();
  // the vine: a wave with spiral tendrils and leaves, spared out of the ground (paper), outlined
  const vine = (sx: number) => {
    const pts: P2[] = [];
    const len = x1 - x0 - 0.3 - rx * 2 - 0.4;
    const half = len / 2;
    for (let i = 0; i <= 120; i++) {
      const t = i / 120;
      const x = cx + sx * (rx + 0.25 + t * half);
      pts.push(P(x, cy + Math.sin(t * Math.PI * 5) * hh * 0.42));
    }
    return pts;
  };
  for (const sx of [-1, 1]) {
    const v = vine(sx);
    c.save();
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#000';
    burin(c, v, S.s(0.22), { taper: 0.05, min: 0.7 });
    // spiral tendrils at each crest
    for (let k = 0; k < 5; k++) {
      const t = (k + 0.25) / 5;
      const i = Math.round(t * 120);
      const [px, py] = v[Math.min(120, i)];
      const dir = k % 2 ? 1 : -1;
      const sp: P2[] = [];
      for (let j = 0; j <= 30; j++) {
        const a = (j / 30) * Math.PI * 2.6;
        const r = S.s(hh * 0.42) * (1 - j / 34);
        sp.push([px + sx * Math.cos(a) * r * 0.9, py + dir * (Math.sin(a) * r * 0.9 - r * 0.9)]);
      }
      burin(c, sp, S.s(0.14), { taper: 0.4, min: 0.3 });
    }
    c.restore();
    // outlines of the spared vine
    burin(c, v.map(([x, y]) => [x, y - S.s(0.11)] as P2), lw, { taper: 0.05 });
    burin(c, v.map(([x, y]) => [x, y + S.s(0.11)] as P2), lw, { taper: 0.05 });
  }
  // the cartouche
  c.save();
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#000';
  c.beginPath();
  c.ellipse(S.x(cx), S.y(cy), S.s(rx), S.s(ry), 0, 0, Math.PI * 2);
  c.fill();
  c.restore();
  keyline(c, Array.from({ length: 60 }, (_, i) => P(cx + Math.cos((i / 60) * 6.283) * rx, cy + Math.sin((i / 60) * 6.283) * ry)), S.s(0.05), { lit: 0.5 });
  keyline(c, Array.from({ length: 60 }, (_, i) => P(cx + Math.cos((i / 60) * 6.283) * (rx - 0.12), cy + Math.sin((i / 60) * 6.283) * (ry - 0.1))), S.s(0.015), { lit: 0 });
  label?.(c, S.x(cx), S.y(cy), S.s(rx), S.s(ry));
}
