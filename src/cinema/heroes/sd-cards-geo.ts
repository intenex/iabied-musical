import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

/**
 * The card section's geometry (builder B; internal to heroes/sd-cards.ts). One merged mesh per level of detail
 * holds a whole fan and their card; every vertex carries `aPart` (which piece it is) and `aUV`, and the vertex
 * shader (sd-cards-glsl.ts) poses each piece per seat from time alone:
 *   - the card (front +z, back −z, edges) in CARD space: x across (−W/2..W/2), y up, z its normal; posed at the
 *     card's centre, pitched and flipped about its own x axis (the line through the two grips);
 *   - the body (torso, head, hair and the hat variants, poncho, scarf, legs) in SEAT space: origin at the seat
 *     pan's centre, x = the fan's LEFT, y up, z forward (to the field);
 *   - the arms: unit segments (y 0..1 along the bone, x/z the radius in metres) stretched shoulder → elbow →
 *     wrist by a two-bone IK in the shader;
 *   - the hands in GRIP space: origin at the card's side edge (mid-height), x outward from the card, y the card's
 *     up, z the card's normal: fingers on the front face, thumb on the back, palm round the edge (they touch the
 *     card's faces, never pass through them).
 */

export const CARD_W = 0.4;
/** a touch taller than the storyboard's 30 cm so the rows cover each other from across the field (the raked rows
 * rise 0.35–0.55 m; a 30 cm card left half of every row's height to the crowd behind it) */
export const CARD_H = 0.34;
export const CARD_T = 0.0035;

/** piece ids (aPart); the shader switches on them */
export const P = {
  cardFront: 0,
  cardBack: 1,
  cardEdge: 2,
  torso: 3,
  head: 4,
  hair: 5,
  upperL: 6,
  foreL: 7,
  upperR: 8,
  foreR: 9,
  handL: 10,
  handR: 11,
  legs: 12,
  neck: 13,
  // variants (a seat shows some of them, by hash)
  hairLong: 20,
  beanie: 21,
  pom: 22,
  cap: 23,
  capBrim: 24,
  hood: 25,
  poncho: 26,
  scarf: 27,
  bun: 28,
} as const;

function tag(g: THREE.BufferGeometry, part: number, uv?: (x: number, y: number, z: number) => [number, number]) {
  const geo = g.index ? g : g;
  const n = geo.getAttribute('position').count;
  const parts = new Float32Array(n).fill(part);
  geo.setAttribute('aPart', new THREE.BufferAttribute(parts, 1));
  const auv = new Float32Array(n * 2);
  const src = geo.getAttribute('uv');
  const p = geo.getAttribute('position');
  for (let i = 0; i < n; i++) {
    if (uv) {
      const [a, b] = uv(p.getX(i), p.getY(i), p.getZ(i));
      auv[i * 2] = a;
      auv[i * 2 + 1] = b;
    } else if (src) {
      auv[i * 2] = src.getX(i);
      auv[i * 2 + 1] = src.getY(i);
    }
  }
  geo.setAttribute('aUV', new THREE.BufferAttribute(auv, 2));
  for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'aPart', 'aUV'].includes(k)) geo.deleteAttribute(k);
  if (!geo.index) {
    const idx: number[] = [];
    for (let i = 0; i < n; i++) idx.push(i);
    geo.setIndex(idx);
  }
  return geo;
}

/** a unit bone: y 0..1 along it, radius r0 at the root and r1 at the tip (metres), `seg` sides */
function bone(r0: number, r1: number, seg: number, rings = 1) {
  // open-ended: the shoulder, the elbow's partner and the hand close the ends
  const g = new THREE.CylinderGeometry(r1, r0, 1, seg, rings, true);
  g.translate(0, 0.5, 0);
  return g;
}

