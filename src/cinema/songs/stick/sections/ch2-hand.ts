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
 *   hand.set({ open, eye, layer })    open 0..1 (the thumb swings away from the finger: 1 = reaching, 0 = gripping);
 *                                     eye = the lens in the group's local space, layer = depth (local units)
 * Size: HAND_LEN (fingertips to cuff) in board squares; scale the group to world.
 *
 * Two layers (sweep 7): a flat card can't hold anything, so the hand is cut in two at the base of the thumb. The
 * hand with its index finger stands `layer` BEHIND the grip (behind the piece's head), the thumb `layer` IN FRONT of
 * it, each moved along the line to the lens and scaled about the lens so the two still line up exactly in the
 * picture (one painted hand); the head then sits between finger and thumb in depth: it hides the finger's pad and
 * the thumb's tip covers it. The thumb turns on its base (`THUMB`) to open and close the pinch.
 *
 * Its shadow (sweep 7): moved and scaled about the lens, the layers' own shadows fell nowhere near the board (and a
 * flat card under a lamp overhead casts only a sliver), so the hand looked pasted over the shot. The layers cast
 * none; a painted shadow lies on the board instead (`hand.shade`, added to the scene; `shadeOn()` each frame): a soft
 * capsule from under the fingers to under the forearm, where the board's lamp would throw a real hand's shadow from the
 * grip (layer 0, where the picture puts it), darkest under the pinch and fading as the hand rises (`SHADE`).
 */

export const HAND_LEN = 2.0;
/** the painted shadow: `from`/`to` the points it's thrown from (hand-local, squares: under the pinch, the forearm
 *  where it leaves the frame),
 *  `width` (squares), `alpha` at the pinch end and `tail` (× alpha) at the wrist end, `rise` how fast it fades as the
 *  grip rises (per square above the board), `color` (a warm dark, like the board's shadows), `blur` (canvas px of a
 *  256-px capsule: its penumbra) */
export const SHADE = { from: [0.02, 0.18] as [number, number], to: [0.85, 2.25] as [number, number], width: 0.6, alpha: 0.5, tail: 0.5, rise: 0.28, color: '#2A1406', blur: 16 };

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

/** the thumb (front layer): where it turns (canvas px) and how far (rad, + opens it away from the finger, - closes) */
export const THUMB = { pivot: [425, 775] as Pt, open: 0.1, closed: -0.07 };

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

/** the hand without its thumb (cut across the thumb's base), and the thumb (with a flap over the palm, so the
 *  turning thumb never opens a gap at its base) */
const REST: Pt[][] = [...HAND.slice(0, 6), [[355, 735], [395, 765], [440, 795], [478, 820]], ...HAND.slice(9)];
const THUMB_SHAPE: Pt[][] = [HAND[6], HAND[7], HAND[8], [[478, 820], [478, 760], [440, 700], [400, 695]], [[400, 695], [375, 700], [360, 715], [355, 735]]];

