import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, lerp, easeInOutCubic, easeOutBack, hit, shake } from '../../../kit/anim.ts';
import { callout } from '../../../hud.ts';
import { VOICES } from '../look.ts';
import { CH2 } from '../copy.ts';
import { PS } from '../palette.ts';
import { ch2Times, type ChorusTimes } from './ch2-time.ts';
import { CodexHand } from './ch2-hand.ts';
// STAND-INS until builder C's ps-boards.ts and builder B's ps-stick.ts land (see ch2-standin.ts, final-standin.ts)
import { StandinBoard, velvet, sq } from './ch2-standin.ts';
import { StandinStick, StandinHow } from './final-standin.ts';

/**
 * CHORUS 2 · 133.7–157.0 · the stick on the boards (builder D). Storyboard:
 * docs/storyboard-08.md (CHORUS 2). Book: Ch. 6's gameboard ladder ("the less
 * you understand … the more an intelligent opponent can attack you in ways that
 * would leave you saying 'how was that allowed?'") and the parable's weapons
 * "we can't dodge no matter how fast we jump".
 *
 * Shots (chosen by frame time, keyed to the sung words in ch2-time.ts):
 *   A  133.7 → "Point"²-B_LEAD  the chessboard in its pool of light on black velvet: the king tucked behind
 *                               its pawns (SAFE, by every rule it knew); on "stick" a ruled line from the
 *                               dark beyond the board's edge strikes it; on "fall" its ink un-draws, it tips
 *                                                    "Point a stick (and you fall)"
 *   B  → "You"¹-C_LEAD          the fogged board: a line comes out of the fog and a piece is gone
 *                                                    "Point a stick (and you're gone)"
 *   C  → "How"¹-D_LEAD          the player's codex hand reaches to move a piece (YOUR MOVE); the line arrives
 *                               from off the board first; on "game" the camera lifts and the velvet round the
 *                               board shows lines already ruled toward it: the game was on all along
 *                                                    "You didn't know it was allowed / … the game was on"
 *   D  → "You"³-E_LEAD          from above: HOW WAS THAT ALLOWED? laid across the squares (builder B's type),
 *                               each word struck by a line as it's sung        "How was that allowed?" ×2
 *   E  → "How"³-F_LEAD          a knight; a faint construction line is ALREADY AIMED at a square; on "dodge" it
 *                               jumps its perfect L there, and the line meets it as it lands; it tips on
 *                               "understand"                 "You can't dodge what you don't understand"
 *   F  → end                    hold on the empty square as its pool of light closes  "How was that allowed?"
 * Words: copy.ts CH2. Word times: ch2-time.ts. Edit map: ../EDIT.md (D block).
 */

