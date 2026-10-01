import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Cinema } from '../../../cinema.ts';
import { drawReport, PAPER_PX, SCREEN_PX, SCREEN_PX_TALL, type ReportInk } from './aside-print.ts';

/**
 * THE REAL DESK (spoken aside, builder D): plain documentary daylight after
 * the candy. A birch desk against a pale wall, a window with blinds (soft and
 * out of focus), a plain grey office monitor, a grey keyboard and mouse, a
 * white mug, a yellow highlighter, an empty office chair, and the printed
 * research summary lying on the desk (its words and highlighter strokes are
 * canvas drawn live, aside-print.ts).
 *
 * Units: 1 = 10 cm (Mink's). Desk top y = 0. The monitor faces +z.
 */

/** where things stand on the desk */
export const DESK = {
  paper: { x: 3.5, z: 1.8, yaw: -0.14 },
  monitor: { x: 0, z: -2.4, y: 4.2, w: 5.6, h: 3.5 },
  /** 9:16: the same monitor turned on its pivot (tall), so its screen fills a phone frame */
  monitorTall: { x: 0, z: -2.4, y: 4.3, w: 3.5, h: 5.6 },
  chair: { x: -0.45, z: 6.0, yaw: 0.06 },
};
/** paper size (A4, world units) */
export const PAPER = { w: 2.1, h: 2.97 };
/** daylight levels: the window key, the sky fill */
export const DAY = { key: 0.9, sun: 2300, fill: 0.55 };

const lin = (h: string | number) => new THREE.Color(h as THREE.ColorRepresentation);

function std(color: string, env: THREE.Texture, rough = 0.6, envI = 0.25, metal = 0) {
  return new THREE.MeshStandardMaterial({ color: lin(color), roughness: rough, metalness: metal, envMap: env, envMapIntensity: envI });
}

function grainCanvas() {
  const cv = document.createElement('canvas');
  cv.width = 1024;
  cv.height = 512;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#D9CDBA';
  c.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 160; i++) {
    const y = (i / 160) * 512 + Math.sin(i * 1.7) * 3;
    c.strokeStyle = `rgba(150,120,90,${0.05 + 0.06 * Math.abs(Math.sin(i * 2.3))})`;
    c.lineWidth = 1 + Math.abs(Math.sin(i * 0.7)) * 2;
    c.beginPath();
    c.moveTo(0, y);
    for (let x = 0; x <= 1024; x += 64) c.lineTo(x, y + Math.sin(x * 0.01 + i) * 2.5);
    c.stroke();
  }
  return cv;
}

function windowCanvas() {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 768;
  const c = cv.getContext('2d')!;
  const g = c.createLinearGradient(0, 0, 0, 768);
  g.addColorStop(0, '#F4F8FF');
  g.addColorStop(1, '#DDE6F2');
  c.fillStyle = g;
  c.fillRect(0, 0, 512, 768);
  // horizontal blinds
  for (let y = 0; y < 768; y += 30) {
    c.fillStyle = 'rgba(160,168,180,0.55)';
    c.fillRect(0, y, 512, 9);
  }
  return cv;
}

export class DeskSet {
  readonly group = new THREE.Group();
  readonly paper: THREE.Mesh;
  readonly screen: THREE.Mesh;
  readonly screenCv = document.createElement('canvas');
  readonly paperCv = document.createElement('canvas');
  readonly key: THREE.DirectionalLight;
  readonly fill: THREE.HemisphereLight;
  readonly sun: THREE.SpotLight;
  /** the monitor in use (landscape or pivoted) */
  readonly mon: typeof DESK.monitor;
  private screenTex: THREE.CanvasTexture;
  private paperTex: THREE.CanvasTexture;
  private paperKey = '';
  /** the header phrases' rectangles on the page (canvas px), from the last draw */
  rects: Record<string, [number, number, number, number]> = {};

