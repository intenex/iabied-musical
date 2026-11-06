/**
 * THE PRINTER'S THINGS ON THE BENCH (No. 12; sweep 8: the sheet lay on bare boards, so the film opened on a pale rectangle on brown). Round
 * the sheet, as a printer leaves them: the key block itself, cut in reverse (the wire, the poles, the hills, the works: raised lines in
 * sumi on pale chiselled cherry), with the shavings of the last cuts; the sumi dish with a brush across it; the knives on their sides;
 * the seal stone by its pot of vermilion paste (the seal the sheet is about to take).
 *
 * All drawn once into a canvas in Canvas2D, in the bench's own lamp (up and to the left; shadows down and to the right, as the sheet's).
 * No words. `benchProps` returns the canvas; wd-print's bench draws it under the sheet, scaling it about the frame's centre with the
 * sheet (the camera moves in over all of it).
 *
 * Tweak: `PLACES` (what stands where, per aspect, design px from the frame's centre at `REF`, the scale the sheet starts at).
 */

/** the sheet's scale at which PLACES are measured: the intro's first frames (intro-print SHEET.start) */
export const REF = 0.72;
/** the canvas is this much larger than the frame, so the props stay crisp as the camera moves in */
const RES = 1.45;

type Draw = (c: CanvasRenderingContext2D, S: number) => void;

