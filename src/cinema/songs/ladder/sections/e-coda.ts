import * as THREE from 'three';
import { curveV3, curve, type KeyV3 } from '../../../kit/motion.ts';
import type { ETimes } from './e-time.ts';
import { LD } from '../palette.ts';
import { E_OUTRO } from '../copy.ts';
import { SHARED } from '../copy.ts';
import { EnamelPlate, signShopReady } from '../../../heroes/ld-signs.ts';
import { NIGHT } from '../../../heroes/ld-neon.ts';
import { Street, HERO, STREET } from './e-street.ts';
import { HeroRooms, ROOM_CELLS } from './e-rooms.ts';
import { folkMats, rbox } from './e-folk.ts';

/**
 * THE CODA's world (builder E; outro 192.45–207.21): the street below the rooftops (e-street.ts), the hero block's
 * six lamplit rooms (e-rooms.ts), its front door, and the end card fired into a porcelain enamel NOTICE plate on the
 * wall beside the door (the honest medium of the film, D's EnamelPlate), with its rider plate under it carrying the
 * title like an enamel maker's mark. Everything here is in STREET coords (e-street.ts › STREET); `group` is placed in
 * the world by the outro so that the hero block is the building the world tower stands on.
 *
 *   const coda = await Coda.create(cin)       coda.group
 *   coda.update(t, { exposure?, lamps? })      pure function of song time
 *   coda.door                                  the door's frame (street coords): where the descent ends
 *   coda.plateAt                               the NOTICE plate's centre (street coords)
 */

export const DOOR = {
  /** the door's centre x on the hero block's ground floor (street coords) */
  x: 0,
  w: 1.25,
  h: 2.45,
  /** the NOTICE plate: centre (x, y) on the wall, size (m) */
  plate: { x: 1.95, y: 1.72, w: 1.25, h: 0.86 },
  /** the door lantern's light on the enamel (NIGHT light power) */
  lantern: 26,
  /** the rider plate (the maker's mark: the title lines) under it */
  rider: { y: 0.98, w: 1.25, h: 0.46 },
};

export class Coda {
  readonly group = new THREE.Group();
  readonly street: Street;
  readonly rooms: HeroRooms;
  plate!: EnamelPlate;
  rider!: EnamelPlate;
  private doorLamp!: THREE.PointLight;
  private lanternLevel = 1;
  private doorGlow!: THREE.MeshStandardMaterial;
  readonly plateAt = new THREE.Vector3(DOOR.plate.x, DOOR.plate.y, 0.03);

  private constructor(private cin: { envMap: THREE.Texture }) {
    this.rooms = new HeroRooms(cin.envMap);
    this.street = new Street(Object.values(ROOM_CELLS), true);
    this.group.add(this.street.group, this.rooms.group);
  }

  static async create(cin: { envMap: THREE.Texture }) {
    const c = new Coda(cin);
    await c.build();
    return c;
  }

