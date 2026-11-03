import * as THREE from 'three';
import { hash } from '../../../kit/anim.ts';

/**
 * THE AFTERNOON (No. 11 outro, builder E): a year later it is 2:14 PM, and you
 * are in bed with the curtains drawn. This adds to A's night bedroom
 * (heroes/mn-phone.ts, the window opening at x 2..16, y 5..22 on the wall
 * z = -30) a drawn sheer curtain glowing with grey daylight behind the window
 * opening (it hides the night city), and the soft cool light it lets into the
 * room. `day` 0..1 scales both (0 = A's night room as it was).
 *
 *   const day = new Afternoon();  ctx.group.add(day.group)
 *   day.update(k)                 per sub-frame
 */

// ---------------------------------------------------------------- tweakables
/** the curtain's glow (HDR) at day 1, and its colour (overcast, a little cool) */
const GLOW = 1.15;
const TINT = new THREE.Color('#C9D3DE');
/** the daylight through the curtain: a soft key from the window, a cool sky fill */
const KEY = 0.55;
const FILL = 0.1;
/** where the key comes from by default (the room's window, A's bedroom) */
const KEY_FROM = new THREE.Vector3(9, 16, -28);

function curtainCanvas() {
  const W = 512;
  const H = 512;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d')!;
  // brighter toward the top (the sky), the sill darker
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#FFFFFF');
  g.addColorStop(0.7, '#D8D8D8');
  g.addColorStop(1, '#9A9A9A');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  // the folds: soft vertical bands, uneven
  for (let x = 0; x < W; x++) {
    const u = x / W;
    const f = 0.5 + 0.5 * Math.sin(u * 38 + Math.sin(u * 7.3) * 2.2);
    const v = 0.72 + 0.28 * f + (hash(Math.floor(u * 90)) - 0.5) * 0.04;
    c.fillStyle = `rgba(0,0,0,${(1 - v).toFixed(3)})`;
    c.fillRect(x, 0, 1, H);
  }
  // the window's mullions show through as soft shadows
  c.fillStyle = 'rgba(0,0,0,0.28)';
  c.fillRect(W / 2 - 5, 0, 10, H);
  c.fillRect(0, H / 2 - 5, W, 10);
  return cv;
}

export class Afternoon {
  readonly group = new THREE.Group();
  private mat: THREE.MeshBasicMaterial;
  private curtain: THREE.Mesh;
  private key: THREE.DirectionalLight;
  private fill: THREE.HemisphereLight;

  constructor() {
    const tex = new THREE.CanvasTexture(curtainCanvas());
    tex.colorSpace = THREE.SRGBColorSpace;
    this.mat = new THREE.MeshBasicMaterial({ map: tex, color: TINT.clone(), toneMapped: false });
    const curtain = new THREE.Mesh(new THREE.PlaneGeometry(15, 18), this.mat);
    curtain.position.set(9, 13.5, -30.4);
    this.curtain = curtain;
    this.group.add(curtain);
    this.key = new THREE.DirectionalLight('#DCE6F2', 0);
    this.key.position.copy(KEY_FROM);
    this.key.target.position.set(0, 0, 2);
    this.group.add(this.key, this.key.target);
    this.fill = new THREE.HemisphereLight('#B8C6D8', '#120F16', 0);
    this.group.add(this.fill);
  }

  /** o.curtain false hides this curtain (one-window.ts draws the window by day behind the phone); o.from moves the
   *  daylight's key to where that window is (world), so the light comes from the window you see */
  update(day: number, o: { curtain?: boolean; from?: THREE.Vector3 } = {}) {
    this.group.visible = day > 0.001;
    this.curtain.visible = o.curtain ?? true;
    this.mat.color.copy(TINT).multiplyScalar(GLOW * day);
    this.key.intensity = KEY * day;
    if (o.from) this.key.position.copy(o.from);
    else this.key.position.copy(KEY_FROM);
    this.fill.intensity = FILL * day;
  }
}