/** seeded noise (mulberry32), local: wd-print draws this file's props */
function rng(seed: number) {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const shadow = (c: CanvasRenderingContext2D, blur = 22, dx = 7, dy = 10, a = 0.55) => {
  c.shadowColor = `rgba(8,4,2,${a})`;
  c.shadowBlur = blur;
  c.shadowOffsetX = dx;
  c.shadowOffsetY = dy;
};
const noShadow = (c: CanvasRenderingContext2D) => {
  c.shadowColor = 'transparent';
  c.shadowBlur = 0;
  c.shadowOffsetX = 0;
  c.shadowOffsetY = 0;
};
const roundRect = (c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
};

/** THE KEY BLOCK: 640 x 440, the view cut in reverse. (0, 0) at its centre. */
const keyBlock: Draw = (c) => {
  const w = 640;
  const h = 440;
  const R = rng(77);
  c.save();
  // the block's body and shadow on the bench
  shadow(c, 30, 10, 14, 0.6);
  c.fillStyle = '#6A4630';
  roundRect(c, -w / 2, -h / 2, w, h, 5);
  c.fill();
  noShadow(c);
  c.clip();
  // the cut-away ground: pale cherry, stained grey with old sumi, full of chisel marks along the cut lines
  const g = c.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
  g.addColorStop(0, '#B98C60');
  g.addColorStop(1, '#94693F');
  c.fillStyle = g;
  c.fillRect(-w / 2, -h / 2, w, h);
  for (let i = 0; i < 90; i++) {
    c.strokeStyle = R() < 0.6 ? `rgba(70,42,22,${0.08 + R() * 0.14})` : `rgba(226,186,140,${0.08 + R() * 0.12})`;
    c.lineWidth = 0.7 + R() * 1.2;
    const y = -h / 2 + R() * h;
    c.beginPath();
    c.moveTo(-w / 2, y);
    c.bezierCurveTo(-w / 6, y + (R() - 0.5) * 10, w / 6, y + (R() - 0.5) * 10, w / 2, y + (R() - 0.5) * 6);
    c.stroke();
  }
  // gouge marks: short scoops, each with a lit lip
  for (let i = 0; i < 420; i++) {
    const x = -w / 2 + R() * w;
    const y = -h / 2 + R() * h;
    const a = R() * Math.PI;
    const l = 7 + R() * 16;
    const dx = Math.cos(a) * l;
    const dy = Math.sin(a) * l;
    c.lineCap = 'round';
    c.strokeStyle = `rgba(58,34,18,${0.14 + R() * 0.2})`;
    c.lineWidth = 1.8 + R() * 2.4;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + dx, y + dy);
    c.stroke();
    c.strokeStyle = `rgba(236,200,158,${0.12 + R() * 0.16})`;
    c.lineWidth = 0.8;
    c.beginPath();
    c.moveTo(x - 1.2, y - 1.4);
    c.lineTo(x + dx - 1.2, y + dy - 1.4);
    c.stroke();
  }
  // the raised lines, inked: the view reversed, as a block is. A raised line has a lit side and a cast shadow.
  const raised = (pts: [number, number][], lw: number, closed = false) => {
    const path = () => {
      c.beginPath();
      pts.forEach(([x, y], i) => {
        if (i === 0) c.moveTo(x, y);
        else {
          const [px, py] = pts[i - 1];
          c.quadraticCurveTo(px, py, (px + x) / 2, (py + y) / 2);
        }
      });
      const [lx, ly] = pts[pts.length - 1];
      c.lineTo(lx, ly);
      if (closed) c.closePath();
    };
    c.lineCap = 'round';
    c.lineJoin = 'round';
    // the wood wall of the ridge, down and to the right
    c.strokeStyle = 'rgba(46,26,14,0.75)';
    c.lineWidth = lw + 3.4;
    c.save();
    c.translate(1.6, 2.2);
    path();
    c.stroke();
    c.restore();
    // its lit edge
    c.strokeStyle = 'rgba(232,196,150,0.7)';
    c.lineWidth = lw + 1.6;
    c.save();
    c.translate(-1, -1.2);
    path();
    c.stroke();
    c.restore();
    // the inked top
    c.strokeStyle = '#17120E';
    c.lineWidth = lw;
    path();
    c.stroke();
  };
  // mirror of the print: x runs the other way
  const X = (u: number) => (w / 2) * (1 - 2 * u) * 0.94;
  const Y = (v: number) => -h / 2 + v * h * 0.96 + h * 0.02;
  const P = (u: number, v: number): [number, number] => [X(u), Y(v)];
  // the frame's border
  raised([P(0.02, 0.02), P(0.98, 0.02), P(0.98, 0.98), P(0.02, 0.98), P(0.02, 0.02)], 2.2);
  // the wires
  raised([P(0.14, 0.04), P(0.45, 0.17), P(0.72, 0.25), P(0.98, 0.3)], 2);
  raised([P(0.26, 0.04), P(0.55, 0.13), P(0.8, 0.19), P(0.98, 0.22)], 2);
  raised([P(0.1, 0.24), P(0.36, 0.36), P(0.68, 0.45), P(0.98, 0.42)], 2);
  // the pole and its arms
  raised([P(0.075, 0.98), P(0.105, 0.02)], 5);
  raised([P(0.125, 0.98), P(0.14, 0.02)], 2.2);
  raised([P(0.1, 0.08), P(0.19, 0.08)], 3.2);
  raised([P(0.1, 0.25), P(0.18, 0.25)], 3.2);
  // the hills
  raised([P(0.02, 0.56), P(0.2, 0.52), P(0.36, 0.42), P(0.46, 0.4), P(0.6, 0.5), P(0.76, 0.58)], 2.6);
  raised([P(0.02, 0.6), P(0.16, 0.57), P(0.3, 0.6), P(0.46, 0.66)], 2);
  // the works: sawtooth roofs, chimneys
  for (const [u0, n] of [[0.47, 3], [0.6, 3], [0.74, 2]] as [number, number][]) {
    const pts: [number, number][] = [P(u0, 0.68)];
    for (let i = 0; i < n; i++) {
      const a = u0 + i * 0.032;
      pts.push(P(a, 0.62), P(a + 0.028, 0.58), P(a + 0.032, 0.62));
    }
    pts.push(P(u0 + n * 0.032, 0.68));
    raised(pts, 2);
  }
  raised([P(0.5, 0.6), P(0.505, 0.42)], 3);
  raised([P(0.545, 0.6), P(0.55, 0.38)], 3);
  // the shore, the road, the dikes
  raised([P(0.98, 0.62), P(0.86, 0.66), P(0.72, 0.72), P(0.66, 0.84), P(0.62, 0.98)], 2.8);
  raised([P(0.5, 0.69), P(0.47, 0.8), P(0.42, 0.98)], 2.4);
  raised([P(0.55, 0.69), P(0.55, 0.8), P(0.56, 0.98)], 2.4);
  raised([P(0.02, 0.72), P(0.46, 0.72)], 1.6);
  raised([P(0.02, 0.8), P(0.44, 0.8)], 1.6);
  raised([P(0.2, 0.72), P(0.12, 0.98)], 1.6);
  raised([P(0.6, 0.72), P(0.68, 0.72)], 1.6);
  // the sumi's stain round the lines: the block has printed before
  const st = c.createRadialGradient(0, 0, 40, 0, 0, 420);
  st.addColorStop(0, 'rgba(24,18,14,0.22)');
  st.addColorStop(1, 'rgba(24,18,14,0.05)');
  c.fillStyle = st;
  c.fillRect(-w / 2, -h / 2, w, h);
  c.restore();
  // its edge: lit on two sides, dark on two
  c.lineWidth = 2;
  c.strokeStyle = 'rgba(240,206,160,0.5)';
  c.beginPath();
  c.moveTo(-w / 2 + 1, h / 2 - 3);
  c.lineTo(-w / 2 + 1, -h / 2 + 1);
  c.lineTo(w / 2 - 3, -h / 2 + 1);
  c.stroke();
  c.strokeStyle = 'rgba(30,16,8,0.8)';
  c.beginPath();
  c.moveTo(-w / 2 + 2, h / 2 - 1);
  c.lineTo(w / 2 - 1, h / 2 - 1);
  c.lineTo(w / 2 - 1, -h / 2 + 2);
  c.stroke();
};

