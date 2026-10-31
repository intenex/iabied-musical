import type { SongNote } from './types.ts';

/**
 * No. 17 Ladder in the Dark: the programme note. Written from docs/book/17-ladder-in-the-dark.md and the book's
 * Chapter 12 (the ladder, the incentives, the calculation nobody can do, the CERN proposal, its last paragraph), Chapter 13
 * (no country or billionaire may climb; nothing magic about any chip count), Chapter 14's restatement and the
 * Introduction's AI arms race. The dollar rungs are the book's illustration; the seventh rung's comparison with world
 * income is our arithmetic. Footnote lines are spelled exactly as songs/17-ladder-in-the-dark/timing.json.
 */
const note: SongNote = {
  idea: 'Every rung pays more, and nobody knows which one explodes.',
  why: 'The usual case for racing ahead on AI is that if we stop, someone worse will win. The book’s answer is that each step up pays more, nobody can say which step is fatal, and whoever takes it kills everyone, so the only way out is for everyone to stop climbing together.',
  analogy: [
    {
      inSong: 'A ladder whose every rung pays five times more',
      inAI: 'Each more powerful AI is worth far more money than the last. The reward is easy to see; the danger isn’t.',
      at: 47.8,
    },
    {
      inSong: 'The top rung, which blows up the ladder and everyone on Earth',
      inAI: 'Somewhere ahead is an AI too capable to control, and nobody can tell which step that is.',
      at: 54.34,
    },
    {
      inSong: 'The boss who’s “eighty percent sure” he can tame the blast',
      inAI: 'A leader convinced his own hands are the safe ones feels he must get there first.',
      at: 75.26,
    },
    {
      inSong: '“One more rung. One more rung.”',
      inAI: 'Surviving a step proves nothing: we’re back in the same dark, choosing again, until one step is the last.',
      at: 131.11,
    },
    {
      inSong: 'One world lab, with every nation on the ladder',
      inAI: 'Pooling the climbers ends the race but not the climb. Nobody alive knows how to make the top safe.',
      at: 137.34,
    },
  ],
  notes: [
    {
      line: 'Picture every AI company on a ladder in the dark.',
      words: 'a ladder in the dark',
      gloss: 'The book’s own image. The dark is everything nobody knows: how capable an AI must be to secretly copy itself onto the internet, when one will start faking its tests, and where the point of no return is.',
      book: 'Chapter 12, the ladder',
    },
    {
      line: 'First rung: ten billion dollars.',
      words: 'ten billion dollars',
      gloss: 'The book’s illustrative numbers, not any company’s real earnings: 10 billion, then 50 billion, 250 billion and 1.25 trillion dollars. Keep multiplying by five and the seventh rung pays more than the whole world earns in a year (our arithmetic, not the book’s).',
      book: 'Chapter 12, the ladder',
    },
    {
      line: 'Boss says, "If I stop, somebody else climbs higher',
      words: 'If I stop, somebody else climbs higher',
      gloss: 'The book’s account of the trap: no single company can stop the field, so if one stops, another climbs instead. It adds that a boss who truly thinks his project is the least bad should say loudly that shutting down every project, his own included, would be better still.',
      book: 'Chapter 12, the incentives, and its footnote',
    },
    {
      line: 'Better me up top than a worse one, a liar',
      words: 'a worse one, a liar',
      gloss: 'The boss talking, not the book, which never calls rival companies liars. It does describe AI founders who worry that the “wrong people” will get superhuman AI first, and answers that nobody gets to “have” one: the only winner of that race would be the AI itself.',
      book: 'Introduction, the AI arms race',
    },
    {
      line: "And real AI bosses say that number out loud. It's true.",
      words: 'real AI bosses say that number out loud',
      gloss: 'True: heads of AI companies have publicly put the chance that what they’re building kills literally everyone at about one in five. The book’s question is why they rush ahead anyway; its answers are rivals, money and sincere dreams.',
      book: 'Chapter 12, the one-in-five executives',
    },
    {
      line: 'World leaders climbing, "national security"',
      words: 'national security',
      gloss: 'Governments feel the same pull. No leader wants their country’s economy left behind while foreign companies climb, and another rung can look vital for defense if rival countries will climb anyway.',
      book: 'Chapter 12, the ladder',
    },
    {
      line: 'Is it two-fifty-seven thousand AI chips? Nobody can do that sum',
      words: 'two-fifty-seven thousand AI chips',
      gloss: 'A deliberately made-up number. The trap would be manageable if scientists could agree the danger starts at exactly 257,000 chips, but nobody can do that calculation for AI; there’s nothing magic about any count, and no one knows that one chip fewer is safe.',
      book: 'Chapter 12, the calculation nobody can do; Chapter 13, nothing magic about 100,000',
    },
    {
      line: 'Build one world lab, put every nation on the ladder',
      words: 'one world lab',
      gloss: 'A real proposal: in 2025 the head of a leading AI lab suggested an international AI project like CERN, the shared physics lab near Geneva. The book says it would help a little if AI development were banned everywhere else, but wouldn’t solve the problem if it kept building stronger AI: an alliance of nations in the year 1100 couldn’t have overseen a nuclear power plant either.',
      book: 'Chapter 12, the CERN proposal',
    },
    {
      line: "It doesn't matter who's in charge",
      words: "It doesn't matter who's in charge",
      gloss: 'How the book’s chapter opens its last paragraph, said again two chapters later: it doesn’t matter whether an AI smarter than us is built by kind companies or selfish ones, in the East or the West, by reckless optimists or people who say they respect the problem. Nobody has the knowledge to make one that does their bidding.',
      book: 'Chapter 12, its last paragraph; Chapter 14, the restatement',
    },
    {
      line: "It doesn't matter whose flag is on the rung",
      words: 'whose flag is on the rung',
      gloss: 'The book exempts no one: not North Korea, not a billionaire with 100,000 chips, not the American, British or Chinese militaries. If any one of them is allowed to climb, nobody else will hold back.',
      book: 'Chapter 13, no country may climb',
    },
    {
      line: "Easy to call: if we keep climbing, we don't make it.",
      words: 'Easy to call',
      gloss: 'A callback to the book’s opening idea, and the first song’s: some predictions are hard calls and some are easy. Which rung is fatal, and when we reach it, is hard to call; that climbing forever ends badly is easy.',
      book: 'Chapter 12, the easy call and the hard call',
    },
    {
      line: 'Climb down.',
      words: 'Climb down',
      gloss: 'The book’s words are “back off.” It doesn’t mean smashing computers or giving up the AI we already use: the ask is to stop building more powerful AI, everywhere at once, while nobody knows where the top is. How that could work is the next song.',
      book: 'Chapter 12, the last paragraph; Chapter 13, the one thing it asks',
    },
  ],
  open: 'The book admits the next rung might well be fine, and that nobody, its authors included, can say when the fatal one comes. What it won’t accept is betting everyone on that uncertainty, one rung at a time.',
};

export default note;
