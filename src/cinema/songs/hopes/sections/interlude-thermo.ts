import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { tryModel, fitHeight } from '../../../kit/models.ts';
import { clamp01 } from '../../../kit/anim.ts';
import { restyle } from '../../../heroes/hc-office.ts';
import { artReady, canvas, texture, font } from '../../../heroes/hc-art.ts';
import { HC } from '../palette.ts';
import { INTERLUDE } from '../copy.ts';

/**
 * THE DESK SET'S THERMOMETER (interlude, builder D): the `barometer` model (an
 * 1800s clock · thermometer · barometer desk set; one of its three finishes),
 * with a crisp scale and column laid over its little thermometer, because the
 * real one stops at 50 °C and its texture is 1k. The scale runs to 400 °C:
 * 100 °C carries a hairline (water boils); the band above 200 °C is the
 * factories' (the book: "a few hundred degrees, at least").
 *
 *   const th = await DeskThermometer.create(cin, { height })   // stands on its origin
 *   group.add(th.group)
 *   th.update({ temp })            // °C: the column's top
 *   th.markWorld(tempC, out?)      // world point on the scale at that temperature (HUD callouts)
 *   th.topWorld(out?)              // world point at the column's top
 */

/** the scale's range (°C) */
export const SCALE_MIN = 0;
export const SCALE_MAX = 400;
/** the overlay plate on the model's thermometer, in the model's native units (fit before scaling) */
const PLATE = { x: 0, y: 0.083, z: 0.0335, w: 0.0165, h: 0.092 };
/** where the column runs on the plate (fractions of its height): bottom bulb .. top of the scale */
const COL = { y0: 0.1, y1: 0.9 };
/** the column's x on the plate (fraction of its width) */
const TUBE_X = 0.3;

function plateTexture() {
  const W = 192;
  const H = 1024;
  const [cv, c] = canvas(W, H);
  c.fillStyle = '#0d0b0a';
  c.fillRect(0, 0, W, H);
  // thin brass border
  c.strokeStyle = '#a8864a';
  c.lineWidth = 5;
  c.strokeRect(4, 4, W - 8, H - 8);
  const yOf = (tc: number) => H * (1 - (COL.y0 + ((tc - SCALE_MIN) / (SCALE_MAX - SCALE_MIN)) * (COL.y1 - COL.y0)));
  // the factory band (200-400 °C): a dark heat-orange wash behind the ticks
  const g = c.createLinearGradient(0, yOf(400), 0, yOf(200));
  g.addColorStop(0, 'rgba(255,106,31,0.42)');
  g.addColorStop(1, 'rgba(255,106,31,0.08)');
  c.fillStyle = g;
  c.fillRect(10, yOf(400), W - 20, yOf(200) - yOf(400));
  // ticks every 10 °C, majors every 50, numbers every 100
  c.fillStyle = '#EFE6D2';
  // the column runs at TUBE_X; ticks just right of it, numbers on the right
  const tx = W * TUBE_X;
  for (let tc = SCALE_MIN; tc <= SCALE_MAX; tc += 10) {
    const y = yOf(tc);
    const major = tc % 50 === 0;
    const len = tc % 100 === 0 ? 34 : major ? 24 : 14;
    c.fillRect(tx + 22, y - (major ? 2.5 : 1.5), len, major ? 5 : 3);
  }
  c.font = font('mono', 500, 30);
  c.textAlign = 'left';
  c.textBaseline = 'middle';
  for (let tc = 0; tc <= SCALE_MAX; tc += 100) c.fillText(String(tc), tx + 62, yOf(tc));
  // water boils: a red hairline across
  c.fillStyle = HC.stamp;
  c.fillRect(10, yOf(100) - 3, W - 20, 6);
  // the tube's groove
  c.fillStyle = 'rgba(0,0,0,0.6)';
  c.fillRect(tx - 9, yOf(SCALE_MIN) - 10, 18, yOf(SCALE_MIN) - yOf(SCALE_MAX) + 30);
  c.font = font('mono', 500, 26);
  c.fillStyle = '#EFE6D2';
  c.textAlign = 'center';
  c.fillText(INTERLUDE.thermo.unit, W / 2, H * 0.04);
  return texture(cv);
}

export class DeskThermometer {
  readonly group = new THREE.Group();
  private model = new THREE.Group();
  private plate = new THREE.Group();
  private column!: THREE.Mesh;
  private colMat!: THREE.MeshStandardMaterial;
  private scale = 1;

