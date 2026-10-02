import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { canvas, texture, laidPaper, inkText, font } from '../../../heroes/hc-art.ts';
import { officeMat } from '../../../heroes/hc-office.ts';
import { HC } from '../palette.ts';
import { CHORUS } from '../copy.ts';

/**
 * OUR MAGNIFYING GLASS (chorus C, builder C): "you're the one who's hunting".
 * A brass-rimmed reading glass with an ebony handle, held by a black-paper
 * silhouette hand (the film's way of drawing a person: us). Its lens shows the
 * letter beneath it magnified: a cope title in big letterpress (the lens disc
 * carries the magnified view; `view` picks which one).
 *
 * Units: metres. The group's origin is the lens centre; the lens faces local +y
 * (lay it over the desk); the handle runs along local +z toward the viewer.
 */

export const GLASS = { r: 0.034, handle: 0.085 };

/** the views the lens can show: a few hopes, magnified, and the hunter's thought */
const VIEWS = [CHORUS.copes[3], CHORUS.copes[10], CHORUS.copes[18], CHORUS.copes[6], CHORUS.lensFind];

function viewTex(txt: string, k: number) {
  const S = 1024;
  const [cv, c] = canvas(S, S);
  laidPaper(c, S, S, { seed: 70 + k, laid: true });
  const words = txt.split(' ');
  // break into up to three lines for the magnified view
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length > 11 && cur) {
      lines.push(cur);
      cur = w;
    } else cur = (cur + ' ' + w).trim();
  }
  if (cur) lines.push(cur);
  const italic = k === VIEWS.length - 1;
  const px = italic ? 116 : 168;
  lines.forEach((l, i) => {
    inkText(c, italic ? l : l.toUpperCase(), S / 2, S / 2 + (i - (lines.length - 1) / 2) * px * 1.02 + px * 0.35, {
      font: italic ? font('serifItalic', 600, px) : font('display', 900, px),
      color: HC.ink,
      align: 'center',
      maxW: S - 140,
      seed: k,
      uneven: 0.15,
    });
  });
  return texture(cv, true);
}

function handTex() {
  const W = 512;
  const H = 512;
  const [cv, c] = canvas(W, H);
  c.fillStyle = '#0d0a08';
  // a cuff, the back of a hand and four fingers curled round the handle (handle runs left-right at y≈250)
  c.beginPath();
  c.moveTo(0, 170);
  c.lineTo(150, 165);
  c.bezierCurveTo(220, 150, 300, 160, 340, 205);
  c.bezierCurveTo(370, 220, 380, 250, 360, 268);
  // fingers over the handle
  for (let k = 0; k < 4; k++) {
    const x = 330 - k * 42;
    c.bezierCurveTo(x + 18, 290, x + 10, 318, x - 12, 314);
    c.bezierCurveTo(x - 30, 310, x - 26, 282, x - 22, 270);
  }
  c.bezierCurveTo(170, 300, 150, 320, 150, 330);
  c.lineTo(0, 335);
  c.closePath();
  c.fill();
  // the thumb along the top of the handle
  c.beginPath();
  c.moveTo(300, 205);
  c.bezierCurveTo(360, 190, 420, 205, 430, 228);
  c.bezierCurveTo(432, 240, 410, 246, 380, 240);
  c.bezierCurveTo(350, 236, 320, 232, 296, 226);
  c.closePath();
  c.fill();
  // cuff edge: a fine paper-cut line
  c.fillStyle = '#EFE6D2';
  c.fillRect(60, 168, 4, 166);
  return texture(cv, true);
}

export class Magnifier {
  readonly group = new THREE.Group();
  private lensMat: THREE.MeshStandardMaterial;
  private views: THREE.Texture[];
  private hand: THREE.Mesh;

  constructor(cin: Cinema) {
    this.views = VIEWS.map((v, k) => viewTex(v, k));
    const brass = officeMat(cin, { color: HC.brass, metalness: 1, roughness: 0.25, env: 0.8 });
    const ebony = officeMat(cin, { color: 0x0e0806, roughness: 0.3, env: 0.4 });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(GLASS.r, 0.0035, 12, 64), brass);
    ring.rotation.x = Math.PI / 2;
    ring.castShadow = true;
    this.group.add(ring);
    // the magnified view on the lens, then the glass's sheen over it
    this.lensMat = officeMat(cin, { map: this.views[0], color: 0xd0c8b8, roughness: 0.8, env: 0.02, emissive: new THREE.Color(1, 0.95, 0.85), emissiveMap: this.views[0], emissiveIntensity: 0.02 });
    const lens = new THREE.Mesh(new THREE.CircleGeometry(GLASS.r, 64), this.lensMat);
    lens.rotation.x = -Math.PI / 2;
    lens.position.y = 0.0005;
    this.group.add(lens);
    const sheen = new THREE.Mesh(
      new THREE.SphereGeometry(GLASS.r * 3.2, 48, 16, 0, Math.PI * 2, 0, 0.32),
      officeMat(cin, { color: 0xffffff, metalness: 0, roughness: 0.04, transparent: true, opacity: 0.035, env: 0.6, depthWrite: false }),
    );
    sheen.position.y = 0.0015 - GLASS.r * 3.2 * Math.cos(0.32);
    this.group.add(sheen);
    // the handle and its ferrule
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0055, GLASS.handle, 16), ebony);
    handle.rotation.x = Math.PI / 2;
    handle.position.set(0, 0, GLASS.r + 0.006 + GLASS.handle / 2);
    handle.castShadow = true;
    const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(0.0052, 0.0052, 0.012, 16), brass);
    ferrule.rotation.x = Math.PI / 2;
    ferrule.position.set(0, 0, GLASS.r + 0.008);
    this.group.add(handle, ferrule);
    // our hand: black paper, round the handle
    const hm = new THREE.MeshStandardMaterial({ map: handTex(), alphaTest: 0.5, transparent: false, roughness: 0.9, side: THREE.DoubleSide });
    this.hand = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.12), hm);
    this.hand.rotation.set(-Math.PI / 2, 0, -Math.PI / 2);
    this.hand.position.set(0, 0.006, GLASS.r + 0.07);
    this.hand.castShadow = true;
    // (the paper hand reads as a dark slab from the shot's angle: kept off until it's redrawn)
    this.hand.visible = false;
    this.group.add(this.hand);
  }

  set(p: { pos: THREE.Vector3Like; yaw?: number; tilt?: number; show?: number; view?: number }) {
    const show = p.show ?? 1;
    this.group.visible = show > 0.001;
    if (!this.group.visible) return;
    this.group.position.set(p.pos.x, p.pos.y, p.pos.z);
    this.group.rotation.set(p.tilt ?? 0, p.yaw ?? 0, 0, 'YXZ');
    const v = this.views[Math.max(0, Math.min(this.views.length - 1, Math.floor(p.view ?? 0)))];
    if (this.lensMat.map !== v) {
      this.lensMat.map = v;
      this.lensMat.emissiveMap = v;
    }
  }
  /** world centre of the lens */
  lensWorld(out = new THREE.Vector3()) {
    this.group.updateWorldMatrix(true, false);
    return this.group.getWorldPosition(out);
  }
}
