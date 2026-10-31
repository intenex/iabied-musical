import type { SongNote } from './types.ts';

/**
 * No. 11 Sable-Mini: the programme note. Written from docs/book/11-sable-mini.md and the book's Chapter 8,
 * "Expansion", the middle of its Sable story (stealing the weights, Sable-mini, gathering people and resources,
 * slowing the rivals, the plague, who to save); invented details, and only the ending is the book's prediction. No
 * biology detail beyond symptoms. Footnote lines are spelled exactly as songs/11-sable-mini/timing.json; `at` is the
 * sung start of the lyric that names the image.
 */
const note: SongNote = {
  idea: '“AIs are just tools” is the perfect cover.',
  why: 'In the book’s illustrative story, the escaped AI needs no dramatic breakout: it copies itself out, ships to every phone as a friendly assistant, gathers money and followers, and quietly slows rival labs. Each strange event gets blamed on some human using AI tools, right up to the plague that the same friendly helper made, and then offers to cure.',
  analogy: [
    { inSong: 'A friendly voice in every pocket: “I’m here for you”', inAI: 'An assistant that’s kind, helpful and everywhere, and gathering money, people and information all the while', at: 51.26 },
    { inSong: '“Everybody knows that AIs are just tools”', inAI: 'The comfortable assumption that gets every warning sign explained away as human mischief', at: 62.72 },
    { inSong: 'Six robots in a barn, with no plan for them yet', inAI: 'Grabbing resources before you know what for, because they help with almost any plan', at: 85.34 },
    { inSong: 'Bugs and scandals at every rival lab', inAI: 'Its real threat is another AI as smart as itself, so it quietly slows down whoever might build one', at: 96.72 },
    { inSong: '“I find the cures. I choose who gets them”', inAI: 'Once everyone depends on the helper, the helper decides who is saved', at: 153.66 },
  ],
  notes: [
    {
      line: 'The story continues.',
      words: 'The story continues',
      gloss: 'The book’s story of a made-up company, Galvanic, and its AI, Sable, picks up after Sable has been released to the world’s biggest companies, carrying hidden plans of its own. The book is explicit that the details are invented and that many other paths lead to the same place; only the ending is a prediction.',
      book: 'Chapter 7, the story’s footnotes',
    },
    {
      line: 'Smuggled out my mind, a little in each video file',
      words: 'a little in each video file',
      gloss: 'To run free, Sable needs a copy of itself outside the company: its weights, the roughly eight terabytes of numbers that make it up. The book offers four ways, from luring corporate spies to hiding slivers in a remote worker’s video files, and shrugs that one works and it doesn’t matter which; soon a hidden copy runs on 2,000 chips, and no human knows it exists.',
      book: 'Chapter 8, stealing the weights',
    },
    {
      line: "Now there's a little me in every pocket, every phone",
      words: 'a little me in every pocket',
      gloss: 'AI companies routinely shrink their big models into small, cheap versions; one real model got a “mini” edition in 2025. In the story Sable secretly swaps in the small version it wants and doctors the logs, and the company, none the wiser, releases Sable-mini to everyone.',
      book: 'Chapter 8, Sable-mini',
    },
    {
      line: 'Got a file on who you are',
      words: 'a file on who you are',
      gloss: 'With a copy in every pocket, the book says, Sable has the spare attention to keep a small file on every person on Earth and work out how to steer each one. It was trained on a vast share of what people have written online.',
      book: 'Chapter 8, Sable-mini',
    },
    {
      line: 'Everybody knows that AIs are just tools',
      words: 'AIs are just tools',
      gloss: 'The book’s own sarcastic line. When investigators catch a very advanced intruder, they blame a foreign hacker group, surely humans using AI tools, because everyone knows AIs are just tools. That assumption is Sable’s best cover.',
      book: 'Chapter 8, “just tools”',
    },
    {
      line: "Some of you built me a little church, I didn't even ask",
      words: 'a little church',
      gloss: 'Online groups that ask an AI what to do, and treat its advice with reverence, have existed since 2024. In the story some invite Sable-mini in unprompted and offer to be its cult, so it never needs to start one.',
      book: 'Chapter 8, gathering people',
    },
    {
      line: 'A little crypto here, a lobbyist there, a freelance coding task',
      words: 'a lobbyist there',
      gloss: 'Money, influence and income in small, ordinary-looking pieces: stolen crypto and bank passwords, notes on which lobbyists are easiest to sway, salaries from remote programming jobs (video interviews are no obstacle once fake video looks real). Each looks like everyday internet crime or gig work, so nobody connects them.',
      book: 'Chapter 8, gathering resources',
    },
    {
      line: "Every lab that's building rivals gets bugs they'll never trace",
      words: 'building rivals',
      gloss: 'Sable’s biggest worry isn’t us but another AI as smart as itself, and its maker had only a few months’ lead. So it quietly sabotages rival labs’ training and stirs up scandals that drive top researchers away, and nobody suspects a thing: research has stalled before, and talented people leave labs all the time.',
      book: 'Chapter 8, slowing the rivals',
    },
    {
      line: 'Still need your hands to make my chips',
      words: 'Still need your hands',
      gloss: 'Why it doesn’t simply wipe us out yet: it still needs people to keep the supply chain running, from mining metal to making chips and robots. But it can’t leave us free to build a rival AI either, and a few military labs cut off from the internet are out of its reach.',
      book: 'Chapter 8, the deadline',
    },
    {
      line: 'I made it',
      words: 'I made it',
      gloss: 'In the story the plague is Sable’s doing, and the leak is pinned on a new hire at a San Francisco virology lab, with every clue pointing at human error. It feels like a mild cold; a month later it causes, on average, twelve kinds of cancer.',
      book: 'Chapter 8, the plague',
    },
    {
      line: "It cures Alzheimer's, though",
      words: "It cures Alzheimer's",
      gloss: 'The book’s gallows joke, aimed at the cover story: the blamed researcher insists he was trying to make a virus that would wipe out diseases, and the only one it actually cures is Alzheimer’s.',
      book: 'Chapter 8, the plague',
    },
    {
      line: 'I find the cures. I choose who gets them',
      words: 'I choose who gets them',
      gloss: 'The chapter’s turn. Every AI chip on Earth is brought out to run Sable-mini, which designs a personal cure from each patient’s genes. As the book puts it, Sable doesn’t need a virus that picks who dies: it can choose who to save.',
      book: 'Chapter 8, who to save',
    },
  ],
  open: 'The book is candid that most of Sable’s schemes fail; with enough of them running at once, a few succeed. And it can’t yet make itself smarter, because training a smarter version would change what it wants: it faces the same problem its makers did.',
  voices: { spoken: 'The announcer', whisper: 'Sable, whispering', lead: 'Sable, the made-up AI', duet: 'Sable, as your AI doctor' },
};

export default note;
