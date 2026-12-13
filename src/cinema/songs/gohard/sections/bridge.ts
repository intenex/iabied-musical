import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { frameMarks, mono, callout, HUD } from '../../../hud.ts';
import { seg, hit } from '../../../kit/anim.ts';
import { kick, crane } from './stage-anim.ts';
import { bridgeTimes, type BridgeTimes } from './v3-time.ts';
import { PAL, enableShadows, paperFont, fixEnv, FONT_URL } from './v3-paper.ts';
import { buildMinds, poseMinds, cameraMinds, TABLE_H, WIDE_CUT_LEAD, type MindsSet } from './bridge-minds.ts';
import { buildBoards, poseBoards, flipAt, type BoardSet } from './bridge-boards.ts';
import { buildAdvert, poseAdvert, cameraAdvert, type AdSet } from './bridge-advert.ts';
import { smooth, easeInOutCubic, lerp } from '../../../kit/anim.ts';
import { SHARED, BRIDGE } from '../copy.ts';
import { HUD_TYPE, hudWrap, wrapHud, hudBacking, CALLOUT_MIN_K } from './hud-type.ts';

/**
 * BRIDGE · "Different minds, same move" (147.6–165.8). Stripped down: bongos,
 * bass and a clock. Storyboard: docs/storyboard-04.md (BRIDGE). Book: Ch. 3,
 * "a property of moves that win" and the aside on AI agents.
 * Edit map: ../EDIT.md (Verse 3 / Bridge, builder E). Words: copy.ts (BRIDGE).
 *
 * Shots (each cuts CUT_LEAD before its line's first word):
 *  1 147.6  "Chess computer, world champion, a kid who's really good"
 *           three spotlights snap on over three tables: a 1990s chess machine,
 *           a champion's silhouette, a kid at a gingham kitchen table.
 *  2 150.3  "Three different minds, same move: guard the queen like you should"
 *           all three queens step to safety at once; three gold lines fuse
 *           into one: DIFFERENT MINDS · SAME MOVE.        (bridge-minds.ts)
 *  3 153.3  "Win a market, cure a cancer, ace a test, it's all a game"
 *           the chessboards flip into a startup board, a lab bench, an exam.
 *  4 156.2  "Grab what's scarce, get round the guard, slip through the gap, the same"
 *           on every board the winning line does the same three things (through the
 *           scarce tokens, around the guard, through the gap): THE SAME THREE MOVES,
 *           WHATEVER THE GAME.  (bridge-boards.ts)
 *  5 159.1  "And the companies? They want it going hard too"
 *  6 162.1  "Agents that never quit. That's what they're selling you."
 *           the boards fold into a 1960s magazine advert: NEW! AGENTS THAT
 *           NEVER QUIT · less oversight · more initiative.   (bridge-advert.ts)
 */

// ---------------------------------------------------------------- tuning
const CUT_LEAD = 0.08;
const GRADE = { bloom: 0.24, bloomRadius: 0.75, halation: 0.16, vignette: 0.58, grain: 0.07, contrast: 1.1, saturation: 1.05 };
/** sweep 10, the shared look (docs/progress/mv/sweep10/look.md), the choruses' recipe: `ao` grounds the props in
 *  their corners (0 = off, 1.5 = heavy), `contact` is the short shadow where a thing touches the floor (0..1, cast
 *  from the brightest shadow lamp in view), `film` the film response (0..1, deeper blacks and richer colour).
 *  The lyric's contrast was measured on every shot against the frames before: never lower (04.md's table). */
const LOOK = { ao: 0.7, aoAngle: 0, contact: 0.6, film: 1 }; // aoAngle 0: the grounding estimator this look was measured on (the shared default, 0.3, lifts the lyric's band; 04.md, C)
const SAMPLES = 8;
const MINDS_APERTURE = 0.012;
/** the advert's HUD (the slate and the receipt) fades over this long from the end of "you", as the push-in on the box
 *  brings the open magazine under them (sweep 7 pass 6: the slate sat on the cream page, the receipt on its yellow band) */
const HUD_OUT = 0.3;
/** sweep 10 round 9 (critic 9, defect 4): shot 4's chip (BRIDGE.same: THE SAME THREE MOVES, WHATEVER THE GAME) comes in on
 *  "Grab", the line's first word, over `fade` s and stays to the cut: 2.8 s for its seven words (it came in on "the
 *  same", 0.6 s before the cut). 16:9: it stands at `yL` of the frame's height, on the lit disc over the champion's head
 *  (at 0.3 it lay across his collar and tie); 9:16 keeps `yP`, the dark over the discs. `&ghsame=0` shows the before */