export class CodexHand {
  readonly group = new THREE.Group();
  /** the layers: the hand behind the grip, the thumb in front (its pivot turns it) */
  readonly back = new THREE.Group();
  readonly front = new THREE.Group();
  private thumbPivot = new THREE.Group();
  private sc = 1;
  /** the painted shadow on the board (world space: add it to the scene, place it with shadeOn) */
  readonly shade: THREE.Mesh;
  constructor(env: THREE.Texture) {
    const cv = document.createElement('canvas');
    cv.width = CW;
    cv.height = CH;
    paint(cv.getContext('2d')!);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    // grip at the origin, HAND_LEN from the fingertips to the cuff (canvas y 214)
    const s = (this.sc = HAND_LEN / (TIP_Y - 214));
    // a slab: the outline (with the paper margin where `margin` says so) sampled from the curves, canvas px, y flipped
    const slab = (segs: Pt[][], margin: boolean[], depth = 14) => {
      const pts: THREE.Vector2[] = [];
      const grow: number[] = [];
      segs.forEach(([p0, p1, p2, p3], si) => {
        for (let k = 0; k < 10; k++) {
          const [x, y] = bez(p0, p1, p2, p3, k / 10);
          pts.push(new THREE.Vector2(x, -y));
          grow.push(margin[si] ? 16 : 0);
        }
      });
      // grow the outline by the paper margin (about 16 px) along the normals (not along a cut inside the hand)
      const n = pts.length;
      const grown = pts.map((p, i) => {
        const a = pts[(i + n - 1) % n];
        const b = pts[(i + 1) % n];
        const tg = b.clone().sub(a).normalize();
        // the path runs clockwise on screen (y down) → counter-clockwise after the flip; outward = right of the tangent
        return p.clone().add(new THREE.Vector2(tg.y, -tg.x).multiplyScalar(grow[i]));
      });
      const geo = new THREE.ExtrudeGeometry(new THREE.Shape(grown), { depth, bevelEnabled: false, curveSegments: 1 });
      // cap uvs → canvas uvs
      const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
      const pos = geo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / CW, 1 + pos.getY(i) / CH);
      uv.needsUpdate = true;
      geo.translate(-GRIP.x, GRIP.y, -depth / 2);
      geo.scale(s, s, s);
      geo.computeVertexNormals();
      return geo;
    };
    const face = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, envMap: env, envMapIntensity: 0.04 });
    const edge = new THREE.MeshStandardMaterial({ color: PS.amate, roughness: 1, envMap: env, envMapIntensity: 0.04 });
    // the slab's sides take the painting too (their uvs are the canvas at that point): along the cut at the thumb's
    // base that is skin, so the two layers meet without a pale seam; along the outline, the paper margin and its ink
    void edge;
    const mk = (geo: THREE.BufferGeometry) => {
      const m = new THREE.Mesh(geo, [face, face]);
      m.castShadow = true;
      m.receiveShadow = true;
      return m;
    };
    this.back.add(mk(slab(REST, REST.map((_, i) => i !== 6))));
    // the thumb turns about its base: pivot (canvas) → local
    const pv = new THREE.Vector3((THUMB.pivot[0] - GRIP.x) * s, (GRIP.y - THUMB.pivot[1]) * s, 0);
    this.thumbPivot.position.copy(pv);
    // the thumb is a thin card: lit from above, a thick one's top wall drew a pale line across the palm at its base
    const thumb = mk(slab(THUMB_SHAPE, [true, true, true, false, false], 3));
    thumb.position.copy(pv).negate();
    this.thumbPivot.add(thumb);
    this.front.add(this.thumbPivot);
    this.group.add(this.back, this.front);
    // the layers cast no shadow of their own (see the header): the painted one stands in
    for (const g of [this.back, this.front]) g.traverse((o) => ((o as THREE.Mesh).isMesh ? (o.castShadow = false) : 0));
    // the painted shadow: a soft capsule, darker at the pinch end (u 0) than the wrist end (u 1)
    const sv = document.createElement('canvas');
    sv.width = 256;
    sv.height = 128;
    const g = sv.getContext('2d')!;
    g.clearRect(0, 0, 256, 128);
    // drawn off the canvas so only its blurred canvas shadow lands on it (a soft penumbra; the canvas `filter` draws
    // nothing in the headless renderer)
    const off = 1000;
    const grad = g.createLinearGradient(40 - off, 0, 216 - off, 0);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(1, `rgba(255,255,255,${SHADE.tail})`);
    g.fillStyle = grad;
    g.shadowColor = '#fff';
    g.shadowBlur = SHADE.blur;
    g.shadowOffsetX = off;
    g.beginPath();
    g.arc(64 - off, 64, 24, Math.PI / 2, (3 * Math.PI) / 2);
    g.arc(192 - off, 64, 24, (3 * Math.PI) / 2, Math.PI / 2);
    g.closePath();
    g.fill();
    const stex = new THREE.CanvasTexture(sv);
    const sgeo = new THREE.PlaneGeometry(1, 1);
    sgeo.rotateX(-Math.PI / 2);
    this.shade = new THREE.Mesh(sgeo, new THREE.MeshBasicMaterial({ color: SHADE.color, map: stex, transparent: true, opacity: SHADE.alpha, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    this.shade.renderOrder = 1;
    this.shade.visible = false;
  }
  /**
   * lay the painted shadow on the board (the plane y = boardY), thrown from the lamp at `lamp` (world) through the
   * hand where the picture puts it (the group's own frame, layer 0); amt 0..1 (0 hides it). Call after the group's
   * matrixWorld is current.
   */
  shadeOn(lamp: THREE.Vector3, boardY: number, amt: number) {
    const m = this.group.matrixWorld;
    const proj = (q: [number, number]) => {
      const p = new THREE.Vector3(q[0], q[1], 0).applyMatrix4(m);
      const k = (lamp.y - boardY) / Math.max(1e-3, lamp.y - p.y);
      return lamp.clone().add(p.sub(lamp).multiplyScalar(k));
    };
    const a = proj(SHADE.from);
    const b = proj(SHADE.to);
    const sq = this.group.scale.x;
    const grip = new THREE.Vector3().setFromMatrixPosition(m);
    const fade = Math.min(1, Math.max(0, 1 - SHADE.rise * Math.max(0, (grip.y - boardY) / sq - 1)));
    const w = SHADE.width * sq;
    // the capsule's caps sit inside the plane's ends (its canvas rect spans 176 of 256 px across, 48 of 128 down)
    const len = (a.distanceTo(b) + w) / (176 / 256);
    this.shade.position.set((a.x + b.x) / 2, boardY + 0.002, (a.z + b.z) / 2);
    this.shade.rotation.set(0, Math.atan2(-(b.z - a.z), b.x - a.x), 0);
    this.shade.scale.set(len, 1, w / (48 / 128));
    (this.shade.material as THREE.MeshBasicMaterial).opacity = SHADE.alpha * amt * fade;
    this.shade.visible = amt * fade > 0.01;
  }
  /**
   * open 0..1 (1 = the thumb swung away, reaching; 0 = closed on the piece); eye = the lens in the group's local
   * space; layer = how far behind / in front of the grip the hand and the thumb stand (local units, along the line
   * to the lens; each layer is scaled about the lens so the picture of the hand is unchanged)
   */
  set(o: { open?: number; eye?: THREE.Vector3; layer?: number }) {
    const open = Math.min(1, Math.max(0, o.open ?? 1));
    this.thumbPivot.rotation.z = THUMB.closed + (THUMB.open - THUMB.closed) * open;
    const place = (g: THREE.Group, d: number) => {
      if (!o.eye || !o.layer) {
        g.position.set(0, 0, 0);
        g.scale.setScalar(1);
        return;
      }
      const D = o.eye.length();
      const k = (D - d) / D;
      g.position.copy(o.eye).multiplyScalar(1 - k);
      g.scale.setScalar(k);
    };
    place(this.back, -(o.layer ?? 0));
    place(this.front, o.layer ?? 0);
  }
}
