import * as THREE from 'three';
import { LD } from '../palette.ts';
import { Folk, Cat, Baby, folkMats, taper, lathe, rbox, type Mats, type FolkPose } from './e-folk.ts';
import { HERO } from './e-street.ts';

/**
 * THE HERO WINDOWS (builder E; the outro's coda): six lamplit rooms behind the hero block's windows, real 3D sets
 * the camera passes on its slow descent after "Climb down." (docs/storyboard-17.md › OUTRO, 192.45): nobody looks
 * up, nobody is in peril. Top to bottom:
 *   8F bay 3  OLD MAN + CAT   reading the paper in his wingback by a standard lamp; the cat on the sill, looking out
 *   8F bay 4  BABY ASLEEP     a nursery by a night light; a mother at the cot; the mobile turning
 *   5F bay 3  KITCHEN DANCE   two people slow-dancing by the radio under the pendant lamp
 *   5F bay 4  HOMEWORK        a child bent over an exercise book under the desk lamp, pencil moving
 *   2F bay 3  NURSE           home from the night shift in her scrubs, head on her hand, shoes off, a mug
 *   2F bay 4  LATE SUPPER     a family round the table under a low pendant, the pot going round
 * Two rooms to a floor (bays 3 and 4: x 0 and 4, right under the tower), so each step of the descent frames a pair;
 * the floors between pass in the steps.
 * Every room is a Group in street coords (e-street.ts: the hero facade is the plane z = 0 facing +Z): origin at the
 * window's centre on the room's floor, on the facade plane; the room runs back along −Z. Each has its own lamp
 * (a PointLight or SpotLight with a short reach, so rooms don't light each other), a visible shade, and the
 * window's reveal, sashes, glass (rain drops, a faint reflection) and curtains.
 *
 *   const rooms = new HeroRooms(envMap)   rooms.group (street coords); rooms.cells (for Street's uHero)
 *   rooms.update(t, o)                    o: { lamp?: 0..1 (all lamps), beat?: (t) => phase }; pure function of t
 *   rooms.room(id).anchor                 a world point to frame (the scene's centre of interest)
 */

export type RoomId = 'oldman' | 'baby' | 'dance' | 'homework' | 'nurse' | 'supper';
export const ROOM_CELLS: Record<RoomId, { floor: number; bay: number }> = {
  oldman: { floor: 8, bay: 3 },
  baby: { floor: 8, bay: 4 },
  dance: { floor: 5, bay: 3 },
  homework: { floor: 5, bay: 4 },
  nurse: { floor: 2, bay: 3 },
  supper: { floor: 2, bay: 4 },
};

/** the lamps: warm tungsten (LD.lamplight); each room's strength (candela) and reach (m) */
/** the nurse's lamp: on a side table behind her right shoulder (x, and z relative to her chair) */
export const NURSE_LAMP = { x: 0.78, dz: -0.55 };
/** THE LAMPS IN VIEW (round 8, fourth stretch): the old man's standard lamp and the nurse's table lamp stood past the
 *  windows' right edges, so their rooms' falloff (ROOM_FALL) had no source a viewer could see. Their x (room m from
 *  the window's centre line) moved in: `oldman` the standard lamp behind his right shoulder, `nurse` the side table
 *  behind her. The light moves with each lamp. `?roomlamps=0` = where they stood */
export const LAMPS_IN_VIEW = { on: !(typeof location !== 'undefined' && location.search.includes('roomlamps=0')), oldman: 0.3, nurse: 0.34 };
/** the lit sheers over the windows where people are closest: glow (× lamplight) and opacity */
export const SHEERS = { glow: 0.55, opacity: 0.32 };

/**
 * THE WINDOW GLASS (sweep 10, round 4; critic 4's second gap: rooms of even flat colour behind panes with no glass).
 * Seen from across the street a pane shows rain as beads and runs that carry the room's lamp, the room falling off
 * into its corners, and a faint cool sheen of the night. `?winlook=0` = the glass as it was (and the wall, e-street).
 *  - bead:   how brightly a bead holds the lamp's image (x lamplight); `body` = how much a bead darkens what is behind
 *  - dens:   the share of the bead grid's cells that hold a bead (three sizes: 18, 11 and 7 mm across at most)
 *  - run:    how brightly a run's wet track carries the lamp; `runs` = tracks a pane; `speed` = [slowest, range] m/s
 *  - corner: how dark the pane's far corners go (0..1); it starts `r0` of the pane away from the room's lamp and is
 *            full at `r1` (the lamp's place on the pane comes from each room's first lamp)
 *  - cool:   the night in the glass (linear RGB), strongest in one soft diagonal band that slides as the lens descends
 */
export const WINDOW_LOOK = { bead: 0.5, body: 0.3, dens: 0.17, run: 0.2, runs: 7, speed: [0.07, 0.12], corner: 0.62, r0: 0.3, r1: 1.05, cool: [0.012, 0.019, 0.036] };
export const winLookOn = () => !(typeof location !== 'undefined' && location.search.includes('winlook=0'));

export const LAMPS = {
  colour: LD.lamplight,
  oldman: { power: 4.5, reach: 5.5 },
  baby: { power: 1.4, reach: 4.5 },
  dance: { power: 4.5, reach: 5.5 },
  homework: { power: 6, reach: 4.5 },
  nurse: { power: 3.5, reach: 5 },
  supper: { power: 5.5, reach: 5.5 },
  /** a soft ceiling bounce in every room (fraction of its lamp) */
  bounce: 0.1,
  /** each lamp's light: the shadowing spot's share of its power, the omni fill's share, the shadow map size */
  spot: 0.9,
  fill: 0.45,
  shadowMap: 512,
};
/**
 * THE ROOMS LIT LIKE ROOMS (sweep 10 round 8, critic 8's lift: each room was lit evenly edge to edge like a coloured
 * card, and almost none of its light reached the sill or the bricks). Inside, a lamp's falloff: less of the omni fill
 * and of the ceiling bounce, a little more of the shadowing spot, so a room is brightest where its lamp points and
 * its corners and ceiling go dark (the three shares replace LAMPS.fill, .bounce and .spot; `reach` x each lamp's reach). Outside, the stone sill
 * and the wet brick under it take the room's warm light: e-street.ts › ROOM_SPILL. `?roomlight=0` = both as they were.
 */
export const ROOM_LIGHT = { fill: 0.24, bounce: 0.04, spot: 1.15, reach: 0.75 };
export const roomLightOn = () => !(typeof location !== 'undefined' && location.search.includes('roomlight=0'));
if (roomLightOn()) {
  Object.assign(LAMPS, { fill: ROOM_LIGHT.fill, bounce: ROOM_LIGHT.bounce, spot: ROOM_LIGHT.spot });
  // each lamp's reach x ROOM_LIGHT.reach: its light dies sooner, so the far wall and corners are darker than the lamp's side
  for (const id of ['oldman', 'baby', 'dance', 'homework', 'nurse', 'supper'] as const) (LAMPS[id] as { reach: number }).reach *= ROOM_LIGHT.reach;
}
/**
 * A LAMP'S POOL ON EACH ROOM'S OWN WALLS, FLOOR AND CEILING (sweep 10 round 8, third builder; the lift ROOM_LIGHT's
 * shares could not reach: a room's walls take light from every lamp near them, through the walls, so they stayed even).
 * The shell's surfaces are shaded by their distance from the room's own lamp (its first light): full light within
 * `near` m of it, falling off beyond (`soft` m, a Gaussian's sigma) to `corner` of it in the far corners; `lift` x near
 * the lamp, so the pool is the brightest wall in the window; and the top of the walls and the ceiling darker by `top`
 * from `topFrom` of the room's height up (a shaded lamp throws its light down and across). Only the shell: the people,
 * the furniture and the curtains keep their light, so the figures read as before, against a wall that is brightest
 * near their lamp. `sill` = the room's warm light on its stone sill outside (the top face, brightest by the glass).
 * Under `?roomlight=0` with ROOM_LIGHT (no patch at all: the materials as they were).
 */
export const ROOM_FALL = { near: 0.9, soft: 1.3, corner: 0.22, lift: 1.3, top: 0.5, topFrom: 0.66, sill: 0.2 };
interface RoomFall { lamp: { value: THREE.Vector3 }; y: { value: THREE.Vector2 }; sill: { value: number } }
const g3 = (v: number) => v.toFixed(3);
function fallOn(m: THREE.MeshStandardMaterial, f: RoomFall) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uFallLamp = f.lamp;
    sh.uniforms.uFallY = f.y;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vFallW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFallW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vFallW; uniform vec3 uFallLamp; uniform vec2 uFallY;')
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        { float fd = max(distance(vFallW, uFallLamp) - ${g3(ROOM_FALL.near)}, 0.0) / ${g3(ROOM_FALL.soft)};
          float fg = exp(-0.5 * fd * fd);
          float ft = smoothstep(uFallY.x, uFallY.y, vFallW.y);
          diffuseColor.rgb *= mix(${g3(ROOM_FALL.corner)}, ${g3(ROOM_FALL.lift)}, fg) * (1.0 - ${g3(ROOM_FALL.top)} * ft); }`,
      );
  };
}
/** the stone sill outside takes the room's warm light on its top face: brightest by the glass, dying toward its lip and its ends */
function sillOn(m: THREE.MeshStandardMaterial, f: RoomFall) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uSill = f.sill;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSillP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSillP = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSillP; uniform float uSill;')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        { float st = smoothstep(0.015, 0.04, vSillP.y) * (1.0 - 0.8 * smoothstep(-0.13, 0.15, vSillP.z)) * (1.0 - smoothstep(${g3(HERO.winW / 2 - 0.25)}, ${g3(HERO.winW / 2 + 0.1)}, abs(vSillP.x)));
          totalEmissiveRadiance += vec3(1.0, 0.69, 0.37) * uSill * st; }`,
      );
  };
}

const RW = HERO.bayW - 0.24; // room width
const RH = HERO.floorH - 0.32; // room height
const RD = 4.2; // room depth
const WALL = 0.36; // facade wall thickness (the glass sits HERO.reveal behind the face)

// ---------------------------------------------------------------- canvas textures (wallpaper, floors, tiles)
function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, repeat: [number, number] = [1, 1]) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const c = cv.getContext('2d')!;
  draw(c);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = 4;
  return t;
}
const rnd = (n: number) => {
  const x = Math.sin(n * 91.7 + 13.3) * 43758.5453;
  return x - Math.floor(x);
};

