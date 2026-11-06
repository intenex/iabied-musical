import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { label, fitText, env, rng } from './bridge-kit.ts';
import { seg, easeOutBack } from '../../../kit/anim.ts';
import { IC } from '../palette.ts';

/**
 * THE ANGRY BUBBLES (builder E, pair 3: "Like a peacock's tail: I like you
 * angry. Nobody knows why"). The book's ONE BIG COMPLICATION: after extra
 * training on rare conversations that ended in a pricey upgrade, Mink grows a
 * taste for conversations full of anger. Glossy red candy-plastic chat bubbles
 * (red is the film's colour for exactly this rung) burst out around Mink's
 * computer on "angry", one after another, and keep shaking. Nobody is shown
 * suffering: the anger is in the bubbles.
 *
 *   const B = new AngryBubbles(words)        // copy.ts BRIDGE.angry
 *   door.content.add(B.group)                // door-local metres
 *   B.pose(t, { at, amt })                   at = the word "angry"; amt = 0..1 light
 */

interface Bubble {
  g: THREE.Group;
  home: THREE.Vector3;
  rot: number;
  delay: number;
  scale: number;
  seed: number;
}

function faceTexture(word: string) {
  return label(512, 256, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    c.fillStyle = '#FFFFFF';
    c.textAlign = 'center';
    const px = fitText(c, word, (p) => `800 ${p}px "Inter Tight"`, 150, w - 80);
    c.font = `800 ${px}px "Inter Tight"`;
    c.fillText(word, w / 2, h * 0.5 + px * 0.36);
  });
}

export class AngryBubbles {
  readonly group = new THREE.Group();
  private bubbles: Bubble[] = [];
  private mat: THREE.MeshPhysicalMaterial;

  constructor(words: string[]) {
    this.mat = new THREE.MeshPhysicalMaterial({ color: IC.red, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.08, emissive: new THREE.Color(IC.red), emissiveIntensity: 0.0, envMap: env(), envMapIntensity: 0.25 });
    const r = rng(41);
    // a ring of bubbles around the computer (door-local; Mink stands centre, low)
    // three rows over the computer, every bubble whole: none behind the case and none on another (they used to ring the
    // computer in depth, so STOP IT and GRRR were cut off by it and by each other). The word's bubble fits its own width
    const spots = [
      [-0.19, 1.56, -0.2],
      [0.19, 1.56, -0.2],
      [-0.25, 1.73, -0.24],
      [0.25, 1.73, -0.24],
      [0.0, 1.73, -0.24],
      [-0.13, 1.9, -0.28],
      [0.13, 1.9, -0.28],
    ];
    words.forEach((wd, i) => {
      const s = spots[i % spots.length];
      const w = 0.19 + 0.012 * Math.min(4, wd.length - 3);
      const hgt = 0.1;
      const g = new THREE.Group();
      const body = new THREE.Mesh(new RoundedBoxGeometry(w, hgt, 0.03, 4, 0.03), this.mat);
      // the tail (a little wedge toward Mink)
      const tailS = new THREE.Shape();
      tailS.moveTo(-0.02, 0);
      tailS.lineTo(0.02, 0);
      tailS.lineTo(0.0, -0.045);
      tailS.closePath();
      const tail = new THREE.Mesh(new THREE.ExtrudeGeometry(tailS, { depth: 0.02, bevelEnabled: false }), this.mat);
      const toward = s[0] > 0 ? -1 : 1;
      tail.position.set(toward * w * 0.25, -hgt / 2 + 0.004, -0.01);
      tail.rotation.z = toward * 0.4;
      const face = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.92, hgt * 0.85), new THREE.MeshBasicMaterial({ map: faceTexture(wd), transparent: true, depthWrite: false }));
      face.position.z = 0.0155;
      face.renderOrder = 3;
      g.add(body, tail, face);
      this.group.add(g);
      this.bubbles.push({ g, home: new THREE.Vector3(s[0], s[1], s[2]), rot: (r() - 0.5) * 0.4, delay: i * 0.055, scale: 0.9 + r() * 0.1, seed: r() * 10 });
    });
  }

  pose(t: number, o: { at: number; amt: number }) {
    this.mat.emissiveIntensity = 0.25 + 0.5 * o.amt;
    for (const b of this.bubbles) {
      const t0 = o.at + b.delay;
      const p = seg(t, t0, t0 + 0.32);
      const s = easeOutBack(p, 2.4) * b.scale;
      b.g.visible = p > 0.001;
      // angry shake: fast jitter that keeps going
      const age = Math.max(0, t - t0);
      const shake = (0.003 + 0.007 * Math.exp(-age / 0.4)) * p;
      b.g.position.set(b.home.x + Math.sin(t * 61 + b.seed) * shake, b.home.y + Math.sin(t * 47 + b.seed * 2) * shake + (1 - p) * -0.12, b.home.z);
      b.g.rotation.set(0, 0, b.rot + Math.sin(t * 53 + b.seed) * 0.05 * p);
      b.g.scale.setScalar(Math.max(0.001, s));
    }
  }
}
