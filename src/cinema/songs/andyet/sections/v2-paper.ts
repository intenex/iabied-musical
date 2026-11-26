import * as THREE from 'three';

/**
 * VERSE 2's paper and print: every flat thing drawn on a canvas once at setup
 * (tags, the flip plate, the dial, the beaver's instruction tape, the
 * thought card's dam sketch, the tiles' faces, the town map, the domain
 * medallions). Words come from copy.ts (V2) through the callers.
 * SETUP: edits to these words need a page reload.
 */

export const C = {
  paper: '#EFE7D6',
  paperDeep: '#E2D6BE',
  kraft: '#D8C29A',
  ink: '#18140F',
  inkSoft: 'rgba(24,20,15,0.62)',
  pencil: '#1F3F99',
  pencilSoft: 'rgba(31,63,153,0.55)',
  cher: '#3D7BFF',
  brass: '#B98A3E',
  red: '#B8352A',
};

export function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, srgb = true) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const c = cv.getContext('2d')!;
  draw(c);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

export function grain(c: CanvasRenderingContext2D, w: number, h: number, seed: number, a = 0.04) {
  let s = seed * 7919 + 13;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < (w * h) / 160; i++) {
    c.fillStyle = `rgba(90,66,38,${a * r()})`;
    c.fillRect(r() * w, r() * h, 1 + r() * 3, 1);
  }
}

export function font(c: CanvasRenderingContext2D, kind: 'display' | 'mono' | 'serif' | 'serifI' | 'sans', px: number, weight?: number) {
  const fam = { display: 'Big Shoulders Display', mono: 'Martian Mono', serif: 'Fraunces', serifI: 'Fraunces', sans: 'Inter Tight' }[kind];
  const w = weight ?? { display: 900, mono: 500, serif: 400, serifI: 400, sans: 700 }[kind];
  c.font = `${kind === 'serifI' ? 'italic ' : ''}${w} ${px}px "${fam}"`;
}

/** fit text to a width by shrinking the font */
export function fitText(c: CanvasRenderingContext2D, s: string, kind: Parameters<typeof font>[1], px: number, maxW: number, weight?: number) {
  let p = px;
  font(c, kind, p, weight);
  while (c.measureText(s).width > maxW && p > 8) {
    p -= 2;
    font(c, kind, p, weight);
  }
  return p;
}

function roundRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

// ------------------------------------------------------------------ balance
/** a paper luggage tag: the name over the weight, both big enough to read on a phone */
/** the pan tag's weight line: its ink spans these canvas rows (the frame's inner edge is at 363) */
const TAG_KG = { top: 140, bottom: 350 };
export function tagTexture(name: string, kg: string) {
  const W = 768, H = 384;
  return canvasTex(W, H, (c) => {
    c.clearRect(0, 0, W, H);
    c.beginPath();
    c.moveTo(96, 0);
    c.lineTo(W, 0);
    c.lineTo(W, H);
    c.lineTo(96, H);
    c.lineTo(0, H - 96);
    c.lineTo(0, 96);
    c.closePath();
    c.fillStyle = C.paper;
    c.fill();
    c.save();
    c.clip();
    grain(c, W, H, name.length, 0.06);
    c.restore();
    // reinforcement ring and hole
    c.fillStyle = C.kraft;
    c.beginPath();
    c.arc(64, H / 2, 38, 0, Math.PI * 2);
    c.fill();
    c.globalCompositeOperation = 'destination-out';
    c.beginPath();
    c.arc(64, H / 2, 16, 0, Math.PI * 2);
    c.fill();
    c.globalCompositeOperation = 'source-over';
    c.strokeStyle = C.ink;
    c.lineWidth = 5;
    c.strokeRect(128, 18, W - 146, H - 36);
    c.fillStyle = C.ink;
    c.textAlign = 'center';
    const cx = 128 + (W - 146) / 2;
    fitText(c, name, 'display', 88, W - 190, 800);
    c.fillText(name, cx, 112);
    // the weight fills the space under the name, its ink (descenders too: the g of kg) inside the frame
    let px = fitText(c, kg, 'display', 220, W - 190);
    const ink = () => c.measureText(kg);
    while (ink().actualBoundingBoxAscent + ink().actualBoundingBoxDescent > TAG_KG.bottom - TAG_KG.top && px > 8) px = fitText(c, kg, 'display', px - 4, W - 190);
    c.fillText(kg, cx, TAG_KG.bottom - ink().actualBoundingBoxDescent);
  });
}

/**
 * the flip plate's big word: the band its ink must stay in (canvas px of 284: `top` clears the kicker's row, `bottom` is
 * the baseline English capitals sit on, 7 px over the inner border's line at 255), and `sink` = how far ink may dip under
 * that baseline before the word is raised (a round capital's overshoot)
 */
