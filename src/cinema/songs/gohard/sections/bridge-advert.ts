import * as THREE from 'three';
import type { BlockFont } from '../../../heroes/blocktype.ts';
import { Pawns } from '../../../heroes/gh-pawns.ts';
import { PAL, cutSheet, rectPts, discPts, paperType } from './v3-paper.ts';
import { BRIDGE } from '../copy.ts';
import { seg, smooth, hit, clamp01, easeOutBack } from '../../../kit/anim.ts';
import type { BridgeTimes } from './v3-time.ts';
import { buildDesk, gutterShade, DESK, type DeskSet } from './bridge-desk.ts';

/**
 * BRIDGE, shots 5–6: THE ADVERT (book Ch. 3's aside: "AI agents would be
 * profitable, so AI companies are going hard on building AI agents"; buyers
 * pay more for an AI that is self-directed and needs less oversight).
 *
 * A 1960s magazine page turns into view, in full retro colour, built from
 * layers of cut paper that pop up on the words:
 *   "the companies"   a row of corporate towers rises along the top band
 *   "going hard"      a red NEW! starburst
 *   "Agents… never quit"  the headline, AGENTS THAT NEVER QUIT
 *   "That's what…"    ✓ less oversight · ✓ more initiative
 *   "selling"         a NOW SELLING tag; the cheerful paper family points at
 *                     the product: a pawn of light in a gift box
 *   "you"             the fine print: *oversight sold separately
 * The wit aims at the sales pitch, never at people. Words: copy.ts BRIDGE.ad.
 */

// ---------------------------------------------------------------- tuning
/** the page (world units) and where it stands (away from the stage) */
export const PAGE_W = 2.3;
export const PAGE_H = 3.0;
export const PAGE_AT = new THREE.Vector3(30, 0, 0);
/** the page turns into view over this long, landing this long after the cut */
const TURN_T = 0.45;
/** every layer pops with this overshoot time */
const POP_T = 0.16;
/** the product box's centre x and bottom y on the page */
const BOX_X = 1.68;
const BOX_Y = -0.62;
/** the NOW SELLING tag's middle from the box's centre-bottom: slapped across the box's top corner, clear of the pawn's
 *  head (sweep 7 pass 6: the pawn stood in front of its last letters and it read NOW SELL) */
const TAG_AT = { x: -0.14, y: 0.645 };
/** the camera's framing of the open magazine: how far it sits above the page's middle (`lift`, both pos and look, so
 *  the magazine sits lower in frame) and how much further back it stands in portrait (`backP`). Sweep 7 pass 6: with
 *  the magazine lit, the slate (top left) has to sit on the table above its top edge, not on the cream page. */
const AD_CAM = { lift: 0.12, liftP: 0.08, backP: 0.15 };
/** where each of the family points (dad, mom, kid: the arm's angle, rad); the mom's hand stops right of THE AGENT under
 *  the box (sweep 7 pass 5: at 1.5 her hand covered its E) */
const POINT_AT = [1.05, 1.18, 2.0];

export interface AdSet {
  group: THREE.Group;
  page: THREE.Group;
  towers: THREE.Group[];
  burst: THREE.Group;
  head: THREE.Group[];
  bullets: THREE.Group[];
  tag: THREE.Group;
  fine: THREE.Group;
  family: THREE.Group[];
  arms: THREE.Group[];
  box: THREE.Group;
  pawn: Pawns;
  key: THREE.SpotLight;
  pawnLight: THREE.PointLight;
  chart: THREE.Group;
  /** the reading table, the rest of the magazine and the cup (bridge-desk.ts) */
  desk: DeskSet;
}

const V = (x: number, y: number) => new THREE.Vector2(x, y);
/** layer depths (paper stacked on the page) */
const Z = { band: 0.006, art: 0.014, type: 0.022, top: 0.03 };

function starburst(r1: number, r2: number, n: number) {
  return Array.from({ length: n * 2 }, (_, k) => {
    const a = (k / (n * 2)) * Math.PI * 2 + 0.1;
    const r = k % 2 ? r2 : r1;
    return V(Math.cos(a) * r, Math.sin(a) * r);
  });
}

