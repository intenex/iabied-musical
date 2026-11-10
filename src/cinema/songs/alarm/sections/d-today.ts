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
    const key = new THREE.SpotLight(0xffffff, 3.5, 3, 0.4, 0.6, 1.6);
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
        lines: [D_TODAY.calendar.top, '', y, ''],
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
  }, { mode: 'film', cell: PHOTO.cell });
  page.group.position.copy(PAPER_AT);
  return page;
}

/**
 * (mv7 w11) THE PRESS PHOTO's screen and subject: the halftone's cell (m on the sheet; the newsprint default 3.6 mm
 * was too coarse for the subject, half of it reads), the stencil on the cabinet's lintel, how many cables spill out
 */
export const PHOTO = { cell: 0.0018, stencil: 'SEALED · TEST', cables: 5 };

/**
 * the press photo, painted in continuous tone (white = paper): a riveted steel test cabinet in a laboratory corner,
 * front-lit by the press camera's flash (its hard shadow on the dark wall behind), SEALED · TEST stencilled on its
 * lintel, its heavy door torn half off its top hinge and hanging open toward us, the broken seal, and the cables that
 * ran into it trailing out through the open door across the floor and out of the picture: the silhouette says
 * "broke out" at a glance (r1's door was a bright shape on a bright wall: it read as a bent black line)
 */
