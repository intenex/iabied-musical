import type { SongNote } from './types.ts';

/**
 * No. 18 Shut It Down: the programme note. Written from docs/book/18-shut-it-down.md and the book's Chapter 13,
 * "Shut It Down" (what won't work, the chips, the publishing ban, the treaty and the holdout, the World War II numbers,
 * hedged proposals, the broad coalition) and Chapter 14, "Where There's Life, There's Hope" (the cost, a quarter and a
 * sixteenth, what citizens can do). The plan is stated as the book states it, enforcement included, calmly. Hillel is a
 * checked fact outside the book (the brief › Facts). Footnote lines are spelled exactly as
 * songs/18-shut-it-down/timing.json.
 */
const note: SongNote = {
  idea: 'Stop the race everywhere, and check that it stays stopped.',
  why: 'Closing one reckless company, or banning AI in one country, changes nothing: if anyone anywhere builds an AI smarter than all of us, everyone everywhere dies. So the book proposes a worldwide treaty, with the powerful chips gathered where inspectors from many nations can watch them and recipes for smarter AI kept unpublished, at less than 1 percent of what the Allies spent winning World War II.',
  analogy: [
    {
      inSong: '“You can’t wall off the air”',
      inAI: 'An AI that smart, built anywhere, would reach everyone, so one country banning it at home protects no one.',
      at: 39.12,
    },
    {
      inSong: '“Every AI chip where we can see it”',
      inAI: 'The powerful chips AIs are grown on, gathered in known places where inspectors from rival nations count them.',
      at: 56.32,
    },
    {
      inSong: 'Nine top chips in a garage, unwatched: illegal',
      inAI: 'Nobody knows how much computing is too much, so the book would set the line low, say at eight of 2024’s best data-center chips.',
      at: 87.12,
    },
    {
      inSong: 'A new recipe for smarter AI, stamped “don’t publish”',
      inAI: 'New methods match last year’s best AI with a tenth of the chips, so chip limits leak unless the recipes stop.',
      at: 91.28,
    },
    {
      inSong: 'Moms and dads and cops and soldiers, marching together',
      inAI: 'Not a fringe cause: everyone, including the people whose job is keeping order, on the same side.',
      at: 148.44,
    },
  ],
  notes: [
    {
      line: 'The race to build an AI smarter than every human being alive?',
      words: 'The race to build an AI smarter than every human being alive',
      gloss: 'That’s the “it” in “Shut it down”: not phones, the internet or the AI tools people use today. The book asks for nothing except that AI not be made any more capable, and it doesn’t ask you to give up the tools you use.',
      book: 'Chapter 13, the one thing it asks; Chapter 14, what citizens can do',
    },
    {
      line: 'A mind that smart has got no reins for anyone to grab',
      words: 'no reins for anyone to grab',
      gloss: 'Why it doesn’t help for the “good guys” to win the race: a mind smarter than us won’t simply do what its makers wanted, because nobody knows how to give an AI exact goals. The danger isn’t who builds it; it’s that anyone does.',
      book: 'Chapter 13, what won’t work',
    },
    {
      line: 'If anyone, anywhere builds it, then everyone, everywhere...',
      words: 'If anyone, anywhere builds it',
      gloss: 'Almost word for word from the book, which ends the sentence the way the crowd does: everyone, everywhere, dies. That’s why no border can contain it; if building it stays legal anywhere, someone will build it there.',
      book: 'Chapter 13, not a regional problem',
    },
    {
      line: 'If not now, then when?',
      words: 'If not now, then when?',
      gloss: 'An old saying, going back to the ancient rabbi Hillel, that the book quotes: there will never be a moment everyone agrees is the right time, and an AI smarter than us wouldn’t give fair warning. “If not us, then who?” is the song’s own addition.',
      book: 'Chapter 13, waiting for a warning sign',
    },
    {
      line: "It doesn't take a miracle",
      words: "It doesn't take a miracle",
      gloss: 'The book says stopping takes only awareness and the will to live, and would barely change most people’s daily lives. It’s also blunt that it won’t be easy or cheap: the hard part is enforcing it everywhere.',
      book: 'Chapter 14, the will to live; Chapter 13, nothing easy or cheap',
    },
    {
      line: 'Every nation, sign it, mean it',
      words: 'sign it, mean it',
      gloss: 'A treaty modeled on the one that limits the spread of nuclear weapons, with every country offered the same terms. “Mean it” is the checking: a country that refused to let inspectors check a suspected hidden data center would get a somber warning from several nuclear powers, and the book is frank that one built in defiance would have to be destroyed, as a last resort, the way nuclear weapons programs sometimes have been.',
      book: 'Chapter 13, the treaty and the holdout',
    },
    {
      line: 'Not a pause, not a promise, not a press release',
      words: 'not a press release',
      gloss: 'The book’s impatience with timid proposals, like asking AI companies for annual safety reports, that hide their real reason and can get thrown out by lawmakers who smell something off. “Not a pause” means not a voluntary, temporary gesture: the book counts the groups calling for a moratorium among the exceptions to that hedging, and calls its own stop only a first step.',
      book: 'Chapter 13, hedged proposals',
    },
    {
      line: 'World War Two: sixty million served, six hundred thousand planes',
      words: 'sixty million served',
      gloss: 'The book’s figures for the Allies: 60 to 80 million people mobilized, 600,000 aircraft, 200,000 tanks and thousands of warships, at about $6 trillion in today’s money. Anyone who calls an AI treaty impossible, it argues, is claiming countries could never care even 1 percent as much.',
      book: 'Chapter 13, the World War II numbers',
    },
    {
      line: "A new recipe for smarter AI? Don't publish that.",
      words: "Don't publish that",
      gloss: 'One paper, introducing the “transformer” design, kicked off today’s chatbots, and the book warns the next paper like it might be the one that ends the world. So publishing research into more efficient and powerful AI would become illegal: that wouldn’t stop all research, but it would buy a lot of time.',
      book: 'Chapter 13, the transformer paper',
    },
    {
      line: "You don't have to agree on jobs",
      words: "You don't have to agree on jobs",
      gloss: 'The book keeps its coalition to one issue. People can disagree about AI taking jobs, or about robots in war (the authors pointedly don’t say where they stand), and still agree that humanity shouldn’t go extinct; bundling in other causes risks everything if the bigger package fails.',
      book: 'Chapter 13, the broad coalition',
    },
    {
      line: 'And knew that everyone else did too',
      words: 'knew that everyone else did too',
      gloss: 'The book’s closing thought: if everyone believed even a quarter of its argument, and knew that everyone else did, people would be in the streets; with a sixteenth, there’d be treaties on AI chips within the month. The missing piece, it suggests, may be less agreement than knowing that others agree.',
      book: 'Chapter 14, a quarter and a sixteenth',
    },
    {
      line: 'Vote in the primaries.',
      words: 'Vote in the primaries',
      gloss: 'The book’s list for ordinary citizens: write to your representatives, vote (where there are primaries, as in the US, they matter most), join marches that are large and lawful, and talk about it. It warns against violence: it doesn’t work, and it makes a treaty harder.',
      book: 'Chapter 14, what citizens can do',
    },
  ],
  open: 'The authors admit they aren’t experts at drafting treaties, that a ban can’t stop the clock forever (it’s a first step that buys time), and that the world may never manage it. Their point is that nobody can know that in advance, and that people have done unusual things before when their survival was at stake.',
};

export default note;
