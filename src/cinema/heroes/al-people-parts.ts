import * as THREE from 'three';

/**
 * THE PEOPLE'S PARTS (internal to heroes/al-people.ts, builder C, No. 16): the
 * rig (joints in metres), every role's costume, the face (mouth, lids, brows),
 * the props (boater, megaphone, top hat, flash pan …) and the materials in both
 * modes. al-people.ts poses what this file builds.
 *
 * ── Frame ────────────────────────────────────────────────────────────────
 *   Metres; feet at y = 0, facing +Z, +X = the figure's own LEFT. Built for a
 *   standard man (1.78 m to the crown) and scaled by the role's stature.
 *
 * ── Two modes, one wardrobe ──────────────────────────────────────────────
 *   Every surface has a `live` colour (sRGB, the burning theatre in colour) and
 *   a `film` silver (sRGB grey, authored for an ORTHOCHROMATIC print: reds and
 *   lips go dark, blue goes pale, skin a little grey, the way 1920s stock saw
 *   them). Film materials carry no hue at all: A's film stock tints the print.
 *   Edit both in WARDROBE below.
 */

export type Role = 'crooner' | 'barber' | 'midgley' | 'photographer' | 'millionaire' | 'friend' | 'lady' | 'sailor' | 'groom' | 'bride' | 'technician' | 'official';
export const ROLES: Role[] = ['crooner', 'barber', 'midgley', 'photographer', 'millionaire', 'friend', 'lady', 'sailor', 'groom', 'bride', 'technician', 'official'];
export type Mode = 'film' | 'live';
export type V3 = [number, number, number];

// ====================================================================== the rig (standard man, metres)
/** joint offsets for a standard man 1.78 m tall (each relative to its parent joint) */
export const RIG = {
  hips: 0.98,
  spine: 0.12,
  chest: 0.2,
  neck: 0.2,
  head: 0.085,
  /** shoulder joint, chest-local, the LEFT one (+x); the right mirrors */
  shoulder: [0.185, 0.165, -0.015] as V3,
  upper: 0.3,
  fore: 0.265,
  /** hip joint, hips-local, the left one */
  hip: [0.092, -0.045, 0] as V3,
  thigh: 0.45,
  shin: 0.445,
  /** the face, head-local: the mouth's centre (its surface point), the eyes' centres (left), the brow */
  mouth: [0, 0.046, 0.094] as V3,
  eye: [0.033, 0.098, 0.079] as V3,
  /** where a hat sits (head-local): the crown band's centre */
  hatSeat: [0, 0.17, 0.0] as V3,
  crown: 1.78,
};

/** stature (m to the crown) and build per role and variant */
export const STATURE: Record<Role, number[]> = {
  crooner: [1.78],
  barber: [1.7, 1.83, 1.68, 1.75],
  midgley: [1.8],
  photographer: [1.74, 1.7, 1.77],
  millionaire: [1.8],
  friend: [1.76],
  lady: [1.64],
  sailor: [1.75, 1.72, 1.8],
  groom: [1.78],
  bride: [1.63],
  technician: [1.76],
  official: [1.8],
};
/** girth multipliers (1 = slim standard); a stout barber, a portly millionaire */
export const GIRTH: Record<Role, number[]> = {
  crooner: [1],
  barber: [1.0, 0.94, 1.22, 1.06],
  midgley: [1.02],
  photographer: [1.04, 1.0, 1.08],
  millionaire: [1.24],
  friend: [1.05],
  lady: [0.9],
  sailor: [1.04, 1.0, 1.08],
  groom: [0.98],
  bride: [0.88],
  technician: [1.02],
  official: [1.12],
};

