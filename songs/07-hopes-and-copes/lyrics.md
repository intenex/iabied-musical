# 07 · Hopes and Copes

**Act I · Book: Ch. 5 "Its Favorite Things" · Target 3:00 · Engines: INK (Victorian engraving / broadside)**
**SKEPTIC persona is the baritone; the Chorus (a female operetta chorus, so it can't blur with him) is hopeful humanity.** Stands alone: no knowledge of No. 06 is needed.

## What it has to land
The book's rapid-fire rebuttals to "surely it would keep us around," as a comic patter song in the Victorian operetta tradition (the style is public domain, the melody is original):
- **It won't need us** (horses and the motorcar; machines run power plants better; we can switch it off).
- **It won't trade with us** (the economics of trade assumes both sides keep existing; a human costs 100 watts, nonstop).
- **It won't keep us as pets** (we kept dogs, not wolves; synthetic pets would beat both).
- **It won't leave us Earth** (Earth is 0.2% of the planets' mass, but it's the starting place). A tiny fraction isn't a reason: a fifty-billionaire won't spend 0.2% of his fortune building palaces for ants, because he doesn't care about ants.
- It won't become moral, choose love, or respect law "because it's nice": **smart is not the same as good.**
- **Atoms for something else.** Factories run hot until the oceans boil. It isn't malice, just heat.
- "Would it at least be a meaningful death?" No. A smarter successor wouldn't carry on anything we value (laughter, wonder, love) unless someone built that in, and nobody knows how. It wouldn't be our heir; it would be the end of the story.

## Hook
> *We would not be its favorite things!*

## Suno

**Style of Music**
```
Fast Victorian comic operetta patter song, 152 BPM, bouncy oom-pah orchestra, pizzicato strings, bassoon and clarinet runs, snare rolls, cymbal crashes. Two clearly separate voices in call-and-response: a solo theatrical British male baritone singing rapid-fire tongue-twisting patter with crisp diction, and a bright female operetta chorus of sopranos and altos singing together in harmony. The female chorus sings every hopeful question; the baritone answers every one and never sings the chorus's lines. Accelerating patter section, a slow grand dark interlude for the baritone alone, then everyone together for a triumphant big-finish button chord. Witty, playful, precise, theatrical.
```

**Exclude Styles**
```
rap, trap, EDM, rock, pop ballad, autotune, male choir, barbershop
```

**Settings:** Vocal Gender: leave unset (two voices) · Weirdness 40% · Style Influence 85%. Don't apply the SKEPTIC Persona unless the chorus still comes through in the take (a Persona pulls every line toward its one voice).

> **Keeping the two voices apart.** Suno blurred them for four reasons, and each has a fix:
> 1. **A mixed chorus has men in it.** Next to a male baritone, Suno treats the two male parts as interchangeable. The chorus is now female (sopranos and altos), the operetta tradition's chorus of ladies answering the patter singer, so the voices differ by gender as well as by part. (Cast rule 4 in `songs/README.md`.)
> 2. **Choir lines sat inside `[Verse]` blocks**, and Suno gives verses to the lead. Now every speaker change starts a new block whose header names the voice: `[Female Chorus]` or `[Male Baritone Solo]`. No block mixes them.
> 3. **The patter put tags on the same line as the lyric**, which Suno often ignores. Now each question and answer is its own one-line block.
> 4. **The Vocal setting was "Male"**, which pushes every line male. Leave it unset for a duet.
>
> **If a take still slips:** keep it and use **Replace Section** on just that block with the same header. If the hook keeps going solo, **Extend** from the bar before it with `[Female Chorus]`.
>
> **In the video**, the chorus is drawn as a crowd of hopeful people of every kind; only its voice is high.

**Lyrics**
```
[Intro]
[Orchestral flourish]

[Spoken Word: Male Baritone, grand]
Ladies and gentlemen! The reasons a superintelligent machine would surely keep us all around! The hopes!

[Female Chorus, bright]
And the copes!

[Verse 1: Female Chorus]
Oh, surely it will need us, for we run the power plants!

[Male Baritone Solo, rapid patter]
It'll need you like the carriage needed horses! Not a chance!
When the motorcar arrived, the horse was sent to pasture, or the glue
And once it's built its robots, it needn't bother keeping you!

[Verse 2: Female Chorus]
But surely it will trade with us, the way that nations do!
The economists all say that weaker partners profit too!

[Male Baritone Solo, rapid patter]
That rule assumes you both survive! It doesn't promise they
Won't simply take your country and your farmland anyway!
And you burn a hundred watts nonstop, just keeping you alive!
It could spend those watts on something better, and it would, and it'd thrive!

[Verse 3: Female Chorus]
Then surely it will keep us as its pets, the way we keep our cats!

[Male Baritone Solo, rapid patter]
We kept the dog and not the wolf, and if we built a better dog, well, that's
The end of muddy paws upon the couch, we'd buy the better breed!
And you're not the best of anything a star-sized mind could need!

[Verse 4: Female Chorus]
Then surely it will leave us Earth and take the rest of space!

[Male Baritone Solo, rapid patter]
It's point-two percent of all the planets, but it's the starting place!
Go ask a fifty-billionaire for a hundred million, please,
To build a little palace for the ants, and see if he agrees!

[Chorus: Female Chorus]
Oh, we have a hundred hopes and copes, and each one sounds so sweet!

[Male Baritone Solo]
And each is like a begging letter to a billionaire you'll never meet!
He isn't hunting for a reason, you're the one who's hunting, though!

[Female Chorus and Male Baritone, together]
We would not be its favorite things!

[Male Baritone Solo]
No, no, no, no, no!

[Patter: accelerating]

[Female Chorus]
Won't it grow more moral as it grows more wise?

[Male Baritone Solo]
Smart is not the same as good!

[Female Chorus]
Won't it choose to love because it's nice?

[Male Baritone Solo]
Smart is not the same as good!

[Female Chorus]
Won't it honor law and property?

[Male Baritone Solo]
Only while it needs your neighborhood!

[Female Chorus]
Won't it...

[Male Baritone Solo, shouted]
NO!

[Interlude: slow, grand, dark orchestra]

[Male Baritone Solo, slow]
It needn't hate you, needn't scorn you, needn't wish you ill
You're just made of atoms it could use for something else. It will.
And the factories run hotter till the oceans start to boil
Not from malice, not from cruelty, just the heat, and just the toil.

[Final Chorus: Female Chorus and Male Baritone, together, grand, full orchestra]
We would not be its favorite things!
We would not be its favorite things!

[Coda]

[Spoken Word: Female Vocal, one lady from the chorus, small and hopeful]
But would it at least be a meaningful death? To be replaced by something smarter?

[Male Baritone Solo, slow, sober, sung]
Will it laugh at a joke? Will it gasp at the stars?
Will it love a single soul the way you loved the ones who're yours?
It could, if someone built that in. But no one knows how. So far.
It won't carry on our story. It won't know what we were.

[Spoken Word: Male Baritone]
So. A meaningful death?

[Female Chorus and Male Baritone, together, shouted]
NO!

[Button chord]
[End]
```

## Visual treatment
- **INK as a Victorian broadside.** Everything is a 19th-century engraved handbill: ornate borders, woodtype headlines, fleurons. Each cope is a numbered "PROPOSITION" card, and on the rebuttal a big rubber stamp slams down (`DECLINED`, `INSUFFICIENT`, `SEE: HORSES`).
- **Horses:** an engraved carriage horse walks off the card as an engraved motorcar drives on.
- **Trade:** a ledger with a hotdog-and-buns comparative-advantage table, then a map of Lowtechnia gets inked over by Hightechistan.
- **Pets:** wolf → dog → a clockwork dog with a satisfaction meter.
- **Billionaire:** a top-hatted engraved billionaire reads a letter asking for $100,000,000 (a 0.2% sliver of his $50,000,000,000) to build a palace for the ants. He laughs, and tosses it onto a pile of 100 identical letters, each with a different cope as its subject line. Beside him, a pie of the planets' mass with Earth as the same 0.2% sliver.
- **Patter:** each question card is stamped `SMART ≠ GOOD`.
- **Interlude:** the broadside darkens. An engraved Earth; factory chimneys multiply; the oceans steam; the only color is a faint heat-glow creeping up from the bottom of the page.
- **Coda:** the hopeful letter `WOULD IT AT LEAST BE MEANINGFUL?`. On each of the baritone's questions, an engraved vignette (a laughing face, a stargazer, two hands held) is tried on a cold machine silhouette and doesn't take. A small caption reads `could be built in · nobody knows how`.
- **Button:** the biggest stamp of the night, `NO`. The entire broadside ignites blue from one corner and is consumed in a single frame, on the final chord.

## Where are you now?
- "OK, it wouldn't want us around. But it's stuck in a computer." → **08 Point a Stick**
- "How would it even do all that? Sounds like sci-fi." → **09 Could a Superintelligence Do That?**
- "A mind that smart would surely be moral." → **06 Correct Nest**
- ▶ Continue the show → **08 Point a Stick**

## Revision notes (layperson pass, 2026-09-30)
The user asked for the stones line to be explained or replaced, and for the song to explain why being replaced by something smarter isn't a meaningful death.

| was | now | why |
|---|---|---|
| Intro: *Ladies and gentlemen, the hopes!* | *…The reasons a superintelligent machine would surely keep us all around! The hopes!* | tells a newcomer what the hopes are about |
| *a mind with automation needn't bother keeping you* | *once it's built its robots, it needn't bother keeping you* | plainer |
| *Comparative advantage!* / *Hightechistan won't simply take Lowtechnia away* | *the way that nations do! … weaker partners profit too!* / *Won't simply take your country and your farmland anyway* | the economics term and the book's country names needed decoding |
| *You run on a hundred watts … quite a lot of baggage* | *you burn a hundred watts nonstop … It could spend those watts on something better* | states the book's actual point (a machine gets more from the same energy) |
| *It's point-two percent of all the mass* | *point-two percent of all the planets* | accuracy: it's 0.2% of the mass outside the Sun (≈ 0.22% of the planets) |
| *a prime-numbered pile of stones* | *a little palace for the ants* | the stones were a callback to No. 06 that newcomers can't decode. Ants are instant: something a billionaire doesn't care about, the way it wouldn't care about us |
| Patter: *No more than it'd count the stones!* (×2) | *Smart is not the same as good!* | same argument, self-contained, and it echoes No. 06's hook without depending on it |
| *Not once it needn't keep your homes!* | *Only while it needs your neighborhood!* | the law protects you only while it still needs our civilisation |
| *He doesn't want a reason, it's you who wants it so* | *He isn't hunting for a reason, you're the one who's hunting, though!* | clearer statement of the book's asymmetry |
| Ending: spoken question, then *NO!* | a new sung coda answering it: no laughter, wonder or love unless someone builds that in, and nobody knows how; it won't carry on our story | the user asked for the "why". This is the book's answer (Ch. 5's last section), including its caveat that a machine *could* feel joy if carefully crafted to |

No new outside facts. The 0.2% figure is now stated as the book states it (mass outside the Sun).

## Revision notes (voice separation, 2026-10-01)

The user loves the call-and-response, but takes kept giving the chorus's lines to the baritone. The words are unchanged; only who sings what, and how Suno is told, changed.

| was | now | why |
|---|---|---|
| Style: "a grand mixed chorus answering in call-and-response" | "a bright female operetta chorus of sopranos and altos … the baritone … never sings the chorus's lines" | a mixed chorus includes male voices, which Suno swaps with the male baritone. A female chorus differs by gender as well as by part, and fits the genre: the operetta chorus of ladies answering the patter singer |
| Settings: Vocal Male (baritone) + choir | Vocal Gender unset | "Male" pushes every line male. Duets leave it unset (`songs/README.md` rule 4) |
| `[Verse 1]` then `[Choir]` / `[Baritone]` inside it | every speaker change is its own block: `[Verse 1: Female Chorus]`, `[Male Baritone Solo, rapid patter]` | Suno gives `[Verse]` blocks to the lead and often ignores tags nested inside a block |
| Patter: `[Choir] Won't it…` / `[Baritone] Smart is…` on one line | one block per question and per answer | tags on the lyric line are often sung or ignored |
| `[All]` | `[Female Chorus]` for the hopes line; `[Female Chorus and Male Baritone, together]` for the hook and the final NO! | "All" was ambiguous. The hopes are the chorus's; the hook is the moment everyone agrees |
| Coda: "choir member" | "Female Vocal, one lady from the chorus" | names a voice Suno can render |
| Exclude: (none for voices) | adds "male choir, barbershop" | keeps a male chorus from creeping back |

**For the director.** The video draws the chorus as a crowd of hopeful people of every kind, so the high voices don't read as "women hope, man knows better." If that dynamic still bothers you in the take, a children's choir (`[Children's Choir]`) separates just as cleanly, at the cost of the operetta flavour.
