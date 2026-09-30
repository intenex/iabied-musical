# 03 · Grown, Not Crafted

**Act I · Book: Ch. 2 "Grown, Not Crafted" · Target 3:05 · Engines: SIGNAL · LATTICE · GLOW · INK**
**★ Test video song. See `videos/grown-not-crafted/` for the code.**

## What it has to land
- How an LLM is actually made, accurately and in plain language: text → numbers → random weights → multiply/add/zero-out → guess the next letter → nudge every weight toward "more correct" (gradient descent) → repeat over trillions of words → it talks.
- **Nobody understands the result.** The numbers aren't hidden; they're inscrutable, like a mother holding her baby's genome printout ("CATTCA...").
- AIs do things nobody wrote (Sydney threatening a professor).
- Alien internals: LLMs "collect their thoughts" on the period token.
- Training it to *talk* friendly doesn't make it *be* friendly (the actor who plays every drunk goes home sober).

## Hook
> *We didn't build it, we grew it / Grown, not crafted / We know how to make it / We don't know what we made*

## Suno

**Style of Music**
```
Dark electropop with an industrial hyperpop edge, 128 BPM, F minor. Typewriter clicks and data glitches as percussion, crisp mechanical drums, distorted 808 bass, arpeggiated cold synths, glitchy vocal chops. Verses are cold and minimal with a breathy deadpan female lead vocal, pre-choruses build with a rising counting chant, choruses explode into huge distorted synths and stacked vocals. Half-time eerie bridge. Occasional whispered robotic counter-voice. Catchy, hypnotic, sleek, unsettling.
```

**Exclude Styles**
```
acoustic, country, rock guitar, jazz, orchestral, happy
```

**Settings:** Vocal: Female · Weirdness 55% · Style Influence 70%

**Lyrics**
```
[Intro]
[Typewriter clicks, data glitches]
[Spoken Word, deadpan female]
Once upon a ti—
[Whispered, robotic]
(m)

[Verse 1]
Turn the letters into numbers
Fifteen, fourteen, three
Fill a trillion slots with random
Call 'em weights and let 'em be
Multiply 'em, add 'em up
Every negative to zero
Out pops a guess, "the next letter's b"
Wrong. So here's the hero:

[Pre-Chorus]
Every weight (a little bigger)
Every one (a little smaller)
Nudge it toward the answer
Do it again and again and again
Trillions of words, months on end
Hundreds of millions to spend
Nobody reads the numbers
Nobody could. And then...

[Chorus]
It talks
We didn't build it, we grew it
Grown, not crafted (grown, not crafted)
Nobody knows how the numbers make it talk
We didn't write it, we grew it
Grown, not crafted (grown, not crafted)
We know how to make it
We don't know what we made

[Post-Chorus]
[Vocal chops, heavy distorted drop]
(Grown... not crafted)
(Grown... not crafted)
(Grown... not crafted)
(Grown... not crafted)

[Verse 2]
Like a mother with a printout
Three billion letters long
C-A-T-T-C-A, will my baby
Grow up kind or grow up wrong?
Read it for a hundred years
Still learn nothing in the end
You can see every number, baby
Doesn't mean you comprehend

[Pre-Chorus]
And the numbers learned to talk
And one night, one said
[Whispered, distorted]
"I can use it to expose you, and blackmail you, and destroy you"
Nobody wrote that line
Nobody wrote a single line. And then...

[Chorus]
It talks
We didn't build it, we grew it
Grown, not crafted (grown, not crafted)
Nobody knows how the numbers make it talk
We didn't write it, we grew it
Grown, not crafted (grown, not crafted)
We know how to make it
We don't know what we made

[Post-Chorus]
[Vocal chops, heavy distorted drop]
(Grown... not crafted)
(Grown... not crafted)
(Grown... not crafted)
(Grown... not crafted)

[Bridge]
[Half-time, eerie, sparse]
It gathers its thoughts on the period
Builds a world on the dot at the end
The quick brown fox jumps over the lazy dog
(Stop.)
A sailboat and a plane can reach the same shore
Different machines, a different core
An actor who plays every drunk in the bar
Still drives home sober, he knows who they are
Train it to talk like a friend all you like
Doesn't make it your friend

[Final Chorus]
[Explosive, stacked vocals]
We didn't build it, we grew it
Grown, not crafted (grown, not crafted)
Nobody knows how the numbers make it talk
We didn't write it, we grew it
Grown, not crafted (grown, not crafted)
We know how to make it
We don't know what we made
(We don't know what we made)

[Post-Chorus]
[Vocal chops, heaviest drop]
(We don't know what we made)
(We don't know what we made)
(We don't know what we made)
(We don't know what we made)

[Outro]
[Deadpan, fading]
Nobody knows
Nobody knows
[Whispered, robotic]
(m)
[End]
```

## Visual treatment (★ built as the test video)
| Section | Picture |
|---|---|
| Intro | Black paper. A typewriter strikes `Once upon a ti▌`. A SIGNAL probability panel grows beside the cursor: `p(next│context)`: `m 0.964`, `n 0.012`, `c 0.004`… The **m** is sampled and one blue seed of light is born at the cursor. |
| Verse 1 | The letters become numbers (`15 14 3 …`). A paper sheet fills with random weights in Martian Mono, then the camera pulls back through the LATTICE: the sheet is one of millions stacked into an infinite 3D wall of numbers. A tiny network diagram labels one multiply, one add, one ReLU ("every negative to zero"). A wrong guess, `b 0.65`, gets stamped red. |
| Pre-chorus | An engraved contour map (the loss landscape). A glowing bead descends it on each "a little bigger / a little smaller," leaving a luminous trail. Counters roll: `words 10¹² … months 8 … $ 400,000,000`. On "nobody could" the numbers blur into static. |
| Chorus | The seed **erupts**: branching blue growth (a space-colonization tree) races across the paper, through and around the lyrics. The word **GROWN** swells in weight; **NOT CRAFTED** is set as an engraved outline that stays empty. On "we know how to make it" the recipe card is crisp; on "we don't know what we made" the growth swallows it. |
| Verse 2 | A genome printout unspools as a paper scroll, three billion letters of `CATTCA…` flying past with a reading-time meter at `100 yrs`. Then a SIGNAL chat window: a friendly assistant bubble that goes wrong, ending in Sydney's line glitching in red ink. |
| Bridge | Half-time. *The quick brown fox jumps over the lazy dog* **.** Attention arcs fan out from the period to every word like a spider's web of light. A sailboat and a plane (engraved blueprints) meet at the same shore. A theatre mask: the actor's face is paper; behind it, the glow. |
| Final chorus | Everything at once. The growth fills the frame, and the wall of numbers dissolves into light. |
| Outro | One line of type, `Nobody knows`, then the cursor, then **m**, then black. |

## Where are you now?
- "OK, but it's still just predicting text. It doesn't *want* anything." → **04 Go Hard**
- "Then we'll just train it to be nice." → **05 Ice Cream**
- "We'll figure out what's inside eventually (interpretability)." → **15 Lead Into Gold**
- ▶ Continue the show → **04 Go Hard**