// ====================================================================== the wardrobe (both modes)
interface Surf {
  live: number;
  film: number;
  rough: number;
  metal?: number;
  coat?: number;
  sheen?: number;
}
const S = (live: number, film: number, rough: number, o: Partial<Surf> = {}): Surf => ({ live, film, rough, ...o });
/** every surface the people wear: live colour, film silver (ortho), roughness, extras */
export const WARDROBE = {
  skin: S(0xe8c2a4, 0xb4aca2, 0.52, { sheen: 0.2 }),
  skinOld: S(0xdcb294, 0xa69e94, 0.56, { sheen: 0.15 }),
  lips: S(0xb4555a, 0x5a5452, 0.4, { coat: 0.3 }),
  cavity: S(0x2a0e0c, 0x0c0b0a, 0.9),
  teeth: S(0xf4efe2, 0xe2ddd2, 0.3, { coat: 0.4 }),
  sclera: S(0xf2eee6, 0xdcd8d0, 0.2, { coat: 0.8 }),
  iris: S(0x3a4e6a, 0x8a8682, 0.2, { coat: 0.8 }),
  lash: S(0x1a1410, 0x141210, 0.6),
  hairBlack: S(0x15100c, 0x121110, 0.22, { coat: 0.9, sheen: 0.5 }),
  hairBrown: S(0x4a3020, 0x2a2724, 0.35, { coat: 0.5, sheen: 0.4 }),
  hairGrey: S(0x9a948a, 0x9a968e, 0.45, { sheen: 0.3 }),
  hairFair: S(0xb08a50, 0x6e6a64, 0.4, { sheen: 0.4 }),
  dinner: S(0x0d0d10, 0x101010, 0.62, { sheen: 0.4 }),
  satin: S(0x08080a, 0x0c0c0c, 0.18, { coat: 0.6, sheen: 0.8 }),
  shirt: S(0xf4f1ea, 0xe8e4dc, 0.48, { sheen: 0.2 }),
  tie: S(0x0a0a0c, 0x0e0e0e, 0.3, { sheen: 0.6 }),
  carnation: S(0xc81e2a, 0x3a3634, 0.7),
  carnationWhite: S(0xf6f2ea, 0xe6e2da, 0.7),
  straw: S(0xd9bf7a, 0xc0b8a4, 0.75),
  band: S(0x1a1a20, 0x1a1918, 0.5, { sheen: 0.4 }),
  megaphone: S(0xe9e2cf, 0xd0cabc, 0.5, { coat: 0.4 }),
  megaBand: S(0x7a1a1a, 0x2e2a28, 0.5, { coat: 0.4 }),
  brass: S(0xc89a48, 0x9a948a, 0.28, { metal: 1 }),
  waistcoat: S(0x3e3a34, 0x4a4640, 0.7, { sheen: 0.3 }),
  trousers: S(0x24221e, 0x2a2826, 0.72, { sheen: 0.3 }),
  tweed: S(0x5e5040, 0x5a5650, 0.85),
  overcoat: S(0x1e1c1a, 0x222120, 0.78, { sheen: 0.25 }),
  fur: S(0x3a2c22, 0x2e2c2a, 0.95),
  silk: S(0x0a0a0a, 0x0e0e0e, 0.15, { coat: 1 }),
  serge: S(0x1c2433, 0x5a5c62, 0.8),
  jersey: S(0x1e2638, 0x56585e, 0.9),
  coatGown: S(0x6a6e78, 0x9a9890, 0.7, { sheen: 0.4 }),
  lace: S(0xf2ede2, 0xe4e0d8, 0.6, { sheen: 0.5 }),
  white: S(0xf4f2ee, 0xe8e6e2, 0.55),
  labcoat: S(0xeeeee8, 0xdedcd6, 0.65),
  suitGrey: S(0x4a4c52, 0x6a6a6a, 0.72, { sheen: 0.25 }),
  shoe: S(0x0c0a08, 0x0e0d0c, 0.2, { coat: 1 }),
  boot: S(0x1a1410, 0x161412, 0.4, { coat: 0.6 }),
  feather: S(0xece6da, 0xdcd8d0, 0.8, { sheen: 0.6 }),
  hatFelt: S(0x2a2420, 0x2a2826, 0.85, { sheen: 0.3 }),
  wood: S(0x6a4428, 0x4a4642, 0.6),
  black: S(0x0a0a0a, 0x0c0c0c, 0.5),
  metal: S(0x9a9a9a, 0xb0b0b0, 0.3, { metal: 1 }),
  stripeRed: S(0xb02a2a, 0x3c3836, 0.7, { sheen: 0.3 }),
  stripeGreen: S(0x2a6a3a, 0x6a6862, 0.7, { sheen: 0.3 }),
  stripeBlue: S(0x2a3e8a, 0x8a8a8a, 0.7, { sheen: 0.3 }),
  stripeGold: S(0xc89a2a, 0x8e8a80, 0.7, { sheen: 0.3 }),
};
export type SurfName = keyof typeof WARDROBE;

const _hex = (h: number) => new THREE.Color().setHex(h, THREE.SRGBColorSpace);

/** a material for a surface in a mode (cached per mode+name+env) */
export function surfMat(name: SurfName, mode: Mode, env?: THREE.Texture, map?: THREE.Texture | null, extra: THREE.MeshPhysicalMaterialParameters = {}) {
  const s = WARDROBE[name];
  const m = new THREE.MeshPhysicalMaterial({
    color: _hex(mode === 'film' ? s.film : s.live),
    roughness: s.rough,
    metalness: s.metal ?? 0,
    clearcoat: s.coat ?? 0,
    clearcoatRoughness: 0.25,
    sheen: s.sheen ?? 0,
    sheenRoughness: 0.5,
    sheenColor: _hex(mode === 'film' ? 0xffffff : s.live).lerp(new THREE.Color(1, 1, 1), 0.5),
    ...extra,
  });
  if (map) m.map = map;
  if (env) {
    m.envMap = env;
    m.envMapIntensity = 0.35;
  }
  m.name = `al-people:${name}:${mode}`;
  return m;
}

/** vertical stripes (the barbershop blazers), as a texture: ground / stripe in the mode's tones */
function stripeTexture(a: SurfName, b: SurfName, mode: Mode, n = 18) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 8;
  const g = c.getContext('2d')!;
  const col = (s: SurfName) => '#' + (mode === 'film' ? WARDROBE[s].film : WARDROBE[s].live).toString(16).padStart(6, '0');
  g.fillStyle = col(a);
  g.fillRect(0, 0, 256, 8);
  g.fillStyle = col(b);
  const w = 256 / n;
  for (let i = 0; i < n; i++) g.fillRect(i * w, 0, w * 0.45, 8);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

// ====================================================================== geometry helpers
/** a capsule hanging from a joint along −Y: radius r, length len (centre to centre), top at y = 0 */
function capDown(r: number, len: number, r2 = r) {
  if (Math.abs(r2 - r) < 1e-4) {
    const g = new THREE.CapsuleGeometry(r, Math.max(1e-3, len), 6, 16);
    g.translate(0, -len / 2, 0);
    return g;
  }
  // a tapered capsule: a lathe of two circles joined by tangents
  const pts: THREE.Vector2[] = [];
  const N = 10;
  for (let i = 0; i <= N; i++) {
    const a = (Math.PI / 2) * (i / N);
    pts.push(new THREE.Vector2(Math.sin(a) * r2, -len - Math.cos(a) * r2));
  }
  for (let i = 0; i <= N; i++) {
    const a = Math.PI / 2 + (Math.PI / 2) * (i / N);
    pts.push(new THREE.Vector2(Math.sin(a) * r, -Math.cos(a) * r));
  }
  return new THREE.LatheGeometry(pts, 18);
}

/** a lathe from (radius, y) pairs, squashed front-to-back by `depth` */
function lathe(profile: [number, number][], depth = 1, seg = 28) {
  const g = new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(Math.max(1e-4, r), y)),
    seg,
  );
  g.scale(1, 1, depth);
  g.computeVertexNormals();
  return g;
}

const ell = (rx: number, ry: number, rz: number, seg = 24) => {
  const g = new THREE.SphereGeometry(1, seg, Math.round(seg * 0.75));
  g.scale(rx, ry, rz);
  return g;
};

