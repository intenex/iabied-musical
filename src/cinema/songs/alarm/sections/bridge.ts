import * as THREE from 'three';
import type { CinemaSection } from '../../../song.ts';
import { REEL } from '../look.ts';
import { SHARED, D_BRIDGE } from '../copy.ts';
import { seg, clamp01, lerp } from '../../../kit/anim.ts';
import { minJerk, move } from '../../../kit/motion.ts';
import { FilmStock, loadFilmFonts, type FilmLook } from '../../../heroes/al-film.ts';
import { House } from '../../../heroes/al-house.ts';
import { pressReady } from '../../../heroes/al-press.ts';
import { dTimes, type DTimes } from './d-time.ts';
import {
  Cartoon, engineer, design, envelope, balloon, bottle, bloom, rocket, galaxy, sea, liner, lifeboat, star, morph, xf, circle,
  AL_SLATE, type Stroke,
} from './d-cartoon.ts';
import { DarkHouse } from './d-darkhouse.ts';

/**
 * BRIDGE (builder D): A TEENY-TONE CARTOON, then the film burns. docs/storyboard-16.md › BRIDGE; words in
 * copy.ts › D_BRIDGE (+ SHARED.facts.sinclair, lifeboats); word times in d-time.ts; the drawings and the
 * cartoon's renderer in d-cartoon.ts; the dark house in d-darkhouse.ts.
 *
 * The cartoon is a white pen line on black (a negative print of a pen drawing), boiling 12 times a second, each
 * drawing turning into the next. Every beat keys to a sung word:
 *   TITLE      bridgeOn → "It's"          A TEENY-TONE CARTOON, lettered by hand
 *   ENGINEER   "It's" → "When"            an engineer at his drafting board, drawn on as we watch; he works happily
 *   SALARY     "When" → "And"             his pay envelope floats in and slides over his eyes on "salary"; he keeps
 *                                           drawing blind; — UPTON SINCLAIR, NOVELIST
 *   DREAM      "And" → "To"               the envelope turns into a thought balloon; on "builds AI" his design glows;
 *                                           on "dream" he looks up and the balloon fills the screen
 *   CURE/STARS/SEE "To" → "We"            a medicine bottle that blooms ("cure", "sick"), becomes a rocket climbing
 *                                           among stars ("reach the stars"), whose trail curls into a galaxy with
 *                                           cities on its arms ("see what we could be"). Tender, never sarcastic
 *   SHIPS      "We" → "But"               the galaxy becomes the sea and the Titanic, going down on "sinking"; a
 *                                           second ship sails in; on "lifeboats" boats pop in all along her deck;
 *                                           AFTER THE TITANIC: LIFEBOATS FOR EVERYONE ABOARD (1914)
 *   ONE SHIP   "But" → "no"               stop-time: one ship, alone; AI lettered on her bow on "AI"
 *   BURN       "no" → BURN_END            the film stops in the gate on "no"; it blisters on "second" and burns
 *                                           through on "ship" (A's gate burn), the lamp's white, then dark
 *   DARK HOUSE BURN_END → finalOn         the dark house: the dead screen, smoke curling out of the booth port and
 *                                           through where the beam was, the red EXIT signs (hand to al-e at 173.98)
 */

// ---------------------------------------------------------------- tweakables
/** the engineer is drawn on over this long from "It's" */
const DRAW_ON = 1.3;
/** the envelope floats in from this long before "salary" and covers his eyes this long after it */
const ENV_IN = 0.75;
const ENV_ON = 0.12;
/** the Sinclair credit shows from "salary" + this, until "And" */
const SINCLAIR_AFTER = 0.35;
/** the Sinclair credit's box in 16:9 (chalk units, as c.text takes it): over the left half, clear of the cartoon's
 *  hanging lamp (centred, it ran across the lamp and its cord, 154-156); 9:16 keeps its centred box */
