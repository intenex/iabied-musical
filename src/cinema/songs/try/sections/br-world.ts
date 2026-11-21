import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { seg, smooth, clamp01, lerp, hit, noise1 } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';
import { ftRedLine } from '../../../heroes/ft-page.ts';
import { FtCounter } from '../../../heroes/ft-gap.ts';
import { colonize, scatter, GrowthMesh, GrowthPoints } from '../../../heroes/growth.ts';
import { SHARED, BR } from '../copy.ts';
import { woodMat, woodLight, woodSky, syncWood, WOOD, type WoodLight, type WoodMat } from './br-wood.ts';
import { banderole, dialFace, texOf, canvas, roughen, drawSign, PAPER, INK } from './br-art.ts';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { FT } from '../palette.ts';

/**
 * THE BRIDGE'S WORLD (builder E): the trailer for Nos. 14 and 15, printed as a
 * white-line woodcut floating in space (br-wood.ts). Five little sets, each
 * round its own stretch of THE GAP (the red line hanging in space, BEFORE to
 * the left, AFTER to the right), far enough apart that a shot only ever sees
 * its own; the sky sphere rides with the camera.
 *
 *   SET.probe    Viking's lander drifting off on the AFTER side, its antenna's cut cord (LINE HOME) trailing back
 *                toward the line and never reaching it; Earth small on the BEFORE side; the AI a blue light in its hatch
 *   SET.gauge    a reactor gauge on its pipe: the needle climbs, hesitates at the red block, then chooses
 *   SET.lock     a pin-tumbler lock in cutaway, its four pins labelled with the rules (SHARED.rules); a blue pick
 *                sets them one by one and the plug turns
 *   SET.grown    the grown tangle of light (No. 03's growth), UNDERSTOOD: 0.000%
 *   SET.alch     the alchemist in his robe, floating beside his reactor (an iron-hooped vessel with control
 *                rods, an alembic on top, a fire basket under it, sun, moon and the radiation trefoil painted on
 *                its band), banderoles ANNO MC and PRIMO CONATU, both TRIES counters floating by
 *
 * World units ≈ metres. API: `await BrWorld.create(cin)`; `w.pose(t, T)` every sub-frame (pure); anchors
 * for cameras in `SET` and `w.anchor(name)`.
 */

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** where each set sits (its THE GAP runs up x = set.x) */
export const SET = {
  probe: V(0, 0, 0),
  gauge: V(200, 0, 0),
  lock: V(400, 0, 0),
  grown: V(600, 0, 0),
  alch: V(800, 0, 0),
};

/** the counters float this big in the alchemist's set (cm → world) */
const COUNTER_SCALE = 0.1;
/** the counters' entrance: from this far out to either side (world), starting `lead` s before "space", landing `land` s
 *  after "first" (the right one `stagger` s later), resting `lift` above their old height (clear of the read-along) */
const COUNTER_IN = { from: 2.2, lead: 0.2, land: 0.2, stagger: 0.15, lift: 0.12 };
/** the alchemist's face: tone lift for the skin and the beard (0..1), how far the face sits forward in the hood,
 *  and the hood's opening (rad) */
const ALCH_FACE = { skinLift: 0.3, beardLift: 0.36, forward: 0.025, hoodOpen: Math.PI * 0.5 };

/** the lock in cutaway (lock-local; the set places it at LOCK.pos): housing W × H, the plug's centre and radius,
 *  the shear line (the plug's top), the chambers' top, the four pins' x, their key-pin lengths, the tags' width */
export const LOCK = {
  pos: V(1.12, 0.05, 0),
  W: 1.4,
  H: 0.86,
  D: 0.4,
  plugY: -0.2,
  plugR: 0.17,
  shear: -0.03,
  top: 0.4,
  bore: 0.085,
  pinR: 0.036,
  drvLen: 0.14,
  keyLen: [0.09, 0.12, 0.075, 0.105],
  pinX: (i: number) => -0.45 + i * 0.3,
  tagW: 0.29,
};
/** the shackle on "locksmith" (shares of the pick's turn, 0..1): it springs up `rise` (lock units; its legs go 0.12
 *  into the body) by `riseBy`, and only then swings `swing` rad round its long leg from `swingFrom` (sweep 7: the swing
 *  began while the short leg was still in its hole, so the leg's foot swept through the body's top) */
const SHACKLE = { rise: 0.14, riseBy: 0.45, swing: 1.1, swingFrom: 0.45 };

/**
 * S1's probe per aspect (set-local; sweep 7 window 9, critic-w2 #6: it floated small on a lot of black, cruder than
 * v2's lit space probe): where it starts (`x` right of THE GAP, `y`, `z`), its scale `s`, how much of its drift goes
 * right (`dx`) and away (`dz`) as it leaves on "call back" (9:16 drifts mostly away, so it stays in the narrow frame
 * under BEFORE | AFTER), the LINE HOME tag's scale, where the cord's cut end hangs at the start (`cut`: its share of
 * the way from THE GAP to the dish's feed; `cutY` above the probe's `y`: 9:16 hangs it nearer the dish, so the tag sits
 * in the gap between the line and the bus, under AFTER, never over the bus), and Earth's place (whole, small, on the
 * BEFORE side).
 */
export const PROBE_AT = {
  l: { x: 1.42, y: 0.25, z: -0.6, s: 1.12, dx: 0.6, dz: 0.7, tag: 1.0, cut: 0.22, cutY: 0.07, earth: V(-1.8, -0.95, -7) },
  p: { x: 1.04, y: -0.15, z: -0.7, s: 1.12, dx: 0.15, dz: 1.0, tag: 1.0, cut: 0.2, cutY: 0.45, earth: V(-1.2, -2.0, -5) },
};
/**
 * The probe's engraving (sweep 7 window 9): the rim light's strength in its shot (the lit edge round its silhouette and
 * its rods; every other set keeps the default 0.45), the bus's tone under its six cut panels (`bodyDim`: the seams
 * print black), the panels' and the deck's lift, the AI's glow sprite (smaller, so the panels read under it), and how
 * far the hatch door swings open on "AI's" (rad; it swings out, away from the panel).
 */
const PROBE_LOOK = { rim: 0.85, bodyDim: 0.55, panelLift: 0.04, deckLift: 0.12, core: 0.3, door: 1.9 };

/** br S1's Earth: its land's noise seed, how much of the globe is land (0..1, by the noise's threshold), and its tone lift */
const EARTH_LAND = { seed: 3.1, share: 0.34, lift: 0.2 };

