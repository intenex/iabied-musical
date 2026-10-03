import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Clock } from '../../motion/video.ts';
import { fitText, drawFitted } from '../kit/fit.ts';
import { loadCanvasFonts, CF } from './ic-studio.ts';
import { SH } from '../songs/sixteen/palette.ts';
import { SHARED, LOG as LOG_WORDS } from '../songs/sixteen/copy.ts';
import { interpreted, nightAnchors } from '../songs/sixteen/night.ts';

/**
 * THE ANNUNCIATOR PANEL (part of THE LOG, heroes/sh-log.ts; builder B): a steel
 * cabinet on the control-room wall holding a grid of backlit legend tiles
 * behind frosted acrylic (engraved black legends, incandescent lamps behind,
 * all green) and one seven-segment readout, INTERPRETED, fed by night.ts's
 * interpreted(). Built by `ShLog.create` as `log.panel`, or alone with
 * `ShPanel.create(cin, clock, o)`.
 *
 * Local frame: metres, origin at the centre of the tile face, facing +z, the
 * cabinet's back at z = -PANEL.depth. Hang it at HALL.slots' panel wall.
 *
 *   panel.set(key, t, state)       a keyframe: from t the tile is 'on' | 'off' | 'blink' | 'flicker' (on, with a
 *                                  warm-up stutter) | a number 0–1. Keys: SHARED.panel's ('loaded', 'alarms',
 *                                  'honeypots', 'monitor', 'status', 'riemann', 'capability', 'release') and
 *                                  'readout' (the INTERPRETED module)
 *   panel.relabel(key, t, text)    from t the tile reads `text` (fitted into the tile; the lamp dips as it changes)
 *   panel.compile()                after all calls (ShLog.compile calls it)
 *   panel.prepare(t)               once per frame (the readout's digits)
 *   panel.update(t)                once per sub-frame (lamp levels)
 *   panel.anchor(key)              world point of a tile's centre ('readout', 'title', 'center' too)
 *   panel.level(key, t)            a tile's lamp level 0–1 (for spill light, halos)
 *
 * The canonical program (every section sees the same panel unless it says
 * otherwise; pass { defaults: false } to start dark): SABLE LOADED flickers on
 * at the intro's "Sable."; ALARMS 0, HONEYPOTS UNTOUCHED, MONITOR: ALL QUIET,
 * STATUS NOMINAL and the readout come on in a ripple at "Begin."; RIEMANN: IN
 * PROGRESS blinks from "Begin."; CAPABILITY: AS EXPECTED comes on at ch1's
 * "Just a little smart" ("smart"); PREPARE FOR RELEASE at the outro's
 * "Prepare for release." ("release").
 */

export type TileState = 'on' | 'off' | 'blink' | 'flicker' | number;
export type TileKey = keyof typeof SHARED.panel | 'readout' | string;

export const PANEL = {
  /** tile size and gaps (m) */
  tileW: 0.25,
  tileH: 0.125,
  gapX: 0.028,
  gapY: 0.028,
  cols: 3,
  rows: 3,
  /** cabinet margin around the grid and above it (the title plate) */
  margin: 0.06,
  titleH: 0.07,
  depth: 0.12,
  /** HDR gain of a lit tile */
  glow: 3.2,
};

/** the default grid, row by row (the readout takes the last cell) */
const LAYOUT: TileKey[] = ['loaded', 'alarms', 'honeypots', 'monitor', 'status', 'riemann', 'capability', 'release', 'readout'];

const lin = (hex: string) => new THREE.Color(hex);
const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');

function wordT(clock: Clock, section: string, line: string, word: string, fb: number, nth = 0) {
  const l = clock.lines.find((x) => x.section === section && norm(x.text) === norm(line));
  return l?.words.filter((w) => norm(w.text) === norm(word))[nth]?.t0 ?? fb;
}

interface Key {
  t: number;
  s: TileState;
}

const SLOT_W = 512;
const SLOT_H = 256;

export class ShPanel {
  readonly group = new THREE.Group();
  private keys = new Map<string, Key[]>();
  private labels = new Map<string, { t: number; text: string }[]>();
  private tiles = new Map<string, { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial; face: THREE.Texture; glow: THREE.Texture; pos: THREE.Vector3 }>();
  private slotOf = new Map<string, number>();
  private faceCanvas = document.createElement('canvas');
  private glowCanvas = document.createElement('canvas');
  private faceTex!: THREE.CanvasTexture;
  private glowTex!: THREE.CanvasTexture;
  private atlasCols = 4;
  private atlasRows = 1;
  private readoutCanvas = document.createElement('canvas');
  private readoutTex: THREE.CanvasTexture;
  private readoutMat: THREE.MeshStandardMaterial;
  private readoutText = '';
  private compiled = false;
  private titleMesh!: THREE.Mesh;

