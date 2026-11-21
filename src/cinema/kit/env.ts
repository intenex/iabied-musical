import * as THREE from 'three';

/**
 * ENV: a room for metal, lacquer and glass to reflect (sweep 10; opt-in, nothing calls it by default).
 *
 * The renderer's default environment is three's RoomEnvironment: an even white box. Polished things reflect it as an
 * anonymous milky sheen. A room here is a dim floor, walls and ceiling plus a few soft LIGHT CARDS (a key window, a
 * warm bounce, a lamp, a strip), drawn by one shader and prefiltered once into an environment map: brass shows a
 * window with its glazing bars, a dark floor under it and a warm edge from the other side. No downloaded assets, the
 * same picture on every run, built once per room (about 15 ms) and cached; nothing is added to a frame's cost.
 *
 * ── The calls ─────────────────────────────────────────────────────────────────────────────────────────────
 *   const room = envRoom(cin, 'desk');                    a named room (ROOMS below), or your own EnvRoom object
 *   const room = envRoom(cin, 'desk', { turn: 40 });      the whole room turned 40 degrees about the vertical
 *   const room = envRoom(cin, 'console', { fill: 0.2 });  the cards in a near-black room: streaks on glass, no veil
 *   const use = useEnv(root, room, 1, { only: shiny });   every metal, glossy, coated or glass material under root
 *                                                         reflects the room (matte paper and cloth keep their light)
 *   use.set(0.6);  use.turn(0.3);                         per shot or per frame: strength; the room's turn in radians
 *                                                         (turn it slowly with a move and the window slides over the metal)
 *   filmEnv(cin, 'desk', 1);                              the whole film's default environment instead (see below)
 *
 * ── What to know ──────────────────────────────────────────────────────────────────────────────────────────
 * - An environment lights as well as reflects: it is every Standard/Physical material's ambient fill. A room here is
 *   darker and more shaped than the default, so a matte thing that takes it loses fill. That is why `only: shiny`
 *   exists: reflections change, the film's fill does not. Drop the filter (or use filmEnv) to light the whole set by
 *   the room, then check the set's exposure.
 * - three reads `material.envMapIntensity` ONLY when the material has its own envMap. A material that never had one
 *   took the default room at strength 1 whatever its field said. After useEnv the field counts (times k), so a
 *   material built with `envMapIntensity: 0.3` gets dimmer reflections than before: set the field, or raise k.
 * - Directions are the subject's: turn 0 is toward +z (where most shots' cameras stand), 90 the subject's +x, 180
 *   behind it; rise 90 is straight up. A card behind the camera shows in faces turned to the lens; a card at 120 to
 *   180 shows on edges as a rim. If the film's camera stands elsewhere, `turn` the room; if its up isn't +y (a page
 *   in the xy plane), pass `up` and `front`.
 * - A flat polished face shows ONE patch of the room: what lies in its mirror direction. Every room therefore has a
 *   broad soft FRONT card (the photographer's white card behind the camera) so plates facing the lens stay lit and
 *   take a gradient. If a plate goes dark, the room is turned wrong for that shot: `turn` it, or `use.turn()`.
 * - The same front card and the walls lie on glass, gloss paint and dark sets as a milky veil. `fill` scales them:
 *   1 for metal plates, 0.1 to 0.25 for glass and for anything on a dark set (only streaks and glints are left).
 * - A polished curve shows the cards sharp, bars and all; roughness 0.3 and up shows soft blobs. `blur` softens
 *   every card (0.03 is the default; 0.01 for mirror chrome, 0.06 for an out-of-focus room).
 * - Try a room on a film without editing it: `&envdev=desk,k:1.2,fill:0.3,turn:40` on the studio URL (see devEnv).
 *   Without `all:1` only shiny materials take it; with it the whole set does.
 */

