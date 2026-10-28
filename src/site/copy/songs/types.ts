/**
 * A song's programme note: every word its song page shows beyond the film and the lyrics (WP-B in
 * docs/site-review.md). One file per song, src/site/copy/songs/<song-id>.ts, default-exporting a SongNote.
 * Written from the song's brief (docs/book/NN-slug.md) and the book chapters it cites, for a reader who has
 * never heard of the book (directive 3). Check with `npx tsx tools/site/check-notes.ts [<song-id>...]`.
 */
export type SongNote = {
  /** The idea in one line, in plain words, set big: "You don't get what you train for." */
  idea: string;
  /** Why it matters, in about two sentences. */
  why: string;
  /** The analogy, decoded: each row pairs an image in the song with what it stands for in AI (two to five rows). */
  analogy: AnalogyRow[];
  /** Footnotes on the libretto, keyed by lyric text (never by time). */
  notes: LyricNote[];
  /** What the book concedes or leaves open, when that's worth saying (one or two sentences). */
  open?: string;
  /**
   * Who sings, for the libretto: a name for a voice in songs/NN-slug/timing.json (`lines[].voice`), shown where
   * that voice takes over (Ice Cream: `{ robot: 'Mink, the made-up AI' }`). Voices left out get no name.
   */
  voices?: Partial<Record<string, string>>;
};

export type AnalogyRow = {
  /** the image in the song: "Evolution 'trained' us to want calories" */
  inSong: string;
  /** what it stands for: "Companies train an AI on what people rate highly" */
  inAI: string;
  /** a film time in seconds whose picture shows the image (for the card's still) */
  at?: number;
};

export type LyricNote = {
  /** the lyric line exactly as songs/NN-slug/timing.json spells it in `lines[].text` */
  line: string;
  /** which occurrence of `line`, when the same line is sung more than once (1-based; default 1) */
  nth?: number;
  /** the word or words in that line to mark, exactly as they appear in it */
  words: string;
  /** the plain-language gloss: what it means, what it refers to, why it's there (one to three sentences) */
  gloss: string;
  /** where in the book: "Chapter 4, You Don't Get What You Train For" */
  book: string;
};
