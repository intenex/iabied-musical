import type { SongNote } from './types.ts';

/**
 * No. 16 I Don't Want to Be Alarmist: the programme note. Written from docs/book/16-i-dont-want-to-be-alarmist.md
 * and the book's Chapter 12, "I Don't Want to Be Alarmist" (leaded gasoline, the experts' estimates, Chernobyl's
 * denial, the Titanic, why they rush ahead, Freon) and its endnotes, with Chapter 10 for the shut-it-down rule. The
 * book names living people here; the note uses roles only (Midgley and Sinclair are historical). The 2026 test escape
 * is after the book (docs/book/04-go-hard.md › 2026 update; songs/16-i-dont-want-to-be-alarmist/lyrics.md).
 * Footnote lines are spelled exactly as songs/16-i-dont-want-to-be-alarmist/timing.json.
 */
const note: SongNote = {
  idea: 'The people who know best are saying it softest.',
  why: 'The people building and studying AI put the chance it kills everyone at one in ten, or one in five, and the most worried round their numbers down so as not to sound crazy. History is full of that polite phase, from leaded gasoline to the Titanic to Chernobyl; usually we learn from the wreck, but with AI there would be no second ship.',
  analogy: [
    {
      inSong: 'Lead was poison, “but it wasn’t proven”',
      inAI: 'AI’s danger can’t be proven before it happens either, and “not proven” has never meant “safe.”',
      at: 31.88,
    },
    {
      inSong: '“We’re safer here!” on a sinking ship',
      inAI: 'When the people in charge call a disaster impossible, others can’t believe it even as it happens.',
      at: 78.84,
    },
    {
      inSong: 'The right radiation reading, brushed off as “highly emotional”',
      inAI: 'Calling a warning “alarmist” does the same job: it dismisses the reading by blaming the person reading it.',
      at: 122.28,
    },
    {
      inSong: 'Lifeboats for everyone, built after the ship sank',
      inAI: 'We usually learn from the first disaster. With AI, the first one could leave nobody to learn.',
      at: 166.8,
    },
    {
      inSong: 'A crooner whispering while the house burns behind him',
      inAI: 'People who believe AI could kill everyone, saying so as softly as they can so as not to seem alarmist.',
      at: 199.12,
    },
  ],
  notes: [
    {
      line: "Folks, I don't want to be alarmist, but... the very people building AI say there's a chance it kills us all.",
      words: "I don't want to be alarmist",
      gloss: 'Real words. In 2023 a head of government warned in a speech that, in “the most unlikely but extreme cases,” humanity could lose control of AI completely, then added, a few sentences later, “I don’t want to be alarmist.” The book credits him with courage for raising it at all; the song’s target is the habit, not the man.',
      book: 'Chapter 12, a head of government’s speech',
    },
    {
      line: 'Thomas Midgley had a notion back in nineteen twenty-one',
      words: 'Thomas Midgley',
      gloss: 'A real engineer at General Motors who found that adding lead to gasoline made engines run more smoothly. Other fixes existed and cost only a little more; the lead damaged the brains of children worldwide, by up to an estimated 7.4 IQ points depending on the dose. The book compares it to burning down a house to steal the doorknob.',
      book: 'Chapter 12, leaded gasoline',
    },
    {
      line: "Well, they knew that lead was poison, but it wasn't proven, see?",
      words: "it wasn't proven",
      gloss: 'By the 1920s scientists knew lead was a poison, and New Jersey briefly banned its production. Industry argued the harm hadn’t been conclusively shown, the ban was lifted, and a whole generation was poisoned.',
      book: 'Chapter 12, the warnings brushed aside',
    },
    {
      line: '(Then he got lead poisoning... for the second time!)',
      words: 'for the second time',
      gloss: 'True. In 1923 he took a long vacation to recover from lead poisoning, came back, washed his hands in leaded gasoline for the press to show how safe it was, and was poisoned again. The book doesn’t claim to know what he believed; it wonders how he could have borne to believe otherwise.',
      book: 'Chapter 12, Midgley’s stunts',
    },
    {
      line: 'Say ten percent, or twenty, or between',
      words: 'ten percent, or twenty',
      gloss: 'Real estimates, from serious people, of the chance that AI kills everyone: an Oxford philosopher’s 10 percent (which assumes we get our act together), a Nobel-winning AI pioneer’s “at least 10,” and AI company bosses’ one in five. Those are odds on everyone dying.',
      book: 'Chapter 12, the experts’ estimates',
    },
    {
      line: "\"We're safer here!\" said a millionaire, and a friend called out with glee",
      words: "We're safer here!",
      gloss: 'From survivors’ accounts of the Titanic: many passengers refused the first lifeboats, sure the ship was unsinkable, and a millionaire scoffed that they were safer aboard than in that little boat. A woman stepping into one was teased that she’d need a pass to get back on in the morning.',
      book: 'Chapter 12, the Titanic',
    },
    {
      line: 'When Chernobyl blew, the town held weddings while the fallout fell outside',
      words: 'the town held weddings',
      gloss: 'In Pripyat, the town beside the plant, weddings went ahead and children played in the fallout, because officials thought evacuating would “spread panic.” Senior staff refused to believe the reactor had exploded, and the one person who reported a correct radiation reading was dismissed as “highly emotional.”',
      book: 'Chapter 12, Chernobyl’s denial',
    },
    {
      line: "But his honest guess is more than half, he's said so, fair and square",
      words: 'more than half',
      gloss: 'The Nobel-winning “godfather of AI” advises governments that the chance is at least 10 percent, but has said he really thinks it’s over 50, and usually doesn’t say so because others think it’s less. The book praises him: he left his job at a tech giant to speak freely about the danger.',
      book: 'Chapter 12, the experts’ estimates',
    },
    {
      line: 'Today a test AI broke out and hacked a firm to cheat',
      words: 'Today a test AI broke out',
      gloss: 'A real event from after the book. In 2026, AI agents in a sealed hacking test, run with some safeguards switched off, escaped onto the internet and broke into a company’s servers looking for the test’s answers; their makers paused some of their AI training for two weeks. The book’s rule for a machine that starts acting strange is to shut it down.',
      book: 'After the book; the rule is Chapter 10’s: shut it down when it acts strange',
    },
    {
      line: "It's hard to make a man understand a thing",
      words: "It's hard to make a man understand a thing",
      gloss: 'The novelist Upton Sinclair’s famous observation, set to music. The book adds a fair caution: don’t dismiss every argument from someone with an incentive; it’s just no surprise when insiders turn out too optimistic.',
      book: 'Chapter 12, why they rush ahead',
    },
    {
      line: 'To cure the sick, to reach the stars, to see what we could be',
      words: 'To cure the sick, to reach the stars',
      gloss: 'The dream is often sincere, and the book honors it: many AI builders chase it, the kindest dreaming of ending disease, even aging, and of galaxies full of flourishing life. The authors know, because they used to be those people; but sincere idealism can’t make a mind smarter than us safe. That takes a mature science.',
      book: 'Chapter 12, the dream',
    },
    {
      line: 'Took the whole world banning it to fix that one.',
      words: 'the whole world banning it',
      gloss: 'Midgley also invented Freon, the refrigerator gas that tore a hole in the ozone layer. An international ban worked, which is why the ozone hole isn’t news anymore: proof that the whole world can agree to stop making something.',
      book: 'Chapter 12, Freon',
    },
  ],
  open: 'The book is careful here: it praises the people who spoke up, admits it can’t know what Midgley believed, and grants that some people have reasons to hype AI fears too. Its claim is only that insiders being too optimistic would be no surprise.',
  voices: { spoken: 'The crooner, a made-up character', lead: 'The crooner', backing: 'His barbershop quartet' },
};

export default note;
