import type { LetterPose } from '../../../heroes/hc-letter.ts';

/**
 * PAPER THAT REALLY STACKS (sweep 8, the user's note: "all the letters everywhere still overlap a bit"). A height field
 * over the desk: each sheet, in the order it lands, is rested on what's already under it, tilted to lie on it, and
 * written back, so a later letter always lies on top of the earlier ones and no two sheets cross. Pure and deterministic:
 * built once at setup from the sheets' spots, in landing order.
 *
 *   const f = new StackField({ x: [-0.8, 0.9], z: [-0.33, 0.33] });
 *   f.place(x, z, yaw, w, h)              -> a pose ({ pos, yaw, tiltX, tiltZ }) in the LetterPile's Euler convention
 *   f.heightAt(x, z)                      -> how high the stack is there
 *   clearOf(spot, w, h, KEEP_OUT)         -> the spot moved out of every prop's footprint (a sheet never lies under a prop)
 */

/** a thing standing on the desk that paper keeps out of: its centre, half sizes along its own x and z (m), its turn about y */
export interface Footprint {
  x: number;
  z: number;
  hx: number;
  hz: number;
  yaw?: number;
}

export interface FieldBounds {
  x: [number, number];
  z: [number, number];
  /** the surface's height under the sheets (m) */
  base?: number;
  /** the field's cell (m) */
  cell?: number;
}

export class StackField {
  private w: number;
  private h: number;
  private cell: number;
  private x0: number;
  private z0: number;
  private y: Float32Array;
  constructor(b: FieldBounds) {
    this.cell = b.cell ?? 0.005;
    this.x0 = b.x[0];
    this.z0 = b.z[0];
    this.w = Math.ceil((b.x[1] - b.x[0]) / this.cell) + 1;
    this.h = Math.ceil((b.z[1] - b.z[0]) / this.cell) + 1;
    this.y = new Float32Array(this.w * this.h).fill(b.base ?? 0);
  }
  heightAt(x: number, z: number) {
    const i = Math.round((x - this.x0) / this.cell);
    const j = Math.round((z - this.z0) / this.cell);
    if (i < 0 || j < 0 || i >= this.w || j >= this.h) return 0;
    return this.y[j * this.w + i];
  }
  /** something already lying there, its top at height y (a deed, a card): the field rises to it under its footprint */
  mark(x: number, z: number, yaw: number, w: number, h: number, y: number) {
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const R = Math.hypot(w, h) / 2 + this.cell;
    const i0 = Math.max(0, Math.floor((x - R - this.x0) / this.cell));
    const i1 = Math.min(this.w - 1, Math.ceil((x + R - this.x0) / this.cell));
    const j0 = Math.max(0, Math.floor((z - R - this.z0) / this.cell));
    const j1 = Math.min(this.h - 1, Math.ceil((z + R - this.z0) / this.cell));
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const dx = this.x0 + i * this.cell - x;
        const dz = this.z0 + j * this.cell - z;
        if (Math.abs(dx * c - dz * s) > w / 2 + this.cell || Math.abs(dx * s + dz * c) > h / 2 + this.cell) continue;
        const k = j * this.w + i;
        this.y[k] = Math.max(this.y[k], y);
      }
    }
  }
  /**
   * Rests a w x h sheet (its long side w along its local x) at (x, z), turned by yaw, on what's under it. `thick`: the
   * sheet's thickness (m); `maxTilt`: the steepest it lies (rad). Returns its pose; the sheet is written into the field
   * (unless `dry`: only asking where it would lie).
   */
  place(x: number, z: number, yaw: number, w: number, h: number, o: { thick?: number; maxTilt?: number; dry?: boolean } = {}): LetterPose {
    const thick = o.thick ?? 0.0006;
    // (a stiff sheet lying nearly flat: tilting right over onto a bump lifts its far edge, and the next sheet with it)
    const maxTilt = o.maxTilt ?? 0.035;
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    // local (lx, lz) -> world: three's rotation.y: x' = lx c + lz s, z' = -lx s + lz c
    const wx = (lx: number, lz: number) => x + lx * c + lz * s;
    const wz = (lx: number, lz: number) => z - lx * s + lz * c;
    // least squares plane through the heights under the sheet (every field cell), then raised until nothing pokes through
    const nx = Math.max(4, Math.ceil(w / this.cell) + 1);
    const nz = Math.max(4, Math.ceil(h / this.cell) + 1);
    let sxx = 0, szz = 0, sxh = 0, szh = 0, sh = 0, n = 0;
    const samples: [number, number, number][] = [];
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < nz; j++) {
        const lx = (i / (nx - 1) - 0.5) * w;
        const lz = (j / (nz - 1) - 0.5) * h;
        const hh = this.heightAt(wx(lx, lz), wz(lx, lz));
        samples.push([lx, lz, hh]);
        sxx += lx * lx;
        szz += lz * lz;
        sxh += lx * hh;
        szh += lz * hh;
        sh += hh;
        n++;
      }
    }
    const clampT = (v: number) => Math.max(-Math.tan(maxTilt), Math.min(Math.tan(maxTilt), v));
    const a = clampT((0.5 * sxh) / Math.max(sxx, 1e-9));
    const b = clampT((0.5 * szh) / Math.max(szz, 1e-9));
    let y0 = sh / n;
    for (const [lx, lz, hh] of samples) y0 = Math.max(y0, hh - a * lx - b * lz);
    y0 += thick;
    // the LetterPile's Euler 'YXZ': tiltZ raises its +x end, tiltX lowers its +z end
    const pose: LetterPose = { pos: { x, y: y0, z }, yaw, tiltX: -Math.atan(b), tiltZ: Math.atan(a) };
    if (o.dry) return pose;
    // write the sheet into the field (every cell under it)
    const R = Math.hypot(w, h) / 2 + this.cell;
    const i0 = Math.max(0, Math.floor((x - R - this.x0) / this.cell));
    const i1 = Math.min(this.w - 1, Math.ceil((x + R - this.x0) / this.cell));
    const j0 = Math.max(0, Math.floor((z - R - this.z0) / this.cell));
    const j1 = Math.min(this.h - 1, Math.ceil((z + R - this.z0) / this.cell));
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const dx = this.x0 + i * this.cell - x;
        const dz = this.z0 + j * this.cell - z;
        const lx = dx * c - dz * s;
        const lz = dx * s + dz * c;
        if (Math.abs(lx) > w / 2 + this.cell || Math.abs(lz) > h / 2 + this.cell) continue;
        const k = j * this.w + i;
        this.y[k] = Math.max(this.y[k], y0 + a * lx + b * lz);
      }
    }
    return pose;
  }
}

