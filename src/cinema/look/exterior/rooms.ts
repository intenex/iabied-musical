import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { WINDOW } from '../toy/set-layout.ts';
import { exMat } from './shade.ts';
import { COLS, FLOOR_H, ROOMS, type RoomName } from './world.ts';

/**
 * THE STORY WINDOWS on Felix's building, the ones the overture's camera passes
 * on its way down (and Mr. Okafor's, downstairs, for the curtain call): small
 * real rooms behind real holes, with soft vinyl people in the toy idiom.
 *
 *   programmer  floor 3: a wall of monitors, lit blue, typing on the typewriter clicks
 *   couple      floor 2: asleep on the sofa in front of the television (its flicker)
 *   nurse       floor 1: just home from a long shift, in scrubs, stretching
 *   okafor      floor -1: Mr. Okafor's front room (his figure is look-toy's character; look.ts places it)
 *
 * Each room: build(), then pose(t) per sub-frame. Room light positions are in
 * `lights` (look.ts feeds them to the shader's point lights).
 */

export const ROOM_D = 3.2;
export const ROOM_W = 3.0;
export const ROOM_H = 2.6;

export interface Room {
  name: RoomName;
  group: THREE.Group;
  /** world-space origin: the window's centre at floor level, on the glass plane */
  origin: THREE.Vector3;
  /** the room's lamp(s): world position, linear colour × intensity, radius */
  lights: { p: THREE.Vector3; c: THREE.Color; r: number }[];
  /** cue: a time (s) the room's action keys to (the nurse's stretch) */
  pose(t: number, on: number, cue?: number): void;
}

const rb = (w: number, h: number, d: number, r = 0.05) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export function roomOrigin(name: RoomName) {
  const [f, c] = ROOMS[name];
  return V(COLS[c], f * FLOOR_H, WINDOW.glassZ);
}

function shell(g: THREE.Group, wall: number, floor: number) {
  const box = new THREE.Mesh(new THREE.BoxGeometry(ROOM_W, ROOM_H, ROOM_D), exMat({ color: wall, pattern: 'stucco', rough: 0.8, side: THREE.BackSide, interior: true }));
  box.position.set(0, ROOM_H / 2, ROOM_D / 2 + 0.02);
  g.add(box);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W - 0.02, ROOM_D).rotateX(-Math.PI / 2), exMat({ color: floor, rough: 0.6, interior: true }));
  fl.position.set(0, 0.005, ROOM_D / 2);
  g.add(fl);
}

// ---------------------------------------------------------------- a soft vinyl person (the toy idiom, small parts)
export interface Person {
  root: THREE.Group;
  hips: THREE.Group;
  chest: THREE.Group;
  head: THREE.Group;
  arm: Record<'L' | 'R', { sh: THREE.Group; el: THREE.Group }>;
  leg: Record<'L' | 'R', { hip: THREE.Group; knee: THREE.Group }>;
}

