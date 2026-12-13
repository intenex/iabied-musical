import * as THREE from 'three';
import { Aisle, aisleReady, frostWriting, shelfLights, AISLE_W, CAB_D, DOOR_H, DOOR_Y, DOOR_W } from '../../../heroes/ic-aisle.ts';
import { Cone, MeltBowl, Scoop, Tower, initAreaLights, scoopReady } from '../../../heroes/ic-scoop.ts';
import { ShelfTag, Stamp, tagReady, TAG_H, type PrintBox } from '../../../heroes/ic-tag.ts';
import { PredictionBubble } from '../../../heroes/ic-saucer.ts';
import { IC } from '../palette.ts';
import { studioEnv } from '../../../heroes/ic-studio.ts';
import type { Cinema } from '../../../cinema.ts';
import { CHORUS } from '../copy.ts';
import { Exhibits } from './ch-exhibits.ts';
import { MUSEUM_PLINTH, Vitrine, type Occluder } from './ch-vitrine.ts';

const PLACE_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('frostplace') !== '0';
/** the frost slogan on the R5 door (choruses 1 and 2): the rows' pitch (1 = the type size), and the shelf lights
 *  behind the glass that no row may stand on: the block moves up or down, the least it can, until each light runs
 *  between two rows or clear of the block by `clear` m, and tall type (Japanese, Chinese) gets smaller until the block's
 *  ink is no taller than `maxH` m (`eye`: the lens's height and its distance from the glass,
 *  for where the lights appear on the pane). `follow`: how much of that move the shot's camera makes with it
 *  (16:9, 9:16), and `drop` how far below the block's middle it then aims (m), so the taller block's last row
 *  stays clear of the read-along. `&frostplace=0` = the old placement. */
export const FROST_PLACE = PLACE_ON
  ? { lead: 1.1, clear: 0.017, maxH: 0.4, eye: { y: 1.12, d: 1.2 }, follow: { L: 1, P: 0 }, drop: { L: 0.03, P: 0 } }
  : { lead: 1.02, clear: 0, maxH: 0, eye: { y: 1.12, d: 1.2 }, follow: { L: 0, P: 0 }, drop: { L: 0, P: 0 } };
/** ch1's NO! ×3 on the shelf tag: their size (the tag's width is 1) and where they land (face u, v; 0, 0 is bottom left) */
const NO_STAMPS = { size: 0.2, u: [0.56, 0.78, 0.66], v: [0.36, 0.33, 0.6] };
/** (sweep 10 round 9) when a language's words run long on the tag (Japanese エネルギー？ reached under the first two
 *  stamps), the stamps take the first of these layouts that lands on no printed value and on no arrow, measured from
 *  the tag as drawn (`ShelfTag.frontPrint`): NO_STAMPS first (English and Chinese keep it), then `alt` (smaller: one
 *  right of the GOT row, two right of the TRAINED FOR row, short of the arrow). `&stampfit=0` = always NO_STAMPS. */
const STAMP_FIT = {
  on: typeof location === 'undefined' || new URLSearchParams(location.search).get('stampfit') !== '0',
  alt: { size: 0.17, u: [0.84, 0.6, 0.79], v: [0.33, 0.62, 0.63] },
  /** clearance kept from print (face uv) */
  gap: 0.01,
};
type StampLayout = { size: number; u: number[]; v: number[] };
const STAMP_ROT = [-0.22, 0.18, -0.08];
/** does a layout land a stamp on the tag's print? (each stamp's turned box against each printed box) */
function stampsCover(L: StampLayout, print: PrintBox[]) {
  return L.u.some((u, k) => {
    const r = Math.abs(STAMP_ROT[k]);
    const hw = (L.size / 2) * Math.cos(r) + (L.size / 4) * Math.sin(r) + STAMP_FIT.gap;
    const hh = ((L.size / 2) * Math.sin(r) + (L.size / 4) * Math.cos(r)) / TAG_H + STAMP_FIT.gap;
    return print.some((b) => u + hw > b.u0 && u - hw < b.u1 && L.v[k] + hh > b.v0 && L.v[k] - hh < b.v1);
  });
}
/**
 * THE CHORUS SET (builder A): one freezer aisle and everything the three
 * choruses put in it, built once and shared by ch1, ch2 and ch3 (chorus.ts
 * re-parents `root` into whichever chorus is on screen and poses it).
 *
 * Where things stand (aisle metres; the aisle runs toward -z, right wall at x = +AISLE_W/2):
 *   HERO door R3: a stocked freezer standing open behind the tower; the tower
 *     (cone + strawberry, mint, vanilla, chocolate + cherry) stands on a pink
 *     pedestal IN THE AISLE in front of it (the freezer is its lit backdrop and
 *     backlight: shelves of tubs, LED lines, cold fog); the shelf tag hangs in
 *     the doorway from the cabinet's top edge, camera side of the tower.
 *   FROZEN door R2 (ch1): a dark case; in front of it, in the aisle, a counter
 *     with the same serving melted and frozen.
 *   AI door R2 (ch3 only): the AI's Cherenkov scoop behind the glass, exhibit No. 5 in ch2's museum: a cold
 *     vitrine (ch-vitrine.ts, AI_CASE), the cone in its chrome holder on a walnut plinth, a brass plaque.
 *   MISS doors R6–R7: the aliens' prediction bubbles (builder B's) bounce off the glass.
 *   FROST door R5: the frost writing "YOU DON'T GET / WHAT YOU / TRAIN FOR".
 *   ch2's exhibits (ch-exhibits.ts) and the NEXT AISLE: AI door.
 */

