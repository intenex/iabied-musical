import * as THREE from 'three';
import type { Cinema } from '../cinema.ts';
import { NOISE } from '../glsl/common.glsl.ts';
import { PS } from '../songs/stick/palette.ts';

/**
 * THE SHORE: a night beach on the Gulf coast of Mexico in 1519, built as a
 * real 3D diorama of painted paper (No. 08 "Point a Stick", builder A; every
 * section that stands on the beach uses it). The sand is a crumpled sheet of
 * amate (bark paper) with its fibres; the sea is rows of layered paper wave
 * cut-outs (Maya blue to indigo, codex curl crests, paper-lace foam), each row
 * rocking on its own phase, over a painted sea floor that reads from above;
 * an indigo washed-paper night sky with pin-prick stars and a paper moon; the
 * horizon. THE FIRE: a painted clay brazier with a real flame (layered noise
 * flame cards), sparks, a little smoke, flicker, and a warm key light with a
 * strong, felt circular falloff: THE LIT CIRCLE. Beyond it is a real absence
 * of light (only a faint indigo moon fill).
 *
 * Every material is a MeshStandardMaterial (or a standard material with a
 * paper shader), so ANY light you add lights it: the fire (W.fire), the moon,
 * and builder B's ship light (ps-ship `ship.light`) all fall on the paper
 * waves and the sand. Pass `ship: ship.lightInfo()` to update() and the waves
 * also catch the ship's cold glade.
 *
 * ---------------------------------------------------------------- WORLD (metres, y up)
 *   SHORE.fire = (0, 0, 0): the brazier stands on the sand at the origin. The flame's heart is at
 *     y ≈ 0.95 (SHORE.flameY).
 *   The SEA lies toward −z (SHORE.seaDir = (0, 0, −1)); the waterline runs along x at
 *     z ≈ SHORE.waterZ (−5.4, a gentle wavy edge), INSIDE the lit circle's rim (default radius 6.5),
 *     so a figure at the waterline is still in the light. Wave rows run from z ≈ −5.8 to −420;
 *     a painted sea floor continues to the horizon (−1500). The land (sand) runs toward +z.
 *   Extents: sand x ±220, z −14 … +160; sea floor x ±1600, z −6 … −1600; sky dome r 1800.
 *     From a high crane (D's final: 100 m+ up, looking down) the sand sheet and the painted sea floor
 *     hold up (the wave rows read as fine lines of foam from above); keep the camera inside |x| < 200,
 *     z < 150 so the sand's edge stays out of frame.
 *   SHORE.slots: named stand places on the sand (figures, cards); SHORE.cams: named framings.
 *   Cameras look mostly toward −z (the sea, the horizon, where the ship comes from), ±40°.
 *
 * ---------------------------------------------------------------- API (stable; it only grows)
 *   import { PsShore, SHORE, shoreCam, gradeShore } from '../../../heroes/ps-shore.ts';
 *   const W = new PsShore(cin, { shadows?: true, rows?: 26, sparks?: 90 });   // in setup()
 *   ctx.group.add(W.group)                     // the lights are inside W.group
 *   W.update(cin, {                            // every sub-frame, AFTER cin.shot(...) (the sky follows the camera;
 *                                              //   it also raises cin.camera.far to 2600 m for the horizon)
 *     t,                                       // seconds (flame, flicker, waves, sparks)
 *     fire?: number,                           // 0 = out (no flame, no light, cold coals) .. 1 = full (1). Low values
 *                                              //   leave only embers glowing; fades the light smoothly to 0
 *     radius?: number,                         // the lit circle's radius on the sand (m, 6.5): the light's cutoff
 *     intensity?: number,                      // firelight multiplier (1)
 *     flicker?: number,                        // flame + light flicker amount (1)
 *     gutter?: number,                         // 0..1 the fire gutters: a low, guttering flame, hard flicker, the
 *                                              //   circle shrinks (×0.55 at 1) and dims
 *     sparks?: number, smoke?: number,         // 0..1+ (1, 1)
 *     moon?: number,                           // moonlight multiplier on the sea and sand (1)
 *     moonDisc?: number,                       // the moon's disc in the sky (1); 0 = out (its glow and light stay)
 *     fill?: number,                           // the faint sky fill on everything (1); 0 = only fire and moon light
 *     sky?: number,                            // sky brightness (1); stars?: 0..1 (1)
 *     sea?: number,                            // wave motion amount (1); 0 = still paper
 *     ship?: { pos, color, intensity },        // builder B's ship.lightInfo(): its cold glade on the waves
 *     glade?: number,                          // moon/fire glade on the wave crests (1)
 *     shadows?: boolean,                       // the fire casts shadows this frame (true)
 *   })
 *   W.flameTop() / W.flameHeart()             // world points (for sparks, focus, a lens flare)
 *   W.fire (PointLight), W.moonLight (DirectionalLight), W.hemi (HemisphereLight)
 *   W.waterZ(x) -> z of the waterline at x
 *   shoreCam(cin, name, u?, o?)                // cin.shot() a named framing (SHORE.cams), landscape / portrait aware
 *   gradeShore(cin, o?)                        // the film's night grade (deep blacks, warm highlights, grain)
 */

