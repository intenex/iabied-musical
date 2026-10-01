import * as THREE from 'three';
import { IC } from '../palette.ts';
import { hash } from '../../../kit/anim.ts';

/**
 * The music box's set (intro and outro, builder B): black velvet, a draped
 * mint satin cloth with real folds radiating from under the box, and the
 * light rig of a premium product shot:
 *   key   a soft warm spot from the upper front-left (its shadow is softened by
 *         jittering the lamp across the sub-frames, an area light's penumbra);
 *   side  a soft spot from the front-right, for the key's side of the box;
 *   rim   a pink strip from behind-right; kick: a mint strip from behind-left;
 *   top   a faint cream top fill.
 * The spot "finds" the box: each light has its own 0..1 level per shot (SetLook).
 */

export interface SetLook {
  key: number;
  side: number;
  rim: number;
  top?: number;
  /** 0..1 the velvet's faint sheen behind */
  velvet?: number;
  /** override the key's position / aim (world) */
  keyPos?: THREE.Vector3;
  keyAim?: THREE.Vector3;
  sidePos?: THREE.Vector3;
  sideAim?: THREE.Vector3;
  /** 0..1 a cooler, dimmer grade of the same rig (the outro winding down) */
  dusk?: number;
}

/** light powers at level 1 (candela-ish; the Cinema runs exposure 1) */
export const SET_POWER = { key: 50, side: 30, rim: 36, kick: 14, top: 0.35 };

export class BoxSet {
  readonly group = new THREE.Group();
  readonly key: THREE.SpotLight;
  readonly side: THREE.SpotLight;
  readonly rim: THREE.SpotLight;
  readonly kick: THREE.SpotLight;
  readonly top: THREE.PointLight;
  readonly cloth: THREE.Mesh;
  readonly velvet: THREE.Mesh;
  private velvetMat: THREE.MeshPhysicalMaterial;
  readonly keyBase = new THREE.Vector3(-3.4, 6.6, 4.4);
  readonly sideBase = new THREE.Vector3(4.6, 3.0, 3.6);

  constructor(renderer: THREE.WebGLRenderer) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    // ---- the satin: a big cloth, flat under the box, folds radiating out
    const N = 320;
    const S = 18;
    const geo = new THREE.PlaneGeometry(S, S, N, N);
    geo.rotateX(-Math.PI / 2);
    const P = geo.getAttribute('position') as THREE.BufferAttribute;
    const hx = 1.25;
    const hz = 0.9;
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i);
      const z = P.getZ(i);
      const dx = Math.max(0, Math.abs(x) - hx);
      const dz = Math.max(0, Math.abs(z) - hz);
      const d = Math.hypot(dx, dz);
      const th = Math.atan2(z, x);
      const r = Math.hypot(x, z);
      const fold = Math.pow(0.5 + 0.5 * Math.sin(th * 9 + 1.6 * Math.sin(r * 0.55) + 0.7 * Math.sin(th * 3)), 2.2);
      const fold2 = Math.pow(0.5 + 0.5 * Math.sin(th * 17 + 2.1 + r * 0.3), 3);
      const grow = Math.min(1, d / 2.4);
      const amp = grow * grow * (3 - 2 * grow);
      const lump = (hash(Math.floor(x * 0.7) * 13 + Math.floor(z * 0.7) * 7) - 0.5) * 0.04;
      const y = amp * (0.16 * fold + 0.05 * fold2 + lump) + amp * 0.06 * Math.sin(x * 0.9 + z * 0.4);
      P.setY(i, y);
    }
    geo.computeVertexNormals();
    const clothMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(IC.mint).lerp(new THREE.Color(IC.mintDeep), 0.25),
      roughness: 0.3,
      sheen: 1,
      sheenColor: new THREE.Color('#E6FFF5'),
      sheenRoughness: 0.22,
      anisotropy: 0.7,
      anisotropyRotation: 0.6,
    });
    clothMat.userData.envK = 0.08;
    this.cloth = new THREE.Mesh(geo, clothMat);
    this.cloth.receiveShadow = true;
    this.group.add(this.cloth);
    // ---- black velvet: a curved backdrop far behind, a faint plum sheen at grazing angles
    this.velvetMat = new THREE.MeshPhysicalMaterial({ color: 0x050306, roughness: 0.95, sheen: 1, sheenColor: new THREE.Color('#2a1022'), sheenRoughness: 0.6, side: THREE.BackSide });
    this.velvetMat.userData.envK = 0.15;
    const cyc = new THREE.CylinderGeometry(14, 14, 18, 96, 1, true, Math.PI * 0.55, Math.PI * 0.9);
    this.velvet = new THREE.Mesh(cyc, this.velvetMat);
    this.velvet.position.set(0, 6, 2);
    this.group.add(this.velvet);
    // ---- lights
    const spot = (col: number, angle: number, pen: number, shadow: boolean) => {
      const l = new THREE.SpotLight(col, 0, 30, angle, pen, 1.6);
      if (shadow) {
        l.castShadow = true;
        l.shadow.mapSize.set(2048, 2048);
        l.shadow.bias = -0.0004;
        l.shadow.normalBias = 0.012;
        l.shadow.camera.near = 1.5;
        l.shadow.camera.far = 20;
      }
      this.group.add(l, l.target);
      return l;
    };
    this.key = spot(0xfff0e2, 0.3, 0.9, true);
    this.side = spot(0xfff4ec, 0.28, 0.9, true);
    this.rim = spot(0xffc2dc, 0.5, 0.7, false);
    this.rim.position.set(4.5, 3.4, -4.5);
    this.kick = spot(0xbfffe8, 0.45, 0.8, false);
    this.kick.position.set(-5, 2.2, -2.5);
    this.top = new THREE.PointLight(0xffeef4, 0, 20, 2);
    this.top.position.set(0.5, 6, 2);
    this.group.add(this.top);
  }

  update(t: number, sub: { k: number; n: number }, L: SetLook) {
    void t;
    const dusk = L.dusk ?? 0;
    // soft key: the lamp moves across a small disc over the sub-frames (an area light's soft shadow)
    const r = Math.sqrt((sub.k + 0.5) / Math.max(1, sub.n)) * 0.5;
    const th = sub.k * 2.39996;
    const kb = L.keyPos ?? this.keyBase;
    this.key.position.set(kb.x + Math.cos(th) * r, kb.y, kb.z + Math.sin(th) * r);
    this.key.target.position.copy(L.keyAim ?? new THREE.Vector3(0.1, 0.8, 0.1));
    this.key.intensity = SET_POWER.key * L.key * (1 - 0.45 * dusk);
    this.key.color.setRGB(1, 0.94 - 0.08 * dusk, 0.88 + 0.12 * dusk);
    const sb = L.sidePos ?? this.sideBase;
    this.side.position.set(sb.x + Math.cos(th) * r * 0.6, sb.y + Math.sin(th) * r * 0.6, sb.z);
    this.side.target.position.copy(L.sideAim ?? new THREE.Vector3(0.9, 0.6, 0));
    this.side.intensity = SET_POWER.side * L.side * (1 - 0.4 * dusk);
    this.rim.target.position.set(0, 1.0, 0);
    this.rim.intensity = SET_POWER.rim * L.rim * (1 - 0.3 * dusk);
    this.kick.target.position.set(0, 0.9, 0);
    this.kick.intensity = SET_POWER.kick * L.rim * (1 - 0.3 * dusk);
    this.top.intensity = SET_POWER.top * (L.top ?? L.key);
    this.velvetMat.sheen = L.velvet ?? 0.6;
  }
}
