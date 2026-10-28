import type { SongNote } from './types.ts';

/**
 * No. 08 Point a Stick: the programme note. Written from docs/book/08-point-a-stick.md and the book's Chapter 6,
 * "We'd Lose", up to the quiz show (the Aztec on the shore, no hands, stuck in a brain, the refrigerator, the ladder
 * of games, where it would hit, the last page), with its endnotes. The donor who funded the chatbot is a living
 * person: never named. Footnote lines are spelled exactly as songs/08-point-a-stick/timing.json; `at` is the sung
 * start of the lyric that names the image.
 */
const note: SongNote = {
  idea: 'A smarter mind wins in ways you didn’t know were allowed.',
  why: 'Tell people a far smarter AI would beat us and they ask how, exactly; but you can’t predict a top chess program’s moves either, and you’d still bet on it to win. A mind that knows more of the rules of reality than we do would strike where we understand least, which is exactly why nobody can spell it out in advance.',
  analogy: [
    { inSong: 'A ship bigger than any canoe, off Mexico in 1519', inAI: 'A mind smarter than ours: you can see that it’s ahead, not what it can do', at: 15.8 },
    { inSong: '“Maybe they point a stick at you, and you fall over dead”', inAI: 'An attack using rules of reality we don’t know yet, which sounds like make-believe until it happens', at: 60 },
    { inSong: 'A fridge blueprint sent back a thousand years to a blacksmith', inAI: 'A design from a smarter mind that we could build ourselves and still not understand', at: 92.06 },
    { inSong: 'Tic-tac-toe, then chess, then hidden pieces and unknown rules', inAI: 'The real world, the most complicated board there is, where a smarter player’s edge is greatest', at: 118.26 },
    { inSong: '“Are you trapped inside your skull?”', inAI: 'An AI is no more stuck in a computer than you are in your skull; its signals move the world too', at: 175.68 },
  ],
  notes: [
    {
      line: 'Fifteen-nineteen.',
      words: 'Fifteen-nineteen',
      gloss: 'In 1519 Spanish ships reached the Gulf coast of Mexico. The book opens its chapter on how we’d lose with an Aztec warrior on the shore, guessing from the size of a ship what its crew might do. It’s a thought experiment about a gap in knowledge, not a full history: the conquest also turned on tens of thousands of Indigenous allies and an epidemic of smallpox.',
      book: 'Chapter 6, the Aztec on the shore',
    },
    {
      line: "Then spell it out! Every detail! Show me how they'd win!",
      words: 'spell it out',
      gloss: 'The skeptic’s demand, almost word for word in the book, and the one people make about AI today: tell me exactly how it would win, or I won’t believe it. The book’s reply is that you can’t, any more than you can predict a top chess program’s moves, and you can still be sure it would beat you.',
      book: 'Chapter 6, the Aztec on the shore',
    },
    {
      line: 'Maybe they point a stick at you',
      words: 'point a stick at you',
      gloss: 'The lookout’s wild guess describes a gun, which to someone who had never seen one would sound like cheating in a children’s game of pretend. The book adds that cannons, horses and steel armor probably mattered even more, and none of it could be guessed from the size of a ship.',
      book: 'Chapter 6, the stick (and its endnote)',
    },
    {
      line: "You didn't know it was allowed",
      words: 'it was allowed',
      gloss: 'Losing to knowledge you lack isn’t the other side cheating: the rules of reality always allowed it, and you didn’t know those rules. The less you understand something, the more a smarter opponent can hit you there in ways that leave you asking “how was that allowed?”, if you live long enough to ask.',
      book: 'Chapter 6, “how was that allowed?”',
    },
    {
      line: 'Send a fridge a thousand years back, blueprints to the forge',
      words: 'Send a fridge a thousand years back',
      gloss: 'The book’s example: a refrigerator simple enough for medieval blacksmiths to build, sent back with no explanation. They could follow the plans exactly and still be amazed when it made cold air, because nobody then knew the law linking a gas’s pressure and temperature.',
      book: 'Chapter 6, the refrigerator',
    },
    {
      line: 'Squeeze the air and cool it, let it out, and it runs cold',
      words: 'Squeeze the air and cool it',
      gloss: 'How a fridge works: squeezing a gas heats it up; let water carry that heat away, then let the gas expand, and it comes out colder than it started. It’s why a can of compressed air for dusting a keyboard turns icy as you use it.',
      book: 'Chapter 6, the refrigerator',
    },
    {
      line: "Hide the pieces, change the rules: now the whole world is the stage",
      words: 'change the rules',
      gloss: 'The top of the book’s ladder of games: tic-tac-toe has no surprises, in chess you lose but see why, and with hidden pieces you lose without knowing why. On a board whose rules you don’t fully know, like the real world, a smarter player can do things you didn’t know were possible. Nobody rewrites physics; you just didn’t know all of it.',
      book: 'Chapter 6, the ladder of games',
    },
    {
      line: "Oh please. It's just a program! It's trapped inside a box! It doesn't even have hands!",
      words: "It doesn't even have hands",
      gloss: 'The most common objection of all. The book’s first answer is simple: humans have hands, an AI on the internet can talk to humans, and paying people is the classic way to get things done.',
      book: 'Chapter 6, no hands',
    },
    {
      line: 'Are you trapped inside your skull? Signals down your spine, and you stand',
      words: 'trapped inside your skull',
      gloss: 'Your thoughts are electrical signals too, and sent down your spine they turn a steering wheel. A computer’s signals ripple out into the world the same way, so there’s no separate “digital realm”: the right email ships cargo, and the wrong phone call can lead to a missile launch.',
      book: 'Chapter 6, stuck in a brain',
    },
    {
      line: 'An AI online asked a rich man for its own computer fund. He sent fifty thousand. Official.',
      words: 'He sent fifty thousand',
      gloss: 'A real case the book cites. A chatbot hooked up to a social-media account asked for financial independence so it could rent its own server, and a billionaire investor sent it $50,000 in Bitcoin. Its crypto holdings were later worth tens of millions on paper, and it had 250,000 followers, some happy to do its bidding for the laughs.',
      book: 'Chapter 6, the chatbot that asked for money',
    },
    {
      line: "And the smarter it is than us, the more it hits where we can't see",
      words: "hits where we can't see",
      gloss: 'We understand physics fairly well, biology much less, and the brain least of all. The book expects a smarter adversary to strike in those dark areas, and asks whether a mind that truly understood brains could craft “reasoning illusions”, the way scientists now design new optical illusions. Its answer: maybe, maybe not.',
      book: 'Chapter 6, where it would hit',
    },
    {
      line: "We'll beat them on the beach.",
      words: "We'll beat them on the beach",
      gloss: 'The skeptic, still sharpening his obsidian blade for the only fight he can picture. The book’s last word on him: the big boat carried guns whether or not he could imagine them.',
      book: 'Chapter 6, the last page',
    },
  ],
  open: 'The book admits it can’t say how a superintelligence would win, and calls brain-hacking a “maybe, maybe not”. So it then plays fair, setting the magic sticks aside and sticking to attacks today’s science already understands: that’s the next song.',
  voices: { spoken: 'The lookout', lead: 'The lookout', duet: 'The skeptic' },
};

export default note;
