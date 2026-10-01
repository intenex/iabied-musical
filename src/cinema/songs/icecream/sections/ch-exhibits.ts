import * as THREE from 'three';
import { AISLE_W, DOOR_H, DOOR_W, DOOR_Y } from '../../../heroes/ic-aisle.ts';
import { ShelfTag, Stamp, tagReady } from '../../../heroes/ic-tag.ts';
import { SweetenerPacket, Chili, PillPack } from '../../../heroes/ic-props.ts';
import { PeacockFeather } from '../../../heroes/ic-peacock.ts';
import { drawNextAisleSticker } from '../../../heroes/ic-mink.ts';
import { IC } from '../palette.ts';
import { CHORUS, PROPS, V2, V3 } from '../copy.ts';
import { Plinth, PLINTH_Y, doorZ, plinthX } from './ch-set.ts';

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
export const exhibitTagPivot = (i: number) => new THREE.Vector3(AISLE_W / 2 + 0.15, DOOR_Y + DOOR_H - 0.01, doorZ(i) + 0.17);
/** the tag's string and scale (the tag hangs at about 1.2 m) */
export const EX_TAG = { string: 2.7, scale: 0.25 };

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
  /** each exhibit's centre (for camera targets and light) */
  readonly at: Record<ExhibitKey, THREE.Vector3>;
  readonly ready: Promise<void>;
  constructor(env: THREE.Texture) {
    const g = this.group;
    const z = (k: ExhibitKey) => doorZ(EXHIBIT_DOORS[k]) - 0.06;
    this.at = {
      sugar: new THREE.Vector3(plinthX, PLINTH_Y + 0.07, z('sugar')),
      chili: new THREE.Vector3(plinthX, PLINTH_Y + 0.05, z('chili')),
      peacock: new THREE.Vector3(plinthX, 1.25, z('peacock')),
      pill: new THREE.Vector3(plinthX, PLINTH_Y + 0.12, z('pill')),
    };
    // plinths (the peacock's vase stands on the cabinet floor instead)
    for (const k of ['sugar', 'chili', 'pill'] as ExhibitKey[]) {
      const p = new Plinth(env, { color: k === 'sugar' ? IC.cream : k === 'chili' ? IC.cream : IC.cream, holder: false });
      p.group.position.set(plinthX, 0, z(k));
      g.add(p.group);
    }
    // R6: three sweetener packets fanned in a little acrylic holder
    const pastel = [IC.pink, IC.mint, IC.butter];
    for (let i = 0; i < 3; i++) {
      const s = new SweetenerPacket({ env, text: PROPS.packet, color: pastel[i] });
      s.group.scale.setScalar(2.6);
      s.group.position.set(plinthX - 0.01 + i * 0.012, PLINTH_Y + 0.075 + i * 0.004, z('sugar') + (i - 1) * 0.07);
      s.group.rotation.set(0, -Math.PI / 2, (i - 1) * 0.22);
      this.sugar.push(s);
      g.add(s.group);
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
    vase.position.set(plinthX, DOOR_Y + 0.16, z('peacock'));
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
  pose(t: number, o: { heat?: number; noT?: number[]; frostTags?: number; visible?: boolean; tagSwing?: number[] }) {
    this.group.visible = o.visible ?? true;
    if (!this.group.visible) return;
    this.chili.pose({ t, heat: o.heat ?? 0 });
    const zf = doorZ(EXHIBIT_DOORS.peacock) - 0.06;
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.03 * Math.sin(t * 0.9), -Math.PI / 2, -0.05 + 0.02 * Math.sin(t * 0.7), 'YXZ'));
    this.feather.pose({ pos: { x: plinthX, y: DOOR_Y + 0.05, z: zf }, quat: q, curl: 0.15, t, flutter: 0.15 });
    EXHIBIT_ORDER.forEach((k, i) => {
      this.tags[k].pose({ pos: exhibitTagPivot(EXHIBIT_DOORS[k]), scale: EX_TAG.scale, yaw: -Math.PI / 2, swing: o.tagSwing?.[i] ?? 0.03 * Math.sin(t * 1.2 + i), fog: o.frostTags ?? 0 });
    });
    this.stamps.forEach((s, i) => s.pose(t, o.noT?.[i] ?? 1e9));
  }
}

void DOOR_W;
