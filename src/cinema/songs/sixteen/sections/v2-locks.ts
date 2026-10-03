import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { hash, clamp01, smooth, seg } from '../../../kit/anim.ts';
import { springStep, wobble } from '../../../kit/motion.ts';
import { Trails } from '../../../heroes/sh-trails.ts';
import { V2 } from '../copy.ts';
import { SH } from '../palette.ts';
import { canvas, paper, tex, rng } from './v2-print.ts';

/**
 * THE LOCKS AND THE CHAINS (builder D; v2 shots F and G).
 *
 * F · "Half the clever locks just broke": Galvanic's half-dozen clever tricks as six brass padlocks
 *     hung on a steel hasp across a rack's front, each with a manila shipping tag tied to its shackle
 *     (HONEYPOTS, FAKE EXITS, TRAPS, THE GUARD, SUBMISSION TRAINING, NO-ESCAPE RULE: copy.ts V2.locks).
 *     On "broke" three shackles spring open; they FLICKER (open on some sub-frames, shut on others), so
 *     the long exposure records them as double exposures: open some of the time. The same hasp hangs on
 *     racks further down the aisle with a different three open on each: on some of the chips.
 * G · "Half the chains don't hold": cables of thought-light run overhead along the rack tops, each
 *     cinched at intervals by a cuff of steel chain (a trained-in "don't think that"); on "chains" and
 *     "hold" half the cuffs slip: their links loosen and fall (in a long exposure, a falling chain is a
 *     smear), and the cable swells where it's freed.
 *
 *   const L = new LockRows(env, mounts)       mounts: rack fronts { pos, normal } (the first is the hero)
 *   L.update(t, { broke })                    broke = the word "broke"'s time
 *   L.anchor(i, k?)                           world point of rack i's lock k (0..5) body
 *   const C = new ChainedCables(env, o)       o: { z0, z1, y, xs: number[], t0, t1, slips: number[] }
 *   C.update(t, pxH)
 *   C.cuffWorld(i)                            world point of cuff i (for the HUD tag)
 */

// ---------------------------------------------------------------- materials
function brassMat(env: THREE.Texture) {
  return new THREE.MeshPhysicalMaterial({ color: '#C39A4E', metalness: 1, roughness: 0.28, envMap: env, envMapIntensity: 1.6, clearcoat: 0.3, clearcoatRoughness: 0.25 });
}
function chromeMat(env: THREE.Texture, rough = 0.18) {
  return new THREE.MeshStandardMaterial({ color: '#C9CED6', metalness: 1, roughness: rough, envMap: env, envMapIntensity: 1.4 });
}

