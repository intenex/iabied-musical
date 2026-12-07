# book-03 "The Greenhouse" in Seedance: script v2

The master script is `show/book/03-the-greenhouse.md` (voiced as the live radio play and film r7, 55.7 s). This is the version the Seedance shots in `shots.json` speak. As with book-01's script v3, `show/book/` stays as it is until the user agrees the new version.

The side question (`? side look-inside`) is its own film (`book-03~look-inside`) and is not part of this scene.

## What changed from the master script, and why

- **The training explanation gets a concrete example.** The master version says "Show it some text, it guesses the next word. A program nudges every number toward a better guess." That is correct but abstract for an audience that has never heard of training. In v2, June uses Felix's own sandwich: "peanut butter and…" gets the untrained first guess "giraffe", and a program nudges every number a hair toward "jelly".
  - Book source: ch. 2, the recipe. Untrained, the random weights "spit out nonsense" (the book's *b* at 65 percent). Then "every single weight" is pushed "in the direction that makes the answer slightly more correct. Not by hand; they write a program to do it." This is "repeated over trillions of words."
  - The sandwich is the scene's prop (the master script already has Felix making one), so the example costs no new set dressing and lands as a joke.
- **The greenhouse is something you can see.** June turns the succulent from her desk box (book-01) toward Felix on "You build the greenhouse. Nobody builds the plant." It is the chapter's thesis in one picture, and it carries a prop over from the Prologue.
- **"Billions of random numbers" becomes "It starts as billions of random numbers."** "Starts" tells a lay viewer that the numbers change, which is what training is. Book source: ch. 2, "An AI is a pile of billions of gradient-descended numbers"; the weights are random at first.
- **The button is unchanged:** "Once upon a…" / "Time." / "Congratulations. You're a chatbot." It already sets up song 03, whose opening is a typewriter typing "Once upon a ti—" with a whispered *(m)*. The giraffe example uses June's voice for the right answer, so Felix's autocomplete at the end is still a surprise.
- **Length:** about 65 s in 7 windows, against the master script's 55.7 s. The extra 8 s is the giraffe beat.

## Script v2

```
(12:19 a.m. The kitchen. FELIX at the counter, building a peanut-butter-and-jelly sandwich. JUNE at the table:
 her box from the office (a succulent, the fleece vest), the offer letter, his glass with a smaller ice cube.)
w01  FELIX: [mouth full, casual] Say it gets smart. It's still a program. [knife at her] Somebody wrote it.
            It does something weird, they open the code and fix the line.
w02  JUNE:  [dry, patient] What line?
     FELIX: [like it's obvious] The line that's doing the weird thing.
     JUNE:  [tired] There isn't one. [quiet, serious] Nobody wrote it.
w03  FELIX: [a bit defensive] I build the computers it runs on. Somebody wrote it.
     JUNE:  [turns the succulent toward him; gently, pointed] You build the greenhouse. Nobody builds the plant.
(FELIX brings his sandwich to the table and sits.)
w04  FELIX: [chewing, intrigued despite himself] Go on.
     JUNE:  [calm, keeping her voice down] It starts as billions of random numbers.
            [nods at his sandwich] Show it some text, "peanut butter and...", and it guesses the next word.
w05  JUNE:  [deadpan] First guess: "giraffe."
(FELIX snorts mid-bite.)
     JUNE:  So a program nudges every number a hair toward "jelly." Do that for trillions of words. That's training.
w06  FELIX: [impatient, mouth full] And?
     JUNE:  [quiet, a little eerie] And it talks. [hushed] Nobody wrote that.
            [serious, slow] And nobody can read those numbers and tell you why.
w07  FELIX: [skeptical, chewing] It's still just predicting the next word.
     JUNE:  [deadpan, baiting him] Once upon a...
     FELIX: [quick, automatic] Time.
(A beat. FELIX freezes mid-chew.)
     JUNE:  [bone-dry] Congratulations. You're a chatbot.
-> No. 03 Grown, Not Crafted: the typewriter, "Once upon a ti—"
```