  private async build() {
    const M = folkMats(this.cin.envMap);
    const g = new THREE.Group();
    this.group.add(g);
    // the front door: a stone surround, a panelled door in dark green, a lit fanlight over it, two stone steps
    const stone = M('#8C857A', { rough: 0.6 });
    const paint = M('#1E3328', { rough: 0.4 });
    const { x, w, h } = DOOR;
    const add = (geo: THREE.BufferGeometry, mat: THREE.Material, px: number, py: number, pz: number) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(px, py, pz);
      g.add(m);
      return m;
    };
    for (const sx of [-1, 1]) add(rbox(0.28, h + 0.75, 0.16, 0.02), stone, x + sx * (w / 2 + 0.14), (h + 0.75) / 2 + 0.3, 0.06);
    add(rbox(w + 0.72, 0.26, 0.2, 0.02), stone, x, h + 0.3 + 0.75 + 0.1, 0.08);
    add(rbox(w, h, 0.06, 0.01), paint, x, 0.3 + h / 2, -0.12);
    for (const [py, ph] of [[0.3 + h * 0.72, h * 0.36], [0.3 + h * 0.27, h * 0.4]] as const)
      for (const sx of [-1, 1]) add(rbox(w * 0.36, ph, 0.03, 0.01), M('#18291F', { rough: 0.4 }), x + sx * w * 0.22, py, -0.085);
    add(new THREE.SphereGeometry(0.035, 12, 8), M('#B89A50', { rough: 0.25 }), x + w * 0.36, 0.3 + h * 0.5, -0.06);
    // the fanlight: warm light from the hall behind it
    this.doorGlow = new THREE.MeshStandardMaterial({ color: '#000', emissive: new THREE.Color(LD.lamplight), emissiveIntensity: 1.6 });
    add(new THREE.PlaneGeometry(w, 0.55), this.doorGlow, x, 0.3 + h + 0.32, -0.1);
    for (let i = 1; i < 6; i++) {
      const bar = add(new THREE.BoxGeometry(0.02, 0.55, 0.02), paint, x + (i / 6 - 0.5) * w, 0.3 + h + 0.32, -0.08);
      bar.rotation.z = ((i / 6 - 0.5) * Math.PI) / 2;
    }
    add(rbox(w + 1.2, 0.15, 0.55, 0.02), stone, x, 0.075, 0.28);
    add(rbox(w + 0.8, 0.15, 0.3, 0.02), stone, x, 0.225, 0.13);
    // a wall lantern over the door, and its light on the wet steps and the plate
    const lantern = new THREE.Group();
    lantern.position.set(x, 0.3 + h + 0.95, 0.25);
    g.add(lantern);
    const brass = M('#3A3A34', { rough: 0.4 });
    const box = new THREE.Mesh(rbox(0.22, 0.3, 0.22, 0.01), new THREE.MeshStandardMaterial({ color: '#000', emissive: new THREE.Color(LD.lamplight), emissiveIntensity: 2.2 }));
    lantern.add(box);
    const capM = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.12, 4), brass);
    capM.position.y = 0.21;
    capM.rotation.y = Math.PI / 4;
    lantern.add(capM);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.25), brass);
    arm.position.set(0, 0.1, -0.13);
    lantern.add(arm);
    this.doorLamp = new THREE.PointLight(LD.lamplight, 6, 7, 2);
    this.doorLamp.position.set(x, 0.3 + h + 0.95, 0.4);
    g.add(this.doorLamp);
    // the same lantern as a NIGHT light, so the enamel plates (THE NIGHT's light model) catch it
    const self = this;
    NIGHT.add({
      root: lantern,
      collect(out) {
        if (self.lanternLevel <= 0.001) return;
        const p = lantern.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, -0.05, 0.12));
        out.push({ p0: p, p1: p.clone(), c: new THREE.Color(LD.lamplight).multiplyScalar(DOOR.lantern * self.lanternLevel) });
      },
    });

    // the end card: a NOTICE plate on the wall right of the door, its rider plate (the maker's mark) under it
    await signShopReady();
    const E = SHARED.endCard;
    this.plate = await EnamelPlate.create({
      id: 'ladder/outro/end-notice',
      style: 'notice',
      head: E_OUTRO.notice,
      lines: [E.line1, E.line2],
      redLines: [1],
      width: DOOR.plate.w,
      height: DOOR.plate.h,
      seed: 17,
      wear: 0.35,
      maxLines: 2,
      lamp: false,
      env: this.cin.envMap,
    });
    this.plate.group.position.set(DOOR.plate.x, DOOR.plate.y, 0.03);
    g.add(this.plate.group);
    this.rider = await EnamelPlate.create({
      id: 'ladder/outro/end-rider',
      style: 'caption',
      lines: [E.next, E.title, E.sub],
      width: DOOR.rider.w,
      height: DOOR.rider.h,
      seed: 18,
      wear: 0.3,
      maxLines: 1,
      lamp: false,
      env: this.cin.envMap,
    });
    this.rider.group.position.set(DOOR.plate.x, DOOR.rider.y, 0.03);
    g.add(this.rider.group);
  }

  update(t: number, o: { exposure?: number; lamps?: number; lit?: number } = {}) {
    const lv = o.lamps ?? 1;
    this.street.update({ t, exposure: o.exposure ?? 1, lit: o.lit ?? 0.72, lantern: { x: DOOR.x, y: 0.3 + DOOR.h + 0.95, z: 0.35, power: 1.6 * lv } });
    this.rooms.update(t, { lamp: lv });
    this.doorLamp.intensity = 6 * lv;
    this.lanternLevel = lv;
    this.doorGlow.emissiveIntensity = 1.6 * lv;
    this.plate?.update(t, { lamp: 0, level: 1 });
    this.rider?.update(t, { lamp: 0, level: 1 });
  }
}

export { HERO, STREET };

// ---------------------------------------------------------------- the descent (camera in street coords)
/**
 * The camera climbs down: from over the roof's edge (pitched down: the first look down in the film) it descends in
 * steps that land on the coda's downbeats, holding on each lit floor pair (5F, 3F, 1F) with a slow push, then
 * steps down to the door and holds still on the NOTICE plate to the last frame.
 */