/** A light card on the room's wall: a soft rectangle or disc of light, placed by direction from the subject */
export interface EnvCard {
  /** [turn, rise] in degrees: turn 0 = +z (the usual camera side), 90 = +x, -90 = -x, 180 = behind; rise 90 = overhead, negative = below */
  at: [number, number];
  /** angular size in degrees, [across, up] */
  size: [number, number];
  /** its colour (sRGB hex) */
  color: number;
  /** its brightness in scene light: 1 is lit white paper; a window 4 to 8, a soft bounce 0.4 to 1, a small lamp 8 to 30 */
  power: number;
  /** 0..1 how much of the card (from its edge inward) fades out: 0.1 a softbox with an edge, 1 a glow (default 0.25) */
  soft?: number;
  /** a disc (a lamp, a moon) instead of a rectangle */
  round?: boolean;
  /** a window's panes, [across, up]: dark glazing bars between them (they show in polished metal and glass) */
  bars?: [number, number];
  /** turned about its own direction, degrees (a strip light that runs at an angle) */
  roll?: number;
  /** the room's broad fill card (the white card behind the camera): `fill` in envRoom's options scales it with the walls */
  fill?: boolean;
}

/** A room: its own dim surfaces and its light cards (at most 8) */
export interface EnvRoom {
  /** the floor, the walls at eye level and the ceiling (sRGB hex); they blend into each other */
  floor: number;
  wall: number;
  ceiling: number;
  /**
   * the room's own brightness (its colours are multiplied by it): 0.6 a night room, 0.9 a lit one. Keep the walls and
   * ceiling near a third to a half of paper white: a plate that faces away from every card mirrors them, and a black
   * room turns it black (the default room it replaces is even and bright)
   */
  level: number;
  cards: EnvCard[];
}

export type RoomName = 'desk' | 'night' | 'console' | 'arcade' | 'evening' | 'studio';

/**
 * The rooms. Each is plain data: copy one and change it (`envRoom(cin, { ...ROOMS.desk, level: 0.1 })`), or add a
 * card (`cards: [...ROOMS.desk.cards, { at: [150, 20], size: [8, 60], color: 0xffffff, power: 5 }]`).
 */
