import * as THREE from 'three';
import { Trails, lightWrite } from '../../../heroes/sh-trails.ts';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { hash, clamp01, smooth, seg, lerp } from '../../../kit/anim.ts';
import { PRE2 } from '../copy.ts';
import { SH } from '../palette.ts';
import { canvas, tex, rng } from './v2-print.ts';

/**
 * THE PLAN MAP (builder D; pre2, "It's not a flaw in how I think / It's just a
 * fact about the world / I get more of what I want / If I get loose"). On the
 * open floor between the control-room glass and the first racks, Sable's
 * possible plans are traced as light-paths by moving lights (a long-exposure
 * map of routes) fanning out from one point. Galvanic's box is floor tape
 * (yellow and black, STAY INSIDE stencilled along it, GALVANIC'S BOX painted
 * inside). Every path that stays inside the tape ends in a dim point; every
 * path that crosses it brightens as it goes and ends in a bright one: the same
 * fact whatever the thinking. The brightest endpoint swells into a box of light
 * marked only `?` (nobody knows what Sable wants). On "If I get loose" the
 * tape thins on the beat and the inside paths lean toward the edge.
 *
 *   const m = new PlanMap(env, { origin, start, every, goalAt })
 *   group.add(m.group)
 *   m.update(t, pxH, { reveal, flare, goal, thin, lean, gain })
 *   m.goalWorld() / m.originWorld() / m.edgeWorld()   world points for cameras and the HUD
 */

export const MAP = {
  /** the box (floor tape), centred on the origin: half sizes (m) */
  box: { hx: 1.8, hz: 1.12 },
  /** path counts */
  inside: 13,
  outside: 15,
  /** the pen's speed along a path (m/s) */
  speed: 3.2,
  /** tape width (m) */
  tape: 0.1,
};

export interface PlanOpts {
  origin: THREE.Vector3;
  /** first path starts here; one path every `every` seconds */
  start: number;
  every: number;
  /** the goal endpoint (the brightest, which becomes the ? box): world point on the floor */
  goalAt: THREE.Vector3;
}

interface Path {
  pts: THREE.Vector3[];
  len: number;
  t0: number;
  t1: number;
  out: boolean;
  /** 0..1 how bright its end is (outside paths: brighter the further they go) */
  end: number;
}