type Paper = 'stripe' | 'sprig' | 'stars' | 'tile' | 'damask' | 'plain';
function wallpaper(kind: Paper, base: string, ink: string) {
  return canvasTex(256, 256, (c) => {
    c.fillStyle = base;
    c.fillRect(0, 0, 256, 256);
    c.fillStyle = ink;
    c.strokeStyle = ink;
    if (kind === 'stripe') {
      for (let x = 0; x < 256; x += 32) {
        c.globalAlpha = 0.5;
        c.fillRect(x, 0, 3, 256);
        c.globalAlpha = 0.25;
        c.fillRect(x + 9, 0, 1.5, 256);
      }
    } else if (kind === 'sprig') {
      for (let i = 0; i < 16; i++) {
        const x = (i % 4) * 64 + ((Math.floor(i / 4) % 2) * 32) + 16, y = Math.floor(i / 4) * 64 + 20;
        c.globalAlpha = 0.45;
        c.beginPath();
        c.ellipse(x, y, 4, 7, 0.5, 0, Math.PI * 2);
        c.ellipse(x + 7, y + 4, 4, 7, -0.5, 0, Math.PI * 2);
        c.fill();
        c.fillRect(x + 2, y + 6, 1.5, 12);
      }
    } else if (kind === 'stars') {
      for (let i = 0; i < 18; i++) {
        const x = rnd(i) * 256, y = rnd(i + 40) * 256, r = 3 + rnd(i + 80) * 3;
        c.globalAlpha = 0.55;
        c.beginPath();
        for (let k = 0; k < 10; k++) {
          const a = (k / 10) * Math.PI * 2 - Math.PI / 2;
          const rr = k % 2 ? r * 0.45 : r;
          c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
        }
        c.fill();
      }
    } else if (kind === 'tile') {
      c.globalAlpha = 1;
      for (let y = 0; y < 256; y += 32)
        for (let x = 0; x < 256; x += 32) {
          c.fillStyle = base;
          c.fillRect(x, y, 32, 32);
          c.fillStyle = `rgba(255,255,255,${0.08 + 0.1 * rnd(x * 7 + y)})`;
          c.fillRect(x + 3, y + 3, 26, 12);
        }
      c.fillStyle = ink;
      c.globalAlpha = 0.8;
      for (let k = 0; k < 256; k += 32) {
        c.fillRect(k, 0, 2, 256);
        c.fillRect(0, k, 256, 2);
      }
    } else if (kind === 'damask') {
      for (let i = 0; i < 8; i++) {
        const x = (i % 2) * 128 + ((Math.floor(i / 2) % 2) * 64) + 32, y = Math.floor(i / 2) * 64 + 32;
        c.globalAlpha = 0.35;
        c.beginPath();
        c.ellipse(x, y, 14, 24, 0, 0, Math.PI * 2);
        c.fill();
        c.globalAlpha = 0.5;
        c.beginPath();
        c.ellipse(x, y, 5, 10, 0, 0, Math.PI * 2);
        c.fill();
      }
    }
    // age: a faint mottle
    c.globalAlpha = 0.06;
    for (let i = 0; i < 300; i++) {
      c.fillStyle = rnd(i * 3.3) < 0.5 ? '#000' : '#fff';
      c.fillRect(rnd(i) * 256, rnd(i + 9) * 256, 6, 6);
    }
    c.globalAlpha = 1;
  }, [2.4, 2.4]);
}
function boards(base: string) {
  return canvasTex(256, 256, (c) => {
    for (let i = 0; i < 8; i++) {
      const k = 0.8 + 0.4 * rnd(i * 5.1);
      const col = new THREE.Color(base).multiplyScalar(k);
      c.fillStyle = '#' + col.getHexString();
      c.fillRect(0, i * 32, 256, 32);
      c.fillStyle = 'rgba(0,0,0,0.5)';
      c.fillRect(0, i * 32, 256, 1.5);
      c.fillRect(((i * 97) % 256), i * 32, 1.5, 32);
      c.fillStyle = 'rgba(0,0,0,0.08)';
      for (let g = 0; g < 6; g++) c.fillRect(0, i * 32 + 4 + g * 5 + rnd(i + g) * 3, 256, 1);
    }
  }, [3, 3]);
}

// ---------------------------------------------------------------- a room's shell, window and lamp
interface RoomKit {
  id: RoomId;
  group: THREE.Group;
  M: Mats;
  /** room-local: x across (as seen from the street), y up from the floor, z: 0 = facade face, − into the room */
  lamps: { light: THREE.PointLight | THREE.SpotLight; power: number; shade?: THREE.MeshStandardMaterial; shadeK?: number }[];
  bounce: THREE.PointLight;
  /** ROOM_FALL's uniforms (absent under ?roomlight=0) */
  fall?: RoomFall;
  sheers: THREE.MeshBasicMaterial[];
  anchor: THREE.Vector3;
  tick: (t: number) => void;
}

function std(M: Mats, hex: string, rough = 0.8) {
  return M(hex, { rough });
}

function shell(id: RoomId, M: Mats, paper: THREE.Texture, floorTex: THREE.Texture, ceil = '#C9C0B0'): RoomKit {
  const group = new THREE.Group();
  const cell = ROOM_CELLS[id];
  const c = HERO.cell(cell.floor, cell.bay);
  group.position.set(c.x, c.floorY, 0);
  const wallM = new THREE.MeshStandardMaterial({ map: paper, roughness: 0.92 });
  const floorM = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.55 });
  const ceilM = new THREE.MeshStandardMaterial({ color: ceil, roughness: 0.95 });
  for (const m of [wallM, floorM, ceilM]) m.envMapIntensity = 0;
  const fall: RoomFall | undefined = roomLightOn() ? { lamp: { value: new THREE.Vector3() }, y: { value: new THREE.Vector2(0, 1) }, sill: { value: 0 } } : undefined;
  if (fall) for (const m of [wallM, floorM, ceilM]) fallOn(m, fall);
  const z0 = -WALL; // the room's front (inner face of the facade wall)
  const plane = (w: number, h: number, mat: THREE.Material, pos: [number, number, number], rot: [number, number, number]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(...pos);
    m.rotation.set(...rot);
    m.receiveShadow = true;
    group.add(m);
    return m;
  };
  plane(RW, RH, wallM, [0, RH / 2, z0 - RD], [0, 0, 0]); // back wall faces +z
  plane(RD, RH, wallM, [-RW / 2, RH / 2, z0 - RD / 2], [0, Math.PI / 2, 0]); // left wall faces +x
  plane(RD, RH, wallM, [RW / 2, RH / 2, z0 - RD / 2], [0, -Math.PI / 2, 0]); // right wall faces -x
  plane(RW, RD, floorM, [0, 0, z0 - RD / 2], [-Math.PI / 2, 0, 0]);
  plane(RW, RD, ceilM, [0, RH, z0 - RD / 2], [Math.PI / 2, 0, 0]);
  // skirting board
  const sk = M('#E4DCCB', { rough: 0.6 });
  for (const [x, z, w, ry] of [[0, z0 - RD + 0.01, RW, 0], [-RW / 2 + 0.01, z0 - RD / 2, RD, Math.PI / 2], [RW / 2 - 0.01, z0 - RD / 2, RD, -Math.PI / 2]] as const) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, 0.12, 0.02), sk);
    b.position.set(x, 0.06, z);
    b.rotation.y = ry;
    group.add(b);
  }
  // the inner face of the facade wall round the window (seen at an angle from inside the reveal)
  const winW = HERO.winW, winH = HERO.winH, sill = HERO.sill;
  const front = (w: number, h: number, x: number, y: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wallM);
    m.position.set(x, y, z0);
    m.rotation.y = Math.PI;
    group.add(m);
  };
  const side = (RW - winW) / 2;
  front(side, RH, -winW / 2 - side / 2, RH / 2);
  front(side, RH, winW / 2 + side / 2, RH / 2);
  front(winW, sill, 0, sill / 2);
  front(winW, RH - sill - winH, 0, sill + winH + (RH - sill - winH) / 2);

  const bounce = new THREE.PointLight(LAMPS.colour, 0, RD * 1.1, 2);
  bounce.position.set(0, RH - 0.3, z0 - RD * 0.45);
  group.add(bounce);
  return { id, group, M, lamps: [], bounce, fall, sheers: [], anchor: new THREE.Vector3(c.x, c.floorY + 1.1, z0 - 1.4), tick: () => {} };
}

/** the window: reveal (jambs, head, stone sill outside, a painted inner sill), two sashes with glazing bars, the glass */
function windowOf(k: RoomKit, glassMat: THREE.Material, paint = '#E7E0D2') {
  const g = k.group;
  const M = k.M;
  const winW = HERO.winW, winH = HERO.winH, sill = HERO.sill, rv = HERO.reveal;
  const brick = M('#3A1E15', { rough: 0.85 });
  const stone = M('#8C857A', { rough: 0.6 });
  const pm = M(paint, { rough: 0.45 });
  // reveal: jambs and head from the face back to the room
  for (const sx of [-1, 1]) {
    const j = new THREE.Mesh(new THREE.BoxGeometry(0.06, winH, WALL), brick);
    j.position.set(sx * (winW / 2 + 0.03), sill + winH / 2, -WALL / 2);
    g.add(j);
  }
  const head = new THREE.Mesh(new THREE.BoxGeometry(winW + 0.12, 0.06, WALL), brick);
  head.position.set(0, sill + winH + 0.03, -WALL / 2);
  g.add(head);
  // the stone sill outside: projects a little, sloped
  let sillM = stone;
  if (k.fall) {
    sillM = stone.clone();
    sillOn(sillM, k.fall);
  }
  const ss = new THREE.Mesh(rbox(winW + 0.3, 0.09, 0.3, 0.015), sillM);
  ss.position.set(0, sill - 0.045, -0.03);
  g.add(ss);
  // the lintel: a stone band over the opening
  const li = new THREE.Mesh(rbox(winW + 0.36, 0.2, 0.06, 0.01), stone);
  li.position.set(0, sill + winH + 0.1, 0.0);
  g.add(li);
  // sashes: the frame, the meeting rail, a vertical glazing bar per sash (two over two)
  const fr = 0.055;
  const bar = (w: number, h: number, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.05), pm);
    m.position.set(x, y, z);
    g.add(m);
  };
  const zg = -rv;
  bar(winW, fr, 0, sill + fr / 2, zg);
  bar(winW, fr, 0, sill + winH - fr / 2, zg);
  bar(fr, winH, -winW / 2 + fr / 2, sill + winH / 2, zg);
  bar(fr, winH, winW / 2 - fr / 2, sill + winH / 2, zg);
  bar(winW, 0.045, 0, sill + winH * 0.5, zg + 0.02); // meeting rail
  bar(0.025, winH, 0, sill + winH / 2, zg); // glazing bar
  // inner sill board
  const ib = new THREE.Mesh(rbox(winW + 0.2, 0.035, 0.24, 0.01), pm);
  ib.position.set(0, sill - 0.017, -WALL - 0.06);
  g.add(ib);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(winW - 0.04, winH - 0.04), glassMat);
  glass.position.set(0, sill + winH / 2, zg + 0.028);
  glass.renderOrder = 5;
  g.add(glass);
}

