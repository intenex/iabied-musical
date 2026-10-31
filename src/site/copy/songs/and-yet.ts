import type { SongNote } from './types.ts';

/**
 * No. 02 And Yet: the programme note. Written from docs/book/02-and-yet.md and the book's Chapter 1, "Humanity’s
 * Special Power" (the gods' game, predicting and steering, generality, the machines' advantages, the badly drawn
 * hands) with its endnotes, and Chapter 12 for the shrinking forecasts. Footnote lines are spelled exactly as
 * songs/02-and-yet/timing.json; `at` is the sung start of the lyric that names the image.
 */
const note: SongNote = {
  idea: 'Brains won us the planet, and machines will have better ones.',
  why: 'Every human power, from fire to the Moon landing, comes from one advantage: a brain that can learn to predict what comes next and steer toward what it wants, across more of the world than any other animal’s. It’s why we protect chimpanzees from extinction, not the other way round, and machines are now gaining the same edge, with advantages no brain has.',
  analogy: [
    { inSong: 'The ape’s piece: no claws, no shell, no poison, just a brain', inAI: 'AI’s piece: no body at all, just a mind, the same kind of piece that won the last game', at: 46.44 },
    { inSong: 'The gods scoff: “That’s a snack!” “I’ve never been beat!”', inAI: 'Us, scoffing at AI: “just a chatbot”, “can’t draw hands”, “decades away”', at: 56.98 },
    { inSong: 'Driving to the airport: seeing the yellow light coming, finding the turns', inAI: 'The two jobs any intelligence does, human or machine: predict what happens next, and steer toward a goal', at: 102.86 },
    { inSong: 'Statues talking one word an hour', inAI: 'Us, as seen by a machine mind thinking at least 10,000 times faster than a brain', at: 141.92 },
    { inSong: 'The six-fingered hands we laughed at', inAI: 'Today’s AI flaws, the worst they will ever be: the hands got fixed', at: 149.18 },
  ],
  notes: [
    {
      line: 'Imagine, just a fable, a game between gods.',
      words: 'a game between gods',
      gloss: 'The book opens its first chapter with this parable, and says plainly that nothing like it ever happened. Life on Earth is pictured as a board game in which each god backs a species; the singer is the god who backed our ancestors, an ape with no natural weapons, about two million years ago.',
      book: 'Chapter 1, the gods’ game',
    },
    {
      line: `Smallpox-god laughing, "I infect 'em and they die"`,
      words: 'Smallpox-god',
      gloss: 'Artistic license, and the book admits it: smallpox isn’t known to be more than a few thousand years old. The god stands in for the viruses that killed ancient humans, and for the brains that eventually learned to beat them. Smallpox was declared wiped out in 1980.',
      book: 'Chapter 1, the smallpox-god (endnote)',
    },
    {
      line: 'Walked on the moon with no rocket in their blood',
      words: 'no rocket in their blood',
      gloss: 'The answer to the redwood-god, who scoffs in the book that you can’t think your way into orbit: you’d need a body that brews rocket fuel, ideally tall, narrow and hard-shelled (in other words, a redwood). Humans reached the Moon with bodies that can’t make fuel or survive a vacuum, by thinking.',
      book: 'Chapter 1, the redwood-god and the Moon',
    },
    {
      line: "Two moves, that's the game: predict and steer",
      words: 'predict and steer',
      gloss: 'The book’s definition of intelligence, and the one the whole musical uses. Predicting is guessing what you’ll see before you see it, like the light about to turn yellow. Steering is finding the actions that get you where you chose to go, from the route to the airport down to the nerve signals that turn the wheel.',
      book: 'Chapter 1, predicting and steering',
    },
    {
      line: 'Zillion wrong twitches, you pick the right one. Understand?',
      words: 'Zillion wrong twitches',
      gloss: 'Nearly every pattern of signals your brain could send to your hands would make them jerk and flail, as in a seizure. Every time you drive, your brain picks out the one-in-a-zillion pattern that turns the wheel smoothly. That’s steering, done so well you never notice it.',
      book: 'Chapter 1, the drive to the airport',
    },
    {
      line: "THAT'S THE SPECIAL POWER!",
      words: 'SPECIAL POWER',
      gloss: 'The song simplifies here. Machines already predict and steer in narrow areas: a chess computer beat the human world champion in 1997, but couldn’t have found its way to the grocery store. Our remaining edge is doing it across more of the world than anything else, which the book calls generality.',
      book: 'Chapter 1, generality',
    },
    {
      line: 'Fast brain cell fires a hundred. Lowball the math, I reckon',
      words: 'Lowball the math',
      gloss: 'A chip’s switches flip billions of times a second; a fast brain cell fires about a hundred times. Even if a chip needed a thousand flips to match one firing, a machine could still think at least 10,000 times faster than we do. That deliberately cautious estimate is the book’s own.',
      book: 'Chapter 1, sheer speed',
    },
    {
      line: "We're statues talkin' one word an hour, flat",
      words: 'statues',
      gloss: 'At 10,000 times our speed, one human sentence would take all day: we’d seem to speak about a word an hour. The book suggests watching a slow-motion film of people on a subway platform, then imagining it two hundred times slower still.',
      book: 'Chapter 1, “little more than statues” (endnote)',
    },
    {
      line: 'Copy-paste an Einstein, never gets old',
      words: 'Copy-paste an Einstein',
      gloss: 'It takes twenty years or more to raise one human and pass on a sliver of what we know, and Einstein’s genius died with him. A machine mind that works could be copied on demand, and the copies never age.',
      book: 'Chapter 1, copy-and-paste minds',
    },
    {
      line: 'AI drew six-finger hands, you laughed, you felt so strong',
      words: 'six-finger hands',
      gloss: 'In 2021 the first image-making AIs drew people with impossible, extra-fingered hands, and some people decided illustrators’ jobs were safe. The AIs got better and now draw hands just fine. The book’s point: whatever looks shallow about AI today is as shallow as it will ever look.',
      book: 'Chapter 1, the badly drawn hands',
    },
    {
      line: `"It's decades away, it's a bubble, it's a bet." And yet`,
      words: 'decades away',
      gloss: 'The forecasts keep shrinking. In 2015 the biggest skeptics said the danger was hundreds of years off; in 2020 analysts said a few decades; by 2025 the skeptics said at least five to ten years. (“Bubble” and “bet” are the song’s: the book makes no argument about markets.)',
      book: 'Chapter 12, how fast the forecasts shrank',
    },
    {
      line: "It's going to take me a few more moves.",
      nth: 2,
      words: 'a few more moves',
      gloss: 'The ape-god’s opening boast from the book’s parable, almost word for word, now spoken by the AI. The seats have swapped: we’re the gods at the table, peering at the board, trying to work out what we missed.',
      book: 'Chapter 1, the gods’ game',
    },
  ],
  open: 'The authors concede that today’s best AI still feels shallow to them next to a twelve-year-old, and that nobody knows how fast that will change. They call the destination an easy call and the timing a hard one, so “It won’t be long” is the song’s swagger, not the book’s forecast.',
  voices: { spoken: 'The ape-god', lead: 'The ape-god', robot: 'The AI, the new player' },
};

export default note;
