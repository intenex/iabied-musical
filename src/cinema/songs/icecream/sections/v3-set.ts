import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Cinema } from '../../../cinema.ts';
import { Mink, drawNextAisleSticker } from '../../../heroes/ic-mink.ts';
import { studioEnv, candy, chrome } from '../../../heroes/ic-studio.ts';
import { Dust } from '../../../dust.ts';
import { IC } from '../palette.ts';
import { V3 } from '../copy.ts';

/**
 * MINK'S DESK (verse 3, builder D): the candy-chrome product set around Mink.
 * A seamless violet-to-raspberry sweep with a warm pink pool behind the
 * computer, a glossy lilac lacquer desk, a candy keyboard and mouse, a pink
 * mug of pencils, pastel bokeh, and the frosted NEXT AISLE: AI door the verse
 * opens through. Lights: a soft key spot (upper left), a pink rim (back
 * right), a mint kicker (back left), a low fill; Mink brings its own screen
 * rim and the blue leak from inside.
 *
 * The aside (aside-sticker.ts) builds a second MinkSet to freeze v3's last
 * frame into its sticker, so everything here is a pure function of the pose.
 *
 * Units: 1 = 10 cm (Mink's). The desk top is y = 0; Mink stands at the origin.
 */

/** where the door stands (its hinge on the left) and its size */
export const DOOR = { z: 6.8, w: 7.4, h: 10.5, x: 0.3 };
/** the light levels (key spot power, rim, kicker, fill) */
export const LIGHT = { key: 900, rim: 520, kick: 380, fill: 0.32 };

const lin = (h: string | number) => new THREE.Color(h as THREE.ColorRepresentation);

function backdropMat() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTop: { value: lin('#170A2A') },
      uMid: { value: lin('#5C1C57') },
      uLow: { value: lin('#C2457F') },
      uPool: { value: lin('#FF9CC8') },
      uPoolAmt: { value: 1 },
    },
    vertexShader: /* glsl */ `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uTop, uMid, uLow, uPool; uniform float uPoolAmt; varying vec3 vW;
      void main(){
        float h = clamp((vW.y + 2.0) / 26.0, 0.0, 1.0);
        vec3 c = mix(uLow, uMid, smoothstep(0.0, 0.42, h));
        c = mix(c, uTop, smoothstep(0.35, 0.95, h));
        // a warm pool of light behind the computer
        float d = length(vec2(vW.x * 0.55, (vW.y - 4.0) * 0.9));
        c += uPool * exp(-d * d / 60.0) * 0.55 * uPoolAmt;
        gl_FragColor = vec4(c, 1.0);
      }`,
    side: THREE.BackSide,
  });
}

function stickerCanvas() {
  const cv = document.createElement('canvas');
  cv.width = 1024;
  cv.height = 520;
  drawNextAisleSticker(cv.getContext('2d')!, 1024, 520, V3.door.top, V3.door.big);
  return cv;
}

export class MinkSet {
  readonly group = new THREE.Group();
  readonly mink: Mink;
  readonly env: THREE.Texture;
  readonly door = new THREE.Group();
  readonly dust: Dust;
  /** the mug of pencils (hidden in the x-ray view, where it would clutter the background) */
  mug!: THREE.Group;
  readonly bokeh: Dust;
  readonly key: THREE.SpotLight;
  readonly rim: THREE.SpotLight;
  readonly kick: THREE.SpotLight;
  readonly fill: THREE.HemisphereLight;
  readonly backdrop: THREE.Mesh;
  readonly desk: THREE.Mesh;
  readonly ready: Promise<void>;
  private doorLeaf = new THREE.Group();