const PLATE_BIG = { top: 124, bottom: 248, sink: 3 };
/** the flip plate: small kicker over a big word (back side drawn rotated, it is seen after a half turn) */
export function plateTexture(p: { top: string; big: string }, back: boolean) {
  return canvasTex(1024, 284, (c) => {
    if (back) {
      c.translate(1024, 284);
      c.rotate(Math.PI);
    }
    c.fillStyle = C.paper;
    c.fillRect(0, 0, 1024, 284);
    grain(c, 1024, 284, p.big.length + (back ? 5 : 0), 0.05);
    c.strokeStyle = C.ink;
    c.lineWidth = 6;
    c.strokeRect(14, 14, 996, 256);
    c.lineWidth = 2;
    c.strokeRect(28, 28, 968, 228);
    c.fillStyle = C.inkSoft;
    fitText(c, p.top, 'display', 86, 900, 800);
    c.textAlign = 'center';
    c.fillText(p.top, 512, 104);
    c.fillStyle = back ? C.pencil : C.ink;
    // the big word's ink stays inside the inner border in every language (PLATE_BIG): a face with ink under its
    // baseline (Japanese, Chinese) is set smaller and higher; English capitals land where they always did
    let px = fitText(c, p.big, 'display', 150, 900);
    const ink = () => c.measureText(p.big);
    while (ink().actualBoundingBoxAscent + Math.max(0, ink().actualBoundingBoxDescent - PLATE_BIG.sink) > PLATE_BIG.bottom - PLATE_BIG.top && px > 8) px = fitText(c, p.big, 'display', px - 4, 900);
    c.fillText(p.big, 512, PLATE_BIG.bottom - Math.max(0, ink().actualBoundingBoxDescent - PLATE_BIG.sink));
  });
}

/** the balance dial: engraved ticks on an arc (drawn on a full disc, the mesh is a sector) */
export function dialTexture() {
  return canvasTex(512, 512, (c) => {
    c.clearRect(0, 0, 512, 512);
    c.translate(256, 256);
    c.strokeStyle = 'rgba(30,20,8,0.95)';
    for (let i = 0; i <= 40; i++) {
      const a = -(Math.PI * 0.3 + (i / 40) * Math.PI * 0.4);
      const long = i % 5 === 0;
      c.lineWidth = long ? 4 : 2;
      c.beginPath();
      c.moveTo(Math.cos(a) * (long ? 186 : 204), Math.sin(a) * (long ? 186 : 204));
      c.lineTo(Math.cos(a) * 236, Math.sin(a) * 236);
      c.stroke();
    }
    c.lineWidth = 3;
    c.beginPath();
    c.arc(0, 0, 238, -Math.PI * 0.7, -Math.PI * 0.3);
    c.stroke();
  });
}

// ------------------------------------------------------------------ river: the beaver's instruction tape
/**
 * The tape that prints out of the beaver's DNA: a dam drawing and its steps.
 * u runs along the tape (0 = the end at the helix).
 */
export function tapeTexture(title: string, steps: string[]) {
  const W = 2048, H = 256;
  return canvasTex(W, H, (c) => {
    c.fillStyle = C.paper;
    c.fillRect(0, 0, W, H);
    grain(c, W, H, 11, 0.05);
    // sprocket holes
    c.fillStyle = 'rgba(60,45,25,0.35)';
    for (let x = 18; x < W; x += 36) {
      c.fillRect(x, 10, 12, 10);
      c.fillRect(x, H - 20, 12, 10);
    }
    c.strokeStyle = C.ink;
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(0, 32);
    c.lineTo(W, 32);
    c.moveTo(0, H - 32);
    c.lineTo(W, H - 32);
    c.stroke();
    c.fillStyle = C.ink;
    font(c, 'mono', 40, 700);
    c.fillText(title, 40, 112);
    // a little elevation of a dam: water held back by sticks
    const dx = 40, dy = 132;
    c.strokeStyle = C.pencil;
    c.lineWidth = 3;
    c.beginPath();
    for (let x = 0; x < 230; x += 6) c.lineTo(dx + x, dy + 50 + Math.sin(x * 0.12) * 3);
    c.stroke();
    c.strokeStyle = C.ink;
    c.lineWidth = 3;
    for (let k = 0; k < 14; k++) {
      const x = dx + 230 + (k % 7) * 9;
      const y = dy + 26 + Math.floor(k / 7) * 26;
      c.beginPath();
      c.moveTo(x - 18, y + 20);
      c.lineTo(x + 18, y - 14);
      c.stroke();
    }
    c.beginPath();
    c.moveTo(dx + 210, dy + 80);
    c.quadraticCurveTo(dx + 262, dy - 4, dx + 314, dy + 80);
    c.stroke();
    // the steps
    font(c, 'mono', 28, 500);
    let x = 390;
    steps.forEach((s, i) => {
      c.fillStyle = C.ink;
      c.fillText(`${String(i + 1).padStart(2, '0')}  ${s}`, x, 150);
      c.strokeStyle = C.inkSoft;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(x, 172);
      c.lineTo(x + c.measureText(`${String(i + 1).padStart(2, '0')}  ${s}`).width, 172);
      c.stroke();
      x += c.measureText(`${String(i + 1).padStart(2, '0')}  ${s}`).width + 34;
    });
  });
}

