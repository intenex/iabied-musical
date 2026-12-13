import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { seg, clamp01 } from '../../../kit/anim.ts';
import { springKick } from '../../../kit/motion.ts';
import { V3 } from '../copy.ts';
import { mkCanvas, mkTexture, h2 } from './e-art.ts';

/**
 * THE REACTOR'S ANSWERS (builder E, v3 S1: "It never made itself hotter on purpose, never told the crew that
 * everything was fine."). Two typed slips taped into the REACTOR curse panel's empty right-hand column, the column
 * where the AI twin has its WORSE tiles: HOTTER ON PURPOSE? NO · JUST PHYSICS beside FEEDS ITSELF (the curse that
 * did make it hotter, by physics), and TOLD THE CREW "ALL FINE"? NO · ITS LAMPS TOLD THE TRUTH beside
 * COMPLICATIONS. Each is slapped on as its line starts (a little press and settle). Lit by the panel's own amber.
 *
 *   const slips = new Slips(cin, room);  ctx.group.add(slips.group)
 *   slips.update(t, [tHotter, tFine])   every sub-frame (each slip lands at its time)
 *   slips.anchor(i) → world centre of slip i
 */

/** tweakables (m): slip size, the column's x offset from the panel centre, the press */
export const SLIP = {
  w: 0.205,
  h: 0.118,
  /** from the curse panel's centre (x) to the slip's centre: the empty column (A's WORSE column, x = W/2 − 0.1) */
  dx: 0.315,
  /** in front of the panel face: A's panel front is z = 0.12, and the curse panels hang pc-room's CURSE_STANDOFF (0.025)
   *  off the wall (sweep 9: at 0.1235 the slips sat 2 cm inside the panel and showed for one frame each as they slapped
   *  on) */
  z: 0.12 + 0.025 + 0.0035,
  /** a slight tilt each (rad), as taped by hand */
  rot: [-0.035, 0.028],
  /** the slap: how far off the face it starts (m) and how long it takes (s) */
  lift: 0.035,
  dur: 0.16,
  /** the typewriter's two ribbons: the question's black and the answer's red. The red is a deep oxblood: under the
   *  panel's amber lamps the paper reads orange, and the brighter '#B22A20' sat on it at about 2.4 to 1 (sweep 10
   *  round 3, critic row 5); `strike` is the lightest a glyph is struck (0..1) */
  ink: { q: '#1c1a17', a: '#84150E', strike: 0.82 },
};

export class Slips {
  readonly group = new THREE.Group();
  private meshes: THREE.Mesh[] = [];
  private homes: THREE.Vector3[] = [];

  constructor(cin: Cinema, at: { curses: THREE.Vector3; rows: THREE.Vector3[] }) {
    const texts = [V3.dumb.hotter, V3.dumb.fine];
    texts.forEach((tx, i) => {
      const [cv, c] = mkCanvas(1024, Math.round((1024 * SLIP.h) / SLIP.w));
      drawSlip(c, cv.width, cv.height, tx.q, tx.a, `pc/v3/slip-${i}`, i);
      const mat = new THREE.MeshStandardMaterial({ map: mkTexture(cv), roughness: 0.88, transparent: true, alphaTest: 0.02 });
      mat.envMap = cin.envMap;
      mat.envMapIntensity = 0.03;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(SLIP.w, SLIP.h), mat);
      const row = at.rows[i];
      const home = new THREE.Vector3(at.curses.x + SLIP.dx, row.y, SLIP.z);
      m.position.copy(home);
      m.rotation.z = SLIP.rot[i];
      m.visible = false;
      this.group.add(m);
      this.meshes.push(m);
      this.homes.push(home);
    });
  }

  /** the paper's response to the light it gets (its albedo, 1 = as drawn): v3's `SLIP_LIGHT` lifts it while
   *  `lamps14` turns the panel's bulkhead down, so the slips keep the brightness they had */
  light(k: number) {
    for (const m of this.meshes) (m.material as THREE.MeshStandardMaterial).color.setScalar(k);
  }

  anchor(i: number) {
    return this.homes[i].clone();
  }

  update(t: number, times: number[]) {
    this.meshes.forEach((m, i) => {
      const t0 = times[i];
      m.visible = t >= t0 - 0.02;
      if (!m.visible) return;
      const u = clamp01((t - t0) / SLIP.dur);
      const press = springKick(t, t0 + SLIP.dur, 9, 0.4);
      m.position.copy(this.homes[i]);
      m.position.z += SLIP.lift * (1 - u) * (1 - u) - 0.002 * press;
      m.position.y += 0.01 * (1 - u);
      m.rotation.z = SLIP.rot[i] + 0.12 * (1 - u) * (i ? -1 : 1);
      const sc = 1 + 0.04 * (1 - u);
      m.scale.set(sc, sc, 1);
      (m.material as THREE.MeshStandardMaterial).opacity = seg(t, t0 - 0.02, t0 + 0.05);
    });
  }
}

/** a typed slip: the question in black, the answer in red ribbon, a strip of tape across the top */
function drawSlip(c: CanvasRenderingContext2D, w: number, h: number, q: string, a: string, id: string, seed: number) {
  // the paper (a torn bottom edge)
  c.clearRect(0, 0, w, h);
  c.fillStyle = '#EFE8D4';
  c.beginPath();
  c.moveTo(0, h * 0.06);
  c.lineTo(w, h * 0.06);
  for (let x = w; x >= 0; x -= 12) c.lineTo(x, h - 4 - 7 * h2(x + seed * 31, 3));
  c.closePath();
  c.fill();
  for (let k = 0; k < 1600; k++) {
    c.fillStyle = `rgba(${h2(k, seed) > 0.5 ? '255,255,250' : '110,95,70'},${0.06 * h2(k, 2)})`;
    c.fillRect(h2(k, 3) * w, h * 0.06 + h2(k, 4) * h * 0.9, 2, 2);
  }
  // typed lines (a typewriter's uneven strike: each glyph a hair lighter or darker)
  const pad = w * 0.06;
  const typed = (txt: string, y: number, hh: number, color: string, idk: string, weight: number) => {
    const r = fitText(c, txt, { x: pad, y, w: w - pad * 2, h: hh }, { id: idk, family: 'Martian Mono', weight, maxSize: hh * 0.72, minSize: 14, upper: true, align: 'left', maxLines: 2, lineHeight: 1.12, padding: 2 });
    c.font = r.font;
    for (const L of r.lines) {
      let x = L.x;
      let i = 0;
      for (const ch of L.text) {
        c.globalAlpha = SLIP.ink.strike + (1 - SLIP.ink.strike) * h2(i + seed * 7, y);
        c.fillStyle = color;
        c.fillText(ch, x, L.y + (h2(i, seed + y) - 0.5) * 2);
        x += c.measureText(ch).width + r.tracking;
        i++;
      }
    }
    c.globalAlpha = 1;
  };
  // each on up to two lines, so a long answer is typed big enough to read from across the room
  typed(q, h * 0.13, h * 0.38, SLIP.ink.q, `${id}-q`, 500);
  typed(a, h * 0.53, h * 0.4, SLIP.ink.a, `${id}-a`, 700);
  // tape across the top
  c.fillStyle = 'rgba(236,226,190,0.55)';
  c.save();
  c.translate(w / 2, h * 0.06);
  c.rotate((h2(seed, 9) - 0.5) * 0.06);
  c.fillRect(-w * 0.16, -h * 0.07, w * 0.32, h * 0.16);
  c.restore();
}