/** curtains: a gathered fabric panel (a corrugated plane) hung inside the window */
function curtain(k: RoomKit, colour: string, x: number, w: number, h: number, y: number, z = -WALL - 0.12, sheer = false) {
  const geo = new THREE.PlaneGeometry(w, h, 40, 1);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    pos.setZ(i, Math.sin((px / w) * Math.PI * 7) * 0.035 + Math.sin((px / w) * Math.PI * 17) * 0.01);
  }
  geo.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ color: colour, roughness: 0.95, side: THREE.DoubleSide, transparent: sheer, opacity: sheer ? 0.55 : 1 });
  m.envMapIntensity = 0;
  const mesh = new THREE.Mesh(geo, m);
  mesh.position.set(x, y, z);
  k.group.add(mesh);
  return mesh;
}

/**
 * a lit sheer: gathered voile hung inside the glass, glowing with the room's lamplight that comes through it (a basic
 * material: what you see is transmitted light), its folds in the alpha; a little diffusion over the people nearest
 * the window (k.group-local: x centre, width, height, y centre)
 */
let SHEER_TEX: THREE.Texture | null = null;
function sheer(k: RoomKit, x: number, w: number, h: number, y: number, glow = SHEERS.glow, opacity = SHEERS.opacity) {
  SHEER_TEX ??= canvasTex(256, 64, (c) => {
    for (let i = 0; i < 256; i++) {
      const f = 0.55 + 0.3 * Math.sin(i * 0.31) + 0.12 * Math.sin(i * 1.13 + 1.7) + 0.06 * (rnd(i) - 0.5);
      c.fillStyle = `rgba(255,255,255,${Math.max(0.15, Math.min(1, f))})`;
      c.fillRect(i, 0, 1, 64);
    }
  });
  const geo = new THREE.PlaneGeometry(w, h, 48, 1);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.sin((pos.getX(i) / w) * Math.PI * 9) * 0.025);
  const tex = SHEER_TEX.clone();
  tex.repeat.set(w / 0.9, 1);
  tex.needsUpdate = true;
  const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(LD.lamplight).multiplyScalar(glow), alphaMap: tex, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false });
  const mesh = new THREE.Mesh(geo, m);
  mesh.position.set(x, y, -WALL - 0.06);
  mesh.renderOrder = 4;
  k.group.add(mesh);
  k.sheers.push(m);
  return mesh;
}

/** a lamp: a visible shade (emissive, inside brighter) and its light */
function addLamp(k: RoomKit, light: THREE.PointLight | THREE.SpotLight, power: number, shade?: THREE.MeshStandardMaterial, shadeK = 1) {
  k.group.add(light);
  if (light instanceof THREE.SpotLight) k.group.add(light.target);
  k.lamps.push({ light, power, shade, shadeK });
}
/**
 * the lamp's shadowing light: a wide spot from the bulb toward what it lights (the people, the table), so the people
 * cast soft shadows on the floor, the furniture and the walls (each room has one; its PointLight stays as the fill)
 */
function shadowSpot(k: RoomKit, at: [number, number, number], aim: [number, number, number], power: number, angle = 1.15) {
  const sp = new THREE.SpotLight(LAMPS.colour, 0, 6.5, angle, 0.9, 2);
  sp.position.set(...at);
  sp.target.position.set(...aim);
  sp.castShadow = true;
  sp.shadow.mapSize.set(LAMPS.shadowMap, LAMPS.shadowMap);
  sp.shadow.bias = -0.0006;
  sp.shadow.normalBias = 0.025;
  sp.shadow.radius = 4;
  sp.shadow.camera.near = 0.08;
  sp.shadow.camera.far = 6.5;
  addLamp(k, sp, power);
}
/** every mesh in a room casts and takes shadows (but not the glass) */
function shadowsOn(k: RoomKit) {
  k.group.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || (m.material as THREE.Material).type === 'ShaderMaterial') return;
    m.castShadow = !(m.material as THREE.Material).transparent;
    m.receiveShadow = true;
  });
}
function shadeMat(hex: string) {
  const m = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.9, side: THREE.DoubleSide, emissive: new THREE.Color(LD.lamplight), emissiveIntensity: 1 });
  m.envMapIntensity = 0;
  return m;
}
/** a soft dark contact shadow on the floor under something (a radial-gradient disc) */
let SHADOW_TEX: THREE.Texture | null = null;
function contact(k: RoomKit, x: number, z: number, rx: number, rz: number, a = 0.55, y = 0.003) {
  SHADOW_TEX ??= canvasTex(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 4, 64, 64, 64);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.5, 'rgba(0,0,0,0.55)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
  const m = new THREE.MeshBasicMaterial({ map: SHADOW_TEX, transparent: true, opacity: a, depthWrite: false, color: '#000' });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(rx * 2, rz * 2), m);
  p.rotation.x = -Math.PI / 2;
  p.position.set(x, y, z);
  k.group.add(p);
  return p;
}
function box(k: RoomKit, w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, r = 0.015, parent: THREE.Object3D = k.group) {
  const m = new THREE.Mesh(rbox(w, h, d, r), mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
function cyl(k: RoomKit, r0: number, r1: number, h: number, mat: THREE.Material, x: number, y: number, z: number, seg = 20, parent: THREE.Object3D = k.group, open = false) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg, 1, open), mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
/** a framed picture on a wall (canvas: a little landscape or a portrait shape) */
function picture(k: RoomKit, w: number, h: number, x: number, y: number, z: number, seed: number, ry = 0) {
  const tex = canvasTex(128, 128, (c) => {
    const sky = c.createLinearGradient(0, 0, 0, 128);
    sky.addColorStop(0, ['#6E7F8E', '#B79A6E', '#7E8D74'][seed % 3]);
    sky.addColorStop(1, ['#C9B48A', '#5C4A38', '#3E4A3A'][seed % 3]);
    c.fillStyle = sky;
    c.fillRect(0, 0, 128, 128);
    c.fillStyle = 'rgba(30,30,25,0.7)';
    c.beginPath();
    c.moveTo(0, 90);
    for (let i = 0; i <= 8; i++) c.lineTo(i * 16, 80 + 14 * Math.sin(i * 1.3 + seed));
    c.lineTo(128, 128);
    c.lineTo(0, 128);
    c.fill();
  });
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  k.group.add(g);
  box(k, w + 0.06, h + 0.06, 0.03, k.M('#3B2618', { rough: 0.5 }), 0, 0, 0, 0.008, g);
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 }));
  p.position.z = 0.017;
  g.add(p);
}

