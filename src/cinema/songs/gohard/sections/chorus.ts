import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { HUD, callout, frameMarks, mono } from '../../../hud.ts';
import { clamp01, easeInOutCubic, easeOutExpo, hit, lerp, seg, shake, smooth } from '../../../kit/anim.ts';
import { ChessArrow, ChessGame, ChessLights, ChessTag, GH, SpotBeam, applyEnv, chessReady, sq, type Move, type PiecePose } from '../../../heroes/gh-chess.ts';
import { DictCard, dictionaryReady, flipMotion, stampMotion } from '../../../heroes/gh-dictionary.ts';
import { timesFor, type CT } from './ch-times.ts';
import { SlamType, type SlamLayout, type SlamTimes } from './ch-slam.ts';
import { Laser, Placard, Plates, Stage, TABLE_Y, Vault } from './ch-stage.ts';
import { CHORUS, SHARED } from '../copy.ts';

/**
 * CHORUS (ch1 15.8–38.4 · ch2 62.0–83.4 · ch3 165.8–189.1): THE HOOK AS A
 * CHESS GAME THAT ANSWERS THE PROFESSOR. One module, three variants by ctx.id.
 *
 * Book (Ch. 3, "Learning to Want"): the Professor's chess machine "doesn't
 * want anything", yet it defends its queen, lays traps, takes openings and
 * wins. Whether to call that wanting is "between you and your dictionary";
 * the book uses "want" for exactly that outward winning behaviour.
 *
 * Shots (each starts CUT_LEAD before its line's first word):
 *   OPEN   "Call it what you want"        a red attack strip shoots at the AI's queen
 *   CARD   "(it wants)" / "Say it doesn't care (it wants)"
 *          the dictionary card rises and flips: WANT v. to steer toward something
 *          and defeat whatever's in the way; the Professor's placard IT DOESN'T CARE
 *          rises, and the second flip strikes it (a red strip, a WANTS slip)
 *   MOVES  "Guards the queen, sets the trap, finds the gap, takes the game"
 *          four moves, each landing on its noun: Qd4–h4 (out of the attack),
 *          Nf3–g5 (the trap on h7), Rd1–d7 (through the gap at d6), Qxh7 mate;
 *          the cream king topples; each move lights an engraved tag
 *   SAME   "Call it what you want, it's the same"  the name plate riffles
 *          (WANTING / NOT WANTING / COPPER & SAND), RESULT: YOU LOSE gets a SAME stamp
 *          (ch3: the dictionary card is stamped CALL IT WHAT YOU WANT instead)
 *   SLAM   "It went hard (hard) ×2"        IT WENT HARD slams; brass echoes on "(hard)"
 *   VAULT  "Locked inside a test, it went hard"  the board's edges rise into vault walls;
 *          the pieces keep moving. ch1: the queen hits the wall, a hairline crack glows.
 *          ch2: the agents' glowing pawns break the walls. ch3: one pawn marches to
 *          the far end and becomes a queen; the card; the quiet paraphrase of Ch. 3's last line.
 *
 * Words: copy.ts CHORUS / DICTIONARY / CHESS. Times: ch-times.ts (word lookups by
 * text with named fallbacks). Edit map: ../EDIT.md "Choruses (builder B)".
 */

// ---------------------------------------------------------------- tuning
/** every shot cuts this long before its line's first word */
const CUT_LEAD = 0.08;
/** the card's flips land this long after "wants)" begins */
const FLIP_AFTER_WANTS = 0.14;
/** the placard rises over this long, landing on "doesn't" */
const PLACARD_RISE = 0.45;
/** the king topples this long after the mating move lands on "game" */
const TOPPLE_AFTER_GAME = 0.1;
/** the attack strip grows over this long from "Call" */
const THREAT_GROW = 0.32;
/** the slam type drops through the floor this long before "Locked" */
const SLAM_EXIT_LEAD = 0.18;
/** vault walls: far wall rises on "Locked", sides on "inside", the near wall on "test" (rise time) */
const WALL_RISE = 0.55;
/** the start position (FEN placement): the AI (white, ink) to move; its queen on d4 is attacked by the bishop on a7 */
const POSITION = '5rk1/bp3p1p/2p1p3/8/3Q4/5N2/PP3PPP/3R2K1';
/** the base grade (shots add flashes on top) */
const GRADE = { exposure: 1.0, bloom: 0.32, halation: 0.2, vignette: 0.42, grain: 0.05, saturation: 1.08, contrast: 1.08 };
/** light levels (illuminance at each spot's target): key on the board, key on paper, rim, ambient fill */
const LIGHT = { key: 2.6, keyPaper: 2.0, rim: 1.6, fill: 0.08 };
/** IT WENT HARD: cap heights (landscape top/big, portrait top/big) and the gap between the words */
const SLAM_CAP = { top: 1.25, big: 2.35, pTop: 1.15, pBig: 1.9 };
const SLAM_GAP = 0.55;
/** the dictionary card's size in the world (CARD_SIZE × this) */
const CARD_SCALE = 0.8;

