import type { CinemaSection, SectionCtx } from '../../../song.ts';
import { HUD, frameMarks, mono } from '../../../hud.ts';
import { CARDS_LIGHT } from '../../../heroes/cards.ts';
import { CHORUS, SHARED } from '../copy.ts';
import { ChorusRig } from './ch-rig.ts';
import { setup1, update1, hud1, lyrics1, type Ch1 } from './ch-one.ts';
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

type State = { kind: 1; C: Ch1 };
const states = new Map<string, State>();

const section: CinemaSection = {
  async setup(ctx: SectionCtx) {
    const rig = new ChorusRig();
    if (ctx.id === 'ch1') {
      await rig.build(ctx, { cards: ['tiger', 'scorpion', 'redwood', 'bacteria', 'shell', 'poison'], pieces: ['ape', 'redwood', 'saturn'] });
      states.set(ctx.id, { kind: 1, C: setup1(ctx, rig) });
    } else {
      // ch2 / ch3 are built on ch1's grammar until their own modules land
      await rig.build(ctx, { cards: ['tiger', 'scorpion', 'redwood', 'bacteria', 'shell', 'poison'], pieces: ['ape', 'redwood', 'saturn'] });
      states.set(ctx.id, { kind: 1, C: setup1(ctx, rig) });
    }
  },
  update(ctx, sub) {
    const S = states.get(ctx.id);
    if (!S) return;
    CARDS_LIGHT.reset();
    if (DEV) return devUpdate(ctx, S.C.rig, sub);
    update1(ctx, S.C, sub);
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
    if (!DEV) hud1(ctx, S.C, t);
  },
  lyrics(ctx, t) {
    const S = states.get(ctx.id);
    if (!S) return {};
    return lyrics1(ctx, S.C, t);
  },
  samples(ctx, t) {
    const S = states.get(ctx.id);
    if (!S) return 8;
    // slams and the fast moves get more sub-frames
    const T = S.C.T;
    for (const a of [T.ay1, T.ay2, T.ay3]) if (t > a - 0.12 && t < a + 0.2) return 12;
    return 8;
  },
  shutter(ctx, t) {
    const S = states.get(ctx.id);
    if (!S) return 0.5;
    const T = S.C.T;
    // a short shutter through each impact so the slam reads as a hit, not a smear
    for (const a of [T.ay1, T.ay2, T.ay3, T.echo1, T.echo2]) if (t > a - 0.06 && t < a + 0.1) return 0.22;
    return 0.5;
  },
};
export default section;