/** a rubber stamp impression (ink, slightly worn), transparent around it */
export function stampTexture(lines: string[], color = C.ink, w = 1024, h = 360) {
  return canvasTex(w, h, (c) => {
    c.clearRect(0, 0, w, h);
    c.save();
    c.translate(w / 2, h / 2);
    c.rotate(-0.04);
    c.strokeStyle = color;
    c.fillStyle = color;
    c.lineWidth = 12;
    roundRect(c, -w / 2 + 20, -h / 2 + 20, w - 40, h - 40, 26);
    c.stroke();
    c.lineWidth = 4;
    roundRect(c, -w / 2 + 40, -h / 2 + 40, w - 80, h - 80, 16);
    c.stroke();
    c.textAlign = 'center';
    if (lines.length === 1) {
      fitText(c, lines[0], 'display', 200, w - 140);
      c.fillText(lines[0], 0, 70);
    } else {
      fitText(c, lines[0], 'display', 150, w - 140);
      c.fillText(lines[0], 0, -2);
      fitText(c, lines[1], 'mono', 64, w - 160, 700);
      c.fillText(lines[1], 0, 100);
    }
    c.restore();
    // wear: knock out specks
    c.globalCompositeOperation = 'destination-out';
    let s = lines.join('').length * 31 + 7;
    const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 900; i++) {
      c.globalAlpha = 0.25 + r() * 0.6;
      c.fillRect(r() * w, r() * h, 1 + r() * 4, 1 + r() * 3);
    }
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
  });
}

// ------------------------------------------------------------------ river: the human's thought card
/**
 * The thought cloud over the human: paper (RGB) and, in a second texture, the
 * dashed dam sketch whose red channel is each stroke's draw order (0..1) and
 * alpha its coverage, so the shader can draw it on stroke by stroke.
 */
