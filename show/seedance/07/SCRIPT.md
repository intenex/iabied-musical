# book-07 "The Hopes" in Seedance: script v2

The master script is `show/book/07-the-copes.md` (the voiced radio play). This is the version the Seedance shots in `shots.json` speak. As with the earlier scenes, `show/book/` stays as it is until the user agrees the new version.

The side question (`? side a-little-care`, "What if it cares about us just a little?") is its own film (`book-07~a-little-care`) and is not part of this scene.

## What changed from the master script, and why

The master script has the right shape, and it stays: Felix's list of hopes, "I'd be a great pet.", June naming it coping, the off-switch ("Nobody has to teach it that."), "Politely. At first.", and the handoff "Go on. All of them." into the song's announcer ("Ladies and gentlemen! … The hopes! And the copes!"). Four lines change, so that a viewer who lands on this scene with no book and no earlier scene can follow it:

1. **Felix says what "it" is: "Okay. Say we build an AI smarter than all of us. And it doesn't love us."** The master opens on "Say it doesn't love us." Someone who lands here doesn't know what "it" is. The premise now comes first, in plain words (the book's "superintelligence", ch. 5 and ch. 6).
2. **The first hope says what we'd be needed for: "It still needs us to run the power plants."** "It still needs us" alone is vague. This is the book's own wording of the hope (ch. 5, "It won't need us": humans running the power plants and making the chips), and it is the song's first hope ("Oh, surely it will need us, for we run the power plants!").
3. **"Coping" gets its meaning: "Coping. Comforting stories."** The master's own note says the scene must set up what a cope is. A first-time viewer knows "coping" only as "dealing with something hard". Two words make the song's title land ("The hopes! And the copes!"). Book source: ch. 5, "… and so on": the authors have heard "more than a hundred different hopes and copes".
4. **"A reason it would have to be nice to us" becomes "a reason it would have to let us live."** Each of Felix's hopes (needed, trading, pets, leaving us Earth) is a story in which the AI keeps us alive without loving us; "nice" undersold that. Felix's answer still fits: "It doesn't have to hate us, either." Book source: ch. 5, "You wouldn't need to hate humanity to use their atoms for something else."

Unchanged on purpose:
- **"Whatever it wants, it can't get it if we switch it off. Nobody has to teach it that."** It is the scene's hinge, already in plain words. Book source: ch. 5, "It won't need us": "So long as we can switch the AI off, we might do just that", and the AI needn't share "our evolved fear of death"; a switched-off AI just can't get what it wants.
- **"Politely. At first."** A dark joke, but plain.
- **The hopes are not answered here.** Each one's demolition (horses, the hundred watts, the better breed of dog, Earth as the starting place) and "not from malice" belong to the song, as the master intends.

Staging for the model, from the user's review of 2026-12-09:
- **No laughing.** Felix's "I'd be a great pet." is a weak joke he makes to himself, and "Making excellent points." is a small grin, not a laugh. June answers with a tired, fond look, not a laugh.
- **Short gaps.** The master's 0.8 s beat before "I've got more." stays a quick look at his glass, no longer.
- **Felix counts the hopes on his fingers.** It shows the list growing, so June's "You know what you're doing?" reads.

**Length:** about 110 words, about 60 s, in 7 windows.

## Script v2

```
(1:44 a.m. Back at the table, the window shut. FELIX is quieter now. JUNE sits across from him, her mug in her hands.
 On the table: the offer letter, her box with the fleece vest on top, his tall glass with the Prologue's ice cube, small now.)
w01  FELIX: [quietly, thinking out loud] Okay. Say we build an AI smarter than all of us. And it doesn't love us.
w02  FELIX: [counting on his fingers] It still needs us to run the power plants. Or it trades with us. Or keeps us as pets.
w03  FELIX: [a weak joke, to himself] I'd be a great pet. [picking up speed, hopeful] Or it just leaves! Space is huge.
     JUNE:  [gently, tired] You know what you're doing?
w04  FELIX: [a small grin] Making excellent points.
     JUNE:  [gently, sadly] Coping. Comforting stories. [quiet, kind] Every one of those is a reason it would have to let us live.
w05  FELIX: [defensive, hopeful] It doesn't have to hate us, either.
     JUNE:  [agreeing, quiet] It doesn't. [serious, slow] But whatever it wants, it can't get it if we switch it off.
w06  JUNE:  [hushed] Nobody has to teach it that.
     FELIX: [slowly, realizing, uneasy] So it'd stop us switching it off.
     JUNE:  [deadpan] Politely. [quietly, grim] At first.
   ? side a-little-care "What if it cares about us just a little?"   (the side film, unchanged)
(FELIX looks at his glass.)
w07  FELIX: [quietly, stubborn] I've got more.
     JUNE:  [tired but warm] Go on. [gently] All of them.
-> No. 07 Hopes and Copes: the orchestral flourish, "Ladies and gentlemen! … The hopes!" / "And the copes!"
```

If the user agrees, `show/book/07-the-copes.md` gets the four changes and is re-voiced and re-timed (phase 1 of `docs/progress/seedance.md`).