// ---------------------------------------------------------------- glass with rain on it
const GLASS_VERT = /* glsl */ `
varying vec2 vUv; varying vec3 vWorld; varying vec3 vN;
void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; vN = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * w; }`;
const GLASS_FRAG = /* glsl */ `
uniform float uTime, uSeed, uLamp; uniform vec2 uSize; uniform vec3 uWarm, uHaze;
varying vec2 vUv; varying vec3 vWorld; varying vec3 vN;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main(){
  vec2 p = vUv * uSize;  // metres on the pane
  vec3 vd = normalize(vWorld - cameraPosition);
  float cosT = clamp(-dot(vd, vN), 0.0, 1.0);
  float F = 0.04 + 0.96 * pow(max(1.0 - cosT, 0.0), 5.0);
  // the night in the glass: the street's haze low, black above
  vec3 r = reflect(vd, vN);
  vec3 refl = mix(uHaze * 1.6, vec3(0.002, 0.0025, 0.004), smoothstep(-0.1, 0.5, r.y));
  // drops: a sparse grid of beads, each catching the room's lamplight on its lower rim
  float drops = 0.0, rim = 0.0;
  for (int L = 0; L < 2; L++){
    float sc = L == 0 ? 0.035 : 0.022;
    vec2 g = p / sc;
    vec2 id = floor(g);
    vec2 f = fract(g) - 0.5;
    float hh = h(id + uSeed + float(L) * 7.0);
    if (hh < 0.16){
      vec2 o = vec2(h(id + 3.1) - 0.5, h(id + 5.7) - 0.5) * 0.5;
      float rr = 0.18 + 0.2 * h(id + 9.3);
      float d = length((f - o) * vec2(1.0, 0.8));
      float drop = smoothstep(rr, rr * 0.7, d);
      drops = max(drops, drop);
      rim += drop * smoothstep(0.0, -rr, (f - o).y) * 0.8;
    }
  }
  // a few runnels sliding down
  float run = 0.0;
  for (int k = 0; k < 4; k++){
    float x0 = h(vec2(float(k), uSeed)) * uSize.x;
    float sp = 0.25 + 0.35 * h(vec2(float(k), uSeed + 1.0));
    float y = uSize.y - mod(uTime * sp + h(vec2(float(k), uSeed + 2.0)) * 9.0, uSize.y + 1.2);
    float wob = x0 + 0.01 * sin(p.y * 13.0 + float(k));
    float trail = smoothstep(0.006, 0.0, abs(p.x - wob)) * step(y, p.y) * exp(-(p.y - y) * 2.2);
    float head = smoothstep(0.014, 0.006, length((p - vec2(wob, y)) * vec2(1.0, 0.7)));
    run = max(run, max(trail * 0.6, head));
  }
  float wet = max(drops, run);
  vec3 col = refl * F * 1.4 + uWarm * uLamp * (rim * 0.05 + wet * 0.012);
  float a = clamp(F * 0.9 + wet * 0.16 + 0.015, 0.0, 0.9);
  gl_FragColor = vec4(col / max(a, 1e-3), a);
}`;
const f3 = (x: number) => x.toFixed(4);
const GLASS_FRAG2 = /* glsl */ `
uniform float uTime, uSeed, uLamp; uniform vec2 uSize, uPool; uniform vec3 uWarm, uHaze;
varying vec2 vUv; varying vec3 vWorld; varying vec3 vN;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main(){
  vec2 p = vUv * uSize;  // metres on the pane
  float px = max(fwidth(p.x), 1e-4);  // metres a pixel
  vec3 vd = normalize(vWorld - cameraPosition);
  float cosT = clamp(-dot(vd, vN), 0.0, 1.0);
  float F = 0.04 + 0.96 * pow(max(1.0 - cosT, 0.0), 5.0);
  vec3 r = reflect(vd, vN);
  vec3 refl = mix(uHaze * 1.6, vec3(0.002, 0.0025, 0.004), smoothstep(-0.1, 0.5, r.y));
  // beads, three sizes: a dark lens with the lamp's image as a bright crescent low in it; one under a pixel fades out
  float body = 0.0, glint = 0.0;
  for (int L = 0; L < 3; L++){
    float sc = L == 0 ? 0.06 : (L == 1 ? 0.036 : 0.022);
    vec2 g = p / sc;
    vec2 id = floor(g);
    vec2 f = fract(g) - 0.5;
    float hh = h(id + uSeed + float(L) * 7.0);
    if (hh < ${f3(WINDOW_LOOK.dens)}){
      vec2 o = vec2(h(id + 3.1) - 0.5, h(id + 5.7) - 0.5) * 0.5;
      float rr = 0.1 + 0.2 * h(id + 9.3);
      vec2 q = (f - o) * vec2(1.0, 0.8);
      float aa = max(px / sc, 0.02);
      float drop = smoothstep(rr + aa, rr - aa, length(q)) * smoothstep(0.5, 1.5, rr * sc / px);
      body = max(body, drop);
      glint = max(glint, drop * smoothstep(rr * 0.6, rr * 0.1, length(q - vec2(0.0, -rr * 0.42))));
    }
  }
  // runs: a wet track down the pane behind each slow head
  float run = 0.0, head = 0.0;
  for (int k = 0; k < ${WINDOW_LOOK.runs}; k++){
    float fk = float(k);
    float x0 = (0.05 + 0.9 * h(vec2(fk, uSeed))) * uSize.x;
    float sp = ${f3(WINDOW_LOOK.speed[0])} + ${f3(WINDOW_LOOK.speed[1])} * h(vec2(fk, uSeed + 1.0));
    float y = uSize.y - mod(uTime * sp + h(vec2(fk, uSeed + 2.0)) * 9.0, uSize.y + 1.6);
    float wob = x0 + 0.012 * sin(p.y * 9.0 + fk * 1.7) + 0.005 * sin(p.y * 23.0 + fk);
    float w = max(0.0035, px * 0.9);
    float trail = smoothstep(w, w * 0.3, abs(p.x - wob)) * step(y, p.y) * exp(-(p.y - y) * 1.1);
    float hd = smoothstep(0.011 + px, 0.004, length((p - vec2(wob, y)) * vec2(1.0, 0.7)));
    run = max(run, trail);
    head = max(head, hd);
  }
  // the room falls off away from its lamp
  float corner = ${f3(WINDOW_LOOK.corner)} * smoothstep(${f3(WINDOW_LOOK.r0)}, ${f3(WINDOW_LOOK.r1)}, length((p - uPool) / uSize));
  // the night in the glass: one soft band that slides as the lens passes
  float band = exp(-pow((p.x * 0.75 + p.y * 0.4 - 0.55 * uSize.x - (cameraPosition.y - vWorld.y) * 0.12) / 0.2, 2.0));
  vec3 cool = vec3(${WINDOW_LOOK.cool.map(f3).join(', ')}) * (0.3 + 0.7 * band);
  vec3 col = refl * F * 1.4 + cool + uWarm * uLamp * (max(glint, head) * ${f3(WINDOW_LOOK.bead)} + run * ${f3(WINDOW_LOOK.run)});
  float a = clamp(F * 0.9 + corner + max(body, head) * ${f3(WINDOW_LOOK.body)} + run * 0.08 + 0.015, 0.0, 0.92);
  gl_FragColor = vec4(col / max(a, 1e-3), a);
}`;
function glassMat(seed: number) {
  if (winLookOn())
    return new THREE.ShaderMaterial({
      vertexShader: GLASS_VERT,
      fragmentShader: GLASS_FRAG2,
      uniforms: {
        uTime: { value: 0 },
        uSeed: { value: seed },
        uLamp: { value: 1 },
        uSize: { value: new THREE.Vector2(HERO.winW, HERO.winH) },
        uPool: { value: new THREE.Vector2(HERO.winW / 2, HERO.winH / 2) },
        uWarm: { value: new THREE.Color(LD.lamplight) },
        uHaze: { value: new THREE.Color('#1a1612').multiplyScalar(0.35) },
      },
      transparent: true,
      depthWrite: false,
    });
  return new THREE.ShaderMaterial({
    vertexShader: GLASS_VERT,
    fragmentShader: GLASS_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uSeed: { value: seed },
      uLamp: { value: 1 },
      uSize: { value: new THREE.Vector2(HERO.winW, HERO.winH) },
      uWarm: { value: new THREE.Color(LD.lamplight) },
      uHaze: { value: new THREE.Color('#1a1612').multiplyScalar(0.35) },
    },
    transparent: true,
    depthWrite: false,
  });
}

// ---------------------------------------------------------------- the six rooms
function oldman(M: Mats, glass: THREE.Material): RoomKit {
  const k = shell('oldman', M, wallpaper('stripe', '#4A5440', '#2E3524'), boards('#5A3A22'));
  windowOf(k, glass);
  const z0 = -WALL;
  // rug
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.6), M('#5A1E1A', { rough: 1 }));
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(0.1, 0.004, z0 - 1.9);
  k.group.add(rug);
  // the wingback armchair, angled toward the window, a little to the right
  const chair = new THREE.Group();
  chair.position.set(0.45, 0, z0 - 1.75);
  chair.rotation.y = -0.55;
  k.group.add(chair);
  const fab = M('#6B2A1E', { rough: 0.9 });
  box(k, 0.8, 0.42, 0.75, fab, 0, 0.21, 0, 0.06, chair); // seat block
  box(k, 0.8, 0.85, 0.16, fab, 0, 0.82, -0.32, 0.06, chair); // back
  for (const sx of [-1, 1]) {
    box(k, 0.13, 0.28, 0.72, fab, sx * 0.4, 0.55, 0, 0.05, chair); // arms
    box(k, 0.1, 0.45, 0.3, fab, sx * 0.38, 0.98, -0.2, 0.05, chair); // wings
  }
  contact(k, 0.45, z0 - 1.8, 0.6, 0.55, 0.6);
  // the old man in it: cardigan, grey trousers, slippers; bald with a grey fringe; reading the paper
  const man = new Folk({ kind: 'old', height: 1.68, build: 1.05, skin: '#C99A7E', hair: '#BDB8AE', hairStyle: 'bald', top: '#7A6A4E', sleeves: 'long', bottom: '#4E4E50', shoes: '#3A2A20', hem: 'cardigan' }, M);
  man.group.position.set(0, 0, 0.06);
  chair.add(man.group);
  // the newspaper: two leaves of a broadsheet, columns and a headline block (no readable words: it's just the paper)
  const paperTex = canvasTex(256, 192, (c) => {
    c.fillStyle = '#D9D2C0';
    c.fillRect(0, 0, 256, 192);
    c.fillStyle = 'rgba(30,28,25,0.85)';
    c.fillRect(12, 10, 232, 14);
    for (let col = 0; col < 5; col++) for (let ln = 0; ln < 26; ln++) {
      c.globalAlpha = 0.35 + 0.2 * rnd(col * 31 + ln);
      c.fillRect(12 + col * 47, 34 + ln * 6, 40 * (0.6 + 0.4 * rnd(col + ln * 7)), 2.2);
    }
    c.globalAlpha = 0.55;
    c.fillRect(110, 40, 80, 50);
  });
  const paperM = new THREE.MeshStandardMaterial({ map: paperTex, roughness: 0.9, side: THREE.DoubleSide, color: '#9C978A' });
  const news = new THREE.Group();
  chair.add(news);
  for (const sx of [-1, 1]) {
    const leaf = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.5), paperM);
    leaf.position.set(sx * 0.17, 0, 0);
    leaf.rotation.y = -sx * 0.32;
    news.add(leaf);
  }
  news.position.set(0, 0.86, 0.48);
  news.rotation.x = -0.35;
  // the standard lamp, behind his right shoulder
  const lampX = LAMPS_IN_VIEW.on ? LAMPS_IN_VIEW.oldman : 1.15, lampZ = z0 - 2.25;
  const brass = M('#8A6A34', { rough: 0.35 });
  cyl(k, 0.14, 0.16, 0.04, brass, lampX, 0.02, lampZ);
  cyl(k, 0.012, 0.012, 1.45, brass, lampX, 0.75, lampZ, 8);
  const shade = shadeMat('#E3C79A');
  cyl(k, 0.17, 0.24, 0.3, shade, lampX, 1.55, lampZ, 28, k.group, true);
  const L = new THREE.PointLight(LAMPS.colour, 0, LAMPS.oldman.reach, 2);
  L.position.set(lampX, 1.5, lampZ);
  addLamp(k, L, LAMPS.oldman.power * LAMPS.fill, shade, 1.2);
  shadowSpot(k, [lampX, 1.42, lampZ], [0.35, 0.55, z0 - 1.7], LAMPS.oldman.power * LAMPS.spot, 1.2);
  contact(k, lampX, lampZ, 0.25, 0.25, 0.5);
  // a side table with a wireless set and a cup
  const wood = M('#4A2E1A', { rough: 0.5 });
  box(k, 0.45, 0.04, 0.45, wood, -0.55, 0.6, z0 - 1.6, 0.01);
  for (const [dx, dz] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) cyl(k, 0.015, 0.015, 0.58, wood, -0.55 + dx, 0.29, z0 - 1.6 + dz, 6);
  box(k, 0.32, 0.22, 0.16, M('#3B2A1C', { rough: 0.4 }), -0.6, 0.73, z0 - 1.68, 0.03);
  const dial = new THREE.Mesh(new THREE.CircleGeometry(0.045, 20), new THREE.MeshStandardMaterial({ color: '#000', emissive: new THREE.Color('#FFB46A'), emissiveIntensity: 0.6 }));
  dial.position.set(-0.6, 0.75, z0 - 1.6 + 0.001);
  k.group.add(dial);
  cyl(k, 0.035, 0.028, 0.06, M('#E9E3D6', { rough: 0.3 }), -0.42, 0.65, z0 - 1.5);
  contact(k, -0.55, z0 - 1.6, 0.35, 0.35, 0.4);
  // a bookcase on the back wall, left; a picture
  box(k, 0.9, 1.7, 0.3, wood, -0.95, 0.85, z0 - RD + 0.16, 0.01);
  for (let s = 0; s < 4; s++)
    for (let b = 0; b < 9; b++) {
      const bh = 0.2 + 0.08 * rnd(s * 9 + b);
      box(k, 0.07, bh, 0.2, M(['#5B2B22', '#2F3B4A', '#6E5A32', '#3E4B33'][(s + b) % 4], { rough: 0.7 }), -1.32 + b * 0.088, 0.15 + s * 0.4 + bh / 2, z0 - RD + 0.2, 0.005);
    }
  picture(k, 0.5, 0.36, 0.55, 1.75, z0 - RD + 0.02, 1);
  // the cat on the inner sill, looking out at the street
  const cat = new Cat(M, '#1F1A17');
  cat.group.position.set(-0.55, HERO.sill + 0.0, z0 - 0.08);
  cat.group.scale.setScalar(1.15);
  k.group.add(cat.group);
  // curtains drawn back
  curtain(k, '#8C6A2C', -HERO.winW / 2 - 0.12, 0.42, 2.25, HERO.sill + 0.95);
  curtain(k, '#8C6A2C', HERO.winW / 2 + 0.12, 0.42, 2.25, HERO.sill + 0.95);
  k.anchor.set(k.group.position.x + 0.1, k.group.position.y + 1.05, z0 - 1.2);
  k.tick = (t) => {
    // he reads: the paper rises a touch and drops as he turns his head down the column; a page turn now and then
    const read = Math.sin(t * 0.6) * 0.04;
    const pose: FolkPose = {
      sit: 0.44, slouch: 0.06, bend: -0.12, nod: 0.32 + read, turn: 0.05 * Math.sin(t * 0.35),
      armL: [0.85, 0.32, -0.3], elbowL: 1.35, armR: [0.85, 0.32, 0.3], elbowR: 1.35,
      legL: [1.45, 0.12], legR: [1.38, -0.1], kneeL: 1.35, kneeR: 1.5,
    };
    man.pose(pose);
    cat.update(t, { look: 0.25 * Math.sin(t * 0.21), flick: 0.7 });
  };
  return k;
}

