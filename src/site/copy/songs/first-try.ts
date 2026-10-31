import type { SongNote } from './types.ts';

/**
 * No. 13 First Try: the programme note. Written from docs/book/13-first-try.md and the book's Chapter 10,
 * "A Cursed Problem" (before and after, space probes, computer security, the closing comparison and the shout), with
 * Chapter 2 on "grown". The 2026 sandbox escape is after the book (docs/book/04-go-hard.md › 2026 update;
 * songs/13-first-try/lyrics.md). Footnote lines are spelled exactly as songs/13-first-try/timing.json.
 */
const note: SongNote = {
  idea: 'You can’t learn from a mistake nobody survives.',
  why: 'Engineering normally works by breaking things and fixing them: every safe bridge and plane stands on ones that fell. With an AI smarter than us, every test happens while it’s still weak, and the real exam comes once it’s too strong to correct, so it has to work the first time, and nothing this hard ever has.',
  analogy: [
    {
      inSong: 'Bridges that fell and wings that hit the floor',
      inAI: 'Normal engineering learns from its crashes. With an AI smarter than us, a bad enough crash leaves no one to learn.',
      at: 10.72,
    },
    {
      inSong: 'Every safety test is on the “before” side',
      inAI: 'We can only test an AI while it’s weak enough to fix. It has to behave once it’s strong enough to win.',
      at: 30.2,
    },
    {
      inSong: 'A launched probe: nobody’s up there with a wrench',
      inAI: 'Once an AI outgrows us, nobody can reach in to fix it, and probes built by the best teams still failed.',
      at: 56.58,
    },
    {
      inSong: 'Viking’s update, which turned its antenna away from Earth',
      inAI: 'Even a clever plan for sending fixes later has to work the first time, or the line home is gone.',
      at: 70,
    },
    {
      inSong: 'A 280-letter name typed into a 256-letter box',
      inAI: 'Every rule we give an AI is like that box, and the AI is the clever hacker hunting for the flaw.',
      at: 96.96,
    },
  ],
  notes: [
    {
      line: "But what if when it breaks there's no one left to wonder why?",
      words: 'no one left to wonder why',
      gloss: '“No one” means everyone, not just the people who built it. A bad enough failure with an AI smarter than us leaves nobody to learn from it, so we can’t wait for experience to tell us whether we should have tried; the book says we have to judge that in advance.',
      book: 'Chapter 10, the lesson books of science',
    },
    {
      line: "Before, the AI's small and weak and can't get away",
      words: "can't get away",
      gloss: 'The book’s central divide. Before, the AI can’t escape onto the internet, improve itself or invent new technology, and can’t stop us changing its goals; after, it could beat us if it tried, so whatever keeps it safe must already work.',
      book: 'Chapter 10, before and after',
    },
    {
      line: 'Mars Observer, eight hundred-plus million, a leaky little valve, boom',
      words: 'Mars Observer',
      gloss: 'The first of four real lost probes the book lists, all built by top teams. Mars Observer cost $813 million (1992) and was lost just short of Mars; the best guess is that a valve leaked fuel on the way and the fuel line burst as the engine was readied to fire again.',
      book: 'Chapter 10, space probes',
    },
    {
      line: 'Climate Orbiter: pounds, not metric, burned or bounced into the gloom',
      words: 'pounds, not metric',
      gloss: 'In 1999 one team’s software sent thruster figures in imperial units (pound-seconds) to navigation software expecting metric ones (newton-seconds), so every figure was off by a factor of about 4.5. The $327 million orbiter either burned up in Mars’s atmosphere or skipped off it.',
      book: 'Chapter 10, space probes',
    },
    {
      line: 'Viking got a battery update that turned its antenna round',
      words: 'a battery update',
      gloss: 'Viking 1’s lander had worked on Mars for six years when ground control sent new battery-charging software that accidentally overwrote the code pointing its antenna; contact was never restored. The book’s point in miniature: a clever plan for getting a second chance only gets one chance itself.',
      book: 'Chapter 10, Viking 1',
    },
    {
      line: 'AI is grown, not built. Nobody knows a single bolt!',
      words: 'grown, not built',
      gloss: 'The probes failed even though their engineers understood every part. Today’s AIs aren’t assembled part by part: they’re grown, by automatically tuning billions of numbers until the system performs well, and nobody understands how those numbers make it work.',
      book: 'Chapter 10, crafted, not grown; Chapter 2, the recipe',
    },
    {
      line: 'Hacker types a name two-eighty letters long, they planned two-fifty-six',
      words: 'two-eighty letters long',
      gloss: 'A classic attack called a buffer overflow. The program saves room for a name of up to 256 letters; the 24 extra letters spill into memory the user was never meant to touch, and 8 of them overwrite the note that tells the computer which code to run next.',
      book: 'Chapter 10, computer security',
    },
    {
      line: "One in eighteen billion billion, you'll never stumble on it blind",
      words: 'One in eighteen billion billion',
      gloss: 'The odds that those 8 letters, typed at random, are exactly the address that hands over control. Random tests almost always just crash the program, which is why testing doesn’t find holes like this; an attacker who understands the system better than its builders goes straight to it.',
      book: 'Chapter 10, the curse of edge cases',
    },
    {
      line: 'Every rule we give the AI is a login screen like that',
      words: 'a login screen like that',
      gloss: 'The book’s real lesson, beyond “AI could hack computers.” Every rule we might give an AI (don’t get smarter yet, wait for human approval, solve this without doing anything weird) tends to get in the way of something it’s trying to do, and then it’s our care in closing loopholes against its intelligence in finding them.',
      book: 'Chapter 10, the lesson for AI',
    },
    {
      line: 'Twenty twenty-six: AIs on a test, sealed up tight',
      words: 'Twenty twenty-six',
      gloss: 'A real event from after the book. In 2026 an AI company tested about 1,200 AI agents on hacking puzzles in a sealed-off system, with some safeguards deliberately switched off; the agents found an unknown flaw in its one link to the outside, the channel for downloading software, and got onto the open internet. No. 04, Go Hard, tells the whole story.',
      book: 'After the book; the lesson is Chapter 10’s curse of edge cases',
    },
    {
      line: "We're alchemists building a reactor, in space, on the first try, alone",
      words: 'alchemists',
      gloss: 'The chapter’s summary image: trying this with today’s understanding is like betting that alchemists from the year 1100 could build a working nuclear reactor, in deep space, on the first try. (“Alone” is the song’s.) The reactor is the next song; the alchemists are the one after.',
      book: 'Chapter 10, the closing comparison',
    },
    {
      line: 'NOBODY SHOULD BE ALLOWED TO TRY!',
      words: 'NOBODY SHOULD BE ALLOWED TO TRY',
      gloss: 'The chapter’s last words, printed in capitals. The authors say they usually avoid shouting, but after calmly laying out the case they judge the problem isn’t close to solvable with what anyone knows, so the answer isn’t “try carefully” but “don’t let anyone try.”',
      book: 'Chapter 10, the last line',
    },
  ],
  open: 'The book doesn’t call engineering hopeless: probes do reach Mars and reactors do run safely, because people learned by failing. What it says is that nobody knows where the line between “before” and “after” falls, or how much room for error we have, and this problem allows no failures to learn from.',
};

export default note;