const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const h1 = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (x: number) => {
  const u = clamp01(x);
  return u * u * (3 - 2 * u);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const nz = (x: number, s = 0) => {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  return lerp(h1(i + s * 57.3), h1(i + 1 + s * 57.3), u) * 2 - 1;
};

/** the firelight's colour on paper: warm, less saturated than PS.fire (which means "the lit circle" in UI) */
const FIRE_LIGHT = '#FFB47A';

export const SHORE = {
  fire: V3(0, 0, 0),
  /** the flame's heart above the sand (m) */
  flameY: 0.95,
  /** the brazier's rim height */
  rimY: 0.66,
  seaDir: V3(0, 0, -1),
  waterZ: -5.4,
  /** default lit circle radius on the sand */
  radius: 6.5,
  /** where the moon hangs (unit direction from the beach) */
  moonDir: V3(-0.42, 0.3, -1).normalize(),
  /** named places on the sand (feet positions). The line of warriors stands between the fire and the sea. */
  slots: {
    /** the line of warriors (left to right as seen from the land), YOU in the middle */
    line: [V3(-3.3, 0, -2.6), V3(-2.2, 0, -3.0), V3(-1.1, 0, -2.7), V3(0.05, 0, -3.1), V3(1.15, 0, -2.75), V3(2.25, 0, -3.05), V3(3.35, 0, -2.65)],
    you: V3(0.05, 0, -3.1),
    lookout: V3(-2.1, 0, -1.2),
    skeptic: V3(1.9, 0, -1.5),
    /** the skeptic plants his shield here (the waterline, inside the circle) */
    shield: V3(1.5, 0, -4.9),
    /** the waterline in front of the fire */
    water: V3(0, 0, -5.2),
    /** cards stand here (in the light, on the land side of the fire) */
    card: V3(0.9, 0, 1.4),
    cardL: V3(-1.4, 0, 1.6),
    /** a seat by the fire (outro) */
    seat: V3(1.25, 0, 0.55),
    /** where the circle's rim is, toward the sea and to the sides */
    edgeL: V3(-5.2, 0, -2.4),
    edgeR: V3(5.3, 0, -2.2),
  },
  /** named framings: pos, target, fov (landscape l / portrait p) */
  cams: {
    /** the wide beach: the fire in the foreground, the sea and the horizon beyond */
    wide: { l: { pos: V3(0.6, 1.55, 7.6), tgt: V3(-0.2, 1.4, -20), fov: 38 }, p: { pos: V3(0.4, 1.7, 9.4), tgt: V3(-0.1, 1.9, -20), fov: 58 } },
    /** low and close on the fire */
    fireClose: { l: { pos: V3(0.35, 0.82, 1.55), tgt: V3(0, 0.82, 0), fov: 34 }, p: { pos: V3(0.32, 0.9, 1.9), tgt: V3(0, 0.95, 0), fov: 50 } },
    /** the horizon over the water, from the line of warriors */
    horizon: { l: { pos: V3(0.2, 1.65, -2.2), tgt: V3(-8, 4.0, -500), fov: 26 }, p: { pos: V3(0.2, 1.7, -2.0), tgt: V3(-8, 6, -500), fov: 40 } },
    /** high over the beach, looking down at the circle */
    high: { l: { pos: V3(0, 26, 18), tgt: V3(0, 0, -3), fov: 40 }, p: { pos: V3(0, 32, 22), tgt: V3(0, 0, -3), fov: 58 } },
  },
};

export interface ShoreState {
  t: number;
  fire?: number;
  radius?: number;
  intensity?: number;
  flicker?: number;
  gutter?: number;
  sparks?: number;
  smoke?: number;
  moon?: number;
  /** the paper moon's disc in the sky (1); 0 takes the disc out and leaves its glow and its light, for a framing whose
   *  edge would cut it (9:16: the final chorus's wide and the outro; sweep 10 round 8) */
  moonDisc?: number;
  /** the faint sky fill on everything (HemisphereLight) multiplier (1); 0 = only fire and moon */
  fill?: number;
  sky?: number;
  stars?: number;
  sea?: number;
  ship?: { pos: THREE.Vector3; color: THREE.Color; intensity: number } | null;
  glade?: number;
  shadows?: boolean;
  /** the final's painted board (No. 08 final.ts only; leave unset everywhere else): the paper wave rows lie down flat
   *  under the board's codex-water paint as its ink spreads, i.e. within `front` m of the fire (on the sea's plane),
   *  over a `soft` m band; null/undefined = the rows stand as always */
  lay?: { front: number; soft: number } | null;
}

// ---------------------------------------------------------------- canvas art
function cv(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d', { willReadFrequently: true })!] as const;
}
function tex(c: HTMLCanvasElement, srgb = true, repeat = true) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 16;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.needsUpdate = true;
  return t;
}

