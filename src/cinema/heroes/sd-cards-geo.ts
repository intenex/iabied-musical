import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { FAR_FOLK, FOLK } from './sd-cards-glsl.ts';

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

/**
 * THE FANS AS PEOPLE, in the mesh (sweep 10, round 3; shading and the `?sdfolk=0` switch: FOLK in sd-cards-glsl.ts).
 *   ear    near fans' ears: radius (m), how far out from the head's centre line, height, how far back
 *   nose   near fans' nose: radius (m), height, how far forward (a small button: the face gets a middle and a profile)
 *   mid    the fans from 18 m out: the torso is a trunk with sloping shoulders instead of a six-sided drum, and the
 *          head and hair have this many sides and rings (they were 7 and 5: a heptagon at 20 px across)
 */
export const FOLK_GEO = {
  ear: { r: 0.021, x: 0.089, y: 0.786, z: -0.004 },
  nose: { r: 0.0125, y: 0.789, z: 0.1035 },
  mid: { sides: 10, rings: 7, trunk: 8 },
};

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
  /** near fans' eyes, brows and mouth */
  face: 29,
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
  /** near fans' shins (sweep 9: the quarter's POV looks at the rows from in front, where thighs alone ended in black balls) */
  shins: 30,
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

/**
 * push a surface along its normals by noise (amp m, at two frequencies), then recompute normals: hair tufts, knit,
 * a jacket's slack
 */
function bumpy(g: THREE.BufferGeometry, amp: number, f1: number, seed: number) {
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  const n = g.getAttribute('normal') as THREE.BufferAttribute;
  const h = (x: number, y: number, z: number) => {
    const v = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719 + seed) * 43758.5453;
    return v - Math.floor(v);
  };
  const vn = (x: number, y: number, z: number) => {
    const ix = Math.floor(x),
      iy = Math.floor(y),
      iz = Math.floor(z);
    const fx = x - ix,
      fy = y - iy,
      fz = z - iz;
    const s = (t: number) => t * t * (3 - 2 * t);
    let r = 0;
    for (let a = 0; a < 2; a++)
      for (let b = 0; b < 2; b++)
        for (let c = 0; c < 2; c++) r += h(ix + a, iy + b, iz + c) * (a ? s(fx) : 1 - s(fx)) * (b ? s(fy) : 1 - s(fy)) * (c ? s(fz) : 1 - s(fz));
    return r * 2 - 1;
  };
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const d = amp * (0.65 * vn(x * f1, y * f1, z * f1) + 0.35 * vn(x * f1 * 2.7, y * f1 * 2.7, z * f1 * 2.7));
    p.setXYZ(i, x + n.getX(i) * d, y + n.getY(i) * d, z + n.getZ(i) * d);
  }
  g.computeVertexNormals();
  return g;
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

/** the near hand (GRIP space, m): how far the heel of the hand stands out past the card's edge, the palm's radii
 *  (x out, y along the edge, z through the card), the fingers' length (the middle ones), radius and centre spacing
 *  (spacing ≤ 2 × radius: the fingers touch, no comb) */
const HAND_NEAR = { out: 0.024, palm: [0.014, 0.042, 0.022], finger: 0.036, fingerR: 0.0079, pitch: 0.0155 };

/**
 * A hand gripping the card's side edge (GRIP space; built for the +x edge, mirrored for the −x edge): the palm
 * wraps the edge from outside, four fingers lie flat on the FRONT face, the thumb on the BACK face. Every piece
 * sits on (never in) the card's faces at z = ±CARD_T/2.
 */
