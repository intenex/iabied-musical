import * as THREE from 'three';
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

/** the door's stone jambs (sweep 7, critic-k #10: at the end card's left edge the right jamb read as one flat grey
 *  band, "a downpipe"): dressed blocks `course` m high, `wide` and `narrow` in turn from the door's edge (quoins),
 *  `joint` m of mortar between them, set back `mortar` m from their faces, `bevel` their arrised edges (they catch
 *  the lantern) */
const JAMB = { course: 0.31, wide: 0.32, narrow: 0.24, joint: 0.008, bevel: 0.008, mortar: 0.018 };
/** FOOT_LAMP_P (round 10, critic 10 row 1): 9:16 only, the hold on the 2F pair (C.f2 to the cut to the door,
 *  200.3-202.5): the door's wall lantern and fanlight sat lit at the frame's foot edge, brighter than the peopled rooms.
 *  There they burn at `level` (the lantern's box, its fanlight, its point light and its pool on the wall); the rooms and
 *  the NOTICE plate's own lamp are untouched, and from the cut to the door on they are as before. outro.ts passes it as
 *  `lantern`. `?footlamp=0` = main's lamp */
export const FOOT_LAMP_P = (() => {
  const sp = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
  return { on: !(sp && sp.get('footlamp') === '0'), level: 0.25 };
})();

export const DOOR = {
  /** the door's centre x on the hero block's ground floor (street coords) */
  x: 0,
  w: 1.25,
  h: 2.45,
  /** the end card's message line (CLIMB DOWN: STOP BUILDING SMARTER AI.) in a deeper enamel red than the film's other
   *  plates, and the plate's wear (chips, grime over the words): sweep 9, critic #11, its weakest ink was its message */
  red: '#9E1A14',
  wear: 0.2,
  /** the NOTICE plate: centre (x, y) on the wall, size (m) */
  plate: { x: 1.95, y: 1.72, w: 1.25, h: 0.86 },
  /** the door lantern's light on the enamel (NIGHT light power) */
  lantern: 40,
  /** the rider plate (the maker's mark: the title lines) under it */
  rider: { y: 0.98, w: 1.25, h: 0.46 },
};

/**
 * THE NOTICE'S OWN LAMP (sweep 10, round 4; critic 4's third gap: the last image of the film was an enamel plate lit
 * evenly from nowhere on dry brick). The plate's caged work lamp (ld-signs `WorkLamp`, the one every other plate in
 * the film has) hangs over it and is its key: a pool that falls off down the enamel, the lamp's glint in the glass
 * skin, a pool on the brick behind it with the wet mortar joints catching it. `?noticelamp=0` = as it was.
 *  - power:   the lamp's light on the enamel (THE NIGHT's scale); `scale` = its body's size
 *  - lantern: the share of the door lantern's light the plates keep (it was their only light: now the fill from the left)
 *  - wall:    the lamp's pool on the brick (e-street `lantern2`); `mortar` = how much more a wet mortar joint takes
 *  - coat:    the enamel's sharp reflections under the lamp (ld-signs `coat`; the plates' own default is 0.3; lower if the glint sits on the words)
 */
export const NOTICE_LAMP = { power: 1.8, scale: 0.85, lantern: 0.5, wall: 0.22, mortar: 1.4, coat: 0.7 };
/** the closing NOTICE in the rain (sweep 10 round 8, critic 8's AAA 2: the film's last picture was a dry, flat plate):
 *  beads and runs of water on the NOTICE and its rider plate, and a shade of wet sheen (heroes/ld-signs-enamel.ts
 *  `EnamelOpts.rain`, `RAIN`). `notice` and `rider` = how wet each is, 0..1. `?noticerain=0` = dry, as before */
/** `wall` (the third builder): the brick round the plates is wet too (e-street.ts `uNoticeWet`): `sheen` = the wet
 *  brick faces' share of the NOTICE lamp (each brick at its own tilt), `ledge` = the water on each course's top arris
 *  catching the lamp (the wet mortar), `soak` = how much darker the courses under the plates' lower lip run */
export const NOTICE_RAIN = {
  on: !(typeof location !== 'undefined' && location.search.includes('noticerain=0')),
  notice: 0.8,
  rider: 0.6,
  wall: { sheen: 0.48, ledge: 0.9, soak: 0.3 },
};
const noticeLampOn = () => !(typeof location !== 'undefined' && location.search.includes('noticelamp=0'));