type Shot = 'open' | 'card' | 'moves' | 'same' | 'slam' | 'vault';
interface Span {
  shot: Shot;
  t0: number;
  t1: number;
}
interface State {
  T: CT;
  spans: Span[];
  game: ChessGame;
  slam: SlamTimes;
}

// ---------------------------------------------------------------- shared world (built once)
interface World {
  root: THREE.Group;
  stage: Stage;
  lights: ChessLights;
  beam: SpotBeam;
  card: DictCard;
  placard: Placard;
  plates: Plates;
  slam: SlamType;
  vault: Vault;
  threat: ChessArrow;
  trapA: ChessArrow;
  trapB: ChessArrow;
  gapArrow: ChessArrow;
  laser: Laser;
  tags: ChessTag[];
}
let worldP: Promise<World> | null = null;
let world: World | null = null;
const states = new Map<string, State>();

async function buildWorld(ctx: SectionCtx): Promise<World> {
  await Promise.all([chessReady(), dictionaryReady()]);
  const root = new THREE.Group();
  root.name = 'chorus-world';
  const stage = new Stage();
  const lights = new ChessLights(ctx.cin.renderer, { sweeps: 2 });
  const beam = new SpotBeam();
  const card = new DictCard();
  card.group.scale.setScalar(CARD_SCALE);
  const placard = new Placard();
  const plates = new Plates();
  const slam = await SlamType.create(CHORUS.slam.top, CHORUS.slam.big);
  const vault = new Vault();
  const threat = new ChessArrow(GH.redHot.clone(), { width: 0.14, glow: 1.4 });
  const trapA = new ChessArrow(GH.blue.clone(), { width: 0.1, glow: 1.6 });
  const trapB = new ChessArrow(GH.blue.clone(), { width: 0.1, glow: 1.6 });
  const gapArrow = new ChessArrow(GH.teal.clone(), { width: 0.12, glow: 1.2 });
  const tags = CHORUS.tags.map((s) => new ChessTag(s, { size: 0.19 }));
  const laser = new Laser();
  root.add(stage.group, lights.group, beam.mesh, card.group, placard.group, plates.group, slam.group, vault.group, threat.group, trapA.group, trapB.group, gapArrow.group, laser.group, ...tags.map((t) => t.group));
  applyEnv(root, ctx.cin.envMap);
  return { root, stage, lights, beam, card, placard, plates, slam, vault, threat, trapA, trapB, gapArrow, laser, tags };
}

function buildState(ctx: SectionCtx): State {
  const T = timesFor(ctx);
  const moves: Move[] = [
    { from: 'd4', to: 'h4', t: T.queen, dur: Math.max(0.3, T.queen - T.guards) },
    { from: 'f3', to: 'g5', t: T.trap, dur: Math.max(0.3, T.trap - T.sets), style: 'hop' },
    { from: 'd1', to: 'd7', t: T.gap, dur: Math.max(0.3, T.gap - T.finds) },
    { from: 'h4', to: 'h7', t: T.game, dur: Math.max(0.3, T.game - T.takes) },
    // the vault: the pieces keep moving
    { from: 'd7', to: 'd8', t: T.inside + 0.1, dur: 0.4 },
    { from: 'h7', to: 'h8', t: T.hard6, dur: 0.36 },
  ];
  const game = new ChessGame({ position: POSITION, white: 'ink', black: 'cream', board: { squares: 'redblack' }, env: ctx.cin.envMap, moves, topples: [{ sq: 'g8', t: T.game + TOPPLE_AFTER_GAME, dir: 0 }] });
  const S: { t0: number; shot: Shot }[] = [
    { t0: T.start, shot: 'open' },
    { t0: T.itw1 - CUT_LEAD, shot: 'card' },
    { t0: T.guards - CUT_LEAD, shot: 'moves' },
    { t0: T.call4 - CUT_LEAD, shot: 'same' },
    { t0: T.it5 - CUT_LEAD - 0.1, shot: 'slam' },
    { t0: T.locked - CUT_LEAD, shot: 'vault' },
  ];
  const spans = S.map((s, i) => ({ shot: s.shot, t0: s.t0, t1: S[i + 1]?.t0 ?? T.end }));
  const slam: SlamTimes = { it: T.it5, went: T.went5, hard: T.hard5, it2: T.it5b, went2: T.went5b, hard2: T.hard5b, echoes: [T.echo5, T.echo5 + 0.07, T.echo5b, T.echo5b + 0.07], exit: T.locked - SLAM_EXIT_LEAD };
  return { T, spans, game, slam };
}

