import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { IC } from '../palette.ts';
import { env, label, fitText, rng } from './bridge-kit.ts';
import { seg, smooth, easeOutBack, hit, spring } from '../../../kit/anim.ts';

/**
 * THE YAY-PUPPETS (builder E, pair 1: "One twist, like the pill: swap you for
 * puppets singing 'yay, yay, yay'"). The book's "hollow puppets": cheerful
 * synthetic conversation partners that say "yay, I'm so happy" better than we
 * do. Three turned-wood marionettes in candy lacquer, each with a painted face
 * and a hinged nutcracker jaw, hung on strings from cross-bar controls that
 * vanish up into a blue glow (Mink pulls the strings; nobody's hands).
 *
 *   const M = new Marionettes({ yay })     // yay: the speech-bubble word (copy.ts)
 *   door.content.add(M.group)              // door-local metres, y = world y, z = 0 on the glass
 *   M.pose(t, { drop, yays, bob })         drop = time they drop in (on "puppets"),
 *                                          yays = word times (each: jaw clacks, arms up, bubble pops)
 *   M.bubbleWorld(i)                       world point of puppet i's bubble (for a HUD check)
 *
 * The paper person they replace ("swap you") is `M.you`: a paper doll that is
 * yanked up out of the case at `swap`.
 */

const WOOD = ['#FF9EC8', '#9FF0D2', '#FFE27A'];
const FACE = '#FFE9D6';
/** the cheer on each "yay" (radians at its peak): the upper arm swings forward and up (`lift`, about the shoulder's
 *  side-to-side axis) and barely out (`out`), the forearm straightens on up (`foreLift`; `foreOut` takes back the
 *  elbow's resting bend); the hands end
 *  above the head, inside each puppet's own column, so no arm crosses a neighbour */
const CHEER = { lift: 2.75, out: 0.05, foreLift: 0.25, foreOut: -0.2 };

/** lacquered turned wood: glossy candy paint with a faint grain */
function lacquer(color: string) {
  const grain = label(256, 256, (c, w, h) => {
    c.fillStyle = '#FFFFFF';
    c.fillRect(0, 0, w, h);
    const r = rng(7);
    for (let i = 0; i < 90; i++) {
      c.strokeStyle = `rgba(0,0,0,${0.02 + r() * 0.04})`;
      c.lineWidth = 1 + r() * 2;
      const y = r() * h;
      c.beginPath();
      c.moveTo(0, y);
      for (let x = 0; x <= w; x += 16) c.lineTo(x, y + Math.sin(x * 0.05 + i) * 3);
      c.stroke();
    }
  });
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
  return new THREE.MeshPhysicalMaterial({ color, map: grain, roughness: 0.32, clearcoat: 0.9, clearcoatRoughness: 0.12, envMap: env(), envMapIntensity: 0.18 });
}

/** the inside of a puppet's mouth, seen when the jaw drops */
const PUPPET_MOUTH = '#A83A58';