/** a curl of cherry, freshly cut: a flat ribbon that tapers at both ends and rolls over itself once */
const shaving = (seed: number): Draw => (c) => {
  const R = rng(seed);
  const l = 20 + R() * 22;
  const curl = 0.5 + R() * 0.9;
  const wd = 7 + R() * 6;
  const N = 18;
  const mid: [number, number][] = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const a = u * curl * Math.PI;
    const r = l * (1 - u * 0.45);
    mid.push([Math.cos(a) * r - l * 0.5, Math.sin(a) * r * 0.7]);
  }
  const side = (sgn: number) =>
    mid.map(([x, y], i) => {
      const [ax, ay] = mid[Math.max(0, i - 1)];
      const [bx, by] = mid[Math.min(N, i + 1)];
      const nl = Math.hypot(bx - ax, by - ay) || 1;
      const w = (wd / 2) * Math.pow(Math.sin((i / N) * Math.PI), 0.6);
      return [x - (sgn * (by - ay) * w) / nl, y + (sgn * (bx - ax) * w) / nl] as [number, number];
    });
  const L = side(1);
  const Rt = side(-1).reverse();
  const poly = [...L, ...Rt];
  c.save();
  shadow(c, 5, 2, 3, 0.45);
  const g = c.createLinearGradient(-l, -l, l, l);
  g.addColorStop(0, '#DDB789');
  g.addColorStop(0.55, '#C2946A');
  g.addColorStop(1, '#94683F');
  c.fillStyle = g;
  c.beginPath();
  poly.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  c.fill();
  noShadow(c);
  // the fine lines of the wood along the ribbon, and its lit edge
  c.strokeStyle = 'rgba(92,58,30,0.35)';
  c.lineWidth = 0.7;
  c.beginPath();
  mid.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.stroke();
  c.strokeStyle = 'rgba(246,222,186,0.8)';
  c.lineWidth = 0.9;
  c.beginPath();
  L.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.stroke();
  c.restore();
};

/** the sumi dish, a round glazed saucer with a pool of ink; (0, 0) at its centre, radius 120 */
const inkDish: Draw = (c) => {
  const r = 120;
  c.save();
  shadow(c, 26, 9, 12, 0.6);
  const rim = c.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
  rim.addColorStop(0, '#E9E4D6');
  rim.addColorStop(0.75, '#D6CFBC');
  rim.addColorStop(1, '#A9A08A');
  c.fillStyle = rim;
  c.beginPath();
  c.arc(0, 0, r, 0, Math.PI * 2);
  c.fill();
  noShadow(c);
  // a blue line under the glaze, an old pattern
  c.strokeStyle = 'rgba(44,72,120,0.7)';
  c.lineWidth = 2.2;
  c.beginPath();
  c.arc(0, 0, r * 0.93, 0, Math.PI * 2);
  c.stroke();
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    c.lineWidth = 1.5;
    c.beginPath();
    c.arc(Math.cos(a) * r * 0.885, Math.sin(a) * r * 0.885, 3.2, a, a + Math.PI);
    c.stroke();
  }
  // the bowl's wall
  const wall = c.createRadialGradient(r * 0.1, r * 0.12, r * 0.55, 0, 0, r * 0.84);
  wall.addColorStop(0, '#BFB7A2');
  wall.addColorStop(1, '#8D8571');
  c.fillStyle = wall;
  c.beginPath();
  c.arc(0, 0, r * 0.84, 0, Math.PI * 2);
  c.fill();
  // the ink: black, with the lamp in it
  const ink = c.createRadialGradient(-r * 0.2, -r * 0.24, 2, 0, 0, r * 0.72);
  ink.addColorStop(0, '#2A2622');
  ink.addColorStop(0.5, '#0E0C0A');
  ink.addColorStop(1, '#060505');
  c.fillStyle = ink;
  c.beginPath();
  c.arc(0, 0, r * 0.72, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = 'rgba(255,236,206,0.55)';
  c.beginPath();
  c.ellipse(-r * 0.3, -r * 0.36, r * 0.11, r * 0.045, -0.7, 0, Math.PI * 2);
  c.fill();
  // its meniscus
  c.strokeStyle = 'rgba(220,210,190,0.28)';
  c.lineWidth = 1.2;
  c.beginPath();
  c.arc(0, 0, r * 0.72, 0.5, 2.5);
  c.stroke();
  c.restore();
};

