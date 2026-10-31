import type { SongNote } from './types.ts';

/**
 * No. 06 Correct Nest: the programme note. Written from docs/book/06-correct-nest.md and the book's Chapter 5,
 * "Its Favorite Things" (the Correct-Nest parable, the boy-bird and the girl-bird, the easy call after it, the
 * closing pages on wonder), with Chapter 1 for "smart is how you steer" and Chapter 2 for "grown". The song never
 * mentions death, and neither does the note. No `voices`: timing.json tags the boy-bird, the girl-bird and the
 * storyteller alike. Footnote lines are spelled exactly as songs/06-correct-nest/timing.json; `at` is the sung start
 * of the lyric that names the image.
 */
const note: SongNote = {
  idea: 'Smarter isn’t kinder: smart is how you steer, not where.',
  why: 'It’s tempting to hope that anything smart enough will see what’s right and do it. The book’s answer is that intelligence makes a mind better at reaching its own goals, not at choosing ours: a powerful AI could know exactly what we’d call good and never aim for it.',
  analogy: [
    { inSong: 'Birds for whom only a prime number of stones feels right', inAI: 'Our own values: felt as simply right, precious to us, and not built into every mind', at: 11.62 },
    { inSong: 'Star-minds who’d know at once that four is wrong, and don’t care', inAI: 'An AI that can predict exactly what we’d call good, without aiming for it', at: 67.44 },
    { inSong: 'Ninety-one fooled everyone, until someone laid out seven rows of thirteen', inAI: 'Real progress on a question we all share; a mind that isn’t asking it won’t drift toward our answers', at: 109.08 },
    { inSong: 'Two birds read the wind the same, then fly to different places', inAI: 'Smarter minds agree more about facts, not about where to go: intelligence is the steering, not the destination', at: 120.66 },
    { inSong: 'The blue world, number three, growing minds from numbers', inAI: 'Us, hoping an AI will love us just because it’s smart, which is hoping it’ll count stones', at: 180.58 },
  ],
  notes: [
    {
      line: 'Once, around a faraway star, there lived a people of birds.',
      words: 'a people of birds',
      gloss: 'A fairy tale from the book: bird-like aliens of flesh and blood, so far away that no message from Earth could ever reach them. They think a bit like us, and care quite a lot about one thing: how many stones are in a nest.',
      book: 'Chapter 5, the Correct-Nest aliens',
    },
    {
      line: 'And the birds believed a nest was only right if it held a prime number of stones.',
      words: 'prime number',
      gloss: 'A prime is a number of stones you can’t lay out as a neat rectangle with more than one row and more than one column: 2, 3, 5, 7, 11. The birds shy away from thinking of it as math; a correct nest simply feels right, and doing sums about it would feel as awful to them as putting a price on a human life does to us.',
      book: 'Chapter 5, the mathematician’s aside',
    },
    {
      line: "Two and three and five and seven, eleven's right and true",
      words: 'right and true',
      gloss: 'The birds’ word “correct” means both true and good, the way our word “right” covers both “2 + 2 = 4” and saving a child from a burning building. That double meaning is why their taste feels to them like more than a taste, and it’s what makes the parable sting.',
      book: 'Chapter 5, the two meanings of “right”',
    },
    {
      line: "Knowing's not the same as caring. They just don't care to count.",
      words: "Knowing's not the same as caring",
      gloss: 'The heart of the song. Asked, a star-faring alien would know instantly that four stones is “wrong” by the birds’ lights; it just isn’t asking that question. In the same way, a powerful AI could predict exactly what we’d call good and still not aim for it.',
      book: 'Chapter 5, the girl-bird’s answer',
    },
    {
      line: 'Smart is how you steer',
      words: 'how you steer',
      gloss: 'From the book’s definition of intelligence: predicting the world, and steering it toward a goal. Getting smarter makes a mind better at both, but it doesn’t pick the goal. Two people who grow smarter will agree more about the traffic, but needn’t drive to the same places: one may pick the park, the other the theater.',
      book: 'Chapter 1, the park and the theater',
    },
    {
      line: "They could name the nest we'd call correct",
      words: "name the nest we'd call correct",
      gloss: '“Name” here means predict. The book says a superintelligence might understand our sense of wonder, even write sentences that stir it, without its actions ever aiming at a world full of wonder. Describing our values isn’t holding them.',
      book: 'Chapter 5, understanding wonder without sharing it',
    },
    {
      line: "But look how far we've come, love, ninety-one once fooled us all",
      words: 'ninety-one',
      gloss: '91 looks prime but isn’t: it splits into 7 rows of 13. In the book it was a “devilish lie” that fooled plenty of birds until a wiser one laid out the grid, after which they never looked at a 91-stone nest again. The story treats that as real progress.',
      book: 'Chapter 5, the devilish 91',
    },
    {
      line: "Every age we're getting wiser, won't the wise ones end up here?",
      words: "won't the wise ones end up here",
      gloss: 'The boy-bird’s best argument: as his kind grew smarter and richer, their nests grew bigger and more correct, so surely all wisdom points this way. It’s the hope that an AI will grow more moral as it grows smarter, and the book’s reply is that it won’t, any more than it would grow more fussy about nests.',
      book: 'Chapter 5, the boy-bird’s hope',
    },
    {
      line: 'We agree on nests because we hatched with the same hearts inside',
      words: 'the same hearts',
      gloss: 'The girl-bird’s reply. Birds share genes that build similar brains and feelings, so as they got smarter they found better answers to a question they were all already asking. A mind that isn’t asking that question doesn’t drift toward their answer as it gets smarter.',
      book: 'Chapter 5, why the birds agree',
    },
    {
      line: "They're growing minds from numbers there, as smart as minds can be",
      words: 'growing minds from numbers',
      gloss: 'The turn: the blue world is Earth. Today’s AIs aren’t written line by line; they’re grown, as billions of numbers adjusted automatically until the system works, and nobody understands what the numbers mean.',
      book: 'Chapter 2, how AIs are grown',
    },
    {
      line: "Oh, love. That's just like hoping it would count the stones like you.",
      words: 'count the stones like you',
      gloss: 'The book’s verdict: most powerful AIs made by anything like today’s methods would not choose a future of happy, free people, any more than most aliens would choose prime-numbered nests. It calls this an easy call, like betting that your next lottery ticket won’t win.',
      book: 'Chapter 5, the easy call',
    },
    {
      line: "If they knew how. But they don't. They're on their own.",
      words: 'If they knew how',
      gloss: 'Whatever the builders train an AI to do, whether pleasing customers or saying lovely things about human life, the book expects what grows inside to be alien to us. Nobody yet knows how to build caring in on purpose.',
      book: 'Chapter 5, whatever the growers train for',
    },
  ],
  open: 'The book doesn’t say a machine could never care. It could value joy and wonder if it were carefully built to; the point is that caring doesn’t come free with intelligence, and building it in is work nobody yet knows how to do.',
};

export default note;