// ---------------------------------------------------------------- tweakables
/** shot starts: this long before their word (s) */
const B_LEAD = 0.14;
const C_LEAD = 0.14;
const D_LEAD = 0.12;
const E_LEAD = 0.22;
const F_LEAD = 0.3;
/** a stick takes this long to rule itself (it starts this long before its word) */
const STICK_RULE = 0.34;
/** unInk runs from "and" to this long after "fall"/"gone" */
const UNINK_TAIL = 0.4;
/** the boards (stand-in layout, board squares = 1): the lit chessboard, and the fogged one beside it */
const CHESS_AT = new THREE.Vector3(0, 0, 0);
const FOG_AT = new THREE.Vector3(16, 0, 0);
/** the lit board's position (stand-in notation: K = cream, k = ink) */
const CHESS_POS = 'Kg1,Pf2,Pg2,Ph2,Rf1,Nf3,Qd1,Pa2,Pb2,Pc3,Pe4,kg8,pf7,pg7,ph7,rf8,qd8,pa7,pb7,pc6,pe5,bc5,Nd4';
const FOG_POS = 'Bd3,Pe4,Pf3,Kg1,pc5,pd6,ke8,qd8,rh8,nf6,bc8';
/** A: the king that thought it was safe; where its line comes from (board space) */
const A_PIECE = 'g1';
const A_FROM = new THREE.Vector3(-14, 7, -26);
/** B: the fogged board's victim and where its line comes from (out of the fog, board space) */
const B_PIECE = 'd3';
const B_FROM = new THREE.Vector3(1.5, 1.2, -9);
/** C: the piece the hand reaches for, its line from off the board, and the lines already ruled on "game" */
const C_PIECE = 'd1';
const C_FROM = new THREE.Vector3(-22, 4.5, 6);
const C_AHEAD_N = 14;
/** C: the hand's reach (from off frame to the piece) */
const HAND_REACH = 1.1;
/** D: the words' letter height (squares) and where they lie on the board */
const HOW_SIZE = 1.25;
/** E: the knight, its L (two up, one right) and the line that was already aimed at the landing square */
const E_FROM = 'd4';
const E_TO = 'e6';
const E_LINE_FROM = new THREE.Vector3(22, 6, -14);
/** E: the hop lasts this long from "dodge"; the construction line shows this long before "dodge" */
const HOP = 0.5;
const AIM_LEAD = 0.55;
/** cameras (board space; 16:9 / 9:16) */
const CAM = {
  a: { pos: new THREE.Vector3(5.8, 1.15, 7.4), tgt: new THREE.Vector3(2.2, 0.7, 3.0), fov: 34 },
  aP: { pos: new THREE.Vector3(5.6, 1.4, 8.4), tgt: new THREE.Vector3(2.3, 1.0, 3.0), fov: 50 },
  b: { pos: new THREE.Vector3(16 - 1.4, 1.3, 7.6), tgt: new THREE.Vector3(16 - 0.6, 0.7, 1.0), fov: 36 },
  bP: { pos: new THREE.Vector3(16 - 1.4, 1.6, 8.8), tgt: new THREE.Vector3(16 - 0.6, 1.1, 1.0), fov: 52 },
  c: { pos: new THREE.Vector3(-0.8, 2.0, 7.6), tgt: new THREE.Vector3(-0.6, 0.9, 3.2), fov: 34 },
  cP: { pos: new THREE.Vector3(-0.8, 2.3, 8.8), tgt: new THREE.Vector3(-0.6, 1.3, 3.2), fov: 50 },
  /** C after "game": up and back so the velvet around the board shows */
  c2: { pos: new THREE.Vector3(-2, 16, 22), tgt: new THREE.Vector3(-1, 0, 0), fov: 40 },
  c2P: { pos: new THREE.Vector3(-2, 22, 26), tgt: new THREE.Vector3(-1, 0, 0), fov: 54 },
  d: { pos: new THREE.Vector3(0.0, 13.5, 4.8), tgt: new THREE.Vector3(0, 0, -0.2), fov: 38 },
  dP: { pos: new THREE.Vector3(0.0, 17, 3.0), tgt: new THREE.Vector3(0, 0, -0.2), fov: 50 },
  e: { pos: new THREE.Vector3(-3.6, 1.7, 3.8), tgt: new THREE.Vector3(0.0, 0.8, -1.0), fov: 36 },
  eP: { pos: new THREE.Vector3(-3.9, 2.1, 4.8), tgt: new THREE.Vector3(0.0, 1.1, -1.0), fov: 52 },
};
/** grade: the boards' noir */
const GRADE = { exposure: 1.05, vignette: 0.55, bloom: 0.38, grain: 0.06 };

// ---------------------------------------------------------------- state
type Shot = 'A' | 'B' | 'C' | 'D' | 'E' | 'F';
interface World {
  chess: StandinBoard;
  fog: StandinBoard;
  hand: CodexHand;
  stickA: StandinStick;
  stickB: StandinStick;
  stickC: StandinStick;
  ahead: StandinStick[];
  aheadFrom: THREE.Vector3[];
  how: StandinHow[];
  stickD: StandinStick[];
  stickE: StandinStick;
  aimE: StandinStick;
}
let W: World;
let T: ChorusTimes;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