/** a brush, its tip at +x: length 460, the bamboo, the ferrule of thread, the wet hair; (0, 0) at its middle */
const brush: Draw = (c) => {
  const L = 460;
  c.save();
  shadow(c, 12, 5, 8, 0.55);
  const bam = c.createLinearGradient(0, -9, 0, 9);
  bam.addColorStop(0, '#E1CE94');
  bam.addColorStop(0.45, '#C9AE6A');
  bam.addColorStop(1, '#7D6636');
  c.fillStyle = bam;
  roundRect(c, -L / 2, -8, L * 0.74, 16, 7);
  c.fill();
  noShadow(c);
  // nodes in the bamboo
  for (const u of [0.1, 0.34, 0.58]) {
    const x = -L / 2 + u * L;
    c.fillStyle = 'rgba(90,66,30,0.75)';
    c.fillRect(x, -8, 2.4, 16);
    c.fillStyle = 'rgba(240,226,170,0.6)';
    c.fillRect(x + 2.4, -8, 1.4, 16);
  }
  const xf = -L / 2 + L * 0.74;
  // the thread binding
  c.fillStyle = '#7E2A1C';
  c.fillRect(xf - 10, -9, 12, 18);
  c.strokeStyle = 'rgba(30,10,6,0.45)';
  c.lineWidth = 1;
  for (let i = 0; i < 6; i++) {
    c.beginPath();
    c.moveTo(xf - 9 + i * 2, -9);
    c.lineTo(xf - 9 + i * 2, 9);
    c.stroke();
  }
  // the hair, wet with sumi
  shadow(c, 8, 3, 5, 0.5);
  const hair = c.createLinearGradient(0, -12, 0, 12);
  hair.addColorStop(0, '#34302C');
  hair.addColorStop(0.5, '#141210');
  hair.addColorStop(1, '#070606');
  c.fillStyle = hair;
  c.beginPath();
  c.moveTo(xf + 2, -9);
  c.bezierCurveTo(xf + 40, -14, xf + 70, -8, L / 2, 0);
  c.bezierCurveTo(xf + 70, 8, xf + 40, 14, xf + 2, 9);
  c.closePath();
  c.fill();
  noShadow(c);
  c.strokeStyle = 'rgba(230,220,200,0.2)';
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(xf + 8, -6);
  c.quadraticCurveTo(xf + 50, -8, L / 2 - 12, -1);
  c.stroke();
  c.restore();
};

