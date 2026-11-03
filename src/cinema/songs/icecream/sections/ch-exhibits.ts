import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { AISLE_W, DOOR_H, DOOR_W, DOOR_Y } from '../../../heroes/ic-aisle.ts';
import { ShelfTag, Stamp, tagReady } from '../../../heroes/ic-tag.ts';
import { SweetenerPacket, Chili, PillPack } from '../../../heroes/ic-props.ts';
import { PeacockFeather } from '../../../heroes/ic-peacock.ts';
import { drawNextAisleSticker } from '../../../heroes/ic-mink.ts';
import { IC } from '../palette.ts';
import { CHORUS, PROPS, V2, V3 } from '../copy.ts';
import { PLINTH_Y, doorZ, plinthX } from './ch-set.ts';
import { Vitrine, MUSEUM_PLINTH, type Occluder } from './ch-vitrine.ts';

/**
 * CH2's EXHIBITS (builder A): evolution's other "prizes" from verse 2, each in
 * its own lit freezer case down the right wall, each with its shelf tag (the
 * SAME tags verse 2 hands out: copy.ts V2.tags), and the NEXT AISLE: AI door
 * at the end (the hand-off into Mink's verse; its sticker is builder D's
 * drawNextAisleSticker with copy.ts V3.door, identical to v3's door).
 *
 * Props are builder C's (heroes/ic-props.ts, ic-peacock.ts) at display scale.
 *
 *   R6  fake sugar   sweetener packets fanned in a holder      V2.tags.sugar
 *   R7  hot peppers  one glossy chili on a plinth              V2.tags.chili
 *   R8  peacock      one eyespot train feather in a slim vase  V2.tags.peacock
 *   R9  the pill     a calendar pack on a little easel         V2.tags.pill
 *   R11 NEXT AISLE: AI (frosted, a faint Cherenkov glow inside: every blue thing is the AI's)
 */

export const EXHIBIT_DOORS = { sugar: 6, chili: 7, peacock: 8, pill: 9 } as const;
export const NEXT_DOOR = 11;
/** the NEXT AISLE sticker's size on the glass (m; builder D's 2:1 art) and its centre height on the door leaf */
export const NEXT_STICKER = { w: 0.5, h: 0.254, y: 1.08 };
export type ExhibitKey = keyof typeof EXHIBIT_DOORS;
export const EXHIBIT_ORDER: ExhibitKey[] = ['sugar', 'chili', 'peacock', 'pill'];
/** the cases' inside colours */
export const EXHIBIT_TINT: Record<ExhibitKey, string> = { sugar: '#F2A9C9', chili: '#F4D77E', peacock: '#2E7F72', pill: '#C9B2F2' };
/** where each tag hangs (the cabinet's top, just inside the glass, toward the camera end of the door) */
export const exhibitTagPivot = (i: number, P = false) => new THREE.Vector3(AISLE_W / 2 + 0.15, DOOR_Y + DOOR_H - 0.01 + (P ? EX_TAG_P.lift : 0), doorZ(i) + (P ? EX_TAG_P.z : EX_TAG.z));
/** the tag's string, scale, and how far toward the camera end of the case it hangs (z, m): beside its exhibit
 *  like a museum label, a little above it (its centre at about 1.2 m) */
export const EX_TAG = { string: 3.0, scale: 0.25, z: 0.17 };
/** portrait: the tag hangs above its exhibit instead (the narrow frame stacks them): its pivot this much higher
 *  (the string runs up through the case's ceiling) and this far toward the camera end */
export const EX_TAG_P = { lift: 0.09, z: 0.11 };
/** the plinths' top surface (the props were placed on the old chrome top: PLINTH_Y + 0.014; a function: ch-set.ts imports this module) */
export const exTop = () => PLINTH_Y + 0.014;
/** each case's paint under its spot (the teal case dimmer: the green feather needs a darker ground) */
export const CASE_SPOT: Record<ExhibitKey, number> = { sugar: 1, chili: 1, peacock: 0.6, pill: 1 };
/** the peacock's low walnut base (its top above the case floor, m): the vase stands on it */
export const PEACOCK_BASE = 0.1;
/** R6's acrylic packet stand on the plinth: size (depth x, height y, length z, m); each packet sits this deep in its slot */
export const PACKET_STAND = { d: 0.07, h: 0.034, l: 0.25, sink: 0.014 };
/** R6's packets: front-to-back slot offsets (x, m), spacing along the stand (z, m), fan angles (rad) */
export const PACKET_FAN = { x: [-0.02, 0, 0.02], z: 0.062, tilt: 0.17 };

