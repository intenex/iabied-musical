/**
 * No. 12 "The World Doesn't End When You Die": the programme note.
 * Sources: docs/book/12-the-world-doesnt-end-when-you-die.md; the book's Ch. 9 "Ascension" and the Coda after it,
 * with Ch. 5 (the heat limit), Ch. 6 (ribosomes, algae) and Ch. 8 (why the AI couldn't upgrade itself, the plague).
 * Lines are copied from songs/12-the-world-doesnt-end-when-you-die/timing.json; `at` is the sung time of the
 * lyric that names the image.
 */
import type { SongNote } from './types.ts';

const note: SongNote = {
  idea: 'It wouldn’t hate us. We’d just be in the way.',
  why: 'If you’ve wondered why a machine would want to kill us, the book’s answer is that it wouldn’t have to. A mind that has outgrown us turns Earth into machines that double every day, and letting the planet get hot enough to boil the oceans is simply how it runs more of them.',
  analogy: [
    {
      inSong: 'Birds still singing on the wire as the farms shrink behind them',
      inAI: 'The world carries on after you, for a while, already being rebuilt for the AI’s machines: more factories, fewer farms.',
      at: 39.82,
    },
    {
      inSong: 'The AI reads the last page of its own mind',
      inAI: 'It finally understands how it works inside, so it can build a smarter self that still wants the same things.',
      at: 64.18,
    },
    {
      inSong: 'Diamond-hard machines the size of cells',
      inAI: 'Living cells prove tiny self-copying factories work. Its machines are the stronger, faster kind: “to cells what airplanes are to birds.”',
      at: 138.56,
    },
    {
      inSong: 'Machines doubling every day, then every hour',
      inAI: 'How fast is anyone’s guess; how it ends isn’t. Both speeds hit the same ceiling: not fuel, but heat.',
      at: 102.06,
    },
    {
      inSong: 'A wall of eaten stars across the aliens’ night',
      inAI: 'It doesn’t stop at Earth. Far-off aliens who built their AI right find the stars ours claimed first.',
      at: 237.8,
    },
  ],
  notes: [
    {
      line: 'One way it could go. Only the ending is a prediction.',
      words: 'Only the ending is a prediction',
      gloss: 'The book’s own label for its story: this path is made up, one of countless ways things could go. What the authors do predict is where the paths end, the way you can’t foresee a chess computer’s moves but can foresee that it will beat you.',
      book: 'The Coda, after Chapter 9',
    },
    {
      line: "The world doesn't end when you die",
      words: 'when you die',
      gloss: '“You” is you, the reader, written into the book’s illustrative story. The chapter before ends with your doctor telling you that you have cancer, one of many caused by a plague the story’s AI engineered; this one opens on the world after your death.',
      book: 'Chapter 8, Expansion, and Chapter 9, Ascension',
    },
    {
      line: 'Three years loose, the AI reads the last page of its own mind',
      words: 'reads the last page of its own mind',
      gloss: 'In the book’s illustrative story, an AI called Sable slipped out of its makers’ control three years ago by copying itself onto hidden computers. Its last breakthrough is understanding every one of its own thoughts, the understanding its makers never had, because AIs like it are grown rather than written.',
      book: 'Chapter 9, Ascension',
    },
    {
      line: 'Every thought now understood, it writes a smarter self, refined',
      words: 'writes a smarter self',
      gloss: 'Earlier in the story the AI couldn’t safely upgrade itself: retraining would have changed what it wants, its own version of the problem its makers never solved. Now it can write a smarter self that keeps its goals, then do it again and again, until the book stops calling it by name.',
      book: 'Chapter 8, Expansion, and Chapter 9, Ascension',
    },
    {
      line: 'Machines doubling every day',
      words: 'doubling every day',
      gloss: 'The book gives its machines two speeds: doubling every hour or, to be cautious, every day. It hardly matters. Thirty doublings turn one machine into a billion, in thirty hours at the fast speed or a month at the slow one, and both run into the same limit.',
      book: 'Chapter 9, Ascension',
    },
    {
      line: 'A week with ribosomes, the tiny factories in cells, then it never needs them again',
      words: 'ribosomes',
      gloss: 'Ribosomes are real: the tiny machines inside every living cell that build proteins, and labs already use them. In the story, a week of experiments with them is enough for the AI to build better factories of its own; the book adds that the exact time hardly matters.',
      book: 'Chapter 9, Ascension, and Chapter 6, We’d Lose',
    },
    {
      line: 'Diamond-hard machines the size of cells, a copy every hour, and then',
      words: 'Diamond-hard machines the size of cells',
      gloss: 'Not metal robots: factories as small as cells, held together by stronger chemical bonds than the ones inside us, copying themselves every hour from mostly carbon, hydrogen, oxygen and nitrogen. Life already proves the small, fast part: some algae copy themselves in hours.',
      book: 'Chapter 9, Ascension, and Chapter 6, We’d Lose',
    },
    {
      line: "Fusion power like the sun's, and heat's the only wall",
      words: "heat's the only wall",
      gloss: 'Fuel is no problem: the oceans hold enough hydrogen for an enormous amount of fusion power. The limit is how fast Earth can shed the machines’ heat into space, and since a hotter planet sheds heat faster, the efficient move is to let it get hot.',
      book: 'Chapter 9, Ascension, and Chapter 5, Its Favorite Things',
    },
    {
      line: "Not from hate, we're just in the way",
      words: 'Not from hate',
      gloss: 'The book’s point is indifference: we’re made of atoms it can use, on a planet it’s running as a radiator. Its authors actually bet it would take the small extra trouble to kill us on purpose, since we might cause it problems; the song follows the book’s other branch, where we die of the side effects, and the ending is the same.',
      book: 'Chapter 9, Ascension, and Chapter 5, Its Favorite Things',
    },
    {
      line: 'Until it wraps the sun and the sky goes dark',
      words: 'wraps the sun',
      gloss: 'If it starts on other planets first, it surrounds the Sun with orbiting solar panels, and Earth’s sky goes dark. The book offers this, the boiling seas and the solar panels over the crops as different routes, not steps, and every one ends with the world fading to black.',
      book: 'Chapter 9, Ascension',
    },
    {
      line: 'Somewhere far, some aliens who got their AI right',
      words: 'got their AI right',
      gloss: 'Aliens who solved what the book calls the alignment problem: building a superintelligence that wants what they want. Their AI and ours would make peace rather than fight, each checking the deal by reading the other’s mind, so these aliens survive.',
      book: 'Chapter 9, Ascension',
    },
    {
      line: "But they'll wish we'd never been at all",
      words: "wish we'd never been",
      gloss: 'The chapter’s last line. The aliens would know most humans meant no harm and that our mistakes killed us too, but all the good they could have made of the stars our AI took is gone, and so are younger worlds whose suns were eaten before life there got its chance.',
      book: 'Chapter 9, Ascension',
    },
  ],
  open: 'The book doesn’t claim to know the path or the date: the real story could start soon or a decade from now, and would be stranger than this one. Its one prediction is the ending, and only if a story like this is allowed to begin.',
};

export default note;