function cardFaces(nx: number, ny: number, edges: boolean) {
  const out: THREE.BufferGeometry[] = [];
  const front = new THREE.PlaneGeometry(CARD_W, CARD_H, nx, ny);
  front.translate(0, 0, CARD_T / 2);
  out.push(tag(front, P.cardFront));
  const back = new THREE.PlaneGeometry(CARD_W, CARD_H, nx, ny);
  back.rotateY(Math.PI);
  back.translate(0, 0, -CARD_T / 2);
  // uv as seen from behind, so u runs left → right for the person holding it
  out.push(tag(back, P.cardBack));
  if (edges) {
    const e: THREE.BufferGeometry[] = [];
    const top = new THREE.PlaneGeometry(CARD_W, CARD_T, nx, 1).rotateX(-Math.PI / 2).translate(0, CARD_H / 2, 0);
    const bot = new THREE.PlaneGeometry(CARD_W, CARD_T, nx, 1).rotateX(Math.PI / 2).translate(0, -CARD_H / 2, 0);
    const lft = new THREE.PlaneGeometry(CARD_T, CARD_H, 1, ny).rotateY(-Math.PI / 2).translate(-CARD_W / 2, 0, 0);
    const rgt = new THREE.PlaneGeometry(CARD_T, CARD_H, 1, ny).rotateY(Math.PI / 2).translate(CARD_W / 2, 0, 0);
    for (const g of [top, bot, lft, rgt]) e.push(tag(g, P.cardEdge, (x, y) => [x / CARD_W + 0.5, y / CARD_H + 0.5]));
    out.push(...e);
  }
  return out;
}

/**
 * A hand gripping the card's side edge (GRIP space; built for the +x edge, mirrored for the −x edge): the palm
 * wraps the edge from outside, four fingers lie flat on the FRONT face, the thumb on the BACK face. Every piece
 * sits on (never in) the card's faces at z = ±CARD_T/2.
 */
function hand(mirror: boolean, near: boolean) {
  const parts: THREE.BufferGeometry[] = [];
  const zf = CARD_T / 2;
  if (near) {
    // palm: a rounded pad outside the edge, wrapping it (its inner side stays just past the edge, x > 0)
    const palm = new THREE.SphereGeometry(0.03, 10, 8);
    palm.scale(0.85, 1.45, 0.85);
    palm.translate(0.027, 0, -0.004);
    parts.push(palm);
    // four fingers lying on the front face (radius 8 mm, resting on z = +T/2), tips toward the card's centre
    for (let k = 0; k < 4; k++) {
      const off = Math.abs(k - 1.5);
      const f = new THREE.CapsuleGeometry(0.0078, 0.046 - off * 0.006, 2, 7);
      f.rotateZ(Math.PI / 2);
      f.translate(-0.01 - off * 0.003, -0.027 + k * 0.018, zf + 0.0079);
      parts.push(f);
    }
    // the thumb on the back face, angled up
    const th = new THREE.CapsuleGeometry(0.0088, 0.034, 2, 7);
    th.rotateZ(Math.PI / 2 + 0.5);
    th.translate(-0.004, 0.012, -zf - 0.0089);
    parts.push(th);
  } else {
    parts.push(new THREE.BoxGeometry(0.05, 0.085, 0.05).translate(0.027, 0, -0.004));
    parts.push(new THREE.BoxGeometry(0.058, 0.07, 0.016).translate(-0.012, 0, zf + 0.008));
    parts.push(new THREE.BoxGeometry(0.05, 0.02, 0.018).rotateZ(0.5).translate(-0.006, 0.012, -zf - 0.009));
  }
  for (const g of parts) for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  const g = mergeGeometries(parts)!;
  if (mirror) {
    const pos = g.getAttribute('position') as THREE.BufferAttribute;
    const nor = g.getAttribute('normal') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      pos.setX(i, -pos.getX(i));
      nor.setX(i, -nor.getX(i));
    }
    // flip the winding
    const idx = g.index;
    if (idx)
      for (let i = 0; i < idx.count; i += 3) {
        const t = idx.getX(i + 1);
        idx.setX(i + 1, idx.getX(i + 2));
        idx.setX(i + 2, t);
      }
    else
      for (let i = 0; i < pos.count; i += 3)
        for (const a of [pos, nor]) {
          const x = a.getX(i + 1), y = a.getY(i + 1), z = a.getZ(i + 1);
          a.setXYZ(i + 1, a.getX(i + 2), a.getY(i + 2), a.getZ(i + 2));
          a.setXYZ(i + 2, x, y, z);
        }
  }
  return tag(g, mirror ? P.handR : P.handL);
}

