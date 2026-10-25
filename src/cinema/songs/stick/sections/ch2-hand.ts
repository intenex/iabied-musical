import * as THREE from 'three';
import { hash } from '../../../kit/anim.ts';
import { PS } from '../palette.ts';

/**
 * THE PLAYER'S HAND (builder D, ch2.ts shot C): a codex hand painted on bark
 * paper, reaching down to take its queen between thumb and finger, drawn in
 * code in the film's codex idiom (thick even black contour, flat mineral
 * colour in two tones, white nails, a turquoise cuff strung with jade beads,
 * amate fibre, a little ink bleed). A cut-out with real thickness: the shape is
 * extruded into a paper slab (painted face, raw amate edge), so it catches the
 * board's pool of light and casts a shadow.
 *
 *   const hand = new CodexHand(env);  group.add(hand.group);
 *   hand.group.position / rotation    the GRIP (the gap between thumb and fingertip, where the piece's
 *                                     head goes) is at the group's origin; the forearm runs up +y, out +x
 *   hand.set({ open })                open 0..1 (the thumb swings away from the finger: 1 = reaching, 0 = gripping)
 * Size: HAND_LEN (fingertips to cuff) in board squares; scale the group to world.
 */

export const HAND_LEN = 2.0;

const SKIN = '#B9703F';
const SKIN_DEEP = '#93512C';
const NAIL = '#EAD3AE';

/** canvas size (px); the grip point is the middle of the gap between the index pad and the thumb, where the
 *  piece's head goes (it was the underside of the fingertip, so the crown sat under the finger, not in the gap);
 *  the hand's size is measured from the cuff to the fingertips (TIP_Y) */
const CW = 900;
const CH = 1100;
const GRIP = { x: 319, y: 950 };
const TIP_Y = 1000;

type Pt = [number, number];

/** the hand's outline (canvas px, y down): back of the hand, index finger, the grip gap, thumb, palm */
const HAND: Pt[][] = [
  // [start, c1, c2, end] cubic segments, chained
  [[560, 40], [560, 40], [500, 260], [470, 380]], // forearm's back edge down to the wrist
  [[470, 380], [430, 470], [330, 560], [255, 650]], // back of the hand
  [[255, 650], [205, 715], [175, 810], [180, 900]], // index finger, down
  [[180, 900], [182, 950], [205, 985], [232, 985]], // round fingertip
  [[232, 985], [262, 985], [272, 950], [268, 905]], // pad of the fingertip
  [[268, 905], [262, 830], [300, 760], [355, 735]], // inside of the index (the crook)
  [[355, 735], [395, 760], [400, 840], [372, 930]], // thumb, down its inner edge
  [[372, 930], [362, 965], [380, 1000], [410, 990]], // thumb tip
  [[410, 990], [450, 975], [470, 900], [478, 820]], // thumb's back
  [[478, 820], [488, 720], [560, 640], [640, 560]], // the heel of the palm
  [[640, 560], [700, 480], [740, 300], [780, 40]], // forearm's under edge
  [[780, 40], [700, 30], [620, 30], [560, 40]], // the cut at the top (out of frame)
];

function tracePath(c: CanvasRenderingContext2D | Path2D, segs: Pt[][]) {
  c.moveTo(segs[0][0][0], segs[0][0][1]);
  for (const [, a, b, e] of segs) c.bezierCurveTo(a[0], a[1], b[0], b[1], e[0], e[1]);
  c.closePath();
}

function bez(p0: Pt, p1: Pt, p2: Pt, p3: Pt, u: number): Pt {
  const v = 1 - u;
  return [
    v * v * v * p0[0] + 3 * v * v * u * p1[0] + 3 * v * u * u * p2[0] + u * u * u * p3[0],
    v * v * v * p0[1] + 3 * v * v * u * p1[1] + 3 * v * u * u * p2[1] + u * u * u * p3[1],
  ];
}

