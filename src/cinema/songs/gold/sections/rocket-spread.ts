import * as THREE from 'three';
import type { GdBook, GdPage, Scale } from '../../../heroes/gd-book.ts';
import { INKC, contactShadow } from '../../../heroes/gd-book.ts';
import * as G from '../../../heroes/gd-print.ts';
import { GdFigure, preloadRoles, type Role, FIG } from '../../../heroes/gd-figures.ts';
import { minJerk } from '../../../kit/motion.ts';
import { seg, clamp01 } from '../../../kit/anim.ts';
import { GD } from '../palette.ts';
import { SHARED, D_ROCKET } from '../copy.ts';
import { RK, drawRocketLeft, drawRocketGround, skyDraw, skyPaint, rocketDraw, rocketCut, hullDraw, hullBack, childrenDraw, cabinPaint, CABIN, crowdDraw, capDraw, capPaint, capShape, stampImpression, stripAt, stripOrder, cellXY, tinyRocket, regBurst, ROW_BURSTS, QB, qBoardDraw, qBoardPaint, qSheetDraw } from './rocket-art.ts';
import { burinD, type C2 } from './d-engrave.ts';

/**
 * ROCKET FOUR's spread (builder D, rocket R1–R8), built into the bridge's book (d-bridge.ts).
 *   LEFT  the mother (gd-c's 'mother', an engineer herself, slide rule and list) facing the rocket; her questions;
 *         the table of real rocket numbers; the engineer's stamp lands on "twenty" and prints 10–20 IN 100 into the
 *         table's empty fourth row (right under "about 1 in 100"); the reader writes "one of those experts thinks
 *         it's more than half" on "experts"; a fool's cap drops onto that note on "crazy"
 *   RIGHT a pop-up launch field: the sky backdrop with the town on its horizon, ROCKET FOUR standing on its fold (a
 *         hull door with portholes; the children's porthole opens on "children"; on "rocket" in "And the rocket is
 *         all of us" the door swings open on everyone aboard), the engineer (gd-c's 'engineer') waving at its foot,
 *         and back to back with him on the same fold an AI maker (a 'boss'): on "That's how they talk about the AI"
 *         the double figure swivels half round on its fold and the AI maker faces us (no figure passes through
 *         another; polish pass); a pull-tab PULL TO LAUNCH that twitches on "launch"; the reader's "Today the town is
 *         everyone."
 *   buildRocket(book, left, right) → RocketSpread   .schedule(times) · .prepare(t) · .update(t)
 * Words: copy.ts › D_ROCKET, SHARED.rocket, SHARED.town.everyone.
 */

/** the hull door stands this far off the rocket's face (cm), so the cut-out people fit behind it */
const DOOR_Z = 0.17;
/** how deep the cut-out people may stand off the cabin wall (cm): less than the door's offset */
const CREW_DEPTH = 0.09;
/**
 * EVERYONE ABOARD (R8): the people standing on the cabin's three decks, cut-out figures (gd-c's roles, flat, pasted on
 * the rocket's face): the town and today, deck by deck from the top. x = cabin cm from its centre; h = height (cm)
 */
export const CREW: { deck: number; role: Role; variant?: number; x: number; facing: 1 | -1; h: number; pose?: string; turn?: number }[] = [
  { deck: 2, role: 'child', variant: 0, x: -1.75, facing: 1, h: 1.55, pose: 'reach' },
  { deck: 2, role: 'sister', x: -0.75, facing: 1, h: 2.25, pose: 'plead' },
  { deck: 2, role: 'brother', x: 0.35, facing: -1, h: 2.4 },
  { deck: 2, role: 'child', variant: 1, x: 1.4, facing: -1, h: 1.5, pose: 'wave' },
  { deck: 1, role: 'washer', x: -1.55, facing: 1, h: 2.3, pose: 'cradle' },
  { deck: 1, role: 'elder', variant: 2, x: -0.45, facing: 1, h: 2.45 },
  { deck: 1, role: 'townswoman', variant: 1, x: 0.6, facing: -1, h: 2.2 },
  { deck: 1, role: 'townsman', variant: 2, x: 1.6, facing: -1, h: 2.35, pose: 'point' },
  { deck: 0, role: 'townsman', variant: 0, x: -1.65, facing: 1, h: 2.35 },
  { deck: 0, role: 'mother', x: -0.6, facing: 1, h: 2.25 },
  { deck: 0, role: 'boss', x: 0.5, facing: -1, h: 2.4 },
  { deck: 0, role: 'townswoman', variant: 2, x: 1.6, facing: -1, h: 2.2, pose: 'gesture' },
];

/**
 * the engineer and the AI maker back to back on one fold swivel half round this long before "talk", over this long (s);
 * the engineer's arms tuck in to his sides as it starts (over `tuck` s), and from `sinkAt` of the way round (when the
 * AI maker begins to cover him) the engineer slides down through the fold's slit, out of sight behind him, over `sink`
 * s, so the AI maker stands alone as he comes to face us (no two heads, no four arms)
 */
