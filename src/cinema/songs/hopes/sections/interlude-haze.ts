import * as THREE from 'three';
import { hash } from '../../../kit/anim.ts';

/**
 * HEAT HAZE (interlude, builder D): real refraction over the hot globe. A few
 * camera-facing sheets of clear "air" (three.js transmission, which samples the
 * already-rendered scene behind them) carry a rising, wobbling normal map, so
 * the door, the lamp and the smoke behind the globe shimmer the way air does
 * over a hot road. Invisible itself: no colour, no highlights, only the bend.
 *
 *   const haze = new HeatHaze()
 *   group.add(haze.group)
 *   haze.update(t, camera, { at, amount, width, height })   // per sub-frame
 *     at      world point at the base of the haze (the top of the globe)
 *     amount  0..1  how strongly it bends (0 hides it: no cost)
 */

function noiseNormalMap() {
  const S = 256;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const c = cv.getContext('2d')!;
  const img = c.createImageData(S, S);
  // a tileable height field of soft vertical-ish cells (rising air), turned into normals
  const h = new Float32Array(S * S);
  const waves: [number, number, number, number][] = [];
  for (let k = 0; k < 9; k++) waves.push([1 + Math.floor(hash(k * 3.1) * 4), 2 + Math.floor(hash(k * 5.7) * 6), hash(k * 7.3) * 6.28, 0.4 + hash(k * 1.9)]);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      let v = 0;
      for (const [fx, fy, ph, a] of waves) v += a * Math.sin(((x * fx) / S) * 6.283 + Math.sin(((y * fy) / S) * 6.283 + ph) * 1.3 + ph);
      h[y * S + x] = v;
    }
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const dx = h[y * S + ((x + 1) % S)] - h[y * S + ((x - 1 + S) % S)];
      const dy = h[((y + 1) % S) * S + x] - h[((y - 1 + S) % S) * S + x];
      const n = new THREE.Vector3(-dx * 0.35, -dy * 0.35, 1).normalize();
      const i = (y * S + x) * 4;
      img.data[i] = Math.round((n.x * 0.5 + 0.5) * 255);
      img.data[i + 1] = Math.round((n.y * 0.5 + 0.5) * 255);
      img.data[i + 2] = Math.round((n.z * 0.5 + 0.5) * 255);
      img.data[i + 3] = 255;
    }
  c.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

/** a soft-edged alpha so the sheets fade out at their borders (no visible seam) */
function edgeMask() {
  const S = 128;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const c = cv.getContext('2d')!;
  const img = c.createImageData(S, S);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const u = x / (S - 1);
      const v = y / (S - 1);
      const e = Math.min(u, 1 - u) * 2;
      const a = Math.min(1, e * 1.6) * Math.min(1, v * 3) * Math.min(1, (1 - v) * 1.4);
      const i = (y * S + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = Math.round(255 * a);
      img.data[i + 3] = 255;
    }
  c.putImageData(img, 0, 0);
  return new THREE.CanvasTexture(cv);
}

export class HeatHaze {
  readonly group = new THREE.Group();
  private sheets: { mesh: THREE.Mesh; mat: THREE.MeshPhysicalMaterial; tex: THREE.Texture; off: number }[] = [];

  constructor(n = 2) {
    const nm = noiseNormalMap();
    const mask = edgeMask();
    for (let i = 0; i < n; i++) {
      const tex = nm.clone();
      tex.needsUpdate = true;
      tex.repeat.set(1.3 + i * 0.4, 1.0 + i * 0.3);
      const mat = new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        transmission: 1,
        thickness: 0.03,
        ior: 1.25,
        roughness: 0,
        metalness: 0,
        specularIntensity: 0,
        envMapIntensity: 0,
        normalMap: tex,
        normalScale: new THREE.Vector2(0.3, 0.3),
        alphaMap: mask,
        transparent: true,
        depthWrite: false,
      });
      // the bend fades out with the edge mask too (transmission alone would stop sharply at the quad)
      mat.onBeforeCompile = (sh) => {
        sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n#ifdef USE_ALPHAMAP\nnormal = normalize(mix(nonPerturbedNormal, normal, texture2D(alphaMap, vAlphaMapUv).g));\n#endif');
      };
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
      mesh.renderOrder = 5;
      mesh.frustumCulled = false;
      this.group.add(mesh);
      this.sheets.push({ mesh, mat, tex, off: i * 0.37 });
    }
  }

  update(t: number, cam: THREE.Camera, o: { at: THREE.Vector3; amount: number; width?: number; height?: number }) {
    const on = o.amount > 0.01;
    this.group.visible = on;
    if (!on) return;
    const w = o.width ?? 0.5;
    const h = o.height ?? 0.6;
    const toCam = new THREE.Vector3().subVectors(cam.position, o.at);
    toCam.y = 0;
    toCam.normalize();
    this.sheets.forEach((s, i) => {
      // stacked a little toward the camera, each rising at its own speed
      s.mesh.position.copy(o.at).addScaledVector(toCam, 0.04 + i * 0.06).add(new THREE.Vector3(0, h * 0.5, 0));
      s.mesh.lookAt(s.mesh.position.clone().add(toCam));
      s.mesh.scale.set(w * (1 + i * 0.15), h, 1);
      s.tex.offset.set(Math.sin(t * 0.7 + s.off * 9) * 0.05, -t * (0.22 + 0.09 * i) + s.off);
      const k = 0.18 * o.amount * (1 - i * 0.25);
      s.mat.normalScale.set(k, k * 1.6);
    });
  }
}