export const ROOMS: Record<RoomName, EnvRoom> = {
  /** a desk by a tall window: cool daylight high on the left, a warm bounce off wood and paper low on the right, a lamp behind (Nos. 13, 07) */
  desk: {
    floor: 0x6b5a4a,
    wall: 0xb4aca0,
    ceiling: 0xcfc9be,
    level: 0.9,
    cards: [
      { at: [10, 25], size: [140, 110], color: 0xffe2bd, power: 0.5, soft: 1, fill: true }, // the front card: lamp-warm
      { at: [-55, 38], size: [50, 60], color: 0xdfe9ff, power: 6, soft: 0.12, bars: [2, 3] }, // the window
      { at: [60, -20], size: [90, 40], color: 0xffd9a8, power: 0.7, soft: 0.8 }, // warm bounce off the desk
      { at: [140, 30], size: [14, 14], color: 0xffc890, power: 9, soft: 0.5, round: true }, // a lamp behind: the rim
    ],
  },
  /** night: a small cool moon high on the left, a cool line behind for the rim, one warm practical low on the right (Nos. 06, 10, 17) */
  night: {
    floor: 0x1c2030,
    wall: 0x4a5878,
    ceiling: 0x5a6c98,
    level: 0.6,
    cards: [
      { at: [-10, 30], size: [130, 100], color: 0xbfd0ff, power: 0.3, soft: 1, fill: true }, // the front card: sky glow
      { at: [-40, 55], size: [16, 16], color: 0xcfe0ff, power: 14, soft: 0.35, round: true }, // the moon
      { at: [150, 20], size: [70, 8], color: 0x8fb4ff, power: 2.2, soft: 0.5 }, // a cool line behind: the rim
      { at: [70, -8], size: [20, 12], color: 0xffb070, power: 2.5, soft: 0.7 }, // a warm practical
    ],
  },
  /** a control room: two fluorescent strips overhead, institutional green-grey walls, amber lamp glow from the panel below, a cool doorway behind (No. 14) */
  console: {
    floor: 0x5a5f62,
    wall: 0x9fae9f,
    ceiling: 0xc4c9bd,
    level: 0.8,
    cards: [
      { at: [0, 20], size: [140, 100], color: 0xeef6ee, power: 0.45, soft: 1, fill: true }, // the front card: the lit room behind the operator
      { at: [-30, 62], size: [9, 95], color: 0xeaf6ee, power: 7, soft: 0.2 }, // fluorescent strip
      { at: [35, 62], size: [9, 95], color: 0xeaf6ee, power: 5, soft: 0.2 }, // fluorescent strip
      { at: [0, -25], size: [120, 25], color: 0xffb347, power: 0.5, soft: 0.9 }, // amber glow from the panel's lamps
      { at: [165, 5], size: [18, 40], color: 0xbfd8ff, power: 1.5, soft: 0.3 }, // a doorway behind
    ],
  },
  /** an arcade at night: a magenta strip left, a cyan strip right, a warm marquee of panels overhead, a little white from the front (Nos. 02, 09) */
  arcade: {
    floor: 0x26262e,
    wall: 0x5a4a6e,
    ceiling: 0x66588a,
    level: 0.7,
    cards: [
      { at: [0, 20], size: [130, 100], color: 0xffe8d0, power: 0.45, soft: 1, fill: true }, // the front card
      { at: [-80, 15], size: [10, 70], color: 0xff3fa4, power: 5, soft: 0.3 }, // magenta tube
      { at: [80, 15], size: [10, 70], color: 0x35e0ff, power: 5, soft: 0.3 }, // cyan tube
      { at: [0, 65], size: [80, 14], color: 0xffd27a, power: 6, soft: 0.25, bars: [8, 1] }, // the marquee's panels
    ],
  },
  /** home in the evening: a dusk-blue window on the left, a warm shaded lamp on the right, the lamp's glow on the ceiling (Nos. 11, 16) */
  evening: {
    floor: 0x4a3a30,
    wall: 0xa08672,
    ceiling: 0xb8a290,
    level: 0.8,
    cards: [
      { at: [10, 20], size: [130, 100], color: 0xffe6cc, power: 0.45, soft: 1, fill: true }, // the front card
      { at: [-70, 25], size: [40, 55], color: 0x9ec4ff, power: 4.5, soft: 0.12, bars: [2, 2] }, // the dusk window
      { at: [65, 20], size: [22, 26], color: 0xffb878, power: 8, soft: 0.6, round: true }, // the shaded lamp
      { at: [20, 80], size: [70, 50], color: 0xffe2c4, power: 0.5, soft: 0.9 }, // its glow on the ceiling
    ],
  },
  /** a product stage: one big softbox overhead, a cool strip behind on the left and a warm one on the right for rims, a faint bounce from the table (No. 04's lacquer, anything neutral) */
  studio: {
    floor: 0x44444a,
    wall: 0x9a9aa2,
    ceiling: 0xb8b8c2,
    level: 0.9,
    cards: [
      { at: [0, 20], size: [130, 100], color: 0xffffff, power: 0.5, soft: 1, fill: true }, // the front card
      { at: [-15, 68], size: [70, 45], color: 0xffffff, power: 5, soft: 0.15 }, // the overhead softbox
      { at: [-115, 10], size: [8, 75], color: 0xeaf2ff, power: 6, soft: 0.25 }, // cool rim strip
      { at: [120, 10], size: [8, 75], color: 0xfff1e0, power: 4, soft: 0.25 }, // warm rim strip
      { at: [0, -30], size: [100, 25], color: 0xffffff, power: 0.4, soft: 0.9 }, // bounce from the table
    ],
  },
};

/** the most cards a room can hold (the shader's array size) */
const MAX_CARDS = 8;
/** the prefilter's default softening (PMREM sigma, radians): the cards' edges on a mirror */
const ENV_BLUR = 0.03;
/** how dark a window's glazing bars are (0 = black, 1 = no bars) and their half-width as a share of a pane */
const BAR_DARK = 0.12;
const BAR_WIDTH = 0.05;

