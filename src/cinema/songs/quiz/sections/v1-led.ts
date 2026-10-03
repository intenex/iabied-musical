import * as THREE from 'three';
import { QZ } from '../palette.ts';
import { phys, chromeM } from './v1-props.ts';

/**
 * THE POWER LIGHT, MACRO (builder B, verse 1 shot S3 "…a tiny power light"):
 * the speaker's 3 mm green LED seen up close, the way an engineer's loupe
 * sees it: a water-clear epoxy dome poking through the speaker's front panel
 * in its chrome bezel; inside, the two lead posts, the silver reflector cup
 * on the cathode post, the glowing chip in the cup and the hair-thin gold bond
 * wire arching from the chip to the other post.
 *
 * Built at MACRO_SCALE × real size, on its own away from the studio (below the
 * deck, in the dark) with its own lights, so the camera's near plane and depth
 * of field behave; show it only during the macro shot.
 *
 *   const m = new LedMacro(env);  ctx.group.add(m.group);  m.group.position.copy(MACRO_AT)
 *   m.update({ show, glow })      glow: the chip's brightness (ledSignal)
 *   m.anchor('chip' | 'dome' | 'cup' | 'wire' | 'panel', out?)
 */
export const MACRO_SCALE = 20;
/** where the macro set lives (world), well out of every other shot */
export const MACRO_AT = new THREE.Vector3(0, -40, 0);

export class LedMacro {
  readonly group = new THREE.Group();
  private chipMat: THREE.MeshStandardMaterial;
  private glowMat: THREE.MeshBasicMaterial;
  private inner: THREE.PointLight;
  private anchors: Record<string, THREE.Object3D> = {};
  readonly lights: THREE.Light[] = [];

