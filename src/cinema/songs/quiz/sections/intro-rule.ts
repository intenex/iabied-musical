import * as THREE from 'three';
import { fitText, drawFitted, type FitResult } from '../../../kit/fit.ts';
import { CF, loadCanvasFonts } from '../../../heroes/ic-studio.ts';
import { QZ } from '../palette.ts';
import { SHARED } from '../copy.ts';
import type { Frame } from '../../../kit/motion.ts';


/**
 * INTRO · THE HOUSE-RULE CARD (builder A): a letterpress-printed show card the
 * hostess holds up to camera (16.3–18.6 s): TONIGHT'S RULE / ONLY TRICKS
 * HUMANS ALREADY UNDERSTAND / NO MAGIC STICKS (SHARED.rule; the book's own
 * restriction for the round, and a nod to No. 08's stick). Printed like a
 * real 1960s card: cream board with fibres, black ink with squash (a darker
 * rim where the type bit into the stock), the tangerine second colour slightly
 * misregistered, a double rule border, a tiny crossed-out stick. Held in her
 * LEFT glove's grip frame (heroes/qz-puppets.ts grip('L')), so the glove never
 * passes through it. Text laid out with kit/fit.
 */

export const RULE_CARD = { w: 0.44, h: 0.3, t: 0.004 };
/** the card's second inks: a deep tangerine under the reversed title, a stamp red for NO MAGIC STICKS (sweep 8: the plain tangerine on cream was the card's
 *  punchline at 1.3:1, and the title in cream on it 1.7:1) */
const RULE_INK = { band: '#BF4216', stamp: '#A81E28' };

/** ink with squash: a slightly spread darker pass under the crisp pass */
function inkFitted(c: CanvasRenderingContext2D, r: FitResult, ink: string, squash = 1.6) {
  c.save();
  c.fillStyle = ink;
  c.globalAlpha = 0.35;
  c.lineWidth = squash * 2;
  c.strokeStyle = ink;
  c.lineJoin = 'round';
  drawFitted(c, r, true);
  c.restore();
  c.fillStyle = ink;
  drawFitted(c, r);
}

function ruleTexture() {
  const W = 1320;
  const H = 900;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d')!;
  // cream board, fibres and a little foxing
  c.fillStyle = '#EFE3C8';
  c.fillRect(0, 0, W, H);
  let s = 7;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 2600; i++) {
    c.strokeStyle = `rgba(120,96,60,${0.04 + rnd() * 0.06})`;
    c.lineWidth = 0.6 + rnd();
    const x = rnd() * W;
    const y = rnd() * H;
    const a = rnd() * Math.PI;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + Math.cos(a) * (4 + rnd() * 14), y + Math.sin(a) * (4 + rnd() * 14));
    c.stroke();
  }
  // second colour (tangerine): a band behind the title and the border, registered 3 px off
  const mis = { x: 3, y: -2 };
  c.fillStyle = RULE_INK.band;
  c.globalAlpha = 0.95;
  c.fillRect(70 + mis.x, 70 + mis.y, W - 140, 170);
  c.globalAlpha = 1;
  c.strokeStyle = RULE_INK.band;
  c.lineWidth = 6;
  c.strokeRect(34 + mis.x, 34 + mis.y, W - 68, H - 68);
  // black: the double rule
  c.strokeStyle = '#1A1612';
  c.lineWidth = 4;
  c.strokeRect(50, 50, W - 100, H - 100);
  c.lineWidth = 1.5;
  c.strokeRect(60, 60, W - 120, H - 120);
  // the title reversed out of the tangerine band (cream), the body big in black, the sub in tangerine
  const title = fitText(c, SHARED.rule.title, { x: 100, y: 84, w: W - 200, h: 142 }, { id: 'quiz/intro/rule-title', family: CF.display, weight: 900, maxSize: 120, minSize: 40, upper: true, align: 'center', valign: 'middle', maxLines: 1, tracking: 0.12 });
  inkFitted(c, title, '#F6EDD8', 1);
  const body = fitText(c, SHARED.rule.body, { x: 110, y: 270, w: W - 220, h: 400 }, { id: 'quiz/intro/rule-body', family: CF.display, weight: 900, maxSize: 190, minSize: 50, upper: true, align: 'center', valign: 'middle', maxLines: 3, lineHeight: 0.98 });
  inkFitted(c, body, '#16120E', 2.2);
  // NO MAGIC WANDS (was NO MAGIC STICKS, a nod to No. 08 that meant nothing on its own; sweep 10 r8), a little wand struck through
  const sub = fitText(c, SHARED.rule.sub, { x: 250, y: 712, w: W - 500, h: 110 }, { id: 'quiz/intro/rule-sub', family: CF.display, weight: 900, maxSize: 90, minSize: 30, upper: true, align: 'center', valign: 'middle', maxLines: 1, tracking: 0.1 });
  c.save();
  c.translate(mis.x, mis.y);
  inkFitted(c, sub, RULE_INK.stamp, 1.2);
  c.restore();
  const icon = (x: number) => {
    c.save();
    c.translate(x, 767);
    c.strokeStyle = '#16120E';
    c.lineWidth = 9;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(-34, 30);
    c.lineTo(34, -30);
    c.stroke();
    c.strokeStyle = RULE_INK.stamp;
    c.lineWidth = 6;
    c.beginPath();
    c.arc(mis.x, mis.y, 50, 0, Math.PI * 2);
    c.moveTo(-36 + mis.x, -36 + mis.y);
    c.lineTo(36 + mis.x, 36 + mis.y);
    c.stroke();
    c.restore();
  };
  icon(170);
  icon(W - 170);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