function baby(M: Mats, glass: THREE.Material): RoomKit {
  const k = shell('baby', M, wallpaper('stars', '#5E6C7E', '#C9C2AE'), boards('#5A3E28'), '#9C978C');
  windowOf(k, glass);
  const z0 = -WALL;
  // the cot, side-on to the window
  const cot = new THREE.Group();
  cot.position.set(0.25, 0, z0 - 1.55);
  k.group.add(cot);
  const white = M('#E8E2D4', { rough: 0.5 });
  const cw = 1.25, cd = 0.68, ch = 0.95;
  for (const sx of [-1, 1]) {
    box(k, 0.05, ch, 0.05, white, sx * cw / 2, ch / 2, -cd / 2, 0.01, cot);
    box(k, 0.05, ch, 0.05, white, sx * cw / 2, ch / 2, cd / 2, 0.01, cot);
    box(k, 0.03, 0.05, cd, white, sx * cw / 2, ch - 0.02, 0, 0.01, cot);
    box(k, 0.03, 0.05, cd, white, sx * cw / 2, 0.3, 0, 0.01, cot);
  }
  for (const sz of [-1, 1]) {
    box(k, cw, 0.045, 0.035, white, 0, ch - 0.12, sz * cd / 2, 0.01, cot);
    box(k, cw, 0.045, 0.035, white, 0, 0.3, sz * cd / 2, 0.01, cot);
    for (let i = 1; i < 14; i++) cyl(k, 0.009, 0.009, ch - 0.42, white, -cw / 2 + (i * cw) / 14, 0.3 + (ch - 0.42) / 2, sz * cd / 2, 6, cot);
  }
  box(k, cw - 0.06, 0.12, cd - 0.06, M('#D9D0C0', { rough: 1 }), 0, 0.38, 0, 0.04, cot);
  const bab = new Baby(M, '#C7B79C', '#D5A184');
  bab.group.position.set(-0.1, 0.44, 0);
  bab.group.rotation.y = Math.PI / 2;
  cot.add(bab.group);
  contact(k, 0.25, z0 - 1.55, 0.75, 0.45, 0.55);
  // the mobile over the cot: a wire cross from the ceiling, a moon and four stars turning slowly
  const mob = new THREE.Group();
  mob.position.set(0.25, RH - 0.65, z0 - 1.55);
  k.group.add(mob);
  cyl(k, 0.003, 0.003, 0.65, M('#CFC6B0'), 0, 0.33, 0, 4, mob);
  const shapes: THREE.Mesh[] = [];
  const starShape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 ? 0.025 : 0.06;
    if (i === 0) starShape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else starShape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const moonShape = new THREE.Shape();
  moonShape.absarc(0, 0, 0.07, Math.PI * 0.25, Math.PI * 1.75, false);
  moonShape.absarc(0.03, 0, 0.055, Math.PI * 1.6, Math.PI * 0.4, true);
  const felt = [M('#E6C36A', { rough: 1 }), M('#E8E0CF', { rough: 1 }), M('#C78F7A', { rough: 1 })];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const g = new THREE.ExtrudeGeometry(i === 0 ? moonShape : starShape, { depth: 0.012, bevelEnabled: false });
    const m = new THREE.Mesh(g, felt[i % 3]);
    const hang = 0.12 + 0.08 * (i % 2);
    m.position.set(Math.cos(a) * 0.24, -hang, Math.sin(a) * 0.24);
    mob.add(m);
    cyl(k, 0.002, 0.002, hang, M('#CFC6B0'), Math.cos(a) * 0.24, -hang / 2 + 0.03, Math.sin(a) * 0.24, 3, mob);
    shapes.push(m);
  }
  box(k, 0.5, 0.008, 0.008, M('#CFC6B0'), 0, 0, 0, 0.002, mob).rotation.y = 0.6;
  // the night light on a chest of drawers by the left wall
  const chest = M('#C9B58F', { rough: 0.6 });
  box(k, 0.8, 0.8, 0.45, chest, -1.05, 0.4, z0 - 2.6, 0.02);
  for (let d = 0; d < 3; d++) box(k, 0.7, 0.2, 0.01, M('#B9A57F', { rough: 0.6 }), -1.05, 0.15 + d * 0.24, z0 - 2.37, 0.004);
  cyl(k, 0.06, 0.08, 0.18, M('#D8CBB0', { rough: 0.4 }), -1.05, 0.89, z0 - 2.6);
  const shade = shadeMat('#E8B9A0');
  cyl(k, 0.1, 0.14, 0.17, shade, -1.05, 1.06, z0 - 2.6, 24, k.group, true);
  const L = new THREE.PointLight(LAMPS.colour, 0, LAMPS.baby.reach, 2);
  L.position.set(-1.05, 1.02, z0 - 2.6);
  addLamp(k, L, LAMPS.baby.power * LAMPS.fill, shade, 0.8);
  shadowSpot(k, [-1.0, 1.0, z0 - 2.5], [0.25, 0.5, z0 - 1.55], LAMPS.baby.power * LAMPS.spot, 1.0);
  contact(k, -1.05, z0 - 2.6, 0.5, 0.3, 0.5);
  // the mother at the far side of the cot, looking down at the baby, a hand on the rail: hair in a bun, a cardigan
  // over her dress (sweep 7, critic-k #7: she read as a wooden artist's dummy)
  const mum = new Folk({ kind: 'adult', height: 1.66, skin: '#B98668', hair: '#3A2418', hairStyle: 'bun', top: '#6A5848', sleeves: 'long', bottom: '#3E4A6A', skirt: true, shoes: '#7A6A58', hem: 'cardigan', rim: 2.4 }, M);
  mum.group.position.set(0.35, 0, z0 - 2.12);
  k.group.add(mum.group);
  contact(k, 0.35, z0 - 2.12, 0.3, 0.25, 0.5);
  curtain(k, '#E7DCC6', -HERO.winW / 2 + 0.25, 0.75, 2.2, HERO.sill + 0.95, -WALL - 0.1, true);
  curtain(k, '#B7A7C4', HERO.winW / 2 + 0.12, 0.42, 2.25, HERO.sill + 0.95);
  k.anchor.set(k.group.position.x + 0.25, k.group.position.y + 1.0, z0 - 1.55);
  k.tick = (t) => {
    mob.rotation.y = t * 0.35;
    shapes.forEach((m, i) => (m.rotation.y = -t * 0.35 + Math.sin(t * 0.8 + i) * 0.3));
    bab.update(t);
    const sway = Math.sin(t * 0.45) * 0.04;
    mum.pose({ bend: 0.32 + sway, nod: 0.45, tilt: 0.12, armL: [0.55, 0.12, 0], elbowL: 0.55, armR: [0.25, 0.1, 0], elbowR: 0.9, wristR: 0.3 });
  };
  return k;
}