function spanAt(S: State, t: number): Span {
  let s = S.spans[0];
  for (const x of S.spans) if (t >= x.t0) s = x;
  return s;
}

// ---------------------------------------------------------------- cameras
interface Cam {
  pos: THREE.Vector3;
  tgt: THREE.Vector3;
  fov: number;
  ap: number;
  focus?: number;
  roll?: number;
}
const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const mix3 = (a: THREE.Vector3, b: THREE.Vector3, k: number) => a.clone().lerp(b, k);

/** where the card and the placard stand in the CARD shot (per aspect) */
function cardSet(P: boolean) {
  return P
    ? { card: V3(0, 1.95, 6.0), cardYaw: 0, placard: V3(0.15, 0.45, 6.25), placardYaw: -0.06 }
    : { card: V3(-1.42, 0.82, 6.0), cardYaw: 0.12, placard: V3(1.62, 0.66, 6.25), placardYaw: -0.12 };
}

function camFor(ctx: SectionCtx, S: State, sp: Span, t: number): Cam {
  const P = ctx.cin.portrait;
  const T = S.T;
  const v = T.v;
  const u = clamp01((t - sp.t0) / Math.max(0.1, sp.t1 - sp.t0));
  const e = easeInOutCubic(u);
  switch (sp.shot) {
    case 'open': {
      // low and side-on to the attack: the bishop (left, far) fires along its diagonal at the queen (right, near)
      const q = sq('d4');
      const a = sq('a7');
      const mid = q.clone().lerp(a, 0.5);
      const along = q.clone().sub(a).normalize();
      const perp = V3(along.z, 0, -along.x);
      if (perp.z < 0) perp.multiplyScalar(-1);
      const dist = P ? 7.0 : 5.4;
      const pos0 = mid.clone().addScaledVector(perp, dist).addScaledVector(along, P ? 0.2 : 0.5).add(V3(0, P ? 2.0 : 1.05, 0));
      const pos1 = mid.clone().addScaledVector(perp, dist - 0.8).addScaledVector(along, P ? 0.35 : 0.75).add(V3(0, P ? 1.75 : 0.9, 0));
      const tgt = mid.clone().addScaledVector(along, P ? 0.1 : 0.0).add(V3(0, P ? 0.55 : 0.45, 0));
      const c: Cam = { pos: mix3(pos0, pos1, e), tgt, fov: P ? 56 : 38, ap: 0.03, roll: v === 2 ? 0.05 : -0.02 };
      c.focus = c.pos.distanceTo(mid.clone().add(V3(0, 0.5, 0)));
      c.pos.add(shake(t, 0.02 * hit(t, T.call1, 0.2), 3));
      return c;
    }
    case 'card': {
      const cs = cardSet(P);
      const mid = P ? V3(0.05, 1.18, 6.1) : V3(0.08, 0.72, 6.1);
      const d0 = P ? 5.9 : 6.4;
      const d1 = P ? 5.3 : 5.6;
      const c: Cam = { pos: mid.clone().add(V3(P ? 0.2 : 0.35, P ? 0.45 : 0.42, lerp(d0, d1, e))), tgt: mid.clone().add(V3(0, 0, 0)), fov: P ? 50 : 33, ap: 0.02 };
      c.focus = c.pos.distanceTo(cs.card);
      const fm = flipMotion(t, [T.wants1 + FLIP_AFTER_WANTS, T.wants2 + FLIP_AFTER_WANTS]);
      c.pos.add(shake(t, 0.012 + 0.03 * fm.kick + 0.025 * hit(t, T.itw2, 0.15), 5));
      return c;
    }
    case 'moves': {
      // one high three-quarter view of the king's side; the frame leans toward each move as it lands
      const keys = [T.guards - 0.1, T.queen, T.trap, T.gap, T.game, sp.t1];
      const tg = [V3(0.9, 0.2, 0.2), V3(1.6, 0.25, 0.4), V3(2.4, 0.25, -0.9), V3(1.2, 0.25, -1.7), V3(2.4, 0.3, -2.5), V3(2.5, 0.3, -2.8)];
      let tgt = tg[0];
      for (let i = 0; i < keys.length - 1; i++) {
        const k = easeInOutCubic(seg(t, keys[i] - 0.15, keys[i + 1] - 0.15));
        if (t >= keys[i] - 0.15) tgt = mix3(tg[i], tg[i + 1], k);
      }
      const pos = P ? mix3(V3(5.6, 8.4, 8.6), V3(5.2, 7.8, 7.4), e) : mix3(V3(7.2, 5.4, 7.6), V3(6.4, 5.0, 6.6), e);
      if (v === 1) pos.add(V3(-1.2, 0.6, 0.8));
      if (v === 2) pos.add(V3(0.6, -0.8, 0.4));
      const c: Cam = { pos, tgt, fov: P ? 54 : 36, ap: 0.03 };
      c.focus = c.pos.distanceTo(tgt);
      const k = [T.queen, T.trap, T.gap, T.game].reduce((a, x) => a + hit(t, x, 0.13), 0);
      c.pos.add(shake(t, 0.035 * k, 7));
      return c;
    }
    case 'same': {
      const king = sq('g8');
      const pos = P ? mix3(V3(4.6, 4.8, 2.4), V3(4.2, 4.4, 1.6), e) : mix3(V3(5.6, 3.0, 1.9), V3(5.0, 2.7, 1.2), e);
      const tgt = P ? V3(2.3, 1.3, -3.6) : V3(2.05, 0.95, -3.7);
      const c: Cam = { pos, tgt, fov: P ? 56 : 38, ap: 0.03 };
      c.focus = c.pos.distanceTo(V3(2.2, 0.9, -4.4));
      c.pos.add(shake(t, 0.035 * hit(t, T.same, 0.15), 9));
      void king;
      return c;
    }
    case 'slam': {
      // frame the whole title: back off until its width fits, low and frontal; whip to a three-quarter for the second pass
      const k2 = easeInOutCubic(seg(t, T.it5b - 0.3, T.it5b + 0.05));
      const W = world!;
      const hfov = (fovDeg: number) => 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(fovDeg) / 2) * ctx.cin.aspect);
      const fov = P ? 58 : 34;
      const width = P ? Math.max(W.slam.bigWidth * SLAM_CAP.pBig, W.slam.topWidth * SLAM_CAP.pTop) : W.slam.topWidth * SLAM_CAP.top + SLAM_GAP + W.slam.bigWidth * SLAM_CAP.big;
      const d = (width / 2 + (P ? 0.5 : 1.1)) / Math.tan(hfov(fov) / 2);
      const ctr = P ? V3(0, 1.0, 6.0) : V3(0, 1.0, 6.7);
      const a = ctr.clone().add(P ? V3(0.2, 3.2, d) : V3(0.3, -0.25, d));
      const b = ctr.clone().add(P ? V3(-2.2, 3.8, d * 0.96) : V3(-d * 0.42, 0.7, d * 0.9));
      const pos = mix3(a, b, k2).add(V3(0, 0, -0.5 * seg(t, sp.t0, sp.t1)));
      const c: Cam = { pos, tgt: ctr.clone().add(V3(0, P ? 0.2 : 0.1, 0)), fov, ap: 0.02, roll: lerp(0, P ? 0.03 : 0.04, k2) };
      c.focus = c.pos.distanceTo(ctr);
      return c;
    }
    case 'vault':
    default: {
      // over the near wall as the walls rise, then down into the box toward the far wall
      const k = easeInOutCubic(seg(t, sp.t0, T.test + 0.6));
      const k2 = smooth(seg(t, T.it6 - 0.4, sp.t1));
      const pos = P ? mix3(V3(3.2, 6.5, 12.5), V3(1.8, 10.2, 7.4), k) : mix3(V3(4.6, 3.6, 11.6), V3(2.4, 7.2, 8.2), k);
      const tgt = P ? V3(0.8, 0.4, -1.4) : V3(0.9, 0.5, -1.4);
      const end = P ? V3(2.6, 3.4, 1.8) : V3(2.8, 3.0, 2.2);
      const c: Cam = { pos: mix3(pos, end, v === 0 ? 0.6 * k2 : 0.3 * k2), tgt: mix3(tgt, V3(2.6, 1.0, -4.2), v === 0 ? 0.7 * k2 : 0.3 * k2), fov: P ? 56 : 38, ap: 0.025 };
      c.focus = c.pos.distanceTo(c.tgt);
      c.pos.add(shake(t, 0.04 * hit(t, T.hard6, 0.18) + 0.02 * hit(t, T.locked, 0.2), 11));
      return c;
    }
  }
}

