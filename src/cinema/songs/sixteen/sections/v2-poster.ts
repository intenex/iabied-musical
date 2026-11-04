import * as THREE from 'three';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { V2 } from '../copy.ts';
import { SH } from '../palette.ts';
import { canvas, paper, plate, printPlate, halftone, crease, tex, rng, rr } from './v2-print.ts';
import { bell, door, honeyPot, squiggle, escapeRunner } from './v2-picto.ts';
import { drawEscapePictogram } from '../../../heroes/sh-chorus.ts';

/** the runner alone (the guard's pictogram without its door), for the thought that takes its shape */
const runnerOnly = escapeRunner;

/**
 * THE TRAINING POSTER (builder D; v2 shot C, "But he only knows the words I
 * used to think in yesterday"). A MEDIUM SWITCH: a worn, screen-printed
 * safety-training poster pinned to the control-room wall, the guard's lesson
 * in the safety-sign idiom. Four spot inks (black key, safety green, safety
 * red, the earlier Sable's blue) printed by hand: overprint, misregistration,
 * ink voids, a halftone tint; then years on the wall: fold creases with the
 * ink flaking along them, yellowed edges, pin holes, tape, a torn corner.
 *
 *   1  WE BUILT FAKE EXITS ("HONEYPOTS"): a door under a lit EXIT sign, a pot of honey beside it,
 *      and an earlier Sable's thought (a little blue scribble) drifting toward it
 *   2  AN EARLIER SABLE'S THOUGHT TOOK THIS SHAPE: the scribble has become the running figure
 *   3  THE GUARD RANG. WE TRAINED IT OUT.: the bell ringing in red, a red X over the blue figure
 *   strip: THE GUARD NOW KNOWS THIS SHAPE (the figure in a green box) · DAYS SINCE THE BELL LAST RANG
 *
 * Words: copy.ts V2.poster (SETUP: reload to see edits). The wall it hangs on
 * (painted block, a desk lamp's pool) comes with it, so the shot works before
 * A's control room lands; place the group at a wall slot.
 *
 *   const p = new TrainingPoster(cin.envMap)   group (poster + wall), poster centre at the group origin
 *   p.panelCentre(i)                           world-space centre of panel i (0..2) (for cameras)
 *   p.update({ beacon })                       the red flashback beacon's sweep (0 = off)
 */

/** the blank paper band (px) between the panels' captions and the printed foot (THE GUARD NOW KNOWS / DAYS SINCE):
 *  the 16:9 read-along lies on it in the panel closes (thirteenth pass; it lay on the foot's lettering). The sheet grows
 *  by it at the bottom (v2.ts lowers POSTER_AT by half of it, so the panels keep their place on the wall). */
export const FOOT_DROP = 200;
/** canvas size (px) and the sheet's size on the wall (m) */
const PX = { w: 2400, h: 1600 + FOOT_DROP };
export const POSTER_SIZE = { w: 1.2, h: PX.h / 2000 };

/** the inks (screen-print spot colours, slightly off the palette as real inks are) */
const INK = {
  paper: '#EFE5CB',
  black: '#1D1B18',
  green: '#1F7A47',
  red: '#D7362A',
  blue: '#3F72E0',
  halftone: '#2A2622',
};

/** panel boxes on the canvas (px) */
const M = 96;
const GAP = 48;
const PW = (PX.w - M * 2 - GAP * 2) / 3;
const PANEL_Y = 452;
const PANEL_H = 840;
const ART_H = 610;
export const PANEL_X = [0, 1, 2].map((i) => M + i * (PW + GAP));

