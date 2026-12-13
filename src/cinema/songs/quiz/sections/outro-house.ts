/**
 * No. 09 outro E1: the back of the house, seen from the stage over the audience's heads.
 *
 * E1 turns the contestant's light on the audience ("our contestant is all of humanity!"). Its top half was empty
 * black (sweep 7, item 17): the house simply stopped behind the last row. This is the house's back wall at the top
 * of the rake: fabric acoustic panels catching the audience spot's spill (it fades out up the wall at the cone's
 * edge), the cross-aisle's two doors with their EXIT boxes glowing red, and the control booth's window, dim blue
 * from its monitors. It stands beyond E's camera (on the cross-aisle, looking at the stage), so only E1 sees it.
 *
 *   const H = await HouseBack.create(env); S.studio.stage.add(H.group);   // stage-local
 *   H.group.visible = shot === 'e1';
 * Words: copy.ts OUTRO.exit. Edit map: ../EDIT.md (outro E1).
 */
import * as THREE from 'three';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { loadCanvasFonts, CF } from '../../../heroes/ic-studio.ts';
import { qzSatin, qzLacquer, qzChrome, lin } from '../../../heroes/qz-rig.ts';
import { OUTRO } from '../copy.ts';

// ---------------------------------------------------------------- tweakables
/** the back wall (stage-local metres): its face z (beyond E's camera, 16.4-17.2), half-width, bottom and top */
export const HOUSE_BACK = {
  z: 18.6,
  halfW: 15,
  y0: -1.0,
  y1: 11,
  /** the cross-aisle behind the last row (the rake's top: the last row's floor 1.4 + a step) */
  aisleY: 1.8,
  /** fabric acoustic panels: size (m), cloth colour, the seams' colour; albedo is low so the spot's spill reads as a
   *  warm gradient, not a lit wall (the studio's spots have no falloff) */
  panel: { w: 1.2, h: 2.4, cloth: '#2E2521', seam: '#100C0A' },
  /** the cross-aisle's doors (x of each), their size; the doors' tops show over the heads */
  doors: { x: [-7.4, 7.4], w: 1.15, h: 2.2 },
  /** the EXIT boxes over the doors: size (m), how far over the door's head, the letters' glow (emissive intensity) */
  exit: { w: 0.66, h: 0.25, over: 0.22, glow: 2.4 },
  /** the control booth's window: centre x, sill height, size, its monitors' glow colour and intensity */
  booth: { x: 0.6, sill: 4.7, w: 5.4, h: 1.25, glow: '#7C9CC8', level: 0.34 },
};

/**
 * Sweep 10 r11 (critic10 row 4; 9:16 only, `&qzaud=0` = without, in outro.ts): the house above the audience, which
 * 9:16's E1 sees (its top third was black). `wash`: the house lights left at a glow along the top of the back wall,
 * warm scallops (one every `pitch` m from `top`, fanning `spread` m per metre below) that fade over `reach` m down the
 * cloth into the audience light's pool behind the heads, so the wall is one continuous dim warmth; `level` its strength
 * (emissive, scaled with the audience light). `pipe`: the rear lighting pipe in front of the wall at `y`, `z`, its
 * lanterns (`xs`) aimed at the stage and unlit (house lights down; `level` is the lenses' faint glint).
 */
export const HOUSE_RIG = {
  wash: { top: 10.9, pitch: 3.0, spread: 0.75, reach: 4.0, color: '#FFC890', level: 0.035 },
  pipe: { y: 7.15, z: 15.6, halfW: 9.0, xs: [-7.0, -4.2, -1.4, 1.4, 4.2, 7.0], drop: 0.38, lens: '#FFC48A', level: 0.03 },
};

/** the house lights' glow on the wall (HOUSE_RIG.wash) as an emissive map over the whole wall: u across its width,
 *  v up its height; the panels' seams stay dark */
