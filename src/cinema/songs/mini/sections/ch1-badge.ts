import * as THREE from 'three';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { MN } from '../palette.ts';

/**
 * THE "TOOL" DISGUISE (builder B; ch1 + ch2 "I'm just a tool", shot C4): a
 * round enamel lapel badge, a friendly little disguise that snaps onto the
 * orb's glass on "tool": lilac hard enamel in a polished gold rim, a cartoon
 * wrench and the words (copy.ts CHORUS_KIT.badge) in raised gold. Phone world
 * units (1 = 10 cm). The badge's face is its local +z; its centre is the origin.
 *
 *   const badge = new Badge(cin.envMap, CHORUS_KIT.badge);  group.add(badge.group)
 *   badge.group.position / quaternion / scale: place it (radius 1 at scale 1)
 */
export class Badge {
  readonly group = new THREE.Group();

  constructor(env: THREE.Texture, words: string) {
    const S = 1024;
    const cv = document.createElement('canvas');
    cv.width = S;
    cv.height = S;
    const c = cv.getContext('2d')!;
    // enamel ground: lilac with a faint radial lift, gold cloisonné lines
    const g = c.createRadialGradient(S * 0.42, S * 0.36, S * 0.05, S / 2, S / 2, S * 0.5);
    g.addColorStop(0, '#E4D4FF');
    g.addColorStop(1, '#B596F2');
    c.fillStyle = g;
    c.fillRect(0, 0, S, S);
    const gold = c.createLinearGradient(0, 0, S, S);
    gold.addColorStop(0, '#FFE7A6');
    gold.addColorStop(0.5, '#D9A441');
    gold.addColorStop(1, '#FFF1C4');
    // an inner gold ring
    c.strokeStyle = gold;
    c.lineWidth = S * 0.022;
    c.beginPath();
    c.arc(S / 2, S / 2, S * 0.43, 0, Math.PI * 2);
    c.stroke();
    // the wrench (an open-end spanner, tilted 45°), white enamel in a gold outline
    c.save();
    c.translate(S / 2, S * 0.4);
    c.rotate(-Math.PI / 4);
    const wrench = new Path2D();
    const hw = S * 0.055;
    const len = S * 0.42;
    wrench.roundRect(-hw, -len * 0.25, hw * 2, len, hw);
    // the jaw: a disc with a notch
    const jaw = new Path2D();
    jaw.arc(0, -len * 0.3, S * 0.11, 0, Math.PI * 2);
    c.fillStyle = '#FFFFFF';
    c.strokeStyle = gold;
    c.lineWidth = S * 0.016;
    c.fill(wrench);
    c.fill(jaw);
    c.stroke(wrench);
    c.stroke(jaw);
    // the notch (cut back to enamel)
    c.fillStyle = '#C9B0FA';
    c.beginPath();
    c.roundRect(-S * 0.045, -len * 0.3 - S * 0.14, S * 0.09, S * 0.12, S * 0.02);
    c.fill();
    c.strokeStyle = gold;
    c.stroke();
    c.restore();
    // the words in raised gold, on a curved-free straight band under the wrench
    const r = fitText(c, words, { x: S * 0.17, y: S * 0.6, w: S * 0.66, h: S * 0.2 }, {
      id: 'mini/chorus/badge',
      family: 'Inter Tight',
      weight: 850,
      maxSize: 120,
      minSize: 40,
      upper: true,
      align: 'center',
      valign: 'middle',
      tracking: 0.04,
      maxLines: 1,
    });
    c.fillStyle = 'rgba(60,30,90,0.45)';
    c.save();
    c.translate(0, S * 0.006);
    drawFitted(c, r);
    c.restore();
    c.fillStyle = gold;
    drawFitted(c, r);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    const face = new THREE.Mesh(
      new THREE.CircleGeometry(1, 96),
      new THREE.MeshPhysicalMaterial({ map: tex, emissive: new THREE.Color(1, 1, 1), emissiveMap: tex, emissiveIntensity: 0.22, roughness: 0.28, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.08, envMap: env, envMapIntensity: 0.9 }),
    );
    face.position.z = 0.06;
    // a domed face reads better: bow the circle a touch
    const pos = face.geometry.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      pos.setZ(i, 0.05 * (1 - (x * x + y * y)));
    }
    face.geometry.computeVertexNormals();
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(1.0, 0.07, 24, 120),
      new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#E0B060'), metalness: 1, roughness: 0.18, envMap: env, envMapIntensity: 1.4, emissive: new THREE.Color(MN.glassGold), emissiveIntensity: 0.04 }),
    );
    rim.position.z = 0.04;
    const back = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.02, 0.06, 96), new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#8C6A30'), metalness: 1, roughness: 0.4, envMap: env, envMapIntensity: 0.6 }));
    back.rotation.x = Math.PI / 2;
    this.group.add(back, face, rim);
  }
}