const SAME_CHIP_EARLY = !/[?&]ghsame=0(&|$)/.test(typeof location !== 'undefined' ? location.search : '');
const SAME_CHIP = { fade: 0.3, yL: 0.115, yP: 0.245 };

type Shot = 1 | 2 | 3 | 4 | 5 | 6;

interface World {
  T: BridgeTimes;
  minds: MindsSet;
  boards: BoardSet;
  ad: AdSet;
}
let W: World;

function shotAt(T: BridgeTimes, t: number): Shot {
  let s: Shot = 1;
  for (let k = 1; k < 6; k++) if (t >= T.L[k] - CUT_LEAD) s = (k + 1) as Shot;
  return s;
}

/** 1 until the end of "you", then out over HUD_OUT (the advert's push-in) */
function hudOut(t: number) {
  return 1 - seg(t, W.T.w.youEnd, W.T.w.youEnd + HUD_OUT);
}

/** the slate (top left) at the HUD's phone size (hud-type.ts) */
function slate(ctx: SectionCtx, t: number) {
  const c = ctx.cin.hud;
  c.save();
  c.globalAlpha = hudOut(t);
  mono(c, HUD_TYPE.fine, 500);
  // a soft card: the slate falls on the machine's yellow disc on the crane up (sweep 8: white on mustard)
  const sw = Math.max(c.measureText(SHARED.slate).width, c.measureText(BRIDGE.chapter).width);
  if (shotAt(W.T, t) < 5) hudBacking(c, 64, 64 - HUD_TYPE.fine * 0.8, 64 + sw, 64 + HUD_TYPE.fine * HUD_TYPE.lead + HUD_TYPE.fine * 0.25);
  c.fillStyle = HUD.dim;
  c.fillText(SHARED.slate, 64, 64);
  c.fillStyle = HUD.bone;
  c.fillText(BRIDGE.chapter, 64, 64 + HUD_TYPE.fine * HUD_TYPE.lead);
  c.restore();
}

function shotMinds(ctx: SectionCtx, t: number, ft = t) {
  const T = W.T;
  W.minds.group.visible = true;
  poseMinds(W.minds, T, t, ctx.cin.portrait);
  // the floor's pool only in the wide (picked on the frame's time, with the wide's cut)
  if (ft < T.w.three - WIDE_CUT_LEAD) W.minds.pool.intensity = 0;
  const cam = cameraMinds(T, t, ctx.cin.portrait, ft);
  cam.pos.y -= 0.02 * kick(t, T.w.move, 0.2);
  // (a small aperture: the placards on the table fronts must stay readable)
  ctx.cin.shot(cam.pos, cam.look, { fov: cam.fov, aperture: MINDS_APERTURE, focus: cam.pos.distanceTo(new THREE.Vector3(cam.look.x, 0.85, 0.3)) });
}

/** shots 3–4: the camera cranes up over the three boards */
const BOARDS_CAM = {
  pos: new THREE.Vector3(0, 4.6, 3.3),
  look: new THREE.Vector3(0, 0.55, -0.35),
  posP: new THREE.Vector3(0.2, 6.2, 3.6),
  lookP: new THREE.Vector3(0.0, 0.5, -0.75),
  crane: 1.4,
};
/** sweep 10 round 8 (fourth stretch): the crane up from the wide to the high shot ran 34 / 27 px a frame at its middle
 *  (9:16 / 16:9, campath at 153.5-154.3). With CRANE_EVEN it takes CRANE_EVEN_DUR and moves by the kit's `crane()`
 *  (the distance changes geometrically and the direction turns on a great circle), so it lifts evenly and calmly while
 *  the first two boards flip. `&ghcrane=0` shows the before */
const CRANE_EVEN = !/[?&]ghcrane=0(&|$)/.test(typeof location !== 'undefined' ? location.search : '');
const CRANE_EVEN_DUR = 2.0;