/** a cheerful 60s cut-paper person: head, hair, body, a pointing arm (returned so it can swing) */
function person(kind: 'dad' | 'mom' | 'kid', seed: number) {
  const g = new THREE.Group();
  const k = kind === 'kid' ? 0.72 : 1;
  const skin = '#F0C49A';
  const body = kind === 'dad' ? '#2C5A8A' : kind === 'mom' ? PAL.red : PAL.mustard;
  const P = (pts: THREE.Vector2[], col: string, z: number, s: number) => {
    const m = cutSheet(pts.map((p) => V(p.x * k, p.y * k)), 0.004, col, { seed: seed + s, ragAmp: 0.002 });
    m.position.z = z;
    g.add(m);
    return m;
  };
  if (kind === 'mom') P([V(-0.15, 0), V(0.15, 0), V(0.08, 0.42), V(-0.08, 0.42)], body, 0, 1);
  else P([V(-0.11, 0), V(0.11, 0), V(0.12, 0.42), V(-0.12, 0.42)], body, 0, 1);
  if (kind === 'kid') for (let j = 0; j < 3; j++) P(rectPts(0.24, 0.035, 0, 0.12 + j * 0.1), PAL.cream, 0.001, 10 + j);
  P(discPts(0.075, 24, 0, 0.53), skin, 0.002, 2);
  if (kind === 'dad') P([V(-0.1, 0.57), V(0.1, 0.57), V(0.09, 0.6), V(0.06, 0.66), V(-0.06, 0.66), V(-0.09, 0.6)], '#2A2018', 0.004, 3);
  if (kind === 'mom') P([V(-0.09, 0.47), V(-0.1, 0.6), V(-0.04, 0.63), V(0.05, 0.63), V(0.1, 0.58), V(0.1, 0.48), V(0.07, 0.56), V(-0.06, 0.56)], '#6A2E14', 0.004, 3);
  if (kind === 'kid') P([V(-0.07, 0.58), V(0.0, 0.64), V(0.07, 0.58), V(0.0, 0.61)], '#C08A3A', 0.004, 3);
  // the face: dot eyes and a big smile
  P(discPts(0.008, 8, -0.027, 0.545), PAL.ink, 0.006, 4);
  P(discPts(0.008, 8, 0.027, 0.545), PAL.ink, 0.006, 5);
  const smile = Array.from({ length: 9 }, (_, j) => {
    const a = Math.PI * (1.15 + (j / 8) * 0.7);
    return V(Math.cos(a) * 0.035, 0.52 + Math.sin(a) * 0.022);
  });
  const smile2 = smile.slice().reverse().map((p) => V(p.x * 0.85, p.y + 0.006));
  P([...smile, ...smile2], '#8A2A1A', 0.006, 6);
  // legs
  P(rectPts(0.035, 0.18, -0.05, -0.09), '#1C1814', -0.002, 7);
  P(rectPts(0.035, 0.18, 0.05, -0.09), '#1C1814', -0.002, 8);
  // the pointing arm (pivot at the shoulder)
  const arm = new THREE.Group();
  arm.position.set(0.09 * k, 0.38 * k, 0.003);
  const a = cutSheet([V(0, -0.022), V(0.24, -0.016), V(0.24, 0.016), V(0, 0.022)].map((p) => V(p.x * k, p.y * k)), 0.004, body, { seed: seed + 20 });
  const hand = cutSheet(discPts(0.024 * k, 12, 0.25 * k, 0), 0.004, skin, { seed: seed + 21 });
  const finger = cutSheet([V(0.26, -0.006), V(0.31, -0.004), V(0.31, 0.004), V(0.26, 0.006)].map((p) => V(p.x * k, p.y * k)), 0.004, skin, { seed: seed + 22 });
  arm.add(a, hand, finger);
  g.add(arm);
  g.position.y = 0.18 * k;
  return { g, arm };
}

