/**
 * Translated subtitles for the show's spoken scenes (public/show/subtitles/<lang>/<clip>.json, format in
 * public/show/subtitles/README.md). The English subtitles read along word by word from the scene's timing
 * (public/show/timing/<clip>.json); a translation keeps each English line's time on screen and splits it into
 * cards, each starting on the English word it names (`from`), so a card arrives as that part is spoken.
 * Pure functions: used by the site (ShowRadio.tsx) and by tools/i18n/subs-check.ts.
 */
import type { TimedDialogue } from '../show/types.ts';

/** one subtitle card: at most two rows (split with "\n") */
export interface SubCard {
  text: string;
  /** the English words this card starts on ("I have"), matched in order after the previous card's; or a word index */
  from?: string | number;
}

export interface SubLine {
  /** the line's index in the timing file (lines[].i) */
  i: number;
  /** the speaker (cast id), for reference */
  who?: string;
  /** the English line, for reference (not drawn) */
  en?: string;
  /** a one-card line */
  text?: string;
  /** a line split into cards */
  cards?: SubCard[];
}

export interface SubFile {
  lang: string;
  clip: string;
  lines: SubLine[];
}

/** a card arrives this long before the English word it starts on */
export const CARD_LEAD = 0.2;
/** a card stays up at least this long before the next one replaces it */
export const CARD_MIN = 0.7;

/** the same word key the English read-along uses (lower case, letters, digits and apostrophes) */
export const wordKey = (s: string) => s.toLowerCase().replace(/[’‘]/g, "'").replace(/[^\p{L}\p{N}']/gu, '');

export function cardsOfLine(l: SubLine): SubCard[] {
  if (l.cards?.length) return l.cards;
  return l.text != null ? [{ text: l.text }] : [];
}

/**
 * Where a card's `from` lands among the English words: the first match at or after `after`, or -1.
 * A number is a word index; text matches word by word (case and punctuation ignored).
 */
export function findFrom(from: string | number, words: { text: string }[], after: number): number {
  if (typeof from === 'number') return from >= 0 && from < words.length ? from : -1;
  const want = from.split(/\s+/).map(wordKey).filter(Boolean);
  if (!want.length) return -1;
  for (let k = Math.max(0, after); k + want.length <= words.length; k++) {
    let ok = true;
    for (let j = 0; j < want.length && ok; j++) ok = wordKey(words[k + j].text) === want[j];
    if (ok) return k;
  }
  return -1;
}

export interface TimedCard {
  text: string;
  /** when the card replaces the one before it (the first card starts with the line) */
  t0: number;
  /** its `from` didn't match the English: placed by its share of the text instead */
  unmatched?: boolean;
}

/** a translated line's cards with their start times, laid over the English line's words */
export function timeCards(sub: SubLine, line: TimedDialogue): TimedCard[] {
  const cards = cardsOfLine(sub);
  if (!cards.length) return [];
  const words = line.words?.length ? line.words : [];
  const out: TimedCard[] = [];
  let k0 = 0;
  const len = (c: SubCard) => [...c.text.replace(/\s/g, '')].length || 1;
  const total = cards.reduce((a, c) => a + len(c), 0);
  let acc = 0;
  cards.forEach((c, j) => {
    if (j === 0) {
      out.push({ text: c.text, t0: line.t0 });
      acc += len(c);
      return;
    }
    const k = c.from != null && words.length ? findFrom(c.from, words, k0 + 1) : -1;
    let t: number;
    let unmatched = false;
    if (k > 0) {
      k0 = k;
      t = words[k].t0 - CARD_LEAD;
    } else {
      // no anchor: by its share of the translated text over the line's time
      unmatched = true;
      t = line.t0 + (acc / total) * (line.t1 - line.t0);
    }
    t = Math.max(t, out[out.length - 1].t0 + CARD_MIN);
    out.push({ text: c.text, t0: t, ...(unmatched ? { unmatched } : {}) });
    acc += len(c);
  });
  return out;
}

/** the card up at time t (cards hold until the next one; the line itself comes and goes with the English) */
export function cardAt(cards: TimedCard[], t: number): { card: TimedCard; k: number } | null {
  if (!cards.length) return null;
  let k = 0;
  for (let j = 1; j < cards.length; j++) if (cards[j].t0 <= t) k = j;
  return { card: cards[k], k };
}

/** a subtitle file indexed by line (the timing file's `i`) */
export function indexSubs(f: SubFile | null | undefined): Map<number, SubLine> {
  const m = new Map<number, SubLine>();
  for (const l of f?.lines ?? []) m.set(l.i, l);
  return m;
}

/** the card a line ends on, as one row (a line shown in passing, above the one being spoken) */
export function lastCard(sub: SubLine, lang: string): string {
  const cards = cardsOfLine(sub);
  const sep = /^(ja|zh)/.test(lang) ? '' : ' ';
  return cards.length ? cards[cards.length - 1].text.replace(/\n/g, sep) : '';
}
