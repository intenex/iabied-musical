import * as THREE from 'three';
import { art, cutPath, fitText, setFont, Cut, PBox, PAL, FAM, type RigU } from './v2-paper.ts';
import { V2 } from '../copy.ts';

/**
 * Verse 2 set 3: THIRTEEN HOURS (inside the library, after dark). A big 1960s
 * wall clock over a reading-room desk, venetian-blind light across the
 * wall, server cabinets in the dark at either side. The hands whirl through
 * thirteen hours; a flip counter rolls 00 → 13; a ring of master keys drops
 * onto the desk; HIJACKED slams across in red and the cabinets turn red.
 *
 * Local space: the wall at z = -1, the clock centred at CLK.centre, the
 * desk top at y = CLK.deskY, the camera looks down -z.
 */

const rnd = (s: number) => {
  const x = Math.sin(s * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

export const CLK = {
  centre: new THREE.Vector3(0, 4.7, -0.85),
  r: 1.9,
  deskY: 1.05,
  deskZ: 2.6,
  /** where the keys' tips land on the desk (they then tip back against the books) */
  keysRest: new THREE.Vector3(1.55, 1.05, 2.95),
  counter: new THREE.Vector3(0, 2.15, -0.8),
};

/**
 * The reading-room desk (sweep 7): the keys used to land standing on their tips, as if hung from an invisible hook,
 * on a dark desk. Now they land on the blotter in a banker's lamp's warm pool and tip back against a stack of library
 * books (`poseClock` in v2.ts: `KEYS_*`). Offsets are from `CLK.keysRest`.
 */
export const DESK = {
  /** the book stack: its front face this far behind the keys' tips (sets how far they lean: atan(behind / height)) */
  booksBehind: 0.5,
  /** the books' thicknesses, bottom up; their width and depth; a little turn on each so the stack isn't a block */
  bookH: [0.24, 0.19, 0.26, 0.2],
  bookW: 1.3,
  bookD: 0.74,
  bookTurn: [0.05, -0.07, 0.03, -0.11],
  /** the banker's lamp: x from the keys (16:9, 9:16), z from the keys,
   *  the card's size (its foot on the desk); both stand left of the keys, the callout to their right */
  lampDx: -2.05,
  lampDxP: -1.15,
  lampDz: -0.7,
  lampW: 1.5,
  lampH: 1.4,
  /** an open register on the blotter in the lamp's pool (its cream pages show the lamp's light): x from the lamp,
   *  z from the keys, its size (both pages), its turn. 16:9 keeps it at the back, between the lamp and the books, above
   *  the read-along; 9:16 lays it at the front, beside the lamp */
  ledger: { dx: 0.98, dz: -0.42, w: 0.86, d: 0.56, turn: -0.12 },
  ledgerP: { dx: 0.2, dz: 0.05, w: 1.15, d: 0.72, turn: -0.18 },
};
/** the master keys: the tip of the middle key from the ring's top, in the group's units before its scale (each key
 *  hangs with its bow's eye on the ring's band, `buildClock`) */
const RING_R = 0.257;
const KEY_EYE = 0.068;
export const KEYS_TIP = 0.31 + RING_R - KEY_EYE + 0.7;
export const KEYS_SCALE = 1.45;

export interface ClockSet {
  group: THREE.Group;
  hour: THREE.Group;
  minute: THREE.Group;
  second: THREE.Group;
  keys: THREE.Group;
  stamp: Cut;
  racks: PBox[];
  digits: Cut[];
  digitTex: THREE.Texture[];
  /** the banker's lamp (its shade's glow is the emission) and its bulb (local), for the rig's glow2 */
  lamp: Cut;
  bulb: THREE.Vector3;
  /** the stack's height: the keys lean on its top front edge */
  booksTop: number;
  /** a soft contact shade under the keys' tips on the blotter */
  contact: THREE.Mesh;
}

function wallArt() {
  return art(2048, 1152, (c, w, h) => {
    c.fillStyle = '#123433';
    c.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 40) {
      c.fillStyle = 'rgba(0,0,0,0.18)';
      c.fillRect(x, 0, 6, h);
    }
    // wainscot
    c.fillStyle = '#0b1f1f';
    c.fillRect(0, h * 0.78, w, h * 0.22);
    c.fillStyle = 'rgba(237,226,198,0.25)';
    c.fillRect(0, h * 0.78, w, 6);
  });
}

function faceArt() {
  return art(1024, 1024, (c, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const R = w / 2 - 4;
    c.fillStyle = PAL.cream;
    c.beginPath();
    c.arc(cx, cy, R, 0, Math.PI * 2);
    c.fill();
    // minute ticks
    c.fillStyle = PAL.ink;
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2;
      const big = i % 5 === 0;
      c.save();
      c.translate(cx, cy);
      c.rotate(a);
      c.fillRect(-(big ? 7 : 3), -R + 22, big ? 14 : 6, big ? 48 : 22);
      c.restore();
    }
    setFont(c, FAM.display, 900, 120, 0);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    for (let i = 1; i <= 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      c.fillText(String(i), cx + Math.sin(a) * R * 0.72, cy - Math.cos(a) * R * 0.72 + 6);
    }
  });
}