export class Coda {
  readonly group = new THREE.Group();
  readonly street: Street;
  readonly rooms: HeroRooms;
  plate!: EnamelPlate;
  rider!: EnamelPlate;
  private doorLamp!: THREE.PointLight;
  private lanternLevel = 1;
  private doorGlow!: THREE.MeshStandardMaterial;
  private lanternBox!: THREE.MeshStandardMaterial;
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
    // each jamb a stack of dressed stone blocks, long and short in turn (quoins), with mortar joints (JAMB)
    const stone2 = M('#857D71', { rough: 0.65 });
    const jambH = h + 0.75;
    const courses = Math.max(2, Math.round(jambH / JAMB.course));
    const ch = jambH / courses;
    const mortar = M('#5E5850', { rough: 0.85 });
    for (const sx of [-1, 1]) {
      // the mortar bed behind the blocks, set back from their faces, so a joint reads as a joint, not a gap
      const mw = JAMB.narrow - 0.01;
      add(rbox(mw, jambH, 0.16 - JAMB.mortar, 0.004), mortar, x + sx * (w / 2 + mw / 2), 0.3 + jambH / 2, 0.06 - JAMB.mortar / 2);
      for (let k = 0; k < courses; k++) {
        const bw = k % 2 ? JAMB.narrow : JAMB.wide;
        add(rbox(bw, ch - JAMB.joint, 0.16, JAMB.bevel), k % 3 === 1 ? stone2 : stone, x + sx * (w / 2 + bw / 2), 0.3 + ch * (k + 0.5), 0.06);
      }
    }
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
    this.lanternBox = new THREE.MeshStandardMaterial({ color: '#000', emissive: new THREE.Color(LD.lamplight), emissiveIntensity: 2.2 });
    const box = new THREE.Mesh(rbox(0.22, 0.3, 0.22, 0.01), this.lanternBox);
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
        out.push({ p0: p, p1: p.clone(), c: new THREE.Color(LD.lamplight).multiplyScalar(DOOR.lantern * (noticeLampOn() ? NOTICE_LAMP.lantern : 1) * self.lanternLevel) });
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
      red: DOOR.red,
      width: DOOR.plate.w,
      height: DOOR.plate.h,
      seed: 17,
      wear: DOOR.wear,
      maxLines: 2,
      lamp: noticeLampOn(),
      lampPower: NOTICE_LAMP.power,
      lampScale: NOTICE_LAMP.scale,
      coat: noticeLampOn() ? NOTICE_LAMP.coat : undefined,
      rain: NOTICE_RAIN.on ? NOTICE_RAIN.notice : 0,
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
      rain: NOTICE_RAIN.on ? NOTICE_RAIN.rider : 0,
      env: this.cin.envMap,
    });
    this.rider.group.position.set(DOOR.plate.x, DOOR.rider.y, 0.03);
    g.add(this.rider.group);
  }

  update(t: number, o: { exposure?: number; lamps?: number; lit?: number; lantern?: number } = {}) {
    const lv = o.lamps ?? 1;
    // the door's lantern and fanlight only (FOOT_LAMP_P); 1 = as before
    const ln = o.lantern ?? 1;
    const NL = this.plate?.lamp ? this.plate.lamp.group.position.clone().add(this.plate.group.position) : null;
    this.street.update({ t, quiet: true, exposure: o.exposure ?? 1, lit: o.lit ?? 0.72, lantern: { x: DOOR.x, y: 0.3 + DOOR.h + 0.95, z: 0.35, power: 1.6 * lv * ln }, lantern2: NL ? { x: NL.x, y: NL.y, z: NL.z, power: NOTICE_LAMP.wall * lv, mortar: NOTICE_LAMP.mortar, wet: NOTICE_RAIN.on ? { ...NOTICE_RAIN.wall, box: [DOOR.plate.x, DOOR.plate.w / 2, DOOR.rider.y - DOOR.rider.h / 2, DOOR.plate.y + DOOR.plate.h / 2] } : undefined } : undefined });
    this.rooms.update(t, { lamp: lv });
    this.doorLamp.intensity = 6 * lv * ln;
    this.lanternLevel = lv * ln;
    this.doorGlow.emissiveIntensity = 1.6 * lv * ln;
    this.lanternBox.emissiveIntensity = 2.2 * ln;
    this.plate?.update(t, { lamp: this.plate.lamp ? lv : 0, level: 1 });
    this.rider?.update(t, { lamp: 0, level: 1 });
  }
}

export { HERO, STREET };

// ---------------------------------------------------------------- the descent (camera in street coords)
/**
 * The descent's framings (street coords; the times are in codaCam below): the reveal over the street, the holds on
 * the lit floor pairs (8F, 5F, 2F) and the end card.
 */
export const DESCENT = {
  /** 16:9: the holds' aim raised this much (m) so the windows sit in the middle of the frame */
  liftLand: 0.5,
  /** eye height above a floor while holding on it (m): above the window head, looking down into the rooms */
  eye: 2.45,
  /** where the camera looks while holding: height above the floor and depth into the room (m) */
  look: { y: 0.95, z: -1.7 },
  /** distance from the facade while holding (start → end of the hold), 16:9 and 9:16 */
  hold: { land: [5.9, 5.25], port: [10.4, 9.6] },
  fov: { land: 38, port: 54 },
  /** the reveal: where the camera hangs over the street as the choir returns (above the roof line, pitched down) */
  reveal: { lift: -1.2, dist: 11.8, look: -11 },
  /** the end card: camera (x, y, dist) and fov */
  end: { land: { x: 1.72, y: 1.45, d: 2.75, fov: 38 }, port: { x: DOOR.plate.x, y: 1.42, d: 2.75, fov: 50 } },
  /** the pair's centre x (street coords: bays 3 and 4) */
  pairX: 2.0,
};