// ---------------------------------------------------------------- geometry helpers
/** a sphere shell of radius r keeping only the triangles where a slow 3D noise says land (about `share` of it) */
export function landShell(r: number, seed: number, share: number) {
  const g = new THREE.SphereGeometry(r, 128, 96).toNonIndexed();
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  const n = (x: number, y: number, z: number) =>
    Math.sin(x * 2.3 + seed) * Math.cos(y * 2.9 - seed * 0.7) + 0.6 * Math.sin(z * 3.7 + x * 1.9 + seed * 1.3) + 0.35 * Math.sin((x + y * 1.7 - z) * 6.1 + seed) + 0.2 * Math.cos((y - x * 0.8 + z * 1.3) * 11.3);
  const keep: number[] = [];
  const vals: number[] = [];
  for (let i = 0; i < p.count; i += 3) {
    const cx = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / (3 * r), cy = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / (3 * r), cz = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / (3 * r);
    vals.push(n(cx, cy, cz));
  }
  const cut = [...vals].sort((a, b) => b - a)[Math.floor(vals.length * share)];
  vals.forEach((v, k) => {
    if (v >= cut) for (let j = 0; j < 9; j++) keep.push(p.getComponent(k * 3 + Math.floor(j / 3), j % 3));
  });
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(keep, 3));
  // (a sphere's own normals, not the triangles' flat ones)
  out.setAttribute('normal', new THREE.Float32BufferAttribute(keep.map((v) => v / r), 3));
  return out;
}
/** a round rod from a to b (its object y runs along it, so `around` cuts run along the rod like an engraver's) */
function rod(a: THREE.Vector3, b: THREE.Vector3, r: number, mat: THREE.Material, radial = 12) {
  const d = b.clone().sub(a);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), radial, 1), mat);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
  return m;
}
/** a tube along a curve whose radius follows r(u) */
export function taperTube(curve: THREE.Curve<THREE.Vector3>, r: (u: number) => number, segs = 48, radial = 14, cap = true) {
  const frames = curve.computeFrenetFrames(segs, false);
  const pos: number[] = [];
  const nor: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const p = curve.getPointAt(u);
    const N = frames.normals[i], B = frames.binormals[i];
    const rr = r(u);
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      const n = N.clone().multiplyScalar(Math.cos(a)).add(B.clone().multiplyScalar(Math.sin(a)));
      pos.push(p.x + n.x * rr, p.y + n.y * rr, p.z + n.z * rr);
      nor.push(n.x, n.y, n.z);
    }
  }
  for (let i = 0; i < segs; i++)
    for (let j = 0; j < radial; j++) {
      const a = i * (radial + 1) + j, b = a + radial + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  if (cap) {
    for (const end of [0, segs]) {
      const p = curve.getPointAt(end / segs);
      const t = curve.getTangentAt(end / segs).multiplyScalar(end === 0 ? -1 : 1);
      const c0 = pos.length / 3;
      pos.push(p.x, p.y, p.z);
      nor.push(t.x, t.y, t.z);
      for (let j = 0; j < radial; j++) {
        const a = end * (radial + 1) + j;
        if (end === 0) idx.push(c0, a + 1, a);
        else idx.push(c0, a, a + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

/** a lathe from [r, y] points, with an optional per-vertex displacement (theta, y, r) → dr */
function lathe(pts: [number, number][], segs = 64, disp?: (th: number, y: number, r: number) => number, sz = 1) {
  const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), segs);
  if (disp || sz !== 1) {
    const p = g.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const r = Math.hypot(x, z);
      const th = Math.atan2(z, x);
      const dr = disp ? disp(th, y, r) : 0;
      const k = r > 1e-5 ? (r + dr) / r : 1;
      p.setXYZ(i, x * k, y, z * k * sz);
    }
    g.computeVertexNormals();
  }
  return g;
}

/** a camera-facing soft glow (additive) for the AI's light */
export function glowSprite(color: THREE.ColorRepresentation, size: number, gain = 2) {
  const { cv, c } = canvas(256, 256);
  const g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.18, 'rgba(255,255,255,0.55)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.12)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 256, 256);
  const m = new THREE.SpriteMaterial({ map: texOf(cv, false), color: new THREE.Color(color).multiplyScalar(gain), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
  const s = new THREE.Sprite(m);
  s.scale.setScalar(size);
  return s;
}

/** a flat printed plane (a banderole, a tag, a dial face): its own colours, dimmed by a light factor */
function printMat(map: THREE.Texture, o: { gain?: number; transparent?: boolean; side?: THREE.Side } = {}) {
  return new THREE.MeshBasicMaterial({ map, transparent: o.transparent ?? true, side: o.side ?? THREE.DoubleSide, color: new THREE.Color(1, 1, 1).multiplyScalar(o.gain ?? 1.05), depthWrite: !(o.transparent ?? true), alphaTest: 0.02 });
}

/** a banderole mesh, gently curled (a ribbon in space), width w */
function banderoleMesh(text: string, id: string, w: number, seed: number) {
  const b = banderole(text, { id, seed });
  const h = w / b.aspect;
  const geo = new THREE.PlaneGeometry(w, h, 40, 1);
  const p = geo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    p.setZ(i, Math.sin((x / w) * Math.PI * 1.6) * h * 0.25);
  }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, printMat(texOf(b.cv)));
  m.renderOrder = 5;
  return m;
}

/** a red line set: THE GAP hanging in space at x = 0 of the set, BEFORE | AFTER near the top of the shot */
function gapLine(labelY: number, labelH = 0.16) {
  const g = ftRedLine({ height: 60, width: 0.028, labels: true, labelH, glow: 0 });
  g.position.y = labelY - 60 + labelH * 0.7;
  // in the print the line is the red block: flat ink, no glow
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    if (m.material instanceof THREE.MeshStandardMaterial) m.material = new THREE.MeshBasicMaterial({ color: new THREE.Color(FT.gap).multiplyScalar(1.15) });
    else (m.material as THREE.MeshBasicMaterial).color.setScalar(1.0);
  });
  return g;
}

// ---------------------------------------------------------------- the sets
export class BrWorld {
  root = new THREE.Group();
  L: WoodLight = woodLight();
  sky!: THREE.Mesh;
  // probe
  probe = new THREE.Group();
  probeCore!: THREE.Sprite;
  probeHatch!: THREE.MeshBasicMaterial;
  /** the hatch door's hinge: shut until "AI's", then it swings out as the blue comes on (PROBE_LOOK.door) */
  probeDoor = new THREE.Group();
  cord = new THREE.Group();
  cordMesh!: THREE.Mesh;
  cordLen = 2.4;
  fray = new THREE.Group();
  tag!: THREE.Mesh;
  earth!: THREE.Mesh;
  /** the shot's aspect (br.ts sets it before pose): the probe's layout is per aspect (PROBE_AT) */
  portrait = false;
  // gauge
  gauge = new THREE.Group();
  needle = new THREE.Group();
  hubGlow!: THREE.Sprite;
  // lock
  lock = new THREE.Group();
  plug = new THREE.Group();
  pins: { key: THREE.Mesh; driver: THREE.Mesh; spring: THREE.Mesh; tag: THREE.Mesh; stamp: THREE.Mesh; x: number; len: number }[] = [];
  pick = new THREE.Group();
  shackle = new THREE.Group();
  pickGlow!: THREE.Sprite;
  // grown
  growth!: GrowthMesh;
  growthPts!: GrowthPoints;
  growthCore!: THREE.Sprite;
  growthMaxS = 1;
  // alchemist
  alch = new THREE.Group();
  armR = new THREE.Group();
  reactor = new THREE.Group();
  reactorCore!: THREE.Sprite;
  fire!: THREE.Sprite;
  counterL!: FtCounter;
  counterR!: FtCounter;
  counterLights = new THREE.Group();
  /** the sets whose BEFORE | AFTER a shot may hide (see signAlpha) */
  signs: Partial<Record<'lock' | 'grown' | 'alch', THREE.Group>> = {};
  /** how much of a set's BEFORE | AFTER prints: 9:16's narrow frames caught fragments of it past the card or the frame's edge */
  signAlpha(set: 'lock' | 'grown' | 'alch', a: number) {
    // (child 0 is the line itself; the words come after it)
    this.signs[set]?.children.slice(1).forEach((o) => {
      const m = o as THREE.Mesh;
      m.visible = a > 0.001;
      (m.material as THREE.MeshBasicMaterial).opacity = a;
    });
  }
  bandAnno!: THREE.Mesh;
  bandPrimo!: THREE.Mesh;
  sets: Record<keyof typeof SET, THREE.Group> = { probe: new THREE.Group(), gauge: new THREE.Group(), lock: new THREE.Group(), grown: new THREE.Group(), alch: new THREE.Group() };

  static async create(cin: Cinema) {
    const w = new BrWorld();
    for (const k of Object.keys(SET) as (keyof typeof SET)[]) {
      w.sets[k].position.copy(SET[k]);
      w.root.add(w.sets[k]);
    }
    w.sky = woodSky({ radius: 300 });
    w.root.add(w.sky);
    w.buildProbe();
    w.buildGauge();
    w.buildLock();
    w.buildGrown(cin);
    w.buildAlchemist(cin);
    return w;
  }

  mat(o: Parameters<typeof woodMat>[1] = {}) {
    return woodMat(this.L, o);
  }