function ringArt() {
  return art(512, 512, (c, w, h) => {
    c.fillStyle = PAL.ink;
    c.beginPath();
    c.arc(w / 2, h / 2, w / 2 - 2, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = 'rgba(237,226,198,0.25)';
    c.lineWidth = 3;
    c.beginPath();
    c.arc(w / 2, h / 2, w / 2 - 14, 0, Math.PI * 2);
    c.stroke();
  });
}

function handArt(wpx: number, hpx: number, col: string, tail: number) {
  return art(wpx, hpx, (c, w, h) => {
    c.fillStyle = col;
    // pivot at (w/2, h - tail*h)
    const py = h * (1 - tail);
    cutPath(c, [[w / 2, 0], [w * 0.9, h * 0.18], [w * 0.62, py], [w * 0.7, h], [w * 0.3, h], [w * 0.38, py], [w * 0.1, h * 0.18]], 0.8, wpx + hpx);
    c.fill();
  });
}

function rackArt(front: boolean) {
  return art(256, 640, (c, w, h) => {
    c.fillStyle = '#0d0f10';
    c.fillRect(0, 0, w, h);
    if (!front) return;
    c.fillStyle = '#1a1e20';
    for (let y = 30; y < h - 30; y += 46) c.fillRect(18, y, w - 36, 36);
  });
}
function rackEmit() {
  return art(256, 640, (c, w, h) => {
    c.fillStyle = '#000';
    c.fillRect(0, 0, w, h);
    for (let y = 30; y < h - 30; y += 46)
      for (let x = 30; x < w - 40; x += 22) {
        if (rnd(x * 0.31 + y * 1.7) > 0.55) continue;
        c.fillStyle = '#ffffff';
        c.fillRect(x, y + 14, 8, 8);
      }
  });
}

function keyArt(seed: number) {
  // a brass skeleton key, bow at the top, bit at the bottom: a trefoil bow, a collar, a bevelled shank, a warded bit
  return art(240, 768, (c, w, h) => {
    const cx = w / 2;
    const r = 62;
    const by = 78;
    const shank = 22;
    c.fillStyle = PAL.mustard;
    // the bow: three lobes round a ring
    for (const a of [-Math.PI / 2, -Math.PI / 2 + 2.1, -Math.PI / 2 - 2.1]) {
      c.beginPath();
      c.arc(cx + Math.cos(a) * r * 0.48, by + Math.sin(a) * r * 0.48, r * 0.56, 0, Math.PI * 2);
      c.fill();
    }
    c.beginPath();
    c.arc(cx, by, r * 0.62, 0, Math.PI * 2);
    c.fill();
    // the collar and the shank
    c.fillRect(cx - 24, by + r * 0.85, 48, 16);
    c.fillRect(cx - 19, by + r * 0.85 + 20, 38, 10);
    c.fillRect(cx - shank / 2, by + r * 0.6, shank, h - by - r * 0.6 - 30);
    c.fillRect(cx - 17, h - 150, 34, 12);
    // the bit and its wards
    const bitTop = h - 120;
    c.beginPath();
    c.moveTo(cx + shank / 2 - 2, bitTop);
    c.lineTo(cx + shank / 2 + 64 + rnd(seed) * 18, bitTop);
    c.lineTo(cx + shank / 2 + 64 + rnd(seed) * 18, h - 18);
    c.lineTo(cx + shank / 2 - 2, h - 18);
    c.fill();
    c.globalCompositeOperation = 'destination-out';
    const cuts = 2 + Math.floor(rnd(seed + 3) * 2);
    for (let i = 0; i < cuts; i++) c.fillRect(cx + shank / 2 + 18 + i * 22, bitTop + 18 + rnd(seed + i * 1.7) * 40, 10, 40 + rnd(seed + i) * 30);
    // the bow's eye and the trefoil's three pierced holes
    c.beginPath();
    c.arc(cx, by, r * 0.3, 0, Math.PI * 2);
    c.fill();
    for (const a of [-Math.PI / 2, -Math.PI / 2 + 2.1, -Math.PI / 2 - 2.1]) {
      c.beginPath();
      c.arc(cx + Math.cos(a) * r * 0.62, by + Math.sin(a) * r * 0.62, r * 0.13, 0, Math.PI * 2);
      c.fill();
    }
    c.globalCompositeOperation = 'source-atop';
    // engraved brass: a lit bevel down the shank's left, a shaded right, a darker ring of wear round the bow
    c.fillStyle = 'rgba(255,236,170,0.55)';
    c.fillRect(cx - shank / 2, by + r * 0.6, 5, h - by - r * 0.6 - 30);
    c.fillStyle = 'rgba(70,40,0,0.5)';
    c.fillRect(cx + shank / 2 - 6, by + r * 0.6, 6, h - by - r * 0.6 - 30);
    c.strokeStyle = 'rgba(70,40,0,0.45)';
    c.lineWidth = 5;
    c.beginPath();
    c.arc(cx, by, r * 0.42, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = 'rgba(255,236,170,0.45)';
    c.lineWidth = 3;
    c.beginPath();
    c.arc(cx, by, r * 0.42, 3.6, 5.0);
    c.stroke();
    c.fillStyle = 'rgba(70,40,0,0.35)';
    c.fillRect(cx - 24, by + r * 0.85 + 13, 48, 3);
    c.globalCompositeOperation = 'source-over';
  });
}

/** library books for the stack: the spine (cloth with gilt bands, no title), the page edges, the boards */
const BOOK_CLOTH = ['#5a1d18', '#173c3a', '#7a5a1c', '#2a2440'];
function spineArt(i: number) {
  return art(512, 112, (c, w, h) => {
    c.fillStyle = BOOK_CLOTH[i % BOOK_CLOTH.length];
    c.fillRect(0, 0, w, h);
    for (let k = 0; k < 900; k++) {
      c.fillStyle = `rgba(0,0,0,${0.05 + 0.08 * rnd(k + i * 31)})`;
      c.fillRect(rnd(k * 1.3 + i) * w, rnd(k * 2.1 + i) * h, 2 + rnd(k) * 6, 1);
    }
    // gilt bands and a gilt panel where a title would be (blank: the room's books, not a message)
    c.fillStyle = '#c9a24a';
    for (const x of [26, 40, w - 46, w - 32]) c.fillRect(x, 8, 4, h - 16);
    c.strokeStyle = 'rgba(201,162,74,0.85)';
    c.lineWidth = 3;
    c.strokeRect(w * 0.3, h * 0.24, w * 0.4, h * 0.52);
    // worn, rounded edges
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(0,0,0,0.45)');
    g.addColorStop(0.18, 'rgba(255,240,210,0.08)');
    g.addColorStop(0.82, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.5)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  });
}
function pagesArt(i: number) {
  return art(256, 96, (c, w, h) => {
    c.fillStyle = BOOK_CLOTH[i % BOOK_CLOTH.length];
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#e4d6b2';
    c.fillRect(6, 12, w - 12, h - 24);
    for (let y = 14; y < h - 12; y += 3) {
      c.fillStyle = `rgba(120,96,60,${0.12 + 0.1 * rnd(y + i)})`;
      c.fillRect(6, y, w - 12, 1);
    }
  });
}
function boardArt(i: number) {
  return art(256, 160, (c, w, h) => {
    c.fillStyle = BOOK_CLOTH[i % BOOK_CLOTH.length];
    c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(0,0,0,0.3)';
    c.lineWidth = 3;
    c.strokeRect(14, 14, w - 28, h - 28);
  });
}

/** the banker's lamp as a cut-paper card: a brass foot and stem, a green glass shade, a pull chain (map + glow) */
function lampArt() {
  const W = 768;
  const H = 720;
  const shadeT = H * 0.16;
  const shadeB = H * 0.44;
  const shadeL = W * 0.06;
  const shadeR = W * 0.94;
  const shade = (c: CanvasRenderingContext2D) => {
    c.beginPath();
    c.moveTo(shadeL, shadeB);
    c.bezierCurveTo(shadeL + W * 0.02, shadeT - H * 0.02, shadeR - W * 0.02, shadeT - H * 0.02, shadeR, shadeB);
    c.lineTo(shadeR - W * 0.01, shadeB + 10);
    c.lineTo(shadeL + W * 0.01, shadeB + 10);
    c.closePath();
  };
  const map = art(W, H, (c) => {
    // the foot: a stepped brass plinth
    c.fillStyle = '#8a6420';
    cutPath(c, [[W * 0.24, H * 0.99], [W * 0.76, H * 0.99], [W * 0.72, H * 0.93], [W * 0.28, H * 0.93]], 1.2, 611);
    c.fill();
    c.fillStyle = '#a77a2a';
    c.fillRect(W * 0.32, H * 0.895, W * 0.36, H * 0.04);
    // the stem with a knuckle, and the yoke under the shade
    c.fillStyle = '#9c7226';
    c.fillRect(W * 0.488, H * 0.47, W * 0.024, H * 0.43);
    c.beginPath();
    c.arc(W * 0.5, H * 0.66, W * 0.03, 0, Math.PI * 2);
    c.fill();
    c.fillRect(W * 0.2, H * 0.455, W * 0.6, H * 0.018);
    c.fillRect(W * 0.2, H * 0.43, W * 0.018, H * 0.04);
    c.fillRect(W * 0.782, H * 0.43, W * 0.018, H * 0.04);
    c.fillStyle = 'rgba(255,230,160,0.5)';
    c.fillRect(W * 0.488, H * 0.47, 4, H * 0.43);
    // the shade: cased green glass, darker at its ends, a long sheen
    c.fillStyle = '#0f4d36';
    shade(c);
    c.fill();
    c.save();
    shade(c);
    c.clip();
    const g = c.createLinearGradient(shadeL, 0, shadeR, 0);
    g.addColorStop(0, 'rgba(0,0,0,0.45)');
    g.addColorStop(0.25, 'rgba(0,0,0,0)');
    g.addColorStop(0.75, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.5)');
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    c.fillStyle = 'rgba(190,240,210,0.35)';
    c.beginPath();
    c.ellipse(W * 0.42, shadeT + H * 0.07, W * 0.26, H * 0.022, -0.04, 0, Math.PI * 2);
    c.fill();
    c.restore();
    // the brass trim along the shade's lip, and its finial
    c.fillStyle = '#b58a35';
    c.fillRect(shadeL + 4, shadeB, shadeR - shadeL - 8, 10);
    c.beginPath();
    c.arc(W * 0.5, shadeT + 2, 12, 0, Math.PI * 2);
    c.fill();
    // the pull chain and its bead
    c.fillStyle = '#c29a48';
    for (let y = shadeB + 12; y < H * 0.62; y += 9) c.fillRect(W * 0.66 - 2, y, 4, 6);
    c.beginPath();
    c.arc(W * 0.66, H * 0.63, 8, 0, Math.PI * 2);
    c.fill();
  });
  const emit = art(W, H, (c) => {
    c.fillStyle = '#000';
    c.fillRect(0, 0, W, H);
    // the green glass lit from inside, brightest low down where the bulb is
    c.save();
    shade(c);
    c.clip();
    const g = c.createLinearGradient(0, shadeT, 0, shadeB);
    g.addColorStop(0, 'rgba(10,60,35,1)');
    g.addColorStop(1, 'rgba(40,150,90,1)');
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    c.restore();
    // the opal lining's bright lip, and the bulb's glare just under it
    c.fillStyle = 'rgb(255,226,170)';
    c.fillRect(shadeL + 10, shadeB + 2, shadeR - shadeL - 20, 6);
    const b = c.createRadialGradient(W * 0.5, shadeB + 14, 2, W * 0.5, shadeB + 14, W * 0.3);
    b.addColorStop(0, 'rgba(255,220,150,0.9)');
    b.addColorStop(0.3, 'rgba(255,190,110,0.25)');
    b.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = b;
    c.fillRect(0, shadeB + 10, W, H * 0.3);
  });
  return { map, emit };
}

/** the desk's front: walnut with two drawers and brass pulls (in shadow under the lamp, but not a void) */
function deskFrontArt() {
  return art(2048, 256, (c, w, h) => {
    c.fillStyle = '#2a190d';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) {
      c.fillStyle = `rgba(10,5,2,${0.12 + 0.18 * rnd(i * 3.1)})`;
      c.fillRect(0, rnd(i * 1.7) * h, w, 1 + rnd(i) * 2);
    }
    c.fillStyle = 'rgba(255,220,170,0.1)';
    c.fillRect(0, 0, w, 5);
    for (const x0 of [0.08, 0.56]) {
      const x = w * x0;
      const dw = w * 0.36;
      c.strokeStyle = 'rgba(0,0,0,0.6)';
      c.lineWidth = 6;
      c.strokeRect(x, h * 0.14, dw, h * 0.62);
      c.strokeStyle = 'rgba(255,220,170,0.1)';
      c.lineWidth = 2;
      c.strokeRect(x + 5, h * 0.14 + 5, dw - 10, h * 0.62 - 10);
      c.fillStyle = '#8a6420';
      c.fillRect(x + dw / 2 - 40, h * 0.42, 80, 12);
      c.fillStyle = 'rgba(255,230,160,0.4)';
      c.fillRect(x + dw / 2 - 40, h * 0.42, 80, 3);
    }
  });
}

/** the floor: dark oak boards (along the texture's v, i.e. toward the wall), staggered butt joints, a worn sheen */
function floorArt() {
  return art(1024, 640, (c, w, h) => {
    c.fillStyle = '#130e0a';
    c.fillRect(0, 0, w, h);
    const bw = w / 72;
    for (let i = 0; i < 72; i++) {
      const x = i * bw;
      c.fillStyle = `rgba(${34 + 10 * rnd(i)},${25 + 7 * rnd(i + 9)},${18 + 5 * rnd(i + 4)},${0.5 + 0.3 * rnd(i * 1.9)})`;
      c.fillRect(x, 0, bw - 1.5, h);
      c.fillStyle = 'rgba(0,0,0,0.55)';
      c.fillRect(x + bw - 1.5, 0, 1.5, h);
    }
  });
}

/** a register's page: cream, faint blue rules, a red margin (no words) */
function pageArt(left: boolean) {
  return art(384, 480, (c, w, h) => {
    c.fillStyle = '#d6c7a0';
    c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(70,110,160,0.35)';
    for (let y = 60; y < h - 20; y += 22) c.fillRect(18, y, w - 36, 2);
    c.fillStyle = 'rgba(200,50,31,0.5)';
    c.fillRect(left ? w - 70 : 60, 30, 2, h - 50);
    // the gutter's shade
    const g = c.createLinearGradient(left ? w : 0, 0, left ? w - 60 : 60, 0);
    g.addColorStop(0, 'rgba(90,60,30,0.45)');
    g.addColorStop(1, 'rgba(90,60,30,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  });
}

/** a soft dark ellipse: the contact shade under the keys' tips */
function contactArt() {
  return art(256, 128, (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(0,0,0,0.85)');
    g.addColorStop(0.45, 'rgba(0,0,0,0.4)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.setTransform(1, 0, 0, 0.5, 0, h / 4);
    c.fillStyle = g;
    c.fillRect(0, 0, w, h * 2);
  });
}

function stampArt() {
  return art(1600, 360, (c, w, h) => {
    c.fillStyle = PAL.red;
    cutPath(c, [[0, 20], [w - 30, 0], [w, h - 24], [24, h]], 3, 101);
    c.fill();
    c.fillStyle = PAL.cream;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const s = fitText(c, V2.clock.stamp, FAM.display, 900, w * 0.86, 300, 0.1);
    setFont(c, FAM.display, 900, s, 0.1);
    c.fillText(V2.clock.stamp, w / 2, h / 2 + 10);
  });
}

/** split-flap digit cards 0–9 (one texture each) */
function digitArt(d: string) {
  return art(256, 384, (c, w, h) => {
    c.fillStyle = '#141312';
    cutPath(c, [[6, 6], [w - 6, 6], [w - 6, h - 6], [6, h - 6]], 0.6, d.charCodeAt(0));
    c.fill();
    c.fillStyle = PAL.cream;
    setFont(c, FAM.display, 900, 330, 0);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(d, w / 2, h / 2 + 14);
    c.fillStyle = 'rgba(0,0,0,0.7)';
    c.fillRect(0, h / 2 - 3, w, 6);
  });
}

function deskArt() {
  return art(1024, 256, (c, w, h) => {
    c.fillStyle = '#3b2414';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) {
      c.fillStyle = `rgba(20,10,4,${0.15 + 0.2 * rnd(i)})`;
      c.fillRect(0, rnd(i * 2.3) * h, w, 1 + rnd(i) * 3);
    }
    // a green blotter
    c.fillStyle = '#1f4a3a';
    c.fillRect(w * 0.2, h * 0.15, w * 0.6, h * 0.7);
  });
}

/** landscape: the counter stands to the right of the clock; portrait: under it */
export function buildClock(U: RigU, portrait = false): ClockSet {
  if (portrait) {
    CLK.centre.set(0, 4.9, -0.85);
    CLK.counter.set(0, 2.25, -0.8);
    // the keys (and the books and lamp beside them) 0.4 right of r1's -0.3, so the lamp at the stack's left stays in
    // frame through the tilt (v2.ts CLOCK_DESK_X)
    CLK.keysRest.set(0.1, 1.05, 2.95);
  } else {
    CLK.keysRest.set(1.55, 1.05, 2.95);
    CLK.centre.set(-1.55, 4.75, -0.85);
    CLK.counter.set(2.75, 4.35, -0.8);
  }
  const group = new THREE.Group();
  const add = <T extends { mesh: THREE.Object3D }>(o: T, parent: THREE.Object3D = group) => {
    parent.add(o.mesh);
    return o;
  };
  add(new Cut(U, { w: 22, h: 12.4, map: wallArt(), anchor: 'bottom' })).at(0, 0, -1.05);
  // the reading room's floor: dark oak boards running to the wall (the blinds' stripes cross it in 9:16's foot)
  add(new Cut(U, { w: 22, h: 14, map: floorArt(), cast: false })).at(0, 0, 4, 0, -Math.PI / 2);
  // the clock: rim, face, hands
  const C = CLK.centre;
  add(new Cut(U, { w: CLK.r * 2.24, h: CLK.r * 2.24, map: ringArt() })).at(C.x, C.y, C.z - 0.06);
  add(new Cut(U, { w: CLK.r * 2, h: CLK.r * 2, map: faceArt() })).at(C.x, C.y, C.z);
  const mk = (w: number, h: number, col: string, tail: number, z: number) => {
    const g = new THREE.Group();
    g.position.set(C.x, C.y, C.z + z);
    const cut = new Cut(U, { w, h, map: handArt(128, 1024, col, tail) });
    cut.mesh.position.y = h * (0.5 - tail);
    g.add(cut.mesh);
    group.add(g);
    return g;
  };
  const hour = mk(0.36, 1.45, PAL.ink, 0.14, 0.06);
  const minute = mk(0.26, 2.05, PAL.ink, 0.12, 0.1);
  const second = mk(0.07, 2.1, PAL.red, 0.2, 0.14);
  add(new Cut(U, { w: 0.26, h: 0.26, map: art(64, 64, (c) => { c.fillStyle = PAL.red; c.beginPath(); c.arc(32, 32, 30, 0, Math.PI * 2); c.fill(); }) })).at(C.x, C.y, C.z + 0.17);
  // the flip counter under the clock: HH:MM in five cards
  const digitTex = '0123456789'.split('').map(digitArt);
  const colon = art(128, 384, (c, w, h) => { c.fillStyle = PAL.cream; c.fillRect(w / 2 - 18, h * 0.32, 36, 36); c.fillRect(w / 2 - 18, h * 0.6, 36, 36); });
  add(new Cut(U, { w: 3.7, h: 1.25, map: art(64, 64, (c) => ((c.fillStyle = '#070707'), c.fillRect(0, 0, 64, 64))) })).at(CLK.counter.x, CLK.counter.y, CLK.counter.z - 0.03);
  const digits: Cut[] = [];
  const xs = [-1.38, -0.72, 0, 0.72, 1.38];
  xs.forEach((x, i) => {
    if (i === 2) {
      add(new Cut(U, { w: 0.3, h: 1.0, map: colon })).at(CLK.counter.x + x, CLK.counter.y, CLK.counter.z);
      return;
    }
    const d = add(new Cut(U, { w: 0.6, h: 0.98, map: digitTex[0] }));
    d.at(CLK.counter.x + x, CLK.counter.y, CLK.counter.z);
    digits.push(d);
  });
  // server cabinets at either side, in the dark
  const racks: PBox[] = [];
  const front = rackArt(true);
  const sideM = rackArt(false);
  const em = rackEmit();
  for (const [x, z] of [
    [-6.4, 0.2],
    [-5.3, 0.6],
    [5.3, 0.6],
    [6.4, 0.2],
  ]) {
    const r = add(new PBox(U, { w: 1.0, h: 2.9, d: 1.0, maps: [sideM, sideM, sideM, sideM, front, sideM], emits: [null, null, null, null, em, null] }));
    r.at(x, 0, z);
    r.emitCol.value.setRGB(0.25, 0.5, 1.0);
    r.emitGain.value = 1.4;
    racks.push(r);
  }
  // the desk in the foreground: its top (the blotter), its front (drawers)
  add(new PBox(U, { w: 7.5, h: 0.12, d: 1.9, maps: deskArt() })).at(0, CLK.deskY - 0.12, CLK.deskZ);
  add(new Cut(U, { w: 7.5, h: CLK.deskY - 0.12, map: deskFrontArt(), anchor: 'bottom' })).at(0, 0, CLK.deskZ + 0.95);
  const R = CLK.keysRest;
  // the book stack the keys come to lean on (spines to the camera)
  const stackZ = R.z - DESK.booksBehind - DESK.bookD / 2;
  let y = CLK.deskY;
  DESK.bookH.forEach((bh, i) => {
    const pages = pagesArt(i);
    const board = boardArt(i);
    const b = add(new PBox(U, { w: DESK.bookW - 0.06 * (i % 2), h: bh, d: DESK.bookD - 0.04 * ((i + 1) % 2), maps: [pages, pages, board, board, spineArt(i), pages] }));
    // each book turned a little about its front edge's middle, so the spines stay flush where the keys rest
    b.at(R.x + 0.03 * Math.sin(i * 2.3), y, stackZ - Math.abs(DESK.bookTurn[i]) * 0.2, DESK.bookTurn[i]);
    // cloth and paper, not folded card: only a faint crease along the edges
    for (const m of b.mats) m.uniforms.uCrease.value = 0.22;
    y += bh;
  });
  const booksTop = y - CLK.deskY;
  // the banker's lamp beside them, its foot on the blotter
  const la = lampArt();
  const lampX = R.x + (portrait ? DESK.lampDxP : DESK.lampDx);
  const lamp = add(new Cut(U, { w: DESK.lampW, h: DESK.lampH, map: la.map, emit: la.emit, anchor: 'bottom', gloss: 0.2 }));
  lamp.at(lampX, CLK.deskY, R.z + DESK.lampDz);
  lamp.u.uEmitGain.value = 1.6;
  // the bulb just behind the card, under the shade (so the lamp's own face isn't flooded), leaning to the keys' side
  const bulb = new THREE.Vector3(lampX + (R.x - lampX) * 0.2, CLK.deskY + DESK.lampH * 0.5, R.z + DESK.lampDz - 0.04);
  // the open register in its pool: two pages rising a little to the gutter
  const LG = portrait ? DESK.ledgerP : DESK.ledger;
  const ledger = new THREE.Group();
  ledger.position.set(lampX + LG.dx, CLK.deskY + 0.004, R.z + LG.dz);
  ledger.rotation.y = LG.turn;
  group.add(ledger);
  for (const left of [true, false]) {
    const pg = new THREE.Group();
    pg.rotation.z = left ? -0.07 : 0.07;
    ledger.add(pg);
    const cut = new Cut(U, { w: LG.w / 2, h: LG.d, map: pageArt(left), anchor: left ? undefined : 'left', trans: 0.2 });
    // lying flat, the gutter at the group's origin
    cut.mesh.rotation.x = -Math.PI / 2;
    cut.mesh.position.x = left ? -LG.w / 4 : 0;
    pg.add(cut.mesh);
  }
  // the contact shade under the keys' tips
  const contact = new THREE.Mesh(
    new THREE.PlaneGeometry(0.9, 0.45),
    new THREE.MeshBasicMaterial({ map: contactArt(), transparent: true, depthWrite: false, opacity: 0, color: 0x000000 }),
  );
  contact.rotation.x = -Math.PI / 2;
  contact.position.set(R.x, CLK.deskY + 0.004, R.z - 0.06);
  contact.renderOrder = 1;
  group.add(contact);
  // the keys: a black ring, five brass keys (pivot at the ring's top)
  const keys = new THREE.Group();
  group.add(keys);
  add(new Cut(U, { w: 0.62, h: 0.62, map: art(256, 256, (c, w) => { c.strokeStyle = PAL.ink; c.lineWidth = 34; c.beginPath(); c.arc(w / 2, w / 2, w / 2 - 22, 0, Math.PI * 2); c.stroke(); c.strokeStyle = PAL.mustard; c.lineWidth = 20; c.stroke(); c.strokeStyle = 'rgba(255,240,200,0.7)'; c.lineWidth = 4; c.beginPath(); c.arc(w / 2, w / 2, w / 2 - 26, 3.6, 5.2); c.stroke(); }), gloss: 0.3 }), keys).at(0, -0.31, 0);
  for (let i = 0; i < 5; i++) {
    const k = add(new Cut(U, { w: 0.22, h: 0.7, map: keyArt(i + 1), anchor: 'top', gloss: 0.3 }), keys);
    const a = (i - 2) * 0.32;
    // threaded: the bow's eye sits on the ring's band, the keys alternate in front of and behind the ring
    const x = Math.sin(a) * 0.22;
    k.at(x, -0.31 - Math.sqrt(RING_R * RING_R - x * x) + KEY_EYE, (i % 2 ? -0.012 : 0.012) + i * 0.002, 0, 0, a * 0.8);
  }
  // a giant ring of keys (Saul Bass scale)
  keys.scale.setScalar(KEYS_SCALE);
  // the stamp
  // the stamp is a title card: self-lit (its own art as emission), barely touched by the room's light
  const sa = stampArt();
  const stamp = add(new Cut(U, { w: 6.4, h: 1.44, map: sa, emit: sa, cast: false }));
  stamp.u.uTint.value.setScalar(0.12);
  stamp.u.uEmitGain.value = 0.85;
  stamp.mesh.visible = false;
  return { group, hour, minute, second, keys, stamp, racks, digits, digitTex, lamp, bulb, booksTop, contact };
}
