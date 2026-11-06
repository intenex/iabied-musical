import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { clamp01, hash, smooth } from '../../../kit/anim.ts';
import { canvas, texture, font, inkText, hatch } from '../../../heroes/hc-art.ts';
import { HC } from '../palette.ts';
import { INTERLUDE } from '../copy.ts';

/**
 * THE ATOMS (interlude, builder D): small engraved tokens, each a cream card
 * roundel with a ruled ring, a thin orbit and one letter (H, O, C, N, weighted
 * as a body is), that a paper person comes apart into and that drift, gently,
 * toward the blue light under the MACHINE door. They are warm (lamplight)
 * where they start and take on the door's blue as they near it. No gore: just
 * paper becoming letters.
 *
 *   const atoms = new AtomDrift(cin, n)
 *   group.add(atoms.mesh)
 *   atoms.update(t, camera, (i) => AtomPose)   // per sub-frame; returns per-atom pose
 *     AtomPose = { pos: Vector3, show: 0..1, blue: 0..1, spin?: radians, scale?: number }
 */

/** token diameter (m) */
export const ATOM_D = 0.02;
/** how much each token tumbles as it drifts (radians; small, so the letters stay readable) */
export const TUMBLE = 0.22;

export interface AtomPose {
  pos: THREE.Vector3;
  show: number;
  blue: number;
  spin?: number;
  scale?: number;
}

/** which letter atom i carries: mostly hydrogen, then oxygen, carbon, a little nitrogen */
export function atomKind(i: number): 0 | 1 | 2 | 3 {
  const h = hash(i * 12.7 + 3.3);
  return h < 0.46 ? 0 : h < 0.71 ? 1 : h < 0.92 ? 2 : 3;
}

function atlas() {
  const S = 512;
  const [cv, c] = canvas(S * 2, S * 2);
  const letters = [INTERLUDE.atoms.H, INTERLUDE.atoms.O, INTERLUDE.atoms.C, INTERLUDE.atoms.N];
  letters.forEach((L, k) => {
    const ox = (k % 2) * S;
    const oy = Math.floor(k / 2) * S;
    const cx = ox + S / 2;
    const cy = oy + S / 2;
    const R = S * 0.47;
    // the roundel: cream card with a heavy engraved rim
    c.fillStyle = HC.paper;
    c.beginPath();
    c.arc(cx, cy, R, 0, Math.PI * 2);
    c.fill();
    // engraved shading: hatching thickening toward the lower right, inside the rim
    c.beginPath();
    c.arc(cx, cy, R - 22, 0, Math.PI * 2);
    hatch(c, [cx - R, cy - R, cx + R, cy + R], -0.75, 9, (x, y) => {
      const d = ((x - cx) * 0.7 + (y - cy) * 0.7) / R;
      return Math.max(0, (d - 0.05) * 0.9);
    });
    c.strokeStyle = HC.ink;
    c.lineWidth = 16;
    c.beginPath();
    c.arc(cx, cy, R - 9, 0, Math.PI * 2);
    c.stroke();
    c.lineWidth = 3;
    c.beginPath();
    c.arc(cx, cy, R - 30, 0, Math.PI * 2);
    c.stroke();
    // two crossed orbits with their electrons, engraved fine
    for (const ang of [-0.55, 0.55]) {
      c.save();
      c.translate(cx, cy);
      c.rotate(ang + k * 0.15);
      c.lineWidth = 4;
      c.beginPath();
      c.ellipse(0, 0, R - 52, (R - 52) * 0.3, 0, 0, Math.PI * 2);
      c.stroke();
      c.fillStyle = HC.ink;
      c.beginPath();
      c.arc(R - 52, 0, 11, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
    // the letter, on a small cream ground so the orbits never cross it
    c.fillStyle = HC.paper;
    c.beginPath();
    c.arc(cx, cy, R * 0.36, 0, Math.PI * 2);
    c.fill();
    // (the letter's caps centred on the token, measured: it sat 9 px high)
    const af = font('serif', 700, Math.round(S * 0.42));
    c.font = af;
    const cap = c.measureText(L).actualBoundingBoxAscent;
    inkText(c, L, cx, cy + cap / 2, { font: af, align: 'center', color: HC.ink, seed: k + 5, uneven: 0.35 });
  });
  return texture(cv);
}

export class AtomDrift {
  readonly mesh: THREE.InstancedMesh;
  private blue: THREE.InstancedBufferAttribute;
  private cell: THREE.InstancedBufferAttribute;
  readonly n: number;

  constructor(cin: Cinema, n: number) {
    this.n = n;
    const g = new THREE.PlaneGeometry(ATOM_D, ATOM_D);
    this.cell = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2);
    this.blue = new THREE.InstancedBufferAttribute(new Float32Array(n), 1);
    for (let i = 0; i < n; i++) {
      const k = atomKind(i);
      this.cell.setXY(i, k % 2, 1 - Math.floor(k / 2));
    }
    g.setAttribute('aCell', this.cell);
    g.setAttribute('aBlue', this.blue);
    const mat = new THREE.MeshStandardMaterial({ map: atlas(), roughness: 0.7, alphaTest: 0.5, side: THREE.DoubleSide, emissive: new THREE.Color(HC.cherenkov) });
    mat.envMap = cin.envMap;
    mat.envMapIntensity = 0.1;
    mat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 aCell; attribute float aBlue; varying float vBlue;')
        .replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\nvMapUv = (uv + aCell) * 0.5;\n#endif\nvBlue = aBlue;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vBlue;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n// paper catching the lamp (warm) near her, the door\'s blue near the door\ntotalEmissiveRadiance = mix(vec3(1.0, 0.72, 0.45) * 0.1, vec3(0.24, 0.48, 1.0) * 0.8, vBlue) * diffuseColor.r;\ndiffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.55, 0.7, 1.15), vBlue);');
    };
    mat.customProgramCacheKey = () => 'hc-atoms';
    this.mesh = new THREE.InstancedMesh(g, mat, n);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
  }

  update(t: number, cam: THREE.Camera, pose: (i: number) => AtomPose | null) {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3();
    const zAxis = new THREE.Vector3(0, 0, 1);
    for (let i = 0; i < this.n; i++) {
      const p = pose(i);
      if (!p || p.show <= 0.001) {
        m.makeScale(0, 0, 0);
        this.mesh.setMatrixAt(i, m);
        continue;
      }
      // face the camera, with a slow tumble so they read as little coins in the air
      q.copy(cam.quaternion);
      const tumble = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.sin(t * 1.1 + i) * TUMBLE, Math.sin(t * 0.8 + i * 2.1) * TUMBLE * 1.2, (p.spin ?? 0) * 0.35));
      q.multiply(tumble);
      const k = (p.scale ?? 1) * smooth(clamp01(p.show)) * (1 + 0.2 * Math.sin(clamp01(p.show) * Math.PI));
      s.set(k, k, k);
      m.compose(p.pos, q, s);
      this.mesh.setMatrixAt(i, m);
      this.blue.setX(i, clamp01(p.blue));
      void zAxis;
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.blue.needsUpdate = true;
  }
}