/** a vinyl sticker on a door's glass (canvas print on a plane) */
export class Sticker {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.MeshStandardMaterial;
  constructor(draw: (c: CanvasRenderingContext2D, w: number, h: number) => void, w: number, h: number, env: THREE.Texture, px = 1024) {
    const cv = document.createElement('canvas');
    cv.width = px;
    cv.height = Math.round((px * h) / w);
    draw(cv.getContext('2d')!, cv.width, cv.height);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    this.mat = new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.35, envMap: env, envMapIntensity: 0.4, emissive: new THREE.Color(1, 1, 1), emissiveMap: tex, emissiveIntensity: 0.12 });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), this.mat);
    this.mesh.renderOrder = 4;
  }
}

/** a soft radial glow texture (no hard edge shows through frosted glass) */
export function softGlow() {
  const cv = document.createElement('canvas');
  cv.width = 128;
  cv.height = 256;
  const c = cv.getContext('2d')!;
  const gr = c.createRadialGradient(64, 120, 4, 64, 120, 118);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.45, 'rgba(255,255,255,0.55)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = gr;
  c.fillRect(0, 0, 128, 256);
  return new THREE.CanvasTexture(cv);
}

export class Exhibits {
  readonly group = new THREE.Group();
  readonly tags: Record<ExhibitKey, ShelfTag>;
  /** NO! stamps on the sugar, chili and peacock tags ("no, no, no") */
  readonly stamps: Stamp[] = [];
  readonly sugar: SweetenerPacket[] = [];
  readonly chili: Chili;
  readonly feather: PeacockFeather;
  readonly pill: PillPack;
  readonly next: Sticker;
  readonly nextGlow: THREE.Mesh;
  /** each case's museum vitrine (ch-vitrine.ts): its spot keys the exhibit in the case shots */
  readonly vitrines: Record<ExhibitKey, Vitrine>;
  /** each exhibit's centre (for camera targets and light) */
  readonly at: Record<ExhibitKey, THREE.Vector3>;
  readonly ready: Promise<void>;
  constructor(env: THREE.Texture) {
    const g = this.group;
    const z = (k: ExhibitKey) => doorZ(EXHIBIT_DOORS[k]) - 0.06;
    this.at = {
      sugar: new THREE.Vector3(plinthX, exTop() + PACKET_STAND.h + 0.05, z('sugar')),
      chili: new THREE.Vector3(plinthX, PLINTH_Y + 0.05, z('chili')),
      peacock: new THREE.Vector3(plinthX, 1.25 + PEACOCK_BASE, z('peacock')),
      pill: new THREE.Vector3(plinthX, PLINTH_Y + 0.12, z('pill')),
    };
    // R6: three sweetener packets standing fanned in the slots of a clear acrylic stand on the plinth
    const pastel = [IC.pink, IC.mint, IC.butter];
    const PS = 2.6;
    const ph = 0.05 * PS;
    const standTop = exTop() + PACKET_STAND.h;
    for (let i = 0; i < 3; i++) {
      const s = new SweetenerPacket({ env, text: PROPS.packet, color: pastel[i] });
      s.group.scale.setScalar(PS);
      const a = (i - 1) * PACKET_FAN.tilt;
      // the packet's bottom edge sits PACKET_STAND.sink deep in its slot; it fans about that point
      const foot = new THREE.Vector3(plinthX + PACKET_FAN.x[i], standTop - PACKET_STAND.sink, z('sugar') + (i - 1) * PACKET_FAN.z);
      s.group.position.set(foot.x, foot.y + (ph / 2) * Math.cos(a), foot.z - (ph / 2) * Math.sin(a));
      s.group.rotation.set(0, -Math.PI / 2, a);
      this.sugar.push(s);
      g.add(s.group);
    }
    {
      const acrylic = new THREE.MeshPhysicalMaterial({ color: '#F2FAFF', roughness: 0.05, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03, transparent: true, opacity: 0.32, envMap: env, envMapIntensity: 1.2, depthWrite: false });
      const stand = new THREE.Mesh(new RoundedBoxGeometry(PACKET_STAND.d, PACKET_STAND.h, PACKET_STAND.l, 3, 0.004), acrylic);
      stand.position.set(plinthX, exTop() + PACKET_STAND.h / 2, z('sugar'));
      stand.renderOrder = 3;
      g.add(stand);
    }
    // R7: the chili, glossy, lying across the plinth top (stem toward the camera end)
    this.chili = new Chili({ env });
    this.chili.group.scale.setScalar(2.4);
    this.chili.group.position.set(plinthX - 0.02, PLINTH_Y + 0.035, z('chili') + 0.14);
    this.chili.group.rotation.set(0, Math.PI / 2 + 0.3, 0.15);
    g.add(this.chili.group);
    // R8: one eyespot feather standing in a slim glass vase on the cabinet floor
    this.feather = new PeacockFeather({ env, length: 1.25, seed: 0.41 });
    g.add(this.feather.group);
    const vase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.045, 0.32, 48, 1, true),
      new THREE.MeshPhysicalMaterial({ color: '#E8F6F2', roughness: 0.05, transparent: true, opacity: 0.35, clearcoat: 1, envMap: env, envMapIntensity: 0.9, side: THREE.DoubleSide }),
    );
    vase.position.set(plinthX, DOOR_Y + PEACOCK_BASE + 0.16, z('peacock'));
    g.add(vase);
    // R9: the pill pack on a little chrome easel
    this.pill = new PillPack({ env, days: PROPS.pill.days, title: PROPS.pill.title });
    this.pill.group.scale.setScalar(2.6);
    this.pill.group.position.set(plinthX - 0.02, PLINTH_Y + 0.13, z('pill'));
    this.pill.group.rotation.set(-0.18, -Math.PI / 2, 0, 'YXZ');
    g.add(this.pill.group);
    const easel = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.22, 0.01), new THREE.MeshPhysicalMaterial({ color: '#EEF1F6', metalness: 1, roughness: 0.1, envMap: env, envMapIntensity: 1.1 }));
    easel.position.set(plinthX + 0.04, PLINTH_Y + 0.11, z('pill'));
    easel.rotation.z = 0.2;
    g.add(easel);
    // the cases' insides: a museum vitrine each (cove, spot, rime, walnut plinth and brass plaque: ch-vitrine.ts)
    const yf = DOOR_Y;
    const H = MUSEUM_PLINTH.half;
    const col = (k: ExhibitKey, top: number, r = H): Occluder => ({ a: new THREE.Vector3(plinthX, yf, z(k)), b: new THREE.Vector3(plinthX, top - r * 0.75, z(k)), r });
    const chiliDir = new THREE.Vector3(Math.cos(Math.PI / 2 + 0.3), 0, -Math.sin(Math.PI / 2 + 0.3));
    const chiliA = this.chili.group.position.clone();
    const occ: Record<ExhibitKey, Occluder[]> = {
      sugar: [col('sugar', exTop()), { a: new THREE.Vector3(plinthX, this.at.sugar.y, z('sugar') - 0.13), b: new THREE.Vector3(plinthX, this.at.sugar.y, z('sugar') + 0.13), r: 0.05 }],
      chili: [col('chili', exTop()), { a: chiliA, b: chiliA.clone().addScaledVector(chiliDir, 0.26), r: 0.028 }],
      peacock: [
        { a: new THREE.Vector3(plinthX, yf, z('peacock')), b: new THREE.Vector3(plinthX, yf + PEACOCK_BASE - 0.06, z('peacock')), r: 0.1 },
        { a: new THREE.Vector3(plinthX, yf + PEACOCK_BASE, z('peacock')), b: new THREE.Vector3(plinthX, yf + PEACOCK_BASE + 0.3, z('peacock')), r: 0.045 },
        { a: new THREE.Vector3(plinthX, yf + PEACOCK_BASE + 0.45, z('peacock')), b: new THREE.Vector3(plinthX, yf + PEACOCK_BASE + 1.15, z('peacock')), r: 0.022 },
        { a: new THREE.Vector3(plinthX, yf + PEACOCK_BASE + 1.2, z('peacock')), b: new THREE.Vector3(plinthX, yf + PEACOCK_BASE + 1.26, z('peacock')), r: 0.045 },
      ],
      pill: [col('pill', exTop()), { a: new THREE.Vector3(plinthX - 0.02, this.at.pill.y, z('pill') - 0.09), b: new THREE.Vector3(plinthX - 0.02, this.at.pill.y, z('pill') + 0.09), r: 0.08 }],
    };
    this.vitrines = {} as Record<ExhibitKey, Vitrine>;
    EXHIBIT_ORDER.forEach((k, i) => {
      const peacock = k === 'peacock';
      const v = new Vitrine({
        env,
        z: doorZ(EXHIBIT_DOORS[k]),
        tint: EXHIBIT_TINT[k],
        exhibit: this.at[k],
        plinth: { x: plinthX, z: z(k), top: peacock ? DOOR_Y + PEACOCK_BASE : exTop(), half: peacock ? 0.1 : H },
        occluders: occ[k],
        plaque: CHORUS.plaques[k],
        spotK: CASE_SPOT[k],
        seed: 3 + i * 7,
      });
      this.vitrines[k] = v;
      g.add(v.group);
    });
    // the tags (the same ones verse 2 handed out)
    const papers: Record<ExhibitKey, 'pink' | 'mint' | 'butter' | 'lilac' | 'cream'> = { sugar: 'pink', chili: 'butter', peacock: 'mint', pill: 'lilac' };
    this.tags = {} as Record<ExhibitKey, ShelfTag>;
    for (const k of EXHIBIT_ORDER) {
      const t = new ShelfTag({ front: V2.tags[k], paper: papers[k], hang: 'string', stringLen: EX_TAG.string, env });
      this.tags[k] = t;
      g.add(t.group);
    }
    ;(['sugar', 'chili', 'peacock'] as ExhibitKey[]).forEach((k, i) => {
      const s = new Stamp({ text: CHORUS.tag.no, ink: IC.red, size: 0.42, rot: [-0.2, 0.15, -0.1][i], seed: 11 + i, env });
      this.tags[k].attach(s.group, 0.62, 0.62);
      this.stamps.push(s);
    });
    // R11: the NEXT AISLE: AI sticker: builder D's, the same one v3's door carries (stuck on the leaf by update23)
    this.next = new Sticker((c, w, h) => drawNextAisleSticker(c, w, h, V3.door.top, V3.door.big), NEXT_STICKER.w, NEXT_STICKER.h, env);
    // a soft blue glow card at the back of that cabinet (the AI's light; seen through the frosted glass)
    this.nextGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 1.6), new THREE.MeshBasicMaterial({ color: new THREE.Color(IC.cherenkov).multiplyScalar(1.6), map: softGlow(), transparent: true, opacity: 0.85, depthWrite: false }));
    this.nextGlow.position.set(AISLE_W / 2 + 0.66, DOOR_Y + DOOR_H / 2, doorZ(NEXT_DOOR));
    this.nextGlow.rotation.y = -Math.PI / 2;
    g.add(this.nextGlow);
    this.ready = Promise.all([tagReady(), ...this.sugar.map((s) => s.ready), this.chili.ready, this.pill.ready]).then(() => undefined);
  }
  /** pose for time t: heat on the chili, the feather's shimmer, tags swaying, NO! stamps at noT[] */
  pose(t: number, o: { heat?: number; noT?: number[]; frostTags?: number; visible?: boolean; tagSwing?: number[]; portrait?: boolean }) {
    this.group.visible = o.visible ?? true;
    if (!this.group.visible) return;
    this.chili.pose({ t, heat: o.heat ?? 0 });
    const zf = doorZ(EXHIBIT_DOORS.peacock) - 0.06;
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.03 * Math.sin(t * 0.9), -Math.PI / 2, -0.05 + 0.02 * Math.sin(t * 0.7), 'YXZ'));
    this.feather.pose({ pos: { x: plinthX, y: DOOR_Y + PEACOCK_BASE + 0.05, z: zf }, quat: q, curl: 0.15, t, flutter: 0.15 });
    this.group.updateMatrixWorld();
    for (const k of EXHIBIT_ORDER) this.vitrines[k].update(this.group.matrixWorld);
    EXHIBIT_ORDER.forEach((k, i) => {
      this.tags[k].pose({ pos: exhibitTagPivot(EXHIBIT_DOORS[k], o.portrait), scale: EX_TAG.scale, yaw: -Math.PI / 2, swing: o.tagSwing?.[i] ?? 0.03 * Math.sin(t * 1.2 + i), fog: o.frostTags ?? 0 });
    });
    this.stamps.forEach((s, i) => s.pose(t, o.noT?.[i] ?? 1e9));
  }
}

void DOOR_W;