export function buildAdvert(font: BlockFont, serif: BlockFont, parent: THREE.Group, portrait = false): AdSet {
  const group = new THREE.Group();
  group.position.copy(PAGE_AT);
  parent.add(group);
  // the open magazine on its reading table, around the advert page (sweep 7 pass 6: was a dark void)
  const desk = buildDesk(font, PAGE_W, PAGE_H, portrait);
  desk.group.position.y = 0;
  group.add(desk.group);
  // the page, hinged on its left edge (the magazine's fold)
  const page = new THREE.Group();
  page.position.set(-PAGE_W / 2, PAGE_H / 2, 0);
  group.add(page);
  // the fold's shading on the advert itself (turns with the page; over every layer, it shades print and paper alike)
  const shade = gutterShade(PAGE_H, 1);
  shade.position.z = Z.top + 0.015;
  page.add(shade);
  const L = (pts: THREE.Vector2[], col: string, z: number, s: number, o: Record<string, unknown> = {}) => {
    const m = cutSheet(pts.map((p) => V(p.x + PAGE_W / 2, p.y)), 0.004, col, { seed: 2000 + s, ragAmp: 0.003, ...o });
    m.position.z = z;
    return m;
  };
  page.add(L(rectPts(PAGE_W, PAGE_H), '#F1E6CC', 0, 1, { ragAmp: 0.002 }));
  // colour fields: a teal sky band, a mustard floor band
  page.add(L(rectPts(PAGE_W - 0.12, 1.15, 0, 0.82), PAL.teal, Z.band, 2));
  page.add(L(rectPts(PAGE_W - 0.12, 0.44, 0, -1.22), PAL.mustard, Z.band, 3));
  // "the companies": a row of towers along the top band (each pops up)
  const towers: THREE.Group[] = [];
  const tw = [0.22, 0.3, 0.26, 0.34, 0.24, 0.28, 0.2];
  let x = -PAGE_W / 2 + 0.12;
  tw.forEach((w, k) => {
    const h = 0.35 + ((k * 37) % 5) * 0.08;
    const g = new THREE.Group();
    g.add(L([V(0, 0), V(w, 0), V(w, h), V(0, h)], k % 2 ? '#123A3A' : '#0E2C2C', Z.art, 10 + k));
    // window rows
    for (let r = 0; r < Math.floor(h / 0.07) - 1; r++) g.add(L(rectPts(w * 0.7, 0.018, w / 2, 0.06 + r * 0.07), PAL.mustard, Z.art + 0.003, 30 + k * 10 + r, { emissive: PAL.mustard, emissiveIntensity: 0.15 }));
    g.position.set(x, 0.25 + 0.0, 0);
    page.add(g);
    towers.push(g);
    x += w + 0.04;
  });
  // a sales chart shooting up over the towers ("going hard" = profitable)
  const chart = new THREE.Group();
  const cpts = [V(0, 0), V(0.25, 0.1), V(0.42, 0.04), V(0.66, 0.24), V(0.8, 0.18), V(1.08, 0.46)];
  for (let k = 0; k + 1 < cpts.length; k++) {
    const a = cpts[k];
    const b = cpts[k + 1];
    const d = b.clone().sub(a);
    const n = V(-d.y, d.x).normalize().multiplyScalar(0.022);
    chart.add(L([a.clone().sub(n), b.clone().sub(n), b.clone().add(n), a.clone().add(n)].map((p) => V(p.x - PAGE_W / 2, p.y)), PAL.red, Z.top - 0.004, 70 + k));
  }
  const tip = cpts[cpts.length - 1];
  chart.add(L([V(tip.x - 0.09, tip.y - 0.02), V(tip.x + 0.05, tip.y + 0.06), V(tip.x - 0.03, tip.y - 0.12)].map((p) => V(p.x - PAGE_W / 2, p.y)), PAL.red, Z.top - 0.004, 79));
  chart.position.set(0.5, 0.45, 0);
  page.add(chart);
  // NEW! starburst
  const burst = new THREE.Group();
  burst.add(L(starburst(0.28, 0.2, 14), PAL.red, Z.top, 60));
  const nw = paperType(font, BRIDGE.ad.burst, PAL.paper, { size: 0.13, depth: 0.004, seed: 2061 });
  nw.mesh.position.set(PAGE_W / 2, -0.065, Z.top + 0.004);
  burst.add(nw.mesh);
  burst.position.set(PAGE_W / 2 - 0.33 - PAGE_W / 2, 1.08, 0);
  page.add(burst);
  // the headline, three pieces: AGENTS / THAT NEVER / QUIT
  const head: THREE.Group[] = [];
  const hl = BRIDGE.ad.headline;
  const sizes = [0.26, 0.17, 0.32];
  const ys = [-0.02, -0.24, -0.6];
  hl.forEach((str, k) => {
    const g = new THREE.Group();
    const tp = paperType(font, str, k === 2 ? PAL.red : PAL.ink, { size: sizes[k], depth: 0.006, seed: 2070 + k, tracking: 0.04, anchor: 0 });
    tp.mesh.position.set(0.14, 0, Z.type);
    g.add(tp.mesh);
    g.position.y = ys[k];
    page.add(g);
    head.push(g);
  });
  // bullets (serif italic)
  const bullets = BRIDGE.ad.bullets.map((str, k) => {
    const g = new THREE.Group();
    const tp = paperType(serif, str, PAL.ink, { size: 0.085, depth: 0.004, seed: 2085 + k, anchor: 0 });
    tp.mesh.position.set(0.24, 0, Z.type);
    g.add(tp.mesh);
    const dot = L(discPts(0.022, 12, 0.18 - PAGE_W / 2, 0.03), PAL.red, Z.type, 2090 + k);
    g.add(dot);
    g.position.y = -0.76 - k * 0.13;
    page.add(g);
    return g;
  });
  // the product: a gift box with a window and a pawn of light inside
  const box = new THREE.Group();
  box.add(L(rectPts(0.5, 0.6, 0, 0.3), PAL.cream, Z.art, 100));
  box.add(L(rectPts(0.36, 0.38, 0, 0.35), '#0A1430', Z.art + 0.002, 101));
  box.add(L(rectPts(0.52, 0.07, 0, 0.62), PAL.red, Z.art + 0.004, 102));
  const bl = paperType(font, BRIDGE.ad.box, PAL.ink, { size: 0.04, depth: 0.003, seed: 2103 });
  bl.mesh.position.set(PAGE_W / 2, 0.04, Z.art + 0.005);
  box.add(bl.mesh);
  box.position.set(BOX_X - PAGE_W / 2, BOX_Y, 0);
  page.add(box);
  const pawn = new Pawns({ count: 1, beams: false, pools: false, radial: 32 });
  page.add(pawn.group);
  const pawnLight = new THREE.PointLight(0x4f86ff, 1.2, 1.2, 1.5);
  page.add(pawnLight);
  // the NOW SELLING tag
  const tag = new THREE.Group();
  // (the body reaches 0.05 past the type's N, which used to touch its cut edge)
  tag.add(L([V(-0.27, -0.08), V(0.18, -0.08), V(0.26, 0), V(0.18, 0.08), V(-0.27, 0.08)], PAL.red, Z.top, 110));
  const tt = paperType(font, BRIDGE.ad.tag, PAL.paper, { size: 0.065, depth: 0.003, seed: 2111 });
  tt.mesh.position.set(PAGE_W / 2 - 0.045, -0.032, Z.top + 0.004);
  tag.add(tt.mesh);
  // (its pivot is its own middle: it pops and wobbles in place; it used to turn about a point PAGE_W/2 to its left, so
  // it flew in from there and its wobble bobbed it up and down into the pawn's head)
  tag.children.forEach((c) => (c.position.x -= PAGE_W / 2));
  tag.position.set(BOX_X - PAGE_W / 2 + PAGE_W / 2 + TAG_AT.x, BOX_Y + TAG_AT.y, 0);
  page.add(tag);
  // fine print
  const fine = new THREE.Group();
  const fp = paperType(serif, BRIDGE.ad.fine, '#3A2E22', { size: 0.045, depth: 0.002, seed: 2120, anchor: 0 });
  fp.mesh.position.set(0.14, -1.33, Z.type);
  fine.add(fp.mesh);
  page.add(fine);
  // the family, pointing at the box
  const family: THREE.Group[] = [];
  const arms: THREE.Group[] = [];
  (['dad', 'mom', 'kid'] as const).forEach((k, j) => {
    const p = person(k, 2200 + j * 30);
    p.g.scale.setScalar(0.78);
    p.g.position.x = [1.32, 1.62, 1.88][j];
    p.g.position.y = p.g.position.y * 0.78 - 1.36;
    p.g.position.z = Z.art + 0.01 * j;
    page.add(p.g);
    family.push(p.g);
    arms.push(p.arm);
  });
  // the reading lamp (bridge-desk.ts DESK.lamp*): up and left of the magazine, its pool falling off across the table
  const key = new THREE.SpotLight(DESK.lampColor, DESK.lampIntensity, 0, DESK.lampAngle, DESK.lampPenumbra, 1.2);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 3;
  key.shadow.bias = -0.0004;
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 20;
  key.position.copy(DESK.lamp);
  key.target.position.copy(DESK.lampAim);
  group.add(key, key.target);
  return { group, page, towers, burst, head, bullets, tag, fine, family, arms, box, pawn, key, pawnLight, chart, desk };
}

