import * as THREE from 'three';
import { art, cutPath, fitText, setFont, Cut, PBox, PAL, FAM, type RigU } from './v2-paper.ts';
import { V2 } from '../copy.ts';

/**
 * Verse 2 sets 1 and 2: the HUGGING FACE library (a grand 1960s library in
 * mustard and cream card at the end of a night street) and its loading door
 * seen in cutaway (outside alley | wall | the processing room inside).
 *
 * FACADE local space: the library front is centred on x = 0, the wall at
 * z ≈ -0.8, the street runs toward +z. 1 unit ≈ 1 m of a stage set; the
 * pawns stand ~0.45 tall here.
 */

const rnd = (s: number) => {
  const x = Math.sin(s * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

// ---------------------------------------------------------------- facade
export const FAC = {
  /** top of the steps */
  topY: 1.12,
  wallZ: -0.8,
  colZ: 0.25,
  /** the hero window (ANSWER KEY?) centre */
  bookWin: new THREE.Vector3(2.35, 5.05, -0.8),
  /** the frieze centre (HUGGING FACE) */
  frieze: new THREE.Vector3(0, 7.85, 0.4),
  /** the banner centre */
  banner: new THREE.Vector3(0, 6.15, 0.6),
  /** where the right-hand corner of the building is (the swarm turns here) */
  corner: new THREE.Vector3(7.3, 0, 0.6),
  /** the lamp halfway down the side alley */
  alleyLamp: new THREE.Vector3(9.6, 3.9, -6.5),
};

export interface Facade {
  group: THREE.Group;
  frieze: Cut;
  banner: Cut;
  book: Cut;
  bookRoom: Cut;
  lamps: Cut[];
  wall: Cut;
  side: Cut;
  ground: Cut;
}

function skyArt() {
  return art(2048, 1024, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#071416');
    g.addColorStop(0.55, '#0d2a2b');
    g.addColorStop(1, '#174443');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    // stars
    for (let i = 0; i < 160; i++) {
      const x = rnd(i * 3.1) * w;
      const y = rnd(i * 7.7) * h * 0.6;
      c.fillStyle = `rgba(237,226,198,${0.25 + 0.5 * rnd(i * 1.3)})`;
      c.fillRect(x, y, 2 + rnd(i) * 2, 2 + rnd(i) * 2);
    }
    // cut-paper cloud strips
    c.fillStyle = '#0a1f20';
    for (let i = 0; i < 6; i++) {
      const y = h * (0.12 + 0.09 * i);
      const x = rnd(i * 5.3) * w * 0.8;
      const L = w * (0.18 + 0.2 * rnd(i * 2.1));
      cutPath(c, [[x, y], [x + L, y - 6], [x + L + 40, y + 16], [x + 30, y + 22]], 5, i + 3);
      c.fill();
    }
    // the moon
    c.fillStyle = PAL.cream;
    c.beginPath();
    c.arc(w * 0.78, h * 0.2, 70, 0, Math.PI * 2);
    c.fill();
  });
}
function skyEmit() {
  return art(1024, 512, (c, w, h) => {
    c.fillStyle = '#000';
    c.fillRect(0, 0, w, h);
    const g = c.createRadialGradient(w * 0.78, h * 0.2, 0, w * 0.78, h * 0.2, 120);
    g.addColorStop(0, 'rgba(255,240,205,1)');
    g.addColorStop(0.28, 'rgba(255,240,205,0.95)');
    g.addColorStop(0.32, 'rgba(90,110,110,0.35)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  });
}

/** a skyline flat: blocky towers, water tanks, a few lit windows */
function skylineArt(seed: number, col: string, winP: number) {
  const W = 2048;
  const H = 512;
  const towers: [number, number, number][] = [];
  let x = 0;
  let k = 0;
  while (x < W) {
    const tw = 60 + rnd(seed + k * 1.7) * 150;
    const th = H * (0.25 + 0.7 * rnd(seed + k * 3.3));
    towers.push([x, tw, th]);
    x += tw + rnd(seed + k) * 10;
    k++;
  }
  const map = art(W, H, (c) => {
    c.fillStyle = col;
    for (const [x0, tw, th] of towers) {
      const pts: [number, number][] = [
        [x0, H],
        [x0, H - th],
        [x0 + tw * 0.2, H - th],
        [x0 + tw * 0.2, H - th - 14],
        [x0 + tw * 0.45, H - th - 14],
        [x0 + tw * 0.45, H - th],
        [x0 + tw, H - th],
        [x0 + tw, H],
      ];
      cutPath(c, pts, 1.5, x0);
      c.fill();
      if (rnd(x0 * 0.13) > 0.7) {
        // a water tank
        c.fillRect(x0 + tw * 0.6, H - th - 30, 22, 22);
        c.fillRect(x0 + tw * 0.6 + 4, H - th - 8, 3, 8);
        c.fillRect(x0 + tw * 0.6 + 15, H - th - 8, 3, 8);
      }
    }
  });
  const emit = art(W / 2, H / 2, (c) => {
    c.fillStyle = '#000';
    c.fillRect(0, 0, W / 2, H / 2);
    for (const [x0, tw, th] of towers) {
      for (let wy = H - th + 16; wy < H - 10; wy += 18)
        for (let wx = x0 + 8; wx < x0 + tw - 10; wx += 14) {
          if (rnd(wx * 0.37 + wy * 1.91 + seed) > winP) continue;
          c.fillStyle = rnd(wx + wy) > 0.3 ? 'rgba(255,196,96,0.9)' : 'rgba(255,236,190,0.9)';
          c.fillRect(wx / 2, wy / 2, 3, 4);
        }
    }
  });
  return { map, emit };
}

function wallArt() {
  // 14 x 7.2 units; the hero window is a hole
  const W = 2048;
  const H = 1054;
  const s = W / 14;
  const ux = (u: number) => (u + 7) * s;
  const uy = (v: number) => H - v * s; // v up from the wall's bottom
  const hero = { x: FAC.bookWin.x, y: FAC.bookWin.y - FAC.topY, w: 1.25, h: 1.9 };
  const wins: { x: number; y: number; w: number; h: number; lit: number }[] = [];
  for (const x of [-4.7, -2.35, 0, 2.35, 4.7]) wins.push({ x, y: hero.y, w: 1.25, h: 1.9, lit: x === -4.7 ? 0.5 : 0 });
  for (const x of [-4.7, -2.35, 2.35, 4.7]) wins.push({ x, y: 1.55, w: 1.1, h: 1.7, lit: x === 4.7 ? 0.35 : 0 });
  const map = art(W, H, (c) => {
    c.fillStyle = PAL.mustard;
    c.fillRect(0, 0, W, H);
    // ashlar courses
    c.strokeStyle = 'rgba(120,80,10,0.35)';
    c.lineWidth = 3;
    for (let v = 0.45; v < 7.2; v += 0.45) {
      c.beginPath();
      c.moveTo(0, uy(v));
      c.lineTo(W, uy(v));
      c.stroke();
    }
    // the door: a tall arch, dark, with a cream surround
    const dw = 1.7;
    const dh = 3.0;
    c.fillStyle = PAL.cream;
    c.beginPath();
    c.rect(ux(-dw / 2 - 0.18), uy(dh + 0.18), (dw + 0.36) * s, (dh + 0.18) * s);
    c.fill();
    c.fillStyle = '#17110b';
    c.fillRect(ux(-dw / 2), uy(dh), dw * s, dh * s);
    c.strokeStyle = 'rgba(212,154,30,0.35)';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(ux(0), uy(dh));
    c.lineTo(ux(0), uy(0));
    c.stroke();
    for (const wnd of wins) {
      const x0 = ux(wnd.x - wnd.w / 2);
      const y0 = uy(wnd.y + wnd.h / 2);
      c.fillStyle = PAL.cream;
      c.fillRect(x0 - 12, y0 - 12, wnd.w * s + 24, wnd.h * s + 24);
      c.fillStyle = PAL.creamDim;
      c.fillRect(x0 - 22, y0 + wnd.h * s + 10, wnd.w * s + 44, 16);
      c.fillStyle = '#0d2628';
      c.fillRect(x0, y0, wnd.w * s, wnd.h * s);
      c.fillStyle = PAL.cream;
      c.fillRect(x0 + (wnd.w * s) / 2 - 4, y0, 8, wnd.h * s);
      c.fillRect(x0, y0 + (wnd.h * s) * 0.4, wnd.w * s, 8);
    }
    // the hero window: a cut hole (the warm room behind shows through)
    c.clearRect(ux(hero.x - hero.w / 2), uy(hero.y + hero.h / 2), hero.w * s, hero.h * s);
    c.fillStyle = PAL.cream;
    const hx = ux(hero.x - hero.w / 2);
    const hy = uy(hero.y + hero.h / 2);
    c.fillRect(hx + (hero.w * s) / 2 - 4, hy, 8, hero.h * s * 0.38);
  });
  const emit = art(W / 2, H / 2, (c) => {
    c.fillStyle = '#000';
    c.fillRect(0, 0, W / 2, H / 2);
    for (const wnd of wins) {
      if (!wnd.lit) continue;
      const x0 = ux(wnd.x - wnd.w / 2) / 2;
      const y0 = uy(wnd.y + wnd.h / 2) / 2;
      const g = c.createLinearGradient(0, y0, 0, y0 + (wnd.h * s) / 2);
      g.addColorStop(0, `rgba(255,190,90,${wnd.lit})`);
      g.addColorStop(1, `rgba(140,70,20,${wnd.lit * 0.6})`);
      c.fillStyle = g;
      c.fillRect(x0, y0, (wnd.w * s) / 2, (wnd.h * s) / 2);
      c.fillStyle = '#000';
      c.fillRect(x0 + (wnd.w * s) / 4 - 2, y0, 4, (wnd.h * s) / 2);
      c.fillRect(x0, y0 + (wnd.h * s) * 0.2, (wnd.w * s) / 2, 4);
    }
  });
  return { map, emit };
}

function columnArt() {
  return art(256, 1536, (c, w, h) => {
    const sh = 6.0;
    const s = h / sh;
    // base, shaft, capital (cut with a wobble)
    c.fillStyle = PAL.cream;
    cutPath(
      c,
      [
        [8, h],
        [8, h - 0.22 * s],
        [30, h - 0.22 * s],
        [30, h - 0.32 * s],
        [44, h - 0.32 * s],
        [52, 0.42 * s],
        [24, 0.42 * s],
        [24, 0.28 * s],
        [4, 0.28 * s],
        [4, 0],
        [w - 4, 0],
        [w - 4, 0.28 * s],
        [w - 24, 0.28 * s],
        [w - 24, 0.42 * s],
        [w - 52, 0.42 * s],
        [w - 44, h - 0.32 * s],
        [w - 30, h - 0.32 * s],
        [w - 30, h - 0.22 * s],
        [w - 8, h - 0.22 * s],
        [w - 8, h],
      ],
      1.2,
      7,
    );
    c.fill();
    // fluting: shadowed grooves, lit lands
    for (let i = 0; i < 7; i++) {
      const x = 58 + ((w - 116) * (i + 0.5)) / 7;
      const g = c.createLinearGradient(x - 9, 0, x + 9, 0);
      g.addColorStop(0, 'rgba(120,100,70,0.0)');
      g.addColorStop(0.5, 'rgba(120,100,70,0.42)');
      g.addColorStop(1, 'rgba(120,100,70,0.0)');
      c.fillStyle = g;
      c.fillRect(x - 9, 0.46 * s, 18, h - 0.82 * s);
    }
    // the shaft's own shading (a cylinder in cut paper: a darker band on the right)
    const g2 = c.createLinearGradient(44, 0, w - 44, 0);
    g2.addColorStop(0, 'rgba(255,255,255,0.10)');
    g2.addColorStop(0.55, 'rgba(0,0,0,0)');
    g2.addColorStop(1, 'rgba(60,40,10,0.28)');
    c.globalCompositeOperation = 'source-atop';
    c.fillStyle = g2;
    c.fillRect(0, 0.42 * s, w, h - 0.74 * s);
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = 'rgba(120,90,40,0.5)';
    c.fillRect(4, 0.26 * s, w - 8, 6);
    c.fillRect(8, h - 0.24 * s, w - 16, 5);
  });
}

function friezeArt() {
  const W = 2048;
  const H = 190;
  const draw = (c: CanvasRenderingContext2D, lit: boolean) => {
    if (!lit) {
      c.fillStyle = PAL.cream;
      cutPath(c, [[0, 0], [W, 0], [W, H], [0, H]], 1, 3);
      c.fill();
      c.fillStyle = PAL.ink;
      cutPath(c, [[W * 0.08, 26], [W * 0.92, 26], [W * 0.92, H - 26], [W * 0.08, H - 26]], 1.5, 4);
      c.fill();
    } else {
      c.fillStyle = '#000';
      c.fillRect(0, 0, W, H);
    }
    const size = fitText(c, V2.facade.name, FAM.display, 900, W * 0.76, 128, 0.16);
    setFont(c, FAM.display, 900, size, 0.16);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    if (!lit) {
      c.fillStyle = PAL.creamDim;
      c.fillText(V2.facade.name, W / 2, H / 2 + 4);
    } else {
      c.fillStyle = 'rgb(255,196,96)';
      c.fillText(V2.facade.name, W / 2, H / 2 + 4);
    }
  };
  return { map: art(W, H, (c) => draw(c, false)), emit: art(W, H, (c) => draw(c, true)) };
}

function pedimentArt() {
  return art(2048, 400, (c, w, h) => {
    c.fillStyle = PAL.cream;
    cutPath(c, [[0, h], [w / 2, 0], [w, h]], 1.5, 11);
    c.fill();
    c.fillStyle = PAL.mustardDeep;
    cutPath(c, [[110, h - 34], [w / 2, 60], [w - 110, h - 34]], 1.5, 12);
    c.fill();
    // an open book in the tympanum (a library's crest)
    const cx = w / 2;
    const cy = h * 0.6;
    c.fillStyle = PAL.cream;
    cutPath(c, [[cx, cy + 20], [cx - 170, cy + 6], [cx - 170, cy - 74], [cx, cy - 58]], 1.2, 13);
    c.fill();
    cutPath(c, [[cx, cy + 20], [cx + 170, cy + 6], [cx + 170, cy - 74], [cx, cy - 58]], 1.2, 14);
    c.fill();
    c.strokeStyle = PAL.mustardDeep;
    c.lineWidth = 5;
    for (let i = 0; i < 4; i++) {
      c.beginPath();
      c.moveTo(cx - 150, cy - 50 + i * 16);
      c.lineTo(cx - 24, cy - 38 + i * 16);
      c.moveTo(cx + 24, cy - 38 + i * 16);
      c.lineTo(cx + 150, cy - 50 + i * 16);
      c.stroke();
    }
  });
}

function bannerArt() {
  return art(2048, 300, (c, w, h) => {
    c.fillStyle = PAL.red;
    cutPath(c, [[0, 0], [w, 0], [w, h - 40], [w - 60, h], [60, h], [0, h - 40]], 1.5, 21);
    c.fill();
    c.fillStyle = 'rgba(60,8,4,0.35)';
    c.fillRect(0, 0, w, 14);
    c.fillStyle = PAL.cream;
    const line = V2.facade.plaque[1];
    const size = fitText(c, line, FAM.sans, 800, w * 0.9, 120, -0.01);
    setFont(c, FAM.sans, 800, size, -0.01);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(line, w / 2, h * 0.47);
  });
}

function bookRoomArt() {
  // the warm room behind the hero window: a lectern, a big book, a lamp
  const W = 512;
  const H = 768;
  const draw = (c: CanvasRenderingContext2D, lit: boolean) => {
    c.fillStyle = lit ? '#000' : '#3a2410';
    c.fillRect(0, 0, W, H);
    if (lit) {
      const g = c.createRadialGradient(W / 2, H * 0.5, 10, W / 2, H * 0.5, W * 0.75);
      g.addColorStop(0, 'rgba(255,170,70,0.9)');
      g.addColorStop(1, 'rgba(120,50,10,0.35)');
      c.fillStyle = g;
      c.fillRect(0, 0, W, H);
    }
    // shelves of books behind
    for (let r = 0; r < 4; r++) {
      const y = 70 + r * 150;
      c.fillStyle = lit ? 'rgba(0,0,0,0.0)' : '#24150a';
      for (let i = 0; i < 18; i++) {
        const bw = 14 + rnd(r * 20 + i) * 16;
        const bh = 70 + rnd(r * 9 + i * 3) * 50;
        const x = (i * W) / 18;
        c.fillStyle = lit ? `rgba(80,30,5,${0.5 + 0.3 * rnd(i)})` : `rgba(20,10,5,${0.6 + 0.3 * rnd(i)})`;
        c.fillRect(x, y + 120 - bh, bw, bh);
      }
    }
  };
  return { map: art(W, H, (c) => draw(c, false)), emit: art(W, H, (c) => draw(c, true)) };
}

/** the book itself, propped up facing out: a red cloth cover, ANSWER KEY? in gold that glows when the window lights */
function bookArt() {
  const W = 512;
  const H = 640;
  const cover = (c: CanvasRenderingContext2D, lit: boolean) => {
    c.fillStyle = lit ? '#000' : 'rgba(0,0,0,0)';
    c.fillRect(0, 0, W, H);
    if (!lit) {
      c.fillStyle = '#6E1A10';
      cutPath(c, [[10, 14], [W - 18, 6], [W - 10, H - 12], [16, H - 6]], 2, 31);
      c.fill();
      c.fillStyle = '#4A0F08';
      c.fillRect(10, 14, 30, H - 22);
      c.strokeStyle = '#C9962E';
      c.lineWidth = 8;
      c.strokeRect(60, 44, W - 110, H - 96);
    }
    c.fillStyle = lit ? 'rgb(255,198,92)' : '#D9A83A';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const [a, b] = V2.facade.book;
    const s1 = fitText(c, a, FAM.display, 900, W * 0.7, 190, 0.04);
    setFont(c, FAM.display, 900, s1, 0.04);
    c.fillText(a, W / 2 + 10, H * 0.37);
    const s2 = fitText(c, b, FAM.display, 900, W * 0.7, 220, 0.04);
    setFont(c, FAM.display, 900, s2, 0.04);
    c.fillText(b, W / 2 + 10, H * 0.67);
  };
  return { map: art(W, H, (c) => cover(c, false)), emit: art(W, H, (c) => cover(c, true)) };
}

function groundArt() {
  // 80 x 80 units, centre at the library; the street runs along +z
  return art(2048, 2048, (c, w, h) => {
    const s = w / 80;
    const ux = (x: number) => (x + 40) * s;
    const uz = (z: number) => (z + 40) * s;
    c.fillStyle = '#141615';
    c.fillRect(0, 0, w, h);
    // the plaza in front of the steps, and sidewalks
    c.fillStyle = '#2b2a26';
    c.fillRect(ux(-11), uz(-12), 22 * s, 16.5 * s);
    c.fillRect(ux(-11), uz(-12), 3.2 * s, 60 * s);
    c.fillRect(ux(7.8), uz(-12), 3.2 * s, 60 * s);
    // the side alley to the right of the building
    c.fillStyle = '#1b1c1a';
    c.fillRect(ux(7.4), uz(-30), 6 * s, 30 * s);
    // lane dashes
    c.fillStyle = 'rgba(237,226,198,0.75)';
    for (let z = 6; z < 40; z += 2.4) c.fillRect(ux(-0.08), uz(z), 0.16 * s, 1.2 * s);
    // a crosswalk
    for (let x = -7; x < 7.6; x += 1.0) c.fillRect(ux(x), uz(5.0), 0.55 * s, 1.6 * s);
    // speckle
    for (let i = 0; i < 9000; i++) {
      c.fillStyle = `rgba(${rnd(i) > 0.5 ? '255,255,255' : '0,0,0'},${0.04 + 0.05 * rnd(i * 3)})`;
      c.fillRect(rnd(i * 1.7) * w, rnd(i * 2.3) * h, 2, 2);
    }
  });
}

function lampArt() {
  const W = 128;
  const H = 1024;
  const draw = (c: CanvasRenderingContext2D, lit: boolean) => {
    c.clearRect(0, 0, W, H);
    if (lit) {
      c.fillStyle = '#000';
      c.fillRect(0, 0, W, H);
      const g = c.createRadialGradient(W / 2, 70, 2, W / 2, 70, 60);
      g.addColorStop(0, 'rgba(255,225,160,1)');
      g.addColorStop(0.5, 'rgba(255,180,90,0.8)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, W, 160);
      return;
    }
    c.fillStyle = '#0d0c0b';
    // post, base, arm, lantern
    c.fillRect(W / 2 - 7, 110, 14, H - 150);
    cutPath(c, [[W / 2 - 26, H], [W / 2 - 20, H - 60], [W / 2 + 20, H - 60], [W / 2 + 26, H]], 1, 41);
    c.fill();
    cutPath(c, [[W / 2 - 34, 40], [W / 2 + 34, 40], [W / 2 + 24, 110], [W / 2 - 24, 110]], 1, 42);
    c.fill();
    c.fillStyle = '#F4D79A';
    c.fillRect(W / 2 - 20, 52, 40, 48);
    c.fillStyle = '#0d0c0b';
    c.fillRect(W / 2 - 2, 52, 4, 48);
    cutPath(c, [[W / 2 - 44, 42], [W / 2, 6], [W / 2 + 44, 42]], 1, 43);
    c.fill();
  };
  return { map: art(W, H, (c) => draw(c, false)), emit: art(W, H, (c) => draw(c, true)) };
}

function sideWallArt() {
  return art(1024, 512, (c, w, h) => {
    c.fillStyle = PAL.mustardDeep;
    c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(70,45,5,0.35)';
    c.lineWidth = 3;
    for (let y = h / 16; y < h; y += h / 16) {
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(w, y);
      c.stroke();
    }
    for (let i = 0; i < 4; i++) {
      const x = 120 + i * 230;
      c.fillStyle = PAL.creamDim;
      c.fillRect(x - 8, h * 0.28 - 8, 96, 150);
      c.fillStyle = '#0b2122';
      c.fillRect(x, h * 0.28, 80, 134);
    }
  });
}

/** the warehouse that closes the side alley (sweep 7): its size and its centre's offset (x) from the bay */
const ALLEY_END = { w: 12, h: 6.4, dx: 2.4 };
/** warm light pools on the alley's ground: x, z, radius, strength (in front of the bay, under the alley lamp) */
const ALLEY_POOLS: [number, number, number, number][] = [
  [FAC.corner.x + 2.2, FAC.wallZ - 11.4, 2.6, 0.55],
  [FAC.alleyLamp.x + 0.5, FAC.alleyLamp.z, 2.2, 0.32],
];

/** the warehouse wall: cut-paper brick courses, a stepped parapet, a cream frame round the bay, two dim windows */
function alleyEndArt(lit: boolean) {
  const { w: W, h: H, dx } = ALLEY_END;
  const S = 64;
  return art(W * S, H * S, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    const bayL = (W / 2 - dx - 1.6) * S;
    const bayR = (W / 2 - dx + 1.6) * S;
    const bayT = h - 2.4 * S;
    if (lit) {
      c.fillStyle = '#000';
      c.fillRect(0, 0, w, h);
      // the bay's light spills on the wall round the door, and two windows glow dimly
      const g = c.createRadialGradient((bayL + bayR) / 2, bayT + 30, 10, (bayL + bayR) / 2, bayT + 30, 3.4 * S);
      g.addColorStop(0, 'rgba(255,170,80,0.55)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
      c.fillStyle = 'rgba(255,190,110,0.32)';
      for (const wx of [0.12, 0.78]) c.fillRect(wx * w, h * 0.22, 0.9 * S, 1.2 * S);
      return;
    }
    // the silhouette: a stepped parapet
    c.fillStyle = '#16302f';
    cutPath(c, [[0, h * 0.12], [w * 0.3, h * 0.12], [w * 0.3, h * 0.05], [w * 0.62, h * 0.05], [w * 0.62, h * 0.1], [w, h * 0.1], [w, h], [0, h]], 1.4, 71);
    c.fill();
    // brick courses: darker joints, staggered
    c.fillStyle = 'rgba(5,14,14,0.55)';
    const bh = 0.26 * S;
    for (let y = h * 0.14, r = 0; y < h; y += bh, r++) {
      c.fillRect(0, y, w, 3);
      for (let x = (r % 2) * 0.32 * S; x < w; x += 0.64 * S) c.fillRect(x, y, 3, bh);
    }
    // a cream coping line under the parapet
    c.fillStyle = PAL.creamDim;
    c.fillRect(0, h * 0.13, w, 5);
    // the windows (frames), the bay's cream frame
    for (const wx of [0.12, 0.78]) {
      c.fillStyle = PAL.creamDim;
      c.fillRect(wx * w - 6, h * 0.22 - 6, 0.9 * S + 12, 1.2 * S + 12);
      c.fillStyle = '#0b1a1a';
      c.fillRect(wx * w, h * 0.22, 0.9 * S, 1.2 * S);
    }
    c.fillStyle = PAL.creamDim;
    c.fillRect(bayL - 14, bayT - 14, bayR - bayL + 28, h - bayT + 14);
    c.fillStyle = '#120d08';
    c.fillRect(bayL, bayT, bayR - bayL, h - bayT);
  });
}
/** the hooded lamp over the bay: a dark cone shade, a warm bulb under it */
function lampHoodArt(lit: boolean) {
  return art(180, 124, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    if (lit) {
      c.fillStyle = '#000';
      c.fillRect(0, 0, w, h);
      const g = c.createRadialGradient(w / 2, h * 0.78, 2, w / 2, h * 0.78, 40);
      g.addColorStop(0, 'rgba(255,220,150,1)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
      return;
    }
    c.fillStyle = '#0d0c0b';
    c.fillRect(w / 2 - 3, 0, 6, h * 0.35);
    cutPath(c, [[w / 2 - 14, h * 0.3], [w / 2 + 14, h * 0.3], [w - 8, h * 0.72], [8, h * 0.72]], 1, 81);
    c.fill();
    c.fillStyle = '#F4D79A';
    c.beginPath();
    c.ellipse(w / 2, h * 0.78, 16, 9, 0, 0, Math.PI * 2);
    c.fill();
  });
}

export function buildFacade(U: RigU): Facade {
  const group = new THREE.Group();
  const add = <T extends { mesh: THREE.Object3D }>(o: T) => {
    group.add(o.mesh);
    return o;
  };
  // the sky and the two skyline flats
  const sky = add(new Cut(U, { w: 150, h: 75, map: skyArt(), emit: skyEmit(), cast: false })).at(10, 22, -55);
  sky.u.uEmitGain.value = 1.6;
  const far = skylineArt(3, '#0c2627', 0.06);
  const farC = add(new Cut(U, { w: 110, h: 27.5, map: far.map, emit: far.emit, anchor: 'bottom', cast: false })).at(0, 0, -36);
  farC.u.uEmitGain.value = 1.4;
  farC.u.uEdge.value = 0.12;
  const near = skylineArt(9, '#123a3a', 0.09);
  const nearC = add(new Cut(U, { w: 64, h: 16, map: near.map, emit: near.emit, anchor: 'bottom' })).at(0, 0, -15);
  nearC.u.uEmitGain.value = 1.2;
  nearC.u.uEdge.value = 0.25;
  // ground
  const ground = add(new Cut(U, { w: 80, h: 80, map: groundArt(), cast: false })).at(0, 0, 0, 0, -Math.PI / 2);
  // steps
  for (let i = 0; i < 4; i++) {
    const st = add(
      new PBox(U, {
        w: 15.4 - i * 0.25,
        h: 0.28,
        d: 0.55,
        maps: art(256, 64, (c, w, h) => {
          c.fillStyle = '#CDBF9C';
          c.fillRect(0, 0, w, h);
          c.fillStyle = 'rgba(80,60,30,0.25)';
          c.fillRect(0, h - 6, w, 6);
        }),
      }),
    );
    st.at(0, i * 0.28, 2.0 - i * 0.55);
  }
  // the wall (with the hero window cut out), the warm room and the book behind it
  const wa = wallArt();
  const wall = add(new Cut(U, { w: 14, h: 7.2, map: wa.map, emit: wa.emit, anchor: 'bottom' })).at(0, FAC.topY, FAC.wallZ);
  wall.u.uEmitGain.value = 1.0;
  const br = bookRoomArt();
  const bookRoom = add(new Cut(U, { w: 2.2, h: 2.8, map: br.map, emit: br.emit, cast: false })).at(FAC.bookWin.x, FAC.bookWin.y, FAC.wallZ - 0.9);
  bookRoom.u.uEmitGain.value = 0;
  const bk = bookArt();
  const book = add(new Cut(U, { w: 0.98, h: 1.22, map: bk.map, emit: bk.emit, cast: false })).at(FAC.bookWin.x, FAC.bookWin.y - 0.18, FAC.wallZ - 0.4, -0.1);
  book.u.uEmitGain.value = 0;
  // columns
  const colMap = columnArt();
  for (const x of [-6.2, -3.55, -1.2, 1.2, 3.55, 6.2]) add(new Cut(U, { w: 1.0, h: 6.0, map: colMap, anchor: 'bottom' })).at(x, FAC.topY, FAC.colZ);
  // the frieze, the pediment, the banner
  const fz = friezeArt();
  const frieze = add(new Cut(U, { w: 15.2, h: 1.42, map: fz.map, emit: fz.emit })).at(FAC.frieze.x, FAC.frieze.y, FAC.frieze.z);
  frieze.u.uEmitGain.value = 0;
  add(new Cut(U, { w: 15.8, h: 3.1, map: pedimentArt(), anchor: 'bottom' })).at(0, FAC.frieze.y + 0.7, 0.42);
  // a cornice shelf under the frieze
  add(new PBox(U, { w: 15.6, h: 0.16, d: 1.4, maps: art(64, 64, (c) => ((c.fillStyle = '#D8CBA7'), c.fillRect(0, 0, 64, 64))) })).at(0, FAC.frieze.y - 0.86, -0.15);
  const banner = add(new Cut(U, { w: 7.4, h: 1.08, map: bannerArt(), seg: [24, 4] })).at(FAC.banner.x, FAC.banner.y, FAC.banner.z);
  // the side wall (the swarm turns this corner)
  const side = add(new Cut(U, { w: 12, h: 7.2, map: sideWallArt(), anchor: 'bl' })).at(FAC.corner.x - 0.2, FAC.topY - 1.12, FAC.wallZ, Math.PI / 2);
  // a sign on the side wall: UPLOADS, round the back
  const up = add(new Cut(U, { w: 2.2, h: 0.88, map: art(640, 256, (c, w, h) => {
    c.fillStyle = PAL.red;
    cutPath(c, [[0, 0], [w - 70, 0], [w, h / 2], [w - 70, h], [0, h]], 1.2, 55);
    c.fill();
    c.fillStyle = PAL.cream;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    const s2 = fitText(c, V2.back.door, FAM.display, 900, w * 0.7, 150, 0.1);
    setFont(c, FAM.display, 900, s2, 0.1);
    c.fillText(V2.back.door, 40, h / 2 + 6);
  }) }));
  up.at(FAC.corner.x - 0.12, 3.1, -3.4, Math.PI / 2);
  // street lamps
  const la = lampArt();
  const lamps: Cut[] = [];
  for (const [x, z] of [
    [-8.6, 6],
    [8.6, 6],
    [-8.6, 15],
    [8.6, 15],
    [-8.6, 24],
    [8.6, 24],
  ]) {
    const l = add(new Cut(U, { w: 0.62, h: 4.9, map: la.map, emit: la.emit, anchor: 'bottom' })).at(x, 0, z);
    l.u.uEmitGain.value = 2.2;
    lamps.push(l);
  }
  // the side alley: a lamp halfway down, and at the far end the lit loading bay the swarm is heading for
  const alley = add(new Cut(U, { w: 0.62, h: 4.9, map: la.map, emit: la.emit, anchor: 'bottom' })).at(FAC.alleyLamp.x + 0.9, 0, FAC.alleyLamp.z, -0.5);
  alley.u.uEmitGain.value = 2.4;
  lamps.push(alley);
  const bay = add(new Cut(U, { w: 3.2, h: 2.4, map: art(256, 192, (c, w, h) => { c.fillStyle = '#2a1608'; c.fillRect(0, 0, w, h); }), emit: art(256, 192, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgb(255,190,100)');
    g.addColorStop(1, 'rgb(150,70,20)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(0,0,0,0.5)';
    for (let y = 8; y < h * 0.3; y += 12) c.fillRect(0, y, w, 4);
  }), anchor: 'bottom', cast: false }));
  bay.at(FAC.corner.x + 2.2, 0, FAC.wallZ - 12.6);
  bay.u.uEmitGain.value = 1.6;
  // sweep 7: the alley's end was a lit door floating in the dark. Now it is set in the warehouse that closes the
  // alley (a cut-paper brick wall with a stepped parapet, a cream door frame, an awning and a hooded lamp over the
  // bay, two dim windows), and the light lands: warm pools on the ground under the bay and the alley lamp
  const bx = FAC.corner.x + 2.2;
  const bz = FAC.wallZ - 12.6;
  const back = add(new Cut(U, { w: ALLEY_END.w, h: ALLEY_END.h, map: alleyEndArt(false), emit: alleyEndArt(true), anchor: 'bottom' }));
  back.at(bx + ALLEY_END.dx, 0, bz - 0.12);
  back.u.uEmitGain.value = 1.3;
  const awn = add(new Cut(U, { w: 4.2, h: 0.9, map: art(512, 128, (c, w, h) => {
    c.fillStyle = PAL.tealDeep;
    cutPath(c, [[0, 0], [w, 0], [w - 8, h * 0.78], [8, h * 0.78]], 1.2, 61);
    c.fill();
    c.fillStyle = PAL.cream;
    for (let x = 14; x < w - 14; x += 44) c.fillRect(x, h * 0.78 - 2, 22, 8);
  }) }));
  awn.at(bx, 2.75, bz + 0.38, 0, -0.95);
  const hood = add(new Cut(U, { w: 0.9, h: 0.62, map: lampHoodArt(false), emit: lampHoodArt(true) }));
  hood.at(bx, 3.45, bz + 0.12);
  hood.u.uEmitGain.value = 2.6;
  for (const [x, z, r, k] of ALLEY_POOLS) {
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 1.4), new THREE.ShaderMaterial({
      uniforms: { uK: { value: k } },
      vertexShader: 'varying vec2 vU; void main(){ vU = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform float uK; varying vec2 vU; void main(){ float d = dot(vU, vU); vec3 c = vec3(1.0, 0.62, 0.26) * exp(-d * 3.2) * (1.0 - smoothstep(0.55, 1.0, d)) * uK; gl_FragColor = vec4(c, 1.0); }',
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }));
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(x, 0.02, z);
    pool.renderOrder = 2;
    group.add(pool);
  }
  return { group, frieze, banner, book, bookRoom, lamps, wall, side, ground };
}

// ---------------------------------------------------------------- the loading door, in cutaway
/**
 * BACK local space: a side-on section through the library's back wall
 * (x = 0). Outside (x < 0): the alley at night and the conveyor; inside
 * (x > 0): the warm processing room. The camera looks down -z. Belt top at
 * y = BACK.beltY.
 */
export const BACK = {
  beltY: 0.82,
  wallT: 0.5,
  doorH: 1.95,
  depth: 3.8,
  frontZ: 0.6,
  machineX: 5.4,
  /** where the processing arm opens the crate */
  openX: 3.7,
  /** the arm's swing: resting up and back, and down on the crate's lid (radians about z) */
  armRest: 2.3,
  armDown: -0.64,
  crate: { w: 1.15, h: 0.95, d: 0.95 },
  /** the UPLOADS sign's centre height (just over the door) */
  signY: 2.38,
  /** the luggage tag on the crate (front: what it is; back, on "booby-trapped": what it really is) */
  tag: { w: 0.9, h: 0.62 },
  /** the near foreground rail of rollers (out of focus, under the camera) */
  railY: 1.02,
  railZ: 3.7,
};

export interface Back {
  group: THREE.Group;
  crate: PBox;
  lid: THREE.Group;
  lidBox: PBox;
  crateRoot: THREE.Group;
  shutter: PBox;
  arm: THREE.Group;
  spring: Cut;
  sign: Cut;
  machine: PBox;
  pendant: Cut;
  /** the luggage tag hanging off the crate: cream front (what it is), red back (what it really is); flip by rotating about y */
  tag: THREE.Group;
  tagFront: Cut;
  tagBack: Cut;
  /** the near rail of rollers (posed each frame just inside the bottom of the frame) */
  rail: THREE.Group;
}

function hatchArt(base: string, line: string) {
  return art(256, 256, (c, w, h) => {
    c.fillStyle = base;
    c.fillRect(0, 0, w, h);
    c.strokeStyle = line;
    c.lineWidth = 6;
    for (let i = -h; i < w + h; i += 26) {
      c.beginPath();
      c.moveTo(i, h);
      c.lineTo(i + h, 0);
      c.stroke();
    }
  });
}

function brickArt(col: string, mortar: string, w = 1024, h = 512) {
  return art(w, h, (c) => {
    c.fillStyle = mortar;
    c.fillRect(0, 0, w, h);
    const bw = 64;
    const bh = 26;
    for (let r = 0; r * bh < h; r++)
      for (let x = (r % 2) * (-bw / 2); x < w; x += bw) {
        c.fillStyle = col;
        const k = rnd(r * 31 + x * 0.7);
        c.globalAlpha = 0.75 + 0.25 * k;
        c.fillRect(x + 3, r * bh + 3, bw - 6, bh - 6);
      }
    c.globalAlpha = 1;
  });
}

function crateFaceArt() {
  return art(512, 420, (c, w, h) => {
    // gaps between slats are half-opaque (they drop out when x-rayed)
    c.fillStyle = 'rgba(70,40,18,0.72)';
    c.fillRect(0, 0, w, h);
    const slats = 4;
    for (let i = 0; i < slats; i++) {
      const y0 = 10 + (i * (h - 20)) / slats;
      const y1 = y0 + (h - 20) / slats - 16;
      c.fillStyle = i % 2 ? '#C49152' : '#CFA062';
      c.fillRect(0, y0, w, y1 - y0);
      c.fillStyle = 'rgba(90,50,20,0.35)';
      for (let k = 0; k < 6; k++) c.fillRect(rnd(i * 7 + k) * w, y0 + 4, 60 + rnd(k) * 80, 2);
    }
    // the frame boards
    c.fillStyle = '#B88446';
    c.fillRect(0, 0, 34, h);
    c.fillRect(w - 34, 0, 34, h);
    c.fillRect(0, 0, w, 18);
    c.fillRect(0, h - 18, w, 18);
    c.fillStyle = 'rgba(60,30,10,0.9)';
    for (const [x, y] of [
      [17, 30],
      [w - 17, 30],
      [17, h - 30],
      [w - 17, h - 30],
    ]) {
      c.beginPath();
      c.arc(x, y, 5, 0, Math.PI * 2);
      c.fill();
    }
  });
}

function machineArt() {
  return art(512, 832, (c, w, h) => {
    c.fillStyle = PAL.mustard;
    c.fillRect(0, 0, w, h);
    c.fillStyle = PAL.mustardDeep;
    c.fillRect(20, 20, w - 40, h - 40);
    c.fillStyle = PAL.mustard;
    c.fillRect(34, 34, w - 68, h - 68);
    // dials
    for (const [x, y, r] of [
      [150, 330, 70],
      [360, 330, 70],
    ]) {
      c.fillStyle = PAL.cream;
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = PAL.ink;
      c.lineWidth = 6;
      c.stroke();
      for (let k = 0; k < 9; k++) {
        const a = Math.PI * (0.8 + (k / 8) * 1.4);
        c.beginPath();
        c.moveTo(x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.7);
        c.lineTo(x + Math.cos(a) * r * 0.88, y + Math.sin(a) * r * 0.88);
        c.stroke();
      }
      c.fillStyle = PAL.red;
      c.save();
      c.translate(x, y);
      c.rotate(-0.6 + rnd(x) * 1.4);
      c.fillRect(-3, -r * 0.8, 6, r * 0.8);
      c.restore();
    }
    // a slot and rivets
    c.fillStyle = '#1b1208';
    c.fillRect(80, 500, w - 160, 40);
    c.fillStyle = PAL.ink;
    for (let i = 0; i < 6; i++) c.fillRect(70 + i * 70, 620, 40, 120);
  });
}

function signArt() {
  return art(640, 256, (c, w, h) => {
    c.fillStyle = PAL.red;
    cutPath(c, [[0, 0], [w, 0], [w, h], [0, h]], 1.2, 51);
    c.fill();
    c.strokeStyle = PAL.cream;
    c.lineWidth = 8;
    c.strokeRect(16, 16, w - 32, h - 32);
    c.fillStyle = PAL.cream;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const s = fitText(c, V2.back.door, FAM.display, 900, w * 0.8, 170, 0.12);
    setFont(c, FAM.display, 900, s, 0.12);
    c.fillText(V2.back.door, w / 2, h / 2 + 6);
  });
}

function wallpaperArt() {
  return art(1024, 720, (c, w, h) => {
    c.fillStyle = '#D9B865';
    c.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 48) {
      c.fillStyle = 'rgba(160,110,30,0.35)';
      c.fillRect(x, 0, 14, h);
    }
    // a dado rail and a darker lower wall
    c.fillStyle = '#7C5420';
    c.fillRect(0, h * 0.72, w, h * 0.28);
    c.fillStyle = '#EAD6A0';
    c.fillRect(0, h * 0.72 - 10, w, 12);
  });
}

function checkerArt() {
  return art(1024, 512, (c, w, h) => {
    const n = 16;
    const s = w / n;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < Math.floor(h / s); j++) {
        c.fillStyle = (i + j) % 2 ? '#1a1612' : '#D9CDAE';
        c.fillRect(i * s, j * s, s, s);
      }
  });
}

function cobbleArt() {
  return art(1024, 512, (c, w, h) => {
    c.fillStyle = '#0b1617';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      c.fillStyle = `rgba(40,70,72,${0.25 + 0.4 * rnd(i)})`;
      const x = rnd(i * 1.3) * w;
      const y = rnd(i * 2.9) * h;
      c.beginPath();
      c.ellipse(x, y, 14 + rnd(i) * 8, 8 + rnd(i * 4) * 4, 0, 0, Math.PI * 2);
      c.fill();
    }
  });
}