  constructor(readonly cin: Cinema, o: { door?: boolean } = {}) {
    const env = (this.env = studioEnv(cin.renderer, 'day'));
    const g = this.group;
    // the sweep
    this.backdrop = new THREE.Mesh(new THREE.SphereGeometry(60, 64, 32), backdropMat());
    this.backdrop.position.set(0, 0, 0);
    g.add(this.backdrop);
    // the desk: glossy lilac lacquer
    this.desk = new THREE.Mesh(new RoundedBoxGeometry(48, 0.8, 24, 3, 0.12), candy(lin('#B784C9'), env, { roughness: 0.24, clearcoatRoughness: 0.05, env: 0.55 }));
    this.desk.position.set(0, -0.4, -2);
    this.desk.receiveShadow = true;
    g.add(this.desk);
    // Mink
    this.mink = new Mink({ env, shadows: true });
    g.add(this.mink.group);
    // the candy keyboard and mouse
    const kb = new THREE.Group();
    const kbBody = new THREE.Mesh(new RoundedBoxGeometry(4.6, 0.32, 1.7, 3, 0.14), candy(lin('#FFB9D9'), env, { roughness: 0.3 }));
    kbBody.position.y = 0.16;
    kbBody.castShadow = true;
    kbBody.receiveShadow = true;
    kb.add(kbBody);
    const keyGeo = new RoundedBoxGeometry(0.3, 0.14, 0.3, 2, 0.05);
    const keys = new THREE.InstancedMesh(keyGeo, candy(lin('#E9FFF6'), env, { roughness: 0.35 }), 52);
    const m4 = new THREE.Matrix4();
    let n = 0;
    for (let r = 0; r < 4; r++)
      for (let k = 0; k < 13; k++) {
        m4.makeTranslation(-1.98 + k * 0.33 + (r % 2) * 0.08, 0.38, -0.55 + r * 0.36);
        keys.setMatrixAt(n++, m4);
      }
    keys.castShadow = true;
    kb.add(keys);
    kb.position.set(0.2, 0, 3.3);
    kb.rotation.y = -0.06;
    g.add(kb);
    const mouse = new THREE.Mesh(new THREE.SphereGeometry(0.42, 32, 20), candy(lin(IC.mint), env, { roughness: 0.25 }));
    mouse.scale.set(0.75, 0.42, 1);
    mouse.position.set(3.4, 0.17, 3.4);
    mouse.castShadow = true;
    g.add(mouse);
    // a pink mug of pencils (left)
    const mug = new THREE.Group();
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.56, 1.35, 40, 1, true), candy(lin(IC.pink), env, { roughness: 0.28 }));
    (cup.material as THREE.Material).side = THREE.DoubleSide;
    cup.position.y = 0.68;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.06, 40), cup.material as THREE.Material);
    base.position.y = 0.03;
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.08, 12, 32), cup.material as THREE.Material);
    handle.position.set(0.68, 0.7, 0);
    mug.add(cup, base, handle);
    const pencilCols = [IC.butter, IC.lilac, IC.mint];
    pencilCols.forEach((col, i) => {
      const p = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.0, 6), candy(lin(col), env, { roughness: 0.4 }));
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.22, 6), candy(lin('#F3D2A8'), env, { roughness: 0.6 }));
      tip.position.y = 1.11;
      p.add(body, tip);
      p.position.set(-0.15 + i * 0.15, 1.5, (i - 1) * 0.12);
      p.rotation.set((i - 1) * 0.15, 0, (i - 1) * 0.22);
      mug.add(p);
    });
    mug.position.set(-4.6, 0, 1.4);
    mug.traverse((m) => ((m as THREE.Mesh).castShadow = true));
    g.add(mug);
    this.mug = mug;
    // pastel bokeh behind
    this.dust = new Dust(cin.lensUniforms, 260, new THREE.Vector3(40, 18, 8), lin('#FFC2E2'));
    this.dust.points.position.set(0, 6, -16);
    this.dust.mat.uniforms.uScale.value = 3.2;
    this.dust.mat.uniforms.uRise.value = 0.02;
    g.add(this.dust.points);
    this.bokeh = new Dust(cin.lensUniforms, 46, new THREE.Vector3(56, 22, 6), lin('#FFD6EC'));
    this.bokeh.points.position.set(0, 8, -26);
    this.bokeh.mat.uniforms.uScale.value = 16;
    this.bokeh.mat.uniforms.uRise.value = 0.01;
    this.bokeh.mat.uniforms.uAmt.value = 0.9;
    g.add(this.bokeh.points);
    // floating candy spheres (Y2K product-ad set dressing): far behind, defocused into soft glossy balls
    const balls: [number, number, number, number, string][] = [
      [-19, 4.5, -30, 4.2, IC.mint],
      [17, 7.5, -32, 5.0, IC.pink],
      [-8, 15, -36, 3.0, IC.lilac],
      [26, 2.5, -28, 2.6, IC.butter],
      [7, 17, -38, 3.4, IC.mint],
    ];
    for (const [x, y, z, r, col] of balls) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(r, 48, 32), candy(lin(col), env, { roughness: 0.22, env: 0.9, emissive: lin(col), emissiveIntensity: 0.22 }));
      b.position.set(x, y, z);
      g.add(b);
    }
    // lights
    this.key = new THREE.SpotLight(lin('#FFF3EA'), LIGHT.key, 60, 0.42, 1, 2);
    this.key.position.set(-8, 13, 11);
    this.key.target.position.set(0, 2.2, 0);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    this.key.shadow.bias = -0.0004;
    this.key.shadow.radius = 4;
    g.add(this.key, this.key.target);
    this.rim = new THREE.SpotLight(lin(IC.pink), LIGHT.rim, 50, 0.5, 0.8, 2);
    this.rim.position.set(9, 8, -9);
    this.rim.target.position.set(0, 2.6, 0);
    g.add(this.rim, this.rim.target);
    this.kick = new THREE.SpotLight(lin(IC.mint), LIGHT.kick, 50, 0.5, 0.8, 2);
    this.kick.position.set(-10, 5, -7);
    this.kick.target.position.set(0, 2.6, 0);
    g.add(this.kick, this.kick.target);
    this.fill = new THREE.HemisphereLight(lin('#FFC4E2'), lin('#5A2A63'), LIGHT.fill);
    g.add(this.fill);

    // the door the verse opens through (hinged on its left)
    if (o.door !== false) {
      const D = DOOR;
      this.door.position.set(D.x - D.w / 2, 0, D.z);
      this.door.add(this.doorLeaf);
      const frameShape = new THREE.Shape();
      const fw = D.w;
      const fh = D.h;
      const bw = 0.35;
      frameShape.moveTo(0, 0);
      frameShape.lineTo(fw, 0);
      frameShape.lineTo(fw, fh);
      frameShape.lineTo(0, fh);
      frameShape.lineTo(0, 0);
      const hole = new THREE.Path();
      hole.moveTo(bw, bw);
      hole.lineTo(bw, fh - bw);
      hole.lineTo(fw - bw, fh - bw);
      hole.lineTo(fw - bw, bw);
      hole.lineTo(bw, bw);
      frameShape.holes.push(hole);
      const frame = new THREE.Mesh(new THREE.ExtrudeGeometry(frameShape, { depth: 0.3, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 3 }), chrome(env, { roughness: 0.3, color: 0xdde3ea }));
      frame.position.z = -0.15;
      this.doorLeaf.add(frame);
      // frosted glass: transmission with a rough surface (the candy set glows through, blurred)
      const glass = new THREE.Mesh(
        new THREE.PlaneGeometry(fw - 2 * bw, fh - 2 * bw),
        new THREE.MeshPhysicalMaterial({ color: lin('#F4F8FF'), roughness: 0.22, transmission: 1, thickness: 0.2, ior: 1.5, envMap: env, envMapIntensity: 0.8, specularIntensity: 1 }),
      );
      glass.position.set(fw / 2, fh / 2, 0);
      this.doorLeaf.add(glass);
      // the sticker on the glass
      const st = new THREE.Mesh(new THREE.PlaneGeometry(2.9, (2.9 * 520) / 1024), new THREE.MeshPhysicalMaterial({ map: (() => { const t = new THREE.CanvasTexture(stickerCanvas()); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; })(), transparent: true, roughness: 0.35, clearcoat: 0.8, envMap: env, envMapIntensity: 0.4 }));
      st.position.set(fw / 2, fh * 0.48, 0.02);
      this.doorLeaf.add(st);
      // the handle (a chrome bar, right side)
      const bar = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 3.4, 6, 16), chrome(env, { roughness: 0.08 }));
      bar.position.set(fw - 0.9, fh * 0.5, 0.42);
      const stand = new THREE.CylinderGeometry(0.07, 0.07, 0.4, 12);
      for (const dy of [-1.6, 1.6]) {
        const s = new THREE.Mesh(stand, bar.material as THREE.Material);
        s.rotation.x = Math.PI / 2;
        s.position.set(fw - 0.9, fh * 0.5 + dy, 0.22);
        this.doorLeaf.add(s);
      }
      this.doorLeaf.add(bar);
      g.add(this.door);
    }
    this.ready = this.mink.ready;
  }

  /** pose the set for one sub-frame (open = 0 closed … 1 swung fully open) */
  update(t: number, o: { open?: number; door?: boolean } = {}) {
    this.dust.mat.uniforms.uTime.value = t;
    this.bokeh.mat.uniforms.uTime.value = t;
    this.door.visible = o.door ?? false;
    // the door swings toward the camera, around its left hinge
    this.doorLeaf.rotation.y = -(o.open ?? 0) * 1.9;
  }
}