/**
 * THE CALM DESCENT (the polish pass, 2026-10-23). The camera used to drop three floors in 0.95 s between holds
 * (whips of ~115 px a frame with hard starts and stops). Now the tilt down (outro.ts › downCam) lands on the reveal,
 * which drifts slowly down; then the descent CUTS down the facade on the beat, three beats a floor pair, each hold
 * a slow drift down and in (the camera still "climbs down", a floor pair at a time, and each pair gets longer on
 * screen): 8F (old man and cat; mother and baby), 5F (kitchen dance; homework), 2F (nurse; late supper), then the
 * door and the end card held to the last frame.
 *   CODA_CUTS  each cut as [bar, beats after it] on the outro's downbeats (T.bars): 8F, 5F, 2F, the door
 *   REVEAL     the reveal's slow drift down (m) from the tilt's landing to the first cut. 0 (round 3, cam-b): the tilt
 *              lands 0.5 s before the cut to 8F, and a 0.5 m drift there was a second move straight after it (4.7 px a
 *              frame in 9:16) still moving on the cut; now the tilt lands and holds
 *   DOWN_LAND  when the tilt down lands on the reveal (s after the coda's downbeat; outro.ts uses it)
 */
export const CODA_CUTS = { f8: [6, -2], f5: [6, 1], f2: [7, 0], door: [7, 3] } as const;
export const REVEAL = { drift: 0 };
/** (sweep 9: 2.5 → 2.8 with outro.ts TILT.lead 0.2 → 0.5, so the later tilt is as slow as before, 3.2 s; it lands
 *  0.2 s before the cut to 8F) */
export const DOWN_LAND = 2.8;

/** the coda's cut times (song s) */
export function codaCuts(T: ETimes) {
  const beat = (T.bars[1] - T.bars[0]) / 4;
  const at = ([bar, k]: readonly [number, number]) => T.bars[bar] + k * beat;
  return { f8: at(CODA_CUTS.f8), f5: at(CODA_CUTS.f5), f2: at(CODA_CUTS.f2), door: at(CODA_CUTS.door) };
}

/** the coda camera at song time t (street coords); the hold on screen is picked on the frame's time `ft` (a cut
 *  never straddles a frame's sub-frames) */
export function codaCam(T: ETimes, t: number, portrait: boolean, ft = t) {
  const D = DESCENT;
  const A = portrait ? 'port' : 'land';
  const [d0, d1] = D.hold[A];
  const fv = D.fov[A];
  const C = codaCuts(T);
  const fy = (f: number) => HERO.gH + (f - 1) * HERO.floorH + D.eye;
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const lin = (a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a)));
  if (ft < C.f8) {
    // the reveal: over the street above the roof line, pitched down at the lit facade; a slow drift down
    const land = T.coda + DOWN_LAND;
    const u = t <= land ? 0 : Math.min(1, (t - land) / (C.f8 - land));
    const k = u * u * (3 - 2 * u);
    const top = HERO.h + D.reveal.lift - REVEAL.drift * k;
    return { pos: V(D.pairX - 0.6, top, D.reveal.dist), tgt: V(D.pairX - 0.2, HERO.h + D.reveal.look - REVEAL.drift * k, -1), fov: fv + 8, focus: D.reveal.dist + 1.4 };
  }
  if (ft < C.door) {
    // a hold on a floor pair: a slow, even drift down and in (into the rooms' lamplight)
    const [a, b, f] = ft < C.f5 ? [C.f8, C.f5, 8] : ft < C.f2 ? [C.f5, C.f2, 5] : [C.f2, C.door, 2];
    const u = lin(a, b);
    const y = fy(f) + 0.09 - 0.18 * u;
    const z = d0 + (d1 - d0) * u;
    const x = D.pairX - 0.06 + 0.12 * u;
    // (16:9, sweep 8: the two windows sat at the top of the frame over a band of black wall: `liftLand` centres them)
    const ly = fy(f) - D.eye + D.look.y + (portrait ? 0 : D.liftLand) + 0.05 - 0.17 * u;
    return { pos: V(x, y, z), tgt: V(x, ly, D.look.z), fov: fv, focus: Math.max(1, z + 1.4) };
  }
  // the door and the end card, held still to the last frame (a 10 cm push)
  const e = D.end[A];
  const z = e.d - 0.1 * lin(C.door, T.end);
  return { pos: V(e.x, e.y, z), tgt: V(e.x, e.y, 0), fov: e.fov, focus: Math.max(1, z) };
}
