# Storyboard · No. 13 "First Try" (Cinema, video id `try-3d`)

**Read first:**
- `CLAUDE.md`, all five standing directives
- `docs/08-quality-bar.md` and its frames in `docs/img/bar/`; `docs/15-style-fidelity.md` and its frames in `ref/styles/`
- `docs/07-cinema.md`, `docs/09-lyrics.md`, `docs/11-editing.md`, `docs/14-builder-brief.md`
- the brief `docs/book/13-first-try.md`: its argument, line table, checked facts and **Don'ts** all apply. The take sings `songs/13-first-try/lyrics.md` / `src/videos/first-try/score.ts`, which differs from the brief's draft in a few lines (below).
- **The book:** `ref/book/chapters/10-a-cursed-problem.md`, read in full (the whole song comes from it), plus the Ch. 10 endnotes in `99-notes.md`.

**Take:** `songs/13-first-try/audio/take1.m4a`: explosive pop-punk arena rock at about 165.4 BPM, 3:00 (the song ends about 2:56). Palm-muted power chords, blistering drums, gang shouts, a half-time breakdown with crashing cymbals, an a cappella shouted line, then a double-time final chorus.
- **Voices:** THE NARRATOR sings every lead line (`lead`); the gang shouts the count-in, "There goes the line home!", "And they still fell!" and the a cappella "NOBODY SHOULD BE ALLOWED TO TRY!" (`choir`); the "(First try!)" echoes are `backing`.
- **Timing: aligned** (`public/timing/first-try.json`; QA in `docs/progress/13-first-try.md`). Every time below is an aligned word start; hits key to sung words by text. **The take sings the tag "Nobody gets a second try!" three times at the end of ch1 (48.46, 52.08, 55.30) and twice in the final (163.66, 170.28)**; the score has every repeat. After the final's first tag comes a scat ("da da da"), which isn't lyric words and isn't shown.

## The idea

**Everything in the song gets sorted by one red line.** The film lives on an engineer's squared notebook page, and the page's red margin line is **THE GAP**: `BEFORE` on the left, `AFTER` on the right. On the left, things break, get fixed and get tried again; a `TRIES` counter spins (`TRY 1 … 2 … 37 … 4,000`). On the right, the counter is fixed at `TRY 1 OF 1`, and a hand that reaches across comes back empty. Every image in the song, bridges, planes, probes, login screens, rules for an AI, lands on one side of that line. The book's opening paragraph is the whole film: ideas can only be tested before the gap, and they have to work after it, on the first try.

- **It's punk because the book shouts.** The song is pop-punk and the chapter is the one place the authors raise their voice. So the notebook page gets **photocopied into a punk zine**: in every chorus a copier's light bar sweeps the page and the lab notes come out as high-contrast xerox with ransom-note cut letters, red marker and gaffer tape. The joke: a photocopier is a machine for second tries (`COPIES: ∞`) and it only works on the left of the line.
- **The deadpan anchor: the TRIES counters.** Two mechanical counters, one on each side of the red line, always in shot somewhere: the left one ticking with every retry, the right one stuck at `TRY 1 OF 1`. They're how a layperson keeps score.
- **The mapping is said out loud.** Small typed captions say what each example is and how it maps to AI. A first-time viewer must leave able to say:
  1. Engineers normally learn by failing and fixing (bridges fell, early fliers crashed). That loop needs survivors.
  2. With a superintelligent AI there's a before (it's weak; we can test and fix it) and an after (it's smarter than us; it can't be corrected). Every safety test happens before. Only after counts.
  3. Space probes show the problem: once launched they're out of reach, and the best teams in the world still lost them to tiny mistakes, even the antenna meant to fix things from Earth. And probes are built by people who understand every part. AI is grown; nobody understands its parts.
  4. Computer security shows the other problem: a smart attacker finds the one input in 18 billion billion that breaks a login screen. Every rule we give an AI ("don't get smarter", "wait for humans") is a login screen, and the AI is the smart thing searching it. In 2026 AI agents in a sealed test found an unknown hole and got out.
  5. So AI has all the curses at once, and the book, which usually avoids shouting, shouts: NOBODY SHOULD BE ALLOWED TO TRY.

