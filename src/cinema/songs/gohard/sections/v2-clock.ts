import * as THREE from 'three';
import { art, cutPath, fitText, setFont, Cut, PBox, PAL, FAM, type RigU } from './v2-paper.ts';
import { V2 } from '../copy.ts';

/**
 * Verse 2 set 3: THIRTEEN HOURS (inside the library, after dark). A big 1960s
 * wall clock over a reading-room desk, venetian-blind light across the
 * wall, server cabinets in the dark at either side. The hands whirl through
 * thirteen hours; a flip counter rolls 00 → 13; a ring of master keys drops
 * onto the desk; HIJACKED slams across in red and the cabinets turn red.
 *
 * Local space: the wall at z = -1, the clock centred at CLK.centre, the
 * desk top at y = CLK.deskY, the camera looks down -z.
 */

const rnd = (s: number) => {
  const x = Math.sin(s * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

export const CLK = {
  centre: new THREE.Vector3(0, 4.7, -0.85),
  r: 1.9,
  deskY: 1.05,
  deskZ: 2.6,
  /** where the keys come to rest on the desk */
  keysRest: new THREE.Vector3(1.55, 1.05, 2.75),
  counter: new THREE.Vector3(0, 2.15, -0.8),
};

export interface ClockSet {
  group: THREE.Group;
  hour: THREE.Group;
  minute: THREE.Group;
  second: THREE.Group;
  keys: THREE.Group;
  tag: Cut;
  stamp: Cut;
  racks: PBox[];
  digits: Cut[];
  digitTex: THREE.Texture[];
}

function wallArt() {
  return art(2048, 1152, (c, w, h) => {
    c.fillStyle = '#123433';
    c.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 40) {
      c.fillStyle = 'rgba(0,0,0,0.18)';
      c.fillRect(x, 0, 6, h);
    }
    // wainscot
    c.fillStyle = '#0b1f1f';
    c.fillRect(0, h * 0.78, w, h * 0.22);
    c.fillStyle = 'rgba(237,226,198,0.25)';
    c.fillRect(0, h * 0.78, w, 6);
  });
}

function faceArt() {
  return art(1024, 1024, (c, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const R = w / 2 - 4;
    c.fillStyle = PAL.cream;
    c.beginPath();
    c.arc(cx, cy, R, 0, Math.PI * 2);
    c.fill();
    // minute ticks
    c.fillStyle = PAL.ink;
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2;
      const big = i % 5 === 0;
      c.save();
      c.translate(cx, cy);
      c.rotate(a);
      c.fillRect(-(big ? 7 : 3), -R + 22, big ? 14 : 6, big ? 48 : 22);
      c.restore();
    }
    setFont(c, FAM.display, 900, 120, 0);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    for (let i = 1; i <= 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      c.fillText(String(i), cx + Math.sin(a) * R * 0.72, cy - Math.cos(a) * R * 0.72 + 6);
    }
    // a red maker's band
    c.fillStyle = PAL.red;
    setFont(c, FAM.mono, 500, 26, 0.2);
    c.fillText(V2.clock.face, cx, cy + R * 0.36);
  });
}