/** a carving knife (hangi-to), tip at +x: length 330, a boxwood handle, whipped in hemp, a sliver of steel; (0, 0) at its middle */
const knife = (kind: number): Draw => (c) => {
  const L = 330;
  const HL = 236;
  c.save();
  shadow(c, 10, 4, 7, 0.55);
  const wood = c.createLinearGradient(0, -12, 0, 12);
  wood.addColorStop(0, kind === 1 ? '#C49A68' : '#B98A58');
  wood.addColorStop(0.5, kind === 1 ? '#A87C4C' : '#9B6E42');
  wood.addColorStop(1, '#5E3E22');
  c.fillStyle = wood;
  roundRect(c, -L / 2, -11, HL, 22, 4);
  c.fill();
  noShadow(c);
  // the handle's grain
  const R = rng(kind + 40);
  for (let i = 0; i < 10; i++) {
    c.strokeStyle = `rgba(52,30,14,${0.1 + R() * 0.2})`;
    c.lineWidth = 0.8;
    const y = -9 + R() * 18;
    c.beginPath();
    c.moveTo(-L / 2 + 4, y);
    c.lineTo(-L / 2 + HL - 4, y + (R() - 0.5) * 2);
    c.stroke();
  }
  // the hemp whipping
  const xw = -L / 2 + HL - 44;
  c.fillStyle = '#CDBB94';
  c.fillRect(xw, -11.5, 44, 23);
  c.strokeStyle = 'rgba(70,52,28,0.55)';
  c.lineWidth = 1.1;
  for (let i = 0; i < 16; i++) {
    c.beginPath();
    c.moveTo(xw + i * 2.8, -11.5);
    c.lineTo(xw + i * 2.8 + 1.2, 11.5);
    c.stroke();
  }
  // the steel
  const xs = -L / 2 + HL;
  shadow(c, 6, 2.5, 4, 0.5);
  const st = c.createLinearGradient(0, -6, 0, 6);
  st.addColorStop(0, '#E3E5E2');
  st.addColorStop(0.45, '#A9ADAC');
  st.addColorStop(1, '#55595A');
  c.fillStyle = st;
  c.beginPath();
  if (kind === 2) {
    // a gouge: square-ended, hollow
    c.moveTo(xs, -6);
    c.lineTo(L / 2, -5);
    c.lineTo(L / 2, 5);
    c.lineTo(xs, 6);
  } else {
    // a knife: its edge raking to a point
    c.moveTo(xs, -5.5);
    c.lineTo(L / 2 - 26, -5.5);
    c.lineTo(L / 2, 5);
    c.lineTo(xs, 5.5);
  }
  c.closePath();
  c.fill();
  noShadow(c);
  c.strokeStyle = 'rgba(255,255,250,0.75)';
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(xs + 4, -3.6);
  c.lineTo(L / 2 - 30, -3.6);
  c.stroke();
  c.restore();
};

/** the seal: a stone, seen from above and a little from the side, with a pot of vermilion paste; (0, 0) between them */
const sealSet: Draw = (c) => {
  c.save();
  // the pot
  c.translate(66, 8);
  shadow(c, 18, 7, 10, 0.6);
  c.fillStyle = '#D7D2C3';
  c.beginPath();
  c.arc(0, 0, 58, 0, Math.PI * 2);
  c.fill();
  noShadow(c);
  c.strokeStyle = 'rgba(44,72,120,0.65)';
  c.lineWidth = 1.8;
  c.beginPath();
  c.arc(0, 0, 52, 0, Math.PI * 2);
  c.stroke();
  const pa = c.createRadialGradient(-12, -14, 3, 0, 0, 44);
  pa.addColorStop(0, '#E2503A');
  pa.addColorStop(0.6, '#C63A26');
  pa.addColorStop(1, '#8E2616');
  c.fillStyle = pa;
  c.beginPath();
  c.arc(0, 0, 44, 0, Math.PI * 2);
  c.fill();
  // the paste, worked with a spatula: a few soft ridges
  c.strokeStyle = 'rgba(255,170,140,0.28)';
  c.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    c.beginPath();
    c.arc(4 - i * 2, 6 - i * 3, 16 + i * 7, 3.6 + i * 0.5, 5.2 + i * 0.5);
    c.stroke();
  }
  c.translate(-66, -8);
  // the stone: a soapstone block standing on the bench, its top toward the lamp
  c.translate(-54, 0);
  c.rotate(-0.28);
  shadow(c, 16, 8, 11, 0.6);
  const top = c.createLinearGradient(-36, -36, 36, 36);
  top.addColorStop(0, '#B7BFA8');
  top.addColorStop(1, '#7E8A72');
  c.fillStyle = top;
  roundRect(c, -36, -36, 72, 72, 6);
  c.fill();
  noShadow(c);
  // the stone's veins and worn edge
  const R = rng(9);
  for (let i = 0; i < 7; i++) {
    c.strokeStyle = `rgba(52,62,48,${0.14 + R() * 0.2})`;
    c.lineWidth = 0.8 + R();
    c.beginPath();
    c.moveTo(-36, -30 + R() * 60);
    c.bezierCurveTo(-10, -30 + R() * 60, 10, -30 + R() * 60, 36, -30 + R() * 60);
    c.stroke();
  }
  c.strokeStyle = 'rgba(232,238,220,0.55)';
  c.lineWidth = 1.6;
  c.beginPath();
  c.moveTo(-34, 30);
  c.lineTo(-34, -34);
  c.lineTo(32, -34);
  c.stroke();
  c.strokeStyle = 'rgba(40,46,36,0.65)';
  c.beginPath();
  c.moveTo(-32, 35);
  c.lineTo(35, 35);
  c.lineTo(35, -32);
  c.stroke();
  // vermilion on its foot, showing at one corner where it was last pressed
  c.fillStyle = 'rgba(190,52,32,0.55)';
  c.fillRect(-36, 31, 72, 5);
  c.restore();
};

