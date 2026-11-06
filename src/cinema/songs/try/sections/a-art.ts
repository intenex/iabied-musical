import * as THREE from 'three';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { h2, vnoise2, mkCanvas, mkTexture, type Strokes, type PageArtSpace } from '../../../heroes/ft-page.ts';
import { FT } from '../palette.ts';

/**
 * Builder A's art for intro, v1 and pre: the canvases pinned to the page (the
 * 1940 halftone clipping, the cyanotype glider, typed slips, checklists), the
 * pen drawings as stroke lists (page cm), the LESSONS book and the AI's glow.
 * Deterministic (hash, never Math.random). Words come from the callers (copy.ts).
 */

// ---------------------------------------------------------------- typed slips (captions)
/**
 * A typed slip: a strip of cream bond with the caption typewritten on it
 * (Martian Mono, a little uneven ink). w × h in cm at `px` px/cm.
 */
/** `lines`: at most this many lines for the main text (it shrinks to fit rather than leave a one-word line) */
export function slipDraw(text: string, id: string, o: { sub?: string; red?: boolean; lines?: number } = {}) {
  return (c: CanvasRenderingContext2D, W: number, H: number) => {
    c.fillStyle = '#F7F2E2';
    c.fillRect(0, 0, W, H);
    // a torn bottom edge feel: slight darkening
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(120,100,60,0.08)');
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    const pad = H * 0.12;
    const mainH = o.sub ? H * 0.62 : H;
    const r = fitText(c, text, { x: pad, y: pad * 0.6, w: W - 2 * pad, h: mainH - pad * 0.9 }, { id, family: 'Martian Mono', weight: 500, maxSize: H * 0.4, minSize: 10, tracking: 0.02, align: 'left', valign: 'middle', upper: true, lineHeight: 1.18, maxLines: o.lines });
    typeInk(c, r, o.red ? '#A3141A' : '#1C1B1F');
    if (o.sub) {
      const r2 = fitText(c, o.sub, { x: pad, y: mainH, w: W - 2 * pad, h: H - mainH - pad * 0.5 }, { id: `${id}-sub`, family: 'Martian Mono', weight: 400, maxSize: H * 0.2, minSize: 8, tracking: 0.04, align: 'left', valign: 'middle', upper: true });
      typeInk(c, r2, '#2E2C31');
    }
  };
}