function ringArt() {
  return art(512, 512, (c, w, h) => {
    c.fillStyle = PAL.ink;
    c.beginPath();
    c.arc(w / 2, h / 2, w / 2 - 2, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = 'rgba(237,226,198,0.25)';
    c.lineWidth = 3;
    c.beginPath();
    c.arc(w / 2, h / 2, w / 2 - 14, 0, Math.PI * 2);
    c.stroke();
  });
}

function handArt(wpx: number, hpx: number, col: string, tail: number) {
  return art(wpx, hpx, (c, w, h) => {
    c.fillStyle = col;
    // pivot at (w/2, h - tail*h)
    const py = h * (1 - tail);
    cutPath(c, [[w / 2, 0], [w * 0.9, h * 0.18], [w * 0.62, py], [w * 0.7, h], [w * 0.3, h], [w * 0.38, py], [w * 0.1, h * 0.18]], 0.8, wpx + hpx);
    c.fill();
  });
}

function rackArt(front: boolean) {
  return art(256, 640, (c, w, h) => {
    c.fillStyle = '#0d0f10';
    c.fillRect(0, 0, w, h);
    if (!front) return;
    c.fillStyle = '#1a1e20';
    for (let y = 30; y < h - 30; y += 46) c.fillRect(18, y, w - 36, 36);
  });
}
function rackEmit() {
  return art(256, 640, (c, w, h) => {
    c.fillStyle = '#000';
    c.fillRect(0, 0, w, h);
    for (let y = 30; y < h - 30; y += 46)
      for (let x = 30; x < w - 40; x += 22) {
        if (rnd(x * 0.31 + y * 1.7) > 0.55) continue;
        c.fillStyle = '#ffffff';
        c.fillRect(x, y + 14, 8, 8);
      }
  });
}

function keyArt(seed: number) {
  // a skeleton key, bow at the top, bit at the bottom (brass card)
  return art(160, 512, (c, w, h) => {
    c.fillStyle = PAL.mustard;
    c.beginPath();
    c.arc(w / 2, 52, 44, 0, Math.PI * 2);
    c.fill();
    c.globalCompositeOperation = 'destination-out';
    c.beginPath();
    c.arc(w / 2, 52, 20, 0, Math.PI * 2);
    c.fill();
    c.globalCompositeOperation = 'source-over';
    c.fillRect(w / 2 - 11, 90, 22, h - 150);
    const bits = 2 + Math.floor(rnd(seed) * 3);
    for (let i = 0; i < bits; i++) c.fillRect(w / 2 + 6, h - 70 - i * 26, 34 + rnd(seed + i) * 20, 18);
    c.fillStyle = 'rgba(80,50,5,0.45)';
    c.fillRect(w / 2 - 11, 90, 6, h - 150);
  });
}

function tagArt() {
  return art(420, 260, (c, w, h) => {
    c.fillStyle = PAL.cream;
    cutPath(c, [[40, 0], [w, 0], [w, h], [40, h], [0, h / 2]], 1, 91);
    c.fill();
    c.globalCompositeOperation = 'destination-out';
    c.beginPath();
    c.arc(44, h / 2, 14, 0, Math.PI * 2);
    c.fill();
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = PAL.ink;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const s1 = fitText(c, V2.clock.keys.tag, FAM.display, 900, w * 0.7, 70, 0.08);
    setFont(c, FAM.display, 900, s1, 0.08);
    c.fillText(V2.clock.keys.tag, w * 0.56, h * 0.36);
    c.fillStyle = PAL.red;
    const s2 = fitText(c, V2.clock.keys.sub, FAM.display, 900, w * 0.6, 92, 0.16);
    setFont(c, FAM.display, 900, s2, 0.16);
    c.fillText(V2.clock.keys.sub, w * 0.56, h * 0.7);
  });
}

function stampArt() {
  return art(1600, 360, (c, w, h) => {
    c.fillStyle = PAL.red;
    cutPath(c, [[0, 20], [w - 30, 0], [w, h - 24], [24, h]], 3, 101);
    c.fill();
    c.fillStyle = PAL.cream;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const s = fitText(c, V2.clock.stamp, FAM.display, 900, w * 0.86, 300, 0.1);
    setFont(c, FAM.display, 900, s, 0.1);
    c.fillText(V2.clock.stamp, w / 2, h / 2 + 10);
  });
}

/** split-flap digit cards 0–9 (one texture each) */
function digitArt(d: string) {
  return art(256, 384, (c, w, h) => {
    c.fillStyle = '#141312';
    cutPath(c, [[6, 6], [w - 6, 6], [w - 6, h - 6], [6, h - 6]], 0.6, d.charCodeAt(0));
    c.fill();
    c.fillStyle = PAL.cream;
    setFont(c, FAM.display, 900, 330, 0);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(d, w / 2, h / 2 + 14);
    c.fillStyle = 'rgba(0,0,0,0.7)';
    c.fillRect(0, h / 2 - 3, w, 6);
  });
}

function deskArt() {
  return art(1024, 256, (c, w, h) => {
    c.fillStyle = '#3b2414';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) {
      c.fillStyle = `rgba(20,10,4,${0.15 + 0.2 * rnd(i)})`;
      c.fillRect(0, rnd(i * 2.3) * h, w, 1 + rnd(i) * 3);
    }
    // a green blotter
    c.fillStyle = '#1f4a3a';
    c.fillRect(w * 0.2, h * 0.15, w * 0.6, h * 0.7);
  });
}

