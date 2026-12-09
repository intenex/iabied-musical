# book-10 "The Neighbour" in Seedance: script v2

The master script is `show/book/10-entracte.md` (voiced as the live radio play, 74.2 s). This is the version the Seedance shots in `shots.json` speak. As with the earlier scenes, `show/book/` stays as it is until the user agrees the new version.

## What the scene must land

It opens Act II on the knock from book-09b. Mr. Okafor, the downstairs neighbour, in his bathrobe at the front door, asks the plainest question of the night ("This thing gonna need you to show up?"), and it turns Felix from arguing to asking: "How would it actually go?" June answers with a story, flagged as one: the path is made up, the ending isn't. She switches off the lamp, so Act II is lit by her laptop, and sets up the song's pieces: Galvanic and its AI, Sable; one night on 200,000 computer chips; the most famous unsolved problem in math; AIs that think out loud in English, for now; and training that strengthens whatever thinking got the right answer. "So listen." hands off to the song's log: "A story. One way it could go."

## Staging: the neighbour never comes in

The master stages Okafor's entrance at the front door and keeps him there: Felix opens the door halfway, Okafor stands on the landing outside (`@do OKAFOR at porch`), squints past Felix at the letter on the table, and leaves (`exit outside`). He never steps into the kitchen. The shots keep that:
- Okafor is always on the dim landing, in the warm light of a bulb overhead, framed by the half-open terracotta door.
- Felix stands in the doorway, holding the door.
- June stays at the table, lamp on, and watches.

It's 2:51 a.m., the same minute as the knock, so everything on the table is as book-09b left it, plus the spoon June used as a game-show microphone, which she quietly puts down when Okafor says "game show".

## What changed from the master script, and why

The master's spine stays: the game-show complaint, the job offer, "Smarter than you?", the boss who needed him to show up, the question, Felix's non-answer, "Keep it down", then Felix asking for real and June's story set-up. Nine changes, so a first-time viewer with no book and no tech background follows every line, and the model has easy lines to say:

1. **"That was... my sister." becomes "Sorry. That was my sister."** The pause read as a glitch in earlier takes (the user's review, 2026-12-09), and a viewer who lands here learns at once who June is.
2. **"Goodnight, Mr. Okafor." becomes "Goodnight. Sorry about the noise."**
   - The user's review found hard names come out mispronounced, and the name is the only hard word in the scene. A viewer doesn't need it: he is "the neighbour" in the title, and his "Somebody up here" says he lives below.
   - Felix's polite brush-off is also his non-answer to the question, which plays better than a name.
   - He stays Mr. Okafor in the bible and the files. If the user wants the name spoken, it's one word in the w04 beats.
3. **"Not a fable." becomes "Step by step."** A first-time viewer hasn't seen the fables of the earlier scenes. Felix asked for exactly this in book-08 ("Step by step."), so it still rings for those who watched in order.
4. **"I can make one up. The path's invented. The ending isn't." becomes "I can tell you one way it might go. I'll make up the details. Not the ending."** Same meaning in plain words. Book source: ch. 7's first footnote (the dated events are real, the rest is invented, and "the only part of this story that is a prediction is, ultimately, the ending"), the Introduction's last section and the Coda.
5. **"A lab. Let's call it Galvanic." becomes "Take your new company. Galvanic."** Felix's "Let's not." only lands if the viewer knows Galvanic is the company in his offer letter. The same fix was made in book-05's v2 ("Say your new company, Galvanic..."). Book source: ch. 4 and ch. 7 invent Galvanic, and ch. 4's footnote iii says it's fictional.
6. **"They've grown a new AI. Sable." becomes "They've trained a new AI. Call it Sable."** "Grown" is a callback to book-03 that a newcomer can't hear, and "Call it" flags the name as made up. Book source: ch. 7, Sable is "about four trillion weights" trained over eight months.
7. **The long sentence is split.** The master's "One night, they switch it on across two hundred thousand computer chips, to see if it can crack the most famous unsolved problem in math" becomes "One night, they run it on two hundred thousand computer chips." and "Its job: crack the most famous unsolved problem in math." That puts a window boundary between two whole sentences. Book source: ch. 7, all 200,000 of Galvanic's GPUs, sixteen hours overnight, the math problems including the Riemann Hypothesis, "perhaps the most famous open pure-math conjecture".
8. **"They think out loud, in English." becomes "We'd see its thoughts. These AIs think out loud, in English."** In the master, "they" could be the company or the AIs. Book source: ch. 7 says the reasoning models of late 2024 reasoned in words. Galvanic has a smaller AI watching Sable's chains of reasoning for alarm-worthy thoughts. Sable "talks in English, but doesn't do its reasoning in English". June's "For now." points at the song's new language.
9. **"Remember training? Whatever thinking got the right answer gets stronger." becomes "For now. And each time it gets an answer right, training makes whatever thinking got it there stronger. Whatever thinking."** A newcomer can't "remember" training, so the line now says what training does. Book source: ch. 7, "all of the thoughts that contributed to that correct answer will be slightly reinforced", the seeds of the song; ch. 2 on gradient descent.

Unchanged on purpose: "Somebody up here is hosting a game show." (a noise complaint anyone gets, and it calls back book-09's quiz), "Smarter than you?" / "That's the idea.", and Okafor's whole boss speech and question. These are the scene's heart, and they need no book to follow. They are the book's ch. 5 point in one image: "It won't need us". An AI keeps humans around only while it needs us to run the power plants, and it would prefer machines, the way people stopped keeping horses once there were cars.

**Staging changes.**
- **No yawn:** the master gives Okafor "a gravelly yawn". A yawn is a non-speech sound like a laugh, which the user found unnatural, so his sleepiness lives in his voice (the bible's `voices.okafor`) and his face.
- **The lamp:** June's switch-off is shown as a close shot of the table: a click, the lamp goes out, and only the laptop's blue glow is left. Then both sit back down in that light. From there every shot uses the bible's lamp-off set, `kitchen-night`.

**Length:** about 165 words plus the door, the lamp and the sitting down, about 80 s (the master voiced at 74.2 s), in 11 windows.

## Script v2

```
(2:51 a.m. The front door. FELIX opens it halfway. On the dim landing outside stands MR. OKAFOR from downstairs, in a burgundy
 bathrobe. JUNE sits at the table behind, lamp on, still holding the spoon. On the table: the offer letter, her mug, her open
 laptop, his glass with a tiny ice cube, almost melted, her box with the charcoal fleece vest on top.)
w01  OKAFOR: [sleepy, grumpy] It's three in the morning. [dry] Somebody up here is hosting a game show.
     FELIX:  [caught, sheepish, hushed] Sorry. That was my sister.
(JUNE quietly puts the spoon down.)
w02  OKAFOR: [squints past him at the table, gruff] What's all this?
     FELIX:  [awkward, still a bit proud] A job offer. Building an AI smarter than people.
     OKAFOR: [dry, unimpressed] Smarter than you?
     FELIX:  [a weak smile] That's the idea.
w03  OKAFOR: [considering, slow] I had a boss smarter than me once. [dry] Didn't love it. [plain] But he needed me to show up.
w04  OKAFOR: [plain, quiet, sincere] This thing gonna need you to show up?
(FELIX has no answer. JUNE watches him.)
     FELIX:  [quietly, shaken] Goodnight. Sorry about the noise.
     OKAFOR: [turning away, grumbling] Keep it down.
w05  (FELIX shuts the door and stays there, one hand on the latch. Then he turns to JUNE.)
     FELIX:  [quietly, scared] How would it actually go? [serious] Step by step.
w06  JUNE:   [softly, careful] I can tell you one way it might go. [quiet] I'll make up the details. [hushed, certain] Not the ending.
w07  (A click: the lamp over the table goes out. Only the blue glow of JUNE's laptop is left.)
     (JUNE sits back down; FELIX comes back to his chair.)
     JUNE:   [hushed, a dry edge] Take your new company. Galvanic.
     FELIX:  [dry, weary] Let's not.
w08  JUNE:   [quiet, storytelling] They've trained a new AI. Call it Sable. [slow, steady] One night, they run it on two hundred thousand computer chips.
w09  JUNE:   [hushed] Its job: crack the most famous unsolved problem in math.
     FELIX:  [quickly, reassuring himself] We'd see its thoughts. These AIs think out loud, in English.
w10  JUNE:   [quiet, pointed] For now. [uneasy] And each time it gets an answer right, training makes whatever thinking got it there stronger.
             [hushed] Whatever thinking.
w11  FELIX:  [uneasy, quiet] So?
     JUNE:   [leans in, hushed, intent] So listen.
-> No. 10 Sixteen Hours: the lab's log, "A story. One way it could go. Galvanic Labs..."
```

If the user agrees, `show/book/10-entracte.md` gets these changes and is re-voiced and re-timed (phase 1 of `docs/progress/seedance.md`).
