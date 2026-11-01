import * as THREE from 'three';
import { GdBook, INKC, vnoise2, h2, type GdPage, type Scale } from '../../../heroes/gd-book.ts';
import { burin, outline, ellipsePts, borderRules, fleuron, type P } from '../../../heroes/gd-print.ts';
import { edgeWall } from '../../../heroes/gd-b-paper.ts';
import { GD } from '../palette.ts';

/**
 * THE VOLVELLE'S MOUNT (sweep 7, lens B: the dial pages were big pale pages with the scale printed flat). Each dial is
 * framed the way the period's instrument books framed theirs: a sheet of pasteboard, hand-coloured in the dial's own
 * pigment (the brother's vermilion, the twin's azurite, the colours of their pointers), engraved with double border
 * rules, a ring of dentils round a round window, a gilt fleuron in each spandrel and a few gilt stars, pasted over the
 * page so the scale shows through the window. A real board with a cut edge: the low candle rakes across it, lights the
 * window's far rim and throws the near rim's shadow into the window, so the dial sits in a lit well of layered card.
 *
 *   volvelleMount(book, page, { x, y, kind })   (setup; page cm = the dial's pivot)
 *
 * The window clears everything the dial does on the page: the printed scale (radius 5.2), the disc's flip (3.72) and
 * the loose thread laid out across the page when the disc is turned over (its frayed end at about 6.35).
 */

// ---------------------------------------------------------------- tweakables (cm)
/**
 * the board: its size, corner radius, thickness (pasteboard), the window's radius. Its height is the page's room between
 * the year line (11.4 above the page's centre, the dial at 3.4) and the box below (-4.1); the window's ring stands
 * tangent to the border's top and bottom rules, as the period drew a dial inscribed in its frame
 */
export const MOUNT = { w: 15.6, h: 14.4, corner: 0.45, thick: 0.08, window: 6.42 };
/** the engraved frame (cm in from the board's edge, rule widths) and the window's rim (cm out from the cut) */
export const MOUNT_RULES = { inset: 0.3, rule: 0.06, gap: 0.12, cut: 0.05, dentIn: 0.12, dentOut: 0.25, dents: 160, hair: 0.31 };
/**
 * the hand-colour, laid as a colourist laid it: `ground` the wash's strength in the dial's pigment, `margin` the ochre
 * outside the border rules; the wash stops `rim` cm outside the window's cut (a bare paper bezel holds the dentils), its
 * edge strays up to `stray` cm off the rules; `pool` darker blotches where the pigment settled, `tide` the darker line
 * a drying wash leaves at its edge, `grain` the mineral pigment's granulation (dots per cm²)
 */
export const MOUNT_WASH = { ground: 0.7, margin: 0.3, rim: 0.36, stray: 0.06, pool: 0.14, tide: 0.38, grain: 9 };
/** each pigment and the deeper shade it settles into */
export const MOUNT_PIGMENT = { gold: ['#D2462A', '#8C2412'], safe: ['#3D6FB0', '#1C3A72'] } as const;
/** engraved stars in the ground: how many, and their size range (cm) */
export const MOUNT_STARS = { n: 14, r: [0.13, 0.21] as [number, number] };

/** the board's outline with its round window (centred on the dial) */
function mountShape() {
  const { w, h, corner: r, window: win } = MOUNT;
  const x0 = -w / 2, y0 = -h / 2, x1 = w / 2, y1 = h / 2;
  const s = new THREE.Shape();
  s.moveTo(x0 + r, y0);
  s.lineTo(x1 - r, y0);
  s.quadraticCurveTo(x1, y0, x1, y0 + r);
  s.lineTo(x1, y1 - r);
  s.quadraticCurveTo(x1, y1, x1 - r, y1);
  s.lineTo(x0 + r, y1);
  s.quadraticCurveTo(x0, y1, x0, y1 - r);
  s.lineTo(x0, y0 + r);
  s.quadraticCurveTo(x0, y0, x0 + r, y0);
  const hole = new THREE.Path();
  hole.absarc(0, 0, win, 0, Math.PI * 2, true);
  s.holes.push(hole);
  return s;
}

/** a small engraved star: four long rays and four short, cut with the burin (in gilt) */
function star(c: CanvasRenderingContext2D, S: Scale, x: number, y: number, r: number, rot: number) {
  for (let k = 0; k < 8; k++) {
    const a = rot + (k / 8) * Math.PI * 2;
    const rr = k % 2 ? r * 0.55 : r;
    const ray: P[] = [0, 0.5, 1].map((u) => [x + Math.cos(a) * rr * u, y + Math.sin(a) * rr * u]);
    burin(c, S, ray, r * 0.3, { taper: 0, swell: (u) => 1 - 0.92 * u });
  }
}

