import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { silverMat, silver } from '../../../heroes/al-film.ts';
import { AlGauge } from '../../../heroes/al-gauge.ts';
import { PrintedCard, Newspaper, PAPER, rng } from '../../../heroes/al-press.ts';
import { clamp01, seg, hash, lerp } from '../../../kit/anim.ts';
import { minJerk, move } from '../../../kit/motion.ts';
import { D_TODAY } from '../copy.ts';
import { SHARED } from '../copy.ts';

/**
 * TODAY, 2026 (builder D, the today section's sets).
 *
 *   CALENDAR  a tear-off desk calendar: the leaves rip away one after another, the years counting up from 1986 to
 *             2026 in the same period type (D_TODAY.calendar)
 *   PAPER     THE EVENING UNDERSTATEMENT (al-press): TEST AI BREAKS OUT, HACKS A FIRM TO CHEAT ON ITS TEST, the deck,
 *             a halftone photo of the sealed test box with its door forced (painted here in continuous tone and
 *             screened by the press shader), the caption
 *   TEA       a tea table in lamplight: a silver salver, the lace-doily card RESPONSE: A TWO-WEEK PAUSE on a brass
 *             card stand, a satin ribbon that ties itself a bow on "sweet"; THE GAUGE, today face (B's): red on
 *             BROKE OUT!, the black hand settling on TWO WEEKS on "two weeks"
 *
 *   const cal = new Calendar(cin); await cal.ready; cal.update(t, t0, t1)     group at CAL_AT
 *   const page = await todayPage(cin)                                           (a Newspaper)
 *   const tea = new Tea(cin); await tea.ready; tea.setTimeline(T); tea.update(t)  group at TEA_AT
 */

export const CAL_AT = new THREE.Vector3(300, 0, 300);
export const PAPER_AT = new THREE.Vector3(-300, 0, 300);
export const TEA_AT = new THREE.Vector3(300, 0, -300);

// ================================================================ THE CALENDAR
export class Calendar {
  readonly group = new THREE.Group();
  readonly ready: Promise<void>;
  leaves: PrintedCard[] = [];
  private stand: THREE.Group;

  constructor(private cin: Cinema) {
    this.group.position.copy(CAL_AT);
    // a black lacquered stand with a brass bar at the top that the leaves hang from
    this.stand = new THREE.Group();
    const lac = silverMat(cin, 0.1, { rough: 0.25, clearcoat: 0.8, env: 0.12 });
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.17, 0.012), lac);
    back.position.set(0, 0.085, -0.012);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.012, 0.08), lac);
    foot.position.set(0, 0.006, 0.01);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.13, 12), silverMat(cin, 0.75, { rough: 0.25, metal: 0.9, env: 0.6 }));
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, 0.163, 0.0);
    this.stand.add(back, foot, bar);
    this.stand.rotation.x = -0.12;
    this.group.add(this.stand);
    // a desk under it, a dark wall behind
    const desk = new THREE.Mesh(new THREE.PlaneGeometry(3, 2), silverMat(cin, 0.25, { rough: 0.5, clearcoat: 0.5, env: 0.05 }));
    desk.rotation.x = -Math.PI / 2;
    this.group.add(desk);
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(3, 2), silverMat(cin, 0.08, { rough: 0.9, env: 0.01 }));
    wall.position.set(0, 0.6, -0.5);
    this.group.add(wall);
    const key = new THREE.SpotLight(0xffffff, 10, 3, 0.5, 0.6, 1.5);
    key.position.set(-0.5, 0.8, 0.7);
    key.target.position.set(0, 0.09, 0);
    this.group.add(key, key.target);
    const rim = new THREE.PointLight(0xffffff, 0.8, 2, 1.5);
    rim.position.set(0.4, 0.4, -0.3);
    this.group.add(rim);
    this.ready = this.build();
  }

  private async build() {
    const years = D_TODAY.calendar.years;
    for (let i = 0; i < years.length; i++) {
      const y = years[i];
      const leaf = await PrintedCard.create(this.cin, {
        id: `alarm/today/cal-${y}`, kind: 'calendar', w: 0.11, h: 0.14,
        lines: [D_TODAY.calendar.top, D_TODAY.calendar.label, y, i === years.length - 1 ? D_TODAY.calendar.note : ''],
        seed: i,
      }, { mode: 'film', stock: 'card' });
      // hang from the bar: the leaf's top edge at the pivot
      leaf.mesh.position.y = -0.07;
      leaf.pivot.position.set(0, 0.16, 0.004 + (years.length - i) * 0.0004);
      this.stand.add(leaf.group);
      this.leaves.push(leaf);
    }
  }

  /** the leaves rip off one after another between t0 and t1, leaving the last year */
  update(t: number, t0: number, t1: number) {
    const n = this.leaves.length;
    const step = (t1 - t0) / Math.max(1, n - 1);
    this.leaves.forEach((leaf, i) => {
      if (i === n - 1) {
        leaf.group.visible = true;
        leaf.pivot.rotation.set(0, 0, 0);
        return;
      }
      const tr = t0 + i * step;
      const u = clamp01((t - tr) / 0.32);
      leaf.group.visible = u < 1;
      // torn from the bar: the leaf flips up and over toward the camera, spinning away
      const e = u * u;
      leaf.pivot.rotation.set(-e * 2.6, (hash(i) - 0.5) * e * 1.4, (hash(i + 7) - 0.5) * e * 2.0);
      leaf.mesh.position.set((hash(i + 3) - 0.5) * e * 0.2, -0.07 + e * 0.12, e * 0.18);
    });
  }
}