  constructor(readonly cin: Cinema) {
    const env = cin.envMap;
    const g = this.group;
    // the room: a pale wall, a window with blinds (left), the floor far below
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(80, 40), std('#E4E3DE', env, 0.95, 0.1));
    wall.position.set(0, 10, -9);
    g.add(wall);
    const winTex = new THREE.CanvasTexture(windowCanvas());
    winTex.colorSpace = THREE.SRGBColorSpace;
    const win = new THREE.Mesh(new THREE.PlaneGeometry(9, 13.5), new THREE.MeshBasicMaterial({ map: winTex, color: new THREE.Color(1.5, 1.5, 1.5), toneMapped: false }));
    win.position.set(-10, 9, -8.95);
    g.add(win);
    const sideWall = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), std('#DCDAD4', env, 0.95, 0.1));
    sideWall.position.set(-18, 10, 6);
    sideWall.rotation.y = Math.PI / 2;
    g.add(sideWall);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), std('#9A9590', env, 0.9, 0.1));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -7.4;
    g.add(floor);
    // the desk
    const wood = new THREE.CanvasTexture(grainCanvas());
    wood.colorSpace = THREE.SRGBColorSpace;
    wood.wrapS = wood.wrapT = THREE.RepeatWrapping;
    wood.repeat.set(2, 1);
    const deskMat = new THREE.MeshStandardMaterial({ map: wood, roughness: 0.55, envMap: env, envMapIntensity: 0.18 });
    const desk = new THREE.Mesh(new RoundedBoxGeometry(22, 0.5, 10, 2, 0.05), deskMat);
    desk.position.set(0, -0.25, 0);
    desk.receiveShadow = true;
    g.add(desk);
    for (const sx of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.5, 7, 0.5), std('#B9B6B0', env, 0.4, 0.3, 0.6));
      leg.position.set(sx * 10.2, -3.9, 4.2);
      g.add(leg);
    }
    // the monitor: plain dark grey plastic on a stand
    const M = (this.mon = cin.portrait ? DESK.monitorTall : DESK.monitor);
    const plastic = std('#2A2B2E', env, 0.45, 0.35);
    const base = new THREE.Mesh(new RoundedBoxGeometry(2.4, 0.12, 1.6, 2, 0.05), plastic);
    base.position.set(M.x, 0.06, M.z);
    const neck = new THREE.Mesh(new RoundedBoxGeometry(0.42, 2.5, 0.22, 2, 0.05), plastic);
    neck.position.set(M.x, 1.3, M.z - 0.25);
    const body = new THREE.Mesh(new RoundedBoxGeometry(M.w + 0.3, M.h + 0.32, 0.26, 3, 0.06), plastic);
    body.position.set(M.x, M.y, M.z);
    for (const m of [base, neck, body]) {
      m.castShadow = true;
      m.receiveShadow = true;
      g.add(m);
    }
    const SP = cin.portrait ? SCREEN_PX_TALL : SCREEN_PX;
    this.screenCv.width = SP.w;
    this.screenCv.height = SP.h;
    this.screenTex = new THREE.CanvasTexture(this.screenCv);
    this.screenTex.colorSpace = THREE.SRGBColorSpace;
    this.screenTex.anisotropy = 8;
    this.screen = new THREE.Mesh(new THREE.PlaneGeometry(M.w, M.h), new THREE.MeshBasicMaterial({ map: this.screenTex, toneMapped: false, color: new THREE.Color(0.95, 0.95, 0.95) }));
    this.screen.position.set(M.x, M.y, M.z + 0.135);
    g.add(this.screen);
    // a faint glass reflection over the screen
    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(M.w, M.h),
      new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.08, envMap: env, envMapIntensity: 0.25, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    glass.position.set(M.x, M.y, M.z + 0.14);
    g.add(glass);
    // keyboard and mouse (plain grey)
    const kb = new THREE.Mesh(new RoundedBoxGeometry(4.4, 0.22, 1.5, 2, 0.06), std('#C9C9C6', env, 0.5, 0.3));
    kb.position.set(-0.2, 0.11, 0.9);
    kb.castShadow = true;
    kb.receiveShadow = true;
    g.add(kb);
    const keyGeo = new RoundedBoxGeometry(0.28, 0.08, 0.28, 1, 0.03);
    const keys = new THREE.InstancedMesh(keyGeo, std('#E9E9E6', env, 0.55, 0.25), 52);
    const m4 = new THREE.Matrix4();
    let n = 0;
    for (let r = 0; r < 4; r++)
      for (let k = 0; k < 13; k++) {
        m4.makeTranslation(-2.15 + k * 0.33, 0.25, 0.42 + r * 0.32);
        keys.setMatrixAt(n++, m4);
      }
    keys.castShadow = true;
    g.add(keys);
    const mouse = new THREE.Mesh(new THREE.SphereGeometry(0.4, 28, 16), std('#CFCFCC', env, 0.45, 0.3));
    mouse.scale.set(0.72, 0.38, 1);
    mouse.position.set(-3.5, 0.14, 1.2);
    mouse.castShadow = true;
    g.add(mouse);
    // a white mug, a yellow highlighter by the paper
    const mug = new THREE.Group();
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.46, 1.1, 36), std('#F2F1EC', env, 0.25, 0.35));
    cup.position.y = 0.55;
    const coffee = new THREE.Mesh(new THREE.CircleGeometry(0.44, 32), std('#3A2618', env, 0.2, 0.3));
    coffee.rotation.x = -Math.PI / 2;
    coffee.position.y = 1.0;
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.07, 10, 24), cup.material as THREE.Material);
    handle.position.set(0.55, 0.58, 0);
    mug.add(cup, coffee, handle);
    mug.position.set(-5.2, 0, -0.4);
    mug.traverse((o) => ((o as THREE.Mesh).castShadow = true));
    g.add(mug);
    const hl = new THREE.Group();
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.25, 18), std('#F2D12B', env, 0.35, 0.3));
    barrel.rotation.z = Math.PI / 2;
    const capM = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.42, 18), std('#2B2B2B', env, 0.4, 0.3));
    capM.rotation.z = Math.PI / 2;
    capM.position.x = 0.78;
    hl.add(barrel, capM);
    hl.position.set(DESK.paper.x + 1.75, 0.13, DESK.paper.z - 0.4);
    hl.rotation.y = 0.5;
    hl.traverse((o) => ((o as THREE.Mesh).castShadow = true));
    g.add(hl);
    // a potted plant (left of the monitor): soft green foreground in the monitor shots
    const plant = new THREE.Group();
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.42, 1.0, 28), std('#CFC8BE', env, 0.7, 0.2));
    pot.position.y = 0.5;
    plant.add(pot);
    const leafShape = new THREE.Shape();
    leafShape.moveTo(0, 0);
    leafShape.quadraticCurveTo(0.32, 0.9, 0, 1.9);
    leafShape.quadraticCurveTo(-0.32, 0.9, 0, 0);
    const leafGeo = new THREE.ShapeGeometry(leafShape, 12);
    const leafMat = new THREE.MeshStandardMaterial({ color: lin('#4E7A48'), roughness: 0.55, side: THREE.DoubleSide, envMap: env, envMapIntensity: 0.2 });
    for (let i = 0; i < 9; i++) {
      const lf = new THREE.Mesh(leafGeo, leafMat);
      const a = (i / 9) * Math.PI * 2;
      lf.position.set(Math.cos(a) * 0.12, 0.95, Math.sin(a) * 0.12);
      lf.rotation.set(0, -a + Math.PI / 2, 0);
      lf.rotateX(-0.35 - 0.25 * ((i * 37) % 5) / 5);
      lf.scale.setScalar(0.9 + ((i * 13) % 4) * 0.12);
      lf.castShadow = true;
      plant.add(lf);
    }
    plant.position.set(-3.7, 0, 0.6);
    g.add(plant);
    // an empty office chair
    const chair = new THREE.Group();
    const fabric = std('#2C2E33', env, 0.85, 0.12);
    const seat = new THREE.Mesh(new RoundedBoxGeometry(4.6, 0.7, 4.4, 3, 0.25), fabric);
    seat.position.y = -3.1;
    const back = new THREE.Mesh(new RoundedBoxGeometry(4.4, 4.2, 0.6, 3, 0.25), fabric);
    back.position.set(0, -0.7, 2.2);
    back.rotation.x = -0.12;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 3.5, 16), std('#9EA2A8', env, 0.3, 0.5, 0.8));
    post.position.y = -5.0;
    chair.add(seat, back, post);
    chair.position.set(DESK.chair.x, 0, DESK.chair.z);
    chair.rotation.y = DESK.chair.yaw;
    chair.traverse((o) => ((o as THREE.Mesh).castShadow = true));
    g.add(chair);
    // the printed summary (a slightly curled A4 sheet)
    this.paperCv.width = PAPER_PX.w;
    this.paperCv.height = PAPER_PX.h;
    this.paperTex = new THREE.CanvasTexture(this.paperCv);
    this.paperTex.colorSpace = THREE.SRGBColorSpace;
    this.paperTex.anisotropy = 16;
    const pg = new THREE.PlaneGeometry(PAPER.w, PAPER.h, 20, 28);
    const pp = pg.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pp.count; i++) {
      const x = pp.getX(i) / (PAPER.w / 2);
      const y = pp.getY(i) / (PAPER.h / 2);
      pp.setZ(i, 0.025 * x * x + 0.02 * Math.max(0, -y) * Math.max(0, -y));
    }
    pg.computeVertexNormals();
    this.paper = new THREE.Mesh(pg, new THREE.MeshStandardMaterial({ map: this.paperTex, roughness: 0.85, envMap: env, envMapIntensity: 0.12 }));
    this.paper.rotation.set(-Math.PI / 2, 0, DESK.paper.yaw);
    this.paper.position.set(DESK.paper.x, 0.012, DESK.paper.z);
    this.paper.receiveShadow = true;
    g.add(this.paper);
    // daylight: the window key (cool, soft shadows), a sky fill
    this.key = new THREE.DirectionalLight(lin('#EEF2FA'), DAY.key);
    this.key.position.set(-12, 14, -4);
    this.key.target.position.set(1, 0, 0.5);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    const sc = this.key.shadow.camera;
    sc.left = -12;
    sc.right = 12;
    sc.top = 10;
    sc.bottom = -10;
    this.key.shadow.radius = 6;
    this.key.shadow.bias = -0.0005;
    g.add(this.key, this.key.target);
    this.fill = new THREE.HemisphereLight(lin('#F2F4F8'), lin('#B8B0A6'), DAY.fill);
    g.add(this.fill);
    // sun through the blinds: a spot with a slatted cookie throws soft stripes across the desk and the report
    const cookie = document.createElement('canvas');
    cookie.width = 256;
    cookie.height = 256;
    {
      const c = cookie.getContext('2d')!;
      c.fillStyle = '#000';
      c.fillRect(0, 0, 256, 256);
      const g2 = c.createRadialGradient(128, 128, 20, 128, 128, 128);
      g2.addColorStop(0, 'rgba(255,255,255,1)');
      g2.addColorStop(1, 'rgba(255,255,255,0)');
      for (let y = 0; y < 256; y += 22) {
        c.fillStyle = g2;
        c.fillRect(0, y + 6, 256, 12);
      }
    }
    const ct = new THREE.CanvasTexture(cookie);
    ct.colorSpace = THREE.SRGBColorSpace;
    this.sun = new THREE.SpotLight(lin('#FFF4E2'), DAY.sun, 60, 0.42, 0.5, 2);
    this.sun.position.set(-13, 12, -3);
    this.sun.target.position.set(2.2, 0, 1.4);
    this.sun.map = ct;
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.radius = 3;
    g.add(this.sun, this.sun.target);
    this.drawPaper({ year: 0, lab: 0, labNote: 0, what: 0 });
  }

  /** redraw the paper's highlights (from prepare; skips if unchanged) */
  drawPaper(ink: ReportInk) {
    const key = [ink.year, ink.lab, ink.labNote, ink.what].map((v) => v.toFixed(3)).join('|');
    if (key === this.paperKey) return;
    this.paperKey = key;
    this.rects = drawReport(this.paperCv.getContext('2d')!, ink);
    this.paperTex.needsUpdate = true;
  }

  /** redraw the monitor (pass a drawing function from aside-print.ts) */
  drawScreen(f: (c: CanvasRenderingContext2D) => void) {
    f(this.screenCv.getContext('2d')!);
    this.screenTex.needsUpdate = true;
  }

  /** world point on the paper, u/v 0..1 from its top-left (canvas orientation) */
  paperPoint(u: number, v: number, out = new THREE.Vector3()) {
    this.group.updateWorldMatrix(true, true);
    return this.paper.localToWorld(out.set((u - 0.5) * PAPER.w, (0.5 - v) * PAPER.h, 0.03));
  }
  /** world point on the monitor screen, u/v 0..1 from its top-left */
  screenPoint(u: number, v: number, out = new THREE.Vector3()) {
    this.group.updateWorldMatrix(true, true);
    return this.screen.localToWorld(out.set((u - 0.5) * this.mon.w, (0.5 - v) * this.mon.h, 0.01));
  }
}