/** amate: beaten bark fibres in a loose criss-cross mesh, tileable */
let AMATE: THREE.Texture | null = null;
function amateTexture(): THREE.Texture {
  if (AMATE) return AMATE;
  const S = 1024;
  const [c, g] = cv(S, S);
  g.fillStyle = '#B48D58';
  g.fillRect(0, 0, S, S);
  // big blotches (the sheet's uneven thickness)
  for (let i = 0; i < 90; i++) {
    const x = h1(i * 3.1) * S;
    const y = h1(i * 7.7) * S;
    const r = 30 + h1(i * 1.3) * 120;
    for (const [ox, oy] of [[0, 0], [S, 0], [-S, 0], [0, S], [0, -S]]) {
      const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
      const dark = h1(i * 9.1) > 0.5;
      gr.addColorStop(0, dark ? 'rgba(90,60,30,0.16)' : 'rgba(235,205,150,0.16)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr;
      g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
    }
  }
  // fibres: long gently curving strands in two crossing families + a random scatter
  g.lineCap = 'round';
  for (let i = 0; i < 2600; i++) {
    const fam = i % 3;
    const base = fam === 0 ? 0.35 : fam === 1 ? -1.25 : h1(i * 5.3) * Math.PI;
    const ang = base + (h1(i * 2.7) - 0.5) * 0.7;
    const len = 30 + h1(i * 4.1) * 160;
    const x = h1(i * 1.9) * S;
    const y = h1(i * 8.3) * S;
    const dark = h1(i * 6.1);
    const col = dark < 0.45 ? `rgba(84,56,28,${0.12 + h1(i) * 0.25})` : dark < 0.8 ? `rgba(226,196,140,${0.12 + h1(i * 2) * 0.3})` : `rgba(60,38,18,${0.2 + h1(i * 3) * 0.3})`;
    g.strokeStyle = col;
    g.lineWidth = 0.6 + h1(i * 3.3) * 2.2;
    for (const [ox, oy] of [[0, 0], [S, 0], [-S, 0], [0, S], [0, -S], [S, S], [-S, -S], [S, -S], [-S, S]]) {
      g.beginPath();
      const bend = (h1(i * 7.1) - 0.5) * 0.9;
      for (let k = 0; k <= 8; k++) {
        const u = k / 8;
        const a = ang + bend * (u - 0.5);
        const px = x + ox + Math.cos(a) * len * (u - 0.5);
        const py = y + oy + Math.sin(a) * len * (u - 0.5);
        if (k) g.lineTo(px, py);
        else g.moveTo(px, py);
      }
      g.stroke();
    }
  }
  AMATE = tex(c);
  return AMATE;
}

/** one paper wave row: crests with codex curls, painted lines, a lace foam edge (tile = 1 crest pattern of 4) */
let ROW: THREE.Texture | null = null;
function rowTexture(): THREE.Texture {
  if (ROW) return ROW;
  const W = 2048;
  const H = 512;
  const [c, g] = cv(W, H);
  const crests = 4;
  const top = (x: number) => {
    const u = (x / W) * crests;
    const f = u - Math.floor(u);
    // a crest that rises slowly and breaks forward (codex water: a wave with a curl at its head)
    const shape = Math.pow(Math.sin(Math.PI * Math.min(1, f * 1.15)), 1.6) * (f < 0.87 ? 1 : 1 - (f - 0.87) / 0.13);
    return H * 0.42 - shape * H * 0.24;
  };
  // the body
  g.beginPath();
  g.moveTo(0, H);
  for (let x = 0; x <= W; x += 4) g.lineTo(x, top(x));
  g.lineTo(W, H);
  g.closePath();
  const grd = g.createLinearGradient(0, H * 0.15, 0, H);
  grd.addColorStop(0, '#5AA6C8');
  grd.addColorStop(0.35, PS.mayaBlue);
  grd.addColorStop(1, '#1C4F78');
  g.fillStyle = grd;
  g.fill();
  // painted current lines (codex water is drawn with parallel wavy lines)
  g.save();
  g.clip();
  g.strokeStyle = 'rgba(16,40,70,0.55)';
  g.lineWidth = 4;
  for (let k = 0; k < 7; k++) {
    g.beginPath();
    for (let x = 0; x <= W; x += 6) {
      const y = top(x) + 40 + k * 44 + Math.sin((x / W) * Math.PI * 2 * crests * 2 + k) * 7;
      if (x) g.lineTo(x, y);
      else g.moveTo(x, y);
    }
    g.stroke();
  }
  // jade beads / little shells along the water (the codex water glyph's circles)
  for (let i = 0; i < crests * 3; i++) {
    const x = ((i + 0.5) / (crests * 3)) * W;
    const y = top(x) + 120 + (i % 2) * 70;
    g.fillStyle = i % 2 ? '#E8E2CC' : '#7DC0B2';
    g.beginPath();
    g.arc(x, y, 9, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#122A44';
    g.lineWidth = 3;
    g.stroke();
  }
  g.restore();
  // the contour line along the top, then the curls
  g.strokeStyle = '#0E1A2A';
  g.lineWidth = 7;
  g.beginPath();
  for (let x = 0; x <= W; x += 4) (x ? g.lineTo(x, top(x)) : g.moveTo(x, top(x)));
  g.stroke();
  for (let i = 0; i < crests; i++) {
    const xh = ((i + 0.87) / crests) * W;
    const yh = top(xh - 2);
    // the curl: a spiral rolling forward at the crest's head, filled with foam
    g.beginPath();
    for (let k = 0; k <= 40; k++) {
      const a = -Math.PI / 2 + (k / 40) * Math.PI * 1.75;
      const r = 46 * (1 - (k / 40) * 0.72);
      const x = xh - 20 + Math.cos(a) * r;
      const y = yh + 46 + Math.sin(a) * r;
      if (k) g.lineTo(x, y);
      else g.moveTo(x, y);
    }
    g.fillStyle = '#EAF2F0';
    g.fill();
    g.lineWidth = 6;
    g.stroke();
  }
  // lace foam: a band of white along the crest with holes punched in it
  g.save();
  g.beginPath();
  g.moveTo(0, top(0) - 30);
  for (let x = 0; x <= W; x += 4) g.lineTo(x, top(x) - 22 + Math.sin(x * 0.11) * 3);
  for (let x = W; x >= 0; x -= 4) g.lineTo(x, top(x) + 26 + Math.sin(x * 0.07) * 6);
  g.closePath();
  g.fillStyle = '#F1EEE3';
  g.fill();
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 520; i++) {
    const x = h1(i * 2.3) * W;
    const y = top(x) - 10 + h1(i * 5.1) * 30;
    g.beginPath();
    g.arc(x, y, 2.5 + h1(i * 7.7) * 5, 0, Math.PI * 2);
    g.fill();
  }
  // scalloped lower edge of the lace
  for (let x = 0; x < W; x += 22) {
    g.beginPath();
    g.arc(x + 11, top(x + 11) + 30, 10, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
  // the lace's own contour (fine ink)
  g.strokeStyle = 'rgba(20,30,40,0.7)';
  g.lineWidth = 2.5;
  g.beginPath();
  for (let x = 0; x <= W; x += 4) (x ? g.lineTo(x, top(x) - 22 + Math.sin(x * 0.11) * 3) : g.moveTo(x, top(x) - 22));
  g.stroke();
  ROW = tex(c);
  ROW.wrapT = THREE.ClampToEdgeWrapping;
  return ROW;
}

/** the sea floor as seen from above: codex water lines and curls on indigo paper (tileable) */
let FLOOR: THREE.Texture | null = null;
function floorTexture(): THREE.Texture {
  if (FLOOR) return FLOOR;
  const S = 1024;
  const [c, g] = cv(S, S);
  g.fillStyle = '#163A5E';
  g.fillRect(0, 0, S, S);
  g.strokeStyle = 'rgba(120,180,210,0.35)';
  g.lineWidth = 5;
  for (let k = 0; k < 16; k++) {
    g.beginPath();
    for (let x = 0; x <= S; x += 8) {
      const y = (k + 0.5) * (S / 16) + Math.sin((x / S) * Math.PI * 2 * 4 + k * 1.3) * 9;
      if (x) g.lineTo(x, y);
      else g.moveTo(x, y);
    }
    g.stroke();
  }
  for (let i = 0; i < 26; i++) {
    const x = h1(i * 3.3) * S;
    const y = h1(i * 9.1) * S;
    g.strokeStyle = 'rgba(220,235,240,0.55)';
    g.lineWidth = 5;
    g.beginPath();
    for (let k = 0; k <= 30; k++) {
      const a = (k / 30) * Math.PI * 1.7;
      const r = 26 * (1 - k / 40);
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r;
      if (k) g.lineTo(px, py);
      else g.moveTo(px, py);
    }
    g.stroke();
  }
  FLOOR = tex(c);
  return FLOOR;
}

/** the coal bed: charcoal lumps (map) and the cracks between them that glow (emissive map) */
function emberTexture() {
  const S = 512;
  const [c, g] = cv(S, S);
  const [c2, g2] = cv(S, S);
  g.fillStyle = '#3A322C';
  g.fillRect(0, 0, S, S);
  g2.fillStyle = '#000';
  g2.fillRect(0, 0, S, S);
  for (let i = 0; i < 150; i++) {
    const x = h1(i * 3.7) * S;
    const y = h1(i * 5.9) * S;
    const r = 14 + h1(i * 1.1) * 30;
    g2.fillStyle = `rgba(255,${120 + Math.floor(h1(i * 2.2) * 110)},40,${0.5 + h1(i) * 0.5})`;
    g2.beginPath();
    g2.arc(x, y, r * 1.18, 0, Math.PI * 2);
    g2.fill();
  }
  for (let i = 0; i < 150; i++) {
    const x = h1(i * 3.7) * S;
    const y = h1(i * 5.9) * S;
    const r = 14 + h1(i * 1.1) * 30;
    g.fillStyle = `rgb(${30 + Math.floor(h1(i * 4.4) * 30)},${26 + Math.floor(h1(i * 4.4) * 22)},${24 + Math.floor(h1(i * 4.4) * 18)})`;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
    // the lumps themselves are dark: punch them out of the glow (only the cracks burn)
    g2.fillStyle = 'rgba(0,0,0,0.85)';
    g2.beginPath();
    g2.arc(x, y, r * 0.9, 0, Math.PI * 2);
    g2.fill();
  }
  return { map: tex(c, true, false), glow: tex(c2, true, false) };
}

/** the brazier's painted band (a stepped fret in cochineal and black on cream), wraps around */
function brazierTexture(): THREE.Texture {
  const [c, g] = cv(1024, 256);
  g.fillStyle = '#C07A44';
  g.fillRect(0, 0, 1024, 256);
  // burnished clay: soft streaks
  for (let i = 0; i < 60; i++) {
    g.fillStyle = `rgba(${h1(i) > 0.5 ? '255,220,170' : '90,40,20'},${0.04 + h1(i * 3) * 0.06})`;
    g.fillRect(h1(i * 7) * 1024, 0, 6 + h1(i * 2) * 30, 256);
  }
  g.fillStyle = '#E6D2A6';
  g.fillRect(0, 70, 1024, 116);
  g.fillStyle = PS.cochineal;
  g.fillRect(0, 60, 1024, 12);
  g.fillRect(0, 184, 1024, 12);
  g.strokeStyle = '#17110B';
  g.lineWidth = 9;
  g.lineJoin = 'miter';
  for (let i = 0; i < 8; i++) {
    const x = i * 128 + 14;
    g.beginPath();
    g.moveTo(x, 172);
    g.lineTo(x, 88);
    g.lineTo(x + 70, 88);
    g.lineTo(x + 70, 140);
    g.lineTo(x + 36, 140);
    g.lineTo(x + 36, 116);
    g.stroke();
    g.fillStyle = PS.cochineal;
    g.fillRect(x + 84, 100, 30, 60);
    g.strokeRect(x + 84, 100, 30, 60);
  }
  g.strokeStyle = 'rgba(20,12,6,0.85)';
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(0, 60);
  g.lineTo(1024, 60);
  g.moveTo(0, 196);
  g.lineTo(1024, 196);
  g.stroke();
  const t = tex(c);
  t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

// ---------------------------------------------------------------- shaders
const FLAME_VERT = /* glsl */ `
  uniform float uW, uH, uLean, uTime, uSeed;
  varying vec2 vUv;
  void main(){
    vUv = uv;
    vec3 c = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    vec3 toCam = cameraPosition - c; toCam.y = 0.0;
    vec3 fwd = normalize(toCam + vec3(1e-4));
    vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), fwd));
    float y = position.y * uH;
    float x = position.x * uW + uLean * pow(max(position.y, 0.0), 2.0) * uH * 0.3;
    vec3 wp = c + right * x + vec3(0.0, y, 0.0);
    gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
  }`;
const FLAME_FRAG = /* glsl */ `
  uniform float uTime, uSeed, uI, uCore;
  uniform vec3 uHot, uMid, uEdge;
  varying vec2 vUv;
  ${NOISE}
  float n2(vec2 p){ return vnoise(vec3(p, uSeed)); }
  float fbm2(vec2 p){ float a = 0.5, s = 0.0; for(int i = 0; i < 4; i++){ s += a * n2(p); p = p * 2.07 + 13.1; a *= 0.5; } return s; }
  void main(){
    float y = vUv.y;
    float x = (vUv.x - 0.5) * 2.0;
    float t = uTime;
    // the flame licks upward: noise scrolls up, faster near the top
    float n = fbm2(vec2(x * 1.8, y * 2.6 - t * 2.4));
    float m = fbm2(vec2(x * 3.6 + 7.0, y * 5.0 - t * 3.9));
    float w = mix(0.95, 0.12, pow(y, 0.85)) * smoothstep(-0.05, 0.16, y);
    float xd = x + (n - 0.5) * 0.9 * y;
    float d = abs(xd) / max(w, 1e-3);
    float body = 1.0 - smoothstep(0.42, 1.0, d + (m - 0.5) * 0.7 * y + y * y * 0.35);
    // tongues break off near the top
    body *= smoothstep(1.0, 0.55, y + (n - 0.5) * 0.5);
    if(body <= 0.002) discard;
    float core = (1.0 - smoothstep(0.0, 0.42, d)) * (1.0 - smoothstep(0.0, 0.42, y)) * uCore;
    vec3 col = mix(uEdge, uMid, smoothstep(0.0, 0.5, body));
    col = mix(col, uHot, core);
    gl_FragColor = vec4(col * body * uI, 1.0);
  }`;

const SKY_VERT = /* glsl */ `
  uniform mat4 uBaseView, uBaseProj;
  varying vec3 vDir;
  void main(){
    vDir = normalize(position);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    // the sky skips the lens jitter (it defocuses itself): drawn with the base camera, at infinity
    vec4 cp = uBaseProj * uBaseView * vec4(wp.xyz, 1.0);
    gl_Position = cp.xyww;
  }`;
const SKY_FRAG = /* glsl */ `
  uniform float uSky, uStars, uCoC, uFocus, uPxH, uFov, uTime, uMoonDisc;
  uniform vec3 uMoonDir, uZen, uHor, uMoonCol;
  varying vec3 vDir;
  ${NOISE}
  void main(){
    vec3 d = normalize(vDir);
    float el = d.y;
    // washed indigo paper: lighter at the horizon, watercolour blooms, fibres
    float wash = vnoise(d * 3.0) * 0.6 + vnoise(d * 7.0) * 0.4;
    float fib = vnoise(d * vec3(140.0, 900.0, 140.0)) * 0.5 + vnoise(d * 420.0) * 0.5;
    vec3 col = mix(uHor, uZen, smoothstep(-0.02, 0.42, el));
    col *= 0.86 + 0.28 * wash;
    col *= 0.95 + 0.08 * fib;
    // a faint glow round the moon
    float md = dot(d, uMoonDir);
    float mang = acos(clamp(md, -1.0, 1.0));
    col += uMoonCol * 0.05 * exp(-mang * 9.0) + uMoonCol * 0.012 * exp(-mang * 2.5);
    // pin-prick stars: holes in the paper with light behind. In focus they are crisp round points; as the
    // lens defocuses them they grow (energy-conserving) and, once a star's disc would outgrow its cell, fade
    // into the sky's average tone (never blocky bokeh)
    float pxAng = uFov / uPxH;
    float blurPx = uCoC / max(uFocus, 0.1);
    float stars = 0.0;
    float avg = 0.0;
    for(int L = 0; L < 2; L++){
      float cells = L == 0 ? 120.0 : 260.0;
      float dens = L == 0 ? 0.05 : 0.03;
      float cellAng = 1.0 / cells;
      float rad = max(1.15, blurPx * 0.5) * pxAng;
      float fade = 1.0 - smoothstep(0.12, 0.3, rad / cellAng);
      float r = min(rad, 0.3 * cellAng);
      vec3 q = d * cells;
      vec3 id = floor(q);
      float core = 1.15 * pxAng;
      for(int k = 0; k < 8; k++){
        vec3 o = vec3(float(k & 1), float((k >> 1) & 1), float((k >> 2) & 1));
        vec3 cid = id + o;
        float h = hash13(cid);
        if(h > dens) continue;
        vec3 sp = normalize(cid + vec3(hash13(cid + 1.7), hash13(cid + 3.1), hash13(cid + 5.3)));
        float a = acos(clamp(dot(sp, d), -1.0, 1.0));
        float b = (L == 0 ? 1.0 : 0.45) * (0.4 + 0.6 * hash13(cid + 9.9));
        float tw = 0.75 + 0.25 * sin(uTime * (1.5 + 3.0 * h) + h * 40.0);
        stars += fade * b * tw * (1.0 - smoothstep(r * 0.55, r, a)) * min(1.0, (core * core) / (r * r));
      }
      // the faded stars' light, spread evenly (what a defocused starfield averages to)
      avg += (1.0 - fade) * dens * (L == 0 ? 0.7 : 0.3) * 0.002;
    }
    float horizonFade = smoothstep(0.0, 0.08, el);
    col += vec3(0.85, 0.9, 1.0) * (stars * 4.0 + avg * 40.0) * uStars * horizonFade;
    // the moon: a cut paper disc, lit, with a soft halo; its edge defocuses too
    float mr = 0.015;
    float edge = max(pxAng * 1.2, blurPx * pxAng * 0.5);
    float disc = 1.0 - smoothstep(mr - edge, mr + edge, mang);
    float tex = 0.82 + 0.18 * vnoise(d * 600.0) - 0.1 * smoothstep(0.4, 0.8, vnoise(d * 160.0 + 3.0));
    col = mix(col, uMoonCol * 1.25 * tex, disc * uMoonDisc);
    // below the horizon the sky is hidden by the sea; keep it dark
    col *= mix(0.4, 1.0, smoothstep(-0.03, 0.0, el));
    gl_FragColor = vec4(col * uSky, 1.0);
  }`;

const SPARK_VERT = /* glsl */ `
  attribute float seed;
  uniform float uTime, uAmt, uFocus, uCoC, uPxH, uGut;
  uniform vec3 uOrigin;
  uniform mat4 uBaseView, uBaseProj;
  varying float vA; varying float vSoft; varying float vHeat;
  float h(float n){ return fract(sin(n * 127.1 + 311.7) * 43758.5453); }
  void main(){
    float life = 1.6 + 1.8 * h(seed * 3.1);
    float age = mod(uTime + seed * 17.0, life);
    float u = age / life;
    vec3 p = uOrigin + vec3((h(seed * 5.7) - 0.5) * 0.35, 0.0, (h(seed * 8.3) - 0.5) * 0.35);
    float rise = (1.4 + 2.4 * h(seed * 2.2)) * (1.0 - uGut * 0.5);
    p.y += rise * age - 0.18 * age * age;
    p.x += sin(age * (2.0 + 3.0 * h(seed)) + seed * 9.0) * 0.18 * age + (h(seed * 4.4) - 0.5) * 0.5 * age;
    p.z += cos(age * (1.7 + 2.0 * h(seed * 6.6)) + seed * 4.0) * 0.18 * age;
    vec4 mv = uBaseView * modelMatrix * vec4(p, 1.0);
    gl_Position = uBaseProj * mv;
    float z = max(0.2, -mv.z);
    float core = (0.9 + 1.3 * h(seed * 9.1)) * uPxH * 0.0016 / z;
    float coc = uCoC * abs(1.0 / z - 1.0 / uFocus);
    float size = max(core, coc);
    gl_PointSize = clamp(size, 1.0, 140.0);
    float fade = smoothstep(0.0, 0.06, u) * (1.0 - smoothstep(0.45, 1.0, u));
    vA = fade * uAmt * clamp((core * core) / (size * size), 0.02, 1.0) * step(h(seed * 12.7), 0.92 - uGut * 0.4);
    vSoft = clamp(coc / max(size, 1.0), 0.0, 1.0);
    vHeat = 1.0 - u;
    if(z < 0.3) vA = 0.0;
  }`;
const SPARK_FRAG = /* glsl */ `
  varying float vA; varying float vSoft; varying float vHeat;
  void main(){
    vec2 c = gl_PointCoord - 0.5; float r = length(c) * 2.0; if(r > 1.0) discard;
    float fall = mix(1.0 - r * r, 0.85 + 0.15 * smoothstep(0.7, 0.98, r), vSoft) * (1.0 - smoothstep(0.9, 1.0, r));
    vec3 col = mix(vec3(1.0, 0.32, 0.06), vec3(1.0, 0.82, 0.45), vHeat);
    gl_FragColor = vec4(col * vA * fall * 6.0, 1.0);
  }`;

const SMOKE_VERT = /* glsl */ `
  uniform float uTime, uSeed, uSize;
  uniform vec3 uOrigin;
  varying vec2 vUv; varying float vU;
  float h(float n){ return fract(sin(n * 127.1 + 311.7) * 43758.5453); }
  void main(){
    vUv = uv;
    float life = 5.5;
    float age = mod(uTime * (0.9 + 0.2 * h(uSeed)) + uSeed * 3.7, life);
    float u = age / life; vU = u;
    vec3 c = uOrigin + vec3(sin(uSeed * 3.0 + age * 0.4) * 0.3 * u + u * 0.9, 0.2 + age * 0.55, cos(uSeed * 2.0) * 0.2 * u - u * 0.4);
    vec3 toCam = normalize(cameraPosition - c);
    vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), toCam));
    vec3 up = cross(toCam, right);
    float s = uSize * (0.5 + 1.8 * u);
    vec3 wp = c + (right * position.x + up * position.y) * s;
    gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
  }`;
const SMOKE_FRAG = /* glsl */ `
  uniform float uTime, uSeed, uAmt, uFireI;
  varying vec2 vUv; varying float vU;
  ${NOISE}
  void main(){
    vec2 p = vUv - 0.5;
    float r = length(p) * 2.0;
    float n = vnoise(vec3(p * 3.0 + uSeed, uTime * 0.2)) * 0.6 + vnoise(vec3(p * 7.0, uTime * 0.3 + uSeed)) * 0.4;
    float a = (1.0 - smoothstep(0.2, 1.0, r + (n - 0.5) * 0.6)) * smoothstep(0.0, 0.15, vU) * (1.0 - smoothstep(0.4, 1.0, vU));
    a *= 0.28 * uAmt;
    if(a < 0.003) discard;
    // lit from below by the fire, fading to cool grey
    vec3 col = mix(vec3(0.9, 0.42, 0.14) * uFireI * 0.35, vec3(0.05, 0.05, 0.06), smoothstep(0.0, 0.45, vU));
    gl_FragColor = vec4(col, a);
  }`;

/** paper wave material: standard lighting + a translucent back-glow + glades of the moon, the fire, the ship */
function waveMaterial(map: THREE.Texture, env: THREE.Texture, U: Record<string, THREE.IUniform>) {
  const m = new THREE.MeshStandardMaterial({ map, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.92, metalness: 0, envMap: env, envMapIntensity: 0.015 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP;\nuniform vec2 uLayC; uniform float uLayFront, uLaySoft;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        // (No. 08's final only) the row lies down flat where the board's paint has spread over it
        if (uLayFront > 0.0) {
          vec3 lw = (modelMatrix * vec4(transformed, 1.0)).xyz;
          float lf = 1.0 - smoothstep(uLayFront - uLaySoft, uLayFront, length(lw.xz - uLayC));
          transformed.y = mix(transformed.y, -0.02, lf);
        }`,
      )
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vWP;
        uniform vec3 uMoonDir, uMoonCol, uFirePos, uFireCol, uShipPos, uShipCol, uRowTint;
        uniform float uGlade, uFireR;
        ${NOISE}`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        diffuseColor.rgb *= uRowTint;
        float crest = smoothstep(0.55, 0.78, vMapUv.y);
        float fib = vnoise(vWP * vec3(14.0, 60.0, 14.0));
        diffuseColor.rgb *= 0.93 + 0.1 * fib;`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        /* glsl */ `#include <emissivemap_fragment>
        {
          vec3 V = normalize(vWP - cameraPosition);
          vec3 R = reflect(V, vec3(0.0, 1.0, 0.0));
          // the moon's glade: a column of silver on the crests under the moon
          float mg = pow(max(dot(R, uMoonDir), 0.0), 220.0) * 1.6 + pow(max(dot(R, uMoonDir), 0.0), 26.0) * 0.06;
          // thin paper glows when the moon is behind it
          float trans = crest * 0.05;
          totalEmissiveRadiance += uMoonCol * (mg * crest + trans) * uGlade * diffuseColor.rgb * 1.6;
          // the fire's warm glade on the near rows
          vec3 Lf = uFirePos - vWP; float df = length(Lf);
          float fg = pow(max(dot(R, Lf / df), 0.0), 60.0) * (1.0 - smoothstep(uFireR * 0.8, uFireR * 2.2, df));
          totalEmissiveRadiance += uFireCol * fg * crest * uGlade * 0.6;
          // the ship's cold glade
          vec3 Ls = uShipPos - vWP; float ds = length(Ls);
          float sg = pow(max(dot(R, Ls / ds), 0.0), 90.0) * 1.2 + pow(max(dot(R, Ls / ds), 0.0), 14.0) * 0.015;
          totalEmissiveRadiance += uShipCol * sg * crest * uGlade;
        }`,
      );
  };
  m.customProgramCacheKey = () => 'ps-shore-wave';
  return m;
}

// ---------------------------------------------------------------- the shore
interface Row {
  mesh: THREE.Mesh;
  z: number;
  phase: number;
  amp: number;
}

export class PsShore {
  readonly group = new THREE.Group();
  readonly fire: THREE.PointLight;
  readonly moonLight: THREE.DirectionalLight;
  readonly hemi: THREE.HemisphereLight;
  private sky: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  private rows: Row[] = [];
  private flames: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>[] = [];
  private sparks: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private smoke: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>[] = [];
  private coals: THREE.Mesh<THREE.CircleGeometry, THREE.MeshStandardMaterial>;
  private waveU: Record<string, THREE.IUniform>;
  private rowMats: THREE.MeshStandardMaterial[] = [];
  /** the crumpled amate sand (read-only outside: the final's painted board follows its surface) */
  readonly sand: THREE.Mesh;
  private lens: Cinema['lensUniforms'];

  constructor(cin: Cinema, o: { shadows?: boolean; rows?: number; sparks?: number } = {}) {
    const env = cin.envMap;
    this.lens = cin.lensUniforms;
    // ---- sand: a crumpled sheet of amate
    const sandG = new THREE.PlaneGeometry(440, 174, 220, 120);
    sandG.rotateX(-Math.PI / 2);
    sandG.translate(0, 0, 73);
    const pos = sandG.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const r = Math.hypot(x, z);
      // gentle crumples and dunes, flat round the fire, sloping under the water
      let y = (nz(x * 0.35, 1) * nz(z * 0.31, 2) * 0.09 + nz(x * 0.08 + 3, 3) * nz(z * 0.07, 4) * 0.35) * smooth((r - 1.6) / 4);
      const wz = this.waterZ(x);
      if (z < wz + 1.2) y -= smooth((wz + 1.2 - z) / 6) * 0.5;
      y += Math.max(0, z - 14) * 0.012;
      pos.setY(i, y);
    }
    sandG.computeVertexNormals();
    const amate = amateTexture();
    const sandMap = amate.clone();
    sandMap.repeat.set(440 / 3.2, 174 / 3.2);
    sandMap.needsUpdate = true;
    const sandM = new THREE.MeshStandardMaterial({ map: sandMap, color: new THREE.Color('#D9CDB4'), roughness: 0.96, metalness: 0, envMap: env, envMapIntensity: 0.012 });
    const sandU = { uWaterZ: { value: SHORE.waterZ } };
    sandM.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, sandU);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vWP;\nuniform float uWaterZ;\n${NOISE}`)
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
          {
            // from far away (a high crane) the fibres would alias into noise: fade them to the paper's average
            // tone as a pixel's footprint on the sand grows
            float fp = length(fwidth(vWP.xz));
            vec3 avgC = texture2D(map, vMapUv, 12.0).rgb * diffuse;
            diffuseColor.rgb = mix(diffuseColor.rgb, avgC, smoothstep(0.035, 0.18, fp));
            // the wet band at the waterline: darker, a little glossy; a second, coarser fibre scale
            float wz = uWaterZ + sin(vWP.x * 0.32) * 0.35 + sin(vWP.x * 0.9 + 1.0) * 0.12;
            float wet = smoothstep(wz + 1.4, wz + 0.1, vWP.z);
            diffuseColor.rgb *= mix(1.0, 0.55, wet);
            float big = vnoise(vWP * 0.6) * 0.6 + mix(vnoise(vWP * 2.1), 0.5, smoothstep(0.1, 0.4, fp)) * 0.4;
            diffuseColor.rgb *= 0.86 + 0.24 * big;
            // amate is a muted ochre: pull the paper's saturation down a little
            float lum = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15));
            diffuseColor.rgb = mix(vec3(lum), diffuseColor.rgb, 0.78);
          }`,
        )
        .replace(
          '#include <aomap_fragment>',
          `#include <aomap_fragment>
          {
            // the sand by the brazier saturates gently instead of burning out
            vec3 dd = reflectedLight.directDiffuse;
            float m = max(max(dd.r, dd.g), dd.b);
            float mm = m > 0.36 ? 0.36 + (m - 0.36) / (1.0 + (m - 0.36) / 0.4) : m;
            reflectedLight.directDiffuse = dd * (mm / max(m, 1e-5));
          }`,
        );
    };
    sandM.customProgramCacheKey = () => 'ps-shore-sand';
    this.sand = new THREE.Mesh(sandG, sandM);
    this.sand.receiveShadow = true;
    this.group.add(this.sand);

    // ---- sea floor (reads from above), then the rows of paper waves
    const floorMap = floorTexture().clone();
    floorMap.repeat.set(3200 / 7, 1600 / 7);
    floorMap.needsUpdate = true;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(3200, 1600), new THREE.MeshStandardMaterial({ map: floorMap, color: new THREE.Color('#7FA0C4'), roughness: 0.95, metalness: 0, envMap: env, envMapIntensity: 0.01 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, -0.12, -806);
    floor.receiveShadow = true;
    this.group.add(floor);
    this.waveU = {
      uMoonDir: { value: SHORE.moonDir.clone() },
      uMoonCol: { value: new THREE.Color(PS.moon) },
      uFirePos: { value: V3(0, SHORE.flameY, 0) },
      uFireCol: { value: new THREE.Color(PS.fire) },
      uFireR: { value: SHORE.radius },
      uShipPos: { value: V3(0, 5, -800) },
      uShipCol: { value: new THREE.Color(0, 0, 0) },
      uGlade: { value: 1 },
      uLayC: { value: new THREE.Vector2(SHORE.fire.x, SHORE.fire.z) },
      uLayFront: { value: -1 },
      uLaySoft: { value: 1 },
    };
    const rowMap = rowTexture();
    const nRows = o.rows ?? 26;
    for (let i = 0; i < nRows; i++) {
      const u = i / (nRows - 1);
      // rows bunch up toward the horizon
      const z = SHORE.waterZ - 0.4 - (Math.pow(1.19, i) - 1) * 1.55;
      const width = 40 + Math.abs(z) * 2.4;
      const height = 0.55 + Math.abs(z) * 0.012;
      const map = rowMap.clone();
      const tile = (7 + Math.abs(z) * 0.06) * (0.75 + 0.5 * h1(i * 5.3));
      map.repeat.set(width / tile, 1);
      map.offset.set(h1(i * 3.3), 0);
      map.needsUpdate = true;
      const tint = new THREE.Color().lerpColors(new THREE.Color(1.05, 1.05, 1.05), new THREE.Color(0.38, 0.45, 0.62), Math.pow(u, 0.7));
      const U = { ...this.waveU, uRowTint: { value: tint } };
      const mat = waveMaterial(map, env, U);
      this.rowMats.push(mat);
      const g = new THREE.PlaneGeometry(width, height, 64, 1);
      g.translate(0, height / 2 - 0.02, 0);
      const mesh = new THREE.Mesh(g, mat);
      mesh.position.set((h1(i * 7.1) - 0.5) * 6, 0, z);
      mesh.receiveShadow = i < 8;
      mesh.castShadow = false;
      this.group.add(mesh);
      this.rows.push({ mesh, z, phase: h1(i * 1.9) * Math.PI * 2, amp: 1 - u * 0.6 });
    }

    // ---- the sky
    const skyU = {
      ...cin.lensUniforms,
      uSky: { value: 1 },
      uStars: { value: 1 },
      uMoonDisc: { value: 1 },
      uFov: { value: 0.6 },
      uTime: { value: 0 },
      uMoonDir: { value: SHORE.moonDir.clone() },
      uZen: { value: new THREE.Color('#05081A') },
      uHor: { value: new THREE.Color('#1B2A52') },
      uMoonCol: { value: new THREE.Color('#E9E2C8') },
    };
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1800, 64, 32), new THREE.ShaderMaterial({ uniforms: skyU, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false }));
    this.sky.frustumCulled = false;
    this.sky.renderOrder = -10;
    this.group.add(this.sky);

    // ---- the brazier: painted clay on three stones, coals inside
    const prof: THREE.Vector2[] = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.17, 0.0),
      new THREE.Vector2(0.19, 0.04),
      new THREE.Vector2(0.13, 0.12),
      new THREE.Vector2(0.12, 0.2),
      new THREE.Vector2(0.18, 0.3),
      new THREE.Vector2(0.3, 0.46),
      new THREE.Vector2(0.36, 0.6),
      new THREE.Vector2(0.38, 0.66),
      new THREE.Vector2(0.35, 0.665),
      new THREE.Vector2(0.32, 0.6),
      new THREE.Vector2(0.24, 0.5),
      new THREE.Vector2(0.0, 0.48),
    ];
    const bowlG = new THREE.LatheGeometry(prof, 72);
    const bowlM = new THREE.MeshStandardMaterial({ map: brazierTexture(), roughness: 0.7, metalness: 0, envMap: env, envMapIntensity: 0.04 });
    const bowl = new THREE.Mesh(bowlG, bowlM);
    bowl.castShadow = false;
    bowl.receiveShadow = true;
    this.group.add(bowl);
    const stoneM = new THREE.MeshStandardMaterial({ color: new THREE.Color('#5E574E'), roughness: 0.95, envMap: env, envMapIntensity: 0.015, flatShading: true });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.4;
      const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.12 + h1(i) * 0.06, 0), stoneM);
      s.position.set(Math.cos(a) * 0.32, 0.05, Math.sin(a) * 0.32);
      s.rotation.set(h1(i * 2) * 3, h1(i * 3) * 3, 0);
      s.scale.set(1, 0.6, 1);
      s.castShadow = false;
      s.receiveShadow = true;
      this.group.add(s);
    }
    const emb = emberTexture();
    this.coals = new THREE.Mesh(new THREE.CircleGeometry(0.3, 40), new THREE.MeshStandardMaterial({ map: emb.map, color: new THREE.Color('#2A2420'), roughness: 1, emissive: new THREE.Color(PS.ember), emissiveMap: emb.glow, emissiveIntensity: 0, envMap: env, envMapIntensity: 0.01 }));
    this.coals.rotation.x = -Math.PI / 2;
    this.coals.position.y = 0.6;
    this.group.add(this.coals);
    // flames: four crossed tongues
    const fp = new THREE.PlaneGeometry(1, 1, 1, 1);
    fp.translate(0, 0.5, 0);
    const flameDefs = [
      { x: 0, z: 0, w: 0.36, h: 1.05, seed: 1.3 },
      { x: 0.09, z: 0.05, w: 0.24, h: 0.8, seed: 4.1 },
      { x: -0.1, z: -0.04, w: 0.26, h: 0.72, seed: 7.7 },
      { x: 0.02, z: -0.09, w: 0.18, h: 0.95, seed: 11.9 },
    ];
    for (const f of flameDefs) {
      const m = new THREE.ShaderMaterial({
        uniforms: {
          uW: { value: f.w },
          uH: { value: f.h },
          uLean: { value: 0 },
          uTime: { value: 0 },
          uSeed: { value: f.seed },
          uI: { value: 1 },
          uCore: { value: 1 },
          uHot: { value: new THREE.Color(1.0, 0.86, 0.55).multiplyScalar(2.3) },
          uMid: { value: new THREE.Color(PS.fire).multiplyScalar(1.25) },
          uEdge: { value: new THREE.Color(PS.ember).multiplyScalar(1.2) },
        },
        vertexShader: FLAME_VERT,
        fragmentShader: FLAME_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const mesh = new THREE.Mesh(fp, m);
      mesh.position.set(f.x, 0.58, f.z);
      mesh.frustumCulled = false;
      mesh.renderOrder = 6;
      this.flames.push(mesh);
      this.group.add(mesh);
    }
    // sparks
    const ns = o.sparks ?? 90;
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(ns * 3), 3));
    const seeds = new Float32Array(ns);
    for (let i = 0; i < ns; i++) seeds[i] = i + 0.37;
    sg.setAttribute('seed', new THREE.BufferAttribute(seeds, 1));
    this.sparks = new THREE.Points(
      sg,
      new THREE.ShaderMaterial({
        uniforms: { ...cin.lensUniforms, uTime: { value: 0 }, uAmt: { value: 1 }, uGut: { value: 0 }, uOrigin: { value: V3(0, 0.85, 0) } },
        vertexShader: SPARK_VERT,
        fragmentShader: SPARK_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.sparks.frustumCulled = false;
    this.group.add(this.sparks);
    // smoke
    const smp = new THREE.PlaneGeometry(1, 1);
    for (let i = 0; i < 6; i++) {
      const m = new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 }, uSeed: { value: i * 0.917 + 0.3 }, uSize: { value: 0.9 }, uAmt: { value: 1 }, uFireI: { value: 1 }, uOrigin: { value: V3(0, 1.1, 0) } },
        vertexShader: SMOKE_VERT,
        fragmentShader: SMOKE_FRAG,
        transparent: true,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(smp, m);
      mesh.frustumCulled = false;
      mesh.renderOrder = 4;
      this.smoke.push(mesh);
      this.group.add(mesh);
    }

    // ---- lights
    this.fire = new THREE.PointLight(new THREE.Color(FIRE_LIGHT), 19, SHORE.radius, 1.35);
    this.fire.position.set(0, SHORE.flameY, 0);
    this.fire.castShadow = o.shadows ?? true;
    this.fire.shadow.mapSize.set(1024, 1024);
    this.fire.shadow.camera.near = 0.08;
    this.fire.shadow.camera.far = 40;
    this.fire.shadow.bias = -0.0008;
    this.fire.shadow.normalBias = 0.02;
    this.fire.shadow.radius = 3;
    this.group.add(this.fire);
    this.moonLight = new THREE.DirectionalLight(new THREE.Color(PS.moon), 0.25);
    this.moonLight.position.copy(SHORE.moonDir).multiplyScalar(-60).setY(40);
    this.moonLight.target.position.set(0, 0, -20);
    this.group.add(this.moonLight, this.moonLight.target);
    this.hemi = new THREE.HemisphereLight(new THREE.Color('#2A3D6E'), new THREE.Color('#000000'), 0.06);
    this.group.add(this.hemi);
  }

  /** the waterline's z at x */
  waterZ(x: number) {
    return SHORE.waterZ + Math.sin(x * 0.32) * 0.35 + Math.sin(x * 0.9 + 1.0) * 0.12;
  }
  flameHeart() {
    return V3(0, SHORE.flameY, 0);
  }
  flameTop() {
    return V3(0, SHORE.flameY + 0.5, 0);
  }

  update(cin: Cinema, s: ShoreState) {
    const t = s.t;
    // the sea floor and the horizon lie far beyond the default far plane
    if (cin.camera.far < 2600) cin.camera.far = 2600;
    const fireAmt = clamp01(s.fire ?? 1);
    const gut = clamp01(s.gutter ?? 0);
    const fl = (s.flicker ?? 1) * (1 + gut * 1.6);
    // flicker: a few octaves; when guttering it dips hard
    const fk = 1 + fl * (0.16 * nz(t * 7.3, 1) + 0.09 * nz(t * 15.1, 2) + 0.05 * nz(t * 29.7, 3)) - gut * Math.max(0, nz(t * 3.1, 4)) * 0.45;
    const flame = smooth(fireAmt * 1.4 - 0.25) * (1 - gut * 0.55);
    const glowA = fireAmt;
    // ---- the light: the lit circle (cutoff = radius; decay keeps a felt edge)
    const R = (s.radius ?? SHORE.radius) * (1 - gut * 0.45) * lerp(0.45, 1, smooth(fireAmt));
    this.fire.distance = Math.max(0.5, R);
    this.fire.intensity = 19 * (s.intensity ?? 1) * Math.max(Math.pow(glowA, 1.6), glowA * 0.22) * Math.max(0.2, fk) * (1 - gut * 0.4);
    this.fire.visible = this.fire.intensity > 0.01;
    this.fire.position.set(nz(t * 5.1, 7) * 0.035 * fl, SHORE.flameY * lerp(0.75, 1, flame) + nz(t * 6.3, 8) * 0.03 * fl, nz(t * 4.7, 9) * 0.035 * fl);
    this.fire.castShadow = (s.shadows ?? true) && this.fire.visible;
    // ---- flames, coals, sparks, smoke
    this.flames.forEach((f, i) => {
      const u = f.material.uniforms;
      u.uTime.value = t * (1 + i * 0.07);
      u.uI.value = flame * Math.max(0.3, fk);
      u.uCore.value = flame;
      u.uLean.value = nz(t * 0.9, 10 + i) * 0.25 * fl;
      f.visible = flame > 0.01;
      f.scale.y = lerp(0.35, 1, flame) * (1 + 0.08 * nz(t * 6 + i, 11));
    });
    this.coals.material.emissiveIntensity = 4.5 * Math.pow(fireAmt, 0.7) * (0.85 + 0.15 * fk);
    const sp = this.sparks.material.uniforms;
    sp.uTime.value = t;
    sp.uAmt.value = (s.sparks ?? 1) * flame;
    sp.uGut.value = gut;
    this.sparks.visible = sp.uAmt.value > 0.01;
    for (const m of this.smoke) {
      m.material.uniforms.uTime.value = t;
      m.material.uniforms.uAmt.value = (s.smoke ?? 1) * (0.4 + 0.6 * fireAmt);
      m.material.uniforms.uFireI.value = flame;
    }
    // ---- moon, hemi
    this.moonLight.intensity = 0.22 * (s.moon ?? 1);
    this.hemi.intensity = 0.05 * (s.moon ?? 1) * (s.fill ?? 1);
    // ---- waves rock on their own phases
    const sea = s.sea ?? 1;
    for (const r of this.rows) {
      const ph = t * 0.9 + r.phase;
      r.mesh.rotation.x = Math.sin(ph) * 0.07 * r.amp * sea;
      r.mesh.position.y = Math.sin(ph * 0.8 + 1.3) * 0.05 * r.amp * sea - 0.03;
      r.mesh.position.x += 0; // (drift lives in the texture offset)
      const mat = r.mesh.material as THREE.MeshStandardMaterial;
      if (mat.map) mat.map.offset.x = h1(r.z) + Math.sin(t * 0.25 + r.phase) * 0.03 * sea;
    }
    this.waveU.uGlade.value = s.glade ?? 1;
    this.waveU.uLayFront.value = s.lay ? Math.max(s.lay.front, 0.001) : -1;
    this.waveU.uLaySoft.value = s.lay ? Math.max(s.lay.soft, 0.01) : 1;
    (this.waveU.uFirePos.value as THREE.Vector3).copy(this.fire.position);
    (this.waveU.uFireCol.value as THREE.Color).set(PS.fire).multiplyScalar(flame * 1.2);
    this.waveU.uFireR.value = R;
    if (s.ship) {
      (this.waveU.uShipPos.value as THREE.Vector3).copy(s.ship.pos);
      (this.waveU.uShipCol.value as THREE.Color).copy(s.ship.color).multiplyScalar(Math.min(1.2, s.ship.intensity * 0.0015));
    } else (this.waveU.uShipCol.value as THREE.Color).setRGB(0, 0, 0);
    // ---- the sky follows the camera
    const su = this.sky.material.uniforms;
    su.uSky.value = s.sky ?? 1;
    su.uStars.value = s.stars ?? 1;
    su.uMoonDisc.value = s.moonDisc ?? 1;
    su.uTime.value = t;
    su.uFov.value = THREE.MathUtils.degToRad(cin.lens.fov);
    cin.camera.getWorldPosition(this.sky.position);
  }
}

/** pose the camera on a named framing (u blends from the framing toward `to` if given) */
export function shoreCam(cin: Cinema, name: keyof typeof SHORE.cams, o: { aperture?: number; focus?: number; dx?: THREE.Vector3Like } = {}) {
  const c = SHORE.cams[name][cin.portrait ? 'p' : 'l'];
  const pos = c.pos.clone();
  if (o.dx) pos.add(o.dx as THREE.Vector3);
  cin.shot(pos, c.tgt, { fov: c.fov, aperture: o.aperture ?? 0.01, focus: o.focus });
}

/** the night grade: deep blacks, warm highlights, a cool low end, grain */
export function gradeShore(cin: Cinema, o: Partial<{ exposure: number; warm: number; vignette: number; bloom: number; grain: number }> = {}) {
  const G = cin.grade;
  const w = o.warm ?? 1;
  G.exposure = o.exposure ?? 1.05;
  G.bloom = o.bloom ?? 0.42;
  G.bloomRadius = 0.85;
  G.halation = 0.35;
  G.vignette = o.vignette ?? 0.5;
  G.aberration = 0.5;
  G.grain = o.grain ?? 0.075;
  G.lift = [0.002, 0.004, 0.012];
  G.gamma = [1.0, 1.0, 1.03];
  G.gain = [1 + 0.04 * w, 1.0, 1 - 0.05 * w];
  G.saturation = 1.04;
  G.contrast = 1.08;
}
