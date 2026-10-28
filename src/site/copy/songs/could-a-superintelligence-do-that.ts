import type { SongNote } from './types.ts';

/**
 * No. 09 Could a Superintelligence Do That?: the programme note. Written from
 * docs/book/09-could-a-superintelligence-do-that.md and the second half of the book's Chapter 6, "We'd Lose" (no magic
 * sticks, the quiz show, nature's lower bounds, trees made of air, the protein-folding prediction and AlphaFold), with
 * its footnotes and endnotes. No biology how-to; the Nobel winner by role only. Footnote lines are spelled exactly as
 * songs/09-could-a-superintelligence-do-that/timing.json; `at` is the sung start of the lyric that names the image.
 */
const note: SongNote = {
  idea: 'It wouldn’t need magic to beat us: today’s science is enough.',
  why: 'To play fair with skeptics, the book sets aside weapons we can’t yet imagine and allows only tricks that people or nature have already pulled off: stealing a secret code by filming a power light, a sealed computer that broadcasts by radio, grass that builds copies of itself. A mind far smarter than us could do at least as much, so what people and living things already do is the floor, not the ceiling.',
  analogy: [
    { inSong: 'A quiz show where the answer is always yes', inAI: 'Each “could a superintelligence…?” question, settled by something people or nature have already done', at: 9.98 },
    { inSong: 'Mr. Soberskeptic, wrong every time', inAI: 'Our gut sense of what’s impossible, which keeps losing to published research', at: 43.16 },
    { inSong: 'A blade of grass: a factory that builds copies of itself', inAI: 'Self-copying, sun-powered factories already exist; a mind that mastered biology could design its own', at: 96.9 },
    { inSong: 'Experts say “never”, then AlphaFold wins a Nobel', inAI: 'An “impossible” problem cracked within a decade or so, by an AI far weaker than a superintelligence', at: 138.42 },
    { inSong: '“Nature’s just the floor!”', inAI: 'The least a superintelligence could do is whatever life already does; only the laws of physics set the ceiling', at: 148.28 },
  ],
  notes: [
    {
      line: "it's the quiz show where we ask if a superintelligent AI could really pull off the scary stuff,",
      words: 'superintelligent AI',
      gloss: 'The book’s term for an AI much better than any human at almost every kind of thinking and planning. The quiz show is the book’s own idea: it stages its evidence as a game show, Could a superintelligence do that?, with a sober skeptic who keeps guessing no.',
      book: 'Chapter 6, the quiz show',
    },
    {
      line: "If the laws of physics let it, and it's smart enough to try",
      words: 'If the laws of physics let it',
      gloss: 'The show’s one condition. It isn’t “anything goes”: every yes tonight is something physics clearly allows, proved by people or living things that already do it.',
      book: 'Chapter 6, the quiz show',
    },
    {
      line: "(Don't ask why!)",
      words: "Don't ask why",
      gloss: 'A wink: this song only asks whether it could. Why it would is covered in the book’s previous chapter: not hatred, but goals of its own, with us in the way and made of useful atoms.',
      book: 'Chapter 5, the motive',
    },
    {
      line: "Film that light and nothing else: can you steal the phone's secret code tonight?",
      words: "steal the phone's secret code",
      gloss: 'Real research from 2023. When a phone uses its secret code (the key that keeps its messages private), its power draw flickers very slightly in step with that code, and researchers recovered a key just by filming the power light of a speaker plugged into the same hub. It took about an hour of the phone using its key nonstop.',
      book: 'Chapter 6, the power-light question',
    },
    {
      line: 'Ding ding! Work the memory chips just right, they hum a radio song!',
      words: 'they hum a radio song',
      gloss: 'Also real, from 2015: researchers made a computer send radio signals to a nearby phone just by reading its memory chips in the right rhythm. Ripping out the Wi-Fi and speakers isn’t enough, and the book notes that drives can be spun to make noise and microphones run backwards as speakers.',
      book: 'Chapter 6, the sealed-computer question',
    },
    {
      line: 'One algae cell, too small to see, makes a copy in a few hours!',
      words: 'One algae cell',
      gloss: 'The host’s gotcha, straight from the book: a blade of grass is a sun-powered factory that builds a complete copy of itself, and some algae cells, a few thousandths of a millimeter across, copy themselves in hours using tiny built-in assembly lines called ribosomes. The skeptic’s “fantasy” (in the book he guesses ten meters and a week; the song stretches it to years) grows on every lawn.',
      book: 'Chapter 6, grass and algae',
    },
    {
      line: 'It spins the air to wood, a factory run on sun!',
      words: 'spins the air to wood',
      gloss: 'A tree is about half water from the ground; most of the rest is carbon, which it pulls out of the carbon dioxide in the air using sunlight. So physics already allows a machine that turns air into wood, and the book argues that a mind able to read and write DNA, life’s design language, could build such things to its own plans.',
      book: 'Chapter 6, trees made of air',
    },
    {
      line: '"Predict the shape a protein folds? Never!',
      words: 'the shape a protein folds',
      gloss: 'Proteins, the working parts of every living cell, are long chains that fold into precise shapes, and the shape decides what they do. In 2006 one of the book’s authors wrote that a superintelligence could learn to predict those folds; in 2008 many critics called that fantasy, saying it might need quantum computers or a thousand years of experiments.',
      book: 'Chapter 6, the protein-folding prediction',
    },
    {
      line: 'AlphaFold!',
      words: 'AlphaFold',
      gloss: 'An AI from Google DeepMind that cracked protein folding between 2018 and 2022, work that won a share of the 2024 Nobel Prize in Chemistry. It’s no superintelligence, just a narrow tool, and it did more than the 2006 prediction claimed: almost every protein, not just hand-picked easy ones.',
      book: 'Chapter 6, AlphaFold',
    },
    {
      line: "Nature's just the floor!",
      words: 'the floor',
      gloss: 'The book’s principle: whatever living things already do sets a lower bound on what a superintelligence could do. Nature isn’t the limit; the only ceiling is the laws of physics.',
      book: 'Chapter 6, nature’s lower bounds',
    },
    {
      line: 'every trick tonight is one that humans already know.',
      words: 'humans already know',
      gloss: 'The rule of this round, from the book: to play fair with skeptics, it allows only attacks that human science already understands, no weapons we can’t yet imagine. The real thing, it warns, would more likely hit us where we understand least.',
      book: 'Chapter 6, no magic sticks',
    },
    {
      line: 'Join us next week, when our contestant is all of humanity!',
      words: 'our contestant is all of humanity',
      gloss: 'The chapter ends by turning to a story, “once upon a time in the near future”, in which a superintelligence gets its chance and humanity is the contestant for real.',
      book: 'Chapter 6, once upon a time',
    },
  ],
  open: 'The examples show what physics and biology already allow, not a forecast of what an AI would do; the authors’ best guess is that a real attack would be something nobody has thought of. They also admit the later steps, from predicting proteins to engineering new kinds of life, are still debated, though they don’t think it’s a hard call.',
  voices: { spoken: 'The announcer', lead: 'The hostess', duet: 'Mr. Soberskeptic' },
};

export default note;
