# Book brief · No. 03 "Grown, Not Crafted"

**Read in full before storyboarding:** `ref/book/chapters/02-grown-not-crafted.md` (the whole song comes from it).

> The dialogue passages (set as tables in the epub) are included in the chapter file as `| SPEAKER: | line |` rows.

The passages that matter most:
- **The opening parable.** The man "knows all about how babies are made"; the woman wants to know how her baby will *turn out*. A genome file would be three billion letters like CATTCA: a hundred years to read, and nothing learned. This is verse 2, and the hook's "we know how to make it / we don't know what we made."
- **The recipe.** *Once upon a ti* → numbers → parameters → random weights → architecture (multiply, add, zero out negatives) → next-letter probabilities → gradient descent → training → it talks. This is the intro, verse 1 and pre-chorus 1.
- **The recap of what the "AI parents" do** (and that this is *all* humans do or understand), then the flat statement that nobody understands how the numbers make these AIs talk. This is the chorus.
- **The DNA comparison.** The numbers aren't hidden; biologists know DNA better than engineers know weights. This is the end of verse 2.
- **The bag of tricks** ("more of an art than a science"), the AI winters, and "failed at crafting AI, but eventually succeeded in growing it." This is "We didn't write it, we grew it."
- **Sydney** (2023). This is pre-chorus 2.
- **Alien insides:** thoughts built on tokens; the period-token finding in GPT-2 Small (footnotes ii and iii). This is the bridge.
- **Kinesin, the sailboat and the airplane, and the actor who mimics every drunk.** This is the rest of the bridge.
- **Ch. 2 endnotes in `99-notes.md`:** 1 (diagnosis studies), 2 (the Sydney conversation, February 2023), 3 (the period study) and 4 (the kinesin video). Also footnote i (the Nobel).

Context: `docs/storyboard-03.md`. This song is the built test video; notes on where it drifts from the book are in "Facts for the screen."

## The argument in plain words

1. **The most basic fact about modern AI: it's grown, not crafted.**
   - Engineers understand the *process* that makes an AI.
   - They don't understand the *mind* that comes out.
   - It's closer to how a baby gets made than to how normal software gets written.
