import * as THREE from 'three';
import type { CinemaSection } from '../../../song.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { Atmosphere } from '../../../atmosphere.ts';
import { IceScene } from '../../../heroes/ice.ts';
import { frameMarks } from '../../../hud.ts';
import { seg, smooth } from '../../../kit/anim.ts';
import { v1Times, type V1Times } from './v1-time.ts';
import { poseIce, hudDrop, hudMelt, hudThermFrame, THERM_FOOT_P } from './v1-ice.ts';
import { LotterySet, poseLottery, hudLottery, plate } from './v1-lottery.ts';
import { Molecules, heroPath, predictions, poseMolecules, hudMolecules, type HeroPath, type Prediction } from './v1-molecules.ts';
import { V1 } from '../copy.ts';

/**
 * VERSE 1 (16.30-32.41): Plate I, the ice cube; Plate II, the ticket.
 * Storyboard: docs/storyboard-01.md. Book: the Introduction's two easy calls.
 *
 * Shots (each starts on a downbeat of the verse, T.db[k]): A the drop
 * (v1-ice.ts), B the molecules (v1-molecules.ts), D the time-lapse melt
 * (v1-ice.ts), E-H the ticket, the drum and the stamp (v1-lottery.ts).
 * Word times: v1-time.ts. Words on screen: copy.ts (V1). Edit map: ../EDIT.md.
 */

/** the base grade (shots add to it below) */
const GRADE = { bloom: 0.32, bloomRadius: 0.85, halation: 0.3, vignette: 0.4, grain: 0.06, contrast: 1.06 };
/** shot A opens on the intro's white flap: this much flash, gone over FLASH_OUT seconds */
const CUT_FLASH = 0.35;
const FLASH_OUT = 0.25;
/**
 * shot F (16:9): the lyric sits on the dark backdrop right of the ticket (the ticket is framed left, its whim tags
 * just right of the numbers), like E and H on the left; it used to be printed in the ticket's ink over its own
 * numbers (DRAW #, 58, the 11) and read as one jumble (mv-01, 2026-10-23). place / x / width as in LyricLook.
 */
const F_LYRIC = { place: 0.58, x: 0.81, width: 0.3 };
/**
 * shot F (9:16): the lyric sits in the blue above the ticket (its aim stops at v1-lottery.ts F_AIM_END.port, so the
 * ticket's top stays under it); it was printed in the ticket's ink at 0.92 and crossed the numbers as the ticket rose
 * through the frame (mv7-01, 2026-11-04). place as in LyricLook.
 */
const F_LYRIC_P = { place: 0.12 };
/** 9:16, shot D ("I can tell you it gets warm"): the line's height, under the THERMAL VIEW card's foot (v1-ice.ts `THERM_FOOT_P`); at 'low' it lay across the card */
const WARM_LYRIC_P = 0.935;
/**
 * shot G (16:9): the lyric sits on the dark backdrop left of the globe (framed right of centre, it fills the height),
 * under the 69 BALLS counter, where shot H's lines sit next; 'low' put "Couldn't tell you what the balls will say" over
 * the globe's lower balls and its ring (mv7-01, 2026-11-04). place / x / width as in LyricLook.
 */
const G_LYRIC = { place: 0.6, x: 0.16, width: 0.26 };
/**
 * while the swarm's gust blows on "storm" (from `from` s before the word to `to` s after), the swarm gets this many
 * sub-frames and its shutter eases down to `shutter`, so the gust's streaks stay smooth instead of stepped copies
 * (mv-01r3, 2026-10-26: the softer, longer gust of v1-molecules.ts GUST_FLOW showed 12-sample steps)
 */
const GUST_LOOK = { from: 0.15, to: 0.9, samples: 24, shutter: 0.35 };
/**
 * shot A's pull-back passes the glass rim's level (the rim sweeps through the frame edge-on, ~16.93 s): from `from` s
 * to `to` s before "water" the frame gets this many sub-frames, so the rim's blur is one smooth band instead of six
 * stepped copies (sweep 7, scout-a #7: a dark saw-toothed band at 16.87-16.93)
 */
const RIM_PASS = { from: 0.95, to: 0.55, samples: 24 };

interface World {
  atmo: Atmosphere;
  ice: IceScene;
  mol: Molecules;
  H: HeroPath;
  preds: Prediction[];
  lot: LotterySet;
}
let W: World;
let T: V1Times;

type Shot = 'A' | 'B' | 'D' | 'E' | 'F' | 'G' | 'H';
function shotAt(t: number): Shot {
  if (t < T.db[1]) return 'A';
  if (t < T.db[3]) return 'B';
  if (t < T.db[4]) return 'D';
  if (t < T.db[5]) return 'E';
  if (t < T.db[6]) return 'F';
  if (t < T.db[7]) return 'G';
  return 'H';
}