function springArt() {
  return art(256, 512, (c, w, h) => {
    c.strokeStyle = PAL.red;
    c.lineWidth = 26;
    c.lineJoin = 'round';
    c.beginPath();
    const n = 7;
    for (let i = 0; i <= n; i++) {
      const y = h - 20 - (i * (h - 40)) / n;
      const x = i % 2 ? w - 30 : 30;
      if (i === 0) c.moveTo(w / 2, h - 10);
      c.lineTo(x, y);
    }
    c.stroke();
    c.fillStyle = PAL.ink;
    c.fillRect(10, 0, w - 20, 26);
  });
}

function armArt() {
  // a jointed black arm with a pry claw at its tip (pivot at the top centre)
  return art(256, 1024, (c, w, h) => {
    c.fillStyle = PAL.ink;
    cutPath(c, [[w / 2 - 22, 0], [w / 2 + 22, 0], [w / 2 + 16, h - 160], [w / 2 - 16, h - 160]], 1.5, 61);
    c.fill();
    c.beginPath();
    c.arc(w / 2, 30, 34, 0, Math.PI * 2);
    c.fill();
    // the claw
    cutPath(c, [[w / 2 - 50, h - 170], [w / 2 + 50, h - 170], [w / 2 + 60, h - 90], [w / 2 + 10, h], [w / 2 + 14, h - 100], [w / 2 - 14, h - 100], [w / 2 - 10, h], [w / 2 - 60, h - 90]], 1.5, 62);
    c.fill();
    c.fillStyle = PAL.mustard;
    c.beginPath();
    c.arc(w / 2, 30, 12, 0, Math.PI * 2);
    c.fill();
  });
}

