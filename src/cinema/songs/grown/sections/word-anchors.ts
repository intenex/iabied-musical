import type { Clock } from '../../../../motion/video.ts';

/**
 * Word starts the aligner got wrong, read off the vocal stem, in the shape of songs/<dir>/anchors.json (null keeps the
 * model's time). Applied to this film's clock in place, once, before the first frame, so every hit keyed to the word and
 * the read-along's lit word move together. A line is found by its section and text, never by index or by time.
 *
 * To check one: separate the vocals (tools/align/separate.py), zoom the spectrogram with tools/align/syncsheet.py, and
 * put the time on the left edge of the word's first consonant. To add one: add a row here; nothing else changes.
 */
export const WORD_ANCHORS: readonly { section: string; text: string; words: readonly (number | null)[]; why: string }[] = [
  {
    section: 'v1',
    text: 'Fifteen, fourteen, three',
    words: [null, 14.31, 14.85],
    why: "the onset fit (confidence 0.45) put 'fourteen' on its second syllable, the /t/ burst at 14.61, and the digit and the lit word came 0.35 s late (the user's note). The stem: /f/ of 'four' rises at 14.31, its vowel at 14.40 on the beat; /th/ of 'three' rises at 14.85, its vowel at 14.88 (was 14.92)",
  },
];

/** idempotent; a word's end follows the next word's start, as in tools/align/analyze.py's apply_anchors */
export function applyWordAnchors(clock: Clock) {
  for (const a of WORD_ANCHORS) {
    const l = clock.linesIn(a.section).find((x) => x.text === a.text);
    if (!l || l.words.length !== a.words.length) {
      console.warn(`word-anchors: no line "${a.text}" in ${a.section}`);
      continue;
    }
    a.words.forEach((t, k) => {
      if (t === null) return;
      l.words[k].t0 = t;
      const next = a.words[k + 1] ?? l.words[k + 1]?.t0;
      if (next !== undefined) l.words[k].t1 = next - 0.02;
      if (k > 0) l.words[k - 1].t1 = t - 0.02;
    });
  }
}
