import * as THREE from 'three';
import type { CinemaSection } from '../../../song.ts';
import { seg, smooth, easeInOutCubic } from '../../../kit/anim.ts';
import { curveV3, curve, type KeyV3 } from '../../../kit/motion.ts';
import { loadFonts } from '../../../../motion/fonts.ts';
import { NIGHT } from '../look.ts';
import { E_BD } from '../copy.ts';
import { printGrade, slip } from '../../../heroes/wd-print.ts';
import { bdTimes, type BdTimes } from './bd-time.ts';
import { Atlas, AT } from './bd-atlas.ts';

/**
 * BD · 228.14–259.03 · HER alone, piano and strings (builder E). The aliens' sky: an antique celestial atlas,
 * open on a desk under one lamp (bd-atlas.ts). Storyboard: docs/storyboard-12.md › BD. Brief:
 * docs/book/12-the-world-doesnt-end-when-you-die.md (the breakdown's rows). Book: Ch. 9 (aliens who solved
 * their alignment problem meet the wall of stars eaten by "the thing that ate Earth"; the two minds make peace
 * and check it by reading each other; the aliens would know we meant no harm, and still wish we had never been;
 * the young species whose stars were eaten before they could grow up).
 *
 * One continuous camera (keys below, each keyed to a sung word):
 *   B1  "Somewhere far, some aliens who got their AI right"  close on their sky (it fills the frame, a match on
 *       br's night), pulling up off the page to the plate: their constellations, the cartouche COELUM ALTERUM.
 *       On "AI right" the Keeper, CUSTOS (a lantern on a crook: their AI), floods with gold; the camera settles
 *       low beside it. Slip: ALIENS WHO SOLVED THE PROBLEM WE DIDN'T.
 *   B2  "Will find a wall of eaten stars across their night"  across the gutter to the right page: from "wall"
 *       blue-black ink spreads from the plate's edge, each star flaring machine blue as it's reached and going
 *       out; on "stars" HIC FUERUNT STELLAE is engraved in the ink; on "night" the treaty line LINEA PACIS is
 *       drawn along the ink's edge and the two seals are stamped. Slips: THE WALL…, then THEIR AI AND OURS….
 *   B3  "They'll know we didn't mean to"  push in to the wall's far end: TERRA ⊕, Earth, where it began.
 *   B4  "That we never meant to waste it all"  drift across the ink as the young worlds surface in it. Slip:
 *       ALSO LOST….
 *   B5  "But they'll wish we'd never been at all"  pull back to the whole book; on "been" it closes; the lamp
 *       goes down to black before the outro.
 * Words: E_BD (copy.ts). Word times: bd-time.ts. Edit map: ../EDIT.md (E · BD + OUTRO).
 */

// ---------------------------------------------------------------- tweakables (seconds relative to words)
/** CUSTOS's gold wash: from "ai" + a over b s */
const CUSTOS = [-0.1, 1.0] as const;
/** the ink spreads from "wall" + a to "night" + b (s); its front overshoots to FRONT_END (> 1 = filled to the line) */
const INK = [0.0, 0.2] as const;
const FRONT_END = 1.18;
/** HIC FUERUNT STELLAE engraves over this long from "stars" */
const LETTER = 1.6;
/** the treaty line draws over this long from "night"; the seals stamp at "night" + these */
const TREATY = 1.3;
const SEALS = [1.05, 1.45] as const;
const SEAL_DUR = 0.22;
/** TERRA prints on from "know" over this long; the young worlds from "never" */
const TERRA = 0.8;
const YOUNG = 1.6;
/** the book closes from "been" + a to the last "all"'s end + b; the lamp goes out from that end + c to the section end − d */
const CLOSE = [0.0, 0.7] as const;
const LAMP = [0.9, 0.25] as const;
/** the slips: [from, to] as word keys + offsets (see slips()) */
const SLIP_FADE = 0.35;
/** lens */
const APERTURE = 0.05;
/** fov (16:9, 9:16) */
const FOV = { l: 36, p: 54 };
/** bloom for the machine-blue flares (the print itself never blooms: its colours stay under 1) */
const GLOW = 0.6;

