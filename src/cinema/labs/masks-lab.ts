import * as THREE from 'three';
import type { Cinema } from '../cinema.ts';
import { HUD, mono } from '../hud.ts';
import { getGodTable, CAM, GODS, shoot, type GodTable, type GodId, type MaskPose, type CamPose } from '../heroes/godtable.ts';
import type { Lab } from './index.ts';

/**
 * MASKS LAB (No. 02 "And Yet" r2): the gods' table and its masks on their own,
 * without the film's sections, for fast look-dev of the 3D god heads
 * (heroes/ay-masks.ts, songs/andyet/sections/table-masks.ts MASK3D).
 *
 *   npx tsx render/frames.ts --lab masks --video andyet-3d --q '&masks3d=1' --at 0,1,7,13,19 --out <dir>
 *
 * The whole part of t picks the view; the fractional part above .5 opens the
 * jaw (t = 1.75 is the tiger close-up, laughing half open):
 *   0        the high wide over the ape-god's seat (the intro's wideHigh), every mask lit
 *   1–6      the film's mask close-up (CAM.mask) of god 1–6 (GODS order: tiger,
 *            redwood, scorpion, whale, bacteria, smallpox)
 *   7–12     the same god from 40° round to its left (three-quarter)
 *   13–18    from below, looking up into the face (v1's smallpox laugh, 52 s)
 *   19–24    profile (90°)
 *   25       the human masks lowered in beside the gods (outro), wide
 *   26–31    a human mask close-up beside god 1–6
 * &lablight=0..2 scales every mask's light (default 1); &labpeer=0..1 and
 * &lablean=0..1 pose them; &P=1 frames for portrait. ?maskdev=… still works.
 */
const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
const num = (k: string, d: number) => (q.has(k) ? Number(q.get(k)) : d);
const LIGHT = num('lablight', 1);
const PEER = num('labpeer', 0);
const LEAN = num('lablean', 0);
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const pose = (pos: THREE.Vector3, tgt: THREE.Vector3, fov: number, aperture = 0.02): CamPose => ({ pos, tgt, fov, aperture, focus: pos.distanceTo(tgt) });

let gt: GodTable;

/** a camera on a mask: `az` radians round from straight in front, `el` up (negative = from below), `d` metres */
function around(id: GodId, az: number, el: number, d: number, fov: number, human = false): CamPose {
  const m = human ? gt.human(id) : gt.mask(id);
  const fwd = m.fwd.clone().setY(0).normalize();
  const dir = fwd.applyAxisAngle(V(0, 1, 0), az);
  const pos = m.pos.clone().addScaledVector(dir, d * Math.cos(el));
  pos.y += d * Math.sin(el);
  return pose(pos, m.pos.clone(), fov);
}

const lab: Lab = {
  duration: 32,
  async setup(cin: Cinema) {
    gt = await getGodTable({ cin });
    cin.scene.add(gt.root);
    cin.samples = num('samples', 8);
  },
  frame(cin, t) {
    cin.begin();
    const view = Math.floor(t + 1e-6);
    const fr = t - view;
    const laugh = fr >= 0.5 ? Math.min(1, (fr - 0.5) * 2) : 0;
    const P = cin.portrait;
    const k = (view - 1) % 6;
    const god = GODS[Math.max(0, k)];
    const humans = view >= 25;
    let label = '';
    cin.frame(
      t,
      (sub) => {
        const masks: Partial<Record<GodId, MaskPose>> = {};
        for (const g of GODS) masks[g] = { light: LIGHT, peer: PEER, lean: LEAN, laugh: view === 0 || g === god ? laugh : 0 };
        const hp: Partial<Record<GodId, MaskPose & { show?: number }>> = {};
        if (humans) for (const g of GODS) hp[g] = { show: 1, light: 1, glow: 0.4, peer: PEER, lean: LEAN, laugh: view === 25 || g === GODS[(view - 26) % 6] ? laugh : 0 };
        gt.update({ t: sub.t, hall: 1, moonShaft: 0.8, candles: humans ? 0 : 1, board: 1, boardReveal: 1, track: 1, masks, humans: hp });
        // the cameras need the posed masks
        let c: CamPose;
        if (view === 0) {
          c = P ? pose(V(0, 6.0, 11.6), V(0, 1.4, -0.8), 56, 0.03) : pose(V(0, 5.0, 11.2), V(0, 1.45, -0.6), 46, 0.04);
          label = 'wide';
        } else if (view <= 6) {
          c = CAM.mask(god, P);
          label = `${god} · CAM.mask`;
        } else if (view <= 12) {
          c = around(god, 0.7, -0.12, P ? 4.6 : 3.9, P ? 50 : 36);
          label = `${god} · three-quarter`;
        } else if (view <= 18) {
          c = around(god, 0.15, -0.55, P ? 3.4 : 2.8, P ? 62 : 46);
          label = `${god} · from below`;
        } else if (view <= 24) {
          c = around(god, 1.5, -0.05, P ? 4.6 : 3.9, P ? 50 : 36);
          label = `${god} · profile`;
        } else if (view === 25) {
          c = P ? pose(V(0, 2.6, 7.8), V(0, 2.4, -2), 58, 0.03) : pose(V(0, 2.2, 7.4), V(0, 2.5, -2), 48, 0.03);
          label = 'human masks · wide';
        } else {
          const g2 = GODS[(view - 26) % 6];
          c = around(g2, 0.1, -0.1, P ? 3.6 : 3.0, P ? 50 : 36, true);
          label = `human mask by ${g2}`;
        }
        shoot(cin, c);
        cin.scene.background = new THREE.Color(0x010203);
        const G = cin.grade;
        G.exposure = 1.25;
        G.bloom = 0.42;
        G.halation = 0.3;
        G.vignette = 0.5;
        G.grain = 0.04;
        G.contrast = 1.08;
        G.lift = [0.002, 0.0025, 0.004];
      },
      () => {
        const c = cin.hud;
        mono(c, 12);
        c.fillStyle = HUD.dim;
        c.fillText(`GOD MASKS · LOOK-DEV · ${label}${laugh > 0 ? ` · laugh ${laugh.toFixed(2)}` : ''} · t ${t.toFixed(2)}`, 56, cin.H - 50);
      },
    );
  },
};
export default lab;