function pendantArt() {
  const W = 256;
  const H = 512;
  const draw = (c: CanvasRenderingContext2D, lit: boolean) => {
    c.clearRect(0, 0, W, H);
    if (lit) {
      c.fillStyle = '#000';
      c.fillRect(0, 0, W, H);
      const g = c.createRadialGradient(W / 2, H - 70, 4, W / 2, H - 70, 90);
      g.addColorStop(0, 'rgba(255,230,170,1)');
      g.addColorStop(0.4, 'rgba(255,190,100,0.6)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g;
      c.fillRect(0, H - 180, W, 180);
      return;
    }
    c.fillStyle = PAL.ink;
    c.fillRect(W / 2 - 3, 0, 6, H - 150);
    cutPath(c, [[W / 2 - 18, H - 160], [W / 2 + 18, H - 160], [W / 2 + 110, H - 70], [W / 2 - 110, H - 70]], 1, 71);
    c.fill();
    c.fillStyle = '#FFE7B0';
    c.beginPath();
    c.arc(W / 2, H - 66, 26, 0, Math.PI);
    c.fill();
  };
  return { map: art(W, H, (c) => draw(c, false)), emit: art(W, H, (c) => draw(c, true)) };
}

/** the crate's luggage tag: a cut card with a punched hole; front cream (V2.back.file), back red (V2.back.rigged) */
function tagArt(rigged: boolean) {
  return art(720, 496, (c, w, h) => {
    const bg = rigged ? PAL.red : PAL.cream;
    const ink = rigged ? PAL.cream : PAL.ink;
    c.fillStyle = bg;
    cutPath(c, [[0, 60], [60, 0], [w, 0], [w, h], [60, h], [0, h - 60]], 1.5, rigged ? 711 : 712);
    c.fill();
    // the reinforced hole (top right, where the string ties on)
    c.fillStyle = rigged ? '#8E1E12' : PAL.creamDim;
    c.beginPath();
    c.arc(w - 46, 46, 26, 0, Math.PI * 2);
    c.fill();
    c.globalCompositeOperation = 'destination-out';
    c.beginPath();
    c.arc(w - 46, 46, 12, 0, Math.PI * 2);
    c.fill();
    c.globalCompositeOperation = 'source-over';
    c.strokeStyle = ink;
    c.lineWidth = 5;
    c.strokeRect(34, 30, w - 110, h - 60);
    c.fillStyle = ink;
    c.textAlign = 'left';
    c.textBaseline = 'alphabetic';
    const lab = rigged ? V2.back.rigged.label : V2.back.file.label;
    const sub = rigged ? V2.back.rigged.sub : V2.back.file.sub;
    const ls = fitText(c, lab, FAM.display, 900, w - 160, rigged ? 150 : 120, 0.04);
    setFont(c, FAM.display, 900, ls, 0.04);
    c.fillText(lab, 66, 70 + ls * 0.82);
    // the sub line, wrapped onto two lines, big enough for a phone
    const words = sub.split(' ');
    const half = Math.ceil(words.length / 2);
    const l1 = words.slice(0, half).join(' ');
    const l2 = words.slice(half).join(' ');
    const ss = Math.min(fitText(c, l1, FAM.sans, 800, w - 160, 74, -0.01), fitText(c, l2, FAM.sans, 800, w - 160, 74, -0.01));
    setFont(c, FAM.sans, 800, ss, -0.01);
    c.fillText(l1, 66, h - 66 - ss * 1.15);
    c.fillText(l2, 66, h - 66);
  });
}

/** landscape: the tag hangs off the crate's side; portrait (narrow): it stands on the lid like a placard and the sign rides higher */
export function buildBack(U: RigU, portrait = false): Back {
  // 16:9 a little lower than r3 (2.3): the receipt block over the top right covered the sign's top (90.8-92.2)
  BACK.signY = portrait ? 2.86 : 2.2;
  const group = new THREE.Group();
  const add = <T extends { mesh: THREE.Object3D }>(o: T, parent: THREE.Object3D = group) => {
    parent.add(o.mesh);
    return o;
  };
  const D = BACK.depth;
  const z0 = BACK.frontZ - D; // back of the building
  // night sky and the alley's brick wall (outside, x < 0)
  const skyA = art(1024, 512, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#061214');
    g.addColorStop(1, '#14393a');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 80; i++) {
      c.fillStyle = `rgba(237,226,198,${0.3 + 0.5 * rnd(i * 1.7)})`;
      c.fillRect(rnd(i * 3.1) * w, rnd(i * 7.7) * h * 0.7, 2, 2);
    }
  });
  add(new Cut(U, { w: 26, h: 12, map: skyA, cast: false })).at(-6, 5, z0 - 3);
  const brick = add(
    new Cut(U, {
      w: 16,
      h: 4.6,
      map: art(1024, 300, (c, w, h) => {
        const b = brickArt('#1d4243', '#0f2627', w, h);
        c.drawImage(b.image as HTMLCanvasElement, 0, 0, w, h);
        // a ragged roofline
        c.globalCompositeOperation = 'destination-out';
        cutPath(c, [[0, 0], [w, 0], [w, 30], [w * 0.7, 30], [w * 0.7, 10], [w * 0.4, 10], [w * 0.4, 44], [0, 44]], 2, 81);
        c.fill();
        c.globalCompositeOperation = 'source-over';
      }),
      anchor: 'bl',
    }),
  );
  brick.at(-16, 0, z0 - 0.05);
  // inside: the wallpapered back wall
  add(new Cut(U, { w: 9, h: 5.6, map: wallpaperArt(), anchor: 'bl' })).at(BACK.wallT / 2, 0, z0 - 0.02);
  // floors
  add(new Cut(U, { w: 16, h: D + 1.2, map: cobbleArt(), anchor: 'bl', cast: false })).at(-16, 0, BACK.frontZ + 0.6, 0, -Math.PI / 2);
  add(new Cut(U, { w: 9, h: D + 1.2, map: checkerArt(), anchor: 'bl', cast: false })).at(BACK.wallT / 2, 0.002, BACK.frontZ + 0.6, 0, -Math.PI / 2);
  // the cut: earth under the floor, the wall above the door, the ceiling slab
  const hatch = hatchArt('#141210', 'rgba(237,226,198,0.55)');
  // the cut through the ground: deep enough to fill the bottom of a tall frame
  add(new Cut(U, { w: 25, h: 4.0, map: hatchArt('#141210', 'rgba(237,226,198,0.4)'), anchor: 'top', cast: false })).at(-3.5, 0, BACK.frontZ + 0.6);
  const wallUp = new PBox(U, { w: BACK.wallT, h: 5.9 - BACK.doorH, d: D, maps: [art(64, 64, (c) => ((c.fillStyle = PAL.mustardDeep), c.fillRect(0, 0, 64, 64))), art(64, 64, (c) => ((c.fillStyle = PAL.mustardDeep), c.fillRect(0, 0, 64, 64))), hatch, hatch, hatch, hatch] });
  add(wallUp).at(0, BACK.doorH, BACK.frontZ - D / 2);
  const ceil = new PBox(U, { w: 9.2, h: 0.32, d: D, maps: hatch });
  add(ceil).at(BACK.wallT / 2 + 4.6, 5.6, BACK.frontZ - D / 2);
  // a door frame lintel
  add(new PBox(U, { w: BACK.wallT + 0.16, h: 0.14, d: D * 0.6, maps: art(64, 64, (c) => ((c.fillStyle = PAL.cream), c.fillRect(0, 0, 64, 64))) })).at(0, BACK.doorH - 0.14, BACK.frontZ - D / 2);
  // the shutter (rolls up into the wall)
  const shutter = add(new PBox(U, { w: 0.1, h: BACK.doorH, d: D * 0.6, maps: art(128, 256, (c, w, h) => { c.fillStyle = '#5a1810'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(0,0,0,0.35)'; for (let y = 0; y < h; y += 16) c.fillRect(0, y, w, 4); }) }));
  shutter.at(-BACK.wallT / 2 - 0.06, 0, BACK.frontZ - D / 2);
  // the projecting sign over the door, outside, and its lamp
  const sign = add(new Cut(U, { w: 1.5, h: 0.6, map: signArt() }));
  sign.at(-1.25, BACK.signY, BACK.frontZ - 0.9);
  add(new Cut(U, { w: 1.6, h: 0.06, map: art(64, 8, (c) => ((c.fillStyle = PAL.ink), c.fillRect(0, 0, 64, 8))) })).at(-1.0, BACK.signY + 0.45, BACK.frontZ - 0.9);
  // two hanging rods from the bar to the sign
  for (const x of [-1.8, -0.7]) add(new Cut(U, { w: 0.03, h: 0.18, map: art(8, 32, (c) => ((c.fillStyle = PAL.ink), c.fillRect(0, 0, 8, 32))) })).at(x, BACK.signY + 0.36, BACK.frontZ - 0.9);
  // the near belt rail, right under the camera: rollers end-on, way out of focus (depth in the foreground)
  const railMap = art(64, 64, (c) => ((c.fillStyle = '#0c0a09'), c.fillRect(0, 0, 64, 64)));
  const rail = new THREE.Group();
  rail.position.set(0, BACK.railY, BACK.railZ);
  group.add(rail);
  add(new PBox(U, { w: 22, h: 0.1, d: 0.12, maps: railMap, cast: false }), rail).at(-4, -0.05, -0.1);
  const rollerMap = art(128, 128, (c, w) => {
    c.fillStyle = '#17130f';
    c.beginPath();
    c.arc(w / 2, w / 2, w / 2 - 2, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#9C8460';
    c.lineWidth = 10;
    c.beginPath();
    c.arc(w / 2, w / 2, w / 2 - 10, 0, Math.PI * 2);
    c.stroke();
    c.fillStyle = '#C9A86A';
    c.beginPath();
    c.arc(w / 2, w / 2, 10, 0, Math.PI * 2);
    c.fill();
  });
  const rollerEmit = art(128, 128, (c, w) => {
    c.fillStyle = '#000';
    c.fillRect(0, 0, w, w);
    c.strokeStyle = 'rgba(255,214,150,0.55)';
    c.lineWidth = 8;
    c.beginPath();
    c.arc(w / 2, w / 2, w / 2 - 10, 3.6, 5.6);
    c.stroke();
  });
  for (let x = -12; x < 8; x += 0.42) {
    const r = add(new Cut(U, { w: 0.2, h: 0.2, map: rollerMap, emit: rollerEmit, cast: false }), rail);
    r.at(x, 0, 0);
    r.u.uEmitGain.value = 0.8;
  }
  // the conveyor (belt + legs), outside to inside
  const beltMap = art(1024, 64, (c, w, h) => {
    c.fillStyle = '#16120f';
    c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(237,226,198,0.12)';
    for (let x = 0; x < w; x += 18) c.fillRect(x, 0, 6, h);
  });
  add(new PBox(U, { w: 16.2, h: 0.12, d: 1.25, maps: beltMap })).at(-12 + 8.1, BACK.beltY - 0.12, -1.0);
  const legMap = art(32, 128, (c) => ((c.fillStyle = PAL.ink), c.fillRect(0, 0, 32, 128)));
  for (let x = -11.5; x < 4.4; x += 1.6) add(new Cut(U, { w: 0.08, h: BACK.beltY - 0.12, map: legMap, anchor: 'bottom' })).at(x, 0, -0.35);
  // the processing machine and its arm
  const machine = add(new PBox(U, { w: 1.7, h: 2.7, d: 1.6, maps: [art(64, 64, (c) => ((c.fillStyle = PAL.mustardDeep), c.fillRect(0, 0, 64, 64))), art(64, 64, (c) => ((c.fillStyle = PAL.mustardDeep), c.fillRect(0, 0, 64, 64))), art(64, 64, (c) => ((c.fillStyle = PAL.mustard), c.fillRect(0, 0, 64, 64))), art(64, 64, (c) => ((c.fillStyle = PAL.mustard), c.fillRect(0, 0, 64, 64))), machineArt(), machineArt()] }));
  machine.at(BACK.machineX, 0, -1.1);
  const arm = new THREE.Group();
  arm.position.set(BACK.machineX - 0.85, 2.72, -0.25);
  group.add(arm);
  add(new Cut(U, { w: 0.3, h: 1.25, map: armArt(), anchor: 'top' }), arm);
  // the crate: a box with a hinged lid; inside, a coiled spring
  const crateRoot = new THREE.Group();
  group.add(crateRoot);
  const C = BACK.crate;
  const side = crateFaceArt();
  const crate = new PBox(U, { w: C.w, h: C.h, d: C.d, maps: [side, side, art(64, 64, (c) => ((c.fillStyle = '#4a2c14'), c.fillRect(0, 0, 64, 64))), side, side, side] });
  for (const m of crate.mats) m.side = THREE.DoubleSide;
  crateRoot.add(crate.mesh);
  const lid = new THREE.Group();
  lid.position.set(0, C.h, -C.d / 2);
  crateRoot.add(lid);
  const lidBox = new PBox(U, { w: C.w + 0.06, h: 0.07, d: C.d + 0.04, maps: side, anchor: 'center' });
  lidBox.mesh.position.set(0, 0.035, C.d / 2);
  lid.add(lidBox.mesh);
  const spring = new Cut(U, { w: 0.5, h: 0.6, map: springArt(), anchor: 'bottom' });
  spring.mesh.position.set(0, 0.05, -0.2);
  crateRoot.add(spring.mesh);
  // the tag: hangs off the crate's top-left corner on a string, a little in front of the crate
  const tag = new THREE.Group();
  if (portrait) {
    // on a stick in the middle of the lid (it flies off with the lid)
    // (a short stick: taller, its top touched the UPLOADS sign, red on red, sweep 8)
    tag.position.set(0, 0.07 + 0.08 + BACK.tag.h, C.d / 2);
    lid.add(tag);
  } else {
    tag.position.set(-C.w / 2 - 0.06 - BACK.tag.w / 2, C.h - 0.04, C.d / 2 + 0.06);
    crateRoot.add(tag);
  }
  const tf = tagArt(false);
  const tb = tagArt(true);
  const tagFront = new Cut(U, { w: BACK.tag.w, h: BACK.tag.h, map: tf, emit: tf, anchor: 'top', cast: false });
  const tagBack = new Cut(U, { w: BACK.tag.w, h: BACK.tag.h, map: tb, emit: tb, anchor: 'top', cast: false });
  tagBack.mesh.rotation.y = Math.PI;
  tagBack.mesh.position.z = -0.004;
  for (const t of [tagFront, tagBack]) {
    // paper in the scene, but it must read at phone size: part lit by the rig, part by its own art
    t.u.uTint.value.setScalar(0.55);
    t.u.uEmitGain.value = 0.42;
    tag.add(t.mesh);
  }
  // the string from the crate's corner to the tag's hole
  const str = new Cut(U, { w: portrait ? 0.03 : 0.012, h: portrait ? 0.18 : 0.2, map: art(8, 64, (c) => ((c.fillStyle = portrait ? '#3a2412' : '#E9DCB8'), c.fillRect(0, 0, 8, 64))), anchor: portrait ? 'top' : 'bottom', cast: false });
  if (portrait) str.mesh.position.set(0, -BACK.tag.h + 0.02, -0.006);
  else {
    str.mesh.position.set(BACK.tag.w / 2 - 0.02, -0.02, 0.002);
    str.mesh.rotation.z = 0.9;
  }
  tag.add(str.mesh);
  // the pendant lamp inside
  const pa = pendantArt();
  const pendant = add(new Cut(U, { w: 0.9, h: 1.8, map: pa.map, emit: pa.emit, anchor: 'top', cast: false }));
  pendant.at(2.6, 5.45, -0.6);
  pendant.u.uEmitGain.value = 2.5;
  return { group, crate, lid, lidBox, crateRoot, shutter, arm, spring, sign, machine, pendant, tag, tagFront, tagBack, rail };
}