/** the hero cabinet (the tower's door) and the others, all on the right wall */
export const HERO = 3;
export const FROZEN_DOOR = 2;
export const FROST_DOOR = 5;
export const AI_DOOR = 2;
export const MISS_DOORS = [6, 7];
/** the AI tag's string (tag widths at scale 0.2): its card hangs level with the scoop's top */
export const AI_TAG_STRING = 4.4;
/** the cabinets' inside colours (a mint case behind the strawberry, a pink one for the frozen scoop, night for the AI's) */
export const TINT = { hero: '#5CC4A4', frozen: '#3A2843', ai: '#151D36' };
/** ch1's base grade (the bright candy-chrome ad); chorus.ts adds flashes and product-shot tweaks on top */
export const CH1_GRADE = { exposure: 0.8, bloom: 0.22, halation: 0.12, vignette: 0.34, grain: 0.045, saturation: 1.28, contrast: 1.26 };
/** the wide shots' pastel cases, door by door */
export const CASE_PASTELS = ['#FFD3E6', '#CFF6E6', '#FFF0C8', '#E6DBFF'];
/** ch3: the AI's case is one more of ch2's museum vitrines (ch-vitrine.ts): its cove's paint, its spot's colour
 *  and power on the paint (the scoop's own Cherenkov glow stays its key; the spot lights the cove, not the scoop) */
export const AI_CASE = { tint: '#5F76B2', spotColor: '#E8EEFF', spotK: 1.0 };

/**
 * The aisle exactly as ch1's first frame shows it, before "Ice" (for builder B's
 * dive in v1, which lands on ch1's first frame). Re-parent W.root into your own
 * group first (`if (W.root.parent !== ctx.group) ctx.group.add(W.root)`), call this
 * every sub-frame, then fly your camera to ch1's opening camera (chorus.ts camFor('open')).
 * Doors closed, pastel cases, R3 stocked, R2 the dark case; the tower's cone on its
 * pedestal with no scoops yet; tag, bubbles, bowls, exhibits and the AI's pieces hidden;
 * the product lights off; the grade set to CH1_GRADE.
 */
export function poseOpening(W: World, cin: Cinema, t: number) {
  const doors: import('../../../heroes/ic-aisle.ts').DoorState[] = [];
  for (let i = 0; i < 26; i++)
    for (const side of ['R', 'L'] as const) {
      if (side === 'R' && i === HERO) doors.push({ side, i, glow: HERO_LOOK.glow, glowColor: HERO_LOOK.glowColor, tint: HERO_LOOK.caseTint });
      else if (side === 'R' && i === FROZEN_DOOR) doors.push({ side, i, shelves: false, tint: TINT.frozen, glow: 0.3, frost: 0.04, fog: 0.02 });
      else doors.push({ side, i, tint: CASE_PASTELS[(i + (side === 'L' ? 2 : 0)) % CASE_PASTELS.length] });
    }
  W.aisle.update({ t, mode: 0, light: 1, reflect: true, doors });
  W.tower.pose(t, { lands: [1e9, 1e9, 1e9, 1e9], cherryAt: 1e9 });
  W.tag.group.visible = false;
  for (const g of [W.jet.group, W.fat.group, W.jet.trail, W.fat.trail, W.bowl.group, W.frozenBowl.group, W.table, W.aiCone.group, W.aiScoop.group, W.aiPlinth.group, W.aiCase.group, W.aiTag.group, W.ex.group, W.ex.next.mesh]) g.visible = false;
  lightsOff(W);
  cin.scene.background = new THREE.Color(0x0b0a0e);
  const G = cin.grade;
  Object.assign(G, { exposure: CH1_GRADE.exposure, bloom: CH1_GRADE.bloom, halation: CH1_GRADE.halation, vignette: CH1_GRADE.vignette, grain: CH1_GRADE.grain, saturation: CH1_GRADE.saturation, contrast: CH1_GRADE.contrast });
}

