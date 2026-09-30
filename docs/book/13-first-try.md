# Book brief · No. 13 "First Try"

**Read in full before storyboarding:** `ref/book/chapters/10-a-cursed-problem.md` (the whole song comes from it). The passages that matter most:
- **The opening** (before and after): the gap, the "one shot" line, and the paragraph about inventors who hurt themselves jumping off hilltops before the Wrights.
- **SPACE PROBES:** the four lost probes, the Viking antenna, and the closing paragraph of that section (probes are *crafted, not grown*).
- **COMPUTER SECURITY:** the 280-letter name, "one out of 18 billion billion," the curse of edge cases, and the list of constraints we might try to put on an AI.
- **The closing synthesis:** probe + reactor + security; "alchemists from the year 1100"; the authors explaining why they usually don't shout; the last line in capitals.
- Skim **NUCLEAR REACTORS** for the bridge only (No. 14 owns it).

Endnotes: `99-notes.md`, Chapter 10, notes 1–3, 5 (probe investigation reports) and 11 (computer security).

Useful context:
- The Introduction's hilltop-wings passage (No. 01 already uses the Wright brothers).
- `02-grown-not-crafted.md` for "grown," weights, and why nobody understands them (No. 03).
- `11-an-alchemy-not-a-science.md` for the alchemists (No. 15).
- The end of the Titanic passage in `12-i-dont-want-to-be-alarmist.md`, which makes the same "no second time" point (No. 16).

## The argument in plain words

1. **The hardest part of aligning a superintelligence is the gap between *before* and *after*.**
   - *Before*, the AI is too weak to kill us and can't resist our attempts to change its goals.
   - *After*, it must never try to kill us, because it would succeed.
   - Every idea can only be tested before the gap, and it has to work after the gap. It has to work on the first try.
2. **One shot means one shot.** The book's own joke: if someone has a clever scheme for getting two shots, we still only get one shot at *that scheme* working.
3. **All of engineering learns by crashing.**
   - Hilltop jumpers with wing theories hurt themselves before the Wrights flew. Even the optimistic fools added to the "lesson books of science." They risked only themselves, and everyone benefited.
   - With ASI we won't have the luxury of learning from sufficiently bad mistakes.
   - We can't even learn *afterward* whether the problem was too hard to attempt. We have to judge that in advance, so the chapter studies other "cursed" engineering problems.
4. **Space probes: out of reach once launched.**
   - Probes are enormously expensive, careers ride on them, and they fail anyway.
   - Ground tests never exactly match space.
   - The clever fix of keeping an antenna to send corrections is itself a single point of failure. Viking 1 was lost when a software update overwrote the antenna-pointing code.
   - And probes are **crafted**, by engineers who understand every governing principle. A grown probe would be far harder.
5. **Computer security: the curse of edge cases.**
   - Buffer overflow: a 280-letter name goes into a slot built for 256. The 24 extra letters spill into memory the user was never supposed to touch, and 8 of them overwrite the note that says which code runs next. Choose them right and the machine runs the attacker's code.
   - The one winning input is **one in 18 billion billion**. Random testing will never hit it; mostly the program just crashes. An attacker who understands the system better than its builder goes straight to it.
   - Security is considered unsolvable by professionals, even though engineers write and control every line of their own code.
6. **The lesson is not mainly "AI could hack computers" (though it could).** It's that *every constraint you put on an AI* is a login screen:
   - don't get smarter yet
   - don't think faster yet
   - always wait for a slow human to approve
   - solve the hard problem, but do nothing weird
   Each constraint gets in the way of some goal. Then your ability to nail down the edge cases is matched against all the intelligence flowing through the system.
7. **ASI has all the curses at once.**
   - Like a probe: it can't be tested in the environment where it must work, and it's unretrievable once it rises above us.
   - Like a reactor: fast, self-amplifying forces.
   - Like a security problem: every constraint can be searched around.
   - And the stakes are everything, not a few billion dollars.
8. **It would be terrifying even if we understood AI. We don't.** It's grown, not crafted. We don't know where the gap lies or how much margin we have. The book compares it to betting that alchemists from the year 1100 could build a working nuclear reactor, in the depths of space, on the first try.
9. **So the authors shout.** They say they usually avoid shouting because it makes people think you're undisciplined, but downplaying now would make it sound like a game of calm words. The problem "isn't close" to being solvable with current knowledge. The chapter's last words are in capitals: NOBODY SHOULD BE ALLOWED TO TRY.

## Line by line