const SWIVEL = { lead: 0.3, dur: 0.7, tuck: 0.35, sinkAt: 0.5, sink: 0.5 };
/** the AI maker's height against a standard man (FIG.height): a little smaller, so he hides behind the engineer */
const BOSS_SCALE = 0.88;
/** the AI maker appears this far through the swivel, as the pair passes edge-on */
const BOSS_SHOWS = 0.46;
/** R8: a warm lamp on the decks as the hull door opens, so everyone aboard is the brightest thing in the dusk (cm back
 *  from the rocket's face toward the reader, cm above the door's middle; a narrow cone on the cabin) */
const CABIN_LAMP = { back: 26, up: 4, color: 0xffc68a, intensity: 1500, angle: 0.13, penumbra: 0.75, decay: 1.7 };

/**
 * THE BURSTS FLIP UP (lens B, sweep 7; the table was a flat printed page held ~8 s): each burst in the table's first
 * three rows is a die-cut card lying over its cell with a rocket printed on its back, like its neighbours. On the
 * row's word (`words`: "Rockets BLOW up all the TIME when no one WANTS them to") the row's cards flip up on their top
 * edges, left to right over `spread` s, each over `dur` s with a hair of spring (`zeta`), to `to` rad (past upright,
 * leaning back up the page, so the red burst faces the table's camera); the cell under each shows where the rocket blew
 * up (rocket-art.ts › scorch). `card`: the card's size against its cell; `fat`: its die-cut notches; `px`: print
 * density (px a cm)
 */
export const FLIP = { spread: 0.55, dur: 0.42, to: 2.3, zeta: 0.62, z: 0.012, card: 0.96, fat: 0.74, px: 260 };
/**
 * HER QUESTIONS stand up (lens B, sweep 7; they were printed on the page): her list pinned to a little drafting board
 * (rocket-art.ts › QB) that rises on its foot once the leaf is down, `from` s after the landing, over `dur` s, and
 * leans back `lean` rad from upright, so the note shots see it near face on
 */
export const QRISE = { from: 0.1, dur: 0.8, lean: 0.7 };

/** a damped spring's step response at tau s (0 before), its first peak near `dur`, overshoot set by zeta */
function springIn(tau: number, dur: number, zeta: number) {
  if (tau <= 0) return 0;
  const wd = Math.PI / dur, wn = wd / Math.sqrt(1 - zeta * zeta);
  return 1 - Math.exp(-zeta * wn * tau) * (Math.cos(wd * tau) + (zeta / Math.sqrt(1 - zeta * zeta)) * Math.sin(wd * tau));
}

export const RS = {
  mother: { x: -5.2, y: 5.4, h: 7.2 },
  engineer: { x: 6.2, y: -8.6 },
  /** the AI maker stands back to back with the engineer on his fold (the same spot) */
  boss: { x: 6.2, y: -8.6 },
  /** the reader's notes (page cm boxes: x, y = top-left) */
  expertsNote: { x: 0.2, y: 7.7, w: 9.2, h: 2.6 },
  townNote: { x: -8.4, y: -11.3, w: 16.8, h: 2.0 },
  /** the stamp: its block (cm) and where it lands (page cm, the table's fourth row). As wide as what it prints (the
   *  framed row, 17.8 x 2.35 cm, rocket-art.ts stampImpression): at 9.6 cm the print showed to both sides of the block
   *  while it was still pressed down (162.9-163.5; sweep 10 round 3, critic #9). `?stamp=0`: the old block */
  stamp: { w: typeof location !== 'undefined' && new URLSearchParams(location.search).get('stamp') === '0' ? 9.6 : 18.3, d: 2.9, h: 1.1 },
  /** the fool's cap lands in the margin beside the expert's note, pointing at it (not over its words) */
  cap: { x: -1.85, y: 6.75, rot: 0.3, scale: 0.85 },
  pull: { x: -3.6, y: -13.0, w: 1.3, len: 5.6, travel: 1.4 },
};

export interface RocketTimes {
  rise0: number;
  blow: number;
  time: number;
  wants: number;
  rise1: number;
  my: number;
  children: number;
  tell: number;
  explodeEnd: number;
  relax: number;
  wont: number;
  design: number;
  toEnd: number;
  rockets: number;
  show: number;
  knowEnd: number;
  cant: number;
  launch: number;
  experts: number;
  ten: number;
  twenty: number;
  percentEnd: number;
  ten2: number;
  percent2End: number;
  crazy: number;
  moreEnd: number;
  talk: number;
  rocket2: number;
  all: number;
  usEnd: number;
  words: Record<string, { t0: number; t1: number }[]>;
}