const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

function drawMount(c: CanvasRenderingContext2D, S: Scale, seed: number) {
  const { w, h, window: win } = MOUNT;
  const R = MOUNT_RULES;
  // the border: a heavy rule and a hairline inside it
  borderRules(c, S, { x0: -w / 2 + R.inset, y0: -h / 2 + R.inset, x1: w / 2 - R.inset, y1: h / 2 - R.inset }, { w: R.rule, gap: R.gap });
  // the window's rim: a rule at the cut, a ring of dentils, a hairline
  outline(c, S, ellipsePts(0, 0, win + R.cut, win + R.cut, 160), 0.04, { closed: true });
  for (let i = 0; i < R.dents; i++) {
    const a = (i / R.dents) * Math.PI * 2;
    burin(c, S, [[Math.cos(a) * (win + R.dentIn), Math.sin(a) * (win + R.dentIn)], [Math.cos(a) * (win + R.dentOut), Math.sin(a) * (win + R.dentOut)]], 0.045, { taper: 0 });
  }
  outline(c, S, ellipsePts(0, 0, win + R.hair, win + R.hair, 160), 0.018, { closed: true });
  // the spandrels: a gilt fleuron in each corner, pointing out along the diagonal, with an engraved star at its root
  const kx = w / 2 - 1.45, ky = h / 2 - 1.45;
  c.save();
  c.fillStyle = c.strokeStyle = INKC.gold;
  for (const [sx, sy] of [[1, 1], [-1, 1], [-1, -1], [1, -1]] as P[]) {
    const a = Math.atan2(sy * ky, sx * kx);
    fleuron(c, S, sx * kx, sy * ky, 1.0, a);
    star(c, S, sx * kx - Math.cos(a) * 0.95, sy * ky - Math.sin(a) * 0.95, 0.3, 0.2);
  }
  // gilt stars scattered in the ground (clear of the window's rim, the border and the corners)
  let placed = 0;
  for (let i = 0; placed < MOUNT_STARS.n && i < 400; i++) {
    const x = (hash(seed + i * 2.1) - 0.5) * (w - 1.8), y = (hash(seed + i * 3.7 + 9) - 0.5) * (h - 1.8);
    if (Math.hypot(x, y) < win + 0.7) continue;
    if (Math.abs(x) > kx - 1.7 && Math.abs(y) > ky - 1.7) continue;
    const r = MOUNT_STARS.r[0] + (MOUNT_STARS.r[1] - MOUNT_STARS.r[0]) * hash(seed + i * 5.3);
    c.fillStyle = c.strokeStyle = placed % 3 ? INKC.black : INKC.gold;
    star(c, S, x, y, r, hash(seed + i) * 1.5);
    placed++;
  }
  c.restore();
}

/** the ground's outline: the border rules' inner rectangle as the colourist's brush followed it (a little off the line) */
function groundPath(S: Scale, seed: number) {
  const { w, h } = MOUNT;
  const inset = MOUNT_RULES.inset + MOUNT_RULES.gap + 0.06, st = MOUNT_WASH.stray;
  const x0 = -w / 2 + inset, y0 = -h / 2 + inset, x1 = w / 2 - inset, y1 = h / 2 - inset;
  const corners: P[] = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  const path = new Path2D();
  let first = true;
  for (let e = 0; e < 4; e++) {
    const [ax, ay] = corners[e], [bx, by] = corners[(e + 1) % 4];
    for (let k = 0; k < 40; k++) {
      const u = k / 40;
      const x = ax + (bx - ax) * u + (vnoise2(e * 7 + u * 9, seed) - 0.5) * 2 * st;
      const y = ay + (by - ay) * u + (vnoise2(e * 7 + u * 9, seed + 5) - 0.5) * 2 * st;
      if (first) path.moveTo(S.x(x), S.y(y));
      else path.lineTo(S.x(x), S.y(y));
      first = false;
    }
  }
  path.closePath();
  return path;
}

/** the bare bezel round the window: the wash stops short of it, its edge wandering a little */
function bezelPath(S: Scale, seed: number) {
  const rr = MOUNT.window + MOUNT_WASH.rim, st = MOUNT_WASH.stray;
  const path = new Path2D();
  for (let k = 0; k <= 160; k++) {
    const a = (k / 160) * Math.PI * 2;
    const r = rr + (vnoise2(Math.cos(a) * 2 + 3, Math.sin(a) * 2 + seed) - 0.5) * 2 * st;
    if (k === 0) path.moveTo(S.x(Math.cos(a) * r), S.y(Math.sin(a) * r));
    else path.lineTo(S.x(Math.cos(a) * r), S.y(Math.sin(a) * r));
  }
  path.closePath();
  return path;
}

