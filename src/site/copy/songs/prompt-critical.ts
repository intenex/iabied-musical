import type { SongNote } from './types.ts';

/**
 * No. 14 Prompt Critical: the programme note. Written from docs/book/14-prompt-critical.md and the book's Chapter 10,
 * "A Cursed Problem" (the nuclear-reactors section: the four curses, Fermi's pile, the night, the lessons, its
 * footnotes and endnotes 6–10, 12), with Chapter 12 for the teakettle. Footnote lines are spelled exactly as
 * songs/14-prompt-critical/timing.json.
 */
const note: SongNote = {
  idea: 'A reactor’s red line is known, and an AI’s isn’t.',
  why: 'Chernobyl exploded although everyone wanted it safe, because four things made it hard to control: speed, a razor-thin margin, a reaction that fed itself, and complications that surprised even the experts. An AI smarter than us would have all four, worse, plus what no reactor ever had: it could improve itself on purpose and tell its operators everything was fine.',
  analogy: [
    {
      inSong: 'Sixty-five slow sparks that give people time to steer',
      inAI: 'AI runs on chips faster than any chain reaction; a pause for people to react would have to be built in, and could fail.',
      at: 55.42,
    },
    {
      inSong: '10,006 is safe; 10,065 is gone',
      inAI: 'A little more intelligence may be all that separates a handy helper from a mind that takes off on its own.',
      at: 92.92,
    },
    {
      inSong: 'Cooling water that boils away, so it runs hotter still',
      inAI: 'A smart enough AI could build a smarter one, and that one a smarter one still: a reaction that feeds itself.',
      at: 121.36,
    },
    {
      inSong: 'Brake rods with speed-up tips: a brake that hits the gas',
      inAI: 'Clever safety designs fail in ways nobody foresaw, and an AI is billions of numbers nobody can read.',
      at: 134.66,
    },
    {
      inSong: 'Two gauges, and only the reactor’s has a red line',
      inAI: 'Physics marks a reactor’s danger point in advance. For an AI mind, nobody knows where the line is.',
      at: 255.22,
    },
  ],
  notes: [
    {
      line: 'Everybody wanted it safe.',
      words: 'Everybody wanted it safe',
      gloss: 'Chernobyl’s Unit 4 exploded during a safety test on 26 April 1986; 31 people died in the immediate aftermath, mostly firefighters and plant crew. Leaders had ordered that reactors must not explode, engineers’ careers depended on it, and the crew’s own lives were at stake. Good intentions didn’t make the machine safe.',
      book: 'Chapter 10, nuclear reactors',
    },
    {
      line: 'Out of every ten thousand sparks, sixty-five are slow.',
      words: 'sixty-five are slow',
      gloss: 'The song’s sparks are neutrons, the particles a splitting atom throws off. Most fly out at once, but 0.65 percent come seconds later, and because the reaction has to wait for these “delayed neutrons,” its power changes over minutes instead of milliseconds: slow enough for people to steer.',
      book: 'Chapter 10, the curse of speed',
    },
    {
      line: 'Make it six more than that, it creeps up slow. It has to wait for the slow ones.',
      words: 'six more than that',
      gloss: 'The book’s numbers, turned into whole sparks: 10,006 per 10,000 is what the very first reactor ran at, and 10,065 is “prompt critical,” where a reactor doesn’t just melt down but blows itself apart. Physicists write these as 1.0006 and 1.0065; the book switched to percentages to make the gap visible, and apologized to the physicists.',
      book: 'Chapter 10, the curse of narrow margins, and its endnote',
    },
    {
      line: 'For a reactor, the math tells you where that line is.',
      words: 'the math tells you where that line is',
      gloss: 'Enrico Fermi’s team, building the first reactor in Chicago in 1942, calculated exactly where the line was before going near it. The book imagines the alternative, someone stacking uranium bricks to see what happens, and a Chicago exclusion zone instead of a Chernobyl one.',
      book: 'Chapter 10, Fermi’s first reactor',
    },
    {
      line: 'But nobody knows the line for an AI mind.',
      words: 'nobody knows the line for an AI mind',
      gloss: 'The song’s whole argument. Nobody can calculate how capable an AI can get before it can no longer be controlled; the book says this problem would be frightening even if we knew how much margin we had, and we don’t.',
      book: 'Chapter 10, what the lessons add up to',
    },
    {
      line: 'In this reactor, the cooling water was a brake.',
      words: 'the cooling water was a brake',
      gloss: 'Chernobyl’s design used cheaper fuel plus graphite to keep the reaction going, and with graphite around, water slows the reaction. So overheating boiled the water away, which sped the reaction up, which boiled more water. In better designs it’s the reverse: losing water slows things down.',
      book: 'Chapter 10, the curse of self-amplification',
    },
    {
      line: 'But each rod had a tip on the end that speeds it up.',
      words: 'a tip on the end that speeds it up',
      gloss: 'The rods ended in graphite, which boosts the reaction. On paper that made them stronger brakes once fully down, but after design changes the graphite was a little shorter than the fuel, and nobody realized it mattered: slammed down, the rods first drove graphite into the bottom of the core, where it was already hottest.',
      book: 'Chapter 10, the curse of complications',
    },
    {
      line: 'The rules say keep fifteen in.',
      words: 'keep fifteen in',
      gloss: 'Strictly, the rule was a safety margin counted in rods, with a minimum of fifteen; that night it was down to eight. The test had already been called off three times, and in the Soviet system of the day, skipping a scheduled safety test could get you fired.',
      book: 'Chapter 10, the night of the explosion, and its endnote',
    },
    {
      line: "A reactor can't think, can't plan, can't lie.",
      words: "can't think, can't plan, can't lie",
      gloss: 'The book’s sharpest point: Chernobyl was hard to control even though it was dumb. An overheating reactor never redesigns itself to run hotter, or lulls its operators until it’s ready to blow; a smart enough AI could do both, which makes every curse worse.',
      book: 'Chapter 10, the lessons',
    },
    {
      line: 'For millions of years, apes got by.',
      words: 'apes got by',
      gloss: 'The book’s picture of a narrow margin. Our ancestors spent millions of years as clever apes, then got a little smarter and went from farming to writing to science to spaceflight; an AI that’s a handy office helper and one that takes off on its own may be just as close.',
      book: 'Chapter 10, the lessons',
    },
    {
      line: "don't pull the brake rods out. Shut it down.",
      words: 'Shut it down',
      gloss: 'The chapter’s rule for any machine with these curses: if you don’t know exactly what’s happening inside, stop it the moment it acts strange, before it looks dangerous. Chernobyl’s crew did the opposite, pulling rods to keep a failing test alive. “Shut It Down” is also the book’s chapter on what to do, and No. 18.',
      book: 'Chapter 10, the extra lesson',
    },
    {
      line: "The reactor's top science adviser said it was as safe as a teakettle.",
      words: 'as safe as a teakettle',
      gloss: 'From a later chapter: the official line was that reactors like Chernobyl’s could not explode, and the design’s lead scientific consultant boasted it was as safe as a teakettle. Even after it blew, senior staff refused to believe it. That kind of calm denial is the subject of No. 16.',
      book: 'Chapter 12, Chernobyl’s denial',
    },
  ],
  open: 'The book is not against nuclear power: its authors call it one of the cleanest energy sources, with small risks in modern designs. These curses can be beaten, it says, and reactors that don’t explode are the proof; the trouble is meeting all four, worse, in a machine nobody understands.',
  voices: { spoken: 'The engineer', lead: 'The engineer', duet: 'The reactor’s gauge' },
};

export default note;
