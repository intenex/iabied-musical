import type { SongNote } from './types.ts';

/**
 * No. 01 Easy Call: the programme note. Written from docs/book/01-easy-call.md and the book's Introduction,
 * "Hard Calls and Easy Calls" (the ice cube and the lottery, the Wright brothers, the thesis, "normality always
 * ends", the nuclear precedent). Footnote lines are spelled exactly as songs/01-easy-call/timing.json.
 */
const note: SongNote = {
  idea: 'Nobody can say when someone builds a mind smarter than all of us. What happens next is an easy call.',
  why: 'An ice cube’s molecules are chaos, but it always melts; a lottery draw is pure chance, but your ticket loses. The book says AI is that kind of call: if anyone builds an AI smarter than all of humanity, using anything like today’s methods, everyone dies. Nobody has built it yet, so we can still decide not to.',
  analogy: [
    { inSong: 'An ice cube in hot water: nobody can track a single molecule, but everyone knows it melts', inAI: 'Nobody can predict the path AI will take; the book says the ending is predictable', at: 16.5 },
    { inSong: 'Every road runs downhill', inAI: 'Many labs, many methods, one destination', at: 38.6 },
    { inSong: 'Wilbur Wright, 1901: “Man won’t fly for a thousand years.” They flew in 1903.', inAI: 'Even experts can’t call when AI will leap ahead. In 2015 most thought ChatGPT-style conversation was 30 to 50 years away.', at: 78.5 },
    { inSong: 'If physics says it’s possible, somebody builds it', inAI: 'A mind smarter than ours is possible, so someone will build one, unless we decide not to', at: 92.22 },
    { inSong: 'Once upon a time the air turned to poison', inAI: 'Normality can end: a new kind of life once remade the whole planet, and a new kind of mind could too', at: 138.32 },
  ],
  notes: [
    {
      line: "Some things about the future, you can't know.",
      words: 'Some things about the future',
      gloss: 'The book opens with a distinction, not a prophecy. Some questions about the future are hard (which path, and when) and some are easy (where nearly every path ends). Good forecasting is knowing which is which.',
      book: 'Introduction, Hard Calls and Easy Calls',
    },
    {
      line: 'Drop an ice cube in the water',
      words: 'ice cube',
      gloss: 'The book’s first example: nobody can work out where each molecule goes in a glass of hot water, but anyone can call that the ice melts. Uncertain details can add up to a certain outcome. (Its second example is the lottery: you can’t know the numbers, but you can call that your ticket loses.)',
      book: 'Introduction, the ice cube and the lottery ticket',
    },
    {
      line: 'If anyone builds it, everyone dies',
      words: 'anyone builds it',
      gloss: '“It” is artificial superintelligence: an AI smarter than any person, and than all of humanity together, at almost every mental task. “Anyone” means any company or group, anywhere. “Everyone” includes the people who built it.',
      book: 'Introduction, the book’s central warning',
    },
    {
      line: 'Not a metaphor, not a scare, not a someday maybe-so',
      words: 'Not a metaphor',
      gloss: 'The authors say it outright: they don’t mean it as exaggeration. It’s their most direct reading of where today’s knowledge and evidence point.',
      book: 'Introduction, the book’s central warning',
    },
    {
      line: 'Nineteen-oh-one, Wilbur Wright',
      words: 'Wilbur Wright',
      gloss: 'A true story: in 1901, fed up with a glider that wouldn’t fly right, Wilbur Wright told his brother Orville that man wouldn’t fly for a thousand years. They flew in 1903. Even the people building a thing get the “when” wrong.',
      book: 'Introduction, the Wright brothers',
    },
    {
      line: 'The when is fog, it always was',
      words: 'The when is fog',
      gloss: 'AI has leapt ahead again and again (in 2012, 2016, 2020, 2022 and 2024), and in 2015 most computer scientists thought ChatGPT-level conversation was 30 to 50 years away. The authors say they don’t know when, either.',
      book: 'Introduction, why “when” is a hard call',
    },
    {
      line: "But if physics says it's possible",
      words: "physics says it's possible",
      gloss: 'Powered flight, nuclear weapons, people on the Moon: all called in advance, for the right reasons, by people who saw that physics allowed them, while skeptics said it hadn’t happened yet. The book argues a mind smarter than ours is that kind of call.',
      book: 'Introduction, easy calls about technology',
    },
    {
      line: 'Once upon a time the air turned to poison',
      words: 'the air turned to poison',
      gloss: 'About 2.5 billion years ago, a new kind of life learned to pull carbon from the air using sunlight, and gave off a toxic waste gas: oxygen. Most life died. The survivors’ descendants breathe it.',
      book: 'Introduction, the Oxygen Catastrophe',
    },
    {
      line: 'Once upon a time we planted the barley',
      words: 'we planted the barley',
      gloss: 'Bare rock turned to forest in an evolutionary blink; then humans tamed wheat and barley, and civilization followed in a tinier blink still. Each “once upon a time” comes faster than the last, and the next one is now.',
      book: 'Introduction, normality always ends',
    },
    {
      line: 'Normality always ends',
      words: 'Normality always ends',
      gloss: 'Not doom: the book adds that what replaces normal isn’t always worse, and often depends on how we act. Hoping nothing too bad will be allowed to happen doesn’t usually help.',
      book: 'Introduction, normality always ends',
    },
    {
      line: "But nobody's built it yet",
      words: "nobody's built it yet",
      gloss: 'The turn of the song, and of the book: superintelligence doesn’t exist yet, and humanity could decide not to build it. In the 1950s many expected a nuclear war; it never came, because people worked hard to prevent it.',
      book: 'Introduction, the closing pages',
    },
    {
      line: "Where there's life... there's hope.",
      words: "Where there's life",
      gloss: 'The last line of the book’s introduction, and the title of its last chapter. The musical ends there too, with No. 19.',
      book: 'Introduction, the last line',
    },
  ],
  open: 'The authors don’t know when, and say they aren’t even sure there are ten years left. The confident part is only the ending: the book’s later story of how it might happen is one illustration, not a forecast.',
};

export default note;
