# book-16 "Alarmist" in Seedance: script v2

The master script is `show/book/16-alarmist.md` (the voiced radio play). This is the version the Seedance shots in `shots.json` speak. As with the earlier scenes, `show/book/` stays as it is until the user agrees the new version.

The side question (`? side the-number`, "So what's the real number?") is its own film (`book-16~the-number`) and is not part of this scene. It opens where the master has it: after June's plane question and before Felix's "You're being alarmist."

## What changed from the master script, and why

The master's shape stays. This is the night's one real fight:
- "If it were this dangerous, they'd say so." / They do, nicely.
- "It's marketing." / Then explain me.
- Ten percent of everyone includes Ada. "Don't use Ada." / "I'm counting her."
- June's honest "Nobody knows", and the plane.
- "You're being alarmist." / the word proves nothing.
- "I don't want to be alarmist." / "Nobody does.", which hands off to the song's crooner.

Seven lines change, so that a viewer who lands on this scene follows each step, and the model can say every line cleanly:

1. **"These labs" becomes "these AI labs".** A newcomer needs to know which labs.
2. **"They do. Ten percent, remember?" becomes "They do. Ten percent that it kills us all."** "Remember?" points back at book-15, and "ten percent" of what was never said in this scene.
   - Book source: ch. 12. An expert's "only 10 percent", a Nobel winner's advice to governments of "at least 10 percent", and executives' one in five.
   - The book praises all of them for saying it at all, and calls the softening one phase of "the standard template for disaster".
   - "They just say it nicely. Then they go back to work." is unchanged.
3. **"Then explain me." gets its proof: "Then explain me. I quit my lab job over this. What am I selling?"**
   - A newcomer doesn't know June worked at an AI lab and quit today (the Prologue). Without that, "explain me" means nothing.
   - "What am I selling?" turns "marketing" back on Felix.
   - Book source: ch. 12 grants that some people may benefit from the fear ("Some of it is."), and says not to refuse every argument from anyone with an incentive. Ch. 14 notes researchers leaving AI companies "citing safety reasons".
4. **"Ten percent's not nothing, but it's not—" becomes "Ten percent's not nothing. But it's not that much."** A line cut off by the other speaker, inside one clip, comes out garbled. June still cuts in hard on the next line.
5. **"Don't use Ada." becomes "Don't use my daughter."** "Everyone includes Ada." stays, and Felix's answer now tells a newcomer who Ada is. June's "I'm not using her. I'm counting her." still answers his exact word.
6. **"Would you put her on that plane?" becomes "Would you put her on a plane with those odds?"** "That plane" belongs to the side film. "Those odds" ties the plane to the ten percent just said.
   - Book source: ch. 11's rocket dialogue. A mother is told her children's escape rocket has a "10 to 20 percent" chance of exploding, and turns to run.
   - The plane is the show's everyday version of that rocket, carrying everyone.
7. **"The word doesn't tell you. The argument does." becomes "But that word doesn't tell you if I'm right. The argument does."** It says what the word fails to tell you.

Kept on purpose:
- "Or it's marketing. 'Our product might end the world' is a great ad." and June's "Some of it is." The book doesn't pretend nobody gains from the fear.
- June's honesty on the main track: "Maybe it's less. Maybe it's more. Nobody knows." Ch. 12 says nobody knows where the point of no return is, and the authors put no number on their own view.
- The ending, "I'm just saying. I don't want to be alarmist." / "Nobody does." It is the song's first spoken line, and ch. 12's head of government, who added "I don't want to be alarmist" a few sentences after warning about superintelligence.

**Staging.** As in the master, June pours the tea standing at the table, from the teal kettle Felix carried there in book-15. Felix wraps his hands around his mug, and she sits at the start of w02. Both stay seated for the rest. The 1.5 s beat after "I'm counting her." is written as a short silence (Felix's hand dropping), since long pauses read as a glitch (the user, 2026-12-09).

**Length:** about 135 words plus the beats, about 70 s, in 8 windows.

## Script v2

```
(5:33 a.m. JUNE pours the tea from the teal kettle. FELIX wraps his hands around a mug. On the table: the offer letter,
 her box (the fleece vest on top), his tall glass of plain water.)
w01  FELIX: [tired, edgy, pushing back] The people running these AI labs aren't stupid.
            [insistent] If it were really this dangerous, they'd say so.
(JUNE sits.)
w02  JUNE:  [tired, flat] They do. Ten percent that it kills us all. [dry, bitter] They just say it nicely.
            [quiet] Then they go back to work.
w03  FELIX: [sharp, sarcastic] Or it's marketing. 'Our product might end the world' is a great ad.
     JUNE:  [conceding, tired] Some of it is. [quiet, hurt] Then explain me. I quit my lab job over this. What am I selling?
w04  FELIX: [uncomfortable, backing off] Ten percent's not nothing. But it's not that much.
     JUNE:  [cutting in, low, intense] Ten percent of everyone, Felix. [voice catching] Everyone includes Ada.
w05  FELIX: [sharp, angry, hushed; pointing] Don't. [voice shaking] Don't use my daughter.
     JUNE:  [quietly, hurt, steady] I'm not using her. [close to tears] I'm counting her.
(A short silence. FELIX's hand drops.)
w06  JUNE:  [softer, a shaky breath] Maybe it's less. Maybe it's more. [tired, honest] Nobody knows.
            [gently, pleading] Would you put her on a plane with those odds?
   ? side the-number "So what's the real number?"   (the side film, unchanged)
w07  FELIX: [exhausted, rubbing his face, muttering] You're being alarmist.
     JUNE:  [tired, calm] Maybe. [gently] But that word doesn't tell you if I'm right. The argument does.
w08  FELIX: [tired, a little sheepish] I'm just saying. I don't want to be alarmist.
     JUNE:  [a small, tired smile] Nobody does.
-> No. 16 I Don't Want to Be Alarmist: the crooner, "Folks, I don't want to be alarmist, but..."
```

If the user agrees, `show/book/16-alarmist.md` gets these changes and is re-voiced and re-timed (phase 1 of `docs/progress/seedance.md`).