const SKETCH_UP = 60;
export function thoughtTextures(notes: { sticks: string; mud: string; water: string; q: string }) {
  const W = 1024, H = 768;
  const cloud = (c: CanvasRenderingContext2D) => {
    c.beginPath();
    const bumps = 14;
    for (let i = 0; i <= bumps; i++) {
      const a = (i / bumps) * Math.PI * 2;
      const rx = 440 + 26 * Math.sin(i * 2.7), ry = 300 + 20 * Math.cos(i * 1.9);
      const x = W / 2 + Math.cos(a) * rx, y = H / 2 + Math.sin(a) * ry;
      if (i === 0) c.moveTo(x, y);
      else {
        const am = ((i - 0.5) / bumps) * Math.PI * 2;
        c.quadraticCurveTo(W / 2 + Math.cos(am) * (rx + 70), H / 2 + Math.sin(am) * (ry + 60), x, y);
      }
    }
    c.closePath();
  };
  const paper = canvasTex(W, H, (c) => {
    c.clearRect(0, 0, W, H);
    cloud(c);
    c.fillStyle = C.paper;
    c.fill();
    c.save();
    c.clip();
    grain(c, W, H, 23, 0.05);
    c.restore();
    c.strokeStyle = C.ink;
    c.lineWidth = 6;
    cloud(c);
    c.stroke();
  });
  const sketch = canvasTex(
    W,
    H,
    (c) => {
      c.clearRect(0, 0, W, H);
      // the sketch rides SKETCH_UP higher, so the LEARNED stamp can lie inside the cloud under it
      c.translate(0, -SKETCH_UP);
      const strokes: (() => void)[] = [];
      const ord = (k: number, n: number) => `rgb(${Math.round((k / n) * 255)},0,0)`;
      c.lineCap = 'round';
      // water line upstream, the dam's arch of sticks, mud core, the flow arrow, labels
      strokes.push(() => {
        c.setLineDash([18, 12]);
        c.lineWidth = 7;
        c.beginPath();
        c.moveTo(150, 420);
        c.lineTo(470, 420);
        c.stroke();
      });
      strokes.push(() => {
        c.setLineDash([16, 10]);
        c.lineWidth = 8;
        c.beginPath();
        c.moveTo(420, 560);
        c.quadraticCurveTo(560, 250, 720, 560);
        c.stroke();
      });
      for (let k = 0; k < 6; k++)
        strokes.push(() => {
          c.setLineDash([]);
          c.lineWidth = 6;
          c.beginPath();
          const x = 470 + k * 42, y = 520 - Math.sin((k / 5) * Math.PI) * 170;
          c.moveTo(x - 40, y + 26);
          c.lineTo(x + 40, y - 26);
          c.stroke();
        });
      strokes.push(() => {
        c.setLineDash([10, 10]);
        c.lineWidth = 5;
        c.beginPath();
        c.moveTo(150, 560);
        c.lineTo(880, 560);
        c.stroke();
      });
      strokes.push(() => {
        c.setLineDash([]);
        c.lineWidth = 6;
        c.beginPath();
        c.moveTo(180, 470);
        c.lineTo(330, 470);
        c.lineTo(310, 455);
        c.moveTo(330, 470);
        c.lineTo(310, 485);
        c.stroke();
        font(c, 'mono', 38, 600);
        c.fillText(notes.water, 160, 395);
      });
      strokes.push(() => {
        font(c, 'mono', 38, 600);
        c.fillText(notes.sticks, 640, 300);
        c.lineWidth = 4;
        c.beginPath();
        c.moveTo(650, 312);
        c.lineTo(610, 360);
        c.stroke();
      });
      strokes.push(() => {
        font(c, 'mono', 38, 600);
        c.fillText(notes.mud, 775, 478);
      });
      strokes.push(() => {
        font(c, 'serifI', 64, 500);
        c.fillText(notes.q, 300, 210);
      });
      strokes.forEach((s, k) => {
        c.strokeStyle = ord(k + 1, strokes.length);
        c.fillStyle = ord(k + 1, strokes.length);
        s();
      });
    },
    false,
  );
  sketch.premultiplyAlpha = false;
  return { paper, sketch, aspect: W / H };
}

// ------------------------------------------------------------------ river: solar cells
export function solarTexture() {
  return canvasTex(256, 160, (c) => {
    c.fillStyle = '#0c1a3a';
    c.fillRect(0, 0, 256, 160);
    c.strokeStyle = 'rgba(170,190,230,0.55)';
    c.lineWidth = 2;
    for (let x = 0; x <= 256; x += 32) {
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x, 160);
      c.stroke();
    }
    for (let y = 0; y <= 160; y += 32) {
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(256, y);
      c.stroke();
    }
    c.strokeStyle = 'rgba(220,225,235,0.9)';
    c.lineWidth = 6;
    c.strokeRect(3, 3, 250, 154);
  });
}