interface Place {
  d: Draw;
  x: number;
  y: number;
  r?: number;
  s?: number;
}
const shavings = (cx: number, cy: number, n: number, spread: [number, number], seed: number): Place[] => {
  const R = rng(seed);
  return Array.from({ length: n }, (_, i) => ({ d: shaving(seed * 10 + i), x: cx + (R() - 0.5) * spread[0], y: cy + (R() - 0.5) * spread[1], r: R() * 6.28, s: 0.7 + R() * 0.6 }));
};

/**
 * What stands where: design px from the frame's centre at the sheet's first scale (`REF`). 16:9's margins are the tall strips left and right
 * (x beyond ±691) and low strips above and below (y beyond ±389); 9:16's are short strips left and right (x beyond ±389) and wide strips above
 * and below (y beyond ±691).
 */
const PLACES: { l: Place[]; p: Place[] } = {
  l: [
    { d: keyBlock, x: -1060, y: -180, r: -0.09, s: 1 },
    ...shavings(-770, 250, 9, [120, 260], 3),
    { d: sealSet, x: -828, y: 440, r: 0.12, s: 0.92 },
    { d: inkDish, x: 836, y: -300, s: 0.86 },
    { d: brush, x: 860, y: -120, r: 2.0, s: 0.84 },
    { d: knife(1), x: 800, y: 170, r: 1.48, s: 0.96 },
    { d: knife(2), x: 858, y: 200, r: 1.62, s: 0.96 },
    { d: knife(3), x: 916, y: 160, r: 1.54, s: 0.96 },
    ...shavings(800, 440, 4, [130, 60], 5),
  ],
  p: [
    { d: keyBlock, x: -300, y: -1010, r: -0.05, s: 0.98 },
    ...shavings(-240, -730, 9, [460, 60], 3),
    { d: inkDish, x: 360, y: -830, s: 0.9 },
    { d: brush, x: 300, y: -770, r: 0.12, s: 0.8 },
    { d: knife(1), x: -250, y: 760, r: 0.03, s: 1 },
    { d: knife(2), x: -226, y: 816, r: -0.05, s: 1 },
    { d: knife(3), x: -270, y: 872, r: 0.02, s: 1 },
    { d: sealSet, x: 330, y: 820, r: 0.1, s: 1 },
    ...shavings(70, 770, 7, [180, 90], 5),
  ],
};

const CACHE = new Map<string, HTMLCanvasElement>();

/** the props on a transparent canvas of the frame's size x RES (drawn once per aspect) */
export function benchProps(W: number, H: number, portrait: boolean) {
  const key = `${W}x${H}`;
  const hit = CACHE.get(key);
  if (hit) return hit;
  const cv = document.createElement('canvas');
  cv.width = Math.round(W * RES);
  cv.height = Math.round(H * RES);
  const c = cv.getContext('2d')!;
  c.scale(RES, RES);
  c.translate(W / 2, H / 2);
  for (const p of portrait ? PLACES.p : PLACES.l) {
    c.save();
    c.translate(p.x, p.y);
    c.rotate(p.r ?? 0);
    c.scale(p.s ?? 1, p.s ?? 1);
    p.d(c, 1);
    c.restore();
  }
  CACHE.set(key, cv);
  return cv;
}

/** draw them under the sheet (hud), scaled about the frame's centre with the sheet (the camera moving in over the bench) */
export function drawBenchProps(c: CanvasRenderingContext2D, W: number, H: number, portrait: boolean, scale: number, alpha = 1) {
  const cv = benchProps(W, H, portrait);
  const k = scale / REF;
  c.save();
  c.globalAlpha = alpha;
  c.translate(W / 2, H / 2);
  c.scale(k / RES, k / RES);
  c.drawImage(cv, -cv.width / 2, -cv.height / 2);
  c.restore();
}
