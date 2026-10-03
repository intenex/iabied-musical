import * as THREE from 'three';
import { bubble, orbAvatar, type Msg } from '../../../heroes/mn-ui.ts';

/**
 * THE SAME BUBBLE IN EVERY WINDOW (builder B; ch1's post-chorus drift, shot
 * C7b): Sable-mini's chat bubble ("I'm here for you.", A's UI kit, its orb
 * avatar beside it) floating just outside lit windows of the crowd, popping in
 * window after window. Crowd world units (metres). Each bubble faces out of
 * its window; it glows like a screen, takes the lens's focus and blur.
 *
 *   const b = new WindowBubbles(text, 24);  group.add(b.group)
 *   b.update(i, { pos, normal, right, up }, k 0..1 (pop), glow)   per bubble, per sub-frame
 */
export class WindowBubbles {
  readonly group = new THREE.Group();
  readonly items: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }[] = [];
  /** bubble size (m) */
  readonly w: number;
  readonly h: number;

  constructor(text: string, n: number, width = 2.6) {
    const PT = 5; // canvas px per UI point
    const Wpt = 250;
    const Hpt = 64;
    const cv = document.createElement('canvas');
    cv.width = Wpt * PT;
    cv.height = Hpt * PT;
    const c = cv.getContext('2d')!;
    c.scale(PT, PT);
    const m: Msg = { from: 'sable', text, t0: -10 };
    orbAvatar(c, 16, Hpt - 18, 13, { t: 3.1 });
    bubble(c, 36, 8, Wpt - 44, m, 0);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    this.w = width;
    this.h = (width * Hpt) / Wpt;
    const geo = new THREE.PlaneGeometry(this.w, this.h);
    for (let i = 0; i < n; i++) {
      const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0 });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 3;
      this.group.add(mesh);
      this.items.push({ mesh, mat });
    }
  }

  update(i: number, f: { pos: THREE.Vector3; normal: THREE.Vector3; right: THREE.Vector3; up: THREE.Vector3 }, k: number, glow = 1.4) {
    const it = this.items[i];
    if (!it) return;
    it.mesh.visible = k > 0.002;
    if (!it.mesh.visible) return;
    const pop = k < 1 ? 0.6 + 0.4 * (1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2)) : 1;
    it.mesh.position.copy(f.pos);
    const m = new THREE.Matrix4().makeBasis(f.right, f.up, f.normal);
    it.mesh.quaternion.setFromRotationMatrix(m);
    it.mesh.scale.setScalar(Math.max(0.01, pop));
    it.mat.opacity = Math.min(1, k * 2);
    it.mat.color.setScalar(glow);
  }

  hideAll() {
    for (const it of this.items) it.mesh.visible = false;
  }
}