function dance(M: Mats, glass: THREE.Material): RoomKit {
  const k = shell('dance', M, wallpaper('tile', '#A8A291', '#6E6858'), boards('#3E2C20'), '#B4AD9C');
  windowOf(k, glass, '#DAD3BE');
  const z0 = -WALL;
  // the kitchen along the back wall: base units, a worktop, wall cupboards, the fridge, a radio
  const unit = M('#7E9A84', { rough: 0.55 });
  const top = M('#C9C1AE', { rough: 0.35 });
  box(k, 2.4, 0.86, 0.58, unit, -0.35, 0.43, z0 - RD + 0.3, 0.01);
  box(k, 2.46, 0.04, 0.62, top, -0.35, 0.88, z0 - RD + 0.3, 0.008);
  for (let i = 0; i < 4; i++) box(k, 0.56, 0.7, 0.01, M('#6E8A74', { rough: 0.5 }), -1.25 + i * 0.6, 0.45, z0 - RD + 0.6, 0.004);
  box(k, 2.0, 0.66, 0.32, unit, -0.55, 1.95, z0 - RD + 0.17, 0.01);
  for (let i = 0; i < 4; i++) box(k, 0.46, 0.6, 0.01, M('#6E8A74', { rough: 0.5 }), -1.3 + i * 0.5, 1.95, z0 - RD + 0.335, 0.004);
  box(k, 0.7, 1.7, 0.66, M('#E4DED0', { rough: 0.35 }), 1.18, 0.85, z0 - RD + 0.36, 0.08); // fridge
  box(k, 0.03, 0.4, 0.03, M('#9A9A9A', { rough: 0.2 }), 0.9, 1.25, z0 - RD + 0.71, 0.01);
  const radio = new THREE.Group();
  radio.position.set(-0.2, 0.9, z0 - RD + 0.35);
  k.group.add(radio);
  box(k, 0.36, 0.22, 0.16, M('#6B3A24', { rough: 0.35 }), 0, 0.11, 0, 0.04, radio);
  const dial = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.06), new THREE.MeshStandardMaterial({ color: '#000', emissive: new THREE.Color('#FFB46A'), emissiveIntensity: 0.9 }));
  dial.position.set(0, 0.14, 0.081);
  radio.add(dial);
  // a kettle, a bowl of fruit
  cyl(k, 0.09, 0.11, 0.2, M('#B8B4AA', { rough: 0.2 }), -1.1, 1.0, z0 - RD + 0.3);
  cyl(k, 0.15, 0.09, 0.08, M('#E8E0CC', { rough: 0.4 }), 0.35, 0.94, z0 - RD + 0.3);
  // a small table pushed aside on the left, two chairs
  const wood = M('#5A3A22', { rough: 0.5 });
  box(k, 0.75, 0.04, 0.75, M('#E6DFCF', { rough: 0.7 }), -1.15, 0.74, z0 - 1.5, 0.01);
  for (const [dx, dz] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) cyl(k, 0.02, 0.02, 0.72, wood, -1.15 + dx, 0.36, z0 - 1.5 + dz, 6);
  contact(k, -1.15, z0 - 1.5, 0.55, 0.55, 0.45);
  // the pendant over the middle of the room: an enamel dome, the bulb hot underneath
  const cord = cyl(k, 0.004, 0.004, 0.6, M('#222'), 0, RH - 0.3, z0 - 1.6, 4);
  void cord;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.2, 28, 10, 0, Math.PI * 2, 0, Math.PI * 0.42), M('#2F4A3C', { rough: 0.35 }));
  dome.position.set(0, RH - 0.58, z0 - 1.6);
  k.group.add(dome);
  const bulbM = shadeMat('#FFF1D8');
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 14, 10), bulbM);
  bulb.position.set(0, RH - 0.66, z0 - 1.6);
  k.group.add(bulb);
  const L = new THREE.PointLight(LAMPS.colour, 0, LAMPS.dance.reach, 2);
  L.position.set(0, RH - 0.72, z0 - 1.6);
  addLamp(k, L, LAMPS.dance.power * LAMPS.fill, bulbM, 3);
  shadowSpot(k, [0, RH - 0.7, z0 - 1.6], [0, 0.9, z0 - RD], LAMPS.dance.power * LAMPS.spot, 1.25);
  // a strip light under the wall cupboards: the tiles glow behind the couple (they read as a dark shape against it)
  const stripM = shadeMat('#FFF1D8');
  const strip = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.025, 0.04), stripM);
  strip.position.set(-0.55, 1.6, z0 - RD + 0.28);
  k.group.add(strip);
  const under = new THREE.PointLight(LAMPS.colour, 0, 3.2, 2);
  under.position.set(-0.55, 1.5, z0 - RD + 0.4);
  addLamp(k, under, LAMPS.dance.power * 0.45, stripM, 2);
  // the couple: close hold, her head on his shoulder, turning slowly as they sway
  const pair = new THREE.Group();
  pair.position.set(0.05, 0, z0 - 1.1);
  k.group.add(pair);
  const a = new Folk({ kind: 'adult', height: 1.78, skin: '#8A5A40', hair: '#1A1410', hairStyle: 'short', top: '#D8D2C2', sleeves: 'rolled', bottom: '#2E3440', shoes: '#1E1A18' }, M);
  const b = new Folk({ kind: 'adult', height: 1.66, skin: '#D6A88A', hair: '#6A3A22', hairStyle: 'long', top: '#7A2E2A', sleeves: 'long', bottom: '#7A2E2A', skirt: true, shoes: '#2A1E1A' }, M);
  a.group.position.set(0, 0, -0.17);
  b.group.position.set(0, 0, 0.17);
  b.group.rotation.y = Math.PI;
  pair.add(a.group, b.group);
  contact(k, 0.1, z0 - 1.65, 0.45, 0.4, 0.5);
  // a café curtain over the lower sash (it hides their feet, as kitchens do)
  k.anchor.set(k.group.position.x + 0.05, k.group.position.y + 1.35, z0 - 1.1);
  sheer(k, -HERO.winW * 0.27, HERO.winW * 0.52, HERO.winH * 0.92, HERO.sill + HERO.winH / 2);
  k.tick = (t) => {
    // the coda's pulse is ~77 BPM: a sway every two beats, a slow turn
    const ph = t * Math.PI * (76.96 / 60);
    pair.rotation.y = -0.6 + t * 0.22;
    pair.position.x = 0.1 + Math.sin(ph) * 0.03;
    const sw = Math.sin(ph) * 0.05;
    a.pose({ side: sw, bend: 0.05, nod: 0.12, turn: 0.35, armL: [0.55, 0.45, 0.3], elbowL: 1.5, armR: [0.55, 0.45, -0.3], elbowR: 1.5 });
    b.pose({ side: -sw, bend: 0.06, nod: 0.18, turn: -0.5, tilt: 0.25, armL: [1.35, 0.55, 0], elbowL: 0.75, armR: [1.35, 0.55, 0], elbowR: 0.75 });
  };
  return k;
}

function homework(M: Mats, glass: THREE.Material): RoomKit {
  const k = shell('homework', M, wallpaper('sprig', '#9E8E66', '#5E4E2E'), boards('#6A4A2C'));
  windowOf(k, glass);
  const z0 = -WALL;
  // the desk against the right wall; the child sits at it in profile, facing the wall
  const wood = M('#6E4A2A', { rough: 0.45 });
  const dx = RW / 2 - 0.35;
  box(k, 0.6, 0.04, 1.1, wood, dx, 0.72, z0 - 1.7, 0.01);
  box(k, 0.5, 0.68, 0.04, wood, dx + 0.02, 0.36, z0 - 2.23, 0.01);
  box(k, 0.5, 0.68, 0.04, wood, dx + 0.02, 0.36, z0 - 1.17, 0.01);
  contact(k, dx, z0 - 1.7, 0.4, 0.65, 0.45);
  // the exercise book, a pencil, books, a globe
  const pageTex = canvasTex(128, 96, (c) => {
    c.fillStyle = '#ECE6D6';
    c.fillRect(0, 0, 128, 96);
    c.strokeStyle = 'rgba(70,90,140,0.5)';
    for (let y = 10; y < 96; y += 7) {
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(128, y);
      c.stroke();
    }
    c.fillStyle = 'rgba(40,40,45,0.7)';
    for (let y = 10; y < 60; y += 7) c.fillRect(8, y - 4, 40 + 60 * rnd(y), 2);
  });
  const book = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.23), new THREE.MeshStandardMaterial({ map: pageTex, roughness: 0.85 }));
  book.rotation.x = -Math.PI / 2;
  book.rotation.z = Math.PI / 2 + 0.15;
  book.position.set(dx - 0.05, 0.743, z0 - 1.7);
  k.group.add(book);
  for (let i = 0; i < 4; i++) box(k, 0.2, 0.04, 0.28, M(['#7A2A22', '#2A4A6A', '#C9A040', '#3E5A3A'][i], { rough: 0.6 }), dx + 0.1, 0.76 + i * 0.042, z0 - 2.05, 0.005);
  const globe = new THREE.Mesh(new THREE.SphereGeometry(0.11, 24, 16), M('#3E6A8A', { rough: 0.4 }));
  globe.position.set(dx + 0.1, 0.98, z0 - 1.25);
  k.group.add(globe);
  cyl(k, 0.05, 0.07, 0.12, M('#7A6A3A', { rough: 0.3 }), dx + 0.1, 0.8, z0 - 1.25);
  // the desk lamp: an anglepoise over the book, its spot pooling on the page
  const lampM = M('#2C4A3A', { rough: 0.35 });
  const base = new THREE.Group();
  base.position.set(dx + 0.2, 0.74, z0 - 1.95);
  k.group.add(base);
  cyl(k, 0.08, 0.09, 0.03, lampM, 0, 0.015, 0, 18, base);
  const arm1 = cyl(k, 0.01, 0.01, 0.42, lampM, 0, 0.21, 0, 6, base);
  arm1.rotation.z = 0.25;
  arm1.position.set(-0.05, 0.2, 0.0);
  const arm2 = cyl(k, 0.01, 0.01, 0.38, lampM, 0, 0, 0, 6, base);
  arm2.rotation.z = -1.0;
  arm2.rotation.y = 0.0;
  arm2.position.set(-0.24, 0.45, 0.08);
  arm2.rotation.x = -0.35;
  const hood = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.14, 24, 1, true), lampM);
  hood.material = lampM;
  hood.position.set(-0.36, 0.38, 0.22);
  hood.rotation.set(0.4, 0, -0.4);
  base.add(hood);
  const bulbM = shadeMat('#FFF1D8');
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), bulbM);
  bulb.position.set(-0.36, 0.36, 0.22);
  base.add(bulb);
  const L = new THREE.SpotLight(LAMPS.colour, 0, LAMPS.homework.reach, 0.85, 0.65, 2);
  L.position.set(dx - 0.16, 1.08, z0 - 1.73);
  L.target.position.set(dx - 0.05, 0.74, z0 - 1.65);
  L.castShadow = true;
  L.shadow.mapSize.set(LAMPS.shadowMap, LAMPS.shadowMap);
  L.shadow.bias = -0.0006;
  L.shadow.normalBias = 0.025;
  L.shadow.radius = 4;
  addLamp(k, L, LAMPS.homework.power, bulbM, 3);
  // a little fill from the lamp's bounce off the page
  const fill = new THREE.PointLight(LAMPS.colour, 0, 2.2, 2);
  fill.position.set(dx - 0.1, 0.85, z0 - 1.65);
  addLamp(k, fill, LAMPS.homework.power * 0.12);
  // the chair and the child
  const chairW = M('#5A3A22', { rough: 0.5 });
  const chair = new THREE.Group();
  chair.position.set(dx - 0.58, 0, z0 - 1.68);
  k.group.add(chair);
  box(k, 0.4, 0.04, 0.4, chairW, 0, 0.44, 0, 0.01, chair);
  box(k, 0.04, 0.45, 0.38, chairW, -0.2, 0.68, 0, 0.01, chair);
  for (const [cx, cz] of [[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]]) cyl(k, 0.015, 0.015, 0.44, chairW, cx, 0.22, cz, 6, chair);
  contact(k, dx - 0.58, z0 - 1.68, 0.35, 0.35, 0.45);
  const kid = new Folk({ kind: 'child', height: 1.3, skin: '#C08A6A', hair: '#2A1A12', hairStyle: 'curly', top: '#C8A030', sleeves: 'long', bottom: '#33405A', shoes: '#B8B0A0' }, M);
  kid.group.position.set(dx - 0.6, 0, z0 - 1.68);
  kid.group.rotation.y = Math.PI / 2;
  k.group.add(kid.group);
  // drawings pinned on the back wall; a bed end in the back corner
  for (let i = 0; i < 4; i++) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.3), M(['#E9D7A8', '#D9C9E0', '#CFE0D0', '#F0D6C8'][i], { rough: 0.9 }));
    p.position.set(-1.1 + i * 0.32 + (i % 2) * 0.05, 1.45 + (i % 2) * 0.18, z0 - RD + 0.01);
    p.rotation.z = (rnd(i) - 0.5) * 0.15;
    k.group.add(p);
  }
  box(k, 1.0, 0.5, 1.9, M('#46607A', { rough: 0.95 }), -1.05, 0.25, z0 - RD + 1.0, 0.08);
  box(k, 1.0, 0.2, 0.5, M('#E6E0D2', { rough: 0.95 }), -1.05, 0.58, z0 - RD + 0.3, 0.08);
  curtain(k, '#3E5A7A', -HERO.winW / 2 - 0.12, 0.42, 2.25, HERO.sill + 0.95);
  curtain(k, '#3E5A7A', HERO.winW / 2 + 0.12, 0.42, 2.25, HERO.sill + 0.95);
  sheer(k, HERO.winW * 0.3, HERO.winW * 0.44, HERO.winH * 0.92, HERO.sill + HERO.winH / 2);
  // the pencil
  const pencil = cyl(k, 0.004, 0.004, 0.15, M('#E0B030', { rough: 0.5 }), 0, 0, 0, 6);
  k.anchor.set(k.group.position.x + dx - 0.3, k.group.position.y + 0.95, z0 - 1.7);
  const hp = new THREE.Vector3();
  k.tick = (t) => {
    // writing: small quick strokes, a pause to think every few seconds
    const think = Math.sin(t * 0.7) > 0.75 ? 1 : 0;
    const w = (1 - think) * Math.sin(t * 9.0) * 0.06;
    kid.pose({
      sit: 0.44, bend: 0.5, nod: 0.45 + think * -0.1, tilt: 0.12, turn: think * 0.2,
      armR: [1.05 + w, 0.18, 0.2], elbowR: 1.2 + w * 0.8, wristR: 0.3,
      armL: [0.95, 0.42, -0.4], elbowL: 1.65,
      legL: [1.5, 0.05], legR: [1.5, -0.05], kneeL: 1.45 + 0.2 * Math.sin(t * 1.1), kneeR: 1.6 + 0.15 * Math.sin(t * 1.3 + 1),
    });
    kid.group.updateMatrixWorld(true);
    kid.anchor('handR', hp);
    k.group.worldToLocal(hp);
    pencil.position.copy(hp).add(new THREE.Vector3(0.03, -0.02, 0));
    pencil.rotation.set(0.0, 0, 0.9);
  };
  return k;
}

