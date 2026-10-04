import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { colonize, scatter, GrowthMesh, GrowthPoints, hashN, type Tree } from '../../../heroes/growth.ts';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { V3 } from '../copy.ts';
import { mkCanvas, mkTexture, h2 } from './e-art.ts';

/**
 * THE SPECIMEN (builder E, v3 S6: "Nobody built it piece by piece. It was grown, billions of numbers nobody can
 * read." and S6c "So when it starts acting strange,"). No. 03's grown organism (heroes/growth.ts: 3D space
 * colonization; nobody drew its branches) on a black plinth inside A's inspection window (room.slots.specimen:
 * a 60 × 60 × 40 cm cavity behind glass, origin at its centre), with a typed museum label at its foot:
 * SPECIMEN: AI · WIRING DIAGRAM: NONE · UNDERSTOOD: 0.000%. Its AI-blue light is the only light in the cabinet.
 *
 *   const sp = new Specimen(cin);  room.slots.specimen.add(sp.group)      (the group is in cm, scaled 0.01)
 *   sp.update(t, { grow, glow, strange, dead })                           every sub-frame
 *     grow 0..1 (the growth front through the tree) · glow 0..1 (emission, signals, the light) ·
 *     strange 0..1 (twitching sway, stuttering light) · dead 0..1 (after OFF: dark, a grey husk)
 *   sp.anchor('crown' | 'card' | 'base') → local cm point (use sp.world(name) for world)
 */

/** tweakables (cm in the cavity: x right, y up, z out of the glass) */
export const SPEC = {
  /** the plinth: radius, height; its top is where the roots start */
  plinth: { r: 7.5, h: 5, y: -29 },
  /** the crown: an ellipsoid the organism grows into */
  crown: { c: new THREE.Vector3(0, 1, -1), r: new THREE.Vector3(24, 22, 14) },
  /** attractors and the colonizer (cm) */
  attractors: 9000,
  colonize: { influence: 4.2, kill: 0.85, step: 0.42, rTip: 0.05, rMax: 0.95, rExp: 2.3, jitter: 0.3, seed: 31, maxNodes: 32000 },
  /** the museum label: size (cm), where it leans (front right of the plinth) */
  card: { w: 19, h: 12.2, pos: new THREE.Vector3(-17, -23.8, 13), rotY: 0.28, tilt: -0.32 },
  /** the light: HDR intensity at glow 1 */
  light: 2.2,
  /** how far (m) the organism's light reaches: the cavity, the label and the sill, not the whole desk */
  reach: 0.9,
};

export class Specimen {
  readonly group = new THREE.Group();
  readonly mesh: GrowthMesh;
  readonly pts: GrowthPoints;
  readonly light: THREE.PointLight;
  readonly fill: THREE.PointLight;
  private tree: Tree;
  private cardMat: THREE.MeshStandardMaterial;