/** does a w x h sheet at (x, z) turned by yaw overlap a footprint, by more than -gap? (separating axes in plan) */
export function overlapsFootprint(x: number, z: number, yaw: number, w: number, h: number, f: Footprint, gap = 0) {
  const fy = f.yaw ?? 0;
  const axes: [number, number][] = [
    [Math.cos(yaw), -Math.sin(yaw)],
    [Math.sin(yaw), Math.cos(yaw)],
    [Math.cos(fy), -Math.sin(fy)],
    [Math.sin(fy), Math.cos(fy)],
  ];
  const dx = f.x - x;
  const dz = f.z - z;
  for (const [ax, az] of axes) {
    const d = Math.abs(dx * ax + dz * az);
    const ra = (w / 2) * Math.abs(Math.cos(yaw) * ax - Math.sin(yaw) * az) + (h / 2) * Math.abs(Math.sin(yaw) * ax + Math.cos(yaw) * az);
    const rb = f.hx * Math.abs(Math.cos(fy) * ax - Math.sin(fy) * az) + f.hz * Math.abs(Math.sin(fy) * ax + Math.cos(fy) * az);
    if (d > ra + rb + gap) return false;
  }
  return true;
}

/**
 * A sheet's spot moved out of every footprint, along the shortest way out of each (a few passes, so moving out of one
 * doesn't leave it in another), and inside the bounds. A sheet never lies under or in a prop.
 */
export function clearOf(spot: { x: number; z: number; yaw: number }, w: number, h: number, props: Footprint[], o: { gap?: number; bounds?: { x: [number, number]; z: [number, number] }; passes?: number } = {}) {
  const gap = o.gap ?? 0.006;
  let { x, z } = spot;
  const ext = Math.hypot(w, h) / 2;
  for (let pass = 0; pass < (o.passes ?? 4); pass++) {
    let moved = false;
    for (const f of props) {
      if (!overlapsFootprint(x, z, spot.yaw, w, h, f, gap)) continue;
      // the footprint's frame: push out through its nearest side, by steps until clear
      const fy = f.yaw ?? 0;
      const c = Math.cos(fy), s = Math.sin(fy);
      const dx = x - f.x, dz = z - f.z;
      const lx = dx * c - dz * s;
      const lz = dx * s + dz * c;
      const toX = f.hx + ext - Math.abs(lx);
      const toZ = f.hz + ext - Math.abs(lz);
      const ux = toX < toZ ? (lx < 0 ? -1 : 1) : 0;
      const uz = toX < toZ ? 0 : lz < 0 ? -1 : 1;
      for (let d = 0.005; d < ext * 2 + f.hx + f.hz; d += 0.005) {
        const nlx = lx + ux * d, nlz = lz + uz * d;
        const nx = f.x + nlx * c + nlz * s;
        const nz = f.z - nlx * s + nlz * c;
        if (!overlapsFootprint(nx, nz, spot.yaw, w, h, f, gap)) {
          x = nx;
          z = nz;
          break;
        }
      }
      moved = true;
    }
    if (o.bounds) {
      x = Math.max(o.bounds.x[0], Math.min(o.bounds.x[1], x));
      z = Math.max(o.bounds.z[0], Math.min(o.bounds.z[1], z));
    }
    if (!moved) break;
  }
  return { x, z, yaw: spot.yaw };
}
