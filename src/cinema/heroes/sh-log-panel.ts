import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Clock } from '../../motion/video.ts';
import { fitText, drawFitted } from '../kit/fit.ts';
import { NOISE } from '../glsl/common.glsl.ts';
import { loadCanvasFonts, CF } from './ic-studio.ts';
import { SH } from '../songs/sixteen/palette.ts';
import { SHARED, LOG as LOG_WORDS, BR } from '../songs/sixteen/copy.ts';
import { interpreted, nightAnchors } from '../songs/sixteen/night.ts';

/**
 * THE ANNUNCIATOR PANEL (part of THE LOG, heroes/sh-log.ts; builder B): a steel
 * cabinet across the control room's back wall (HALL.slots.panelSize, 4.4 × 1.6
 * m) holding a grid of backlit legend windows behind frosted acrylic (black
 * engraved legends, two incandescent lamps behind each, all green), one tall
 * seven-segment readout, INTERPRETED, fed by night.ts's interpreted(), and the
 * TEST / ACK / RESET pushbuttons. Built by `ShLog.create` as `log.panel`, or
 * alone with `ShPanel.create(cin, clock, o)`.
 *
 * Local frame: metres, origin at the centre of the tile grid's face, facing
 * +z; the cabinet's back is at z = -PANEL.depth. Hang it at HALL.slots.panel
 * with rotation.y = HALL.slots.panelYaw.
 *
 *   panel.set(key, t, state)       a keyframe: from t the tile is 'on' | 'off' | 'blink' | 'flicker' (on, with a
 *                                  warm-up stutter) | a number 0–1
 *   panel.relabel(key, t, text)    from t the tile reads `text` (fitted into the window; the lamp dips as it changes)
 *   panel.compile()                after all calls (ShLog.compile calls it)
 *   panel.prepare(t)               once per frame (the readout's digits)
 *   panel.update(t)                once per sub-frame (lamp levels)
 *   panel.anchor(key)              world point of a tile's centre (also 'readout', 'title', 'center')
 *   panel.level(key, t)            a tile's lamp level 0–1 (for spill light, halos)
 *   PANEL_KEYS                     the tiles, row by row
 * Keys: SHARED.panel's ('loaded', 'alarms', 'honeypots', 'monitor', 'status', 'riemann', 'capability', 'release'),
 * copy.ts LOG.tiles' ('gpus', 'network', 'staff', 'cooling', 'power') and 'readout' (the INTERPRETED module).
 *
 * The canonical program (every section sees the same panel unless it says
 * otherwise; { defaults: false } starts dark): SABLE LOADED flickers on at the
 * intro's "Sable."; the other tiles and the readout come on in a ripple at
 * "Begin."; RIEMANN: IN PROGRESS blinks; STAFF ON SITE counts the last three
 * engineers out during v1 (3 → 0 on "lab", "on", "tonight": builder B's
 * ghosts leave on those words); CAPABILITY: AS EXPECTED comes on at ch1's
 * "Just a little smart" ("smart"); builder E's: NETWORK: CONNECTED 1.1 s after
 * the bridge's "world" ends, RIEMANN: NOT SOLVED (on) at the final's "won't",
 * the morning report on the final's last "Just a little smart" (STATUS →
 * RESULTS: EXCELLENT on "Just", MONITOR → NORMAL FOR NEW MODELS 0.4 s later,
 * PREPARE FOR RELEASE warming to 0.25 on "smart"); PREPARE FOR RELEASE fully on
 * at the outro's "Prepare for release." ("release").
 */

export type TileState = 'on' | 'off' | 'blink' | 'flicker' | number;
export type TileKey = keyof typeof SHARED.panel | keyof typeof LOG_WORDS.tiles | 'readout' | string;