function shotBoards(ctx: SectionCtx, t: number) {
  const T = W.T;
  const M = W.minds;
  M.group.visible = true;
  poseMinds(M, T, t, ctx.cin.portrait);
  // the floor's pool is for the wides (POOL)
  M.pool.intensity = 0;
  // the fused lines and the title are done; the threat arrows too
  M.fuse.forEach((f) => (f.mat.uniforms.uP.value = 0));
  M.trunk.mat.uniforms.uP.value = 0;
  M.title1.visible = M.title2.visible = false;
  // the old plates go as each board flips; the figures dim out of the light
  M.minds.forEach((m, i) => {
    const f = flipAt(T, i);
    m.plate.visible = t < f - 0.16;
    m.beam.mesh.visible = false;
    if (m.term) m.term.visible = t < f - 0.16;
  });
  const P = ctx.cin.portrait;
  const u = easeInOutCubic(seg(t, T.L[2] - CUT_LEAD, T.L[2] - CUT_LEAD + (CRANE_EVEN ? CRANE_EVEN_DUR : BOARDS_CAM.crane)));
  const wide = cameraMinds(T, T.L[2] - CUT_LEAD, P);
  const toPos = P ? BOARDS_CAM.posP : BOARDS_CAM.pos;
  const toLook = P ? BOARDS_CAM.lookP : BOARDS_CAM.look;
  const even = CRANE_EVEN ? crane(wide.pos, wide.look, toPos, toLook, u) : null;
  const pos = even ? even.pos : wide.pos.clone().lerp(toPos, u);
  const look = even ? even.look : wide.look.clone().lerp(toLook, u);
  const drift = smooth(seg(t, T.L[3], T.L[4]));
  pos.y -= 0.25 * drift;
  pos.y -= 0.015 * (kick(t, T.w.scarce, 0.2) + kick(t, T.w.guard2, 0.2) + kick(t, T.w.gap, 0.2));
  // (the lens eases from the wide's to the crane's, so the cut-free hand-off doesn't pop the zoom)
  ctx.cin.shot(pos, look, { fov: lerp(wide.fov, P ? 52 : 40, u), aperture: 0.02, focus: pos.distanceTo(new THREE.Vector3(0, TABLE_H, 0)) });
  poseBoards(W.boards, T, t, M.minds.map((m) => m.root), M.minds.map((m) => m.game.group));
}

function shotAd(ctx: SectionCtx, t: number) {
  const T = W.T;
  W.ad.group.visible = true;
  const t0 = T.L[4] - CUT_LEAD;
  poseAdvert(W.ad, T, t, t0);
  const cam = cameraAdvert(T, t, t0, ctx.cin.portrait);
  cam.pos.y -= 0.012 * (kick(t, T.w.quit, 0.2) + kick(t, T.w.selling, 0.2));
  ctx.cin.shot(cam.pos, cam.look, { fov: cam.fov, aperture: 0.015, focus: cam.pos.distanceTo(cam.look) });
  ctx.cin.scene.background = new THREE.Color('#1A120C');
  ctx.cin.grade.vignette = 0.45;
  ctx.cin.grade.saturation = 1.1;
}

/** shot 4 HUD: what the scarce thing is in each game (on "scarce"), and THE SAME THREE MOVES from "Grab" (SAME_CHIP) */
function hudBoards(ctx: SectionCtx, t: number) {
  const T = W.T;
  const P = ctx.cin.portrait;
  const themes = ['market', 'lab', 'exam'] as const;
  const a = seg(t, T.w.scarce, T.w.scarce + 0.15) * (1 - seg(t, T.w.gap, T.w.gap + 0.2));
  W.boards.tokens.forEach((tk, i) => {
    const p = ctx.cin.project(tk[1].getWorldPosition(new THREE.Vector3()));
    if (!p.visible) return;
    callout(ctx.cin.hud, p.x, p.y, 12, p.x + (P ? 30 : 50), p.y + (P ? 50 : 70), BRIDGE.scarce[themes[i]], '', a, '#FFB02A', CALLOUT_MIN_K);
  });
  const b = SAME_CHIP_EARLY ? seg(t, T.w.grab, T.w.grab + SAME_CHIP.fade) : seg(t, T.w.same2, T.w.same2 + 0.2);
  if (b > 0.01) {
    const c = ctx.cin.hud;
    c.save();
    c.globalAlpha = b;
    c.textAlign = 'center';
    mono(c, P ? 18 : 20, 500);
    const y = ctx.cin.H * (P ? SAME_CHIP.yP : SAME_CHIP_EARLY ? SAME_CHIP.yL : 0.3);
    const w = c.measureText(BRIDGE.same).width + 36;
    c.fillStyle = 'rgba(8,6,4,0.82)';
    c.fillRect(ctx.cin.W / 2 - w / 2, y - 24, w, 36);
    c.fillStyle = '#FFD08A';
    c.fillText(BRIDGE.same, ctx.cin.W / 2, y);
    c.restore();
  }
}