/** R3, the stocked freezer behind the tower: its inside colour (muted mint), its light, and the dimmer level for macro shots */
export const HERO_LOOK = { caseTint: '#8FCDB9', glowColor: '#EAF6FF', glow: 1.1, glowClose: 0.55, backlight: 14, macroKey: { area: 0.35, spot: 2.2 } };
/**
 * THE TOWER CLOSE-UPS' COLD (sweep 10 round 4; `&coldcone=0` on the studio URL shows the before).
 * Every close-up of the cone tower (ch1 BEAUTY, STACK, TAG, GOT; ch2 TOWER; ch3 both TOWERs) was two stops over the
 * aisle shots on either side of it, so each chorus flashed white on the cut in and black on the cut out, and the
 * scoops went chalky. The white was one light: the 0.6 x 1.2 m soft panel inside the freezer (`W.back`), at 14, meant
 * as the tower's rim, flooding the shelves, the tubs and the open door's glass. Now the freezer behind the tower is
 * the aisle's dark teal, lit by its own shelf strips; the key still comes from the upper left of the lens; the rim
 * is two tight spots from inside the freezer in one cold colour, which reach the tower and nothing else. Light and
 * set only: no tint is laid over the frame.
 *   caseTint   R3's paint behind the tower (before: HERO_LOOK.caseTint, a pale mint)
 *   glow       the freezer's own light in the close-ups: back panel, shelves, shelf strips, tubs (before: glowClose)
 *   glowColor  its colour (the cold of a freezer tube)
 *   setLight   the aisle's own light in the close-ups, all three choruses (before: 0.55 in ch1, 1 in ch2 and ch3)
 *   fog        cold fog out of the open door behind the tower (before: 0.45)
 *   key        x the shot's key (the soft box and the tight spot together)
 *   rim        the two rim spots from inside the freezer: their one cold colour (before: a pink and a mint gel) and
 *              x their power. ch3's second TOWER keeps its own gels and their power (pink, and the AI's blue on its
 *              far side)
 *   wash       the soft panel inside the freezer (before: 14, the white veil). Above about 3 the shelves go pale again
 *   bloom      the lens's bloom in the close-ups (before: 0.18)
 *   exposure   x the chorus's exposure in the close-ups (1 = the aisle's own: keep it there)
 * Look-dev: `&coldcone=wash:4,rimK:2,caseTint:1E5A60` tries values in one probe without an edit.
 */
const COLD_Q = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('coldcone');
export const CONE_COLD = {
  on: COLD_Q !== '0',
  caseTint: '#1E5A60',
  glow: 0.32,
  glowColor: '#D2EEFF',
  setLight: 0.5,
  fog: 0.15,
  key: 1,
  rim: { color: '#C4E8FF', k: 1.8 },
  wash: 0.5,
  bloom: 0.12,
  exposure: 1,
};
if (COLD_Q && COLD_Q.includes(':'))
  for (const kv of COLD_Q.split(',')) {
    const [k, v] = kv.split(':');
    const C = CONE_COLD as unknown as Record<string, unknown>;
    if (k === 'rimK') CONE_COLD.rim.k = Number(v);
    else if (k === 'rimColor') CONE_COLD.rim.color = '#' + v;
    else if (typeof C[k] === 'number') C[k] = Number(v);
    else if (typeof C[k] === 'string') C[k] = '#' + v;
  }
/**
 * THE CONE, WET AND COLD (sweep 10 round 6, second builder; `&conewet=0` on the studio URL shows the before).
 * The tower's close-ups (the same seven shots as CONE_COLD) get the two things a photographed scoop has: the key
 * mirrored in the melt film (a soft sheen with a tight glint in it, broken into streaks by the spade's drag lines),
 * and a thin veil of cold vapour that leaves the top scoop's shoulders and sinks down the outside of the stack. Both
 * are functions of the film's time and the camera alone; nothing sparkles. Their shapes are `SCOOP_LOOK` (glint, box,
 * wetBody) and `VAPOUR_LOOK` in `heroes/ic-scoop.ts`.
 *   hi       the wet highlight's strength (0 = none)
 *   vapour   the vapour's strength (0 = none)
 *   keyFrom  where the key stands from the tower (m; `lightProduct` puts the soft box there): the highlight's light
 * Look-dev: `&conewet=hi:1.5,vapour:0.5`.
 */
