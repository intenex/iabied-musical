import * as THREE from 'three';
import { text3d, type Text3D, type TextOpts } from '../../../kit/text3d.ts';
import { colonize, scatter, GrowthMesh, GrowthPoints, hashN } from '../../../heroes/growth.ts';
import { CHORUS } from '../copy.ts';

/**
 * "We didn't WRITE it, we grew it": a function nobody wrote. Three lines of
 * code hang in the dark, the body empty but for a blinking cursor. On "grew"
 * the glyphs crumble left to right and branches erupt from where they were.
 */

/**
 * per-glyph line (like kit GlyphRun, which never resolves: its probe.sync()
 * callback is dropped because text3d() already started the sync). Built from
 * the probe's 'synccomplete' event instead; glyph texts are tracked by text3d
 * so the runtime's flushText still waits for them. Nothing here is awaited.
 */
export class GlyphLine extends THREE.Group {
  readonly glyphs: (Text3D & { home: THREE.Vector3 })[] = [];
  /** the laid-out line box (troika's blockBounds, local: minX, minY, maxX, maxY) and one letter's advance, once synced */
  box: [number, number, number, number] | null = null;
  advance = 0;
  constructor(str: string, o: TextOpts = {}) {
    super();
    const probe = text3d(str, { ...o, anchorX: 'left', anchorY: 'baseline' });
    const onDone = () => {
      probe.removeEventListener('synccomplete' as never, onDone);
      const cp = probe.textRenderInfo?.caretPositions;
      if (!cp) return;
      const x0 = cp[0];
      this.box = probe.textRenderInfo?.blockBounds ?? null;
      this.advance = str.length > 1 ? cp[4] - cp[0] : 0;
      for (let i = 0; i < str.length; i++) {
        if (str[i] === ' ') continue;
        const g = text3d(str[i], { ...o, anchorX: 'left', anchorY: 'baseline' }) as Text3D & { home: THREE.Vector3 };
        g.home = new THREE.Vector3(cp[i * 4] - x0, 0, 0);
        g.position.copy(g.home);
        this.glyphs.push(g);
        this.add(g);
      }
      probe.visible = false;
    };
    probe.addEventListener('synccomplete' as never, onDone);
    probe.visible = false;
    this.add(probe);
  }
}

/** the three lines of code (copy.ts CHORUS.write.code); line 2 is the empty body where the cursor blinks */
export const CODE_LINES = CHORUS.write.code;

export interface CodeSet {
  group: THREE.Group;
  runs: GlyphLine[];
  /** the cursor: a block in the empty body (row 002), placed from the laid-out first line by placeCursor() */
  cursor: THREE.Mesh;
  /** the row height and the code's left edge (group units) */
  lh: number;
  x0: number;
  gutter: GlyphLine[];
  tree: GrowthMesh;
  pts: GrowthPoints;
  size: number;
}

export function buildCode(lens: Record<string, THREE.IUniform>): CodeSet {
  const group = new THREE.Group();
  const size = 0.62;
  const lh = size * 1.55;
  const runs: GlyphLine[] = [];
  const gutter: GlyphLine[] = [];
  CODE_LINES.forEach((ln, i) => {
    if (ln.trim().length) {
      const r = new GlyphLine(ln.trim(), { font: 'mono', size, color: new THREE.Color(0xece6d8) });
        r.position.set(-7.2 + (ln.length - ln.trimStart().length) * size * 0.62, lh - i * lh, 0);
      group.add(r);
      runs.push(r);
    }
    const g = new GlyphLine(String(i + 1).padStart(3, '0'), { font: 'mono', size: size * 0.7, color: new THREE.Color(0.25, 0.3, 0.4), });
    g.position.set(-9.0, lh - i * lh, 0);
    group.add(g);
    gutter.push(g);
  });
  const cursor = new THREE.Mesh(new THREE.PlaneGeometry(size * 0.55, size * 1.05), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 0.6, 1.4).multiplyScalar(3), transparent: true, toneMapped: false }));
  // (a first guess until the text has laid out; placeCursor() sets it from the real line box)
  cursor.position.set(-7.2 + size * 0.62 * 2.5, -lh * CURSOR_ROW_GUESS, 0.01);
  group.add(cursor);
  // branches erupt from the code: roots along the text, attractors in a slab around it
  const roots: [number, number, number][] = [];
  for (let k = 0; k < 9; k++) roots.push([-6.8 + k * 1.45, lh + size * 0.3 - (k % 3) * lh * 0.5, 0]);
  // a rising plume: narrow at the code, spreading into a ragged canopy above it
  const att = scatter(4600, new THREE.Box3(new THREE.Vector3(-11, -1.2, -2.6), new THREE.Vector3(11, 5.2, 2.0)), (x, y, z) => {
    const u = (y + 1.2) / 6.4;
    const half = 5.5 + 5.0 * Math.sqrt(u) + 1.2 * Math.sin(x * 0.7 + 1.3) * u;
    const lobes = 0.75 + 0.25 * Math.sin(x * 1.1 + 0.4) * Math.cos(y * 0.9);
    const top = 5.2 - 1.2 * (0.5 + 0.5 * Math.sin(x * 0.55 + 2.1)) - 3.0 * (x / 11) ** 2;
    return Math.abs(x + 1.5) < half * lobes && y < top && Math.abs(z) < 0.6 + 1.6 * u && !(y < 1.6 && y > -1.2 && Math.abs(z) < 0.35 && hashN(x * 5.1 + y * 3.3) < 0.6);
  }, 17);
  const tr = colonize({ attractors: att, roots, influence: 0.9, kill: 0.14, step: 0.06, rTip: 0.005, rMax: 0.05, jitter: 0.3, seed: 31, tropism: [0, 0.25, 0] });
  const tree = new GrowthMesh(tr, { rings: 60 });
  const pts = new GrowthPoints(tr, lens, 18);
  group.add(tree, pts);
  return { group, runs, cursor, lh, x0: -7.2, gutter, tree, pts, size };
}

/** (until the first line has laid out) the cursor's centre this many rows under the first line's baseline */
const CURSOR_ROW_GUESS = 0.4;

/**
 * THE CURSOR sits in the empty body (row 002, after its indent), so the joke shows: a function with nothing in it.
 * It is centred on the row's line box (troika's blockBounds of the first line, one row down), the block a code editor
 * draws, and one letter wide in the body's indent column. Until sweep 9 it sat on a guessed height that put it
 * half a line high, on the "n" of "function" (the critic's "fu▮ction"). Cheap: call it every frame.
 */
export function placeCursor(C: CodeSet) {
  const first = C.runs[0];
  if (!first?.box) return;
  const [, y0, , y1] = first.box;
  const indent = CODE_LINES[1].length - CODE_LINES[1].trimStart().length;
  const adv = first.advance || C.size * 0.62;
  C.cursor.position.set(C.x0 + adv * (indent + 0.5), first.position.y - C.lh + (y0 + y1) / 2, 0.01);
}