export class RuleCard {
  readonly group = new THREE.Group();
  private hold = new THREE.Group();
  static async create(env: THREE.Texture) {
    await loadCanvasFonts();
    return new RuleCard(env);
  }
  private constructor(env: THREE.Texture) {
    const C = RULE_CARD;
    const stock = new THREE.MeshPhysicalMaterial({ color: lin('#E8DCC0'), roughness: 0.8, envMap: env, envMapIntensity: 0.12, sheen: 0.3, sheenColor: new THREE.Color(1, 1, 1) });
    const face = new THREE.MeshPhysicalMaterial({ map: ruleTexture(), roughness: 0.72, envMap: env, envMapIntensity: 0.1, sheen: 0.25, sheenColor: new THREE.Color(1, 1, 1) });
    // the card faces +z in its own frame; its pinched edge (lower inner corner) sits at the glove's grip point
    const board = new THREE.Mesh(new THREE.BoxGeometry(C.w, C.h, C.t), stock);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(C.w, C.h), face);
    f.position.z = C.t / 2 + 0.0005;
    board.add(f);
    board.position.set(C.w * 0.36, C.h * 0.34, 0);
    this.hold.add(board);
    this.group.add(this.hold);
  }
  /**
   * place the card: its held corner at the glove's grip (world), turned to face `look` (the camera, so the
   * rule always reads), leaning outward on `side` (+1 = to the card's right)
   */
  update(grip: Frame, visible: boolean, look: THREE.Vector3, side = 1, tilt = 0.08) {
    this.group.visible = visible;
    this.hold.position.copy(grip.pos);
    const m = new THREE.Matrix4().lookAt(look, grip.pos, new THREE.Vector3(0, 1, 0));
    this.hold.quaternion.setFromRotationMatrix(m);
    this.hold.rotateZ(-side * tilt);
    this.hold.scale.set(side, 1, 1);
    (this.hold.children[0] as THREE.Mesh).children[0].scale.x = side;
  }
  /** the card's centre (world) */
  centre(out = new THREE.Vector3()) {
    return this.hold.children[0].getWorldPosition(out);
  }
}

function lin(hex: string) {
  return new THREE.Color(hex);
}