const WET_Q = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('conewet');
export const CONE_WET = { on: WET_Q !== '0', hi: 1, vapour: 1, keyFrom: new THREE.Vector3(-0.55, 0.42, -0.4) };
if (WET_Q && WET_Q.includes(':'))
  for (const kv of WET_Q.split(',')) {
    const [k, v] = kv.split(':');
    if (k === 'hi') CONE_WET.hi = Number(v);
    else if (k === 'vapour') CONE_WET.vapour = Number(v);
  }
/** what a tower close-up adds to the tower's pose (nothing in a wider shot) */
export function wetTower(close: boolean): { wetHi?: number; keyDir?: THREE.Vector3; vapour?: number } {
  return close && CONE_WET.on ? { wetHi: CONE_WET.hi, keyDir: CONE_WET.keyFrom, vapour: CONE_WET.vapour } : {};
}
/** R3's door state in a tower close-up (`close`) or a wider shot */
export function heroCase(close: boolean): { glow: number; glowColor: THREE.ColorRepresentation; tint: THREE.ColorRepresentation } {
  if (close && CONE_COLD.on) return { glow: CONE_COLD.glow, glowColor: CONE_COLD.glowColor, tint: CONE_COLD.caseTint };
  return { glow: close ? HERO_LOOK.glowClose : HERO_LOOK.glow, glowColor: HERO_LOOK.glowColor, tint: HERO_LOOK.caseTint };
}
/** the tower close-ups' share of CONE_COLD on a rig that is already lit (call it last): the key, the cold rim spots
 *  (`ownGels`: the shot keeps its own rim colours), the freezer's soft panel (`washK`: x its power) */
export function coldTower(W: World, washK = 1, ownGels = false) {
  if (!CONE_COLD.on) return;
  W.key.intensity *= CONE_COLD.key;
  W.keySpot.intensity *= CONE_COLD.key;
  if (!ownGels) {
    W.rimA.color.set(CONE_COLD.rim.color);
    W.rimB.color.set(CONE_COLD.rim.color);
    W.rimA.intensity *= CONE_COLD.rim.k;
    W.rimB.intensity *= CONE_COLD.rim.k;
  }
  W.back.color.set(CONE_COLD.rim.color);
  W.back.intensity = CONE_COLD.wash * washK;
}
/** the product key for a tower macro: the soft box (area) dimmed, a tight spot on the product, the cold backlight from R3 */
export function lightTower(W: World, tgt: THREE.Vector3, k = 1, rimCol?: [THREE.ColorRepresentation, THREE.ColorRepresentation]) {
  lightProduct(W, tgt, k, rimCol);
  W.key.intensity *= HERO_LOOK.macroKey.area;
  W.keySpot.color.set('#FFF6EE');
  aimSpot(W.keySpot, W.key.position, tgt, HERO_LOOK.macroKey.spot * k, 0.16);
  W.back.color.set(IC.freezer);
  W.back.intensity = HERO_LOOK.backlight;
  coldTower(W, 1, rimCol !== undefined);
}
/** tower scale: a scoop of radius 1 → metres (a generous 4.2 cm scoop) */
export const TOWER_S = 0.042;
/** plinth top height inside a cabinet (m) */
export const PLINTH_Y = 0.98;
/** the tower's pedestal: in the aisle, this far out from R3's door line (m), its top at PEDESTAL_Y */
export const PEDESTAL_OUT = 0.3;
export const PEDESTAL_Y = 1.0;
/** how far into the cabinet the plinth stands (m from the door line) */
export const PLINTH_IN = 0.27;

export const doorZ = (i: number) => -(0.3 + i * DOOR_W + DOOR_W / 2);
export const plinthX = AISLE_W / 2 + PLINTH_IN;
/** the tower's x (in the aisle, in front of R3) */
export const towerX = AISLE_W / 2 - PEDESTAL_OUT;