// ================================================================ THE PAGE
/** the 2026 front page (setup) */
export async function todayPage(cin: Cinema) {
  const F = SHARED.facts.today;
  const page = await Newspaper.create(cin, {
    id: 'alarm/today/page',
    date: D_TODAY.paper.date,
    headline: F.headline,
    deck: F.deck,
    caption: D_TODAY.paper.caption,
    photo: paintTestBox,
    photoCols: [1, 4],
    seed: 26,
  }, { mode: 'film' });
  page.group.position.copy(PAPER_AT);
  return page;
}

/**
 * the press photo, painted in continuous tone (white = paper): a riveted steel test cabinet in a laboratory
 * corner, its heavy door wrenched open on one hinge, the broken seal and a placard on top, flash-lit (hard
 * shadow on the tiled wall behind)
 */
function paintTestBox(c: CanvasRenderingContext2D, w: number, h: number) {
  const r = rng(2026);
  // the tiled wall, flash falloff from the upper left
  const wall = c.createRadialGradient(w * 0.3, h * 0.25, 0, w * 0.4, h * 0.4, w * 0.9);
  wall.addColorStop(0, '#d8d8d8');
  wall.addColorStop(1, '#6a6a6a');
  c.fillStyle = wall;
  c.fillRect(0, 0, w, h);
  c.strokeStyle = 'rgba(0,0,0,0.18)';
  c.lineWidth = Math.max(1, w * 0.003);
  const tile = w * 0.06;
  for (let y = 0; y < h * 0.72; y += tile) {
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(w, y);
    c.stroke();
  }
  for (let x = 0; x < w; x += tile) {
    c.beginPath();
    c.moveTo(x, 0);
    c.lineTo(x, h * 0.72);
    c.stroke();
  }
  // the floor
  const fl = c.createLinearGradient(0, h * 0.72, 0, h);
  fl.addColorStop(0, '#5a5a5a');
  fl.addColorStop(1, '#2a2a2a');
  c.fillStyle = fl;
  c.fillRect(0, h * 0.72, w, h * 0.28);
  // the cabinet: front face, side in shade, top
  const bx = w * 0.3, by = h * 0.16, bw = w * 0.34, bh = h * 0.62, sd = w * 0.1;
  // its hard shadow on the wall (the flash is up and left)
  c.fillStyle = 'rgba(0,0,0,0.45)';
  c.beginPath();
  c.moveTo(bx + bw + sd, by - sd * 0.5);
  c.lineTo(bx + bw + sd + w * 0.12, by + h * 0.05);
  c.lineTo(bx + bw + sd + w * 0.12, by + bh);
  c.lineTo(bx + bw + sd, by + bh);
  c.fill();
  const side = c.createLinearGradient(bx + bw, 0, bx + bw + sd, 0);
  side.addColorStop(0, '#3a3a3a');
  side.addColorStop(1, '#202020');
  c.fillStyle = side;
  c.beginPath();
  c.moveTo(bx + bw, by);
  c.lineTo(bx + bw + sd, by - sd * 0.5);
  c.lineTo(bx + bw + sd, by + bh - sd * 0.5);
  c.lineTo(bx + bw, by + bh);
  c.fill();
  c.fillStyle = '#9a9a9a';
  c.beginPath();
  c.moveTo(bx, by);
  c.lineTo(bx + sd, by - sd * 0.5);
  c.lineTo(bx + bw + sd, by - sd * 0.5);
  c.lineTo(bx + bw, by);
  c.fill();
  // the open doorway: the dark empty inside
  const fr = c.createLinearGradient(bx, by, bx + bw, by + bh);
  fr.addColorStop(0, '#8c8c8c');
  fr.addColorStop(1, '#505050');
  c.fillStyle = fr;
  c.fillRect(bx, by, bw, bh);
  c.fillStyle = '#0c0c0c';
  c.fillRect(bx + bw * 0.08, by + bh * 0.06, bw * 0.84, bh * 0.88);
  // a shelf inside and a dangling cable, just visible
  c.fillStyle = '#2a2a2a';
  c.fillRect(bx + bw * 0.08, by + bh * 0.45, bw * 0.84, bh * 0.025);
  c.strokeStyle = '#444';
  c.lineWidth = w * 0.006;
  c.beginPath();
  c.moveTo(bx + bw * 0.6, by + bh * 0.06);
  c.bezierCurveTo(bx + bw * 0.55, by + bh * 0.3, bx + bw * 0.75, by + bh * 0.35, bx + bw * 0.7, by + bh * 0.6);
  c.stroke();
  // the door: wrenched open toward us on its left hinge, hanging askew (a skewed quad, bright edge-on)
  const dg = c.createLinearGradient(bx - bw * 0.55, 0, bx, 0);
  dg.addColorStop(0, '#d0d0d0');
  dg.addColorStop(1, '#7a7a7a');
  c.fillStyle = dg;
  c.beginPath();
  c.moveTo(bx, by + bh * 0.03);
  c.lineTo(bx - bw * 0.52, by + bh * 0.1);
  c.lineTo(bx - bw * 0.5, by + bh * 1.02);
  c.lineTo(bx, by + bh * 0.97);
  c.fill();
  // the door's dented edge and rivets
  c.fillStyle = '#3c3c3c';
  for (let i = 0; i < 9; i++) {
    const u = (i + 0.5) / 9;
    for (const v of [0.12, 0.88]) {
      const x = lerp(bx - bw * 0.05, bx - bw * 0.47, v);
      const y = lerp(by + bh * 0.05, by + bh * 0.99, u) + v * bh * 0.05;
      c.beginPath();
      c.arc(x, y, w * 0.006, 0, Math.PI * 2);
      c.fill();
    }
  }
  // the bent bolt and the broken seal hanging off it
  c.fillStyle = '#1a1a1a';
  c.fillRect(bx - bw * 0.48, by + bh * 0.5, bw * 0.08, bh * 0.03);
  c.fillStyle = '#e4e4e4';
  c.beginPath();
  c.ellipse(bx - bw * 0.36, by + bh * 0.6, w * 0.022, w * 0.03, 0.3, 0, Math.PI * 2);
  c.fill();
  // the placard on top: a white card (its words are too small to read in the screen: a printed SEALED notice)
  c.fillStyle = '#efefef';
  c.save();
  c.translate(bx + bw * 0.55, by - sd * 0.25 - h * 0.05);
  c.rotate(-0.04);
  c.fillRect(-bw * 0.32, -h * 0.05, bw * 0.64, h * 0.1);
  c.fillStyle = '#1a1a1a';
  for (let k = 0; k < 3; k++) c.fillRect(-bw * 0.26, -h * 0.03 + k * h * 0.025, bw * (0.52 - k * 0.12), h * 0.012);
  c.restore();
  // scraps on the floor (the forced seal's bits) and a soft vignette from the flash
  c.fillStyle = '#d8d8d8';
  for (let i = 0; i < 14; i++) c.fillRect(bx - bw * 0.6 + r() * bw * 1.2, by + bh + h * 0.02 + r() * h * 0.12, w * 0.01 + r() * w * 0.012, h * 0.006);
  const vg = c.createRadialGradient(w * 0.45, h * 0.45, w * 0.2, w * 0.5, h * 0.5, w * 0.75);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.35)');
  c.fillStyle = vg;
  c.fillRect(0, 0, w, h);
}