function paintTestBox(c: CanvasRenderingContext2D, w: number, h: number) {
  const r = rng(2026);
  // a dim back wall, the flash's hot spot behind the cabinet's left (the subject stands out against it)
  const wall = c.createRadialGradient(w * 0.42, h * 0.3, 0, w * 0.45, h * 0.4, w * 0.8);
  wall.addColorStop(0, '#9c9c9c');
  wall.addColorStop(1, '#4a4a4a');
  c.fillStyle = wall;
  c.fillRect(0, 0, w, h);
  // the floor: lighter near the flash, a hard line where it meets the wall
  const fl = c.createLinearGradient(0, h * 0.78, 0, h);
  fl.addColorStop(0, '#8c8c8c');
  fl.addColorStop(1, '#b4b4b4');
  c.fillStyle = fl;
  c.fillRect(0, h * 0.78, w, h * 0.22);
  const bx = w * 0.4, by = h * 0.12, bw = w * 0.28, bh = h * 0.68, sd = w * 0.07;
  // the cabinet's hard flash shadow, thrown up and right on the wall
  c.fillStyle = 'rgba(0,0,0,0.55)';
  c.beginPath();
  c.moveTo(bx + bw, by + bh * 0.04);
  c.lineTo(bx + bw + w * 0.11, by - h * 0.02);
  c.lineTo(bx + bw + w * 0.11, by + bh - h * 0.05);
  c.lineTo(bx + bw, by + bh);
  c.fill();
  // the cabinet: a pale lit top, a mid side in shadow, a bright flash-lit front frame round the black empty inside
  c.fillStyle = '#e2e2e2';
  c.beginPath();
  c.moveTo(bx, by);
  c.lineTo(bx + sd, by - sd * 0.45);
  c.lineTo(bx + bw + sd, by - sd * 0.45);
  c.lineTo(bx + bw, by);
  c.fill();
  c.fillStyle = '#5e5e5e';
  c.beginPath();
  c.moveTo(bx + bw, by);
  c.lineTo(bx + bw + sd, by - sd * 0.45);
  c.lineTo(bx + bw + sd, by + bh - sd * 0.45);
  c.lineTo(bx + bw, by + bh);
  c.fill();
  c.fillStyle = '#d8d8d8';
  c.fillRect(bx, by, bw, bh);
  // rivets down the frame's edges
  c.fillStyle = '#7a7a7a';
  for (let k = 0; k < 9; k++) for (const ex of [0.045, 0.955]) {
    c.beginPath();
    c.arc(bx + bw * ex, by + bh * (0.06 + k * 0.11), w * 0.005, 0, Math.PI * 2);
    c.fill();
  }
  // the black empty inside (the door's opening)
  const ox = bx + bw * 0.1, oy = by + bh * 0.16, ow = bw * 0.8, oh = bh * 0.8;
  c.fillStyle = '#060606';
  c.fillRect(ox, oy, ow, oh);
  // the lintel's stencil: SEALED · TEST, dark on the lit steel
  c.fillStyle = '#161616';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `900 ${Math.round(bh * 0.1)}px "Big Shoulders Display", "Arial Black", sans-serif`;
  c.fillText(PHOTO.stencil, bx + bw / 2, by + bh * 0.085, bw * 0.84);
  // the cables that ran in: out through the door, across the floor and out of the picture to the right and front
  c.strokeStyle = '#0a0a0a';
  c.lineCap = 'round';
  for (let i = 0; i < PHOTO.cables; i++) {
    const sx = ox + ow * (0.25 + 0.12 * i), sy = oy + oh * (0.55 + 0.08 * r());
    const ex = i % 2 ? w * (1.02 + 0.02 * i) : w * (0.55 + 0.1 * i), ey = i % 2 ? h * (0.84 + 0.03 * i) : h * 1.05;
    c.lineWidth = w * (0.007 + 0.004 * r());
    c.beginPath();
    c.moveTo(sx, sy);
    c.bezierCurveTo(sx - w * 0.04, by + bh + h * 0.02, ex - w * (0.2 + 0.1 * r()), ey - h * (0.02 + 0.06 * r()), ex, ey);
    c.stroke();
    // its lit edge (the flash catches the rubber)
    c.strokeStyle = '#7c7c7c';
    c.lineWidth = w * 0.002;
    c.stroke();
    c.strokeStyle = '#0a0a0a';
  }
  // the door: torn half off its top hinge, hanging open toward us at the left, its lit outer face and dark thick edge
  const dx = bx + bw * 0.02, dy = by + bh * 0.16;
  const dg = c.createLinearGradient(dx - bw * 0.7, 0, dx, 0);
  dg.addColorStop(0, '#f6f6f6');
  dg.addColorStop(1, '#c4c4c4');
  c.fillStyle = dg;
  c.beginPath();
  c.moveTo(dx, dy + bh * 0.1);
  c.lineTo(dx - bw * 0.62, dy + bh * 0.2);
  c.lineTo(dx - bw * 0.7, dy + bh * 0.86);
  c.lineTo(dx, dy + bh * 0.8);
  c.closePath();
  c.fill();
  c.strokeStyle = '#141414';
  c.lineWidth = w * 0.01;
  c.stroke();
  // the bottom hinge holding it, the top one torn (a bent strap sticking out of the frame)
  c.fillStyle = '#141414';
  c.fillRect(dx - w * 0.01, dy + bh * 0.68, w * 0.02, bh * 0.07);
  c.lineWidth = w * 0.009;
  c.beginPath();
  c.moveTo(dx, dy + bh * 0.04);
  c.lineTo(dx - w * 0.03, dy - bh * 0.02);
  c.stroke();
  // the door's lock bolt, bent, and the broken seal hanging off it on its cord
  c.fillRect(dx - bw * 0.7, dy + bh * 0.5, bw * 0.12, bh * 0.03);
  c.strokeStyle = '#2a2a2a';
  c.lineWidth = w * 0.004;
  c.beginPath();
  c.moveTo(dx - bw * 0.66, dy + bh * 0.53);
  c.quadraticCurveTo(dx - bw * 0.72, dy + bh * 0.6, dx - bw * 0.67, dy + bh * 0.66);
  c.stroke();
  c.fillStyle = '#f4f4f4';
  c.beginPath();
  c.arc(dx - bw * 0.67, dy + bh * 0.69, w * 0.024, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = '#141414';
  c.lineWidth = w * 0.003;
  c.stroke();
  // scraps of the seal's tape on the floor
  c.fillStyle = '#ececec';
  for (let i = 0; i < 9; i++) c.fillRect(bx - bw * 0.6 + r() * bw * 1.2, by + bh + h * 0.04 + r() * h * 0.1, w * 0.02 + r() * w * 0.02, h * 0.008);
}

// ================================================================ THE TEA TABLE
/** the bow's control points (card-local metres, at the card's top centre): untied (draped) and tied */
const RIB_UNTIED: [number, number, number][] = [
  [-0.094, -0.118, 0.004], [-0.088, -0.07, 0.004], [-0.079, -0.022, 0.004], [-0.06, 0.003, 0.004], [-0.04, 0.008, 0.004],
  [-0.02, 0.009, 0.004], [0, 0.009, 0.004], [0.02, 0.009, 0.004], [0.04, 0.008, 0.004], [0.062, 0.002, 0.004],
  [0.083, -0.03, 0.004], [0.095, -0.08, 0.004], [0.088, -0.126, 0.004],
];
/** (sweep 9) the tied tails stop above the doily's printed oval (they ran through "the makers announce" and into
 *  RESPONSE); the bow sits at the lace's top edge (RIBBON_AT) */
const RIB_TIED: [number, number, number][] = [
  [-0.03, -0.036, 0.006], [-0.012, -0.016, 0.008], [0, 0, 0.012], [-0.03, 0.02, 0.014], [-0.058, 0.01, 0.012],
  [-0.03, -0.014, 0.014], [0, 0, 0.016], [0.03, 0.02, 0.014], [0.058, 0.01, 0.012], [0.03, -0.014, 0.014],
  [0, 0, 0.018], [0.012, -0.016, 0.008], [0.032, -0.038, 0.006],
];
/** (sweep 9) the bow's knot on the card (card-local y, m; the card is 0.24 high, its printed oval's top at ~0.053) */
export const RIBBON_AT = 0.098;

/** a satin ribbon: a flat strip along a curve, rebuilt each sub-frame (cheap: 160 segments) */
export class Ribbon {
  readonly mesh: THREE.Mesh;
  private geo: THREE.BufferGeometry;
  private N = 160;
  constructor(cin: Cinema, readonly width = 0.0095) {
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
  /** a lacquered box the gauge stands on in 9:16 (raised behind the card) */
  private gaugeStand: THREE.Mesh;

  constructor(private cin: Cinema) {
    const g = this.group;
    g.position.copy(TEA_AT);
    // the table under a fringed cloth, a papered wall behind
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(3, 2), silverMat(cin, 0.62, { rough: 0.9, env: 0.005 }));
    cloth.rotation.x = -Math.PI / 2;
    cloth.position.y = 0.72;
    g.add(cloth);
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(4, 2.5), silverMat(cin, 0.14, { rough: 0.9, env: 0.004 }));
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
    const key = new THREE.SpotLight(0xffffff, 8, 4, 0.42, 0.65, 1.6);
    key.position.set(-0.8, 1.5, 0.9);
    key.target.position.set(0.05, 0.85, 0);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.bias = -0.0004;
    g.add(key, key.target);
    const fill = new THREE.HemisphereLight(0xffffff, 0x000000, 0.04);
    g.add(fill);
    const rimL = new THREE.SpotLight(0xffffff, 8, 4, 0.5, 0.6, 1.5);
    rimL.position.set(0.7, 1.3, -0.6);
    rimL.target.position.set(0.1, 0.85, 0);
    g.add(rimL, rimL.target);
    this.ribbon = new Ribbon(cin);
    this.gaugeStand = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.16), silverMat(cin, 0.12, { rough: 0.3, clearcoat: 0.7, env: 0.08 }));
    g.add(this.gaugeStand);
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
    this.ribbon.mesh.position.set(0, RIBBON_AT, 0.0);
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

  /** 16:9: the gauge and the card side by side; 9:16: the gauge behind and above the card */
  layout(portrait: boolean) {
    const s = this.gauge.size;
    if (portrait) {
      this.gauge.group.position.set(-0.05, 0.72 + s.h / 2 + 0.12, -0.3 - s.d / 2);
      this.gauge.group.rotation.y = 0.05;
    } else {
      this.gauge.group.position.set(-0.24, 0.72 + s.h / 2, -0.12 - s.d / 2);
      this.gauge.group.rotation.y = 0.22;
    }
    this.gaugeStand.visible = portrait;
    this.gaugeStand.position.set(-0.05, 0.72 + 0.06, -0.3 - s.d / 2);
  }

  update(t: number) {
    this.gauge.update(t);
    // the bow ties itself on "sweet": a quick tie with an overshoot and a settle
    const k = move(t, this.T.sweet - 0.12, this.T.sweet + 0.32, { over: 0.06, settle: 0.4 });
    this.ribbon.pose(k, t);
  }
}

export { seg, minJerk, PAPER };
