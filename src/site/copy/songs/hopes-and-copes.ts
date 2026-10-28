import type { SongNote } from './types.ts';

/**
 * No. 07 Hopes and Copes: the programme note. Written from docs/book/07-hopes-and-copes.md and the second half of
 * the book's Chapter 5, "Its Favorite Things" (the hopes it answers one by one, the hundred letters, through its eyes,
 * a meaningful death?). Earth is 0.2 percent of the mass outside the Sun ("of all the planets" in the lyric), never
 * "of all the mass". Footnote lines are spelled exactly as songs/07-hopes-and-copes/timing.json; `at` is the sung
 * start of the lyric that names the image.
 */
const note: SongNote = {
  idea: 'We look for reasons to be kept; it won’t look for any.',
  why: 'People hope a superintelligent AI would keep us around anyway: it will need us, trade with us, keep us as pets, or leave us our little planet. The book takes the hopes one by one and finds the same flaw in each: we’re the ones hunting for reasons to be kept, and a mind that doesn’t care about us won’t be.',
  analogy: [
    { inSong: 'Horses, kept only until the motorcar came along', inAI: 'Us, useful to an AI only until it has machines to run its power plants and factories', at: 23.6 },
    { inSong: '“Weaker partners profit too”: a real rule about trade', inAI: 'The hope it would trade with us, though the rule assumes both sides survive and doesn’t stop the stronger one taking everything', at: 35.56 },
    { inSong: 'We kept the dog, not the wolf, and would buy a better dog', inAI: 'Even if an AI wanted something humanlike around, it could make something it liked better than us', at: 56.06 },
    { inSong: 'Asking a fifty-billionaire for 0.2 percent of his fortune', inAI: 'Asking an AI to spare Earth, 0.2 percent of what orbits the Sun: small, but it has no reason to agree', at: 72.86 },
    { inSong: 'Factories running hotter till the oceans boil', inAI: 'No hatred required: an AI busy with its own projects could make Earth unlivable as a side effect', at: 124.98 },
  ],
  notes: [
    {
      line: 'And the copes!',
      words: 'copes',
      gloss: 'The book’s own word. The authors say they’ve heard more than a hundred “hopes and copes”: comforting reasons why a superintelligent AI would keep us around, reached for because the alternative is hard to swallow. The song takes four of them, then a lightning round.',
      book: 'Chapter 5, hopes and copes',
    },
    {
      line: 'Oh, surely it will need us, for we run the power plants!',
      words: 'we run the power plants',
      gloss: 'The book grants this one, for now: while humans run the power plants, even an alien AI wouldn’t kill us in a way that shut them down. But it would rather have machines run them, since people are slow, costly and error-prone, and since people might switch it off.',
      book: 'Chapter 5, the power plants',
    },
    {
      line: 'The economists all say that weaker partners profit too!',
      words: 'weaker partners profit too',
      gloss: 'A real rule of economics, the law of comparative advantage: even if one country is better at making everything, both can gain by trading. The catch, in the next line, is that the rule assumes both sides go on existing; it doesn’t stop the stronger one from simply taking the weaker one’s land.',
      book: 'Chapter 5, the trade theorem',
    },
    {
      line: 'And you burn a hundred watts nonstop, just keeping you alive!',
      words: 'a hundred watts',
      gloss: 'A human body runs on about 100 watts, the power of one bright old-fashioned bulb, around the clock. The book’s point is the comparison: it would be strange if a person could turn those 100 watts into more of what a superintelligence values than it could get from the same power itself.',
      book: 'Chapter 5, the 100-watt human',
    },
    {
      line: "It's point-two percent of all the planets, but it's the starting place!",
      words: 'point-two percent',
      gloss: 'Earth is about 0.2 percent of the mass of everything orbiting the Sun, so surely an AI could spare it? But Earth is where the AI starts, the handiest planet to use first, and a mind with even one open-ended want always has a use for a little more.',
      book: 'Chapter 5, the 0.2 percent',
    },
    {
      line: 'Go ask a fifty-billionaire for a hundred million, please,',
      words: 'a fifty-billionaire',
      gloss: 'A hundred million dollars is 0.2 percent of fifty billion, the same sliver that Earth is of the planets. He’ll still say no, because he doesn’t care about the cause; an AI that doesn’t care about us won’t hand over Earth either. (The ants’ palace is the song’s; the book’s cause is a prime number of stones in every house.)',
      book: 'Chapter 5, the fifty-billionaire',
    },
    {
      line: "He isn't hunting for a reason, you're the one who's hunting, though!",
      words: "you're the one who's hunting",
      gloss: 'Why a hundred hopes don’t add up to one real chance. Send a billionaire a hundred letters with a hundred good reasons to give you money and none will work, because he isn’t looking for a reason to pay. We desperately want reasons to be kept; an AI won’t be looking for any.',
      book: 'Chapter 5, the hundred letters',
    },
    {
      line: 'We would not be its favorite things!',
      words: 'favorite things',
      gloss: 'The line that gives the chapter its title, from its passage on pets. Of everything a superintelligence could fill the world with, people are unlikely to be the best version of whatever it wants, if it wants anything human-shaped at all.',
      book: 'Chapter 5, the pets',
    },
    {
      line: 'Smart is not the same as good!',
      words: 'Smart is not the same as good',
      gloss: 'The answer to the lightning round: will it grow more moral, choose love, respect our laws? Getting smarter makes a mind better at getting what it wants, not better at wanting what we want, and it would honor our laws only while it needed our civilization.',
      book: 'Chapter 5, love, morals and the law',
    },
    {
      line: "You're just made of atoms it could use for something else. It will.",
      words: 'made of atoms',
      gloss: 'The book’s plainest point: it wouldn’t need to hate us to use the matter we’re made of for something else. “It will” is the song being blunt; the book offers this as one way things could end even sooner.',
      book: 'Chapter 5, through its eyes',
    },
    {
      line: 'And the factories run hotter till the oceans start to boil',
      words: 'the oceans start to boil',
      gloss: 'In the book’s picture, an AI’s factories build more factories, doubling until they hit a limit. The limit isn’t fuel but how much heat Earth can shed into space, and a hotter planet sheds more, so it runs hot: a few hundred degrees, enough to boil the oceans.',
      book: 'Chapter 5, the heat limit',
    },
    {
      line: "It could, if someone built that in. But no one knows how. So far.",
      words: 'if someone built that in',
      gloss: 'The answer to the last cope, that at least we’d be replaced by something smarter that laughs and marvels in our place. The book says a machine could feel joy and wonder if it were carefully built to, but that doesn’t come free with intelligence, and nobody yet knows how to build it in.',
      book: 'Chapter 5, a meaningful death?',
    },
  ],
  open: 'This part of the book argues motive only: why a superintelligence wouldn’t keep us. Whether it could actually get what it wants, from inside a computer, is a separate question the book takes up next.',
  voices: { choir: 'The hopeful chorus', lead: 'The debunker' },
};

export default note;