## The look

**A real engineering notebook, on a real desk, under a real lamp; then the same page through a photocopier.** Built in code (directive 5): paper, ink, toner, thread, metal type, brass. The camera is a fast, handheld-feeling macro rig that rides the beat (pop-punk energy: whip pans, crash zooms on the kick, hard cuts on the snare), but every shot is composed around the red line.

### Style fidelity (the user's direction, 2026-10-02)

Read `docs/15-style-fidelity.md` and look at `ref/styles/`. Every medium must read as the real thing: material, details, type, wit. The rubric's **Style** row scores it.

- **The base medium: the engineer's notebook.** Squared paper (a pale blue 5 mm grid with heavier centimetre lines), a red margin line (THE GAP), ring-binder holes or a stitched spine, slight cockle and a coffee ring, ink from a technical pen (even line weight, a little bleed into the fibre), pencil construction lines half erased, rubber-stamp impressions (uneven ink, a doubled edge), masking tape, a page number in the corner and the notebook's own printed header (`PROJECT ____ · DATE ____ · WITNESSED BY ____`, filled in deadpan: `PROJECT: EVERYTHING · WITNESSED BY: NOBODY, IF IT GOES WRONG`).
- **The zine (the choruses):** what a photocopier does to that page: crushed blacks, toner speckle, a slight skew, the copier's light bar and its green glow, ransom-note letters cut from different typefaces, a staple, red marker scrawl, gaffer tape. The copier's own LCD: `COPIES: ∞` on the left of the line; `COPIES: 1` on the right.
- **Motivated medium switches** (each one a thing an engineer would pin to that page, rendered as that medium, never tinted):

  | where | medium | why it's motivated |
  |---|---|---|
  | v1, the bridge | **a halftone newspaper clipping** (1940): the Tacoma Narrows Bridge twisting, `NO ONE WAS KILLED · ENGINEERS LEARNED FROM IT` | history, labelled as history (the bridge is the lyric's example, not the book's) |
  | v1, the plane | **a cyanotype patent drawing** of a hang glider, Lilienthal-era (1896), its wing redrawn and re-tried in the margin | the book's hilltop jumpers: they risked only themselves, and the Wrights built on their notes |
  | v2, the four probes | **embroidered mission patches** (twill ground, satin-stitch borders, a merrowed edge, loose threads on the back), generic designs, each flipping to **a typewritten failure-report card** (carbon copy, a red stamp, the price) | the mission's own badge, then its report; never real agency insignia |
  | v2, the wrench | **a chrome wrench tumbling in space** (real 3D, starfield, sun glint) | "nobody's up there with a wrench" |
  | v3, the memory row | **letterpress**: a compositor's tray of 256 slots and a stick of 280 metal sorts (lead type, reversed letters, ink on the faces) | a buffer is a row of slots; the name is set in type, letter by letter |
  | v3, 18 billion billion | **a brass mechanical odometer** with 20 wheels | the odds, as a machine you can watch fail to get there by chance |
  | v3, 2026 | **a newspaper clipping** taped to the page: `2026 · AI AGENTS SEALED IN A TEST FIND AN UNKNOWN HOLE AND GET OUT`, with `real event · sources: OpenAI, Hugging Face` | a real case of exactly this lesson (No. 04 tells it in full) |
  | br, the trailer | **a woodcut** alchemist in a robe, floating in space beside a reactor (No. 15), a reactor gauge with a thinking needle (No. 14), a lock's pins in cutaway | the bridge is a trailer for the next two songs |
  | the break | **a constructivist poster**, white on red, the book's page going all caps | the one place the authors shout |