/** a pink acrylic plinth with a chrome top plate and a chrome cone holder */
export class Plinth {
  readonly group = new THREE.Group();
  constructor(env: THREE.Texture, o: { color?: string; holder?: boolean; floor?: boolean; column?: boolean } = {}) {
    // floor: a pedestal standing on the aisle floor (top at PEDESTAL_Y), else a plinth on a cabinet floor (top at PLINTH_Y)
    const base = o.floor ? 0 : DOOR_Y;
    const topY = o.floor ? PEDESTAL_Y : PLINTH_Y;
    const acrylic = new THREE.MeshPhysicalMaterial({ color: o.color ?? IC.pink, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.04, sheen: 0.3, sheenColor: new THREE.Color('#ffffff'), envMap: env, envMapIntensity: 0.9 });
    const chrome = new THREE.MeshPhysicalMaterial({ color: '#F4F6FA', metalness: 1, roughness: 0.06, envMap: env, envMapIntensity: 1.3 });
    const h = topY - base;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, h, 64), acrylic);
    col.position.y = base + h / 2;
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.014, 64), chrome);
    top.position.y = topY + 0.007;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.006, 12, 96), chrome);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = base + h * 0.5;
    // column: false = the cone holder alone (it stands on a vitrine's walnut plinth, top at topY + 0.014)
    if (o.column ?? true) this.group.add(col, top, ring);
    if (o.floor) {
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.025, 64), chrome);
      foot.position.y = 0.0125;
      this.group.add(foot);
    }
    if (o.holder ?? true) {
      // the cone holder: a chrome post and a ring that grips the cone just below its middle
      const coneH = 2.6 * TOWER_S;
      const tipY = topY + 0.016;
      const v = 0.42;
      const ry = tipY + coneH * v;
      const rr = v * 0.86 * TOWER_S + 0.0035;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, ry - topY, 12), chrome);
      post.position.set(rr + 0.004, topY + (ry - topY) / 2, 0);
      const grip = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.0025, 10, 64), chrome);
      grip.rotation.x = Math.PI / 2;
      grip.position.y = ry;
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.004, 0.012, 24), chrome);
      cup.position.y = topY + 0.012;
      this.group.add(post, grip, cup);
    }
  }
}

/**
 * A soap-bubble rim: an additive shell with a thin-film colour shift at the
 * edge and one soft highlight, so builder B's clear bubble always reads as a
 * bubble (in the aisle there's little for its glass to reflect).
 */
export class BubbleRim {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  constructor() {
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uA: { value: 1 }, uT: { value: 0 } },
      vertexShader: /* glsl */ `varying vec3 vN; varying vec3 vV; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `uniform float uA, uT; varying vec3 vN; varying vec3 vV;
        void main(){
          vec3 n = normalize(vN);
          float nv = abs(dot(n, normalize(vV)));
          float rim = pow(max(1.0 - nv, 0.0), 3.0);
          // thin-film: pink → mint → lilac round the edge
          float ph = (1.0 - nv) * 7.0 + n.y * 2.0 + uT * 0.4;
          vec3 film = 0.5 + 0.5 * cos(6.2831 * (vec3(0.0, 0.33, 0.67) + ph * 0.18));
          film = mix(vec3(1.0), film, 0.75);
          // one soft window highlight, upper left
          float hl = pow(max(dot(n, normalize(vec3(-0.5, 0.7, 0.5))), 0.0), 60.0);
          gl_FragColor = vec4((film * rim * 1.3 + vec3(1.0) * hl * 1.6) * uA, 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(1.004, 64, 48), this.mat);
    this.mesh.renderOrder = 7;
  }
}

/** a soft contact shadow (a dark radial decal) */
function contactShadow(r: number, a = 0.5) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const c = cv.getContext('2d')!;
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, `rgba(20,10,20,${a})`);
  g.addColorStop(1, 'rgba(20,10,20,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(cv);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  return m;
}

/** the bowls' counter: a pink acrylic slab on a chrome stand, in the aisle in front of R2 */
export const COUNTER_Y = 0.95;
export const BOWL_S = 0.05;
/** each bowl sits this far either side of the counter's centre (along the aisle) */
export const BOWL_GAP = 0.13;
class Counter {
  readonly group = new THREE.Group();
  constructor(env: THREE.Texture) {
    const chrome = new THREE.MeshPhysicalMaterial({ color: '#F1F3F7', metalness: 1, roughness: 0.1, envMap: env, envMapIntensity: 1.2 });
    // dark plum lacquer: the white bowls and pink cream read against it (and reflect in it)
    const top = new THREE.MeshPhysicalMaterial({ color: '#2B2230', roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.3, envMap: env, envMapIntensity: 0.25 });
    const slab = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.03, 0.62), top);
    slab.position.y = COUNTER_Y - 0.015;
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.304, 0.008, 0.624), chrome);
    edge.position.y = COUNTER_Y - 0.032;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, COUNTER_Y - 0.04, 16), chrome);
    stem.position.y = (COUNTER_Y - 0.04) / 2;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.02, 48), chrome);
    base.position.y = 0.01;
    this.group.add(slab, edge, stem, base);
  }
}