export const DESCENT = {
  /** eye height above a floor while holding on it (m): above the window head, looking down into the rooms */
  eye: 2.45,
  /** where the camera looks while holding: height above the floor and depth into the room (m) */
  look: { y: 0.95, z: -1.7 },
  /** distance from the facade while holding (start → end of the hold), 16:9 and 9:16 */
  hold: { land: [5.9, 5.25], port: [10.4, 9.6] },
  fov: { land: 38, port: 54 },
  /** the reveal: where the camera hangs over the street as the choir returns (above the roof line, pitched down) */
  reveal: { lift: -1.2, dist: 11.8, look: -16 },
  /** the end card: camera (x, y, dist) and fov */
  end: { land: { x: 1.72, y: 1.45, d: 2.75, fov: 38 }, port: { x: DOOR.plate.x, y: 1.42, d: 2.75, fov: 50 } },
  /** how long each step down takes (s), landing on a downbeat */
  step: 0.95,
  /** the first drop, from the roof's edge to the first lit pair (s after the coda's downbeat; a kick lands there) */
  plunge: 1.8,
  /** the pair's centre x (street coords: bays 3 and 4) */
  pairX: 2.0,
};

const camCache = new Map<string, { pos: KeyV3[]; tgt: KeyV3[]; fov: { t: number; v: number; d?: number }[]; tEnd: number }>();

function codaKeys(T: ETimes, portrait: boolean) {
  const key = `${portrait}|${T.coda}`;
  const hit = camCache.get(key);
  if (hit) return hit;
  const D = DESCENT;
  const A = portrait ? 'port' : 'land';
  const [d0, d1] = D.hold[A];
  const fy = (f: number) => HERO.gH + (f - 1) * HERO.floorH + D.eye;
  const B = T.bars;
  // holds: [arrive, leave, floor]
  const holds: [number, number, number][] = [
    [T.coda + D.plunge, B[6] - D.step, 8],
    [B[6], B[7] - D.step, 5],
    [B[7], B[7] + 1.25, 2],
  ];
  const tEnd = holds[2][1] + D.step;
  const pos: KeyV3[] = [];
  const tgt: KeyV3[] = [];
  const top = HERO.h + D.reveal.lift;
  pos.push({ t: T.coda, p: { x: D.pairX - 0.6, y: top, z: D.reveal.dist } });
  tgt.push({ t: T.coda, p: { x: D.pairX - 0.2, y: HERO.h + D.reveal.look, z: -1 } });
  for (const [a, b, f] of holds) {
    const y = fy(f);
    const drift = (b - a) > 0 ? 1 / (b - a) : 0;
    const vx = 0.12 * drift, vy = -0.18 * drift, vz = -(d0 - d1) * drift;
    const x0 = D.pairX - 0.06, x1 = D.pairX + 0.06;
    pos.push({ t: a, p: { x: x0, y: y + 0.09, z: d0 }, d: { x: vx, y: vy, z: vz } });
    pos.push({ t: b, p: { x: x1, y: y - 0.09, z: d1 }, d: { x: vx, y: vy, z: vz } });
    const ly = y - D.eye + D.look.y;
    tgt.push({ t: a, p: { x: x0, y: ly + 0.05, z: D.look.z }, d: { x: vx, y: vy, z: 0 } });
    tgt.push({ t: b, p: { x: x1, y: ly - 0.12, z: D.look.z }, d: { x: vx, y: vy, z: 0 } });
  }
  const e = D.end[A];
  pos.push({ t: tEnd, p: { x: e.x, y: e.y, z: e.d }, d: { x: 0, y: 0, z: -0.02 } });
  pos.push({ t: T.end + 0.5, p: { x: e.x, y: e.y, z: e.d - 0.1 }, d: { x: 0, y: 0, z: -0.02 } });
  tgt.push({ t: tEnd, p: { x: e.x, y: e.y, z: 0 }, d: { x: 0, y: 0, z: 0 } });
  tgt.push({ t: T.end + 0.5, p: { x: e.x, y: e.y, z: 0 }, d: { x: 0, y: 0, z: 0 } });
  const fv = D.fov[A];
  const fov = [
    { t: T.coda, v: fv + 8, d: 0 },
    { t: T.coda + D.plunge, v: fv, d: 0 },
    { t: holds[2][1], v: fv, d: 0 },
    { t: tEnd, v: e.fov, d: 0 },
  ];
  const out = { pos, tgt, fov, tEnd };
  camCache.set(key, out);
  return out;
}

/** the coda camera at song time t (street coords) */
export function codaCam(T: ETimes, t: number, portrait: boolean) {
  const k = codaKeys(T, portrait);
  const pos = curveV3(t, k.pos);
  const tgt = curveV3(t, k.tgt);
  const fov = curve(t, k.fov);
  // focus: into the rooms while holding on a floor (the people), on the wall at the end (the plate)
  const atEnd = curve(t, [{ t: k.tEnd - 0.8, v: 0, d: 0 }, { t: k.tEnd, v: 1, d: 0 }]);
  return { pos, tgt, fov, focus: Math.max(1, pos.z + 1.4 * (1 - atEnd)) };
}