const SINCLAIR_BOX_L = { x: -1.7, y: AL_SLATE ? 0.74 : 0.78, w: 1.8, h: 0.14 };
/** the dream balloon fills the frame over this long from "dream" */
const BALLOON_FILL = 0.9;
/** the bottle draws on over this long from "cure"; flowers bloom from "sick" over BLOOM s */
const BOTTLE_DRAW = 0.45;
const BLOOM = 0.55;
/** the bottle becomes the rocket over this long before "reach" … the rocket climbs until "see" */
const TO_ROCKET = 0.32;
/** the rocket's trail becomes the galaxy from "see" − this */
const TO_GALAXY = 0.25;
/** the galaxy becomes the sea and the Titanic from "We" − this, over SEA_IN s */
const TO_SEA = 0.15;
const SEA_IN = 0.55;
/** the Titanic sinks from "sinking" over SINK s */
const SINK = 1.25;
/** the second ship sails in from "build" − SAIL_LEAD over SAIL s; lifeboats pop from "lifeboats", one every POP s */
const SAIL_LEAD = 0.5;
const SAIL = 0.85;
const POP = 0.05;
/** the lifeboats caption from "lifeboats" + this until "But" − 0.1 */
const CAPTION_AFTER = 0.25;
/** the liner becomes the one ship from "But" − this */
const TO_ONE = 0.3;
/** the burn: blister from "second" − this; the holes reach BURN_PEAK by "ship" + BURN_THROUGH; the lamp dies by BURN_END */
const BLISTER_LEAD = 0.05;
const BURN_THROUGH = 0.25;
const BURN_END_AFTER_SHIP = 0.42;
/** (r3) how far the holes spread (0..1 of the film stock's full burn-through): r2 ran to 1, a full frame of pure white
 *  for half a second (172.0–172.55) that read as a blank flash at phone brightness; at 0.5 the blistered, charred film
 *  and its glowing edges stay round the frame's rim, so it reads as the film burning in the gate with the lamp
 *  behind it */
const BURN_PEAK = 0.5;
/** (r3) the lamp seen through the holes: its brightness (0..1 of the stock's white-hot lamp; r2 1 = clipped white) and
 *  when the projectionist kills it: it holds from "ship" until LAMP.hold after it, then goes out by BURN_END. r2 kept
 *  it full and faded the whole picture's exposure over the last 0.12 s instead, so the cut to the dark house landed
 *  on a mid-grey frame (the one-frame grey "blend" at 172.667); now the frames before the cut are dark and the cut
 *  is clean */
const LAMP = { peak: 0.42, hold: 0.1 };
/** (sweep 8) the bottle's and the rocket's size in the dream (0.9 left them specks in the big balloon) */
const DREAM_SIZE = { land: { bottle: 1.35, rocket: 1.25 }, port: { bottle: 1.15, rocket: 1.05 } };
/** (r3, mv-1516z) where the engineer sits while he dreams (drawing units; his drawing shrunk to `s`). r2 had him at
 *  (-0.62, -0.95) in 9:16, his stool cut by the frame's left edge and his feet on the read-along's panel; now he sits
 *  whole inside the frame, above the panel. 16:9 is as r2 (lifting him there put the galaxy's arm through his board) */
const CORNER = { s: 0.42, land: { x: -1.05, y: -0.62 }, port: { x: -0.52, y: AL_SLATE ? -0.68 : -0.76 } };
/** (mv7 w11) THE SHIPS in each aspect (drawing units): the sea line `seaY`, the liners' scale `s`, where the Titanic
 *  rides (`titanicX`) and where the second ship comes to rest (`shipX`), how deep the Titanic sinks (`sink`) and the
 *  1914 caption's top `capY`, how far left of the frame the second ship starts (`enter`), a lifeboat's size × the
 *  ship's (`boat`: 1.0, was 1.15, when the ten overlapped into a chain with their davits crossed). 9:16 was a thin band (s 0.84, the lifeboats a few px tall on a phone): now the ships
 *  fill the width, bow to aft funnel (the stern runs off the left edge), the boat deck and the lifeboats popping on
 *  are big, and the caption sits in the top band above them */
const SHIPS = {
  land: { seaY: -0.5, s: 1.15, titanicX: -0.1, shipX: 0.05, sink: 0.62, capY: 0.72, enter: 1.0, boat: 1.0 },
  port: { seaY: -0.32, s: 1.38, titanicX: -0.16, shipX: -0.16, sink: 1.02, capY: 1.0, enter: 1.5, boat: 1.0 },
};