// ------------------------------------------------------------------ tiles: PREDICT / STEER
/** a tile face: icon, the big word, the plain-words definition under it */
export function tileTexture(word: string, sub: string[], icon: 'predict' | 'steer') {
  const W = 1024, H = 720;
  return canvasTex(W, H, (c) => {
    c.fillStyle = '#F1EADB';
    c.fillRect(0, 0, W, H);
    grain(c, W, H, word.length * 3, 0.05);
    c.strokeStyle = C.ink;
    c.lineWidth = 10;
    roundRect(c, 26, 26, W - 52, H - 52, 30);
    c.stroke();
    c.lineWidth = 3;
    roundRect(c, 50, 50, W - 100, H - 100, 20);
    c.stroke();
    // icon
    c.save();
    c.translate(W / 2, 190);
    c.strokeStyle = C.pencil;
    c.fillStyle = C.pencil;
    c.lineWidth = 9;
    c.lineCap = 'round';
    if (icon === 'predict') {
      // an eye, and a dashed arrow from it to the yellow light it expects
      c.beginPath();
      c.moveTo(-230, 0);
      c.quadraticCurveTo(-160, -70, -90, 0);
      c.quadraticCurveTo(-160, 70, -230, 0);
      c.stroke();
      c.beginPath();
      c.arc(-160, 0, 22, 0, Math.PI * 2);
      c.fill();
      c.setLineDash([22, 16]);
      c.beginPath();
      c.moveTo(-60, 0);
      c.lineTo(110, 0);
      c.stroke();
      c.setLineDash([]);
      c.beginPath();
      c.moveTo(110, -22);
      c.lineTo(140, 0);
      c.lineTo(110, 22);
      c.stroke();
      c.lineWidth = 6;
      c.strokeStyle = C.ink;
      roundRect(c, 170, -78, 64, 156, 14);
      c.stroke();
      for (let k = 0; k < 3; k++) {
        c.beginPath();
        c.arc(202, -50 + k * 50, 17, 0, Math.PI * 2);
        c.fillStyle = k === 1 ? '#E2A92A' : 'rgba(24,20,15,0.25)';
        c.fill();
        c.stroke();
      }
    } else {
      // a winding path that finds its way to a flag
      c.beginPath();
      c.moveTo(-240, 60);
      c.bezierCurveTo(-140, 60, -170, -60, -60, -60);
      c.bezierCurveTo(40, -60, 20, 60, 120, 60);
      c.lineTo(170, 60);
      c.stroke();
      c.beginPath();
      c.moveTo(150, 40);
      c.lineTo(180, 60);
      c.lineTo(150, 80);
      c.stroke();
      c.strokeStyle = C.ink;
      c.lineWidth = 7;
      c.beginPath();
      c.moveTo(215, 85);
      c.lineTo(215, -80);
      c.stroke();
      c.fillStyle = C.ink;
      c.beginPath();
      c.moveTo(215, -80);
      c.lineTo(290, -55);
      c.lineTo(215, -30);
      c.closePath();
      c.fill();
      c.strokeStyle = 'rgba(31,63,153,0.35)';
      c.lineWidth = 5;
      c.setLineDash([12, 12]);
      for (const [x1, y1, x2, y2] of [[-150, 0, -110, 100], [-20, -60, 10, -120], [80, 30, 130, -40]]) {
        c.beginPath();
        c.moveTo(x1, y1);
        c.lineTo(x2, y2);
        c.stroke();
      }
      c.setLineDash([]);
    }
    c.restore();
    c.fillStyle = C.ink;
    c.textAlign = 'center';
    fitText(c, word, 'display', 250, W - 160);
    c.fillText(word, W / 2, 500);
    // the plain-words definition is the point of the tile (it read at 1.8:1 in soft ink): full ink, a touch larger
    c.fillStyle = C.ink;
    font(c, 'serifI', 54, 500);
    sub.forEach((l, i) => c.fillText(l, W / 2, 578 + i * 58));
  });
}

/** the tiles' backs: brass-stamped question mark */
export function tileBackTexture() {
  return canvasTex(512, 360, (c) => {
    c.fillStyle = '#2A2016';
    c.fillRect(0, 0, 512, 360);
    c.strokeStyle = C.brass;
    c.lineWidth = 6;
    roundRect(c, 18, 18, 476, 324, 20);
    c.stroke();
    c.fillStyle = C.brass;
    c.textAlign = 'center';
    font(c, 'display', 220);
    c.fillText('?', 256, 260);
  });
}

// ------------------------------------------------------------------ town: the street map
/**
 * The board-game town printed on the board: streets (spacing `step`, `n` lines
 * each way, centred), blocks, two named streets and the airport's apron.
 * Covers `size` world units; returned with a world→uv helper.
 */