function hand(mirror: boolean, near: boolean) {
  const parts: THREE.BufferGeometry[] = [];
  const zf = CARD_T / 2;
  if (near) {
    // one hand round the edge (sweep 7: four separate fingers and a disc of a palm read as a comb at full size, the
    // dark showing between the fingers past the edge, and the palm stood 5 cm out, so neighbours' hands met in the
    // 8 cm between their cards; the cards' drift is smooth along the row too: sd-cards-glsl › ROW_DRIFT). The heel of the hand hugs the edge from outside (HAND_NEAR.out m at most), a ridge of
    // knuckles rides the front face along the edge, and four touching fingers lie on the face from it, tips inward
    const palm = new THREE.SphereGeometry(0.03, 12, 10);
    palm.scale(HAND_NEAR.palm[0] / 0.03, HAND_NEAR.palm[1] / 0.03, HAND_NEAR.palm[2] / 0.03);
    palm.translate(HAND_NEAR.out - HAND_NEAR.palm[0], 0, -0.003);
    parts.push(palm);
    const knuckles = new THREE.SphereGeometry(0.03, 12, 8);
    knuckles.scale(0.0125 / 0.03, 0.0375 / 0.03, 0.009 / 0.03);
    knuckles.translate(0.002, 0, zf + 0.009);
    parts.push(knuckles);
    for (let k = 0; k < 4; k++) {
      const off = Math.abs(k - 1.5);
      const len = HAND_NEAR.finger - off * 0.005;
      const f = new THREE.CapsuleGeometry(HAND_NEAR.fingerR, len, 2, 8);
      f.rotateZ(Math.PI / 2);
      f.translate(-0.006 - len / 2, (k - 1.5) * HAND_NEAR.pitch, zf + HAND_NEAR.fingerR);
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
  // torso: a jacket lathed from a seated trunk's profile (hips, waist, chest, sloping shoulders), flattened front to
  // back, with a soft collar (the shoulders' width carries the arms' roots)
  const prof: [number, number][] = [
    [0.0, 0.06],
    [0.175, 0.07],
    [0.19, 0.12],
    [0.175, 0.24],
    [0.185, 0.36],
    [0.2, 0.46],
    [0.21, 0.52],
    // square shoulders and a raised collar (sweep 8: the old slope to the neck made pegs of the near fans from behind)
    [0.205, 0.575],
    [0.165, 0.615],
    [0.095, 0.64],
    [0.0, 0.648],
  ];
  const torso = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 24);
  torso.scale(1.0, 1, 0.62);
  parts.push(tag(bumpy(torso, 0.006, 18, 3), P.torso));
  const collar = new THREE.TorusGeometry(0.07, 0.028, 8, 20);
  collar.rotateX(Math.PI / 2);
  collar.scale(1, 1, 0.9);
  collar.translate(0, 0.645, -0.004);
  parts.push(tag(collar, P.torso));
  const neck = new THREE.CylinderGeometry(0.048, 0.056, 0.13, 12);
  neck.translate(0, 0.655, 0);
  parts.push(tag(neck, P.neck));
  // head (seen from behind and in profile only)
  const head = new THREE.SphereGeometry(0.097, 24, 18);
  head.scale(0.88, 1.08, 0.99);
  head.translate(0, 0.8, 0.008);
  parts.push(tag(head, P.head));
  // a plain face, for the rows that look back at a lens in front of them (sweep 8: the near fans had none, and the quarter's
  // POV showed rows of blank ovals): two dark eyes, brows and a mouth, each resting on the head's surface
  for (const s of [-1, 1]) {
    const eye = new THREE.SphereGeometry(0.0088, 10, 8);
    eye.scale(0.95, 1.2, 0.5);
    eye.translate(s * 0.033, 0.812, 0.0945);
    parts.push(tag(eye, P.face));
    const brow = new THREE.CapsuleGeometry(0.0031, 0.024, 2, 6);
    brow.rotateZ(Math.PI / 2 + s * 0.1);
    brow.translate(s * 0.034, 0.841, 0.0885);
    parts.push(tag(brow, P.face));
  }
  const mouth = new THREE.CapsuleGeometry(0.003, 0.026, 2, 6);
  mouth.rotateZ(Math.PI / 2);
  mouth.translate(0, 0.752, 0.0925);
  parts.push(tag(mouth, P.face));
  if (FOLK.on && FOLK_GEO.ear.r > 0 && FOLK_GEO.nose.r > 0) {
    // ears and a small nose (set either radius to 0 in FOLK_GEO for the plain heads, with the shading kept), in the head's own skin (FOLK_GEO): without them a head was an egg from every side
    for (const sx of [-1, 1]) {
      const ear = new THREE.SphereGeometry(FOLK_GEO.ear.r, 10, 8);
      ear.scale(0.45, 1.0, 0.72);
      ear.rotateY(sx * -0.3);
      ear.translate(sx * FOLK_GEO.ear.x, FOLK_GEO.ear.y, FOLK_GEO.ear.z);
      parts.push(tag(ear, P.head));
    }
    const nose = new THREE.SphereGeometry(FOLK_GEO.nose.r, 10, 8);
    nose.scale(0.85, 1.1, 0.9);
    nose.translate(0, FOLK_GEO.nose.y, FOLK_GEO.nose.z);
    parts.push(tag(nose, P.head));
  }
  // short hair: a cap over the crown and the back of the head
  const hair = new THREE.SphereGeometry(0.103, 26, 14, 0, Math.PI * 2, 0, Math.PI * 0.58);
  hair.scale(0.92, 1.08, 1.02);
  hair.rotateX(-0.24);
  hair.translate(0, 0.806, -0.004);
  // tufts: the cap's surface pushed in and out (a head of hair, not a helmet)
  parts.push(tag(bumpy(hair, 0.007, 60, 7), P.hair));
  // long hair down the back: from the crown over the back of the head, falling a little out over the collar, in
  // locks (sweep 9: an open cylinder read as a flat black slab behind the head in the POV over the row in front, 48.9)
  const lng = new THREE.LatheGeometry(
    ([[0.096, 0.855], [0.105, 0.81], [0.11, 0.75], [0.113, 0.69], [0.118, 0.63], [0.121, 0.585], [0.114, 0.56]] as [number, number][]).map(([r, y]) => new THREE.Vector2(r, y)),
    20,
    Math.PI * 0.62,
    Math.PI * 0.76,
  );
  lng.scale(0.95, 1, 1);
  lng.translate(0, 0, -0.01);
  parts.push(tag(bumpy(lng, 0.009, 38, 13), P.hairLong));
  const bun = new THREE.SphereGeometry(0.045, 12, 8);
  bun.translate(0, 0.9, -0.075);
  parts.push(tag(bun, P.bun));
  // beanie, its cuff and pom
  const bea = new THREE.SphereGeometry(0.116, 22, 10, 0, Math.PI * 2, 0, Math.PI * 0.52);
  bea.scale(0.92, 1.18, 1.02);
  bea.translate(0, 0.825, 0.0);
  parts.push(tag(bumpy(bea, 0.003, 90, 11), P.beanie));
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
  parts.push(tag(bumpy(hood, 0.008, 14, 5), P.hood));
  // (a rain poncho is the jacket in plastic: the shader re-dresses the torso and sleeves; a cone read as a block)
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
    // the shin down from the knee to a foot tucked a touch back (the shader carries it with the knee when they stand)
    const sh = new THREE.CapsuleGeometry(0.06, 0.34, 4, 12);
    sh.rotateX(-0.12);
    sh.translate(sx * 0.1, -0.13, 0.42);
    parts.push(tag(sh, P.shins));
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
  const folk = mid && FOLK.on;
  let torso: THREE.BufferGeometry;
  if (folk) {
    // a trunk with sloping shoulders up to the neck (the near fans' profile in five points)
    const prof: [number, number][] = [[0.185, 0.08], [0.19, 0.3], [0.208, 0.5], [0.2, 0.575], [0.09, 0.64], [0.0, 0.648]];
    torso = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), FOLK_GEO.mid.trunk);
    torso.scale(1, 1, 0.65);
  } else if (FAR_FOLK.on && !mid) {
    // (FAR_FOLK) a far fan has shoulders: the trunk closed over them, so there is a top to catch the key
    const prof: [number, number][] = [[0.19, 0.08], [0.205, 0.5], [0.1, 0.625], [0.0, 0.64]];
    torso = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), FAR_FOLK.trunk);
    torso.scale(1, 1, 0.65);
  } else {
    torso = new THREE.CylinderGeometry(0.2, 0.2, 0.5, mid ? 6 : 5, 1, !mid);
    torso.scale(1, 1, 0.65);
    torso.translate(0, 0.33, 0);
  }
  parts.push(tag(torso, P.torso));
  if (FAR_FOLK.on) {
    // (FAR_FOLK) a lap: the thighs forward from the hips, over the tread (the shader stands them up with the fan).
    // Far: one slab across both; mid: two thighs. Open at the knee: the row in front hides it
    const L = FAR_FOLK.lap;
    if (mid) {
      for (const sx of [-1, 1]) {
        const th = new THREE.CylinderGeometry(L.r, L.r * 0.92, L.len, 6, 1, true);
        th.rotateX(Math.PI / 2);
        th.translate(sx * 0.1, 0.07, L.len / 2);
        parts.push(tag(th, P.legs));
      }
    } else {
      const slab = new THREE.CylinderGeometry(Math.SQRT1_2, Math.SQRT1_2, L.len, 4, 1, true);
      slab.rotateY(Math.PI / 4);
      slab.scale(L.w, 1, L.h);
      slab.rotateX(Math.PI / 2);
      slab.translate(0, 0.07, L.len / 2);
      parts.push(tag(slab, P.legs));
    }
  }
  const head = new THREE.SphereGeometry(0.105, folk ? FOLK_GEO.mid.sides : mid ? 7 : 5, folk ? FOLK_GEO.mid.rings : mid ? 5 : 3);
  head.scale(0.9, 1.05, 1);
  head.translate(0, 0.8, 0.008);
  parts.push(tag(head, P.head));
  if (mid) {
    const hair = new THREE.SphereGeometry(0.112, folk ? FOLK_GEO.mid.sides : 7, folk ? 3 : 2, 0, Math.PI * 2, 0, Math.PI * 0.55);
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
