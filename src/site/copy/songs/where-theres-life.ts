import type { SongNote } from './types.ts';

/**
 * No. 19 Where There's Life (the finale): the programme note. Written from docs/book/19-where-theres-life.md and the
 * book's Chapter 14, "Where There's Life, There's Hope" (Vulović, the nuclear age, the close calls, C. S. Lewis, the
 * last section) and the Closing Words, with Chapter 13's World War II parable and the Introduction's AI arms race.
 * Outside the book, checked in the brief or songs/19-where-theres-life/lyrics.md: Ecclesiastes 9:4, the 1952 test's
 * date and place, Vulović's fellow passengers, and the 2026 letter. Vulović, Arkhipov and Lewis are historical.
 * Footnote lines are spelled exactly as songs/19-where-theres-life/timing.json.
 */
const note: SongNote = {
  idea: 'Nuclear war once looked like fate, and we decided otherwise.',
  why: 'The book doesn’t soften its warning: if anyone builds an AI smarter than all of us, everyone dies. But nobody has built it yet, and humanity has turned back a written fate before: the nuclear war so many saw coming never came, because people worked for decades to prevent it.',
  analogy: [
    {
      inSong: 'A flight attendant falls six miles, and lives',
      inAI: 'While there’s life, there’s hope. But her rescue was luck; ours would have to be chosen.',
      at: 33.46,
    },
    {
      inSong: '“Nobody’s built it yet, and we still get to decide”',
      inAI: 'The book’s warning has an “if”: everyone dies if anyone builds it. The “if” is the part still up to us.',
      at: 83.88,
    },
    {
      inSong: 'A nuclear war everyone saw coming, un-written',
      inAI: 'Proof a forecast can be changed: the danger was real, and people worked for decades so it never came.',
      at: 94.72,
    },
    {
      inSong: 'Three officers on a submarine, and one who said no',
      inAI: 'How close it came. The book credits decades of patient work, driven (it guesses) by shared stakes, not lucky heroes.',
      at: 130.76,
    },
    {
      inSong: 'Everyone thinking they’re the only one who’s worried',
      inAI: 'Many fear the same thing privately; what holds things back may be silence, not disagreement.',
      at: 143.2,
    },
  ],
  notes: [
    {
      line: 'Nineteen seventy-two, a bomb tore a plane apart in the sky',
      words: 'Nineteen seventy-two',
      gloss: 'A true story, the one the book’s last chapter opens with. In January 1972 a bomb destroyed an airliner, and flight attendant Vesna Vulović fell six miles inside the wreckage; the authors admit they’d have called her death an easy call. She lived, the only one of 28 aboard, and walked with a limp afterward.',
      book: 'Chapter 14, the opening story',
    },
    {
      line: 'All who are among the living have hope, the old book says',
      words: 'the old book',
      gloss: 'Not this book: the Bible’s Ecclesiastes (9:4), written sometime between 450 and 180 BCE, which the authors quote here. The same verse adds that a living dog is better than a dead lion.',
      book: 'Chapter 14, Ecclesiastes',
    },
    {
      line: 'Nineteen fifty-two, the H-bomb lit a second sun on an island shore',
      words: 'the H-bomb',
      gloss: 'The first hydrogen bomb, tested on a Pacific atoll in November 1952: a fusion bomb, roughly a thousand times stronger than the two that ended World War II. With centuries of pleas for peace behind them and the wars never stopping, people didn’t need to be pessimists to expect a nuclear war.',
      book: 'Chapter 14, the nuclear age',
    },
    {
      line: "They were only wrong about one thing: what we'd decide instead",
      words: "what we'd decide instead",
      gloss: 'Almost the book’s words: the people who expected nuclear war were right about the danger, and wrong only about humanity’s ability to decide not to die. Its guess at why: for the first time, everyone with the power to start a war expected to suffer from it personally.',
      book: 'Chapter 14, the nuclear age',
    },
    {
      line: 'Now they race to build AI smarter than us. Build it, and we die',
      words: 'Build it, and we die',
      gloss: 'The book’s thesis, unsoftened: its authors refuse to hide behind “maybe.” They add a standard from every other kind of engineering: to justify rushing ahead, it isn’t enough for them to be wrong; it would have to be predictable that nothing goes wrong, as it must be for any rocket carrying the whole human species.',
      book: 'Chapter 14, the restatement',
    },
    {
      line: 'We can un-write a fate already written',
      words: 'un-write a fate already written',
      gloss: 'The book’s phrase for how nuclear war was avoided: not luck but decades of work, with negotiators, arms agreements, monitors and a direct line between the American and Soviet leaders. The people who did it weren’t heading off an unlikely accident; they were changing tracks.',
      book: 'Chapter 14, how nuclear war was avoided',
    },
    {
      line: 'Rise to the occasion, humanity',
      words: 'Rise to the occasion',
      gloss: 'The book’s very last line, which the authors call their true last prayer, echoing their account of World War II, when humanity rose to the occasion and stayed free. “Win” means surviving by not building it; it never means winning the AI race, whose only winner, the book says, would be the AI.',
      book: 'Closing Words, the last prayer; Chapter 13, the World War II parable',
    },
    {
      line: 'Cuban Missile Crisis, a sub with a nuke: three officers had to agree',
      words: 'three officers had to agree',
      gloss: 'In October 1962 an American ship dropped depth charges to force a Soviet submarine to surface, and its crew believed war had begun. Firing its nuclear torpedo needed all three senior officers to agree; one of them, Vasily Arkhipov, refused. The book tells it as one of the close calls, and credits avoiding nuclear war to decades of systematic work.',
      book: 'Chapter 14, the close calls',
    },
    {
      line: 'Twenty twenty-six: over a thousand building AI signed their names',
      words: 'over a thousand building AI signed their names',
      gloss: 'A real event from after the book. In July 2026 more than 1,100 people working at leading AI companies signed a public letter warning of a real risk that AI outruns our ability to understand or control it, and asking the US government to back an international way to pace its development.',
      book: 'After the book; the idea is Chapter 14’s: you may not be alone',
    },
    {
      line: "Wouldn't it be silly if nobody wanted to die",
      words: "Wouldn't it be silly",
      gloss: 'From the book’s last page, about decision-makers: many have told the authors privately that they see the danger but can’t say so, and it would be silly if each thought they were alone. The song widens it to everyone, and polls back that up: in 2025, 60 percent of surveyed British voters backed laws against building superintelligent AI.',
      book: 'Chapter 14, the last section',
    },
    {
      line: 'Live well!',
      words: 'Live well',
      gloss: 'The book’s advice once you’ve done all you can. It borrows from C. S. Lewis, writing in the atomic age, whose list (lightly changed) the song sings next: let the danger find us doing sensible, human things, not huddled like frightened sheep. Lewis wasn’t denying the danger, the book adds; cowering just doesn’t help.',
      book: 'Chapter 14, C. S. Lewis',
    },
    {
      line: 'May we be wrong, all of us who warned',
      words: 'May we be wrong',
      gloss: 'The book’s closing words. Asked whether they feel vindicated, the authors answer with a prayer to be wrong, shamed and forgotten, and for humanity to live happily ever after. Then comes the spoken line: they won’t put their last hope in doing nothing.',
      book: 'Closing Words, the prayer',
    },
  ],
  open: 'The book doesn’t promise a happy ending: whether Earth survives if only some people do their part is, it says, perhaps, perhaps not. And it admits that many people speaking with one voice wouldn’t by itself prevent this, any more than opposition alone prevented nuclear war; what it does is make things easier for the leaders who must act.',
  voices: { lead: 'The narrator', duet: 'The skeptic, the show’s doubter', choir: 'Everyone', spoken: 'The narrator', whisper: 'The narrator' },
};

export default note;
