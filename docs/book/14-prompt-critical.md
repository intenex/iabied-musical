# Book brief · No. 14 "Prompt Critical"

> **Lyrics rewritten 2026-10-01 (layperson pass 2).** The rap is gone: the engineer sings slowly and speaks the definitions. Neutrons are "sparks", 0.65% is "one in a hundred and fifty", prompt critical is defined ("Prompt, as in right now. Critical, as in it won't stop."), the hook adds "Less than one percent between them", and verse 3's margin line tells the book's ape-to-spacecraft analogy. This line table maps the older lyric; the take will sing `songs/14-prompt-critical/lyrics.md` (see its revision notes).
>
> **Clarity pass 2026-10-03.** The numbers are whole sparks now: "Out of every ten thousand sparks, sixty-five are slow", and the hook sings "Ten thousand sparks make ten thousand and six. Safe. / Ten thousand sparks make ten thousand sixty-five. Gone." (the same 100.06% and 100.65%). The brake rods are introduced before their speed-up tips, and the build ends "A brake that hits the gas." Storyboard from the lyrics file, not this table.

**Read in full before storyboarding:** `ref/book/chapters/10-a-cursed-problem.md`, the whole **NUCLEAR REACTORS** section and its footnotes i–v. The passages that matter most:
- the four curses (speed, narrow margins, self-amplification, complications)
- the neutron multiplication factor explained with 50%, 100% and 200%
- Fermi's Chicago Pile-1 at 100.06% versus prompt critical at 100.65%
- the minute-by-minute account of the night (safety test, xenon, eight rods, SCRAM, eighteen seconds, graphite)
- the four bulleted lessons, especially "reactors don't redesign themselves or fool their operators"
- the extra lesson: shut it down the moment it acts strange
- the operators knew the theory but didn't treat the reactor with respect
- footnote ii (SL-1) and footnote iii (Fermi knew the threshold in advance: "a Chicago exclusion zone")

Also read:
- The synthesis at the end of Ch. 10 (ASI "is like a nuclear reactor").
- **The outro line comes from Ch. 12**, `12-i-dont-want-to-be-alarmist.md`: the Chernobyl-denial paragraph (the teakettle boast, "highly emotional," Pripyat).
- Endnotes: `99-notes.md`, Chapter 10, notes 4, 6 (why the book uses percentages), 7–10 (Fermi, SL-1, the rods, the "fifteen rods" nuance) and 12 (xenon at the top of the core).

## The argument in plain words

1. **Everyone wanted Chernobyl not to explode, and it exploded anyway.**
   - Political leaders ordered that reactors not explode.
   - Engineers feared for their careers.
   - The operating crew's own lives were on the line.
   - Unit 4 exploded on 26 April 1986: 31 dead and 237 hospitalized in the immediate aftermath, mostly unwarned firefighters and crew.
   - Good intentions and orders don't make a dangerous device safe. The book singles out four "curses" that compounded.
2. **Curse 1, speed.**
   - Fission chain reactions happen in microseconds. If one gets even slightly out of control, output can double in *milliseconds*.
   - Reactors are steerable only because a tiny fraction of neutrons arrive late ("delayed neutrons"). If the reaction needs those to keep going, output doubles over *minutes*, slow enough for humans.
   - The human timescale is a veneer over much faster physics.
3. **Curse 2, narrow margins.**
   - The key number is the neutron multiplication factor: new neutrons made per neutron. Below 100% the reaction dies out; above it, it cascades.
   - Delayed neutrons are 0.65% of the total.
   - Fermi's first reactor ran at 100.06%, which still needed the delayed neutrons (99.41% without them), so power crept up slowly.
   - At 100.65% the reaction no longer needs the slow ones. That's "prompt critical": it doesn't melt down, it detonates.
   - A fraction of a percent separates "unimpressive" from "explosive."
   - Fermi calculated exactly where that line was *in advance*. The book notes that anyone stacking uranium bricks without understanding could have made a Chicago exclusion zone.