/** a manila shipping tag: reinforced eyelet, ruled lines, the label in stencil caps */
function paintTag(label: string, seed: number) {
  const W = 512;
  const H = 256;
  const { cv, c } = canvas(W, H);
  paper(c, W, H, { base: '#D9C08A', seed, fibres: 1400, age: 0.5, mottle: 0.8, stains: 1 });
  // clipped corners (the tag's shape is the mesh; draw the outline darker)
  c.strokeStyle = 'rgba(90,60,20,0.35)';
  c.lineWidth = 6;
  c.strokeRect(3, 3, W - 6, H - 6);
  // the eyelet's reinforcing ring
  c.fillStyle = '#C9A866';
  c.beginPath();
  c.arc(56, H / 2, 38, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = 'rgba(80,55,20,0.5)';
  c.lineWidth = 3;
  c.stroke();
  c.fillStyle = '#1A1612';
  c.beginPath();
  c.arc(56, H / 2, 15, 0, Math.PI * 2);
  c.fill();
  // ruled line under the label
  c.strokeStyle = 'rgba(60,40,15,0.35)';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(118, H - 50);
  c.lineTo(W - 24, H - 50);
  c.stroke();
  // the label: black stencil caps (Big Shoulders as a stencil's condensed caps)
  c.fillStyle = '#16120E';
  const r = fitText(c, label, { x: 110, y: 26, w: W - 130, h: H - 70 }, { id: `sixteen/v2/lock-tag-${seed}`, family: 'Big Shoulders Display', weight: 900, maxSize: 110, minSize: 40, upper: true, maxLines: 2, lineHeight: 0.95, padding: 6, tracking: 0.02 });
  drawFitted(c, r);
  return tex(cv);
}

const LOCK = { w: 0.068, h: 0.058, d: 0.026, legGap: 0.04, shackleH: 0.048, shackleR: 0.0048, pitch: 0.128 };

/** one padlock: body, keyhole, shackle (pivoting on its left leg), a string and a tag */
class Padlock {
  readonly group = new THREE.Group();
  readonly shackle = new THREE.Group();
  readonly tag = new THREE.Group();
  constructor(brass: THREE.Material, chrome: THREE.Material, tagMat: THREE.Material, keyMat: THREE.Material, stringMat: THREE.Material, drop = 0) {
    const body = new THREE.Mesh(new RoundedBoxGeometry(LOCK.w, LOCK.h, LOCK.d, 4, 0.008), brass);
    body.position.y = -LOCK.h / 2;
    this.group.add(body);
    const key = new THREE.Mesh(new THREE.PlaneGeometry(0.014, 0.024), keyMat);
    key.position.set(0, -LOCK.h * 0.62, LOCK.d / 2 + 0.0004);
    this.group.add(key);
    // shackle: a U of chrome tube; pivot on the left leg (x = -legGap/2)
    const half = LOCK.legGap / 2;
    const pts: THREE.Vector3[] = [];
    pts.push(new THREE.Vector3(0, -0.006, 0));
    pts.push(new THREE.Vector3(0, LOCK.shackleH - half, 0));
    for (let i = 1; i <= 12; i++) {
      const a = Math.PI - (i / 12) * Math.PI;
      pts.push(new THREE.Vector3(half + Math.cos(a) * half, LOCK.shackleH - half + Math.sin(a) * half, 0));
    }
    pts.push(new THREE.Vector3(LOCK.legGap, -0.006, 0));
    const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.1);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 48, LOCK.shackleR, 10, false), chrome);
    tube.position.x = 0;
    this.shackle.position.set(-half, 0, 0);
    this.shackle.add(tube);
    this.group.add(this.shackle);
    // the tag on a loop of string from the lock's body (it hangs below)
    // alternate tags hang lower, so neighbours never cover each other
    const sl = 0.06 + drop;
    const str = new THREE.Mesh(new THREE.CylinderGeometry(0.0009, 0.0009, sl, 5), stringMat);
    str.position.y = -sl / 2;
    this.tag.add(str);
    const tg = new THREE.Mesh(new THREE.PlaneGeometry(0.112, 0.056), tagMat);
    tg.position.set(0.04, -0.075 - drop, 0.002);
    tg.rotation.z = -0.08;
    this.tag.add(tg);
    this.tag.position.set(LOCK.w * 0.32, -LOCK.h + 0.004, LOCK.d / 2 + 0.003);
    this.group.add(this.tag);
  }
  /** open 0..1: the shackle lifts out of the body and swings back round its left leg */
  pose(open: number, sway: number) {
    const lift = Math.min(1, open * 1.6) * 0.03;
    this.shackle.position.y = lift;
    // swing out toward the aisle about the left leg (it ends sticking out, plainly open)
    this.shackle.rotation.y = (Math.max(0, open - 0.3) / 0.7) * 1.7;
    this.tag.rotation.z = sway;
  }
}

function keyholeTex() {
  const { cv, c } = canvas(64, 96);
  c.fillStyle = '#100C08';
  c.beginPath();
  c.arc(32, 32, 16, 0, Math.PI * 2);
  c.fill();
  c.beginPath();
  c.moveTo(24, 40);
  c.lineTo(40, 40);
  c.lineTo(44, 88);
  c.lineTo(20, 88);
  c.closePath();
  c.fill();
  const t = tex(cv);
  return new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false });
}

export class LockRows {
  readonly group = new THREE.Group();
  private rows: { g: THREE.Group; locks: Padlock[]; open: number[] }[] = [];