export interface World {
  root: THREE.Group;
  /** the fairy lights behind the tower */
  bokeh: THREE.InstancedMesh;
  /** the bowls' counter */
  table: THREE.Group;
  aisle: Aisle;
  /** the hero tower (strawberry, mint, vanilla, chocolate, cherry) on its plinth behind R3 */
  tower: Tower;
  towerAt: THREE.Vector3;
  heroPlinth: Plinth;
  /** the counter in front of R2: the melted bowl (left) and the same serving frozen (right) */
  bowl: MeltBowl;
  bowlAt: THREE.Vector3;
  frozenBowl: MeltBowl;
  frozenAt: THREE.Vector3;
  /** ch1's shelf tag beside the tower (front: what you'd expect; back: what you got) */
  tag: ShelfTag;
  tagPivot: THREE.Vector3;
  /** the three wag-stamps on "no, no, no" */
  noStamps: Stamp[];
  /** the frost writing on R5 (choruses 1 and 2: laid clear of the shelf lights) */
  frost: ReturnType<typeof frostWriting>;
  /** the same words as ch3 wipes them through the fogged AI door (centred on the pane) */
  wipe: ReturnType<typeof frostWriting>;
  /** the aliens' guesses (builder B's bubbles) */
  jet: PredictionBubble;
  fat: PredictionBubble;
  jetRim: BubbleRim;
  fatRim: BubbleRim;
  /** ch3: the AI's scoop behind R5, and its tag */
  aiCone: Cone;
  aiScoop: Scoop;
  aiPlinth: Plinth;
  /** ch3: the AI's museum vitrine (AI_CASE; call aiCase.update every frame it shows) */
  aiCase: Vitrine;
  aiAt: THREE.Vector3;
  aiTag: ShelfTag;
  aiTagPivot: THREE.Vector3;
  /** light rig: a soft box key, two gel rims, a fill */
  key: THREE.RectAreaLight;
  rimA: THREE.SpotLight;
  rimB: THREE.SpotLight;
  fill: THREE.PointLight;
  /** ch3: the AI's blue light spilling out of its cabinet */
  aiLight: THREE.PointLight;
  /** the cold backlight from inside R3 onto the tower */
  back: THREE.RectAreaLight;
  /** a tight key (macro shots): lights the product, not the set */
  keySpot: THREE.SpotLight;
  /** ch2: the exhibit cases and the NEXT AISLE: AI door (ch-exhibits.ts) */
  ex: Exhibits;
}

let worldP: Promise<World> | null = null;

export function chorusWorld(cin: Cinema): Promise<World> {
  worldP ??= build(cin);
  return worldP;
}