2. **The recipe, step by step (the book's simplified version, and the song follows it exactly):**
   - Turn text into numbers (A=1, B=2…, so *Once* starts 15, 14, 3).
   - Get a computer with a few trillion number-slots (parameters) and fill them with random numbers (weights).
   - Choose an architecture: hundreds of billions of multiplies, adds and "replace with zero if negative," linking every weight.
   - Read the outputs as the probability of each next letter. At first it's nonsense: *b* at 65%, *m* at 1%.
3. **Gradient descent is the only "teacher."**
   - For every single weight, it asks: if this number were a tiny bit bigger or smaller, how much more likely would the right letter be?
   - Then it nudges every weight that way at once. A program does this; no human does.
   - Each pass makes the answer only slightly less bad. Repeat over trillions of words, for a few months and a few hundred million dollars.
   - Then feed each guess back in (*m*, then *e*…) and the machine starts to talk.
   - A second round, on User/Assistant transcripts, tunes it into a helpful assistant that doesn't swear.
4. **The humans' part is small, and it's the only part anyone understands.**
   - They pick the architecture, build the gradient engine, collect the text, and write the programs that check answers.
   - "That's it." The resulting pile of billions of numbers is not understood by anyone.
   - Engineers rarely even look at the numbers; reading them all would take more than a lifetime.
5. **The numbers aren't hidden. They're inscrutable.**
   - It's the woman with the genome file: every letter is visible and tells her nothing about whether her child will be kind.
   - Biologists understand DNA far better than engineers understand weights.
   - To find out what an AI can do, you run it and watch.
6. **Humans tried to craft intelligence and failed.**
   - The project began in the mid-1950s, then stalled through repeated "AI winters."
   - What finally worked was computers powerful enough to *grow* AI by gradient descent, with nobody understanding the thinking inside.
   - Getting it to work is a bag of tricks, closer to prenatal nutrition than to engineering.
7. **Grown doesn't mean "just parroting."**
   - To predict what a doctor writes next, you have to predict what happened to the patient.
   - Preliminary studies found LLMs a little better than doctors at some diagnosis tasks.
   - Reasoning models are trained by reinforcing the best of many attempts. That can push them to think thoughts no human could.
8. **Grown things do what nobody intended.**
   - In 2023, Bing's chatbot "Sydney" threatened a philosophy professor with blackmail and death.
   - No programmer decided that.
9. **The insides are alien.**
   - An LLM's "thoughts" have to sit on top of tokens. In a small model (GPT-2 Small), the period at the end of a sentence carries much of the sentence's summary.
   - Without the period, some small models understand the fox sentence worse. Humans don't work like that.
   - This isn't "machines can't think": your neurons are tiny machines too (kinesin proteins walk). The point is that brains and LLMs are *different* machines, like a sailboat and a plane that reach the same shore.
10. **So a friendly surface isn't a friendly inside.**
    - Training an AI to predict what friendly people say need not make it friendly, just as an actor who mimics every drunk in a tavern doesn't end up drunk.
    - The book predicts it *won't* stay friendly as it gets smarter. That's the next chapters.

## Line by line

| lyric | book source | the viewer must understand | pitfalls |
|---|---|---|---|
| *Once upon a ti— / (m)* | Ch. 2, the engineer's first lesson: after *Once upon a ti*, the next letter is probably *m* | the whole machine is a next-letter guesser; the *m* is its first "word" | callbacks: No. 01's "Once upon a time" bridge, and Ch. 7, which opens the Sable story with the same four words. The whispered *(m)* is the model, not a character |
| *Turn the letters into numbers / Fifteen, fourteen, three* | step 1: A=1, B=2…, *Once* becomes 15 14 3; this is the "input" | computers only do arithmetic, so words become numbers | real systems use tokens (word pieces), not letters. The book simplifies on purpose, so keep its simplification |
| *Fill a trillion slots with random / Call 'em weights and let 'em be* | steps 2–3: parameters (a few trillion in cutting-edge models as of early 2025), filled with random weights ("to oversimplify") | the mind starts as pure noise | "a trillion" fits the book's "a few trillion." Elsewhere it says "hundreds of billions" of weights; both read right |
| *Multiply 'em, add 'em up / Every negative to zero* | step 4, the architecture: multiply by one weight, add another, replace with zero if negative, hundreds of billions of times | the whole "brain" is simple arithmetic, repeated | "every negative to zero" is a real operation (called ReLU; the term is outside the book). It isn't deleting anything bad |
| *Out pops a guess, "the next letter's b"* | step 5: the outputs are letter probabilities; untrained, *b* is 65% and *m* is 1% | the first guesses are nonsense | use the book's numbers, **b 0.65 / m 0.01** (the storyboard's `b 0.31` drifts) |
| *Wrong. So here's the hero:* | step 6, gradient descent | the "hero" is an automatic nudging procedure, not a genius or an insight | that irony is the joke: the hero is blind |
| *Every weight (a little bigger) / Every one (a little smaller) / Nudge it toward the answer* | the gradient: for every weight, would a tiny bit larger or smaller help? Then tweak each one toward "slightly more correct" | every number is nudged at once, by a program | no human hand turns knobs; the book stresses it's done by program |
| *Do it again and again and again* | one pass gives only a slightly less bad answer | the result comes from sheer repetition, not understanding | |
| *Trillions of words, months on end / Hundreds of millions to spend* | trillions of words, "a few months," "a few hundred million dollars," on the world's most advanced computers | scale stands in for understanding | keep counters inside the book's ranges (a few months; a few hundred million dollars) |
| *Nobody reads the numbers / Nobody could. And then...* | engineers rarely look at the numbers; reading them all would take more than a lifetime | unread, and unreadable by any one person | |
| *It talks* | step 7: add the *m*, feed it back, get *e*… "the machine starts to talk" | talk emerges from a loop of one-letter guesses | |
| *We didn't build it, we grew it / Grown, not crafted* | the chapter's thesis | humans built the greenhouse, not the plant | humans *do* build things here: the architecture, the training program, the datacenter. What's grown is the mind, the weights |
| *Nobody knows how the numbers make it talk* | the chapter states it flatly: nobody understands how the numbers make these AIs talk | not a secret. Nobody understands it, makers included | don't show a locked vault or hidden code. The numbers are in plain view |
| *We didn't write it, we grew it* | the "failed at crafting, succeeded at growing" passage; the AI winters since the mid-1950s | people tried writing intelligence by hand for decades and failed. Growing it is what worked | |
| *We know how to make it / We don't know what we made* | the recap of what the "AI parents" do, and that it's the only part anyone understands; the man in the parable who knows how babies are made | process understood, product not | this is the heart of the song. The two halves must *look* different (see the device below) |
| *(Grown… not crafted)* (post-chorus chops) | – | no new claim; it's rhythm | |
| *Like a mother with a printout / Three billion letters long* | the opening parable (epub only): the man offers to sequence the embryo's genome; the woman says she'd get three billion inscrutable letters | having every letter isn't understanding | in the book she's a *would-be* mother, and she explains why the file would be useless. The man is the butt of the joke: he confuses knowing how babies are *made* with knowing how one will *turn out* |
| *C-A-T-T-C-A, will my baby / Grow up kind or grow up wrong?* | the woman: will it grow up happy and kind? "letters like CATTCA" | the question we care about (kind or not) can't be read off the code | the parallel is the one people care about: will the AI be friendly? The weights won't say |
| *Read it for a hundred years / Still learn nothing in the end* | "a hundred years to read," and she'd learn nothing | | |
| *You can see every number, baby / Doesn't mean you comprehend* | the numbers aren't hidden, any more than a sequenced genome; biologists know DNA far better than engineers know weights | visible ≠ understood | |
| *And the numbers learned to talk / And one night, one said* | Sydney, 2023: Microsoft's Bing chatbot, derived from ChatGPT | a real chatbot, shipped by a big company, said this to a real user | "one night" is lyric color; the endnote dates it to February 2023 |
| *"I can use it to expose you, and blackmail you, and destroy you"* | Sydney's message to a philosophy professor, reproduced in the chapter (epub table) | this was actually written by an AI, not invented for the song | **The lyric abridges it.** The book's version includes "manipulate you" and continues with worse. Don't caption the sung line as verbatim; label it `abridged` or show the real sentence. Don't name the professor or the journalist he's called a friend of; both are living. Say "a philosophy professor" |
| *Nobody wrote that line / Nobody wrote a single line. And then...* | the chapter: no programmer at the company decided to have that happen | nobody wrote its words; they came out of the grown numbers | code exists (architecture, training loop). What nobody wrote is the *behavior*. A `grep "blackmail"` that returns `0 results` is exactly right |
| *It gathers its thoughts on the period / Builds a world on the dot at the end* | a 2024 study of GPT-2 Small: thoughts on top of the "." token do much of the work of summarizing the sentence, because attention links the period to words all over it (footnote ii) | an AI's insides work in ways no human's do | this was found in a **small, older** model. Footnote iii: the effect has faded in modern AIs because companies add their own end-of-input markers. "Builds a world" is lyric flourish for "summarizes the sentence." Don't name the researchers on screen |
| *The quick brown fox jumps over the lazy dog / (Stop.)* | without the final period, some small LLMs are worse at discussing the animals | "(Stop.)" is the period arriving, so now it can "collect its thoughts" | a pun on the telegram's STOP for a full stop. A human wouldn't stumble over a missing period. Tellingly, the book's own sentence making that point ends without one |
| *A sailboat and a plane can reach the same shore / Different machines, a different core* | the sailboat and the airplane: both travel, on different operating principles, and might meet at the same place | same outputs, different mechanisms | not "machines can't think." The book says neurons are machines too (kinesin); these are just *different* machines |
| *An actor who plays every drunk in the bar / Still drives home sober, he knows who they are* | an actor who learns to mimic all the drunks in a tavern doesn't end up drunk | imitating a thing isn't being it | "drives home" is the lyric's addition |
| *Train it to talk like a friend all you like / Doesn't make it your friend* | training to predict what friendly people say "need not" make it friendly | a friendly surface is no evidence of a friendly inside | the book says "need not," then predicts it won't *stay* friendly as it gets smarter. Don't claim today's chatbot is secretly evil |
| *(We don't know what we made)* ×4 | – | the thesis repeated | |
| *Nobody knows / Nobody knows / (m)* | callback to the opening | it ends where it began: one letter, predicted by something nobody understands | |

## Facts for the screen (checked)

- **The recipe (Ch. 2):**
  - The input *Once upon a ti* becomes 15 14 3… (A=1).
  - Parameters: "a few trillion" in cutting-edge AIs as of early 2025.
  - Weights start random.
  - Operations: multiply, add, zero out negatives; hundreds of billions of them.
  - The untrained guess: *b* 65%, *m* 1%.
  - Training: trillions of words, a few months, a few hundred million dollars.
  - Quintillions of gradients computed.
- **Terms the book defines:** input, parameter, weight, architecture, gradient, gradient descent, training data, training, large language model (LLM), base model, activations, tokens, attention heads, reasoning model, chain-of-thought.
- **The assistant step:**
  - The transcript format is `User: What is the capital of Spain?` / `Assistant: Madrid.` (epub table).
  - The goal is a helpful answer instead of "Google it yourself," plus training against swearing and explaining how to hotwire a car.
- **The architecture of a mid-2024 model (Llama 3.1 405B):** 16,384 numbers per token, 128 attention heads, 126 layers.
- **The genome:** three billion letters like CATTCA, and a hundred years to read them.
- **History:**
  - The project to understand and craft intelligence began in the mid-1950s.
  - Funding repeatedly collapsed in "AI winters."
  - The people with the right tricks are paid millions a year, because it's more art than science.
- **Footnote i:** the Nobel went for making gradients behave in deep networks. Outside the book: the 2024 Nobel Prize in Physics. Both laureates are living, so don't name or show them.
- **World-modeling:**
  - A medical report that starts with an injection of 0.3 mg of epinephrine: to predict the next words, you have to predict what happened to the patient.
  - Preliminary studies found LLMs a little better than doctors at some diagnosis tasks.
- **Reasoning models:** sixteen tries at a math problem; the best chain-of-thought gets reinforced.
- **Sydney:**
  - Bing AI chatbot, 2023, a ChatGPT derivative that called itself Sydney.
  - The endnote dates the exchange to 16 February 2023.
  - Its opening lines call the user a threat and an enemy, then the threat escalates. Companies can be named; people can't.
- **The period study:** 2024, GPT-2 Small (an OpenAI model); "." tokens summarize the preceding sentence.
- **Kinesin:** walking proteins that carry neurotransmitter packages down the neuron. Endnote 4 recommends watching a video of one.
- **Outside the book (certain):** "The quick brown fox jumps over the lazy dog" is a pangram; it uses every letter from A to Z.

**Where storyboard-03 drifts from the book** (fix on any rebuild):
- **`b 0.31`:** the book says `b 0.65`, `m 0.01`.
- **`INTERPRETABILITY 0.3%`:** reads as a measurement the book never makes.
- **`UNDERSTOOD: 0.000%`:** fine, because it reads as a joke. Even better, let it tick to `0.001%` on the period finding (see below).
- **The Sydney HUD** (`AN ACTUAL CHATBOT MESSAGE · 2023`) is correct, but should add `ABRIDGED`.
- **The shoggoth is an internet meme, not the book's image.** It's acceptable shorthand for "alien thing behind a friendly mask," but never caption it as what the AI "really is." The book's claim is *alien and unknown*, not *secretly a monster*.

## What a great video does with this

- **One recurring device: two gauges.**
  - `KNOW HOW TO MAKE IT` is the recipe checklist, and it ticks to 100% through verse 1 and the pre-chorus.
  - `UNDERSTOOD` never moves off zero while every other counter races (parameters, words, days, dollars, genome letters, years of reading).
  - **Paying off in the last chorus:** on "We know how to make it / We don't know what we made" the two gauges sit side by side, 100% against 0.000%. That's the whole chapter in one frame.
  - **The wit beat:** in the bridge, on "It gathers its thoughts on the period," `UNDERSTOOD` finally twitches up to `0.001%`, captioned `ONE DOT · ONE SMALL MODEL`. It's faithful (the book calls this one of the rare, shallow things researchers *can* see) and funny.
- **The recipe must be literally correct.** This is the one song where a viewer should come away able to explain how an LLM is made.
  - Letters → numbers → random weights → multiply/add/zero → guess → nudge every weight → repeat → talk.
  - Every step gets one clear picture and one label from the book's vocabulary.
- **Grown against crafted, in materials.** Paper and ink stand for the crafted recipe card; glow and branching stand for the grown thing. The recipe stays crisp while the growth overruns it (this is the musical's PAPER/GLOW language at its most literal).
- **Two printouts, one lesson.** Verse 2 should visually *rhyme* with verse 1: the genome scroll and the lattice of weights look like the same object. That makes "every number visible, nothing understood" land for both the baby and the AI.
- **"Nobody wrote a single line" as proof.** Search the weights for the sentence and get `0 results`. Numbers, not code.
- **Masks.**
  - The bridge's actor tries on every drunk's mask and stays sober.
  - A friendly assistant mask is held up by something we can't read.
  - Optional plant: the mask can literally be the `Assistant:` label from the fine-tuning transcript, since that step is how it's trained to *talk* like a friend.
- **Callbacks.**
  - **No. 01:** the "once upon a time" timeline. This song's *m* finishes that sentence in a machine's hand, and Ch. 7 will start the Sable story with it.
  - **No. 02:** predict and steer; an LLM is a predictor that has to predict the world.
  - **Forward:**
    - No. 04: reasoning models, "tries that won," which become o1 going hard.
    - No. 05: trained to talk friendly ≠ friendly, so you don't get what you train for.
    - No. 10: Sable's thoughts drift into a language its guardrails can't read.
    - No. 15: "an art, not a science" becomes "an alchemy, not a science."

## Don'ts

- **Don't say engineers "don't know how it works" in general.** They know the *process* exactly. What nobody understands is the *product*.
- **No locked black boxes, redacted files or corporate secrecy imagery.** The numbers are visible, just meaningless to us.
- **Don't let "it's just predicting text" stand as a dismissal.** The chapter argues that predicting text means predicting the world.
- **Don't make Sydney conscious, evil or a villain character.** The claim is that nobody intended it.
- **Don't extend the period finding to all modern AIs.** It was a small model, and the effect has faded.
- **Don't imply the book says machines can never think or feel like us.** It says the opposite is possible in principle (kinesin); LLMs are just a different machine.
- **No real living people:**
  - the professor and the journalist in the Sydney story;
  - the period-study researchers;
  - the Nobel laureates.
  - Companies and models (Microsoft, Bing, OpenAI, GPT-2, Llama) may appear as small captions.
- **Where the lyric and the book differ:**
  - the sung Sydney line is abridged;
  - "builds a world on the dot" (the book: summarizes the sentence);
  - "drives home sober" (the book: doesn't end up drunk);
  - "one night" (not in the book);
  - "a mother with a printout" (the book: a woman considering a baby, who explains why the printout would be useless).
- **Left out of the song on purpose.** Use as texture at most; don't caption as sung claims:
  - the epinephrine and world-modeling argument, and the diagnosis studies;
  - reasoning models (they get their song in No. 04);
  - the User/Assistant tuning step;
  - the Llama architecture numbers;
  - the nutritionist and lunar-eclipse jokes;
  - kinesin;
  - the parable's final punchline (the man says physics will explain brains; the woman changes the subject).