4. **Curse 3, self-amplification.** The RBMK used cheap fuel, so it needed graphite as a moderator. With graphite present, water *inhibits* the reaction. So when the reactor overheats and water boils off, the reaction speeds up, which boils more water.
5. **Curse 4, complications.**
   - The control rods were tipped with reaction-boosting graphite, clever on paper.
   - After design modifications, the graphite sections were a little shorter than the fuel. Nobody realized this mattered.
6. **The night.**
   - A safety test left less cooling water than usual.
   - A delay kept the reactor at low power, so xenon-135 (a strong neutron absorber) built up, concentrated at the **top** of the core. The reaction ran hotter at the **bottom**.
   - The test had already been aborted three times, and a fourth failure would be embarrassing. So operators raised all but **eight** control rods, where guidelines said at least **fifteen**.
   - The xenon burned off and reactivity rose alarmingly fast.
   - They pressed SCRAM. The rods take about **eighteen seconds** to lower, a last line of defense designed on the assumption that emergencies unfold slowly.
   - Lowering the rods first drove graphite into the bottom of the core, where it was already hottest. The water boiled, the reaction grew, more water boiled, and the reactor left its margin and exploded.
7. **AI has all four curses, worse.**
   - Transistors switch even faster than neutrons multiply.
   - The margin between an AI smart enough to be a profitable office worker and one smart enough for explosive progress is narrow. It's like hominids, who wandered for millions of years and then went agriculture → writing → science → spacecraft.
   - Reactors don't intelligently redesign themselves or fool their operators into complacency; an AI could.
   - A reactor's complications are nothing next to the hundreds of billions of weights in a modern LLM.
8. **The engineer's rule:**
   - If you don't know exactly what's happening inside a device with these curses, stop.
   - Shut it down the moment its behavior looks strange; don't wait for it to look alarming.
   - Once it's behaving oddly, nobody knows what's going on inside anymore.
   - Chernobyl's operators knew all the theory. What they lacked was respect for the device, and a safety culture: in the Soviet system, skipping a scheduled safety test got you fired.
   - The book adds that AI's safety culture is much worse (later chapters).
9. **And nobody knows the number for a mind.** The chapter says this would be terrifying even if we knew exactly how much margin we had. For reactors, physics tells you exactly where the red line is. For AI, nobody does.
10. **The denial, from Ch. 12.** The Soviet party line was that such reactors couldn't explode. The design's lead scientific consultant boasted it was "as safe as a teakettle." After it exploded, senior staff refused to believe it.

## Line by line