  static async create(cin: Cinema, o: { height?: number; finish?: RegExp } = {}) {
    const th = new DeskThermometer();
    await th.build(cin, o.height ?? 0.24, o.finish ?? /Wood[ _]?01/);
    return th;
  }

  private async build(cin: Cinema, height: number, finish: RegExp) {
    await artReady();
    void INTERLUDE;
    const b = await tryModel('barometer');
    if (b) {
      const inst = b.instance();
      // the file holds three finishes of the same set: keep one
      inst.root.traverse((o) => {
        if (/Desk[ _]?Set[ _]?Type[ _]?B/.test(o.name) && !finish.test(o.name)) o.visible = false;
      });
      restyle(inst.root, cin, { env: 0.25 });
      // fit the one finish we keep: measure only visible meshes
      const box = new THREE.Box3();
      inst.root.updateMatrixWorld(true);
      inst.root.traverse((o) => {
        const me = o as THREE.Mesh;
        let vis = true;
        for (let p: THREE.Object3D | null = me; p; p = p.parent) if (!p.visible) vis = false;
        if (me.isMesh && vis) box.expandByObject(me, true);
      });
      const s = height / Math.max(1e-6, box.max.y - box.min.y);
      inst.root.scale.setScalar(s);
      const cx = (box.min.x + box.max.x) / 2;
      const cz = (box.min.z + box.max.z) / 2;
      inst.root.position.set(-cx * s, -box.min.y * s, -cz * s);
      this.scale = s;
      this.model.add(inst.root);
      void fitHeight;
    }
    this.group.add(this.model);
    // the overlay: a crisp enamel scale, a glass tube and a red spirit column
    const s = this.scale;
    this.plate.position.set(PLATE.x * s, PLATE.y * s, PLATE.z * s);
    this.group.add(this.plate);
    const pm = new THREE.MeshStandardMaterial({ map: plateTexture(), roughness: 0.45, metalness: 0 });
    pm.envMap = cin.envMap;
    pm.envMapIntensity = 0.15;
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(PLATE.w * s, PLATE.h * s), pm);
    plate.receiveShadow = true;
    this.plate.add(plate);
    const tubeR = PLATE.w * s * 0.085;
    const colLen = PLATE.h * s * (COL.y1 - COL.y0);
    const glass = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.08, clearcoat: 1, depthWrite: false });
    glass.envMap = cin.envMap;
    glass.envMapIntensity = 0.6;
    const cx = (TUBE_X - 0.5) * PLATE.w * s;
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(tubeR * 1.5, tubeR * 1.5, colLen * 1.06, 16), glass);
    tube.position.set(cx, -PLATE.h * s * 0.5 + PLATE.h * s * (COL.y0 + COL.y1) / 2, tubeR * 2);
    this.plate.add(tube);
    this.colMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(HC.stamp), roughness: 0.25, emissive: new THREE.Color(HC.stamp), emissiveIntensity: 0.6 });
    this.colMat.envMap = cin.envMap;
    this.colMat.envMapIntensity = 0.3;
    const cg = new THREE.CylinderGeometry(tubeR, tubeR, 1, 12);
    cg.translate(0, 0.5, 0);
    this.column = new THREE.Mesh(cg, this.colMat);
    this.column.position.set(cx, -PLATE.h * s * 0.5 + PLATE.h * s * COL.y0, tubeR * 2);
    this.plate.add(this.column);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(tubeR * 2.4, 16, 12), this.colMat);
    bulb.position.set(cx, -PLATE.h * s * 0.5 + PLATE.h * s * COL.y0 - tubeR * 1.6, tubeR * 2);
    this.plate.add(bulb);
  }

  private frac(tc: number) {
    return clamp01((tc - SCALE_MIN) / (SCALE_MAX - SCALE_MIN));
  }

  update(o: { temp: number; glow?: number }) {
    const s = this.scale;
    const len = PLATE.h * s * (COL.y1 - COL.y0) * Math.max(0.002, this.frac(o.temp));
    this.column.scale.set(1, len, 1);
    this.colMat.emissiveIntensity = 0.5 + 1.6 * (o.glow ?? this.frac(o.temp));
  }

  markWorld(tc: number, out = new THREE.Vector3()) {
    const s = this.scale;
    out.set((TUBE_X - 0.5) * PLATE.w * s, -PLATE.h * s * 0.5 + PLATE.h * s * (COL.y0 + this.frac(tc) * (COL.y1 - COL.y0)), 0);
    this.plate.updateWorldMatrix(true, false);
    return out.applyMatrix4(this.plate.matrixWorld);
  }
}
