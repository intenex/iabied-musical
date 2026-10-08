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

@set lamp on ~
@do FELIX stand ~
FELIX: No. I've listened all night. Now you listen to me.
JUNE: Okay.
FELIX: That was one story. Every big technology was dangerous. Planes crashed. Bridges fell. And we learned. We tested. We fixed it. That's engineering.
JUNE: You're right. That's exactly how engineering works.
FELIX: Thank you.
JUNE: That's the problem.
FELIX: How is that a—
JUNE: Every test you run, you run *before*. While it's too weak to hurt us. You fix what you can see. Then one day it's smart enough to win. That's *after*. Whatever you missed, you missed.
FELIX: We'll get warnings. Small disasters, before the big one.
JUNE: Maybe. Honestly, that's the book's thinnest page. But the one you have to catch is the first one smart enough to hide.

? side ai-checks-ai "Can't we have AI check the AI?"
FELIX: Then AI checks AI. Each one checks the next.
JUNE: That's the labs' actual plan. A dumb checker can't catch a smart liar. And a smart checker is the thing you couldn't trust in the first place.
FELIX: Turtles all the way up.
JUNE: And one try at the whole stack.
?end

FELIX: So it has to...
JUNE: Work the first time. Hard things only work the first time when somebody understands them all the way down. Nobody understands this.
(FELIX looks at his glass. The ice cube is gone. Just water.)
@do FELIX hold glass
@do FELIX look glass 3
FELIX: [quietly] It melted.
JUNE: Easy call.
@beat 0.8
@do FELIX drop glass ~
FELIX: One try.
JUNE: One.
