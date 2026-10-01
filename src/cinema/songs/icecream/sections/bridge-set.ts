import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { Aisle, AISLE_W, DOOR_W, DOOR_H, DOOR_Y, CAB_D, CEIL_Y, type DoorState } from '../../../heroes/ic-aisle.ts';
import { NIGHT, label, fitText, env } from './bridge-kit.ts';

/**
 * THE NIGHT SET (builder E): the bridge's rung pairs on builder A's freezer
 * aisle (heroes/ic-aisle.ts) in night mode.
 *
 * The LEFT wall is the display wall: the camera stands in the aisle looking
 * toward -x, so walking down the aisle (-z) reads as moving screen-right.
 * Rung pair k is doors L(PAIRS[k]) and L(PAIRS[k] + 1): the left door (nearer
 * the camera end, screen-left) holds the human world's twin, the right door
 * Mink's twist.
 *
 * WALL FRAME: wallPt(u, v, w) → world. u = metres along the wall (screen-right,
 * = -z), v = height (world y), w = metres out from the glass into the aisle.
 * Door content lives in `content(k, 'L' | 'R')`: a group whose local frame is
 * door-local (x screen-right, y = world y, z out of the glass, z = 0 on the
 * glass plane), parented under A's cabinet anchor.
 *
 *   const S = new NightSet(cin, { plates, rungs })
 *   S.content(k, side)     → THREE.Group (door-local)
 *   S.pairU(k)             → u of the pair's centre (the mullion between its doors)
 *   S.doorU(k, side)       → u of a door's centre
 *   S.update(t, { tubeU, flicker, doors, reflect, plates, light })
 */

/** the first door index of each rung pair (left door; the right door is +1) */
export const PAIRS = [2, 5, 8, 11];
/** the far end of the walk: the spinner rack stands in the aisle here (u) */
export const RACK_U = 14.2;
const Z0 = 0.3;
/** the door plates' centre above the glass top; the rung signs' bottom edge and distance from the wall */
export const PLATE_V = 0.17;

export function wallPt(u: number, v: number, w: number, out = new THREE.Vector3()) {
  return out.set(-AISLE_W / 2 + w, v, -u);
}
export function doorIndexU(i: number) {
  return Z0 + i * DOOR_W + DOOR_W / 2;
}

export interface PlateText {
  left: [string, string];
  right: [string, string];
}

/** a lit plate's printed face */
function plateTexture(main: string, sub: string, ai: boolean) {
  return label(640, 200, (c, w, h) => {
    c.fillStyle = '#0B0D12';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = ai ? 'rgba(120,165,255,0.9)' : 'rgba(255,190,220,0.9)';
    c.lineWidth = 6;
    c.strokeRect(10, 10, w - 20, h - 20);
    c.textAlign = 'center';
    c.fillStyle = '#F6F4F8';
    const px = fitText(c, main, (p) => `900 ${p}px "Big Shoulders Display"`, 112, w - 70);
    c.font = `900 ${px}px "Big Shoulders Display"`;
    c.fillText(main, w / 2, h * 0.6);
    if (sub) {
      fitText(c, sub, (p) => `500 ${p}px "Martian Mono"`, 26, w - 80);
      c.fillStyle = ai ? '#9CC2FF' : '#FFC7DE';
      c.fillText(sub, w / 2, h * 0.84);
    }
  });
}

export class NightSet {
  readonly aisle: Aisle;
  readonly group = new THREE.Group();
  private contents = new Map<string, THREE.Group>();
  private plates: { mat: THREE.MeshStandardMaterial; k: number }[] = [];

  constructor(cin: { envMap: THREE.Texture; pxW: number; pxH: number }, o: { plates: PlateText; sign: { num: string; main: string; sub: string } }) {
    this.aisle = new Aisle({ env: cin.envMap, size: { w: cin.pxW, h: cin.pxH }, doors: 26, sign: o.sign, fogEmitters: 12 });
    this.group.add(this.aisle.group);
    const plateG = new RoundedBoxGeometry(DOOR_W - 0.08, 0.25, 0.03, 2, 0.008);
    PAIRS.forEach((i0, k) => {
      for (const [side, di] of [['L', i0], ['R', i0 + 1]] as const) {
        // door-local content group under A's anchor (anchor: 0.45 CAB_D behind the glass, mid-height)
        const g = new THREE.Group();
        g.position.set(0, -(DOOR_Y + DOOR_H * 0.5), CAB_D * 0.45);
        this.aisle.anchor('L', di).add(g);
        this.contents.set(`${k}${side}`, g);
        // the lit plate over the door
        const ai = side === 'R';
        const txt = ai ? o.plates.right : o.plates.left;
        const tex = plateTexture(txt[0], txt[1], ai);
        const mat = new THREE.MeshStandardMaterial({ color: '#111318', map: tex, emissiveMap: tex, emissive: new THREE.Color(0, 0, 0), roughness: 0.4, envMap: env(), envMapIntensity: 0.05 });
        const box = new THREE.Mesh(plateG, [mat, mat, mat, mat, mat, mat].map((m, f) => (f === 4 ? m : new THREE.MeshStandardMaterial({ color: '#15171D', roughness: 0.5, envMap: env(), envMapIntensity: 0.05 }))));
        const u = doorIndexU(di);
        box.position.copy(wallPt(u, DOOR_Y + DOOR_H + PLATE_V, 0.075));
        box.rotation.y = Math.PI / 2;
        this.group.add(box);
        this.plates.push({ mat, k });
      }
    });
  }

  content(k: number, side: 'L' | 'R') {
    return this.contents.get(`${k}${side}`)!;
  }
  /** u of the pair's centre (the post between its two doors) */
  pairU(k: number) {
    return Z0 + (PAIRS[k] + 1) * DOOR_W;
  }
  doorU(k: number, side: 'L' | 'R') {
    return doorIndexU(PAIRS[k] + (side === 'L' ? 0 : 1));
  }

  /** the fixture index nearest a point u along the aisle (A's tubes: 1.2 m long, 0.35 m gaps, from u = 0.6) */
  tubeAt(u: number) {
    return Math.max(0, Math.round((u - 0.6 - 0.6) / 1.55));
  }

  update(
    t: number,
    s: {
      tubeU: number;
      flicker: number;
      doors: DoorState[];
      reflect: boolean;
      /** per pair k: plate glow 0..1 (left, right) */
      plates: (k: number) => [number, number];
      light?: number;
    },
  ) {
    this.aisle.update({ t, mode: 1, nightTube: this.tubeAt(s.tubeU), flicker: s.flicker, reflect: s.reflect, doors: s.doors, light: s.light ?? 1, header: 0 });
    this.plates.forEach((p, j) => {
      const [l, r] = s.plates(p.k);
      p.mat.emissive.setScalar(1.5 * (j % 2 === 0 ? l : r));
    });
  }
}

export { AISLE_W, DOOR_W, DOOR_H, DOOR_Y, CAB_D, CEIL_Y };