const section: CinemaSection = {
  samples: SAMPLES,
  async setup(ctx) {
    const t0 = performance.now();
    enableShadows(ctx.cin);
    const T = bridgeTimes(ctx);
    const font = await paperFont();
    const sub = await paperFont(FONT_URL.serifItalic);
    const minds = buildMinds(font, ctx.group, T, sub);
    const boards = buildBoards(font, minds.minds.map((m) => m.root), TABLE_H);
    const ad = buildAdvert(font, sub, ctx.group, ctx.cin.portrait);
    fixEnv(ctx.group, 0.3);
    W = { T, minds, boards, ad };
    console.warn(`[gh bridge] setup ${(performance.now() - t0).toFixed(0)} ms`);
  },
  update(ctx, sub) {
    const t = sub.t;
    // the shot is chosen by the FRAME time: a frame's sub-frames never straddle a cut (no double exposure)
    const s = shotAt(W.T, sub.frameT);
    const G = ctx.cin.grade;
    Object.assign(G, GRADE);
    Object.assign(G, LOOK);
    ctx.cin.scene.background = new THREE.Color(PAL.ink);
    W.minds.group.visible = false;
    W.ad.group.visible = false;
    W.boards.boards.forEach((b) => (b.visible = false));
    W.boards.ghostLines.forEach((g) => g.set({ alpha: 0 }));
    W.boards.plates.forEach((g) => (g.visible = false));
    W.minds.minds.forEach((m) => {
      m.game.group.visible = true;
      m.game.group.rotation.x = 0;
      m.game.group.position.y = TABLE_H + 0.058;
      if (m.term) m.term.visible = true;
    });
    if (s <= 2) shotMinds(ctx, t, sub.frameT);
    else if (s <= 4) shotBoards(ctx, t);
    else shotAd(ctx, t);
    void sub;
  },
  hud(ctx, t) {
    frameMarks(ctx.cin.hud, ctx.cin.W, ctx.cin.H, 0.5);
    slate(ctx, t);
    const s = shotAt(W.T, t);
    if (s === 4) hudBoards(ctx, t);
    if (s >= 5) {
      // the receipt: why companies want it (the book's aside)
      const c = ctx.cin.hud;
      // (it clears with the slate as the camera pushes in on the box after "you": in portrait the page's yellow band
      // would run under it)
      const a = seg(t, W.T.w.companies, W.T.w.companies + 0.3) * hudOut(t);
      c.save();
      c.globalAlpha = a;
      c.textAlign = 'right';
      // at the HUD's phone sizes (hud-type.ts; was 17 / 14)
      mono(c, HUD_TYPE.body, 500);
      c.fillStyle = '#E3A35A';
      // landscape: top right, in the dark beside the page; portrait: centred under the page
      const P = ctx.cin.portrait;
      const x = P ? ctx.cin.W / 2 : ctx.cin.W - 64;
      const y = P ? ctx.cin.H * 0.705 : 70;
      if (P) c.textAlign = 'center';
      c.fillText(BRIDGE.ad.receipt[0], x, y);
      mono(c, HUD_TYPE.body, 400);
      c.fillStyle = HUD.dim;
      wrapHud(c, [BRIDGE.ad.receipt[1]], hudWrap(ctx.cin.W, P)).forEach((r, i) => c.fillText(r, x, y + HUD_TYPE.body * HUD_TYPE.lead * (i + 1)));
      c.restore();
    }
  },
  lyrics(ctx, t): LyricLook {
    const P = ctx.cin.portrait;
    const s = W ? shotAt(W.T, t) : 1;
    // the advert stands left of centre in landscape: the words sit in the dark beside it
    if (s >= 5 && !P) return { place: 0.56, x: 0.79, width: 0.34, theme: 'night' };
    // landscape: one wide line, a touch smaller, so it clears the placards
    return { place: 'low', theme: 'night', width: P ? 0.86 : 0.92, scale: P ? 1 : 0.88 };
  },
};
export default section;