async function build(cin: Cinema): Promise<World> {
  await Promise.all([aisleReady(), scoopReady(), tagReady()]);
  initAreaLights();
  // reflections: builder C's studio (a dark room, a big softbox, pink and mint gel strips), not the grey default room
  const env = studioEnv(cin.renderer, 'day');
  const root = new THREE.Group();
  root.name = 'chorus-world';
  const aisle = new Aisle({ env, size: { w: cin.pxW, h: cin.pxH }, doors: 40, fogEmitters: 10 });
  root.add(aisle.group);

  // --- the hero tower on its plinth (R3)
  const heroPlinth = new Plinth(env, { floor: true });
  heroPlinth.group.position.set(towerX, 0, doorZ(HERO));
  root.add(heroPlinth.group);
  const tower = new Tower({ flavours: ['strawberry', 'mint', 'vanilla', 'chocolate'], cone: true, cherry: true, seed: 3, env, vapour: true });
  const towerAt = new THREE.Vector3(towerX, PEDESTAL_Y + 0.016 + 2.6 * TOWER_S, doorZ(HERO));
  tower.group.position.copy(towerAt);
  tower.group.scale.setScalar(TOWER_S);
  root.add(tower.group);
  const cs = contactShadow(0.09, 0.35);
  cs.position.set(towerX, PEDESTAL_Y + 0.0145, doorZ(HERO));
  root.add(cs);

  // --- the counter in front of R2: the same strawberry serving twice, melted (left) and frozen (right)
  const table = new Counter(env);
  const tableAt = new THREE.Vector3(AISLE_W / 2 - 0.2, 0, doorZ(FROZEN_DOOR));
  table.group.position.copy(tableAt);
  root.add(table.group);
  const bowl = new MeltBowl({ flavour: 'strawberry', env, bowl: '#EFE7EC' });
  const bowlAt = tableAt.clone().add(new THREE.Vector3(0, COUNTER_Y, -BOWL_GAP));
  bowl.set({ pos: bowlAt, scale: BOWL_S, level: 0.75, lump: 0.3, rotY: 0.5 });
  const frozenBowl = new MeltBowl({ flavour: 'strawberry', env, bowl: '#EFE7EC' });
  const frozenAt = tableAt.clone().add(new THREE.Vector3(0, COUNTER_Y, BOWL_GAP));
  frozenBowl.set({ pos: frozenAt, scale: BOWL_S, frozen: 1, lump: 1, rotY: 0.5 });
  root.add(bowl.group, frozenBowl.group);

  // --- ch1's shelf tag, hanging beside the tower from the cabinet's top
  const tag = new ShelfTag({ front: CHORUS.tag.front, back: CHORUS.tag.back, paper: 'pink', hang: 'string', stringLen: 3.9, env });
  const tagPivot = new THREE.Vector3(AISLE_W / 2 - 0.06, DOOR_Y + DOOR_H + 0.02, doorZ(HERO) + 0.27);
  root.add(tag.group);
  const stampsAt: StampLayout = STAMP_FIT.on && stampsCover(NO_STAMPS, tag.frontPrint) && !stampsCover(STAMP_FIT.alt, tag.frontPrint) ? STAMP_FIT.alt : NO_STAMPS;
  const noStamps = [0, 1, 2].map((k) => {
    const s = new Stamp({ text: CHORUS.tag.no, ink: IC.red, size: stampsAt.size, rot: STAMP_ROT[k], seed: 7 + k, env });
    // three stamps side by side in the tag's empty right half: on nothing printed and on no other stamp (they used to run
    // across the SO YOU GET row: the first NO! landed on ENERGY? and neither read)
    tag.attach(s.group, stampsAt.u[k], stampsAt.v[k]);
    return s;
  });

  // --- the frost writing (R5)
  const frost = frostWriting(CHORUS.frost, PLACE_ON ? { lead: FROST_PLACE.lead, clear: FROST_PLACE.clear, maxH: FROST_PLACE.maxH, avoid: shelfLights(FROST_PLACE.eye.y, FROST_PLACE.eye.d) } : {});
  const wipe = frostWriting(CHORUS.frost);

  // --- the aliens' guesses (builder B's prediction bubbles)
  const jet = new PredictionBubble('jetfuel', { canLabel: CHORUS.miss.canLabel });
  const fat = new PredictionBubble('bearfat');
  jet.setEnv(env, 2.2);
  fat.setEnv(env, 2.2);
  // the little trailing bubbles (the thought-bubble cue) and a visible shell rim on each
  const jetRim = new BubbleRim();
  const fatRim = new BubbleRim();
  jet.group.add(jetRim.mesh);
  fat.group.add(fatRim.mesh);
  root.add(jet.group, fat.group, jet.trail, fat.trail);

  // --- ch3: the AI's scoop behind R2, exhibit No. 5: a museum vitrine like ch2's (walnut plinth, brass plaque),
  // the cone in the chrome holder on the plinth's top, and its tag
  const aiPlinth = new Plinth(env, { column: false });
  aiPlinth.group.position.set(plinthX, 0, doorZ(AI_DOOR));
  root.add(aiPlinth.group);
  const aiOcc: Occluder[] = [
    { a: new THREE.Vector3(plinthX, DOOR_Y, doorZ(AI_DOOR)), b: new THREE.Vector3(plinthX, PLINTH_Y + 0.014 - MUSEUM_PLINTH.half * 0.75, doorZ(AI_DOOR)), r: MUSEUM_PLINTH.half },
    { a: new THREE.Vector3(plinthX, PLINTH_Y + 0.04, doorZ(AI_DOOR)), b: new THREE.Vector3(plinthX, PLINTH_Y + 0.016 + 3.2 * TOWER_S, doorZ(AI_DOOR)), r: 0.036 },
  ];
  const aiCase = new Vitrine({
    env,
    z: doorZ(AI_DOOR),
    tint: AI_CASE.tint,
    exhibit: new THREE.Vector3(plinthX, PLINTH_Y + 0.016 + 2.6 * TOWER_S, doorZ(AI_DOOR)),
    plinth: { x: plinthX, z: doorZ(AI_DOOR), top: PLINTH_Y + 0.014 },
    occluders: aiOcc,
    plaque: CHORUS.aiPlaque,
    seed: 31,
    spotK: AI_CASE.spotK,
    spotColor: AI_CASE.spotColor,
  });
  aiCase.group.visible = false;
  root.add(aiCase.group);
  const aiCone = new Cone({ env });
  const aiAt = new THREE.Vector3(plinthX, PLINTH_Y + 0.016 + 2.6 * TOWER_S, doorZ(AI_DOOR));
  aiCone.group.position.copy(aiAt);
  aiCone.group.scale.setScalar(TOWER_S);
  const aiScoop = new Scoop({ flavour: 'ai', seed: 21, drips: 3, env });
  root.add(aiCone.group, aiScoop.group);
  const aiTag = new ShelfTag({ front: CHORUS.aiTag, paper: 'lilac', hang: 'string', stringLen: AI_TAG_STRING, env });
  const aiTagPivot = new THREE.Vector3(AISLE_W / 2 + 0.14, DOOR_Y + DOOR_H - 0.01, doorZ(AI_DOOR) + 0.27);
  root.add(aiTag.group);

  // --- the light rig (posed per shot)
  const key = new THREE.RectAreaLight('#FFF6EE', 0, 0.9, 0.6);
  const rimA = new THREE.SpotLight(IC.pink, 0, 0, 0.5, 0.7, 2);
  const rimB = new THREE.SpotLight(IC.mint, 0, 0, 0.5, 0.7, 2);
  const fill = new THREE.PointLight('#FFE9F2', 0, 0, 2);
  // a tight key for the macro shots: it lights the product, not the set behind it
  const keySpot = new THREE.SpotLight('#FFF6EE', 0, 0, 0.16, 0.75, 2);
  // the freezer's cold light from inside R3, onto the tower's back (its rim)
  const back = new THREE.RectAreaLight(IC.freezer, 0, 0.6, 1.2);
  aimArea(back, new THREE.Vector3(AISLE_W / 2 + 0.55, 1.25, doorZ(HERO) - 0.05), new THREE.Vector3(towerX, 1.12, doorZ(HERO)));
  const aiLight = new THREE.PointLight(IC.cherenkov, 0, 0, 2);
  aiLight.position.set(AISLE_W / 2 + 0.25, 1.2, doorZ(AI_DOOR));
  root.add(key, rimA, rimA.target, rimB, rimB.target, fill, aiLight, back, keySpot, keySpot.target);

  // --- ch2's exhibits
  const ex = new Exhibits(env);
  await ex.ready;
  root.add(ex.group);

  const bokeh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.001), new THREE.MeshBasicMaterial(), 0);

  return { root, bokeh, table: table.group, aisle, tower, towerAt, heroPlinth, bowl, bowlAt, frozenBowl, frozenAt, tag, tagPivot, noStamps, frost, wipe, jet, fat, aiCone, aiScoop, aiPlinth, aiCase, aiAt, aiTag, aiTagPivot, jetRim, fatRim, key, rimA, rimB, fill, aiLight, back, keySpot, ex };
}