/** the painted face on the head's front (big round eyes, lashes, rosy cheeks, a painted upper lip) */
function faceTexture() {
  return label(256, 256, (c, w, h) => {
    c.fillStyle = FACE;
    c.fillRect(0, 0, w, h);
    for (const sx of [-1, 1]) {
      const g = c.createRadialGradient(w / 2 + sx * 66, h * 0.62, 2, w / 2 + sx * 66, h * 0.62, 34);
      g.addColorStop(0, 'rgba(255,90,130,0.9)');
      g.addColorStop(1, 'rgba(255,90,130,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
      // eyes: white, a big dark iris, a highlight
      c.fillStyle = '#FFFFFF';
      c.beginPath();
      c.ellipse(w / 2 + sx * 40, h * 0.45, 24, 28, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#20141C';
      c.beginPath();
      c.ellipse(w / 2 + sx * 40, h * 0.47, 15, 18, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#FFFFFF';
      c.beginPath();
      c.arc(w / 2 + sx * 35, h * 0.42, 5, 0, Math.PI * 2);
      c.fill();
      // lashes
      c.strokeStyle = '#20141C';
      c.lineWidth = 4;
      for (let k = 0; k < 3; k++) {
        const a = -Math.PI / 2 + sx * (0.5 + k * 0.35);
        c.beginPath();
        c.moveTo(w / 2 + sx * 40 + Math.cos(a) * 26, h * 0.45 + Math.sin(a) * 30);
        c.lineTo(w / 2 + sx * 40 + Math.cos(a) * 36, h * 0.45 + Math.sin(a) * 40);
        c.stroke();
      }
    }
    // the upper lip of a big smile (the jaw carries the rest)
    c.strokeStyle = '#C2254F';
    c.lineWidth = 7;
    c.beginPath();
    c.moveTo(w / 2 - 54, h * 0.74);
    c.quadraticCurveTo(w / 2, h * 0.8, w / 2 + 54, h * 0.74);
    c.stroke();
    // the jaw's slot lines (a ventriloquist doll's chin)
    c.lineWidth = 3;
    c.strokeStyle = 'rgba(60,20,30,0.55)';
    for (const sx of [-1, 1]) {
      c.beginPath();
      c.moveTo(w / 2 + sx * 56, h * 0.75);
      c.lineTo(w / 2 + sx * 50, h * 0.98);
      c.stroke();
    }
  });
}

function bubbleTexture(word: string) {
  return label(512, 300, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    c.fillStyle = '#FFFFFF';
    c.beginPath();
    c.roundRect(16, 16, w - 32, h - 90, 70);
    c.fill();
    c.beginPath();
    c.moveTo(w * 0.36, h - 76);
    c.lineTo(w * 0.3, h - 10);
    c.lineTo(w * 0.5, h - 76);
    c.fill();
    c.fillStyle = IC.pinkDeep;
    c.textAlign = 'center';
    const px = fitText(c, word, (p) => `900 ${p}px "Big Shoulders Display"`, 170, w - 90);
    c.font = `900 ${px}px "Big Shoulders Display"`;
    c.fillText(word, w / 2, h * 0.58);
  });
}

interface Puppet {
  root: THREE.Group;
  head: THREE.Group;
  jaw: THREE.Mesh;
  arms: { upper: THREE.Group; fore: THREE.Group; side: number }[];
  legs: { thigh: THREE.Group; shin: THREE.Group; side: number }[];
  bar: THREE.Group;
  strings: { mesh: THREE.Mesh; from: () => THREE.Vector3; to: () => THREE.Vector3 }[];
  bubble: THREE.Mesh;
  bubbleMat: THREE.MeshBasicMaterial;
  home: THREE.Vector3;
  scale: number;
  phase: number;
}

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _inv = new THREE.Matrix4();

export class Marionettes {
  readonly group = new THREE.Group();
  readonly puppets: Puppet[] = [];
  /** the paper person they replace (swapped out on "swap") */
  readonly you = new THREE.Group();
  private glowMat: THREE.MeshBasicMaterial;
  private stringMat: THREE.MeshBasicMaterial;

  constructor(o: { yay: string; you?: THREE.Object3D }) {
    const face = faceTexture();
    const bub = bubbleTexture(o.yay);
    this.stringMat = new THREE.MeshBasicMaterial({ color: '#E8ECF4' });
    const strG = new THREE.CylinderGeometry(0.0009, 0.0009, 1, 4, 1, true);
    strG.translate(0, 0.5, 0);
    const ball = new THREE.SphereGeometry(1, 20, 14);
    const homes = [new THREE.Vector3(-0.22, -0.06, -0.4), new THREE.Vector3(0, -0.1, -0.24), new THREE.Vector3(0.22, -0.06, -0.4)];
    const scales = [1.12, 1.3, 1.12];
    for (let k = 0; k < 3; k++) {
      const wood = lacquer(WOOD[k]);
      const skin = new THREE.MeshPhysicalMaterial({ color: FACE, roughness: 0.38, clearcoat: 0.7, clearcoatRoughness: 0.15, envMap: env(), envMapIntensity: 0.15 });
      const dark = new THREE.MeshStandardMaterial({ color: '#3A1420', roughness: 0.6, envMap: env(), envMapIntensity: 0.05 });
      const joint = new THREE.MeshPhysicalMaterial({ color: '#E9C9A0', roughness: 0.4, clearcoat: 0.6, envMap: env(), envMapIntensity: 0.12 });
      const root = new THREE.Group();
      const sc = scales[k];
      root.scale.setScalar(sc);
      // torso: a turned barrel, pelvis, neck peg
      const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.07, 6, 20), wood);
      torso.position.y = 0.0;
      const pelvis = new THREE.Mesh(new RoundedBoxGeometry(0.085, 0.05, 0.06, 3, 0.02), wood);
      pelvis.position.y = -0.085;
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.009, 8, 24), joint);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 0.085;
      root.add(torso, pelvis, collar);
      // head (the face map on the front), jaw hinged at the back
      const head = new THREE.Group();
      head.position.y = 0.155;
      const skull = new THREE.Mesh(new THREE.SphereGeometry(0.055, 32, 24), skin);
      skull.scale.set(1, 1.06, 0.95);
      const faceM = new THREE.MeshPhysicalMaterial({ map: face, roughness: 0.38, clearcoat: 0.7, envMap: env(), envMapIntensity: 0.15 });
      const facePlate = new THREE.Mesh(new THREE.SphereGeometry(0.0552, 32, 24, Math.PI * 0.12, Math.PI * 0.76, Math.PI * 0.18, Math.PI * 0.6), faceM);
      facePlate.scale.copy(skull.scale);
      // hair: a lacquered cap and two side buns (a doll's painted hair)
      const hair = new THREE.Mesh(new THREE.SphereGeometry(0.058, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.42), wood);
      hair.scale.set(1.02, 1.1, 1.0);
      hair.rotation.x = -0.25;
      for (const sx of [-1, 1]) {
        const bun = new THREE.Mesh(ball, wood);
        bun.scale.setScalar(0.022);
        bun.position.set(sx * 0.052, 0.03, -0.01);
        head.add(bun);
      }
      // (a warm painted inside: nearly black, the dropped jaw read as a dark hole in the face)
      const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.03, 0.03), new THREE.MeshStandardMaterial({ color: PUPPET_MOUTH, roughness: 0.6, envMap: env(), envMapIntensity: 0.05 }));
      mouth.position.set(0, -0.03, 0.035);
      const jaw = new THREE.Mesh(new RoundedBoxGeometry(0.066, 0.03, 0.06, 2, 0.01), skin);
      jaw.geometry.translate(0, -0.012, 0.02);
      jaw.position.set(0, -0.032, 0.008);
      const lip = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.004, 6, 16, Math.PI), new THREE.MeshStandardMaterial({ color: '#C2254F', roughness: 0.4 }));
      lip.rotation.z = Math.PI;
      lip.position.set(0, -0.012, 0.05);
      jaw.add(lip);
      head.add(skull, facePlate, hair, mouth, jaw);
      root.add(head);
      // arms: upper + fore, ball joints, hands
      const arms: Puppet['arms'] = [];
      for (const side of [-1, 1]) {
        const upper = new THREE.Group();
        upper.position.set(side * 0.058, 0.06, 0);
        const ua = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.05, 4, 12), wood);
        ua.position.y = -0.038;
        const sh = new THREE.Mesh(ball, joint);
        sh.scale.setScalar(0.017);
        const fore = new THREE.Group();
        fore.position.y = -0.078;
        const el = new THREE.Mesh(ball, joint);
        el.scale.setScalar(0.013);
        const fa = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.045, 4, 12), wood);
        fa.position.y = -0.034;
        const hand = new THREE.Mesh(ball, skin);
        hand.scale.set(0.017, 0.02, 0.012);
        hand.position.y = -0.072;
        fore.add(el, fa, hand);
        upper.add(sh, ua, fore);
        root.add(upper);
        arms.push({ upper, fore, side });
      }
      const legs: Puppet['legs'] = [];
      for (const side of [-1, 1]) {
        const thigh = new THREE.Group();
        thigh.position.set(side * 0.025, -0.108, 0);
        const th = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.06, 4, 12), wood);
        th.position.y = -0.045;
        const shin = new THREE.Group();
        shin.position.y = -0.092;
        const kn = new THREE.Mesh(ball, joint);
        kn.scale.setScalar(0.015);
        const sn = new THREE.Mesh(new THREE.CapsuleGeometry(0.013, 0.06, 4, 12), wood);
        sn.position.y = -0.042;
        const foot = new THREE.Mesh(new RoundedBoxGeometry(0.03, 0.02, 0.05, 2, 0.008), dark);
        foot.position.set(0, -0.088, 0.012);
        shin.add(kn, sn, foot);
        thigh.add(th, shin);
        root.add(thigh);
        legs.push({ thigh, shin, side });
      }
      // the control bar: a wooden cross (it rocks; strings run down to head, hands, knees)
      const bar = new THREE.Group();
      const b1 = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.2, 10), joint);
      b1.rotation.z = Math.PI / 2;
      const b2 = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.12, 10), joint);
      b2.rotation.x = Math.PI / 2;
      bar.add(b1, b2);
      this.group.add(bar);
      // the speech bubble
      const bubbleMat = new THREE.MeshBasicMaterial({ map: bub, transparent: true, depthWrite: false, opacity: 0 });
      const bubble = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.094), bubbleMat);
      bubble.renderOrder = 6;
      this.group.add(bubble);
      this.group.add(root);
      const P: Puppet = { root, head, jaw, arms, legs, bar, strings: [], bubble, bubbleMat, home: homes[k], scale: sc, phase: k * 1.7 };
      // strings: (bar point) → (body point), recomputed per pose
      const wp = (obj: THREE.Object3D, x: number, y: number, z: number) => () => obj.localToWorld(_a.set(x, y, z)).clone();
      const bp = (x: number, z: number) => () => bar.localToWorld(_b.set(x, 0, z)).clone();
      const pairs: [() => THREE.Vector3, () => THREE.Vector3][] = [
        [bp(-0.09, 0), wp(arms[0].fore, 0, -0.072, 0)],
        [bp(0.09, 0), wp(arms[1].fore, 0, -0.072, 0)],
        [bp(-0.03, 0.05), wp(head, -0.05, 0.02, 0)],
        [bp(0.03, 0.05), wp(head, 0.05, 0.02, 0)],
        [bp(-0.03, -0.055), wp(legs[0].shin, 0, 0, 0.01)],
        [bp(0.03, -0.055), wp(legs[1].shin, 0, 0, 0.01)],
        [bp(0, 0), wp(root, 0, 0.06, -0.04)],
      ];
      for (const [from, to] of pairs) {
        const m = new THREE.Mesh(strG, this.stringMat);
        this.group.add(m);
        P.strings.push({ mesh: m, from, to });
      }
      this.puppets.push(P);
    }
    // the strings vanish up into a glow at the cabinet's ceiling (Mink pulls them)
    this.glowMat = new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.25), this.glowMat);
    const gtex = label(256, 128, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
    }, false);
    this.glowMat.map = gtex;
    glow.position.set(0, 1.92, -0.3);
    glow.visible = false;
    this.group.add(glow);
    if (o.you) this.you.add(o.you);
    this.group.add(this.you);
  }

  /** world point of puppet i's bubble */
  bubbleWorld(i: number) {
    return this.puppets[i].bubble.getWorldPosition(new THREE.Vector3());
  }

  pose(t: number, o: { drop: number; swap: number; yays: number[]; glow: number; tint: THREE.Color }) {
    const DROP_T = 0.55;
    // the paper "you" is yanked up and out of the case on "swap"
    const yk = seg(t, o.swap, o.swap + 0.35);
    this.you.position.set(0, 2.2 * yk * yk, 0);
    this.you.rotation.z = 0.25 * yk;
    this.you.visible = yk < 1;
    this.glowMat.color.copy(o.tint).multiplyScalar(0.9 * o.glow);
    this.group.updateMatrixWorld(true);
    _inv.copy(this.group.matrixWorld).invert();
    this.puppets.forEach((P, k) => {
      const d0 = o.drop + k * 0.07;
      // drop in on their strings: fall from above, bounce on the string and settle
      const fall = seg(t, d0, d0 + DROP_T * 0.45);
      const bounce = t > d0 + DROP_T * 0.45 ? spring(t, d0 + DROP_T * 0.45, 2.6, 0.32) : 0;
      const hang = 1.18 + P.home.y;
      const yTop = 2.6;
      let y = t < d0 ? yTop : fall < 1 ? yTop + (hang - yTop) * fall * fall : hang + 0.05 * (1 - bounce);
      // each "yay": the bar jerks up, arms shoot up, the jaw clacks open
      let cheer = 0;
      let jaw = 0;
      for (const w of o.yays) {
        const a = t - (w - 0.02);
        if (a > 0 && a < 0.6) {
          cheer = Math.max(cheer, Math.sin(Math.min(1, a / 0.22) * Math.PI * 0.5) * Math.exp(-Math.max(0, a - 0.22) / 0.16));
          jaw = Math.max(jaw, a < 0.05 ? a / 0.05 : Math.exp(-(a - 0.05) / 0.14));
        }
      }
      y += 0.03 * cheer;
      const sway = Math.sin(t * 2.1 + P.phase) * 0.03 + Math.sin(t * 3.7 + P.phase * 2) * 0.012;
      P.root.position.set(P.home.x + sway * 0.4, y, P.home.z);
      P.root.rotation.set(0.04 * Math.sin(t * 1.3 + P.phase), 0.12 * Math.sin(t * 0.9 + P.phase), sway);
      P.head.rotation.set(-0.12 * cheer + 0.05 * Math.sin(t * 2.4 + P.phase), 0.15 * Math.sin(t * 1.1 + P.phase), 0.08 * Math.sin(t * 1.7 + P.phase));
      P.jaw.rotation.x = 0.55 * jaw;
      P.jaw.position.y = -0.032 - 0.006 * jaw;
      for (const A of P.arms) {
        // dangling (a little swing) → up in a cheer: the hand strings pull each arm forward and up in front of the
        // body to a high, narrow V over the head (CHEER). It used to swing out sideways through the horizontal,
        // and the big front puppet's arms crossed its neighbours' faces on every "yay"
        const rest = 0.12 + 0.06 * Math.sin(t * 2.3 + P.phase + A.side);
        A.upper.rotation.set(-CHEER.lift * cheer, 0, A.side * (rest + CHEER.out * cheer));
        A.fore.rotation.set(-CHEER.foreLift * cheer, 0, A.side * (0.2 + CHEER.foreOut * cheer - 0.1 * Math.sin(t * 3 + P.phase)));
      }
      for (const L of P.legs) {
        L.thigh.rotation.set(0.1 * Math.sin(t * 2.2 + P.phase + L.side) - 0.15 * cheer, 0, L.side * 0.05);
        L.shin.rotation.set(0.15 + 0.12 * Math.sin(t * 2.2 + P.phase + L.side + 1) + 0.3 * cheer, 0, 0);
      }
      // the control bar above, rocking with the sway, jerking up on each yay
      const barY = y + 0.62 * P.scale + 0.06 * cheer;
      P.bar.position.set(P.home.x + sway * 0.2, Math.min(1.97, barY), P.home.z);
      P.bar.rotation.set(0.15 * Math.sin(t * 1.9 + P.phase) - 0.3 * cheer, 0.1 * Math.sin(t * 0.8 + P.phase), -sway * 2);
      // bubble: pops above the head on each yay
      let pop = 0;
      for (const w of o.yays) pop = Math.max(pop, t >= w - 0.03 ? Math.exp(-Math.max(0, t - w - 0.18) / 0.22) * Math.min(1, (t - w + 0.03) / 0.06) : 0);
      P.bubbleMat.opacity = Math.min(1, pop);
      P.bubble.visible = pop > 0.01;
      const bs = 0.7 + 0.3 * easeOutBack(Math.min(1, pop * 1.5));
      P.bubble.position.set(P.home.x + 0.09 * (k - 1) + 0.04, y + 0.33 * P.scale, P.home.z + 0.08);
      P.bubble.scale.setScalar(bs * (k === 1 ? 1.1 : 0.95));
      P.bubble.rotation.z = (k - 1) * -0.12;
      void hit;
      void smooth;
    });
    this.group.updateMatrixWorld(true);
    for (const P of this.puppets)
      for (const s of P.strings) {
        const a = s.from().applyMatrix4(_inv);
        const b = s.to().applyMatrix4(_inv);
        const L = a.distanceTo(b);
        s.mesh.position.copy(b);
        s.mesh.quaternion.setFromUnitVectors(_up, a.clone().sub(b).normalize());
        s.mesh.scale.set(1, L, 1);
      }
    this.stringMat.color.set('#E8ECF4').lerp(o.tint, 0.25);
  }
}