  constructor(cin: Cinema) {
    this.group.scale.setScalar(0.01);
    const S = SPEC;
    const cr = S.crown;
    // a lobed crown (a brain-ish mass), not a plain ellipsoid
    const inside = (x: number, y: number, z: number) => {
      const qx = (x - cr.c.x) / cr.r.x, qy = (y - cr.c.y) / cr.r.y, qz = (z - cr.c.z) / cr.r.z;
      const r2 = qx * qx + qy * qy + qz * qz;
      const lobes = 0.16 * Math.sin(x * 0.31 + 1.1) * Math.sin(y * 0.27 + 0.4) + 0.1 * Math.sin(z * 0.5 + x * 0.12);
      if (r2 < 1 + lobes && y > S.plinth.y + S.plinth.h + 6) return true;
      // the stem: a thin column of attractors from the plinth up into the crown, so the roots find food at once
      const top = S.plinth.y + S.plinth.h;
      return y > top && y < cr.c.y - cr.r.y * 0.4 && x * x + z * z < 2.6 * 2.6 + (y - top) * 0.6;
    };
    const box = new THREE.Box3(cr.c.clone().sub(cr.r).multiplyScalar(1.1), cr.c.clone().add(cr.r).multiplyScalar(1.1));
    box.min.y = S.plinth.y;
    const att = scatter(S.attractors, box, inside, 17);
    const top = S.plinth.y + S.plinth.h;
    const roots: [number, number, number][] = [
      [0, top, 0],
      [1.2, top, 1.0],
      [-1.0, top, -0.8],
    ];
    this.tree = colonize({ attractors: att, roots, ...S.colonize, tropism: [0, 0.18, 0] });
    this.mesh = new GrowthMesh(this.tree, { rings: 9, rTipMin: 0.35, cher: 0x3d7bff, line: 0xdfe8ff, base: 0x0b1a44 }, 7);
    const u = this.mesh.u;
    u.uFogD.value = 0.0;
    u.uSway.value = 0.05;
    u.uTipLen.value = 1.4;
    u.uGrowR.value = 2.2;
    u.uSigSpeed.value = 12;
    u.uKey.value.set(-0.4, 0.6, 0.7).normalize();
    u.uCher.value.setRGB(0.07, 0.24, 1.6);
    u.uLine.value.setRGB(0.45, 0.65, 1.25);
    u.uBase.value.setRGB(0.015, 0.04, 0.14);
    u.uRim.value.setRGB(0.12, 0.34, 1.7);
    u.uLineAmt.value = 0.35;
    u.uRings.value = 1.4;
    this.pts = new GrowthPoints(this.tree, cin.lensUniforms, 5);
    this.pts.u.uScale.value = 0.55;
    this.pts.u.uSway.value = 0.05;
    this.pts.u.uWaveLen.value = 14;
    this.pts.u.uWaveSpeed.value = 26;
    this.group.add(this.mesh, this.pts);

    // the plinth: black lacquered wood with a brass collar
    const lac = new THREE.MeshPhysicalMaterial({ color: 0x0c0b0a, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.15 });
    lac.envMap = cin.envMap;
    lac.envMapIntensity = 0.05;
    const brass = new THREE.MeshPhysicalMaterial({ color: 0xb48a4a, roughness: 0.28, metalness: 1 });
    brass.envMap = cin.envMap;
    brass.envMapIntensity = 0.12;
    const pl = new THREE.Mesh(new THREE.CylinderGeometry(S.plinth.r, S.plinth.r * 1.12, S.plinth.h, 48), lac);
    pl.position.y = S.plinth.y + S.plinth.h / 2;
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(S.plinth.r * 1.02, S.plinth.r * 1.02, 0.7, 48), brass);
    collar.position.y = S.plinth.y + S.plinth.h - 0.35;
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(S.plinth.r * 1.25, S.plinth.r * 1.3, 1.2, 48), lac);
    foot.position.y = S.plinth.y + 0.6;
    this.group.add(pl, collar, foot);

    // the museum label (typed card on a small brass easel)
    const [cv, c] = mkCanvas(900, 576);
    drawCard(c, 900, 576);
    this.cardMat = new THREE.MeshStandardMaterial({ map: mkTexture(cv), roughness: 0.9, emissive: 0xffffff, emissiveMap: mkTexture(cv), emissiveIntensity: 0.04 });
    this.cardMat.envMap = cin.envMap;
    this.cardMat.envMapIntensity = 0.02;
    const card = new THREE.Mesh(new THREE.PlaneGeometry(S.card.w, S.card.h), this.cardMat);
    card.position.copy(S.card.pos);
    card.rotation.set(S.card.tilt, S.card.rotY, 0, 'YXZ');
    const easel = new THREE.Mesh(new THREE.BoxGeometry(S.card.w * 0.9, 0.6, 0.6), brass);
    easel.position.copy(S.card.pos).add(new THREE.Vector3(0, -S.card.h / 2 + 0.1, 0.6));
    easel.rotation.y = S.card.rotY;
    this.group.add(card, easel);

    // the organism's own light, and a faint bounce off the cavity floor; both reach only a little past the window
    // (SPEC.reach, m): an unbounded light threw a hot blue highlight onto the glossy desk all down the board
    this.light = new THREE.PointLight(0x3d7bff, 0, SPEC.reach, 1.6);
    this.light.position.copy(cr.c).add(new THREE.Vector3(0, -4, 6));
    this.fill = new THREE.PointLight(0x6c9bff, 0, SPEC.reach, 2);
    this.fill.position.set(10, S.plinth.y + 10, 4);
    this.group.add(this.light, this.fill);
  }

  anchor(name: 'crown' | 'card' | 'base') {
    if (name === 'crown') return SPEC.crown.c.clone();
    if (name === 'card') return SPEC.card.pos.clone();
    return new THREE.Vector3(0, SPEC.plinth.y + SPEC.plinth.h, 0);
  }
  world(name: 'crown' | 'card' | 'base') {
    this.group.updateMatrixWorld(true);
    return this.group.localToWorld(this.anchor(name));
  }

  update(t: number, o: { grow: number; glow: number; strange: number; dead: number }) {
    const u = this.mesh.u, p = this.pts.u;
    const live = 1 - o.dead;
    // strange: the light stutters and the branches twitch (deterministic in t)
    const n = hashN(Math.floor(t * 18) * 1.7 + 3.1);
    const stut = 1 - o.strange * (n > 0.7 ? 0.75 : n > 0.45 ? 0.3 : 0);
    const twitch = o.strange * (0.35 + 0.65 * (hashN(Math.floor(t * 6) * 2.3) > 0.5 ? 1 : 0));
    const glow = o.glow * stut * live;
    const F = this.tree.maxS * o.grow * 1.04;
    this.group.visible = o.grow > 0.001;
    u.uFront.value = F;
    u.uTime.value = t;
    u.uSway.value = 0.05 + 0.5 * twitch;
    u.uEmit.value = 1.2 * glow + 0.02;
    u.uSignal.value = 1.1 * glow;
    u.uTipHeat.value = 7 * glow * (1 - 0.7 * Math.min(1, Math.max(0, o.grow - 0.97) * 30));
    u.uDim.value = 0.35 + 0.65 * live;
    p.uFront.value = F;
    p.uTime.value = t;
    p.uSway.value = u.uSway.value;
    p.uTips.value = 4 * glow;
    p.uAct.value = 0.55 * glow;
    this.light.intensity = SPEC.light * glow * Math.min(1, o.grow * 2.5);
    this.fill.intensity = SPEC.light * 0.12 * glow * Math.min(1, o.grow * 2.5);
    this.cardMat.emissiveIntensity = 0.015 + 0.02 * glow;
  }
}

