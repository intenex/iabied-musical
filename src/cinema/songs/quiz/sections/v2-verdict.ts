import * as THREE from 'three';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { springStep } from '../../../kit/motion.ts';
import { clamp01 } from '../../../kit/anim.ts';
import { CF } from '../../../heroes/ic-studio.ts';
import { V2 } from '../copy.ts';
import { QZ } from '../palette.ts';

/**
 * THE VERDICT ON QUESTION TWO (shot E, sweep 8, the user's note: the show gave a gold ✓ to the hostess right after the
 * skeptic's wrong answer, so it read as if he had got it right). The logic of the whole quiz: he says it can't be done;
 * it can. So on "Ding ding!" the sealed box answers him: the same answer lamp as the one on his podium, a light box on a
 * chrome stalk, springs up inside the jar and lights YES; and the box's dead power light comes on green. "Not a peep!",
 * and the box peeps. His lamp still says NO, and takes the red ✕.
 *
 *   const y = await YesLamp.create(env); S.plinthTop.add(y.group); pc.caseRoot.add(y.pilot)
 *   y.update(t, tOn, tOff)       // up from the first "ding" to the cut to the X-ray
 *
 * The word is copy.ts V2.yesLamp, fitted to the lamp's face.
 */
export const YES_LAMP = {
  /** where it stands on the turntable (m, turntable-local: in front of the case's left end, inside the jar, r < 0.44) */
  at: new THREE.Vector3(-0.23, 0, 0.2),
  /** turned toward the shot's camera, house left (rad) */
  yaw: -0.5,
  /** the box (m): the podium's NO lamp is 0.2 x 0.11 x 0.07, this one reads from further off */
  w: 0.26,
  h: 0.14,
  d: 0.07,
  /** the stalk's length (m): the box's foot this far above the velvet once it's up */
  stalk: 0.1,
  /** the spring up out of the turntable: its stiffness (Hz) and damping */
  hz: 7,
  damp: 0.42,
  /** the lit face's level */
  glow: 2.6,
  /** the power light on the sealed panel (m, case-local: top right of the panel, clear of the vent and the band), its radius, its HDR level */
  pilot: { at: new THREE.Vector3(0.17, 0.395, 0.112), r: 0.011, level: 7 },
};

function labelCanvas(word: string) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#2a1a04';
  g.fillRect(0, 0, 512, 256);
  g.fillStyle = QZ.goldHot;
  drawFitted(g, fitText(g, word, { x: 30, y: 20, w: 452, h: 216 }, { id: 'quiz/v2/yes-lamp', family: CF.display, weight: 900, maxSize: 220, upper: true, tracking: 0.06 }));
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export class YesLamp {
  readonly group = new THREE.Group();
  readonly pilot = new THREE.Group();
  private face: THREE.MeshPhysicalMaterial;
  private led: THREE.MeshBasicMaterial;
  constructor(env: THREE.Texture) {
    const L = YES_LAMP;
    const chrome = new THREE.MeshStandardMaterial({ color: 0xd8d8d8, metalness: 1, roughness: 0.42, envMap: env, envMapIntensity: 1.0 });
    const tex = labelCanvas(V2.yesLamp);
    this.face = new THREE.MeshPhysicalMaterial({ color: 0x3a2606, map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0, roughness: 0.2, clearcoat: 1, envMap: env, envMapIntensity: 0.3 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(L.w, L.h, L.d), chrome);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(L.w * 0.9, L.h * 0.82), this.face);
    face.position.z = L.d / 2 + 0.001;
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.01, L.stalk + 0.02, 12), chrome);
    stalk.position.y = -(L.h + L.stalk + 0.02) / 2;
    const head = new THREE.Group();
    head.add(body, face, stalk);
    head.position.y = L.stalk + L.h / 2;
    head.rotation.x = -0.12;
    this.group.add(head);
    this.group.position.copy(L.at);
    this.group.rotation.y = L.yaw;
    this.group.visible = false;
    // the power light: a chrome bezel and a lens on the sealed panel
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(L.pilot.r * 1.3, L.pilot.r * 0.35, 8, 24), chrome);
    this.led = new THREE.MeshBasicMaterial({ color: 0x000000, toneMapped: false });
    const lens = new THREE.Mesh(new THREE.SphereGeometry(L.pilot.r, 16, 12), this.led);
    lens.scale.z = 0.6;
    this.pilot.add(bezel, lens);
    this.pilot.position.copy(L.pilot.at);
    this.pilot.visible = false;
  }

  /** tOn: the first "ding"; tOff: gone from here on (the verdict's shot is over: in the radio close it was a big bright word behind the phone) */
  update(t: number, tOn: number, tOff: number) {
    const L = YES_LAMP;
    const a = t - tOn;
    this.group.visible = this.pilot.visible = a >= 0 && t < tOff;
    if (a < 0 || t >= tOff) return;
    // up out of the turntable from below its surface, a little overshoot
    this.group.position.y = L.at.y + (springStep(t, tOn, L.hz, L.damp) - 1) * (L.stalk + L.h + 0.02);
    this.face.emissiveIntensity = L.glow * clamp01(a / 0.03);
    this.led.color.set(QZ.led).multiplyScalar(L.pilot.level * clamp01(a / 0.03));
  }
}
