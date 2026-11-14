import * as THREE from 'three';
import { KITCHEN, PROP_REST, TABLE, type PropName } from './set-layout.ts';
import { glowMat, type SetKit } from './set-kit.ts';
import { letterFront, letterBack, laptopScreen, phoneScreen, cartonLabel, sandwichFace, kraft, fluteEdge, succulentLeaf, notebookCover } from './set-tex.ts';
import { cardPanel, rosette, spiral } from './set-geo.ts';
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
 *   box      June's desk box: corrugated board, open flaps, tape; a potted succulent, a spiral notebook, pens (grip + grip2: two hands)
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

/** Felix's mug's glaze (r3:set): a terracotta orange (it read salmon pink at 0xd0674c beside the reference's) */
export const MUG_TERRACOTTA = 0xc9602f;

/**
 * the tumbler's clear glass (r3:set): its body colour, its opacity seen face-on, how much its edges (seen along the
 * surface) darken what is behind them and how sharply (`pow`), how much a highlight on it stays opaque (× its
 * brightness), and its reflections' strength
 */
export const GLASS_LOOK = { body: 0x10161a, face: 0.03, edge: 0.5, pow: 2.6, shine: 1.6, env: 2.2 };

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
   * what June carried out of her office (r3:set): a potted succulent (a rosette in a terracotta pot), a spiral notebook
   * standing behind her pens, on a stack of folders that lifts them to the rim so they poke out of the box. Places are
   * in the box's own frame (m; +z is the carrier's side, +x her right): the plant on her right, the notebook on her
   * left, both toward the far wall, clear of her chin as she carries it in (the snake plant that stood here rose in
   * front of her mouth at z 0.03: critic r11; nothing here stands higher than the notebook's top, BOX_FILL.top)
   */
  const BOX_FILL = { stack: 0.135, plant: [0.082, -0.045] as [number, number], pot: { r0: 0.04, r1: 0.052, h: 0.082 }, rosette: 0.082, book: [-0.075, -0.05] as [number, number], top: 0.345 };
  // a banker's-box size (0.36 m across the walls): a 0.40 m toy arm carries it and sets it down with both forearms outside it
  const BW = 0.353, BH = 0.22, BD = 0.28, Tk = 0.007;
  /** the side grips' offset out from the walls' outer faces (the hand's palm on the face, not in the hand hole) */
  const BOX_GRIP_OUT = 0.026;
  // two hands on the sides, thumbs up, fingers running along -Z (the box's +Z face toward the carrier) — look-toy's grips
  const gx = BW / 2 + Tk / 2 + BOX_GRIP_OUT;
  const box = rig('box', gripFrame(v3(1, 0, 0), v3(0, -0.35, -1), v3(gx, BH * 0.55, 0)), gripFrame(v3(-1, 0, 0), v3(0, -0.35, -1), v3(-gx, BH * 0.55, 0)));
  {
    // corrugated board: kraft liners (paper fibre, the flutes ghosting through) and cut edges that show the flutes
    const kraftTex = kraft();
    const kraftM = V({ color: 0xffffff, map: kraftTex, rough: 0.86, sheen: 0.18, coat: 0, wrap: 0.28, speckle: 0.05, envI: 0.14 });
    const kraftIn = V({ color: 0xd9cbb8, map: kraftTex, rough: 0.9, sheen: 0.1, coat: 0, wrap: 0.28, speckle: 0.05, envI: 0.1 });
    const fluteM = V({ color: 0xffffff, map: fluteEdge(), rough: 0.9, sheen: 0.1, coat: 0, wrap: 0.3, speckle: 0.03, envI: 0.1 });
    const card = (sx: number, sy: number, sz: number, pos: [number, number, number], rot: [number, number, number] = [0, 0, 0], faceM = kraftM) => {
      const c = cardPanel(sx, sy, sz);
      kit.add(c.face, faceM, box, pos, rot);
      kit.add(c.edge, fluteM, box, pos, rot);
    };
    // (the walls' outer faces are where the hands' grips expect them: ±(BW/2 + Tk/2) and ±(BD/2 + Tk/2); the end walls
    // run between the long ones and the floor sits inside all four, so no two faces lie in one plane)
    card(BW - Tk, Tk, BD - Tk, [0, Tk / 2, 0]);
    card(BW + Tk, BH, Tk, [0, BH / 2, BD / 2]);
    card(BW + Tk, BH, Tk, [0, BH / 2, -BD / 2]);
    card(Tk, BH, BD - Tk, [BW / 2, BH / 2, 0]);
    card(Tk, BH, BD - Tk, [-BW / 2, BH / 2, 0]);
    // inside faces read darker
    kit.add(new THREE.PlaneGeometry(BW - 0.02, BD - 0.02), kraftIn, box, [0, Tk + 0.001, 0], [-Math.PI / 2, 0, 0], { cast: false });
    // hand holes on the sides
    for (const s of [-1, 1]) kit.add(kit.RB(0.002, 0.03, 0.1, 0.012), V({ color: 0x3a2a1e, rough: 0.9 }), box, [s * (BW / 2 + 0.003), BH * 0.78, 0], [0, 0, 0], { cast: false });
    // packing tape: a glossy tan film that takes the lamp
    const tapeM = V({ color: 0xb48c58, rough: 0.28, sheen: 0, coat: 0.75, coatRough: 0.16, wrap: 0.2, speckle: 0.01, envI: 0.55 });
    // open flaps (each a group at the rim, so its tape lies on it): the two long flaps carry the cut seam's tape along
    // their free edges (`tape`: which edge, in the flap's own z)
    const flap = (x: number, z: number, w: number, d: number, rx: number, rz: number, tape = 0) => {
      const fg = new THREE.Group();
      fg.position.set(x, BH, z);
      fg.rotation.set(rx, 0, rz);
      box.add(fg);
      const c = cardPanel(w, Tk, d);
      kit.add(c.face, kraftM, fg);
      kit.add(c.edge, fluteM, fg);
      if (tape) kit.add(new THREE.PlaneGeometry(w - 0.004, 0.026), tapeM, fg, [0, Tk / 2 + 0.0006, tape * (d / 2 - 0.0135)], [-Math.PI / 2, 0, 0], { cast: false });
    };
    flap(0, BD / 2 + 0.06, BW, 0.13, 0.75, 0, 1);
    flap(0, -BD / 2 - 0.055, BW, 0.12, -0.95, 0, -1);
    flap(BW / 2 + 0.06, 0, 0.13, BD, 0, -1.1);
    flap(-BW / 2 - 0.05, 0, 0.11, BD, 0, 0.8);
    // the floor seam's tape turns up the end walls (under where the hands grip)
    for (const sx of [-1, 1]) kit.add(new THREE.PlaneGeometry(0.05, 0.052), tapeM, box, [sx * (BW / 2 + Tk / 2 + 0.0007), 0.026, 0], [0, (sx * Math.PI) / 2, 0], { cast: false });
    // the stack that lifts everything to the rim: two folders and a ream, squared up roughly
    const F = BOX_FILL;
    kit.add(kit.RB(0.31, 0.034, 0.235, 0.004), V({ color: 0xd8c08c, rough: 0.8, coat: 0, speckle: 0.05 }), box, [0.004, Tk + 0.018, 0.004], [0, 0.03, 0]);
    kit.add(kit.RB(0.3, 0.03, 0.225, 0.004), V({ color: 0x5c7187, rough: 0.7, coat: 0.1 }), box, [-0.006, Tk + 0.05, -0.004], [0, -0.05, 0]);
    kit.add(kit.RB(0.3, F.stack - Tk - 0.066, 0.215, 0.003), V({ color: 0xf1ece0, rough: 0.85, coat: 0 }), box, [0.002, (Tk + 0.066 + F.stack) / 2, 0.0], [0, 0.02, 0]);
    // the succulent: a terracotta pot with a rolled rim, dark soil, the rosette sitting on it
    {
      const [px, pz] = F.plant;
      const P0 = F.pot;
      const terra = V({ color: 0xb4623f, rough: 0.88, sheen: 0.25, coat: 0, wrap: 0.35, speckle: 0.14, sss: [0.9, 0.45, 0.3], envI: 0.12 });
      const pp = (x: number, y: number) => new THREE.Vector2(x, y);
      const rimH = 0.018;
      const prof = [pp(0, 0), pp(P0.r0, 0), pp(P0.r0 + 0.0015, 0.003), pp(P0.r1 - 0.004, P0.h - rimH), pp(P0.r1 + 0.001, P0.h - rimH + 0.002), pp(P0.r1 + 0.002, P0.h - 0.003), pp(P0.r1, P0.h), pp(P0.r1 - 0.005, P0.h), pp(P0.r1 - 0.007, P0.h - 0.012), pp(0, P0.h - 0.012)];
      kit.add(new THREE.LatheGeometry(prof, 40), terra, box, [px, F.stack, pz]);
      kit.add(new THREE.CircleGeometry(P0.r1 - 0.006, 28), V({ color: 0x3b2a20, rough: 0.95, coat: 0, speckle: 0.3 }), box, [px, F.stack + P0.h - 0.009, pz], [-Math.PI / 2, 0, 0], { cast: false });
      const leafM = V({ color: 0xffffff, map: succulentLeaf(), rough: 0.5, sheen: 0.5, sheenColor: 0xcfe6c8, sheenRough: 0.6, coat: 0.22, coatRough: 0.5, wrap: 0.45, sss: [0.5, 0.85, 0.4], speckle: 0.02, envI: 0.25 });
      kit.add(rosette({ n: 30, r: F.rosette, seed: 5 }), leafM, box, [px, F.stack + P0.h - 0.012, pz], [0, 0.4, 0]);
    }
    // the spiral notebook, standing behind the pens and leaning back toward the carrier; its wire on its left edge
    {
      const [bx, bz] = F.book;
      const NW = 0.15, NH = 0.205, NT = 0.013;
      const nb = new THREE.Group();
      nb.position.set(bx, F.stack, bz);
      nb.rotation.set(0.2, Math.PI + 0.22, 0.05, 'YXZ');
      box.add(nb);
      const cover = V({ color: 0xffffff, map: notebookCover(), rough: 0.75, sheen: 0.35, coat: 0.05, wrap: 0.3, speckle: 0.02, envI: 0.15 });
      const board = V({ color: 0x7d766c, rough: 0.8, sheen: 0.3, coat: 0.05 });
      // (the cover's printed face is a plane a hair proud of the front board; the page block shows on three edges)
      kit.add(kit.RB(NW, NH, 0.0022, 0.001), board, nb, [0, NH / 2, NT / 2 - 0.0011]);
      kit.add(kit.RB(NW, NH, 0.0022, 0.001), board, nb, [0, NH / 2, -NT / 2 + 0.0011]);
      kit.add(new THREE.PlaneGeometry(NW - 0.002, NH - 0.002), cover, nb, [0, NH / 2, NT / 2 + 0.0002], [0, 0, 0], { cast: false });
      kit.add(kit.RB(NW - 0.006, NH - 0.006, NT - 0.0044, 0.0008), V({ color: 0xf3eee2, rough: 0.9, coat: 0, speckle: 0.06 }), nb, [0.002, NH / 2, 0]);
      kit.add(spiral({ n: 21, r: NT / 2 + 0.0022, wire: 0.0009, pitch: 0.0092 }), V({ color: 0x2b2d31, rough: 0.35, metal: 0.7, coat: 0.3, envI: 0.7 }), nb, [-NW / 2 + 0.0035, 0.011, 0]);
    }
    // three pens standing in the corner in front of the notebook, leaning on the wall: barrel, clip, tip
    {
      const pens: { col: number; x: number; z: number; rx: number; rz: number; len: number }[] = [
        { col: 0x1b1d22, x: -0.118, z: -0.118, rx: -0.1, rz: 0.1, len: 0.142 },
        { col: 0x2b4a9a, x: -0.14, z: -0.106, rx: -0.16, rz: 0.2, len: 0.138 },
        { col: 0x1b1d22, x: -0.098, z: -0.124, rx: -0.07, rz: -0.06, len: 0.146 },
      ];
      const chrome = V({ color: 0xc8ccd2, rough: 0.25, metal: 0.85, coat: 0.3, envI: 0.9 });
      for (const pn of pens) {
        const pg = new THREE.Group();
        pg.position.set(pn.x, F.stack + 0.012, pn.z);
        pg.rotation.set(pn.rx, 0, pn.rz);
        box.add(pg);
        const body = V({ color: pn.col, rough: 0.35, coat: 0.5, coatRough: 0.2, envI: 0.5 });
        kit.add(new THREE.CylinderGeometry(0.0048, 0.0048, pn.len, 12), body, pg, [0, pn.len / 2, 0]);
        kit.add(new THREE.CylinderGeometry(0.0052, 0.0052, 0.008, 12), chrome, pg, [0, pn.len - 0.03, 0]);
        kit.add(new THREE.CylinderGeometry(0.0034, 0.0046, 0.012, 12), chrome, pg, [0, pn.len + 0.006, 0]);
        kit.add(kit.RB(0.0028, 0.036, 0.0012, 0.0005), chrome, pg, [0, pn.len - 0.014, 0.0056], [0, 0, 0], { cast: false });
      }
    }
    void F.top;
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
    // (r3:set) clear glass has no colour of its own: a near-black body (a white one took the lamp as a milky veil), seen
    // only where it bends the room (its edges and lip darken what is behind them) and where it mirrors the lamp and the
    // window (those highlights keep their strength whatever the angle: GLASS_LOOK)
    const m = new THREE.MeshPhysicalMaterial({ color: GLASS_LOOK.body, metalness: 0, roughness: 0.02, ior: 1.5, specularIntensity: 1, clearcoat: 0.6, clearcoatRoughness: 0.02, transparent: true, opacity: GLASS_LOOK.face, depthWrite: false, side, envMap: kit.env, envMapIntensity: GLASS_LOOK.env });
    m.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace(
        '#include <opaque_fragment>',
        `float glassFres = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), ${GLASS_LOOK.pow.toFixed(2)});
 float glassLum = dot(outgoingLight, vec3(0.2126, 0.7152, 0.0722));
 diffuseColor.a = clamp(diffuseColor.a + ${GLASS_LOOK.edge.toFixed(2)} * glassFres + ${GLASS_LOOK.shine.toFixed(2)} * glassLum, 0.0, 0.92);
#include <opaque_fragment>`,
      );
    };
    kit.mats.push({ m, envI: GLASS_LOOK.env });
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
  const iceM = V({ color: 0xdcecf2, rough: 0.12, sheen: 0.1, coat: 1, coatRough: 0.03, wrap: 0.6, sss: [0.7, 0.88, 1.0], speckle: 0, envI: 1.6 });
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
  // (r3:set) stoneware: a rolled lip, a slight belly, a turned foot left unglazed, a strap handle (an oval section); the
  // body's radius, height and the handle's place are the old mug's, so the hands' wrap and the rest spots hold
  const mug = (name: PropName, col: number, clay: number) => {
    const g = rig(name, gripFrame(v3(-1, 0, 0), v3(0, 0, 1), v3(0, 0.05, 0)));
    const m = V({ color: col, rough: 0.34, sheen: 0.15, coat: 0.6, coatRough: 0.16, wrap: 0.22, speckle: 0.07, envI: 0.5 });
    const raw = V({ color: clay, rough: 0.9, sheen: 0.2, coat: 0, speckle: 0.15, envI: 0.1 });
    const P = (x: number, y: number) => new THREE.Vector2(x, y);
    const out = new THREE.SplineCurve([P(0.0385, 0.004), P(0.0418, 0.012), P(0.0432, 0.04), P(0.0432, 0.08), P(0.0425, 0.094), P(0.0412, 0.0985), P(0.0395, 0.1)]).getPoints(22);
    const inn = new THREE.SplineCurve([P(0.0378, 0.0985), P(0.0368, 0.094), P(0.037, 0.05), P(0.0362, 0.02), P(0.03, 0.0145), P(0, 0.014)]).getPoints(16);
    kit.add(new THREE.LatheGeometry([...out, ...inn], 56), m, g);
    // the foot ring: bare clay
    kit.add(new THREE.LatheGeometry([P(0, 0), P(0.036, 0), P(0.0385, 0.004), P(0, 0.004)], 40), raw, g);
    const h = new THREE.TorusGeometry(0.026, 0.0068, 14, 36, Math.PI * 1.15);
    h.scale(1, 1, 1.7);
    kit.add(h, m, g, [0.045, 0.052, 0], [0, 0, -Math.PI * 0.57]);
    return g;
  };
  mug('mug', MUG_TERRACOTTA, 0xc79a78);
  mug('mug2', 0xf2eee6, 0xd9c8b0);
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