/** pop: 0 before t0 - POP_T, overshoots and settles at 1 */
function pop(t: number, t0: number) {
  if (t < t0 - POP_T) return 0;
  return Math.max(0.001, easeOutBack(seg(t, t0 - POP_T, t0 + 0.08), 2.2));
}

export function poseAdvert(S: AdSet, T: BridgeTimes, t: number, t0: number) {
  const w = T.w;
  // the page turns into view (hinged on its left edge)
  const u = smooth(seg(t, t0, t0 + TURN_T));
  S.page.rotation.y = -(1 - u) * 1.45;
  // towers rise one after another from "companies"
  S.towers.forEach((g, k) => {
    const a = pop(t, w.companies + k * 0.06);
    g.scale.set(1, a, 1);
    g.visible = a > 0.002;
  });
  // the chart draws itself up on "going hard"
  const ch = smooth(seg(t, w.going - 0.05, w.hard + 0.2));
  S.chart.visible = ch > 0.01;
  S.chart.scale.set(Math.max(0.001, ch), Math.max(0.001, ch), 1);
  const b = pop(t, w.too);
  S.burst.scale.setScalar(b);
  S.burst.visible = b > 0.002;
  S.burst.rotation.z = 0.12 * Math.sin(t * 3) + (1 - Math.min(1, b)) * 0.6;
  const heads = [w.agents, w.never, w.quit];
  S.head.forEach((g, k) => {
    const a = pop(t, heads[k]);
    g.scale.setScalar(a);
    g.visible = a > 0.002;
  });
  const bul = [w.thats, w.thats + 0.36];
  S.bullets.forEach((g, k) => {
    const a = pop(t, bul[k]);
    g.scale.setScalar(a);
    g.visible = a > 0.002;
  });
  const tg = pop(t, w.selling);
  S.tag.scale.setScalar(tg);
  S.tag.visible = tg > 0.002;
  S.tag.rotation.z = -0.18 + 0.05 * Math.sin(t * 4);
  const fn = pop(t, w.you);
  S.fine.scale.set(1, fn, 1);
  S.fine.visible = fn > 0.002;
  // the family pops up on "too", points at the box on "Agents", bounces on the beat
  S.family.forEach((g, k) => {
    const a = pop(t, w.too + k * 0.08);
    g.scale.setScalar(a);
    g.visible = a > 0.002;
  });
  S.arms.forEach((arm, k) => {
    const point = smooth(seg(t, w.agents - 0.1, w.agents + 0.15));
    arm.rotation.z = (1 - point) * -1.2 + point * POINT_AT[k] + 0.04 * Math.sin(t * 6 + k);
  });
  // the product: a pawn of light glowing inside the box window
  const bx = BOX_X - PAGE_W / 2;
  const pa = pop(t, w.agents);
  S.box.scale.setScalar(Math.max(pa, pop(t, w.too)));
  S.box.visible = t > w.too - POP_T;
  S.pawn.pose(t, (_i, s) => {
    s.x = bx + PAGE_W / 2;
    s.y = BOX_Y + 0.17;
    s.z = Z.art + 0.02;
    s.scale = 0.3 * Math.max(pa, 0.001);
    s.glow = 1.4 + 0.6 * hit(t, w.never, 0.4);
    s.visible = pa > 0.01;
    return true;
  });
  S.pawnLight.position.set(bx + PAGE_W / 2, BOX_Y + 0.35, 0.15);
  S.pawnLight.intensity = 1.2 * pa;
  void clamp01;
}