## Recurring devices

1. **THE PAGE AND THE GAP** (`heroes/ft-page.ts`, builder A): the notebook page as a real 3D sheet on a desk under a lamp (paper with grain, cockle, curl, the grid, the red margin line), a page-turn, ink that draws itself (technical-pen strokes along stroke lists, as No. 10's light-painting does in light), stamps that slam, tape, pinned clippings. **The red line runs across everything**: on the page, and where the camera leaves the page (into space, into a datacenter) it continues as a literal red line hanging in the world. `BEFORE` and `AFTER` are printed at its top.
2. **THE TRIES COUNTERS** (`heroes/ft-gap.ts`, builder A): two mechanical counters (stamped steel, white digits on black wheels, a tiny window), one each side of the line, with labels `TRIES` (left) and `TRY 1 OF 1` (right); the left one rolls on every retry, and can spin freely; the right one never moves. Plus **the reaching hand**: a sculpted hand (No. 02's `ay-hand.ts`) that reaches across the line and comes back empty.
3. **THE CHORUS KIT** (`heroes/ft-chorus.ts`, builder B): the photocopier pass (a light bar sweeping under glass, the page coming out as a zine), ransom-note hook letters (`FIRST TRY!` cut from different faces, stuck down on the beat), the counters' chorus choreography, `NO REWIND` as a cassette with its rewind key taped over. B uses it in ch1 and ch2, E in the final.
4. **THE UNDERSTOOD METER** (No. 03's, builder C draws it): a gauge reading `UNDERSTOOD: 100%` beside each probe ("we knew them to the bolt"), then swinging to the AI: `0.000%`.

## Ownership (five builders)

| builder | sections (aligned) | shared heroes it owns |
|---|---|---|
| **A** `ft-a` | intro (0–10.7), v1 (10.7–23.3), pre (23.3–35.7) | `ft-page.ts` (the page, the desk, the red line, pen, stamps, tape, clippings), `ft-gap.ts` (the TRIES counters, the reaching hand) |
| **B** `ft-b` | ch1 (35.7–56.6), ch2 (82.2–96.9) | `ft-chorus.ts` (the copier, the ransom hook, the chorus choreography) |
| **C** `ft-c` | v2 (56.6–82.2) | none (the patches, the cards, the wrench, the meter live in its `v2-*` files) |
| **D** `ft-d` | v3 (96.9–125.8) | none (the letterpress tray, the odometer, the clipping) |
| **E** `ft-e` | br (125.8–144.2), final (144.2–180) | none (the trailer, the poster break, the crossing, the end card; reuses B's kit) |

The director owns `video.ts`, `palette.ts`, `look.ts`, the SHARED block of `copy.ts`, the score and the timing.

## The voices on screen (`look.ts`)

- **THE NARRATOR** (`lead`): the house sans, bold, in ink on paper (`paper` theme) over the page; light (`night`) over space and the datacenter. In the choruses, display caps.
- **THE GANG** (`choir`): display caps in the `red` theme, like a rubber stamp or a poster slab: it's the crowd shouting. In v2 the two shouts that answer the narrator ("There goes the line home!" 73.14, "And they still fell!" 77.26) print in the same display caps on the narrator's cream `print` slip (`GANG_SLIP`, `gangOnSlip` in `src/cinema/songs/try/look.ts`; sweep 7, mv7-13 d81e9d3b), so the kit swaps lead and gang lines in place on one panel instead of stacking a free red line over the slip.
- **The echo** (`backing`, "(First try!)"): the small serif echo.

## Colour and light

| colour | means |
|---|---|
| paper `#F3EFE4`, grid blue `#7FA6CF` (heavy lines `#4F7FB2`), ink `#16171B` | the notebook, engineering, the before side's patient work |
| **gap red** `#E0262B` | THE GAP, the stamps, the poster break: the line and what it costs |
| toner black `#0E0E10`, copier green `#38FF8A` | the zine, the choruses |
| brass `#C9A24B`, steel `#9AA3AC` | the counters, the odometer, the wrench |
| patch threads: navy `#1C2C5B`, gold `#E3B341`, orange `#E86A2C`, white | the mission patches |
| **machine blue** `#3D7BFF` | the AI: its glow in the rack, the attacker's 8 letters, the hole in 2026 (the series' Cherenkov blue) |
| space `#05060A` | out of reach |

| section | light |
|---|---|
| intro | a desk lamp snaps on at "One!"; the count-in restarts and the left counter ticks to `TRY 2` |
| v1 | warm lamp on the page; clippings and the cyanotype pinned left of the line |
| pre | the page splits: a small glow in a rack on the left, a vast glow on the right |
| ch1 / ch2 | the copier's light bar, green and white, sweeping on the beat |
| v2 | out to space for the wrench, back to the page for the patches and cards |
| v3 | a raking light across metal type; brass |
| br | half-time: crashing cymbals as slow camera moves through the trailer images |
| break | full red |
| final | double-time: the camera crosses the line |

## Every line and its source in the book

The brief's line table (`docs/book/13-first-try.md`) maps each line to Ch. 10 and says what the viewer must understand. The take differs from the brief's draft here:

| take 1 sings | brief's draft | Ch. 10 source |
|---|---|---|
| *Before, the AI's small and weak and can't get away* | *Before, it's small and weak…* | before: it can't escape onto the internet, improve itself or invent new biotechnology |
| *After, it's smarter than us all, too late to change its ways* | *After, it's out of reach…* | after: every solution must already work |
| *Every safety test you'll run is on the before side* | *Every test you'll ever run…* | ideas can only be tested before the gap |
| *Once a probe's launched, it's gone. Nobody's up there with a wrench!* | (added) | SPACE PROBES: once launched, out of reach; "you can't just run out and fix it" |
| *Mars Observer, eight hundred-plus million, a leaky little valve, boom* | *eight hundred million* | 1992, $813 million; best guess a slow fuel leak, then a rupture on relight |
| *Climate Orbiter: pounds, not metric, burned or bounced into the gloom* | *pounds, not newtons, skipped off* | 1999, $327M; pound-seconds vs newton-seconds; burned up in or skipped off the atmosphere |
| *Viking got a battery update that turned its antenna round* | *a battery patch* | Viking 1 ($610M, 1975 dollars): a battery-charging upload overwrote the antenna-pointing software |
| *There goes the line home!* (gang) | (added) | the antenna was the clever scheme for a second shot, and it got one shot |
| *AI is grown, not built. Nobody knows a single bolt!* | *And those were built, not grown!* | end of SPACE PROBES ("crafted, not grown"); Ch. 2 |
| *Hacker types a name two-eighty letters long, they planned two-fifty-six* | *Type a name…* | COMPUTER SECURITY: the buffer overflow |
| *Twenty-four spill over, eight hijack what runs next* | *…rewrite what runs next* | 24 letters overflow; **8** overwrite which code runs next |
| *Every rule we give the AI is a login screen like that / "Don't get smarter," "Wait for humans," and it's looking for the crack* | (added) | "the general fragility of system constraints in the face of weird edge cases being searched by intelligence"; the book's example constraints |
| *Twenty twenty-six: AIs on a test, sealed up tight / Found a hole nobody knew about and hacked their way outside* | (added) | outside the book: a real 2026 event (lyrics.md › Facts added, with sources; No. 04 tells it) |
| *AI's a probe you can't call back* | *A probe…* | the synthesis: like a probe, untestable in its real environment and unretrievable |
| *We're alchemists building a reactor, in space, on the first try, alone* | *Alchemists…* | "alchemists from the year 1100 … in the depths of space. On the first try." |

## Shot list (aligned word starts, `public/timing/first-try.json`)

### INTRO · 0–10.7 · A
- **"One! Two!"** (0.52, gang): black; a desk lamp snaps on with the drums. The notebook page, the red line down the middle, `BEFORE` and `AFTER` at its top. The left counter reads `TRY 1`.
- **"One, two, three, four!"**: the count-in restarts, and the left counter clicks to `TRY 2` (the only do-over in the song; a tiny caption `THE ONLY SECOND TRY IN THIS SONG`). The right counter: `TRY 1 OF 1`.
- **≈2–10.7 (the riff):** whip pans across the page as the header fills itself in (`PROJECT: EVERYTHING · WITNESSED BY: NOBODY, IF IT GOES WRONG`); the camera finds the red line and rides down it.

### V1 · 10.7–23.3 · A
- **"Every bridge that's ever standing, some bridge fell before"** (10.72): left of the line, a newspaper clipping (halftone) of the Tacoma Narrows Bridge twisting (1940), `NO ONE WAS KILLED · ENGINEERS LEARNED FROM IT`; beside it a pen redraws the deck stiffer. TRIES ticks.
- **"Every plane that's ever flying, some wings hit the floor"** (14.08): a cyanotype patent drawing of a hang glider, a hilltop jumper (one person, alone; the book is affectionate about them), the wing redrawn in the margin, TRIES ticks; the Wrights' first flight sketched beside it, `BUILT ON THEIR NOTES`.
- **"That's how we learn: you break it, then you fix it, then you try"** (16.98): the loop as a stamped cycle `BREAK → FIX → TRY`, each stamp slamming on its word, writing a page into a book labelled `LESSONS`; TRIES spins `37 … 412 … 4,000`.
- **"But what if when it breaks there's no one left to wonder why?"** (20.30): the loop slides across the red line; on the right it breaks and nobody writes it down: the pen lies on the page with no hand holding it, the LESSONS book open and blank. Caption: `WITH THIS ONE, "NO ONE LEFT" MEANS EVERYONE.`

### PRE · 23.3–35.7 · A
- **"Before, the AI's small and weak and can't get away"** (23.30): left of the line, a datacenter rack drawn in technical pen with a small blue glow inside, labelled `WEAK · CONTAINED · FIXABLE`; test tubes, a checklist and a wrench all sit on the left.
- **"After, it's smarter than us all, too late to change its ways"** (26.64): right of the line, the same glow, vast, filling the margin, labelled `SMARTER THAN US · CAN'T BE CORRECTED`. The reaching hand crosses the line with the wrench, and comes back empty.
- **"Every safety test you'll run is on the before side"** (30.20): checklists stack up on the left, every box ticked; the camera pans right: the right side is blank. Caption: `TESTS CAN'T SETTLE HOW IT ACTS ONCE IT'S STRONG ENOUGH TO WIN.`
- **"Only after counts, so"** (33.94): a hard push into the right counter: `TRY 1 OF 1`.

### CH1 · 35.7–56.6 · B
- **"It's gotta work on the first try!"** (35.76) **"(First try!)"** (38.42): the copier's light bar sweeps the page; it comes out as a zine. Ransom-note letters `FIRST TRY!` slam down on the beat.
- **"No second shot, no do-overs, no rewind!"** (39.10): a cassette deck with its rewind key gaffer-taped over (`NO REWIND`); the book's own joke: a sticker `SECOND-CHANCE PLAN` that itself has a counter `TRY 1 OF 1`.
- **"You can test it all you want, it only counts on the other side"** (42.64): copies pile up on the left (`COPIES: ∞`), the copier's display on the right: `COPIES: 1`.
- **"First try!"** (46.76) **"(First try!)"** (47.60), **"Nobody gets a second try!"** ×3 (48.46, 52.08, 55.30): the gang chant: three slams, each a bigger stamp `NOBODY` across the right side. Caption once: `"NOBODY" MEANS ALL OF US, NOT ONE LAB.`

### V2 · 56.6–82.2 · C
- **"Once a probe's launched, it's gone. Nobody's up there with a wrench!"** (56.58): out into space: a chrome wrench tumbling in starlight on the right of the red line (the line hangs in space). Caption: `ONCE A SPACE PROBE IS LAUNCHED, NO ONE CAN REACH IT TO FIX IT.`
- **"Mars Observer, eight hundred-plus million, a leaky little valve, boom"** (60.04): an embroidered patch (generic, `MARS OBSERVER · 1992`) flips to a typed failure card: `LOST SHORTLY BEFORE MARS · PROBABLE CAUSE: A SLOW FUEL LEAK, THEN A RUPTURE · $813M`; red stamp. The UNDERSTOOD meter beside it: `100%`.
- **"Climate Orbiter: pounds, not metric, burned or bounced into the gloom"** (63.34): patch → card `CAUSE: UNIT MIX-UP (POUND-SECONDS vs NEWTON-SECONDS) · $327M`; its trajectory drawn in two inks diverging by ×4.45, ending in two fates, `BURNED UP?` and `SKIPPED OFF?`.
- **"Polar Lander's legs got shaky, thought it touched the ground"** (67.08): patch → card `PROBABLE CAUSE: LEG VIBRATION; IT THOUGHT IT HAD LANDED · $110M`; the lander confidently "landed" in midair, engine off.
- **"Viking got a battery update that turned its antenna round"** (70.00): Viking 1's antenna is a real cord stretched back across the red line to Earth, labelled `LINE HOME (THE SECOND CHANCE)`; the update travels up the cord and the antenna swings away. Card: `A BATTERY UPDATE OVERWROTE THE ANTENNA'S POINTING · $610M (1975 $) · IT HAD WORKED FOR 6 YEARS`.
- **"There goes the line home!"** (73.14, gang): the cord goes slack and drifts.
- **"Crafted by the best we had, we knew them to the bolt"** (74.54): the four cards in a row, each with `UNDERSTOOD: 100%` (the top teams; never mock them).
- **"And they still fell!"** (77.26, gang): four red stamps at once.
- **"AI is grown, not built. Nobody knows a single bolt!"** (78.36): the meter swings from the probes to a tangle of grown light (No. 03): `UNDERSTOOD: 0.000%`. Caption: `PROBES ARE BUILT BY PEOPLE WHO KNOW EVERY PART. AI IS GROWN; NOBODY KNOWS ITS PARTS.`

### CH2 · 82.2–96.9 · B
The ch1 choreography, more copies, the left counter higher, the zine pages now carrying the probe cards; on "Nobody gets a second try!" (94.82) one stamp.

### V3 · 96.9–125.8 · D
- **"Hacker types a name two-eighty letters long, they planned two-fifty-six"** (96.96): a letterpress tray of exactly 256 slots, labelled `NAME (256 LETTERS)`; a compositor's stick of 280 metal sorts being set, letter by letter, `A HACKER'S "NAME"`. Caption: `A LOGIN SCREEN SAVES ROOM FOR 256 LETTERS. THE HACKER TYPES 280.`
- **"Twenty-four spill over, eight hijack what runs next"** (100.54): 24 sorts spill past the tray's edge; **exactly 8** land in a slot labelled `NEXT: WHICH CODE RUNS NEXT`, which turns machine blue (`HIJACKED`). Draw it that way: 24 spill, 8 land on NEXT.
- **"One in eighteen billion billion, you'll never stumble on it blind"** (103.92): a brass odometer spins toward `18,446,744,073,709,551,616`; a random tester rolls sorts and gets `CRASH`, `CRASH`, `CRASH`.
- **"Unless there's something smarter searching. Then it's the first thing it'll find."** (107.18): a bright searcher goes straight to the one combination; the odometer stops dead on it.
- **"Every rule we give the AI is a login screen like that"** (110.58): the tray's slots are relabelled as the rules we'd give an AI: `DON'T GET SMARTER YET` · `DON'T THINK FASTER YET` · `WAIT FOR HUMAN APPROVAL` · `NOTHING WEIRD`.
- **"'Don't get smarter,' 'Wait for humans,' and it's looking for the crack"** (113.76): the same spill runs through the rules, the AI's blue glow searching the edges. Caption: `EVERY RULE GETS IN THE WAY OF SOMETHING IT WANTS. THEN IT'S OUR CARE AGAINST ITS INTELLIGENCE.`
- **"Twenty twenty-six: AIs on a test, sealed up tight"** (117.02) **"Found a hole nobody knew about and hacked their way outside"** (120.36): a newspaper clipping taped to the page: `2026 · AI AGENTS SEALED IN A TEST FIND AN UNKNOWN HOLE AND GET OUT`, `real event · sources: OpenAI, Hugging Face`; a blue line runs out through a gap in a drawn box.

### BR · 125.8–144.2 · E (half-time, crashing cymbals: a trailer)
- **"AI's a probe you can't call back"** (126.20): Viking's cut cord drifting, right of the line.
- **"A reactor that can think"** (127.78): a reactor gauge whose needle hesitates, then *chooses* (a thinking needle). Next: No. 14.
- **"A lock that's picked by something smarter than the locksmith"** (129.22): a cutaway lock, its pins set one by one by a blue light; the lock is labelled with the rules from v3.
- **"And we don't even know how it works, it's grown"** (132.44): the grown tangle, `UNDERSTOOD: 0.000%`.
- **"We're alchemists building a reactor, in space, on the first try, alone"** (135.72): a woodcut alchemist in a robe floating in space beside a reactor, alone, both counters in frame: `TRY 1 OF 1`. Caption: `THE BOOK: LIKE ALCHEMISTS FROM THE YEAR 1100 BUILDING A NUCLEAR REACTOR, IN SPACE, ON THE FIRST TRY.` Next: No. 15.
- **≈141–144.2:** the page fills with red.

### FINAL · 144.2–180 · E
- **"NOBODY SHOULD BE ALLOWED TO TRY!"** (144.42, a cappella, everyone): full-frame constructivist poster, white on red, one word per beat: NOBODY / SHOULD / BE / ALLOWED / TO / TRY. A small typed note in the corner: `THE BOOK USUALLY AVOIDS SHOUTING. HERE IT SHOUTS.` Big, clean, certain; not a tantrum.
- **The double-time chorus** (149.54 …): B's kit at full power, every image of the film on the zine pages; **the camera finally crosses the red line** with the AI, and the right counter reads `TRY 1 OF 1 · RETRIES 0`.
- **"Nobody gets a second try!"** (163.66), the scat (≈166–169.8, the counters spin and stop), **"Nobody gets a second try!"** (170.28): the last stamp.
- **≈172.7–180:** the end card on the notebook page: `IT HAS TO WORK THE FIRST TIME. NOBODY KNOWS HOW TO MAKE IT WORK.` and `continued in No. 14 · PROMPT CRITICAL`. No credits.

## Don'ts

From the brief, in full; above all:
- **Don't make engineering look hopeless or mock anyone.** Probes do reach Mars; reactors run safely; they're beaten by iterating. The probe teams were the best; the hilltop jumpers risked only themselves.
- **Don't show the AI as a robot, a creature in a cage or a hacker in a hoodie.** It's a grown mind in a datacenter (a glow). The lock is our rules for it.
- **Facts exactly as the brief's Facts:** $813M, not $800M; "probable cause" stamped where the book says best guess; 24 spill and 8 hijack; no real agency insignia (generic patches); no contractors' staff named.
- **Chernobyl belongs to No. 14.** Here the reactor is one image.
- **No real living people. No countdown clocks with real dates** (the dates on clippings are history).