/** (sweep 10, round 6; d-cartoon.ts SLATE; each `was` is the value under `?alslate=0`) what moved to sit on the slate:
 *  - `balloon`: the dream balloon at full size, per aspect (drawing units: its centre's y and its radii). Its top
 *    ran off the frame; it now sits whole on the board, between the rails (and CORNER.port.y lifts the little
 *    engineer off the bottom rail: it was -0.76);
 *  - `capY`: the 1914 caption's top in 16:9, clear of the top rail's shadow;
 *  - `aiBoard`: "AI" lettered on his drawing board as "AI" is sung (the critic's clarity note: the spoked circle was
 *    never named), over `aiIn` s; it stays on the board through the dream. The box is in the engineer's own units
 *    (the board's top-left corner, clear of the diagram); the word is copy.ts > D_BRIDGE.ai;
 *  - `one`: 16:9, the one ship of "But with AI" grows to this scale (and to x `oneX`) as the lifeboats go, over
 *    `oneIn` s from "But" - TO_ONE, so the AI on her bow reads (it was 1.15: the letters about 50 px tall at 1080
 *    lines). 9:16 already fills its width */
/** (r6) the cartoon's print on the slate: a pale sepia bath (the slate has mid-tones now, and a bare grey print cut
 *  cold against the amber and sepia reels on either side of it). `{ tint: 'none', amt: 1 }` = before */
const PRINT: { tint: 'sepia' | 'amber' | 'none'; amt: number } = AL_SLATE ? { tint: 'sepia', amt: 0.55 } : { tint: 'none', amt: 1 };
const ON_SLATE = {
  balloon: { land: AL_SLATE ? { y: 0.04, rx: 1.45, ry: 0.86 } : { y: 0.1, rx: 1.45, ry: 0.95 }, port: AL_SLATE ? { y: 0.12, rx: 1.15, ry: 1.1 } : { y: 0.15, rx: 1.15, ry: 1.25 } },
  capY: AL_SLATE ? 0.67 : 0.72,
  aiBoard: AL_SLATE ? { x: -0.07, y: 0.29, w: 0.23, h: 0.15, aiIn: 0.25 } : null,
  one: AL_SLATE ? { s: 1.78, oneX: -0.06, oneIn: 0.6 } : null,
};

let T: DTimes;
let film: FilmStock;
let cart: Cartoon;
let dark: DarkHouse;
let tBurnEnd = 0;

