---
title: The Engineer
clock: 4:31 AM
set: kitchen
act: act3
after: the-world-doesnt-end-when-you-die
before: first-try
underscore: first-try 4
ambience: a quiet apartment kitchen late at night, a soft refrigerator hum, very faint distant city traffic
---
<!-- Opens Act III: the fight back. June turns the lamp back on. Felix's best objection, the engineer's and the experts' (test, learn, fix; warnings come before disasters). Sets up: BEFORE (too weak to hurt us, every test happens here) and AFTER (smart enough to win, nothing can be fixed), so it has to work the first time; hard things only work first time when someone understands them all the way down. June concedes the warning-shot point is the book's thinnest page. Pays off the ice cube: melted, an easy call. Hands off to the film's count-in "One! Two!" -->

@set lamp off
@do JUNE sit chair-june
@do FELIX sit chair-felix
@set icecube 0
(4:31 a.m. JUNE switches the lamp back on. FELIX stands. Some fight back in him: he's an engineer, and he has an argument.)

@beat 0.4
@do JUNE go lamp-switch 2.4
@do JUNE switch lamp on
@do FELIX stand ~
FELIX: [determined, fired up, keeping his voice down] No. I've listened all night. [firm] Now you listen to me.
@do JUNE sit chair-june ~
JUNE: [a little surprised, open] Okay.
FELIX: [steady, building] That was one story. Every big technology was dangerous. Planes crashed. Bridges fell. [passionate] And we learned. We tested. We fixed it. [proud, certain] That's engineering.
JUNE: [sincere, gentle] You're right. That's exactly how engineering works.
FELIX: [relieved, a little triumphant] Thank you.
JUNE: [quiet, heavy] That's the problem.
FELIX: [thrown, exasperated] How is that a—
JUNE: [intense, quiet, quick] Every test you run, you run *before*. While it's too weak to hurt us. You fix what you can see. [slower, grim] Then one day it's smart enough to win. That's *after*. [hushed, final] Whatever you missed, you missed.
FELIX: [quick, insisting, hopeful] We'll get warnings. Small disasters, before the big one.
JUNE: [honest, conceding] Maybe. Honestly, that's the book's thinnest page. [quiet, uneasy] But the one you have to catch is the first one smart enough to hide.

? side ai-checks-ai "Can't we have AI check the AI?"
FELIX: [quick, an engineer's fix] Then AI checks AI. Each one checks the next.
JUNE: [tired, dry] That's the labs' actual plan. [serious] A dumb checker can't catch a smart liar. [quiet] And a smart checker is the thing you couldn't trust in the first place.
FELIX: [a tired half-laugh] Turtles all the way up.
JUNE: [quiet, grim] And one try at the whole stack.
?end

FELIX: [slowing down, uneasy] So it has to...
@do FELIX sit chair-felix ~
JUNE: [quiet, steady] Work the first time. Hard things only work the first time when somebody understands them all the way down. [hushed, scared] Nobody understands this.
@shot now single FELIX
(FELIX looks at his glass. The ice cube is gone. Just water.)
@do FELIX hold glass
@do FELIX look glass 3
@beat 1.2
FELIX: [quietly, almost to himself] It melted.
JUNE: [softly, sad] Easy call.
@beat 0.8
@do FELIX drop glass ~
@shot port two FELIX
FELIX: [hushed, defeated] One try.
@shot port two JUNE
JUNE: [barely above a whisper] One.