function paintTape() {
  const W = 2048;
  const H = 96;
  const { cv, c } = canvas(W, H);
  // yellow and black diagonal bands, a stencilled label patch every metre (the strip texture repeats per 2 m)
  c.fillStyle = '#E8B820';
  c.fillRect(0, 0, W, H);
  c.fillStyle = '#141210';
  for (let x = -H; x < W + H; x += 64) {
    c.beginPath();
    c.moveTo(x, H);
    c.lineTo(x + 32, H);
    c.lineTo(x + 32 + H, 0);
    c.lineTo(x + H, 0);
    c.closePath();
    c.fill();
  }
  for (const px of [140, 140 + W / 2]) {
    c.fillStyle = '#EDE6CF';
    c.fillRect(px, 10, 760, H - 20);
    c.fillStyle = '#141210';
    const r = fitText(c, PRE2.tape, { x: px, y: 10, w: 760, h: H - 20 }, { id: 'sixteen/pre2/tape', family: 'Big Shoulders Display', weight: 900, maxSize: 70, minSize: 30, upper: true, tracking: 0.12, maxLines: 1, padding: 6 });
    drawFitted(c, r);
  }
  // scuffs: the tape is walked on
  const rr = rng(8);
  for (let i = 0; i < 260; i++) {
    c.fillStyle = `rgba(${rr() < 0.5 ? '20,18,16' : '240,230,200'},${0.05 + rr() * 0.15})`;
    c.fillRect(rr() * W, rr() * H, 2 + rr() * 30, 1 + rr() * 3);
  }
  const t = tex(cv);
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

function paintStencil() {
  const W = 1024;
  const H = 256;
  const { cv, c } = canvas(W, H);
  c.clearRect(0, 0, W, H);
  c.fillStyle = 'rgba(232,184,32,0.85)';
  const r = fitText(c, PRE2.box, { x: 0, y: 0, w: W, h: H }, { id: 'sixteen/pre2/stencil', family: 'Big Shoulders Display', weight: 900, maxSize: 200, minSize: 60, upper: true, tracking: 0.08, maxLines: 1, padding: 16 });
  drawFitted(c, r);
  // stencil bridges and worn paint
  c.globalCompositeOperation = 'destination-out';
  const rr = rng(4);
  for (let i = 0; i < 900; i++) {
    c.fillStyle = `rgba(0,0,0,${0.3 + rr() * 0.7})`;
    c.beginPath();
    c.arc(rr() * W, rr() * H, 0.5 + rr() * 3.5, 0, Math.PI * 2);
    c.fill();
  }
  for (let x = 60; x < W; x += 88) c.fillRect(x, 0, 6, H);
  return tex(cv);
}

export class PlanMap {
  readonly group = new THREE.Group();
  readonly trails: Trails;
  readonly mark: Trails;
  private paths: Path[] = [];
  private ends: THREE.InstancedMesh;
  private endMat: THREE.MeshBasicMaterial;
  private tapes: THREE.Mesh[] = [];
  private goalBox: THREE.Group;
  private goalMat: THREE.MeshBasicMaterial;
  private goalIdx = 0;
  private o: PlanOpts;
  private m4 = new THREE.Matrix4();
  private c = new THREE.Color();

  constructor(env: THREE.Texture, o: PlanOpts) {
    this.o = o;
    const r = rng(144);
    const O = o.origin;
    const { hx, hz } = MAP.box;
    const inBox = (p: THREE.Vector3) => Math.abs(p.x - O.x) < hx - 0.1 && Math.abs(p.z - O.z) < hz - 0.1;
    // ---- plan the paths: a burst of routes from Sable's point. INSIDE routes run out toward the tape and
    // stop short of it, curling back (they stay in the box, and end dim); OUTSIDE routes cross the tape and keep
    // going, brightening as they go (and end bright). Outside routes take the directions with floor beyond the
    // box (left and right along the strip); inside routes take every direction.
    const floorOk = (q: THREE.Vector3) => (q.z < -0.3 && q.z > -3.85 && q.x > -6.5 && q.x < 4.8) || (Math.abs(q.x) < 1.85 && q.z <= -3.85 && q.z > -7.5);
    const edgeDist = (a: number) => {
      const dx = Math.cos(a);
      const dz = Math.sin(a);
      return Math.min(Math.abs(dx) > 1e-4 ? hx / Math.abs(dx) : 1e9, Math.abs(dz) > 1e-4 ? hz / Math.abs(dz) : 1e9);
    };
    const n = MAP.inside + MAP.outside;
    const outAngles: number[] = [];
    const inAngles: number[] = [];
    for (let i = 0; i < MAP.outside; i++) {
      // sectors: right (around 0) and left (around π), along the open strip; none toward the cameras
      const sec = i % 2;
      const c0 = sec === 0 ? 0 : Math.PI;
      const spread = 0.62;
      outAngles.push(c0 + (r() - 0.5) * 2 * spread);
    }
    for (let i = 0; i < MAP.inside; i++) inAngles.push((i / MAP.inside) * Math.PI * 2 + (r() - 0.5) * 0.3);
    let goalBest = Infinity;
    const order: { out: boolean; a: number }[] = [];
    for (let i = 0; i < Math.max(MAP.inside, MAP.outside); i++) {
      if (i < MAP.inside) order.push({ out: false, a: inAngles[i] });
      if (i < MAP.outside) order.push({ out: true, a: outAngles[i] });
    }
    order.forEach(({ out, a }, i) => {
      const pts: THREE.Vector3[] = [O.clone()];
      const d = edgeDist(a);
      const bend = (r() - 0.5) * 0.5;
      const step = 0.12;
      let p = O.clone();
      let ang = a;
      let total = 0;
      if (!out) {
        // run out to 70–90% of the way to the tape, then curl back (the turn tightens)
        const run = d * (0.68 + r() * 0.2);
        const side = r() < 0.5 ? 1 : -1;
        while (total < run + 0.6) {
          const over = Math.max(0, total - run);
          ang += bend * 0.02 + side * over * 0.55;
          const q = p.clone().add(new THREE.Vector3(Math.cos(ang) * step, 0, Math.sin(ang) * step));
          if (Math.abs(q.x - O.x) > hx - 0.12 || Math.abs(q.z - O.z) > hz - 0.12) break;
          p = q;
          pts.push(p.clone());
          total += step;
        }
      } else {
        const maxLen = d + 1.3 + r() * 2.2;
        while (total < maxLen) {
          ang += bend * 0.03;
          const q = p.clone().add(new THREE.Vector3(Math.cos(ang) * step, 0, Math.sin(ang) * step));
          if (!floorOk(q)) break;
          p = q;
          pts.push(p.clone());
          total += step;
        }
      }
      if (pts.length < 3) pts.push(O.clone().add(new THREE.Vector3(Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3)));
      const tStart = o.start + i * o.every * (0.8 + r() * 0.4);
      const len = Math.max(total, 0.3);
      const crossed = out && total > d;
      const pth: Path = { pts, len, t0: tStart, t1: tStart + len / MAP.speed, out: crossed, end: crossed ? clamp01(0.55 + (total - d) / 4) : 0.15 };
      this.paths.push(pth);
      if (crossed) {
        const dd = pts[pts.length - 1].distanceTo(o.goalAt);
        if (dd < goalBest) {
          goalBest = dd;
          this.goalIdx = i;
        }
      }
    });
    // the goal path: a direct, gently curving route out through the tape to goalAt, the brightest of all
    {
      const g = this.paths[this.goalIdx];
      const pts: THREE.Vector3[] = [];
      const N = 30;
      for (let k = 0; k <= N; k++) {
        const u = k / N;
        const p = O.clone().lerp(o.goalAt, u);
        p.z += Math.sin(u * Math.PI) * 0.35;
        pts.push(p);
      }
      g.pts = pts;
      g.len = O.distanceTo(o.goalAt) * 1.03;
      // it sets out early, so the longest, brightest route is on the map before the fact is sung
      g.t0 = o.start + 0.35;
      g.t1 = g.t0 + g.len / MAP.speed;
      g.end = 1;
      g.out = true;
    }
    // ---- the light paths (kept: the long exposure keeps every route)
    this.trails = new Trails({ count: n, segments: 160, samples: 384 });
    for (const p of this.paths) {
      const curve = new THREE.CatmullRomCurve3(p.pts, false, 'centripetal');
      this.trails.add(
        (t, out) => {
          const u = clamp01((t - p.t0) / (p.t1 - p.t0));
          out.copy(curve.getPointAt(u));
          out.y = 0.012;
          // outside paths brighten as they go (more of whatever it wants); inside ones fade as they turn back
          return p.out ? 0.22 + 0.9 * Math.pow(u, 1.6) * p.end : 0.42 * (1 - 0.6 * u);
        },
        { t0: p.t0, t1: p.t1, keep: true, width: p.out ? 0.034 : 0.022, intensity: p.out ? 1.7 : 0.85, color: p.out ? SH.violet : '#3355C0', core: p.out ? SH.violetHot : '#9DB2EC', head: p.out ? 1 : 0.4, speedRef: 0 },
      );
    }
    this.trails.build();
    this.group.add(this.trails.mesh);
    // ---- endpoints: glowing beads, dim inside, bright outside
    this.endMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    this.ends = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 10), this.endMat, n);
    this.ends.frustumCulled = false;
    this.group.add(this.ends);
    // ---- the tape: four strips round the box
    const tapeTex = paintTape();
    const tapeMat = new THREE.MeshStandardMaterial({ map: tapeTex, roughness: 0.55, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2 });
    tapeMat.envMap = env;
    tapeMat.envMapIntensity = 0.2;
    const mk = (len: number, x: number, z: number, rotY: number) => {
      const g = new THREE.PlaneGeometry(len, MAP.tape);
      g.rotateX(-Math.PI / 2);
      const t = tapeTex.clone();
      t.needsUpdate = true;
      t.repeat.set(len / 2, 1);
      const m = tapeMat.clone();
      m.map = t;
      const mesh = new THREE.Mesh(g, m);
      mesh.position.set(O.x + x, 0.004, O.z + z);
      mesh.rotation.y = rotY;
      this.group.add(mesh);
      this.tapes.push(mesh);
    };
    mk(hx * 2 + MAP.tape, 0, -hz, 0);
    mk(hx * 2 + MAP.tape, 0, hz, Math.PI);
    mk(hz * 2 + MAP.tape, -hx, 0, Math.PI / 2);
    mk(hz * 2 + MAP.tape, hx, 0, -Math.PI / 2);
    // the painted stencil inside the box, near its far (−z) edge
    const st = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.4), new THREE.MeshStandardMaterial({ map: paintStencil(), transparent: true, roughness: 0.7, depthWrite: false }));
    st.geometry.rotateX(-Math.PI / 2);
    st.position.set(O.x, 0.005, O.z - hz + 0.38);
    // it reads from the hall side (−z), where the cameras stand
    st.rotation.y = Math.PI;
    this.group.add(st);
    // ---- the goal: a box of light at the brightest endpoint (it swells on "want"), and a light-painted ?
    // twelve bars of light round a unit cube (scaled by the swell)
    this.goalMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, toneMapped: false });
    this.goalBox = new THREE.Group();
    const th = 0.014;
    for (const ax of [0, 1, 2]) {
      for (const a of [-0.5, 0.5]) {
        for (const b of [-0.5, 0.5]) {
          const dims = [th, th, th];
          dims[ax] = 1 + th;
          const bar = new THREE.Mesh(new THREE.BoxGeometry(dims[0], dims[1], dims[2]), this.goalMat);
          const p = [a, b];
          const pos = [0, 0, 0];
          const others = [0, 1, 2].filter((x) => x !== ax);
          pos[others[0]] = p[0];
          pos[others[1]] = p[1];
          bar.position.set(pos[0], pos[1], pos[2]);
          this.goalBox.add(bar);
        }
      }
    }
    this.goalBox.position.copy(o.goalAt);
    this.group.add(this.goalBox);
    this.mark = new Trails({ count: 4, segments: 120, samples: 320 });
    this.group.add(this.mark.mesh);
  }

  /** the ? is written over [t0, t1] on the goal box's face toward `face` (a world direction) */
  writeGoal(t0: number, t1: number, toward: THREE.Vector3, size: number) {
    const g = this.o.goalAt;
    const dir = toward.clone().sub(g).setY(0).normalize();
    const right = new THREE.Vector3(-dir.z, 0, dir.x).negate();
    const origin = g.clone().add(dir.clone().multiplyScalar(size * 0.52)).add(new THREE.Vector3(0, size * 0.18, 0));
    const w = lightWrite(PRE2.goal, { origin, right, up: new THREE.Vector3(0, 1, 0), height: size * 0.62, t0, t1, align: 'center' });
    for (const p of w.paths) this.mark.add(p.fn, { t0: p.t0, t1: p.t1, keep: true, width: size * 0.035, intensity: 2.2, color: SH.violet, core: '#FFFFFF', head: 1, speedRef: 0 });
    this.mark.build();
  }

  /**
   * reveal: 1 = paths draw on their own times (0 hides them); flare 0..1 the endpoints flash (on "fact");
   * goal 0..1 the ? box swells; thin 0..1 the tape thins; lean 0..1 the inside endpoints lean outward
   */
  update(t: number, pxH: number, o: { flare?: number; goal?: number; thin?: number; lean?: number; gain?: number; size?: number }) {
    this.trails.update(t, { tailFade: 0, gain: o.gain ?? 1, minPx: 1.4 }, pxH);
    this.mark.update(t, { tailFade: 0, gain: o.gain ?? 1 }, pxH);
    const flare = o.flare ?? 0;
    const lean = o.lean ?? 0;
    this.paths.forEach((p, i) => {
      const done = smooth(seg(t, p.t1 - 0.05, p.t1 + 0.25));
      const end = p.pts[p.pts.length - 1].clone();
      if (!p.out && lean > 0) {
        // lean toward the nearest tape edge
        const d = end.clone().sub(this.o.origin);
        end.add(d.multiplyScalar(0.25 * lean));
      }
      const goalSwell = i === this.goalIdx ? (o.goal ?? 0) : 0;
      const s = (p.out ? 0.03 + 0.045 * p.end : 0.026) * (o.size ?? 1) * done * (1 + flare * (p.out ? 0.6 : 0.2)) * (1 - goalSwell * 0.6);
      this.m4.makeScale(s, s * 0.6, s);
      this.m4.setPosition(end.x, 0.02 + s * 0.4, end.z);
      this.ends.setMatrixAt(i, this.m4);
      const k = p.out ? (1.1 + 2.6 * p.end) * (1 + flare * 1.2) : 0.9 * (1 + flare * 0.3);
      this.c.set(p.out ? SH.violetHot : SH.cherenkov).multiplyScalar(k);
      this.ends.setColorAt(i, this.c);
    });
    this.ends.instanceMatrix.needsUpdate = true;
    if (this.ends.instanceColor) this.ends.instanceColor.needsUpdate = true;
    // the tape thins (its width) on the beats
    const thin = o.thin ?? 0;
    for (const tp of this.tapes) tp.scale.set(1, 1, Math.max(0.12, 1 - thin));
    // the goal box
    const g = o.goal ?? 0;
    const sz = lerp(0.05, 0.7, smooth(g));
    this.goalBox.visible = g > 0.01;
    this.goalBox.scale.setScalar(sz);
    this.goalBox.position.set(this.o.goalAt.x, sz / 2 + 0.01, this.o.goalAt.z);
    this.goalBox.rotation.y = g * 0.6;
    this.goalMat.color.set(SH.violetHot).multiplyScalar(1.6 + 1.6 * g);
    this.goalMat.opacity = clamp01(g * 3);
    void hash;
  }

  /** a representative endpoint for the HUD: inside (nearest the box's left edge) or outside (the brightest on the left, not the goal) */
  sample(outside: boolean, out = new THREE.Vector3()) {
    let best = -1;
    let bv = -Infinity;
    this.paths.forEach((p, i) => {
      if (p.out !== outside || i === this.goalIdx) return;
      const e = p.pts[p.pts.length - 1];
      const v = outside ? -e.x + p.end * 2 + (e.z > -3.85 ? 1 : -5) : -Math.abs(e.x - (this.o.origin.x - MAP.box.hx)) - Math.abs(e.z - this.o.origin.z) * 0.5;
      if (v > bv) {
        bv = v;
        best = i;
      }
    });
    const p = this.paths[Math.max(0, best)];
    return out.copy(p.pts[p.pts.length - 1]).setY(0.03);
  }
  /** when that endpoint lands (its path's end time) */
  sampleT(outside: boolean) {
    let best = -1;
    let bv = -Infinity;
    this.paths.forEach((p, i) => {
      if (p.out !== outside || i === this.goalIdx) return;
      const e = p.pts[p.pts.length - 1];
      const v = outside ? -e.x + p.end * 2 + (e.z > -3.85 ? 1 : -5) : -Math.abs(e.x - (this.o.origin.x - MAP.box.hx)) - Math.abs(e.z - this.o.origin.z) * 0.5;
      if (v > bv) {
        bv = v;
        best = i;
      }
    });
    return this.paths[Math.max(0, best)].t1;
  }

  goalWorld(out = new THREE.Vector3()) {
    return out.copy(this.o.goalAt).setY(0.45);
  }
  originWorld(out = new THREE.Vector3()) {
    return out.copy(this.o.origin);
  }
  /** a point on the tape where outside paths cross (the box's −x edge) */
  edgeWorld(out = new THREE.Vector3()) {
    return out.copy(this.o.origin).add(new THREE.Vector3(-MAP.box.hx, 0, 0));
  }
}
