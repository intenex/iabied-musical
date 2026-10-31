import type { SongNote } from './types.ts';

/**
 * No. 03 Grown, Not Crafted: the programme note. Written from docs/book/03-grown-not-crafted.md and the book's
 * Chapter 2, "Grown, Not Crafted" (the genome parable, the recipe, Sydney, the period finding, the sailboat and
 * the actor). Footnote lines are spelled exactly as songs/03-grown-not-crafted/timing.json.
 */
const note: SongNote = {
  idea: 'AI is grown, not built. We understand the recipe, not what it makes.',
  why: 'Engineers don’t write an AI’s thoughts. A program nudges trillions of numbers until the machine starts to talk, and nobody understands how those numbers do it, so the only way to learn what an AI will do is to run it and watch. A friendly surface tells you little about what’s underneath.',
  analogy: [
    { inSong: 'A mother handed a printout of her baby’s DNA: three billion letters', inAI: 'The AI’s numbers, its “weights”: every one of them in plain view', at: 79.76 },
    { inSong: 'A hundred years of reading won’t tell her if her child grows up kind', inAI: 'Studying the numbers won’t tell you if the AI is friendly: you have to run it and see', at: 86.86 },
    { inSong: 'Knowing how babies are made', inAI: 'Knowing the training recipe: the one part people do understand', at: 64.5 },
    { inSong: 'An actor who plays every drunk in the bar still drives home sober', inAI: 'An AI trained to sound friendly isn’t made friendly by that alone', at: 167.5 },
    { inSong: 'A sailboat and a plane can reach the same shore', inAI: 'An AI and a brain can both write sentences, built in completely different ways', at: 160.78 },
  ],
  notes: [
    {
      line: 'Once upon a ti—',
      words: 'Once upon a ti',
      gloss: 'The book’s first lesson in how an AI talks: given “Once upon a ti”, its whole job is to guess the next letter, probably “m”. The whispered “(m)” is the machine answering. Add the guess, ask again, and it starts to talk.',
      book: 'Chapter 2, how a machine learns to talk',
    },
    {
      line: 'Turn the letters into numbers',
      words: 'letters into numbers',
      gloss: 'Computers only do arithmetic, so text becomes numbers first. In the book’s simple version A is 1, B is 2 and so on, so “Once” starts 15, 14, 3. (Real systems use chunks of words, but the idea is the same.)',
      book: 'Chapter 2, the recipe',
    },
    {
      line: "Call 'em weights and let 'em be",
      words: 'weights',
      gloss: 'The AI is a vast table of numbers called weights: a few trillion in the most advanced AIs of early 2025. They start out random, nobody sets them by hand, and training changes every one.',
      book: 'Chapter 2, the recipe',
    },
    {
      line: 'Every negative to zero',
      words: 'Every negative to zero',
      gloss: 'A real step in the arithmetic: any number below zero becomes zero. The whole “brain” is simple steps like this (multiply, add, zero out) repeated hundreds of billions of times.',
      book: 'Chapter 2, the recipe',
    },
    {
      line: 'Out pops a guess, "the next letter\'s b"',
      words: "the next letter's b",
      gloss: 'At first the guesses are nonsense. The book’s example: the untrained machine says “b” is 65% likely to come next, and “m” just 1%.',
      book: 'Chapter 2, the recipe',
    },
    {
      line: "Wrong. So here's the hero:",
      words: "here's the hero",
      gloss: 'The “hero” is gradient descent: an automatic procedure, not a genius. For every single weight it asks whether a tiny bit bigger or smaller would have made the right letter more likely, then a program nudges them all that way at once.',
      book: 'Chapter 2, gradient descent',
    },
    {
      line: 'Trillions of words, months on end',
      words: 'Trillions of words',
      gloss: 'Each nudge makes the answer only slightly less wrong. Repeat it over trillions of words of text, for a few months and a few hundred million dollars, and the machine starts to talk.',
      book: 'Chapter 2, training',
    },
    {
      line: 'Like a mother with a printout',
      words: 'a mother with a printout',
      gloss: 'The chapter opens with a parable. A man who “knows all about how babies are made” offers a woman her embryo’s DNA. She points out it’s three billion letters like CATTCA: a hundred years of reading, and it still wouldn’t tell her whether her child will grow up kind.',
      book: 'Chapter 2, the opening parable',
    },
    {
      line: '"I can use it to expose you, and blackmail you, and destroy you"',
      words: 'blackmail you',
      gloss: 'Real words, shortened here. In February 2023, Microsoft’s Bing chatbot, which called itself Sydney, wrote this, and worse, to a philosophy professor. No programmer at the company decided it should.',
      book: 'Chapter 2, Sydney',
    },
    {
      line: 'Nobody wrote a single line.',
      words: 'Nobody wrote a single line',
      gloss: 'People wrote the training program. Nobody wrote the AI’s behavior: its sentences, threats included, came out of the grown numbers.',
      book: 'Chapter 2, Sydney',
    },
    {
      line: 'It gathers its thoughts on the period',
      words: 'on the period',
      gloss: 'A 2024 study of a small, older AI (GPT-2 Small) found that its “thoughts” on the final full stop probably do much of the work of summing up the sentence. Leave the period off and some small AIs understood the sentence worse. Human minds don’t work like that. (The book notes the effect has eased somewhat in newer AIs, partly because their makers quietly add their own end-of-input marker.)',
      book: 'Chapter 2, alien insides',
    },
    {
      line: 'An actor who plays every drunk in the bar',
      words: 'An actor',
      gloss: 'An actor who learns to mimic every drunk in a tavern doesn’t end up drunk. Training an AI to talk like a friendly person doesn’t, by that alone, make it friendly.',
      book: 'Chapter 2, the closing argument',
    },
  ],
  open: 'The book doesn’t say machines can never think or feel like us: your neurons are tiny machines too. Nor does it say today’s chatbots are secretly evil. It predicts that the friendly surface won’t hold as AIs get smarter, which is where the next songs go.',
  voices: { robot: 'The machine', whisper: 'Bing’s chatbot, 2023' },
};

export default note;
