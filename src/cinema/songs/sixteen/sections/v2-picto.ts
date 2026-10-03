/**
 * PICTOGRAMS for builder D's printed media (2D canvas, design box 100 × 100,
 * drawn at (x, y) top-left with size s). The safety-sign idiom: thick strokes,
 * round caps, one ink each.
 *
 *   runner(c, x, y, s, o)   the escape pictogram: a running figure through a door (the exit sign's
 *                           own figure; the guard's card shows it as "LISTEN FOR:")
 *   bell(c, x, y, s, o)     an alarm bell on its mount, with its striker (o.ring adds vibration arcs)
 *   door(c, x, y, w, h)     a plain door, ajar onto darkness, with an exit sign box above it
 *   honeyPot(c, x, y, s, label)  a pot of honey with drips and a dipper (the honeypot joke)
 *   squiggle(c, pts)        a looping scribble of thought along a path
 */

type C = CanvasRenderingContext2D;

/** the running figure's limbs, in the 100-unit box: [polyline, width] */
const RUNNER: [number[][], number][] = [
  // torso
  [
    [
      [45, 31],
      [35, 57],
    ],
    12,
  ],
  // front arm (toward the door)
  [
    [
      [44, 34],
      [56, 43],
      [66, 35],
    ],
    8.5,
  ],
  // back arm
  [
    [
      [41, 35],
      [30, 45],
      [19, 41],
    ],
    8.5,
  ],
  // front leg
  [
    [
      [35, 57],
      [50, 66],
      [53, 86],
      [61, 86],
    ],
    10,
  ],
  // back leg
  [
    [
      [35, 57],
      [25, 73],
      [9, 75],
    ],
    10,
  ],
];

export interface RunnerO {
  /** draw the door frame (the exit sign's open doorway) */
  door?: boolean;
  /** stroke instead of fill-weight (a thin line pictogram, e.g. a thought tracing the shape) */
  thin?: number;
  /** progress 0..1: draw the limbs in order (a shape forming) */
  u?: number;
}

export function runner(c: C, x: number, y: number, s: number, o: RunnerO = {}) {
  const k = s / 100;
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  const u = o.u ?? 1;
  if (o.door) {
    c.lineWidth = o.thin ?? 6;
    c.beginPath();
    c.moveTo(70, 92);
    c.lineTo(70, 10);
    c.lineTo(94, 10);
    c.lineTo(94, 92);
    c.stroke();
  }
  // head
  const parts = RUNNER.length + 1;
  if (u > 0) {
    c.beginPath();
    c.arc(49, 19, 8.5, 0, Math.PI * 2 * Math.min(1, u * parts));
    if (o.thin) {
      c.lineWidth = o.thin;
      c.stroke();
    } else c.fill();
  }
  RUNNER.forEach(([pts, w], i) => {
    const pu = Math.max(0, Math.min(1, u * parts - (i + 1)));
    if (pu <= 0) return;
    c.lineWidth = o.thin ?? w;
    c.beginPath();
    // partial polyline by length
    let total = 0;
    for (let j = 1; j < pts.length; j++) total += Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1]);
    let left = total * pu;
    c.moveTo(pts[0][0], pts[0][1]);
    for (let j = 1; j < pts.length && left > 0; j++) {
      const l = Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1]);
      const f = Math.min(1, left / l);
      c.lineTo(pts[j - 1][0] + (pts[j][0] - pts[j - 1][0]) * f, pts[j - 1][1] + (pts[j][1] - pts[j - 1][1]) * f);
      left -= l;
    }
    c.stroke();
  });
  c.restore();
}

/** the runner's limb polylines in the 100-unit box (for light-painting the same shape in 3D) */
export function runnerStrokes(): number[][][] {
  const head: number[][] = [];
  for (let i = 0; i <= 16; i++) {
    const a = (i / 16) * Math.PI * 2 - Math.PI / 2;
    head.push([49 + Math.cos(a) * 8.5, 19 + Math.sin(a) * 8.5]);
  }
  return [head, ...RUNNER.map(([p]) => p)];
}

export interface BellO {
  ring?: boolean;
  /** stroke width multiplier */
  weight?: number;
}

export function bell(c: C, x: number, y: number, s: number, o: BellO = {}) {
  const k = s / 100;
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  // mount plate and bracket
  c.fillRect(44, 4, 12, 10);
  c.fillRect(48, 12, 4, 10);
  // the gong: a dome with a lip
  c.beginPath();
  c.moveTo(18, 70);
  c.bezierCurveTo(18, 40, 30, 22, 50, 22);
  c.bezierCurveTo(70, 22, 82, 40, 82, 70);
  c.lineTo(88, 76);
  c.lineTo(12, 76);
  c.closePath();
  c.fill();
  // the striker on its arm, below
  c.lineWidth = 5 * (o.weight ?? 1);
  c.beginPath();
  c.moveTo(50, 76);
  c.lineTo(50, 86);
  c.stroke();
  c.beginPath();
  c.arc(50, 90, 6, 0, Math.PI * 2);
  c.fill();
  if (o.ring) {
    c.lineWidth = 5 * (o.weight ?? 1);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const r = 46 + i * 11;
        c.beginPath();
        c.arc(50, 50, r, side < 0 ? Math.PI - 0.45 : -0.45, side < 0 ? Math.PI + 0.45 : 0.45);
        c.stroke();
      }
    }
  }
  c.restore();
}