  // ---------------------------------------------------------------- PROBE
  buildProbe() {
    const S = this.sets.probe;
    S.add(gapLine(0.98));
    // Earth, small, before the line
    this.earth = new THREE.Mesh(new THREE.SphereGeometry(0.5, 64, 48), this.mat({ mode: 'world', axis: V(0.2, 1, 0.1), freq: 26, px: 5 }));
    this.earth.position.set(-3.4, -1.1, -9);
    // its land (sweep 7 window 9: it was a plain cut ball): a shell just over the sea, kept only where a slow noise
    // says land, cut finer and a shade brighter than the sea, so the globe reads as Earth, its night side in shadow
    this.earth.add(new THREE.Mesh(landShell(0.506, EARTH_LAND.seed, EARTH_LAND.share), this.mat({ mode: 'world', axis: V(0.2, 1, 0.1), freq: 40, px: 3.5, lift: EARTH_LAND.lift })));
    S.add(this.earth);
    // the lander: a hexagonal bus on three legs, a dish on a mast, two finned power units, a boom. Engraved part by
    // part (sweep 7 window 9): six cut panels on a dark bus (black seams between them, a lit post at each corner), a
    // deck with the two camera turrets, legs as sleeve-and-piston struts whose cuts run along them, an open hatch
    const P = this.probe;
    const body = this.mat({ mode: 'tri', freq: 40 });
    const R = 0.42, BH = 0.2, APO = R * Math.cos(Math.PI / 6);
    // (thetaStart π/6: a face, not a corner, looks down +z at the hatch)
    const bus = new THREE.Mesh(new THREE.CylinderGeometry(R, R, BH, 6, 1, false, Math.PI / 6), this.mat({ mode: 'around', freq: 40, dim: PROBE_LOOK.bodyDim }));
    P.add(bus);
    for (let k = 0; k < 6; k++) {
      const th = (k / 6) * Math.PI * 2;
      const panel = new THREE.Mesh(new THREE.BoxGeometry(R * 0.8, BH * 0.72, 0.012), this.mat({ mode: 'axis', axis: V(0, 1, 0), freq: 70, lift: PROBE_LOOK.panelLift }));
      panel.position.set(Math.sin(th) * (APO + 0.004), 0, Math.cos(th) * (APO + 0.004));
      panel.rotation.y = th;
      P.add(panel);
      const tc = th + Math.PI / 6;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, BH + 0.012, 8), this.mat({ mode: 'around', freq: 120, lift: 0.1, bold: 0.45 }));
      post.position.set(Math.sin(tc) * R, 0, Math.cos(tc) * R);
      P.add(post);
    }
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(R - 0.04, R, 0.05, 6, 1, false, Math.PI / 6), this.mat({ mode: 'radial', freq: 50, lift: PROBE_LOOK.deckLift }));
    deck.position.y = BH / 2 + 0.025;
    P.add(deck);
    // the two camera turrets at the deck's front, each with its dark slit
    for (const sx of [-1, 1]) {
      const cam = new THREE.Group();
      cam.add(new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.13, 16), this.mat({ mode: 'around', freq: 140, lift: 0.08 })));
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.034, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), this.mat({ mode: 'radial', freq: 150 }));
      cap.position.y = 0.065;
      cam.add(cap);
      const slit = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.05, 0.01), this.mat({ dim: 1 }));
      slit.position.set(0, 0.03, 0.032);
      cam.add(slit);
      cam.position.set(sx * 0.13, BH / 2 + 0.05 + 0.065, 0.24);
      P.add(cam);
    }
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2 + 0.5;
      const top = V(Math.cos(a) * 0.36, -0.06, Math.sin(a) * 0.36);
      const foot = V(Math.cos(a) * 0.62, -0.5, Math.sin(a) * 0.62);
      // the strut: a fat sleeve from the bus, the piston out of it to the foot
      const knee = top.clone().lerp(foot, 0.5);
      P.add(rod(top, knee, 0.028, this.mat({ mode: 'around', freq: 90, lift: 0.06 })));
      P.add(rod(knee.clone().lerp(top, 0.1), foot, 0.016, this.mat({ mode: 'around', freq: 130, lift: 0.1 })));
      const collar = rod(knee.clone().lerp(top, 0.03), knee.clone().lerp(foot, 0.03), 0.034, this.mat({ mode: 'around', freq: 120, lift: 0.15 }), 14);
      P.add(collar);
      P.add(rod(V(Math.cos(a + 0.4) * 0.3, -0.1, Math.sin(a + 0.4) * 0.3), foot.clone().add(V(0, 0.12, 0)), 0.011, this.mat({ mode: 'around', freq: 140 }), 8));
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.03, 20), this.mat({ mode: 'radial', freq: 70 }));
      pad.position.copy(foot).add(V(0, -0.02, 0));
      P.add(pad);
    }
    // power units with fins (turned cans: their cuts run along them)
    for (const sx of [-1, 1]) {
      const u = new THREE.Group();
      const box = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.22, 16), this.mat({ mode: 'around', freq: 90 }));
      u.add(box);
      for (let f = 0; f < 6; f++) {
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.2, 0.08), this.mat({ mode: 'axis', axis: V(0, 1, 0), freq: 110, lift: 0.08 }));
        const a = (f / 6) * Math.PI * 2;
        fin.position.set(Math.cos(a) * 0.1, 0, Math.sin(a) * 0.1);
        fin.rotation.y = -a;
        u.add(fin);
      }
      u.position.set(sx * 0.3, 0.26, -0.18);
      u.rotation.z = sx * 0.2;
      P.add(u);
    }
    // the mast and the dish (the antenna: the line home)
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.5, 10), this.mat({ mode: 'around', freq: 120, lift: 0.08 }));
    mast.position.set(0.05, 0.38, 0.05);
    P.add(mast);
    const dish = new THREE.Group();
    const dishGeo = lathe(Array.from({ length: 14 }, (_, i) => {
      const r = (i / 13) * 0.3;
      return [r, (r * r) / 0.6] as [number, number];
    }), 48);
    const dishM = new THREE.Mesh(dishGeo, this.mat({ mode: 'radial', freq: 55, side: THREE.DoubleSide }));
    dish.add(dishM);
    // its rolled rim: a lit edge round the bowl
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.011, 8, 72), this.mat({ mode: 'radial', freq: 55, lift: 0.3, bold: 0.5 }));
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.15;
    dish.add(rim);
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2;
      const strut = new THREE.Mesh(taperTube(new THREE.LineCurve3(V(Math.cos(a) * 0.28, 0.13, Math.sin(a) * 0.28), V(0, 0.2, 0)), () => 0.006, 4, 5), body);
      dish.add(strut);
    }
    const feed = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.035, 0.06, 12), body);
    feed.position.y = 0.21;
    dish.add(feed);
    dish.position.set(0.05, 0.64, 0.05);
    dish.rotation.set(0.5, 0, 0.75);
    P.add(dish);
    // the camera boom
    const boom = new THREE.Mesh(taperTube(new THREE.LineCurve3(V(-0.2, 0.12, 0.2), V(-0.34, 0.55, 0.3)), () => 0.015, 4, 6), body);
    P.add(boom);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.07), body);
    head.position.set(-0.34, 0.6, 0.3);
    P.add(head);
    // the AI: a blue light in an open hatch on the bus's front panel: the hatch's ring, its door swung out on its hinge
    const hz = APO + 0.016;
    // (dark until "AI's": poseProbe lights it with the core)
    const hatch = new THREE.Mesh(new THREE.CircleGeometry(0.06, 32), new THREE.MeshBasicMaterial({ color: WOOD.ink.clone() }));
    hatch.position.set(0, 0, hz);
    this.probeHatch = hatch.material;
    P.add(hatch);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.01, 8, 40), this.mat({ mode: 'radial', freq: 90, lift: 0.25, bold: 0.5 }));
    ring.position.set(0, 0, hz);
    P.add(ring);
    const hinge = this.probeDoor;
    const door = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.066, 0.01, 28), this.mat({ mode: 'axis', axis: V(1, 0, 0), freq: 140, lift: 0.1 }));
    door.rotation.x = Math.PI / 2;
    door.position.x = 0.068;
    hinge.add(door);
    hinge.position.set(-0.068, 0, hz + 0.006);
    P.add(hinge);
    this.probeCore = glowSprite(FT.machine, PROBE_LOOK.core, 2.2);
    this.probeCore.position.set(0, 0, 0.42);
    P.add(this.probeCore);
    S.add(P);
    // the cord: laid along +x from the dish's feed (its root), back toward the line; the far end is the cut
    const cordGeo = taperTube(new THREE.LineCurve3(V(0, 0, 0), V(this.cordLen, 0, 0)), () => 0.011, 120, 8);
    const cm = this.mat({ mode: 'axis', axis: V(1, 0, 0), freq: 90, wave: true }) as WoodMat;
    cm.uniforms.uWaveA.value = 0.14;
    cm.uniforms.uWaveLen.value = this.cordLen;
    this.cordMesh = new THREE.Mesh(cordGeo, cm);
    this.cord.add(this.cordMesh);
    // the frayed cut: strands splaying from the end
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2;
      const end = V(0.07 + 0.03 * Math.sin(k * 3.1), Math.cos(a) * 0.035, Math.sin(a) * 0.035);
      const st = new THREE.Mesh(taperTube(new THREE.QuadraticBezierCurve3(V(0, 0, 0), V(0.03, end.y * 0.3, end.z * 0.3), end), (u) => 0.004 * (1 - u * 0.8), 6, 4, false), this.mat({ mode: 'axis', axis: V(1, 0, 0), freq: 120 }));
      this.fray.add(st);
    }
    this.cord.add(this.fray);
    // the tag on the cord: LINE HOME (cut)
    const tag = canvas(512, 220);
    tag.c.fillStyle = PAPER;
    tag.c.beginPath();
    tag.c.moveTo(60, 10);
    tag.c.lineTo(502, 10);
    tag.c.lineTo(502, 210);
    tag.c.lineTo(60, 210);
    tag.c.lineTo(10, 110);
    tag.c.closePath();
    tag.c.fill();
    tag.c.strokeStyle = INK;
    tag.c.lineWidth = 7;
    tag.c.stroke();
    tag.c.beginPath();
    tag.c.arc(62, 110, 16, 0, Math.PI * 2);
    tag.c.stroke();
    tag.c.fillStyle = INK;
    drawFitted(tag.c, fitText(tag.c, BR.probe.tag, { x: 100, y: 22, w: 390, h: 176 }, { id: 'try/br/probe-tag', family: 'Fraunces', weight: 800, maxSize: 80, minSize: 20, upper: true, align: 'center', valign: 'middle', maxLines: 2, lineHeight: 1.0 }));
    roughen(tag.cv, { seed: 21, edge: 0.1, voids: 0.2 });
    this.tag = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.13), printMat(texOf(tag.cv)));
    this.tag.renderOrder = 6;
    S.add(this.cord, this.tag);
  }

  /** the cord's wave offset at length x (matches the shader in br-wood.ts) */
  cordWave(x: number, t: number) {
    const A = 0.14;
    const s = clamp01(x / this.cordLen);
    const amp = A * s * s;
    return V(0, amp * (Math.sin(x * 2.1 - t * 1.7) + 0.5 * Math.sin(x * 4.3 - t * 2.9 + 1.0)), amp * 0.8 * Math.sin(x * 1.6 - t * 1.3 + 2.0));
  }

  // ---------------------------------------------------------------- GAUGE
  buildGauge() {
    const S = this.sets.gauge;
    S.add(gapLine(1.0));
    const G = this.gauge;
    const steel = this.mat({ mode: 'radial', freq: 60 });
    // the case: a deep round can with a fat bezel, on a stem into a flanged pipe
    const R = 0.5;
    const can = new THREE.Mesh(new THREE.CylinderGeometry(R, R * 0.96, 0.2, 72, 1, true), this.mat({ mode: 'axis', axis: V(0, 1, 0), freq: 70 }));
    can.rotation.x = Math.PI / 2;
    G.add(can);
    const back = new THREE.Mesh(new THREE.CircleGeometry(R * 0.96, 72), steel);
    back.position.z = -0.1;
    back.rotation.y = Math.PI;
    G.add(back);
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(R, 0.045, 18, 96), this.mat({ mode: 'radial', freq: 90 }));
    bezel.position.z = 0.1;
    G.add(bezel);
    // the face
    const face = dialFace({ id: 'try/br/dial', title: BR.gauge.title, unit: BR.gauge.unit, zone: BR.gauge.zone, vMin: 0, vMax: 125, vRed: 100, a0: Math.PI * 1.25, a1: -Math.PI * 0.25, seed: 13 });
    const fm = new THREE.Mesh(new THREE.CircleGeometry(R * 0.97, 96), new THREE.MeshBasicMaterial({ map: texOf(face), color: new THREE.Color(1.1, 1.1, 1.1) }));
    fm.position.z = 0.07;
    G.add(fm);
    // the needle: a spear with a tail and a hub cap
    const shape = new THREE.Shape();
    shape.moveTo(-0.11, -0.022);
    shape.lineTo(0.0, -0.012);
    shape.lineTo(0.4, -0.004);
    shape.lineTo(0.42, 0);
    shape.lineTo(0.4, 0.004);
    shape.lineTo(0.0, 0.012);
    shape.lineTo(-0.11, 0.022);
    shape.closePath();
    const nm = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.008, bevelEnabled: false }), this.mat({ mode: 'axis', axis: V(0, 1, 0), freq: 160, bold: 0.35 }));
    this.needle.add(nm);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.03, 32), this.mat({ mode: 'radial', freq: 150 }));
    cap.rotation.x = Math.PI / 2;
    cap.position.z = 0.012;
    this.needle.add(cap);
    this.needle.position.z = 0.08;
    G.add(this.needle);
    // the AI: a blue light at the hub, behind the needle (it decides)
    this.hubGlow = glowSprite(FT.machine, 0.35, 2.4);
    this.hubGlow.position.z = 0.09;
    G.add(this.hubGlow);
    // the stem and the pipe (the reactor's own plumbing)
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 20), this.mat({ mode: 'axis', axis: V(0, 1, 0), freq: 80 }));
    stem.position.y = -R - 0.25;
    G.add(stem);
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 6, 40), this.mat({ mode: 'axis', axis: V(0, 1, 0), freq: 30 }));
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(0, -R - 0.62, -0.1);
    G.add(pipe);
    for (const fx of [-0.7, 0.7]) {
      const fl = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.06, 40), steel);
      fl.rotation.z = Math.PI / 2;
      fl.position.set(fx, -R - 0.62, -0.1);
      G.add(fl);
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.09, 8), steel);
        bolt.rotation.z = Math.PI / 2;
        bolt.position.set(fx, -R - 0.62 + Math.cos(a) * 0.18, -0.1 + Math.sin(a) * 0.18);
        G.add(bolt);
      }
    }
    G.position.set(0.95, 0.05, 0);
    S.add(G);
  }

  // ---------------------------------------------------------------- LOCK
  buildLock() {
    const S = this.sets.lock;
    this.signs.lock = gapLine(1.0);
    S.add(this.signs.lock);
    const Lk = this.lock;
    const K = LOCK;
    // the housing, cut in half down the middle (z = 0): its section face hatched like an engineer's section,
    // with the plug's round hole and the four pin chambers open; behind them the far half in shade
    const face = new THREE.Shape();
    const cr = 0.14;
    face.moveTo(-K.W / 2 + cr, -K.H / 2);
    face.lineTo(K.W / 2 - cr, -K.H / 2);
    face.quadraticCurveTo(K.W / 2, -K.H / 2, K.W / 2, -K.H / 2 + cr);
    face.lineTo(K.W / 2, K.H / 2 - cr);
    face.quadraticCurveTo(K.W / 2, K.H / 2, K.W / 2 - cr, K.H / 2);
    face.lineTo(-K.W / 2 + cr, K.H / 2);
    face.quadraticCurveTo(-K.W / 2, K.H / 2, -K.W / 2, K.H / 2 - cr);
    face.lineTo(-K.W / 2, -K.H / 2 + cr);
    face.quadraticCurveTo(-K.W / 2, -K.H / 2, -K.W / 2 + cr, -K.H / 2);
    const plugHole = new THREE.Path();
    plugHole.absarc(0 - 0, K.plugY, K.plugR + 0.012, 0, Math.PI * 2, true);
    face.holes.push(plugHole);
    for (let i = 0; i < 4; i++) {
      const x = K.pinX(i);
      const h = new THREE.Path();
      h.moveTo(x - K.bore / 2, K.shear + 0.004);
      h.lineTo(x - K.bore / 2, K.top);
      h.lineTo(x + K.bore / 2, K.top);
      h.lineTo(x + K.bore / 2, K.shear + 0.004);
      h.closePath();
      face.holes.push(h);
    }
    const sect = this.mat({ mode: 'world', axis: V(0.7071, 0.7071, 0), freq: 30, bold: 0.1, dim: 0.35, glowK: 0.25 });
    const faceM = new THREE.Mesh(new THREE.ShapeGeometry(face, 24), sect);
    Lk.add(faceM);
    // the housing's outer skin (top, bottom, ends) so the cut reads as a solid block
    const skin = this.mat({ mode: 'tri', freq: 40 });
    const outline = new THREE.Shape(face.getPoints(12));
    const body = new THREE.Mesh(new THREE.ExtrudeGeometry(outline, { depth: K.D, bevelEnabled: false, curveSegments: 12 }), this.mat({ mode: 'axis', axis: V(0, 0, 1), freq: 40, dim: 0.2 }));
    body.position.z = -K.D - 0.002;
    Lk.add(body);
    // the shackle: a U of hardened steel over the body; on "locksmith" it springs open
    const sh = new THREE.Group();
    const sR = 0.4, sT = 0.065, sLeg = 0.32;
    const shM = this.mat({ mode: 'axis', axis: V(1, 0, 0), freq: 60, lift: 0.1 });
    const arc = new THREE.Mesh(new THREE.TorusGeometry(sR, sT, 20, 64, Math.PI), shM);
    arc.position.y = sLeg;
    sh.add(arc);
    for (const sx of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(sT, sT, sLeg + 0.12, 24), this.mat({ mode: 'around', freq: 60, lift: 0.1 }));
      leg.position.set(sx * sR, sLeg / 2 - 0.06, 0);
      sh.add(leg);
    }
    // it swings open round its right leg
    sh.position.set(-sR, 0, 0);
    this.shackle.add(sh);
    this.shackle.position.set(sR, K.H / 2, -K.D / 2);
    Lk.add(this.shackle);
    // the far half, seen through the holes: dark walls
    const far = new THREE.Mesh(new THREE.PlaneGeometry(K.W, K.H), new THREE.MeshBasicMaterial({ color: 0x050403 }));
    far.position.z = -0.09;
    Lk.add(far);
    // the plug: the far half-cylinder, and its own section face (hatched the other way) with the keyway and the
    // four pin bores; it turns about x when every pin is set
    const plugBack = new THREE.Mesh(new THREE.CylinderGeometry(K.plugR, K.plugR, K.W - 0.06, 64, 1, true, Math.PI / 2, Math.PI), this.mat({ mode: 'axis', axis: V(0, 1, 0), freq: 50, dim: 0.6, glowK: 0.3, side: THREE.DoubleSide }));
    plugBack.rotation.z = Math.PI / 2;
    this.plug.add(plugBack);
    const pf = new THREE.Shape();
    pf.moveTo(-(K.W - 0.06) / 2, -K.plugR);
    pf.lineTo((K.W - 0.06) / 2, -K.plugR);
    pf.lineTo((K.W - 0.06) / 2, K.plugR);
    pf.lineTo(-(K.W - 0.06) / 2, K.plugR);
    pf.closePath();
    const kw = new THREE.Path();
    kw.moveTo(-(K.W - 0.06) / 2 + 0.05, -0.035);
    kw.lineTo((K.W - 0.06) / 2 + 0.001, -0.035);
    kw.lineTo((K.W - 0.06) / 2 + 0.001, 0.025);
    kw.lineTo(-(K.W - 0.06) / 2 + 0.05, 0.025);
    kw.closePath();
    pf.holes.push(kw);
    for (let i = 0; i < 4; i++) {
      const x = K.pinX(i);
      const h = new THREE.Path();
      h.moveTo(x - K.bore / 2, 0.03);
      h.lineTo(x - K.bore / 2, K.plugR + 0.001);
      h.lineTo(x + K.bore / 2, K.plugR + 0.001);
      h.lineTo(x + K.bore / 2, 0.03);
      h.closePath();
      pf.holes.push(h);
    }
    const plugFace = new THREE.Mesh(new THREE.ShapeGeometry(pf, 16), this.mat({ mode: 'world', axis: V(-0.7071, 0.7071, 0), freq: 34, bold: 0.1, dim: 0.2, glowK: 0.25 }));
    plugFace.position.z = 0.001;
    this.plug.add(plugFace);
    const plugIn = new THREE.Mesh(new THREE.PlaneGeometry(K.W - 0.06, K.plugR * 2), new THREE.MeshBasicMaterial({ color: 0x060504 }));
    plugIn.position.z = -0.06;
    this.plug.add(plugIn);
    // the plug's front (the keyhole end, toward AFTER: +x)
    const ring = new THREE.Mesh(new THREE.TorusGeometry(K.plugR + 0.015, 0.02, 12, 48, Math.PI), this.mat({ mode: 'radial', freq: 80 }));
    ring.rotation.y = Math.PI / 2;
    ring.rotation.x = Math.PI / 2;
    ring.position.x = (K.W - 0.06) / 2;
    this.plug.add(ring);
    this.plug.position.set(0, K.plugY, 0);
    Lk.add(this.plug);
    // the pins: key pins ride in the plug (they turn with it), driver pins and springs in the housing
    const pinM = this.mat({ mode: 'around', freq: 70, lift: 0.45, glowK: 0.6 });
    const drvM = this.mat({ mode: 'around', freq: 70, lift: 0.3, glowK: 0.4 });
    const springM = this.mat({ mode: 'axis', axis: V(1, 0, 0), freq: 140, lift: 0.35, glowK: 0.3 });
    for (let i = 0; i < 4; i++) {
      const x = K.pinX(i);
      const kl = K.keyLen[i];
      const key = new THREE.Mesh(taperTube(new THREE.LineCurve3(V(0, 0, 0), V(0, kl, 0)), (u) => (u < 0.25 ? K.pinR * (0.25 + 0.75 * (u / 0.25)) : K.pinR), 12, 20), pinM);
      this.plug.add(key);
      const driver = new THREE.Mesh(new THREE.CylinderGeometry(K.pinR, K.pinR, K.drvLen, 24), drvM);
      const pts: THREE.Vector3[] = [];
      for (let k = 0; k <= 140; k++) {
        const a = (k / 140) * Math.PI * 2 * 8;
        pts.push(V(Math.cos(a) * K.pinR * 0.85, (k / 140) * 0.2, Math.sin(a) * K.pinR * 0.85));
      }
      const spring = new THREE.Mesh(taperTube(new THREE.CatmullRomCurve3(pts), () => 0.0055, 280, 6, false), springM);
      Lk.add(driver, spring);
      // the rule this pin keeps (SHARED.rules), on a tag above its chamber
      const tg = canvas(560, 300);
      tg.c.fillStyle = PAPER;
      tg.c.fillRect(8, 8, 544, 284);
      tg.c.strokeStyle = INK;
      tg.c.lineWidth = 8;
      tg.c.strokeRect(14, 14, 532, 272);
      tg.c.lineWidth = 3;
      tg.c.strokeRect(30, 30, 500, 240);
      tg.c.fillStyle = INK;
      drawFitted(tg.c, fitText(tg.c, SHARED.rules[i], { x: 44, y: 40, w: 472, h: 220 }, { id: `try/br/lock-rule${i}`, family: 'Fraunces', weight: 800, maxSize: 86, minSize: 20, upper: true, align: 'center', valign: 'middle', maxLines: 3, lineHeight: 1.02 }));
      roughen(tg.cv, { seed: 30 + i, edge: 0.1, voids: 0.25 });
      const tag = new THREE.Mesh(new THREE.PlaneGeometry(K.tagW, K.tagW * 300 / 560), printMat(texOf(tg.cv)));
      tag.position.set(x, -K.H / 2 - 0.07 - K.tagW * 0.27, 0.04);
      tag.userData.y = tag.position.y;
      tag.rotation.z = (i % 2 ? 1 : -1) * 0.03;
      tag.renderOrder = 6;
      Lk.add(tag);
      // a string from the tag down to its chamber
      const str = new THREE.Mesh(taperTube(new THREE.LineCurve3(V(x, -K.H / 2 + 0.01, 0.02), V(x, -K.H / 2 - 0.07, 0.03)), () => 0.003, 2, 4), skin);
      Lk.add(str);
      // the AI's blue stamp, slammed across the tag when its pin is beaten
      const sc = canvas(400, 150);
      sc.c.strokeStyle = FT.machine;
      sc.c.fillStyle = FT.machine;
      sc.c.lineWidth = 10;
      sc.c.strokeRect(12, 12, 376, 126);
      drawFitted(sc.c, fitText(sc.c, BR.lock.picked, { x: 24, y: 20, w: 352, h: 110 }, { id: 'try/br/lock-picked', family: 'Big Shoulders Display', weight: 900, maxSize: 110, minSize: 30, upper: true, tracking: 0.08, align: 'center', valign: 'middle', maxLines: 1 }));
      roughen(sc.cv, { seed: 70 + i, alpha: true, edge: 0.2, voids: 1 });
      const stamp = new THREE.Mesh(new THREE.PlaneGeometry(K.tagW * 0.62, K.tagW * 0.23), new THREE.MeshBasicMaterial({ map: texOf(sc.cv), transparent: true, depthWrite: false, color: new THREE.Color(1.6, 1.6, 1.6) }));
      stamp.position.set(x + K.tagW * 0.16, tag.position.y - K.tagW * 0.3, 0.05);
      stamp.rotation.z = -0.14 + 0.1 * (i % 2);
      stamp.renderOrder = 7;
      Lk.add(stamp);
      this.pins.push({ key, driver, spring, tag, stamp, x, len: kl });
    }
    // OUR RULES FOR THE AI: the banderole under the lock
    const band = banderoleMesh(BR.lock.plate, 'try/br/lock-plate', 1.1, 41);
    band.position.set(0, K.H / 2 + 0.95, 0.05);
    Lk.add(band);
    // the pick: the AI, a thin blue light entering the keyway from the AFTER side
    const pickM = new THREE.MeshBasicMaterial({ color: WOOD.blue.clone().multiplyScalar(5) });
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 1.6, 8), pickM);
    shaft.rotation.z = Math.PI / 2;
    shaft.position.x = 0.8;
    this.pick.add(shaft);
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.011, 0.045, 8), pickM);
    tip.position.set(0, 0.02, 0);
    this.pick.add(tip);
    this.pickGlow = glowSprite(FT.machine, 0.16, 2.5);
    this.pick.add(this.pickGlow);
    Lk.add(this.pick);
    Lk.position.copy(K.pos);
    S.add(Lk);
  }

  // ---------------------------------------------------------------- GROWN
  buildGrown(cin: Cinema) {
    const S = this.sets.grown;
    this.signs.grown = gapLine(1.15);
    S.add(this.signs.grown);
    const R = 1.1;
    const C = V(1.3, 0, -0.2);
    const inside = (x: number, y: number, z: number) => {
      const d = Math.hypot(x - C.x, (y - C.y) * 1.1, z - C.z);
      const th = Math.atan2(z - C.z, x - C.x);
      const rr = R * (0.8 + 0.18 * Math.sin(3 * th + 1.3) + 0.08 * Math.sin(5 * y));
      // keep it on the AFTER side of the line
      return d < rr && x > 0.15;
    };
    const att = scatter(5200, new THREE.Box3(V(C.x - R, -R, C.z - R), V(C.x + R, R, C.z + R)), inside, 13);
    const tree = colonize({ attractors: att, roots: [[C.x - 0.15, C.y - 0.1, C.z]], influence: 0.5, kill: 0.07, step: 0.026, rTip: 0.003, rMax: 0.028, rExp: 2.4, jitter: 0.35, seed: 13 });
    this.growth = new GrowthMesh(tree, { rings: 46 });
    this.growthPts = new GrowthPoints(tree, cin.lensUniforms, 40);
    this.growthMaxS = tree.maxS;
    S.add(this.growth, this.growthPts);
    this.growthCore = glowSprite(FT.machine, 1.2, 1.6);
    this.growthCore.position.set(C.x - 0.15, C.y - 0.1, C.z);
    S.add(this.growthCore);
  }

  // ---------------------------------------------------------------- ALCHEMIST + REACTOR
  buildAlchemist(cin: Cinema) {
    const S = this.sets.alch;
    // (1.55 ran the sign off the frame's top as the camera moves out on "space")
    this.signs.alch = gapLine(1.42, 0.2);
    S.add(this.signs.alch);
    const A = this.alch;
    // the robe: a lathe with deep folds that grow toward the hem, an uneven hem, a little wider than deep
    const robeProfile: [number, number][] = [
      [0.001, -0.02], [0.33, 0.0], [0.31, 0.2], [0.27, 0.45], [0.23, 0.75], [0.2, 1.0], [0.19, 1.15], [0.16, 1.26], [0.1, 1.33], [0.06, 1.36],
    ];
    const robe = new THREE.Mesh(
      lathe(robeProfile, 96, (th, y) => {
        const k = Math.pow(clamp01(1 - y / 1.3), 1.4);
        return k * (0.03 * Math.sin(9 * th + 0.7) + 0.018 * Math.sin(15 * th + 2.1) + 0.012 * Math.sin(4 * th)) + (y < 0.02 ? 0 : 0);
      }, 0.78),
      this.mat({ mode: 'around', freq: 30, warp: 0.5 }),
    );
    A.add(robe);
    // a rope belt
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.016, 10, 64), this.mat({ mode: 'axis', axis: V(1, 0, 0), freq: 90 }));
    belt.rotation.x = Math.PI / 2;
    belt.scale.set(1, 0.8, 1);
    belt.position.y = 0.92;
    A.add(belt);
    const tassel = new THREE.Mesh(taperTube(new THREE.CatmullRomCurve3([V(0.12, 0.9, 0.12), V(0.15, 0.7, 0.16), V(0.13, 0.5, 0.18)]), (u) => 0.012 * (1 - u * 0.5), 16, 6), this.mat({ mode: 'axis', axis: V(0, 1, 0), freq: 90 }));
    A.add(tassel);
    // the head: a face under a deep hood, a long beard
    const head = new THREE.Group();
    head.position.set(0, 1.47, 0.02);
    // the face and beard are lifted (a woodcutter leaves the face light so it reads inside the hood)
    const skin = this.mat({ mode: 'axis', axis: V(0, 1, 0.2), freq: 110, lift: ALCH_FACE.skinLift, bold: 0.2 });
    const face = new THREE.Mesh(new THREE.SphereGeometry(0.085, 32, 24), skin);
    face.scale.set(0.82, 1.0, 0.9);
    face.position.z = ALCH_FACE.forward;
    head.add(face);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.06, 12), skin);
    nose.rotation.x = Math.PI / 2 + 0.3;
    nose.position.set(0, 0.0, 0.085 + ALCH_FACE.forward);
    head.add(nose);
    const brow = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 8, 24, Math.PI), skin);
    brow.position.set(0, 0.028, 0.06 + ALCH_FACE.forward);
    head.add(brow);
    const beard = new THREE.Mesh(
      lathe([[0.001, -0.42], [0.02, -0.38], [0.05, -0.25], [0.072, -0.1], [0.078, -0.02], [0.07, 0.02]], 40, (th, y) => 0.008 * Math.sin(th * 11 + y * 30)),
      this.mat({ mode: 'around', freq: 110, warp: 0.7, lift: ALCH_FACE.beardLift, bold: 0.22, gain: 1.25 }),
    );
    beard.position.set(0, -0.045, 0.085 + ALCH_FACE.forward);
    beard.rotation.x = -0.3; // the tip forward, out over the robe
    beard.scale.set(1.3, 1.3, 0.85);
    head.add(beard);
    // the hood's opening faces +z, ALCH_FACE.hoodOpen wide (rad)
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.13, 48, 32, Math.PI / 2 + ALCH_FACE.hoodOpen / 2, Math.PI * 2 - ALCH_FACE.hoodOpen, 0, Math.PI * 0.75), this.mat({ mode: 'axis', axis: V(0, 1, 0.3), freq: 60, side: THREE.DoubleSide }));
    hood.scale.set(1, 1.12, 1.05);
    hood.position.set(0, 0.02, -0.01);
    head.add(hood);
    const peak = new THREE.Mesh(taperTube(new THREE.CatmullRomCurve3([V(0, 0.1, -0.06), V(0, 0.14, -0.16), V(0, 0.05, -0.27)]), (u) => 0.07 * (1 - u) + 0.004, 16, 12), this.mat({ mode: 'axis', axis: V(0, 0, 1), freq: 70 }));
    head.add(peak);
    A.add(head);
    // the arms in wide sleeves: the left holds an open book of formulas against his chest; the right reaches
    // to the reactor with long tongs
    const sleeve = (pts: THREE.Vector3[]) => new THREE.Mesh(taperTube(new THREE.CatmullRomCurve3(pts), (u) => 0.055 + 0.06 * Math.pow(u, 2.2), 40, 18), this.mat({ mode: 'tri', freq: 50, warp: 0.5 }));
    const hand = () => {
      const h = new THREE.Group();
      const palm = new THREE.Mesh(new THREE.SphereGeometry(0.04, 20, 14), skin);
      palm.scale.set(1.1, 0.75, 1.3);
      h.add(palm);
      const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.035, 4, 10), skin);
      thumb.position.set(0.035, 0.0, 0.02);
      thumb.rotation.z = -0.8;
      h.add(thumb);
      return h;
    };
    const armL = new THREE.Group();
    armL.add(sleeve([V(-0.16, 1.24, 0), V(-0.24, 1.0, 0.08), V(-0.14, 0.9, 0.24), V(-0.02, 0.98, 0.3)]));
    const hl = hand();
    hl.position.set(0.0, 0.99, 0.33);
    armL.add(hl);
    // the book (open, pages fanned)
    const book = new THREE.Group();
    const cover = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.012, 0.19), this.mat({ mode: 'tri', freq: 90 }));
    book.add(cover);
    for (const sx of [-1, 1]) {
      const pg = new THREE.Mesh(new THREE.BoxGeometry(0.118, 0.02, 0.17), this.mat({ mode: 'axis', axis: V(0, 0, 1), freq: 160, bold: 0.25 }));
      pg.position.set(sx * 0.062, 0.016, 0);
      pg.rotation.z = -sx * 0.12;
      book.add(pg);
    }
    book.position.set(0.02, 1.04, 0.36);
    book.rotation.set(-1.0, 0.3, 0.1);
    armL.add(book);
    A.add(armL);
    const R = this.armR;
    R.add(sleeve([V(0, 0, 0), V(0.14, -0.05, 0.08), V(0.3, -0.04, 0.16), V(0.44, 0.02, 0.2)]));
    const hr = hand();
    hr.position.set(0.47, 0.03, 0.21);
    R.add(hr);
    // tongs: two long arms from the hand to the reactor
    const tongM = this.mat({ mode: 'axis', axis: V(1, 0, 0), freq: 120, bold: 0.3 });
    for (const sy of [-1, 1]) {
      const arm = new THREE.Mesh(taperTube(new THREE.CatmullRomCurve3([V(0.46, 0.03, 0.21), V(0.62, 0.03 + sy * 0.025, 0.2), V(0.86, 0.03 + sy * 0.012, 0.18)]), () => 0.008, 20, 6), tongM);
      R.add(arm);
    }
    R.position.set(0.16, 1.24, 0);
    A.add(R);
    A.position.set(0.95, -0.55, 0.1);
    A.rotation.set(0, -0.35, 0.05);
    S.add(A);

    // ---- the reactor: an iron-hooped vessel with control rods and an alembic, a fire basket hanging under it
    const Rc = this.reactor;
    const vessel = new THREE.Mesh(lathe([[0.001, -0.6], [0.3, -0.58], [0.52, -0.45], [0.58, -0.2], [0.58, 0.3], [0.52, 0.5], [0.3, 0.62], [0.12, 0.66], [0.001, 0.67]], 96), this.mat({ mode: 'axis', axis: V(0, 1, 0), freq: 34 }));
    Rc.add(vessel);
    for (const y of [-0.32, 0.05, 0.4]) {
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.595, 0.025, 12, 96), this.mat({ mode: 'radial', freq: 100 }));
      hoop.rotation.x = Math.PI / 2;
      hoop.position.y = y;
      Rc.add(hoop);
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2;
        const rivet = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), this.mat({ mode: 'radial', freq: 200 }));
        rivet.position.set(Math.cos(a) * 0.62, y, Math.sin(a) * 0.62);
        Rc.add(rivet);
      }
    }
    // the band with the painted signs: sun, moon, Saturn (lead), and the trefoil (the anachronism)
    const band = canvas(2048, 256);
    band.c.fillStyle = INK;
    band.c.fillRect(0, 0, 2048, 256);
    band.c.strokeStyle = PAPER;
    band.c.lineWidth = 6;
    band.c.strokeRect(6, 14, 2036, 228);
    band.c.fillStyle = PAPER;
    band.c.strokeStyle = PAPER;
    const signs = ['sun', 'moon', 'trefoil', 'saturn', 'mercury'] as const;
    signs.forEach((k, i) => drawSign(band.c, k, (i + 0.5) * (2048 / signs.length), 128, k === 'trefoil' ? 200 : 170));
    roughen(band.cv, { seed: 51, edge: 0.12, voids: 0.6 });
    const bandTex = texOf(band.cv);
    bandTex.wrapS = THREE.RepeatWrapping;
    const bandM = new THREE.Mesh(new THREE.CylinderGeometry(0.586, 0.586, 0.24, 96, 1, true), new THREE.MeshBasicMaterial({ map: bandTex, color: new THREE.Color(1.05, 1.05, 1.05) }));
    bandM.position.y = 0.22;
    bandM.rotation.y = -Math.PI * 0.62;
    Rc.add(bandM);
    // the porthole: the core glowing machine blue
    const port = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.025, 12, 40), this.mat({ mode: 'radial', freq: 120 }));
    port.position.set(0, -0.12, 0.585);
    Rc.add(port);
    const portGlass = new THREE.Mesh(new THREE.CircleGeometry(0.1, 32), new THREE.MeshBasicMaterial({ color: WOOD.blue.clone().multiplyScalar(5) }));
    portGlass.position.set(0, -0.12, 0.588);
    Rc.add(portGlass);
    this.reactorCore = glowSprite(FT.machine, 0.6, 2.0);
    this.reactorCore.position.set(0, -0.12, 0.66);
    Rc.add(this.reactorCore);
    // control rods out of the top, ring handles
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 + 0.3;
      const rr = k === 4 ? 0 : 0.22;
      const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
      const h = 0.35 + 0.12 * ((k * 7) % 3);
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, h, 12), this.mat({ mode: 'axis', axis: V(0, 1, 0), freq: 120 }));
      rod.position.set(x, 0.6 + h / 2, z);
      Rc.add(rod);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.01, 8, 24), this.mat({ mode: 'radial', freq: 160 }));
      ring.position.set(x, 0.6 + h + 0.045, z);
      ring.rotation.y = a;
      Rc.add(ring);
    }
    // the alembic on top: a glass-and-copper still with a long beak, leaning off the dome
    const alembic = new THREE.Mesh(lathe([[0.001, 0], [0.09, 0.02], [0.13, 0.1], [0.12, 0.2], [0.06, 0.27], [0.03, 0.33], [0.028, 0.4]], 48), this.mat({ mode: 'axis', axis: V(0, 1, 0), freq: 90 }));
    alembic.position.set(-0.3, 0.55, -0.15);
    alembic.rotation.z = 0.25;
    Rc.add(alembic);
    const beak = new THREE.Mesh(taperTube(new THREE.CatmullRomCurve3([V(-0.38, 0.95, -0.15), V(-0.6, 0.98, -0.12), V(-0.85, 0.86, -0.1)]), (u) => 0.022 * (1 - u * 0.5), 20, 8), this.mat({ mode: 'axis', axis: V(1, 0, 0), freq: 120 }));
    Rc.add(beak);
    // the fire basket under it, on chains (a fire, in space)
    const basket = new THREE.Mesh(lathe([[0.001, 0], [0.16, 0.02], [0.24, 0.1], [0.26, 0.16]], 32), this.mat({ mode: 'radial', freq: 80, side: THREE.DoubleSide }));
    basket.position.set(0, -0.92, 0);
    Rc.add(basket);
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2;
      const ch = new THREE.Mesh(taperTube(new THREE.LineCurve3(V(Math.cos(a) * 0.25, -0.76, Math.sin(a) * 0.25), V(Math.cos(a) * 0.4, -0.52, Math.sin(a) * 0.4)), () => 0.006, 6, 5), this.mat({ mode: 'axis', axis: V(0, 1, 0), freq: 200 }));
      Rc.add(ch);
    }
    this.fire = glowSprite('#FFB070', 0.5, 1.6);
    this.fire.position.set(0, -0.78, 0);
    Rc.add(this.fire);
    Rc.position.set(2.15, 0.0, -0.45);
    Rc.rotation.set(0.05, -0.25, -0.08);
    S.add(Rc);
    // the banderoles: ANNO MC over the alchemist; PRIMO CONATU over the reactor
    this.bandAnno = banderoleMesh(BR.alch.anno, 'try/br/anno', 0.9, 61);
    // (x: clear of the sign's AFTER, which its left end printed over)
    this.bandAnno.position.set(1.05, 1.45, 0.25);
    this.bandAnno.rotation.set(0, -0.15, 0.06);
    this.bandPrimo = banderoleMesh(BR.alch.primo, 'try/br/primo', 1.25, 63);
    this.bandPrimo.position.set(2.15, 1.35, -0.35);
    this.bandPrimo.rotation.set(0, -0.2, -0.05);
    S.add(this.bandAnno, this.bandPrimo);

    // ---- the TRIES counters, floating by (the deadpan anchor: real steel in the print world)
    this.counterL = new FtCounter({ digits: 6, plate: SHARED.tries.left, start: 0 });
    this.counterR = new FtCounter({ digits: 4, plate: SHARED.tries.right, red: true, reset: false, start: 1 });
    for (const c of [this.counterL, this.counterR]) {
      c.group.scale.setScalar(COUNTER_SCALE);
      c.group.traverse((o) => {
        const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
        if (m && 'envMapIntensity' in m && !m.envMap) {
          m.envMap = cin.envMap;
          m.envMapIntensity = m.metalness > 0.5 ? 0.6 : 0.12;
          m.needsUpdate = true;
        }
      });
      S.add(c.group);
    }
    this.counterL.group.position.set(-0.6, -0.35, 1.45);
    this.counterL.group.rotation.set(0.25, 0.35, 0.08);
    this.counterR.group.position.set(0.42, -0.42, 1.65);
    this.counterR.group.rotation.set(0.22, -0.18, -0.05);
    const key = new THREE.DirectionalLight('#FFF4E6', 2.4);
    key.position.set(-3, 4, 3);
    const rim = new THREE.DirectionalLight('#9DB8FF', 0.8);
    rim.position.set(2, 1, -3);
    this.counterLights.add(key, rim, key.target, new THREE.AmbientLight('#FFFFFF', 0.12));
    S.add(this.counterLights);
  }

  /** world position of a set-local point */
  at(set: keyof typeof SET, x: number, y: number, z: number) {
    return SET[set].clone().add(V(x, y, z));
  }

  /** pose every set at song time t (pure); `vis` = the set on screen (the others are hidden) */
  pose(t: number, vis: keyof typeof SET, T: PoseTimes, camPos: THREE.Vector3) {
    for (const k of Object.keys(this.sets) as (keyof typeof SET)[]) this.sets[k].visible = k === vis;
    this.sky.position.copy(camPos);
    const L = this.L;
    L.glowAmt = 0;
    L.glowPos.set(0, -1000, 0);
    L.rimAmt = vis === 'probe' ? PROBE_LOOK.rim : 0.45;
    if (vis === 'probe') this.poseProbe(t, T);
    if (vis === 'gauge') this.poseGauge(t, T);
    if (vis === 'lock') this.poseLock(t, T);
    if (vis === 'grown') this.poseGrown(t, T);
    if (vis === 'alch') this.poseAlch(t, T);
    syncWood(this.root, L, t);
  }

  poseProbe(t: number, T: PoseTimes) {
    const P = this.probe;
    // drifting away, slowly tumbling; it speeds off a little on "back"
    const u = seg(t, T.start - 0.5, T.b2 + 0.3);
    const away = smooth(seg(t, T.call, T.b2 + 0.4));
    const A = PROBE_AT[this.portrait ? 'p' : 'l'];
    P.position.set(A.x + (0.35 * u + 0.5 * away) * A.dx, A.y - 0.1 * u, A.z - (0.6 * u + 1.4 * away) * A.dz);
    P.scale.setScalar(A.s);
    this.earth.position.copy(A.earth);
    const tt = t - T.start;
    P.rotation.set(-0.22 + 0.05 * tt, -0.45 + 0.09 * tt, 0.1 + 0.04 * Math.sin(tt * 0.7));
    const core = smooth(seg(t, T.ais - 0.05, T.ais + 0.2));
    this.probeCore.material.opacity = core * (0.85 + 0.15 * Math.sin(t * 9));
    this.probeHatch.color.copy(WOOD.ink).lerp(WOOD.blue.clone().multiplyScalar(6), core);
    this.probeDoor.rotation.y = -PROBE_LOOK.door * smooth(seg(t, T.ais - 0.15, T.ais + 0.2));
    P.updateMatrixWorld(true);
    // the cord: from the dish's feed, back toward the line (its cut end drifts, never reaching x = 0)
    const feed = this.sets.probe.worldToLocal(P.localToWorld(V(0.05, 0.64 + 0.2, 0.05).add(V(-0.12, 0.05, 0.08))));
    // (the cut end hangs a share of the way from the line to the feed, so it keeps its place in either aspect's layout)
    const cutEnd = V(feed.x * (A.cut + 0.19 * away + 0.08 * u), A.y + A.cutY - 0.05 * u, 0.15 - 0.3 * u);
    const dir = cutEnd.clone().sub(feed);
    const len = dir.length();
    this.cord.position.copy(feed);
    this.cord.quaternion.setFromUnitVectors(V(1, 0, 0), dir.normalize());
    this.cord.scale.set(len / this.cordLen, 1, 1);
    const wv = this.cordWave(this.cordLen, t);
    this.fray.position.set(this.cordLen, wv.y, wv.z);
    this.fray.scale.set(this.cordLen / len, 1, 1);
    // the tag rides near the cut
    const tagX = this.cordLen * 0.86;
    const tw = this.cordWave(tagX, t);
    this.cord.updateMatrixWorld(true);
    const tp = this.sets.probe.worldToLocal(this.cord.localToWorld(V(tagX, tw.y, tw.z)));
    this.tag.position.copy(tp).add(V(0.05, -0.13, 0.04).multiplyScalar(A.tag));
    this.tag.scale.setScalar(A.tag);
    this.tag.rotation.set(0.1 * Math.sin(t * 1.3), -0.25, 0.15 + 0.12 * Math.sin(t * 1.1));
    this.earth.rotation.y = t * 0.05;
    const L = this.L;
    L.glowPos.copy(P.localToWorld(V(0, 0, 0.42)));
    L.glowAmt = 0.9 * core;
    L.glowR = 0.35;
  }

  /** the needle's angle at t: climbs on "reactor", hesitates at the red, and chooses on "think" */
  needleValue(t: number, T: PoseTimes) {
    const climb = minJerk(seg(t, T.reactor - 0.1, T.reactor + 0.55)) * 92;
    // the hesitation: it creeps to the edge of the red, backs off, tries again (deliberate, not a jitter)
    const h0 = T.reactor + 0.5, h1 = T.think - 0.04;
    const hu = seg(t, h0, h1);
    const hes = t > h0 && t < h1 ? 6 * Math.sin(hu * Math.PI * 2.5) * (1 - hu * 0.3) + hu * 5 : t >= h1 ? 6 : 0;
    // the choice: one confident swing deep into the red, a small overshoot, settle
    const ch = t > T.think ? 1 - Math.exp(-(t - T.think) / 0.07) * Math.cos((t - T.think) * 22) : 0;
    return climb + hes + ch * 22;
  }

  poseGauge(t: number, T: PoseTimes) {
    const v = this.needleValue(t, T);
    const a0 = Math.PI * 1.25, a1 = -Math.PI * 0.25;
    const a = a0 + (v / 125) * (a1 - a0);
    this.needle.rotation.z = a;
    const think = seg(t, T.reactor + 0.45, T.think) * (1 - 0.4 * seg(t, T.think, T.think + 0.5));
    const chose = hit(t, T.think, 0.25);
    this.hubGlow.material.opacity = 0.35 + 0.65 * think * (0.75 + 0.25 * Math.sin(t * 14)) + chose * 0.8;
    this.hubGlow.scale.setScalar(0.3 + 0.25 * think + 0.4 * chose);
    const L = this.L;
    this.gauge.updateMatrixWorld(true);
    L.glowPos.copy(this.gauge.localToWorld(V(0, 0, 0.2)));
    L.glowAmt = 0.25 + 0.6 * think + chose;
    L.glowR = 0.25;
  }

  /** each pin's lift 0..1 (set at its word), the pick's tip, and the plug's turn */
  lockState(t: number, T: PoseTimes) {
    const at = [T.picked, T.something, T.smarter, T.than];
    const lifts = at.map((x) => smooth(seg(t, x - 0.14, x)));
    const turn = minJerk(seg(t, T.locksmith - 0.05, T.locksmith + 0.45));
    // the pick's tip: in from the AFTER end, under each pin in turn just before its word
    let px = LOCK.W / 2 + 0.25;
    for (let i = 0; i < 4; i++) {
      const from = i === 0 ? LOCK.W / 2 + 0.25 : LOCK.pinX(i - 1);
      if (t >= at[i] - 0.36) px = lerp(from, LOCK.pinX(i), smooth(seg(t, at[i] - 0.36, at[i] - 0.15)));
    }
    // and a little push up under the pin it's setting
    const push = at.reduce((m, x) => Math.max(m, Math.exp(-Math.pow((t - (x - 0.06)) / 0.08, 2))), 0);
    return { lifts, turn, px, push, at };
  }

  poseLock(t: number, T: PoseTimes) {
    const st = this.lockState(t, T);
    const K = LOCK;
    this.plug.rotation.x = -st.turn * 0.65;
    this.pins.forEach((p, i) => {
      // plug-local: a key pin's tip rests on the keyway's top; set = its top exactly at the shear line
      const restBottom = 0.03;
      const setBottom = K.plugR - p.len;
      const jig = st.lifts[i] > 0 && st.lifts[i] < 1 ? 0.004 * Math.sin(t * 70) : 0;
      const kb = lerp(restBottom, setBottom, st.lifts[i]) + jig;
      p.key.position.set(p.x, kb, 0);
      // the driver sits on the key pin until the shear line catches it; housing-local y
      const keyTop = K.plugY + kb + p.len;
      const dBottom = st.turn > 0 ? K.shear : keyTop;
      p.driver.position.set(p.x, dBottom + K.drvLen / 2, 0);
      const sb = dBottom + K.drvLen;
      p.spring.position.set(p.x, sb, 0);
      p.spring.scale.set(1, Math.max(0.15, (K.top - sb) / 0.2), 1);
      const beaten = seg(t, st.at[i], st.at[i] + 0.06);
      p.stamp.visible = beaten > 0;
      const slamK = 1 + 0.6 * (1 - smooth(seg(t, st.at[i], st.at[i] + 0.08)));
      p.stamp.scale.setScalar(slamK);
      (p.stamp.material as THREE.MeshBasicMaterial).opacity = beaten;
      p.tag.position.y = p.tag.userData.y + 0.012 * hit(t, st.at[i], 0.1);
    });
    // the shackle springs up and swings open
    const open = st.turn;
    this.shackle.position.y = K.H / 2 + SHACKLE.rise * smooth(Math.min(1, open / SHACKLE.riseBy));
    this.shackle.rotation.set(0, SHACKLE.swing * smooth(seg(open, SHACKLE.swingFrom, 1)), 0);
    this.pick.position.set(st.px, K.plugY - 0.005 + 0.012 * st.push, 0.02);
    this.pick.rotation.z = st.turn * -0.25;
    this.pickGlow.material.opacity = 0.9;
    const L = this.L;
    this.lock.updateMatrixWorld(true);
    L.glowPos.copy(this.lock.localToWorld(V(st.px, K.plugY, 0.15)));
    L.glowAmt = 0.45 + 0.6 * st.turn;
    L.glowR = 0.12 + 0.25 * st.turn;
  }

  poseGrown(t: number, T: PoseTimes) {
    const u = this.growth.material.uniforms;
    const front = this.growthMaxS * (0.55 + 0.25 * smooth(seg(t, T.b4 - 0.3, T.knowEnd)) + 0.2 * smooth(seg(t, T.grown - 0.1, T.grown + 0.5)));
    u.uFront.value = front;
    u.uTime.value = t;
    u.uEmit.value = 0.05 + 0.12 * hit(t, T.grown, 0.4);
    const q = this.growthPts.material.uniforms;
    q.uFront.value = front;
    q.uTime.value = t;
    q.uAct.value = 0.6;
    this.growthCore.material.opacity = 0.7 + 0.3 * Math.sin(t * 3);
    const L = this.L;
    L.glowPos.copy(this.at('grown', 1.15, -0.1, -0.2));
    L.glowAmt = 1.2;
    L.glowR = 0.6;
  }

  poseAlch(t: number, T: PoseTimes) {
    // floating: a slow bob and turn; the tongs tap the reactor on "building"
    const bob = Math.sin(t * 0.9) * 0.03;
    this.alch.position.set(0.95, -0.55 + bob, 0.1);
    this.alch.rotation.set(0.02 * Math.sin(t * 0.7), -0.35 + 0.04 * Math.sin(t * 0.4), 0.05 + 0.02 * Math.sin(t * 0.8));
    const tap = hit(t, T.building, 0.18) + hit(t, T.reactor2, 0.18);
    this.armR.rotation.set(0, 0, -0.08 + 0.12 * tap);
    this.reactor.position.set(2.15, 0.0 + Math.sin(t * 0.6 + 1) * 0.02, -0.45);
    this.reactor.rotation.set(0.05, -0.25 + 0.03 * Math.sin(t * 0.3), -0.08);
    const glow = 0.6 + 0.4 * smooth(seg(t, T.reactor2 - 0.1, T.reactor2 + 0.4));
    this.reactorCore.material.opacity = glow * (0.85 + 0.15 * Math.sin(t * 7));
    this.fire.material.opacity = 0.7 + 0.3 * noise1(t * 6, 3);
    this.counterL.update(t);
    this.counterR.update(t);
    // the counters drift in from either side for "first try" (TRIES from the BEFORE side, TRY 1 OF 1 from the AFTER
    // side), at their resting height above the read-along, and settle; they used to rise up through the lyric band
    const CI = COUNTER_IN;
    const inL = 1 - minJerk(seg(t, T.space - CI.lead, T.first + CI.land));
    const inR = 1 - minJerk(seg(t, T.space - CI.lead + CI.stagger, T.first + CI.land + CI.stagger));
    this.counterL.group.position.x = -0.6 - CI.from * inL;
    this.counterR.group.position.x = 0.42 + CI.from * inR;
    this.counterL.group.position.y = -0.35 + CI.lift + Math.sin(t * 0.8 + 2) * 0.03;
    this.counterR.group.position.y = -0.42 + CI.lift + Math.sin(t * 0.7) * 0.03;
    this.bandAnno.position.y = 1.45 + Math.sin(t * 0.9 + 0.5) * 0.02;
    this.bandPrimo.position.y = 1.35 + Math.sin(t * 0.8 + 1.5) * 0.02;
    const L = this.L;
    this.reactor.updateMatrixWorld(true);
    L.glowPos.copy(this.reactor.localToWorld(V(0, -0.12, 0.9)));
    L.glowAmt = 1.1 * glow;
    L.glowR = 0.55;
  }
}

/** the times the world poses on (from e-time.ts brTimes) */
export interface PoseTimes {
  start: number;
  ais: number;
  call: number;
  b2: number;
  reactor: number;
  think: number;
  picked: number;
  something: number;
  smarter: number;
  than: number;
  locksmith: number;
  b4: number;
  knowEnd: number;
  grown: number;
  building: number;
  reactor2: number;
  space: number;
  first: number;
}