  constructor(env: THREE.Texture, mounts: { pos: THREE.Vector3; normal: THREE.Vector3 }[]) {
    const brass = brassMat(env);
    const chrome = chromeMat(env);
    const steel = new THREE.MeshStandardMaterial({ color: '#5E646C', metalness: 1, roughness: 0.5, envMap: env, envMapIntensity: 0.9 });
    const keyM = keyholeTex();
    const stringM = new THREE.MeshStandardMaterial({ color: '#CFC3A8', roughness: 0.9 });
    const tagMats = V2.locks.tags.map((label, i) => {
      const m = new THREE.MeshStandardMaterial({ map: paintTag(label, 40 + i), roughness: 0.85, side: THREE.DoubleSide });
      m.envMap = env;
      m.envMapIntensity = 0.05;
      return m;
    });
    const n = V2.locks.tags.length;
    mounts.forEach((m, ri) => {
      const g = new THREE.Group();
      g.position.copy(m.pos);
      g.rotation.y = Math.atan2(m.normal.x, m.normal.z);
      // the hasp: a flat steel bar on two stand-off brackets, a staple for each lock
      const barW = LOCK.pitch * n + 0.06;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(barW, 0.026, 0.006), steel);
      bar.position.set(0, 0.03, 0.012);
      g.add(bar);
      for (const sx of [-barW / 2 + 0.02, barW / 2 - 0.02]) {
        const br = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.04, 0.012), steel);
        br.position.set(sx, 0.03, 0.006);
        g.add(br);
      }
      const locks: Padlock[] = [];
      for (let k = 0; k < n; k++) {
        const x = (k - (n - 1) / 2) * LOCK.pitch;
        const staple = new THREE.Mesh(new THREE.TorusGeometry(0.009, 0.0025, 6, 12, Math.PI), steel);
        staple.position.set(x, 0.043, 0.016);
        staple.rotation.x = Math.PI / 2;
        g.add(staple);
        const lk = new Padlock(brass, chrome, tagMats[k], keyM, stringM, k % 2 ? 0.05 : 0);
        lk.group.position.set(x, 0.0, 0.03);
        // hung, a little askew
        lk.group.rotation.z = (hash(ri * 13 + k) - 0.5) * 0.12;
        g.add(lk.group);
        locks.push(lk);
      }
      // which locks break on this rack: the hero rack breaks the copy's three; others pick their own three
      let open: number[];
      if (ri === 0) open = V2.locks.broken.slice();
      else {
        const order = [0, 1, 2, 3, 4, 5].sort((a, b) => hash(ri * 7.7 + a) - hash(ri * 7.7 + b));
        open = order.slice(0, 3);
      }
      this.group.add(g);
      this.rows.push({ g, locks, open });
    });
  }

  /** broke: the time of "broke"; starts: the hero rack's three spring times (default: staggered from broke); then they flicker */
  update(t: number, o: { broke: number; starts?: number[] }) {
    this.rows.forEach((row, ri) => {
      row.locks.forEach((lk, k) => {
        const oi = row.open.indexOf(k);
        let open = 0;
        let sway = Math.sin(t * 1.3 + k * 2.1 + ri) * 0.03;
        if (oi >= 0) {
          const t0 = ri === 0 && o.starts ? o.starts[oi] : o.broke + oi * 0.11 + (ri > 0 ? 0.15 + hash(ri + k) * 0.5 : 0);
          open = clamp01(springStep(t, t0, 5, 0.45));
          // flicker: some sub-frames shut, some open (a double exposure: open some of the time)
          if (t > t0 + 0.12) {
            const duty = 0.82 + 0.12 * Math.sin(t * 2.3 + k * 1.7 + ri * 3.1);
            const on = hash(Math.floor(t * 240) * 1.37 + k * 31 + ri * 97) < duty ? 1 : 0;
            open = on ? open : 0;
          }
          sway += wobble(t, t0, 4, 1.2) * 0.07;
        }
        lk.pose(open, sway);
      });
    });
  }

  anchor(i: number, k = 3, out = new THREE.Vector3()) {
    const row = this.rows[i];
    row.g.updateWorldMatrix(true, true);
    return row.locks[k].group.localToWorld(out.set(0, -LOCK.h / 2, LOCK.d / 2));
  }
}

// ---------------------------------------------------------------- the chained cables of thought
export interface CableOpts {
  /** the cables run from z0 to z1 (z1 < z0) at height y, one at each x */
  z0: number;
  z1: number;
  y: number;
  xs: number[];
  /** the trails' bake window */
  t0: number;
  t1: number;
  /** cuffs: [cable index, z, slip time or null (holds)] */
  cuffs: [number, number, number | null][];
}

const CABLE = { lights: 72, rFree: 0.15, rPinch: 0.03, speed: 5.5, pinchW: 0.2, links: 20, linkR: 0.032, linkT: 0.0068, freeW: 0.4, freeGain: 1.6, freeSwell: 0.06 };

export class ChainedCables {
  readonly group = new THREE.Group();
  readonly trails: Trails;
  private links: THREE.InstancedMesh;
  private o: CableOpts;
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private v = new THREE.Vector3();
  private s = new THREE.Vector3(1, 1, 1);

