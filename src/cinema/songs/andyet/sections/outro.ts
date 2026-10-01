import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import { HUD, callout, frameMarks, mono } from '../../../hud.ts';
import { easeInOutCubic, hit, lerp, path, seg, smooth } from '../../../kit/anim.ts';
import {
  CANDLES,
  GODS,
  GT,
  SEAT_ANGLE,
  SQ,
  TRACK,
  attachGodTable,
  getGodTable,
  lerpCam,
  seatSurface,
  shoot,
  square2Pos,
  type CamPose,
  type GodId,
  type GodTable,
  type MaskPose,
} from '../../../heroes/godtable.ts';
import { Piece } from '../../../heroes/pieces.ts';
import { LightPlayer } from '../../../heroes/lightplayer.ts';
import { OUTRO, SHARED } from '../copy.ts';

/**
 * OUTRO (173.85–209.81) · "Said the AI". The exact mirror of the intro.
 * Book: Ch. 1's parable told again from the other seat. The hominid-god's
 * first line, "It's going to take me a few more moves, but I think I've got
 * this game in the bag", is now the machine's; and we are the gods in the
 * confused silence, peering at the board, trying to see what we missed.
 *
 * Shots (hits keyed to the aligned words, by text; fallbacks in FB):
 *  1 ember   173.85–~175.6  the ape-god's candle is out: its wick smokes, a last ember; past it the
 *                           dark table, only the board (gone cold blue) and the new player glow
 *  2 move    "It's going to take me a few more moves."  from the side, square to the slide: the new
 *                           player at frame right, its arm of light stretches across the board and slides
 *                           the AI piece off NOW, one square onto the bright spiral (lands on "moves");
 *                           readout MOVE 1
 *  3 bag     "But I think I've got this game in the bag."  low by the pieces on NOW; the hand of
 *                           light taps the board on "bag"; silence
 *  4 peer    184–~194.5  the confused silence, ours now: the human masks beside the old, dark god
 *                           masks (lowered in by the final chorus) lean in one after another and peer; the camera orbits low
 *                           round the AI piece under their gaze; readout WE PEER AT THE BOARD
 *  5 crane   ~194.5–207  a slow crane up and away: the whole table, the candles out, one blue
 *                           figure, the bright spiral climbing off the board; the end card
 *  6 said    "(Said the AI)"  the AI nameplate at the new player's seat lights; the ember dies; fade
 *
 * Words on screen: copy.ts OUTRO and SHARED.endCard. Edit map: ../EDIT.md.
 */

// ---------------------------------------------------------------- tuning (seconds)
/** fallbacks, used only if a word is missing from the timing (the aligned take's own values) */
const FB = { start: 173.854, its: 175.84, take: 176.28, moves: 177.42, but: 178.04, I: 181.48, bag: 183.64, said: 207.44, end: 209.81 };
/** shot 1 → 2 cut, this long before "It's" */
const MOVE_CUT_LEAD = 0.3;
/** the arm reaches for the piece from this long before "take"; it lets go over [moves + a, moves + b] */
const REACH_LEAD = 0.75;
const RELEASE = [0.15, 0.9] as const;
/** shot 2 → 3 cut, this long after "moves" */
const BAG_CUT_AFTER = 1.2;
/** the tap: the hand rises from "I" and comes down on "bag"; it withdraws over [bag + a, bag + b] */
const WITHDRAW = [0.5, 1.8] as const;
/** the confused silence: the human masks (lowered in by the final chorus) lean in one every LEAN_STEP from LEAN_FROM, peer from PEER_AT */
const LEAN_FROM = 185.6;
const LEAN_STEP = 1.27;
const LEAN_ORDER: GodId[] = ['whale', 'scorpion', 'bacteria', 'redwood', 'smallpox', 'tiger'];
const PEER_AT = 192.0;
/** the peer orbit: camera azimuth round the two pieces (radians; ~π/2 looks across them side by side) */
const PEER_AZ = [1.2, 2.0] as const;
/** in the peer and the crane the AI piece's own light is held down so its lattice reads (and the bloom with it) */
const AI_LIGHT_PEER = 0.6;
const BLOOM_PEER = 0.6;
/** the orbit runs until CRANE_AT, then the crane up and away until the end card */
const ORBIT_LEAD = 0.45;
const CRANE_AT = 194.5;
/** the end card fades in over [END_CARD_AT, +1.2] */
const END_CARD_AT = 201.5;
/** the nameplate lights and the ember dies from "(Said" ; the frame fades to black over [end - a, end - b] */
const FADE = [1.4, 0.1] as const;
/** E's bridge leaves these: the player's scale, the pieces' scale and their spots beside NOW */
const PLAYER_SCALE = 1.93;
const PIECE_SCALE = 0.55;
/** the AI piece grows a size on every flip of the final chorus (C's ch3 ends it here) */
const AI_SCALE = 0.92;
const APE_AT = new THREE.Vector3(-0.17, 0, 0.05);
const AI_AT = new THREE.Vector3(0.16, 0, -0.02);
const CHER = new THREE.Color(0.24, 0.48, 1.0);
/** the move is shot from this side of the table (θ), square to the slide */
const MOVE_AZ = 5.25;
/** the grade */
const GRADE = { exposure: 1.3, bloom: 0.46, halation: 0.3, vignette: 0.55, grain: 0.06, contrast: 1.08, lift: [0.0015, 0.002, 0.004] as [number, number, number] };