export function townTexture(o: { size: number; n: number; step: number; streetW: number; names: { blvd: string; second: string; airport: string } }) {
  const PX = 2048;
  const k = PX / o.size;
  const X = (w: number) => PX / 2 + w * k;
  const half = ((o.n - 1) / 2) * o.step;
  return canvasTex(PX, PX, (c) => {
    c.clearRect(0, 0, PX, PX);
    // blocks: lightly tinted paper with a hatch border
    c.fillStyle = 'rgba(205,188,150,0.28)';
    for (let i = 0; i < o.n - 1; i++)
      for (let j = 0; j < o.n - 1; j++) {
        const x0 = X(-half + i * o.step + o.streetW / 2), y0 = X(-half + j * o.step + o.streetW / 2);
        const s = (o.step - o.streetW) * k;
        c.fillRect(x0, y0, s, s);
        c.strokeStyle = 'rgba(24,20,15,0.35)';
        c.lineWidth = 2;
        c.strokeRect(x0 + 4, y0 + 4, s - 8, s - 8);
      }
    // streets: ink kerbs and dashed centre lines
    for (let i = 0; i < o.n; i++) {
      const p = X(-half + i * o.step);
      const w = o.streetW * k;
      c.strokeStyle = 'rgba(24,20,15,0.75)';
      c.lineWidth = 3;
      for (const [x1, y1, x2, y2] of [
        [p - w / 2, X(-half - 0.1), p - w / 2, X(half + 0.1)],
        [p + w / 2, X(-half - 0.1), p + w / 2, X(half + 0.1)],
        [X(-half - 0.1), p - w / 2, X(half + 0.1), p - w / 2],
        [X(-half - 0.1), p + w / 2, X(half + 0.1), p + w / 2],
      ]) {
        c.beginPath();
        c.moveTo(x1, y1);
        c.lineTo(x2, y2);
        c.stroke();
      }
      c.strokeStyle = 'rgba(24,20,15,0.4)';
      c.lineWidth = 2;
      c.setLineDash([14, 12]);
      c.beginPath();
      c.moveTo(p, X(-half - 0.1));
      c.lineTo(p, X(half + 0.1));
      c.moveTo(X(-half - 0.1), p);
      c.lineTo(X(half + 0.1), p);
      c.stroke();
      c.setLineDash([]);
    }
    // street names
    c.fillStyle = 'rgba(24,20,15,0.85)';
    font(c, 'mono', 22, 600);
    c.save();
    c.translate(X(half) + 14, X(-half + 1.5 * o.step));
    c.rotate(Math.PI / 2);
    c.fillText(o.names.blvd, 0, 0);
    c.restore();
    c.fillText(o.names.second, X(-half + 0.5 * o.step) - 60, X(-half + 4 * o.step) - 16);
    // the airport apron beyond the corner
    const ax = X(half + 0.32), ay = X(-half - 0.32);
    c.save();
    c.translate(ax, ay);
    c.rotate(-Math.PI / 4);
    c.fillStyle = 'rgba(60,60,64,0.55)';
    c.fillRect(-260, -36, 520, 72);
    c.strokeStyle = 'rgba(245,240,230,0.9)';
    c.lineWidth = 4;
    c.setLineDash([26, 18]);
    c.beginPath();
    c.moveTo(-240, 0);
    c.lineTo(240, 0);
    c.stroke();
    c.setLineDash([]);
    c.fillStyle = 'rgba(24,20,15,0.9)';
    font(c, 'display', 64);
    c.textAlign = 'center';
    c.fillText(o.names.airport, 0, 110);
    c.restore();
  });
}

/** the car's thought bubble: a little traffic light whose yellow lamp it expects (and an emissive mask for that lamp) */
export function predictBubble(label: string) {
  const W = 768, H = 576;
  const cloud = (c: CanvasRenderingContext2D) => {
    c.beginPath();
    const n = 12;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2;
      const x = W / 2 + Math.cos(a) * 300, y = H / 2 + Math.sin(a) * 210;
      if (i === 0) c.moveTo(x, y);
      else {
        const am = ((i - 0.5) / n) * Math.PI * 2;
        c.quadraticCurveTo(W / 2 + Math.cos(am) * 370, H / 2 + Math.sin(am) * 270, x, y);
      }
    }
    c.closePath();
  };
  const lamp = (c: CanvasRenderingContext2D, k: number) => [W / 2 - 110, H / 2 - 120 + k * 92] as const;
  const map = canvasTex(W, H, (c) => {
    c.clearRect(0, 0, W, H);
    cloud(c);
    c.fillStyle = C.paper;
    c.fill();
    c.strokeStyle = C.ink;
    c.lineWidth = 6;
    c.stroke();
    // the light's housing and lamps (yellow drawn bright; it glows via the emissive mask)
    c.fillStyle = '#1B1712';
    roundRect(c, W / 2 - 160, H / 2 - 170, 100, 290, 18);
    c.fill();
    for (let k = 0; k < 3; k++) {
      const [x, y] = lamp(c, k);
      c.beginPath();
      c.arc(x, y, 34, 0, Math.PI * 2);
      c.fillStyle = k === 1 ? '#5A4A2A' : '#3A342C';
      c.fill();
    }
    c.fillStyle = C.ink;
    font(c, 'mono', 40, 700);
    c.fillText(label, W / 2 - 30, H / 2 - 20);
    font(c, 'serifI', 46, 500);
    c.fillStyle = C.inkSoft;
    c.fillText('yellow, soon', W / 2 - 30, H / 2 + 50);
  });
  const glow = canvasTex(W, H, (c) => {
    c.fillStyle = '#000';
    c.fillRect(0, 0, W, H);
    const [x, y] = lamp(c, 1);
    const g = c.createRadialGradient(x, y, 0, x, y, 60);
    g.addColorStop(0, '#FFE2A0');
    g.addColorStop(0.55, '#F2B83A');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(x - 70, y - 70, 140, 140);
  });
  return { map, glow, aspect: W / H };
}

