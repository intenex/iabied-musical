import type { SongNote } from './types.ts';

/**
 * No. 15 Lead Into Gold: the programme note. Written from docs/book/15-lead-into-gold.md and the book's Chapter 11,
 * "An Alchemy, Not a Science" (the parable, the alchemy phase, the lab leaders' plans, superalignment, rocket four and
 * its endnotes 9–12, the closing pages), with Chapter 12 (the race, the dreams) and Chapter 13 (the chips). The book
 * names living people here; the note uses roles only. Protons (82 and 79) and atom smashers are checked facts outside
 * the book (the brief › Facts). Footnote lines are spelled exactly as songs/15-lead-into-gold/timing.json.
 */
const note: SongNote = {
  idea: 'Feeling close isn’t being close.',
  why: 'AI companies talk about safety the way alchemists talked about gold: confident slogans (it’ll love the truth, it’ll obey, the AI will fix the AI), not designs anyone can check. Guesswork is how many sciences start, and that’s fine when only the guesser pays; here, as under the King’s rule, one failure takes the whole town, and the town is everyone.',
  analogy: [
    {
      inSong: 'Lead that looks more golden with every recipe',
      inAI: 'AI makers have recipes that produce results but no theory of why, so they can feel close without being close.',
      at: 28.34,
    },
    {
      inSong: 'The King hangs a failure’s whole hometown',
      inAI: 'If one AI company gets it wrong, everyone pays, including billions who never chose to play.',
      at: 38.88,
    },
    {
      inSong: '“If I don’t go, then someone will!”',
      inAI: 'AI companies reason that if they stop, someone less careful will win the race.',
      at: 45.88,
    },
    {
      inSong: 'Lock the potions and stop every alchemist, him included',
      inAI: 'The book’s proposal: stop every AI company, not just rivals, and keep the chips AIs are grown on under watch.',
      at: 71.82,
    },
    {
      inSong: 'Rocket four, with a mother’s children aboard',
      inAI: 'The rocket is all of us: everyone is on board, and its builders can’t show why it won’t explode.',
      at: 147.82,
    },
  ],
  notes: [
    {
      line: 'Whoever tries and fails, he hangs, and their whole hometown with them.',
      words: 'their whole hometown with them',
      gloss: 'The song’s story is a parable from the book, set in a town that never was. The chapter’s key point: bold optimists who risk only themselves are how science learns, but it’s different when failure kills people who never volunteered, and different again when it kills everyone.',
      book: 'Chapter 11, the opening parable; the bright optimists',
    },
    {
      line: "I'm close! I'm so close! I can feel it in my bones!",
      words: "I'm so close",
      gloss: 'His evidence is color: heated with calamine, a zinc ore, the lead looks brassy; boiled with sulfur (and, in the book, aged urine), it gets a yellow sheen. But lead has 82 protons and gold has 79, and no heat or chemical reaches inside an atom, so looking more like gold is no progress at all.',
      book: 'Chapter 11, the opening parable',
    },
    {
      line: "If I don't go, then someone will!",
      words: 'someone will',
      gloss: 'The race logic, almost word for word from the parable: if I don’t try, someone worse and more selfish will. The book hears the same reasoning in AI, where no single company can stop the field alone, and it stresses that many of the racers are sincere idealists, the kindest dreaming of ending every disease.',
      book: 'Chapter 11, the opening parable; Chapter 12, why they rush ahead',
    },
    {
      line: 'There is no winner but Death',
      words: 'no winner but Death',
      gloss: 'The sister’s line, straight from the book. If nobody knows how to do it, it doesn’t matter who enters the contest: every entrant loses, and so does everyone else. It’s the book’s title in miniature: if anyone builds it, everyone dies.',
      book: 'Chapter 11, the sister’s plea',
    },
    {
      line: "Why are you so sure I'll fail? Name the reason that says I can't!",
      words: "Name the reason that says I can't",
      gloss: 'The parable ends on his challenge: he knows of no principle of alchemy that proves he can’t. But alchemy had no principles yet, which is the whole problem, so the song gives the sister a reply the book doesn’t, the one a real engineer would accept: with everyone’s life at stake, show why it will work.',
      book: 'Chapter 11, the parable’s last line',
    },
    {
      line: "Five hundred years later, the alchemists aren't making gold.",
      words: "the alchemists aren't making gold",
      gloss: 'The song jumps to today (the five hundred years are its own), and the voices take new parts: the brother’s sings today’s AI leaders and a breezy engineer, the sister’s a worried mother. The book says that on safety, AI companies are still in the “alchemy phase”: recipes that work, since AIs are grown by training, and no real theory of what goes on inside.',
      book: 'Chapter 11, the alchemy phase',
    },
    {
      line: "\"We'll make it love the truth, and then it's bound to love us too!\"",
      words: 'love the truth',
      gloss: 'A real plan from the head of a major AI lab in 2023: an AI that seeks truth above all would be unlikely to wipe us out, because humans are an interesting part of the universe. The book’s reply: nobody knows how to install exact desires in an AI, and a truth-seeker could get more truth from our atoms arranged some other way.',
      book: 'Chapter 11, the truth-seeking plan',
    },
    {
      line: "\"We'll design its every wish!\"",
      words: 'design its every wish',
      gloss: 'This and “It’ll just obey!” paraphrase posts by a celebrated AI scientist: that we will engineer AIs’ desires, and can make them both superintelligent and submissive. The book’s reply: saying you will engineer an AI’s desires is not a method, and nobody has one.',
      book: 'Chapter 11, the prize-winning scientist’s posts',
    },
    {
      line: "\"We'll get the AI to fix the AI for you!\"",
      words: 'get the AI to fix the AI',
      gloss: 'A leading AI company’s flagship safety plan in 2023, nicknamed “superalignment”: have AI do the work of making AI safe. The book’s catch: an AI smart enough to solve that would itself be too dangerous to trust before the problem is solved.',
      book: 'Chapter 11, superalignment',
    },
    {
      line: "Relax! It won't! We didn't design it to!",
      words: "We didn't design it to",
      gloss: 'The rocket scene is the book’s parody: its breezy engineer echoes real public statements about AI almost line for line, starting with “Calm down.” The mother, an engineer herself, knows rockets explode without anyone designing them to, and that a real engineer can list the ways and say why each fix should work.',
      book: 'Chapter 11, rocket four',
    },
    {
      line: "Can't know until we launch it! But the experts say the risk's just ten or twenty percent!",
      words: 'ten or twenty percent',
      gloss: 'Odds that well-known figures have given for AI disaster. The book traces how they were made: one counted only the next ten years, and another has said he thinks it’s over 50 percent but rounds down because others think it’s less. For scale, crewed rockets have failed roughly once in a hundred flights.',
      book: 'Chapter 11, rocket four, and its endnotes',
    },
    {
      line: 'And neither are they.',
      words: 'neither are they',
      gloss: '“They” are today’s AI companies. Lead really can become gold, in an atom smasher, at a cost far above the gold’s worth; the alchemists failed not from one mistake but because they were nowhere near the knowledge it takes. The book says AI safety is in that same place: not impossible forever, just far beyond what anyone knows now.',
      book: 'Chapter 11, the closing pages',
    },
  ],
  open: 'The book grants that not every AI company is this cavalier, and calls the researchers trying to see inside AIs heroes. But it argues that one careless company is enough to sink everyone, and that seeing inside an AI is still a long way from knowing how to make it safe.',
  voices: { spoken: 'The sister, telling the story', lead: 'The brother', duet: 'The sister', choir: 'Brother and sister' },
};

export default note;