/** the whole cartoon at time t (prepare): what's on the drawing and how far each part is drawn */
function drawCartoon(t: number, portrait: boolean) {
  const c = cart;
  const E = c.extent();
  const B = D_BRIDGE;
  const id = 'alarm/bridge';
  // ---- TITLE
  if (t < T.its - 0.1) {
    const k = clamp01((t - T.bridgeOn) / 0.9);
    c.text(B.title[0], { x: portrait ? -0.92 : -1.1, y: 0.0, w: portrait ? 1.84 : 2.2, h: portrait ? 0.62 : 0.5 }, { id: `${id}/title`, family: 'Big Shoulders Display', weight: 900, upper: true, outline: true, alpha: Math.min(1, k * 2.5), maxLines: portrait ? 2 : 1, tracking: 0.06 });
    c.text(B.title[1], { x: -0.85, y: -0.32, w: 1.7, h: 0.2 }, { id: `${id}/title2`, family: 'Fraunces', weight: 500, italic: true, alpha: clamp01(k * 2.5 - 0.6) });
    c.stroke([{ pts: [[-0.75, -0.06], [-0.2, -0.08], [0.3, -0.05], [0.75, -0.07]] }], { draw: clamp01(k * 2 - 0.3) });
    return;
  }
  // ---- the scene's beats
  const arm = t * 1.0;
  const look = minJerk(seg(t, T.dream - 0.35, T.dream + 0.1));
  const blind = t >= T.salary + ENV_ON - 0.05 && t < T.and6 + 0.1;
  const fill = minJerk(seg(t, T.dream, T.dream + BALLOON_FILL));
  const toSea = minJerk(seg(t, T.we8 - TO_SEA, T.we8 - TO_SEA + SEA_IN));
  // the engineer and his board (he shrinks into the corner as the dream fills the screen; gone at the sea)
  if (toSea < 1) {
    const s = lerp(1, CORNER.s, fill);
    const cn = portrait ? CORNER.port : CORNER.land;
    const ox = lerp(0, cn.x, fill), oy = lerp(0, cn.y, fill);
    let man = xf(engineer({ look, arm, blind }), { s, x: ox, y: oy });
    const des = xf(design(), { s, x: ox, y: oy });
    const drawK = clamp01((t - T.its + 0.1) / DRAW_ON);
    const a = 1 - toSea;
    c.stroke(man, { draw: drawK, stagger: drawK < 1, alpha: a, seed: 1 });
    // his design on the board glows (a second, brighter pass) on "builds AI"; on "dream" its lines lift away
    const lift = minJerk(seg(t, T.dream - 0.1, T.dream + 0.7));
    const glow = Math.exp(-Math.max(0, t - T.aiB) / 0.5) * (t >= T.aiB ? 1 : 0);
    if (lift < 1) c.stroke(xf(des, { y: lift * 0.9, s: 1 }), { draw: clamp01((t - T.its - 0.5) / 0.8), alpha: a * (1 - lift), seed: 2, w: 1 + glow * 0.8 });
    // (r6) what he is building, lettered on his board as "AI" is sung; it stays there while he dreams
    const AB = ON_SLATE.aiBoard;
    if (AB && t >= T.aiB) c.text(B.ai, { x: AB.x * s + ox, y: AB.y * s + oy, w: AB.w * s, h: AB.h * s }, { id: `${id}/ai-board`, family: 'Big Shoulders Display', weight: 900, upper: true, alpha: a * clamp01((t - T.aiB) / AB.aiIn) });
    // the envelope: floats in, slides over his eyes on "salary", stays; on "And" it lifts and becomes the balloon
    const inK = minJerk(seg(t, T.salary - ENV_IN, T.salary + ENV_ON));
    const toBalloon = minJerk(seg(t, T.and6 - 0.05, T.and6 + 0.7));
    if (t > T.salary - ENV_IN && toBalloon < 1) {
      const hx = -0.47 * s + ox, hy = 0.355 * s + oy;
      const ex = lerp(1.35, hx + 0.02, inK), ey = lerp(0.55, hy, inK) + Math.sin(t * 5) * 0.02 * (1 - inK);
      const env = envelope(ex, ey, 0.34 * s, 0.13 * s, lerp(0.6, -0.08, inK));
      const bal = balloon(-0.2 * s + ox, 0.82 * s + oy, 0.42 * s, 0.24 * s, -0.4 * s + ox, 0.5 * s + oy, s);
      c.stroke(morph(env, bal, toBalloon), { seed: 3 });
      if (toBalloon < 0.3) c.text(B.pay, { x: ex - 0.12 * s, y: ey - 0.045 * s, w: 0.24 * s, h: 0.09 * s }, { id: `${id}/pay`, family: 'Big Shoulders Display', weight: 900, upper: true, alpha: 1 - toBalloon / 0.3 });
    }
    // the balloon (after the envelope became it) grows to fill the screen on "dream"
    if (toBalloon >= 1 && toSea < 1) {
      const BL = portrait ? ON_SLATE.balloon.port : ON_SLATE.balloon.land;
      const bx = lerp(-0.2 * s + ox, 0.1, fill), by = lerp(0.82 * s + oy, BL.y, fill);
      const rx = lerp(0.42 * s, BL.rx, fill), ry = lerp(0.24 * s, BL.ry, fill);
      c.stroke(balloon(bx, by, rx, ry, ox - 0.2 * s, oy + 0.5 * s, s), { alpha: 1 - toSea, seed: 3 });
      // the lines that lifted off the board float up into it
      if (lift > 0 && fill < 1) c.stroke(xf(des, { y: lift * 0.9 }), { alpha: lift * (1 - fill), seed: 2 });
    }
  }
  // ---- the dream: bottle → flowers → rocket and stars → galaxy and cities
  const inDream = t >= T.cure - 0.1 && t < T.we8 - TO_SEA + SEA_IN;
  const dreamA = 1 - toSea;
  let dreamNow: Stroke[] = [];
  if (inDream) {
    const toRocket = minJerk(seg(t, T.reach - TO_ROCKET, T.reach + 0.05));
    const climb = minJerk(seg(t, T.reach, T.see - 0.2));
    const toGal = minJerk(seg(t, T.see - TO_GALAXY, T.see + 0.3));
    const by = portrait ? -0.2 : -0.15;
    const DS = portrait ? DREAM_SIZE.port : DREAM_SIZE.land;
    const bot = bottle(0.1, by, DS.bottle);
    const fl = bloom(0.1, by + 0.2 * (DS.bottle / 0.9), seg(t, T.sick, T.sick + BLOOM), DS.bottle);
    const drawB = clamp01((t - T.cure + 0.05) / BOTTLE_DRAW);
    const rx = 0.1 + climb * 0.25, ry = by + 0.1 + climb * (portrait ? 0.9 : 0.55);
    const rk = rocket(rx, ry, DS.rocket, -0.25 * climb, 1);
    const gal = galaxy(0.1, portrait ? 0.15 : 0.05, portrait ? 1.0 : 1.2, seg(t, T.see + 0.2, T.be + 0.1), t * 0.15);
    if (toRocket <= 0) {
      c.stroke(bot, { draw: drawB, stagger: drawB < 1, alpha: dreamA, seed: 4 });
      c.stroke(fl, { alpha: dreamA, seed: 5 });
      dreamNow = [...bot, ...fl];
    } else if (toGal <= 0) {
      const m = morph([...bot, ...fl], rk, toRocket);
      c.stroke(m, { alpha: dreamA, seed: 4 });
      dreamNow = m;
    } else {
      const m = morph(rk, gal, toGal);
      c.stroke(m, { alpha: dreamA, seed: 4 });
      dreamNow = m;
    }
    // the stars pop on round the rocket on "stars" and stay through the galaxy
    const nStars = 14;
    for (let i = 0; i < nStars; i++) {
      const k = seg(t, T.stars + i * 0.04, T.stars + i * 0.04 + 0.12);
      if (k <= 0) continue;
      const a = i * 2.39996 + (t - T.stars) * 0.02 * (i % 3 - 1);
      // parallax: the nearer stars (bigger) drift outward faster, as if we were travelling among them
      const near = 0.6 + (i % 4) * 0.25;
      const r = (0.35 + (i % 5) * 0.2) * (1 + Math.max(0, t - T.stars) * 0.05 * near);
      const sx = 0.1 + Math.cos(a) * r * (portrait ? 0.9 : 1.25);
      const sy = (portrait ? 0.25 : 0.1) + Math.sin(a) * r * (portrait ? 1.1 : 0.7);
      const pop = k < 1 ? k * (1 + 0.5 * Math.sin(Math.PI * k)) : 1;
      c.stroke([star(sx, sy, 0.03 * near * pop, i)], { alpha: dreamA * (1 - toSea), seed: 40 + i });
    }
  }
  // ---- the ships
  const SH = portrait ? SHIPS.port : SHIPS.land;
  const seaY = SH.seaY;
  if (t >= T.we8 - TO_SEA) {
    const waves = sea(seaY, E.x0 - 0.1, E.x1 + 0.1, t * 0.6);
    const sinkK = minJerk(seg(t, T.sinking, T.sinking + SINK));
    const titanic = liner(SH.titanicX, seaY - sinkK * SH.sink, SH.s, -sinkK * 0.32);
    const seaK = toSea;
    const sail = minJerk(seg(t, T.build - SAIL_LEAD, T.build - SAIL_LEAD + SAIL));
    const toOne = minJerk(seg(t, T.but9 - TO_ONE, T.but9 + 0.1));
    const ONE = portrait ? null : ON_SLATE.one;
    const grow = ONE ? minJerk(seg(t, T.but9 - TO_ONE, T.but9 - TO_ONE + ONE.oneIn)) : 0;
    const shipS = ONE ? lerp(SH.s, ONE.s, grow) : SH.s;
    const drift = (t - T.build) * 0.02;
    const shipX = lerp(lerp(E.x0 - SH.enter, SH.shipX, sail) + Math.max(0, drift) * (1 - toOne), ONE ? ONE.oneX : 0, grow);
    const second = liner(shipX, seaY, shipS);
    // the sea arrives with the metamorphosis from the dream
    if (seaK < 1 && dreamNow.length) {
      c.stroke(morph(dreamNow, [...waves, ...titanic], seaK), { seed: 6 });
    } else {
      c.stroke(waves, { seed: 6 });
      if (sinkK < 1) {
        c.clipAbove(waves[0].pts);
        c.stroke(titanic, { seed: 7 });
        c.unclip();
      }
    }
    // the second ship and her lifeboats
    if (sail > 0) {
      c.stroke(second, { seed: 8 });
      const boats: Stroke[] = [];
      for (let i = 0; i < 10; i++) {
        const k = seg(t, T.lifeboats + i * POP, T.lifeboats + i * POP + 0.18) * (1 - toOne);
        const x = shipX + (-0.44 + i * 0.092) * shipS;
        const bs = lifeboat(x, seaY + 0.2 * shipS, k, shipS * SH.boat);
        // (mv7 w11) a cartoonist breaks the line behind a thing in front: the funnels and the deck stop behind each boat
        if (bs.length) c.knock(bs[0].pts.concat([bs[1].pts[1], bs[1].pts[0]]));
        boats.push(...bs);
      }
      c.stroke(boats, { seed: 9 });
      // the AI on her bow, drawn on on "AI"
      const ai = clamp01((t - T.aiS) / 0.3);
      if (ai > 0) c.text(B.ai, { x: shipX + 0.5 * shipS, y: seaY + 0.03 * shipS, w: 0.2 * shipS, h: 0.1 * shipS }, { id: `${id}/ai`, family: 'Big Shoulders Display', weight: 900, upper: true, outline: false, alpha: ai });
    }
    // the 1914 caption
    const cap = seg(t, T.lifeboats + CAPTION_AFTER, T.lifeboats + CAPTION_AFTER + 0.3) * (1 - seg(t, T.but9 - 0.4, T.but9 - 0.1));
    if (cap > 0) c.text(SHARED.facts.lifeboats, { x: E.x0 + 0.15, y: portrait ? SH.capY : ON_SLATE.capY, w: E.x1 - E.x0 - 0.3, h: portrait ? 0.32 : 0.2 }, { id: `${id}/lifeboats`, family: 'Fraunces', weight: 500, italic: true, alpha: cap, maxLines: portrait ? 3 : 1 });
  }
  // the Sinclair credit
  const sin = seg(t, T.salary + SINCLAIR_AFTER, T.salary + SINCLAIR_AFTER + 0.3) * (1 - seg(t, T.and6 - 0.3, T.and6));
  if (sin > 0) c.text(SHARED.facts.sinclair, portrait ? { x: -0.95, y: 0.95, w: 1.9, h: 0.16 } : SINCLAIR_BOX_L, { id: `${id}/sinclair`, family: 'Fraunces', weight: 500, italic: true, alpha: sin });
}

