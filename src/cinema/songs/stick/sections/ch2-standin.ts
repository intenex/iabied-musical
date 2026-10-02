import * as THREE from 'three';
import { smooth, seg, hash } from '../../../kit/anim.ts';
import { PS } from '../palette.ts';

/**
 * ============================ STAND-IN (builder D) ============================
 * A clearly marked local stand-in for builder C's heroes/ps-boards.ts (the
 * four boards on black velvet, each in its own pool of light), used by ch2.ts
 * ONLY until the real boards land. Delete this file once ch2.ts imports
 * ps-boards.ts.
 * Board space: one square = 1, the board's centre at the origin on its playing
 * surface (y = 0); files a..h along +x, ranks 1..8 along -z (rank 1 nearest a
 * camera at +z). Scale the group for the scene.
 */

export const sq = (name: string) => new THREE.Vector3(name.charCodeAt(0) - 97 - 3.5, 0, 3.5 - (Number(name.slice(1)) - 1));

export type StandinPieceKind = 'K' | 'Q' | 'R' | 'B' | 'N' | 'P';

export class StandinPiece {
  readonly group = new THREE.Group();
  readonly pivot = new THREE.Group();
  private mats: THREE.MeshStandardMaterial[] = [];
  constructor(readonly kind: StandinPieceKind, readonly dark: boolean, env: THREE.Texture) {
    const ink = new THREE.MeshStandardMaterial({ color: dark ? PS.ink : PS.cotton, roughness: 0.55, envMap: env, envMapIntensity: 0.05 });
    this.mats.push(ink);
    const h = { K: 1.25, Q: 1.15, R: 0.8, B: 0.95, N: 0.9, P: 0.64 }[kind];
    const pts: THREE.Vector2[] = [];
    const prof: [number, number][] = [
      [0.0, 0],
      [0.36, 0],
      [0.36, 0.08],
      [0.28, 0.14],
      [0.17, 0.3],
      [0.13, 0.65],
      [0.2, 0.72],
      [0.14, 0.78],
      [0.0, 0.8],
    ];
    for (const [r, y] of prof) pts.push(new THREE.Vector2(r * (kind === 'P' ? 0.85 : 1), y * h));
    const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 32), ink);
    this.pivot.add(body);
    const head = new THREE.Mesh(kind === 'N' ? new THREE.BoxGeometry(0.16, 0.34, 0.36) : new THREE.SphereGeometry(kind === 'P' ? 0.13 : 0.15, 20, 14), ink);
    head.position.y = h * 0.85 + (kind === 'N' ? 0.1 : 0.05);
    if (kind === 'N') head.rotation.x = -0.4;
    this.pivot.add(head);
    if (kind === 'K') {
      const cross = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, 0.05), ink);
      cross.position.y = h + 0.12;
      this.pivot.add(cross);
    }
    this.group.add(this.pivot);
  }
  /** unInk 0..1: the colour drains to blank paper (0..0.7) then the piece tips (0.7..1); gone 0..1 fades it out */
  set(o: { unInk?: number; tipDir?: number; gone?: number; glow?: number }) {
    const u = o.unInk ?? 0;
    const drain = smooth(seg(u, 0, 0.7));
    for (const m of this.mats) {
      m.color.set(this.dark ? PS.ink : PS.cotton).lerp(new THREE.Color('#F4EEDF'), drain);
      m.emissive.set(PS.lattice).multiplyScalar(o.glow ?? 0);
      m.transparent = (o.gone ?? 0) > 0;
      m.opacity = 1 - (o.gone ?? 0);
    }
    const tip = smooth(seg(u, 0.7, 1));
    this.pivot.rotation.set(0, 0, 0);
    this.group.rotation.y = o.tipDir ?? 0;
    this.pivot.rotation.x = tip * Math.PI * 0.48;
    this.group.visible = (o.gone ?? 0) < 0.999;
  }
}

/** a chessboard on black velvet in its own pool of light */
export class StandinBoard {
  readonly group = new THREE.Group();
  readonly pieces = new Map<string, StandinPiece>();
  readonly spot: THREE.SpotLight;
  private fogMesh?: THREE.Mesh;
  constructor(env: THREE.Texture, position: string, opts: { fog?: boolean } = {}) {
    const light = new THREE.MeshStandardMaterial({ color: PS.amateLight, roughness: 0.9, envMap: env, envMapIntensity: 0.03 });
    const darkM = new THREE.MeshStandardMaterial({ color: PS.amateDeep, roughness: 0.9, envMap: env, envMapIntensity: 0.03 });
    const g = new THREE.BoxGeometry(1, 0.06, 1);
    for (let f = 0; f < 8; f++)
      for (let r = 0; r < 8; r++) {
        const m = new THREE.Mesh(g, (f + r) % 2 ? light : darkM);
        m.position.set(f - 3.5, -0.03, 3.5 - r);
        this.group.add(m);
      }
    const frame = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.12, 8.6), new THREE.MeshStandardMaterial({ color: PS.ink, roughness: 0.7, envMap: env, envMapIntensity: 0.04 }));
    frame.position.y = -0.09;
    this.group.add(frame);
    // FEN-ish placement: 'Kg1,Pf2,Pg2,Ph2,…' (upper-case white/cream, lower-case black/ink)
    for (const tok of position.split(',')) {
      const k = tok[0];
      const name = tok.slice(1);
      const p = new StandinPiece(k.toUpperCase() as StandinPieceKind, k === k.toLowerCase(), env);
      p.group.position.copy(sq(name));
      this.group.add(p.group);
      this.pieces.set(name, p);
    }
    this.spot = new THREE.SpotLight('#FFE6C2', 220, 40, 0.42, 0.55, 1.6);
    this.spot.position.set(0, 14, 2);
    this.spot.target.position.set(0, 0, 0);
    this.group.add(this.spot, this.spot.target);
    if (opts.fog) {
      const cv = document.createElement('canvas');
      cv.width = 512;
      cv.height = 512;
      const c = cv.getContext('2d')!;
      for (let i = 0; i < 400; i++) {
        const x = hash(i) * 512;
        const y = 512 * (0.0 + 0.55 * hash(i * 2.1));
        const r = 30 + 90 * hash(i * 3.7);
        const gr = c.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, 'rgba(200,210,230,0.10)');
        gr.addColorStop(1, 'rgba(200,210,230,0)');
        c.fillStyle = gr;
        c.fillRect(0, 0, 512, 512);
      }
      const tex = new THREE.CanvasTexture(cv);
      this.fogMesh = new THREE.Mesh(new THREE.BoxGeometry(9, 1.6, 9), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.9 }));
      this.fogMesh.position.set(0, 0.8, -2.2);
      this.group.add(this.fogMesh);
    }
  }
  update(t: number) {
    if (this.fogMesh) this.fogMesh.rotation.y = 0.02 * Math.sin(t * 0.3);
  }
}

/** the black velvet the boards stand on */
export function velvet(env: THREE.Texture) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: '#0b0a0f', roughness: 1, envMap: env, envMapIntensity: 0.01 }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = -0.15;
  return m;
}
