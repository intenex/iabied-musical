import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Cinema, SubFrame } from '../../../cinema.ts';
import type { SectionCtx } from '../../../song.ts';
import { Hall, PANELS, initDawn, hallGrade, hallWarm, panelFrame as hallPanelFrame, wlLit } from '../../../heroes/wl-hall.ts';
import type { StitchWork } from '../../../heroes/wl-stitch.ts';
import { borderPlan, BORDER_PANEL } from '../../../heroes/wl-border.ts';
import { WL } from '../palette.ts';
import type { Sched, Stitch, StitchPlan } from './c-plan.ts';
import { h1 } from './c-plan.ts';
import { lectGrain } from '../../../heroes/wl-frame.ts';

/**
 * C's STAGE (builder C): the hall, its dawn and the panels' stitch work for C's sections, behind one small
 * interface, plus camera helpers on panel-local rectangles and the lectern prop.
 *
 * wl-hall's world: metres, x east (west wall 0, east wall 48), y up (floor 0), z south (north wall z = 0). The
 * hanging is 0.50 m tall, its bottom hem at y 1.30. Panel 3 is on R1 (the north wall, cloth facing +z), Panel 5
 * on R2 (the crossing screen at x 29: its front faces WEST, panel x runs north → south), Panel 6 on R3.
 */

export type PanelId = 'p3' | 'p5' | 'p6';

export interface PanelFrame {
  origin: THREE.Vector3;
  right: THREE.Vector3;
  up: THREE.Vector3;
  normal: THREE.Vector3;
  len: number;
}

export const panelFrame = (id: string): PanelFrame => hallPanelFrame(id);

/** world point of a panel-local (x, y) on the flat plane, `off` metres out along the cloth's normal (front side) */
export function P(id: string, x: number, y: number, off = 0, out = new THREE.Vector3()) {
  const f = panelFrame(id);
  return out.copy(f.origin).addScaledVector(f.right, x).addScaledVector(f.up, y).addScaledVector(f.normal, off);
}

export type Pose = { pos: THREE.Vector3; target: THREE.Vector3; focus: number; fov: number };
export const lerpPose = (a: Pose, b: Pose, k: number): Pose => ({
  pos: a.pos.clone().lerp(b.pos, k),
  target: a.target.clone().lerp(b.target, k),
  focus: a.focus + (b.focus - a.focus) * k,
  fov: a.fov + (b.fov - a.fov) * k,
});

/**
 * A fixed camera pose that frames a panel-local rectangle (cx, cy centre; w × h metres) square-on, with an
 * optional angle (yawDeg turns the eye toward the panel's +x, pitchDeg raises it), keeping `room` (a fraction of
 * the frame's height) clear at the bottom for the read-along line.
 */
export function frameRect(id: string, cx: number, cy: number, w: number, h: number, aspect: number, o: { fov?: number; yawDeg?: number; pitchDeg?: number; margin?: number; room?: number } = {}): Pose {
  const fov = o.fov ?? 30;
  const m = o.margin ?? 1.08;
  const room = o.room ?? 0;
  const t = Math.tan(((fov / 2) * Math.PI) / 180);
  const dH = (h * m) / (1 - room) / (2 * t);
  const dW = (w * m) / (2 * t * aspect);
  const d = Math.max(dH, dW);
  const FH = 2 * t * d;
  const f = panelFrame(id);
  const target = P(id, cx, cy - (room * FH) / 2);
  const yaw = ((o.yawDeg ?? 0) * Math.PI) / 180;
  const pitch = ((o.pitchDeg ?? 0) * Math.PI) / 180;
  const dir = f.normal.clone().multiplyScalar(Math.cos(yaw) * Math.cos(pitch)).addScaledVector(f.right, -Math.sin(yaw) * Math.cos(pitch)).addScaledVector(f.up, Math.sin(pitch));
  const pos = target.clone().addScaledVector(dir, d);
  return { pos, target, focus: d, fov };
}

/** the same pose seen from the BACK of a panel (mirrored through the cloth's plane) */
export function backPose(id: string, p: Pose): Pose {
  const f = panelFrame(id);
  const mirror = (v: THREE.Vector3) => v.clone().addScaledVector(f.normal, -2 * v.clone().sub(f.origin).dot(f.normal));
  return { pos: mirror(p.pos), target: mirror(p.target), focus: p.focus, fov: p.fov };
}