const section: CinemaSection = {
  async setup(ctx) {
    await Promise.all([loadFilmFonts(), pressReady()]);
    T = dTimes(ctx);
    film = new FilmStock(ctx.group, { seed: 51 });
    cart = new Cartoon(ctx.group);
    dark = new DarkHouse(ctx.cin);
    await dark.ready;
    ctx.group.add(dark.group);
    tBurnEnd = T.ship + BURN_END_AFTER_SHIP;
  },

  prepare(ctx, t) {
    if (t >= tBurnEnd) return;
    // the film stops in the gate on "no": the drawing holds its last frame
    const tt = Math.min(t, T.no);
    cart.begin(ctx.cin, tt);
    drawCartoon(tt, ctx.cin.portrait);
    cart.end();
  },

  update(ctx, sub) {
    const cin = ctx.cin;
    const t = sub.t;
    const ft = sub.frameT;
    cin.scene.background = new THREE.Color(0x000000);
    if (ft < tBurnEnd) {
      dark.group.visible = false;
      // the rostrum camera: a slow push in on the man and his dream, a slow pull back over the sea, still for stop-time
      const push = minJerk(seg(t, T.its, T.dream + 1.0)) * (1 - minJerk(seg(t, T.we8, T.but9 - 0.2)));
      cart.shoot(cin, push);
      const burnP = BURN_PEAK * clamp01(seg(t, T.second - BLISTER_LEAD, T.ship + BURN_THROUGH));
      const lamp = LAMP.peak * (1 - minJerk(seg(t, T.ship + LAMP.hold, tBurnEnd - 0.04)));
      const at = cart.frac([0.15, -0.2]);
      const look: FilmLook = {
        tint: PRINT.tint, tintAmt: PRINT.amt, contrast: 1.12, halation: 0.9, cut: T.bridgeOn,
        freeze: ft >= T.no ? T.no : undefined,
        burn: burnP > 0 ? { p: burnP, x: at.x, y: at.y, lamp } : null,
        exposure: 1 - 0.85 * clamp01(seg(t, tBurnEnd - 0.12, tBurnEnd)),
      };
      film.look(cin, sub, look);
    } else {
      cart.mesh.visible = false;
      dark.group.visible = true;
      dark.update(cin, sub, { t0: tBurnEnd, t1: T.finalOn });
      film.look(cin, sub, { on: false, grade: false } as FilmLook);
    }
  },

  lyrics(ctx, t) {
    const P = ctx.cin.portrait;
    const L = { ...REEL, width: P ? 0.9 : 0.92, scale: P ? 1 : 0.86 };
    return { ...L, place: P ? 0.88 : 0.92 };
  },
};
export default section;
export { House, circle, move };
