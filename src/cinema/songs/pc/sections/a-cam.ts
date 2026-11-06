import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import type { PcRoom } from '../../../heroes/pc-room.ts';
import { PcGauge, ROOM_SCALE } from '../../../heroes/pc-gauge.ts';
import { hash } from '../../../kit/anim.ts';

/** builder A's camera helpers (intro, v1) */

/** camera distance that fits a w × h subject (m) in frame with vertical fov (deg) at this aspect */
export function fitDist(w: number, h: number, fov: number, aspect: number) {
  const tv = Math.tan((fov * Math.PI) / 360);
  return Math.max(h / 2 / tv, w / 2 / (tv * aspect));
}

/**
 * THE CURSE CARD (sweep 8): the one shot every curse gets, the moment it's named ("Curse one. Speed." in v1, "Curse two.
 * Narrow margins." in the def, "Curse three. It feeds itself." and "Curse four. Complications." in v2). The curse's own
 * lamp, sharp, a jewel in a dim room, with its name in the plates' big caps beside it (9:16: under it); the lamps already
 * lit glow in from above. Each used to be its own soft, flat look at the panel with the words blurred.
 *
 *  - `hL` / `hP`: the frame's height (m) in 16:9 / 9:16 (the bezel is 12 cm across)
 *  - `xL`, `yL`, `xP`, `yP`: where the lamp sits in the frame (share of its width and height, from the top left)
 *  - `fromRight`, `fromAbove`: the lens's offset (a share of its distance), so the dome reads round
 *  - `aperture`: small: the lamp and its chrome stay sharp (a fast lens broke the chrome's reflections into sample dots)
 *  - `push`: the slow push over the shot (a share of the distance)
 *  - `lights`, `fill`: the room in this shot (pc-room state), so the lamp is the light
 *  - words: `place`, `x`, `width`, `scale` per aspect; the plates' display caps on the night theme
 */
export const CURSE_CARD = {
  hL: 0.3,
  hP: 0.344,
  xL: 0.84,
  yL: 0.5,
  xP: 0.5,
  yP: 0.3,
  fromRight: 0.14,
  fromAbove: 0.05,
  fov: 28,
  aperture: 0.004,
  push: 0.02,
  lights: 0.45,
  fill: 0.22,
  /** the hooded lamp over the panels (pc-room state.gaugeLight): what shows the enamel in the dim room */
  gaugeLight: 1,
  /** the lit lamp's own spill on the enamel and the chrome (a point light 6 cm off the lens; lux at 1 m per unit of lamp) */
  spill: 0.06,
  spillColor: '#FFB060',
  wordsL: { place: 0.56, x: 0.375, width: 0.66, scale: 2.95 },
  wordsP: { place: 0.575, x: 0.5, width: 0.9, scale: 2.5 },
  strike: { ping: 0.12, hold: 0.07, low: 0.05, swellAt: 0.2, swellDur: 0.5 },
};

/** the curse card's spill light: add it once in setup; `set` per sub-frame, `off` in every other shot */
export class CurseSpill {
  readonly light = new THREE.PointLight(CURSE_CARD.spillColor, 0, 1.2, 2);
  constructor(parent: THREE.Object3D) {
    parent.add(this.light);
  }
  set(room: PcRoom, i: number, level: number) {
    this.light.position.copy(room.anchor(`curseLamp${i}`)).add(new THREE.Vector3(0, 0, 0.06));
    this.light.intensity = CURSE_CARD.spill * Math.max(0, level);
  }
  off() {
    this.light.intensity = 0;
  }
}

/** the curse card's camera on lamp `i` (0-3) of the REACTOR panel; `k` 0..1 over the shot */
export function curseCardCam(room: PcRoom, i: number, aspect: number, k: number) {
  const C = CURSE_CARD;
  const portrait = aspect < 1;
  const lamp = room.anchor(`curseLamp${i}`);
  const H = (portrait ? C.hP : C.hL) * (1 - C.push * k);
  const W = H * aspect;
  const d = H / 2 / Math.tan((C.fov * Math.PI) / 360);
  const target = lamp.clone().add(new THREE.Vector3(-((portrait ? C.xP : C.xL) - 0.5) * W, ((portrait ? C.yP : C.yL) - 0.5) * H, 0));
  const pos = target.clone().add(new THREE.Vector3(C.fromRight * d, C.fromAbove * d, d));
  return { pos, target, fov: C.fov, aperture: C.aperture, focus: pos.distanceTo(lamp) };
}

