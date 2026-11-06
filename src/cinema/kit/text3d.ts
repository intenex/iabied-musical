import * as THREE from 'three';
// @ts-expect-error troika ships JS only
import { Text } from 'troika-three-text';
import { hasCJK, solidScript, text3dFace, text3dTracking, text3dWords } from './i18n.ts';

/**
 * 3D type: crisp SDF text living in the scene (lit by the lens: it motion-
 * blurs and defocuses like everything else). Fonts are static instances of
 * the site's variable fonts (tools/fonts/instance.py).
 *
 * troika lays text out asynchronously. Everything created or changed goes
 * into a pending set; the song runtime awaits flushText() before rendering a
 * frame, so offline frames never show stale glyphs. Change text content only
 * in a section's prepare(), never inside update() (which runs per sub-frame).
 */

export const FONT = {
  display: '/fonts/static/BigShoulders-900.ttf',
  display700: '/fonts/static/BigShoulders-700.ttf',
  serif: '/fonts/static/Fraunces-300.ttf',
  serifBold: '/fonts/static/Fraunces-700.ttf',
  serifItalic: '/fonts/static/Fraunces-300i.ttf',
  mono: '/fonts/static/MartianMono-300.ttf',
  monoMed: '/fonts/static/MartianMono-500.ttf',
  sans: '/fonts/static/InterTight-500.ttf',
  sansBlack: '/fonts/static/InterTight-800.ttf',
} as const;
export type FontKey = keyof typeof FONT;

const pending = new Set<Promise<void>>();
/** wait for every pending text layout (gives up after 8 s so a stuck glyph can't hang a render) */
export const flushText = async () => {
  const deadline = performance.now() + 8000;
  while (pending.size && performance.now() < deadline) {
    await Promise.race([Promise.all([...pending]), new Promise((r) => setTimeout(r, Math.max(1, deadline - performance.now())))]);
  }
  if (pending.size) {
    console.warn(`flushText: ${pending.size} text layout(s) still pending after 8 s; rendering anyway`);
    pending.clear();
  }
};

/**
 * Resolves once the text's current layout is done. (troika's sync(cb) drops cb
 * when a sync is already under way, so never pass callbacks to sync() on a
 * text3d() object: wait on this instead.)
 */
export function whenSynced(t: any): Promise<void> {
  if (!t._needsSync && !t._isSyncing && t.textRenderInfo) return Promise.resolve();
  return new Promise<void>((res) => {
    const on = () => {
      if (t._needsSync || t._isSyncing) {
        // a newer layout is still coming; if the text changed while this one ran, nothing has started it yet
        if (t._needsSync && !t._isSyncing) t.sync();
        return;
      }
      t.removeEventListener('synccomplete', on);
      res();
    };
    t.addEventListener('synccomplete', on);
    if (t._needsSync && !t._isSyncing) t.sync();
  });
}

function track(t: any) {
  if (t._needsSync && !t._isSyncing) t.sync();
  const p = whenSynced(t);
  pending.add(p);
  p.then(() => pending.delete(p));
  return p;
}

export interface TextOpts {
  font?: FontKey;
  size?: number;
  color?: THREE.ColorRepresentation | THREE.Color;
  /** multiply colour for HDR glow (> 1 blooms) */
  intensity?: number;
  anchorX?: 'left' | 'center' | 'right' | number;
  anchorY?: 'top' | 'middle' | 'bottom' | 'baseline' | number;
  letterSpacing?: number;
  maxWidth?: number;
  align?: 'left' | 'center' | 'right' | 'justify';
  lineHeight?: number;
  outlineWidth?: number | string;
  outlineColor?: THREE.ColorRepresentation;
  strokeWidth?: number | string;
  strokeColor?: THREE.ColorRepresentation;
  fillOpacity?: number;
  /** lit material instead of unlit */
  lit?: boolean;
  /** (internal) a GlyphRun's own text: already translated whole, and its letters keep the whole run's face */
  run?: { face?: string };
}

export type Text3D = THREE.Mesh & {
  text: string;
  fontSize: number;
  color: any;
  fillOpacity: number;
  outlineWidth: number | string;
  outlineOpacity: number;
  strokeWidth: number | string;
  strokeOpacity: number;
  letterSpacing: number;
  textRenderInfo: { caretPositions: Float32Array; blockBounds: [number, number, number, number]; visibleBounds?: [number, number, number, number] } | null;
  /** don't pass a callback (troika may drop it); use whenSynced(t) */
  sync(cb?: () => void): void;
  dispose(): void;
};