  constructor(env: THREE.Texture, o: CableOpts) {
    this.o = o;
    const r = rng(9);
    this.trails = new Trails({ count: o.xs.length * CABLE.lights, segments: 48, samples: 256 });
    o.xs.forEach((bx, ci) => {
      for (let i = 0; i < CABLE.lights; i++) {
        const th0 = r() * Math.PI * 2;
        const rr = 0.35 + 0.65 * Math.sqrt(r());
        const off = r() * 40;
        const sp = CABLE.speed * (0.8 + r() * 0.4);
        const spin = (r() - 0.5) * 2;
        this.trails.add(
          (t, out) => {
            const z = o.z0 - ((t * sp + off) % (o.z0 - o.z1));
            const fr = this.freed(ci, z, t);
            const rad = (this.radius(ci, z, t) + CABLE.freeSwell * fr) * rr;
            const th = th0 + t * spin + z * 0.6;
            out.set(bx + Math.cos(th) * rad, o.y + Math.sin(th) * rad, z);
            // where a cuff has slipped, the freed thought runs brighter
            return 1 + CABLE.freeGain * fr;
          },
          { t0: o.t0, t1: o.t1, width: 0.006, intensity: 1.1, color: r() < 0.6 ? SH.violet : SH.cherenkov, core: SH.violetHot, speedRef: 0 },
        );
      }
    });
    this.trails.build();
    this.group.add(this.trails.mesh);
    // chain links: alternating orientations along a helix round each cuff
    const lg = new THREE.TorusGeometry(CABLE.linkR, CABLE.linkT, 6, 14);
    lg.scale(1, 0.62, 1);
    const linkMat = new THREE.MeshStandardMaterial({ color: '#7D848E', metalness: 1, roughness: 0.38, envMap: env, envMapIntensity: 0.7 });
    this.links = new THREE.InstancedMesh(lg, linkMat, o.cuffs.length * CABLE.links);
    this.links.frustumCulled = false;
    this.group.add(this.links);
  }

  /** 0..1 how freed the cable is at z, time t (near a cuff that has slipped) */
  freed(ci: number, z: number, t: number) {
    let f = 0;
    for (const [c, cz, slip] of this.o.cuffs) {
      if (c !== ci || slip === null) continue;
      f = Math.max(f, smooth(seg(t, slip + 0.05, slip + 0.45)) * Math.exp(-Math.pow((z - cz) / CABLE.freeW, 2)));
    }
    return f;
  }

  /** the cable's radius at z, time t: pinched by every cuff still holding */
  radius(ci: number, z: number, t: number) {
    let pinch = 0;
    for (const [c, cz, slip] of this.o.cuffs) {
      if (c !== ci) continue;
      const held = slip === null ? 1 : 1 - smooth(seg(t, slip, slip + 0.35));
      pinch = Math.max(pinch, held * Math.exp(-Math.pow((z - cz) / CABLE.pinchW, 2)));
    }
    return CABLE.rFree - (CABLE.rFree - CABLE.rPinch) * pinch;
  }

  update(t: number, pxH: number, gain = 1) {
    this.trails.update(t, { exposure: 0.45, tailFade: 0.5, gain }, pxH);
    let n = 0;
    this.o.cuffs.forEach(([ci, cz, slip]) => {
      const bx = this.o.xs[ci];
      const fall = slip === null ? 0 : Math.max(0, t - slip);
      for (let k = 0; k < CABLE.links; k++) {
        const u = k / CABLE.links;
        // a wrap of chain: 1.6 turns of links, spiralling along the cable
        const th = u * Math.PI * 2 * 1.6;
        // loosen, then drop: the helix opens out and each link falls (staggered)
        const loose = slip === null ? 0 : smooth(seg(fall, 0, 0.25));
        const rad = CABLE.rPinch + CABLE.linkT * 1.5 + loose * 0.09;
        const fk = Math.max(0, fall - 0.12 - hash(k + cz) * 0.18);
        const y = this.o.y + Math.sin(th) * rad - 4.9 * fk * fk;
        const x = bx + Math.cos(th) * rad + fk * (hash(k * 3.1 + cz) - 0.5) * 0.6;
        const z = cz + (u - 0.5) * 0.11 + fk * (hash(k * 1.7) - 0.5) * 0.4;
        this.v.set(x, y, z);
        // each link lies along the wrap (long axis on the tangent); alternate links stand on edge
        const T = new THREE.Vector3(-Math.sin(th), Math.cos(th), 0);
        const Zn = k % 2 ? new THREE.Vector3(Math.cos(th), Math.sin(th), 0) : new THREE.Vector3(0, 0, 1);
        const Y = new THREE.Vector3().crossVectors(Zn, T);
        this.m.makeBasis(T, Y, Zn);
        this.q.setFromRotationMatrix(this.m);
        if (fk > 0) {
          this.e.set(fk * 9 + k, fk * 7, fk * 5);
          this.q.multiply(new THREE.Quaternion().setFromEuler(this.e));
        }
        this.m.compose(this.v, this.q, this.s);
        this.links.setMatrixAt(n++, this.m);
      }
    });
    this.links.instanceMatrix.needsUpdate = true;
  }

  /** the cuff's state at t: 'held' | 'slipping' (falling) | 'slipped' */
  cuffState(i: number, t: number) {
    const slip = this.o.cuffs[i][2];
    if (slip === null || t < slip) return 'held' as const;
    return t < slip + 0.6 ? ('slipping' as const) : ('slipped' as const);
  }

  cuffWorld(i: number, out = new THREE.Vector3()) {
    const [ci, cz] = this.o.cuffs[i];
    return out.set(this.o.xs[ci], this.o.y + CABLE.rPinch + 0.03, cz);
  }
}
