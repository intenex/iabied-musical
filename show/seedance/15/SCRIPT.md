# book-15 "The Alchemist" in Seedance: script v2

The master script is `show/book/15-the-alchemist.md` (the voiced radio play). This is the version the Seedance shots in `shots.json` speak. As with the earlier scenes, `show/book/` stays as it is until the user agrees the new version.

The side question (`? side the-cures`, "But what about the cures?") is its own film (`book-15~the-cures`) and is not part of this scene. It opens where the master has it: after June's "And they're still lighting the furnace." and before "There's a story about an alchemist and his sister."

## What changed from the master script, and why

The master's shape stays.
- The kettle shrieks, and Felix jumps for it.
- He repeats book-14's plan ("the second it acts strange, we shut it down"), and June knocks it down.
- Felix gives the argument he actually believes: if he doesn't take the job, someone worse will.
- June calls it the alchemist's argument and explains alchemy. Felix gives the field's own odds, and June: "And they're still lighting the furnace."
- The joke "Is the alchemist handsome?" / "He's an idiot." / "So, yes." hands off to the song's storyteller.

Six lines change, so that a viewer who lands on this scene follows each step, and the model can say every line cleanly:

1. **"Safe as a teakettle." / "...Fine. The second it acts strange, we shut it down." becomes "Okay. It's off. See? It acts strange, you shut it down."**
   - "Safe as a teakettle" quotes the last line of song 14. A newcomer hears a man calling a screaming kettle safe, with no idea why.
   - Shutting the kettle off makes Felix's plan into something you can see: it screamed, so he turned it off. The kettle's shriek is still the callback for anyone who just heard the song.
2. **"Sable never acted strange." becomes "A kettle warns you. A smart AI won't. It'll behave perfectly while you're watching."**
   - Sable is the AI in the book's story (songs 11 and 12); a newcomer has never heard the name.
   - The new line answers Felix with his own kettle and says the point outright.
   - Book source: ch. 10's lessons. An overheating reactor doesn't try "to fool the operators into complacency", and an AI could. Ch. 12: nobody knows the point at which an AI realizes it should "fake a test and pretend to be less capable".
3. **"Here's the one I actually believe. If I don't take this job, someone worse will." becomes "Here's the argument I actually believe. If I turn down this AI job, someone worse takes it."** "The one" and "this job" lean on earlier scenes. "AI job" tells a newcomer what the offer letter on the table is for.
   - Book source: ch. 11, the young alchemist ("if I don't try, someone else will", someone "worse at alchemy than I am"). Ch. 12: if one researcher stopped, "someone else would do the deed instead".
4. **"Recipes, no understanding." becomes "They had recipes, but no idea why they worked."** A full sentence the model can say, and one a newcomer can map onto AI: AIs are made with recipes that work, and nobody knows why.
   - Book source: ch. 11, the alchemists "had no understanding of the principles behind these recipes".
5. **"The whole field is." becomes "Everyone building AI is."** "The field" is insider talk.
6. **"Ask them the odds this goes wrong." becomes "Ask them the odds it kills everyone."** "Goes wrong" undersells it. The numbers Felix gives are odds of AI killing everyone. "Twenty" becomes "Some say twenty", which the model says more cleanly than a whispered lone number.
   - Book source: ch. 12. An expert's "only 10 percent", a Nobel winner's "at least 10 percent", and executives' "one-in-five chance" that what they build "will kill literally everyone".
   - Ch. 11's rocket dialogue: "10 to 20 percent". These are the field's numbers, not the authors'.

Kept on purpose:
- "Isn't it better if someone like me is in the room?" and June's "That's a good argument. It's the alchemist's argument." The book insists the field is full of sincere idealists, and the brother in its parable is brave and loving, not a villain.
- "And every one of them felt close." Ch. 11's young alchemist feels close: lead heated with calamine "starts to look brassy".
- "Even the careful ones." This is the real answer to "someone like me in the room": a careful alchemist is still an alchemist.
- "And they're still lighting the furnace."
- The handoff joke. Felix assumes the alchemist in June's story is him, and the joke works even for a viewer who hasn't noticed they're brother and sister. The song's storyteller is the sister.

**Staging.** June sits, screen left, the whole scene, with the stove behind her. The kettle shrieks there. Felix jumps up, hurries round, turns off the flame, and carries the kettle back to the table, setting it on a folded tea towel. That leaves it at the table for book-16, where June pours from it. He sits down during June's answer and stays seated. The model is told how to say "lead" (the metal, rhymes with "bed"), the same trap the song's Suno take had.

**Length:** about 150 words plus the beats, about 80 s, in 9 windows.

## Script v2

```
(5:14 a.m. The teal kettle on the stove is shrieking. FELIX jumps up and goes for it. On the table: the offer letter,
 two mugs, June's box (the fleece vest on top), his tall glass of plain water.)
w01  FELIX: [startled, breathless; turning off the flame, lifting the kettle] Okay. It's off.
            [a small proud smile, carrying it back to the table] See? It acts strange, you shut it down.
w02  JUNE:  [dry, quiet; nods at the kettle] A kettle warns you. [pointed] A smart AI won't.
            It'll behave perfectly while you're watching.
(FELIX sits. He looks at the letter for a long time.)
w03  FELIX: [quiet, honest, vulnerable] Here's the argument I actually believe.
            [earnest] If I turn down this AI job, someone worse takes it.
w04  FELIX: [searching] Isn't it better if someone like me is in the room?
     JUNE:  [gently, sincere] That's a good argument. [dry] It's the alchemist's argument.
     FELIX: [thrown] The what?
w05  JUNE:  [tired, storytelling] Alchemists spent centuries trying to turn lead into gold.
            [dry] They had recipes, but no idea why they worked.
w06  JUNE:  [quiet, pointed] And every one of them felt close.
     FELIX: [wry, a little hurt] And I'm the alchemist.
     JUNE:  [gently] Everyone building AI is. [quiet, serious] Even the careful ones.
w07  JUNE:  [quiet, serious] Ask them the odds it kills everyone.
     FELIX: [quietly, reluctant] The ones who answer say ten percent. [barely] Some say twenty.
w08  JUNE:  [hushed, grim] And they're still lighting the furnace.
   ? side the-cures "But what about the cures?"   (the side film, unchanged)
     JUNE:  [a faint smile, warm] There's a story about an alchemist and his sister.
w09  FELIX: [perking up, playful] Is the alchemist handsome?
     JUNE:  [deadpan, fond] He's an idiot.
     FELIX: [grinning] So, yes.
-> No. 15 Lead into Gold: the storyteller, "Long ago, a King made a promise."
```

If the user agrees, `show/book/15-the-alchemist.md` gets these changes and is re-voiced and re-timed (phase 1 of `docs/progress/seedance.md`).