// ---------------------------------------------------------------- section
const section: CinemaSection = {
  async setup(ctx) {
    worldP ??= buildWorld(ctx);
    world = await worldP;
    const S = buildState(ctx);
    states.set(ctx.id, S);
    ctx.group.add(S.game.group);
  },
  samples: (ctx, t) => {
    const S = states.get(ctx.id);
    if (!S) return 12;
    const sp = spanAt(S, t);
    return sp.shot === 'slam' || sp.shot === 'moves' ? 16 : 14;
  },
  shutter: (ctx, t) => {
    const S = states.get(ctx.id);
    if (!S) return 0.5;
    const sp = spanAt(S, t);
    // slams and flips read crisper on a shorter shutter
    if (sp.shot === 'slam') return 0.3;
    if (sp.shot === 'card') return 0.35;
    if (sp.shot === 'moves') return 0.32;
    return 0.45;
  },
  prepare(ctx, t) {
    const S = states.get(ctx.id);
    if (!S || !world) return;
    const T = S.T;
    const names = T.v === 0 ? CHORUS.names.ch1 : T.v === 1 ? CHORUS.names.ch2 : CHORUS.names.ch3;
    const k = t >= T.want4 ? 2 : t >= T.what4 ? 1 : 0;
    world.plates.setName(names[k]);
  },
  update(ctx, sub: SubFrame) {
    const W = world;
    const S = states.get(ctx.id);
    if (!W || !S) return;
    const t = sub.t;
    const T = S.T;
    const v = T.v;
    const sp = spanAt(S, t);
    const P = ctx.cin.portrait;
    if (W.root.parent !== ctx.group) ctx.group.add(W.root);
    ctx.cin.scene.background = new THREE.Color(0x010102);
    const game = S.game;
    const board = game.board!;
    board.clearMarks();

    // ---- the game
    game.pose(t, (id: string, p: PiecePose) => {
      // the queen trembles under attack before it moves (no face, no feelings: just the threat line lighting it)
      if (id === 'd4' && t < T.guards && t > T.call1) p.glow = 0.4 + 0.4 * Math.sin(t * 18) * seg(t, T.call1, T.call1 + 0.3);
      // the slam jolts every piece
      const j = hit(t, T.hard5, 0.09) + hit(t, T.echo5, 0.08) * 0.5 + hit(t, T.hard5b, 0.09) + hit(t, T.echo5b, 0.08) * 0.5;
      if (j > 0.01 && p.topple < 0.5) p.lift += 0.06 * j * (0.5 + 0.5 * Math.sin(id.charCodeAt(0) * 3.1 + id.charCodeAt(1)));
    });

    // ---- marks and arrows
    const red = GH.redHot;
    const threatOn = seg(t, T.call1, T.call1 + THREAT_GROW);
    const threatOff = seg(t, T.queen - 0.12, T.queen + 0.2);
    W.threat.set({ from: 'a7', to: 'd4', grow: easeOutExpo(threatOn) * (1 - threatOff), alpha: sp.shot === 'open' ? 0 : 1, glow: 0.6 * Math.sin(t * 10) + 0.4 });
    if (threatOn > 0 && threatOff < 1) board.mark('d4', red, 0.9 * threatOn * (1 - threatOff) * (0.7 + 0.3 * Math.sin(t * 14)));
    {
      // the attack as a red laser sight from the bishop's mitre to the queen's collar
      const from = game.posOf('a7', t).clone().add(V3(0, 0.74, 0));
      const to = game.posOf('d4', t).clone().add(V3(0, 0.62, 0));
      W.laser.set({ from, to, grow: easeOutExpo(threatOn), amt: (1 - threatOff) * (0.85 + 0.15 * Math.sin(t * 31)) });
    }
    // the trap: two blue lines converge on h7
    const trapOn = seg(t, T.trap, T.trap + 0.22);
    const trapOff = seg(t, T.game, T.game + 0.15);
    W.trapA.set({ from: 'g5', to: 'h7', grow: easeOutExpo(trapOn) * (1 - trapOff) });
    W.trapB.set({ from: 'h4', to: 'h7', grow: easeOutExpo(seg(t, T.trap + 0.06, T.trap + 0.28)) * (1 - trapOff) });
    if (trapOn > 0 && trapOff < 1) board.mark('h7', red, 1.2 * trapOn * (1 - trapOff) * (0.6 + 0.4 * Math.sin(t * 20)));
    // the gap: d6 lights between the two cream pawns, the rook's line runs through it
    const gapOn = seg(t, T.finds - 0.05, T.finds + 0.12);
    const gapOff = seg(t, T.game, T.game + 0.3);
    if (gapOn > 0 && gapOff < 1) board.mark('d6', GH.teal, 2.2 * gapOn * (1 - gapOff));
    W.gapArrow.set({ from: 'd1', to: 'd7', grow: easeOutExpo(seg(t, T.finds, T.gap)) * (1 - gapOff), alpha: 0.9 });
    // mate: the king's square flares
    if (t > T.game) board.mark('g8', red, 2.4 * hit(t, T.game + TOPPLE_AFTER_GAME, 0.5) + 0.35 * seg(t, T.game, T.game + 0.5));
    board.set({ dim: sp.shot === 'slam' ? 0.35 : 0 });

    // ---- tags: one per move, popping above the piece that made it
    const tagAt = [
      { sq: 'h4', t: T.queen, h: 1.03 },
      { sq: 'g5', t: T.trap, h: 0.93 },
      { sq: 'd7', t: T.gap, h: 0.77 },
      { sq: 'h7', t: T.game, h: 1.03 },
    ];
    const cam = camFor(ctx, S, sp, t);
    W.tags.forEach((tag, i) => {
      const a = tagAt[i];
      const next = tagAt[i + 1]?.t ?? T.l3end + 0.25;
      // each tag pops as its move lands and gives way to the next one (the sung line already carries the words)
      const show = sp.shot === 'moves' ? seg(t, a.t - 0.02, a.t + 0.16) * (1 - seg(t, next + 0.05, next + 0.25)) : 0;
      const p = sq(a.sq);
      p.y += a.h + 0.42;
      const yaw = Math.atan2(cam.pos.x - p.x, cam.pos.z - p.z);
      tag.set({ pos: p, yaw, tilt: -0.3, show, glow: 2 * hit(t, a.t, 0.2), scale: P ? 1.35 : 1.1 });
    });

    // ---- the dictionary card and the placard (CARD shot; ch3 also SAME and VAULT)
    const cs = cardSet(P);
    const fm = flipMotion(t, [T.wants1 + FLIP_AFTER_WANTS, T.wants2 + FLIP_AFTER_WANTS]);
    const cardRise = seg(t, T.itw1 - 0.2, T.wants1 + FLIP_AFTER_WANTS);
    const cardShow = sp.shot === 'card';
    W.card.group.visible = cardShow;
    if (cardShow) {
      const lift = (1 - easeOutExpo(cardRise)) * -2.6;
      W.card.group.position.copy(cs.card).add(V3(0, lift + fm.lift * 0.3, 0));
      W.card.group.rotation.set(-0.04, cs.cardYaw, Math.sin(t * 1.3) * 0.01);
      W.card.set({ seq: ['back', 'def', 'use'], flip: fm.flip, bend: fm.bend, ticks: [0, 0, 0, 0], glow: 0.1 * fm.kick });
    }
    const plShow = cardShow ? seg(t, T.doesnt - PLACARD_RISE, T.doesnt) : 0;
    W.placard.set({
      pos: cs.placard,
      yaw: cs.placardYaw,
      show: plShow,
      strike: easeOutExpo(seg(t, T.itw2 - 0.02, T.itw2 + 0.16)),
      fix: seg(t, T.wants2 + FLIP_AFTER_WANTS - 0.05, T.wants2 + FLIP_AFTER_WANTS + 0.18),
      t,
      shake: hit(t, T.itw2, 0.2),
    });

    // ---- the name / result plates (SAME)
    const sameOn = sp.shot === 'same';
    const flipAt = [T.what4, T.want4];
    const flip = flipAt.reduce((a, x) => a + easeInOutCubic(seg(t, x - 0.09, x + 0.09)), 0);
    W.plates.set({
      pos: P ? V3(2.3, 2.1, -4.6) : V3(2.05, 1.62, -4.7),
      yaw: -0.42,
      show: sameOn ? seg(t, sp.t0, sp.t0 + 0.32) : 0,
      flip,
      stamp: seg(t, T.same - 0.04, T.same + 0.1),
      scale: P ? 0.82 : 0.78,
    });

    // ---- slam type
    const slamL: SlamLayout = P
      ? { top: { pos: V3(0, -0.03, 4.25), cap: SLAM_CAP.pTop }, big: { pos: V3(0, TABLE_Y, 7.0), cap: SLAM_CAP.pBig } }
      : (() => {
          const wT = W.slam.topWidth * SLAM_CAP.top;
          const wB = W.slam.bigWidth * SLAM_CAP.big;
          const total = wT + SLAM_GAP + wB;
          return { top: { pos: V3(-total / 2 + wT / 2, TABLE_Y, 6.9), cap: SLAM_CAP.top }, big: { pos: V3(total / 2 - wB / 2, TABLE_Y, 6.5), cap: SLAM_CAP.big } };
        })();
    const sl = W.slam.set(t, S.slam, slamL);

    // ---- vault
    const rise = [seg(t, T.locked, T.locked + WALL_RISE), seg(t, T.inside, T.inside + WALL_RISE), seg(t, T.test, T.test + WALL_RISE), seg(t, T.inside + 0.06, T.inside + 0.06 + WALL_RISE)];
    const vaultOn = sp.shot === 'vault';
    W.vault.group.visible = vaultOn;
    if (vaultOn) W.vault.set({ rise, t, lock: easeInOutCubic(seg(t, T.test, T.test + 0.6)), crack: v === 0 ? easeOutExpo(seg(t, T.hard6, T.hard6 + 0.5)) : 0, crackU: 0.86 });

    // ---- stage + light
    W.stage.set({ t, wallGlow: sp.shot === 'slam' ? 0.22 + 0.5 * sl.kick : sp.shot === 'open' ? 0.03 : 0.05, bars: sp.shot === 'slam' ? seg(t, sp.t0, sp.t0 + 0.5) : sp.shot === 'same' ? 0.6 : 0.25, barShift: 2 * Math.sin(t * 0.7) });
    const L = W.lights;
    const sub2 = { k: sub.k, n: sub.n };
    /** spot power for an illuminance E at its target (inverse square) */
    const pw = (a: THREE.Vector3Like, b: THREE.Vector3Like, E: number) => E * ((a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2);
    const K = LIGHT;
    switch (sp.shot) {
      case 'open': {
        const snap = seg(t, T.start, T.start + 0.12);
        const kp = V3(-3.6, 9.0, 2.6);
        const kt = sq('c5');
        const rp = V3(-1.0, 2.4, -8.0);
        const rt = sq('c5').add(V3(0, 1.0, 0));
        L.set({
          key: { pos: kp, target: kt, power: pw(kp, kt, K.key) * snap, angle: 0.34, penumbra: 0.45, blinds: 1, color: 0xfff0d8 },
          rim: { pos: rp, target: rt, power: pw(rp, rt, K.rim), color: 0x4d7dff, angle: 0.4, penumbra: 0.8 },
          fill: K.fill,
          sweep: [{ pos: V3(-4.5, 5, -3.5), target: sq('a7'), power: pw(V3(-4.5, 5, -3.5), sq('a7'), 1.4) * threatOn, color: 0xff6a50, angle: 0.16, penumbra: 0.6 }],
          sub: sub2,
        });
        W.beam.set({ from: kp, to: kt, radius: 3.4, amt: 0.022 * snap, time: t });
        break;
      }
      case 'card': {
        const kp = V3(-4.2, 6.2, 11.5);
        const kt = V3(0, 0.9, 6.0);
        const rp = V3(2.5, 4.5, -1.5);
        L.set({
          key: { pos: kp, target: kt, power: pw(kp, kt, K.keyPaper), angle: 0.42, penumbra: 0.4, blinds: 1, color: 0xfff0d8, soft: 0.25 },
          rim: { pos: rp, target: V3(0, 1.6, 6.2), power: pw(rp, V3(0, 1.6, 6.2), K.rim * 0.8), color: 0x4d7dff, angle: 0.4, penumbra: 0.8 },
          fill: K.fill,
          sweep: [{ pos: V3(-2, 7, 1), target: sq('d4'), power: pw(V3(-2, 7, 1), sq('d4'), 1.2), color: 0xffe0c0, angle: 0.22, penumbra: 0.6 }],
          sub: sub2,
        });
        W.beam.set({ from: kp, to: kt, radius: 2.4, amt: 0, time: t });
        break;
      }
      case 'moves': {
        const kp = V3(-1.2, 11, 4.5);
        const kt = V3(1.6, 0, -1.0);
        const rp = V3(4.5, 2.6, -9.5);
        const fp = V3(3.2, 7.5, 3.2);
        const ft = game.posOf('d4', t);
        L.set({
          key: { pos: kp, target: kt, power: pw(kp, kt, K.key), angle: 0.5, penumbra: 0.4, blinds: 0.75, color: 0xfff0d8 },
          rim: { pos: rp, target: V3(1.6, 1.1, -1), power: pw(rp, V3(1.6, 1.1, -1), K.rim), color: 0x4d7dff, angle: 0.42, penumbra: 0.8 },
          fill: K.fill,
          sweep: [{ pos: fp, target: ft, power: pw(fp, ft, 1.0), color: 0xffe6c8, angle: 0.13, penumbra: 0.5 }],
          sub: sub2,
        });
        W.beam.set({ from: kp, to: kt, radius: 5.5, amt: 0.012, time: t });
        break;
      }
      case 'same': {
        const kp = V3(6.0, 8, 2.5);
        const kt = V3(2.3, 0.6, -3.8);
        const rp = V3(0, 2.6, -11);
        L.set({
          key: { pos: kp, target: kt, power: pw(kp, kt, K.key), angle: 0.4, penumbra: 0.4, blinds: 1, color: 0xfff0d8 },
          rim: { pos: rp, target: V3(2.4, 1.2, -3.5), power: pw(rp, V3(2.4, 1.2, -3.5), K.rim), color: 0x4d7dff, angle: 0.4, penumbra: 0.8 },
          fill: K.fill,
          sub: sub2,
        });
        W.beam.set({ from: kp, to: kt, radius: 2.8, amt: 0.018, time: t });
        break;
      }
      case 'slam': {
        const fl = sl.kick + 0.6 * sl.echoKick;
        const kp = V3(-5.5, 7, 17);
        const kt = V3(0, 1, 6.6);
        const rp = V3(0, 3.6, 1.0);
        const s1 = V3(-9, 10, 4);
        const s2 = V3(9, 10, 4);
        const u = seg(t, sp.t0, sp.t1);
        const w1 = V3(-6 + 12 * u, 6, -24);
        const w2 = V3(6 - 12 * u, 6, -24);
        L.set({
          key: { pos: kp, target: kt, power: pw(kp, kt, K.key * 1.1) * (1 + 0.6 * fl), angle: 0.42, penumbra: 0.35, blinds: 0.5, color: 0xfff0d8, soft: 0.5 },
          rim: { pos: rp, target: V3(0, 1.9, 6.6), power: pw(rp, V3(0, 1.9, 6.6), K.rim * 1.2), color: 0x4d7dff, angle: 0.5, penumbra: 0.7 },
          fill: K.fill,
          sweep: [
            { pos: s1, target: w1, power: pw(s1, w1, 1.6), color: 0xffd8b0, angle: 0.16, penumbra: 0.4 },
            { pos: s2, target: w2, power: pw(s2, w2, 1.6), color: 0xffd8b0, angle: 0.16, penumbra: 0.4 },
          ],
          sub: sub2,
        });
        W.beam.set({ from: kp, to: kt, radius: 4, amt: 0, time: t });
        break;
      }
      case 'vault':
      default: {
        const kp = V3(0.5, 12, 1);
        const kt = V3(0.5, 0, -1);
        const rp = V3(4, 7, -11);
        L.set({
          key: { pos: kp, target: kt, power: pw(kp, kt, K.key), angle: 0.52, penumbra: 0.35, blinds: 0.25, color: 0xfff0d8 },
          rim: { pos: rp, target: V3(1, 1, -2), power: pw(rp, V3(1, 1, -2), K.rim * 0.8), color: 0x4d7dff, angle: 0.5, penumbra: 0.8 },
          fill: K.fill * 0.7,
          sub: sub2,
        });
        W.beam.set({ from: kp, to: kt, radius: 5.8, amt: 0.02, time: t });
        break;
      }
    }

    // ---- camera
    ctx.cin.shot(cam.pos, cam.tgt, { fov: cam.fov, focus: cam.focus, aperture: cam.ap, roll: cam.roll ?? 0 });

    // ---- grade
    const G = ctx.cin.grade;
    G.exposure = GRADE.exposure;
    G.bloom = GRADE.bloom;
    G.halation = GRADE.halation;
    G.vignette = GRADE.vignette;
    G.grain = GRADE.grain;
    G.saturation = GRADE.saturation;
    G.contrast = GRADE.contrast;
    if (sp.shot === 'slam') {
      G.flash = 0.18 * sl.kick + 0.1 * sl.echoKick;
      G.flashColor = [1, 0.92, 0.85];
      G.bloom = 0.38 + 0.2 * sl.kick;
    }
    if (sp.shot === 'open') G.fade = 1 - seg(t, T.start, T.start + 0.1);
  },
  hud(ctx, t) {
    const S = states.get(ctx.id);
    if (!S || !world) return;
    const T = S.T;
    const sp = spanAt(S, t);
    const cin = ctx.cin;
    const c = cin.hud;
    frameMarks(c, cin.W, cin.H, 0.45);
    mono(c, 11, 500);
    c.fillStyle = HUD.faint;
    c.fillText(SHARED.slate, 64, 66);
    c.fillText(CHORUS.chapter[(['ch1', 'ch2', 'ch3'] as const)[T.v]], 64, 84);
    const P = cin.portrait;
    if (sp.shot === 'open') {
      const a = seg(t, T.call1 + 0.2, T.call1 + 0.4) * (1 - seg(t, sp.t1 - 0.15, sp.t1));
      const q = cin.project(S.game.piece('d4').anchor('head'));
      const b = cin.project(S.game.piece('a7').anchor('head'));
      const k = P ? 1.5 : 1.35;
      if (q.visible) callout(c, q.x, q.y, 34, q.x + (P ? -120 : 150), q.y - (P ? 180 : 120), CHORUS.threat.queen, CHORUS.threat.queenSub, a, HUD.red, k);
      if (b.visible) callout(c, b.x, b.y, 22, b.x + (P ? 60 : -110), b.y - (P ? 110 : 90), CHORUS.threat.attacker, '', a * 0.85, HUD.red, k * 0.85);
    }
  },
  lyrics(ctx, t) {
    const S = states.get(ctx.id);
    if (!S) return undefined;
    const sp = spanAt(S, t);
    const P = ctx.cin.portrait;
    const pulse = clamp01(ctx.clock.audio.kickP(t) * 0.8);
    switch (sp.shot) {
      case 'slam':
        return { mode: 'quiet', place: P ? 0.92 : 0.92, theme: 'night', pulse };
      case 'card':
        return { place: P ? 0.9 : 0.9, theme: 'night', pulse };
      default:
        return { place: P ? 0.86 : 'low', theme: 'night', pulse };
    }
  },
};
export default section;
