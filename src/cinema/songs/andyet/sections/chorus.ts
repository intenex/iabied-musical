import type { CinemaSection, SectionCtx } from '../../../song.ts';
import { HUD, frameMarks, mono } from '../../../hud.ts';
import { CARDS_LIGHT } from '../../../heroes/cards.ts';
import { CHORUS, SHARED } from '../copy.ts';
import { ChorusRig } from './ch-rig.ts';
import { setup1, update1, hud1, lyrics1, type Ch1 } from './ch-one.ts';
import { setup2, update2, lyrics2, type Ch2 } from './ch-two.ts';
import { setup3, update3, hud3, lyrics3, type Ch3 } from './ch-three.ts';
import { DEV, devUpdate } from './ch-dev.ts';

/**
 * CHORUS (ch1 · ch2 · ch3): THE AND YET STAMP. One module, three choruses by
 * ctx.id, each with its own state (rig, times, shot table) in `states`.
 *
 *   ch1 68.80–89.26  ch-one.ts    the stamp flips the gods' objections, the ape
 *                                  runs evolution's clock to the Moon and NOW
 *   ch2 113.20–124.0 ch-two.ts    the fast recap (smallpox, whale), every candle
 *                                  gutters on the last AND YET
 *   ch3 154.04–173.85 ch-three.ts the seat swap: our cards, the blue light stamp
 *
 * Shared: ch-rig.ts (the props: table, pieces, cards, stamps, hands),
 * ch-times.ts (every hit by lyric text, with named fallbacks).
 * Words: copy.ts CARDS + CHORUS. Edit map: ../EDIT.md "Choruses (builder C)".
 */

/** sub-frames through ch1's tail push (the deep defocus behind the human's head needs more lens samples than 8) */
const TAIL_SAMPLES = 32;

type State = { kind: 1; C: Ch1 } | { kind: 2; C: Ch2 } | { kind: 3; C: Ch3 };
const states = new Map<string, State>();

const section: CinemaSection = {
  async setup(ctx: SectionCtx) {
    const rig = new ChorusRig();
    if (ctx.id === 'ch1') {
      await rig.build(ctx, { cards: ['tiger', 'scorpion', 'redwood', 'bacteria', 'shell', 'poison'], pieces: ['ape', 'redwood', 'saturn'] });
      states.set(ctx.id, { kind: 1, C: setup1(ctx, rig) });
    } else if (ctx.id === 'ch2') {
      await rig.build(ctx, { cards: ['tiger', 'shell', 'poison', 'redwood', 'smallpox', 'whale'], pieces: ['ape', 'saturn'] });
      states.set(ctx.id, { kind: 2, C: setup2(ctx, rig) });
    } else {
      await rig.build(ctx, { cards: ['chatbot', 'hands', 'decades'], pieces: ['ape', 'ai'], seatSwap: true, bigStamp: true });
      states.set(ctx.id, { kind: 3, C: setup3(ctx, rig) });
    }
  },
  update(ctx, sub) {
    const S = states.get(ctx.id);
    if (!S) return;
    CARDS_LIGHT.reset();
    if (DEV) return devUpdate(ctx, S.C.rig, sub);
    if (S.kind === 1) update1(ctx, S.C, sub);
    else if (S.kind === 2) update2(ctx, S.C, sub);
    else update3(ctx, S.C, sub);
  },
  hud(ctx, t) {
    const S = states.get(ctx.id);
    if (!S) return;
    const c = ctx.cin.hud;
    frameMarks(c, ctx.cin.W, ctx.cin.H, 0.8);
    c.save();
    mono(c, 13, 500);
    c.fillStyle = HUD.dim;
    c.fillText(SHARED.slate, 64, 70);
    c.fillStyle = HUD.faint;
    c.fillText(CHORUS.chapter[ctx.id as 'ch1' | 'ch2' | 'ch3'] ?? '', 64, 90);
    c.restore();
    if (DEV) return;
    // (chorus 2 has no readout of its own)
    if (S.kind === 1) hud1(ctx, S.C, t);
    else if (S.kind === 3) hud3(ctx, S.C, t);
  },
  lyrics(ctx, t) {
    const S = states.get(ctx.id);
    if (!S) return {};
    if (S.kind === 1) return lyrics1(ctx, S.C, t);
    if (S.kind === 2) return lyrics2(ctx, S.C, t);
    return lyrics3(ctx, S.C, t);
  },
  samples(ctx, t) {
    const S = states.get(ctx.id);
    if (!S) return 8;
    // impacts get more sub-frames
    for (const a of hits(S)) if (t > a - 0.12 && t < a + 0.2) return 12;
    // ch1's tail push ends a hand's width from the human's head: the candles and cards behind are so far out of
    // focus that 8 lens samples show as 8 separate copies; TAIL_SAMPLES blends them into real defocus
    if (S.kind === 1 && t > S.C.T.echo2 + 0.4) return TAIL_SAMPLES;
    return 8;
  },
  shutter(ctx, t) {
    const S = states.get(ctx.id);
    if (!S) return 0.5;
    // a short shutter through each impact so the slam reads as a hit, not a smear
    for (const a of hits(S)) if (t > a - 0.06 && t < a + 0.1) return 0.22;
    return 0.5;
  },
};

/** every stamp impact in a chorus (for samples and shutter) */
function hits(S: State): number[] {
  if (S.kind === 1) return [S.C.T.ay1, S.C.T.ay2, S.C.T.ay3, S.C.T.echo1, S.C.T.echo2];
  if (S.kind === 2) return [S.C.T.ay1, S.C.T.ay2, S.C.T.ay3];
  return [S.C.T.ayA, S.C.T.ayB, S.C.T.ayC];
}
export default section;