export function text3d(str: string, o: TextOpts = {}): Text3D {
  const t = new Text() as Text3D & Record<string, any>;
  // the film's language (kit/i18n.ts); in English the string, the face and the tracking are exactly what was asked for
  const words = o.run ? str : text3dWords(str, !!o.maxWidth);
  t.text = words;
  t.font = o.run?.face ?? (o.run ? null : text3dFace(o.font ?? 'display', words)) ?? FONT[o.font ?? 'display'];
  t.fontSize = o.size ?? 1;
  const c = new THREE.Color(o.color ?? 0xece6d8);
  if (o.intensity) c.multiplyScalar(o.intensity);
  t.color = c;
  t.anchorX = o.anchorX ?? 'center';
  t.anchorY = o.anchorY ?? 'middle';
  t.letterSpacing = text3dTracking(o.letterSpacing ?? 0, words);
  if (o.maxWidth) t.maxWidth = o.maxWidth;
  if (o.maxWidth && solidScript() && hasCJK(words)) t.overflowWrap = 'break-word';
  t.textAlign = o.align ?? 'left';
  t.lineHeight = o.lineHeight ?? 'normal';
  if (o.outlineWidth !== undefined) {
    t.outlineWidth = o.outlineWidth;
    t.outlineColor = new THREE.Color(o.outlineColor ?? 0x000000);
  }
  if (o.strokeWidth !== undefined) {
    t.strokeWidth = o.strokeWidth;
    t.strokeColor = new THREE.Color(o.strokeColor ?? 0xece6d8);
  }
  if (o.fillOpacity !== undefined) t.fillOpacity = o.fillOpacity;
  t.sdfGlyphSize = 128;
  if (o.lit) t.material = new THREE.MeshStandardMaterial({ roughness: 0.4, metalness: 0 });
  t.userData.i18n = { key: o.font ?? 'display', ls: o.letterSpacing ?? 0, wraps: !!o.maxWidth };
  track(t);
  return t;
}

/** change a text's content (call from prepare()) */
export function setText(t: Text3D, str: string) {
  const o = t.userData.i18n as { key: string; ls: number; wraps: boolean } | undefined;
  const words = o ? text3dWords(str, o.wraps) : str;
  if (t.text === words) return;
  t.text = words;
  if (o && solidScript()) {
    (t as Text3D & { font: string }).font = text3dFace(o.key, words) ?? FONT[o.key as FontKey];
    t.letterSpacing = text3dTracking(o.ls, words);
  }
  track(t);
}

/**
 * FIT (3D): shrink a laid-out text so its inked glyphs fit a w × h box (in the
 * text's own units, x along the line, y up the lines), centred where the text
 * stands. Never grows it. Call once, after whenSynced(t), for any 3D text
 * printed on a bounded shape (a tile, plate, card, label); the canvas twin is
 * kit/fit.ts. Returns the scale applied.
 *
 *   waits.push(whenSynced(t).then(() => fit3d(t, 0.6, 0.2)));
 */
export function fit3d(t: Text3D, w: number, h: number) {
  const info = t.textRenderInfo;
  const b = info?.visibleBounds ?? info?.blockBounds;
  if (!b) return 1;
  const k = Math.min(1, w / Math.max(1e-6, b[2] - b[0]), h / Math.max(1e-6, b[3] - b[1]));
  t.scale.multiplyScalar(k);
  // the anchor centres the line box (with its leading and descenders); centre the ink instead
  t.position.add(new THREE.Vector3((-(b[0] + b[2]) / 2) * k, (-(b[1] + b[3]) / 2) * k, 0).applyQuaternion(t.quaternion));
  return k;
}

/**
 * A run of per-glyph meshes laid out like one string, for kinetic type
 * (every letter can fly, spin, scale and fade on its own). glyphs[i].home is
 * the letter's resting position in the run's local space.
 */
export class GlyphRun extends THREE.Group {
  readonly glyphs: (Text3D & { home: THREE.Vector3; char: string })[] = [];
  readonly ready: Promise<void>;
  width = 0;
  readonly str: string;
  constructor(english: string, readonly o: TextOpts = {}) {
    super();
    // translated once, whole; the letters then keep the run's face (kit/i18n.ts). In English: the string as given
    const str = text3dWords(english, false);
    this.str = str;
    const run = { face: text3dFace(o.font ?? 'display', str) ?? undefined };
    const probe = text3d(str, { ...o, run, anchorX: 'left', anchorY: 'baseline' });
    this.ready = new Promise<void>((res) => {
      whenSynced(probe).then(() => {
        const info = probe.textRenderInfo!;
        const cp = info.caretPositions;
        const x0 = cp[0];
        const x1 = cp[(str.length - 1) * 4 + 1];
        this.width = x1 - x0;
        const ax = o.anchorX === 'left' ? 0 : o.anchorX === 'right' ? this.width : this.width / 2;
        const size = o.size ?? 1;
        const ay = o.anchorY === 'top' ? size * 0.75 : o.anchorY === 'bottom' || o.anchorY === 'baseline' ? 0 : size * 0.36;
        const waits: Promise<void>[] = [];
        for (let i = 0; i < str.length; i++) {
          const ch = str[i];
          if (ch === ' ') continue;
          const g = text3d(ch, { ...o, run, anchorX: 'left', anchorY: 'baseline' }) as Text3D & { home: THREE.Vector3; char: string };
          g.home = new THREE.Vector3(cp[i * 4] - x0 - ax, -ay, 0);
          g.char = ch;
          g.position.copy(g.home);
          this.glyphs.push(g);
          this.add(g);
          waits.push(whenSynced(g));
        }
        probe.dispose();
        Promise.all(waits).then(() => res());
      });
    });
    pending.add(this.ready);
    this.ready.then(() => pending.delete(this.ready));
  }
}