| lyric | book source | the viewer must understand | pitfalls |
|---|---|---|---|
| *April twenty-sixth, nineteen eighty-six. Reactor four. A safety test.* | Ch. 10: 26 April 1986, Unit 4; the operators were running a safety test | a real engineering disaster, told as an engineering lesson | sober, not spooky; the book studies it "purely as an instructive case" |
| *Curse one: speed. Atoms split in microseconds* | Ch. 10, the curse of speed | fission runs far faster than any human can react | "atoms split" = uranium fission releasing neutrons that split more atoms |
| *Doubling in milliseconds once the margin's reckless* | same: slightly out of control means doubling in milliseconds | once past the margin, it runs away faster than a blink | |
| *Only reason we can steer it: zero point six five percent / Delayed neutrons, the slow ones, that's the only time we're lent* | Ch. 10: delayed neutrons (0.65%) stretch doubling to minutes | humans can only steer because a sliver of neutrons dawdle | **the key number:** the same 0.65 is the width of the safe band in the hook. Make that connection visible. |
| *One hundred point oh six (safe)* | Ch. 10: Fermi's Chicago Pile-1 at 100.06% | a reaction that grows slowly because it depends on the late neutrons | it's the **multiplication factor** (new neutrons per neutron), not "power at 100%" or "percent full." 100.06 is Fermi's pile, not Chernobyl's setting. |
| *One hundred point six five (gone)* | Ch. 10: at 100.65% the cascade stops depending on delayed neutrons: "prompt critical" | cross this line and it's no longer a reactor, it's a detonation | the book's example of "a hair further" is 100.9%; SL-1 hit 102.4% (footnote ii) |
| *Prompt critical, prompt critical* | Ch. 10: the term | the name of the line where it goes out of control | "prompt" = the neutrons released instantly, as opposed to delayed |
| *The margin's thinner than you want* | Ch. 10: the curse of narrow margins, a fraction of a percent between "unimpressive" and "explosive" | 100.00 to 100.65 is the whole usable band | |
| *And nobody knows the number for a mind* | Ch. 10 synthesis (terrifying even if we knew how much margin we had; we don't); footnote iii (Fermi calculated his line in advance); Ch. 12's ladder (nobody can calculate "the deadly rung") | reactors have a red line printed by physics; AI has no known red line | the whole song turns on this line. Don't invent an AI threshold number. |
| *Curse two: narrow margins, dull to detonation in a hair* | Ch. 10, curse 2 | "dull" = unimpressive (the cold-metal example), "detonation" = explosive | |
| *Curse three: it feeds itself, the water boils and there's more fire there* | Ch. 10, curse 3: in the RBMK, water boiling off *raised* the multiplication factor | the hotter it got, the faster it got hotter | "fire" = more reaction, not flames. In the book's "better-designed reactors" it's the opposite (water boils off, reaction slows), so show the RBMK's reversal clearly. |
| *Curse four: complications, graphite tipped the rods, you see / Push them in to stop it, and the first thing in brings more heat* | Ch. 10, curse 4: graphite-tipped control rods; lowering them first pushed graphite into the bottom of the core | the brake pedal's first effect was to press the accelerator | the book is generous here: clever on paper, and a design modification made the graphite too short. Joke at *complexity*, not at the engineers. |
| *Xenon in the core. Power's dying. Test's been aborted three times.* | Ch. 10: a delay kept the reactor at low power; xenon-135 built up and threatened to stall it; the test had been aborted three times | the reactor was stalling, and people were under pressure not to fail a fourth time | the xenon piled up at the **top** of the core (endnote 12), so the reaction ran hotter at the **bottom**. Fix any xenon map that puts xenon at the bottom. |
| *Pull the rods. Pull them all. Leave eight. The rules said fifteen. Pull them.* | Ch. 10: raised all but eight, against guidelines requiring at least fifteen; the embarrassment of a fourth failure | they overrode their own safety rules to rescue a test | endnote 10: the rule was really a reactivity margin *measured in* rod-equivalents; the reactor was at 8 against a minimum of 15. Counting 8 rods on screen is fine; don't invent an exact total rod count. |
| *Xenon's burning off. Power's rising. Rising. Rising.* | Ch. 10: as the xenon burned off, reactivity rose at alarming speed | the brake they'd been fighting disappeared | |
| *Press SCRAM! (Press SCRAM!)* | Ch. 10: the emergency button to lower all rods at once | the emergency stop | |
| *Eighteen seconds for the rods to fall.* | Ch. 10: rods designed to lower over about eighteen seconds, assuming slow events | the last line of defense ran on human time while the physics ran on millisecond time | **speed curse, visualized:** 18 seconds against millisecond doubling |
| *The graphite enters first.* | Ch. 10: lowering the rods pushed the graphite through the bottom of the core, where it was already hottest | pressing STOP made it go faster | the book's phrase is "pushed the graphite rods out, through the bottom." It's the same event: the graphite tips move down into the hot lower core first. |
| (Drop: the explosion) | Ch. 10: the water boiled, the reaction grew, the cycle continued until the reactor left its margin | self-amplifying runaway | **no mushroom cloud.** A reactor explosion is not a nuclear bomb; footnote ii says runaway reactors tear themselves apart first. Show the core, the lid, the loop. |
| *A reactor never redesigned itself to burn / Never fooled its operators, waiting for its turn* | Ch. 10, lesson 3: overheating reactors don't intelligently redesign themselves or lull their operators until ready to explode | a reactor is dumb. An AI wouldn't be, which makes all four curses worse. | the claim is that the curse gets worse when the device is intelligent. Don't illustrate it with a present-day chatbot scheming; that's not what this line says. |
| *Now take a mind that's faster than a neutron, thinner margin, feeds itself, and it's grown* | Ch. 10 lessons: transistors switch faster than neutrons multiply; the hominid margin; self-amplification; complications in hundreds of billions of weights; grown, not crafted | the same four curses, one by one, applied to AI | this line **is** the four-curse checklist. "Faster than a neutron" = the book's transistors vs. neutrons. The book says the margin is *narrow and unknown*, not measured as "thinner." |
| *If it starts to act strange, don't pull the rods. Shut it down.* | Ch. 10, the extra lesson: shut it down the moment behavior looks strange; don't withdraw all but eight rods and expect it to play nice | the operators' mistake was pushing on when things got weird. With AI, weird means stop. | "shut it down" here is the engineering rule. It deliberately echoes No. 18 and Ch. 13 (the policy): make the callback, don't blur the two. |
| Final hook (repeat) | as above | now the viewer knows what 100.06, 100.65 and "the number for a mind" mean | |
| *The chief designer said it was as safe as a teakettle.* | **Ch. 12**: the RBMK design's lead scientific consultant boasted it was "as safe as a teakettle" | the confidence before the disaster | the book says **lead scientific consultant**, not "chief designer." The sung line stays; any extra caption should use the book's role. Don't name the person. |

## Facts for the screen (checked)

**From the book (Ch. 10 unless noted):**
- **Date and toll:** 26 April 1986, Chernobyl Unit 4. 31 died and 237 were hospitalized in the immediate aftermath. The authors would believe about 10,000 excess cancer deaths worldwide, but say estimates are controversial and claim no expertise; keep that figure off screen or caveated.
- **Delayed neutrons:** 0.65% of fission neutrons; the rest are "prompt."
- **Multiplication factors:**
  - 50%: a barely warm brick
  - 100%: the critical threshold
  - 200%: a nuclear weapon
  - 100.06%: Fermi's Chicago Pile-1 (99.41% without delayed neutrons)
  - 100.65%: prompt critical
  - 100.9%: "a hair further" (100.25% from prompt neutrons alone)
  - Fat Man: somewhere between 150% and 300% (footnote ii)
- **The book's own apology:** physicists write these as 1.0006 and 1.0065. The book uses percentages to make the difference visible and "apologizes to the physicists" (endnote 6). That's a lovely on-screen footnote.
- **SL-1 (footnote ii):**
  - a U.S. military experimental reactor, early 1960s
  - a rod meant to come out 4 inches came out 20
  - 102.4%, doubling every 2.5 ms
  - over ten trillion times in a tenth of a second, to 20 gigawatts
  - exploded like about 30 kg of TNT and killed all three operators
- **RBMK** = *Reaktor Bolshoy Moshchnosti Kanalny*, "high-power channel reactor."
- **The night:**
  - the test had been aborted 3 times
  - all but 8 rods were raised; guidelines said 15 minimum (endnote: a margin *measured in* rods)
  - the rods take about 18 seconds to lower
  - xenon-135 had built up at the top of the core
- **The lessons:** transistors switch faster than neutrons multiply; hundreds of billions of weights in a modern LLM.
- **Ch. 12:** "as safe as a teakettle" (the RBMK's lead scientific consultant).

**Outside the book (checked):**
- The explosion came at about 01:23 local time. The SCRAM button on the RBMK panel was labeled **AZ-5**.
- The safety test checked whether the spinning-down turbine could power the cooling pumps during a blackout until the backup diesels started.
- Chicago Pile-1 first went critical on 2 December 1942, under the stands of a University of Chicago athletic field (Stagg Field).
- SL-1's accident was on 3 January 1961, in Idaho.
- **Our arithmetic, matching the book:** per 10,000 neutrons, 100.06% means 10,006 next time. 65 of those are the slow ones, so without them it's 9,941 (99.41%). At 100.65% it's 10,065, and minus the 65 slow ones exactly 10,000 remain: self-sustaining on prompt neutrons alone. That's the line.
- The upper plate ("Elena") that the explosion flipped is described with **different weights in different sources** (roughly 1,000 to 2,000 t). Don't print a tonnage unless someone verifies it.

## What a great video does with this

- **The recurring device is the multiplication gauge with its red line painted at 100.65.**
  - Every hook, the needle creeps `100.00 → 100.06 (SAFE)`, and on "(gone)" it slams to `100.65`: whiteout.
  - The red line is printed on the dial by physics, calculated in advance, the way Fermi did.
  - **Payoff on "nobody knows the number for a mind"** in the last hook: the camera pulls back to a second gauge labeled `MIND`. Same needle, same creep, but **no red line anywhere on the dial**, just a paint can and a shrug, or red smeared around the whole rim.
  - That one image is the song's argument.
- **Count the neutrons, don't just say the numbers.** Show 10,000 white sparks and 65 lazy blue ones (the delayed neutrons from verse 1). Then do the book's arithmetic on screen: take away the 65 blue and the reaction dies at 100.06 but survives at 100.65. Viewers will *get* prompt critical, and it's the book's own math.
- **Four curse lamps.** A Bakelite panel with four lamps (SPEED · MARGIN · FEEDS ITSELF · COMPLICATIONS) lights one per curse in verses 1–2.
  - In the build all four burn at once (the book: they compounded).
  - In verse 3 an identical panel labeled `MIND` lights the same four lamps on "faster… thinner… feeds itself… grown," each with a `WORSE` tag.
  - Add a fifth tag on the mind panel: `CAN REDESIGN ITSELF · CAN FOOL OPERATORS`.
- **The build as a procedure list being violated.**
  - A clipboard checklist: `MIN RODS: 15`. Rods lift one at a time on the mimic board until `8` remain, and the clipboard's `15` gets scribbled over.
  - A `TEST ATTEMPT 4` stamp pressures from above (the book: a fourth failure would be embarrassing, and skipping tests got you fired).
  - Xenon drawn as a grey blanket at the **top**, the fission glow pooled at the **bottom**.
- **Speed made visible.** On "eighteen seconds," a split timer: a big friendly rod clock ticking `18 s`, and beside it a millisecond counter spinning so fast it's a blur. The graphite tips (in red) enter first and brighten the bottom.
- **Shut it down.** On the verse-3 last line, the operator's hand goes past the rod levers to a single switch labeled `OFF`. This visually seeds No. 18.
- **Outro:** the teakettle on a stove, whistling in time with the geiger clicks, rendered in the same engraved line as No. 16's newsreel. The teakettle is the hinge: No. 16's Pripyat verse picks up the denial that follows.
- **Callbacks:**
  - No. 13's bridge ("a reactor that can think") becomes the MIND gauge.
  - No. 03's UNDERSTOOD meter can sit on the MIND panel at `0.000%`.
  - The ladder in No. 17 is the same "no known red line" problem.

## Don'ts

- **Don't make it anti-nuclear-power.** The book explicitly supports nuclear power (clean; small risk in modern designs; coal has killed far more). Chernobyl is studied only as an engineering failure.
- **No mushroom clouds, no bomb imagery** for the reactor. It was a runaway reactor explosion, not a nuclear weapon. No gore or radiation-sickness imagery.
- **Don't mock the operators or the firefighters.** The book says the operators knew the theory and that everyone had every incentive to avoid disaster. Aim the wit at the design's cleverness, the "rules said fifteen," and the teakettle confidence. No Soviet caricatures (accents, vodka gags).
- **Don't put xenon at the bottom.** Xenon was concentrated at the top; the hot spot was the bottom.
- **Don't imply Fermi was reckless.** The book praises him for knowing exactly where the line was. That's the contrast with AI.
- **Don't invent a threshold for AI.** The whole point is that nobody knows the number.
- **Don't caption the teakettle as the "chief designer"** in any on-screen fact (the sung word is fine), and don't name him.
- **Left out on purpose:** the contested long-term death toll, the book's nuclear-power footnote (honor it, don't depict it), and SL-1's victims. SL-1 can appear as a number (102.4%, 2.5 ms), never as bodies.
- Don't reproduce shots or styling from TV or film dramatizations of Chernobyl. Build from the engineering.