let atlas: Atlas;
let T: BdTimes;
let built: Promise<void> | null = null;

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** the camera's keys: [time, target (world), offset from the target (world), fov scale] */
function camKeys(portrait: boolean): { t: number; tgt: THREE.Vector3; off: THREE.Vector3; f: number }[] {
  const a = (px: number, py: number) => atlas.at(px, py);
  const P = portrait;
  return [
    // B1: on their sky, close; up off the page; low beside the Keeper
    { t: T.start, tgt: a(0.25, 0.44), off: v(0, 3.9, 0.7), f: 1 },
    { t: T.aliens, tgt: a(0.3, 0.48), off: v(0, 4.9, 1.6), f: 1 },
    { t: T.ai, tgt: a(0.38, 0.55), off: v(P ? -0.2 : -0.5, 7.4, 4.6), f: 1 },
    { t: T.rightEnd + 0.4, tgt: a(0.44, 0.5), off: v(P ? -0.3 : -0.8, 4.2, 4.4), f: 0.92 },
    // B2: across the gutter to the right page; the wall
    { t: T.wall, tgt: a(1.2, 0.5), off: v(P ? -0.3 : -0.9, 7.6, 5.4), f: 1 },
    { t: T.night, tgt: a(1.22, 0.47), off: v(P ? -0.3 : -0.8, 8.2, 6.0), f: 1 },
    // B3: in to TERRA
    { t: T.night + 1.6, tgt: a(P ? 1.12 : 1.18, 0.42), off: v(P ? -0.3 : -0.8, 8.6, 6.4), f: 1 },
    { t: T.know + 1.4, tgt: P ? a(1.39, 0.34) : a(1.42, 0.35), off: P ? v(-0.1, 4.1, 3.0) : v(-0.5, 2.9, 2.6), f: 1 },
    // B4: across the ink, the young worlds
    { t: T.never + 0.6, tgt: P ? a(1.42, 0.33) : a(1.36, 0.36), off: P ? v(-0.1, 5.0, 3.8) : v(-0.6, 4.1, 3.4), f: 1 },
    { t: T.allEnd + 1.6, tgt: P ? a(1.38, 0.38) : a(1.3, 0.42), off: P ? v(-0.2, 6.8, 5.0) : v(-0.8, 5.8, 4.6), f: 1 },
    // B5: back to the whole book, then down onto its closed cover
    { t: T.been, tgt: v(0, 0.6, 0.2), off: v(0, P ? 26 : 15.5, P ? 13 : 10), f: 1 },
    { t: T.all2End + 0.8, tgt: v(-1.6, 0.9, 0.2), off: v(0, P ? 22 : 13.5, P ? 11 : 8.5), f: 1 },
    { t: T.all2End + 2.2, tgt: P ? v(-4.5, 1.2, 1.0) : v(-4.1, 1.2, 0.3), off: v(0, P ? 17 : 11, P ? 8 : 6.5), f: 1 },
  ];
}

const section: CinemaSection = {
  setup(ctx) {
    atlas = new Atlas();
    ctx.group.add(atlas.group);
    T = bdTimes(ctx);
  },
  async prepare() {
    built ??= loadFonts().then(() => atlas.build());
    await built;
  },
  update(ctx, sub) {
    const t = sub.t;
    const cin = ctx.cin;
    cin.camera.far = 400;
    const ink = easeInOutCubic(seg(t, T.wall + INK[0], T.night + INK[1]));
    const close = smooth(seg(t, T.been + CLOSE[0], T.all2End + CLOSE[1]));
    atlas.update({
      t,
      custos: smooth(seg(t, T.ai + CUSTOS[0], T.ai + CUSTOS[0] + CUSTOS[1])),
      front: ink * FRONT_END,
      letter: seg(t, T.stars, T.stars + LETTER),
      treaty: easeInOutCubic(seg(t, T.night, T.night + TREATY)),
      seals: [seg(t, T.night + SEALS[0], T.night + SEALS[0] + SEAL_DUR), seg(t, T.night + SEALS[1], T.night + SEALS[1] + SEAL_DUR)],
      terra: smooth(seg(t, T.know, T.know + TERRA)),
      young: smooth(seg(t, T.never, T.never + YOUNG)),
      close,
      lamp: 1 - smooth(seg(t, T.all2End + LAMP[0], T.end - LAMP[1])),
      glow: 1,
    });
    // ---- the camera: one continuous move through word-keyed poses
    const keys = camKeys(cin.portrait);
    const tgt = curveV3(t, keys.map((k) => ({ t: k.t, p: k.tgt }) as KeyV3));
    const off = curveV3(t, keys.map((k) => ({ t: k.t, p: k.off }) as KeyV3));
    const f = curve(t, keys.map((k) => ({ t: k.t, v: k.f })));
    const pos = tgt.clone().add(off);
    const fov = (cin.portrait ? FOV.p : FOV.l) * f;
    cin.shot(pos, tgt, { fov, aperture: APERTURE, focus: off.length() });
    printGrade(cin, { night: true, glow: GLOW });
    cin.scene.background = new THREE.Color(0, 0, 0);
  },
  hud(ctx, t) {
    const cin = ctx.cin;
    const c = cin.hud;
    const P = cin.portrait;
    const box = P ? { x: cin.W * 0.06, y: cin.H * 0.055, w: cin.W * 0.88, h: cin.H * 0.1 } : { x: cin.W * 0.04, y: cin.H * 0.06, w: cin.W * 0.34, h: cin.H * 0.15 };
    for (const s of slips()) {
      const a = smooth(seg(t, s.from, s.from + SLIP_FADE)) * (1 - smooth(seg(t, s.to - SLIP_FADE, s.to)));
      if (a <= 0) continue;
      slip(c, box, s.text, { id: `world/bd/${s.id}`, reveal: a, alpha: a, voice: 'caption', sub: s.sub, size: P ? 50 : 56, maxLines: 2 });
    }
  },
  lyrics: () => ({ ...NIGHT, place: 'low' }),
};
export default section;

/** the caption slips, each keyed to the words it explains */
function slips() {
  return [
    { id: 'slip-aliens', text: E_BD.slipAliens, sub: E_BD.slipAliensSub, from: T.ai, to: T.will + 0.2 },
    { id: 'slip-wall', text: E_BD.slipWall, sub: E_BD.slipWallSub, from: T.eaten, to: T.night + 0.9 },
    { id: 'slip-peace', text: E_BD.slipPeace, sub: E_BD.slipPeaceSub, from: T.night + 0.9, to: T.that - 0.1 },
    { id: 'slip-young', text: E_BD.slipYoung, sub: E_BD.slipYoungSub, from: T.never + 0.4, to: T.but - 0.2 },
  ];
}

void AT;
