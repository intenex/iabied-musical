# book-18 "The Plan" in Seedance: script v2

The master script is `show/book/18-the-plan.md` (voiced as the live radio play, 59.3 s). This is the version the Seedance shots in `shots.json` speak. As with the earlier scenes, `show/book/` stays as it is until the user agrees the new version.

The side question (`? side enforce`, "And if somebody builds one anyway?", with the very serious letter from several nuclear powers) is its own film (`book-18~enforce`) and is not part of this scene.

## What changed from the master script, and why

The master's spine stays: Felix's "You can't stop technology", June's "Every country", the treaties that worked ("Not perfect. Good enough."), the hidden lab against the stadium-sized building, counting the chips ("Everybody watches everybody's."), the cheaper recipes, June admitting it's heavy-handed, and the handoff on "So is everybody in a stadium." into the song's "The race to build an AI smarter than every human being alive? Shut it down!" Six changes, all for a viewer who lands on this scene with no book and no technical background:

1. **"Then what?" becomes "So what's the plan?"** The master opens mid-argument, answering song 17. A newcomer needs a question that stands on its own, and the scene is called "The Plan".
2. **"Stop the climb." becomes "Just the race to build smarter and smarter AI."** "The climb" is song 17's ladder, which a newcomer hasn't seen. The new line also says outright that she isn't against technology. It uses song 18's own first words ("The race to build an AI smarter than every human being alive?").
   - Book source: ch. 13, footnote vi: "We ask for nothing except that AI capabilities not be escalated further." Ch. 14: "We don't ask you to forgo using all AI tools."
3. **The precedents answer "every country" directly.** The master's "We've done it before. The treaty that stopped nuclear weapons spreading. The one that fixed the ozone layer." becomes:
   - "We've done it before. Every country on Earth signed the treaty that fixed the ozone hole."
   - "And almost every country signed the one that stopped nuclear weapons spreading. Not perfect. Good enough."
   - Felix said you'd need every country; the ozone treaty is the case where every country did sign.
   - Book source: ch. 12 tells the Freon story, which put a hole in the ozone layer and needed "an international ban—which worked". Ch. 13 points to nuclear non-proliferation: "Existing policy on nuclear weapon proliferation showed what can be done" (its endnote cites the NPT).
   - Outside the book: the ozone treaty (the Montreal Protocol) was the first treaty ratified by every UN member state, in 2009. The NPT has about 191 parties, but a few nuclear states stayed out or left; hence June's "Not perfect."
4. **"A data center the size of a stadium" becomes "a stadium full of computer chips".** "Data center" is jargon; "a stadium full of computer chips" is a picture, and it makes the next line ("So you count the chips.") obvious. The chips line keeps its facts: "It takes hundreds of thousands of them, from a handful of factories."
   - Book source: ch. 13's example is a hidden datacenter of 100,000 GPUs, found by its unexplained power draw. The first step is to gather all the computing power that could train more powerful AIs where observers from several treaty powers can watch it. Ch. 14 asks even unpersuaded politicians to concentrate GPU clusters so they could be monitored later.
   - That only a handful of factories make the most advanced chips is a fact outside the book, kept from the master.
5. **"The recipes get cheaper every year" becomes "Every year there's a cheaper recipe for it."** "It" is building the AI they've just been talking about, so the word "recipe" explains itself, and June's "So you stop publishing new recipes" follows from it.
   - Book source: ch. 13. Most years a cleverer set of algorithms trains a model as strong as last year's best with 10 percent or even 1 percent of the computing power. So publishing research into more efficient and powerful AI techniques has to become illegal.
6. **"It's the most heavy-handed part of the book. I like it better than the alternative." becomes "It's heavy-handed. I know. I like it better than extinction."** A newcomer doesn't know which book, and doesn't know what "the alternative" is. The scene never says what happens if nobody stops; "extinction" says it in one word, and the joke stays dry.
   - Book source: ch. 13, "We know that what we are describing is not easy... But we don't know how else humanity could survive."

Unchanged on purpose: "You can hide a lab." and "Everybody watches everybody's." (observers from several treaty powers, ch. 13). Also "I'm one guy with a fleece vest." The vest is on June's box on the table in every shot, and the joke (one ordinary tech worker) reads without the Prologue. June's "So is everybody in a stadium." is ch. 14's citizens: if everyone believed a quarter of it and knew the others did too, they'd walk out into the street together.

**Length:** about 150 words plus the beats, about 70-75 s (the master voiced at 59.3 s), in 9 windows.

## Script v2

```
(6:09 a.m. Still grey before sunrise; the first birds outside. FELIX stands at the big window, his back half to the room,
 looking out. JUNE sits at the table. On the table: the offer letter, two mugs of tea, his glass with only water left in it,
 her box with the vest on top.)
w01  FELIX: [at the window, tired] So what's the plan? You can't stop technology. [exasperated] You'd need every country on Earth to agree.
w02  JUNE:  [calm, clear] Not technology. Just the race to build smarter and smarter AI. [tired, steady] And yes. Every country.
w03  FELIX: [over his shoulder, flat] That's impossible.
     JUNE:  [steady, a little hope] We've done it before. Every country on Earth signed the treaty that fixed the ozone hole.
w04  JUNE:  [honest] And almost every country signed the one that stopped nuclear weapons spreading. Not perfect. Good enough.
     FELIX: [quick, skeptical] You can hide a lab.
w05  JUNE:  [dry] You can't hide a stadium full of computer chips. [explaining] It takes hundreds of thousands of them, from a handful of factories.
w06  JUNE:  [simply] So you count the chips. Everybody watches everybody's.
     FELIX: [turning halfway from the window, worried] Every year there's a cheaper recipe for it. Soon it fits in a basement.
w07  JUNE:  [steady] So you stop publishing new recipes. And you count the chips while it's still a stadium.
w08  JUNE:  [honest, uneasy] It's heavy-handed. I know. [dry] I like it better than extinction.
   ? side enforce "And if somebody builds one anyway?"   (the side film, unchanged; it opens here, as in the master)
     FELIX: [turns from the window to her, lost] And what am I supposed to do?
w09  FELIX: [a tired, rueful joke] I'm one guy with a fleece vest.
     JUNE:  [warm, a small smile] So is everybody in a stadium.
-> No. 18 Shut It Down: "The race to build an AI smarter than every human being alive? Shut it down!"
```

If the user agrees, `show/book/18-the-plan.md` gets the six changes and is re-voiced and re-timed (phase 1 of `docs/progress/seedance.md`).