/** the curse card's words: `voice` is the line's voice in the song (sung 'lead', spoken 'spoken') */
export function curseCardLook<T extends { voices?: Record<string, unknown> }>(look: T, voice: 'lead' | 'spoken', portrait: boolean) {
  const w = portrait ? CURSE_CARD.wordsP : CURSE_CARD.wordsL;
  return { ...look, voices: { ...look.voices, [voice]: { font: 'display' as const, theme: 'fire' as const, scale: w.scale } }, place: w.place, x: w.x, width: w.width, clearFirst: true, noFillSparks: true };
}

/** THE GAUGE (builder B's hero) bolted into the room's gauge slot, unpowered (it isn't introduced until the def) */
export async function mountDarkGauge(cin: Cinema, room: PcRoom) {
  const g = await PcGauge.create(cin);
  g.group.scale.setScalar(ROOM_SCALE);
  room.slots.gauge.add(g.group);
  room.adopt(g.group);
  if (g.light) g.light.intensity = 0;
  return g;
}

/** how many brake rods are in before the night (matches builder D's RODS_FROM in build.ts, so the rod board and
 *  RODS IN read the same in the intro and v1 as when the night starts; never the board's total, per the brief) */
export const RODS_IN_BEFORE = 23;

/** per-rod OUT positions for the rod board before the night: the same rods in as builder D's (same hash order) */
export function rodsBefore(room: PcRoom) {
  const n = room.rodCount;
  const idx = Array.from({ length: n }, (_, i) => i).sort((a, b) => hash(a * 7.13 + 1) - hash(b * 7.13 + 1));
  const inSet = new Set(idx.slice(0, RODS_IN_BEFORE));
  return (i: number) => (inSet.has(i) ? 0 : 1);
}

/**
 * A shot's own light (builder A): a soft spotlight from above the subject (the panel light over the board) that
 * pools on it and falls off toward the frame's edges, so a close shot isn't lit as evenly as the whole hall. Pair it with
 * the room's state.fill < 1. Off (0) unless a shot sets it; set it every sub-frame.
 */
export class ShotLight {
  readonly light = new THREE.SpotLight('#F3F6FF', 0, 9, 0.5, 1, 2);
  /** `shadows`: the light casts real shadows (a 2048 map fitted to each set()); how dark they fall is per set()'s
   *  `shadow` (0 = none: the map isn't drawn and the picture is exactly as without). Only the intro asks for it, so
   *  the light's shader programs are the same in every shot (no recompiles at the cuts) */
  constructor(parent: THREE.Object3D, o: { shadows?: boolean } = {}) {
    const L = this.light;
    L.castShadow = !!o.shadows;
    if (o.shadows) {
      L.shadow.mapSize.set(2048, 2048);
      L.shadow.bias = -0.0003;
      L.shadow.normalBias = 0.0015;
      L.shadow.radius = 3;
      L.shadow.intensity = 0;
    }
    parent.add(L, L.target);
  }
  /** pool light on `at` (`lux`: the light arriving there, whatever the distance) from above it (`from`, default:
   *  the panel light's valance over the board, 3 m up and 0.45 m out, so its glint on the glossy face lands above
   *  the frame), the cone `angle` (rad) and its edge's softness `penumbra` (0..1); `shadow` 0..1 how dark its
   *  shadows fall (a light built with `shadows` only) */
  set(at: THREE.Vector3, lux: number, o: { from?: THREE.Vector3; angle?: number; penumbra?: number; shadow?: number } = {}) {
    const L = this.light;
    L.position.copy(o.from ?? new THREE.Vector3(at.x, 3.0, 0.45));
    L.target.position.copy(at);
    L.target.updateMatrixWorld();
    L.angle = o.angle ?? 0.5;
    L.penumbra = o.penumbra ?? 1;
    L.intensity = lux * L.position.distanceToSquared(at);
    if (L.castShadow) {
      const d = L.position.distanceTo(at);
      const k = o.shadow ?? 0;
      L.shadow.intensity = k;
      L.shadow.camera.near = Math.max(0.05, d * 0.4);
      L.shadow.camera.far = d * 2.5;
      // draw the map only while it shows (and once, so the shader never samples an empty one)
      L.shadow.autoUpdate = k > 0 || L.shadow.map === null;
    }
  }
  off() {
    this.light.intensity = 0;
    if (this.light.castShadow) this.light.shadow.intensity = 0;
  }
}