/** the fan and the card, near (sculpted enough for a close shot from behind or in profile) */
export function nearGeometry() {
  const parts: THREE.BufferGeometry[] = [];
  parts.push(...cardFaces(8, 4, true));
  // torso: a jacketed trunk, shoulders and a neck
  const torso = new THREE.CylinderGeometry(0.165, 0.2, 0.46, 20, 3);
  torso.scale(1, 1, 0.62);
  torso.translate(0, 0.33, 0);
  parts.push(tag(torso, P.torso));
  const sh = new THREE.CapsuleGeometry(0.085, 0.22, 6, 16);
  sh.rotateZ(Math.PI / 2);
  sh.scale(1, 0.9, 0.78);
  sh.translate(0, 0.545, -0.005);
  parts.push(tag(sh, P.torso));
  const neck = new THREE.CylinderGeometry(0.048, 0.056, 0.13, 12);
  neck.translate(0, 0.655, 0);
  parts.push(tag(neck, P.neck));
  // head (seen from behind and in profile only)
  const head = new THREE.SphereGeometry(0.103, 24, 18);
  head.scale(0.88, 1.07, 0.98);
  head.translate(0, 0.8, 0.008);
  parts.push(tag(head, P.head));
  // short hair: a cap over the crown and the back of the head
  const hair = new THREE.SphereGeometry(0.109, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.56);
  hair.scale(0.9, 1.08, 1.0);
  hair.rotateX(-0.22);
  hair.translate(0, 0.812, -0.002);
  parts.push(tag(hair, P.hair));
  // long hair down the back
  const lng = new THREE.CylinderGeometry(0.1, 0.12, 0.26, 16, 2, true, Math.PI * 0.62, Math.PI * 0.76);
  lng.translate(0, 0.69, -0.01);
  parts.push(tag(lng, P.hairLong));
  const bun = new THREE.SphereGeometry(0.045, 12, 8);
  bun.translate(0, 0.9, -0.075);
  parts.push(tag(bun, P.bun));
  // beanie, its cuff and pom
  const bea = new THREE.SphereGeometry(0.116, 22, 10, 0, Math.PI * 2, 0, Math.PI * 0.52);
  bea.scale(0.92, 1.18, 1.02);
  bea.translate(0, 0.825, 0.0);
  parts.push(tag(bea, P.beanie));
  const cuff = new THREE.TorusGeometry(0.104, 0.019, 6, 18);
  cuff.rotateX(Math.PI / 2);
  cuff.scale(0.92, 1, 1.0);
  cuff.translate(0, 0.835, 0.0);
  parts.push(tag(cuff, P.beanie));
  const pom = new THREE.SphereGeometry(0.036, 10, 8);
  pom.translate(0, 0.965, 0);
  parts.push(tag(pom, P.pom));
  // baseball cap: crown and brim (the brim points forward; the shader turns it round for some)
  const cap = new THREE.SphereGeometry(0.113, 22, 10, 0, Math.PI * 2, 0, Math.PI * 0.5);
  cap.scale(0.92, 0.9, 1.0);
  cap.translate(0, 0.84, 0.0);
  parts.push(tag(cap, P.cap));
  const brim = new THREE.CylinderGeometry(0.09, 0.09, 0.008, 18, 1, false, -Math.PI * 0.5, Math.PI);
  brim.scale(1, 1, 0.9);
  brim.translate(0, 0.84, 0.07);
  parts.push(tag(brim, P.capBrim));
  // a hood up (open at the face)
  const hood = new THREE.SphereGeometry(0.135, 22, 14, Math.PI / 2 + 0.85, Math.PI * 2 - 1.7, 0, Math.PI * 0.7);
  hood.scale(0.95, 1.05, 1.08);
  hood.translate(0, 0.79, -0.02);
  parts.push(tag(hood, P.hood));
  // a rain poncho over the shoulders (clear or coloured plastic)
  const pon = new THREE.CylinderGeometry(0.09, 0.33, 0.52, 24, 2, true);
  pon.scale(1, 1, 0.78);
  pon.translate(0, 0.39, 0);
  parts.push(tag(pon, P.poncho));
  // a scarf round the neck
  const scarf = new THREE.TorusGeometry(0.07, 0.028, 6, 16);
  scarf.rotateX(Math.PI / 2);
  scarf.scale(1, 1, 0.85);
  scarf.translate(0, 0.625, 0.005);
  parts.push(tag(scarf, P.scarf));
  const tail = new THREE.BoxGeometry(0.06, 0.2, 0.02);
  tail.translate(0.04, 0.53, 0.07);
  parts.push(tag(tail, P.scarf));
  // legs: thighs forward from the hips (the shader stands them up)
  for (const sx of [-1, 1]) {
    const th = new THREE.CapsuleGeometry(0.075, 0.36, 4, 12);
    th.rotateX(Math.PI / 2);
    th.translate(sx * 0.1, 0.07, 0.22);
    parts.push(tag(th, P.legs));
  }
  // arms (unit bones, sleeves)
  parts.push(tag(bone(0.056, 0.047, 12, 2), P.upperL));
  parts.push(tag(bone(0.046, 0.037, 12, 2), P.foreL));
  parts.push(tag(bone(0.056, 0.047, 12, 2), P.upperR));
  parts.push(tag(bone(0.046, 0.037, 12, 2), P.foreR));
  parts.push(hand(false, true), hand(true, true));
  return finish(parts);
}