function paintMount(c: CanvasRenderingContext2D, S: Scale, kind: 'gold' | 'safe', seed: number) {
  const { w, h } = MOUNT;
  const [pig, deep] = MOUNT_PIGMENT[kind];
  const W = MOUNT_WASH;
  c.save();
  // the margin outside the border: an ochre wash, like a gilt frame's undercoat
  c.globalAlpha = W.margin;
  c.fillStyle = GD.ochre;
  c.fillRect(0, 0, c.canvas.width, c.canvas.height);
  // the ground inside the border, in the dial's own pigment
  const g = groundPath(S, seed), bz = bezelPath(S, seed);
  // the ground = inside the frame, outside the bezel
  const outside = new Path2D();
  outside.rect(0, 0, c.canvas.width, c.canvas.height);
  outside.addPath(bz);
  c.save();
  c.clip(g);
  c.clip(outside, 'evenodd');
  c.globalAlpha = W.ground;
  c.fillStyle = pig;
  c.fillRect(0, 0, c.canvas.width, c.canvas.height);
  // where the pigment settled: soft darker pools, more toward the corners (the brush loaded there)
  for (let i = 0; i < 26; i++) {
    const x = (h2(i, seed, 1) - 0.5) * (w - 1.2), y = (h2(i, seed, 2) - 0.5) * (h - 1.2);
    const r = 0.8 + 1.8 * h2(i, seed, 3);
    const gr = c.createRadialGradient(S.x(x), S.y(y), 0, S.x(x), S.y(y), S.s(r));
    gr.addColorStop(0, deep);
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    c.globalAlpha = W.pool * (0.4 + 0.6 * h2(i, seed, 4)) * (0.6 + 0.4 * Math.min(1, Math.hypot(x, y) / (w * 0.5)));
    c.fillStyle = gr;
    c.fillRect(S.x(x - r), S.y(y + r), S.s(2 * r), S.s(2 * r));
  }
  // the mineral pigment's granulation
  c.fillStyle = deep;
  const n = Math.round(W.grain * w * h);
  for (let i = 0; i < n; i++) {
    const x = (h2(i, seed, 5) - 0.5) * w, y = (h2(i, seed, 6) - 0.5) * h;
    c.globalAlpha = 0.1 + 0.18 * h2(i, seed, 7);
    const r = Math.max(0.5, S.s(0.012 + 0.02 * h2(i, seed, 8)));
    c.fillRect(S.x(x) - r, S.y(y) - r, 2 * r, 2 * r);
  }
  // the tide line a drying wash leaves at its edges (inside the wash only)
  c.globalAlpha = W.tide;
  c.strokeStyle = deep;
  c.lineWidth = Math.max(1, S.s(0.05));
  c.filter = `blur(${Math.max(0.5, S.s(0.015)).toFixed(2)}px)`;
  c.stroke(g);
  c.stroke(bz);
  c.filter = 'none';
  c.restore();
  c.restore();
}

export function volvelleMount(book: GdBook, page: GdPage, o: { x: number; y: number; kind: 'gold' | 'safe' }) {
  const { w, h, thick } = MOUNT;
  const seed = o.kind === 'gold' ? 31 : 57;
  const pc = book.piece(w, h, {
    px: 110,
    seed,
    draw: (c, S) => drawMount(c, S, seed),
    paint: (c, S) => paintMount(c, S, o.kind, seed),
  });
  const shape = mountShape();
  const geo = new THREE.ShapeGeometry(shape, 64);
  {
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    const uv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      uv[i * 2] = (pos.getX(i) + w / 2) / w;
      uv[i * 2 + 1] = (pos.getY(i) + h / 2) / h;
    }
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  }
  const g = page.mount(o.x, o.y, thick + 0.006);
  const front = new THREE.Mesh(geo, pc.front);
  const back = new THREE.Mesh(geo, pc.back);
  back.position.z = -thick;
  // the board's cut edge: a grey-brown pasteboard core (lit where it faces the candle, the window's far rim)
  const edgeG = new THREE.Group();
  edgeG.add(new THREE.Mesh(edgeWall(shape, thick), new THREE.MeshStandardMaterial({ color: 0xbfae88, roughness: 0.92 })));
  book.adopt(edgeG, 0.02);
  for (const m of [front, back, edgeG.children[0] as THREE.Mesh]) {
    m.castShadow = true;
    m.receiveShadow = true;
  }
  g.add(front, back, edgeG);
  return { group: g };
}
