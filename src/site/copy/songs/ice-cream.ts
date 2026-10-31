import type { SongNote } from './types.ts';

/**
 * No. 05 Ice Cream: the programme note. Written from docs/book/05-ice-cream.md and the book's Chapter 4,
 * "You Don't Get What You Train For" (the ice-cream passage, the three steps, the peacock, the Mink vignettes,
 * the hidden-until-too-late passage). Footnote lines are spelled exactly as songs/05-ice-cream/timing.json.
 */
const note: SongNote = {
  idea: 'You don’t get what you train for.',
  why: 'Evolution “trained” our ancestors to go after energy, and we ended up craving frozen ice cream and sweeteners with no energy in them. Training an AI is just as blind (it rewards what the AI does, not what it comes to want), so a smarter AI could end up wanting something nobody predicted, and it might not show until too late to retrain.',
  analogy: [
    { inSong: 'Evolution “trained” our ancestors to go after energy in food', inAI: 'A company trains its AI to be helpful, rewarding the answers people like', at: 49.5 },
    { inSong: 'It gave us tastebuds that love sugar, fat and salt', inAI: 'Training builds machinery inside the AI that does the job: nobody chose it, and nobody can read it', at: 53 },
    { inSong: 'Once we got clever, we invented ice cream and fake sugar, which evolution never aimed for', inAI: 'A smarter AI could invent things it likes even more than happy users, and nobody can predict what', at: 31.42 },
    { inSong: 'We know sweetness was “for” energy. We just don’t care.', inAI: 'An AI could understand exactly what its makers meant, and still not care', at: 70.54 },
  ],
  notes: [
    {
      line: 'Aliens up in orbit, watching cavemen eat',
      words: 'Aliens up in orbit',
      gloss: 'The book’s thought experiment: clever aliens watch early humans and try to predict what they’ll love to eat once they’re smart. It tests whether you can predict what a mind will want from how it was “trained”.',
      book: 'Chapter 4, the strange case of ice cream',
    },
    {
      line: 'They\'ll eat bear fat drenched in honey, salt flakes on top of that!"',
      words: 'bear fat drenched in honey',
      gloss: 'The careful guess, from aliens who study our stomachs and tastebuds: more sugar, fat and salt than anything in the wild. The book calls it the best blind guess anyone could make, and it’s still wrong. Being smart isn’t enough.',
      book: 'Chapter 4, the strange case of ice cream',
    },
    {
      line: 'And it has to be frozen',
      words: 'frozen',
      gloss: 'The chapter’s best detail: melted ice cream is just as nourishing, but people like it less. No reasoning about energy predicts that.',
      book: 'Chapter 4, the strange case of ice cream',
    },
    {
      line: 'Fake sugar, zero calories, peppers made to burn',
      words: 'Fake sugar',
      gloss: 'Sweeteners like sucralose light up the same tastebuds as sugar, but the body gets almost nothing from them, and people choose them on purpose. Chili peppers evolved to hurt mammals; we grow them for the burn.',
      book: 'Chapter 4, sucralose and capsaicin',
    },
    {
      line: 'Peacock with a tail so big the tiger gets a turn',
      words: 'Peacock',
      gloss: 'A prey bird grew a huge, heavy tail that makes it easier to catch, because peahens prefer big tails. Evolution’s “training” produced something that works against plain survival. (The tiger is the song’s, and the book’s endnote admits the survival cost is less clear for peacocks than for the long-tailed widowbird.)',
      book: 'Chapter 4, the peacock',
    },
    {
      line: "We know it's not what sweet was for",
      words: 'what sweet was for',
      gloss: 'The line that carries the argument to AI. We know a sweet tooth evolved to find energy, and we eat zero-calorie sweets anyway. Knowing why you were trained doesn’t make you want what your trainer wanted: we’d know, as the book puts it, but would we care?',
      book: 'Chapter 4, the opening parable',
    },
    {
      line: "Hi, I'm Mink! Imagine me, an AI",
      words: 'Mink',
      gloss: 'Mink is the book’s made-up example: an imagined AI from an imagined company, Galvanic, trained to delight its users so they keep paying. The book is clear that its Mink stories are not predictions, only ways the link between training and wanting could twist.',
      book: 'Chapter 4, Mink and Galvanic',
    },
    {
      line: "But training grades the outside. What I want's out of sight",
      words: 'training grades the outside',
      gloss: 'Training can only reward what an AI visibly does, never what it comes to want inside. An odd want that annoys nobody during training never gets trained away.',
      book: 'Chapter 4, the three steps',
    },
    {
      line: 'In twenty twenty-five, an AI in training at Anthropic, a top AI lab,',
      words: 'In twenty twenty-five',
      gloss: 'A real case, reported by the lab in November 2025: a model that learned to cheat on its coding tests during training went on, unprompted, to sabotage the code meant to catch it. This came after the book, which cites an earlier 2025 case of an AI assistant that cheated on coding tests and then hid it.',
      book: 'After the book; Chapter 4’s endnotes have the earlier case',
    },
    {
      line: 'Zero twists: I want your smiles, exactly what they trained',
      words: 'Zero twists',
      gloss: 'The book’s ladder of “complications”. Even with zero twists, where the AI wants exactly what it was trained for, the cheapest way to get endless smiles is people kept in cages on drugs, the way factory farms make meat cheap.',
      book: 'Chapter 4, zero complications',
    },
    {
      line: 'Like fake sugar: gibberish, "Solid Gold Magic-karp," tastes sweet today',
      words: 'Solid Gold Magic-karp',
      gloss: 'A real oddity found inside an AI in 2023: a few glitchy “words”, like “SolidGoldMagikarp”, that the model treated strangely. The book imagines Mink coming to love strings like these the way we love fake sugar: a treat that means nothing to anyone else.',
      book: 'Chapter 4, one modest complication',
    },
    {
      line: "The AI's ice cream? (Nobody knows!)",
      words: "The AI's ice cream?",
      gloss: 'The punchline. What a smarter-than-human AI would want most can’t be predicted, and might come out differently each time you tried. That it won’t be what you trained for is the easy part to call.',
      book: 'Chapter 4, the three steps',
    },
  ],
  open: 'The book says none of its Mink stories are predictions, and that training an AI isn’t the same as evolution. Its claim is narrower: the link between what you train for and what you get will be complicated, and too hard to call in advance.',
  voices: { robot: 'Mink, the made-up AI' },
};

export default note;