  constructor(env: THREE.Texture) {
    const K = MACRO_SCALE / 1000; // metres per real millimetre
    const G = this.group;
    const chrome = chromeM(env, 0.1);
    const silver = phys(env, { color: 0xe8e8ec, metalness: 1, roughness: 0.18, env: 1.3 });
    const gold = phys(env, { color: 0xffc35a, metalness: 1, roughness: 0.25, env: 1.2 });
    // ---- the speaker's front panel (fine-textured black plastic) with the hole
    const panelShape = new THREE.Shape();
    panelShape.moveTo(-30 * K, -18 * K);
    panelShape.lineTo(30 * K, -18 * K);
    panelShape.lineTo(30 * K, 18 * K);
    panelShape.lineTo(-30 * K, 18 * K);
    const hole = new THREE.Path();
    hole.absarc(0, 0, 1.85 * K, 0, Math.PI * 2, true);
    panelShape.holes.push(hole);
    const panel = new THREE.Mesh(new THREE.ExtrudeGeometry(panelShape, { depth: 2 * K, bevelEnabled: false, curveSegments: 48 }), phys(env, { color: 0x1d1e21, roughness: 0.7, env: 0.2 }));
    panel.position.z = -2 * K;
    G.add(panel);
    // the chrome bezel ring round the light
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(2.05 * K, 0.32 * K, 16, 64), chrome);
    bezel.position.z = 0.2 * K;
    G.add(bezel);
    // ---- the epoxy body: a 3 mm cylinder with a domed top, axis along +z, the dome 3.6 mm proud of the panel
    const R = 1.5 * K;
    const prof: THREE.Vector2[] = [];
    prof.push(new THREE.Vector2(0, -4 * K));
    prof.push(new THREE.Vector2(R * 1.15, -4 * K)); // the flange
    prof.push(new THREE.Vector2(R * 1.15, -3.4 * K));
    prof.push(new THREE.Vector2(R, -3.3 * K));
    prof.push(new THREE.Vector2(R, 2.1 * K));
    for (let i = 1; i <= 16; i++) {
      const a = (i / 16) * (Math.PI / 2);
      prof.push(new THREE.Vector2(R * Math.cos(a), 2.1 * K + R * Math.sin(a)));
    }
    const lathe = new THREE.LatheGeometry(prof, 64);
    lathe.rotateX(Math.PI / 2); // the lathe's y axis → +z
    const epoxy = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(0x000000), roughness: 0.03, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.01, transparent: true, opacity: 1, depthWrite: false, side: THREE.FrontSide, blending: THREE.AdditiveBlending });
    epoxy.envMap = env;
    epoxy.envMapIntensity = 0.7;
    // (additive and black: the clear epoxy shows only its reflections and a faint green tint, the parts read through it)
    const dome = new THREE.Mesh(lathe, epoxy);
    dome.renderOrder = 5;
    G.add(dome);
    // a faint green glow filling the epoxy (light scattering inside it)
    this.glowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(QZ.led), transparent: true, opacity: 0.018, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.BackSide });
    const glow = new THREE.Mesh(lathe.clone().scale(0.97, 0.97, 0.99), this.glowMat);
    glow.renderOrder = 4;
    G.add(glow);
    // ---- inside: the two lead posts (the anode post and the cathode anvil), the cup, the chip, the wire
    const post = (x: number, w: number, top: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.5 * K, top + 4 * K), silver);
      m.position.set(x, 0, (top - 4 * K) / 2);
      G.add(m);
      return m;
    };
    post(-0.65 * K, 0.55 * K, -0.6 * K); // the anode post (the thin one)
    post(0.55 * K, 0.9 * K, -1.2 * K); // the cathode anvil
    // the reflector cup on the anvil: a polished silver bowl
    const cupG = new THREE.LatheGeometry(
      [new THREE.Vector2(0, 0), new THREE.Vector2(0.45 * K, 0), new THREE.Vector2(0.62 * K, 0.08 * K), new THREE.Vector2(0.95 * K, 0.7 * K), new THREE.Vector2(1.0 * K, 0.75 * K)],
      48,
    );
    cupG.rotateX(Math.PI / 2);
    const cup = new THREE.Mesh(cupG, silver);
    (cup.material as THREE.Material).side = THREE.DoubleSide;
    cup.position.set(0.5 * K, 0, -1.2 * K);
    G.add(cup);
    // the chip: a tiny glowing die in the bottom of the cup
    this.chipMat = new THREE.MeshStandardMaterial({ color: 0x103018, emissive: new THREE.Color(QZ.led), emissiveIntensity: 9, roughness: 0.3 });
    const chip = new THREE.Mesh(new THREE.BoxGeometry(0.3 * K, 0.3 * K, 0.16 * K), this.chipMat);
    chip.position.set(0.5 * K, 0, -1.2 * K + 0.1 * K);
    G.add(chip);
    // the gold bond wire: from the chip's top, arching over to the anode post
    const wire = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.5 * K, 0, -1.2 * K + 0.18 * K),
      new THREE.Vector3(0.3 * K, 0, -0.25 * K),
      new THREE.Vector3(-0.25 * K, 0, 0.05 * K),
      new THREE.Vector3(-0.6 * K, 0, -0.55 * K),
    ]);
    G.add(new THREE.Mesh(new THREE.TubeGeometry(wire, 48, 0.025 * K, 6, false), gold));
    // ---- lights: the chip's own glow, a cool key from the upper left, a warm rim from behind (studio spill)
    this.inner = new THREE.PointLight(new THREE.Color(QZ.led), 0.02, 6 * K, 2);
    this.inner.position.set(0.5 * K, 0, -0.9 * K);
    G.add(this.inner);
    const key = new THREE.SpotLight(0xe8eeff, 3.5, 0, 0.5, 0.6, 1.5);
    key.position.set(0.05, 0.3, 0.32);
    key.target.position.set(0, 0, 0);
    G.add(key, key.target);
    const rim = new THREE.SpotLight(0xffc890, 2.5, 0, 0.6, 0.6, 1.5);
    rim.position.set(0.25, 0.12, -0.05);
    rim.target.position.set(0, 0, 0.02);
    G.add(rim, rim.target);
    this.lights.push(this.inner, key, rim);
    const mk = (name: string, x: number, y: number, z: number) => {
      const o = new THREE.Object3D();
      o.position.set(x, y, z);
      G.add(o);
      this.anchors[name] = o;
    };
    mk('chip', 0.5 * K, 0, -1.1 * K);
    mk('cup', 0.5 * K, 0.9 * K, -0.6 * K);
    mk('dome', -0.9 * K, 1.0 * K, 3.0 * K);
    mk('wire', -0.25 * K, 0, 0.05 * K);
    mk('panel', 0, 0, 0);
    mk('tip', 0, 0, 3.6 * K);
  }

  update(o: { show: boolean; glow?: number }) {
    this.group.visible = o.show;
    const g = o.glow ?? 1;
    this.chipMat.emissiveIntensity = 9 * g;
    this.glowMat.opacity = 0.018 * g;
    this.inner.intensity = 0.02 * g;
  }

  anchor(name: string, out = new THREE.Vector3()) {
    this.group.updateMatrixWorld(true);
    return this.anchors[name].getWorldPosition(out);
  }
}
