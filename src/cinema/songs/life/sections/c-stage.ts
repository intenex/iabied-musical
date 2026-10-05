import * as THREE from 'three';
import type { Cinema, SubFrame } from '../../../cinema.ts';
import type { SectionCtx } from '../../../song.ts';
import { Hall, PANELS, initDawn, hallGrade, hallWarm, panelFrame as hallPanelFrame, wlLit } from '../../../heroes/wl-hall.ts';
import type { StitchWork } from '../../../heroes/wl-stitch.ts';
import { borderPlan, BORDER_PANEL } from '../../../heroes/wl-border.ts';
import { WL } from '../palette.ts';
import type { Sched, Stitch, StitchPlan } from './c-plan.ts';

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

/**
 * A museum lectern (builder C's prop): an oak post on a foot, a sloped top that holds a label tilted up toward the
 * visitor. `at` is the floor point under its centre, `yaw` the direction its reader stands (0 = +z, −π/2 = −x).
 * Returns the group and where to put the label (its centre on the sloped top, and the label's yaw and pitch).
 */
export function lectern(cin: Cinema, at: THREE.Vector3, yaw: number, o: { top?: number; tilt?: number; w?: number; d?: number } = {}) {
  const top = o.top ?? 1.02;
  const tilt = o.tilt ?? 0.62;
  const w = o.w ?? 0.4;
  const d = o.d ?? 0.3;
  const g = new THREE.Group();
  const m = wlLit(new THREE.MeshStandardMaterial({ color: WL.oak, roughness: 0.55 }));
  m.envMap = cin.envMap;
  m.envMapIntensity = 0.04;
  const foot = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.04, 0.3), m);
  foot.position.y = 0.02;
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.07, top - 0.06, 0.07), m);
  post.position.y = (top - 0.06) / 2 + 0.04;
  const slab = new THREE.Mesh(new THREE.BoxGeometry(w, 0.025, d), m);
  slab.position.set(0, top, 0);
  slab.rotation.x = tilt; // the near edge (toward +z, the reader) lower
  const lip = new THREE.Mesh(new THREE.BoxGeometry(w, 0.03, 0.012), m);
  lip.position.set(0, top - Math.sin(tilt) * d * 0.5 + 0.005, Math.cos(tilt) * d * 0.5);
  lip.rotation.x = tilt;
  g.add(foot, post, slab, lip);
  g.position.copy(at);
  g.rotation.y = yaw;
  g.updateMatrixWorld(true);
  const labelPos = new THREE.Vector3(0, top + 0.0125 * Math.cos(tilt), 0.0125 * Math.sin(tilt)).applyMatrix4(g.matrixWorld);
  return { group: g, labelPos, labelYaw: yaw, labelPitch: -(Math.PI / 2 - tilt) };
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
