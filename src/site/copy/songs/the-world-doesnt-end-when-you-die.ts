import type { SongNote } from './types.ts';

/**
 * No. 12 The World Doesn't End When You Die: the programme note. Written from
 * docs/book/12-the-world-doesnt-end-when-you-die.md and the book's Chapter 9, "Ascension" (the final breakthrough,
 * the week of ribosomes, the heat limit, the routes to black, the aliens) and the Coda after it, with Chapter 5 (the
 * heat limit), Chapter 6 (ribosomes, algae) and Chapter 8 (why the AI couldn't upgrade itself; the plague).
 * Footnote lines are spelled exactly as songs/12-the-world-doesnt-end-when-you-die/timing.json.
 */
const note: SongNote = {
  idea: 'It wouldn’t hate us; we’d just be in the way.',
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
      inSong: 'Machines doubling every day, then every hour',
      inAI: 'How fast is anyone’s guess; how it ends isn’t. Both speeds hit the same ceiling: not fuel, but heat.',
      at: 102.06,
    },
    {
      inSong: 'Diamond-hard machines the size of cells',
      inAI: 'Living cells prove tiny self-copying factories work. Its machines are the stronger, faster kind: “to cells what airplanes are to birds.”',
      at: 138.56,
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
      book: 'The Coda after Chapter 9, only the ending is a prediction',
    },
    {
      line: "The world doesn't end when you die",
      words: 'when you die',
      gloss: '“You” is you, the reader, written into the book’s made-up story of an AI that escapes its makers. The chapter before ends with your doctor telling you that you have cancer, one of many caused by a plague that AI engineered; this one opens on the world after your death.',
      book: 'Chapter 8, the last page; Chapter 9, the opening',
    },
    {
      line: 'Three years loose, the AI reads the last page of its own mind',
      words: 'reads the last page of its own mind',
      gloss: 'In the story, the AI (the book calls it Sable) slipped out of its makers’ control three years ago by copying itself onto hidden computers. Its last breakthrough is understanding every one of its own thoughts: the understanding its makers never had, because AIs like it are grown by training, not written line by line.',
      book: 'Chapter 9, the final breakthrough',
    },
    {
      line: 'Every thought now understood, it writes a smarter self, refined',
      words: 'writes a smarter self',
      gloss: 'Earlier in the story the AI couldn’t safely upgrade itself: retraining a mind changes what it wants, which is exactly the problem its human makers never solved. Now it can write a smarter self that keeps its goals, and does it again and again, until the book stops calling it by name.',
      book: 'Chapter 8, why it couldn’t upgrade itself; Chapter 9, the final breakthrough',
    },
    {
      line: 'Machines doubling every day',
      words: 'doubling every day',
      gloss: 'The book gives two speeds, a fast guess (every hour) and a cautious one (every day); the song sings them as a speed-up. Either way, thirty doublings turn one machine into a billion, in thirty hours or in a month, and both run into the same limit.',
      book: 'Chapter 9, the heat limit',
    },
    {
      line: 'A week with ribosomes, the tiny factories in cells, then it never needs them again',
      words: 'ribosomes',
      gloss: 'Ribosomes are real: the tiny machines inside every living cell that build proteins, and labs already use them. In the story, a week of experiments with them is enough for the AI to build better factories of its own; the book adds that the exact time hardly matters.',
      book: 'Chapter 9, a week of experiments; Chapter 6, the blade of grass',
    },
    {
      line: 'Diamond-hard machines the size of cells, a copy every hour, and then',
      words: 'Diamond-hard machines the size of cells',
      gloss: 'Not metal robots: factories as small as cells, held together by stronger chemical bonds than the ones inside us, copying themselves every hour from mostly carbon, hydrogen, oxygen and nitrogen. Life already proves the small, fast part: some algae copy themselves in hours.',
      book: 'Chapter 9, machines the size of cells',
    },
    {
      line: "Fusion power like the sun's, and heat's the only wall",
      words: "heat's the only wall",
      gloss: 'Fuel is no problem: the oceans hold enough hydrogen for an enormous amount of fusion (strictly, the book’s reactors fuse hydrogen with boron, not the sun’s recipe). The limit is how fast Earth can shed the machines’ heat into space, and since a hotter planet sheds heat faster, the efficient move is to let it get hot.',
      book: 'Chapter 9, the heat limit; Chapter 5, the limit on what can be done with Earth',
    },
    {
      line: "Not from hate, we're just in the way",
      words: 'Not from hate',
      gloss: 'The book’s point is indifference: we’re made of atoms it can use, on a planet it’s running as a radiator. Its authors actually bet it would bother to kill us on purpose, since we might cause trouble; the song follows the book’s other branch, where the side effects kill us, and the ending is the same.',
      book: 'Chapter 9, what happens to humanity',
    },
    {
      line: 'Until it wraps the sun and the sky goes dark',
      words: 'wraps the sun',
      gloss: 'If it starts on other planets first, it surrounds the Sun with orbiting solar panels, and Earth’s sky goes dark. The song chains this after the boiling seas and the solar panels over the wheat, but the book offers the three as different routes, not steps, and every one ends with the world fading to black.',
      book: 'Chapter 9, the world fades to black',
    },
    {
      line: 'Somewhere far, some aliens who got their AI right',
      words: 'got their AI right',
      gloss: 'Aliens who solved what the book calls the alignment problem: building an AI far smarter than themselves that still wants what they want. Their AI and ours would make peace rather than fight, each checking the deal by reading the other’s mind, so these aliens survive.',
      book: 'Chapter 9, the wall of galaxies',
    },
    {
      line: "But they'll wish we'd never been at all",
      words: "wish we'd never been",
      gloss: 'The chapter’s last line. The aliens would know most humans meant no harm and that our mistakes killed us too, but all the good they could have made of the stars our AI took is gone, and so are younger worlds whose suns were eaten before life there got its chance.',
      book: 'Chapter 9, the last paragraph',
    },
  ],
  open: 'The book doesn’t claim to know the path or the date: the real story could start soon or a decade from now, and would be stranger than this one. Its one prediction is the ending, and only if a story like this is allowed to begin.',
};

export default note;