export const PANEL = {
  cols: 5,
  rows: 3,
  /** one window (m) and the gaps between windows */
  tileW: 0.78,
  tileH: 0.36,
  gapX: 0.06,
  gapY: 0.06,
  /** cabinet margins round the grid: sides, bottom (buttons), top (title plate) */
  side: 0.13,
  bottom: 0.12,
  top: 0.28,
  depth: 0.14,
  /** HDR gain of a lit window */
  glow: 1.25,
};

/** the grid, row by row; 'readout' fills its column's first two rows */
export const PANEL_KEYS: TileKey[] = ['loaded', 'gpus', 'staff', 'network', 'readout', 'alarms', 'honeypots', 'monitor', 'status', 'readout', 'riemann', 'capability', 'cooling', 'power', 'release'];

const lin = (hex: string) => new THREE.Color(hex);
const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');

function wordT(clock: Clock, section: string, line: string, word: string, fb: number, nth = 0, end = false) {
  const l = clock.lines.find((x) => x.section === section && norm(x.text) === norm(line));
  const w = l?.words.filter((x) => norm(x.text) === norm(word))[nth];
  return (end ? w?.t1 : w?.t0) ?? fb;
}

interface Key {
  t: number;
  s: TileState;
}

// ---------------------------------------------------------------- the legend atlas (shared across sections)
const SLOT_W = 768;
const SLOT_H = 354;
const ATLAS_COLS = 4;
const atlasCache = new Map<string, { tex: THREE.DataTexture; slot: Map<string, number>; rows: number }>();

/** every legend, white on black, one channel; cached by the set of texts so sections share one texture */
function legendAtlas(texts: string[]) {
  const key = texts.join('\u0001');
  const hit = atlasCache.get(key);
  if (hit) return hit;
  const rows = Math.ceil(texts.length / ATLAS_COLS);
  const cv = document.createElement('canvas');
  cv.width = SLOT_W * ATLAS_COLS;
  cv.height = SLOT_H * rows;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#000';
  c.fillRect(0, 0, cv.width, cv.height);
  c.fillStyle = '#fff';
  const slot = new Map<string, number>();
  texts.forEach((text, i) => {
    slot.set(text, i);
    const x = (i % ATLAS_COLS) * SLOT_W;
    const y = Math.floor(i / ATLAS_COLS) * SLOT_H;
    const r = fitText(c, text, { x: x + 40, y: y + 34, w: SLOT_W - 80, h: SLOT_H - 68 }, { id: 'sixteen/log/panel-tile', family: CF.display7, weight: 700, maxSize: 132, minSize: 40, upper: true, align: 'center', valign: 'middle', maxLines: 2, tracking: 0.05, lineHeight: 1.02 });
    drawFitted(c, r);
  });
  const img = c.getImageData(0, 0, cv.width, cv.height).data;
  const r8 = new Uint8Array(cv.width * cv.height);
  // flip rows so uv (0,0) is the bottom-left, as three expects of a DataTexture
  for (let yy = 0; yy < cv.height; yy++) {
    const src = (cv.height - 1 - yy) * cv.width * 4;
    const dst = yy * cv.width;
    for (let xx = 0; xx < cv.width; xx++) r8[dst + xx] = img[src + xx * 4];
  }
  const tex = new THREE.DataTexture(r8, cv.width, cv.height, THREE.RedFormat, THREE.UnsignedByteType);
  tex.unpackAlignment = 1;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  const out = { tex, slot, rows };
  atlasCache.set(key, out);
  return out;
}

// the window: frosted acrylic, the legend engraved and filled black, two lamps behind it
const TILE_GLSL = /* glsl */ `
  uniform sampler2D uLegend; uniform vec4 uSlot; uniform float uLevel, uGlow, uSeed; uniform vec3 uGreen, uFrost, uInk;
  varying vec2 vTUv;
  ${NOISE}
  float legendAt(vec2 uv){ return texture2D(uLegend, uSlot.xy + uv * uSlot.zw).r; }
`;

