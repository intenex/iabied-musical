import * as THREE from 'three';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { rrect, UI } from '../../../heroes/mn-ui.ts';
import { clamp01, smooth } from '../../../kit/anim.ts';

/**
 * EVERYTHING YOU'VE WRITTEN (builder B; pre1 shot P2): your old messages,
 * notes, posts, searches and drafts as the phone's own cards, springing up out
 * of the glass one after another and arcing over in a fan, like a deck sprung
 * from one hand to the other. Phone world units (1 = 10 cm). Each card is a
 * glowing UI card (it is a piece of a screen), with a soft drop shadow.
 *
 *   const deck = new Deck(PRE1.deck);  group.add(deck.group)
 *   deck.update(t, frame, t0, step)    frame = the screen's { origin, n, up, right } (world), cards launch at
 *                                      t0 + i·step and fly FLIGHT s
 */

/** card size (units): about phone-screen width */
const CARD_W = 0.6;
const CARD_H = 0.21;
/** a card's flight time, s */
export const FLIGHT = 1.25;
/** the fan's shape (see Deck.update): the default path. `lean` = how far a card tips toward or away from you (radians,
 *  ± half of it; default 0.5); `stagger` = how much nearer you each later card flies (units per card; default 0): in a
 *  narrow fan the cards pass close, and two cards leaning opposite ways cut through each other (9:16 48.1-48.6, sweep 7:
 *  the NOTES card sliced by the MESSAGES card); a smaller lean and a stagger keep each card on its own layer, the later
 *  one on top, as a sprung deck lands */
export interface DeckShape { spread: number; rise: number; grow: number; lean?: number; stagger?: number; fan?: number; upright?: boolean }
export const DECK_SHAPE: DeckShape = { spread: 1, rise: 1, grow: 0.2 };

const WORLD_UP = new THREE.Vector3(0, 1, 0);

export class Deck {
  readonly group = new THREE.Group();
  private cards: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }[] = [];

  constructor(items: { app: string; text: string; kind?: string }[]) {
    const PX = 5;
    const Wpt = 300;
    const Hpt = Math.round((Wpt * CARD_H) / CARD_W);
    const geo = new THREE.PlaneGeometry(CARD_W, CARD_H);
    items.forEach((it, i) => {
      const cv = document.createElement('canvas');
      cv.width = Wpt * PX;
      cv.height = Hpt * PX;
      const c = cv.getContext('2d')!;
      c.scale(PX, PX);
      const you = it.kind === 'you';
      rrect(c, 1, 1, Wpt - 2, Hpt - 2, 16);
      const g = c.createLinearGradient(0, 0, 0, Hpt);
      g.addColorStop(0, you ? '#3E3A48' : '#2C2838');
      g.addColorStop(1, you ? '#302D38' : '#211E2B');
      c.fillStyle = g;
      c.fill();
      c.strokeStyle = 'rgba(199,166,255,0.35)';
      c.lineWidth = 1;
      c.stroke();
      const k = fitText(c, it.app, { x: 16, y: 10, w: Wpt - 32, h: 14 }, { id: 'mini/pre1/deck-app', family: UI.font, weight: 650, maxSize: 11, minSize: 7, upper: true, tracking: 0.08, align: 'left', padding: 0 });
      c.fillStyle = 'rgba(245,245,247,0.5)';
      drawFitted(c, k);
      const r = fitText(c, it.text, { x: 16, y: 28, w: Wpt - 32, h: Hpt - 38 }, { id: 'mini/pre1/deck-text', family: UI.font, weight: 520, maxSize: 19, minSize: 10, align: 'left', valign: 'middle', lineHeight: 1.18, padding: 0, maxLines: 2 });
      c.fillStyle = '#F5F5F7';
      drawFitted(c, r);
      const tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;
      const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, depthWrite: true });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      mesh.visible = false;
      this.group.add(mesh);
      this.cards.push({ mesh, mat });
      void i;
    });
  }

  get count() {
    return this.cards.length;
  }

  /** `shape`: how far the fan spreads sideways (`spread`, × the default path), how high it climbs (`rise`) and how
   *  much each card grows as it flies (`grow`, scale 1 → 1 + grow) */
  update(t: number, f: { origin: THREE.Vector3; n: THREE.Vector3; up: THREE.Vector3; right: THREE.Vector3 }, t0: number, step: number, cam: THREE.Vector3, glow = 1.25, shape: DeckShape = DECK_SHAPE) {
    const h = (i: number, k: number) => {
      const x = Math.sin((i + 1) * 12.9898 + k * 78.233) * 43758.5453;
      return x - Math.floor(x);
    };
    const flat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(f.right, f.up, f.n));
    this.cards.forEach((cd, i) => {
      const u = (t - (t0 + i * step)) / FLIGHT;
      cd.mesh.visible = u > 0 && u < 1;
      if (!cd.mesh.visible) return;
      const e = clamp01(u);
      // springs off the glass fast, then floats up and away (each card readable as it passes)
      const ee = 1 - Math.pow(1 - e, 2.6);
      const lift = 0.03 + 1.5 * ee + 0.5 * e;
      // `fan`: each card takes its own height in the stream, so they spread into a fan with air between them (they flew in one line over each other's words)
      const fan = shape.fan ?? 0;
      const arc = (0.9 * ee + 0.6 * e) * (shape.rise + fan * (h(i, 4) - 0.5));
      const side = (-(0.5 + 1.4 * h(i, 1)) * ee - 0.6 * e) * shape.spread + (i % 2 ? 0.2 : -0.2) * ee;
      const p = f.origin.clone().addScaledVector(f.n, lift).addScaledVector(f.up, arc).addScaledVector(f.right, side);
      // flat on the glass at first, then it turns to face you, tilted like a card in a fan
      const toCam = cam.clone().sub(p).normalize();
      p.addScaledVector(toCam, (shape.stagger ?? 0) * i * ee);
      cd.mesh.position.copy(p);
      // `upright`: square to the frame (the camera keeps world up), not to the phone's lean: the words read level
      const upRef = shape.upright ? WORLD_UP : f.up;
      const r = new THREE.Vector3().crossVectors(upRef, toCam).normalize();
      const upv = new THREE.Vector3().crossVectors(toCam, r).normalize();
      const face = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(r, upv, toCam));
      face.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), shape.upright ? (h(i, 3) - 0.5) * 0.22 : (h(i, 3) - 0.5) * 0.5 + 0.12));
      face.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), (h(i, 2) - 0.5) * (shape.lean ?? 0.5)));
      cd.mesh.quaternion.copy(flat).slerp(face, smooth(Math.min(1, ee * 1.6)));
      cd.mesh.scale.setScalar(1 + shape.grow * ee);
      cd.mat.color.setScalar(glow);
      cd.mat.opacity = clamp01(u * 10) * (1 - clamp01((u - 0.82) / 0.18));
    });
  }

}
