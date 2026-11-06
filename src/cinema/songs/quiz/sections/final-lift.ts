import * as THREE from 'three';
import { qzChrome, qzBrass, qzLacquer, qzSatin, lin } from '../../../heroes/qz-rig.ts';
import { STUDIO } from '../../../heroes/qz-studio.ts';
import { QZ } from '../palette.ts';

/**
 * THE LIFT (builder E, final chorus; rebuilt in sweep 8, the user's note: "floating on a stage standing on nothing").
 * The stage is an elevator, and you can see what holds it up: four huge scissor jacks, the accordion every viewer knows
 * from a car jack or a scissor lift, in the show's turquoise lacquer and brass, framed in its marquee bulbs. They stand
 * in a machinery pit under the stage and open as the set rises; each stage narrows as it stretches. The deck has a real
 * underside now: a steel floor, joists, the rails the jacks' top ends run in (it was a one-sided mirror: from below you
 * looked up through it at the hostess's feet, the curtain's hem and the plinth's drum).
 * A pure function of `rise`.
 *
 *   const lift = new FinalLift(env)
 *   S.studio.house.add(lift.group)      // the jacks, the pit: house coordinates (they stay put)
 *   S.studio.stage.add(lift.deck)       // the underside: rides with the stage
 *   lift.update(rise, beat, level)      // the same rise as the studio's; the bulbs' chase and level
 */

/** the machinery */
export const LIFT = {
  /** the pit's floor (m): the jacks fold into the metre between it and the house floor at rest */
  pitY: STUDIO.floorY - 1.0,
  /** where the jacks stand: rows along z (front, back), columns along x */
  rows: [1.7, -4.1],
  cols: [-4.15, 4.15],
  /** stages in each stack */
  stages: 8,
  /** one arm: length, depth, plate thickness; how far from the stack's centre plane each pair of plates sits (z) */
  arm: { L: 7.9, h: 0.34, t: 0.07, outer: 0.3, inner: 0.13 },
  /** the pivots: radius; the brass boss at each arm's centre */
  pin: { r: 0.075, boss: 0.17 },
  /** the marquee bulbs along each plate's house side: how many an arm, radius, HDR brightness at level 1; the back row's share */
  bulbs: { n: 11, r: 0.05, bright: 6, back: 0.35 },
  /** the cross-ties between the rows at every level (a tube) */
  tie: { r: 0.05 },
  /** the deck's underside (stage-local): steel floor, joists along z, the rails along x, work lamps */
  under: { joists: 10, joist: { w: 0.18, h: 0.34 }, rail: { h: 0.26, d: 0.5 }, lamps: { nx: 7, nz: 4, r: 0.11, level: 1.2 } },
  /** the pit's walls (house): where they stand; they meet the fly tower's walls and back (y 8.4 up) */
  wall: { x: STUDIO.slots.tower.x, z: STUDIO.slots.tower.z0, top: STUDIO.slots.tower.y0 + 0.1, glow: 0.55 },
};