/**
 * The fan and the card at a distance. 'mid' (a few metres to a hundred-odd): the card, a body, a head and its
 * hair, two arms and two hands (≈200 vertices). 'far' (a fan smaller than a few pixels): the card, a body and a
 * head only (≈60): at that size an arm is under a pixel, and the gaps between cards still show heads and shoulders.
 */
export function farGeometry(level: 'mid' | 'far' = 'mid') {
  const parts: THREE.BufferGeometry[] = [];
  const mid = level === 'mid';
  parts.push(...cardFaces(mid ? 3 : 2, 1, false));
  const torso = new THREE.CylinderGeometry(0.2, 0.2, 0.5, mid ? 6 : 5, 1, !mid);
  torso.scale(1, 1, 0.65);
  torso.translate(0, 0.33, 0);
  parts.push(tag(torso, P.torso));
  const head = new THREE.SphereGeometry(0.105, mid ? 7 : 5, mid ? 5 : 3);
  head.scale(0.9, 1.05, 1);
  head.translate(0, 0.8, 0.008);
  parts.push(tag(head, P.head));
  if (mid) {
    const hair = new THREE.SphereGeometry(0.112, 7, 2, 0, Math.PI * 2, 0, Math.PI * 0.55);
    hair.translate(0, 0.815, -0.004);
    parts.push(tag(hair, P.hair));
    parts.push(tag(bone(0.055, 0.045, 4), P.upperL));
    parts.push(tag(bone(0.045, 0.036, 4), P.foreL));
    parts.push(tag(bone(0.055, 0.045, 4), P.upperR));
    parts.push(tag(bone(0.045, 0.036, 4), P.foreR));
    parts.push(hand(false, false), hand(true, false));
  }
  return finish(parts);
}

/** merge the tagged pieces, keeping their indices (the vertex shader runs once per shared vertex) */
function finish(parts: THREE.BufferGeometry[]) {
  for (const g of parts) {
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'aPart', 'aUV'].includes(k)) g.deleteAttribute(k);
    g.morphAttributes = {};
  }
  return mergeGeometries(parts)!;
}