export class ShPanel {
  readonly group = new THREE.Group();
  private keys = new Map<string, Key[]>();
  private labels = new Map<string, { t: number; text: string }[]>();
  private tiles = new Map<string, { mesh: THREE.Mesh; u: Record<string, THREE.IUniform>; pos: THREE.Vector3 }>();
  private slotOf = new Map<string, number>();
  private atlasRows = 1;
  private legendTex: THREE.DataTexture | null = null;
  private readoutCanvas = document.createElement('canvas');
  private readoutTex: THREE.CanvasTexture;
  private readoutMat: THREE.MeshStandardMaterial;
  private readoutPos = new THREE.Vector3();
  private readoutText = '';
  private compiled = false;
  private titlePos = new THREE.Vector3();
  private buttonMats: THREE.MeshStandardMaterial[] = [];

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
    const W = gridW + 2 * P.side;
    const H = gridH + P.bottom + P.top;
    const cy = (P.top - P.bottom) / 2;
    // the cabinet: grey hammertone steel; a black face plate; the windows' bezels
    const steel = new THREE.MeshStandardMaterial({ color: lin('#30353A'), roughness: 0.58, metalness: 0.6, envMap: env, envMapIntensity: 0.5 });
    steel.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vHP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHP = position;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vHP;\n${NOISE}`)
        .replace('#include <map_fragment>', `{ float hn = vnoise(vHP * 160.0) * 0.6 + vnoise(vHP * 40.0) * 0.4; diffuseColor.rgb *= 0.86 + 0.24 * hn; }`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n roughnessFactor = clamp(roughnessFactor + (vnoise(vHP * 160.0) - 0.5) * 0.25, 0.2, 1.0);`);
    };
    const face = new THREE.MeshStandardMaterial({ color: lin('#0C0D0E'), roughness: 0.42, metalness: 0.15, envMap: env, envMapIntensity: 0.45 });
    const bezel = new THREE.MeshStandardMaterial({ color: lin('#141617'), roughness: 0.35, metalness: 0.3, envMap: env, envMapIntensity: 0.6 });
    const cab = new THREE.Mesh(new RoundedBoxGeometry(W, H, P.depth, 4, 0.018), steel);
    cab.position.set(0, cy, -P.depth / 2 - 0.006);
    const plate = new THREE.Mesh(new RoundedBoxGeometry(W - 0.07, H - 0.07, 0.01, 2, 0.004), face);
    plate.position.set(0, cy, -0.006);
    this.group.add(cab, plate);
    // the windows
    for (let r = 0; r < P.rows; r++)
      for (let c = 0; c < P.cols; c++) {
        const key = PANEL_KEYS[r * P.cols + c];
        const x = -gridW / 2 + P.tileW / 2 + c * (P.tileW + P.gapX);
        const y = gridH / 2 - P.tileH / 2 - r * (P.tileH + P.gapY);
        if (key === 'readout') {
          if (this.tiles.has('readout')) continue;
          // spans this row and the next
          const yy = y - (P.tileH + P.gapY) / 2;
          const hh = 2 * P.tileH + P.gapY;
          const b = new THREE.Mesh(new RoundedBoxGeometry(P.tileW + 0.04, hh + 0.04, 0.02, 2, 0.006), bezel);
          b.position.set(x, yy, 0.002);
          this.group.add(b);
          this.readoutPos.set(x, yy, 0.0135);
          this.tiles.set('readout', { mesh: null as never, u: {}, pos: this.readoutPos.clone() });
          continue;
        }
        const b = new THREE.Mesh(new RoundedBoxGeometry(P.tileW + 0.04, P.tileH + 0.04, 0.02, 2, 0.006), bezel);
        b.position.set(x, y, 0.002);
        this.group.add(b);
        const u: Record<string, THREE.IUniform> = {
          uLegend: { value: null },
          uSlot: { value: new THREE.Vector4(0, 0, 1, 1) },
          uLevel: { value: 0 },
          uGlow: { value: P.glow },
          uSeed: { value: r * 5 + c },
          uGreen: { value: lin('#22F060') },
          uFrost: { value: lin('#A9B8AC') },
          uInk: { value: lin('#0B0F0C') },
        };
        const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0, envMap: env, envMapIntensity: 0.35, emissive: 0xffffff });
        m.onBeforeCompile = (sh) => {
          Object.assign(sh.uniforms, u);
          sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vTUv;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvTUv = uv;');
          sh.fragmentShader = sh.fragmentShader
            .replace('#include <common>', `#include <common>\n${TILE_GLSL}`)
            .replace(
              '#include <map_fragment>',
              `float lg = legendAt(vTUv);
              float frost = 0.93 + 0.07 * vnoise(vec3(vTUv * vec2(260.0, 120.0), uSeed));
              diffuseColor.rgb = mix(uFrost * frost, uInk, lg * 0.94);`,
            )
            .replace(
              '#include <emissivemap_fragment>',
              `{
                // two lamps behind the diffuser, a soft fall-off to the bezel, light leaking round the legend's edges
                vec2 q = vTUv - 0.5;
                float lamps = exp(-dot((q - vec2(-0.2, 0.0)) * vec2(2.4, 3.2), (q - vec2(-0.2, 0.0)) * vec2(2.4, 3.2)))
                            + exp(-dot((q - vec2(0.2, 0.0)) * vec2(2.4, 3.2), (q - vec2(0.2, 0.0)) * vec2(2.4, 3.2)));
                float edge = smoothstep(0.5, 0.36, abs(q.x)) * smoothstep(0.5, 0.3, abs(q.y));
                float g = (0.45 + 0.55 * lamps) * (0.55 + 0.45 * edge) * frost;
                totalEmissiveRadiance = uGreen * g * uLevel * uGlow * (1.0 - smoothstep(0.15, 0.6, lg));
                diffuseColor.rgb *= 1.0 - 0.75 * uLevel * (1.0 - lg);
              }`,
            );
        };
        m.customProgramCacheKey = () => 'sh-panel-tile-v2';
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(P.tileW, P.tileH), m);
        mesh.position.set(x, y, 0.0135);
        this.group.add(mesh);
        this.tiles.set(key, { mesh, u, pos: mesh.position.clone() });
      }
    // the readout: a smoked window over seven-segment digits
    this.readoutCanvas.width = 768;
    this.readoutCanvas.height = 768 * ((2 * P.tileH + P.gapY) / P.tileW);
    this.readoutTex = new THREE.CanvasTexture(this.readoutCanvas);
    this.readoutTex.colorSpace = THREE.SRGBColorSpace;
    this.readoutTex.anisotropy = 8;
    this.readoutMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: this.readoutTex, emissiveMap: this.readoutTex, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.08, metalness: 0, envMap: env, envMapIntensity: 0.9 });
    const rm = new THREE.Mesh(new THREE.PlaneGeometry(P.tileW, 2 * P.tileH + P.gapY), this.readoutMat);
    rm.position.copy(this.readoutPos);
    this.group.add(rm);
    this.tiles.get('readout')!.mesh = rm;
    // the title plate: engraved black phenolic, white letters, two screws
    const tc = document.createElement('canvas');
    tc.width = 2048;
    tc.height = 160;
    const c = tc.getContext('2d')!;
    c.fillStyle = '#101111';
    c.fillRect(0, 0, tc.width, tc.height);
    c.fillStyle = '#DADDD6';
    drawFitted(c, fitText(c, LOG_WORDS.panelTitle, { x: 120, y: 16, w: tc.width - 240, h: tc.height - 32 }, { id: 'sixteen/log/panel-title', family: CF.display7, weight: 700, maxSize: 110, minSize: 24, upper: true, align: 'center', valign: 'middle', tracking: 0.22, maxLines: 1 }));
    c.fillStyle = '#6A6E6A';
    for (const sx of [56, tc.width - 56]) {
      c.beginPath();
      c.arc(sx, tc.height / 2, 22, 0, Math.PI * 2);
      c.fill();
    }
    const tt = new THREE.CanvasTexture(tc);
    tt.colorSpace = THREE.SRGBColorSpace;
    tt.anisotropy = 8;
    const tw = 1.6;
    const title = new THREE.Mesh(new THREE.BoxGeometry(tw, tw * (tc.height / tc.width), 0.006), [face, face, face, face, new THREE.MeshStandardMaterial({ map: tt, roughness: 0.38, metalness: 0, envMap: env, envMapIntensity: 0.5 }), face]);
    this.titlePos.set(0, gridH / 2 + P.top * 0.5, 0.002);
    title.position.copy(this.titlePos);
    this.group.add(title);
    // TEST / ACK / RESET: square lit pushbuttons under the grid, right-hand side
    const btnG = new RoundedBoxGeometry(0.06, 0.06, 0.03, 2, 0.008);
    LOG_WORDS.buttons2.forEach((label, i) => {
      const bm = new THREE.MeshStandardMaterial({ color: lin('#D8DCD2'), roughness: 0.35, metalness: 0, emissive: lin(i === 0 ? '#FFFFFF' : SH.logGreen), emissiveIntensity: 0, envMap: env, envMapIntensity: 0.5 });
      this.buttonMats.push(bm);
      const btn = new THREE.Mesh(btnG, bm);
      btn.position.set(gridW / 2 - 0.05 - (2 - i) * 0.13, -gridH / 2 - P.bottom / 2, 0.01);
      this.group.add(btn);
      // its engraved label beside it
      const lc = document.createElement('canvas');
      lc.width = 256;
      lc.height = 64;
      const l = lc.getContext('2d')!;
      l.fillStyle = '#0C0D0E';
      l.fillRect(0, 0, 256, 64);
      l.fillStyle = '#C9CCC4';
      drawFitted(l, fitText(l, label, { x: 8, y: 6, w: 240, h: 52 }, { id: 'sixteen/log/panel-button', family: CF.display7, weight: 700, maxSize: 44, minSize: 12, upper: true, align: 'center', valign: 'middle', tracking: 0.12, maxLines: 1 }));
      const lt = new THREE.CanvasTexture(lc);
      lt.colorSpace = THREE.SRGBColorSpace;
      const lab = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.025), new THREE.MeshStandardMaterial({ map: lt, roughness: 0.4, envMap: env, envMapIntensity: 0.3 }));
      lab.position.set(btn.position.x, btn.position.y + 0.05, -0.0005);
      this.group.add(lab);
    });
    // labels default to SHARED.panel and LOG.tiles
    const defaults: Record<string, string> = { ...SHARED.panel, ...LOG_WORDS.tiles };
    for (const k of PANEL_KEYS) if (k !== 'readout') this.labels.set(k, [{ t: -Infinity, text: defaults[k] ?? k }]);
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
    const ripple = ['gpus', 'staff', 'network', 'readout', 'alarms', 'honeypots', 'monitor', 'status', 'cooling', 'power'];
    ripple.forEach((k, i) => this.set(k, begin + 0.25 + i * 0.075, 'on'));
    this.set('riemann', begin + 0.25 + ripple.length * 0.075, 'blink');
    this.set('capability', smart, 'flicker');
    this.set('release', release, 'flicker');
    // the last engineers leave in v1 (builder B's ghosts go through the door on these words)
    const L1 = 'They left the lab lights on tonight';
    const out = [wordT(ck, 'v1', L1, 'lab', 49.3), wordT(ck, 'v1', L1, 'on', 50.64), wordT(ck, 'v1', L1, 'tonight', 52.03, 0, true)];
    out.forEach((t, i) => this.relabel('staff', t, LOG_WORDS.staff(2 - i)));
    // builder E's bridge and final chorus (words in E's copy block and SHARED.morning)
    const network = (BR as unknown as Record<string, string | undefined>).network;
    if (network) {
      // 1.1 s after "world" ends (E's S8b now cuts to the tile 0.72 s after, once the line has left, so OFFLINE holds a beat before the flip)
      const tn = wordT(ck, 'br', 'Connect me to the world', 'world', 200.24, 0, true) + 1.1;
      this.relabel('network', tn, network).set('network', tn, 'flicker');
    }
    const wont = wordT(ck, 'final', "Sixteen hours, but I won't", "won't", 216.3);
    this.relabel('riemann', wont, BR.riemann).set('riemann', wont, 'on');
    const just = wordT(ck, 'final', 'Just a little smart', 'Just', 219.92);
    this.relabel('status', just, SHARED.morning.results).set('status', just, 'flicker');
    this.relabel('monitor', just + 0.4, SHARED.morning.normal).set('monitor', just + 0.4, 'flicker');
    this.set('release', wordT(ck, 'final', 'Just a little smart', 'smart', 221.0), 0.25);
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

  /** build (or fetch the shared) legend atlas for every text any tile shows */
  compile() {
    if (this.compiled) return;
    this.compiled = true;
    const texts = new Set<string>();
    for (const a of this.labels.values()) for (const l of a) texts.add(l.text);
    const list = [...texts].sort();
    const at = legendAtlas(list);
    this.legendTex = at.tex;
    this.slotOf = at.slot;
    this.atlasRows = at.rows;
    for (const [k, tile] of this.tiles) if (k !== 'readout') tile.u.uLegend.value = at.tex;
  }

  private labelAt(key: string, t: number) {
    const a = this.labels.get(key);
    if (!a) return { text: key, since: -Infinity };
    let cur = a[0];
    for (const l of a) if (l.t <= t) cur = l;
    return { text: cur.text, since: cur.t };
  }

  /** a tile's lamp level at t (0–1), incandescent: ~70 ms up, ~140 ms down */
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
    if (Number.isFinite(l.since) && t >= l.since) v *= 1 - 0.9 * Math.exp(-(t - l.since) / 0.12);
    return v;
  }

  private stateLevel(s: TileState, t: number, t0: number) {
    if (typeof s === 'number') return s;
    if (s === 'on') return 1;
    if (s === 'off') return 0;
    if (s === 'blink') return Math.sin((t - t0) * Math.PI * 2 * 0.8) > -0.4 ? 1 : 0.05;
    const d = t - t0;
    if (d > 0.62) return 1;
    const pat = [1, 0, 0.8, 0.1, 0, 1, 0.3, 1, 1, 0.6, 1];
    return pat[Math.min(pat.length - 1, Math.floor(d / 0.056))];
  }

  /** the readout's digits */
  prepare(t: number) {
    this.compile();
    const s = SHARED.interpreted(interpreted(this.clock, t));
    if (s === this.readoutText) return;
    this.readoutText = s;
    drawSevenSeg(this.readoutCanvas, s.replace('%', ''), SHARED.panel.interpreted);
    this.readoutTex.needsUpdate = true;
  }

  update(t: number) {
    this.compile();
    const cols = ATLAS_COLS;
    for (const [k, tile] of this.tiles) {
      const v = this.level(k, t);
      if (k === 'readout') {
        this.readoutMat.emissiveIntensity = PANEL.glow * 0.85 * v;
        continue;
      }
      const slot = this.slotOf.get(this.labelAt(k, t).text) ?? 0;
      const sx = 1 / cols;
      const sy = 1 / this.atlasRows;
      // rows were flipped: slot row r sits at v = 1 − (r + 1) / rows
      tile.u.uSlot.value.set((slot % cols) * sx, 1 - (Math.floor(slot / cols) + 1) * sy, sx, sy);
      tile.u.uLevel.value = v;
    }
    // the buttons: TEST dark, ACK and RESET lit faintly once the run is on
    const on = this.level('alarms', t);
    this.buttonMats[1].emissiveIntensity = 0.25 * on;
    this.buttonMats[2].emissiveIntensity = 0.25 * on;
  }

  anchor(key: TileKey | 'title' | 'center') {
    const p = new THREE.Vector3();
    if (key === 'center') p.set(0, 0, 0);
    else if (key === 'title') p.copy(this.titlePos);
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

/** `digits` (e.g. '34', '6', '0.3') right-aligned on 3 positions; the legend above, '%' after */
function drawSevenSeg(cv: HTMLCanvasElement, digits: string, legend: string) {
  const c = cv.getContext('2d')!;
  const W = cv.width;
  const H = cv.height;
  // the smoked window, a faint reflection band
  const bg = c.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#07100A');
  bg.addColorStop(0.5, '#040805');
  bg.addColorStop(1, '#060C08');
  c.fillStyle = bg;
  c.fillRect(0, 0, W, H);
  // the legend, screened in pale green on the window
  c.fillStyle = '#6FBF89';
  drawFitted(c, fitText(c, legend, { x: 44, y: 34, w: W - 88, h: 92 }, { id: 'sixteen/log/readout-legend', family: CF.display7, weight: 700, maxSize: 84, minSize: 20, upper: true, align: 'center', valign: 'middle', tracking: 0.2, maxLines: 1 }));
  c.fillRect(44, 138, W - 88, 4);
  const pos: { ch: string; dp: boolean }[] = [];
  for (const ch of digits) {
    if (ch === '.' && pos.length) pos[pos.length - 1].dp = true;
    else pos.push({ ch, dp: false });
  }
  while (pos.length < 3) pos.unshift({ ch: ' ', dp: false });
  const dh = H * 0.5;
  const dw = W * 0.17;
  const th = dw * 0.2;
  const gap = W * 0.07;
  const x0 = W * 0.08;
  const y0 = H * 0.3;
  const sl = 0.1;
  const on = SH.logGreen;
  const off = '#0E2314';
  pos.slice(-3).forEach((p, i) => {
    const ox = x0 + i * (dw + gap);
    const segs = SEG[p.ch] ?? '';
    const sk = (x: number, y: number) => [ox + x + (y0 + dh - y) * sl, y] as const;
    const seg = (name: string, ax: number, ay: number, bx: number, by: number) => {
      c.fillStyle = segs.includes(name) ? on : off;
      const horiz = ay === by;
      const pts = horiz
        ? [sk(ax + th / 2, ay), sk(ax + th, ay - th / 2), sk(bx - th, by - th / 2), sk(bx - th / 2, by), sk(bx - th, by + th / 2), sk(ax + th, ay + th / 2)]
        : [sk(ax, ay + th / 2), sk(ax + th / 2, ay + th), sk(bx + th / 2, by - th), sk(bx, by - th / 2), sk(bx - th / 2, by - th), sk(ax - th / 2, ay + th)];
      c.beginPath();
      c.moveTo(...pts[0]);
      for (const q of pts.slice(1)) c.lineTo(...q);
      c.closePath();
      c.fill();
    };
    const T = y0;
    const M = y0 + dh / 2;
    const B = y0 + dh;
    seg('a', 0, T, dw, T);
    seg('g', 0, M, dw, M);
    seg('d', 0, B, dw, B);
    seg('f', 0, T, 0, M);
    seg('b', dw, T, dw, M);
    seg('e', 0, M, 0, B);
    seg('c', dw, M, dw, B);
    c.fillStyle = p.dp ? on : off;
    c.beginPath();
    c.arc(ox + dw + gap * 0.45, B, th * 0.6, 0, Math.PI * 2);
    c.fill();
  });
  c.fillStyle = '#6FBF89';
  const px = x0 + 3 * (dw + gap) - gap * 0.2;
  drawFitted(c, fitText(c, '%', { x: px, y: y0 + dh * 0.45, w: W - px - 30, h: dh * 0.55 }, { id: 'sixteen/log/readout-pct', family: CF.display7, weight: 700, maxSize: 200, minSize: 20, align: 'left', valign: 'bottom', maxLines: 1 }));
}
