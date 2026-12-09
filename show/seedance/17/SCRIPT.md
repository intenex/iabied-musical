# book-17 "The Race" in Seedance: script v2

The master script is `show/book/17-the-race.md` (voiced as the live radio play, 40.5 s). This is the version the Seedance shots in `shots.json` speak. As with the earlier scenes, `show/book/` stays as it is until the user agrees the new version.

The side question (`? side china`, "But what about China?", with the seventy thousand warheads) is its own film (`book-17~china`) and is not part of this scene.

## What changed from the master script, and why

The master's shape stays: Felix's race objection ("If we stop, they win."), "Win what?", "It has itself.", the shared line "So the race... has one winner.", the silver joke, and the handoff on "Every step up." into the song's "Picture every AI company on a ladder in the dark." Six changes, all so that a viewer who lands on this scene with no book and no technical background can follow every step:

1. **Felix says what he'd be saying no to: "Say I turn this job down. Say Galvanic stops building AI tomorrow."** The master's "Even if I say no. Even if Galvanic stops tomorrow." needs the Prologue: a newcomer knows neither that the letter on the table is a job offer nor that Galvanic is an AI company. He taps the letter on "this job", and "building AI" says what Galvanic does. "Another company" joins "Another country", because the book's race has both.
   - Book source: ch. 12. No single company can stop the field ("if they personally stopped, someone else would do the deed instead"), and no world leader wants their country to fall behind while foreign AI companies race ahead. Galvanic is the book's own invented company (ch. 4).
2. **"A superintelligence" becomes "An AI smarter than everyone on Earth."** No jargon. It is the same phrase song 18 opens with ("an AI smarter than every human being alive"), and June's answer follows it: "Nobody *has* an AI like that, Felix. It has itself."
   - Book source: the Introduction. The founders worried that the wrong people might "have" a superintelligence; in fact the superintelligence has itself, and "the only winner of an AI arms race would be the ASI itself".
3. **A new exchange gives the reason it "has itself":** FELIX: "Not if the good guys build it first." JUNE: "Good guys, bad guys. Nobody knows how to make a mind that smart do what they want." In the master the viewer had to supply the why on their own, from earlier scenes they may not have seen. Felix voices the obvious hope, and June's answer is the book's.
   - Book source: ch. 13, "It is not a matter of one company or one country being the most virtuous one... A machine superintelligence will not just do whatever its makers wanted it to do." Ch. 14 says the same thing: it doesn't matter whether benevolent or selfish companies build it, East or West, because nobody has the knowledge or skill to make one that does their bidding.
4. **The punchline names the winner: "...has one winner. And it's not a country. It's the AI."** "It isn't a country" left the viewer to work out who wins. The book's answer is the Introduction's line above.
5. **"Silver?" becomes "Who gets silver?", said with a small tired smile, not a laugh.** A full question is easier for the model to say and for the viewer to hear, and laughs came out unnatural in earlier takes (the user's review, 2026-12-09). June's "Everybody ties for last." is unchanged.
6. **"And every year it pays more." becomes "And every smarter one pays more."** He says it looking at the letter, so the pay is his own. "Every smarter one" ties the money to smarter AI. That's the first thing the song says ("Every rung up, a smarter AI. Every rung, more money."), so June's "Every step up." hands straight into its ladder. The ladder itself, and nobody knowing which rung is the last, stay with the song (ch. 12).

**Length:** about 110 words plus the beats, about 55-60 s (the master voiced at 40.5 s), in 8 windows.

## Script v2

```
(5:51 a.m. Just before sunrise: the window has gone from black to grey. Both seated at the table, as all night:
 JUNE screen left, FELIX screen right. On the table: the offer letter by his hand, two mugs of tea (book-16),
 his tall glass with only water left in it (the Prologue's ice cube melted in book-13), her box with the vest on top.)
w01  FELIX: [exhausted, rubbing his eyes] Say I turn this job down. [taps the letter] Say Galvanic stops building AI tomorrow.
w02  FELIX: [frustrated] Somebody else won't. Another company. Another country. [grim] If we stop, they win.
     JUNE:  [quiet, simple] Win what?
w03  FELIX: [tired, like it's obvious] An AI smarter than everyone on Earth. On our side.
     JUNE:  [gently, firm] Nobody *has* an AI like that, Felix. [quiet] It has itself.
w04  FELIX: [stubborn] Not if the good guys build it first.
     JUNE:  [tired, steady] Good guys, bad guys. Nobody knows how to make a mind that smart do what they want.
w05  JUNE:  [steady] Whoever builds it first doesn't own it. [dry] They just went first.
w06  FELIX: [slowly, realizing] So the race...
     JUNE:  [quiet] ...has one winner. [hushed] And it's not a country. It's the AI.
w07  FELIX: [a small tired smile, a weak joke] Who gets silver?
     JUNE:  [deadpan, sad] Everybody ties for last.
   ? side china "But what about China?"   (the side film, unchanged; it opens here, as in the master)
(FELIX's smile fades. He picks up the letter and turns it over in his hands.)
w08  FELIX: [quiet, rueful] And every smarter one pays more.
     JUNE:  [softly] Every step up.
-> No. 17 Ladder in the Dark: "Picture every AI company on a ladder in the dark."
```

If the user agrees, `show/book/17-the-race.md` gets the six changes and is re-voiced and re-timed (phase 1 of `docs/progress/seedance.md`).