const ROOM_VERT = /* glsl */ `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const ROOM_FRAG = /* glsl */ `precision highp float;
#define MAXC ${MAX_CARDS}
uniform vec3 uFloor, uWall, uCeil, uUp;
uniform int uN;
uniform vec3 uDir[MAXC], uTx[MAXC], uTy[MAXC], uCol[MAXC];
uniform vec4 uShape[MAXC]; // half-size (tangents of the half-angles) x, y; soft; round
uniform vec2 uBars[MAXC];
varying vec3 vDir;
void main(){
  vec3 d = normalize(vDir);
  // the room itself: floor below, walls at eye level, ceiling above
  float up = dot(d, uUp);
  vec3 c = up > 0.0 ? mix(uWall, uCeil, smoothstep(0.0, 0.9, up)) : mix(uWall, uFloor, smoothstep(0.0, 0.35, -up));
  for (int i = 0; i < MAXC; i++){
    if (i >= uN) break;
    float z = dot(d, uDir[i]);
    if (z <= 0.02) continue;
    // the card's own plane, one unit from the subject
    vec2 p = vec2(dot(d, uTx[i]), dot(d, uTy[i])) / z;
    vec2 h = uShape[i].xy;
    float hm = min(h.x, h.y);
    float sd = uShape[i].w > 0.5 ? (length(p / h) - 1.0) * hm : max(abs(p.x) - h.x, abs(p.y) - h.y);
    float m = 1.0 - smoothstep(-max(uShape[i].z * hm, 1e-3), 0.0, sd);
    // glazing bars between the panes
    vec2 q = (p / h * 0.5 + 0.5) * uBars[i];
    vec2 e = abs(fract(q + 0.5) - 0.5);
    float bar = 1.0;
    if (uBars[i].x > 1.5) bar *= smoothstep(${BAR_WIDTH.toFixed(3)}, ${(BAR_WIDTH * 2).toFixed(3)}, e.x);
    if (uBars[i].y > 1.5) bar *= smoothstep(${BAR_WIDTH.toFixed(3)}, ${(BAR_WIDTH * 2).toFixed(3)}, e.y);
    c += uCol[i] * m * mix(${BAR_DARK.toFixed(3)}, 1.0, bar);
  }
  gl_FragColor = vec4(c, 1.0);
}`;

const D2R = Math.PI / 180;
const CACHE = new WeakMap<THREE.WebGLRenderer, Map<string, THREE.Texture>>();

export interface EnvRoomOpts {
  /** the whole room turned about the vertical, degrees (positive carries the front cards toward the right) */
  turn?: number;
  /** the film's up axis (default [0, 1, 0]). A film whose page lies in the xy plane with z out of the paper: [0, 0, 1] */
  up?: [number, number, number];
  /** the direction from the subject to where the camera usually stands: the cards' turn 0 (default [0, 0, 1]; with up z, [0, -1, 0] is the reader's side of the page) */
  front?: [number, number, number];
  /** the prefilter's softening (default 0.03): 0.01 for mirror chrome, 0.06 for a room that is out of focus */
  blur?: number;
  /**
   * 0..1.5 the room's own surfaces and its front card (default 1). The fill is what keeps a flat metal plate lit; on
   * glass, gloss paint and anything on a dark set it reads as a milky veil. 0.1 to 0.25 leaves the cards as streaks
   * and glints in a near-black room (gauge glass, a lens, noir sets); 1 is for metal that would otherwise go dark
   */
  fill?: number;
}

/**
 * The room as a prefiltered environment map (the kind `material.envMap` and `scene.environment` take). Built once per
 * renderer, room and options, then cached: call it wherever it is handy.
 */
export function envRoom(cin: { renderer: THREE.WebGLRenderer }, room: RoomName | EnvRoom, opts: EnvRoomOpts = {}): THREE.Texture {
  const def = typeof room === 'string' ? ROOMS[room] : room;
  if (!def) throw new Error(`envRoom: no room "${String(room)}" (rooms: ${Object.keys(ROOMS).join(', ')})`);
  if (def.cards.length > MAX_CARDS) throw new Error(`envRoom: ${def.cards.length} cards (at most ${MAX_CARDS})`);
  const turn = (opts.turn ?? 0) * D2R;
  const blur = opts.blur ?? ENV_BLUR;
  // the room's axes in the film's world: up, front (turn 0) and right (turn 90)
  const U = new THREE.Vector3(...(opts.up ?? [0, 1, 0])).normalize();
  const F = new THREE.Vector3(...(opts.front ?? [0, 0, 1]));
  F.addScaledVector(U, -F.dot(U));
  if (F.lengthSq() < 1e-6) throw new Error('envRoom: front is along up');
  F.normalize();
  const R = new THREE.Vector3().crossVectors(U, F);
  const fill = opts.fill ?? 1;
  const key = JSON.stringify([def, turn, blur, U.toArray(), F.toArray(), fill]);
  let per = CACHE.get(cin.renderer);
  if (!per) CACHE.set(cin.renderer, (per = new Map()));
  const hit = per.get(key);
  if (hit) return hit;

  const col = (hex: number, k: number) => new THREE.Color(hex).multiplyScalar(k);
  const v3 = () => new THREE.Vector3();
  const u = {
    uFloor: { value: col(def.floor, def.level * fill) },
    uWall: { value: col(def.wall, def.level * fill) },
    uCeil: { value: col(def.ceiling, def.level * fill) },
    uUp: { value: U },
    uN: { value: def.cards.length },
    uDir: { value: Array.from({ length: MAX_CARDS }, v3) },
    uTx: { value: Array.from({ length: MAX_CARDS }, v3) },
    uTy: { value: Array.from({ length: MAX_CARDS }, v3) },
    uCol: { value: Array.from({ length: MAX_CARDS }, () => new THREE.Color(0, 0, 0)) },
    uShape: { value: Array.from({ length: MAX_CARDS }, () => new THREE.Vector4(1, 1, 0.25, 0)) },
    uBars: { value: Array.from({ length: MAX_CARDS }, () => new THREE.Vector2(1, 1)) },
  };
  def.cards.forEach((c, i) => {
    const a = c.at[0] * D2R + turn;
    const r = c.at[1] * D2R;
    const dir = u.uDir.value[i].set(0, 0, 0).addScaledVector(R, Math.sin(a) * Math.cos(r)).addScaledVector(U, Math.sin(r)).addScaledVector(F, Math.cos(a) * Math.cos(r));
    // the card's across (level with the floor) and up
    const tx = u.uTx.value[i].set(0, 0, 0).addScaledVector(R, Math.cos(a)).addScaledVector(F, -Math.sin(a));
    const ty = u.uTy.value[i].crossVectors(dir, tx).normalize();
    if (c.roll) {
      const q = new THREE.Quaternion().setFromAxisAngle(dir, c.roll * D2R);
      tx.applyQuaternion(q);
      ty.applyQuaternion(q);
    }
    u.uCol.value[i].copy(col(c.color, c.power * (c.fill ? fill : 1)));
    const half = (deg: number) => Math.tan((Math.min(170, Math.max(0.5, deg)) * D2R) / 2);
    u.uShape.value[i].set(half(c.size[0]), half(c.size[1]), THREE.MathUtils.clamp(c.soft ?? 0.25, 0, 1), c.round ? 1 : 0);
    u.uBars.value[i].set(c.bars?.[0] ?? 1, c.bars?.[1] ?? 1);
  });
  const scene = new THREE.Scene();
  const geo = new THREE.SphereGeometry(10, 48, 24);
  const mat = new THREE.ShaderMaterial({ vertexShader: ROOM_VERT, fragmentShader: ROOM_FRAG, uniforms: u, side: THREE.BackSide, depthTest: false, depthWrite: false });
  scene.add(new THREE.Mesh(geo, mat));
  const pm = new THREE.PMREMGenerator(cin.renderer);
  const tex = pm.fromScene(scene, blur, 0.1, 100).texture;
  pm.dispose();
  geo.dispose();
  mat.dispose();
  tex.name = `envRoom:${typeof room === 'string' ? room : 'custom'}`;
  per.set(key, tex);
  return tex;
}

type Std = THREE.MeshStandardMaterial;
const isStd = (m: THREE.Material | undefined | null): m is Std => !!m && (m as Std).isMeshStandardMaterial === true;
function eachStd(root: THREE.Object3D, fn: (m: Std, o: THREE.Object3D) => void) {
  root.traverse((o) => {
    const mats = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
    if (!mats) return;
    for (const m of Array.isArray(mats) ? mats : [mats]) if (isStd(m)) fn(m, o);
  });
}

/**
 * A filter for useEnv: the materials whose reflections you see (metal, anything glossy, a clearcoat, glass). Matte
 * paper, cloth, skin and plaster are left with the environment they had, so the film's fill light doesn't move.
 */
export function shiny(m: THREE.MeshStandardMaterial): boolean {
  const p = m as THREE.MeshPhysicalMaterial;
  return m.metalness >= 0.5 || m.roughness <= 0.35 || (p.clearcoat ?? 0) > 0.05 || (p.transmission ?? 0) > 0.05;
}

export interface EnvUse {
  /** the materials that took the room */
  readonly materials: THREE.MeshStandardMaterial[];
  /** the reflections' strength from now on: each material's own envMapIntensity (as built) times k */
  set(k: number): void;
  /** turn the room about the vertical, radians (on top of the room's own `turn`) */
  turn(rad: number): void;
}

/**
 * Every Standard/Physical material under `root` (or only those `only` accepts) reflects `env` from now on, at k times
 * the envMapIntensity it was built with. Call it once after the meshes exist (materials made later are not reached:
 * call it again, it is cheap). Returns a handle for per-shot strength and turn.
 */
export function useEnv(root: THREE.Object3D, env: THREE.Texture, k = 1, opts: { only?: (m: THREE.MeshStandardMaterial, o: THREE.Object3D) => boolean } = {}): EnvUse {
  const materials: Std[] = [];
  eachStd(root, (m, o) => {
    if (materials.includes(m) || (opts.only && !opts.only(m, o))) return;
    if (m.userData.envBuilt === undefined) m.userData.envBuilt = m.envMapIntensity;
    // (a material that had no map of its own was compiled without one: swapping a texture for null needs a recompile)
    if (!m.envMap) m.needsUpdate = true;
    m.envMap = env;
    materials.push(m);
  });
  const use: EnvUse = {
    materials,
    set(kk: number) {
      for (const m of materials) m.envMapIntensity = (m.userData.envBuilt as number) * kk;
    },
    turn(rad: number) {
      for (const m of materials) m.envMapRotation.set(0, rad, 0);
    },
  };
  use.set(k);
  return use;
}

/**
 * The room as the film's default environment: every Standard/Physical material WITHOUT its own envMap reflects it and
 * is filled by it, at strength k (three ignores those materials' envMapIntensity). Materials that were given a map
 * explicitly (a film's own applyEnv, a hero's product environment) keep theirs: reach those with useEnv.
 */
export function filmEnv(cin: { renderer: THREE.WebGLRenderer; scene: THREE.Scene }, room: RoomName | EnvRoom, k = 1, opts: EnvRoomOpts = {}): THREE.Texture {
  const tex = envRoom(cin, room, opts);
  cin.scene.environment = tex;
  cin.scene.environmentIntensity = k;
  return tex;
}

/**
 * Look-dev (`&envdev=desk,k:1.2,fill:0.3,turn:40`, read by the Cinema; releases never pass it): lays a room over
 * whatever the film built, every frame, so a room can be judged on a film without editing it. The room's name, then
 * any of `k` (strength), `fill`, `turn` (degrees), `blur`, `up:z` (a page in the xy plane, the reader's side as the
 * front) and `all:1`. Without `all`, only shiny materials take the room (those that had no map of their own at `k`
 * times the scene's strength, the others at the strength the film gave them). With `all`, the film's default
 * environment is the room too.
 */
export function devEnv(cin: { renderer: THREE.WebGLRenderer; scene: THREE.Scene }, spec: string) {
  const [name, ...pairs] = spec.split(',');
  const o: Record<string, string> = {};
  for (const p of pairs) {
    const [key, val] = p.split(':');
    if (key && val !== undefined) o[key] = val;
  }
  if (!(name in ROOMS)) {
    console.warn(`envdev: no room "${name}" (rooms: ${Object.keys(ROOMS).join(', ')})`);
    return;
  }
  const num = (key: string, d: number) => (o[key] !== undefined && Number.isFinite(Number(o[key])) ? Number(o[key]) : d);
  const tex = envRoom(cin, name as RoomName, {
    turn: num('turn', 0),
    fill: num('fill', 1),
    blur: num('blur', ENV_BLUR),
    ...(o.up === 'z' ? { up: [0, 0, 1] as [number, number, number], front: [0, -1, 0] as [number, number, number] } : {}),
  });
  const kk = num('k', 1);
  const all = o.all === '1';
  if (all) {
    cin.scene.environment = tex;
    cin.scene.environmentIntensity = kk;
  }
  eachStd(cin.scene, (m) => {
    if (m.envMap === tex) return;
    if (m.envMap) {
      if (all || shiny(m)) m.envMap = tex;
    } else if (!all && shiny(m)) {
      // (it took the film's default environment at the scene's strength until now: keep that strength, times k)
      m.envMap = tex;
      m.envMapIntensity = (cin.scene.environmentIntensity ?? 1) * kk;
      m.needsUpdate = true;
    }
  });
}
