import * as THREE from 'three';
import { KITCHEN, PROP_REST, TABLE, type PropName } from './set-layout.ts';
import { glowMat, type SetKit } from './set-kit.ts';
import { letterFront, letterBack, laptopScreen, phoneScreen, cartonLabel, sandwichFace } from './set-tex.ts';
import { PAL } from './set-room.ts';

/**
 * THE PROPS. Each is a group (`obj`) whose origin is its natural base (where it
 * stands on a surface), with a GRIP: the frame a hand holds it by, in the
 * prop's own space and in the characters' hand-space axes (+Z toward the
 * fingertips, +Y the back of the hand, +X the thumb side of a right hand; the
 * left hand is the mirror image). While a character holds a prop, set.hold()
 * puts the grip frame where the hand's grip is: obj = gripWorld · grip⁻¹.
 * The grips are live matrices: look-toy may overwrite them at runtime
 * (set.prop(name).grip.copy(...)).
 *
 *   letter   the Galvanic offer (A4); facedown shows its blank back
 *   box      June's desk box: open flaps, a snake plant, a photo, a pen mug, a stapler (grip + grip2: two hands)
 *   glass    Felix's tumbler of water (two-thirds full): the ice cube floats and shrinks with `icecube`
 *   phone    face-down slab; screen glow when `phone up`
 *   mug      Felix's (terracotta), mug2 June's (white)
 *   sandwich half a sandwich (on its plate)
 *   carton   the vanilla carton, lid off, the spoon stuck in it during scene 05
 *   spoon    a dessertspoon (June's game-show microphone)
 *   kettle   a teal stovetop whistling kettle; steam wisps on hiss / shriek
 *   laptop   June's: lid open with the screen lit (on), shut (closed), dimmed (dim)
 */

export interface PropRig {
  name: string;
  obj: THREE.Group;
  /** the grip frame in prop space (hand-space axes) */
  grip: THREE.Matrix4;
  /** a second grip (the box's left hand) */
  grip2?: THREE.Matrix4;
}

export interface PropParts {
  props: Record<string, PropRig>;
  /** the ice cube, the water body (transmissive, with the glass's base), the meniscus ring, the glass's contact
   *  shadow (hide it while held) and the lamp's caustic beside it (a world-space mesh the set places) */
  ice: THREE.Mesh;
  water: THREE.Mesh;
  waterTop: THREE.Mesh;
  glassShadow: THREE.Mesh;
  caustic: THREE.Mesh;
  /** the laptop lid pivot (rotation.x: 0 shut, LID_OPEN open) and its screen */
  lid: THREE.Group;
  laptopScreen: THREE.Mesh;
  laptopScreenMat: THREE.MeshBasicMaterial;
  /** the phone's screen, and the soft glow round it (a billboard: it reads as lit seen edge-on too; the set sets its
   *  opacity with the screen) */
  phoneScreen: THREE.Mesh;
  phoneScreenMat: THREE.MeshBasicMaterial;
  phoneGlow: THREE.Sprite;
  /** the letter's two faces */
  letterFace: THREE.Mesh;
  /** steam above the kettle's spout (shader-driven) and the whistle cap */
  steam: THREE.Mesh;
  steamU: { uTime: { value: number }; uAmt: { value: number }; uJet: { value: number } };
  spout: THREE.Vector3;
  /** a trivet for the kettle on the table */
  trivet: THREE.Object3D;
  /** the plate under the sandwich */
  plate: THREE.Object3D;
  /** where the spoon sits in the carton (carton space) */
  spoonInCarton: THREE.Matrix4;
  /** the drink's surface in Felix's mug and in June's: coffee, then tea from scene 16 (the set swaps the colour) */
  tea: THREE.Mesh;
  tea2: THREE.Mesh;
}

/** Felix's tumbler (m): height, outer radii at the lip and the foot, wall, the thick base, the water line
 *  (two-thirds of the inside), the lip's rounding, the ice cube at full size */
export const GLASS = { h: 0.115, rTop: 0.0385, rBot: 0.0335, wall: 0.0032, base: 0.014, level: 0.081, lip: 0.0018, ice: 0.027 };

/** the sandwich plate's radius (m) */
export const PLATE_R = 0.096;

/** a soft round alpha falloff (white centre to black edge) for decals: `core` = the solid share of the radius */
function radialAlpha(core: number) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, '#fff');
  gr.addColorStop(core, '#fff');
  gr.addColorStop(1, '#000');
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  return t;
}

/** the laptop lid's open angle (rad from shut) */
export const LID_OPEN = 1.92;