function paint(c: CanvasRenderingContext2D) {
  c.clearRect(0, 0, CW, CH);
  // the raw paper first (a margin of amate around the paint, like a cut-out)
  const path = new Path2D();
  tracePath(path, HAND);
  c.save();
  c.lineJoin = 'round';
  c.strokeStyle = PS.amateLight;
  c.lineWidth = 34;
  c.stroke(path);
  c.fillStyle = PS.amateLight;
  c.fill(path);
  c.restore();
  // flat skin
  c.save();
  c.clip(path);
  c.fillStyle = SKIN;
  c.fillRect(0, 0, CW, CH);
  // the second tone: the underside of the palm and thumb (flat, hard-edged, as the codices shade)
  c.fillStyle = SKIN_DEEP;
  c.beginPath();
  c.moveTo(780, 40);
  c.bezierCurveTo(740, 300, 700, 480, 640, 560);
  c.bezierCurveTo(560, 640, 488, 720, 478, 820);
  c.bezierCurveTo(470, 900, 450, 975, 410, 990);
  c.lineTo(440, 1000);
  c.lineTo(560, 760);
  c.lineTo(690, 560);
  c.lineTo(800, 300);
  c.closePath();
  c.fill();
  // the turquoise cuff with its jade beads
  c.fillStyle = PS.turquoise;
  c.beginPath();
  c.moveTo(460, 150);
  c.lineTo(800, 175);
  c.lineTo(790, 300);
  c.lineTo(440, 280);
  c.closePath();
  c.fill();
  c.restore();
  c.save();
  c.clip(path);
  c.strokeStyle = PS.ink;
  c.lineWidth = 8;
  for (const y of [150, 280]) {
    c.beginPath();
    c.moveTo(430, y);
    c.lineTo(820, y + 22);
    c.stroke();
  }
  for (let i = 0; i < 7; i++) {
    const x = 488 + i * 44;
    const y = 214 + i * 3;
    c.beginPath();
    c.arc(x, y, 18, 0, Math.PI * 2);
    c.fillStyle = i % 2 ? PS.jade : '#78B98A';
    c.fill();
    c.lineWidth = 6;
    c.stroke();
    // a white glint on each bead (flat, codex style)
    c.fillStyle = 'rgba(255,255,255,0.75)';
    c.beginPath();
    c.arc(x - 6, y - 6, 4, 0, Math.PI * 2);
    c.fill();
  }
  // knuckle creases on the index, and the line of the curled fingers behind it
  c.strokeStyle = PS.ink;
  c.lineCap = 'round';
  c.lineWidth = 7;
  for (const [x, y, a0, a1] of [
    [222, 790, -0.2, 1.1],
    [205, 860, -0.1, 1.2],
  ] as const) {
    c.beginPath();
    c.arc(x + 30, y, 30, Math.PI * 0.75 + a0, Math.PI * 0.75 + a1);
    c.stroke();
  }
  c.lineWidth = 9;
  c.beginPath();
  c.moveTo(300, 610);
  c.bezierCurveTo(360, 600, 420, 640, 430, 700);
  c.stroke();
  c.beginPath();
  c.moveTo(345, 560);
  c.bezierCurveTo(410, 545, 470, 580, 485, 640);
  c.stroke();
  // nails: white almond shapes at the finger and thumb tips
  c.lineWidth = 6;
  for (const [x, y, rx, ry, rot] of [
    [205, 935, 15, 30, 0.15],
    [392, 960, 14, 26, -0.25],
  ] as const) {
    c.beginPath();
    c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
    c.fillStyle = NAIL;
    c.fill();
    c.stroke();
  }
  c.restore();
  // the contour: thick and even, a little bleed under it
  c.save();
  c.lineJoin = 'round';
  c.shadowColor = 'rgba(23,17,11,0.55)';
  c.shadowBlur = 5;
  c.strokeStyle = PS.ink;
  c.lineWidth = 14;
  c.stroke(path);
  c.restore();
  // amate fibre over everything
  c.save();
  c.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 1800; i++) {
    c.strokeStyle = hash(i) > 0.5 ? 'rgba(70,40,15,0.10)' : 'rgba(255,240,210,0.10)';
    c.lineWidth = 1 + 2 * hash(i * 1.3);
    const x = hash(i * 2.1) * CW;
    const y = hash(i * 3.7) * CH;
    const a = -1.2 + 0.5 * hash(i * 4.9);
    const l = 10 + 40 * hash(i * 5.3);
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    c.stroke();
  }
  c.restore();
}

export class CodexHand {
  readonly group = new THREE.Group();
  constructor(env: THREE.Texture) {
    const cv = document.createElement('canvas');
    cv.width = CW;
    cv.height = CH;
    paint(cv.getContext('2d')!);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    // the slab: the outline (with the paper margin) sampled from the curves, in canvas px, y flipped
    const pts: THREE.Vector2[] = [];
    for (const [p0, p1, p2, p3] of HAND) for (let k = 0; k < 10; k++) {
      const [x, y] = bez(p0, p1, p2, p3, k / 10);
      pts.push(new THREE.Vector2(x, -y));
    }
    // grow the outline by the paper margin (about 16 px) along the normals
    const n = pts.length;
    const grown = pts.map((p, i) => {
      const a = pts[(i + n - 1) % n];
      const b = pts[(i + 1) % n];
      const tg = b.clone().sub(a).normalize();
      // the path runs clockwise on screen (y down) → counter-clockwise after the flip; outward = right of the tangent
      return p.clone().add(new THREE.Vector2(tg.y, -tg.x).multiplyScalar(16));
    });
    const shape = new THREE.Shape(grown);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 14, bevelEnabled: false, curveSegments: 1 });
    // cap uvs → canvas uvs
    const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / CW, 1 + pos.getY(i) / CH);
    uv.needsUpdate = true;
    // grip at the origin, HAND_LEN from the fingertips to the cuff (canvas y 214)
    const s = HAND_LEN / (TIP_Y - 214);
    geo.translate(-GRIP.x, GRIP.y, -7);
    geo.scale(s, s, s);
    geo.computeVertexNormals();
    const face = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, envMap: env, envMapIntensity: 0.04 });
    const edge = new THREE.MeshStandardMaterial({ color: PS.amate, roughness: 1, envMap: env, envMapIntensity: 0.04 });
    const mesh = new THREE.Mesh(geo, [face, edge]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.group.add(mesh);
  }
  set(_o: { open?: number }) {}
}