/** landscape: the counter stands to the right of the clock; portrait: under it */
export function buildClock(U: RigU, portrait = false): ClockSet {
  if (portrait) {
    CLK.centre.set(0, 4.9, -0.85);
    CLK.counter.set(0, 2.25, -0.8);
    CLK.keysRest.set(-0.3, 1.05, 2.75);
  } else {
    CLK.keysRest.set(1.55, 1.05, 2.75);
    CLK.centre.set(-1.55, 4.75, -0.85);
    CLK.counter.set(2.75, 4.35, -0.8);
  }
  const group = new THREE.Group();
  const add = <T extends { mesh: THREE.Object3D }>(o: T, parent: THREE.Object3D = group) => {
    parent.add(o.mesh);
    return o;
  };
  add(new Cut(U, { w: 22, h: 12.4, map: wallArt(), anchor: 'bottom' })).at(0, 0, -1.05);
  add(new Cut(U, { w: 22, h: 14, map: art(64, 64, (c) => ((c.fillStyle = '#0c1515'), c.fillRect(0, 0, 64, 64))), cast: false })).at(0, 0, 4, 0, -Math.PI / 2);
  // the clock: rim, face, hands
  const C = CLK.centre;
  add(new Cut(U, { w: CLK.r * 2.24, h: CLK.r * 2.24, map: ringArt() })).at(C.x, C.y, C.z - 0.06);
  add(new Cut(U, { w: CLK.r * 2, h: CLK.r * 2, map: faceArt() })).at(C.x, C.y, C.z);
  const mk = (w: number, h: number, col: string, tail: number, z: number) => {
    const g = new THREE.Group();
    g.position.set(C.x, C.y, C.z + z);
    const cut = new Cut(U, { w, h, map: handArt(128, 1024, col, tail) });
    cut.mesh.position.y = h * (0.5 - tail);
    g.add(cut.mesh);
    group.add(g);
    return g;
  };
  const hour = mk(0.36, 1.45, PAL.ink, 0.14, 0.06);
  const minute = mk(0.26, 2.05, PAL.ink, 0.12, 0.1);
  const second = mk(0.07, 2.1, PAL.red, 0.2, 0.14);
  add(new Cut(U, { w: 0.26, h: 0.26, map: art(64, 64, (c) => { c.fillStyle = PAL.red; c.beginPath(); c.arc(32, 32, 30, 0, Math.PI * 2); c.fill(); }) })).at(C.x, C.y, C.z + 0.17);
  // the flip counter under the clock: HH:MM in five cards
  const digitTex = '0123456789'.split('').map(digitArt);
  const colon = art(128, 384, (c, w, h) => { c.fillStyle = PAL.cream; c.fillRect(w / 2 - 18, h * 0.32, 36, 36); c.fillRect(w / 2 - 18, h * 0.6, 36, 36); });
  add(new Cut(U, { w: 3.7, h: 1.25, map: art(64, 64, (c) => ((c.fillStyle = '#070707'), c.fillRect(0, 0, 64, 64))) })).at(CLK.counter.x, CLK.counter.y, CLK.counter.z - 0.03);
  const digits: Cut[] = [];
  const xs = [-1.38, -0.72, 0, 0.72, 1.38];
  xs.forEach((x, i) => {
    if (i === 2) {
      add(new Cut(U, { w: 0.3, h: 1.0, map: colon })).at(CLK.counter.x + x, CLK.counter.y, CLK.counter.z);
      return;
    }
    const d = add(new Cut(U, { w: 0.6, h: 0.98, map: digitTex[0] }));
    d.at(CLK.counter.x + x, CLK.counter.y, CLK.counter.z);
    digits.push(d);
  });
  // server cabinets at either side, in the dark
  const racks: PBox[] = [];
  const front = rackArt(true);
  const sideM = rackArt(false);
  const em = rackEmit();
  for (const [x, z] of [
    [-6.4, 0.2],
    [-5.3, 0.6],
    [5.3, 0.6],
    [6.4, 0.2],
  ]) {
    const r = add(new PBox(U, { w: 1.0, h: 2.9, d: 1.0, maps: [sideM, sideM, sideM, sideM, front, sideM], emits: [null, null, null, null, em, null] }));
    r.at(x, 0, z);
    r.emitCol.value.setRGB(0.25, 0.5, 1.0);
    r.emitGain.value = 1.4;
    racks.push(r);
  }
  // the desk in the foreground
  add(new PBox(U, { w: 7.5, h: 0.12, d: 1.9, maps: deskArt() })).at(0, CLK.deskY - 0.12, CLK.deskZ);
  add(new Cut(U, { w: 7.5, h: CLK.deskY - 0.12, map: art(64, 64, (c) => ((c.fillStyle = '#24160c'), c.fillRect(0, 0, 64, 64))), anchor: 'bottom' })).at(0, 0, CLK.deskZ + 0.9);
  // the keys: a black ring, five brass keys, a paper tag (pivot at the ring's top)
  const keys = new THREE.Group();
  group.add(keys);
  add(new Cut(U, { w: 0.62, h: 0.62, map: art(256, 256, (c, w) => { c.strokeStyle = PAL.ink; c.lineWidth = 34; c.beginPath(); c.arc(w / 2, w / 2, w / 2 - 22, 0, Math.PI * 2); c.stroke(); c.strokeStyle = PAL.mustard; c.lineWidth = 20; c.stroke(); c.strokeStyle = 'rgba(255,240,200,0.7)'; c.lineWidth = 4; c.beginPath(); c.arc(w / 2, w / 2, w / 2 - 26, 3.6, 5.2); c.stroke(); }) }), keys).at(0, -0.31, 0);
  for (let i = 0; i < 5; i++) {
    const k = add(new Cut(U, { w: 0.22, h: 0.7, map: keyArt(i + 1), anchor: 'top' }), keys);
    const a = (i - 2) * 0.32;
    k.at(Math.sin(a) * 0.22, -0.55 - Math.cos(a) * 0.08, 0.01 + i * 0.004, 0, 0, a * 0.8);
  }
  const tag = add(new Cut(U, { w: 0.78, h: 0.48, map: tagArt(), anchor: 'left' }), keys);
  tag.at(0.24, -0.62, 0.03, 0, 0, -0.35);
  // a giant ring of keys (Saul Bass scale)
  keys.scale.setScalar(1.45);
  // the stamp
  // the stamp is a title card: self-lit (its own art as emission), barely touched by the room's light
  const sa = stampArt();
  const stamp = add(new Cut(U, { w: 6.4, h: 1.44, map: sa, emit: sa, cast: false }));
  stamp.u.uTint.value.setScalar(0.12);
  stamp.u.uEmitGain.value = 0.85;
  stamp.mesh.visible = false;
  return { group, hour, minute, second, keys, tag, stamp, racks, digits, digitTex };
}