/** a basis matrix from axis vectors and an origin */
function frame(x: THREE.Vector3, y: THREE.Vector3, z: THREE.Vector3, o: THREE.Vector3) {
  return new THREE.Matrix4().makeBasis(x.normalize(), y.normalize(), z.normalize()).setPosition(o);
}
/** a right-handed frame from Y (back of hand) and an approximate Z (fingertips) */
function gripFrame(y: THREE.Vector3, zApprox: THREE.Vector3, o: THREE.Vector3) {
  const Y = y.clone().normalize();
  const Z = zApprox.clone().addScaledVector(Y, -zApprox.dot(Y)).normalize();
  const X = new THREE.Vector3().crossVectors(Y, Z).normalize();
  return frame(X, Y, Z, o);
}
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export function buildProps(kit: SetKit): PropParts {
  const V = kit.V.bind(kit);
  const props: Record<string, PropRig> = {};
  const rig = (name: string, grip: THREE.Matrix4, grip2?: THREE.Matrix4) => {
    const obj = new THREE.Group();
    obj.name = `prop-${name}`;
    props[name] = { name, obj, grip, grip2 };
    return obj;
  };

  // ---------------------------------------------------------------- the letter (page in local XY, front +z; laid flat by its rest rotation)
  const LW = 0.21, LH = 0.297;
  const letter = rig('letter', frame(v3(1, 0, 0), v3(0, 0, -1), v3(0, 1, 0), v3(LW / 2 - 0.03, 0.035, 0)));
  const lg = new THREE.PlaneGeometry(LW, LH, 10, 14);
  lg.translate(0, LH / 2, 0);
  {
    const p = lg.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i);
      // the edges curl up a touch, and the memory of a tri-fold (never below the page's plane, so it never dips into the table)
      p.setZ(i, 0.004 * (x / (LW / 2)) ** 2 + 0.0018 * Math.abs(Math.sin((y / LH) * Math.PI * 3)));
    }
    lg.computeVertexNormals();
  }
  const paperOpts = { rough: 0.8, sheen: 0.1, coat: 0, wrap: 0.5, sss: [0.9, 0.85, 0.75] as [number, number, number], speckle: 0, envI: 0.25 };
  const letterFace = kit.add(lg, V({ color: 0xffffff, map: letterFront(), ...paperOpts }), letter, [0, 0, 0.0004], [0, 0, 0], { cast: true });
  const lb = lg.clone();
  kit.add(lb, V({ color: 0xffffff, map: letterBack(), ...paperOpts, side: THREE.BackSide }), letter, [0, 0, 0.0], [0, 0, 0], { cast: false });

  // ---------------------------------------------------------------- June's desk box
  /**
   * the snake plant in June's box: its pot's place across the box (z, m; + is the carrier's side) and its leaves' lean away
   * from her (rad). At z 0.03 and upright the leaves rose in front of her mouth and chin as she carried it in (01 at
   * 3.1-3.5, in the establish and the pack's walk: critic r11)
   */
  const BOX_PLANT = { z: -0.055, lean: 0.3 };
  // a banker's-box size (0.36 m across the walls): a 0.40 m toy arm carries it and sets it down with both forearms outside it
  const BW = 0.353, BH = 0.22, BD = 0.28, Tk = 0.007;
  /** the side grips' offset out from the walls' outer faces (the hand's palm on the face, not in the hand hole) */
  const BOX_GRIP_OUT = 0.026;
  // two hands on the sides, thumbs up, fingers running along -Z (the box's +Z face toward the carrier) — look-toy's grips
  const gx = BW / 2 + Tk / 2 + BOX_GRIP_OUT;
  const box = rig('box', gripFrame(v3(1, 0, 0), v3(0, -0.35, -1), v3(gx, BH * 0.55, 0)), gripFrame(v3(-1, 0, 0), v3(0, -0.35, -1), v3(-gx, BH * 0.55, 0)));
  {
    const kraft = V({ color: 0xb88e62, rough: 0.85, sheen: 0.15, coat: 0, wrap: 0.25, speckle: 0.08, envI: 0.15 });
    const kraftIn = V({ color: 0xa87f55, rough: 0.9, sheen: 0.1, coat: 0, wrap: 0.25, speckle: 0.08, envI: 0.1 });
    kit.add(kit.RB(BW, Tk, BD, 0.002), kraft, box, [0, Tk / 2, 0]);
    kit.add(kit.RB(BW, BH, Tk, 0.002), kraft, box, [0, BH / 2, BD / 2]);
    kit.add(kit.RB(BW, BH, Tk, 0.002), kraft, box, [0, BH / 2, -BD / 2]);
    kit.add(kit.RB(Tk, BH, BD, 0.002), kraft, box, [BW / 2, BH / 2, 0]);
    kit.add(kit.RB(Tk, BH, BD, 0.002), kraft, box, [-BW / 2, BH / 2, 0]);
    // inside faces read darker
    kit.add(new THREE.PlaneGeometry(BW - 0.02, BD - 0.02), kraftIn, box, [0, Tk + 0.001, 0], [-Math.PI / 2, 0, 0], { cast: false });
    // hand holes on the sides
    for (const s of [-1, 1]) kit.add(kit.RB(0.002, 0.03, 0.1, 0.012), V({ color: 0x3a2a1e, rough: 0.9 }), box, [s * (BW / 2 + 0.003), BH * 0.78, 0], [0, 0, 0], { cast: false });
    // open flaps
    const flap = (x: number, z: number, w: number, d: number, rx: number, rz: number) => kit.add(kit.RB(w, Tk, d, 0.002), kraft, box, [x, BH, z], [rx, 0, rz]);
    flap(0, BD / 2 + 0.06, BW, 0.13, 0.75, 0);
    flap(0, -BD / 2 - 0.055, BW, 0.12, -0.95, 0);
    flap(BW / 2 + 0.06, 0, 0.13, BD, 0, -1.1);
    flap(-BW / 2 - 0.05, 0, 0.11, BD, 0, 0.8);
    // packing tape across a flap
    kit.add(kit.RB(0.05, 0.002, 0.13, 0.001), V({ color: 0xb89a6a, rough: 0.55, coat: 0.2 }), box, [0.05, BH + 0.06 * Math.sin(0.75), BD / 2 + 0.06], [0.75, 0, 0], { cast: false });
    // the desk plant: a snake plant in a white pot, poking out (at the box's far side, its leaves leaning away from the
    // carrier: BOX_PLANT)
    const potM = V({ color: 0xf4f0e8, rough: 0.4, coat: 0.4 });
    kit.add(new THREE.CylinderGeometry(0.07, 0.058, 0.13, 32), potM, box, [-0.08, 0.075, BOX_PLANT.z]);
    const snake = V({ color: 0x4f8a52, rough: 0.5, sheen: 0.3, coat: 0.25, wrap: 0.35, sss: [0.5, 0.85, 0.35] });
    const edge = V({ color: 0xc8c46a, rough: 0.5, sheen: 0.3, coat: 0.2 });
    const leaves = new THREE.Group();
    leaves.position.set(-0.08, 0.14, BOX_PLANT.z);
    leaves.rotation.x = -BOX_PLANT.lean;
    box.add(leaves);
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9;
      const h = 0.2 + (i % 3) * 0.06;
      const l = kit.add(new THREE.CapsuleGeometry(0.02, h, 6, 16), i % 2 ? snake : snake, leaves, [Math.cos(a) * 0.022, 0.01 + h / 2, Math.sin(a) * 0.022], [Math.sin(a) * 0.2, a, Math.cos(a) * 0.2]);
      l.scale.set(1, 1, 0.3);
      void edge;
    }
    // a framed photo tilting out, a mug of pens, a stapler, a notebook
    kit.add(kit.RB(0.13, 0.17, 0.012, 0.004), V({ color: 0x2f5a6e, rough: 0.4, coat: 0.3 }), box, [0.1, 0.2, -0.09], [-0.32, 0.2, 0]);
    kit.add(new THREE.CylinderGeometry(0.04, 0.04, 0.11, 24), V({ color: 0x46695a, rough: 0.4, coat: 0.4 }), box, [0.12, 0.06, 0.07]);
    for (let i = 0; i < 4; i++) kit.add(new THREE.CylinderGeometry(0.005, 0.005, 0.15, 8), V({ color: [0xe0563a, 0x2f5bd8, 0x1b1d22, 0xf2c230][i], rough: 0.4, coat: 0.4 }), box, [0.12 + (i - 1.5) * 0.012, 0.15, 0.07 + (i % 2) * 0.012], [0.12 * (i - 1.5), 0, 0.1 * (i - 1.5)]);
    kit.add(kit.RB(0.06, 0.05, 0.16, 0.015), V({ color: 0x22262e, rough: 0.5, coat: 0.4 }), box, [0.02, 0.2, -0.03], [0.6, 0.3, 0.2]);
  }

  // ---------------------------------------------------------------- Felix's glass of water with the ice cube
  // a heavy tumbler: an open top with a rounded lip, a thick base, a slight taper to the foot. Below the water
  // line glass and water are ONE transmissive body (real refraction of the table and the room behind, a faint
  // aqua tint, the meniscus climbing the wall); the glass is a clear shell over it (fresnel edges, the lip
  // catching the lamp); the ice cube is a frosted floater the water refracts (set.ts shrinks it with `icecube`)
  const G = GLASS;
  const glass = rig('glass', gripFrame(v3(1, 0, 0), v3(0, 0, -1), v3(0, G.h * 0.48, 0)));
  const rOut = (y: number) => G.rBot + (G.rTop - G.rBot) * (y / G.h);
  const rIn = (y: number) => rOut(y) - G.wall;
  const L = G.level;
  const P2 = (x: number, y: number) => new THREE.Vector2(x, y);
  // the body: the foot, the outer wall up to the water (just inside the shell), the meniscus, the surface
  const bodyProf = [
    P2(0, 0.0004),
    P2(G.rBot - 0.0026, 0.0004),
    P2(rOut(0.002) - 0.0008, 0.0022),
    P2(rOut(0.006) - 0.0006, 0.006),
    P2(rOut(L) - 0.0006, L),
    P2(rIn(L + 0.0026), L + 0.0026),
    P2(rIn(L) - 0.0012, L + 0.0012),
    P2(rIn(L) - 0.0032, L + 0.0003),
    P2(rIn(L) - 0.007, L),
    P2(0, L),
  ];
  const waterM = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 0,
    roughness: 0.03,
    transmission: 1,
    // a modest thickness: the background bends and magnifies without the submerged ice smearing across the glass
    thickness: G.rTop * 0.7,
    ior: 1.34,
    attenuationColor: new THREE.Color(0.74, 0.9, 0.93),
    attenuationDistance: 0.11,
    specularIntensity: 1,
    envMap: kit.env,
    envMapIntensity: 1.2,
  });
  kit.mats.push({ m: waterM, envI: 1.2 });
  const water = kit.add(new THREE.LatheGeometry(bodyProf, 72), waterM, glass, [0, 0, 0], [0, 0, 0], { cast: false, receive: false });
  // the shell: outside up to the lip, the rounded lip, inside down to the thick base's top
  const lipY = G.h - G.lip;
  const shellProf = [
    P2(0, 0),
    P2(G.rBot - 0.0026, 0),
    P2(rOut(0.002), 0.0024),
    P2(rOut(0.006), 0.006),
    P2(rOut(lipY), lipY),
    P2(rOut(G.h) - G.wall * 0.18, G.h - 0.0003),
    P2(rOut(G.h) - G.wall * 0.5, G.h),
    P2(rIn(G.h) + G.wall * 0.18, G.h - 0.0003),
    P2(rIn(lipY), lipY),
    P2(rIn(G.base + 0.004), G.base + 0.004),
    P2(rIn(G.base) - 0.0035, G.base + 0.0005),
    P2(0, G.base),
  ];
  const shellGeo = new THREE.LatheGeometry(shellProf, 72);
  const shellMat = (side: THREE.Side) => {
    const m = new THREE.MeshPhysicalMaterial({ color: 0xf2f8ff, metalness: 0, roughness: 0.02, ior: 1.5, specularIntensity: 1, clearcoat: 0.6, clearcoatRoughness: 0.02, transparent: true, opacity: 0.05, depthWrite: false, side, envMap: kit.env, envMapIntensity: 1.6 });
    // clear glass: nearly invisible face-on, its edges and the lip dense where you look along the surface
    m.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace(
        '#include <opaque_fragment>',
        'float glassFres = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 2.2);\n diffuseColor.a = clamp(diffuseColor.a + 0.62 * glassFres, 0.0, 0.9);\n#include <opaque_fragment>',
      );
    };
    kit.mats.push({ m, envI: 1.6 });
    return m;
  };
  const back = kit.add(shellGeo, shellMat(THREE.BackSide), glass, [0, 0, 0], [0, 0, 0], { cast: false, receive: false });
  back.renderOrder = 5;
  const front = kit.add(shellGeo, shellMat(THREE.FrontSide), glass, [0, 0, 0], [0, 0, 0], { cast: false, receive: false });
  front.renderOrder = 7;
  // the meniscus line where the water meets the glass: a thin bright ring
  const waterTop = kit.add(new THREE.TorusGeometry(rIn(L + 0.0012) - 0.0006, 0.00075, 8, 72), shellMat(THREE.FrontSide), glass, [0, L + 0.0013, 0], [Math.PI / 2, 0, 0], { cast: false, receive: false });
  waterTop.renderOrder = 6;
  // the ice: opaque frosted vinyl-ice, so the water's transmission sees (and bends) its underwater part
  const iceM = V({ color: 0xc4e0ee, rough: 0.1, sheen: 0.1, coat: 1, coatRough: 0.03, wrap: 0.45, sss: [0.55, 0.8, 1.0], speckle: 0, envI: 1.5 });
  const ice = kit.add(kit.RB(G.ice, G.ice, G.ice, G.ice * 0.24, 4), iceM, glass, [0.004, L, -0.003], [0.18, 0.5, 0.09], { cast: false });
  // grounding: a soft contact shadow under the foot, and the lamp's caustic thrown beside it (set.ts places it)
  const shadow = kit.add(new THREE.CircleGeometry(G.rBot * 1.8, 40), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.26, depthWrite: false, alphaMap: radialAlpha(0.3) }), glass, [0, 0.0006, 0], [-Math.PI / 2, 0, 0], { cast: false, receive: false });
  shadow.renderOrder = 1;
  shadow.userData.fx = true;
  const caustic = new THREE.Mesh(new THREE.CircleGeometry(0.03, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.86, 0.62), transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending, alphaMap: radialAlpha(0.1) }));
  caustic.rotation.x = -Math.PI / 2;
  caustic.renderOrder = 2;
  caustic.name = 'glass-caustic';

  // ---------------------------------------------------------------- Felix's phone (screen on local +y)
  const PW = 0.074, PL = 0.155, PT = 0.009;
  // (its foot tipped up off the palm toward the fingers' roots (the back of the hand 0.25 toward the phone's foot): held
  // flat on the palm, the wrist bent, its foot lay 1.0-1.3 cm into Felix's forearm, 11 at 49-50.1 s; along the phone it
  // didn't clear, its whole length over the wrist; 02's and 12's holds stay clean)
  const phone = rig('phone', gripFrame(v3(0, -1, 0.25), v3(0, 0, -1), v3(0, PT / 2, 0.01)));
  kit.add(kit.RB(PW, PT, PL, 0.004, 3), V({ color: 0x2a2d33, rough: 0.35, coat: 0.6, coatRough: 0.2, envI: 0.5 }), phone, [0, PT / 2, 0]);
  // a case with a camera bump on the back
  kit.add(kit.RB(0.026, 0.003, 0.03, 0.006), V({ color: 0x1b1d22, rough: 0.3, coat: 0.6 }), phone, [-0.018, -0.0012, -0.05], [0, 0, 0], { cast: false });
  const phoneScreenMat = new THREE.MeshBasicMaterial({ map: phoneScreen(), color: new THREE.Color(0.02, 0.02, 0.025) });
  const phoneScreenMesh = kit.add(new THREE.PlaneGeometry(PW - 0.006, PL - 0.008), phoneScreenMat, phone, [0, PT + 0.0004, 0], [-Math.PI / 2, 0, 0], { cast: false, receive: false });
  // the screen's glow: a soft radial billboard just over the screen, added to the light (in a close where the phone is
  // nearly edge-on the screen alone is a thin strip with nothing round it: 11's ending close)
  const phoneGlow = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d')!;
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    for (let i = 0; i <= 8; i++) grad.addColorStop(i / 8, `rgba(255,255,255,${Math.exp(-((i / 8) ** 2) * 4.5) * (1 - i / 8)})`);
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0x9fc0ff, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 }));
    sp.position.set(0, PT + 0.006, 0);
    sp.scale.set(PL, PL, 1);
    sp.name = 'phone-glow';
    sp.renderOrder = 2;
    sp.userData.fx = true;
    phone.add(sp);
    return sp;
  })();

  // ---------------------------------------------------------------- the mugs
  const mug = (name: PropName, col: number) => {
    const g = rig(name, gripFrame(v3(-1, 0, 0), v3(0, 0, 1), v3(0, 0.05, 0)));
    const m = V({ color: col, rough: 0.35, coat: 0.55, coatRough: 0.18, envI: 0.45 });
    const prof = [new THREE.Vector2(0.0, 0), new THREE.Vector2(0.038, 0), new THREE.Vector2(0.042, 0.005), new THREE.Vector2(0.043, 0.096), new THREE.Vector2(0.039, 0.1), new THREE.Vector2(0.037, 0.014), new THREE.Vector2(0, 0.014)];
    kit.add(new THREE.LatheGeometry(prof, 48), m, g);
    kit.add(new THREE.TorusGeometry(0.026, 0.0075, 16, 32, Math.PI * 1.15), m, g, [0.045, 0.052, 0], [0, 0, -Math.PI * 0.57]);
    return g;
  };
  mug('mug', 0xd0674c);
  mug('mug2', 0xf2eee6);
  // coffee in both; both become tea at 5:33 (the set swaps the colours; each surface has its own material)
  const tea = kit.add(new THREE.CircleGeometry(0.036, 32), V({ color: 0x3a2114, rough: 0.15, coat: 0.7, envI: 0.61 }), props.mug.obj, [0, 0.078, 0], [-Math.PI / 2, 0, 0], { cast: false });
  const tea2 = kit.add(new THREE.CircleGeometry(0.036, 32), V({ color: 0x3a2114, rough: 0.15, coat: 0.7, envI: 0.6 }), props.mug2.obj, [0, 0.07, 0], [-Math.PI / 2, 0, 0], { cast: false });

  // ---------------------------------------------------------------- the sandwich and its plate
  const plate = new THREE.Group();
  plate.name = 'prop-plate';
  {
    const pm = V({ color: 0xf4f0e8, rough: 0.3, coat: 0.6, coatRough: 0.15, envI: 0.45 });
    // a side plate (19 cm): room on the table for the glass, the carton and the laptop beside it
    const k = PLATE_R / 0.12;
    const prof = [new THREE.Vector2(0, 0.004), new THREE.Vector2(0.08 * k, 0.004), new THREE.Vector2(0.115 * k, 0.018), new THREE.Vector2(0.12 * k, 0.02), new THREE.Vector2(0.118 * k, 0.022), new THREE.Vector2(0.078 * k, 0.009), new THREE.Vector2(0, 0.009)];
    kit.add(new THREE.LatheGeometry(prof, 56), pm, plate);
    kit.add(new THREE.CylinderGeometry(0.06 * k, 0.062 * k, 0.004, 40), pm, plate, [0, 0.002, 0]);
    // crumbs
    for (let i = 0; i < 6; i++) kit.add(new THREE.SphereGeometry(0.003 + (i % 3) * 0.001, 6, 4), V({ color: 0xc98a4a, rough: 0.8 }), plate, [Math.cos(i * 2.3) * 0.05 * k, 0.011, Math.sin(i * 2.3) * 0.04 * k], [0, 0, 0], { cast: false });
  }
  const sandwich = rig('sandwich', gripFrame(v3(0, 1, 0), v3(1, 0, 0), v3(0, 0.025, 0)));
  {
    // half a sandwich: a triangular stack, cut face showing the layers
    const tri = new THREE.Shape();
    tri.moveTo(-0.055, -0.05);
    tri.lineTo(0.055, -0.05);
    tri.lineTo(-0.055, 0.06);
    tri.closePath();
    const layer = (y: number, h: number, col: number, scale = 1, wob = 0) => {
      const g = new THREE.ExtrudeGeometry(tri, { depth: h - 0.004, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.002, bevelSegments: 2, curveSegments: 2 });
      g.rotateX(-Math.PI / 2);
      g.scale(scale, 1, scale);
      const m = kit.add(g, V({ color: col, rough: 0.7, sheen: 0.4, speckle: 0.12, wrap: 0.35 }), sandwich, [0, y + 0.002, 0], [0, wob, 0]);
      return m;
    };
    layer(0, 0.016, 0xe8c88f);
    layer(0.016, 0.006, 0x7fb24a, 1.08, 0.05);
    layer(0.022, 0.006, 0xe0563a, 1.0, -0.03);
    layer(0.028, 0.005, 0xf2c04a, 1.05, 0.02);
    layer(0.033, 0.016, 0xe8c88f);
    void sandwichFace;
  }

  // ---------------------------------------------------------------- the ice-cream carton and the spoon
  const CR = 0.052, CH = 0.11;
  const carton = rig('carton', gripFrame(v3(1, 0, 0), v3(0, 0, -1), v3(0, CH * 0.45, 0)));
  {
    const lbl = cartonLabel();
    kit.add(new THREE.CylinderGeometry(CR, CR - 0.008, CH, 48, 1, true), V({ color: 0xffffff, map: lbl, rough: 0.45, coat: 0.4, side: THREE.DoubleSide }), carton, [0, CH / 2, 0]);
    kit.add(new THREE.CircleGeometry(CR - 0.008, 40), V({ color: 0xfbf3df, rough: 0.5 }), carton, [0, 0.001, 0], [Math.PI / 2, 0, 0], { cast: false });
    kit.add(new THREE.TorusGeometry(CR - 0.001, 0.0025, 8, 48), V({ color: 0x5b8fd6, rough: 0.4, coat: 0.4 }), carton, [0, CH, 0], [Math.PI / 2, 0, 0]);
    // the ice cream: a soft scooped surface
    const ic = new THREE.SphereGeometry(CR - 0.004, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2);
    const icm = kit.add(ic, V({ color: 0xf6ead0, rough: 0.6, sheen: 0.5, wrap: 0.5, sss: [1, 0.9, 0.7], speckle: 0.06 }), carton, [0, CH - 0.012, 0], [0, 0, 0], { cast: false });
    icm.scale.set(1, 0.25, 1);
    // a scooped dent
    kit.add(new THREE.SphereGeometry(0.02, 20, 12), V({ color: 0xe9d9b8, rough: 0.7, sheen: 0.4 }), carton, [0.012, CH - 0.004, 0.008], [0, 0, 0], { cast: false }).scale.set(1, 0.35, 1);
  }
  // held by the handle's end, the palm 2.5 cm above it (a flat spoon is picked up from above, pinched, so the fingers
  // and the palm stay out of the table as the hand comes down onto it)
  const spoon = rig('spoon', gripFrame(v3(0, 1, 0), v3(0, 0, 1), v3(0, 0.025, -0.035)));
  {
    const inox = V({ color: 0xc8ccd2, rough: 0.22, metal: 0.8, coat: 0.4, coatRough: 0.15, envI: 0.9 });
    // handle along local z (from -0.09 to +0.03), bowl at +0.03..+0.08
    const hg = kit.RB(0.012, 0.004, 0.12, 0.0019);
    kit.add(hg, inox, spoon, [0, 0, -0.03]);
    // the bowl: a solid shallow oval (a toy spoon), with a dished top
    const bowl = kit.add(new THREE.SphereGeometry(0.019, 24, 14), inox, spoon, [0, 0.002, 0.052]);
    bowl.scale.set(0.9, 0.28, 1.35);
    const dish = kit.add(new THREE.SphereGeometry(0.015, 20, 10), V({ color: 0xa9adb4, rough: 0.25, metal: 0.8, coat: 0.4, envI: 0.9 }), spoon, [0, 0.0045, 0.052]);
    dish.scale.set(0.85, 0.12, 1.3);
  }
  // the spoon stuck in the carton (carton space): its bowl down in the ice cream (spoon +z turned to point down and a
  // little back), its handle standing up out of the carton and leaning out over the front (+z), where neither the
  // fingers wrapping the back nor the thumb at the grip height meet it
  const spoonInCarton = new THREE.Matrix4().compose(v3(0, CH + 0.022, 0.022), new THREE.Quaternion().setFromEuler(new THREE.Euler(2.0, 0, 0)), v3(1, 1, 1));

  // ---------------------------------------------------------------- the kettle (teal enamel, black handle, a whistle on the spout)
  // (carried by its top handle with the bar across the palm, in the curled fingers' channel (GRIPS.wrap runs along the
  // hand's X), the back of the hand up and the spout to the little finger's side: the forearm runs square to the arch,
  // clear of its legs, and the fingers show over the bar; with the fingers along the bar the forearm ran out over the
  // near leg, 1.3-1.9 cm into the kettle in 14 at 1.0-1.25 s and 16 at 0.85-1.0 s; with the spout to the thumb's side the
  // hand sat in the arch, 3.9 cm in 14)
  const kettle = rig('kettle', gripFrame(v3(0, 1, 0), v3(0, 0, -1), v3(0, 0.26, 0)));
  const spout = v3(0.15, 0.17, 0);
  let steam: THREE.Mesh;
  const steamU = { uTime: { value: 0 }, uAmt: { value: 0 }, uJet: { value: 0 } };
  {
    const enamel = V({ color: 0x2f8f8a, rough: 0.28, sheen: 0.1, coat: 0.85, coatRough: 0.1, wrap: 0.2, envI: 0.6 });
    const black = V({ color: 0x1b1d22, rough: 0.5, coat: 0.3 });
    // a wide-bottomed whistling kettle: a spline through the silhouette
    const sil = new THREE.SplineCurve([
      new THREE.Vector2(0.094, 0.0),
      new THREE.Vector2(0.106, 0.014),
      new THREE.Vector2(0.108, 0.045),
      new THREE.Vector2(0.1, 0.085),
      new THREE.Vector2(0.083, 0.122),
      new THREE.Vector2(0.058, 0.152),
      new THREE.Vector2(0.036, 0.168),
    ]);
    const prof: THREE.Vector2[] = [new THREE.Vector2(0, 0), ...sil.getPoints(28), new THREE.Vector2(0.03, 0.17), new THREE.Vector2(0, 0.17)];
    kit.add(new THREE.LatheGeometry(prof, 64), enamel, kettle);
    kit.add(new THREE.CylinderGeometry(0.09, 0.092, 0.008, 48), black, kettle, [0, 0.004, 0]);
    // the lid and its knob
    kit.add(new THREE.CylinderGeometry(0.034, 0.036, 0.012, 32), enamel, kettle, [0, 0.172, 0]);
    kit.add(new THREE.SphereGeometry(0.014, 20, 14), black, kettle, [0, 0.185, 0]);
    // the spout: a tapered tube rising to the right, with a whistle cap
    const a = v3(0.075, 0.06, 0), b = spout.clone();
    kit.rod(enamel, kettle, a, b, 0.022, 0.012, 20);
    kit.add(new THREE.CylinderGeometry(0.015, 0.015, 0.03, 20), black, kettle, [b.x + 0.008, b.y + 0.006, 0], [0, 0, -0.9]);
    // the handle arching over the top
    const h = new THREE.TorusGeometry(0.075, 0.011, 14, 40, Math.PI);
    kit.add(h, black, kettle, [0, 0.185, 0], [0, 0, 0]);
    // steam: a soft column of wisps, drawn in a shader (pure function of uTime)
    const sg = new THREE.PlaneGeometry(0.34, 0.55, 1, 1);
    sg.translate(0, 0.27, 0);
    const sm = new THREE.ShaderMaterial({
      uniforms: steamU,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: /* glsl */ `
        uniform float uTime; uniform float uAmt; uniform float uJet; varying vec2 vUv;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
        float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
          return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
        float fbm(vec2 p){ float s=0.0, a=0.5; for(int k=0;k<4;k++){ s+=a*n(p); p*=2.03; a*=0.5; } return s; }
        void main(){
          vec2 p = vUv;
          // billowing puffs: each rises, swells, drifts and thins (a pure function of uTime)
          float speed = mix(0.32, 1.1, uJet);
          float a = 0.0;
          for (int i = 0; i < 7; i++) {
            float fi = float(i);
            float age = fract(uTime * speed + fi / 7.0);
            float seed = floor(uTime * speed + fi / 7.0) * 7.0 + fi;
            float drift = (h(vec2(seed, 1.0)) - 0.5) * 0.5 + (fbm(vec2(age * 2.0, seed)) - 0.5) * 0.4;
            vec2 c = vec2(0.5 + drift * age, mix(0.03, 0.95, pow(age, mix(0.8, 0.6, uJet))));
            float r = mix(0.035, mix(0.2, 0.28, uJet), pow(age, 0.7));
            vec2 d = (p - c) / vec2(1.0, 0.75);
            float puff = smoothstep(r, r * 0.15, length(d));
            float soft = 0.55 + 0.6 * fbm(p * 7.0 + vec2(seed, -uTime * 0.6));
            a += puff * soft * pow(max(1.0 - age, 0.0), 1.6) * smoothstep(0.0, 0.08, age);
          }
          // the jet: a narrow streak out of the whistle when it shrieks
          float streak = smoothstep(0.035, 0.0, abs(p.x - 0.5 - (p.y - 0.05) * 0.1)) * smoothstep(0.35, 0.02, p.y) * uJet;
          a = clamp(a * 0.75 + streak * 0.8, 0.0, 1.0) * uAmt;
          gl_FragColor = vec4(vec3(0.93, 0.95, 1.0), a * 0.8);
        }`,
    });
    // two crossed planes, so the column reads from any side
    const sg2 = sg.clone();
    sg2.rotateY(Math.PI / 2);
    const both = new THREE.BufferGeometry();
    {
      const merge = (geos: THREE.BufferGeometry[]) => {
        const pos: number[] = [], uv: number[] = [], idx: number[] = [];
        let off = 0;
        for (const gg of geos) {
          const p = gg.getAttribute('position'), u = gg.getAttribute('uv'), ix = gg.getIndex()!;
          for (let i = 0; i < p.count; i++) {
            pos.push(p.getX(i), p.getY(i), p.getZ(i));
            uv.push(u.getX(i), u.getY(i));
          }
          for (let i = 0; i < ix.count; i++) idx.push(ix.getX(i) + off);
          off += p.count;
        }
        both.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        both.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        both.setIndex(idx);
      };
      merge([sg, sg2]);
    }
    steam = new THREE.Mesh(both, sm);
    steam.position.set(b.x + 0.02, b.y + 0.02, 0);
    steam.renderOrder = 6;
    steam.frustumCulled = false;
    // (an effect, not the kettle's body: left out of anything that measures the prop, its box for a hand's clearance and
    // the QA's corners; userData.fx)
    steam.userData.fx = true;
    kettle.add(steam);
  }
  // a cork trivet for the kettle on the table
  const trivet = new THREE.Group();
  kit.add(new THREE.CylinderGeometry(0.1, 0.1, 0.012, 48), V({ color: 0xb08a5e, rough: 0.9, speckle: 0.3 }), trivet, [0, 0.006, 0]);

  // ---------------------------------------------------------------- June's laptop (base on local XZ, the hinge at -z, the screen facing +z when open)
  const laptop = rig('laptop', gripFrame(v3(0, 1, 0), v3(1, 0, 0), v3(0, 0.006, 0.1)));
  const alu = V({ color: 0xb8bdc5, rough: 0.32, metal: 0.55, sheen: 0, coat: 0.3, coatRough: 0.2, wrap: 0.1, speckle: 0.01, envI: 0.5 });
  const LWd = 0.32, LDp = 0.22;
  kit.add(kit.RB(LWd, 0.013, LDp, 0.005), alu, laptop, [0, 0.0065, 0]);
  kit.add(kit.RB(LWd - 0.04, 0.002, 0.1, 0.0008), V({ color: 0x2a2d33, rough: 0.6, coat: 0.1 }), laptop, [0, 0.0135, -0.025], [0, 0, 0], { cast: false });
  kit.add(kit.RB(0.1, 0.001, 0.065, 0.0008), V({ color: 0xa8adb5, rough: 0.3, metal: 0.4 }), laptop, [0, 0.0134, 0.065], [0, 0, 0], { cast: false });
  const lid = new THREE.Group();
  lid.position.set(0, 0.013, -LDp / 2);
  laptop.add(lid);
  // in lid space, shut = lying along +z over the base (rotation.x = 0 means open upright? we use: angle a from shut)
  kit.add(kit.RB(LWd, 0.007, LDp, 0.005), alu, lid, [0, 0.0035, LDp / 2]);
  const laptopScreenMat = new THREE.MeshBasicMaterial({ map: laptopScreen(), color: new THREE.Color(1.4, 1.4, 1.4) });
  const lsMesh = kit.add(new THREE.PlaneGeometry(LWd - 0.024, LDp - 0.03), laptopScreenMat, lid, [0, -0.0004, LDp / 2], [Math.PI / 2, 0, 0], { cast: false, receive: false });
  lsMesh.rotation.set(Math.PI / 2, 0, 0);
  // the logo on the back of the lid
  kit.add(new THREE.CircleGeometry(0.014, 24), V({ color: 0xe0e3e8, rough: 0.2, metal: 0.6, coat: 0.6 }), lid, [0, 0.0072, LDp / 2], [-Math.PI / 2, 0, 0], { cast: false });

  return {
    props,
    ice,
    water,
    waterTop,
    glassShadow: shadow,
    caustic,
    lid,
    laptopScreen: lsMesh,
    laptopScreenMat,
    phoneScreen: phoneScreenMesh,
    phoneScreenMat,
    phoneGlow,
    letterFace,
    steam: steam!,
    steamU,
    spout,
    trivet,
    plate,
    spoonInCarton,
    tea,
    tea2,
  };
}