/**
 * C's stage: wl-a's hall (its dawn, windows, motes, the hanging on its runs) with C's panels stitched on it, and
 * D's borders along them. One per section (each section owns its group).
 */
export class CStage {
  readonly hall: Hall;
  readonly works = new Map<string, StitchWork>();
  private readonly stepped: StitchWork[] = [];

  constructor(ctx: SectionCtx) {
    initDawn(ctx.clock);
    this.hall = new Hall();
    ctx.group.add(this.hall.group);
  }

  /** a panel's stitch plan on its stretch, with its schedule ([prefix, t0, t1]) and its borders */
  addPanel(id: string, plan: StitchPlan, sched: Sched, o: { back?: boolean; inkUnder?: boolean; borders?: boolean; backThreads?: Stitch[]; key?: string } = {}) {
    const w = this.hall.addWork(plan, id, { back: o.back ?? false, inkUnder: o.inkUnder ?? false });
    // the back-only travelling threads first, so the schedule reaches them by their ids too
    for (const it of o.backThreads ?? []) if ('path' in it) w.backThread(it.path, { color: it.color, width: (it as { width?: number }).width, id: it.id });
    for (const [p, t0, t1] of sched) w.schedule(p, t0, t1);
    this.works.set(o.key ?? id, w);
    this.stepped.push(w);
    if (o.borders !== false) this.addBorders(id);
    return w;
  }

  /** D's borders (lower and upper) along a panel's stretch, with its specials */
  addBorders(id: string) {
    const P0 = PANELS[id];
    const spec = BORDER_PANEL[id] ?? { lower: [], upper: [] };
    for (const band of ['lower', 'upper'] as const) {
      const plan = borderPlan({ band, x0: P0.x0, x1: P0.x1, y0: band === 'lower' ? 0 : 0.42, h: 0.08, specials: spec[band].map((s) => ({ ...s, x: s.x + P0.x0 })) });
      // the border's x runs along the run; addWork places panel-local plans, so shift it back by the panel's start
      this.hall.addWork(plan as StitchPlan, id, { at: [-P0.x0, 0] });
    }
  }

  /** compile every shader up front (the LAST line of a section's setup), so a heavy first frame isn't blank */
  async warm(ctx: SectionCtx) {
    await hallWarm(ctx);
  }

  /** the sun through a panel's cloth (its run's linen) and its back threads' shadows through it (0..1, ramp it) */
  backlit(id: string, k: number, threads = k) {
    this.hall.linenOf(PANELS[id].run).backlit = k;
    const w = this.works.get(id);
    if (w) w.backlit = threads;
  }

  /** every sub-frame: the dawn, the motes, the stitching (stepped per output frame), the grade */
  update(cin: Cinema, sub: SubFrame, grade?: Parameters<typeof hallGrade>[2]) {
    // the stitch works' detail for this camera (call after cin.shot)
    this.hall.lod(cin.camera.position);
    this.hall.update(sub.t, cin);
    for (const w of this.stepped) w.update(sub.frameT);
    return hallGrade(cin, sub.t, grade);
  }
}

/** the lectern's look (sweep 7: a flat dark-brown box read as a plain board round the card; now a honey oak top with
 *  its grain and softened edges, deep enough that oak frames the card on every side, and a brass ledge the card stands
 *  on): the oak's colour, its grain (1 on, 0 off), the edges' radius (m), the brass ledge's colour, height and
 *  depth (m) */
export const LECTERN_LOOK = { oak: '#9A7148', grain: 1, radius: 0.005, brass: '#B08A4A', ledge: [0.009, 0.007] as [number, number] };
/** THE SECOND LABEL STAND'S OAK (sweep 10 round 9; critic 9 row 5: its board read as dark even slats beside the frame's
 * stand at 81-84, which round 8 gave a painted figure): the lectern's oak takes that same figure (wl-frame `lectGrain`:
 * long wavering figure lines, cathedral arches, pores, ray flecks), the oak's colour × `lift` making up the map's
 * darkening (it was × 1.2 for `oakGrain`'s lighter ground). Only the alone section's label stand uses `lectern()`.
 * `&wlstand=0` = before (`oakGrain`). */
export const STAND_GRAIN = { on: typeof location === 'undefined' || new URLSearchParams(location.search).get('wlstand') !== '0', lift: 1.2 };