function mesh(g: THREE.BufferGeometry, m: THREE.Material, at?: V3, rot?: V3) {
  const o = new THREE.Mesh(g, m);
  if (at) o.position.set(...at);
  if (rot) o.rotation.set(...rot);
  o.castShadow = true;
  o.receiveShadow = true;
  return o;
}

// ====================================================================== the parts
export interface Finger {
  /** the knuckle (MCP) and middle (PIP) joints; curl rotates both about local X */
  base: THREE.Object3D;
  mid: THREE.Object3D;
  tip: THREE.Object3D;
}
export interface HandParts {
  root: THREE.Object3D;
  /** index, middle, ring, little, thumb */
  fingers: Finger[];
}
export interface MouthMesh {
  group: THREE.Object3D;
  /** reshape: open 0..1, width ×, round 0..1, smile −1..1, teeth 0..1 */
  set(open: number, w: number, round: number, smile: number, teeth: number): void;
}
export interface FigureParts {
  root: THREE.Group;
  body: THREE.Object3D;
  hips: THREE.Object3D;
  spine: THREE.Object3D;
  chest: THREE.Object3D;
  neck: THREE.Object3D;
  head: THREE.Object3D;
  shoulder: { L: THREE.Object3D; R: THREE.Object3D };
  upper: { L: THREE.Object3D; R: THREE.Object3D };
  fore: { L: THREE.Object3D; R: THREE.Object3D };
  hand: { L: HandParts; R: HandParts };
  thigh: { L: THREE.Object3D; R: THREE.Object3D };
  shin: { L: THREE.Object3D; R: THREE.Object3D };
  /** the skirt hides the legs (lady, bride): legs then don't walk */
  skirt: boolean;
  mouth: MouthMesh;
  /** the lids, eye-local: rotation.x from LID.open (open) to LID.closed (shut) */
  lids: THREE.Object3D[];
  brows: THREE.Object3D[];
  /** props (any may be missing): the hat (its origin = the seat, head-local when worn), the megaphone (origin = mouthpiece, +Z = out of the bell) */
  hat?: THREE.Object3D;
  /** the hat brim's front-left point, hat-local (where a hand tips it) */
  hatGrip?: THREE.Vector3;
  megaphone?: THREE.Object3D;
  /** the megaphone's handle, megaphone-local (where the hand grips it) */
  megaGrip?: THREE.Vector3;
  /** a hand prop (photographer's flash pan, the friend's handkerchief …), parented to the right hand */
  propR?: THREE.Object3D;
  propL?: THREE.Object3D;
  /** stature scale (1 = the standard man) and limb lengths (figure units, unscaled) */
  k: number;
  girth: number;
  /** does this face have open eyes by default */
  eyesOpen: boolean;
}

/** lid rotations (rad about the eye's X): open, closed */
export const LID = { open: -1.25, closed: 1.45 };

/** an articulated hand, fingers along −Y, palm facing +Z; the thumb on +X (left hand) or −X (right) */
function buildHand(side: 'L' | 'R', mat: THREE.Material, glove = false): HandParts {
  const sx = side === 'L' ? 1 : -1;
  const root = new THREE.Object3D();
  const palm = mesh(ell(0.042, 0.05, 0.016, 16), mat, [0, -0.045, 0]);
  root.add(palm);
  // wrist
  root.add(mesh(capDown(glove ? 0.03 : 0.024, 0.04), mat, [0, 0.01, 0]));
  const fingers: Finger[] = [];
  const fx = [0.026, 0.009, -0.008, -0.024];
  const fl = [0.044, 0.049, 0.046, 0.037];
  const fr = [0.0088, 0.0092, 0.0086, 0.0076];
  for (let i = 0; i < 4; i++) {
    const base = new THREE.Object3D();
    base.position.set(sx * fx[i], -0.088, 0.002);
    const L1 = fl[i] * 0.55;
    const L2 = fl[i] * 0.45;
    base.add(mesh(capDown(fr[i], L1), mat));
    const mid = new THREE.Object3D();
    mid.position.set(0, -L1, 0);
    mid.add(mesh(capDown(fr[i] * 0.92, L2), mat));
    const tip = new THREE.Object3D();
    tip.position.set(0, -L2 - fr[i], 0);
    mid.add(tip);
    base.add(mid);
    root.add(base);
    fingers.push({ base, mid, tip });
  }
  // the thumb: from the palm's root, outward and forward
  const base = new THREE.Object3D();
  base.position.set(sx * 0.03, -0.022, 0.012);
  base.rotation.set(0.35, 0, sx * 0.62);
  base.add(mesh(capDown(0.011, 0.03), mat));
  const mid = new THREE.Object3D();
  mid.position.set(0, -0.03, 0);
  mid.add(mesh(capDown(0.0098, 0.026), mat));
  const tip = new THREE.Object3D();
  tip.position.set(0, -0.036, 0);
  mid.add(tip);
  base.add(mid);
  root.add(base);
  fingers.push({ base, mid, tip });
  return { root, fingers };
}