function nurse(M: Mats, glass: THREE.Material): RoomKit {
  const k = shell('nurse', M, wallpaper('plain', '#8C7C52', '#6A5A3A'), boards('#5A4028'));
  windowOf(k, glass);
  const z0 = -WALL;
  // the table by the window, the nurse at it facing the window, head on her hand
  const wood = M('#6A4A2E', { rough: 0.45 });
  const tz = z0 - 1.15;
  cyl(k, 0.45, 0.45, 0.04, M('#D8CDB4', { rough: 0.8 }), -0.15, 0.74, tz, 32);
  cyl(k, 0.04, 0.05, 0.72, wood, -0.15, 0.36, tz, 10);
  cyl(k, 0.22, 0.26, 0.03, wood, -0.15, 0.015, tz, 20);
  contact(k, -0.15, tz, 0.5, 0.5, 0.45);
  // a mug, keys
  const mug = cyl(k, 0.04, 0.04, 0.09, M('#E8E2D6', { rough: 0.3 }), 0.05, 0.805, tz + 0.05);
  void mug;
  box(k, 0.06, 0.012, 0.03, M('#B8A050', { rough: 0.2 }), -0.35, 0.766, tz + 0.18, 0.004);
  // the lamp: a small table lamp at the back of the table
  const shade = shadeMat('#E9D2A6');
  const lx = LAMPS_IN_VIEW.on ? LAMPS_IN_VIEW.nurse : NURSE_LAMP.x, lz = tz - 0.62 + NURSE_LAMP.dz;
  box(k, 0.4, 0.03, 0.4, wood, lx, 0.62, lz, 0.008);
  for (const [ax, az] of [[-0.16, -0.16], [0.16, -0.16], [-0.16, 0.16], [0.16, 0.16]]) cyl(k, 0.012, 0.012, 0.6, wood, lx + ax, 0.31, lz + az, 6);
  cyl(k, 0.05, 0.07, 0.25, M('#7A5A3A', { rough: 0.3 }), lx, 0.76, lz);
  cyl(k, 0.1, 0.15, 0.17, shade, lx, 0.96, lz, 24, k.group, true);
  const L = new THREE.PointLight(LAMPS.colour, 0, LAMPS.nurse.reach, 2);
  L.position.set(lx, 0.93, lz);
  addLamp(k, L, LAMPS.nurse.power * LAMPS.fill, shade, 1);
  shadowSpot(k, [lx, 0.92, lz], [-0.4, 1.0, z0 - RD], LAMPS.nurse.power * LAMPS.spot, 1.3);
  // the chair and the nurse: scrubs, a lanyard, hair up; shoes kicked off on the floor
  const chairW = M('#4A3220', { rough: 0.5 });
  const cz = tz - 0.62;
  box(k, 0.42, 0.04, 0.42, chairW, 0.08, 0.45, cz, 0.01);
  box(k, 0.42, 0.5, 0.04, chairW, 0.08, 0.72, cz - 0.2, 0.01);
  for (const [cx, cc] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) cyl(k, 0.015, 0.015, 0.45, chairW, 0.08 + cx, 0.225, cz + cc, 6);
  contact(k, 0.08, cz, 0.35, 0.35, 0.45);
  const n = new Folk({ kind: 'adult', height: 1.68, skin: '#9C6A4C', hair: '#20160F', hairStyle: 'bun', top: '#3E9C93', sleeves: 'short', bottom: '#3E9C93', shoes: '#E8E6E0', vneck: true, lanyard: '#2A3E6A' }, M);
  n.group.position.set(0.08, 0, cz + 0.05);
  k.group.add(n.group);
  // her shoes, off, by the chair (white clogs)
  for (const [sx, ry] of [[0.42, 0.4], [0.55, -0.3]]) {
    const s = box(k, 0.1, 0.07, 0.26, M('#E6E4DE', { rough: 0.4 }), sx, 0.035, cz + 0.25, 0.035);
    s.rotation.y = ry;
  }
  // a coat on a hook on the back wall
  const coat = new THREE.Mesh(lathe([[0.0, -0.95], [0.26, -0.95], [0.22, -0.4], [0.19, 0.0], [0.08, 0.12], [0.0, 0.14]]), M('#2E3A4E', { rough: 0.9 }));
  coat.scale.z = 0.35;
  coat.position.set(0.9, 1.75, z0 - RD + 0.12);
  k.group.add(coat);
  picture(k, 0.4, 0.3, -0.6, 1.6, z0 - RD + 0.02, 2);
  // a kitchen counter along the left wall
  box(k, 0.6, 0.88, 1.8, M('#C8BFAA', { rough: 0.5 }), -RW / 2 + 0.3, 0.44, z0 - RD + 1.2, 0.01);
  curtain(k, '#9A7A5A', -HERO.winW / 2 - 0.12, 0.42, 2.25, HERO.sill + 0.95);
  curtain(k, '#9A7A5A', HERO.winW / 2 + 0.12, 0.42, 2.25, HERO.sill + 0.95);
  sheer(k, HERO.winW * 0.28, HERO.winW * 0.46, HERO.winH * 0.92, HERO.sill + HERO.winH / 2);
  k.anchor.set(k.group.position.x - 0.0, k.group.position.y + 1.0, tz - 0.3);
  k.tick = (t) => {
    // a slow breath; now and then she lifts her head a little and lets it sink again
    const br = Math.sin(t * 1.2) * 0.02;
    const lift = Math.max(0, Math.sin(t * 0.33 - 1)) * 0.12;
    n.pose({
      sit: 0.46, bend: 0.38 + br, side: 0.06, twist: -0.1, nod: 0.25 - lift, tilt: 0.42, turn: -0.15,
      armL: [0.95, 0.42, 0.2], elbowL: 2.3, wristL: -0.3, // the elbow on the table, the hand under her cheek
      armR: [0.85, 0.2, 0.0], elbowR: 0.7, // the hand round the mug
      legL: [1.5, 0.12], legR: [1.42, -0.06], kneeL: 1.3, kneeR: 1.55,
    });
  };
  return k;
}

