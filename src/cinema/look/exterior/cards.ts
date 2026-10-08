import * as THREE from 'three';
import { text3d, whenSynced, type Text3D, type FontKey } from '../../kit/text3d.ts';
import { CURTAIN, OVERTURE } from './copy.ts';

/**
 * THE WORDS: the overture's title and the curtain call's bows, credits and
 * final card, as crisp 3D type (kit/text3d.ts, the house fonts) riding in front
 * of the lens. Layout is in FRAME UNITS: the frame is 10 tall, 10 × aspect wide,
 * (0, 0) its centre; cards.place() keeps the group at the focus distance so the
 * type is always sharp while the world behind it falls out of focus.
 * Every word comes from copy.ts.
 */

export const INK = 0x1b2338;
export const PAPER = 0xf4ecdc;
export const GOLD = 0xf2c46b;

interface Block {
  t: Text3D;
  /** height in frame units once laid out */
  h: number;
}

export class Cards {
  readonly group = new THREE.Group();
  readonly title = new THREE.Group();
  readonly musical = new THREE.Group();
  readonly bows: Record<string, THREE.Group> = {};
  readonly roll = new THREE.Group();
  rollH = 0;
  readonly act = new THREE.Group();
  private all: Text3D[] = [];

  private txt(s: string, o: { font: FontKey; size: number; color?: number; spacing?: number; align?: 'left' | 'center' | 'right'; maxWidth?: number; line?: number; ax?: 'left' | 'center' | 'right'; ay?: 'top' | 'middle' | 'bottom' }) {
    const t = text3d(s, { font: o.font, size: o.size, color: o.color ?? PAPER, letterSpacing: o.spacing ?? 0, align: o.align ?? 'center', maxWidth: o.maxWidth, lineHeight: o.line, anchorX: o.ax ?? 'center', anchorY: o.ay ?? 'middle' });
    const m = t.material as THREE.Material;
    m.depthTest = false;
    m.depthWrite = false;
    m.transparent = true;
    t.renderOrder = 50;
    this.all.push(t);
    return t;
  }

  async build() {
    const G = this.group;
    G.name = 'cards';
    G.add(this.title, this.musical, this.roll, this.act);
    // the overture's title
    const l1 = this.txt(OVERTURE.title[0], { font: 'display', size: 1.05, spacing: 0.04 });
    const l2 = this.txt(OVERTURE.title[1], { font: 'display', size: 1.05, spacing: 0.04 });
    l1.position.y = 0.62;
    l2.position.y = -0.55;
    this.title.add(l1, l2);
    const mus = this.txt(OVERTURE.musical, { font: 'serifBold', size: 0.62, spacing: 0.32, color: GOLD });
    this.musical.add(mus);
    // the bows: a lower third per held frame (names big, roles small)
    for (const [k, b] of Object.entries(CURTAIN.bows)) {
      const g = new THREE.Group();
      const name = this.txt(b.names.join('  ·  '), { font: 'display', size: 0.78, spacing: 0.06, color: PAPER });
      const role = this.txt(b.roles.join('  ·  '), { font: 'serifItalic', size: 0.34, color: PAPER });
      name.position.y = 0.32;
      role.position.y = -0.36;
      g.add(name, role);
      g.name = `bow-${k}`;
      this.bows[k] = g;
      G.add(g);
    }
    // the credits roll (top to bottom, laid out once glyphs are in)
    const blocks: Block[] = [];
    const add = (s: string, font: FontKey, size: number, o: { color?: number; spacing?: number; gap?: number; line?: number } = {}) => {
      const t = this.txt(s, { font, size, color: o.color ?? INK, spacing: o.spacing, maxWidth: 7.4, line: o.line ?? 1.25, ay: 'top' });
      blocks.push({ t, h: o.gap ?? 0 });
    };
    add(CURTAIN.creditsHead, 'display', 0.62, { spacing: 0.14, gap: 0.35 });
    add(CURTAIN.songs.map((s) => `${s.n}   ${s.title}`).join('\n'), 'serif', 0.36, { line: 1.45, gap: 1.2 });
    add(CURTAIN.basedOn[0], 'serifItalic', 0.34, { gap: 0.12 });
    add(CURTAIN.basedOn[1], 'serifBold', 0.52, { gap: 1.3 });
    add(CURTAIN.modelsHead, 'display', 0.46, { spacing: 0.14, gap: 0.3 });
    add(CURTAIN.models.join('\n'), 'sans', 0.2, { line: 1.5, gap: 0 });
    await Promise.all(blocks.map((b) => whenSynced(b.t)));
    let y = 0;
    for (const b of blocks) {
      const bb = b.t.textRenderInfo?.blockBounds ?? [0, 0, 0, 0];
      b.t.position.y = y;
      y -= bb[3] - bb[1] + b.h;
      this.roll.add(b.t);
    }
    this.rollH = -y;
    // the final card
    const head = this.txt(CURTAIN.act.head, { font: 'display', size: 0.9, spacing: 0.08, color: INK });
    head.position.y = 2.6;
    const lines = this.txt(CURTAIN.act.lines.join('\n'), { font: 'serif', size: 0.42, color: INK, line: 1.55 });
    lines.position.y = 0.1;
    const url = this.txt(CURTAIN.act.url, { font: 'monoMed', size: 0.36, color: 0x8a3b2a, spacing: 0.02 });
    url.position.y = -2.55;
    this.act.add(head, lines, url);
    await Promise.all(this.all.map((t) => whenSynced(t)));
  }

  /** hide everything (then show what this frame needs) */
  clear() {
    for (const c of this.group.children) c.visible = false;
  }

  /** fade a card group's type */
  static alpha(g: THREE.Object3D, a: number) {
    g.visible = a > 0.002;
    g.traverse((o) => {
      const t = o as Text3D;
      if (t.textRenderInfo !== undefined) t.fillOpacity = a;
    });
  }

  /** ride in front of the lens at distance d (frame units: 10 = the frame's height) */
  place(cam: THREE.PerspectiveCamera, d: number, fov: number) {
    // fov comes from the caller: the camera's own fov is only applied at render time (cinema.ts applyLens)
    cam.updateMatrixWorld();
    const k = (2 * d * Math.tan(THREE.MathUtils.degToRad(fov) / 2)) / 10;
    this.group.position.set(0, 0, -d).applyMatrix4(cam.matrixWorld);
    this.group.quaternion.setFromRotationMatrix(cam.matrixWorld);
    this.group.scale.setScalar(k);
  }
}