/** the mouth: a dark cavity with teeth, ringed by lips; reshaped per frame (fixed topology) */
function buildMouth(lipMat: THREE.Material, cavMat: THREE.Material, teethMat: THREE.Material, scale = 1): MouthMesh {
  const N = 20;
  const group = new THREE.Object3D();
  const cav = new THREE.BufferGeometry();
  const cavPos = new Float32Array((N + 1) * 3);
  const cavIdx: number[] = [];
  for (let i = 0; i < N; i++) cavIdx.push(N, i, (i + 1) % N);
  cav.setAttribute('position', new THREE.BufferAttribute(cavPos, 3));
  cav.setIndex(cavIdx);
  const lip = new THREE.BufferGeometry();
  const lipPos = new Float32Array(N * 2 * 3);
  const lipIdx: number[] = [];
  for (let i = 0; i < N; i++) {
    const a = i;
    const b = (i + 1) % N;
    lipIdx.push(a, b, N + b, a, N + b, N + a);
  }
  lip.setAttribute('position', new THREE.BufferAttribute(lipPos, 3));
  lip.setIndex(lipIdx);
  const cavMesh = new THREE.Mesh(cav, cavMat);
  const lipMesh = new THREE.Mesh(lip, lipMat);
  const teeth = mesh(ell(0.017, 0.004, 0.006, 12), teethMat, [0, 0.003, -0.004]);
  group.add(cavMesh, lipMesh, teeth);
  group.scale.setScalar(scale);
  const set = (open: number, w: number, round: number, smile: number, teethAmt: number) => {
    const hw = 0.023 * w * (1 - round * 0.35);
    const up = 0.002 + open * 0.006 + round * 0.004;
    const dn = 0.002 + open * 0.016 + round * 0.004;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const x = c * hw;
      // corners lift with the smile; the upper lip's cupid's bow; the curve wraps round the face
      const corner = Math.pow(Math.abs(c), 3) * smile * 0.006;
      const y = (s > 0 ? s * up : s * dn) * (round > 0.5 ? 1 : 1 - 0.25 * Math.pow(Math.abs(c), 4)) + corner - (1 - Math.abs(c)) * smile * 0.002 * (s < 0 ? 1 : 0);
      const z = -x * x * 9;
      cavPos.set([x, y, z - 0.0008], i * 3);
      // lips: the outer ring (thicker lower lip)
      const th = s > 0 ? 0.0045 : 0.0065;
      lipPos.set([x, y, z], i * 3);
      lipPos.set([x * (1 + th / Math.max(hw, 0.01)), y + (s > 0 ? th : -th) * (0.4 + 0.6 * Math.abs(s)), z - 0.002 * c * c], (N + i) * 3);
    }
    cavPos.set([0, 0, -0.004], N * 3);
    cav.attributes.position.needsUpdate = true;
    lip.attributes.position.needsUpdate = true;
    lip.computeVertexNormals();
    cav.computeBoundingSphere();
    lip.computeBoundingSphere();
    teeth.visible = open > 0.12 && teethAmt > 0.2;
    teeth.position.y = up * 0.4;
    teeth.scale.set(w * (1 - round * 0.3), 1, 1);
  };
  set(0, 1, 0, 0, 0);
  return { group, set };
}

// ====================================================================== costumes per role
interface Costume {
  skin: SurfName;
  hair: SurfName;
  hairStyle: 'slick' | 'side' | 'short' | 'bun' | 'none';
  jacket: SurfName;
  /** jacket texture: stripes (blazer) */
  stripes?: [SurfName, SurfName];
  sleeve?: SurfName;
  /** bare forearms (rolled sleeves) */
  rolled?: boolean;
  shirt: SurfName;
  tie: 'bow' | 'long' | 'none';
  tieMat: SurfName;
  lapels?: SurfName;
  trousers: SurfName;
  shoes: SurfName;
  /** a skirt to the floor (and its material) */
  skirt?: SurfName;
  /** a coat to the knees */
  longCoat?: SurfName;
  hat?: 'boater' | 'topHat' | 'bowler' | 'cap' | 'sailorCap' | 'ladyHat' | 'veil' | 'none';
  moustache?: 'handlebar' | 'walrus' | 'clipped' | 'none';
  carnation?: SurfName;
  megaphone?: boolean;
  gloves?: SurfName;
  eyesOpen: boolean;
  waistcoat?: SurfName;
  furCollar?: boolean;
  prop?: 'flash' | 'hanky' | 'none';
}

export function costume(role: Role, variant: number): Costume {
  const base: Costume = { skin: 'skin', hair: 'hairBrown', hairStyle: 'side', jacket: 'suitGrey', shirt: 'shirt', tie: 'long', tieMat: 'tie', trousers: 'trousers', shoes: 'shoe', eyesOpen: true, hat: 'none', moustache: 'none' };
  switch (role) {
    case 'crooner':
      return { ...base, hair: 'hairBlack', hairStyle: 'slick', jacket: 'dinner', lapels: 'satin', tie: 'bow', carnation: 'carnationWhite', trousers: 'dinner', hat: 'boater', megaphone: true, eyesOpen: false };
    case 'barber': {
      const st: [SurfName, SurfName][] = [
        ['white', 'stripeRed'],
        ['white', 'stripeGreen'],
        ['white', 'stripeBlue'],
        ['white', 'stripeGold'],
      ];
      const ms: Costume['moustache'][] = ['handlebar', 'walrus', 'handlebar', 'clipped'];
      const hr: SurfName[] = ['hairBrown', 'hairBlack', 'hairGrey', 'hairFair'];
      return { ...base, hair: hr[variant % 4], hairStyle: 'side', jacket: 'white', stripes: st[variant % 4], tie: 'bow', tieMat: 'tie', trousers: 'white', hat: 'boater', moustache: ms[variant % 4], shoes: 'shoe' };
    }
    case 'midgley':
      return { ...base, hair: 'hairBrown', hairStyle: 'side', jacket: 'waistcoat', waistcoat: 'waistcoat', sleeve: 'shirt', rolled: true, tie: 'long', tieMat: 'tie', trousers: 'trousers' };
    case 'photographer':
      return { ...base, hair: 'hairBrown', jacket: 'tweed', tie: 'long', trousers: 'tweed', hat: variant === 1 ? 'bowler' : 'cap', moustache: variant === 2 ? 'clipped' : 'none', prop: 'flash' };
    case 'millionaire':
      return { ...base, skin: 'skinOld', hair: 'hairGrey', jacket: 'overcoat', longCoat: 'overcoat', furCollar: true, tie: 'bow', tieMat: 'white', trousers: 'dinner', hat: 'topHat', moustache: 'walrus', gloves: 'white' };
    case 'friend':
      return { ...base, hair: 'hairBrown', jacket: 'overcoat', longCoat: 'overcoat', tie: 'bow', tieMat: 'tie', trousers: 'dinner', hat: 'bowler', moustache: 'clipped', prop: 'hanky' };
    case 'lady':
      return { ...base, hair: 'hairBrown', hairStyle: 'bun', jacket: 'coatGown', longCoat: 'coatGown', skirt: 'coatGown', tie: 'none', hat: 'ladyHat', gloves: 'white', furCollar: true };
    case 'sailor':
      return { ...base, hair: 'hairBrown', hairStyle: 'short', jacket: 'jersey', tie: 'none', trousers: 'serge', shoes: 'boot', hat: 'sailorCap', moustache: variant === 1 ? 'walrus' : 'none' };
    case 'groom':
      return { ...base, hair: 'hairBrown', hairStyle: 'side', jacket: 'suitGrey', tie: 'long', tieMat: 'tie', trousers: 'suitGrey', carnation: 'carnationWhite' };
    case 'bride':
      return { ...base, hair: 'hairFair', hairStyle: 'bun', jacket: 'lace', skirt: 'lace', tie: 'none', hat: 'veil' };
    case 'technician':
      return { ...base, hair: 'hairBrown', hairStyle: 'short', jacket: 'labcoat', longCoat: 'labcoat', tie: 'long', tieMat: 'tie', trousers: 'suitGrey', hat: 'cap' };
    case 'official':
      return { ...base, skin: 'skinOld', hair: 'hairGrey', hairStyle: 'side', jacket: 'suitGrey', tie: 'long', tieMat: 'tie', trousers: 'suitGrey' };
  }
}