/** a paper flap riding any group (the rocket fold's face): hinged on one edge, lifting with a curl (as gd-book's flap) */
function miniFlap(book: GdBook, parent: THREE.Object3D, o: { x: number; y: number; z?: number; w: number; h: number; hinge: 'left' | 'top'; draw: (c: CanvasRenderingContext2D, S: Scale) => void; paint?: (c: CanvasRenderingContext2D, S: Scale) => void; back?: (c: CanvasRenderingContext2D, S: Scale) => void; cut?: (c: CanvasRenderingContext2D, S: Scale) => void; px?: number }) {
  // a stiff paper door: it turns on its hinge edge as one piece (with a hair of bow), and anything mounted on it
  // (`carrier`, flap-centred coordinates) rides with it
  const root = new THREE.Group();
  root.position.set(o.x, o.y, o.z ?? 0.03);
  parent.add(root);
  const pivot = new THREE.Group();
  pivot.position.set(o.hinge === 'left' ? -o.w / 2 : 0, o.hinge === 'top' ? o.h / 2 : 0, 0);
  root.add(pivot);
  const carrier = new THREE.Group();
  carrier.position.set(o.hinge === 'left' ? o.w / 2 : 0, o.hinge === 'top' ? -o.h / 2 : 0, 0);
  pivot.add(carrier);
  const p = book.piece(o.w, o.h, { px: o.px ?? 110, draw: o.draw, paint: o.paint, back: o.back, cut: o.cut });
  const geo = new THREE.PlaneGeometry(o.w, o.h, 12, 12);
  const base = (geo.getAttribute('position') as THREE.BufferAttribute).clone();
  for (const mat of [p.front, p.back]) {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = m.receiveShadow = true;
    if (p.cutT) m.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaMap: p.cutT, alphaTest: 0.5 });
    carrier.add(m);
  }
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const L = o.hinge === 'top' ? o.h : o.w;
  const set = (open: number) => {
    const u = clamp01(open);
    const a = u * Math.PI * 0.92;
    if (o.hinge === 'top') pivot.rotation.x = -a;
    else pivot.rotation.y = -a;
    // a little bow while it swings (paper flexes, then settles flat)
    const bow = Math.sin(u * Math.PI) * 0.06 * L;
    for (let i = 0; i < pos.count; i++) {
      const x = base.getX(i), y = base.getY(i);
      const d = (o.hinge === 'top' ? o.h / 2 - y : x + o.w / 2) / L;
      pos.setZ(i, bow * d * d);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  };
  set(0);
  return { group: root, carrier, set };
}

export interface RocketSpread {
  mother: GdFigure;
  engineer: GdFigure;
  boss: GdFigure;
  rocket: { hinge: THREE.Group; set(r: number): void };
  sky: { set(r: number): void };
  hull: { set(o: number): void };
  port: { set(o: number): void };
  pull: { set(u: number): void };
  stamp: THREE.Group;
  cap: THREE.Group;
  times: RocketTimes | null;
  /** page-local anchors (for the camera) */
  left: GdPage;
  right: GdPage;
  schedule(T: RocketTimes): void;
  prepare(t: number): void;
  update(t: number): void;
}

/**
 * the stamp's hover: where it comes down from and lifts away to, out of frame (cm above its row, along the page's
 * normal). 16:9 `z`. 9:16's frame is tall and held that hover, so there it starts higher (`zP`) and up the page
 * (`yP` cm toward the page's head, the frame's top): it only ever enters and leaves moving
 */
export const STAMP_HOVER = { z: 18, zP: 30, yP: 12 };