/** the product key: a soft box above-left (aisle side) of the target, pink and mint gel rims from inside the case, a dab of fill */
export const PRODUCT_LIGHT = { key: 14, rim: 3.5, fill: 0.05 };
export function lightProduct(W: World, tgt: THREE.Vector3, k = 1, rimCol?: [THREE.ColorRepresentation, THREE.ColorRepresentation], inside = false) {
  // inside: the soft box sits inside the case, behind the glass (no reflection of it in the glass)
  // (inside: high in the cabinet's top corner, out of frame, grazing down onto the product)
  const kp = inside ? new THREE.Vector3(AISLE_W / 2 + 0.12, DOOR_Y + DOOR_H - 0.06, tgt.z - 0.28) : tgt.clone().add(CONE_WET.keyFrom);
  aimArea(W.key, kp, tgt);
  W.key.intensity = PRODUCT_LIGHT.key * k;
  W.rimA.color.set(rimCol?.[0] ?? IC.pink);
  W.rimB.color.set(rimCol?.[1] ?? IC.mint);
  aimSpot(W.rimA, tgt.clone().add(new THREE.Vector3(0.4, 0.3, 0.32)), tgt, PRODUCT_LIGHT.rim, 0.45);
  aimSpot(W.rimB, tgt.clone().add(new THREE.Vector3(0.4, 0.25, -0.34)), tgt, PRODUCT_LIGHT.rim, 0.45);
  W.fill.color.set('#FFE9F2');
  W.fill.position.copy(tgt.clone().add(new THREE.Vector3(-0.6, -0.15, 0.25)));
  W.fill.intensity = PRODUCT_LIGHT.fill;
}
export function lightsOff(W: World) {
  W.key.intensity = 0;
  W.rimA.intensity = 0;
  W.rimB.intensity = 0;
  W.fill.intensity = 0;
  W.aiLight.intensity = 0;
  W.back.intensity = 0;
  W.keySpot.intensity = 0;
}

/** aim a RectAreaLight from pos at target (faces along its -z) */
export function aimArea(l: THREE.RectAreaLight, pos: THREE.Vector3Like, target: THREE.Vector3Like) {
  l.position.set(pos.x, pos.y, pos.z);
  l.lookAt(target.x, target.y, target.z);
}
export function aimSpot(l: THREE.SpotLight, pos: THREE.Vector3Like, target: THREE.Vector3Like, intensity: number, angle?: number) {
  l.position.set(pos.x, pos.y, pos.z);
  l.target.position.set(target.x, target.y, target.z);
  l.target.updateMatrixWorld();
  l.intensity = intensity;
  if (angle !== undefined) l.angle = angle;
}

void TAG_H;