  static async create(cin: { envMap: THREE.Texture; renderer: THREE.WebGLRenderer }, clock: Clock, o: { env?: THREE.Texture; defaults?: boolean } = {}) {
    await loadCanvasFonts();
    return new ShPanel(cin, clock, o);
  }

  private constructor(
    cin: { envMap: THREE.Texture; renderer: THREE.WebGLRenderer },
    private clock: Clock,
    o: { env?: THREE.Texture; defaults?: boolean },
  ) {
    const env = o.env ?? cin.envMap;
    const P = PANEL;
    const gridW = P.cols * P.tileW + (P.cols - 1) * P.gapX;
    const gridH = P.rows * P.tileH + (P.rows - 1) * P.gapY;
    const W = gridW + 2 * P.margin;
    const H = gridH + 2 * P.margin + P.titleH;
    // the cabinet: grey hammertone steel, a black bezel round the tiles
    const steel = new THREE.MeshStandardMaterial({ color: lin('#3B4045'), roughness: 0.62, metalness: 0.55, envMap: env, envMapIntensity: 0.6 });
    const bezel = new THREE.MeshStandardMaterial({ color: lin('#0E1011'), roughness: 0.5, metalness: 0.2, envMap: env, envMapIntensity: 0.5 });
    const cab = new THREE.Mesh(new RoundedBoxGeometry(W, H, P.depth, 3, 0.012), steel);
    cab.position.set(0, P.titleH / 2, -P.depth / 2 - 0.004);
    this.group.add(cab);
    for (let r = 0; r < P.rows; r++)
      for (let c = 0; c < P.cols; c++) {
        const x = -gridW / 2 + P.tileW / 2 + c * (P.tileW + P.gapX);
        const y = gridH / 2 - P.tileH / 2 - r * (P.tileH + P.gapY);
        const b = new THREE.Mesh(new RoundedBoxGeometry(P.tileW + 0.016, P.tileH + 0.016, 0.012, 2, 0.004), bezel);
        b.position.set(x, y, -0.002);
        this.group.add(b);
        const key = LAYOUT[r * P.cols + c];
        const pos = new THREE.Vector3(x, y, 0.0045);
        if (key === 'readout') {
          this.tiles.set(key, { mesh: null as unknown as THREE.Mesh, mat: null as unknown as THREE.MeshStandardMaterial, face: null as unknown as THREE.Texture, glow: null as unknown as THREE.Texture, pos });
          continue;
        }
        const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.32, metalness: 0, envMap: env, envMapIntensity: 0.35, emissive: 0xffffff, emissiveIntensity: 0 });
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(P.tileW, P.tileH), mat);
        mesh.position.copy(pos);
        this.group.add(mesh);
        this.tiles.set(key, { mesh, mat, face: null as unknown as THREE.Texture, glow: null as unknown as THREE.Texture, pos });
      }
    // the readout: a smoked window over seven-segment digits
    this.readoutCanvas.width = SLOT_W;
    this.readoutCanvas.height = SLOT_H;
    this.readoutTex = new THREE.CanvasTexture(this.readoutCanvas);
    this.readoutTex.colorSpace = THREE.SRGBColorSpace;
    this.readoutTex.anisotropy = 8;
    this.readoutMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: this.readoutTex, emissiveMap: this.readoutTex, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.12, metalness: 0, envMap: env, envMapIntensity: 0.9 });
    const ro = this.tiles.get('readout')!;
    const rm = new THREE.Mesh(new THREE.PlaneGeometry(P.tileW, P.tileH), this.readoutMat);
    rm.position.copy(ro.pos);
    this.group.add(rm);
    ro.mesh = rm;
    ro.mat = this.readoutMat;
    // the title plate: engraved black phenolic, white letters
    const tc = document.createElement('canvas');
    tc.width = 1024;
    tc.height = 128;
    const c = tc.getContext('2d')!;
    c.fillStyle = '#121313';
    c.fillRect(0, 0, 1024, 128);
    c.fillStyle = '#D9DCD6';
    drawFitted(c, fitText(c, LOG_WORDS.panelTitle, { x: 24, y: 10, w: 976, h: 108 }, { id: 'sixteen/log/panel-title', family: CF.display7, weight: 700, maxSize: 80, minSize: 20, upper: true, align: 'center', valign: 'middle', tracking: 0.12, maxLines: 1 }));
    const tt = new THREE.CanvasTexture(tc);
    tt.colorSpace = THREE.SRGBColorSpace;
    tt.anisotropy = 8;
    this.titleMesh = new THREE.Mesh(new THREE.PlaneGeometry(gridW * 0.62, P.titleH * 0.62), new THREE.MeshStandardMaterial({ map: tt, roughness: 0.4, metalness: 0, envMap: env, envMapIntensity: 0.5 }));
    this.titleMesh.position.set(0, gridH / 2 + P.margin * 0.4 + P.titleH / 2, 0.002);
    this.group.add(this.titleMesh);
    // labels default to SHARED.panel
    for (const k of LAYOUT) if (k !== 'readout') this.labels.set(k, [{ t: -Infinity, text: (SHARED.panel as Record<string, string>)[k] ?? k }]);
    if (o.defaults !== false) this.canonical();
  }

  /** the program every section shares unless it says otherwise */
  private canonical() {
    const ck = this.clock;
    const begin = nightAnchors(ck)[0][0];
    const sable = wordT(ck, 'intro', 'New AI model, Sable.', 'Sable', 14.18);
    const smart = wordT(ck, 'ch1', 'Just a little smart', 'smart', 100.86);
    const release = wordT(ck, 'outro', 'Prepare for release.', 'release', 249.24);
    this.set('loaded', sable, 'flicker');
    ['alarms', 'honeypots', 'monitor', 'status', 'readout'].forEach((k, i) => this.set(k, begin + 0.25 + i * 0.09, 'on'));
    this.set('riemann', begin + 0.25 + 5 * 0.09, 'blink');
    this.set('capability', smart, 'flicker');
    this.set('release', release, 'flicker');
  }

  set(key: TileKey, t: number, s: TileState) {
    const a = this.keys.get(key) ?? [];
    a.push({ t, s });
    a.sort((x, y) => x.t - y.t);
    this.keys.set(key, a);
    return this;
  }

  relabel(key: TileKey, t: number, text: string) {
    const a = this.labels.get(key) ?? [];
    a.push({ t, text });
    a.sort((x, y) => x.t - y.t);
    this.labels.set(key, a);
    this.compiled = false;
    return this;
  }

  /** draw every distinct legend into the face (unlit) and glow (lit) atlases */
  compile() {
    if (this.compiled) return;
    this.compiled = true;
    const texts = new Set<string>();
    for (const a of this.labels.values()) for (const l of a) texts.add(l.text);
    const list = [...texts];
    this.atlasRows = Math.ceil(list.length / this.atlasCols);
    for (const cv of [this.faceCanvas, this.glowCanvas]) {
      cv.width = SLOT_W * this.atlasCols;
      cv.height = SLOT_H * this.atlasRows;
    }
    const fc = this.faceCanvas.getContext('2d')!;
    const gc = this.glowCanvas.getContext('2d')!;
    list.forEach((text, i) => {
      this.slotOf.set(text, i);
      const x = (i % this.atlasCols) * SLOT_W;
      const y = Math.floor(i / this.atlasCols) * SLOT_H;
      // unlit: milky frosted acrylic, a hint of green, the legend engraved and filled black
      let g = fc.createLinearGradient(x, y, x, y + SLOT_H);
      g.addColorStop(0, '#9FAEA2');
      g.addColorStop(1, '#8C9C90');
      fc.fillStyle = g;
      fc.fillRect(x, y, SLOT_W, SLOT_H);
      // lit: the lamp's hot centre through the diffuser, cooler corners
      const rg = gc.createRadialGradient(x + SLOT_W / 2, y + SLOT_H * 0.55, 10, x + SLOT_W / 2, y + SLOT_H / 2, SLOT_W * 0.62);
      rg.addColorStop(0, '#C8FFD6');
      rg.addColorStop(0.35, '#6CFF98');
      rg.addColorStop(1, '#1C9E49');
      gc.fillStyle = rg;
      gc.fillRect(x, y, SLOT_W, SLOT_H);
      const r = fitText(fc, text, { x: x + 26, y: y + 22, w: SLOT_W - 52, h: SLOT_H - 44 }, { id: 'sixteen/log/panel-tile', family: CF.display7, weight: 700, maxSize: 96, minSize: 28, upper: true, align: 'center', valign: 'middle', maxLines: 2, tracking: 0.04, lineHeight: 1.0 });
      fc.fillStyle = '#121412';
      drawFitted(fc, r);
      gc.fillStyle = '#0B140D';
      drawFitted(gc, r);
    });
    this.faceTex = new THREE.CanvasTexture(this.faceCanvas);
    this.glowTex = new THREE.CanvasTexture(this.glowCanvas);
    for (const t of [this.faceTex, this.glowTex]) {
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
    }
    for (const [k, tile] of this.tiles) {
      if (k === 'readout') continue;
      tile.face = this.faceTex.clone();
      tile.glow = this.glowTex.clone();
      for (const t of [tile.face, tile.glow]) t.repeat.set(1 / this.atlasCols, 1 / this.atlasRows);
      tile.mat.map = tile.face;
      tile.mat.emissiveMap = tile.glow;
      tile.mat.needsUpdate = true;
    }
  }

  private labelAt(key: string, t: number) {
    const a = this.labels.get(key);
    if (!a) return { text: key, since: -Infinity };
    let cur = a[0];
    for (const l of a) if (l.t <= t) cur = l;
    return { text: cur.text, since: cur.t };
  }

  /** a tile's lamp level at t (0–1), incandescent: ~80 ms up, ~150 ms down */
  level(key: TileKey, t: number): number {
    const a = this.keys.get(key);
    if (!a || !a.length || t < a[0].t) return 0;
    let i = 0;
    while (i + 1 < a.length && a[i + 1].t <= t) i++;
    const k = a[i];
    const prev = i > 0 ? this.stateLevel(a[i - 1].s, k.t, a[i - 1].t) : 0;
    const target = this.stateLevel(k.s, t, k.t);
    const dt = t - k.t;
    const up = target >= prev;
    const u = 1 - Math.exp(-dt / (up ? 0.035 : 0.07));
    let v = prev + (target - prev) * u;
    // a relabel dips the lamp
    const l = this.labelAt(key, t);
    if (Number.isFinite(l.since)) v *= 1 - 0.85 * Math.exp(-Math.max(0, t - l.since) / 0.12) * (t >= l.since ? 1 : 0);
    return v;
  }

  private stateLevel(s: TileState, t: number, t0: number) {
    if (typeof s === 'number') return s;
    if (s === 'on') return 1;
    if (s === 'off') return 0;
    if (s === 'blink') return Math.sin((t - t0) * Math.PI * 2 * 0.9) > -0.35 ? 1 : 0.04;
    // flicker: a warm-up stutter, then on
    const d = t - t0;
    if (d > 0.62) return 1;
    const pat = [1, 0, 0.8, 0.1, 0, 1, 0.3, 1, 1, 0.6, 1];
    return pat[Math.min(pat.length - 1, Math.floor(d / 0.056))];
  }

  /** the readout's digits */
  prepare(t: number) {
    this.compile();
    const pct = interpreted(this.clock, t);
    const s = SHARED.interpreted(pct);
    if (s === this.readoutText) return;
    this.readoutText = s;
    drawSevenSeg(this.readoutCanvas, s.replace('%', ''), SHARED.panel.interpreted);
    this.readoutTex.needsUpdate = true;
  }

  update(t: number) {
    this.compile();
    for (const [k, tile] of this.tiles) {
      const v = this.level(k, t);
      if (k === 'readout') {
        tile.mat.emissiveIntensity = PANEL.glow * 0.9 * v;
        continue;
      }
      const slot = this.slotOf.get(this.labelAt(k, t).text) ?? 0;
      const ox = (slot % this.atlasCols) / this.atlasCols;
      const oy = 1 - (Math.floor(slot / this.atlasCols) + 1) / this.atlasRows;
      tile.face.offset.set(ox, oy);
      tile.glow.offset.set(ox, oy);
      tile.mat.emissiveIntensity = PANEL.glow * v;
      // a lit tile's face is the glow itself: dim the unlit look under it
      tile.mat.color.setScalar(0.55 * (1 - 0.8 * v) + 0.05);
    }
  }

  anchor(key: TileKey | 'title' | 'center') {
    const p = new THREE.Vector3();
    if (key === 'center') p.set(0, 0, 0);
    else if (key === 'title') p.copy(this.titleMesh.position);
    else p.copy(this.tiles.get(key)?.pos ?? new THREE.Vector3());
    this.group.updateWorldMatrix(true, false);
    return p.applyMatrix4(this.group.matrixWorld);
  }
}

