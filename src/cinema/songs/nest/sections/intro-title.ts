import * as THREE from 'three';
import { blockFont } from '../../../heroes/blocktype.ts';
import { wetStoneMaterial } from '../../../heroes/cn-nest.ts';

/**
 * INTRO's title (builder A): CORRECT NEST as standing letters of wet river
 * stone, rising out of the grass behind the row of nests on "correct", lit
 * from below by the nests' ember glow and rimmed by the moon. One mesh per
 * letter so each rises on its own stagger. In 9:16 the words stack.
 *
 *   const T = new StoneTitle(env, 'CORRECT NEST'); await T.ready; group.add(T.group)
 *   T.layout(portrait, capHeight)        // one line (16:9) or two (9:16); call each frame (cheap)
 *   T.update(t, { rise: 0..1, stagger?: s, glow: 0..1, centre: world point the glow comes from })
 *   T.width / T.height                   // the block's size (m) after layout
 */
/** the letters' stone colour (dark river stone; moonlight and the nests' glow do the rest) */
const TITLE_STONE = '#4a4640';

export class StoneTitle {
  readonly group = new THREE.Group();
  readonly ready: Promise<void>;
  width = 0;
  height = 0;
  private letters: { mesh: THREE.Mesh; line: number; x: number; adv: number }[] = [];
  private mat: THREE.MeshPhysicalMaterial;
  private lines: string[] = [];
  private portrait = false;
  private cap = 0.3;
  private lineW: number[] = [];
  constructor(env: THREE.Texture, text: string) {
    this.mat = wetStoneMaterial(env, { wet: 0.45 });
    this.mat.color.set(TITLE_STONE);
    this.lines = text.split(' ');
    const lines = this.lines;
    this.ready = (async () => {
      const font = await blockFont({ depth: 0.34, bevel: 0.035, curveSegments: 6, bevelSegments: 2 });
      lines.forEach((word, li) => {
        const { xs, width } = font.layout(word, 0.06);
        this.lineW[li] = width;
        [...word].forEach((ch, i) => {
          const g = font.glyph(ch).clone();
          g.computeVertexNormals();
          const mesh = new THREE.Mesh(g, this.mat);
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          this.letters.push({ mesh, line: li, x: xs[i], adv: font.adv(ch) });
          this.group.add(mesh);
        });
      });
    })();
  }
  /** lay the letters out: one line (landscape) or the two words stacked (portrait); cap height in metres */
  layout(portrait: boolean, cap: number) {
    this.portrait = portrait;
    this.cap = cap;
    const gap = 0.45; // word gap (cap units)
    const one = this.lineW.reduce((a, b) => a + b, 0) + gap * (this.lineW.length - 1);
    this.width = (portrait ? Math.max(...this.lineW) : one) * cap;
    this.height = (portrait ? this.lines.length * 1.18 - 0.18 : 1) * cap;
    let li0 = -1;
    let x0 = 0;
    for (const L of this.letters) {
      if (L.line !== li0) {
        li0 = L.line;
        if (portrait) x0 = -this.lineW[L.line] / 2;
        else x0 = -one / 2 + this.lineW.slice(0, L.line).reduce((a, b) => a + b, 0) + gap * L.line;
      }
      const y = portrait ? (this.lines.length - 1 - L.line) * 1.18 : 0;
      L.mesh.userData.home = new THREE.Vector3((x0 + L.x) * cap, y * cap, 0);
      L.mesh.scale.setScalar(cap);
    }
  }
  update(t: number, s: { rise: number; stagger?: number; glow: number; centre: THREE.Vector3Like }) {
    const n = this.letters.length;
    const st = s.stagger ?? 0.06;
    this.letters.forEach((L, i) => {
      const home = L.mesh.userData.home as THREE.Vector3 | undefined;
      if (!home) return;
      // each letter pushes up out of the grass, overshoots a touch and settles
      const k = Math.min(1, Math.max(0, (s.rise * (1 + st * n) - i * st) / 1));
      const e = k <= 0 ? 0 : 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2);
      const sink = (1 - e) * (this.cap * 1.25 + home.y);
      L.mesh.position.set(home.x, home.y - sink, 0);
      L.mesh.rotation.z = (1 - e) * 0.18 * (i % 2 ? 1 : -1);
      L.mesh.visible = k > 0;
    });
    const u = this.mat.userData.u;
    u.uGlow.value = s.glow;
    u.uCentre.value.set(s.centre.x, s.centre.y, s.centre.z);
    u.uFlick.value = 0.9 + 0.1 * Math.sin(t * 2.1);
    u.uT.value = t;
  }
}