function shotAt(t: number): Shot {
  if (t < T.point2 - B_LEAD) return 'A';
  if (t < T.you1 - C_LEAD) return 'B';
  if (t < T.how1 - D_LEAD) return 'C';
  if (t < T.you3 - E_LEAD) return 'D';
  if (t < T.how3 - F_LEAD) return 'E';
  return 'F';
}
const onChess = (name: string, y = 0) => sq(name).add(CHESS_AT).add(V(0, y, 0));
const onFog = (name: string, y = 0) => sq(name).add(FOG_AT).add(V(0, y, 0));
/** E: the knight's hop 0..1 */
const hopK = (t: number) => seg(t, T.dodge, T.dodge + HOP);
function knightPos(t: number) {
  const a = onChess(E_FROM);
  const b = onChess(E_TO);
  const k = hopK(t);
  // the L: two squares up the file, then one across, as one arcing hop
  const mid = V(a.x, 0, b.z);
  const e = easeInOutCubic(k);
  const p = e < 0.66 ? a.clone().lerp(mid, e / 0.66) : mid.clone().lerp(b, (e - 0.66) / 0.34);
  p.y = Math.sin(Math.PI * k) * 1.4;
  return p;
}
const landT = () => T.dodge + HOP;

// ---------------------------------------------------------------- cameras
function camFor(ctx: SectionCtx, s: Shot, t: number) {
  const P = ctx.cin.portrait;
  const pick = (k: keyof typeof CAM) => CAM[(P ? `${k}P` : k) as keyof typeof CAM] ?? CAM[k];
  if (s === 'A') {
    const c = pick('a');
    const tgtP = onChess(A_PIECE, 0.8);
    const push = smooth(seg(t, T.t0, T.fall + 0.6));
    const pos = c.pos.clone().lerp(tgtP, push * 0.18);
    const kick = hit(t, T.stick1, 0.16);
    return { pos: pos.add(shake(t, 0.04 * kick, 2)), tgt: c.tgt, fov: c.fov, focus: pos.distanceTo(tgtP), ap: 0.05 };
  }
  if (s === 'B') {
    const c = pick('b');
    const tgtP = onFog(B_PIECE, 0.6);
    const push = smooth(seg(t, T.point2 - B_LEAD, T.goneEnd + 0.3));
    const pos = c.pos.clone().lerp(tgtP, push * 0.15);
    const kick = hit(t, T.stick2, 0.16);
    return { pos: pos.add(shake(t, 0.04 * kick, 4)), tgt: c.tgt, fov: c.fov, focus: pos.distanceTo(tgtP), ap: 0.05 };
  }
  if (s === 'C') {
    const c = pick('c');
    const c2 = pick('c2');
    const lift = easeInOutCubic(seg(t, T.game - 0.25, T.onEnd + 0.1));
    const pos = c.pos.clone().lerp(c2.pos, lift);
    const tgt = c.tgt.clone().lerp(c2.tgt, lift);
    const kick = hit(t, T.allowed1, 0.16);
    const tgtP = onChess(C_PIECE, 0.7);
    return { pos: pos.add(shake(t, 0.03 * kick, 6)), tgt, fov: lerp(c.fov, c2.fov, lift), focus: lerp(pos.distanceTo(tgtP), pos.distanceTo(c2.tgt), lift), ap: lerp(0.05, 0.02, lift) };
  }
  if (s === 'D') {
    const c = pick('d');
    const u = smooth(seg(t, T.how1 - D_LEAD, T.you3));
    const a = lerp(-0.12, 0.1, u);
    const pos = c.pos.clone().applyAxisAngle(V(0, 1, 0), a);
    pos.y -= u * 1.2;
    return { pos, tgt: c.tgt, fov: c.fov, focus: pos.distanceTo(c.tgt), ap: 0.02 };
  }
  if (s === 'E') {
    const c = pick('e');
    const k = knightPos(t);
    const follow = smooth(seg(t, T.dodge - 0.1, landT() + 0.3));
    const tgt = c.tgt.clone().lerp(k.clone().add(V(0, 0.6, 0)), 0.5 + 0.3 * follow);
    const kick = hit(t, landT(), 0.18);
    const pos = c.pos.clone().add(V(0.6, 0.15, -0.5).multiplyScalar(follow));
    return { pos: pos.add(shake(t, 0.05 * kick, 8)), tgt, fov: c.fov, focus: pos.distanceTo(k), ap: 0.05 };
  }
  // F: down onto the empty square
  const sqP = onChess(E_TO);
  const u = easeInOutCubic(seg(t, T.how3 - F_LEAD, T.t1));
  const pos = sqP.clone().add(P ? V(-1.6, 4.6, 4.2) : V(-2.4, 3.6, 3.4)).lerp(sqP.clone().add(V(-0.6, 2.4, 1.6)), u * 0.6);
  return { pos, tgt: sqP, fov: P ? 48 : 34, focus: pos.distanceTo(sqP), ap: 0.04 };
}