/** draw fitted text as typewriter ink: each letter a touch heavier or lighter, a hair off the baseline */
function typeInk(c: CanvasRenderingContext2D, r: ReturnType<typeof fitText>, color: string) {
  c.save();
  c.font = r.font;
  (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${r.tracking}px`;
  c.fillStyle = color;
  r.lines.forEach((ln, li) => {
    let x = ln.x;
    for (let i = 0; i < ln.text.length; i++) {
      const ch = ln.text[i];
      c.globalAlpha = 0.72 + 0.28 * h2(i, li, 7);
      c.fillText(ch, x, ln.y + (h2(i, li, 8) - 0.5) * r.size * 0.05);
      x += c.measureText(ch).width + r.tracking;
    }
  });
  c.restore();
}

// ---------------------------------------------------------------- halftone
/** screen a greyscale canvas into round halftone dots (ink black) on paper; angle 45°, `cell` px */
export function halftone(src: HTMLCanvasElement, cell: number, paper = '#E9E0C8', ink = '#1A1816') {
  const W = src.width, H = src.height;
  const [cv, c] = mkCanvas(W, H);
  c.fillStyle = paper;
  c.fillRect(0, 0, W, H);
  const d = src.getContext('2d')!.getImageData(0, 0, W, H).data;
  c.fillStyle = ink;
  const a = Math.PI / 4, ca = Math.cos(a), sa = Math.sin(a);
  const R = Math.hypot(W, H);
  for (let v = -R; v < R; v += cell)
    for (let u = -R; u < R; u += cell) {
      const x = W / 2 + u * ca - v * sa, y = H / 2 + u * sa + v * ca;
      if (x < -cell || y < -cell || x > W + cell || y > H + cell) continue;
      const xi = Math.min(W - 1, Math.max(0, x | 0)), yi = Math.min(H - 1, Math.max(0, y | 0));
      const lum = d[(yi * W + xi) * 4] / 255;
      const r = (cell / 2) * Math.sqrt(1 - lum) * 1.18;
      if (r < 0.3) continue;
      c.beginPath();
      c.arc(x, y, r, 0, 6.2832);
      c.fill();
    }
  return cv;
}

/** the photo: the Tacoma Narrows bridge twisting in the gale, as a soft greyscale "photograph" */
function bridgePhoto(W: number, H: number) {
  const [cv, c] = mkCanvas(W, H);
  // overcast sky, darker water
  const sky = c.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#CFCFCF');
  sky.addColorStop(0.55, '#E2E2E2');
  sky.addColorStop(0.56, '#6A6A6A');
  sky.addColorStop(1, '#3A3A3A');
  c.fillStyle = sky;
  c.fillRect(0, 0, W, H);
  // far hills
  c.fillStyle = '#9A9A9A';
  c.beginPath();
  c.moveTo(0, H * 0.56);
  for (let x = 0; x <= W; x += 8) c.lineTo(x, H * (0.46 + 0.05 * vnoise2(x / 90, 0, 3)));
  c.lineTo(W, H * 0.56);
  c.fill();
  // water ripples
  for (let k = 0; k < 120; k++) {
    c.fillStyle = `rgba(255,255,255,${0.05 + 0.1 * h2(k, 1)})`;
    c.fillRect(h2(k, 2) * W, H * (0.58 + 0.42 * h2(k, 3)), 10 + 40 * h2(k, 4), 2);
  }
  // towers
  const tY = H * 0.18, base = H * 0.6;
  const tx = [W * 0.2, W * 0.8];
  c.fillStyle = '#2A2A2A';
  for (const x of tx) {
    c.fillRect(x - W * 0.012, tY, W * 0.024, base - tY);
    c.fillRect(x - W * 0.03, tY + H * 0.05, W * 0.06, H * 0.012);
  }
  // main cables
  c.strokeStyle = '#222';
  c.lineWidth = 2;
  for (const off of [0, 3]) {
    c.beginPath();
    c.moveTo(0, H * 0.34 + off);
    c.quadraticCurveTo(tx[0] - W * 0.05, H * 0.2, tx[0], tY + off);
    c.quadraticCurveTo(W / 2, H * 0.5, tx[1], tY + off);
    c.quadraticCurveTo(tx[1] + W * 0.05, H * 0.2, W, H * 0.34 + off);
    c.stroke();
  }
  // the deck, twisting: a ribbon whose near edge and far edge swap (torsion), in the middle span
  const deckY = (x: number) => H * 0.46 + 0.0 * x;
  const tw = (x: number) => {
    const u = (x - tx[0]) / (tx[1] - tx[0]);
    return u < 0 || u > 1 ? 0.15 : Math.sin(u * Math.PI * 2) * 1.0;
  };
  c.fillStyle = '#1E1E1E';
  c.beginPath();
  for (let x = 0; x <= W; x += 4) c.lineTo(x, deckY(x) - 7 * tw(x) - 4);
  for (let x = W; x >= 0; x -= 4) c.lineTo(x, deckY(x) + 7 * tw(x) + 4 + 6 * Math.abs(tw(x)));
  c.closePath();
  c.fill();
  // the lit side of the deck where it tilts toward the sky
  c.fillStyle = '#8A8A8A';
  c.beginPath();
  for (let x = 0; x <= W; x += 4) c.lineTo(x, deckY(x) - 7 * tw(x) - 4);
  for (let x = W; x >= 0; x -= 4) c.lineTo(x, deckY(x) - 7 * tw(x) - 1 + Math.max(0, tw(x)) * 5);
  c.closePath();
  c.fill();
  // suspenders
  c.strokeStyle = 'rgba(30,30,30,0.7)';
  c.lineWidth = 1;
  for (let x = tx[0] + 10; x < tx[1]; x += 12) {
    const u = (x - tx[0]) / (tx[1] - tx[0]);
    const cy = tY + (H * 0.5 - tY) * 4 * u * (1 - u) * 0.62;
    c.beginPath();
    c.moveTo(x, cy);
    c.lineTo(x, deckY(x) - 7 * tw(x) - 4);
    c.stroke();
  }
  // soft photographic blur and grain
  const [bv, b] = mkCanvas(W, H);
  b.filter = 'blur(1.2px)';
  b.drawImage(cv, 0, 0);
  b.filter = 'none';
  const img = b.getImageData(0, 0, W, H);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (h2(i, 9) - 0.5) * 18;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = Math.max(0, Math.min(255, img.data[i] + n));
  }
  b.putImageData(img, 0, 0);
  return bv;
}

/** the 1940 clipping: masthead strip, date, headline, the halftone photo, its caption, column rules and body */
/** the clipping's blank top margin (share of its height): the tape across its top edge sits there, clear of the masthead */
const CLIP_TOP = 0.085;
export function clippingDraw(w: { masthead: string; date: string; headline: string; caption: string }) {
  return (c: CanvasRenderingContext2D, W: number, Hfull: number) => {
    c.fillStyle = '#E9E0C8';
    c.fillRect(0, 0, W, Hfull);
    const m = W * 0.05;
    // a blank margin of newsprint above the masthead (where the tape goes), the layout below it
    const TOP = Hfull * CLIP_TOP;
    const H = Hfull - TOP;
    c.save();
    c.translate(0, TOP);
    // masthead strip (the clipping took the bottom of the masthead)
    let r = fitText(c, w.masthead, { x: m, y: H * 0.01, w: W - 2 * m, h: H * 0.08 }, { id: 'try/v1/clip-masthead', family: 'Fraunces', weight: 800, maxSize: H * 0.07, minSize: 10, tracking: 0.04, align: 'center', valign: 'middle', upper: true, padding: 1 });
    c.fillStyle = '#1A1816';
    drawFitted(c, r);
    c.fillRect(m, H * 0.095, W - 2 * m, 3);
    c.fillRect(m, H * 0.105, W - 2 * m, 1);
    r = fitText(c, w.date, { x: m, y: H * 0.108, w: W - 2 * m, h: H * 0.04 }, { id: 'try/v1/clip-date', family: 'Fraunces', weight: 500, maxSize: H * 0.03, minSize: 8, tracking: 0.1, align: 'center', valign: 'middle', upper: true, padding: 1 });
    drawFitted(c, r);
    c.fillRect(m, H * 0.152, W - 2 * m, 1);
    // the headline
    r = fitText(c, w.headline, { x: m, y: H * 0.16, w: W - 2 * m, h: H * 0.15 }, { id: 'try/v1/clip-headline', family: 'Fraunces', weight: 900, maxSize: H * 0.075, minSize: 10, align: 'center', valign: 'middle', upper: true, lineHeight: 0.98, padding: 1 });
    drawFitted(c, r);
    // the photo (halftone)
    const pw = W - 2 * m, ph = H * 0.4;
    const photo = halftone(bridgePhoto(Math.round(pw), Math.round(ph)), Math.max(3, W / 150));
    c.drawImage(photo, m, H * 0.32);
    c.strokeStyle = '#1A1816';
    c.lineWidth = 1;
    c.strokeRect(m, H * 0.32, pw, ph);
    // the caption (bold italic, as captions were)
    r = fitText(c, w.caption, { x: m, y: H * 0.725, w: W - 2 * m, h: H * 0.07 }, { id: 'try/v1/clip-caption', family: 'Fraunces', weight: 700, italic: true, maxSize: H * 0.036, minSize: 8, align: 'center', valign: 'middle', upper: true, padding: 1 });
    drawFitted(c, r);
    // two columns of body text, greeked (too small to read at any distance it's seen)
    const colW = (W - 2 * m - W * 0.04) / 2;
    for (let col = 0; col < 2; col++) {
      const x0 = m + col * (colW + W * 0.04);
      for (let ln = 0; ln < 9; ln++) {
        const y = H * (0.81 + ln * 0.021);
        if (y > H * 0.985) break;
        let x = x0;
        while (x < x0 + colW - 6) {
          const ww = 6 + 22 * h2(x, ln + col * 20, 5);
          const ex = Math.min(x + ww, x0 + colW);
          c.fillStyle = 'rgba(30,28,24,0.55)';
          c.fillRect(x, y, ex - x, H * 0.008);
          x = ex + 4;
        }
      }
      if (col === 0) c.fillRect(x0 + colW + W * 0.02, H * 0.8, 1, H * 0.19);
    }
    c.restore();
    // aged newsprint: blotches, a fold line
    for (let k = 0; k < 40; k++) {
      c.fillStyle = `rgba(170,130,60,${0.03 + 0.05 * h2(k, 31)})`;
      c.beginPath();
      c.ellipse(h2(k, 32) * W, h2(k, 33) * Hfull, 20 + 60 * h2(k, 34), 10 + 30 * h2(k, 35), h2(k, 36) * 3, 0, 6.28);
      c.fill();
    }
    c.fillStyle = 'rgba(255,255,255,0.18)';
    c.fillRect(0, Hfull * 0.52, W, 2);
    c.fillStyle = 'rgba(0,0,0,0.08)';
    c.fillRect(0, Hfull * 0.52 + 2, W, 2);
  };
}

// ---------------------------------------------------------------- cyanotype
/** a cyanotype patent drawing: Prussian blue paper, white lines (with a bleed), a title block */
export function cyanotypeDraw(w: { title: string; sub: string; year: string; sheet: string }) {
  return (c: CanvasRenderingContext2D, W: number, H: number) => {
    // the blue: uneven, mottled, darker where the sensitiser pooled
    c.fillStyle = FT.cyanotype;
    c.fillRect(0, 0, W, H);
    const img = c.getImageData(0, 0, W, H);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        const n = vnoise2(x / 40, y / 40, 11) * 0.6 + vnoise2(x / 9, y / 9, 12) * 0.3 + h2(x, y, 13) * 0.1;
        const k = 0.75 + 0.5 * n;
        img.data[i] = Math.min(255, 29 * k);
        img.data[i + 1] = Math.min(255, 78 * k);
        img.data[i + 2] = Math.min(255, 137 * k + 10);
      }
    c.putImageData(img, 0, 0);
    // brush-edge: the coated area stops short of the paper edge on one side
    c.fillStyle = 'rgba(235,232,220,0.9)';
    c.beginPath();
    c.moveTo(W, 0);
    for (let y = 0; y <= H; y += 10) c.lineTo(W - 6 - 14 * vnoise2(0, y / 30, 14), y);
    c.lineTo(W, H);
    c.fill();
    const L = (lw: number) => {
      c.lineWidth = lw;
      c.strokeStyle = 'rgba(240,244,250,0.95)';
      c.lineCap = 'round';
      c.lineJoin = 'round';
    };
    // the drawing (drawn twice: a soft bleed, then the line)
    const draw = () => {
      const cx = W * 0.5, cy = H * 0.42, s = W * 0.0042;
      // wing: a bat-like membrane with radiating ribs (the hilltop jumper's glider)
      c.beginPath();
      c.moveTo(cx - 95 * s, cy + 6 * s);
      c.quadraticCurveTo(cx - 60 * s, cy - 40 * s, cx, cy - 34 * s);
      c.quadraticCurveTo(cx + 60 * s, cy - 40 * s, cx + 95 * s, cy + 6 * s);
      // the scalloped trailing edge
      for (let k = 0; k <= 10; k++) {
        const x = cx + 95 * s - (190 * s * k) / 10;
        c.quadraticCurveTo(x - 9.5 * s, cy + 18 * s, x - 19 * s, cy + 6 * s);
      }
      c.stroke();
      for (let k = -5; k <= 5; k++) {
        if (!k) continue;
        c.beginPath();
        c.moveTo(cx, cy - 10 * s);
        c.lineTo(cx + k * 18 * s, cy + 4 * s - Math.abs(k) * 1.5 * s - (5 - Math.abs(k)) * 5 * s);
        c.stroke();
      }
      // the tail
      c.beginPath();
      c.moveTo(cx, cy - 10 * s);
      c.lineTo(cx, cy + 70 * s);
      c.moveTo(cx - 14 * s, cy + 70 * s);
      c.lineTo(cx + 14 * s, cy + 70 * s);
      c.lineTo(cx, cy + 58 * s);
      c.closePath();
      c.moveTo(cx, cy + 58 * s);
      c.lineTo(cx, cy + 80 * s);
      c.stroke();
      // the pilot hanging below, arms on the frame
      c.beginPath();
      c.arc(cx, cy + 6 * s, 4 * s, 0, 6.28);
      c.moveTo(cx, cy + 10 * s);
      c.lineTo(cx, cy + 34 * s);
      c.moveTo(cx - 10 * s, cy - 2 * s);
      c.lineTo(cx, cy + 14 * s);
      c.lineTo(cx + 10 * s, cy - 2 * s);
      c.moveTo(cx, cy + 34 * s);
      c.lineTo(cx - 6 * s, cy + 52 * s);
      c.moveTo(cx, cy + 34 * s);
      c.lineTo(cx + 7 * s, cy + 50 * s);
      c.stroke();
      // dimension line across the span
      c.beginPath();
      c.moveTo(cx - 95 * s, cy - 52 * s);
      c.lineTo(cx + 95 * s, cy - 52 * s);
      for (const sx of [-1, 1]) {
        c.moveTo(cx + sx * 95 * s, cy - 56 * s);
        c.lineTo(cx + sx * 95 * s, cy - 44 * s);
      }
      c.stroke();
    };
    c.save();
    c.filter = 'blur(2px)';
    L(5);
    c.globalAlpha = 0.35;
    draw();
    c.restore();
    L(1.8);
    draw();
    // the border and title block
    L(2.4);
    c.strokeRect(W * 0.04, H * 0.04, W * 0.92, H * 0.92);
    L(1.4);
    const tb = { x: W * 0.04, y: H * 0.76, w: W * 0.92, h: H * 0.2 };
    c.strokeRect(tb.x, tb.y, tb.w, tb.h);
    c.beginPath();
    c.moveTo(tb.x, tb.y + tb.h * 0.5);
    c.lineTo(tb.x + tb.w, tb.y + tb.h * 0.5);
    c.moveTo(tb.x + tb.w * 0.72, tb.y + tb.h * 0.5);
    c.lineTo(tb.x + tb.w * 0.72, tb.y + tb.h);
    c.stroke();
    c.fillStyle = 'rgba(240,244,250,0.95)';
    let r = fitText(c, w.title, { x: tb.x, y: tb.y, w: tb.w, h: tb.h * 0.5 }, { id: 'try/v1/cyan-title', family: 'Big Shoulders Display', weight: 700, maxSize: tb.h * 0.42, minSize: 8, tracking: 0.18, align: 'center', valign: 'middle', upper: true });
    drawFitted(c, r);
    r = fitText(c, w.sub, { x: tb.x, y: tb.y + tb.h * 0.5, w: tb.w * 0.72, h: tb.h * 0.5 }, { id: 'try/v1/cyan-sub', family: 'Martian Mono', weight: 300, maxSize: tb.h * 0.2, minSize: 6, tracking: 0.04, align: 'center', valign: 'middle', upper: true });
    drawFitted(c, r);
    r = fitText(c, `${w.year} · ${w.sheet}`, { x: tb.x + tb.w * 0.72, y: tb.y + tb.h * 0.5, w: tb.w * 0.28, h: tb.h * 0.5 }, { id: 'try/v1/cyan-year', family: 'Martian Mono', weight: 300, maxSize: tb.h * 0.2, minSize: 6, align: 'center', valign: 'middle', upper: true });
    drawFitted(c, r);
  };
}

// ---------------------------------------------------------------- checklist
/** `foot`: a RESULT strip kept clear at the card's foot for the stamp (`share` of the card's height; its label) */
export function checklistDraw(title: string, items: string[], idBase: string, foot?: { share: number; label: string }) {
  return (c: CanvasRenderingContext2D, W: number, Hc: number) => {
    c.fillStyle = '#FBF8EE';
    c.fillRect(0, 0, W, Hc);
    // the rows' part of the card (all of it without a foot)
    const H = foot ? Hc * (1 - foot.share) : Hc;
    // pale ruled lines
    c.strokeStyle = 'rgba(127,166,207,0.5)';
    c.lineWidth = 1;
    for (let y = H * 0.3; y < H; y += H * 0.16) {
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(W, y);
      c.stroke();
    }
    const m = W * 0.07;
    if (foot) {
      // a printed line over the foot, its label at the left: the stamp lands on the blank to its right
      c.strokeStyle = '#2A292E';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(m, H);
      c.lineTo(W - m, H);
      c.stroke();
      c.fillStyle = '#2A292E';
      drawFitted(c, fitText(c, foot.label, { x: m, y: H, w: W * 0.26, h: Hc - H }, { id: `${idBase}-foot`, family: 'Martian Mono', weight: 500, maxSize: H * 0.075, minSize: 6, tracking: 0.04, align: 'left', valign: 'middle', upper: true, maxLines: 1 }));
    }
    let r = fitText(c, title, { x: m, y: H * 0.04, w: W - 2 * m, h: H * 0.2 }, { id: `${idBase}-title`, family: 'Martian Mono', weight: 500, maxSize: H * 0.13, minSize: 8, tracking: 0.04, align: 'left', valign: 'middle', upper: true, maxLines: 1 });
    c.fillStyle = '#1C1B1F';
    drawFitted(c, r);
    items.forEach((it, i) => {
      const y = H * (0.3 + i * 0.16);
      c.strokeStyle = '#1C1B1F';
      c.lineWidth = 2;
      c.strokeRect(m, y + H * 0.03, H * 0.1, H * 0.1);
      r = fitText(c, it, { x: m + H * 0.16, y: y + H * 0.01, w: W - 2 * m - H * 0.16, h: H * 0.14 }, { id: `${idBase}-item${i}`, family: 'Martian Mono', weight: 300, maxSize: H * 0.085, minSize: 6, tracking: 0.02, align: 'left', valign: 'middle', upper: true, maxLines: 1 });
      c.fillStyle = '#2A292E';
      drawFitted(c, r);
    });
  };
}

// ---------------------------------------------------------------- pen drawings (page cm strokes)
/** a suspension bridge elevation with a deep stiffening truss under the deck, w cm wide, origin bottom-left */
export function bridgeStrokes(w: number): Strokes {
  const S: Strokes = [];
  const h = w * 0.36, deck = h * 0.32;
  const t0 = w * 0.18, t1 = w * 0.82;
  // towers
  for (const x of [t0, t1]) S.push([[x, 0], [x, h]], [[x - 0.25, h], [x + 0.25, h]]);
  // the main cable
  const cab: [number, number][] = [];
  for (let k = 0; k <= 40; k++) {
    const x = (w * k) / 40;
    let y: number;
    if (x < t0) y = deck + (h - deck) * (x / t0) ** 0.8;
    else if (x > t1) y = deck + (h - deck) * ((w - x) / (w - t1)) ** 0.8;
    else {
      const u = (x - t0) / (t1 - t0);
      y = h - (h - deck - 0.4) * 4 * u * (1 - u);
    }
    cab.push([x, y]);
  }
  S.push(cab);
  // the deck: two chords and the deep truss between them (the redraw)
  const d0 = deck - 0.9;
  S.push([[0, deck], [w, deck]], [[0, d0], [w, d0]]);
  const n = 18;
  const zig: [number, number][] = [];
  for (let k = 0; k <= n; k++) zig.push([(w * k) / n, k % 2 ? d0 : deck]);
  S.push(zig);
  // hangers
  for (let k = 1; k < 12; k++) {
    const x = t0 + ((t1 - t0) * k) / 12;
    const u = (x - t0) / (t1 - t0);
    S.push([[x, deck], [x, h - (h - deck - 0.4) * 4 * u * (1 - u)]]);
  }
  // water line
  S.push([[-0.5, 0], [w + 0.5, 0]]);
  return S;
}

/** a re-tried wing: a cleaner, stiffer outline with spars, w cm wide (origin centre-bottom) */
export function wingStrokes(w: number): Strokes {
  const S: Strokes = [];
  const h = w * 0.28;
  const top: [number, number][] = [];
  for (let k = 0; k <= 24; k++) {
    const u = k / 24 - 0.5;
    top.push([u * w, h * (1 - 4 * u * u * 0.9)]);
  }
  S.push(top, [[-w / 2, h * 0.1], [w / 2, h * 0.1]]);
  for (let k = -3; k <= 3; k++) S.push([[(k * w) / 8, h * 0.1], [(k * w) / 8, h * (1 - 4 * ((k / 8) ** 2) * 0.9)]]);
  // a little arrow and "?" mark crossed out, then a tick (tried again)
  return S;
}

/** the 1903 flyer sketched in a few lines (origin centre, w cm wide) */
export function flyerStrokes(w: number): Strokes {
  const s = w / 10;
  const S: Strokes = [];
  // two wings (top and bottom), struts
  S.push([[-5 * s, 1.4 * s], [5 * s, 1.4 * s]], [[-5 * s, 0], [5 * s, 0]]);
  for (let k = -4; k <= 4; k += 2) S.push([[k * s, 0], [k * s, 1.4 * s]]);
  // front elevator on outriggers, rear rudder
  S.push([[-1.5 * s, 0.7 * s], [-4 * s, 0.7 * s]]);
  S.push([[-4.6 * s, 0.4 * s], [-3.4 * s, 0.4 * s]], [[-4.6 * s, 1.0 * s], [-3.4 * s, 1.0 * s]]);
  S.push([[1.5 * s, 0.7 * s], [5.8 * s, 0.7 * s]], [[5.8 * s, 0.1 * s], [5.8 * s, 1.3 * s]]);
  // the pilot lying on the lower wing
  S.push([[-0.6 * s, 0.15 * s], [0.6 * s, 0.15 * s]]);
  // ground and a motion line
  S.push([[-6 * s, -0.8 * s], [6.5 * s, -0.8 * s]]);
  return S;
}

/** a curved arrow from a to b, bulging by `bend` cm to its left, with a head */
export function arrowStrokes(a: [number, number], b: [number, number], bend = 1): Strokes {
  const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const L = Math.hypot(dx, dy) || 1;
  const nx = -dy / L, ny = dx / L;
  const c: [number, number] = [mx + nx * bend, my + ny * bend];
  const pts: [number, number][] = [];
  for (let k = 0; k <= 20; k++) {
    const u = k / 20;
    pts.push([(1 - u) ** 2 * a[0] + 2 * (1 - u) * u * c[0] + u * u * b[0], (1 - u) ** 2 * a[1] + 2 * (1 - u) * u * c[1] + u * u * b[1]]);
  }
  const e = pts[pts.length - 1], p = pts[pts.length - 3];
  const tx = e[0] - p[0], ty = e[1] - p[1];
  const tl = Math.hypot(tx, ty) || 1;
  const ux = tx / tl, uy = ty / tl;
  const hd = 0.45;
  return [pts, [[e[0] - ux * hd + uy * hd * 0.6, e[1] - uy * hd - ux * hd * 0.6], e, [e[0] - ux * hd - uy * hd * 0.6, e[1] - uy * hd + ux * hd * 0.6]]];
}

/** a datacenter rack in elevation (w × h cm, origin bottom-left): cabinet, rails, 10 server units with LEDs and vents */
export function rackStrokes(w: number, h: number): Strokes {
  const S: Strokes = [];
  S.push([[0, 0], [w, 0], [w, h], [0, h], [0, 0]]);
  S.push([[w * 0.08, h * 0.04], [w * 0.08, h * 0.96]], [[w * 0.92, h * 0.04], [w * 0.92, h * 0.96]]);
  const n = 10;
  for (let k = 0; k < n; k++) {
    const y0 = h * 0.06 + ((h * 0.88) / n) * k, y1 = y0 + (h * 0.88) / n - h * 0.012;
    S.push([[w * 0.1, y0], [w * 0.9, y0], [w * 0.9, y1], [w * 0.1, y1], [w * 0.1, y0]]);
    // vents and a little LED
    for (let v = 0; v < 6; v++) S.push([[w * (0.2 + v * 0.07), y0 + (y1 - y0) * 0.3], [w * (0.2 + v * 0.07), y0 + (y1 - y0) * 0.7]]);
    S.push([[w * 0.8, (y0 + y1) / 2], [w * 0.83, (y0 + y1) / 2]]);
  }
  // feet
  S.push([[w * 0.05, 0], [w * 0.05, -h * 0.03]], [[w * 0.95, 0], [w * 0.95, -h * 0.03]]);
  return S;
}

/** the rack's depth in an engineer's oblique sketch: its top and right side going back up-right by d cm (dy = d·0.55),
 *  the side hatched in diagonal strokes `gap` cm apart, and a few strokes of its shadow on the paper (origin = the
 *  front's bottom-left, as rackStrokes). `o.reach` = how far the shadow runs past the side's back foot (cm), `o.step`
 *  = the shadow strokes' spacing (cm), `o.cross` = a second, steeper hatching over the side's lower part (0..1 of
 *  its height: the vast rack's side in shade) */
export function rackSideStrokes(w: number, h: number, d: number, gap = 0.32, o: { reach?: number; step?: number; cross?: number } = {}): Strokes {
  const dy = d * 0.55;
  const S: Strokes = [];
  S.push([[w, 0], [w + d, dy], [w + d, h + dy], [w, h]]);
  S.push([[0, h], [d, h + dy], [w + d, h + dy]]);
  // the side's hatching: diagonals falling toward the back, clipped to the face
  const P = (u: number, v: number) => [w + d * u, v + dy * u] as [number, number];
  const fall = d * 1.1;
  for (let v0 = gap * 0.6; v0 < h + fall; v0 += gap) {
    const a = Math.min(1, v0 / fall), vA = v0 - a * fall; // where the stroke enters at the bottom or the front
    const u0 = v0 > h ? (v0 - h) / fall : 0;
    const u1 = a;
    if (u1 - u0 < 0.08) continue;
    S.push([P(u0, v0 - u0 * fall), P(u1, Math.max(0, vA))]);
  }
  // the shade: a second hatching, steeper, over the side's lower part (stroke by stroke from the foot up)
  if (o.cross) {
    const top = h * o.cross;
    for (let v = gap * 0.9; v < top; v += gap * 1.3) S.push([P(0.08, v), P(0.92, v + dy * 0.84 + gap * 1.6)]);
  }
  // its shadow on the paper, falling right (away from the lamp): three short strokes along the foot
  const reach = o.reach ?? 0.9, step = o.step ?? 0.22;
  for (let k = 0; k < 3; k++) S.push([[w + d * 0.15, -step * (0.25 / 0.22 + k)], [w + d + reach - (k * reach) / 3, dy - step * (0.25 / 0.22 + k)]]);
  return S;
}

/** a network cable from (x0, y0) curling out to a loose plug at (x1, y1), its clip toward the end (page cm); the plug
 *  points right; `rise` = how far its loop climbs above the start (the chorus zine's marker arrow runs just above it) */
export function cableStrokes(x0: number, y0: number, x1: number, y1: number, rise = 1.2): Strokes {
  const S: Strokes = [];
  const c: [number, number][] = [];
  for (let k = 0; k <= 24; k++) {
    const u = k / 24;
    // a lazy S: up out of the rack, over, and down to the plug
    const bx = (1 - u) ** 3 * x0 + 3 * (1 - u) ** 2 * u * (x0 + 0.4) + 3 * (1 - u) * u * u * (x1 - 2.2) + u ** 3 * (x1 - 0.55);
    const by = (1 - u) ** 3 * y0 + 3 * (1 - u) ** 2 * u * (y0 + rise) + 3 * (1 - u) * u * u * (y1 + 1.4) + u ** 3 * y1;
    c.push([bx, by]);
  }
  S.push(c);
  // the plug: a boot, the body with its clip, the contacts
  const r = (xa: number, ya: number, xb: number, yb: number) => [[xa, ya], [xb, ya], [xb, yb], [xa, yb], [xa, ya]] as [number, number][];
  S.push(r(x1 - 0.55, y1 - 0.16, x1 - 0.2, y1 + 0.16));
  S.push(r(x1 - 0.2, y1 - 0.24, x1 + 0.45, y1 + 0.24));
  S.push([[x1 - 0.1, y1 + 0.24], [x1 + 0.3, y1 + 0.34], [x1 + 0.38, y1 + 0.24]]);
  for (let k = 0; k < 4; k++) S.push([[x1 + 0.3, y1 - 0.15 + k * 0.1], [x1 + 0.45, y1 - 0.15 + k * 0.1]]);
  return S;
}

/** a wall jack (a plate with screws and its empty socket), centred at (x, y), s cm square (page cm) */
export function jackStrokes(x: number, y: number, s: number): Strokes {
  const h = s / 2;
  const S: Strokes = [];
  S.push([[x - h, y - h], [x + h, y - h], [x + h, y + h], [x - h, y + h], [x - h, y - h]]);
  // the socket (open to the left, where the plug would go) and its contacts
  S.push([[x - h * 0.45, y - h * 0.3], [x + h * 0.4, y - h * 0.3], [x + h * 0.4, y + h * 0.3], [x - h * 0.45, y + h * 0.3], [x - h * 0.45, y - h * 0.3]]);
  for (let k = 0; k < 4; k++) S.push([[x + h * 0.15, y - h * 0.2 + k * h * 0.13], [x + h * 0.4, y - h * 0.2 + k * h * 0.13]]);
  // screws
  for (const sy of [-1, 1]) {
    const c: [number, number][] = [];
    for (let k = 0; k <= 10; k++) c.push([x + Math.cos((k / 10) * 6.283) * s * 0.06, y + sy * h * 0.75 + Math.sin((k / 10) * 6.283) * s * 0.06]);
    S.push(c, [[x - s * 0.05, y + sy * h * 0.75], [x + s * 0.05, y + sy * h * 0.75]]);
  }
  return S;
}

/** a test tube in a little stand (origin bottom-centre, h cm tall) */
export function tubeStrokes(h: number): Strokes {
  const r = h * 0.12;
  const S: Strokes = [];
  const arc: [number, number][] = [];
  for (let k = 0; k <= 12; k++) {
    const a = Math.PI + (Math.PI * k) / 12;
    arc.push([Math.cos(a) * r, r + Math.sin(a) * r]);
  }
  S.push([[-r, h], ...arc, [r, h]]);
  S.push([[-r * 1.3, h], [r * 1.3, h]]);
  S.push([[-r, h * 0.45], [r, h * 0.45]]);
  return S;
}

/** a tick mark in a box (origin bottom-left of the box, size cm) */
export function tickStrokes(size: number): Strokes {
  return [[[size * 0.15, size * 0.55], [size * 0.42, size * 0.18], [size * 1.05, size * 1.1]]];
}

// ---------------------------------------------------------------- 3D props
/**
 * The LESSONS book's materials (sweep 7, lens B: from v1 S3's low view the book is the shot's hero, so it is a real
 * cloth-bound ledger, not a green box). `BOOK_LOOK`: the cloth's colour and weave (threads per cm on the cover's
 * 512 px), the worn edges, the page block's edge (pages per cm), the ribbon.
 */
export const BOOK_LOOK = {
  cloth: [43, 58, 47] as [number, number, number],
  /** the worn edges and corners: lighter, the colour rubbed toward this */
  wear: [92, 104, 84] as [number, number, number],
  /** cover pixels per thread (the weave) */
  thread: 3,
  /** the weave's depth in the bump */
  bump: 0.012,
  /** cm of page block per tile of the edge texture (its lines are the pages) */
  edgeTile: 0.5,
  /** the ribbon marker: colour, width (cm), how far it lies out on the paper past the tail (cm), its x on the tail */
  ribbon: { color: 0x5c0f13, w: 0.32, out: 1.0, x: 0.8 },
};

/** the bookcloth: a plain weave with mottle, lighter rubbed edges (rgb canvas and a grey bump canvas) */
function clothCanvases(W: number, H: number, seed: number, edgeWear = true) {
  const [cv, c] = mkCanvas(W, H);
  const [bv, bc] = mkCanvas(W, H);
  const img = c.createImageData(W, H), bimg = bc.createImageData(W, H);
  const [r0, g0, b0] = BOOK_LOOK.cloth, [r1, g1, b1] = BOOK_LOOK.wear;
  const th = BOOK_LOOK.thread;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const tx = Math.floor(x / th), ty = Math.floor(y / th);
      const over = (tx + ty) & 1;
      // the thread's round profile across its width, warp or weft
      const fx = (x % th + 0.5) / th, fy = (y % th + 0.5) / th;
      const prof = over ? Math.sin(Math.PI * fy) : Math.sin(Math.PI * fx);
      const slub = 0.06 * (vnoise2(over ? x * 0.02 : tx * 0.7, over ? ty * 0.7 : y * 0.02, seed) - 0.5);
      const mott = 0.08 * (vnoise2(x / 60, y / 60, seed + 3) - 0.5) + 0.04 * (vnoise2(x / 14, y / 14, seed + 5) - 0.5);
      let k = 0.84 + 0.2 * prof + slub + mott;
      // rubbed edges and corners
      let w = 0;
      if (edgeWear) {
        const e = Math.min(x, y, W - 1 - x, H - 1 - y);
        const cx = Math.min(x, W - 1 - x), cy = Math.min(y, H - 1 - y);
        w = Math.max(0, 1 - e / 7) * 0.55 + Math.max(0, 1 - Math.hypot(cx, cy) / 26) * 0.5;
        w *= 0.6 + 0.8 * vnoise2(x / 9, y / 9, seed + 7);
        w = Math.min(1, w) * (0.5 + 0.5 * prof);
      }
      const i = (y * W + x) * 4;
      img.data[i] = Math.min(255, (r0 + (r1 - r0) * w) * k);
      img.data[i + 1] = Math.min(255, (g0 + (g1 - g0) * w) * k);
      img.data[i + 2] = Math.min(255, (b0 + (b1 - b0) * w) * k);
      img.data[i + 3] = 255;
      const bv8 = 255 * (0.35 + 0.65 * prof);
      bimg.data[i] = bimg.data[i + 1] = bimg.data[i + 2] = bv8;
      bimg.data[i + 3] = 255;
    }
  }
  c.putImageData(img, 0, 0);
  bc.putImageData(bimg, 0, 0);
  return { cv, c, bv };
}

/** the book's cloth cover with its paper label (512 × 640): the weave, a blind-stamped double rule, worn corners */
export function bookCover(label: string, id: string) {
  const { cv, c } = clothCanvases(512, 640, 11);
  // the blind-stamped rules: pressed in (dark), their lower-right lip catching the light
  for (const [ins, lw] of [[26, 3], [36, 1.5]] as [number, number][]) {
    c.strokeStyle = 'rgba(0,0,0,0.35)';
    c.lineWidth = lw;
    c.strokeRect(ins, ins, 512 - 2 * ins, 640 - 2 * ins);
    c.strokeStyle = 'rgba(255,255,255,0.07)';
    c.strokeRect(ins + 1.5, ins + 1.5, 512 - 2 * ins, 640 - 2 * ins);
  }
  // a paper label pasted on the cover, its edge lifting a hair (a soft shadow), the paper aged
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.55)';
  c.shadowBlur = 6;
  c.shadowOffsetY = 2;
  c.fillStyle = '#E6DCC2';
  c.fillRect(96, 220, 320, 130);
  c.restore();
  for (let k = 0; k < 1400; k++) {
    c.fillStyle = `rgba(${h2(k, 21) > 0.5 ? '120,95,60' : '255,250,235'},${0.06 * h2(k, 22)})`;
    c.fillRect(96 + h2(k, 23) * 318, 220 + h2(k, 24) * 128, 2, 2);
  }
  const lg = c.createRadialGradient(256, 285, 40, 256, 285, 200);
  lg.addColorStop(0, 'rgba(0,0,0,0)');
  lg.addColorStop(1, 'rgba(110,80,40,0.22)');
  c.fillStyle = lg;
  c.fillRect(96, 220, 320, 130);
  c.strokeStyle = '#7A1418';
  c.lineWidth = 4;
  c.strokeRect(106, 230, 300, 110);
  c.lineWidth = 1.5;
  c.strokeRect(113, 237, 286, 96);
  const r = fitText(c, label, { x: 118, y: 241, w: 276, h: 88 }, { id, family: 'Big Shoulders Display', weight: 900, maxSize: 90, minSize: 12, tracking: 0.14, align: 'center', valign: 'middle', upper: true });
  c.fillStyle = '#1A1A1E';
  drawFitted(c, r);
  return cv;
}

/** the book drawn flat for the page's art (page.artLayer): the closed cover, or open on two blank pages */
export function drawBookArt(c: CanvasRenderingContext2D, S: PageArtSpace, x: number, y: number, rot: number, w: number, h: number, label: string, id: string, open: boolean) {
  c.save();
  c.translate(S.x(x), S.y(y));
  c.rotate(-rot);
  c.shadowColor = 'rgba(20,14,8,0.5)';
  c.shadowBlur = S.s(0.5);
  c.shadowOffsetY = S.s(0.25);
  if (!open) {
    c.drawImage(bookCover(label, id), -S.s(w) / 2, -S.s(h) / 2, S.s(w), S.s(h));
  } else {
    c.fillStyle = '#2B3A2F';
    c.fillRect(-S.s(w), -S.s(h) / 2, S.s(2 * w), S.s(h));
    c.shadowColor = 'transparent';
    for (const s of [-1, 1]) {
      const g = c.createLinearGradient(0, 0, s * S.s(w), 0);
      g.addColorStop(0, '#B9B2A0');
      g.addColorStop(0.12, '#EEE7D4');
      g.addColorStop(1, '#F2ECDB');
      c.fillStyle = g;
      c.fillRect(s < 0 ? -S.s(w - 0.15) : 0, -S.s(h / 2 - 0.15), S.s(w - 0.15), S.s(h - 0.3));
    }
  }
  c.restore();
}

/** the page block's edge: cream, a fine wavering line per page, a little dust (v runs across the pages; tile =
 *  BOOK_LOOK.edgeTile cm, so the lines keep their pitch as the block fattens) */
function pageEdgeCanvas(seed: number) {
  const W = 128, H = 256;
  const [cv, c] = mkCanvas(W, H);
  c.fillStyle = '#E8DDC3';
  c.fillRect(0, 0, W, H);
  let y = 1.5, k = 0;
  while (y < H - 1) {
    const a = 0.16 + 0.3 * h2(k, seed);
    c.strokeStyle = `rgba(92,74,48,${a})`;
    c.lineWidth = 0.8 + 0.8 * h2(k, seed + 6);
    c.beginPath();
    for (let x = 0; x <= W; x += 16) c.lineTo(x, y + 0.9 * (vnoise2(x / 40, k * 0.37, seed + 8) - 0.5));
    c.stroke();
    // now and then a page sits proud: a lighter line under the dark one
    if (h2(k, seed + 9) > 0.8) {
      c.strokeStyle = 'rgba(255,250,236,0.35)';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(0, y + 1.4);
      c.lineTo(W, y + 1.4);
      c.stroke();
    }
    y += 3.5 + 3 * h2(k, seed + 1);
    k++;
  }
  for (let i = 0; i < 500; i++) {
    c.fillStyle = `rgba(90,70,45,${0.06 * h2(i, seed + 2)})`;
    c.fillRect(h2(i, seed + 3) * W, h2(i, seed + 4) * H, 1 + 5 * h2(i, seed + 5), 1);
  }
  return cv;
}

/** a blank page's face, shaded toward its gutter (u = 0 at the spine when `spineAtU0`) */
function blankPageCanvas(spineAtU0: boolean) {
  const [cv, c] = mkCanvas(256, 256);
  c.fillStyle = '#F1EAD8';
  c.fillRect(0, 0, 256, 256);
  const g = c.createLinearGradient(spineAtU0 ? 0 : 256, 0, spineAtU0 ? 256 : 0, 0);
  g.addColorStop(0, 'rgba(95,75,50,0.42)');
  g.addColorStop(0.16, 'rgba(95,75,50,0.1)');
  g.addColorStop(0.4, 'rgba(95,75,50,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    c.fillStyle = `rgba(${h2(i, 31) > 0.5 ? '255,255,255' : '120,100,70'},${0.05 * h2(i, 32)})`;
    c.fillRect(h2(i, 33) * 256, h2(i, 34) * 256, 2, 2);
  }
  return cv;
}

/**
 * The ribbon marker: it leaves the page block at its tail (local +z) at height `y0`, curls over the lower board's
 * edge and lies out on the paper with a cut swallowtail (a strip mesh, rebuilt when the block thickens).
 */
function ribbonGeometry(g: THREE.BufferGeometry, x: number, y0: number, z0: number, wide: number, out: number) {
  const pts: [number, number, number][] = [];
  const N = 22;
  for (let k = 0; k <= N; k++) {
    const u = k / N;
    // over the edge: a quarter-round from the block's tail down to the paper, then flat out with a slight drift
    const bend = Math.min(1, u / 0.35);
    const a = bend * Math.PI / 2;
    const r = Math.max(0.05, y0 - 0.006);
    const yy = u < 0.35 ? 0.006 + r * Math.cos(a) : 0.006;
    const zz = u < 0.35 ? z0 + 0.02 + r * Math.sin(a) * 0.9 : z0 + 0.02 + r * 0.9 + (u - 0.35) / 0.65 * out;
    const xx = x + 0.25 * Math.max(0, u - 0.35) ** 2;
    pts.push([xx, yy, zz]);
  }
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let k = 0; k <= N; k++) {
    const [px, py, pz] = pts[k];
    // the swallowtail: the last segment's centre is cut back
    const last = k === N;
    pos.push(px - wide / 2, py, pz, px, py, last ? pz - wide * 0.55 : pz, px + wide / 2, py, pz);
    uv.push(0, k / N, 0.5, k / N, 1, k / N);
    if (k < N) {
      const i = k * 3;
      idx.push(i, i + 3, i + 1, i + 1, i + 3, i + 4, i + 1, i + 4, i + 2, i + 2, i + 4, i + 5);
    }
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.attributes.position.needsUpdate = true;
}

/** the LESSONS book: a cloth-bound ledger (cm), lying flat (local y up off the paper, +z its tail); `setThick` sets the
 *  page block (it fattens with every lesson); every part casts and takes shadows */
export function buildBook(label: string, id: string, o: { w?: number; h?: number; open?: boolean } = {}) {
  const w = o.w ?? 6.5, h = o.h ?? 8.5;
  const g = new THREE.Group();
  const cl = clothCanvases(256, 256, 5, false);
  const clothMap = mkTexture(cl.cv, true, true);
  const clothBump = mkTexture(cl.bv, false, true);
  clothMap.repeat.set(w / 2.1, h / 2.1);
  clothBump.repeat.copy(clothMap.repeat);
  const cloth = new THREE.MeshStandardMaterial({ map: clothMap, bumpMap: clothBump, bumpScale: BOOK_LOOK.bump, roughness: 0.88, side: THREE.DoubleSide });
  const cover = bookCover(label, id);
  const coverBump = mkTexture(clothCanvases(512, 640, 11).bv, false);
  const coverMat = new THREE.MeshStandardMaterial({ map: mkTexture(cover), bumpMap: coverBump, bumpScale: BOOK_LOOK.bump, roughness: 0.82 });
  const edgeMap = mkTexture(pageEdgeCanvas(7), true, true);
  const edgeMat = new THREE.MeshStandardMaterial({ map: edgeMap, roughness: 0.92 });
  const ribbonMat = new THREE.MeshPhysicalMaterial({ color: BOOK_LOOK.ribbon.color, roughness: 0.5, sheen: 1, sheenColor: new THREE.Color(0xd04048), sheenRoughness: 0.35, side: THREE.DoubleSide });
  const shadowy = (m: THREE.Object3D) => ((m.castShadow = true), (m.receiveShadow = true), m);
  if (!o.open) {
    const B = 0.15;
    // the page block sits inside the boards' squares at head, tail and fore-edge, against the spine
    const blockW = w - 0.18, blockH = h - 0.3;
    const block = shadowy(new THREE.Mesh(new THREE.BoxGeometry(blockW, 1, blockH), [edgeMat, edgeMat, edgeMat, edgeMat, edgeMat, edgeMat]));
    block.position.x = -0.09 + 0.0;
    const bottom = shadowy(new THREE.Mesh(new THREE.BoxGeometry(w, B, h), cloth));
    const top = shadowy(new THREE.Mesh(new THREE.BoxGeometry(w, B, h), [cloth, cloth, coverMat, cloth, cloth, cloth]));
    // texture faces: BoxGeometry face order +x, -x, +y (top), -y, +z, -z; the cover's map is on +y
    // the rounded spine on the left (-x): a half round of cloth from board to board
    const sg = new THREE.CylinderGeometry(1, 1, h, 20, 1, true, Math.PI, Math.PI);
    sg.rotateX(Math.PI / 2);
    const spine = shadowy(new THREE.Mesh(sg, cloth));
    const ribbonGeo = new THREE.BufferGeometry();
    const ribbon = shadowy(new THREE.Mesh(ribbonGeo, ribbonMat));
    g.add(bottom, block, top, spine, ribbon);
    g.userData.setThick = (t: number) => {
      block.scale.y = t;
      block.position.y = B + t / 2;
      bottom.position.y = B / 2;
      top.position.y = B + t + B / 2;
      const H = t + 2 * B;
      spine.scale.set(0.12 + 0.12 * Math.min(1, t), H / 2, 1);
      spine.position.set(-w / 2, H / 2, 0);
      edgeMap.repeat.set(1, t / BOOK_LOOK.edgeTile);
      ribbonGeometry(ribbonGeo, BOOK_LOOK.ribbon.x, B + t * 0.55, blockH / 2, BOOK_LOOK.ribbon.w, BOOK_LOOK.ribbon.out);
    };
    (g.userData.setThick as (t: number) => void)(0.4);
  } else {
    // open: two page blocks either side of the spine, blank pages shaded toward the gutter
    for (const s of [-1, 1]) {
      const board = shadowy(new THREE.Mesh(new THREE.BoxGeometry(w, 0.15, h), cloth));
      board.position.set((s * w) / 2, 0.075, 0);
      const face = new THREE.MeshStandardMaterial({ map: mkTexture(blankPageCanvas(s > 0)), roughness: 0.9 });
      const em = new THREE.MeshStandardMaterial({ map: mkTexture(pageEdgeCanvas(9 + s)), roughness: 0.92 });
      const pages = shadowy(new THREE.Mesh(new THREE.BoxGeometry(w - 0.25, 0.3, h - 0.3), [em, em, face, em, em, em]));
      pages.position.set((s * (w - 0.1)) / 2, 0.3, 0);
      pages.rotation.z = -s * 0.04;
      g.add(board, pages);
    }
    // the spine's cloth under the gutter
    const sp = shadowy(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, h), cloth));
    sp.position.y = 0.06;
    g.add(sp);
  }
  return g;
}

/** the AI's glow: an additive radial bloom texture (machine blue), for a plane laid on/over the page */
let glowTex: THREE.CanvasTexture | null = null;
export function glowTexture() {
  if (glowTex) return glowTex;
  const [cv, c] = mkCanvas(512, 512);
  const g = c.createRadialGradient(256, 256, 0, 256, 256, 256);
  g.addColorStop(0, 'rgba(170,200,255,1)');
  g.addColorStop(0.12, 'rgba(90,145,255,0.85)');
  g.addColorStop(0.35, 'rgba(61,123,255,0.45)');
  g.addColorStop(0.7, 'rgba(61,123,255,0.1)');
  g.addColorStop(1, 'rgba(61,123,255,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 512, 512);
  // a faint lattice inside (grown, not built)
  c.strokeStyle = 'rgba(255,255,255,0.08)';
  for (let k = 0; k < 90; k++) {
    const a = h2(k, 1) * 6.28, r0 = 30 + 120 * h2(k, 2);
    c.beginPath();
    c.moveTo(256 + Math.cos(a) * r0, 256 + Math.sin(a) * r0);
    c.quadraticCurveTo(256 + Math.cos(a + 0.8) * r0 * 1.3, 256 + Math.sin(a + 0.8) * r0 * 1.3, 256 + Math.cos(a + 1.4) * r0 * 0.7, 256 + Math.sin(a + 1.4) * r0 * 0.7);
    c.stroke();
  }
  glowTex = mkTexture(cv);
  return glowTex;
}
export function glowMaterial(gain = 3) {
  return new THREE.MeshBasicMaterial({ map: glowTexture(), color: new THREE.Color(gain, gain, gain), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
}

/** the glow as a camera-facing sprite (it reads from any angle: light with volume, not a decal) */
export function glowSprite(gain = 1) {
  const m = new THREE.SpriteMaterial({ map: glowTexture(), color: new THREE.Color(gain, gain, gain), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const s = new THREE.Sprite(m);
  s.renderOrder = 9;
  return s;
}

/**
 * The vast glow's haze: a gaussian of machine blue with no edge at all (it reaches zero well inside the
 * texture), mottled a little as if the light came through something grown, not built.
 */
let hazeTex: THREE.CanvasTexture | null = null;
export function hazeTexture() {
  if (hazeTex) return hazeTex;
  const N = 512;
  const [cv, c] = mkCanvas(N, N);
  const img = c.createImageData(N, N);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const u = (x / N) * 2 - 1, v = (y / N) * 2 - 1;
      const r = Math.hypot(u, v);
      const fall = Math.max(0, Math.exp(-r * r * 4.2) - Math.exp(-4.2 * 0.9 * 0.9)) / (1 - Math.exp(-4.2 * 0.9 * 0.9));
      const mottle = 0.78 + 0.22 * (vnoise2(x / 38, y / 38, 7) * 0.6 + vnoise2(x / 11, y / 11, 8) * 0.4);
      const core = Math.exp(-r * r * 30);
      const i = (y * N + x) * 4;
      img.data[i] = Math.round(70 + 150 * core);
      img.data[i + 1] = Math.round(125 + 95 * core);
      img.data[i + 2] = 255;
      img.data[i + 3] = Math.round(255 * Math.min(1, fall * mottle));
    }
  c.putImageData(img, 0, 0);
  hazeTex = mkTexture(cv);
  return hazeTex;
}
export function hazeMaterial(gain = 1) {
  return new THREE.MeshBasicMaterial({ map: hazeTexture(), color: new THREE.Color(gain, gain, gain), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
}
/** the haze as a camera-facing sprite (light with volume, standing off the page) */
export function hazeSprite(gain = 1) {
  const m = new THREE.SpriteMaterial({ map: hazeTexture(), color: new THREE.Color(gain, gain, gain), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const s = new THREE.Sprite(m);
  s.renderOrder = 9;
  return s;
}