function paintPoster(): HTMLCanvasElement {
  const W = PX.w;
  const H = PX.h;
  const P = V2.poster;
  const { cv, c } = canvas(W, H);
  paper(c, W, H, { base: INK.paper, seed: 21, fibres: 1100, age: 0.75, stains: 3, mottle: 0.9 });

  // ---- the plates
  const key = plate(W, H, (k) => {
    k.fillStyle = '#000';
    k.strokeStyle = '#000';
    // title
    const tr = fitText(k, P.title, { x: M, y: 282, w: W - M * 2, h: 150 }, { id: 'sixteen/v2/poster-title', family: 'Big Shoulders Display', weight: 900, maxSize: 150, minSize: 60, upper: true, tracking: 0.01, maxLines: 1, padding: 6 });
    drawFitted(k, tr);
    // panels: frames, numbers, captions
    P.panels.forEach((pn, i) => {
      const x = PANEL_X[i];
      k.lineWidth = 9;
      rr(k, x, PANEL_Y, PW, PANEL_H, 14);
      k.stroke();
      k.beginPath();
      k.moveTo(x, PANEL_Y + ART_H);
      k.lineTo(x + PW, PANEL_Y + ART_H);
      k.stroke();
      // number disc (the numeral is knocked out)
      k.beginPath();
      k.arc(x + 62, PANEL_Y + 62, 40, 0, Math.PI * 2);
      k.fill();
      k.save();
      k.globalCompositeOperation = 'destination-out';
      k.font = '900 60px "Big Shoulders Display"';
      k.textAlign = 'center';
      k.textBaseline = 'middle';
      k.fillText(pn.n, x + 62, PANEL_Y + 66);
      k.restore();
      const cap = pn.sub ? `${pn.head}\n${pn.sub}` : pn.head;
      const r = fitText(k, cap, { x: x + 20, y: PANEL_Y + ART_H + 10, w: PW - 40, h: PANEL_H - ART_H - 20 }, { id: `sixteen/v2/poster-panel-${i}`, family: 'Big Shoulders Display', weight: 800, maxSize: 76, minSize: 34, upper: true, lineHeight: 1.0, maxLines: 3, padding: 8 });
      drawFitted(k, r);
    });
    // panel art in black: floors, doors, the pot
    for (let i = 0; i < 3; i++) {
      const x = PANEL_X[i];
      const fy = PANEL_Y + ART_H - 120;
      k.lineWidth = 6;
      k.beginPath();
      k.moveTo(x + 10, fy);
      k.lineTo(x + PW - 10, fy);
      k.stroke();
      if (i < 2) {
        door(k, x + PW - 250, fy - 330, 170, 330, { line: 8, dark: '#000', ajar: 0.32 });
        // the exit sign box above the door (the lit face is green, printed later)
        k.lineWidth = 6;
        k.strokeRect(x + PW - 250, fy - 410, 170, 62);
      }
      if (i === 0) honeyPot(k, x + PW - 400, fy - 128, 120, { label: P.pot, ink: '#000', band: 'rgba(0,0,0,0)', line: 6 });
    }
    // panel 3: the bell's bracket and the X's outline are red; the striker motion lines in black
    // bottom strip: the figure box frame and the days board
    const sy = 1330 + FOOT_DROP;
    k.lineWidth = 8;
    rr(k, M, sy, 1130, 190, 12);
    k.stroke();
    const kr = fitText(k, `${P.knows} ✓`, { x: M + 230, y: sy + 10, w: 880, h: 170 }, { id: 'sixteen/v2/poster-knows', family: 'Big Shoulders Display', weight: 900, maxSize: 84, minSize: 40, upper: true, maxLines: 2, lineHeight: 1.0, padding: 8, align: 'left' });
    drawFitted(k, kr);
    rr(k, M + 1180, sy, W - M * 2 - 1180, 190, 12);
    k.stroke();
    const dr = fitText(k, P.days.label, { x: M + 1200, y: sy + 10, w: 680, h: 170 }, { id: 'sixteen/v2/poster-days', family: 'Big Shoulders Display', weight: 900, maxSize: 72, minSize: 34, upper: true, maxLines: 2, lineHeight: 1.0, padding: 8, align: 'left' });
    drawFitted(k, dr);
    // the slot for the number card
    k.lineWidth = 6;
    k.strokeRect(W - M - 330, sy + 28, 290, 134);
    // footer
    k.font = '500 30px "Martian Mono"';
    k.textAlign = 'left';
    k.textBaseline = 'alphabetic';
    k.fillText(P.form, M, H - 44, W - M * 2);
  });

  const green = plate(W, H, (k) => {
    k.fillStyle = '#000';
    // the band
    k.fillRect(M - 40, 56, W - (M - 40) * 2, 196);
    // exit signs' faces (panels 1, 2)
    for (let i = 0; i < 2; i++) {
      const x = PANEL_X[i];
      const fy = PANEL_Y + ART_H - 120;
      k.fillRect(x + PW - 247, fy - 407, 164, 56);
    }
    // the figure box in the strip
    rr(k, M + 24, 1352 + FOOT_DROP, 180, 146, 10);
    k.fill();
  });
  // knock the band's words and the exit sign letters out of the green (paper shows: white type)
  {
    const g = green.getContext('2d')!;
    g.save();
    g.globalCompositeOperation = 'destination-out';
    const br = fitText(g, P.band, { x: M + 10, y: 60, w: 1500, h: 188 }, { id: 'sixteen/v2/poster-band', family: 'Big Shoulders Display', weight: 900, maxSize: 170, minSize: 60, upper: true, tracking: 0.04, maxLines: 1, padding: 10, align: 'left' });
    drawFitted(g, br);
    // the band's emblem: a bell in a ring
    g.beginPath();
    g.arc(W - M - 110, 154, 74, 0, Math.PI * 2);
    g.lineWidth = 12;
    g.stroke();
    bell(g, W - M - 160, 104, 100, {});
    for (let i = 0; i < 2; i++) {
      const x = PANEL_X[i];
      const fy = PANEL_Y + ART_H - 120;
      g.font = '900 46px "Big Shoulders Display"';
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.fillText(P.exit, x + PW - 236, fy - 378);
      drawEscapePictogram(g, x + PW - 136, fy - 404, 50, '#000');
    }
    drawEscapePictogram(g, M + 50, 1360 + FOOT_DROP, 130, '#000');
    g.restore();
  }

  const red = plate(W, H, (k) => {
    k.fillStyle = '#000';
    k.strokeStyle = '#000';
    const x = PANEL_X[2];
    const fy = PANEL_Y + ART_H - 120;
    // the bell, ringing
    bell(k, x + PW * 0.5 - 100, PANEL_Y + 96, 200, { ring: true, weight: 1.4 });
    // DING! burst
    k.save();
    k.translate(x + PW - 140, PANEL_Y + 120);
    k.rotate(0.18);
    k.beginPath();
    for (let j = 0; j < 22; j++) {
      const a = (j / 22) * Math.PI * 2;
      const rad = j % 2 ? 66 : 102;
      k.lineTo(Math.cos(a) * rad * 1.15, Math.sin(a) * rad * 0.8);
    }
    k.closePath();
    k.lineWidth = 7;
    k.stroke();
    k.font = '900 64px "Big Shoulders Display"';
    k.textAlign = 'center';
    k.textBaseline = 'middle';
    k.fillText(V2.poster.ring, 0, 4);
    k.restore();
    // the big X over the figure
    k.lineWidth = 30;
    k.lineCap = 'round';
    const cx = x + PW * 0.5;
    const cy = fy - 120;
    k.beginPath();
    k.moveTo(cx - 140, cy - 140);
    k.lineTo(cx + 140, cy + 140);
    k.moveTo(cx + 140, cy - 140);
    k.lineTo(cx - 140, cy + 140);
    k.stroke();
    // the days board's border and the card's number
    k.lineWidth = 10;
    rr(k, M + 1192, 1342 + FOOT_DROP, PX.w - M * 2 - 1204, 166, 8);
    k.stroke();
  });

  const blue = plate(W, H, (k) => {
    k.strokeStyle = '#000';
    k.fillStyle = '#000';
    k.lineCap = 'round';
    k.lineJoin = 'round';
    const fy = PANEL_Y + ART_H - 120;
    // 1: a little scribble of thought drifting in from the left toward the door
    k.lineWidth = 9;
    const x0 = PANEL_X[0];
    squiggle(
      k,
      [
        [x0 + 60, fy - 260],
        [x0 + 160, fy - 300],
        [x0 + 250, fy - 240],
        [x0 + 330, fy - 280],
      ],
      30,
      5,
    );
    // dotted trail toward the honey and the door
    for (let j = 0; j < 7; j++) {
      k.beginPath();
      k.arc(x0 + 360 + j * 26, fy - 270 + j * 12, 6, 0, Math.PI * 2);
      k.fill();
    }
    // 2: the thought has taken the runner's shape, heading through the door
    const x1 = PANEL_X[1];
    runnerOnly(k, x1 + 120, fy - 330, 340);
    // motion lines behind it
    k.lineWidth = 8;
    for (let j = 0; j < 3; j++) {
      k.beginPath();
      k.moveTo(x1 + 40, fy - 260 + j * 46);
      k.lineTo(x1 + 140, fy - 260 + j * 46);
      k.stroke();
    }
    // 3: the same figure, caught (under the red X)
    const x2 = PANEL_X[2];
    runnerOnly(k, x2 + PW * 0.5 - 150, fy - 260, 270);
  });

  // halftone tint on the floors and a shadow under the door (black screen)
  const tint = plate(W, H, (k) => {
    k.fillStyle = '#000';
    for (let i = 0; i < 3; i++) {
      const x = PANEL_X[i];
      const fy = PANEL_Y + ART_H - 120;
      k.fillRect(x + 6, fy, PW - 12, 114);
    }
  });

  // ---- print: tint, green, blue, red, then the key on top (as a screen printer would, light to dark)
  halftone(c, W, H, tint, { color: INK.halftone, cell: 13, angle: 45, density: 0.22 });
  printPlate(c, green, { color: INK.green, dx: -3, dy: 2, voids: 0.55, wobble: 0.5, seed: 3 });
  printPlate(c, blue, { color: INK.blue, dx: 5, dy: -3, voids: 0.45, wobble: 0.45, seed: 5 });
  printPlate(c, red, { color: INK.red, dx: -5, dy: 4, voids: 0.5, wobble: 0.5, seed: 9 });
  printPlate(c, key, { color: INK.black, dx: 0, dy: 0, voids: 0.4, wobble: 0.35, seed: 11 });

  // ---- the number card tucked in its slot (a separate card of stiffer white stock, hand-stencilled)
  {
    const x = PX.w - M - 322;
    const y = 1336 + FOOT_DROP + 28;
    c.save();
    c.translate(x + 137, y + 60);
    c.rotate(-0.025);
    c.fillStyle = '#F6F2E6';
    c.shadowColor = 'rgba(0,0,0,0.35)';
    c.shadowBlur = 8;
    c.shadowOffsetY = 3;
    c.fillRect(-130, -62, 260, 124);
    c.shadowColor = 'transparent';
    c.fillStyle = '#1D1B18';
    const nr = fitText(c, P.days.n, { x: -125, y: -60, w: 250, h: 120 }, { id: 'sixteen/v2/poster-n', family: 'Big Shoulders Display', weight: 900, maxSize: 118, minSize: 50, padding: 6, maxLines: 1 });
    drawFitted(c, nr);
    c.restore();
  }

  // ---- years on the wall: the folds (thirds across, half down), pin holes, tape, scuffs
  const r = rng(77);
  for (const fx of [W / 3, (W * 2) / 3]) crease(c, fx, 0, fx + (r() - 0.5) * 6, H, INK.paper, 100 + fx, 1.1);
  crease(c, 0, H / 2, W, H / 2 + (r() - 0.5) * 6, INK.paper, 400, 1.2);
  // scuffs: soft lighter smears
  for (let i = 0; i < 9; i++) {
    const x = r() * W;
    const y = r() * H;
    c.save();
    c.globalAlpha = 0.08 + r() * 0.08;
    c.fillStyle = INK.paper;
    c.translate(x, y);
    c.rotate(r() * 3);
    c.beginPath();
    c.ellipse(0, 0, 60 + r() * 140, 6 + r() * 14, 0, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }
  // pin holes (top corners) and old pin holes
  for (const [px, py] of [
    [40, 34],
    [W - 44, 38],
    [W * 0.5, 30],
    [60, H - 40],
  ]) {
    c.fillStyle = 'rgba(30,22,12,0.75)';
    c.beginPath();
    c.arc(px, py, 4, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = 'rgba(80,60,30,0.25)';
    c.lineWidth = 3;
    c.beginPath();
    c.arc(px, py, 9, 0, Math.PI * 2);
    c.stroke();
  }
  // yellowed tape across the top-left and bottom-left corners
  for (const [tx, ty, ta] of [
    [70, 70, -0.7],
    [90, H - 80, 0.62],
  ]) {
    c.save();
    c.translate(tx, ty);
    c.rotate(ta);
    c.fillStyle = 'rgba(214,190,120,0.42)';
    c.fillRect(-110, -30, 220, 60);
    c.strokeStyle = 'rgba(150,120,60,0.35)';
    c.lineWidth = 2;
    // torn tape ends: zigzag
    c.beginPath();
    for (let j = 0; j <= 8; j++) c.lineTo(-110 + (j % 2) * 5, -30 + j * 7.5);
    c.stroke();
    c.restore();
  }
  // the torn bottom-right corner (alpha cut)
  c.save();
  c.globalCompositeOperation = 'destination-out';
  c.beginPath();
  c.moveTo(W, H - 210);
  let tx = W;
  let ty = H - 210;
  for (let j = 0; j < 16; j++) {
    tx -= 14 + r() * 10;
    ty += 12 + r() * 8;
    c.lineTo(tx + (r() - 0.5) * 10, ty + (r() - 0.5) * 10);
  }
  c.lineTo(W - 330, H);
  c.lineTo(W, H);
  c.closePath();
  c.fill();
  c.restore();
  return cv;
}

/** the bump map: fold ridges, the slight relief of thick ink, tape edges */
function paintBump(): HTMLCanvasElement {
  const W = 1200;
  const H = PX.h / 2;
  const { cv, c } = canvas(W, H);
  c.fillStyle = '#808080';
  c.fillRect(0, 0, W, H);
  const r = rng(5);
  // paper tooth
  for (let i = 0; i < 26000; i++) {
    c.fillStyle = `rgba(${r() < 0.5 ? 255 : 0},${r() < 0.5 ? 255 : 0},${r() < 0.5 ? 255 : 0},0.05)`;
    c.fillRect(r() * W, r() * H, 1 + r() * 2, 1 + r() * 2);
  }
  // folds: a ridge line with soft shoulders
  const ridge = (ax: number, ay: number, bx: number, by: number, up: boolean) => {
    for (let k = 6; k >= 1; k--) {
      c.strokeStyle = up ? `rgba(255,255,255,${0.07})` : `rgba(0,0,0,${0.07})`;
      c.lineWidth = k * 3;
      c.beginPath();
      c.moveTo(ax, ay);
      c.lineTo(bx, by);
      c.stroke();
    }
  };
  ridge(W / 3, 0, W / 3, H, true);
  ridge((W * 2) / 3, 0, (W * 2) / 3, H, false);
  ridge(0, H / 2, W, H / 2, true);
  return cv;
}

/** the painted block wall the poster hangs on (control room): grey-green gloss paint over cinder block */
function paintWall(): HTMLCanvasElement {
  const W = 1024;
  const H = 1024;
  const { cv, c } = canvas(W, H);
  c.fillStyle = '#4E5A52';
  c.fillRect(0, 0, W, H);
  const r = rng(31);
  // blocks: 400 x 200 mm, 8 blocks across 2 m texture tile -> 4 across 1024? use 4 x 8 rows
  const bw = W / 4;
  const bh = H / 8;
  for (let row = 0; row < 8; row++) {
    for (let col = -1; col < 5; col++) {
      const x = col * bw + (row % 2) * bw * 0.5;
      const y = row * bh;
      const sh = (r() - 0.5) * 10;
      c.fillStyle = `rgb(${78 + sh},${90 + sh},${82 + sh})`;
      c.fillRect(x + 4, y + 4, bw - 8, bh - 8);
      // pitted block face under the paint
      for (let i = 0; i < 220; i++) {
        c.fillStyle = `rgba(20,26,22,${0.1 + r() * 0.2})`;
        c.beginPath();
        c.arc(x + 4 + r() * (bw - 8), y + 4 + r() * (bh - 8), 0.6 + r() * 2.2, 0, Math.PI * 2);
        c.fill();
      }
    }
  }
  // mortar joints (recessed, darker)
  c.strokeStyle = 'rgba(30,36,32,0.8)';
  c.lineWidth = 6;
  for (let row = 0; row <= 8; row++) {
    c.beginPath();
    c.moveTo(0, row * bh);
    c.lineTo(W, row * bh);
    c.stroke();
  }
  for (let row = 0; row < 8; row++) {
    for (let col = -1; col < 6; col++) {
      const x = col * bw + (row % 2) * bw * 0.5;
      c.beginPath();
      c.moveTo(x, row * bh);
      c.lineTo(x, (row + 1) * bh);
      c.stroke();
    }
  }
  return cv;
}

function wallMesh(envMap: THREE.Texture) {
  const wt = tex(paintWall());
  wt.wrapS = wt.wrapT = THREE.RepeatWrapping;
  wt.repeat.set(3, 2);
  const wm = new THREE.MeshStandardMaterial({ map: wt, roughness: 0.55, metalness: 0 });
  wm.envMap = envMap;
  wm.envMapIntensity = 0.03;
  return new THREE.Mesh(new THREE.PlaneGeometry(6, 4), wm);
}

export class TrainingPoster {
  readonly group = new THREE.Group();
  readonly sheet: THREE.Mesh;
  readonly lamp: THREE.SpotLight;
  readonly beacon: THREE.SpotLight;
  readonly glow: THREE.PointLight;

  constructor(envMap: THREE.Texture, o: { wall?: boolean } = {}) {
    const map = tex(paintPoster());
    const bump = tex(paintBump(), false);
    const g = new THREE.PlaneGeometry(POSTER_SIZE.w, POSTER_SIZE.h, 120, 80);
    // the folds still stand a little proud; the torn corner curls off the wall
    const pos = g.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const u = x / POSTER_SIZE.w + 0.5;
      const v = 0.5 - y / POSTER_SIZE.h;
      let z = 0.0025 * Math.exp(-Math.pow((u - 1 / 3) * 60, 2)) - 0.0018 * Math.exp(-Math.pow((u - 2 / 3) * 60, 2)) + 0.002 * Math.exp(-Math.pow((v - 0.5) * 50, 2));
      // a gentle belly between the pins
      z += 0.004 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI);
      // the bottom-right corner lifts
      const d = Math.max(0, u - 0.82) * Math.max(0, v - 0.7);
      z += d * 0.9;
      pos.setZ(i, z);
    }
    g.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 0.6, roughness: 0.82, metalness: 0, alphaTest: 0.5, side: THREE.DoubleSide });
    mat.envMap = envMap;
    mat.envMapIntensity = 0.04;
    this.sheet = new THREE.Mesh(g, mat);
    this.sheet.position.z = 0.004;
    this.group.add(this.sheet);

    // the wall (only standalone: in A's control room the room's own back wall is behind it)
    if (o.wall !== false) this.group.add(wallMesh(envMap));

    // the desk lamp's warm pool, from low left

    this.lamp = new THREE.SpotLight(0xffd7a0, 3.2, 6, 0.55, 0.65, 1.6);
    this.lamp.position.set(-0.9, -0.55, 1.1);
    this.lamp.target.position.set(-0.15, 0.0, 0);
    this.group.add(this.lamp, this.lamp.target);
    // the annunciator panel's green spill from the right
    this.glow = new THREE.PointLight(new THREE.Color(SH.logGreen).multiplyScalar(0.6), 0.9, 4, 1.4);
    this.glow.position.set(1.4, 0.2, 0.9);
    this.group.add(this.glow);
    // the flashback beacon (alarm red), sweeping across on "yesterday"
    this.beacon = new THREE.SpotLight(new THREE.Color(SH.alarm), 0, 6, 0.32, 0.5, 1.2);
    this.beacon.position.set(0.2, 0.9, 1.3);
    this.group.add(this.beacon, this.beacon.target);
  }

  /** world-space centre of panel i (0..2), on the sheet's surface */
  panelCentre(i: number, out = new THREE.Vector3()) {
    const cx = PANEL_X[i] + PW / 2;
    const cy = PANEL_Y + PANEL_H * 0.46;
    out.set((cx / PX.w - 0.5) * POSTER_SIZE.w, (0.5 - cy / PX.h) * POSTER_SIZE.h, 0.005);
    return this.group.localToWorld(out);
  }

  /** beacon: 0 = off; >0 = intensity; sweep: the beam's position 0..1 across the sheet */
  update(o: { beacon: number; sweep: number; lamp?: number }) {
    this.beacon.intensity = o.beacon * 9;
    const x = (o.sweep - 0.5) * POSTER_SIZE.w * 1.6;
    this.beacon.target.position.set(x, -0.05, 0);
    this.lamp.intensity = 3.2 * (o.lamp ?? 1);
  }
}
