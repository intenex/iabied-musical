import * as THREE from 'three';

/**
 * The ballerina that isn't there (intro, builder B): a dashed gold outline of a
 * ballerina on pointe (arms en haut, tutu, one leg in retiré), standing on the
 * empty spindle like the "figure not included" outline on a toy box. It glows
 * up as the lid opens, then flashes and is gone when the cone pops up in its
 * place. A camera-facing card (it turns about its vertical axis only).
 *
 *   const g = new GhostBallerina();  group.add(g.mesh)
 *   g.update(camera, { pos, height, show: 0..1, flash: 0..1 })
 */

const CW = 512;
const CH = 1024;

function silhouette(c: CanvasRenderingContext2D) {
  c.beginPath();
  // head and bun
  c.moveTo(256 + 40, 150);
  c.arc(256, 150, 40, 0, Math.PI * 2);
  c.moveTo(286 + 19, 112);
  c.arc(286, 112, 19, 0, Math.PI * 2);
  c.fill();
  // neck, shoulders, bodice to the waist
  c.beginPath();
  c.moveTo(244, 184);
  c.lineTo(268, 184);
  c.lineTo(270, 214);
  c.quadraticCurveTo(300, 222, 304, 240);
  c.quadraticCurveTo(286, 300, 278, 362);
  c.lineTo(234, 362);
  c.quadraticCurveTo(226, 300, 208, 240);
  c.quadraticCurveTo(212, 222, 242, 214);
  c.closePath();
  c.fill();
  // arms en haut: two arcs meeting over the head
  c.lineCap = 'round';
  c.lineWidth = 19;
  c.beginPath();
  c.moveTo(214, 236);
  c.bezierCurveTo(150, 200, 162, 74, 246, 58);
  c.moveTo(298, 236);
  c.bezierCurveTo(362, 200, 350, 74, 266, 58);
  c.stroke();
  // the tutu: a wide disc of tulle with a scalloped hem
  c.beginPath();
  c.moveTo(236, 352);
  c.quadraticCurveTo(150, 358, 96, 398);
  const n = 11;
  for (let i = 0; i < n; i++) {
    const x0 = 96 + (i * 320) / n;
    const x1 = 96 + ((i + 1) * 320) / n;
    c.quadraticCurveTo((x0 + x1) / 2, 438 + (i % 2) * 6, x1, 404 + Math.sin(i) * 3);
  }
  c.quadraticCurveTo(362, 358, 276, 352);
  c.closePath();
  c.fill();
  // standing leg on pointe
  c.beginPath();
  c.moveTo(250, 410);
  c.quadraticCurveTo(254, 660, 252, 920);
  c.lineTo(262, 980);
  c.lineTo(270, 920);
  c.quadraticCurveTo(278, 660, 280, 410);
  c.closePath();
  c.fill();
  // retiré: the working leg folded, its toe at the standing knee
  c.beginPath();
  c.moveTo(244, 412);
  c.quadraticCurveTo(196, 470, 160, 560);
  c.quadraticCurveTo(156, 590, 186, 600);
  c.quadraticCurveTo(222, 618, 256, 650);
  c.lineTo(262, 628);
  c.quadraticCurveTo(220, 590, 196, 570);
  c.quadraticCurveTo(226, 500, 268, 430);
  c.closePath();
  c.fill();
}

function ghostTexture() {
  const mask = document.createElement('canvas');
  mask.width = CW;
  mask.height = CH;
  const m = mask.getContext('2d')!;
  m.fillStyle = '#fff';
  m.strokeStyle = '#fff';
  silhouette(m);
  const out = document.createElement('canvas');
  out.width = CW;
  out.height = CH;
  const c = out.getContext('2d')!;
  // outline band: the silhouette dilated, minus itself
  const R = 6;
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    c.drawImage(mask, Math.cos(a) * R, Math.sin(a) * R);
  }
  c.globalCompositeOperation = 'destination-out';
  c.drawImage(mask, 0, 0);
  // dashes: keep the band only under diagonal stripes
  c.globalCompositeOperation = 'destination-in';
  const stripes = document.createElement('canvas');
  stripes.width = CW;
  stripes.height = CH;
  const s = stripes.getContext('2d')!;
  s.fillStyle = '#fff';
  for (let k = -CH; k < CW + CH; k += 26) {
    s.beginPath();
    s.moveTo(k, 0);
    s.lineTo(k + 15, 0);
    s.lineTo(k + 15 - CH * 0.6, CH);
    s.lineTo(k - CH * 0.6, CH);
    s.closePath();
    s.fill();
  }
  c.drawImage(stripes, 0, 0);
  // a whisper of fill inside
  c.globalCompositeOperation = 'destination-over';
  c.globalAlpha = 0.1;
  c.drawImage(mask, 0, 0);
  c.globalAlpha = 1;
  c.globalCompositeOperation = 'source-over';
  const t = new THREE.CanvasTexture(out);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export class GhostBallerina {
  readonly mesh: THREE.Mesh;
  private mat: THREE.MeshBasicMaterial;
  constructor() {
    this.mat = new THREE.MeshBasicMaterial({ map: ghostTexture(), color: new THREE.Color('#FFD68A').multiplyScalar(2.2), transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 1), this.mat);
    this.mesh.renderOrder = 3;
  }
  /** pos: the spindle top (world); height: the figure's height; show 0..1; flash 0..1 (the pop) */
  update(camera: THREE.Camera, o: { pos: THREE.Vector3; height: number; show: number; flash: number }) {
    const vis = o.show > 0.002;
    this.mesh.visible = vis;
    if (!vis) return;
    const h = o.height * (1 + 0.08 * o.flash);
    this.mesh.scale.set(h, h, 1);
    this.mesh.position.copy(o.pos).add(new THREE.Vector3(0, h * 0.5 - h * 0.02, 0));
    // face the camera, turning about the vertical only
    const cp = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld);
    this.mesh.rotation.set(0, Math.atan2(cp.x - this.mesh.position.x, cp.z - this.mesh.position.z), 0);
    this.mat.opacity = o.show;
    this.mat.color.setRGB(1, 0.84, 0.54).multiplyScalar(2.2 + 6 * o.flash);
  }
}
