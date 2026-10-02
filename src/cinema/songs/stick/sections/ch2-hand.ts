import * as THREE from 'three';
import { hash } from '../../../kit/anim.ts';
import { PS } from '../palette.ts';

/**
 * THE PLAYER'S HAND (builder D, ch2.ts shot C): a codex hand painted on bark
 * paper, the player reaching for a move, drawn in code in the film's codex idiom
 * (thick even black contour, flat mineral colour, a turquoise-and-jade cuff,
 * amate fibre, slight ink bleed). A cut-out with real thickness: two painted
 * faces and a paper edge, so it catches the board's pool of light.
 *
 *   const hand = new CodexHand(env);  group.add(hand.group);
 *   hand.group.position / rotation    the fingertip is at the group's origin;
 *                                     the forearm runs up +y and out along +x
 *   hand.set({ curl, unInk })         curl 0..1 (the index finger lifts off the piece);
 *                                     unInk 0..1 (the colour drains to blank paper)
 * Sizes: the hand is HAND_LEN long (fingertip to the cuff), in board squares.
 */

export const HAND_LEN = 2.6;

const SKIN = '#B5683E';
const SKIN_DEEP = '#8E4A2A';

function drawHand(c: CanvasRenderingContext2D, W: number, H: number, blank: boolean) {
  c.clearRect(0, 0, W, H);
  const ink = blank ? 'rgba(23,17,11,0.0)' : PS.ink;
  const skin = blank ? '#EFE6D3' : SKIN;
  c.lineJoin = 'round';
  c.lineCap = 'round';
  // the shape, in canvas units: fingertip at bottom-left (60, H-40), forearm up and right
  const path = new Path2D();
  // index finger (extended, pointing down-left)
  path.moveTo(70, H - 30);
  path.bezierCurveTo(40, H - 60, 70, H - 120, 120, H - 230);
  path.lineTo(190, H - 420);
  // back of the hand up to the wrist
  path.bezierCurveTo(215, H - 500, 260, H - 560, 330, H - 600);
  path.lineTo(420, H - 760);
  path.lineTo(500, H - 1010);
  path.lineTo(700, H - 1010);
  path.lineTo(640, H - 740);
  // under the wrist, the curled fingers (three knuckles)
  path.bezierCurveTo(660, H - 650, 640, H - 560, 590, H - 520);
  path.bezierCurveTo(610, H - 470, 580, H - 420, 530, H - 410);
  path.bezierCurveTo(545, H - 360, 505, H - 320, 455, H - 320);
  path.bezierCurveTo(460, H - 270, 420, H - 240, 370, H - 250);
  // the thumb, tucked along the index
  path.bezierCurveTo(330, H - 260, 290, H - 300, 255, H - 330);
  path.lineTo(200, H - 210);
  path.bezierCurveTo(170, H - 140, 150, H - 70, 110, H - 30);
  path.closePath();
  // ink bleed: a soft dark halo under the contour
  c.save();
  c.fillStyle = skin;
  c.shadowColor = blank ? 'rgba(0,0,0,0)' : 'rgba(23,17,11,0.5)';
  c.shadowBlur = 6;
  c.fill(path);
  c.restore();
  if (!blank) {
    // shading in flat bands (the codex has no gradients; a second flat tone)
    c.save();
    c.clip(path);
    c.fillStyle = SKIN_DEEP;
    c.beginPath();
    c.moveTo(640, H - 740);
    c.lineTo(700, H - 1010);
    c.lineTo(620, H - 1010);
    c.lineTo(570, H - 740);
    c.closePath();
    c.fill();
    // knuckle creases and the nail
    c.strokeStyle = ink;
    c.lineWidth = 6;
    for (const [x, y, r] of [
      [520, H - 470, 40],
      [470, H - 370, 38],
      [400, H - 290, 34],
    ]) {
      c.beginPath();
      c.arc(x, y, r, Math.PI * 0.9, Math.PI * 1.5);
      c.stroke();
    }
    c.beginPath();
    c.ellipse(92, H - 70, 18, 30, -0.5, 0, Math.PI * 2);
    c.fillStyle = '#E9C9A0';
    c.fill();
    c.stroke();
    c.restore();
    // the cuff: a turquoise band with jade beads
    c.save();
    c.clip(path);
    c.fillStyle = PS.turquoise;
    c.beginPath();
    c.moveTo(420, H - 760);
    c.lineTo(640, H - 740);
    c.lineTo(620, H - 830);
    c.lineTo(395, H - 850);
    c.closePath();
    c.fill();
    c.strokeStyle = ink;
    c.lineWidth = 7;
    c.stroke();
    for (let i = 0; i < 6; i++) {
      const x = 420 + i * 40 + 10;
      const y = H - 790 - i * 2;
      c.beginPath();
      c.arc(x, y, 15, 0, Math.PI * 2);
      c.fillStyle = i % 2 ? PS.jade : '#6FB27E';
      c.fill();
      c.lineWidth = 5;
      c.stroke();
    }
    c.restore();
  }
  // the contour: thick and even
  c.strokeStyle = ink;
  c.lineWidth = 13;
  c.stroke(path);
  // amate fibre over everything painted
  c.save();
  c.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 1400; i++) {
    c.strokeStyle = hash(i) > 0.5 ? 'rgba(80,50,20,0.10)' : 'rgba(255,240,210,0.10)';
    c.lineWidth = 1 + 2 * hash(i * 1.3);
    const x = hash(i * 2.1) * W;
    const y = hash(i * 3.7) * H;
    const a = -1.1 + 0.4 * hash(i * 4.9);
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
  private face: THREE.MeshStandardMaterial;
  private blankFace: THREE.MeshStandardMaterial;
  private blank: THREE.Mesh;
  constructor(env: THREE.Texture) {
    const W = 768;
    const H = 1040;
    const mk = (blank: boolean) => {
      const cv = document.createElement('canvas');
      cv.width = W;
      cv.height = H;
      drawHand(cv.getContext('2d')!, W, H, blank);
      const tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;
      return tex;
    };
    const scale = HAND_LEN / 1000;
    const w = W * scale;
    const h = H * scale;
    this.face = new THREE.MeshStandardMaterial({ map: mk(false), transparent: true, alphaTest: 0.4, roughness: 0.92, envMap: env, envMapIntensity: 0.04, side: THREE.DoubleSide });
    this.blankFace = new THREE.MeshStandardMaterial({ map: mk(true), transparent: true, alphaTest: 0.4, roughness: 0.95, envMap: env, envMapIntensity: 0.04, side: THREE.DoubleSide, opacity: 0 });
    const geo = new THREE.PlaneGeometry(w, h);
    // the fingertip (canvas 70, H-30) at the origin
    geo.translate(w / 2 - 70 * scale, h / 2 - 30 * scale, 0);
    const front = new THREE.Mesh(geo, this.face);
    front.castShadow = true;
    this.group.add(front);
    this.blank = new THREE.Mesh(geo, this.blankFace);
    this.blank.position.z = 0.002;
    this.group.add(this.blank);
  }
  set(o: { unInk?: number }) {
    const u = o.unInk ?? 0;
    this.face.opacity = 1;
    this.face.color.setScalar(1 - 0.0 * u);
    this.blankFace.opacity = u;
    this.blank.visible = u > 0.01;
  }
}