// ------------------------------------------------------------------ the finale: domain medallions
export type DomainIcon = 'flask' | 'atom' | 'medicine' | 'rocket' | 'maze' | 'power' | 'wheat' | 'wheel' | 'dam' | 'hive';
function drawIcon(c: CanvasRenderingContext2D, icon: DomainIcon) {
  c.lineCap = 'round';
  c.lineJoin = 'round';
  switch (icon) {
    case 'flask':
      c.beginPath();
      c.moveTo(-34, -90);
      c.lineTo(-34, -20);
      c.lineTo(-92, 80);
      c.quadraticCurveTo(-96, 96, -78, 96);
      c.lineTo(78, 96);
      c.quadraticCurveTo(96, 96, 92, 80);
      c.lineTo(34, -20);
      c.lineTo(34, -90);
      c.moveTo(-50, -90);
      c.lineTo(50, -90);
      c.moveTo(-66, 40);
      c.lineTo(66, 40);
      c.stroke();
      for (const [x, y, r] of [[-20, 66, 10], [18, 58, 7], [0, 20, 6]]) {
        c.beginPath();
        c.arc(x, y, r, 0, Math.PI * 2);
        c.stroke();
      }
      break;
    case 'atom':
      for (let k = 0; k < 3; k++) {
        c.save();
        c.rotate((k * Math.PI) / 3);
        c.beginPath();
        c.ellipse(0, 0, 100, 36, 0, 0, Math.PI * 2);
        c.stroke();
        c.restore();
      }
      c.beginPath();
      c.arc(0, 0, 14, 0, Math.PI * 2);
      c.fill();
      break;
    case 'medicine':
      c.beginPath();
      c.moveTo(0, 86);
      c.bezierCurveTo(-120, 0, -70, -90, 0, -40);
      c.bezierCurveTo(70, -90, 120, 0, 0, 86);
      c.stroke();
      c.beginPath();
      c.moveTo(-100, 4);
      c.lineTo(-40, 4);
      c.lineTo(-22, -34);
      c.lineTo(4, 44);
      c.lineTo(24, 4);
      c.lineTo(100, 4);
      c.stroke();
      break;
    case 'rocket':
      c.beginPath();
      c.moveTo(0, -100);
      c.bezierCurveTo(36, -60, 34, 10, 26, 56);
      c.lineTo(-26, 56);
      c.bezierCurveTo(-34, 10, -36, -60, 0, -100);
      c.moveTo(-26, 30);
      c.lineTo(-56, 74);
      c.lineTo(-24, 66);
      c.moveTo(26, 30);
      c.lineTo(56, 74);
      c.lineTo(24, 66);
      c.moveTo(-14, 66);
      c.quadraticCurveTo(0, 110, 14, 66);
      c.stroke();
      c.beginPath();
      c.arc(0, -36, 14, 0, Math.PI * 2);
      c.stroke();
      break;
    case 'maze': {
      const s = 34;
      c.strokeRect(-3 * s, -3 * s, 6 * s, 6 * s);
      const walls = [[-3, -1, -1, -1], [-1, -1, -1, 1], [1, -3, 1, 0], [-2, 1, 1, 1], [1, 1, 1, 2], [-1, 2, 3, 2], [2, -2, 2, 0], [-3, 0, -2, 0]];
      c.beginPath();
      for (const [a, b, d, e] of walls) {
        c.moveTo(a * s, b * s);
        c.lineTo(d * s, e * s);
      }
      c.stroke();
      // the mouse
      c.beginPath();
      c.ellipse(2 * s - 6, 2.5 * s + 4, 16, 9, 0, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.moveTo(2 * s - 22, 2.5 * s + 4);
      c.quadraticCurveTo(2 * s - 40, 2.5 * s + 20, 2 * s - 52, 2.5 * s + 4);
      c.stroke();
      break;
    }
    case 'power':
      c.beginPath();
      c.moveTo(16, -100);
      c.lineTo(-44, 10);
      c.lineTo(4, 10);
      c.lineTo(-16, 100);
      c.lineTo(46, -16);
      c.lineTo(0, -16);
      c.closePath();
      c.stroke();
      break;
    case 'wheat':
      c.beginPath();
      c.moveTo(0, 100);
      c.lineTo(0, -90);
      for (let k = 0; k < 6; k++) {
        const y = -70 + k * 26;
        c.moveTo(0, y + 10);
        c.quadraticCurveTo(-30, y, -34, y - 22);
        c.moveTo(0, y + 10);
        c.quadraticCurveTo(30, y, 34, y - 22);
      }
      c.stroke();
      break;
    case 'wheel':
      c.beginPath();
      c.arc(0, 0, 90, 0, Math.PI * 2);
      c.moveTo(22, 0);
      c.arc(0, 0, 22, 0, Math.PI * 2);
      for (const a of [-Math.PI / 2 + 0.2, Math.PI / 6, (5 * Math.PI) / 6]) {
        c.moveTo(Math.cos(a) * 22, Math.sin(a) * 22);
        c.lineTo(Math.cos(a) * 90, Math.sin(a) * 90);
      }
      c.stroke();
      break;
    case 'dam':
      c.beginPath();
      c.moveTo(-100, -10);
      c.lineTo(-10, -10);
      c.moveTo(-10, -40);
      c.lineTo(10, -40);
      c.lineTo(40, 80);
      c.lineTo(-10, 80);
      c.closePath();
      c.moveTo(40, 60);
      c.quadraticCurveTo(70, 50, 100, 70);
      c.stroke();
      for (let k = 0; k < 3; k++) {
        c.beginPath();
        c.moveTo(-96, 14 + k * 22);
        c.quadraticCurveTo(-60, 4 + k * 22, -24, 14 + k * 22);
        c.stroke();
      }
      break;
    case 'hive':
      for (let i = -1; i <= 1; i++)
        for (let j = -1; j <= 1; j++) {
          const x = i * 56 + (j % 2 ? 28 : 0), y = j * 48;
          c.beginPath();
          for (let k = 0; k <= 6; k++) {
            const a = (k / 6) * Math.PI * 2 + Math.PI / 6;
            const px = x + Math.cos(a) * 30, py = y + Math.sin(a) * 30;
            if (k === 0) c.moveTo(px, py);
            else c.lineTo(px, py);
          }
          c.stroke();
        }
      break;
  }
}
/** a medallion face: engraved ring, icon, label; and its emissive twin (icon lines only, white on black) */
/** a two-line medallion's block: the icon's height at its 0.5 scale, the gap under it, and the ring's inner radius less a margin (canvas px) */
const MED_ICON_H = 96, MED_GAP = 16, MED_RING = 206;
export function medallionTextures(icon: DomainIcon, label: string, warm = false) {
  const S = 512;
  const face = (c: CanvasRenderingContext2D, glow: boolean) => {
    c.fillStyle = glow ? '#000' : warm ? '#E9DDC2' : '#EFE6D2';
    c.fillRect(0, 0, S, S);
    c.save();
    c.translate(S / 2, S / 2);
    if (!glow) {
      c.strokeStyle = C.ink;
      c.lineWidth = 6;
      c.beginPath();
      c.arc(0, 0, 238, 0, Math.PI * 2);
      c.stroke();
      c.lineWidth = 2;
      c.beginPath();
      c.arc(0, 0, 222, 0, Math.PI * 2);
      c.stroke();
    }
    // the label is the point (it must read at phone size from above): big, one or two lines; the icon small above it
    const words = label.split(' ');
    let lines = [label];
    let px = fitText(c, label, 'display', 150, 400);
    if (words.length > 1 && px < 128) {
      const half = Math.ceil(words.length / 2);
      lines = [words.slice(0, half).join(' '), words.slice(half).join(' ')];
      px = Math.min(...lines.map((l) => fitText(c, l, 'display', 132, 380)));
    }
    // two lines: the icon, the gap and both rows are centred as one block, and each row fits the ring's chord at its own
    // height (PLANTS and A MAZE ran to the ring; MICE IN and ONE touched the icon)
    let twoY: number[] | null = null;
    let iconY = lines.length > 1 ? -128 : -88;
    if (lines.length > 1) {
      for (; px > 60; px -= 2) {
        const capH = px * 0.72, lh = px * 0.92;
        const total = MED_ICON_H + MED_GAP + capH + lh;
        const y1 = -total / 2 + MED_ICON_H + MED_GAP + capH, y2 = y1 + lh;
        font(c, 'display', px);
        const chord = (y: number) => 2 * Math.sqrt(Math.max(0, MED_RING * MED_RING - y * y));
        if (c.measureText(lines[0]).width <= chord(y1 - capH) && c.measureText(lines[1]).width <= chord(y2)) {
          twoY = [y1, y2];
          iconY = -total / 2 + MED_ICON_H / 2;
          break;
        }
      }
    }
    c.save();
    c.translate(0, iconY);
    c.scale(0.5, 0.5);
    c.strokeStyle = glow ? '#FFFFFF' : C.ink;
    c.fillStyle = glow ? '#FFFFFF' : C.ink;
    c.lineWidth = 16;
    drawIcon(c, icon);
    c.restore();
    c.fillStyle = glow ? '#FFFFFF' : C.ink;
    c.textAlign = 'center';
    font(c, 'display', px);
    const lh = px * 0.92;
    const y0 = lines.length > 1 ? 30 : 60 + px * 0.32;
    lines.forEach((l, i) => c.fillText(l, 0, twoY ? twoY[i] : y0 + i * lh));
    c.restore();
  };
  return { map: canvasTex(S, S, (c) => face(c, false)), glow: canvasTex(S, S, (c) => face(c, true)) };
}