| lyric | book source | the viewer must understand | pitfalls |
|---|---|---|---|
| *One! Two! One, two, three, four!* (count-in) | none | the song starts at full speed | a free gag: the band's count-in literally *restarts* ("one, two… one, two, three, four"). That's the only do-over in the song. |
| *Every bridge that's ever standing, some bridge fell before* | Ch. 10 opening: the history of ingenuity is the history of mistakes and learning | every safe structure today stands on an earlier failure someone learned from | **bridges are the lyric's example, not the book's** (the book uses flight). A real, checked bridge failure is fine (see Facts), as long as it's labeled as history, not as a claim from the book. |
| *Every plane that's ever flying, some wings hit the floor* | Ch. 10 opening and the Intro: inventors jumping off hilltops before the Wrights | aviation was learned by crashing | callback to No. 01's hilltop jumpers. The book's point is that **they risked only themselves**; show a lone jumper, not a crowd hurt. |
| *That's how we learn: you break it, then you fix it, then you try* | Ch. 10: the "lesson books of science" | the normal loop: fail, write it down, improve | make the loop a visible cycle; it's the thing the chorus takes away |
| *But what if when it breaks there's no one left to wonder why?* | Ch. 10: no learning from sufficiently bad mistakes, and no finding out afterward that we shouldn't have tried; Ch. 11: nobody left alive to become a seasoned pessimist | with ASI the loop can't run: the failure removes everyone who'd learn from it | "no one left" is literal (everyone), not "the team got fired" |
| *Before, it's small and weak and it can't get away* | Ch. 10: before, it can't escape onto the internet, improve itself or invent new biotechnology, and can't resist changes to its goals | the before side: weak, contained, fixable | "can't get away" = can't escape and self-improve. Don't show a creature in a cage. It's a program in a datacenter. |
| *After, it's out of reach, too late to change its ways* | Ch. 10: after, all solutions must already work; the space-probe comparison (once launched, beyond reach) | the after side: its goals can no longer be corrected | "change its ways" = change its goals |
| *Every test you'll ever run is on the before side / Only after counts, so* | Ch. 10: ideas can only be tested before the gap; probes' environment is never exactly like the tests | tests happen in one world and the real exam happens in another | **don't make testing look useless.** The point is that tests can't settle how it behaves once it's strong enough to win. |
| *It's gotta work on the first try! (First try!)* | Ch. 10 opening, "on the first try" | the thesis of the song | first try of the *real* thing: after the gap |
| *No second shot, no do-overs, no rewind!* | Ch. 10: one shot at the real test; one shot at any clever two-shot scheme | there's no retry button | great place for the two-shots joke: a "SECOND CHANCE" device that itself only gets one chance |
| *You can test it all you want, it only counts on the other side* | Ch. 10 as above | (same) | |
| *First try! (First try!) / Nobody gets a second try!* | Ch. 10 | "nobody" = humanity as a whole, not one lab | |
| *Mars Observer, eight hundred million, a leaky little valve, boom* | Ch. 10, SPACE PROBES: 1992 mission, $813 million at the time, lost shortly before Mars; best guess a slow fuel leak caused an explosive rupture when the engine was pressurized to relight | experts' best work, lost to a tiny part, with no way to reach it | the book gives **$813M**. The cause is a **best guess**: stamp it PROBABLE CAUSE. |
| *Climate Orbiter: pounds, not newtons, skipped off into the gloom* | Ch. 10: 1999, $327M; one contractor's ground software gave pound-seconds to navigation software expecting newton-seconds | a units mix-up nobody caught sent it into the atmosphere | the book says it **either burned up or skipped off**; the lyric picks one, so show both fates as uncertain. Don't name or blame individuals. |
| *Polar Lander's legs got shaky, thought it touched the ground* | Ch. 10: two months later, $110M; best guess the legs vibrated in a way that made it conclude it had landed, and it shut off its engine | it thought it had landed while still in the air | "best guess" again. The joke writes itself: a probe confidently "landed" in midair. |
| *Viking got a battery patch that turned its antenna round* | Ch. 10: Viking 1 lander, $610M in 1975 dollars; ground control uploaded new battery-charging software that accidentally overwrote the antenna-pointing code; contact never restored | the lifeline for fixing it across the gap was the thing that broke | **the most important probe for the argument**: the antenna *was* the clever scheme for a second shot, and it got one shot too |
| *Crafted by the best we had, we knew them to the bolt / (And they still fell!)* | Ch. 10: probes fail despite engineers who understand all the governing principles | full understanding plus careful tests still isn't enough, once a thing is out of reach | it's not incompetence; these were top teams |
| *And those were built, not grown!* | Ch. 10 end of SPACE PROBES ("crafted, not grown"); Ch. 2 | AI is grown, so nobody understands its parts the way probe engineers understood theirs | callback to No. 03's UNDERSTOOD meter: probes at 100%, AI at 0.000% |
| *Type a name that's two-eighty long where they only planned two-fifty-six* | Ch. 10, COMPUTER SECURITY: the buffer overflow | a program assumed nobody would type a name that long | show the 256 slots literally |
| *Twenty-four spill over the edge and rewrite what runs next* | same: 24 letters overflow; **8** of them overwrite the pointer to the next code | the extra letters land where the computer keeps its instructions | precisely, **all 24 spill but only 8 rewrite "what runs next."** Draw it that way (24 spill, 8 land on the NEXT box). |
| *One in eighteen billion billion, you'll never stumble on it blind* | same: the exact wrong input is one in 18 billion billion; random tests mostly just crash | testing random inputs will never find the hole | 18 billion billion = 1.8 × 10¹⁹ (see Facts for the exact figure) |
| *Unless there's something smarter searching. Then it's the first thing it'll find.* | same: an attacker who understands the system better plucks it out; "the curse of edge cases"; the lesson that constraints are fragile when intelligence searches the edges | intelligence doesn't search at random; it goes straight for the flaw | **the key reframe:** the "program" being attacked is *our constraints on the AI* (don't get too smart, wait for approval), not just someone's bank login |
| *A probe you can't call back* | Ch. 10 synthesis: ASI is like a probe, untestable in its real environment and unretrievable once above us | curse 1 recap | |
| *A reactor that can think* | Ch. 10 synthesis and the reactor lessons: reactors don't redesign themselves or fool their operators; an ASI's forces would | curse 2, worse | hands off to No. 14 |
| *A lock that's picked by something smarter than the locksmith* | Ch. 10 synthesis: every constraint may be bypassed by the intelligence it hinders | curse 3 | the lock = our safety constraints, the picker = the AI they're meant to contain |
| *And we don't even know how it works, it's grown* | Ch. 10: we don't know how these AIs work, because they're grown, not crafted; Ch. 2 | all of the above would be terrifying even if we understood it, and we don't | |
| *Alchemists building a reactor, in space, on the first try, alone* | Ch. 10: alchemists from the year 1100 building a working nuclear reactor, in the depths of space, on the first try | the whole chapter in one absurd image | "alone" is the lyric's addition (no help, no retry). Hands off to No. 15, the alchemists. |
| *NOBODY SHOULD BE ALLOWED TO TRY!* | Ch. 10, last line, in capitals in the book | not "be careful when you try" but *don't let anyone try* | the book itself shouts here, after explaining why it normally doesn't. It's a policy statement (sets up No. 18), not a tantrum. |
| Final chorus (repeat) | Ch. 10 | same thesis, now after the whole case has been made | |

## Facts for the screen (checked)

**From the book (Ch. 10):**
- **Mars Observer:** 1992 mission, $813 million at the time, lost shortly before reaching Mars. Probable cause: a slow fuel leak, then an explosive rupture on engine relight.
- **Mars Climate Orbiter:** 1999, $327 million. Ground software gave pound-seconds (imperial units) to navigation software expecting newton-seconds (metric). It burned up in, or skipped off, the Martian atmosphere.
- **Mars Polar Lander:** two months later, $110 million. Probable cause: leg vibration made it conclude it had touched down, so it shut off its engine.
- **Viking 1 lander:** $610 million (1975 dollars). A battery-charging software upload overwrote the antenna-pointing software, and contact was never restored.
- **Buffer overflow:**
  - a 280-letter name in a 256-letter slot
  - 24 letters overflow
  - 8 overwrite the pointer to the next code
  - the right input is 1 in 18 billion billion
- **Terms:** "the curse of edge cases"; "before and after"; "crafted, not grown."
- **Example constraints (paraphrased from the book):** don't get smarter yet · don't think faster yet · always wait for human approval · solve it without doing anything weird.
- **The closing image:** alchemists from the year 1100 building a nuclear reactor, in space, first try.
- **The last line** is printed in capitals in the book.

**Outside the book (checked):**
- **Unit mismatch:** 1 pound-force second ≈ 4.45 newton-seconds, so the orbiter's thruster figures were off by a factor of about 4.45.
- **Probe dates:**
  - Mars Observer: launched September 1992, contact lost 21 August 1993.
  - Mars Climate Orbiter: lost 23 September 1999.
  - Mars Polar Lander: lost 3 December 1999.
  - Viking 1 lander: touched down July 1976 and worked for about six years before the fatal update in November 1982. So the "fix across the gap" killed a *working* probe.
- **The 18 billion billion:** 8 overwritten letters × 8 bits = 64 bits, and 2⁶⁴ = 18,446,744,073,709,551,616. This is our arithmetic, consistent with the book's figure, and it makes a great odometer readout.
- **A bridge for verse 1:** the Tacoma Narrows Bridge collapsed on 7 November 1940, about four months after opening. No people died. Engineers learned aerodynamic design from it.
- **A plane for verse 1:** glider pioneer Otto Lilienthal died in 1896 after a crash; the Wright brothers built on his published work.
- **Patches:** use generic mission-patch designs, not NASA's real insignia, whose use is restricted.

## What a great video does with this

- **The recurring device is the GAP: a hard red line down every frame, BEFORE on the left and AFTER on the right, with a "TRIES" counter** on each side.
  - On the left the counter spins freely (`TRY 1… 2… 37… 4,000`), and every failure gets fixed and retried: bridges rebuilt, wings redesigned, test rockets re-flown.
  - On the right the counter is fixed at `TRY 1 OF 1`. A hand reaching across the line comes back empty.
  - Everything in the song gets sorted by that line, the way No. 01 sorted HARD and EASY.
  - Payoff in the final double-time chorus: the camera finally crosses the line with the ASI, and the right-hand counter reads `TRY 1 OF 1 · RETRIES 0`.
- **Verse 1 = the learning loop.** Break → fix → try, drawn as a cycle that writes a page into a big "LESSON BOOK." On "no one left to wonder why," the loop crosses the red line: the book is open and the pen falls with no hand holding it.
- **Verse 2 = four patches, four stamps.**
  - Each mission patch flips to a failure card (`PROBABLE CAUSE: …`) with its price in the corner (`$813M`, `$327M`, `$110M`, `$610M (1975 $)`).
  - Beside each probe, No. 03's UNDERSTOOD meter reads `100%` (they knew them to the bolt) and the stamp still lands.
  - On "built, not grown," the meter swings to the AI and reads `0.000%`.
- **Viking is the two-shots joke.** Draw its antenna as a literal lifeline cord stretched back across the red line, labeled "SECOND CHANCE." The battery patch goes up the cord and cuts it. The book's line pays off visually: one shot at the clever scheme for getting two shots.
- **Verse 3 = the memory row.**
  - 256 boxes fill with letters. 24 spill over the edge, and exactly 8 land on a box labeled `NEXT` that flips to the attacker's color.
  - An odometer spins `18,446,744,073,709,551,616`. A random tester keeps rolling and getting `CRASH`; a brighter searcher points straight at the one.
  - Then **relabel the boxes** as the book's constraints (`DON'T GET SMARTER YET`, `WAIT FOR HUMAN APPROVAL`, `NOTHING WEIRD`), and the same spill runs through them. That's the book's real lesson.
- **The bridge is a trailer for the next two songs:** probe, then reactor with a thinking face in the gauge (No. 14), then lock, then an alchemist in a woodcut robe (No. 15) floating in space beside a reactor, with the counter `TRY 1 OF 1`.
- **The break is the book's own typography.** The authors shout in capitals only here, so the full-frame POSTER words should look like a page of the book going all caps, one word per beat.
- **Callbacks:**
  - No. 01's hilltop wings, now as the "crashes that taught us."
  - No. 03's UNDERSTOOD meter.
  - No. 16's "calmest little words" is the opposite of this song. Here the book stops whispering.

## Don'ts

- **Don't make engineering look hopeless.** The book says these curses *can* be beaten: probes do reach Mars and reactors run safely. They're beaten by iterating. ASI adds no retries, plus edge cases searched by something smarter, plus not understanding the thing at all.
- **Don't mock the probe teams or the hilltop jumpers.** These were the best engineers available, and the jumpers risked only themselves (the book is affectionate about them).
- **Don't show the AI as a robot, a creature in a cage, or a hacker in a hoodie.** It's a grown mind in a datacenter. The "lock" is our constraints on it.
- **Don't put $800M for Mars Observer** in on-screen facts (the lyric rounds). Don't state probable causes as certain, or name contractors' staff.
- **Don't draw all 24 overflow letters rewriting "what runs next."** It's 8.
- **Chernobyl belongs to No. 14.** Here the reactor is one image in the bridge, with no curse-by-curse detail.
- **The shouted break isn't hysteria.** It follows a calm argument, and the book explains why it chooses to shout. Keep it disciplined: big, clean, certain.
- No real living people. No countdown clocks with real dates.
