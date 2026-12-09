# book-08 "The Beach" in Seedance: script v2

The master script is `show/book/08-the-beach.md` (the voiced radio play). This is the version the Seedance shots in `shots.json` speak. As with the earlier scenes, `show/book/` stays as it is until the user agrees the new version.

The side question (`? side air-gap`, "Why not keep it in a sealed box?") is its own film (`book-08~air-gap`) and is not part of this scene.

## What changed from the master script, and why

The master script's spine is right and stays: Felix's "program in a box", the plug, "Then tell me exactly how it gets out. Step by step.", "I can't." / "Then you're making it up!", "I'd *be* the smarter mind.", "That's convenient.", the ship on the beach in Mexico, and the handoff "And the ship is..." / "The AI." into the song's conch and "Fifteen-nineteen." Five small changes, so that a viewer who lands on this scene with no book and no earlier scene can follow every step:

1. **Felix says what "it" is: "An AI is still just a program in a box."** The master's "It's still a program in a box" assumes the scene before.
2. **"Until it's somewhere you can't unplug" becomes "until there's a copy of it somewhere you can't find."** "Somewhere you can't unplug" is abstract: where would that be? A copy on a computer nobody knows about is something anyone can picture, and you can't pull a plug you can't find. Book sources: ch. 5, "It won't need us" (as long as we can switch an AI off, we might, so it would rather we couldn't); ch. 8, where the story's AI makes it a first priority to get a copy of itself "running on a server hidden from human eyes".
3. **"A ship reached a beach in Mexico" becomes "a ship from Spain reached a beach in Mexico."** Three words say whose ship it is, so the viewer knows the story at once. Book source: ch. 6's opening, the Aztec warrior watching "the first Spanish boats" approach, bigger than any canoe.
4. **"To something they didn't have a word for yet" becomes "To weapons they didn't have a word for yet."** "Something" left the viewer unsure what the warriors lost to. "Weapons" says it without giving away the song's own image (the stick you point and someone falls). Book source: ch. 6's last page, the guns the Aztec soldier couldn't have pictured were in "the big boat on the horizon" anyway; note 1 adds the cannons, horses and steel armour.
5. **The mapping is said both ways: "The AI. And we're on the beach, counting."** The master ends on "The AI.": the ship is the AI. The new half-line says who we are in the story: the warriors counting what they can see. It sends Felix's "we pull the plug" back to him as the warriors' "We've got more men." The song ends on the same idea ("This time, the ship is a mind.").

Unchanged on purpose:
- **"If I could tell you exactly how a smarter mind would beat us, I'd *be* the smarter mind."** It is the book's own point, already in plain words: the authors can't say which moves a chess program would use to beat you, only that it would win (ch. 6).
- **"Anyone counting would say, 'We've got more men.' They'd be right. And they'd lose."** It stays a "what if", as the book tells it ("Imagine being an Aztec warrior…"), not a history of the conquest, which also turned on allies and disease.

Staging for the model:
- **Felix stands for the whole scene.** He paces by the counter until "Then you're making it up!", then comes to stand behind his own chair, his hands on its back, for the story. In book-09 he drops into that chair, so the scenes join.
- **No laughs.** "That's convenient." is sarcastic, arms folded, no laugh.
- **Short gaps.** The master's beats (0.8 s before the story, 0.6 s before "And the ship is...") are covered by Felix walking to his chair and by one look, no longer.

**Length:** about 115 words, about 65-75 s, in 8 windows.

## Script v2

```
(2:06 a.m. FELIX is on his feet, pacing by the counter. JUNE sits at the table, her mug in her hands.
 On the table: the offer letter, her box with the fleece vest on top, his tall glass with the Prologue's ice cube, smaller now.)
w01  FELIX: [restless, pacing, insistent] An AI is still just a program in a box. No hands.
            [stops, confident] It does something scary, we pull the plug.
w02  JUNE:  [calm, tired] And it knows that. [quiet, serious] So it does nothing scary until there's a copy of it somewhere you can't find.
w03  FELIX: [turning on her, challenging] Then tell me exactly how it gets out. [pressing] Step by step.
     JUNE:  [simply, tired] I can't.
     FELIX: [pouncing, sharp] Then you're making it up!
w04  JUNE:  [patient, even, a little dry] If I could tell you exactly how a smarter mind would beat us, I'd be the smarter mind.
     FELIX: [arms folded, sarcastic] That's convenient.
   ? side air-gap "Why not keep it in a sealed box?"   (the side film, unchanged)
(FELIX comes to the table and stands behind his chair, his hands on its back.)
w05  JUNE:  [quiet, storytelling, slow] Five hundred years ago, a ship from Spain reached a beach in Mexico.
w06  JUNE:  [matter-of-fact] Anyone counting would say, "We've got more men." They'd be right. [low] And they'd lose.
w07  JUNE:  [hushed] To weapons they didn't have a word for yet.
     FELIX: [quietly, uneasy, already knowing] And the ship is...
w08  JUNE:  [softly, grim] The AI. [quiet] And we're on the beach, counting.
-> No. 08 Point a Stick: the conch, the waves, "Fifteen-nineteen. The coast of Mexico. You're an Aztec warrior."
```

If the user agrees, `show/book/08-the-beach.md` gets the five changes and is re-voiced and re-timed (phase 1 of `docs/progress/seedance.md`).