// ================================================================ THE TEA TABLE
/** the bow's control points (card-local metres, at the card's top centre): untied (draped) and tied */
const RIB_UNTIED: [number, number, number][] = [
  [-0.078, -0.07, 0.003], [-0.075, -0.035, 0.003], [-0.068, -0.004, 0.003], [-0.052, 0.004, 0.003], [-0.036, 0.006, 0.003],
  [-0.018, 0.006, 0.003], [0, 0.006, 0.003], [0.018, 0.006, 0.003], [0.036, 0.006, 0.003], [0.052, 0.004, 0.003],
  [0.068, -0.004, 0.003], [0.075, -0.035, 0.003], [0.078, -0.07, 0.003],
];
const RIB_TIED: [number, number, number][] = [
  [-0.034, -0.068, 0.006], [-0.014, -0.024, 0.008], [0, 0, 0.012], [-0.03, 0.02, 0.014], [-0.058, 0.01, 0.012],
  [-0.03, -0.014, 0.014], [0, 0, 0.016], [0.03, 0.02, 0.014], [0.058, 0.01, 0.012], [0.03, -0.014, 0.014],
  [0, 0, 0.018], [0.014, -0.024, 0.008], [0.036, -0.07, 0.006],
];

/** a satin ribbon: a flat strip along a curve, rebuilt each sub-frame (cheap: 160 segments) */
export class Ribbon {
  readonly mesh: THREE.Mesh;
  private geo: THREE.BufferGeometry;
  private N = 160;
  constructor(cin: Cinema, readonly width = 0.011) {
    this.geo = new THREE.BufferGeometry();
    const pos = new Float32Array((this.N + 1) * 2 * 3);
    const uv = new Float32Array((this.N + 1) * 2 * 2);
    const idx: number[] = [];
    for (let i = 0; i < this.N; i++) {
      const a = i * 2, b = a + 1, c2 = a + 2, d = a + 3;
      idx.push(a, b, c2, b, d, c2);
    }
    for (let i = 0; i <= this.N; i++) {
      uv.set([i / this.N, 0, i / this.N, 1], i * 4);
    }
    this.geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    this.geo.setIndex(idx);
    const mat = silverMat(cin, 0.62, { rough: 0.35, sheen: 1, env: 0.25, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(this.geo, mat);
    this.mesh.castShadow = true;
    this.mesh.frustumCulled = false;
  }
  /** pose: k 0 = untied (draped over the card's top), 1 = tied in a bow (k may overshoot a little) */
  pose(k: number, t: number) {
    const n = RIB_TIED.length;
    const ctrl: THREE.Vector3[] = [];
    for (let i = 0; i < n; i++) {
      // the loops form first, the tails follow; a lift out of the card's plane mid-tie so nothing passes through
      const lag = Math.abs(i - (n - 1) / 2) / ((n - 1) / 2);
      const u = clamp01((k - 0.15 * (1 - lag)) / 0.85);
      const e = u < 1 ? u * u * (3 - 2 * u) : 1 + (k - 1) * 0.6;
      const a = RIB_UNTIED[i], b = RIB_TIED[i];
      const lift = Math.sin(Math.PI * clamp01(u)) * 0.02 * (1 - lag * 0.5);
      // satin flutter as it settles
      const fl = Math.sin(t * 9 + i) * 0.0008 * (1 - clamp01(k));
      ctrl.push(new THREE.Vector3(lerp(a[0], b[0], e), lerp(a[1], b[1], e) + fl, lerp(a[2], b[2], e) + lift));
    }
    const curve = new THREE.CatmullRomCurve3(ctrl, false, 'centripetal');
    const pos = this.geo.attributes.position as THREE.BufferAttribute;
    const p = new THREE.Vector3();
    const tg = new THREE.Vector3();
    const side = new THREE.Vector3();
    const zf = new THREE.Vector3(0, 0, 1);
    for (let i = 0; i <= this.N; i++) {
      const u = i / this.N;
      curve.getPointAt(u, p);
      curve.getTangentAt(u, tg);
      side.crossVectors(tg, zf).normalize();
      // a slight twist so the satin catches the light differently along its length
      const tw = Math.sin(u * 18) * 0.25;
      side.applyAxisAngle(tg, tw);
      const w = this.width * 0.5;
      pos.setXYZ(i * 2, p.x - side.x * w, p.y - side.y * w, p.z - side.z * w);
      pos.setXYZ(i * 2 + 1, p.x + side.x * w, p.y + side.y * w, p.z + side.z * w);
    }
    pos.needsUpdate = true;
    this.geo.computeVertexNormals();
  }
}

export class Tea {
  readonly group = new THREE.Group();
  readonly ready: Promise<void>;
  gauge!: AlGauge;
  card!: PrintedCard;
  ribbon: Ribbon;
  private T = { sweet: 0 };

  constructor(private cin: Cinema) {
    const g = this.group;
    g.position.copy(TEA_AT);
    // the table under a fringed cloth, a papered wall behind
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(3, 2), silverMat(cin, 0.88, { rough: 0.9, env: 0.01 }));
    cloth.rotation.x = -Math.PI / 2;
    cloth.position.y = 0.72;
    g.add(cloth);
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(4, 2.5), silverMat(cin, 0.3, { rough: 0.9, env: 0.01 }));
    wall.position.set(0, 1.4, -0.7);
    g.add(wall);
    // the silver salver: a shallow round tray with a raised rim and chased border
    const silverM = silverMat(cin, 0.85, { rough: 0.16, metal: 1, env: 0.9 });
    const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.19, 0.008, 64), silverM);
    tray.position.set(0.12, 0.724, 0.02);
    g.add(tray);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.006, 8, 96), silverM);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(0.12, 0.73, 0.02);
    g.add(rim);
    // a teacup and saucer on the tray (the sweetness of the response)
    const china = silverMat(cin, 0.95, { rough: 0.2, clearcoat: 0.9, env: 0.2 });
    const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.05, 0.01, 40), china);
    saucer.position.set(0.24, 0.733, 0.1);
    g.add(saucer);
    const cup = new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(0.001, 0), new THREE.Vector2(0.025, 0.002), new THREE.Vector2(0.042, 0.03), new THREE.Vector2(0.046, 0.055), new THREE.Vector2(0.044, 0.056)], 32), china);
    cup.position.set(0.24, 0.738, 0.1);
    g.add(cup);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.004, 8, 20, Math.PI * 1.3), china);
    handle.position.set(0.29, 0.77, 0.1);
    handle.rotation.z = -0.6;
    g.add(handle);
    // the light: a lamp from the left (warm; amber on the print), a soft fill, a rim
    const key = new THREE.SpotLight(0xffffff, 16, 4, 0.55, 0.6, 1.5);
    key.position.set(-0.8, 1.5, 0.9);
    key.target.position.set(0.05, 0.85, 0);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.bias = -0.0004;
    g.add(key, key.target);
    const fill = new THREE.HemisphereLight(0xffffff, 0x000000, 0.12);
    g.add(fill);
    const rimL = new THREE.SpotLight(0xffffff, 8, 4, 0.5, 0.6, 1.5);
    rimL.position.set(0.7, 1.3, -0.6);
    rimL.target.position.set(0.1, 0.85, 0);
    g.add(rimL, rimL.target);
    this.ribbon = new Ribbon(cin);
    this.ready = this.build();
  }

  private async build() {
    const cin = this.cin;
    this.gauge = await AlGauge.create(cin, { face: 'today', mode: 'film' });
    const s = this.gauge.size;
    this.gauge.group.position.set(-0.24, 0.72 + s.h / 2, -0.12 - s.d / 2);
    this.gauge.group.rotation.y = 0.22;
    this.group.add(this.gauge.group);
    // the doily card on a brass stand on the salver
    this.card = await PrintedCard.create(cin, { id: 'alarm/today/doily', kind: 'doily', w: 0.24, h: 0.24, lines: D_TODAY.doily }, { mode: 'film' });
    this.card.group.position.set(0.12, 0.735 + 0.12, 0.0);
    this.card.group.rotation.x = -0.16;
    this.group.add(this.card.group);
    const brass = silverMat(cin, 0.72, { rough: 0.28, metal: 0.9, env: 0.5 });
    const standBar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.012, 0.012), brass);
    standBar.position.set(0.12, 0.742, 0.02);
    this.group.add(standBar);
    // the ribbon lies over the card's top (card-local)
    this.ribbon.mesh.position.set(0, 0.07, 0.0);
    this.card.pivot.add(this.ribbon.mesh);
  }

  setTimeline(T: { start: number; two: number; weeks: number; sweet: number }) {
    const g = this.gauge;
    g.set('red', -1, 'BROKE OUT!');
    g.tremble('red', -1, Infinity, 0.004);
    g.set('black', -1, 'ALL FINE');
    g.knob(T.two - 0.25, T.weeks + 0.1, 'TWO WEEKS', { lag: 0.08, over: 0.03 });
    this.T.sweet = T.sweet;
  }

  update(t: number) {
    this.gauge.update(t);
    // the bow ties itself on "sweet": a quick tie with an overshoot and a settle
    const k = move(t, this.T.sweet - 0.12, this.T.sweet + 0.32, { over: 0.06, settle: 0.4 });
    this.ribbon.pose(k, t);
  }
}

export { seg, minJerk, PAPER };