let oakTex: THREE.Texture | null = null;
/** quarter-sawn oak's grain (fine streaks along the board, a few darker growth lines and silvery ray flecks), as a
 *  grey multiplier on the oak's colour; made once */
function oakGrain() {
  if (oakTex) return oakTex;
  const W = 512, H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  g.fillStyle = '#e8e8e8';
  g.fillRect(0, 0, W, H);
  // the streaks run along the board (u), each line wandering gently
  for (let i = 0; i < 260; i++) {
    const y0 = h1(i * 1.7) * H;
    const dark = h1(i * 3.1 + 2) < 0.18;
    const a = dark ? 0.16 + 0.12 * h1(i * 5.3) : 0.05 + 0.07 * h1(i * 7.9);
    g.strokeStyle = `rgba(40,26,14,${a.toFixed(3)})`;
    g.lineWidth = dark ? 1.2 + 1.6 * h1(i * 2.2) : 0.5 + 1.2 * h1(i * 4.4);
    g.beginPath();
    const ph = h1(i * 9.1) * 6.28, amp = 1.5 + 5 * h1(i * 6.6), fr = 0.004 + 0.01 * h1(i * 8.8);
    for (let x = 0; x <= W; x += 8) {
      const y = y0 + Math.sin(x * fr + ph) * amp;
      if (x === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
  }
  // the medullary rays: short pale flecks across the grain
  for (let i = 0; i < 90; i++) {
    g.fillStyle = `rgba(255,248,236,${(0.08 + 0.1 * h1(i * 2.9)).toFixed(3)})`;
    g.fillRect(h1(i * 4.7 + 1) * W, h1(i * 6.1 + 3) * H, 6 + 22 * h1(i * 1.9), 1.5 + 2 * h1(i * 3.3));
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  oakTex = t;
  return t;
}

/**
 * A museum lectern (builder C's prop): an oak post on a foot, a sloped top that holds a label tilted up toward the
 * visitor, the label standing on a brass ledge. `at` is the floor point under its centre, `yaw` the direction its
 * reader stands (0 = +z, −π/2 = −x). Returns the group and where to put the label (its centre on the sloped top, and
 * the label's yaw and pitch).
 */
export function lectern(cin: Cinema, at: THREE.Vector3, yaw: number, o: { top?: number; tilt?: number; w?: number; d?: number } = {}) {
  const top = o.top ?? 1.02;
  const tilt = o.tilt ?? 0.62;
  const w = o.w ?? 0.4;
  const d = o.d ?? 0.44;
  const L = LECTERN_LOOK;
  const g = new THREE.Group();
  // the grain map darkens on average (its ground is a light grey): lift the colour to keep the oak's tone
  const col = new THREE.Color(L.oak).multiplyScalar(STAND_GRAIN.on ? STAND_GRAIN.lift : 1.2);
  const m = wlLit(new THREE.MeshStandardMaterial({ color: col, roughness: 0.5, map: L.grain > 0 ? (STAND_GRAIN.on ? lectGrain() : oakGrain()) : null }));
  m.envMap = cin.envMap;
  m.envMapIntensity = 0.06;
  const brass = wlLit(new THREE.MeshStandardMaterial({ color: L.brass, roughness: 0.32, metalness: 0.85 }));
  brass.envMap = cin.envMap;
  brass.envMapIntensity = 0.5;
  const R = L.radius;
  const foot = new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.04, 0.3, 3, R), m);
  foot.position.y = 0.02;
  const post = new THREE.Mesh(new RoundedBoxGeometry(0.07, top - 0.06, 0.07, 3, R), m);
  post.position.y = (top - 0.06) / 2 + 0.04;
  const slab = new THREE.Mesh(new RoundedBoxGeometry(w, 0.025, d, 3, R), m);
  slab.position.set(0, top, 0);
  slab.rotation.x = tilt; // the near edge (toward +z, the reader) lower
  // the brass ledge the label stands on, along the near edge of the top
  const [lh, ld] = L.ledge;
  const lip = new THREE.Mesh(new RoundedBoxGeometry(w * 0.86, lh, ld, 2, Math.min(lh, ld) * 0.35), brass);
  const nearY = top - Math.sin(tilt) * d * 0.5, nearZ = Math.cos(tilt) * d * 0.5;
  lip.position.set(0, nearY + 0.0125 * Math.cos(tilt) + Math.cos(tilt) * lh * 0.5 + Math.sin(tilt) * 0.03, nearZ + 0.0125 * Math.sin(tilt) + Math.sin(tilt) * lh * 0.5 - Math.cos(tilt) * 0.03);
  lip.rotation.x = tilt;
  g.add(foot, post, slab, lip);
  g.position.copy(at);
  g.rotation.y = yaw;
  g.updateMatrixWorld(true);
  const labelPos = new THREE.Vector3(0, top + 0.0125 * Math.cos(tilt), 0.0125 * Math.sin(tilt)).applyMatrix4(g.matrixWorld);
  // down the slope (world) and how far down it the ledge's upper face is from labelPos: a label of height h stands on
  // the ledge at labelPos + down·(ledgeS − h/2)
  const down = new THREE.Vector3(0, -Math.sin(tilt), Math.cos(tilt)).transformDirection(g.matrixWorld);
  const ledgeS = d * 0.5 - 0.03 - ld * 0.5;
  return { group: g, labelPos, labelYaw: yaw, labelPitch: -(Math.PI / 2 - tilt), down, ledgeS };
}

/**
 * Pose A's needle at a StitchWork's working edge (the last stitch worked under `prefix` by time t): the point just
 * through the linen, the shaft leaning back along the stitching and out of the cloth, its tail of wool running
 * back to the stitch it just made. Hidden when nothing under the prefix has been worked yet; parked in the cloth
 * at the last stitch when the work is done (`park`).
 */
export function poseNeedle(needle: import('../../../heroes/wl-stitch.ts').Needle, w: StitchWork, prefix: string, t: number, o: { park?: boolean; lean?: number } = {}) {
  const e = w.edge(prefix, t);
  if (!e.world.lengthSq() || (!e.active && !o.park)) {
    needle.pose({ tip: new THREE.Vector3(), eyeDir: new THREE.Vector3(0, 1, 0), visible: false });
    return e;
  }
  const n = e.normal.clone().normalize();
  // the stitch direction in world (the cloth's x and y axes from the surface's frame)
  const right = new THREE.Vector3(1, 0, 0);
  if (Math.abs(n.x) > 0.7) right.set(0, 0, n.x < 0 ? 1 : -1);
  else right.set(n.z > 0 ? 1 : -1, 0, 0);
  const up = new THREE.Vector3(0, 1, 0);
  const dir = right.clone().multiplyScalar(e.dir[0]).addScaledVector(up, e.dir[1]).normalize();
  const lean = o.lean ?? 0.85;
  // the point just through the linen ahead of the stitch, the shaft rising at about 30° back along the work (a
  // square-on camera sees most of its length), the eye trailing the wool back to the stitch it just made
  const tip = e.world.clone().addScaledVector(dir, 0.003).addScaledVector(n, -0.001);
  const eyeDir = n.clone().multiplyScalar(0.5).addScaledVector(dir, -lean).addScaledVector(up, 0.22).normalize();
  const eye = tip.clone().addScaledVector(eyeDir, needle.len * 0.93);
  const back = e.world.clone().addScaledVector(n, 0.0012);
  const mid = eye.clone().lerp(back, 0.5).addScaledVector(n, 0.012).addScaledVector(up, -0.01);
  needle.pose({ tip, eyeDir, threadTo: [mid, back], visible: true });
  return e;
}

/**
 * The needle follows whatever is being worked: of the schedule's windows open at time t (t0 ≤ t ≤ t1), the one
 * that opened last (optionally only prefixes passing `only`); hidden when nothing is being stitched.
 */
export function needleFollow(needle: import('../../../heroes/wl-stitch.ts').Needle, w: StitchWork, sched: Sched, t: number, only?: (prefix: string) => boolean) {
  let best: [string, number, number] | null = null;
  for (const e of sched) {
    if (t < e[1] || t > e[2] + 0.04 || (only && !only(e[0]))) continue;
    if (!best || e[1] > best[1]) best = e;
  }
  if (!best) {
    needle.pose({ tip: new THREE.Vector3(), eyeDir: new THREE.Vector3(0, 1, 0), visible: false });
    return null;
  }
  return poseNeedle(needle, w, best[0], t);
}
