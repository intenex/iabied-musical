import * as THREE from 'three';
import { QZ } from '../palette.ts';
import { V1 } from '../copy.ts';
import { phys, chromeM } from './v1-props.ts';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { loadCanvasFonts, CF } from '../../../heroes/ic-studio.ts';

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
/**
 * the speaker's front panel round the light (sweep 7, Lens B: it was a flat grey card behind a glass dome), in real mm:
 * bead-blasted black plastic (`grain` mm); the grille's perforations (hole radius, pitch) in a field below and left of
 * the light (`grille`: its edge x, y and corner radius); the silk-screened legend left of the bezel (`legend`: cap
 * height, its right edge's gap to the bezel, ink grey); the lit chip's green spill on the panel round the bezel (`spill`
 * radius, strength)
 */
const PANEL = {
  grain: 0.035,
  holeR: 0.42,
  pitch: 1.25,
  grille: { x: -1.4, y: -3.4, r: 1.2 },
  legend: { cap: 0.62, gap: 1.0, ink: 0.5 },
  spill: { r: 1.5, k: 0.02 },
};
/** where the macro set lives (world), well out of every other shot */
export const MACRO_AT = new THREE.Vector3(0, -40, 0);

export class LedMacro {
  readonly group = new THREE.Group();
  private chipMat: THREE.MeshStandardMaterial;
  private glowMat: THREE.MeshBasicMaterial;
  private inner: THREE.PointLight;
  private panelGlow!: { value: number };
  private legendTex!: { value: THREE.Texture };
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
    const panelMat = phys(env, { color: 0x1d1e21, roughness: 0.62, env: 0.25 });
    this.panelGlow = { value: 0 };
    this.legendTex = { value: legendTexture() };
    const legendW = PANEL.legend.cap * 4.6;
    panelMat.onBeforeCompile = (sh) => {
      sh.uniforms.uPanelGlow = this.panelGlow;
      sh.uniforms.uLegend = this.legendTex;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vPm;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>\nvPm = position / ${K.toFixed(5)};`);
      sh.fragmentShader = sh.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec3 vPm; uniform float uPanelGlow; uniform sampler2D uLegend;
          float ph(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float pn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
            return mix(mix(ph(i), ph(i + vec2(1, 0)), f.x), mix(ph(i + vec2(0, 1)), ph(i + vec2(1, 1)), f.x), f.y); }
          // the grille: a hex lattice of round holes; only holes whose centre lies in the field (a quadrant below-left of
          // the light with a rounded corner at grille.x, y) are punched, so the field's edge is whole holes. Returns the
          // distance (mm) to the nearest hole's edge (< 0 inside it), or 9 off the field
          float grilleD(vec2 m){
            vec2 b = vec2(${PANEL.pitch.toFixed(3)}, ${(PANEL.pitch * Math.sqrt(3)).toFixed(3)});
            vec2 c1 = (floor(m / b) + 0.5) * b;
            vec2 c2 = (floor((m - 0.5 * b) / b) + 0.5) * b + 0.5 * b;
            vec2 c = dot(m - c1, m - c1) < dot(m - c2, m - c2) ? c1 : c2;
            vec2 g = vec2(${PANEL.grille.x.toFixed(2)}, ${PANEL.grille.y.toFixed(2)}) - ${PANEL.grille.r.toFixed(2)};
            if (length(max(c - g, 0.0)) > ${(PANEL.grille.r - PANEL.holeR).toFixed(2)}) return 9.0;
            return length(m - c) - ${PANEL.holeR.toFixed(3)};
          }`,
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          // the front face only (the extrusion's sides keep the plain plastic)
          float pFront = step(1.9, vPm.z);
          vec2 pm = vPm.xy;
          float pfw = max(fwidth(pm.x), fwidth(pm.y));
          // bead-blasted plastic: a fine tooth, a faint mottle from the mould
          float tooth = pn(pm / ${PANEL.grain.toFixed(3)}) * (1.0 - smoothstep(0.01, 0.03, pfw));
          diffuseColor.rgb *= mix(1.0, 0.9 + 0.2 * pn(pm * 0.7) + 0.08 * (tooth - 0.5), pFront);
          float gd = grilleD(pm);
          float hole = (1.0 - smoothstep(-pfw, pfw, gd)) * pFront;
          // through a hole: the speaker's dark cloth behind, a little lighter at the hole's lower lip
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.006, 0.006, 0.007), hole);
          // the legend, silk-screened left of the bezel, its right edge ${PANEL.legend.gap} mm from the bezel
          vec2 lu = vec2((pm.x + ${(2.4 + PANEL.legend.gap).toFixed(2)}) / ${legendW.toFixed(3)} + 1.0, 0.5 + pm.y / ${(PANEL.legend.cap * 1.6).toFixed(3)});
          // (sampled outside any branch: inside one its mip level was undefined and the whole box showed as a pale card)
          float inBox = step(0.0, lu.x) * step(lu.x, 1.0) * step(0.0, lu.y) * step(lu.y, 1.0);
          float ink = texture2D(uLegend, clamp(lu, 0.0, 1.0)).a * inBox * pFront;
          ink *= 0.85 + 0.15 * pn(pm * 40.0);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${PANEL.legend.ink.toFixed(2)}), ink);`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
          roughnessFactor = mix(roughnessFactor, 0.45, ink);
          roughnessFactor = mix(roughnessFactor, 1.0, hole);`,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
          {
            // the holes' chamfered lips catch the key; the tooth breaks up the plastic's sheen; the ink stands proud
            float hgt = (-0.06 * smoothstep(0.08, -0.04, gd) + 0.004 * tooth + 0.006 * ink) * pFront * ${K.toFixed(5)};
            vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition);
            vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx);
            float det = dot(dpx, r1);
            vec3 grad = sign(det) * (dFdx(hgt) * r1 + dFdy(hgt) * r2);
            normal = normalize(abs(det) * normal - grad);
          }`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          {
            // the lit chip's green on the panel round the bezel, falling off with distance (none down the holes)
            float r = length(pm);
            float sp = exp(-pow(max(0.0, r - 2.3) / ${PANEL.spill.r.toFixed(2)}, 2.0)) * step(2.3, r);
            totalEmissiveRadiance += vec3(${new THREE.Color(QZ.led).r.toFixed(3)}, ${new THREE.Color(QZ.led).g.toFixed(3)}, ${new THREE.Color(QZ.led).b.toFixed(3)}) * uPanelGlow * sp * (1.0 - hole) * pFront;
          }`,
        );
    };
    const panel = new THREE.Mesh(new THREE.ExtrudeGeometry(panelShape, { depth: 2 * K, bevelEnabled: false, curveSegments: 48 }), panelMat);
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
    this.panelGlow.value = PANEL.spill.k * g;
  }

  /** the legend is drawn in the constructor: load the canvas fonts first (the section's async setup) */
  static async fonts() {
    await loadCanvasFonts();
  }

  anchor(name: string, out = new THREE.Vector3()) {
    this.group.updateMatrixWorld(true);
    return this.anchors[name].getWorldPosition(out);
  }
}

/** the legend's ink (alpha), right-aligned in its box: V1.ledLegend in the panel's stencil sans */
function legendTexture() {
  const W = 1024;
  const H = Math.round(W / 4.6 * 1.6);
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#fff';
  const capBox = { x: 0, y: H * (0.5 - 0.5 / 1.6), w: W, h: H / 1.6 };
  drawFitted(c, fitText(c, V1.ledLegend, capBox, { id: 'quiz/v1/led-legend', family: CF.sans, weight: 500, maxSize: capBox.h * 1.35, minSize: 10, upper: true, tracking: 0.16, align: 'right', padding: 0 }));
  const t = new THREE.CanvasTexture(cv);
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}