/** a prop's resting world matrix: position, yaw, and its lie (the letter flat; face-down flips it) */
export function restMatrix(name: string, pos: [number, number, number], yaw: number, facedown = false): THREE.Matrix4 {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0));
  if (name === 'letter') {
    // the page (local XY, front +z) lies flat: front up, page top toward -z before the yaw; face-down: front down, turned
    // over about its own long axis, so its foot stays toward the reader (turned about its short axis, the foot and the
    // corner it's held by went to the far edge, out of the putter's reach: 19's put-down at 37.5 s jumped 18 cm, toy-cast)
    const lie = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
    if (facedown) lie.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI, 0)));
    // shift so the sheet's centre sits on `pos`
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...pos).add(new THREE.Vector3(0, facedown ? 0.0075 : 0.0015, 0)), q.multiply(lie), new THREE.Vector3(1, 1, 1));
    return m.multiply(new THREE.Matrix4().makeTranslation(0, -0.297 / 2, 0));
  }
  if (name === 'phone' && facedown) {
    const flip = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.PI));
    return new THREE.Matrix4().compose(new THREE.Vector3(pos[0], pos[1] + 0.009, pos[2]), q.multiply(flip), new THREE.Vector3(1, 1, 1));
  }
  return new THREE.Matrix4().compose(new THREE.Vector3(...pos), q, new THREE.Vector3(1, 1, 1));
}

export { PROP_REST, TABLE, KITCHEN, PAL, glowMat };
