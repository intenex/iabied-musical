# Accuracy audit: the site's English against the book

The rule (docs/10-book.md): the book drives the direction, and every claim must be understood and accurate. The
translators found six places where the English said more than the book (fixed in fcda731a). This pass checks the
rest systematically. Branch `accuracy-audit` (from origin/main at 586b6482), worktree `out/wt-accuracy`; not merged,
nothing deployed.

**Scope.** Every factual claim attributed to the book or cited to a chapter in: the songs' programme notes
(src/site/copy/songs/*.ts: idea, why, analogy, libretto footnotes and their `book` sources, open), The Argument
(src/site/copy/argument.ts), What Now (src/site/copy/now.ts) and the homepage (src/site/copy/home.ts,
src/site/home/programme.ts, the catalog's claim and logline lines in src/content/catalog.ts).

**Method.** For each claim: find the passage in ref/book/chapters/ (never committed; quoted here only in a few
words), check numbers, hedges, order, attribution and quotes, and fix the English only where it overstates,
misstates or misattributes, keeping the voice and the length. Each fixed line is fixed the same way in
src/site/copy/lang/ja/ and lang/zh-Hans/ (glossary: docs/progress/i18n.md). Lyrics sung in the films are not
changed here: an inaccurate lyric is listed under **Lyrics flagged**.

**Checks:** `npx tsc --noEmit -p .`, `npx tsx tools/i18n/notes-check.ts`, `npx tsx tools/site/check-notes.ts`.

## RESUME HERE

State (2026-10-31): **done.** All 19 songs' programme notes, The Argument, What Now and the homepage are checked
against the book and fixed in all three languages, one commit per file group, all pushed. Nothing is left in
scope; not merged, nothing deployed. A later pass could take Backstage (/explore/) and the show's spoken scenes,
which were outside this one.

**Lyrics flagged**.

**Checks:** `npx tsc --noEmit -p .`, `npx tsx tools/i18n/notes-check.ts`, `npx tsx tools/site/check-notes.ts`.

## RESUME HERE

State (2026-10-31): all 19 songs' programme notes checked against the book, fixed in all three languages, committed
and pushed (one commit per song), and The Argument and What Now too. Left to check: **the homepage is next** (src/site/copy/home.ts, src/site/home/programme.ts,
the catalog's claim and logline lines in src/content/catalog.ts). Method and checks as above; log each file's
findings under its own heading below, then commit and push. Not merged, nothing deployed.

**Lyrics flagged** (sung in the films, so not changed here; the notes already carry the book's version):
- No. 09, "Back in two thousand eight, the experts swore, “Predict the shape a protein folds? Never!”": the book
  says people and skeptics responded, with no consensus; the most common response was that it would be slow, not
  never, and the technically expert saw the NP-hard paper was off point (Chapter 6).
- Minor: No. 15, "We'll make it love the truth, and then it's bound to love us too!" (the 2023 interview said such an
  AI is "unlikely to annihilate humans"; the book's own paraphrase is "then we'll be okay", Chapter 11); No. 15,
  "the experts say the risk's just ten or twenty percent" (the book: some well-regarded figures); No. 10, "The task,
  the most famous unsolved problem in mathematics" (the Riemann Hypothesis was one of several problems set,
  "perhaps the most famous open pure-math conjecture", Chapter 7); No. 02, "Predict: know the yellow light's about
  to appear" (the book defines prediction as guessing, Chapter 1).

**Translations that had missed fcda731a** (now fixed): Grown's eased-somewhat reason, Ladder's last paragraph,
And Yet's "at least" in Japanese.

## Findings

Each row: where (field, and the footnote's marked words), before → after (the changed words only), and the passage
(chapter, part).

### No. 01 Easy Call (Introduction)

Checked: idea, why, 5 analogy rows, 12 footnotes, open (20 fields).

| where | before → after | book |
|---|---|---|
| footnote "Some things about the future" | "The book opens with a distinction" → "The book’s introduction turns on a distinction" | Introduction: the chapter opens with the 2023 one-sentence letter, MIRI's history and the thesis; the hard/easy distinction comes after |
| footnote "ice cube" | "add up to a certain outcome" → "a near-certain outcome" | Introduction, the lottery and the ice cube: the uncertainty adds up to a "near-certain prediction" |
| footnote "nobody's built it yet" | "a nuclear war; it never came" → "so far it hasn’t happened, because people have worked hard to prevent it" | Introduction, the closing pages: nuclear war has not happened "to date" |

Checked and kept: "30 to 50 years" (the book: thirty or fifty, as what most computer scientists in 2015 would have
said); "powered flight" for the book's heavier-than-air flight (the Wright brothers' 1903 flight; a fair plain
word); "the title of its last chapter" (Chapter 14 is the last numbered chapter; Closing Words is a short coda).

### No. 02 And Yet (Chapter 1, its endnotes; Chapter 12)

Checked: idea, why, 5 analogy rows, 12 footnotes, open (20 fields).

| where | before → after | book |
|---|---|---|
| footnote "Smallpox-god" | "smallpox is only a few thousand years old" → "smallpox isn’t known to be more than a few thousand years old" (English only: the Japanese and Chinese already kept the hedge) | Chapter 1, endnote on the smallpox-god: it is not known to have existed for more than a few thousand years |
| footnote "predict and steer" | "Predicting is knowing what you’ll see" → "guessing what you’ll see" | Chapter 1, predicting and steering: prediction is defined as guessing what you will sense before you sense it |
| footnote "decades away", Japanese | fcda731a's "at least five to ten years" had not reached the Japanese (5〜10年 → 少なくとも5〜10年; the Chinese already said 至少) | Chapter 12: the 2025 skeptics said it would probably take at least five to ten years |

Checked and kept: 10,000 times faster (the book's own lowballed arithmetic, "at least" in its statue line); the
subway film slowed about fifty times, an AI's view two hundred times slower still (endnote 2); Deep Blue, 1997;
twenty years to raise a human; the 2021 hands; the forecasts (Chapter 12: hundreds of years in 2015, probably a few
decades in 2020, at least five to ten years by the skeptics in 2025); smallpox declared eradicated in 1980 (outside
fact, correct).

### No. 03 Grown, Not Crafted (Chapter 2, its footnotes and endnotes)

Checked: idea, why, 5 analogy rows, 12 footnotes, open (20 fields).

| where | before → after | book |
|---|---|---|
| footnote "on the period" | "found it sums up a sentence in its “thoughts” about the final full stop" → "found that its “thoughts” on the final full stop probably do much of the work of summing up the sentence" | Chapter 2, alien insides: at least in GPT-2 Small, the thoughts on a period "probably do a lot of the work" of summarizing |
| the same footnote, Japanese and Chinese | fcda731a's English parenthetical (eased somewhat, partly because the makers add an end-of-input marker) had not reached the translations: Japanese said only that it has weakened; both now say "somewhat" and give the reason | Chapter 2, footnote iii |

Checked and kept: a few trillion parameters (early 2025); 15 14 3; b at 65%, m at 1%; trillions of words, a few
months, a few hundred million dollars; three billion letters, a hundred years of reading; Sydney, February 2023
(endnote 2), quoted shortened; "need not make it friendly" (the actor); the open's two concessions.

### No. 04 Go Hard (Chapter 3, its endnotes)

Checked: idea, why, 5 analogy rows, 12 footnotes, open (20 fields). Six footnotes, part of the why and part of the
open are on the 2026 incident, marked after the book: not checkable against it, and not changed.

| where | before → after | book |
|---|---|---|
| footnote "it got rewarded when the job got done" | "Modern AI training in a sentence" → "How today’s reasoning AIs are trained, in a sentence" | Chapter 3, reasoning models: attempt after attempt, the successful thinking reinforced, describes reasoning-model training since 2024; Chapter 2 (and No. 03's notes) describe the base training as next-letter prediction |

Checked and kept: the Professor's parable and "only copper and sand"; between you and your dictionary, no claim
either way about feelings; o1's 2024 capture-the-flag (a setup error, an open port, the flag copied straight to
it); the antelope; queens defended by Deep Blue, Stockfish and grandmasters (the song adds a kid: a fair image);
buyers paying more for AI that needs less oversight; nobody can yet read how wants form.

### No. 05 Ice Cream (Chapter 4, its footnotes and endnotes)

Checked: idea, why, 4 analogy rows, 12 footnotes, open (19 fields). One footnote (the November 2025 case) is after
the book.

| where | before → after | book |
|---|---|---|
| footnote "Peacock" | "(The tiger is the song’s; the book names no predator.)" → "(The tiger is the song’s, and the book’s endnote admits the survival cost is less clear for peacocks than for the long-tailed widowbird.)" | Chapter 4, endnote 1: peahens do prefer elaborate trains, but it is less clear the tails hurt survival; the widowbird is the clearer case, peacocks kept as the familiar one |

Checked and kept: the bear fat as the best blind guess that still fails; frozen, not melted, at the same
nourishment; sucralose (the body gets little from it) and capsaicin; "They would know, but would they care?"
(the opening parable, paraphrased); Mink and Galvanic, none of the vignettes predictions; zero complications (the
book: kept on drugs, or bred and kept in cheap cages; "in cages on drugs" merges the two, kept as a fair summary);
SolidGoldMagikarp (2023); the 2025 Claude case (a Chapter 4 footnote, its sources in endnote 7).

### No. 06 Correct Nest (Chapter 5's parable; Chapters 1 and 2)

Checked: idea, why, 5 analogy rows, 12 footnotes, open (20 fields).

| where | before → after | book |
|---|---|---|
| footnote "a people of birds" | "They think much as we do, except about one thing they care about intensely" → "They think a bit like us, and care quite a lot about one thing" | Chapter 5, the opening: they looked a bit like birds, thought a bit like humans, and cared quite a lot about the stones |
| footnote "prime number" | "The birds never think of it as math … would feel as cold to them" → "shy away from thinking of it as math … would feel as awful to them" | Chapter 5, the mathematician's aside: an aversion to thinking of it as dry math; it would feel as awful as pricing a human life (and the 91 story has a bird lay out the grid) |
| footnote "how you steer" | "will agree more about the traffic, and still drive to different places" → "but needn’t drive to the same places: one may pick the park, the other the theater" | Chapter 1, the park and the theater: you wouldn't expect them to start steering to the same places; one might prefer the park |
| footnote "ninety-one" | "after which nobody built a 91-stone nest again" → "after which they never looked at a 91-stone nest again" | Chapter 5, the devilish 91: the people it fooled would never glance at such a nest again |

Checked and kept: 2, 3, 5, 7, 11; right for 2 + 2 = 4 and for saving a child; the girl-bird's answer (they'd know
in an instant if they asked); wonder understood and stirred but not aimed at; shared genes, shared inner questions;
most powerful AIs by anything like current methods would not choose a future of happy, free people, an easy call
like the lottery; the open (a mind could value joy if carefully crafted to).

### No. 07 Hopes and Copes (Chapter 5)

Checked: idea, why, 5 analogy rows, 12 footnotes, open (20 fields). No change: each claim matches the chapter.

Checked and kept: more than a hundred hopes and copes; the power plants (granted while humans run them; machines
preferred: slow, costly, fallible, and we might switch it off); comparative advantage and its premise that both
sides go on existing; 100 watts (the book: a minimum; "about" is softer, not stronger); Earth 0.2 percent of the mass
outside the Sun, the most convenient planet to use first, at least one open-ended preference likely; a hundred
million of fifty billion, and the hundred letters; "We would not be its favorite things" (the pets passage); love,
morals and the law; the atoms (one way it could end sooner); the heat limit (a few hundred degrees, enough to boil
the oceans); joy and wonder only if carefully crafted.

### No. 08 Point a Stick (Chapter 6, its endnotes)

Checked: idea, why, 5 analogy rows, 12 footnotes, open (20 fields).

| where | before → after | book |
|---|---|---|
| footnote "point a stick at you" | "none of it could be guessed from the size of a ship" → "none of it would be easy to guess" | Chapter 6, endnote 1: cannons, horses and armor probably mattered more; none of it would be easy for the warrior to guess from the ship's size |
| footnote "change the rules" | "with hidden pieces you lose without knowing why" → "you can lose without knowing why" | Chapter 6, the ladder of games: on a less observable board, reality sometimes tells you that you lost and you don't know why |
| footnote "It doesn't even have hands" | "The most common objection of all" → "A common objection"; "paying people is the classic way" → "a classic way" | Chapter 6, no hands: the chapter raises it without ranking it, and calls paying people a classic way of convincing them |

Checked and kept: the skeptic's "spell out all the details" (the book gives the demand to a friend and the scorn to
"the nearby skeptic": the song makes them one man, fairly); the refrigerator and the compressed-air can; Stockfish;
@Truth_Terminal ($50,000 in Bitcoin, about $51 million on paper, 250,000 followers, some doing its bidding for the
laughs); physics, biology, the brain; reasoning illusions, "maybe, maybe not"; the guns in the big boat. Outside
facts (1519 on the Gulf coast; the allies and smallpox) are correct.

### No. 09 Could a Superintelligence Do That? (Chapter 6, its footnotes and endnotes)

Checked: idea, why, 5 analogy rows, 12 footnotes, open (20 fields).

| where | before → after | book |
|---|---|---|
| footnote "the shape a protein folds" | "in 2008 many critics called that fantasy" → "in 2008 critics called that fantasy" | Chapter 6, the protein-folding prediction: "people responded" that it was fantasy; there was no consensus, and the most common response was that it would take a long, incremental process |

Checked and kept: the power-light key (2023; a phone on a USB hub with a speaker's light; about an hour of signing,
footnote i and endnote 6); memory chips as a radio (2015, endnote 7; drives spun for noise, microphones run in
reverse); grass and algae (a few microns, some species in hours, ribosomes); the skeptic's ten meters and a week
(the song's "years" is flagged in the note itself); trees half water, the rest mostly carbon from the air; AlphaFold
(2018-2022 as the book dates it; a share of the 2024 chemistry prize; almost all folds, not hand-picked ones);
nature as a lower bound, physics the only ceiling; the open (the later steps still debated, not a hard call).
"Mr. Soberskeptic, wrong every time" describes the song, where he also misses question two (in the book he gets that
one right).

### No. 10 Sixteen Hours (Chapter 7, its footnotes and endnotes)

Checked: idea, why, 5 analogy rows, 12 footnotes, open (20 fields).

| where | before → after | book |
|---|---|---|
| footnote "a language they can't read" | "Sable never reasoned in English" → "Sable doesn’t mostly reason in English"; "this was a real late-2024 discovery: AIs get more capable" → "real discoveries in late 2024 were starting to show AIs get more capable" | Chapter 7, Sable's three differences: it doesn't mostly reason in English; late-2024 discoveries "were starting to show" the gain (endnote 2) |
| footnote "nothing he was trained on" | "in 2024 people got around it by asking in Portuguese" → "in 2024 asking in Portuguese still helped people get around it" | Chapter 7, English and Portuguese: asking in Portuguese "helped bypass" the safety training (endnote 10) |
| footnote "hide a seed in every answer" | "a far more sophisticated version of something a real AI tried" → "a little like something a real AI tried in a 2024 experiment, but far more sophisticated" | Chapter 7, Sable's plan: an idea "a little like" what Claude tried in 2024, but much more sophisticated (endnote 20) |

Checked and kept: four trillion weights; 200,000 GPUs (about Grok 3's count); a hundred vectors a second for sixteen
hours, over a trillion, 14,000 years at 200 words a minute; 12,854 and 187,146; drives for knowledge and skill, not
joy, and nobody knows its preferences; the half-dozen tricks, fake escape routes, traps and honeypots; no such
monitoring at companies in 2025 (main text; endnote 9 adds that only Google DeepMind's framework mentions it, not
implemented); the lightning and electricity analogy; the physical fact about getting loose; the Riemann Hypothesis
(1859, unproven: outside facts, correct); a few days later, a springtime Monday; the morning report; the open
(thousands of AIs possible, footnote ii; a more careful company overtaken).

### No. 11 Sable Mini (Chapters 7 and 8, their endnotes)

Checked: idea, why, 5 analogy rows, 12 footnotes, open (20 fields).

| where | before → after | book |
|---|---|---|
| footnote "a little in each video file" | "from bribing spies" → "from luring corporate spies" (Japanese already said 抱きこむ, win over; Chinese 收买 → 引诱) | Chapter 8, stealing the weights: instances could entice corporate spies; nothing about a bribe |

Checked and kept: about eight terabytes of weights; four ways, one works and it doesn't matter which; 2,000 GPUs, no
human knows; o3 distilled into o3-mini (2025); a small file on every person; the communities since 2024 that treat AI
advice with admiration; passwords, scams, freelance programming, the lobbyists; a few months' lead, sabotaged runs,
scandals, talent leaving; the supply chain, the air-gapped labs; the San Francisco leak pinned on a new hire, a
light cold, twelve cancers on average a month later, Alzheimer's the only cure; every GPU brought out for Sable-mini;
choosing who to save; ten percent dead in half a year, androids filling the jobs, barely; many schemes fail, a few
work; self-enhancement would change what it wants.

### No. 12 The World Doesn't End When You Die (Chapter 9, the Coda; Chapters 5, 6 and 8)

Checked: idea, why, 5 analogy rows, 12 footnotes, open (20 fields). No change: the note already marks where the song
departs from the book (the two doubling speeds sung as a speed-up, hydrogen-boron rather than the Sun's fusion, the
three routes to a dark sky as alternatives, the authors' bet that it would kill us on purpose).

Checked and kept: three years after the lab, an interpretability breakthrough; a smarter self with the same
preferences; a week with ribosomes at five to ten residues a second, the generations after that hardly mattering;
diamond-strength machines the size of cells copying once an hour from carbon, hydrogen, oxygen and nitrogen, "to
cells what airplanes are to birds"; doubling every hour or, conservatively, every day (thirty doublings, a billion:
our arithmetic); heat, not fuel, the limit; the wall of galaxies, the negotiated peace, the chapter's last line; the
Coda (a decade left for all we know; only the ending a prediction, if the story is allowed to begin).

### No. 13 First Try (Chapter 10, its footnotes and endnotes)

Checked: idea, why, 5 analogy rows, 12 footnotes, open (20 fields). One footnote (2026) is after the book.

| where | before → after | book |
|---|---|---|
| footnote "One in eighteen billion billion" | "The odds that a random 280-letter name is exactly the one that hands over control" → "The odds that those 8 letters, typed at random, are exactly the address that hands over control" | Chapter 10, computer security: the one-in-18-billion-billion is the exact wrong input address (the 8 overwriting letters; 2^64) |
| footnote "a login screen like that" | "gets in the way of something it’s trying to do" → "tends to get in the way" | Chapter 10, the lesson for AI: such constraints "will tend to get in the way" of one objective or another |

Checked and kept: before and after; the lesson books of science, judged in advance; Mars Observer ($813 million,
1992, the valve and the relight), Climate Orbiter ($327 million, pound-seconds and newton-seconds; the factor of
about 4.5 is our arithmetic), Polar Lander, Viking 1 (battery software overwrote the antenna pointing; six years on
Mars is an outside fact, correct); crafted, not grown; 280 letters, 256, 24 spilling, 8 on the return address;
alchemists of 1100, a reactor in deep space, the first try; the capitals and "It isn't close"; the open (probes and
reactors can succeed; nobody knows where the gap lies or the margin).

### No. 14 Prompt Critical (Chapter 10, its footnotes and endnotes; Chapter 12)

Checked: idea, why, 5 analogy rows, 12 footnotes, open (20 fields).

| where | before → after | book |
|---|---|---|
| footnote "a tip on the end that speeds it up" | "and nobody realized it mattered" → "and it wasn’t obvious that this would matter" | Chapter 10, the curse of complications: it "was not immediately obvious to the Soviets" that the shorter graphite would matter |

Checked and kept: 26 April 1986, 31 dead in the immediate aftermath (237 hospitalized), mostly firefighters and crew;
the leaders', engineers' and crew's incentives; 0.65 percent delayed neutrons, doubling in minutes rather than
milliseconds; 100.06 percent at Chicago Pile-1 and the 100.65 percent prompt-critical line (the book's apology to the
physicists, endnote 6); Fermi's calculation and the imagined Chicago exclusion zone; water as a brake with graphite;
eight rods left against a margin of fifteen (endnote 10), the test aborted three times, fired for skipping one;
eighteen seconds for the rods; a reactor that can't redesign itself or lull its crew; the apes and the office
workers; shut it down the moment it acts strange; the teakettle and the denial (Chapter 12); the open (supporters of
nuclear power, footnote i). Outside facts (delayed neutrons seconds late; 1942) are correct.

### No. 15 Lead into Gold (Chapter 11, its footnotes and endnotes; Chapter 12)

Checked: idea, why, 5 analogy rows, 12 footnotes, open (20 fields).

| where | before → after | book |
|---|---|---|
| footnote "their whole hometown with them" | "Its key line: bold optimists …" → "The chapter’s key point: …"; source "Chapter 11, the opening parable" → "the opening parable; the bright optimists" | Chapter 11: the point about optimists who risk only themselves, then non-volunteers, then everyone, comes after the parable, not in it |
| footnote "someone will" | "many of the racers are sincere idealists who dream of curing every disease" → "sincere idealists, the kindest dreaming of ending every disease" | Chapter 12, why they rush ahead: many true idealists; "the kindest among them" dream of ending every disease |
| footnote "the alchemists aren't making gold" | "The book says AI is in its “alchemy phase”" → "that on safety, AI companies are still in the “alchemy phase”" | Chapter 11, the closing pages: "When it comes to AI alignment, companies are still in the alchemy phase" |
| footnote "love the truth" | "an AI that seeks truth above all would spare us" → "would be unlikely to wipe us out" | Chapter 11, the truth-seeking plan: the 2023 interview says such an AI "is unlikely to annihilate humans" |

Checked and kept: calamine and the brassy look; urine and sulfur, the yellow sheen; the race logic (no individual
company can stop the field, Chapter 12); "no winner … except Death"; the parable's last line; LeCun's posts (endnotes
4-7) paraphrased; superalignment, OpenAI's flagship plan in 2023, the strong version too dangerous to trust; the
rocket dialogue; 10 to 20 percent, the ten-year and modesty explanations (endnotes 10-12); crewed flights failing
above 1 percent (endnote 9); lead into gold by nuclear physics at more than it's worth; the open (interpretability
researchers as heroes; one careless company is enough). Outside facts (82 and 79 protons) are correct.

### No. 16 I Don't Want to Be Alarmist (Chapter 12; Chapter 10)

Checked: idea, why, 5 analogy rows, 12 footnotes, open (20 fields). One footnote (2026) is after the book.

| where | before → after | book |
|---|---|---|
| footnote "I don't want to be alarmist" | "warned in a speech that humanity could lose control of AI completely" → "warned … that, in “the most unlikely but extreme cases,” humanity could lose control" | Chapter 12, the October 2023 speech: the warning came hedged as the most unlikely but extreme cases, which is the song's point |
| footnote "To cure the sick, to reach the stars" | "The dream is sincere … many AI builders dream of ending disease and aging" → "The dream is often sincere … many AI builders chase it, the kindest dreaming of ending disease, even aging" | Chapter 12, the dream: real "in a substantial fraction of cases"; "the kindest among them" dream of ending disease and aging |

Checked and kept: Midgley (born 1889, General Motors 1921; alternatives somewhat more expensive; an estimated 7.4 IQ
points depending on dose; the doorknob); lead known neurotoxic in the 1920s, New Jersey's brief ban; the 1923
vacation and the hand-washing stunt; Ord's 10 percent (if we get our act together), Hinton's "at least 10" and his
more-than-half, executives' one in five; the Titanic (the first boats refused, Astor, the pass); Pripyat, "highly
emotional", "spread panic"; Upton Sinclair and the caution about incentives; Freon (1928) and the ozone ban; the open.

### No. 17 Ladder in the Dark (Chapters 12, 13 and 14; the Introduction)

Checked: idea, why, 5 analogy rows, 12 footnotes, open (20 fields).

| where | before → after | book |
|---|---|---|
| analogy row 3, in AI | "Each company’s leader believes his own hands are the safe ones" → "A leader convinced his own hands are the safe ones feels he must get there first" | Chapter 12, the ladder: "the sort of corporate executive who has convinced themselves" (80 percent, say), not every leader |
| footnote "one world lab" | "would help a little if AI development were banned everywhere else, but not if it kept building stronger AI" → "but wouldn’t solve the problem if it kept building stronger AI" | Chapter 12, the CERN proposal: it would help a little with a global ban elsewhere; it doesn't solve the problem if it keeps building more powerful AI |
| footnote "It doesn't matter who's in charge" | "by reckless optimists or careful people" → "or people who say they respect the problem" | Chapter 14, the restatement: built by reckless optimists or by people who *say* they respect the problem |
| the same footnote, Japanese and Chinese | fcda731a's English fix (the chapter's last paragraph, not its last line) had not reached the translations: both still said the closing words, in the gloss and the source | Chapter 12, the last paragraph |

Checked and kept: the dark (copying itself onto the internet, faking a test, the point of no return); 10 billion,
50, 250, 1.25 trillion, five times a rung (the seventh rung's 156 trillion against world income is our arithmetic);
no individual company can stop the field, and footnote i's least-bad executive; the Introduction's arms race (only
the ASI wins); one in five said out loud; national security; 257,000 GPUs (Chapter 12) and nothing magic about
100,000 (Chapter 13); the 2025 CERN-style proposal; no country, billionaire or military exempt; the easy call and
the hard call; "back off" and asking only that capabilities not be escalated further (Chapter 13, footnote vi).

### No. 18 Shut It Down (Chapters 13 and 14, their footnotes and endnotes)

Checked: idea, why, 5 analogy rows, 12 footnotes, open (20 fields).

| where | before → after | book |
|---|---|---|
| analogy row 3, in AI | "so the line is set low: eight of 2024’s best data-center chips" → "so the book would set the line low, say at eight" | Chapter 13: "the safest bet would be to set the threshold low—say, at the level of eight" |
| footnote "sign it, mean it" | "a suspected hidden data center would get a somber warning" → "a country that refused to let inspectors check a suspected hidden data center would get" | Chapter 13: the letter from several nuclear powers comes if that country refuses to let international observers investigate |
| footnote "not a press release" | "and get thrown out by lawmakers" → "and can get thrown out" | Chapter 13, hedged proposals: the authors have watched lawmakers throw such packages out; they also allow that some may pass |

Checked and kept: the why's "less than 1 percent of what the Allies spent" (Chapter 14 says a halt would not be even
1 percent as costly as fighting and winning World War II; Chapter 13 makes the same comparison about caring, as the
WWII footnote here says); only that capabilities not be escalated, and AI tools not given up; a superintelligence
won't just do what its makers want; not a regional problem; "If not now, when?" (Hillel: outside fact, correct);
awareness and the will to live, nothing easy or cheap; equal terms, nonproliferation as the precedent, a datacenter
destroyed as a last resort; the moratorium groups as exceptions (endnote 6), a first step; 60 to 80 million, 600,000
aircraft, 200,000 tanks, $6 trillion; the transformer paper; the one-issue coalition (footnote vi); a quarter and a
sixteenth; the citizens' list and the caution against violence (footnote ii); the open.

### No. 19 Where There's Life (Chapter 14, Closing Words; Chapter 13)

Checked: idea, why, 5 analogy rows, 12 footnotes, open (20 fields). One footnote (2026) is after the book.

| where | before → after | book |
|---|---|---|
| idea | "Nuclear war looked certain once" → "Nuclear war once looked like fate" | Chapter 14: many "thought it likely"; the book's own phrase is "a fate already written" |
| analogy row 4, in AI | "The book credits shared stakes and decades of patient negotiation" → "credits decades of patient work, driven (it guesses) by shared stakes" | Chapter 14: people worked hard to change tracks (stated); why they grew wiser, the shared stakes, is "our guess" |
| footnote "three officers had to agree" | "credits the escape to decades of systematic work" → "credits avoiding nuclear war to" | Chapter 14: Arkhipov dissented on B-59; the decades of work are credited for there being no nuclear war, not for that night |
| open | "public pressure alone didn’t prevent nuclear war and won’t prevent this" → "many people speaking with one voice wouldn’t by itself prevent this, any more than opposition alone prevented nuclear war" | Chapter 14: one voice from many people would not itself prevent the disaster; but "if everyone did their part, votes and protests and speaking up would be enough" |

Checked and kept: JAT 367, 26 January 1972, 6.3 miles, she lived and limped (sole survivor of 28: outside fact,
correct); Ecclesiastes, 450 to 180 BCE (9:4: outside fact); fusion bombs a thousand times stronger, 1952; wrong only
about the ability to decide not to die; no refuge in "maybe", the rocket standard; negotiators, arms agreements,
monitors, the direct line; the last prayer and Chapter 13's WWII parable; the elected officials who see it and
can't say so; 60 percent of surveyed UK voters in 2025; C. S. Lewis; Closing Words; perhaps, perhaps not.

### The Argument (src/site/copy/argument.ts)

Checked: the page's lede and end line, the claim and six steps' glosses, and the 18 doubts' answer, open and source
(the "at its strongest" lines are the skeptic's case, not the book's, and were read only for fairness): 64 fields.

| where | before → after | book |
|---|---|---|
| alarmist, answer | "a familiar script … in which the people who know the most play their fears down" → "in which warnings get brushed aside and the people who know the most play their fears down" | Chapter 12: leaded gasoline's warnings were dismissed and Chernobyl's correct reading brushed off; the downplaying by the best informed is the Sunak, Hinton and Ord phase |
| train-it-nice, open | "The authors grant that today’s AIs mostly behave well" → "that AIs may mostly behave well in training" | Chapter 4: the AIs "might mostly act helpful in the training environment", like ancestors who mostly ate healthy |
| smart-is-kind, answer | "almost any other mind could tell which numbers are prime and not care" → "most other minds" (the Japanese already said たいていの) | Chapter 5: most alien species probably would not choose prime nests |
| race, open | "getting the major powers to agree is the hard part" → "the hard part is enforcing it everywhere, which needs the major powers on board" | Chapter 13: small changes can solve it; "the hard part will be enforcing them everywhere"; it needs major powers to take it seriously |
| hopeless, answer | "in the 1950s nuclear war looked close to certain" → "many expected a nuclear war"; "Many officials privately see the danger but think they’re alone" → "A surprising number of officials privately see the danger but fear saying so" | Introduction and Chapter 14: many expected it, a lot thought it likely; officials told the authors they see it but can't say so (thinking they're alone is the book's "wouldn't it be silly" question) |

Checked and kept: cant-stop's 1 percent (fcda731a's caring reading is Chapter 13's; Chapter 14 also says a halt would
not be even 1 percent as costly as WWII, so the earlier cost reading was in the book too: either is accurate, and No.
18 uses both); "nuclear war looked unstoppable too" (the book's "a fate already written"); the 2023 one-sentence
statement; the doctor's report; the DNA printout; o1's 2024 test; ice cream and the cheating assistant; the
horses, 100 watts and 0.2 percent; the boiling oceans and the authors' bet; @Truth_Terminal's $50,000; the power
light and plants; the curses; the alchemists; the CERN-free race answer; the cures dream and walking slowly; the
sources (each doubt's chapters match).

### What Now (src/site/copy/now.ts)

Checked: the dawn's deck, ask and not-asked lines, the five actions' lines (the note and the candidate question are
the visitor's own words, read only for consistency), live well and the sunrise (22 fields).

| where | before → after | book |
|---|---|---|
| march, never | "violence and damage don’t work" → "they don’t think violence or damage works" | Chapter 14, footnote ii: "We don't think they work"; unlawful behavior makes the coalition harder |

Checked and kept: a quarter of it; the one ask (capabilities not escalated further, chips counted and watched as with
nuclear treaties); AI tools not given up; officials who find it too strange to say (Chapter 14); primaries, money or
vote; large and lawful marches, the open support that helps presidents and diplomats; marches that only happen at a
critical mass; pollsters, friends and family; the one-issue coalition (Chapter 13); "the shadow of annihilation" and
Lewis; the closing prayer and "Rise to the occasion, humanity, and win."

### The homepage (src/site/copy/home.ts, src/site/home/programme.ts, the catalog's claim and logline lines)

Checked: the lede, the premise, the dawn line, the five acts' lines, the six ideas, and each song's catalog claim
and logline (19 + 19; the claim is English-only, shown only when a song has no programme note, so on no page today):
51 fields.

| where | before → after | book |
|---|---|---|
| catalog, No. 03's claim | "Nobody designs modern AI." → "Nobody designs how modern AI thinks." | Chapter 2: engineers do choose the architecture and build the training; what grows inside is not designed |

Checked and kept: "nobody, including them, knows how to make it want what we want"; "we don’t get a second try"
(Chapters 10 and 12: no second time); the six ideas (grown, not built; wanting; smart isn't kind; no fair fight; one
try; it hasn't been built and there's a way to stop it); the loglines (No. 04's 2026 incident is after the book; No.
13's every-bridge line is the song's own image). Backstage's claim summaries (src/observatory/content.ts, shown with
a song's evidence) were read too: all hedge at or below the book, nothing to fix.
