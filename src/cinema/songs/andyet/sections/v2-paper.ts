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
/** a kraft luggage tag: name small, weight big */
export function tagTexture(name: string, kg: string) {
  return canvasTex(512, 256, (c) => {
    c.clearRect(0, 0, 512, 256);
    c.beginPath();
    c.moveTo(70, 0);
    c.lineTo(512, 0);
    c.lineTo(512, 256);
    c.lineTo(70, 256);
    c.lineTo(0, 186);
    c.lineTo(0, 70);
    c.closePath();
    c.fillStyle = C.paper;
    c.fill();
    c.save();
    c.clip();
    grain(c, 512, 256, name.length, 0.06);
    c.restore();
    // reinforcement ring and hole
    c.fillStyle = C.kraft;
    c.beginPath();
    c.arc(52, 128, 30, 0, Math.PI * 2);
    c.fill();
    c.globalCompositeOperation = 'destination-out';
    c.beginPath();
    c.arc(52, 128, 13, 0, Math.PI * 2);
    c.fill();
    c.globalCompositeOperation = 'source-over';
    c.strokeStyle = C.ink;
    c.lineWidth = 3;
    c.strokeRect(104, 16, 392, 224);
    c.fillStyle = C.ink;
    fitText(c, name, 'mono', 30, 360, 600);
    c.fillText(name, 124, 66);
    fitText(c, kg, 'display', 138, 360);
    c.fillText(kg, 120, 212);
  });
}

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
    font(c, 'mono', 34, 600);
    c.textAlign = 'center';
    c.fillText(p.top, 512, 84);
    c.fillStyle = back ? C.pencil : C.ink;
    fitText(c, p.big, 'display', 170, 900);
    c.fillText(p.big, 512, 236);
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
    font(c, 'mono', 30, 500);
    let x = 400;
    steps.forEach((s, i) => {
      c.fillStyle = C.ink;
      c.fillText(`${String(i + 1).padStart(2, '0')}  ${s}`, x, 150);
      c.strokeStyle = C.inkSoft;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(x, 172);
      c.lineTo(x + c.measureText(`${String(i + 1).padStart(2, '0')}  ${s}`).width, 172);
      c.stroke();
      x += c.measureText(`${String(i + 1).padStart(2, '0')}  ${s}`).width + 46;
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
        c.fillText(notes.mud, 760, 520);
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