const section: CinemaSection = {
  // the raymarched ice shots are heavy: 6 sub-frames (short shutter on the drop); swarm and drum get 12 for smooth streaks
  samples: (ctx, t) =>
    !T ? 8 : t > T.storm - GUST_LOOK.from && t < T.storm + GUST_LOOK.to ? GUST_LOOK.samples : t > T.water - RIM_PASS.from && t < T.water - RIM_PASS.to ? RIM_PASS.samples : t < T.db[1] || (t >= T.db[3] && t < T.db[4]) ? 6 : (t >= T.db[1] && t < T.db[3]) || (t >= T.db[6] && t < T.db[7]) ? 12 : 8,
  async setup(ctx) {
    T = v1Times(ctx);
    const atmo = new Atmosphere();
    const ice = new IceScene();
    const mol = new Molecules(ctx.cin.lensUniforms);
    const lot = new LotterySet();
    ctx.group.add(atmo.mesh, ice.mesh, mol.swarm, mol.hero, lot.group);
    const H = heroPath(T);
    W = { atmo, ice, mol, H, preds: predictions(H, T, ctx.cin.portrait), lot };
  },

  update(ctx, sub) {
    const t = sub.t;
    const cin = ctx.cin;
    // the shot (and every set and grade that switches with it) from the output frame's time, so a cut frame
    // never double-exposes two shots; all motion runs on the sub-frame time t (07-cinema.md "Rules of the house")
    const s = shotAt(sub.frameT);
    cin.scene.background = new THREE.Color(0x05070b);
    W.atmo.update(t);
    W.ice.mesh.visible = s === 'A' || s === 'D';
    W.atmo.mesh.visible = !W.ice.mesh.visible;
    W.mol.swarm.visible = W.mol.hero.visible = s === 'B';
    W.lot.group.visible = s === 'E' || s === 'F' || s === 'G' || s === 'H';
    const G = cin.grade;
    G.bloom = GRADE.bloom;
    G.bloomRadius = GRADE.bloomRadius;
    G.halation = GRADE.halation;
    G.vignette = GRADE.vignette;
    G.grain = GRADE.grain;
    G.contrast = GRADE.contrast;
    if (s === 'A' || s === 'D') {
      poseIce(ctx, sub, W.ice, T, s);
      if (s === 'A') {
        // the cut from the intro's white flap: land on white, then breathe out
        G.flash = CUT_FLASH * (1 - seg(t, T.t0, T.t0 + FLASH_OUT));
        G.exposure = 1.0;
      }
    } else if (s === 'B') {
      poseMolecules(ctx, sub, W.mol, W.H, T);
      G.bloom = 0.4;
      G.vignette = 0.5;
    } else {
      poseLottery(ctx, sub, W.lot, T, s);
      W.atmo.mat.uniforms.uMurk.value = 0.4;
    }
  },

  // the drop is shot like high-speed photography: a short shutter keeps droplets crisp
  shutter: (_ctx, t) => {
    if (!T) return 0.5;
    if (t < T.db[1]) return 0.2;
    const gust = smooth(seg(t, T.storm - GUST_LOOK.from, T.storm)) * (1 - smooth(seg(t, T.storm + GUST_LOOK.to - 0.3, T.storm + GUST_LOOK.to)));
    return 0.5 - (0.5 - GUST_LOOK.shutter) * gust;
  },

  hud(ctx, t) {
    frameMarks(ctx.cin.hud, ctx.cin.W, ctx.cin.H, 0.6);
    const s = shotAt(t);
    if (s === 'A') hudDrop(ctx, t, T);
    if (s === 'D') {
      hudThermFrame(ctx, t, T);
      hudMelt(ctx, t, T);
    }
    if (s === 'B') hudMolecules(ctx, t, W.H, W.preds, T);
    if (s === 'E' || s === 'F' || s === 'G' || s === 'H') hudLottery(ctx, t, W.lot, T, s);
    if (s === 'A') plate(ctx.cin.hud, 64, ctx.cin.portrait ? 120 : 76, V1.plateI.num, V1.plateI.title, seg(t, T.t0 + 0.25, T.t0 + 0.5) * (1 - seg(t, T.water - 0.2, T.water)));
  },

  lyrics(ctx, t): LyricLook {
    // the white frame of the cut: dark ink until the frost breathes out
    if (t < T.t0 + 0.22) return { theme: 'paper', place: 'low' };
    const P = ctx.cin.portrait;
    const s = shotAt(t);
    // the ticket on the desk fills the middle: the words sit on the dark desk beside it
    if (s === 'H') return P ? { theme: 'night', place: 0.93 } : { theme: 'night', place: 0.62, x: 0.2, width: 0.3 };
    if (s === 'E') return P ? { theme: 'night', place: 0.9 } : { theme: 'night', place: 0.6, x: 0.2, width: 0.3 };
    // the ticket: 16:9 beside it on the dark, 9:16 in the blue above it
    if (s === 'F') return P ? { theme: 'night', ...F_LYRIC_P } : { theme: 'night', ...F_LYRIC };
    if (s === 'G' && !P) return { theme: 'night', ...G_LYRIC };
    // D: the glass and its THERMAL VIEW fill the left; the words sit on the dark right, under the instruments
    if (s === 'D' && !P) return { theme: 'night', place: 0.8, x: 0.74, width: 0.4 };
    // 9:16: under the THERMAL VIEW card's foot (v1-ice.ts THERM_FOOT_P), on the dark base of the glass
    if (s === 'D' && THERM_FOOT_P < 1) return { theme: 'night', place: WARM_LYRIC_P };
    return { theme: 'night', place: 'low' };
  },
};
export default section;