// ---------------------------------------------------------------- word times
const norm = (s: string) => s.toLowerCase().replace(/[^a-z']/g, '');
type T = typeof FB;
function timesFor(ctx: SectionCtx): T {
  const lines = ctx.clock.linesIn('outro');
  const line = (start: string) => lines.find((l) => norm(l.words[0]?.text ?? '') === start);
  const w = (l: ReturnType<typeof line>, word: string, fb: number) => l?.words.find((x) => norm(x.text) === word)?.t0 ?? fb;
  const l1 = line("it's");
  const l2 = line('but');
  const l3 = line('said');
  const [start, end] = ctx.clock.range('outro');
  return {
    start: start ?? FB.start,
    its: w(l1, "it's", FB.its),
    take: w(l1, 'take', FB.take),
    moves: w(l1, 'moves', FB.moves),
    but: w(l2, 'but', FB.but),
    I: w(l2, 'i', FB.I),
    bag: w(l2, 'bag', FB.bag),
    said: w(l3, 'said', FB.said),
    end: end ?? FB.end,
  };
}

// ---------------------------------------------------------------- state
let gt: GodTable | null = null;
let TT: T | null = null;
let lp: LightPlayer | null = null;
let ai: Piece | null = null;
let ape: Piece | null = null;
const aiEmit: { c: THREE.Color; base: THREE.Color }[] = [];
const NOW = TRACK[SQ.now].p.clone().setY(GT.tileY);

type Shot = 'ember' | 'move' | 'bag' | 'peer' | 'crane';
function shotAt(T: T, t: number): Shot {
  if (t < T.its - MOVE_CUT_LEAD) return 'ember';
  if (t < T.moves + BAG_CUT_AFTER) return 'move';
  if (t < T.bag + ORBIT_LEAD) return 'bag';
  if (t < CRANE_AT) return 'peer';
  return 'crane';
}

/** where the AI piece stands: beside NOW, then slid onto the bright spiral's first square */
function aiPos(T: T, t: number) {
  const from = NOW.clone().add(AI_AT);
  const to = square2Pos(1);
  const u = easeInOutCubic(seg(t, T.take, T.moves));
  return from.lerp(to, u);
}

// ---------------------------------------------------------------- the player's arm
function armAt(T: T, t: number) {
  const h = (ai?.height ?? 0.62) * AI_SCALE;
  const piece = aiPos(T, t);
  const grip = piece.clone().add(new THREE.Vector3(0, h * 0.74, 0));
  // reach in, pinch, slide, let go
  const reach = easeInOutCubic(seg(t, T.take - REACH_LEAD, T.take - 0.05));
  const rel = easeInOutCubic(seg(t, T.moves + RELEASE[0], T.moves + RELEASE[1]));
  let amt = reach * (1 - rel);
  let target = grip.clone().add(new THREE.Vector3(0, 0.12 * rel, 0));
  let gripAmt = 0.2 + 0.5 * reach * (1 - rel);
  // "...in the bag": the hand rises from "I", taps the board beside the piece on "bag", withdraws
  const up = smooth(seg(t, T.I - 0.2, T.I + 0.6));
  if (up > 0) {
    const tapAt = square2Pos(1).add(new THREE.Vector3(0.2, 0, 0.16)).setY(GT.topY + 0.02);
    const down = seg(t, T.bag - 0.14, T.bag);
    const reb = t > T.bag ? 0.05 * Math.exp(-(t - T.bag) / 0.09) * Math.abs(Math.sin((t - T.bag) * 30)) : 0;
    const hgt = t < T.bag ? 0.22 * (1 - down * down) : reb;
    const out = easeInOutCubic(seg(t, T.bag + WITHDRAW[0], T.bag + WITHDRAW[1]));
    target = tapAt.clone().add(new THREE.Vector3(0, hgt, 0));
    amt = Math.max(amt, up * (1 - out));
    gripAmt = 0.15;
  }
  return { target, amt, grip: gripAmt };
}

// ---------------------------------------------------------------- masks
function humanPoses(T: T, t: number) {
  const out: Partial<Record<GodId, MaskPose & { show?: number }>> = {};
  GODS.forEach((g, k) => {
    const li = LEAN_ORDER.indexOf(g);
    // the final chorus lowered them in ("Now we're the gods who laugh"): they're already there
    const show = 1;
    void k;
    const lean = easeInOutCubic(seg(t, LEAN_FROM + li * LEAN_STEP, LEAN_FROM + li * LEAN_STEP + 1.6));
    const peer = smooth(seg(t, PEER_AT + li * 0.12, PEER_AT + li * 0.12 + 1.4));
    out[g] = { show, lean, peer, light: 1 + 0.5 * lean, turnTo: square2Pos(1), turn: 0.7 * lean };
  });
  return out;
}

// ---------------------------------------------------------------- camera
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const pose = (pos: THREE.Vector3, tgt: THREE.Vector3, fov: number, aperture: number, focus?: number): CamPose => ({ pos, tgt, fov, aperture, focus: focus ?? pos.distanceTo(tgt) });
const ATN = SEAT_ANGLE.new;
const at = (th: number, r: number, y: number) => V(Math.sin(th) * r, y, Math.cos(th) * r);

function camera(T: T, t: number, P: boolean): CamPose {
  const sh = shotAt(T, t);
  const wick = CANDLES.find((c) => c.kind === 'ape')!.pos.clone();
  const seat = seatSurface('new').pos;
  if (sh === 'ember') {
    // the ape-god's wick, smoking; past it the new player; focus racks from the wick to the player
    const u = smooth(seg(t, T.start, T.its - MOVE_CUT_LEAD));
    const fig = seat.clone().add(V(0, 0.9, 0));
    const pos = wick.clone().add(P ? V(-0.62 - 0.1 * u, 0.1 + 0.06 * u, 0.12 + 0.1 * u) : V(-0.6 - 0.12 * u, 0.08 + 0.07 * u, 0.02 + 0.1 * u));
    const tgt = wick.clone().lerp(fig, 0.3 + 0.25 * u).add(V(0, 0.02, 0));
    const rack = smooth(seg(t, T.start + 0.5, T.start + 1.4));
    const focus = lerp(pos.distanceTo(wick), pos.distanceTo(fig), rack);
    return pose(pos, tgt, P ? 58 : 46, 0.014, focus);
  }
  if (sh === 'move') {
    // from the side, square to the slide: the figure of light at frame right, its arm of light stretching
    // left across the board, the AI piece crossing the frame from NOW onto the bright spiral
    const u = smooth(seg(t, T.its - MOVE_CUT_LEAD, T.moves + BAG_CUT_AFTER));
    const pos = P ? at(MOVE_AZ - 0.08, 4.4 - 0.3 * u, 1.35 - 0.1 * u) : at(MOVE_AZ, 3.4 - 0.25 * u, 1.0 - 0.08 * u);
    const tgt = P ? V(0.45, 0.32, 0.55) : V(0.55 - 0.1 * u, 0.3, 0.3);
    return pose(pos, tgt, P ? 56 : 44, 0.016, pos.distanceTo(aiPos(T, t)));
  }
  if (sh === 'bag') {
    // low by the pieces on NOW, the figure of light beyond them
    const u = smooth(seg(t, T.moves + BAG_CUT_AFTER, T.bag + ORBIT_LEAD));
    const p = square2Pos(1);
    const dir = seat.clone().sub(p).setY(0).normalize();
    const side = V(-dir.z, 0, dir.x);
    const pos = p.clone().addScaledVector(dir, -(P ? 2.2 : 1.85) + 0.12 * u).addScaledVector(side, 0.55 - 0.1 * u).setY(0.5 + 0.04 * u);
    const tgt = p.clone().addScaledVector(dir, 1.7).setY(0.55);
    return pose(pos, tgt, P ? 54 : 40, 0.018, pos.distanceTo(p) + 0.1);
  }
  // the confused silence, ours: a low orbit round the two pieces side by side (the AI piece on the bright
  // spiral, the small human left on NOW), the human masks leaning in behind them; both pieces stay in focus
  const pair = square2Pos(1).add(NOW.clone().add(APE_AT)).multiplyScalar(0.5);
  const orbit = (tt: number) => {
    const u = smooth(seg(tt, T.bag + ORBIT_LEAD, CRANE_AT));
    const az = lerp(PEER_AZ[0], PEER_AZ[1], u);
    const R = P ? 1.75 : 1.95;
    const pos = pair.clone().add(V(Math.sin(az) * R, P ? lerp(0.34, 0.42, u) : lerp(0.46, 0.52, u), Math.cos(az) * R));
    const tgt = pair.clone().add(V(-Math.sin(az) * 3.5, P ? lerp(1.0, 1.15, u) : lerp(0.72, 0.82, u), -Math.cos(az) * 3.5));
    return pose(pos, tgt, P ? 58 : 50, 0.006, R + 0.05);
  };
  if (sh === 'peer') return orbit(t);
  // crane up and away behind the new player's seat (the mirror of the intro's wide behind the ape-god's):
  // its back of light in the foreground, its nameplate, the table, the human masks across it peering in
  const u = easeInOutCubic(seg(t, CRANE_AT, T.said + 0.8));
  const a = orbit(CRANE_AT);
  const mid = pose(at(ATN - 0.02, 4.8, 2.3), V(-0.3, 0.7, -0.9), P ? 54 : 44, 0.016);
  const far = P ? pose(at(ATN - 0.12, 8.4, 4.6), V(-0.6, 0.15, -1.0), 54, 0.012) : pose(at(ATN - 0.2, 6.9, 3.7), V(-0.7, 0.25, -1.0), 48, 0.014);
  const c = u < 0.35 ? lerpCam(a, mid, smooth(u / 0.35)) : lerpCam(mid, far, smooth((u - 0.35) / 0.65));
  // keep drifting away after "said"
  c.pos.addScaledVector(at(ATN, 1, 0.5).normalize(), 0.18 * Math.max(0, t - T.said));
  return c;
}

// ---------------------------------------------------------------- the section
const section: CinemaSection = {
  async setup(ctx) {
    TT = timesFor(ctx);
    gt = await getGodTable(ctx);
    lp = new LightPlayer(ctx.cin.lensUniforms);
    lp.group.scale.setScalar(PLAYER_SCALE);
    ctx.group.add(lp.group);
    ai = new Piece('ai');
    ape = new Piece('ape');
    ai.group.scale.setScalar(AI_SCALE);
    // remember the AI piece's emissive colours so a shot can turn its light down (pieces.ts has no such param)
    ai.group.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | undefined;
      if (!m) return;
      if ((m as THREE.ShaderMaterial).uniforms?.uCol?.value instanceof THREE.Color) {
        const c = (m as THREE.ShaderMaterial).uniforms.uCol.value as THREE.Color;
        aiEmit.push({ c, base: c.clone() });
      } else if (m instanceof THREE.MeshBasicMaterial) aiEmit.push({ c: m.color, base: m.color.clone() });
    });
    ape.group.scale.setScalar(PIECE_SCALE);
    ctx.group.add(ai.group, ape.group);
  },

  samples: (ctx, t) => (t < 175.6 ? 16 : 12),

  update(ctx, sub) {
    const T = TT;
    if (!gt || !T || !lp || !ai || !ape) return;
    attachGodTable(gt, ctx);
    const cin = ctx.cin;
    const t = sub.t;
    const P = cin.portrait;
    // ---- the player of light at its chair, and its arm
    const s = seatSurface('new');
    lp.group.position.copy(s.pos);
    lp.group.rotation.y = s.yaw;
    const arm = armAt(T, t);
    const said = smooth(seg(t, T.said - 0.05, T.said + 0.6));
    lp.update({
      t,
      reveal: 1,
      glow: 1 + 0.25 * said,
      pulse: 0.9 * hit(t, T.moves, 0.3) + 0.7 * hit(t, T.bag, 0.25) + 0.5 * hit(t, T.said, 0.6),
      lean: 0.1 + 0.18 * arm.amt,
      headPitch: 0.4,
      look: aiPos(T, t),
      lookAmt: 0.8,
      armR: { target: arm.target, amt: arm.amt, wrist: 0.95, grip: arm.grip },
    } as Parameters<LightPlayer['update']>[0]);
    // ---- the pieces
    ape.group.position.copy(NOW).add(APE_AT).setY(GT.tileY);
    ape.group.rotation.y = Math.PI * 0.85;
    ape.update({ evolve: 1, time: t, glow: 0.08 });
    ai.group.position.copy(aiPos(T, t));
    ai.group.rotation.y = ATN + Math.PI;
    ai.update({ grow: 1, time: t, glow: 0.18 + 0.5 * hit(t, T.moves, 0.5) + 0.3 * hit(t, T.bag, 0.4) });
    const sh = shotAt(T, t);
    const aiK = sh === 'peer' || sh === 'crane' ? AI_LIGHT_PEER : 1;
    for (const e of aiEmit) e.c.copy(e.base).multiplyScalar(aiK);
    // ---- the table: candles out, smoke, the last ember, the board cold, the bright spiral lit
    const head = lp.head();
    const masks: Partial<Record<GodId, MaskPose>> = {};
    for (const g of GODS) masks[g] = { light: 0, glow: 0 };
    gt.update({
      t,
      hall: 0.55,
      moonShaft: 0.35,
      candles: 0,
      gutter: 1,
      smoke: 1 - 0.6 * smooth(seg(t, T.start, T.said)),
      // the ape-god's wick smokes hardest; the rest are thin threads
      smokeOf: (c) => (c.kind === 'ape' ? 1 : 0.45),
      ember: (0.85 + 0.15 * Math.sin(t * 2.3)) * (1 - smooth(seg(t, T.said, T.said + 1.2))),
      board: 0.85,
      boardCold: 0.85,
      track: 1,
      track2: 1,
      track2Light: (i) => (i === 1 ? 0.9 * hit(t, T.moves, 0.6) + 0.35 * smooth(seg(t, T.moves, T.moves + 0.3)) + 0.5 * hit(t, T.bag, 0.4) : 0),
      masks,
      humans: humanPoses(T, t),
      plates: { new: said },
      newChair: 1,
      newChairGlow: 0.6 + 0.4 * said,
      lights: [
        { pos: head.clone().add(new THREE.Vector3(0, 0.1, 0)), color: CHER, power: 0.7 + 0.3 * said, range: 2.4 },
        { pos: aiPos(T, t).add(new THREE.Vector3(0, 0.35, 0)), color: CHER, power: (0.35 + 0.5 * hit(t, T.moves, 0.5)) * aiK, range: 1.4 },
      ],
      shadows: [
        { x: NOW.x + APE_AT.x, z: NOW.z + APE_AT.z, r: 0.13, k: 0.4 },
        { x: aiPos(T, t).x, z: aiPos(T, t).z, r: 0.14, k: 0.4 },
      ],
    });
    // ---- camera
    shoot(cin, camera(T, t, P));
    cin.scene.background = new THREE.Color(0x010203);
    // ---- grade
    const G = cin.grade;
    G.exposure = GRADE.exposure;
    G.bloom = (GRADE.bloom + 0.12 * hit(t, T.moves, 0.5)) * (aiK < 1 ? BLOOM_PEER : 1);
    G.halation = GRADE.halation;
    G.vignette = GRADE.vignette;
    G.grain = GRADE.grain;
    G.contrast = GRADE.contrast;
    G.lift = GRADE.lift;
    G.saturation = 0.95;
    G.fade = smooth(seg(t, T.end - FADE[0], T.end - FADE[1]));
  },

  hud(ctx, t) {
    const T = TT;
    if (!T || !gt) return;
    const cin = ctx.cin;
    const c = cin.hud;
    const g = cin.glow;
    const P = cin.portrait;
    const sh = shotAt(T, t);
    const pad = 64;
    const fadeOut = 1 - seg(t, T.end - FADE[0], T.end - FADE[1]);
    frameMarks(c, cin.W, cin.H, 0.4 * fadeOut);
    const read = (label: string, sub: string, a: number, col: string) => {
      if (a <= 0.01) return;
      c.save();
      c.globalAlpha = a;
      mono(c, P ? 15 : 13, 500);
      c.fillStyle = col;
      c.fillText(label, pad, pad + 14);
      mono(c, P ? 13 : 12, 400);
      c.fillStyle = HUD.dim;
      c.fillText(sub, pad, pad + 38);
      c.restore();
    };
    // MOVE 1 (mirror of the intro's)
    if (sh === 'move') read(OUTRO.move.label, OUTRO.move.sub, smooth(seg(t, T.moves, T.moves + 0.3)), HUD.blue);
    // the confused silence, ours
    if (sh === 'peer' || sh === 'crane') read(OUTRO.silence.label, OUTRO.silence.sub, smooth(seg(t, LEAN_FROM, LEAN_FROM + 0.9)) * (1 - smooth(seg(t, END_CARD_AT - 1.5, END_CARD_AT - 0.5))), HUD.bone);
    // "(Said the AI)": a callout on the new player as its nameplate lights
    if (t > T.said - 0.1 && lp) {
      const a = smooth(seg(t, T.said, T.said + 0.4)) * fadeOut;
      const pp = cin.project(lp.head());
      if (pp.visible && a > 0.01) {
        const lx = P ? Math.min(pp.x + 120, cin.W - 330) : pp.x + 180;
        const ly = P ? pp.y - 160 : pp.y - 110;
        callout(c, pp.x, pp.y, 16, lx, ly, OUTRO.plate.label, OUTRO.plate.sub, a, HUD.blue, 1.3);
      }
    }
    // the end card
    const aE = smooth(seg(t, END_CARD_AT, END_CARD_AT + 1.2)) * fadeOut;
    if (aE > 0.01) {
      const ls = (cx: CanvasRenderingContext2D, px: number) => ((cx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${px}px`);
      const big = P ? 24 : 26;
      const y = cin.H - pad - (P ? 120 : 34);
      const ty = y - (P ? 34 : 26);
      c.save();
      c.globalAlpha = aE;
      c.textAlign = 'center';
      c.font = `500 ${big}px "Martian Mono"`;
      ls(c, P ? 4 : 6);
      c.fillStyle = HUD.bone;
      c.fillText(SHARED.endCard.title, cin.W / 2, ty);
      ls(c, 1);
      mono(c, P ? 10 : 11, 400);
      c.fillStyle = HUD.dim;
      if (P) {
        const [a1, a2] = SHARED.endCard.sub.split(' · ');
        c.fillText(a1 ?? SHARED.endCard.sub, cin.W / 2, y + 4);
        if (a2) c.fillText(a2, cin.W / 2, y + 24);
      } else c.fillText(SHARED.endCard.sub, cin.W / 2, y + 6);
      ls(c, 0);
      const rw = (P ? 360 : 520) * easeInOutCubic(seg(t, END_CARD_AT + 0.4, END_CARD_AT + 1.6));
      const ry = ty - big - 14;
      c.strokeStyle = HUD.faint;
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(cin.W / 2 - rw / 2, ry);
      c.lineTo(cin.W / 2 + rw / 2, ry);
      c.stroke();
      c.restore();
      g.save();
      g.globalAlpha = aE * 0.25;
      g.textAlign = 'center';
      g.font = `500 ${big}px "Martian Mono"`;
      ls(g, P ? 4 : 6);
      g.fillStyle = '#9FC0FF';
      g.fillText(SHARED.endCard.title, cin.W / 2, ty);
      ls(g, 0);
      g.restore();
    }
  },

  lyrics(ctx, t) {
    const T = TT;
    const P = ctx.cin.portrait;
    if (!T) return { font: 'mono', theme: 'blue' };
    // the AI: robot mono in Cherenkov blue; "(Said the AI)": a red whisper above the end card
    if (t > T.said - 1.0) return { font: 'mono', theme: 'red', place: P ? 0.6 : 0.62, scale: 1.0 };
    return { font: 'mono', theme: 'blue', place: P ? 0.84 : 0.87, scale: 1.08, width: P ? 0.9 : 0.8 };
  },
};
export default section;