/** camera: square on the page, a slow push, a little drift */
export function cameraAdvert(T: BridgeTimes, t: number, t0: number, portrait: boolean) {
  const u = smooth(seg(t, t0, T.end));
  const c = PAGE_AT.clone().add(new THREE.Vector3(0, PAGE_H / 2, 0));
  const dist = (portrait ? 6.0 + AD_CAM.backP : 5.5) - 0.4 * u;
  const lift = portrait ? AD_CAM.liftP : AD_CAM.lift;
  const pos = c.clone().add(new THREE.Vector3(-0.35 + 0.5 * u, (portrait ? -0.75 : -0.1) + lift, dist));
  const look = c.clone().add(new THREE.Vector3(portrait ? 0.02 : 0.95, (portrait ? -0.75 : -0.05) + lift, 0));
  // after the last word: push in on the product, the pawn in its box (into the final chorus)
  const push = smooth(seg(t, T.w.youEnd + 0.1, T.end));
  const box = PAGE_AT.clone().add(new THREE.Vector3(BOX_X - PAGE_W / 2, PAGE_H / 2 + BOX_Y + 0.32, 0));
  pos.lerp(box.clone().add(new THREE.Vector3(0, 0.05, 1.3)), push * (portrait ? 0.3 : 0.5));
  look.lerp(box, push * (portrait ? 0.4 : 0.75));
  return { pos, look, fov: portrait ? 46 : 42 };
}
