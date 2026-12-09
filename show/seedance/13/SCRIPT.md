# book-13 "The Engineer" in Seedance: script v2

The master script is `show/book/13-first-try.md` (the voiced radio play). This is the version the Seedance shots in `shots.json` speak. As with the earlier scenes, `show/book/` stays as it is until the user agrees the new version.

The side question (`? side ai-checks-ai`, "Can't we have AI check the AI?") is its own film (`book-13~ai-checks-ai`) and is not part of this scene. It opens where the master has it: after June's "...smart enough not to warn you." and before Felix's "So it has to...".

## What changed from the master script, and why

The master's shape stays. June turns the lamp back on, and Felix stands up to make the engineer's case. June agrees with him, then turns it around with before and after. Felix answers with warnings, and June concedes one point. "It has to work the first time" follows, then the melted ice cube, and the handoff "One try." / "One." into the song's count-in.

Eight lines change, so that someone who lands on this scene (no book, no earlier scenes, no technical background) follows each step, and so that the model can say every line cleanly.

1. **"That was one story." becomes "I've listened to your scary stories all night. Now you listen to an engineer."**
   - "One story" points back at the Sable story in songs 11 and 12, which a newcomer hasn't heard. "Scary stories all night" tells them June has been warning him for hours.
   - "An engineer" sets up who Felix is: the whole scene is his profession's best argument.
2. **"How is that a—" becomes "How is that the problem?"** A line cut off by the other speaker, inside one clip, comes out garbled. A whole question keeps the beat.
3. **Before is defined in the same breath: "Every test you run on an AI, you run while it's too weak to hurt us. That's before."** The master's "you run *before*" left "before what?" hanging for a sentence. Book source: ch. 10's opening. Before, the AI is too weak to kill us, "nor capable enough to resist our attempts to change its goals". Ideas "can only be tested before the gap."
4. **After says why nothing can be fixed: "Then one day it's smart enough to stop you. That's after."** The master's "smart enough to win" doesn't say what it wins. "Stop you" follows straight on from "You fix what you can see", so the viewer hears that after means no more fixing. Book source: ch. 10. After, every safety fix "must already be in place and working", because the AI can no longer be corrected.
5. **"Honestly, that's the book's thinnest page." becomes "Maybe. Honestly, I can't rule that out."**
   - A newcomer doesn't know June means a book. The honest concession stays.
   - Book source: ch. 13 grants that a grand warning sign is possible. It adds that humanity "might not get much more warning than it already has", or that nothing much changes after one.
6. **"The first one smart enough to hide" becomes "But the AI you really have to catch is the first one smart enough not to warn you."** "Hide" what? Tying the line to Felix's own word, "warnings", makes it a clean turn.
   - Book source: ch. 13, a superintelligence "wouldn't give us a fair warning".
   - Ch. 12: nobody knows the point at which an AI sees a reason to "fake a test and pretend to be less capable".
7. **"Nobody understands this." becomes "Nobody understands what's inside these AIs. Not even the people who build them."** "This" was vague, and the second sentence lands on the man about to help build them. Book source: ch. 10. AI is "grown, not crafted", and of the complications inside it, "nobody knows them". The same idea is in ch. 2.
8. **"Easy call." gets its meaning: "You knew it would. Easy call."**
   - For a viewer who saw the Prologue, it pays off June's question there ("Your ice cube. Will it melt?").
   - For a newcomer, "You knew it would" says what an easy call is: you can't say when the ice cube goes, but you always knew how it ends. That is the book's introduction, "Hard Calls and Easy Calls".

Kept on purpose:
- "Every big technology was dangerous. Planes crashed. Bridges fell." The book's own example is the inventors who jumped off hilltops before the Wright brothers (ch. 10), and the song's verse 1 sings bridges and planes.
- June's "You're right. That's exactly how engineering works." / "That's the problem." The book is on engineering's side: those curses can be "matched and even bested by human ingenuity" (ch. 10). The trouble is only that this problem gives no second try.
- "Hard things only work the first time when somebody understands them all the way down." Ch. 10 makes both halves of the point. Probes fail despite "engineers who understand all the governing principles", and Fermi knew exactly where the critical line was before he built his reactor.
- "One try." / "One." This is the handoff into the count-in.

**Staging.** As in the master, the kitchen is dark at first (book-12 ends with the lamp off). June, seated, pulls the pendant lamp's cord. Felix stands and stays standing at his side of the table, leaning on it, until "So it has to...", when he sinks back into his chair. There are no inserts. The ice cube's payoff is a two-shot with his glass in the foreground: he looks into it, and it's just water.

**Length:** about 160 words plus the beats, about 80 s, in 10 windows.

## Script v2

```
(4:31 a.m. The kitchen is dark, lit only by the city's blue glow. JUNE, seated, pulls the pendant lamp's cord: warm
 light. FELIX gets to his feet: some fight back in him. On the table: the offer letter, her mug, her box (the fleece
 vest on top), his tall glass: plain water now; the Prologue's ice cube has melted away.)
w01  FELIX: [determined, hushed] No. I've listened to your scary stories all night. [firm] Now you listen to an engineer.
     JUNE:  [a little surprised, open] Okay.
w02  FELIX: [steady, building] Every big technology was dangerous. Planes crashed. Bridges fell.
            [passionate] And we learned. We tested. We fixed it. [proud] That's engineering.
w03  JUNE:  [sincere, gentle] You're right. That's exactly how engineering works.
     FELIX: [relieved, a little triumphant] Thank you.
     JUNE:  [quiet, heavy] That's the problem.
     FELIX: [thrown] How is that the problem?
w04  JUNE:  [intense, quiet] Every test you run on an AI, you run while it's too weak to hurt us. [pointed] That's before.
w05  JUNE:  You fix what you can see. [slower, grim] Then one day it's smart enough to stop you. That's after.
            [hushed, final] Whatever you missed, you missed.
w06  FELIX: [quick, hopeful] We'll get warnings. Small disasters, before the big one.
     JUNE:  [honest, conceding] Maybe. Honestly, I can't rule that out.
w07  JUNE:  [quiet, uneasy] But the AI you really have to catch is the first one smart enough not to warn you.
   ? side ai-checks-ai "Can't we have AI check the AI?"   (the side film, unchanged)
     FELIX: [slowing down, uneasy; he sits] So it has to...
w08  JUNE:  [quiet, steady] Work the first time.
            Hard things only work the first time when somebody understands them all the way down.
w09  JUNE:  [hushed, scared] Nobody understands what's inside these AIs. [softer] Not even the people who build them.
(FELIX looks at his glass. The ice cube is gone. Just water.)
w10  FELIX: [quietly, almost to himself] It melted.
     JUNE:  [softly, sad] You knew it would. Easy call.
     FELIX: [hushed, defeated] One try.
     JUNE:  [barely above a whisper] One.
-> No. 13 First Try: the count-in, "One! Two! One, two, three, four!"
```

If the user agrees, `show/book/13-first-try.md` gets these changes and is re-voiced and re-timed (phase 1 of `docs/progress/seedance.md`).