/** the pit's walls: concrete block */
function wallTexture() {
  const W = 1024;
  const H = 512;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#1C1815';
  c.fillRect(0, 0, W, H);
  let seed = 23;
  const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const bh = 28;
  const bw = 64;
  for (let row = 0; row * bh < H; row++) {
    for (let k = -1; k * bw < W; k++) {
      const x = k * bw + (row % 2 ? bw / 2 : 0);
      const v = 22 + r() * 16;
      c.fillStyle = `rgb(${v + 4},${v},${v - 3})`;
      c.fillRect(x + 1.5, row * bh + 1.5, bw - 3, bh - 3);
    }
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
/** the glow on the walls: warm at the foot, gone by the top (an emissive ramp over the blocks) */
function glowTexture() {
  const cv = document.createElement('canvas');
  cv.width = 4;
  cv.height = 256;
  const c = cv.getContext('2d')!;
  const g = c.createLinearGradient(0, 256, 0, 0);
  g.addColorStop(0, '#FFB46A');
  g.addColorStop(0.25, '#6E4220');
  g.addColorStop(0.7, '#150C07');
  g.addColorStop(1, '#000000');
  c.fillStyle = g;
  c.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class FinalLift {
  /** the jacks and the pit (house coordinates) */
  readonly group = new THREE.Group();
  /** the deck's underside (stage-local: parent it to the stage) */
  readonly deck = new THREE.Group();
  private outer: THREE.InstancedMesh;
  private inner: THREE.InstancedMesh;
  private trim: THREE.InstancedMesh;
  private pins: THREE.InstancedMesh;
  private bosses: THREE.InstancedMesh;
  private ties: THREE.InstancedMesh;
  private bulbs: THREE.InstancedMesh;
  private readonly bulbColor = new THREE.Color();
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly p = new THREE.Vector3();
  private readonly s = new THREE.Vector3(1, 1, 1);
  private readonly zAxis = new THREE.Vector3(0, 0, 1);

  constructor(env: THREE.Texture) {
    const L = LIFT;
    const A = L.arm;
    const lacquer = qzLacquer(QZ.turquoiseDeep, env, { roughness: 0.42, env: 0.7 });
    const brass = qzBrass(env, { roughness: 0.3, env: 1.2 });
    const chrome = qzChrome(env, { roughness: 0.2, env: 1.1 });
    const stacks = L.rows.length * L.cols.length;
    // each stage: two arms, each a pair of plates (the outer pair on one arm, the inner pair on the other)
    const pairs = stacks * L.stages * 2;
    const plate = new THREE.BoxGeometry(A.L, A.h, A.t);
    this.outer = new THREE.InstancedMesh(plate, lacquer, pairs);
    this.inner = new THREE.InstancedMesh(plate, lacquer, pairs);
    // a brass strip along each plate's two long edges (thin, a little proud top and bottom, on the plate's own transform)
    const strip = new THREE.BoxGeometry(A.L * 0.985, A.h + 0.012, A.t * 0.42);
    this.trim = new THREE.InstancedMesh(strip, brass, pairs * 2);
    const pinG = new THREE.CylinderGeometry(L.pin.r, L.pin.r, (A.outer + A.t) * 2 + 0.06, 20);
    pinG.rotateX(Math.PI / 2);
    this.pins = new THREE.InstancedMesh(pinG, chrome, stacks * (L.stages + 1) * 2);
    const bossG = new THREE.CylinderGeometry(L.pin.boss, L.pin.boss, (A.outer + A.t) * 2 + 0.03, 28);
    bossG.rotateX(Math.PI / 2);
    this.bosses = new THREE.InstancedMesh(bossG, brass, stacks * L.stages);
    // the ties run between the rows at every level's outer end pins, a tube along z (the inner ends' met at the set's
    // centre line while the jacks were low, a chrome ladder up the middle of the frame under the read-along)
    const span = Math.abs(L.rows[0] - L.rows[1]);
    const tieG = new THREE.CylinderGeometry(L.tie.r, L.tie.r, span, 10);
    tieG.rotateX(Math.PI / 2);
    this.ties = new THREE.InstancedMesh(tieG, chrome, L.cols.length * (L.stages + 1));
    // the bulbs ride the house-side plate of each arm in both rows; the far plates carry none
    const nb = (pairs / 2) * L.bulbs.n * 2;
    this.bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(L.bulbs.r, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), nb);
    for (let i = 0; i < nb; i++) this.bulbs.setColorAt(i, new THREE.Color(0, 0, 0));
    for (const o of [this.outer, this.inner, this.trim, this.pins, this.bosses, this.ties, this.bulbs]) {
      o.frustumCulled = false;
      this.group.add(o);
    }

    // ---- the pit: floor, walls (they meet the tower's), rails under the jacks
    const W = L.wall;
    const blocks = wallTexture();
    const glow = glowTexture();
    const wallM = (repX: number, repY: number) => {
      const map = blocks.clone();
      map.repeat.set(repX, repY);
      map.needsUpdate = true;
      return new THREE.MeshStandardMaterial({ map, roughness: 0.92, envMap: env, envMapIntensity: 0.05, emissive: 0xffffff, emissiveMap: glow, emissiveIntensity: W.glow });
    };
    const height = W.top - L.pitY;
    const back = new THREE.Mesh(new THREE.PlaneGeometry(W.x * 2, height), wallM(4, height / 3.5));
    back.position.set(0, L.pitY + height / 2, W.z);
    this.group.add(back);
    const depth = STUDIO.apronZ - W.z + 0.2;
    for (const sx of [-1, 1]) {
      const side = new THREE.Mesh(new THREE.PlaneGeometry(depth, height), wallM(2, height / 3.5));
      side.rotation.y = -sx * (Math.PI / 2);
      side.position.set(sx * W.x, L.pitY + height / 2, W.z + depth / 2);
      this.group.add(side);
    }
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(W.x * 2, depth), qzSatin('#141312', env, { roughness: 0.55, env: 0.3 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, L.pitY, W.z + depth / 2);
    this.group.add(floor);
    const railM = qzSatin('#2A2723', env, { roughness: 0.5, env: 0.5 });
    for (const z of L.rows) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(W.x * 2 - 0.4, 0.16, A.outer * 2 + 0.5), railM);
      rail.position.set(0, L.pitY + 0.08, z);
      this.group.add(rail);
    }

    // ---- the underside (stage-local): a steel floor over the whole footprint, joists along z, rails along x, work lamps
    const D = STUDIO.deck;
    const U = L.under;
    const y0 = STUDIO.floorY;
    const steel = qzSatin('#191B1D', env, { roughness: 0.62, env: 0.35 });
    const widthX = D.x1 - D.x0;
    const widthZ = D.z1 - D.z0;
    const skin = new THREE.Mesh(new THREE.BoxGeometry(widthX, 0.04, widthZ), steel);
    skin.position.set(0, y0 - 0.02, (D.z0 + D.z1) / 2);
    this.deck.add(skin);
    for (let i = 0; i < U.joists; i++) {
      const j = new THREE.Mesh(new THREE.BoxGeometry(U.joist.w, U.joist.h, widthZ - 0.1), steel);
      j.position.set(D.x0 + ((i + 0.5) / U.joists) * widthX, y0 - 0.04 - U.joist.h / 2, (D.z0 + D.z1) / 2);
      this.deck.add(j);
    }
    for (const z of L.rows) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(widthX - 0.2, U.rail.h, U.rail.d), railM);
      rail.position.set(0, y0 - 0.04 - U.joist.h - U.rail.h / 2, z);
      this.deck.add(rail);
    }
    // the stage's back: closed, so the box is a box from every side
    const shut = new THREE.Mesh(new THREE.BoxGeometry(widthX, -y0, 0.08), steel);
    shut.position.set(0, y0 / 2, D.z0 + 0.04);
    this.deck.add(shut);
    const lampM = new THREE.MeshBasicMaterial({ color: lin(QZ.bulb).multiplyScalar(U.lamps.level), toneMapped: false });
    const lampG = new THREE.CircleGeometry(U.lamps.r, 20);
    lampG.rotateX(Math.PI / 2);
    for (let i = 0; i < U.lamps.nx; i++)
      for (let k = 0; k < U.lamps.nz; k++) {
        const lamp = new THREE.Mesh(lampG, lampM);
        lamp.position.set(D.x0 + ((i + 0.5) / U.lamps.nx) * widthX, y0 - 0.05, D.z0 + ((k + 0.5) / U.lamps.nz) * widthZ);
        this.deck.add(lamp);
      }
  }

  /** rise: the deck's rise (m). beat: the song's continuous beat. level: the bulbs (0..1+) */
  update(rise: number, beat = 0, level = 1) {
    const L = LIFT;
    const A = L.arm;
    const top = STUDIO.floorY + Math.max(0, rise) - 0.04 - L.under.joist.h - L.under.rail.h;
    const H = Math.max(L.stages * 0.09, top - L.pitY);
    const h = H / L.stages;
    const w = Math.sqrt(Math.max(0.01, A.L * A.L - h * h));
    const th = Math.atan2(h, w);
    const { m, q, p, s, zAxis } = this;
    const c = this.bulbColor;
    const base = lin(QZ.bulb);
    const hot = lin(QZ.goldHot);
    let iO = 0;
    let iI = 0;
    let iT = 0;
    let iP = 0;
    let iB = 0;
    let iBulb = 0;
    L.rows.forEach((rz, row) => {
      for (const cx of L.cols) {
        for (let i = 0; i < L.stages; i++) {
          const yc = L.pitY + (i + 0.5) * h;
          // the crossing's brass boss
          this.bosses.setMatrixAt(iB++, m.compose(p.set(cx, yc, rz), q.identity(), s));
          // one arm rises to the right (the outer pair of plates), the other to the left (the inner pair)
          for (const [dir, off] of [[1, A.outer], [-1, A.inner]] as const) {
            q.setFromAxisAngle(zAxis, dir * th);
            for (const sz of [-1, 1]) {
              m.compose(p.set(cx, yc, rz + sz * off), q, s);
              if (dir > 0) this.outer.setMatrixAt(iO++, m);
              else this.inner.setMatrixAt(iI++, m);
              this.trim.setMatrixAt(iT++, m);
              this.trim.setMatrixAt(iT++, m.compose(p.set(cx, yc, rz + sz * (off + A.t * 0.31)), q, s));
            }
            // the bulbs: along the house-side plate
            const zb = rz + off + A.t / 2 + L.bulbs.r * 0.7;
            for (let b = 0; b < L.bulbs.n; b++) {
              const ax = ((b + 0.5) / L.bulbs.n - 0.5) * A.L;
              const by = yc + Math.sin(dir * th) * ax;
              this.bulbs.setMatrixAt(iBulb, m.compose(p.set(cx + Math.cos(dir * th) * ax, by, zb), q, s));
              // a chase climbing the stack (the same band as the shaft's): two bands a beat
              const ph = (by / 2.4 - beat * 2) % 1;
              const band = (ph < 0 ? ph + 1 : ph) < 0.45 ? 1 : 0.3;
              const k = L.bulbs.bright * level * band * (row === 0 ? 1 : L.bulbs.back);
              this.bulbs.setColorAt(iBulb, c.copy(base).lerp(hot, (b % 3) * 0.2).multiplyScalar(k));
              iBulb++;
            }
          }
        }
        // the pivots at every level's two ends
        for (let lv = 0; lv <= L.stages; lv++) {
          const y = L.pitY + lv * h;
          for (const ex of [-w / 2, w / 2]) this.pins.setMatrixAt(iP++, m.compose(p.set(cx + ex, y, rz), q.identity(), s));
        }
      }
    });
    // the ties between the rows
    let iC = 0;
    const zMid = (L.rows[0] + L.rows[1]) / 2;
    for (const cx of L.cols)
      for (let lv = 0; lv <= L.stages; lv++) this.ties.setMatrixAt(iC++, m.compose(p.set(cx + Math.sign(cx) * (w / 2), L.pitY + lv * h, zMid), q.identity(), s));
    for (const o of [this.outer, this.inner, this.trim, this.pins, this.bosses, this.ties, this.bulbs]) o.instanceMatrix.needsUpdate = true;
    if (this.bulbs.instanceColor) this.bulbs.instanceColor.needsUpdate = true;
  }
}
