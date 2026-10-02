import type { SectionCtx } from '../../../song.ts';
import { findLine, wordT, wordEnd } from './br1-time.ts';

/**
 * BRIDGE 2 word times (builder E). Keyed by line text + word text (helpers in
 * br1-time.ts), never by index or a bare timestamp. FB_BR2 holds the aligned
 * take's own seconds, used only if the aligner ever loses a word. `t1` is when
 * br2 actually leaves the screen (the final chorus pulls in after its last line).
 */

export const BR2_LINES = {
  email: 'An email ships the cargo. A phone call fires the missile.',
  ai: 'An AI online asked a rich man for its own computer fund. He sent fifty thousand. Official.',
  already: 'Already happened!',
  hands: 'There are hands for hire everywhere, and cheering fans for free',
  smarter: "And the smarter it is than us, the more it hits where we can't see",
} as const;

export const FB_BR2 = {
  an: 181.74,
  email: 181.96,
  ships: 182.54,
  cargo: 183.04,
  cargoEnd: 183.86,
  a: 184.22,
  phone: 184.44,
  call: 184.8,
  fires: 185.14,
  missile: 185.84,
  missileEnd: 186.4,
  an2: 186.86,
  ai: 187.08,
  online: 187.54,
  asked: 188.16,
  rich: 188.48,
  man: 188.8,
  computer: 189.66,
  fund: 190.22,
  he: 190.62,
  sent: 190.76,
  fifty: 191.08,
  thousand: 191.48,
  thousandEnd: 191.95,
  official: 191.96,
  officialEnd: 192.55,
  already: 192.82,
  happened: 193.58,
  happenedEnd: 194.32,
  there: 194.56,
  hands: 194.94,
  hire: 195.56,
  everywhere: 196.3,
  everywhereEnd: 197.13,
  and: 197.36,
  cheering: 197.64,
  fans: 198.14,
  free: 198.86,
  freeEnd: 199.35,
  and2: 199.86,
  smarter: 200.16,
  us: 201.56,
  the2: 202.1,
  more: 202.24,
  hits: 202.88,
  where: 203.26,
  cant: 203.84,
  see: 204.22,
  seeEnd: 204.71,
  /** the final chorus's first word (br2 hands over before it) */
  finalFirst: 207.31,
};

export type Br2Times = Record<keyof typeof FB_BR2, number> & { t0: number; t1: number };

export function br2Times(ctx: SectionCtx): Br2Times {
  const F = FB_BR2;
  const a = findLine(ctx, 'br2', BR2_LINES.email);
  const b = findLine(ctx, 'br2', BR2_LINES.ai);
  const c = findLine(ctx, 'br2', BR2_LINES.already);
  const d = findLine(ctx, 'br2', BR2_LINES.hands);
  const e = findLine(ctx, 'br2', BR2_LINES.smarter);
  const [t0] = ctx.clock.range('br2');
  const seeEnd = wordEnd(e, 'see', F.seeEnd);
  const finalFirst = ctx.clock.linesIn('final')[0]?.t0 ?? F.finalFirst;
  return {
    // br1 holds the screen until its last line is sung (+0.25 s; video.ts sectionAt)
    t0: Math.max(t0, (findLine(ctx, 'br1', "Are you trapped inside your skull? Signals down your spine, and you stand")?.t1 ?? 181.05) + 0.25),
    // the final pulls in 0.25 s after br2's last line (video.ts sectionAt hold-back)
    t1: Math.min(seeEnd + 0.25, finalFirst - 0.12),
    an: wordT(a, 'An', F.an),
    email: wordT(a, 'email', F.email),
    ships: wordT(a, 'ships', F.ships),
    cargo: wordT(a, 'cargo', F.cargo),
    cargoEnd: wordEnd(a, 'cargo', F.cargoEnd),
    a: wordT(a, 'A', F.a),
    phone: wordT(a, 'phone', F.phone),
    call: wordT(a, 'call', F.call),
    fires: wordT(a, 'fires', F.fires),
    missile: wordT(a, 'missile', F.missile),
    missileEnd: wordEnd(a, 'missile', F.missileEnd),
    an2: wordT(b, 'An', F.an2),
    ai: wordT(b, 'AI', F.ai),
    online: wordT(b, 'online', F.online),
    asked: wordT(b, 'asked', F.asked),
    rich: wordT(b, 'rich', F.rich),
    man: wordT(b, 'man', F.man),
    computer: wordT(b, 'computer', F.computer),
    fund: wordT(b, 'fund', F.fund),
    he: wordT(b, 'He', F.he),
    sent: wordT(b, 'sent', F.sent),
    fifty: wordT(b, 'fifty', F.fifty),
    thousand: wordT(b, 'thousand', F.thousand),
    thousandEnd: wordEnd(b, 'thousand', F.thousandEnd),
    official: wordT(b, 'Official', F.official),
    officialEnd: wordEnd(b, 'Official', F.officialEnd),
    already: wordT(c, 'Already', F.already),
    happened: wordT(c, 'happened', F.happened),
    happenedEnd: wordEnd(c, 'happened', F.happenedEnd),
    there: wordT(d, 'There', F.there),
    hands: wordT(d, 'hands', F.hands),
    hire: wordT(d, 'hire', F.hire),
    everywhere: wordT(d, 'everywhere', F.everywhere),
    everywhereEnd: wordEnd(d, 'everywhere', F.everywhereEnd),
    and: wordT(d, 'and', F.and),
    cheering: wordT(d, 'cheering', F.cheering),
    fans: wordT(d, 'fans', F.fans),
    free: wordT(d, 'free', F.free),
    freeEnd: wordEnd(d, 'free', F.freeEnd),
    and2: wordT(e, 'And', F.and2),
    smarter: wordT(e, 'smarter', F.smarter),
    us: wordT(e, 'us', F.us),
    the2: wordT(e, 'the', F.the2, 1),
    more: wordT(e, 'more', F.more),
    hits: wordT(e, 'hits', F.hits),
    where: wordT(e, 'where', F.where),
    cant: wordT(e, "can't", F.cant),
    see: wordT(e, 'see', F.see),
    seeEnd,
    finalFirst,
  };
}