function washTexture(): THREE.CanvasTexture {
  const B = HOUSE_BACK;
  const Wm = B.halfW * 2;
  const Hm = B.y1 - B.y0;
  const PX = 32;
  const W = Math.round(Wm * PX);
  const H = Math.round(Hm * PX);
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d')!;
  const img = c.createImageData(W, H);
  const R = HOUSE_RIG.wash;
  const fx: number[] = [];
  for (let x = -B.halfW + R.pitch / 2; x < B.halfW; x += R.pitch) fx.push(x);
  for (let py = 0; py < H; py++) {
    const y = B.y1 - (py + 0.5) / PX;
    const below = R.top - y;
    for (let px = 0; px < W; px++) {
      const x = -B.halfW + (px + 0.5) / PX;
      let k = 0;
      if (below > 0) {
        const w = 0.12 + R.spread * below;
        const fall = Math.exp(-below / R.reach) * Math.min(1, below / 0.35);
        for (const f of fx) k += Math.exp(-(((x - f) / w) ** 2)) * fall;
      }
      // the seams between the panels (as panelTexture draws them) stay dark
      const sx = Math.abs(((x / B.panel.w) % 1 + 1) % 1 - 0.5);
      const sy = Math.abs((((y - B.y0) / B.panel.h) % 1 + 1) % 1 - 0.5);
      if (sx > 0.48 || sy > 0.49) k *= 0.25;
      const v = Math.round(255 * Math.min(1, k));
      const i = (py * W + px) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
  }
  c.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  // (linear: the glow's fall-off as painted, not lifted by the sRGB curve)
  t.colorSpace = THREE.NoColorSpace;
  // the wall's UVs are its metres: map them onto the whole canvas
  t.repeat.set(1 / Wm, 1 / Hm);
  t.offset.set(0.5, -B.y0 / Hm);
  return t;
}

// ---------------------------------------------------------------- the build
function panelTexture(): THREE.CanvasTexture {
  const P = HOUSE_BACK.panel;
  const W = 256;
  const H = Math.round((W * P.h) / P.w);
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d')!;
  c.fillStyle = P.seam;
  c.fillRect(0, 0, W, H);
  // the cloth: a stretched panel inside a 2 cm seam, its weave a fine noise, a soft pillow shading toward the seams
  const s = Math.round(W * 0.02 / P.w * 1.2);
  c.fillStyle = P.cloth;
  c.fillRect(s, s, W - 2 * s, H - 2 * s);
  const img = c.getImageData(0, 0, W, H);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let y = s; y < H - s; y++)
    for (let x = s; x < W - s; x++) {
      const i = (y * W + x) * 4;
      const ex = Math.min(x - s, W - s - x) / (W * 0.5);
      const ey = Math.min(y - s, H - s - y) / (H * 0.5);
      const pillow = 0.82 + 0.18 * Math.min(1, Math.sqrt(Math.min(ex, ey) * 6));
      const weave = 0.92 + 0.08 * rnd() + ((x + y) % 2) * 0.03;
      const k = pillow * weave;
      img.data[i] *= k;
      img.data[i + 1] *= k;
      img.data[i + 2] *= k;
    }
  c.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

/** the EXIT box's face: red letters lit from inside behind a dark diffuser */
function exitTexture(): THREE.CanvasTexture {
  const E = HOUSE_BACK.exit;
  const W = 400;
  const H = Math.round((W * E.h) / E.w);
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#000000';
  c.fillRect(0, 0, W, H);
  c.fillStyle = '#FF3A2A';
  const r = fitText(c, OUTRO.exit, { x: 0, y: 0, w: W, h: H }, { id: 'quiz/outro/exit', family: CF.display, weight: 900, maxSize: H * 0.8, minSize: 10, upper: true, tracking: 0.12, maxLines: 1, padding: Math.round(H * 0.14) });
  drawFitted(c, r);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** a booth monitor's face: a dark bezel round a cool screen, brighter at the top, a few faint rows of a rundown */
function screenTexture(): THREE.CanvasTexture {
  const W = 128;
  const H = 88;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#050505';
  c.fillRect(0, 0, W, H);
  const b = 9;
  const gr = c.createLinearGradient(0, b, 0, H - b);
  gr.addColorStop(0, '#FFFFFF');
  gr.addColorStop(1, '#8C8C8C');
  c.fillStyle = gr;
  c.fillRect(b, b, W - 2 * b, H - 2 * b);
  c.fillStyle = 'rgba(0,0,0,0.38)';
  for (let r = 0; r < 5; r++) c.fillRect(b + 8, b + 9 + r * 12, (W - 2 * b - 16) * (r % 2 ? 0.62 : 0.85), 4);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class HouseBack {
  readonly group = new THREE.Group();
  private constructor() {}

  private wallM?: THREE.MeshStandardMaterial;
  /** HOUSE_RIG shown (`on`) or not, its wash at `k` (0..1) of its level (E1 follows the audience light) */
  hall(on: boolean, k: number) {
    if (this.wallM && this.wallM.emissiveMap) this.wallM.emissiveIntensity = on ? HOUSE_RIG.wash.level * k : 0;
    this.pipe.visible = on;
  }
  /** HOUSE_RIG's rear lighting pipe and its lanterns (shown with `rig`) */
  readonly pipe = new THREE.Group();

  /** `rig`: HOUSE_RIG's wash and pipe (sweep 10 r11); without it the wall is as it was */
  static async create(env: THREE.Texture, o: { rig?: boolean } = {}): Promise<HouseBack> {
    await loadCanvasFonts();
    const H = new HouseBack();
    const B = HOUSE_BACK;
    const g = H.group;
    g.name = 'house-back';
    // the wall: acoustic panels from the house floor to the grid
    const wallW = B.halfW * 2;
    const tex = panelTexture();
    tex.repeat.set(1 / B.panel.w, 1 / B.panel.h); // the shape's UVs are its metres
    const wallM = qzSatin('#FFFFFF', env, { roughness: 0.96, env: 0.04 });
    wallM.map = tex;
    if (o.rig) {
      wallM.emissive = lin(HOUSE_RIG.wash.color);
      wallM.emissiveIntensity = HOUSE_RIG.wash.level;
      wallM.emissiveMap = washTexture();
      H.wallM = wallM;
    }
    // the wall's outline with the booth's window cut out (turned to face the stage, so its x runs mirrored)
    const bo = B.booth;
    const shape = new THREE.Shape();
    shape.moveTo(-B.halfW, B.y0);
    shape.lineTo(B.halfW, B.y0);
    shape.lineTo(B.halfW, B.y1);
    shape.lineTo(-B.halfW, B.y1);
    shape.closePath();
    const hole = new THREE.Path();
    const hx0 = -(bo.x + bo.w / 2);
    const hx1 = -(bo.x - bo.w / 2);
    hole.moveTo(hx0, bo.sill);
    hole.lineTo(hx0, bo.sill + bo.h);
    hole.lineTo(hx1, bo.sill + bo.h);
    hole.lineTo(hx1, bo.sill);
    hole.closePath();
    shape.holes.push(hole);
    const wall = new THREE.Mesh(new THREE.ShapeGeometry(shape), wallM);
    wall.rotation.y = Math.PI; // faces the stage (-z)
    wall.position.set(0, 0, B.z);
    g.add(wall);
    // the cross-aisle's floor (dark carpet) and the rake's last riser under it
    const carpet = qzSatin('#2A1416', env, { roughness: 0.98, env: 0.02 });
    const aisle = new THREE.Mesh(new THREE.BoxGeometry(wallW, 0.1, 4.2), carpet);
    aisle.position.set(0, B.aisleY - 0.05, B.z - 2.1);
    g.add(aisle);
    // the doors: a black-lacquer frame proud of the wall, a dark wood leaf pair with chrome push bars
    const frameM = qzLacquer('#0E0C0B', env, { roughness: 0.4, env: 0.3 });
    const leafM = qzSatin('#2B1C14', env, { roughness: 0.55, env: 0.2 });
    const chrome = qzChrome(env, { roughness: 0.2 });
    const exitFace = exitTexture();
    const exitM = qzSatin('#000000', env, { roughness: 0.3, env: 0.3, emissive: '#FFFFFF', emissiveIntensity: B.exit.glow });
    exitM.emissiveMap = exitFace;
    const caseM = qzLacquer('#1A1715', env, { roughness: 0.35, env: 0.4 });
    for (const x of B.doors.x) {
      const d = B.doors;
      const y0 = B.aisleY;
      const fr = 0.08;
      for (const [w, h, px, py] of [
        [d.w + 2 * fr, fr, x, y0 + d.h + fr / 2],
        [fr, d.h, x - d.w / 2 - fr / 2, y0 + d.h / 2],
        [fr, d.h, x + d.w / 2 + fr / 2, y0 + d.h / 2],
      ] as [number, number, number, number][]) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.1), frameM);
        m.position.set(px, py, B.z - 0.05);
        g.add(m);
      }
      for (const s of [-1, 1]) {
        const leaf = new THREE.Mesh(new THREE.BoxGeometry(d.w / 2 - 0.01, d.h - 0.01, 0.05), leafM);
        leaf.position.set(x + (s * d.w) / 4, y0 + d.h / 2, B.z - 0.03);
        g.add(leaf);
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, d.w / 2 - 0.16, 10), chrome);
        bar.rotation.z = Math.PI / 2;
        bar.position.set(x + (s * d.w) / 4, y0 + 1.0, B.z - 0.09);
        g.add(bar);
      }
      // the EXIT box over the door's head
      const e = B.exit;
      const box = new THREE.Mesh(new THREE.BoxGeometry(e.w + 0.04, e.h + 0.04, 0.1), caseM);
      const ey = y0 + d.h + fr + e.over + e.h / 2;
      box.position.set(x, ey, B.z - 0.06);
      g.add(box);
      const face = new THREE.Mesh(new THREE.PlaneGeometry(e.w, e.h), exitM);
      face.rotation.y = Math.PI;
      face.position.set(x, ey, B.z - 0.112);
      g.add(face);
    }
    // the control booth: a window in the wall, the room behind it lit only by its monitors
    const glow = lin(bo.glow).multiplyScalar(bo.level);
    const room = new THREE.Mesh(new THREE.PlaneGeometry(bo.w, bo.h), new THREE.MeshBasicMaterial({ color: glow.clone().multiplyScalar(0.12) }));
    room.rotation.y = Math.PI;
    room.position.set(bo.x, bo.sill + bo.h / 2, B.z + 0.9);
    g.add(room);
    // the reveal (the wall's thickness round the window) and the sill
    const revealM = qzSatin('#1E1915', env, { roughness: 0.9, env: 0.05 });
    for (const [w, h, d, px, py, pz] of [
      [bo.w, 0.06, 0.9, bo.x, bo.sill - 0.03, B.z + 0.45],
      [bo.w, 0.06, 0.9, bo.x, bo.sill + bo.h + 0.03, B.z + 0.45],
      [0.06, bo.h, 0.9, bo.x - bo.w / 2 - 0.03, bo.sill + bo.h / 2, B.z + 0.45],
      [0.06, bo.h, 0.9, bo.x + bo.w / 2 + 0.03, bo.sill + bo.h / 2, B.z + 0.45],
    ] as [number, number, number, number, number, number][]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), revealM);
      m.position.set(px, py, pz);
      g.add(m);
    }
    const sill = new THREE.Mesh(new THREE.BoxGeometry(bo.w + 0.2, 0.05, 0.12), frameM);
    sill.position.set(bo.x, bo.sill - 0.02, B.z - 0.04);
    g.add(sill);
    // the mullions
    for (let i = 1; i < 3; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.05, bo.h, 0.05), frameM);
      m.position.set(bo.x - bo.w / 2 + (i * bo.w) / 3, bo.sill + bo.h / 2, B.z + 0.02);
      g.add(m);
    }
    // the monitors inside: small glowing screens at desk height, a few dimmer than the rest, and their dark cases
    const scr = [
      [-2.0, 0.32, 0.5, 0.34, 1.0],
      [-1.35, 0.3, 0.42, 0.3, 0.7],
      [-0.4, 0.34, 0.55, 0.36, 1.0],
      [0.35, 0.3, 0.42, 0.3, 0.55],
      [1.3, 0.33, 0.5, 0.34, 0.9],
      [2.0, 0.3, 0.38, 0.28, 0.6],
    ];
    const face = screenTexture();
    for (const [dx, dy, w, h, k] of scr) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: glow.clone().multiplyScalar(k), map: face }));
      m.rotation.y = Math.PI;
      m.position.set(bo.x + dx, bo.sill + dy + h / 2, B.z + 0.6);
      g.add(m);
    }
    // the desk's edge across the window's foot (a dark band over the screens' bottoms)
    const desk = new THREE.Mesh(new THREE.BoxGeometry(bo.w, 0.1, 0.5), revealM);
    desk.position.set(bo.x, bo.sill + 0.22, B.z + 0.4);
    g.add(desk);
    // the rear lighting pipe (HOUSE_RIG.pipe): a chrome pipe across the house, lanterns hanging from it on yokes
    if (o.rig) {
      const R = HOUSE_RIG.pipe;
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, R.halfW * 2, 10), chrome);
      pipe.rotation.z = Math.PI / 2;
      pipe.position.set(0, R.y, R.z);
      H.pipe.add(pipe);
      const bodyG = new THREE.CylinderGeometry(0.15, 0.19, 0.42, 18, 1, true);
      bodyG.rotateX(Math.PI / 2);
      const backG = new THREE.CircleGeometry(0.15, 18);
      const lensG = new THREE.CircleGeometry(0.17, 20);
      const yokeG = new THREE.TorusGeometry(0.24, 0.016, 6, 16, Math.PI);
      const bodyM = qzSatin('#18181A', env, { roughness: 0.6, env: 0.3, side: THREE.DoubleSide });
      const lensM = new THREE.MeshBasicMaterial({ color: lin(R.lens).multiplyScalar(R.level) });
      for (const x of R.xs) {
        const lg = new THREE.Group();
        lg.position.set(x, R.y - R.drop, R.z);
        lg.lookAt(x * 0.32, 0.8, 0.4);
        lg.add(new THREE.Mesh(bodyG, bodyM));
        const back = new THREE.Mesh(backG, bodyM);
        back.position.z = -0.21;
        back.rotation.y = Math.PI;
        lg.add(back);
        const lens = new THREE.Mesh(lensG, lensM);
        lens.position.z = 0.215;
        lg.add(lens);
        const yoke = new THREE.Mesh(yokeG, chrome);
        yoke.rotation.set(0, Math.PI / 2, Math.PI / 2);
        lg.add(yoke);
        H.pipe.add(lg);
        // the clamp up to the pipe
        const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, R.drop - 0.2, 6), chrome);
        rod.position.set(x, R.y - (R.drop - 0.2) / 2, R.z);
        H.pipe.add(rod);
      }
      g.add(H.pipe);
    }
    return H;
  }
}