/** a door ajar onto darkness (outline in the current stroke; darkness in `dark`) with an exit sign box above */
export function door(c: C, x: number, y: number, w: number, h: number, o: { line: number; dark: string; ajar?: number }) {
  c.save();
  c.lineWidth = o.line;
  c.lineJoin = 'round';
  // frame
  c.strokeRect(x, y, w, h);
  // the gap (darkness) and the leaf swung toward us
  const aj = o.ajar ?? 0.35;
  c.fillStyle = o.dark;
  c.fillRect(x + o.line * 0.5, y + o.line * 0.5, w * aj, h - o.line);
  const lx = x + w * aj;
  c.beginPath();
  c.moveTo(lx, y);
  c.lineTo(x + w * 1.08, y - h * 0.05);
  c.lineTo(x + w * 1.08, y + h * 1.04);
  c.lineTo(lx, y + h);
  c.closePath();
  c.stroke();
  // the leaf's panels and its handle
  c.lineWidth = o.line * 0.6;
  const px0 = lx + (x + w * 1.08 - lx) * 0.18;
  const px1 = lx + (x + w * 1.08 - lx) * 0.82;
  c.strokeRect(px0, y + h * 0.1, px1 - px0, h * 0.32);
  c.strokeRect(px0, y + h * 0.52, px1 - px0, h * 0.36);
  c.beginPath();
  c.arc(lx + (x + w * 1.08 - lx) * 0.12, y + h * 0.5, o.line * 0.9, 0, Math.PI * 2);
  c.stroke();
  c.restore();
}

/** a squat pot of honey with drips over the rim and a dipper; label band text in `label` */
export function honeyPot(c: C, x: number, y: number, s: number, o: { label: string; ink: string; band: string; line: number }) {
  const k = s / 100;
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  c.lineWidth = o.line / k;
  c.lineJoin = 'round';
  c.strokeStyle = o.ink;
  // dipper (behind)
  c.beginPath();
  c.moveTo(62, 26);
  c.lineTo(80, -6);
  c.stroke();
  c.beginPath();
  c.ellipse(82, -9, 5, 7, 0.5, 0, Math.PI * 2);
  c.stroke();
  // body
  c.beginPath();
  c.moveTo(22, 30);
  c.bezierCurveTo(4, 40, 4, 86, 26, 94);
  c.lineTo(74, 94);
  c.bezierCurveTo(96, 86, 96, 40, 78, 30);
  c.closePath();
  c.stroke();
  // rim
  c.beginPath();
  c.ellipse(50, 28, 30, 7, 0, 0, Math.PI * 2);
  c.stroke();
  // drips
  c.beginPath();
  for (const [dx, len] of [
    [30, 12],
    [44, 20],
    [62, 9],
    [70, 16],
  ]) {
    c.moveTo(dx - 3, 33);
    c.quadraticCurveTo(dx - 3, 33 + len, dx, 33 + len + 3);
    c.quadraticCurveTo(dx + 3, 33 + len, dx + 3, 33);
  }
  c.stroke();
  // label band
  c.fillStyle = o.band;
  c.fillRect(16, 56, 68, 20);
  c.strokeRect(16, 56, 68, 20);
  c.fillStyle = o.ink;
  c.font = `900 14px "Big Shoulders Display"`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(o.label, 50, 67, 62);
  c.restore();
}

/** a looping scribble of thought along a polyline path (loops of radius r) */
export function squiggle(c: C, pts: number[][], r: number, loops: number) {
  const segs: number[] = [];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    segs.push(l);
    total += l;
  }
  const at = (d: number) => {
    let i = 0;
    while (i < segs.length - 1 && d > segs[i]) {
      d -= segs[i];
      i++;
    }
    const f = Math.min(1, d / segs[i]);
    const x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f;
    const y = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f;
    const tx = (pts[i + 1][0] - pts[i][0]) / segs[i];
    const ty = (pts[i + 1][1] - pts[i][1]) / segs[i];
    return [x, y, tx, ty];
  };
  c.beginPath();
  const N = Math.max(40, Math.round(loops * 24));
  for (let j = 0; j <= N; j++) {
    const u = j / N;
    const [x, y, tx, ty] = at(u * total);
    const a = u * loops * Math.PI * 2;
    const rr = r * (0.6 + 0.4 * Math.sin(u * 7.3));
    const ox = Math.cos(a) * rr;
    const oy = Math.sin(a) * rr;
    // loops ride along the path: offset in the path's frame
    const X = x + tx * ox - ty * oy;
    const Y = y + ty * ox + tx * oy;
    if (j === 0) c.moveTo(X, Y);
    else c.lineTo(X, Y);
  }
  c.stroke();
}

/**
 * The runner of the guard's escape pictogram alone, without its door: the same
 * head and limbs as sh-chorus.ts drawEscapePictogram (300-unit box), for a
 * thought that takes the runner's shape. Keep in step with C's drawing.
 */
export function escapeRunner(c: C, x: number, y: number, size: number) {
  const s = size / 300;
  const P = (px: number, py: number): [number, number] => [x + px * s, y + py * s];
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.beginPath();
  c.arc(...P(160, 66), 25 * s, 0, Math.PI * 2);
  c.fill();
  const limb = (w: number, pts: [number, number][]) => {
    c.lineWidth = w * s;
    c.beginPath();
    c.moveTo(...P(...pts[0]));
    for (const p of pts.slice(1)) c.lineTo(...P(...p));
    c.stroke();
  };
  limb(36, [
    [146, 106],
    [118, 180],
  ]);
  limb(22, [
    [146, 112],
    [186, 136],
    [212, 112],
  ]);
  limb(22, [
    [140, 114],
    [102, 128],
    [80, 104],
  ]);
  limb(25, [
    [118, 180],
    [166, 204],
    [172, 266],
  ]);
  limb(25, [
    [116, 184],
    [90, 226],
    [44, 238],
  ]);
  c.restore();
}
