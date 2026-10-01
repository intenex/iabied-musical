import * as THREE from 'three';
import { Pawns, LOOK_DEFAULTS } from '../../../heroes/gh-pawns.ts';

/**
 * THE HERO PAWN of verse 3: one of builder C's glass pawns of light
 * (heroes/gh-pawns.ts, the film's AI agents), plus the two things verse 3
 * adds to it:
 *  - a real point light, so its Cherenkov glow pools on the paper city;
 *  - A MAP OF ITS OWN: a little glowing card that unfolds over its head (the
 *    general skill the book's digital-city navigator learns, Ch. 3: "a mental
 *    map of any city where it finds itself").
 * Tints: `hurt` (a wall hit: red), `gold` (rewarded).
 */

export interface PawnPose {
  x: number;
  z: number;
  y?: number;
  yaw: number;
  scale: number;
  /** forward lean from motion (-1..1; negative = backing up) */
  lean?: number;
  glow?: number;
  /** white-hot flash 0..1 */
  flash?: number;
  hurt?: number;
  gold?: number;
  /** its own map: 0 = none, 1 = unfolded */
  map?: number;
  mapGlow?: number;
  visible?: boolean;
  t: number;
}

export class PawnRig {
  readonly group = new THREE.Group();
  readonly pawns: Pawns;
  readonly light: THREE.PointLight;
  readonly mapCard: THREE.Mesh;
  readonly mapMat: THREE.ShaderMaterial;
  private base = LOOK_DEFAULTS();
  constructor(mapTexture?: THREE.Texture) {
    this.pawns = new Pawns({ count: 1, beams: false, pools: true, radial: 48 });
    this.group.add(this.pawns.group);
    this.light = new THREE.PointLight(0x4f86ff, 2, 2.2, 1.5);
    this.group.add(this.light);
    this.mapMat = new THREE.ShaderMaterial({
      uniforms: { uMap: { value: mapTexture ?? null }, uHas: { value: mapTexture ? 1 : 0 }, uA: { value: 0 }, uGlow: { value: 1 } },
      vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: /* glsl */ `uniform sampler2D uMap; uniform float uHas, uA, uGlow; varying vec2 vUv;
        void main(){
          vec2 q = abs(vUv - 0.5) * 2.0;
          float edge = smoothstep(1.0, 0.95, max(q.x, q.y));
          vec3 m = uHas > 0.5 ? texture2D(uMap, vUv).rgb : vec3(0.0);
          vec3 col = vec3(0.03, 0.08, 0.26) + m * vec3(0.55, 0.8, 1.0) * 2.4;
          float frame = smoothstep(0.92, 0.97, max(q.x, q.y)) * edge;
          col += vec3(0.45, 0.65, 1.0) * frame * 2.0;
          gl_FragColor = vec4(col * uGlow * uA * edge, 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    this.mapCard = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.72), this.mapMat);
    this.mapCard.visible = false;
    this.mapCard.renderOrder = 6;
    this.group.add(this.mapCard);
  }

  setMap(tex: THREE.Texture) {
    this.mapMat.uniforms.uMap.value = tex;
    this.mapMat.uniforms.uHas.value = 1;
  }

  pose(p: PawnPose, camera: THREE.Camera) {
    const L = this.pawns.look;
    const hurt = p.hurt ?? 0;
    const gold = p.gold ?? 0;
    const red = new THREE.Color(1.0, 0.22, 0.12);
    const au = new THREE.Color(1.0, 0.68, 0.2);
    L.core.copy(this.base.core).lerp(red.clone().multiplyScalar(1.4), hurt).lerp(au.clone().multiplyScalar(1.5), gold);
    L.rim.copy(this.base.rim).lerp(red, hurt * 0.8).lerp(au, gold * 0.8);
    L.body.copy(this.base.body).lerp(new THREE.Color(0.06, 0.004, 0.002), hurt).lerp(new THREE.Color(0.05, 0.03, 0.004), gold);
    L.brightness = (p.glow ?? 1) * (1 + 0.8 * (p.flash ?? 0));
    const vis = p.visible ?? true;
    this.pawns.pose(p.t, (_i, s) => {
      s.x = p.x;
      s.y = p.y ?? 0;
      s.z = p.z;
      s.yaw = p.yaw;
      s.scale = p.scale;
      s.lean = Math.max(0, p.lean ?? 0) * 0.6;
      s.tilt = (p.lean ?? 0) * 0.12;
      s.hot = Math.min(1, (p.flash ?? 0) * 0.8 + gold * 0.2);
      s.glow = (p.glow ?? 1) * (1 + (p.flash ?? 0));
      s.visible = vis;
    });
    this.light.visible = vis;
    this.light.position.set(p.x, (p.y ?? 0) + p.scale * 0.7, p.z);
    this.light.intensity = 2.2 * (p.glow ?? 1) * (1 + 1.5 * (p.flash ?? 0));
    this.light.distance = p.scale * 7;
    this.light.color.setRGB(0.31, 0.53, 1).lerp(new THREE.Color(1, 0.3, 0.2), hurt).lerp(new THREE.Color(1, 0.72, 0.3), gold);
    const m = p.map ?? 0;
    this.mapCard.visible = vis && m > 0.001;
    if (this.mapCard.visible) {
      const k = Math.min(1, m);
      this.mapMat.uniforms.uA.value = Math.min(1, m * 1.5);
      this.mapMat.uniforms.uGlow.value = 1 + (p.mapGlow ?? 0) * 1.6;
      const s = p.scale * (0.25 + 1.1 * k);
      this.mapCard.scale.set(s, s * Math.min(1, 0.1 + k), 1);
      this.mapCard.position.set(p.x, (p.y ?? 0) + p.scale * (1.15 + 0.45 * k) + Math.sin(p.t * 2.4) * p.scale * 0.03, p.z);
      // face the camera (yaw only) with a slight tilt back
      const cp = camera.position;
      this.mapCard.rotation.set(0, 0, 0);
      this.mapCard.lookAt(cp.x, this.mapCard.position.y + (cp.y - this.mapCard.position.y) * 0.4, cp.z);
    }
  }
}
