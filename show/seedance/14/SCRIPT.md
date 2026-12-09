# book-14 "The Kettle" in Seedance: script v2

The master script is `show/book/14-the-kettle.md` (the voiced radio play). This is the version the Seedance shots in `shots.json` speak. As with the earlier scenes, `show/book/` stays as it is until the user agrees the new version.

The side question (`? side warning`, "Didn't we already get a warning?") is its own film (`book-14~warning`) and is not part of this scene. It opens where the master has it: after June's "So, tea." and before she sits down with the power plant.

## What changed from the master script, and why

The master's shape stays. June puts the kettle on, and Felix bargains: go slow, watch every gauge, stop when it gets weird. Then the tea joke. June tells of a power plant where everybody wanted to be careful; Felix names it and blames the operators; June: "And it couldn't even think." The kettle begins to hiss on "April. Nineteen eighty-six.", which hands off to the song. It plants the kettle for the song's last line ("as safe as a teakettle") and for book-15, which opens on the kettle shrieking.

Five lines change, so that a viewer who lands on this scene follows each step, and the model can say every line cleanly:

1. **"One try. Fine." becomes "Fine. Say we only get one try at a safe AI."** "One try" was book-13's last word. A newcomer needs the premise said once: one try at what?
   - Book source: ch. 10, "Humanity only gets one shot at the real test."
   - "Safe AI" also tells the viewer what "it" is in Felix's next line.
2. **"A power plant" becomes "a nuclear power plant", and "Everybody." gets its proof: "Everybody. Even the people standing right next to it."** The viewer should guess the story before Felix names it.
   - "Even the people standing right next to it" makes "everybody wanted to be careful" concrete: the crew's own lives were at stake.
   - Book source: ch. 10. The leaders "did not want nuclear disasters", the engineers feared for their careers, and the operating crew's "lives were on the line".
3. **"Under pressure, on a machine that ran away faster than anyone could react." becomes two plain sentences: "Partly. They were under pressure." / "And when it went wrong, it went faster than anyone could stop it."**
   - "Ran away" is reactor talk.
   - "Faster than anyone could stop it" answers Felix's own plan, "the second it gets weird, we stop", in his own word.
   - Book source: ch. 10. The test had been aborted three times, so a fourth failure "would have been embarrassing". The emergency rods took about eighteen seconds, a defence built on the assumption that events would stay slow. The operators "had never seen the reactor change that fast".
4. **"And this one can." becomes "And an AI can."** "This one" pointed at a machine the viewer has to supply. Felix says it, so he draws the conclusion himself.
   - Book source: ch. 10's lessons. Overheating reactors don't intelligently redesign themselves, or try "to fool the operators"; an artificial mind could.
5. **Felix's tired laugh on "It's five in the morning." becomes "incredulous, amused".** The user found the model's laughs unnatural (2026-12-09). A smile carries the joke.

Kept on purpose:
- "Tea?" / "It's five in the morning." / "So, tea." (the breath before the story, and why the kettle is on).
- "Chernobyl? That was bad operators. They broke the rules!" June's "Partly." is fair to the book, which says the crew raised all but eight control rods against a rule of fifteen. It also says they were under pressure, on a machine whose design had traps nobody had noticed.
- "April. Nineteen eighty-six." The song's first words are the date and "Chernobyl, Reactor Four", so the scene hands it the date. The year is written out in words so the model says it as a year.

**Staging.** June starts at the stove (screen left, behind her chair, where `kitchen-tonight` has it): she fills the kettle, lights the flame, and listens with her back half turned. On "So, tea." she comes to the table and sits. Felix stays seated, screen right, the whole scene. The kettle's first hiss is seen and heard behind June in the w07 two-shot and June's close-up, so the scene needs no insert.

**Length:** about 85 words plus the beats, about 55 s (the master is shorter, about 40 s), in 7 windows.

## Script v2

```
(4:53 a.m. JUNE fills the teal kettle and sets it on the stove. FELIX sits at the table: the offer letter, two mugs,
 her box (the fleece vest on top), his tall glass of plain water; the ice cube is long gone.)
w01  FELIX: [tired, bargaining] Fine. Say we only get one try at a safe AI.
w02  FELIX: [rallying, careful] Then we go slow. We watch every gauge, and the second it gets weird, we stop.
w03  JUNE:  [tired, lightly] Tea?
     FELIX: [incredulous, amused] It's five in the morning.
     JUNE:  [deadpan] So, tea.
   ? side warning "Didn't we already get a warning?"   (the side film, unchanged)
(JUNE sits across from him.)
w04  JUNE:  [quiet, storytelling] There was a nuclear power plant where everybody wanted to be careful.
            [pointed, soft] Everybody. Even the people standing right next to it.
w05  FELIX: [quick, defensive] Chernobyl? [insistent, hushed] That was bad operators. They broke the rules!
     JUNE:  [fair, tired] Partly. They were under pressure.
w06  JUNE:  [quiet] And when it went wrong, it went faster than anyone could stop it. [pointed, soft] And it couldn't even think.
w07  FELIX: [quietly, dread sinking in] And an AI can.
(The kettle begins, very faintly, to hiss. FELIX looks at it.)
     JUNE:  [hushed, slow] April. [softly] Nineteen eighty-six.
-> No. 14 Prompt Critical: "April twenty-sixth, nineteen eighty-six. Chernobyl, Reactor Four."
```

If the user agrees, `show/book/14-the-kettle.md` gets these changes and is re-voiced and re-timed (phase 1 of `docs/progress/seedance.md`).
