import * as THREE from 'three';
import { HALL_U, HALL_GLSL } from '../../../heroes/wl-hall.ts';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { SHARED } from '../copy.ts';

/**
 * THE FILM'S NAME ON THE GALLERY WALL (sweep 8; the intro's S2): raised gilt letters fixed to the madder wall above
 * the museum's card, as an exhibition names itself, lit by one lamp. It was a white card on a bare wall.
 *
 * Laid out from copy.ts with kit/fit.ts on a canvas (any script fits): R = the letters, G = a blur of them (the relief
 * the shader lights), B = a blur thrown down and to the east (their shadow on the wall, on its own quad behind).
 */
const VERT = /* glsl */ `varying vec3 vW; varying vec2 vUv; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const GILT = /* glsl */ `
${HALL_GLSL}
uniform sampler2D uMask; uniform vec2 uTexel;
varying vec3 vW; varying vec2 vUv;
void main(){
  vec4 tx = texture2D(uMask, vUv);
  float m = tx.r;
  if (m < 0.01) discard;
  float hx = texture2D(uMask, vUv + vec2(uTexel.x, 0.0)).g - texture2D(uMask, vUv - vec2(uTexel.x, 0.0)).g;
  float hy = texture2D(uMask, vUv + vec2(0.0, uTexel.y)).g - texture2D(uMask, vUv - vec2(0.0, uTexel.y)).g;
  vec3 n = normalize(vec3(-hx * 5.0, -hy * 5.0, 1.0));
  vec3 V = normalize(cameraPosition - vW);
  // gold leaf burnished by hand: small cloudy variation, a little brushed grain
  float cloud = vnoise(vec3(vW.xy * 14.0, 2.0));
  float grain = vnoise(vec3(vW.x * 320.0, vW.y * 60.0, 5.0));
  vec3 gold = mix(vec3(0.95, 0.5, 0.1), vec3(1.0, 0.68, 0.16), cloud) * (0.92 + 0.12 * grain);
  vec3 c = gold * (hallSpec(vW, n, V, 0.34 + 0.12 * grain) * 1.25 + hallIrr(vW, n) * 0.8);
  gl_FragColor = vec4(wlSafe(hallFog(c, vW)), m);
}`;
const SHADOW = /* glsl */ `
uniform sampler2D uMask; varying vec3 vW; varying vec2 vUv;
void main(){ gl_FragColor = vec4(0.0, 0.0, 0.0, texture2D(uMask, vUv).b * 0.72); }`;

export class GiltTitle {
  readonly group = new THREE.Group();
  constructor(readonly w: number, readonly h: number, centre: THREE.Vector3, portrait: boolean) {
    const pxW = 2600;
    const pxH = Math.round((pxW * h) / w);
    const c0 = document.createElement('canvas');
    c0.width = pxW;
    c0.height = pxH;
    const c = c0.getContext('2d')!;
    c.fillStyle = '#fff';
    const fitted = fitText(c, SHARED.title.name, { x: 0, y: 0, w: pxW, h: pxH }, { id: 'life/title/wall', family: 'Fraunces', weight: 640, maxSize: pxH, minSize: 40, upper: true, align: 'center', maxLines: portrait ? 2 : 1, padding: 12 });
    drawFitted(c, fitted);
    const mask = c.getImageData(0, 0, pxW, pxH).data;
    const blurred = (px: number, dx = 0, dy = 0) => {
      const b = document.createElement('canvas');
      b.width = pxW;
      b.height = pxH;
      const k = b.getContext('2d')!;
      k.filter = `blur(${px}px)`;
      k.drawImage(c0, dx, dy);
      return k.getImageData(0, 0, pxW, pxH).data;
    };
    const relief = blurred(7);
    const fall = blurred(12, 7, 16);
    const data = new Uint8Array(pxW * pxH * 4);
    for (let i = 0; i < pxW * pxH; i++) {
      data[i * 4] = mask[i * 4 + 3];
      data[i * 4 + 1] = relief[i * 4 + 3];
      data[i * 4 + 2] = fall[i * 4 + 3];
      data[i * 4 + 3] = 255;
    }
    const tex = new THREE.DataTexture(data, pxW, pxH, THREE.RGBAFormat);
    tex.flipY = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = true;
    tex.anisotropy = 8;
    tex.needsUpdate = true;
    const geo = new THREE.PlaneGeometry(w, h);
    const gilt = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { ...HALL_U, uMask: { value: tex }, uTexel: { value: new THREE.Vector2(3 / pxW, 3 / pxH) } }, vertexShader: VERT, fragmentShader: GILT, transparent: true, depthWrite: false }));
    gilt.position.copy(centre).setZ(0.012);
    gilt.renderOrder = 3;
    const shadow = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { uMask: { value: tex } }, vertexShader: VERT, fragmentShader: SHADOW, transparent: true, depthWrite: false }));
    shadow.position.copy(centre).setZ(0.004);
    shadow.renderOrder = 2;
    for (const m of [gilt, shadow]) m.frustumCulled = false;
    this.group.add(shadow, gilt);
  }
}