// ====================================================================== props
/** the crooner's boater: flat crown, a stiff brim, a black band; origin at the seat */
function boater(mode: Mode, env?: THREE.Texture) {
  const g = new THREE.Group();
  const straw = surfMat('straw', mode, env);
  const band = surfMat('band', mode, env);
  g.add(mesh(lathe([[0.0, 0.07], [0.088, 0.07], [0.094, 0.066], [0.096, 0.0], [0.17, 0.0], [0.172, -0.006], [0.165, -0.008], [0.094, -0.004], [0.09, 0.06], [0.0, 0.062]], 0.86, 40), straw));
  g.add(mesh(lathe([[0.0975, 0.0], [0.0985, 0.03], [0.0975, 0.031]], 0.86, 40), band));
  return g;
}
function topHat(mode: Mode, env?: THREE.Texture) {
  const g = new THREE.Group();
  const silk = surfMat('silk', mode, env);
  g.add(mesh(lathe([[0.0, 0.17], [0.092, 0.17], [0.096, 0.16], [0.088, 0.02], [0.092, 0.0], [0.145, 0.004], [0.152, 0.018], [0.155, 0.012], [0.14, -0.006], [0.088, -0.004], [0.084, 0.16], [0.0, 0.165]], 0.84, 40), silk));
  g.add(mesh(lathe([[0.0935, 0.008], [0.093, 0.04], [0.092, 0.041]], 0.84, 40), surfMat('band', mode, env)));
  return g;
}
function bowler(mode: Mode, env?: THREE.Texture) {
  const g = new THREE.Group();
  const felt = surfMat('hatFelt', mode, env);
  const prof: [number, number][] = [];
  for (let i = 0; i <= 10; i++) {
    const a = (Math.PI / 2) * (i / 10);
    prof.push([Math.sin(a) * 0.098, 0.005 + Math.cos(a) * 0.105]);
  }
  prof.push([0.13, 0.0], [0.138, 0.014], [0.132, -0.004], [0.096, -0.004], [0.0, 0.08]);
  g.add(mesh(lathe(prof, 0.86, 36), felt));
  return g;
}
function flatCap(mode: Mode, env?: THREE.Texture) {
  const g = new THREE.Group();
  const tw = surfMat('tweed', mode, env);
  const c = mesh(ell(0.108, 0.05, 0.115, 24), tw, [0, 0.01, 0.012]);
  g.add(c);
  const peak = mesh(ell(0.08, 0.008, 0.06, 16), tw, [0, -0.012, 0.1], [0.2, 0, 0]);
  g.add(peak);
  return g;
}
function sailorCap(mode: Mode, env?: THREE.Texture) {
  const g = new THREE.Group();
  g.add(mesh(lathe([[0.0, 0.05], [0.115, 0.055], [0.118, 0.045], [0.096, 0.0], [0.094, -0.01], [0.0, 0.0]], 0.9, 32), surfMat('serge', mode, env)));
  g.add(mesh(ell(0.075, 0.006, 0.05, 16), surfMat('silk', mode, env), [0, -0.008, 0.098], [0.25, 0, 0]));
  return g;
}
function ladyHat(mode: Mode, env?: THREE.Texture) {
  const g = new THREE.Group();
  const felt = surfMat('hatFelt', mode, env);
  g.add(mesh(lathe([[0.0, 0.09], [0.08, 0.085], [0.095, 0.03], [0.24, 0.0], [0.25, -0.014], [0.235, -0.01], [0.095, 0.0], [0.0, 0.04]], 0.92, 48), felt));
  // the plume
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0.05, 0.07, -0.02), new THREE.Vector3(0.14, 0.13, -0.06), new THREE.Vector3(0.24, 0.12, -0.12), new THREE.Vector3(0.29, 0.05, -0.16)]);
  g.add(mesh(new THREE.TubeGeometry(curve, 24, 0.022, 8), surfMat('feather', mode, env)));
  return g;
}
function veil(mode: Mode, env?: THREE.Texture) {
  const g = new THREE.Group();
  const m = surfMat('lace', mode, env, null, { transparent: true, opacity: 0.72, side: THREE.DoubleSide });
  g.add(mesh(lathe([[0.0, 0.02], [0.07, 0.015], [0.1, -0.05], [0.13, -0.2], [0.17, -0.42]], 0.8, 32).translate(0, 0, -0.03), m));
  g.add(mesh(new THREE.TorusGeometry(0.085, 0.012, 8, 24).rotateX(Math.PI / 2), surfMat('feather', mode, env), [0, 0.01, 0]));
  return g;
}
/** the cheerleader's megaphone: mouthpiece at the origin, +Z out of the bell; a handle on its side */
function megaphone(mode: Mode, env?: THREE.Texture) {
  const g = new THREE.Group();
  const L = 0.36;
  const shell = surfMat('megaphone', mode, env, null, { side: THREE.DoubleSide });
  const prof: [number, number][] = [[0.021, 0.0], [0.024, 0.006], [0.028, 0.03]];
  for (let i = 1; i <= 12; i++) {
    const u = i / 12;
    prof.push([0.028 + (0.085 - 0.028) * Math.pow(u, 1.15), 0.03 + (L - 0.03) * u]);
  }
  prof.push([0.091, L + 0.004], [0.089, L + 0.008]);
  const geo = lathe(prof, 1, 36);
  geo.rotateX(Math.PI / 2);
  g.add(mesh(geo, shell));
  // a painted band near the bell
  const band = lathe([[0.0755, L - 0.07], [0.0805, L - 0.03], [0.0802, L - 0.03], [0.0752, L - 0.07]], 1, 36);
  band.rotateX(Math.PI / 2);
  g.add(mesh(band, surfMat('megaBand', mode, env)));
  // the handle (a wooden loop on the underside)
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, -0.032, 0.07), new THREE.Vector3(0, -0.075, 0.1), new THREE.Vector3(0, -0.08, 0.15), new THREE.Vector3(0, -0.052, 0.19)]);
  g.add(mesh(new THREE.TubeGeometry(curve, 16, 0.009, 8), surfMat('wood', mode, env)));
  return g;
}
/** the photographer's flash pan on its T-handle (origin = the grip) */
function flashPan(mode: Mode, env?: THREE.Texture) {
  const g = new THREE.Group();
  const met = surfMat('metal', mode, env);
  g.add(mesh(capDown(0.009, 0.12), met, [0, 0.06, 0]).rotateX(Math.PI));
  const tray = mesh(new THREE.BoxGeometry(0.2, 0.012, 0.06), met, [0, 0.13, 0.0]);
  g.add(tray);
  return g;
}
function hanky(mode: Mode, env?: THREE.Texture) {
  const g = new THREE.Group();
  const geo = new THREE.PlaneGeometry(0.16, 0.2, 6, 6);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getY(i) * 30 + p.getX(i) * 12) * 0.01);
  geo.computeVertexNormals();
  geo.translate(0, -0.1, 0);
  g.add(mesh(geo, surfMat('white', mode, env, null, { side: THREE.DoubleSide })));
  return g;
}