export function person(o: { skin: number; top: number; bottom: number; hair: number; hairStyle?: 'short' | 'bun' | 'cap'; hood?: boolean; scale?: number }): Person {
  const S = o.scale ?? 1;
  const skin = exMat({ color: o.skin, rough: 0.45 });
  const top = exMat({ color: o.top, rough: 0.7 });
  const bot = exMat({ color: o.bottom, rough: 0.7 });
  const hair = exMat({ color: o.hair, rough: 0.55 });
  const dark = exMat({ color: 0x15161a, rough: 0.3 });
  const root = new THREE.Group();
  const hips = new THREE.Group();
  hips.position.y = 0.9 * S;
  root.add(hips);
  hips.add(new THREE.Mesh(rb(0.36 * S, 0.2 * S, 0.24 * S, 0.09 * S), bot));
  const chest = new THREE.Group();
  chest.position.y = 0.08 * S;
  hips.add(chest);
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.17 * S, 0.3 * S, 6, 16), top);
  torso.position.y = 0.26 * S;
  torso.scale.set(1.08, 1, 0.78);
  chest.add(torso);
  const head = new THREE.Group();
  head.position.y = 0.6 * S;
  head.scale.setScalar(1.32);
  chest.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.19 * S, 24, 18), skin);
  skull.position.y = 0.17 * S;
  skull.scale.set(1, 1.05, 0.95);
  head.add(skull);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06 * S, 0.07 * S, 0.12 * S, 10), skin);
  neck.position.y = -0.0 * S;
  head.add(neck);
  // hair: a soft cap (and a bun), or a hood
  if (o.hood) {
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.215 * S, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.62), top);
    hood.position.set(0, 0.19 * S, 0.02 * S);
    hood.rotation.x = 0.35;
    head.add(hood);
  } else {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.2 * S, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.5), hair);
    cap.position.set(0, 0.2 * S, 0.015 * S);
    cap.rotation.x = 0.28;
    head.add(cap);
    if (o.hairStyle === 'bun') {
      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.08 * S, 14, 10), hair);
      bun.position.set(0, 0.36 * S, 0.12 * S);
      head.add(bun);
    }
    if (o.hairStyle === 'cap') {
      const sc = new THREE.Mesh(new THREE.SphereGeometry(0.205 * S, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.42), exMat({ color: o.top, rough: 0.7 }));
      sc.position.set(0, 0.21 * S, 0);
      head.add(sc);
    }
  }
  // eyes: two dark beads, toy style (they face -z: forward)
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.022 * S, 10, 8), dark);
    e.position.set(0.07 * s * S, 0.17 * S, -0.175 * S);
    head.add(e);
  }
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.03 * S, 10, 8), skin);
  nose.position.set(0, 0.13 * S, -0.19 * S);
  head.add(nose);
  const arm = {} as Person['arm'];
  for (const [side, s] of [['L', -1], ['R', 1]] as const) {
    const sh = new THREE.Group();
    sh.position.set(0.22 * s * S, 0.46 * S, 0);
    chest.add(sh);
    const up = new THREE.Mesh(new THREE.CapsuleGeometry(0.06 * S, 0.22 * S, 4, 10), top);
    up.position.y = -0.14 * S;
    sh.add(up);
    const el = new THREE.Group();
    el.position.y = -0.3 * S;
    sh.add(el);
    const fo = new THREE.Mesh(new THREE.CapsuleGeometry(0.052 * S, 0.2 * S, 4, 10), top);
    fo.position.y = -0.12 * S;
    el.add(fo);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.06 * S, 12, 10), skin);
    hand.position.y = -0.3 * S;
    hand.scale.set(0.9, 1.1, 0.8);
    el.add(hand);
    arm[side] = { sh, el };
  }
  const leg = {} as Person['leg'];
  for (const [side, s] of [['L', -1], ['R', 1]] as const) {
    const hip = new THREE.Group();
    hip.position.set(0.1 * s * S, -0.05 * S, 0);
    hips.add(hip);
    const th = new THREE.Mesh(new THREE.CapsuleGeometry(0.08 * S, 0.3 * S, 4, 10), bot);
    th.position.y = -0.2 * S;
    hip.add(th);
    const knee = new THREE.Group();
    knee.position.y = -0.42 * S;
    hip.add(knee);
    const sh = new THREE.Mesh(new THREE.CapsuleGeometry(0.068 * S, 0.3 * S, 4, 10), bot);
    sh.position.y = -0.2 * S;
    knee.add(sh);
    const foot = new THREE.Mesh(rb(0.12 * S, 0.08 * S, 0.24 * S, 0.04 * S), dark);
    foot.position.set(0, -0.42 * S, -0.05 * S);
    knee.add(foot);
    leg[side] = { hip, knee };
  }
  return { root, hips, chest, head, arm, leg };
}

/** seat a person: thighs forward (-z of the person), shins down */
function sit(p: Person, seatH: number) {
  p.hips.position.y = seatH + 0.08;
  for (const s of ['L', 'R'] as const) {
    p.leg[s].hip.rotation.x = Math.PI / 2;
    p.leg[s].knee.rotation.x = -Math.PI / 2;
  }
}