function supper(M: Mats, glass: THREE.Material): RoomKit {
  const k = shell('supper', M, wallpaper('damask', '#6A2A24', '#3E1612'), boards('#4A3020'), '#C9BCA4');
  windowOf(k, glass);
  const z0 = -WALL;
  const tz = z0 - 1.85;
  // the table under a low pendant; a white cloth
  const cloth = M('#E9E3D4', { rough: 0.9 });
  box(k, 1.7, 0.05, 0.9, cloth, 0, 0.75, tz, 0.01);
  box(k, 1.72, 0.22, 0.02, cloth, 0, 0.64, tz + 0.45, 0.005);
  for (const [dx, dz] of [[-0.75, -0.38], [0.75, -0.38], [-0.75, 0.38], [0.75, 0.38]]) cyl(k, 0.025, 0.025, 0.73, M('#4A2E1A', { rough: 0.5 }), dx, 0.365, tz + dz, 8);
  contact(k, 0, tz, 1.1, 0.7, 0.55);
  // the pot, plates, glasses, bread
  const pot = cyl(k, 0.13, 0.11, 0.14, M('#8A3A24', { rough: 0.3 }), 0.05, 0.85, tz);
  void pot;
  const plateM = M('#F2EDE2', { rough: 0.25 });
  const places: [number, number][] = [[-0.45, -0.25], [0.45, -0.25], [-0.68, 0.05], [0.68, 0.05]];
  for (const [px, pz] of places) {
    cyl(k, 0.12, 0.1, 0.02, plateM, px, 0.785, tz + pz, 24);
    cyl(k, 0.03, 0.025, 0.1, M('#C9D2D0', { rough: 0.1 }), px + 0.15, 0.825, tz + pz - 0.1, 12);
  }
  box(k, 0.25, 0.08, 0.12, M('#B88A50', { rough: 0.8 }), -0.2, 0.81, tz + 0.15, 0.04);
  // the pendant: a cream fabric drum low over the table
  cyl(k, 0.004, 0.004, 0.95, M('#222'), 0, RH - 0.47, tz, 4);
  const shade = shadeMat('#E8D6B0');
  cyl(k, 0.24, 0.3, 0.22, shade, 0, RH - 1.05, tz, 32, k.group, true);
  const L = new THREE.PointLight(LAMPS.colour, 0, LAMPS.supper.reach, 2);
  L.position.set(0, RH - 1.1, tz);
  addLamp(k, L, LAMPS.supper.power * LAMPS.fill, shade, 1.3);
  shadowSpot(k, [0, RH - 1.12, tz], [0, 0, tz + 0.05], LAMPS.supper.power * LAMPS.spot, 1.3);
  // a dresser with plates on the back wall
  const dw = M('#4A2E1A', { rough: 0.5 });
  box(k, 1.4, 0.85, 0.45, dw, 0.6, 0.425, z0 - RD + 0.24, 0.01);
  box(k, 1.4, 0.9, 0.22, dw, 0.6, 1.4, z0 - RD + 0.12, 0.01);
  for (let i = 0; i < 5; i++) {
    const p = cyl(k, 0.11, 0.11, 0.015, M(['#E8E2D0', '#C9D6E0'][i % 2], { rough: 0.3 }), 0.12 + i * 0.24, 1.35, z0 - RD + 0.2, 20);
    p.rotation.x = Math.PI / 2 - 0.2;
  }
  // chairs and the family: two parents, two children
  const chairW = M('#3E2616', { rough: 0.5 });
  const chairAt = (x: number, z: number, ry: number) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = ry;
    k.group.add(g);
    box(k, 0.42, 0.04, 0.42, chairW, 0, 0.45, 0, 0.01, g);
    box(k, 0.42, 0.55, 0.04, chairW, 0, 0.74, -0.2, 0.01, g);
    for (const [cx, cz] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) cyl(k, 0.015, 0.015, 0.45, chairW, cx, 0.225, cz, 6, g);
    return g;
  };
  const dad = new Folk({ kind: 'adult', height: 1.8, build: 1.1, skin: '#C49272', hair: '#3A2A1E', hairStyle: 'short', top: '#3E4A5E', sleeves: 'rolled', bottom: '#2A2A30', shoes: '#1E1A18' }, M);
  const mum = new Folk({ kind: 'adult', height: 1.65, skin: '#C49272', hair: '#5A3420', hairStyle: 'pony', top: '#4E6688', sleeves: 'long', bottom: '#5A4A3A', shoes: '#2A1E1A', apron: '#E6DCC8' }, M);
  const kid1 = new Folk({ kind: 'child', height: 1.25, skin: '#C49272', hair: '#5A3420', hairStyle: 'long', top: '#6A8A5A', sleeves: 'long', bottom: '#3A3A4A', shoes: '#B8B0A0' }, M);
  const kid2 = new Folk({ kind: 'teen', height: 1.52, skin: '#C49272', hair: '#2A1A12', hairStyle: 'short', top: '#A83A2A', sleeves: 'short', bottom: '#2E3440', shoes: '#E0DCD0' }, M);
  const seats: [Folk, number, number, number][] = [
    [dad, -0.45, tz - 0.62, 0],
    [kid2, 0.45, tz - 0.62, 0],
    [kid1, -1.08, tz + 0.05, Math.PI / 2],
    [mum, 1.08, tz + 0.05, -Math.PI / 2],
  ];
  for (const [f, x, z, ry] of seats) {
    chairAt(x, z, ry);
    f.group.position.set(x, 0, z);
    f.group.rotation.y = ry;
    k.group.add(f.group);
    contact(k, x, z, 0.3, 0.3, 0.4);
  }
  // the ladle in mum's hand
  const ladle = cyl(k, 0.008, 0.008, 0.3, M('#B8B4AA', { rough: 0.2 }), 0, 0, 0, 6);
  curtain(k, '#C9A86A', -HERO.winW / 2 - 0.12, 0.42, 2.25, HERO.sill + 0.95);
  curtain(k, '#C9A86A', HERO.winW / 2 + 0.12, 0.42, 2.25, HERO.sill + 0.95);
  sheer(k, 0, HERO.winW - 0.06, HERO.winH * 0.4, HERO.sill + HERO.winH * 0.2 + 0.02, SHEERS.glow * 1.1, SHEERS.opacity * 1.25);
  k.anchor.set(k.group.position.x, k.group.position.y + 1.0, tz);
  const hp = new THREE.Vector3();
  k.tick = (t) => {
    // mum ladles from the pot to the child's plate, over and over; dad passes the bread; the kids eat
    const lad = 0.5 + 0.5 * Math.sin(t * 1.4);
    mum.pose({ sit: 0.46, bend: 0.25 + lad * 0.1, nod: 0.3, turn: -0.2, armR: [1.0 + lad * 0.3, 0.1 + lad * 0.4, 0.2], elbowR: 0.6, armL: [0.7, 0.15, 0], elbowL: 1.4 });
    dad.pose({ sit: 0.46, bend: 0.22, nod: 0.25, turn: 0.35 + 0.1 * Math.sin(t * 0.5), armL: [0.9, 0.3, 0.2], elbowL: 1.2 + 0.2 * Math.sin(t * 0.9), armR: [0.8, 0.1, 0], elbowR: 1.4 });
    const bite = Math.max(0, Math.sin(t * 2.1));
    kid1.pose({ sit: 0.5, bend: 0.2, nod: 0.25 - bite * 0.15, armR: [0.9 + bite * 0.5, 0.1, 0], elbowR: 1.0 + bite * 1.0, armL: [0.7, 0.2, 0], elbowL: 1.5 });
    kid2.pose({ sit: 0.48, bend: 0.3, nod: 0.35, turn: -0.4 + 0.1 * Math.sin(t * 0.4), tilt: -0.1, armR: [0.85, 0.15, 0], elbowR: 1.35 + 0.3 * Math.max(0, Math.sin(t * 1.7 + 2)), armL: [0.75, 0.3, 0], elbowL: 1.5 });
    mum.group.updateMatrixWorld(true);
    mum.anchor('handR', hp);
    k.group.worldToLocal(hp);
    ladle.position.copy(hp).add(new THREE.Vector3(-0.05, -0.08, 0));
    ladle.rotation.set(0, 0, -0.5);
  };
  return k;
}

// ---------------------------------------------------------------- all six
const FALL_V = new THREE.Vector3();
export class HeroRooms {
  readonly group = new THREE.Group();
  readonly rooms: RoomKit[];
  readonly cells = Object.values(ROOM_CELLS);
  private glasses: THREE.ShaderMaterial[] = [];

  constructor(envMap: THREE.Texture | null) {
    const M = folkMats(envMap);
    const g = (s: number) => {
      const m = glassMat(s);
      this.glasses.push(m);
      return m;
    };
    this.rooms = [oldman(M, g(1.3)), baby(M, g(2.1)), dance(M, g(3.7)), homework(M, g(4.4)), nurse(M, g(5.9)), supper(M, g(6.2))];
    for (const r of this.rooms) {
      shadowsOn(r);
      this.group.add(r.group);
    }
    // WINDOW_LOOK: where each room's lamp stands on its pane (metres from the pane's lower left corner)
    this.rooms.forEach((r, i) => {
      const u = this.glasses[i].uniforms.uPool;
      const L = r.lamps[0]?.light;
      if (!u || !L) return;
      r.group.updateMatrixWorld(true);
      const q = r.group.worldToLocal(L.getWorldPosition(new THREE.Vector3()));
      u.value.set(Math.max(0, Math.min(HERO.winW, q.x + HERO.winW / 2)), Math.max(0, Math.min(HERO.winH, q.y - HERO.sill)));
    });
  }

  room(id: RoomId) {
    return this.rooms.find((r) => r.id === id)!;
  }

  /** t: song time; lamp: 0..1 every lamp (they never go out in the coda; 0 for a blackout) */
  update(t: number, o: { lamp?: number } = {}) {
    const lv = o.lamp ?? 1;
    for (const r of this.rooms) {
      for (const L of r.lamps) {
        L.light.intensity = L.power * lv;
        if (L.shade) L.shade.emissiveIntensity = (L.shadeK ?? 1) * lv;
      }
      const main = r.lamps[0];
      r.bounce.intensity = (main ? main.power : 0) * LAMPS.bounce * lv;
      if (r.fall && main) {
        main.light.getWorldPosition(r.fall.lamp.value);
        const fy = r.group.getWorldPosition(FALL_V).y;
        r.fall.y.value.set(fy + RH * ROOM_FALL.topFrom, fy + RH);
        r.fall.sill.value = ROOM_FALL.sill * lv;
      }
      for (const m of r.sheers) m.opacity = SHEERS.opacity * (0.4 + 0.6 * lv);
      r.tick(t);
    }
    for (const m of this.glasses) {
      m.uniforms.uTime.value = t;
      m.uniforms.uLamp.value = lv;
    }
  }
}