// ---------------------------------------------------------------- the section
const section: CinemaSection = {
  async setup(ctx) {
    T = ch2Times(ctx);
    const env = ctx.cin.envMap;
    ctx.group.add(velvet(env));
    const chess = new StandinBoard(env, CHESS_POS);
    chess.group.position.copy(CHESS_AT);
    ctx.group.add(chess.group);
    const fog = new StandinBoard(env, FOG_POS, { fog: true });
    fog.group.position.copy(FOG_AT);
    ctx.group.add(fog.group);
    const hand = new CodexHand(env);
    ctx.group.add(hand.group);
    const mk = (r = 0.02) => {
      const s = new StandinStick(r);
      ctx.group.add(s.group);
      return s;
    };
    const ahead = Array.from({ length: C_AHEAD_N }, () => mk(0.03));
    const aheadFrom = Array.from({ length: C_AHEAD_N }, (_, i) => {
      const a = (i / C_AHEAD_N) * Math.PI * 2 + 0.4;
      const R = 18 + 10 * ((i * 7) % 5) / 5;
      return V(Math.cos(a) * R, 0.2, Math.sin(a) * R);
    });
    // HOW WAS / THAT / ALLOWED? in three rows across the squares
    const rows = [[CH2.how[0], CH2.how[1]], [CH2.how[2]], [CH2.how[3]]];
    const how = rows.map((r, i) => {
      const h = new StandinHow(r, HOW_SIZE);
      h.group.rotation.x = -Math.PI / 2;
      h.group.position.set(0, 0.05, -2.3 + i * 2.3);
      ctx.group.add(h.group);
      return h;
    });
    await Promise.all(how.map((h) => h.ready));
    W = {
      chess,
      fog,
      hand,
      stickA: mk(),
      stickB: mk(),
      stickC: mk(),
      ahead,
      aheadFrom,
      how,
      stickD: [0, 1, 2, 3].map(() => mk()),
      stickE: mk(),
      aimE: mk(0.008),
    };
  },

  update(ctx, sub: SubFrame) {
    const t = sub.t;
    const cin = ctx.cin;
    const s = shotAt(sub.frameT);
    W.chess.update(t);
    W.fog.update(t);
    // ---- A: the king
    const inkA = smooth(seg(t, T.and1, T.fall + UNINK_TAIL));
    W.chess.pieces.get(A_PIECE)?.set({ unInk: inkA, tipDir: 0.6, glow: 0.6 * hit(t, T.stick1, 0.25) });
    W.stickA.update(t, A_FROM, onChess(A_PIECE, 1.05), T.stick1 - STICK_RULE, T.stick1, 1 - smooth(seg(t, T.stick1 + 0.8, T.stick1 + 1.5)));
    W.stickA.group.visible = s === 'A';
    // ---- B: the fogged board's piece is simply gone
    const inkB = smooth(seg(t, T.and2, T.gone + UNINK_TAIL));
    W.fog.pieces.get(B_PIECE)?.set({ unInk: Math.min(inkB, 0.7), gone: smooth(seg(t, T.gone, T.goneEnd + 0.2)), glow: 0.6 * hit(t, T.stick2, 0.25) });
    W.stickB.update(t, FOG_AT.clone().add(B_FROM), onFog(B_PIECE, 0.6), T.stick2 - STICK_RULE, T.stick2, 1 - smooth(seg(t, T.stick2 + 0.8, T.stick2 + 1.5)));
    W.stickB.group.visible = s === 'B';
    // ---- C: the hand reaches for its queen; the line gets there first
    const reach = easeOutBack(seg(t, T.you1 - C_LEAD, T.know1 + 0.2), 0.8);
    const tip = onChess(C_PIECE, 1.25);
    W.hand.group.position.copy(tip).add(V(HAND_REACH * (1 - reach) + 0.15, 0.25 + 1.2 * (1 - reach), 0.25));
    W.hand.group.rotation.set(0, -0.15, 0.22);
    W.hand.group.visible = s === 'C';
    const inkC = smooth(seg(t, T.allowed1 + 0.15, T.allowed1End + 0.3));
    W.chess.pieces.get(C_PIECE)?.set({ unInk: Math.min(inkC, 0.7) + 0.3 * smooth(seg(t, T.you2, T.game)), tipDir: -1.2, glow: 0.6 * hit(t, T.allowed1, 0.25) });
    W.stickC.update(t, C_FROM, onChess(C_PIECE, 0.8), T.allowed1 - 0.6, T.allowed1, 1);
    W.stickC.group.visible = s === 'C';
    const aheadA = smooth(seg(t, T.game - 0.2, T.on + 0.3));
    W.ahead.forEach((st, i) => {
      st.update(t, W.aheadFrom[i], V(0, 0.1, 0).add(W.aheadFrom[i].clone().normalize().multiplyScalar(4.6)), T.game - 0.4 - 0.02 * i, T.game - 0.39 - 0.02 * i, aheadA);
      st.group.visible = s === 'C' && aheadA > 0.01;
    });
    // ---- D: the question on the squares
    const s1 = [T.how1, T.was1, T.that1, T.allowedQ1];
    const s2 = [T.how2, T.was2, T.that2, T.allowedQ2];
    const lit = s2.map((w, i) => 0.15 * smooth(seg(t, s1[i] - 0.05, s1[i] + 0.12)) + 0.85 * smooth(seg(t, w, w + 0.1)) + 0.4 * hit(t, w, 0.25));
    W.how[0].update([lit[0], lit[1]], s === 'D' ? 1 : 0);
    W.how[1].update([lit[2]], s === 'D' ? 1 : 0);
    W.how[2].update([lit[3]], s === 'D' ? 1 : 0);
    W.how.forEach((h) => (h.group.visible = s === 'D'));
    const froms = [V(-14, 5, -12), V(14, 6, -14), V(-15, 4, 6), V(16, 5, 8)];
    const wordsAt = [W.how[0].wordAt(0), W.how[0].wordAt(1), W.how[1].wordAt(0), W.how[2].wordAt(0)];
    W.stickD.forEach((st, i) => {
      st.update(t, froms[i], wordsAt[i], s2[i] - 0.22, s2[i], 1 - smooth(seg(t, s2[i] + 0.5, s2[i] + 1.0)));
      st.group.visible = s === 'D';
    });
    // ---- E: the knight's dodge
    const kn = W.chess.pieces.get(E_FROM);
    if (kn) {
      kn.group.position.copy(knightPos(t));
      kn.set({ unInk: smooth(seg(t, landT() + 0.15, T.understand + 0.3)), tipDir: 2.4, glow: 0.7 * hit(t, landT(), 0.25), gone: smooth(seg(t, T.how3, T.allowedQ3End)) });
    }
    W.aimE.update(t, E_LINE_FROM, onChess(E_TO, 0.7), T.dodge - AIM_LEAD - 0.3, T.dodge - AIM_LEAD, 0.35 * (1 - smooth(seg(t, landT(), landT() + 0.3))));
    W.aimE.group.visible = s === 'E';
    W.stickE.update(t, E_LINE_FROM, onChess(E_TO, 0.7), landT() - 0.3, landT(), 1 - smooth(seg(t, landT() + 0.9, landT() + 1.6)));
    W.stickE.group.visible = s === 'E' || s === 'F';
    // ---- F: the pool of light closes on the empty square
    const close = smooth(seg(t, T.how3, T.t1));
    W.chess.spot.angle = lerp(0.42, 0.12, close);
    W.chess.spot.target.position.copy(sq(E_TO).multiplyScalar(close));
    W.fog.spot.intensity = s === 'B' ? 220 : 60;
    const cam = camFor(ctx, s, t);
    cin.shot(cam.pos, cam.tgt, { fov: cam.fov, focus: cam.focus, aperture: cam.ap });
    cin.grade.exposure = GRADE.exposure;
    cin.grade.vignette = GRADE.vignette;
    cin.grade.bloom = GRADE.bloom;
    cin.grade.grain = GRADE.grain;
    cin.scene.background = new THREE.Color('#040306');
  },

  shutter: (ctx, t) => (shotAt(t) === 'E' ? 0.3 : 0.5),

  hud(ctx, t) {
    const cin = ctx.cin;
    const c = cin.hud;
    const P = cin.portrait;
    const s = shotAt(t);
    const k = P ? 1.7 : 1.45;
    const tag = (p: THREE.Vector3, lx: number, ly: number, L: { label: string; sub: string }, a: number, col: string) => {
      const q = cin.project(p);
      if (q.visible) callout(c, q.x, q.y, 26, q.x + lx, q.y + ly, L.label, L.sub, a, col, k);
    };
    if (s === 'A') tag(onChess(A_PIECE, 1.5), P ? -60 : -200, P ? -170 : -120, CH2.safe, smooth(seg(t, T.t0 + 0.2, T.t0 + 0.6)) * (1 - smooth(seg(t, T.stick1 - 0.05, T.stick1 + 0.1))), PS.amateLight);
    if (s === 'B') tag(onFog(B_PIECE, 0.9), P ? 60 : 200, P ? -200 : -130, CH2.fog, smooth(seg(t, T.point2, T.point2 + 0.3)) * (1 - smooth(seg(t, T.goneEnd, T.goneEnd + 0.3))), PS.amateLight);
    if (s === 'C') {
      tag(onChess(C_PIECE, 1.4), P ? 80 : 220, P ? -220 : -150, CH2.move, smooth(seg(t, T.you1, T.you1 + 0.3)) * (1 - smooth(seg(t, T.allowed1 - 0.05, T.allowed1 + 0.1))), PS.amateLight);
      tag(onChess(C_PIECE, 0.8).lerp(C_FROM, 0.25), P ? -40 : -120, P ? 180 : 120, CH2.offBoard, smooth(seg(t, T.allowed1 + 0.1, T.allowed1 + 0.4)) * (1 - smooth(seg(t, T.game - 0.4, T.game - 0.1))), PS.lattice);
    }
    if (s === 'E') {
      tag(onChess(E_TO, 0.2), P ? 80 : 220, P ? -190 : -130, CH2.aimed, smooth(seg(t, T.dodge - AIM_LEAD, T.dodge - AIM_LEAD + 0.25)) * (1 - smooth(seg(t, landT(), landT() + 0.2))), PS.lattice);
    }
  },

  lyrics(ctx, t): LyricLook {
    const P = ctx.cin.portrait;
    const s = shotAt(t);
    if (s === 'D') return { ...VOICES, place: P ? 0.86 : 'low', mode: 'quiet', pulse: 0.6 };
    return { ...VOICES, place: P ? 0.84 : 'low', pulse: 0.8 };
  },
};
export default section;