export function buildRocket(book: GdBook, left: GdPage, right: GdPage): RocketSpread {
  drawRocketLeft(left);
  drawRocketGround(right);
  // the left page's ink before the stamp lands (the stamp's impression is drawn over a copy of it)
  const base = document.createElement('canvas');
  base.width = left.ink.width;
  base.height = left.ink.height;
  base.getContext('2d')!.drawImage(left.ink, 0, 0);
  let stamped = -1;

  // ---- the pop-up launch field
  const SK = RK.sky;
  const sky = book.fold(right, {
    x: 0,
    y: SK.y,
    w: SK.w,
    h: SK.h,
    px: 90,
    draw: skyDraw,
    paint: skyPaint,
  });
  const R = RK.rocket;
  const rocket = book.fold(right, {
    x: R.x,
    y: R.y,
    w: R.w,
    h: R.h,
    px: 105,
    draw: (c, S) => {
      rocketDraw(c, S);
      // the cutaway behind the hull door: everyone aboard (hidden until the door opens)
      crowdDraw(c, S, RK.hull.x, RK.hull.y);
    },
    paint: (c, S) => {
      const b = -R.h / 2;
      G.washPath(c, S, G.rectPts(-2.35, b + 2.4, 2.35, b + 17.5), GD.azurite, { alpha: 0.7, stray: 0.1, seed: 133 });
      // the iron bands in ochre (brass), the fins and nozzle in vermilion
      for (const by of [b + 2.4, b + 7.6, b + 12.6, b + 17.5]) G.washPath(c, S, G.rectPts(-2.45, by - 0.3, 2.45, by + 0.3), GD.ochre, { alpha: 0.74, stray: 0.05, seed: 150 + by });
      G.washPath(c, S, [[-2.35, b + 6.4], [-2.35, b + 2.4], [-4.35, b + 0.2], [-4.35, b + 2.0]], GD.vermilion, { alpha: 0.66, stray: 0.06, seed: 155 });
      G.washPath(c, S, [[2.35, b + 6.4], [2.35, b + 2.4], [4.35, b + 0.2], [4.35, b + 2.0]], GD.vermilion, { alpha: 0.66, stray: 0.06, seed: 156 });
      G.washPath(c, S, [[-2.35, b + 17.5], [2.35, b + 17.5], [0, b + 22.7]], GD.vermilion, { alpha: 0.74, stray: 0.08, seed: 134 });
      G.washPath(c, S, G.rectPts(2.35 + 0.6, b, 2.35 + 2.7, b + 19), GD.azurite, { alpha: 0.6, stray: 0.08, seed: 135 });
      // the cabin: lamplight
      cabinPaint(c, S, RK.hull.x, RK.hull.y);
    },
    cut: rocketCut,
  });
  // the hull door on the rocket's face (hinged left) and the children's porthole cover on the door (hinged left)
  const H = RK.hull;
  const hull = miniFlap(book, rocket.hinge, {
    x: H.x,
    y: H.y + R.h / 2,
    z: DOOR_Z,
    w: H.w,
    h: H.h,
    hinge: 'left',
    px: 130,
    draw: (c, S) => {
      hullDraw(c, S);
      childrenDraw(c, S);
    },
    back: hullBack,
    paint: (c, S) => G.washPath(c, S, G.rectPts(-H.w / 2, -H.h / 2, H.w / 2, H.h / 2), GD.azurite, { alpha: 0.7, stray: 0.06, seed: 137 }),
  });
  const P = RK.port;
  const port = miniFlap(book, hull.carrier, {
    x: P.x,
    y: P.y,
    z: 0.03,
    w: P.r * 2.1,
    h: P.r * 2.1,
    hinge: 'left',
    px: 160,
    draw: (c, S) => {
      // the porthole's brass cover: a disc with rivets and a small handle
      const d = G.ellipsePts(0, 0, P.r * 1.02, P.r * 1.02, 36);
      G.hatch(c, S, G.pathCm(S, d), { box: G.bboxOf(d), gap: 0.045, kind: 'rings', center: [-0.2, 0.2], tone: (x, y) => 0.25 + 0.5 * clamp01(Math.hypot(x + 0.2, y - 0.2) / P.r), cross: 0.75 });
      G.outline(c, S, d, 0.05);
      burinD(c, S, [[P.r * 0.6, -0.25], [P.r * 0.6, 0.25]], 0.1, { taper: 0.1 });
    },
    paint: (c, S) => G.washPath(c, S, G.ellipsePts(0, 0, P.r, P.r, 30), GD.ochre, { alpha: 0.74, stray: 0.04, seed: 138 }),
    cut: (c, S) => c.fill(G.pathCm(S, G.ellipsePts(0, 0, P.r * 1.04, P.r * 1.04, 36))),
  });

  // ---- everyone aboard: cut-out figures pasted on the cabin's decks, behind the door
  preloadRoles(CREW.map((c) => [c.role, c.variant ?? 0] as [Role, number]));
  const crew = CREW.map((m) => {
    const f = new GdFigure({ role: m.role, variant: m.variant ?? 0, height: m.h, facing: m.facing, raised: 0, stand: 'none' });
    const floorY = RK.hull.y + R.h / 2 - H.h / 2 + (m.deck * H.h) / CABIN.decks + CABIN.floor;
    f.group.position.set(RK.hull.x + m.x, floorY, 0.02 + 0.012 * ((CREW.indexOf(m) % 3) + 1));
    if (f.parts.lectern) f.parts.lectern.visible = false;
    f.pose(-1e9, m.pose ?? 'rest', 0);
    rocket.hinge.add(f.group);
    book.adopt(f.group);
    // flatten the jointed figure's stack of parts so the whole crowd lies between the cabin wall and the closed door
    f.update(0);
    f.group.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(f.group);
    const inv = new THREE.Matrix4().copy(rocket.hinge.matrixWorld).invert();
    bb.applyMatrix4(inv);
    const depth = Math.max(1e-3, bb.max.z - f.group.position.z);
    if (depth > CREW_DEPTH) f.group.scale.z = CREW_DEPTH / depth;
    return f;
  });

  // ---- the pull-tab under the rocket (never pulled: it twitches on "launch")
  const PL = RS.pull;
  const pull = book.pullTab(right, {
    x: PL.x,
    y: PL.y,
    w: PL.w,
    len: PL.len,
    dir: [1, 0],
    travel: PL.travel,
    draw: (c, S) => {
      G.outline(c, S, G.rectPts(-PL.len / 2 + 0.1, -PL.w / 2 + 0.1, PL.len / 2 - 0.1, PL.w / 2 - 0.1), 0.03);
      G.setType(c, S, D_ROCKET.right.pull, { x: -PL.len / 2 + 0.4, y: PL.w / 2 - 0.2, w: PL.len - 1.2, h: PL.w - 0.4 }, { caps: true, size: 0.36, weight: 680, lines: 1, id: 'gold/rocket/pull' });
      // a pointing hand at the tab's end
      G.manicule(c, S, PL.len / 2 - 0.95, 0.3, 0.75);
    },
    paint: (c, S) => G.washPath(c, S, G.rectPts(-PL.len / 2, -PL.w / 2, PL.len / 2, PL.w / 2), GD.vermilion, { alpha: 0.61, stray: 0.05, seed: 139 }),
  });

  // ---- the people: the mother (left), the engineer and, folded flat behind him, an AI maker (right)
  const mother = new GdFigure({ role: 'mother', facing: 1, raised: 0, height: RS.mother.h });
  left.mount(RS.mother.x, RS.mother.y).add(mother.group);
  mother.group.rotation.z = 0.35;
  book.adopt(mother.group);
  const engineer = new GdFigure({ role: 'engineer', facing: -1, raised: 0 });
  right.mount(RS.engineer.x, RS.engineer.y).add(engineer.group);
  engineer.group.rotation.z = -0.3;
  book.adopt(engineer.group);
  // back to back on one fold: turned half round about the page's normal, so he faces away until the pair swivels
  const boss = new GdFigure({ role: 'boss', variant: 3, facing: -1, raised: 0, height: FIG.height * BOSS_SCALE });
  right.mount(RS.boss.x, RS.boss.y).add(boss.group);
  boss.group.rotation.z = -0.3 + Math.PI;
  book.adopt(boss.group);
  const lamp = new THREE.SpotLight(CABIN_LAMP.color, 0, 0, CABIN_LAMP.angle, CABIN_LAMP.penumbra, CABIN_LAMP.decay);
  book.group.add(lamp, lamp.target);
  const lampAt = { x: RK.rocket.x + RK.hull.x, y: RK.rocket.y, lift: RK.hull.y + RK.rocket.h / 2 };

  // ---- the engineer's stamp: a wooden hand-stamp, its face inked red (it rides the left page)
  const ST = RS.stamp;
  const T4 = RK.table;
  const rowY = T4.y1 - 0.35 - 1.55 - 3 * RK.rowH + 0.1 - 1.15;
  const stampRoot = left.mount(0, rowY, 0);
  const stamp = new THREE.Group();
  stampRoot.add(stamp);
  // (sweep 8) a turned boxwood stamp with a brass ferrule: it was a plain brown slab
  const grain = document.createElement('canvas');
  grain.width = 512;
  grain.height = 256;
  {
    const c = grain.getContext('2d')!;
    c.fillStyle = '#8a5c32';
    c.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 90; i++) {
      c.strokeStyle = `rgba(${40 + (i * 7) % 30},${22 + (i * 5) % 16},10,${0.12 + ((i * 13) % 10) * 0.03})`;
      c.lineWidth = 0.6 + ((i * 3) % 4) * 0.5;
      c.beginPath();
      const y0 = (i / 90) * 256;
      c.moveTo(0, y0);
      for (let x = 0; x <= 512; x += 32) c.lineTo(x, y0 + 3 * Math.sin(x * 0.012 + i * 0.7) + 2 * Math.sin(x * 0.031 + i * 1.3));
      c.stroke();
    }
  }
  const grainT = new THREE.CanvasTexture(grain);
  grainT.colorSpace = THREE.SRGBColorSpace;
  grainT.wrapS = grainT.wrapT = THREE.RepeatWrapping;
  const wood = new THREE.MeshStandardMaterial({ map: grainT, roughness: 0.5, metalness: 0 });
  const face = new THREE.MeshStandardMaterial({ color: 0x7a1a0e, roughness: 0.7 });
  const stampBrass = new THREE.MeshStandardMaterial({ color: 0xb08a42, roughness: 0.32, metalness: 0.9 });
  const block = new THREE.Mesh(new THREE.BoxGeometry(ST.w, ST.d, ST.h), wood);
  block.position.z = ST.h / 2 + 0.25;
  const pad = new THREE.Mesh(new THREE.BoxGeometry(ST.w - 0.3, ST.d - 0.3, 0.25), face);
  pad.position.z = 0.125;
  const knob = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.75, 0], [0.55, 0.4], [0.42, 1.4], [0.6, 2.2], [0.75, 2.8], [0.6, 3.25], [0, 3.4]].map(([r, y]) => new THREE.Vector2(r, y)), 40), wood);
  knob.rotation.x = Math.PI / 2;
  knob.position.z = ST.h + 0.25;
  const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.9, 0.34, 40), stampBrass);
  ferrule.rotation.x = Math.PI / 2;
  ferrule.position.z = ST.h + 0.25 + 0.17;
  const band = new THREE.Mesh(new THREE.BoxGeometry(ST.w + 0.06, ST.d + 0.06, 0.16), stampBrass);
  band.position.z = 0.25 + 0.08;
  stamp.add(block, pad, knob, ferrule, band);
  stamp.rotation.z = -0.045;
  book.adopt(stamp, 0.05);

  // ---- the bursts' flip cards (FLIP): a few die-cut card variants, one mesh pair per burst, hinged on its top edge
  const cellS = stripAt(0).cell;
  const cardS = cellS * FLIP.card;
  const cardGeo = new THREE.PlaneGeometry(cardS, cardS);
  cardGeo.translate(0, -cardS / 2, 0);
  const cards = [0.95, 1.0, 1.05].map((k) => book.piece(cardS, cardS, {
    px: FLIP.px,
    seed: 190 + k * 10,
    draw: (c, S) => tinyRocket(c, S, 0, -cellS * 0.04, cellS * 0.74, INKC.black),
    back: (c, S) => {
      c.fillStyle = INKC.red;
      c.fill(G.pathCm(S, regBurst(cardS * 0.45 * k, 0.46)));
    },
    backPaint: (c, S) => G.washPath(c, S, regBurst(cardS * 0.45 * k, 0.5), GD.vermilion, { alpha: 0.5, stray: 0.02, seed: 181 }),
    cut: (c, S) => c.fill(G.pathCm(S, regBurst(cardS * 0.5, FLIP.fat))),
  }));
  const flips: { g: THREE.Group; row: number; col: number }[] = [];
  for (let r = 0; r < 3; r++) {
    const s = stripAt(r);
    for (const i of stripOrder(r + 1).slice(0, ROW_BURSTS[r])) {
      const [cx, cy] = cellXY(s.x0, s.y1, s.cell, i);
      // the book places a mount each update, so the card turns on a hinge group inside it
      const g = new THREE.Group();
      left.mount(cx, cy + cardS / 2, FLIP.z).add(g);
      const pc = cards[(i * 7 + r) % cards.length];
      for (const mat of [pc.front, pc.back]) {
        const m = new THREE.Mesh(cardGeo, mat);
        m.castShadow = m.receiveShadow = true;
        if (pc.cutT) m.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaMap: pc.cutT, alphaTest: 0.5 });
        g.add(m);
      }
      flips.push({ g, row: r, col: i % 20 });
    }
  }

  // ---- HER QUESTIONS: her list pinned to a drafting board standing beside her (QB, QRISE)
  const qRoot = left.mount(QB.x, QB.y, 0.012);
  const qHinge = new THREE.Group();
  qRoot.add(qHinge);
  const qbP = book.piece(QB.w, QB.h, { px: 130, seed: 175, draw: qBoardDraw, paint: qBoardPaint });
  const qbGeo = new THREE.PlaneGeometry(QB.w, QB.h);
  qbGeo.translate(0, QB.h / 2, 0);
  for (const mat of [qbP.front, qbP.back]) {
    const m = new THREE.Mesh(qbGeo, mat);
    m.castShadow = m.receiveShadow = true;
    qHinge.add(m);
  }
  const QS = QB.sheet;
  const qsP = book.piece(QS.w, QS.h, { px: 230, seed: 176, draw: qSheetDraw });
  const qsGeo = new THREE.PlaneGeometry(QS.w, QS.h, 12, 6);
  const qpos = qsGeo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < qpos.count; i++) {
    // pinned at its top corners: the free foot lifts a hair off the board, most at the corners
    const d = (QS.h / 2 - qpos.getY(i)) / QS.h;
    qpos.setZ(i, 0.07 * d * d * (0.55 + 0.45 * Math.abs(qpos.getX(i)) / (QS.w / 2)));
  }
  qsGeo.computeVertexNormals();
  qsGeo.translate(0, QB.h / 2 + QS.y, 0.03);
  for (const mat of [qsP.front, qsP.back]) {
    const m = new THREE.Mesh(qsGeo, mat);
    m.castShadow = m.receiveShadow = true;
    qHinge.add(m);
  }
  const qsh = contactShadow(QS.w, QS.h, false, 0.32, 0.014);
  qsh.position.y += QB.h / 2 + QS.y;
  qHinge.add(qsh);
  const brass = new THREE.MeshStandardMaterial({ color: 0xb8913e, roughness: 0.35, metalness: 0.85 });
  for (const sx of [-1, 1]) {
    const pin = new THREE.Mesh(new THREE.SphereGeometry(0.085, 18, 10), brass);
    pin.scale.z = 0.55;
    pin.position.set(sx * (QS.w / 2 - 0.32), QB.h / 2 + QS.y + QS.h / 2 - 0.26, 0.055);
    pin.castShadow = true;
    qHinge.add(pin);
    book.adopt(pin, 0.06);
  }
  // the board's foot glued to the page (its hinge)
  const qTabP = book.piece(QB.w * 0.8, 0.7, { seed: 177 });
  const qTab = new THREE.Mesh(new THREE.PlaneGeometry(QB.w * 0.8, 0.7), qTabP.front);
  qTab.position.set(0, -0.35, -0.006);
  qTab.receiveShadow = true;
  qRoot.add(qTab);

  // ---- the fool's cap: a cut paper piece that drops onto the reader's note
  const capP = book.piece(4.6, 2.6, { px: 130, draw: capDraw, paint: capPaint, cut: (c, S) => c.fill(G.pathCm(S, capShape())) });
  const capRoot = left.mount(RS.cap.x, RS.cap.y, 0);
  const cap = new THREE.Group();
  cap.scale.setScalar(RS.cap.scale);
  capRoot.add(cap);
  const capGeo = new THREE.PlaneGeometry(4.6, 2.6, 8, 4);
  for (const mat of [capP.front, capP.back]) {
    const m = new THREE.Mesh(capGeo, mat);
    m.castShadow = m.receiveShadow = true;
    if (capP.cutT) m.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaMap: capP.cutT, alphaTest: 0.5 });
    cap.add(m);
  }

  const RSP: RocketSpread = {
    mother,
    engineer,
    boss,
    rocket,
    sky,
    hull,
    port,
    pull,
    stamp,
    cap,
    times: null,
    left,
    right,
    schedule(T: RocketTimes) {
      this.times = T;
      // the mother: rises with the spread, points at the rocket, demands, recoils
      mother.raise(T.rise0 + 0.1, T.rise1 - T.rise0);
      mother.pose(-1e9, 'rest', 0);
      mother.pose(T.my - 0.1, 'plead', 0.35, 'spring');
      mother.pose(T.tell - 0.1, 'point', 0.35, 'spring');
      mother.pose(T.explodeEnd + 0.2, 'rest', 0.5);
      mother.pose(T.rockets - 0.1, 'point', 0.3, 'spring');
      mother.pose(T.show - 0.05, 'stop', 0.3, 'spring');
      mother.pose(T.knowEnd + 0.3, 'rest', 0.5);
      mother.pose(T.ten2 - 0.1, 'recoil', 0.3, 'spring');
      mother.pose(T.percent2End + 0.3, 'think', 0.6);
      for (const k of ['R1', 'R3', 'R5']) {
        const w = T.words[k];
        if (w?.length) {
          mother.sing(w[0].t0, w[w.length - 1].t1);
          mother.say(w);
        }
      }
      // the engineer: breezy (a wave, hands on hips, a shrug); on "talk" he swivels away and slides down out of sight (SWIVEL)
      engineer.raise(T.rise0 + 0.2, T.rise1 - T.rise0);
      engineer.pose(-1e9, 'rest', 0);
      engineer.pose(T.relax - 0.1, 'wave', 0.3, 'spring');
      engineer.pose(T.design - 0.1, 'hips', 0.4);
      engineer.pose(T.cant - 0.1, 'shrug', 0.35, 'spring');
      engineer.pose(T.experts - 0.1, 'present', 0.35);
      engineer.pose(T.crazy - 0.15, 'point', 0.25, 'spring');
      engineer.pose(T.moreEnd + 0.2, 'hips', 0.4);
      for (const k of ['R2', 'R4', 'R6']) {
        const w = T.words[k];
        if (w?.length) {
          engineer.sing(w[0].t0, w[w.length - 1].t1);
          engineer.say(w);
        }
      }
      // the AI maker back to back with him rises with him, and on "talk" the pair swivels half round on the fold:
      // the AI maker faces us (the same breezy pose), the engineer turned away behind him
      boss.raise(T.rise0 + 0.2, T.rise1 - T.rise0);
      boss.pose(-1e9, 'hips', 0);
      engineer.turn(T.talk - SWIVEL.lead, SWIVEL.dur);
      boss.turn(T.talk - SWIVEL.lead, SWIVEL.dur);
      engineer.pose(T.talk - SWIVEL.lead, 'rest', SWIVEL.tuck);
      engineer.sink(T.talk - SWIVEL.lead + SWIVEL.dur * SWIVEL.sinkAt, SWIVEL.sink);
      // the reader's notes
      left.note(SHARED.rocket.note, { x: RS.expertsNote.x, y: RS.expertsNote.y, w: RS.expertsNote.w, h: RS.expertsNote.h }, { t0: T.experts, t1: T.percentEnd - 0.2, size: 0.5, lines: 3, id: 'gold/rocket/note-experts' });
      right.note(SHARED.town.everyone, { x: RS.townNote.x, y: RS.townNote.y, w: RS.townNote.w, h: RS.townNote.h }, { t0: T.rocket2 + 0.2, t1: T.usEnd, size: 0.62, lines: 1, align: 'center', id: 'gold/rocket/note-town' });
    },
    prepare(t: number) {
      const T = this.times!;
      // the stamp's impression is in the paper from the moment it presses
      const k = t >= stampContact(T) ? 1 : 0;
      if (k !== stamped) {
        stamped = k;
        const c = left.ink.getContext('2d')!;
        c.save();
        c.globalCompositeOperation = 'source-over';
        c.drawImage(base, 0, 0);
        c.restore();
        if (k) left.draw((cc, S) => stampImpression(cc, S, 1));
        left.commit();
      }
    },
    update(t: number) {
      const T = this.times!;
      const up = minJerk(seg(t, T.rise0, T.rise1));
      sky.set(up);
      // the rocket rises a beat behind the sky; on "launch" the pull-tab twitches and the rocket hops on its rail
      rocket.set(clamp01(up * 1.08 - 0.08));
      const tw = seg(t, T.launch - 0.05, T.launch + 0.55);
      const twitch = tw > 0 && tw < 1 ? Math.sin(tw * Math.PI) * (1 - tw * 0.4) : 0;
      pull.set(0.35 * twitch);
      rocket.hinge.position.z = 0.6 * twitch;
      // the doors: the children's porthole on "children"; the hull door on "rocket" ("And the rocket is all of us")
      port.set(minJerk(seg(t, T.children - 0.15, T.children + 0.4)) * 0.62);
      hull.set(minJerk(seg(t, T.rocket2 - 0.1, T.rocket2 + 0.75)) * 0.66);
      // the bursts flip up on their row's word, left to right
      const fw = [T.blow, T.time, T.wants];
      for (const f of flips) f.g.rotation.x = -FLIP.to * springIn(t - fw[f.row] - (f.col / 19) * FLIP.spread, FLIP.dur, FLIP.zeta);
      // her questions' board stands up once the leaf is down
      const qLand = T.rise1 - 0.35 + QRISE.from;
      qHinge.rotation.x = minJerk(seg(t, qLand, qLand + QRISE.dur)) * (Math.PI / 2 - QRISE.lean);
      mother.update(t);
      engineer.update(t);
      boss.update(t);
      // the AI maker stays out of sight until the swivel's edge-on moment (his lectern and hand showed past the engineer,
      // a brown shape behind his legs, 152-155 and the wides; sweep 8)
      boss.group.visible = t >= T.talk - SWIVEL.lead + SWIVEL.dur * BOSS_SHOWS;
      // the decks' lamp comes up as the hull door swings open (CABIN_LAMP)
      const doorK = minJerk(seg(t, T.rocket2 - 0.1, T.rocket2 + 0.75));
      lamp.intensity = CABIN_LAMP.intensity * doorK;
      lamp.position.copy(right.point(lampAt.x, lampAt.y - CABIN_LAMP.back, lampAt.lift + CABIN_LAMP.up));
      lamp.target.position.copy(right.point(lampAt.x, lampAt.y, lampAt.lift));
      lamp.target.updateMatrixWorld();
      for (const f of crew) f.update(t);
      // the stamp: comes down from out of frame, presses on "twenty", lifts away before her cry
      const c0 = stampContact(T);
      const down = minJerk(seg(t, c0 - 0.5, c0));
      const lift = minJerk(seg(t, c0 + 0.28, c0 + 0.75));
      // (9:16's tall frame held the stamp's hover: it appeared whole in one frame, sat three frames over the mother and
      // her questions, then travelled, and parked there again on its way out, 162.43 and 163.7; STAMP_HOVER; sweep 10
      // round 3, critic #3)
      const far = (1 - down) + lift;
      const portrait = book.cin.portrait;
      const zz = (portrait ? STAMP_HOVER.zP : STAMP_HOVER.z) * far;
      const squash = t > c0 && t < c0 + 0.28 ? 0.05 * Math.sin(((t - c0) / 0.28) * Math.PI) : 0;
      stamp.position.set(0, portrait ? STAMP_HOVER.yP * far : 0, zz - squash);
      stamp.visible = t > c0 - 0.55 && t < c0 + 0.8;
      // the fool's cap drops on "crazy", bounces once and settles on the note, a little askew
      const tc = T.crazy + 0.05;
      const fall = minJerk(seg(t, tc - 0.4, tc));
      const b1 = t > tc ? Math.abs(Math.sin(((t - tc) / 0.3) * Math.PI)) * 0.6 * Math.exp(-(t - tc) / 0.18) : 0;
      cap.position.set(0, 0, 0.05 + 14 * (1 - fall) + b1);
      cap.rotation.z = RS.cap.rot + 0.6 * (1 - fall);
      cap.rotation.x = 0.5 * (1 - fall);
      cap.visible = t > tc - 0.45;
    },
  };
  return RSP;
}

/** the moment the stamp presses (a hair after "twenty") */
export function stampContact(T: RocketTimes) {
  return T.twenty + 0.12;
}

export const _rs = { INKC, GD };