/** the museum label: a typed card (SPECIMEN: AI · WIRING DIAGRAM: NONE · UNDERSTOOD: 0.000%), SETUP */
function drawCard(c: CanvasRenderingContext2D, w: number, h: number) {
  c.fillStyle = '#EDE6D2';
  c.fillRect(0, 0, w, h);
  // a thin printed border and paper tone
  for (let k = 0; k < 2200; k++) {
    c.fillStyle = `rgba(${h2(k, 1) > 0.5 ? '255,255,250' : '120,100,70'},${0.05 * h2(k, 2)})`;
    c.fillRect(h2(k, 3) * w, h2(k, 4) * h, 2, 2);
  }
  c.strokeStyle = 'rgba(30,26,22,0.8)';
  c.lineWidth = 4;
  c.strokeRect(22, 22, w - 44, h - 44);
  c.lineWidth = 1.5;
  c.strokeRect(34, 34, w - 68, h - 68);
  const G = V3.grown;
  const ink = '#1e1a16';
  c.fillStyle = ink;
  const pad = 66;
  const lh = (h - pad * 2) / 3;
  const line = (txt: string, i: number, id: string, weight = 500, color = ink) => {
    c.fillStyle = color;
    drawFitted(c, fitText(c, txt, { x: pad, y: pad + i * lh, w: w - pad * 2, h: lh }, { id, family: 'Martian Mono', weight, maxSize: lh * 0.56, upper: true, align: 'left', maxLines: 1, padding: 4 }));
  };
  line(G.cardTitle, 0, 'pc/v3/card-title', 700);
  line(G.plate, 1, 'pc/v3/card-wiring');
  line(`${G.understood}: ${G.value}`, 2, 'pc/v3/card-understood', 700, '#B02A22');
}