// ---------------------------------------------------------------- the seven-segment readout
const SEG: Record<string, string> = {
  '0': 'abcdef',
  '1': 'bc',
  '2': 'abged',
  '3': 'abgcd',
  '4': 'fgbc',
  '5': 'afgcd',
  '6': 'afgedc',
  '7': 'abc',
  '8': 'abcdefg',
  '9': 'abcdfg',
  '-': 'g',
  ' ': '',
};

/** draws `digits` (e.g. '34', '6', '0.3') right-aligned on 3 positions, the legend above, '%' after */
function drawSevenSeg(cv: HTMLCanvasElement, digits: string, legend: string) {
  const c = cv.getContext('2d')!;
  const W = cv.width;
  const H = cv.height;
  // the smoked window
  c.fillStyle = '#050806';
  c.fillRect(0, 0, W, H);
  // the legend, screened in pale green above the digits
  c.fillStyle = '#5FAF79';
  drawFitted(c, fitText(c, legend, { x: 20, y: 8, w: W - 40, h: 48 }, { id: 'sixteen/log/readout-legend', family: CF.display7, weight: 700, maxSize: 40, minSize: 14, upper: true, align: 'left', valign: 'middle', tracking: 0.16, maxLines: 1 }));
  // parse into 3 positions with decimal points
  const pos: { ch: string; dp: boolean }[] = [];
  for (const ch of digits) {
    if (ch === '.' && pos.length) pos[pos.length - 1].dp = true;
    else pos.push({ ch, dp: false });
  }
  while (pos.length < 3) pos.unshift({ ch: ' ', dp: false });
  const dh = 150;
  const dw = 78;
  const th = 14;
  const x0 = 40;
  const y0 = 70;
  const sl = 0.12; // slant
  const on = SH.logGreen;
  const off = '#0C1F12';
  pos.slice(-3).forEach((p, i) => {
    const ox = x0 + i * (dw + 34);
    const segs = SEG[p.ch] ?? '';
    const seg = (name: string, ax: number, ay: number, bx: number, by: number) => {
      c.fillStyle = segs.includes(name) ? on : off;
      const sk = (x: number, y: number) => [ox + x + (dh - (y - y0)) * sl * 0.5, y] as const;
      const horiz = ay === by;
      c.beginPath();
      if (horiz) {
        const pts = [sk(ax + th / 2, ay), sk(ax + th, ay - th / 2), sk(bx - th, by - th / 2), sk(bx - th / 2, by), sk(bx - th, by + th / 2), sk(ax + th, ay + th / 2)];
        c.moveTo(...pts[0]);
        for (const q of pts.slice(1)) c.lineTo(...q);
      } else {
        const pts = [sk(ax, ay + th / 2), sk(ax + th / 2, ay + th), sk(bx + th / 2, by - th), sk(bx, by - th / 2), sk(bx - th / 2, by - th), sk(ax - th / 2, ay + th)];
        c.moveTo(...pts[0]);
        for (const q of pts.slice(1)) c.lineTo(...q);
      }
      c.closePath();
      c.fill();
    };
    const L = 0;
    const R = dw;
    const T = y0;
    const M = y0 + dh / 2;
    const B = y0 + dh;
    seg('a', L, T, R, T);
    seg('g', L, M, R, M);
    seg('d', L, B, R, B);
    seg('f', L, T, L, M);
    seg('b', R, T, R, M);
    seg('e', L, M, L, B);
    seg('c', R, M, R, B);
    c.fillStyle = p.dp ? on : off;
    c.beginPath();
    c.arc(ox + R + 16, B, 8, 0, Math.PI * 2);
    c.fill();
  });
  // '%', screened like the legend
  c.fillStyle = '#5FAF79';
  drawFitted(c, fitText(c, '%', { x: x0 + 3 * (dw + 34) + 6, y: y0 + 40, w: W - (x0 + 3 * (dw + 34) + 6) - 12, h: dh - 40 }, { id: 'sixteen/log/readout-pct', family: CF.display7, weight: 700, maxSize: 110, minSize: 20, align: 'left', valign: 'bottom', maxLines: 1 }));
}