// ---------------------------------------------------------------- the rooms
function screenTex(seed: number) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 160;
  const g = c.getContext('2d')!;
  g.fillStyle = '#0d1a2e';
  g.fillRect(0, 0, 256, 160);
  let s = seed * 9301 + 49297;
  const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  for (let y = 10; y < 150; y += 9) {
    let x = 10 + Math.floor(r() * 3) * 14;
    while (x < 240 && r() > 0.12) {
      const w = 8 + r() * 34;
      g.fillStyle = ['#7fd4ff', '#c7a6ff', '#9dffb8', '#ffd38a', '#e8f2ff'][Math.floor(r() * 5)];
      g.fillRect(x, y, w, 4);
      x += w + 6;
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildRooms(): Record<RoomName, Room | undefined> {
  const out = {} as Record<RoomName, Room | undefined>;

  // the programmer: his back to the street, facing a wall of six monitors on the back wall, lit blue by them
  {
    const g = new THREE.Group();
    const origin = roomOrigin('programmer');
    g.position.copy(origin);
    shell(g, 0x232a40, 0x2e2b33);
    const desk = exMat({ color: 0x24262c, rough: 0.5 });
    g.add(new THREE.Mesh(rb(2.3, 0.05, 0.7), desk).translateY(0.74).translateZ(ROOM_D - 0.45));
    for (const x of [-1.05, 1.05]) g.add(new THREE.Mesh(rb(0.06, 0.72, 0.6), desk).translateX(x).translateY(0.37).translateZ(ROOM_D - 0.45));
    const bezel = exMat({ color: 0x0e0f13, rough: 0.3 });
    for (let i = 0; i < 6; i++) {
      const row = Math.floor(i / 3), col = i % 3;
      const x = (col - 1) * 0.74, y = 1.16 + row * 0.47;
      const tilt = (col - 1) * -0.28;
      const m = new THREE.Group();
      m.position.set(x, y, ROOM_D - 0.32 - Math.abs(col - 1) * 0.12);
      m.rotation.y = tilt;
      m.add(new THREE.Mesh(rb(0.72, 0.45, 0.04, 0.015), bezel));
      const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.67, 0.4).rotateY(Math.PI), new THREE.MeshBasicMaterial({ map: screenTex(i + 3), color: new THREE.Color(2.6, 2.8, 3.2) }));
      sc.position.z = -0.025;
      m.add(sc);
      g.add(m);
    }
    const chair = exMat({ color: 0x3b3f4a, rough: 0.6 });
    g.add(new THREE.Mesh(rb(0.5, 0.08, 0.5), chair).translateY(0.5).translateZ(ROOM_D - 1.2));
    g.add(new THREE.Mesh(rb(0.5, 0.62, 0.08), chair).translateY(0.88).translateZ(ROOM_D - 0.92));
    const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.045, 0.1, 14), exMat({ color: 0xe8d7b0, rough: 0.4 }));
    mug.position.set(0.85, 0.82, ROOM_D - 0.6);
    g.add(mug);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.5, 1.6, 0.8) }));
    lamp.position.set(-1.05, 0.95, ROOM_D - 0.55);
    g.add(lamp);
    const p = person({ skin: 0xd9a77e, top: 0x3e4a5c, bottom: 0x2b2f38, hair: 0x2a1d16, hood: true });
    sit(p, 0.5);
    p.root.position.set(0.05, 0, ROOM_D - 1.2);
    p.root.rotation.y = Math.PI; // facing +z: the monitors
    g.add(p.root);
    const lights = [
      { p: V(0, 1.35, ROOM_D - 0.8).add(origin), c: new THREE.Color(0.35, 0.6, 1.2).multiplyScalar(2.6), r: 3.6 },
      { p: V(-1.0, 1.0, ROOM_D - 0.7).add(origin), c: new THREE.Color(1.0, 0.65, 0.35).multiplyScalar(0.6), r: 1.6 },
    ];
    out.programmer = {
      name: 'programmer',
      group: g,
      origin,
      lights,
      pose(t) {
        // typing on the typewriter clicks (eighths at 128 BPM), leaning in
        const tap = (k: number) => Math.max(0, Math.sin(t * 26.8 + k * 1.9)) * 0.07;
        for (const [s, k] of [['L', 0], ['R', 1]] as const) {
          p.arm[s].sh.rotation.set(1.05 - tap(k), 0, s === 'L' ? -0.2 : 0.2);
          p.arm[s].el.rotation.set(0.75 + tap(k + 2) * 1.5, 0, 0);
        }
        p.chest.rotation.x = -0.2;
        p.head.rotation.set(-0.05 + 0.03 * Math.sin(t * 0.7), 0.12 * Math.sin(t * 0.37), 0);
      },
    };
  }

  // the couple: asleep on the sofa against the back wall, the television in front of them (its back to the street)
  {
    const g = new THREE.Group();
    const origin = roomOrigin('couple');
    g.position.copy(origin);
    shell(g, 0x5e4450, 0x4a3628);
    const sofa = exMat({ color: 0x8a6a3c, rough: 0.8 });
    const zs = ROOM_D - 0.6;
    g.add(new THREE.Mesh(rb(2.1, 0.42, 0.9, 0.14), sofa).translateY(0.24).translateZ(zs));
    g.add(new THREE.Mesh(rb(2.1, 0.8, 0.26, 0.12), sofa).translateY(0.52).translateZ(zs + 0.38));
    for (const x of [-1.08, 1.08]) g.add(new THREE.Mesh(rb(0.22, 0.6, 0.9, 0.1), sofa).translateX(x).translateY(0.34).translateZ(zs));
    // the television on a low stand by the window, facing the sofa
    const tv = exMat({ color: 0x121317, rough: 0.3 });
    g.add(new THREE.Mesh(rb(1.3, 0.42, 0.42, 0.06), exMat({ color: 0x5a4030, rough: 0.6 })).translateX(0.35).translateY(0.21).translateZ(0.62));
    g.add(new THREE.Mesh(rb(1.0, 0.6, 0.07, 0.03), tv).translateX(0.35).translateY(0.75).translateZ(0.66));
    const scr = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 0.8, 1.4) });
    const scrM = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.52), scr);
    scrM.position.set(0.35, 0.75, 0.70);
    g.add(scrM);
    // a lamp, off, and a bowl of popcorn
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.1, 0.08, 16), exMat({ color: 0xd8c9a0, rough: 0.6 })).translateX(-0.2).translateY(0.5).translateZ(zs - 0.2));
    const blanket = exMat({ color: 0xc9b07a, pattern: 'stucco', rough: 0.9 });
    const a = person({ skin: 0x8d5a3b, top: 0x6a7f5a, bottom: 0x3a3f4f, hair: 0x1a1210, hairStyle: 'bun' });
    const b = person({ skin: 0xe2b48f, top: 0x9c4a3c, bottom: 0x2c3242, hair: 0x6b4a2a });
    for (const [p, x] of [[a, -0.42], [b, 0.42]] as const) {
      sit(p, 0.45);
      p.root.position.set(x, 0, zs + 0.05);
      g.add(p.root);
    }
    const bl = new THREE.Mesh(rb(1.5, 0.16, 0.62, 0.08), blanket);
    bl.position.set(0, 0.62, zs - 0.28);
    bl.rotation.x = 0.25;
    g.add(bl);
    const lights = [{ p: V(0.35, 0.85, 0.9).add(origin), c: new THREE.Color(0.4, 0.55, 1.0), r: 3.6 }];
    out.couple = {
      name: 'couple',
      group: g,
      origin,
      lights,
      pose(t, on) {
        const fl = 0.7 + 0.3 * Math.sin(t * 7.0) * Math.sin(t * 3.1 + 1);
        lights[0].c.setRGB(0.4, 0.55, 1.0).multiplyScalar(3.2 * fl * on);
        scr.color.setRGB(0.6, 0.8, 1.4).multiplyScalar(0.6 + 0.6 * fl);
        // asleep: leaning back, heads tipped together, breathing
        a.chest.rotation.set(0.32 + 0.02 * Math.sin(t * 1.3), 0, -0.22);
        b.chest.rotation.set(0.3 + 0.02 * Math.sin(t * 1.1 + 2), 0, 0.26);
        a.head.rotation.set(0.25, 0, -0.42);
        b.head.rotation.set(0.15 + 0.06 * Math.max(0, Math.sin(t * 0.5)), 0, 0.5);
        for (const p of [a, b])
          for (const s of ['L', 'R'] as const) {
            p.arm[s].sh.rotation.set(0.45, 0, s === 'L' ? -0.12 : 0.12);
            p.arm[s].el.rotation.set(0.6, 0, 0);
          }
      },
    };
  }

  // the nurse: home from a long shift, scrubs, stretching by the door
  {
    const g = new THREE.Group();
    const origin = roomOrigin('nurse');
    g.position.copy(origin);
    shell(g, 0xd8c7a6, 0x6e5a48);
    const door = exMat({ color: 0xf0e8da, rough: 0.5 });
    g.add(new THREE.Mesh(rb(0.9, 2.05, 0.06, 0.03), door).translateX(0.7).translateY(1.03).translateZ(ROOM_D - 0.02));
    g.add(new THREE.Mesh(rb(0.5, 0.6, 0.18, 0.08), exMat({ color: 0x3d5a80, rough: 0.6 })).translateX(-0.55).translateY(1.1).translateZ(ROOM_D - 0.12));
    g.add(new THREE.Mesh(rb(1.6, 0.45, 0.9, 0.12), exMat({ color: 0xa8b8c8, rough: 0.8 })).translateX(-0.4).translateY(0.23).translateZ(1.0));
    const lampM = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.2, 1.3) });
    g.add(new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 10), lampM).translateX(1.1).translateY(1.25).translateZ(0.9));
    const p = person({ skin: 0xb07a52, top: 0x4fa3a0, bottom: 0x4fa3a0, hair: 0x231710, hairStyle: 'cap' });
    p.root.position.set(0.25, 0, 2.1);
    p.root.rotation.y = 0.35; // facing the window, a little to the side
    g.add(p.root);
    const lights = [{ p: V(1.0, 1.4, 1.1).add(origin), c: new THREE.Color(1.0, 0.7, 0.42).multiplyScalar(2.6), r: 3.6 }];
    out.nurse = {
      name: 'nurse',
      group: g,
      origin,
      lights,
      pose(t, _on, cue = 0) {
        // a long stretch from the cue: arms up, hold, down
        const k = (t - cue) / 3.4;
        const u = k < 0 || k > 1 ? 0 : Math.sin(Math.PI * Math.min(1, k * 1.15)) ** 0.6;
        for (const s of ['L', 'R'] as const) {
          const k = s === 'L' ? 1 : -1;
          p.arm[s].sh.rotation.set(0, 0, k * (-0.12 - u * 2.55));
          p.arm[s].el.rotation.set(0, 0, k * (-u * 0.5));
        }
        p.chest.rotation.x = -0.12 * u;
        p.head.rotation.x = -0.3 * u;
      },
    };
  }

  // Mr. Okafor's front room (his figure comes from look-toy; look.ts places it at OKAFOR_SPOT)
  {
    const g = new THREE.Group();
    const origin = roomOrigin('okafor');
    g.position.copy(origin);
    shell(g, 0xc9d4c0, 0x7a5a3a);
    g.add(new THREE.Mesh(rb(1.3, 1.8, 0.35, 0.08), exMat({ color: 0x6a4a32, rough: 0.6 })).translateX(-0.75).translateY(0.9).translateZ(ROOM_D - 0.2));
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.28, 16), exMat({ color: 0xb4583c, rough: 0.6 }));
    pot.position.set(1.15, 0.14, 0.5);
    g.add(pot);
    const leaf = exMat({ color: 0x3f7a4a, rough: 0.6 });
    for (let i = 0; i < 6; i++) {
      const l = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), leaf);
      l.scale.set(0.6, 1.4, 0.3);
      l.position.set(1.15 + Math.sin(i * 2.1) * 0.12, 0.55 + (i % 3) * 0.12, 0.5 + Math.cos(i * 2.1) * 0.12);
      l.rotation.set(Math.sin(i) * 0.5, i, Math.cos(i) * 0.4);
      g.add(l);
    }
    // the blind: down at night, up in the morning
    const blind = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.36).rotateY(Math.PI), exMat({ color: 0xd9cfb8, pattern: 'stucco', rough: 0.9, side: THREE.DoubleSide }));
    blind.position.set(0, (WINDOW.y0 + WINDOW.y1) / 2, 0.06);
    g.add(blind);
    const lights = [{ p: V(0.6, 2.0, 1.4).add(origin), c: new THREE.Color(1.0, 0.85, 0.65).multiplyScalar(1.8), r: 3.6 }];
    out.okafor = {
      name: 'okafor',
      group: g,
      origin,
      lights,
      pose(_t, on) {
        blind.visible = on < 0.5;
      },
    };
  }

  out.kitchen = undefined;
  return out;
}