// ====================================================================== build a figure
export function buildFigure(role: Role, variant: number, mode: Mode, env?: THREE.Texture): FigureParts {
  const C = costume(role, variant);
  const k = (STATURE[role][variant % STATURE[role].length] ?? 1.78) / RIG.crown;
  const gi = GIRTH[role][variant % GIRTH[role].length] ?? 1;
  const M = (n: SurfName) => surfMat(n, mode, env);
  const skin = M(C.skin);
  const jacketMap = C.stripes ? stripeTexture(C.stripes[0], C.stripes[1], mode) : null;
  const jacket = jacketMap ? surfMat(C.jacket, mode, env, jacketMap, { color: 0xffffff }) : M(C.jacket);
  const sleeveMat = C.sleeve ? M(C.sleeve) : jacket;
  const handMat = C.gloves ? M(C.gloves) : skin;

  const root = new THREE.Group();
  root.scale.setScalar(k);
  const body = new THREE.Object3D();
  root.add(body);
  const hips = new THREE.Object3D();
  hips.position.y = RIG.hips;
  body.add(hips);
  const spine = new THREE.Object3D();
  spine.position.y = RIG.spine;
  hips.add(spine);
  const chest = new THREE.Object3D();
  chest.position.y = RIG.chest;
  spine.add(chest);
  const neck = new THREE.Object3D();
  neck.position.y = RIG.neck;
  chest.add(neck);
  const head = new THREE.Object3D();
  head.position.y = RIG.head;
  neck.add(head);

  // ---- torso: the pelvis (trousers + jacket hem) on the hips, the jacket on the spine
  const W = gi;
  const trousers = M(C.trousers);
  hips.add(mesh(lathe([[0.0, -0.13], [0.15 * W, -0.12], [0.165 * W, -0.04], [0.155 * W, 0.06], [0.0, 0.08]], 0.66), trousers));
  const jProf: [number, number][] = [
    [0.0, -0.2],
    [0.168 * W, -0.19],
    [0.165 * W, -0.06],
    [0.152 * W, 0.04],
    [0.158 * W, 0.18],
    [0.178 * W, 0.3],
    [0.19 * W, 0.37],
    [0.16 * W, 0.41],
    [0.07, 0.43],
    [0.0, 0.435],
  ];
  if (C.longCoat) jProf[0] = [0.0, -0.62], jProf.splice(1, 0, [0.24 * W, -0.62], [0.2 * W, -0.35]);
  spine.add(mesh(lathe(jProf, 0.64), jacket));
  // the shirt front, bow tie, lapels, carnation (on the chest's front surface)
  const frontZ = (y: number) => 0.155 * W * 0.64 + (y > 0.2 ? -0.02 * (y - 0.2) / 0.2 : 0);
  if (C.shirt && (C.lapels || C.tie !== 'none') && !C.longCoat) {
    const v = new THREE.Shape();
    v.moveTo(-0.06, 0.4);
    v.lineTo(0.06, 0.4);
    v.lineTo(0.012, 0.12);
    v.lineTo(-0.012, 0.12);
    v.closePath();
    const sg = new THREE.ShapeGeometry(v, 4);
    spine.add(mesh(sg, M(C.shirt), [0, -0.0, frontZ(0.3) + 0.004]));
  }
  if (C.lapels) {
    for (const sx of [-1, 1]) {
      const l = new THREE.Shape();
      l.moveTo(sx * 0.06, 0.405);
      l.lineTo(sx * 0.1, 0.33);
      l.lineTo(sx * 0.06, 0.3);
      l.lineTo(sx * 0.016, 0.12);
      l.lineTo(sx * 0.008, 0.12);
      l.closePath();
      const lg = new THREE.ExtrudeGeometry(l, { depth: 0.004, bevelEnabled: false });
      spine.add(mesh(lg, M(C.lapels), [0, 0, frontZ(0.3) + 0.003]));
    }
  }
  if (C.waistcoat) {
    spine.add(mesh(lathe([[0.0, -0.06], [0.158 * W, -0.06], [0.154 * W, 0.06], [0.16 * W, 0.2], [0.0, 0.21]], 0.66), M(C.waistcoat)));
  }
  if (C.tie === 'bow') {
    const bt = M(C.tieMat);
    const tieY = 0.405;
    for (const sx of [-1, 1]) {
      const wing = mesh(new THREE.ConeGeometry(0.018, 0.04, 12), bt, [sx * 0.02, tieY, frontZ(0.4) + 0.012], [0, 0, sx * -Math.PI / 2]);
      wing.scale.set(1, 1, 0.6);
      spine.add(wing);
    }
    spine.add(mesh(ell(0.008, 0.01, 0.008), bt, [0, tieY, frontZ(0.4) + 0.014]));
  } else if (C.tie === 'long') {
    spine.add(mesh(new THREE.BoxGeometry(0.035, 0.26, 0.006), M(C.tieMat), [0, 0.28, frontZ(0.28) + 0.006], [0.0, 0, 0]));
  }
  if (C.carnation) {
    const cm = M(C.carnation);
    const cg = new THREE.Group();
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      cg.add(mesh(ell(0.011, 0.011, 0.008, 10), cm, [Math.cos(a) * 0.009, Math.sin(a) * 0.009, 0.004]));
    }
    cg.add(mesh(ell(0.012, 0.012, 0.01, 12), cm, [0, 0, 0.008]));
    cg.position.set(0.085, 0.32, frontZ(0.32) + 0.012);
    spine.add(cg);
  }
  if (C.furCollar) {
    spine.add(mesh(new THREE.TorusGeometry(0.13 * W, 0.035, 10, 28).rotateX(Math.PI / 2).scale(1, 1, 0.75), M('fur'), [0, 0.39, 0]));
  }
  if (C.skirt) {
    hips.add(mesh(lathe([[0.0, 0.06], [0.15 * W, 0.06], [0.2 * W, -0.25], [0.3 * W, -0.7], [0.36 * W, -0.97], [0.0, -0.98]], 0.86, 36), M(C.skirt)));
  }

  // ---- neck and head
  neck.add(mesh(capDown(0.052, 0.07).translate(0, 0.09, 0), skin));
  // the collar (stand collar on the neck's base)
  neck.add(mesh(lathe([[0.058, -0.01], [0.06, 0.035], [0.058, 0.036]], 0.92, 24), M(C.shirt)));
  const face = new THREE.Object3D();
  head.add(face);
  face.add(mesh(ell(0.08, 0.108, 0.096, 32), skin, [0, 0.1, 0.0]));
  // jaw and chin
  face.add(mesh(ell(0.064, 0.052, 0.075, 24), skin, [0, 0.045, 0.02]));
  // nose
  face.add(mesh(ell(0.013, 0.026, 0.016, 12), skin, [0, 0.082, 0.096], [-0.25, 0, 0]));
  // ears
  for (const sx of [-1, 1]) face.add(mesh(ell(0.01, 0.026, 0.018, 12), skin, [sx * 0.08, 0.09, -0.005]));
  // cheeks (the crooner's smile lifts them)
  for (const sx of [-1, 1]) face.add(mesh(ell(0.028, 0.022, 0.02, 14), skin, [sx * 0.04, 0.068, 0.08]));
  // hair
  const hair = M(C.hair);
  if (C.hairStyle !== 'none') {
    const cap = new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, C.hairStyle === 'slick' ? 1.25 : 1.15);
    cap.scale(0.086, 0.114, 0.101);
    face.add(mesh(cap, hair, [0, 0.106, -0.008], [-0.22, 0, 0]));
    if (C.hairStyle === 'bun') face.add(mesh(ell(0.05, 0.045, 0.04), hair, [0, 0.14, -0.09]));
    if (C.hairStyle === 'slick') {
      // the centre parting: a dark groove
      face.add(mesh(new THREE.BoxGeometry(0.004, 0.003, 0.14), M('lash'), [0, 0.214, 0.0], [-0.12, 0, 0]));
    }
  }
  // eyes and lids
  const lids: THREE.Object3D[] = [];
  const brows: THREE.Object3D[] = [];
  for (const sx of [-1, 1]) {
    const eye = new THREE.Object3D();
    eye.position.set(sx * RIG.eye[0], RIG.eye[1], RIG.eye[2]);
    face.add(eye);
    eye.add(mesh(ell(0.014, 0.012, 0.01, 14), M('sclera')));
    eye.add(mesh(ell(0.0065, 0.0065, 0.003, 12), M('iris'), [0, 0, 0.0085]));
    const lid = new THREE.Object3D();
    const lg = new THREE.SphereGeometry(0.0158, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    lg.scale(1, 0.95, 0.85);
    lid.add(mesh(lg, skin));
    // the lash line along the lid's edge
    lid.add(mesh(new THREE.TorusGeometry(0.0145, 0.0013, 6, 20, Math.PI).rotateX(Math.PI / 2).scale(1, 1, 0.85), M('lash')));
    eye.add(lid);
    lids.push(lid);
    const brow = mesh(capDown(0.0035, 0.034).rotateZ(Math.PI / 2).translate(0.017, 0, 0), hair, [sx * 0.033 - 0.017, RIG.eye[1] + 0.024, RIG.eye[2] + 0.012]);
    face.add(brow);
    brows.push(brow);
  }
  // moustache
  if (C.moustache && C.moustache !== 'none') {
    const mm = M(C.hair);
    const big = C.moustache === 'walrus' ? 1.3 : C.moustache === 'clipped' ? 0.6 : 1;
    for (const sx of [-1, 1]) {
      const pts = C.moustache === 'handlebar'
        ? [new THREE.Vector3(0, 0.064, 0.1), new THREE.Vector3(sx * 0.02, 0.06, 0.098), new THREE.Vector3(sx * 0.04, 0.056, 0.086), new THREE.Vector3(sx * 0.052, 0.068, 0.072)]
        : [new THREE.Vector3(0, 0.064, 0.1), new THREE.Vector3(sx * 0.018 * big, 0.06, 0.098), new THREE.Vector3(sx * 0.03 * big, 0.052, 0.09)];
      face.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.0065 * big, 8), mm));
    }
  }
  const mouth = buildMouth(M('lips'), M('cavity'), M('teeth'));
  mouth.group.position.set(...RIG.mouth);
  face.add(mouth.group);

  // ---- arms (sleeve capsules), hands
  const shoulder = { L: new THREE.Object3D(), R: new THREE.Object3D() };
  const upper = { L: new THREE.Object3D(), R: new THREE.Object3D() };
  const fore = { L: new THREE.Object3D(), R: new THREE.Object3D() };
  const handP = { L: buildHand('L', handMat, !!C.gloves), R: buildHand('R', handMat, !!C.gloves) };
  for (const s of ['L', 'R'] as const) {
    const sx = s === 'L' ? 1 : -1;
    shoulder[s].position.set(sx * RIG.shoulder[0] * (0.9 + 0.1 * W), RIG.shoulder[1], RIG.shoulder[2]);
    chest.add(shoulder[s]);
    shoulder[s].add(upper[s]);
    upper[s].add(mesh(ell(0.06 * W, 0.055, 0.058 * W), jacket));
    upper[s].add(mesh(capDown(0.05 * W, RIG.upper, 0.044 * W), sleeveMat));
    fore[s].position.y = -RIG.upper;
    upper[s].add(fore[s]);
    if (C.rolled) {
      fore[s].add(mesh(capDown(0.047 * W, 0.06, 0.046 * W), sleeveMat));
      fore[s].add(mesh(capDown(0.036, RIG.fore - 0.02, 0.028), skin));
    } else {
      fore[s].add(mesh(capDown(0.044 * W, RIG.fore - 0.03, 0.038 * W), sleeveMat));
      // the cuff
      fore[s].add(mesh(capDown(0.034, 0.02).translate(0, -(RIG.fore - 0.035), 0), C.gloves ? handMat : M(C.shirt)));
    }
    handP[s].root.position.y = -RIG.fore;
    fore[s].add(handP[s].root);
  }
  // ---- legs
  const thigh = { L: new THREE.Object3D(), R: new THREE.Object3D() };
  const shin = { L: new THREE.Object3D(), R: new THREE.Object3D() };
  for (const s of ['L', 'R'] as const) {
    const sx = s === 'L' ? 1 : -1;
    thigh[s].position.set(sx * RIG.hip[0] * W, RIG.hip[1], RIG.hip[2]);
    hips.add(thigh[s]);
    shin[s].position.y = -RIG.thigh;
    thigh[s].add(shin[s]);
    if (!C.skirt) {
      thigh[s].add(mesh(capDown(0.075 * W, RIG.thigh, 0.058 * W), trousers));
      shin[s].add(mesh(capDown(0.056 * W, RIG.shin - 0.02, 0.05 * W), trousers));
    }
    // the shoe
    const shoe = mesh(ell(0.048, 0.04, 0.13, 16), M(C.shoes), [0, -RIG.shin - 0.0, 0.05]);
    shin[s].add(shoe);
  }

  // ---- props
  let hat: THREE.Object3D | undefined;
  let hatGrip: THREE.Vector3 | undefined;
  switch (C.hat) {
    case 'boater':
      hat = boater(mode, env);
      hatGrip = new THREE.Vector3(0.11, 0.0, 0.12);
      break;
    case 'topHat':
      hat = topHat(mode, env);
      hatGrip = new THREE.Vector3(0.0, 0.17, 0.0);
      break;
    case 'bowler':
      hat = bowler(mode, env);
      hatGrip = new THREE.Vector3(0.0, 0.11, 0.0);
      break;
    case 'cap':
      hat = flatCap(mode, env);
      hatGrip = new THREE.Vector3(0.0, -0.01, 0.15);
      break;
    case 'sailorCap':
      hat = sailorCap(mode, env);
      hatGrip = new THREE.Vector3(0.0, -0.005, 0.12);
      break;
    case 'ladyHat':
      hat = ladyHat(mode, env);
      hatGrip = new THREE.Vector3(0.2, 0.0, 0.1);
      break;
    case 'veil':
      hat = veil(mode, env);
      break;
  }
  let mega: THREE.Object3D | undefined;
  let megaGrip: THREE.Vector3 | undefined;
  if (C.megaphone) {
    mega = megaphone(mode, env);
    megaGrip = new THREE.Vector3(0, -0.078, 0.13);
  }
  let propR: THREE.Object3D | undefined;
  if (C.prop === 'flash') propR = flashPan(mode, env);
  if (C.prop === 'hanky') propR = hanky(mode, env);

  root.traverse((o) => {
    o.castShadow = true;
    o.receiveShadow = true;
  });
  return { root, body, hips, spine, chest, neck, head, shoulder, upper, fore, hand: handP, thigh, shin, skirt: !!C.skirt, mouth, lids, brows, hat, hatGrip, megaphone: mega, megaGrip, propR, k, girth: gi, eyesOpen: C.eyesOpen };
}
