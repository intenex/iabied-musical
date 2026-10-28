# Site review: every page except the homepage (2026-10-28)

The design critic's review for the user's ask on 2026-10-28: rebuild "the rest of the site" to the homepage's level, "maximally visually impressive and compelling on all fronts", for laypeople who never read the book.

- **What I reviewed:** the live site, https://iabied-musical.vercel.app, on 2026-10-28 around 23:00 JST. The homepage there is r1, from 86aafce6, and the other pages match `main`.
- **How:** Chrome for Testing through `render/browser.ts`, at 1440x900 and 390x844 (DPR 2, touch). I read every component behind each view.
- **Evidence:** in `out/review-site/` (gitignored).
  - Full-size PNGs, with 960 px copies in `out/review-site/small/` and phone strips in `strip-m*.png`.
  - Console and network logs in `report.json` and `deep.json`.
  - The probe scripts (`shoot.ts`, `deep.ts`, `net.ts`, `rooms.ts`) can be re-run: `npx tsx out/review-site/shoot.ts [base]`.

This review is read-only: no source was changed.

---

## 1. The site today, end to end

A first-time visitor lands on a homepage that works:
- a silent film in the dark, the title setting itself word by word, and a trailer;
- the argument in six plain sentences;
- 19 living film tiles under a sky that warms toward dawn as you scroll.

Then every door out of it opens onto a different, older, weaker site:
- **A song tile** goes to a split-screen page. The film sits in a black box with no poster, a title, a chapter code ("CH. 2 · GROWN, NOT CRAFTED") and a sidebar listing all 19 songs with a "LIVE" badge on every one. Nothing on the page says what the song argues, what its analogy means, or what the lyrics refer to. That is everything the homepage just promised.
- **"Watch the musical"** goes to a black screen with a small "Overture" label and a transport bar. Nothing happens until you find the play button.
- **The nav** offers nine destinations (Explore, Research, Show, Songs, Doubt, Map, Act, Sources). On a phone, Map and Act scroll off the right edge with no sign they exist.
  - "Doubt" and "Act" are beige paper "intake forms" floating on a grainy starfield.
  - "Map" is a slowly turning spiral of faint italic titles.
  - "Explore" and "Research" leave for a separate app, "The Observatory", in a third visual language: SaaS glass panels, teal and lilac, sans-serif headlines. Its rooms sometimes sit on "Opening the room…" for 9 to 20 seconds.

The parts are good: the films are excellent, the doubt list is a sharp hook, the "Where are you now?" exits are a smart idea, and the experiments are genuinely hands-on. But the frame around them is from an earlier, lower-budget site. A visitor who arrives through anything other than the homepage never sees the night-to-dawn theatre at all.

---

## 2. The bar: the homepage's language, to carry everywhere

Builders should treat these as the site's design system. Today they live only in `src/site/home/home.css`.

- **The sky is the clock.** The night runs from midnight to dawn: `.hm-sky` holds the stars, and the horizon warms with `--dawn` from 0 to 1.
  - The Show already has the same idea in data. Its running order is stamped with story times, from **11:49 PM (Overture)** to **7:02 AM (Curtain Call)**.
  - Make that the site-wide device. Every song has an hour, and every page's sky sits at the hour of what's on it.
- **Type:**
  - Fraunces display, large, tight and high-contrast, for headlines and titles.
  - Inter Tight for reading.
  - Martian Mono small caps for kickers and metadata, used sparingly.
  - Big Shoulders is the films' face, not the site's.
- **Colour:**
  - night `#06080d`
  - bone `#ece6d8`, with dim and faint at 66% and 42%
  - the machine's blue `#3d7bff`
  - the footlights' amber `#ffb35c`
  - and nothing else. No paper beige, no teal, no lilac.
- **The theatre metaphor, said plainly:** "Tonight's programme", acts, "by dawn", "Take your seat". It works because it is never cute at the expense of clarity.
- **Motion with restraint:**
  - Films play only while visible.
  - The title sets itself once.
  - Scroll drives light, not gimmicks.
  - Reduced motion gives stills.
- **Copy:** every word the page shows lives in one copy file (`programme.ts`). The rest of the site must do the same, as directive 4 does for the films.

---

## 3. Page by page

### 3.1 Header and navigation (`src/site/App.tsx`, `styles.css`, `research-companion.css`)

Screens: `kbd-d-top.png`, `strip-m1.png` (top row of each), `strip-m5.png`.

**What works**
- The header is quiet, mono and out of the way.
- The focus ring on the nav buttons is visible.
- On the homepage, the gradient that blurs on scroll looks right.

**What's weak**
- **Too many doors, badly named.** There are eight items plus "Sources +":
  - "Explore" and "Research" both leave the app for a different-looking site.
  - "Songs" doesn't open a song list. It opens song No. 01 with a sidebar.
  - "Doubt", "Map" and "Act" are cryptic one-word verbs.
  - Explore, Doubt and Map overlap, and so do Research and Sources.
- **Phone:** the nav is an `overflow-x:auto` strip with no affordance.
  - At 390 px, **Map ends at x=416 and Act starts at x=421**. Both are off screen and effectively unreachable.
  - The brand shrinks to "IABIED", an acronym no layperson knows.
- **"Sources +"** sits in the global header on every page, even where it has no song to be about.
- **`document.title` never changes.** Every tab, history entry and bookmark reads "IABIED · The Musical", and screen readers announce no page change.
- **Hash routes** mean a shared song link can't carry its own preview card. Every share shows the homepage's OG image.

**Redesign direction**
- **Four doors plus one:**
  - **The Show** (`#/show`)
  - **Songs** (a real index, `#/songs`)
  - **The Argument** (Doubt and Map merged; see 3.4)
  - **What Now** (Act)
  - **Go deeper ↗** (the Observatory, until it's re-skinned)
  - "Sources" moves into each song page.
- **Wordmark:** "If Anyone Builds It · *The Musical*", with the title in Fraunces small caps and "The Musical" in italic. On a phone, keep the wordmark and add a **Menu** button that opens a full-screen programme overlay over the night sky:
  - the four doors in big Fraunces;
  - "Resume No. 07 · 1:44 AM" when there's a saved position;
  - the current hour.
- Use the homepage's header behaviour everywhere: a transparent gradient at the top, then blur and a hairline on scroll. Fade it out when a film plays ("house lights down").
- Give every route its own `document.title`. Later, move to real paths (`/song/ice-cream`) with static OG pages so each song shares with its own still (see WP-H).

### 3.2 The song page (`#/song/<id>/show` and `/branch`: `Theater` in `views.tsx`, `Player.tsx`, `Talk.tsx`)

This is the most important page after the homepage: **all 19 homepage tiles and all six "ideas" links land here.**

Screens:
- `song-show-d.png` and `film-d-loaded.png`: the black stage before play
- `film-d-25s.png`: playing
- `film-d-exits.png`: "Where are you now?"
- `song-talk-d.png`: the Talk back tab
- `sources-open-d.png`: the Sources panel
- `strip-m3.png` and `strip-m5.png`: phone

**What works**
- The films themselves, at full quality, with the read-along lyrics burned in.
- The phone gets the 9:16 cut, which is right.
- Keyboard shortcuts: space or K plays and pauses, F goes full screen.
- The fallback when full screen is refused fills the window instead.
- **"Where are you now?"** pops three skeptic's lines ("It's still just predicting text. It doesn't want anything.") that each route to the song that answers them. It's the best interaction idea on the site.
- The Sources panel's content is careful and well chosen: the book claim plus three studies, each labelled as an experiment or as theory.

**What's weak**
- **The stage is black until you press play.**
  - There's no poster, and the HLS doesn't load until play, so the first impression is a dead rectangle with "0:00 / 0:01".
  - Posters already exist: the homepage uses `trailer/r1/previews/<id>.jpg`.
  - There's no big central play affordance, only a 36 px button in the corner.
- **The film is small.** At 1440 wide it's about 1050 px, crowded by a permanent 380 px sidebar of the whole programme, which the homepage already showed.
- **The page explains nothing.**
  - All that sits beside the film: "No. 03 · Grown, Not Crafted · CH. 2 · GROWN, NOT CRAFTED". The chapter name repeats the song title, and "CH. 2" is jargon.
  - There's no claim, no logline, no lyric sheet, no "what's the analogy", and no glossary.
  - The catalog has `claim`, `logline`, `hook` and `genre`, and the repo holds a full book brief per song (`docs/book/NN-slug.md`, with a lyric-to-book mapping) and word-level `timing.json`. None of it reaches the page.
  - This is directive 3 ("every lyric must be understood") left entirely to the film.
- **The rail's noise:**
  - a "LIVE" badge on all 19 songs, meaningless now that every film exists;
  - unexplained "○" and "●" seen markers;
  - each song's logline in 11 px grey.
- **"Talk back" is half a page of empty space.**
  - The empty state is one italic sentence, and there are no starter questions, even though each song's exits are perfect starters.
  - It doesn't say it's an AI guide or what it knows.
- **`/branch` and `/show` are the same page.** `mode` only changes the hash. It's a vestige of a branching design.
- **Dead paths** still in the component:
  - the `Plate` "IN PRODUCTION" fallback;
  - "still in production" notes in `ShowCards.tsx`;
  - `Curtain()` in `views.tsx`, which nothing renders.
- **The backdrop behind it:** a full-screen `Backdrop` canvas runs every frame behind the playing film.
  - It never checks `prefers-reduced-motion`.
  - Its "growth", at zero songs watched, draws a single blue stroke at the bottom centre that reads as a rendering glitch (`map-d.png`, `song-show-d.png`).

**Redesign direction: "the programme note"**

One scrolling page per song, under that song's hour of the night. No. 05 Ice Cream sits at 12:58 AM in the running order, so its sky is that deep blue. No. 19 sits at dawn.

1. **The stage (above the fold)**
   - A full-width 16:9 film, up to 1280 px and centred. On a phone, the 9:16 cut at full width.
   - A **lyric-free poster** (r2 `previews.py` plates), with the title set on it in Fraunces display, as on the homepage hero:
     - a mono kicker: "No. 05 · Act One · Dark pop · 2:58";
     - the hook as a pull-quote;
     - one large bone **Play** pill.
   - On play:
     - the header and sky dim ("house lights down");
     - the film grows to near full-bleed;
     - the transport uses the homepage's pill buttons;
     - the scrub bar is tinted by the sky.
   - Previous and next sit as small film tiles at the edges.
2. **"The idea in one line."**
   - The claim in plain words, in big Fraunces. Ice Cream: "You don't get what you train for."
   - Two sentences on why it matters.
3. **"The analogy, decoded."**
   - A two-column card, "In the song → In AI", drawn in the film's own style (engraving or ink lines, stills from the film at those lyric times). For Ice Cream:
     - evolution "trained" us for calories → companies train AI to be helpful;
     - tastebuds → the machinery training happens to build;
     - ice cream and sucralose, which evolution never chose → what a smarter AI could end up wanting instead.
   - The content comes straight from `docs/book/05-ice-cream.md` ("the three-step whole-forest view").
4. **"The libretto."**
   - The full lyric sheet.
   - While the film plays, the current line lights up, word-timed from `songs/NN/timing.json` and kept in step with the video's `currentTime`.
   - Amber footnote markers on each reference. Tapping one opens a card with:
     - a plain gloss ("weights: the billions of numbers training adjusts; nobody wrote them by hand");
     - which part of the book it comes from;
     - a "jump to this moment" link.
   - This is the site carrying directive 3.
5. **"Not convinced?"** The exits, restyled:
   - three large "But…" cards, each showing the answering song's live tile;
   - a free-text box underneath for the guide.
6. **"Ask the guide."** The Talk panel becomes a slide-over sheet, not a permanent tab:
   - starter chips from the exits;
   - one line saying what it is: "An AI guide that answers with the book's best case and points you to the song that meets your doubt".
7. **"The evidence."** The Sources content moves inline:
   - the book claim;
   - three studies, each with a one-line plain summary and its "what this doesn't show" limit;
   - "Go deeper" links to the matching Observatory experiment (for example, Grown, Not Crafted → "Teach the watering machine").
8. **Continue the night:**
   - the next song as a large tile ("Next, at 1:21 AM: Correct Nest");
   - "Back to the programme".

Also:
- Drop `/branch` (redirect it to `/show`).
- Drop the rail; the Songs index replaces it.
- Put every word of the page in `src/site/copy/songs.ts`, keyed by song id.

### 3.3 The Show (`#/show`: `Show.tsx`, `ShowSlot.tsx`, `ShowCards.tsx`, `ShowChapters.tsx`, `ShowRadio.tsx`, `show.css`)

The homepage's primary call to action lands here.

Screens:
- `show-d.png`: on arrival
- `showrun-d-20s.png`: the overture card
- `showrun-d-next2.png`: Easy Call
- `showrun-d-chapters.png`: the drawer
- `strip-m2.png`, `strip-m6.png` and `strip-m7.png`: phone

**What works**
- The engine is solid and ambitious:
  - one continuous night with dips to black;
  - each item preloaded 10 s ahead;
  - resume, subtitles, chapters, and keys (space, ←/→, shift+←/→, C, F);
  - a reduced-motion block in `show.css`.
- The chapters drawer is the closest thing on the site to the homepage's language: Fraunces titles, mono kickers, and **story clock times on every scene (11:49 PM … 7:02 AM)**.
- On a phone, deep-linking a song (`#/show/easy-call`) starts playing at once.

**What's weak**
- **The arrival is a black void** (`show-d.png`): six seconds after load there's only "THE INTERACTIVE MUSICAL · Overture" in small type and a transport bar.
  - There's no invitation, no sense of length, no running order, and no big Take-your-seat button.
  - The overture card appears only after you find play.
- **The first title the Show displays doesn't match the homepage's.**
  - The overture film (`book-00`, the titles-over-medley scene) opens on the title in glowing Big Shoulders caps, seconds after the homepage set it in Fraunces.
  - That's the film's own type, so it's fine inside the film. The problem is the house frame around it, which has no title moment of its own (see the lobby below).
  - The user's custom overture is due as r5 (`src/show/scene-films.ts`), which is a good moment to align it.
- **Two credit lines.** The fallback overture card (`TitleCard` in `ShowCards.tsx`) says "Based on the book by Eliezer Yudkowsky & Nate Soares". The homepage says "Inspired by the book … An independent, non-commercial adaptation". Pick one for the whole site.
- **The overture's transport is wrong.**
  - It reads "0:00 / 0:06" while the bar advances (`showrun-d-20s.png`).
  - The 0:06 looks like the 6.5 s scene timing file (`public/show/timing/book-00.json`) rather than the film's length.
  - The clock doesn't move.
- **"Watch / Play along" is unexplained.** "Play along" means "pause after scenes for side questions", and the drawer's one-liner for Watch ("One continuous film. It never stops to ask.") is the only hint.
- **Scene labels:** "film" is printed next to every scene in the drawer. On a phone, scene titles show as "Scene 2", "Scene 3" until the scripts load, while the desktop shows "So Far" and "The Greenhouse".
- **Phone framing:** in one 390 px capture the Easy Call departures board was cut at both edges ("ARTURES · THE"). Check on a real phone that the 9:16 cut is chosen.
- **The book scenes are the June and Felix character films** (`strip-m6.png`, Prologue). The trailer note says they may be replaced by generated video. The Show's chrome must not depend on what they look like.

**Redesign direction: "the house"**
- **A pre-show lobby, not black:**
  - The hero loop (lyric-free, silent) fills the stage under a marquee: "Tonight · *If Anyone Builds It, Everyone Dies* · a musical in three acts".
  - Below it: "19 songs · the story between them · one intermission · about N minutes" (compute N from the running order).
  - A **night strip**: the running order as a horizontal band whose colour runs from midnight to dawn, with song numbers as ticks and act breaks marked.
  - Buttons:
    - **Take your seat** (primary), or "Resume at No. 07 · 1:44 AM" when there's a saved position;
    - "Start from a song" (opens the drawer).
  - The mode is a plain choice: "**Straight through**" or "**Pause for questions**: after each scene you can ask the characters what you're wondering".
- **During the show:**
  - The transport uses the homepage's pills and colours.
  - The scrub strip is the night strip, so you always see the hour.
  - The drawer stays (it's good), minus the "film" labels.
  - Act headers carry the homepage's one-line act descriptions from `ACT_COPY`.
- **Cards:**
  - The site's own cards (the lobby, intermission and curtain call) are set in Fraunces display, with bone and amber light. The films keep their own type.
  - The intermission card: "Intermission · 2:51 AM · Act Two begins with *Sixteen Hours*".
  - At the curtain call the stage warms to dawn and offers **What Now** (3.6) and "Watch the finale again".
- Keep the engine. Rebuild only the chrome and the cards: `ShowCards.tsx`, the chrome part of `Show.tsx`, `ShowChapters.tsx` and `show.css`. The state machine (615 lines) is fragile and works.

### 3.4 Doubt (`#/doubt`: `DoubtPicker` in `views.tsx`) and Map (`#/map`: `Constellation`)

Screens:
- Doubt: `doubt-d.png`, `doubt-bottom-d.png`, `strip-m1.png` (right), `strip-m4.png`
- Map: `map-d.png`, `map-m.png` (`strip-m5.png`, left), `map-reduced-d.png`

**What works**
- **"Which part don't you *buy*?"** is the best headline on the site after the homepage's.
- The 18 doubts are exactly how real skeptics talk ("It's just autocomplete. A fancy tool.", "If we don't build it, someone worse will.", "I believe it. And it's hopeless.").
- Free text goes to the guide.
- The Map's idea, that the argument has a structure in which claims build on claims, is right and worth showing.

**What's weak**
- **Doubt:**
  - **The wrong world.** A beige paper "Form No. 1 · Intake · Tick one" on a black grain field: a bureaucratic metaphor in a theatre, and the only beige on the site besides Act.
  - **A wall of 18 equal checkboxes**, unordered. Nothing groups them or says how many songs answer each.
  - **The payoff is a cold handoff.** Clicking a doubt drops you onto the song page (3.2) with no "You said *X*. Here's the song that answers it, and the one-sentence answer." The page promises "We'll start the show exactly there", but there's no show, just one song. The checkbox never even ticks.
- **Map:**
  - Titles are faint Fraunces italic at about 45% opacity.
  - The threads (`dependsOn`) are 14% white hairlines you can barely see.
  - The spiral turns forever, even under reduced motion.
  - It's **canvas only**: no songs are reachable by keyboard or screen reader. Tooltips need hover; on touch, a tap jumps straight to the song.
  - On a phone, the titles are hidden entirely. You get 19 numbers in a 180 px knot (`map-m.png`).
  - The legend is jargon ("THREADS = WHAT EACH CLAIM BUILDS ON", "0 / 19 EXAMINED").
- **Duplication:** the Observatory has its own Skeptic's Desk (`#/objections`, "Where could the book's argument be wrong?") and its own Argument Atlas (`#/map`, "Why does the book warn about AI?"). The site has two doubt pickers and two maps in two visual languages.

**Redesign direction: merge both into "The Argument"** (`#/argument`, with `#/doubt` and `#/map` as deep links)

One night-sky page built on the homepage's **six ideas** (`IDEAS` in `programme.ts`). They become the six "acts" of the argument, top to bottom, joined by a single drawn golden thread.

- **Top: "Which part don't you buy?"**
  - The 18 doubts as a cloud of bone chips in Inter Tight, grouped under five plain labels:
    - "It won't happen soon"
    - "It's just a tool"
    - "We'll keep it under control"
    - "Smart means nice"
    - "Nothing we can do"
  - Picking one scrolls to and opens its answer.
  - The free-text box sits below: "Or say it in your own words → the guide".
- **Six steps.** Each has:
  - the step's sentence in big Fraunces;
  - its songs as homepage-style live tiles;
  - "**Don't buy it?**" chips for the doubts it answers. Each chip opens a card with:
    - the strongest form of the doubt;
    - the book's answer in two plain sentences;
    - what the book concedes or leaves open (the Observatory's evidence summaries are good here);
    - "Watch the song that answers it".
- **The thread is the map.** Each step's songs link to what they build on with ink lines between tiles.
  - Seen songs light up in amber, which keeps the "constellation" progress idea, now legible.
  - On a phone it's a single column. No canvas.
- This replaces two weak pages with one strong one. It should also become the one place the Observatory's Atlas and Skeptic's Desk point to, or be fed by them (see WP-F).

### 3.5 The "Sources +" panel (`ResearchCompanion.tsx`, `research-companion.css`)

Screen: `sources-open-d.png`

**What works**
- The editorial mapping `SONG_RESEARCH_CONTEXT` is careful and honest. It has per-song caveats, such as "Sable is a fictional illustration… These experiments investigate component mechanisms, rather than verifying the story."
- Its typography (Fraunces with an amber italic) is closer to the homepage than the rest of the old site.

**What's weak**
- It's a global header dropdown, hiding the site's most credible content behind "+".
- Study rows are titles only, like "Models can carry out a covert plan", with no plain sentence on what was found.

**Redesign direction:** move it inline as section 7 of the song page ("The evidence"), with a one-line finding per study. Remove it from the header. Keep `SONG_RESEARCH_CONTEXT` as the data.

### 3.6 Act (`#/act`: `ActPage` in `views.tsx`)

Screens: `act-d.png`, `act-bottom-d.png`, `strip-m4.png` (left)

**What works**
- The content is right and humane:
  - "If you believe even a quarter of it, here's what helps."
  - Five calm, lawful actions.
  - "never violence".
  - A short quote from the book's closing words.
  - The book's site as the next step.

**What's weak**
- It's the same beige paper sheet as Doubt, with numbered paragraphs and nothing to *do*:
  - no note to copy;
  - no share button on "Share a song with one person who'd disagree";
  - one plain text link.
- It's the emotional end of the night, and it looks like a terms-of-service page.
- There's no dawn, though the homepage ends at dawn and the Show's curtain call happens at 7:02 AM.
- "Vote with it in mind, especially in primaries" is US-specific without saying so.

**Redesign direction: "What Now" at dawn**
- The sky sits at the homepage's final dawn colours.
- The headline is "Where there's life, there's hope.", with the "quarter of it" line as the deck.
- **Five action cards, each with a tool:**
  1. **Tell your representatives:** a three-sentence calm note, with "Copy the note". No sending or form submission on our side; the user pastes it themselves.
  2. **Vote with it in mind:** label it as advice for democracies with primaries, or generalise it.
  3. **Show up, lawfully:** keep the "never violence" line prominent.
  4. **Talk about it:** "Send one song to someone who'd disagree". A song picker of mini tiles with Web Share and Copy link, plus the trailer.
  5. **Read the book:** a large button.
- The closing quote is set large in Fraunces italic, against the sunrise.
- At the bottom: "Watch the finale" and "Start the night again".

### 3.7 Explore (`/explore/`) and Research (`/explore/#/research`): the Observatory (`src/observatory/`)

Screens:
- `explore-d-y0.png`, `explore-d-y900.png` and `explore-d-y1800.png` (the start page in thirds)
- `explore-m.png`
- `research-20s-d.png` and `research-late-m.png`
- `rooms-grid.png`: Argument Atlas, Skeptic's Desk, Court of Possible Futures, and Learn stuck on "Opening the room…"

**Coordination first.** This is a separate app: **583 files, about 66,000 lines, 16 rooms.**
- The rooms are the Wish Machine, Decision Room, Argument Atlas, Skeptic's Desk, Field Notes, Reading Room, Dialogue Room, Evidence Observatory, Training Mirror, Treaty Table, Court of Possible Futures, Letter from Tomorrow, Neural Workshop, Learning Constellation and Learning Trail.
- Another agent commits to it daily. The latest is `35459686` at 20:45 JST today, with seven commits today.
- Do not let a site builder edit `src/observatory/` while that agent is live. The user has to choose one of these:
  - (a) pause that agent and hand the Observatory to the site rebuild;
  - (b) hand that agent the night kit (WP-A) and this section as its brief;
  - (c) leave it as is and only link to it.

**What works**
- The experiments are the most "show, don't tell" content on the whole site:
  - "Can you make them disagree?": three programs agree on one example; swap a detail and they split. It's a lovely way to show hidden rules.
  - "Teach the watering machine": a real tiny learning model with a well-drawn machine, seedlings and a measuring jug (`explore-d-y1800.png`).
  - "Check the work": removing "not" flips a review's label.
- The sourcing discipline is excellent: 67 records, each with "keep this limit" caveats and links to the originals.

**What's weak**
- **A third brand:** "THE OBSERVATORY · An IABIED companion".
  - A glassy SaaS dashboard look: rounded translucent panels, teal and lilac gradients, Inter Tight headlines with tight tracking, and dense 11–12 px labels.
  - It shares nothing with the night-to-dawn theatre except the dark background.
  - The way back is "The musical ↗", with an external-link arrow on a same-site link.
- **Written for insiders:**
  - "Authored example · fixed rule · no AI running"
  - "Study behind the illustration · Experiment · 2025"
  - "Keep this limit"
  - "SOURCE BASIS"
  - "Selected / Explore" toggles
  - "Same answer ≠ same rule"
  - Headlines are good ("Start with a question."). The body reads like a lab notebook, and nobody tells a layperson why they're playing with stars and circles, or how it connects to a song.
- **Speed:** in my runs, rooms showed "Opening the room…" at 9 s (Learn) and 15 s (Research, desktop) before rendering. Research loads 270 KB of JS and 129 KB of CSS for its room chunk.
- **Overlap with the musical site:**
  - Skeptic's Desk ↔ Doubt
  - Argument Atlas ↔ Map
  - Dialogue Room ↔ Talk back
  - Reading Room / Evidence ↔ Sources
  - Treaty Table / Decision Room ↔ Act
  - Learning Constellation ↔ the Map's "examined" stars
  - Two of everything, in two styles.
- The start page's right column is half empty below the toy (`explore-d-y1800.png`), and the page runs to 3,550 px of small type.

**Redesign direction**
- **Re-skin before you restructure.** This is the low-risk, high-impact step:
  - point the Observatory's CSS variables at the night kit's tokens (night, bone, blue, amber; Fraunces display for h1 and h2; Martian Mono kickers);
  - drop the glass panels for hairline-ruled sections like the homepage's;
  - use the shared site header.
  - This can be done mostly in its theme layer (the `data-theme="optical"` root and its CSS), which keeps merge conflicts with the other agent small.
- **Rename it in the theatre's language.** For example, "**The Lobby**: hands-on exhibits behind the songs", reached from the header's "Go deeper".
- **Wire the exhibits into the songs.** Each song page's "Go deeper" links to its one or two matching exhibits, and each exhibit says which song it belongs to in one plain line at the top ("From *Grown, Not Crafted*: nobody writes an AI's rules by hand. Try teaching one.").
- **De-duplicate:**
  - "The Argument" (3.4) is the canonical map and doubt page, and the Atlas and Skeptic's Desk feed it.
  - The song page's evidence section is the canonical sources view, and the Reading Room is the full library.
  - There's one AI guide.
- **Copy pass for laypeople:** rewrite every kicker and label in plain words ("This is a made-up example: no AI is running", "What this study doesn't show").
- **Speed:** prefetch the room chunk on hover or idle, and show a designed skeleton, not a status line.

### 3.8 Across the site: performance, accessibility, errors, dead code

- **Console:**
  - The only error is a **404 for `/favicon.ico`**, on every page.
  - Any `ERR_ABORTED` on `show/timing/book-00.json` came from my probe navigating away mid-load. It isn't a bug.
- **Payload is healthy:**
  - a song page costs about 0.41 MB before play, all of it fonts and JS;
  - the homepage costs about 0.59 MB;
  - the Research room about 0.99 MB.
  - The big media are already on Cloudflare.
  - `public/films` (1.4 GB), `public/audio` (140 MB) and `public/landing` (44 MB, unused) still ship to Vercel; see the trailer note's load plan.
- **Inner scrolling:** `body { overflow: hidden }`, and every page scrolls in its own container. On iOS the address bar never collapses, native scroll restoration is lost, and whole-page screenshots and anchors can't work.
  - The rebuilt pages should scroll the document. The Show and the film stage can stay fixed.
- **Reduced motion:**
  - Handled: the homepage, the Show, and the Sources expander.
  - Not handled: the Map spiral (it turns forever) and `Backdrop`. Backdrop runs every frame behind every non-home page, at 0.45 intensity even behind a playing film.
  - Retire Backdrop in favour of the static CSS sky, or at least pause it during playback and under reduced motion.
- **Keyboard:**
  - Nav focus is visible.
  - Theater and Show have good shortcuts.
  - The Map is unreachable.
  - Doubt rows, program rows and exits rely on browser-default outlines, with no `:focus-visible` styling in `styles.css`.
- **Titles and sharing:** there's one `<title>` and one OG card for every page (see 3.1).
- **Dead code** to delete in the rebuild:
  - `Curtain()`
  - `Plate` and its "IN PRODUCTION"
  - `MainLanding.tsx` and `main-landing.css`
  - `MusicalInvitation.tsx` and `musical-invitation.css`
  - the `musical-preview-model*` files, if they're unused once those go
  - the "still in production / still in rehearsal" card notes

---

## 4. Prioritized rebuild plan

Every package follows the homepage's rules:
- every word in a copy file under `src/site/copy/`;
- tokens from the kit;
- both 390 px and 1440 px reviewed at full size;
- reduced motion gives stills;
- per-route `document.title`.

Book faithfulness (directive 3) applies to all new copy: each new explanation cites its chapter from the song's `docs/book/NN-slug.md` brief.

### WP-A · The night kit and the header (prerequisite; about 1 day; low risk)
- **Scope:**
  - Lift the homepage's tokens, sky, type scale, buttons (`hm-btn`), `SongTile` and section rhythm into a shared kit.
  - Add a **night clock** helper that gives each item's story hour and its `--dawn` value from the Show's running order.
  - Build the new header: four doors plus "Go deeper", a phone menu overlay, scroll behaviour, and "house lights down" during playback.
  - Add per-route titles and a favicon.
- **Files:**
  - new: `src/site/kit/` (`tokens.css`, `Sky.tsx`, `Button.tsx`, `SongTile.tsx`, `night.ts`) and `src/site/copy/nav.ts`
  - changed: `App.tsx` and `state.ts` (adding `#/songs`, `#/argument`, `#/now`, and redirects for `#/doubt`, `#/map`, `#/act` and `/branch`); `Home.tsx` imports from the kit, with no visual change
- **Done looks like:**
  - the homepage is pixel-identical;
  - every other route has the sky and the header;
  - Map and Act (or their successors) are reachable on a phone;
  - Backdrop is gone or paused;
  - no favicon 404.
- **Risk:** low. Keep the homepage diff to imports only.

### WP-B · The song page, "the programme note" (2–3 days; the biggest win)
- **Scope:** section 3.2 in full:
  - the poster stage with the big play, and house lights down;
  - the idea in one line;
  - the analogy, decoded;
  - **the live libretto** with annotations;
  - Not convinced? (the exits);
  - Ask the guide (a sheet);
  - the evidence (`SONG_RESEARCH_CONTEXT` inline);
  - continue the night.
- **New content:** 19 analogy cards and about 5–12 annotations per song, written from `docs/book/NN-slug.md`. Split it across four content writers by act, then do a director pass for plain language.
- **Files:**
  - new: `src/site/song/` (`SongPage.tsx`, `Libretto.tsx`, `Analogy.tsx`, `Evidence.tsx`) and `src/site/copy/songs.ts`
  - reuse: `FilmPlayer` and `seekFilm` from `Player.tsx`, `Talk.tsx`, and `timing.json` via `import.meta.glob`
  - retire: `Theater`, `Program` and `Plate`
- **Done looks like:**
  - all 19 songs render with a poster, the full libretto in sync with the film (spot-check three songs at 0.1 s), and an analogy card;
  - no "LIVE" badges, no chapter codes, no blank stage;
  - a layperson test: someone who has never heard of the book can say what the song argues after reading only above the libretto.
- **Risk:** medium.
  - Keeping the libretto in sync with HLS `currentTime` on iOS: reuse `filmTime()`.
  - The content volume is the real cost.

### WP-C · The Show, "the house" (1–1.5 days)
- **Scope:**
  - the pre-show lobby (the hero loop, the marquee, the night strip, Take your seat or Resume, the plain mode choice);
  - chrome restyled to the kit;
  - Fraunces cards;
  - the intermission and curtain at dawn, leading to What Now;
  - fix the frozen overture clock;
  - drop the "film" labels;
  - one credit line across the site.
- **Files:** `ShowCards.tsx`, `ShowChapters.tsx`, the chrome section of `Show.tsx` (not the state machine), `show.css`, and `src/site/copy/show.ts`.
- **Done looks like:**
  - arriving from "Watch the musical" shows a lit, inviting lobby within 1 s;
  - playback, resume, the side questions in "Pause for questions" and the keys all still work, checked end to end through at least one scene → song → scene hand-off on desktop and phone;
  - the phone uses the 9:16 cuts.
- **Risk:** medium. The hand-off and preload logic is subtle, so test the dips and the preload after any chrome change.

### WP-D · "The Argument" (Doubt and Map merged) (1.5–2 days)
- **Scope:** section 3.4:
  - the doubt cloud in five groups;
  - six steps from `IDEAS`, each with song tiles and "Don't buy it?" answer cards;
  - the golden thread from `dependsOn`, with seen songs lit;
  - free text to the guide;
  - deep links from `#/doubt` and `#/map`.
- **Content:** 18 doubt answers, each with the strongest form, a two-sentence answer, what's left open, and the song.
- **Files:**
  - new: `src/site/argument/` and `src/site/copy/argument.ts`
  - retire: `DoubtPicker` and `Constellation`
- **Done looks like:**
  - fully keyboard- and screen-reader-navigable DOM (no canvas);
  - a single column on a phone;
  - every doubt resolves to an answer and a song in one tap.
- **Risk:** low to medium. The work is mostly content. It overlaps the Observatory's Atlas and Skeptic's Desk, so agree the canonical home with the user (see WP-F).

### WP-E · What Now, at dawn (half a day to 1 day)
- **Scope:** section 3.6:
  - the dawn sky;
  - five action cards with tools (a copyable note; a Web Share song picker with Copy link; the book button);
  - the closing quote set large;
  - "Watch the finale" and "Start again".
- **Files:** new `src/site/now/NowPage.tsx` and `src/site/copy/now.ts`; retire `ActPage`.
- **Done looks like:**
  - reads as the end of the night;
  - every action has one concrete next step;
  - no forms submit anything;
  - the US-specific advice is labelled.
- **Risk:** low.

### WP-F · The Observatory: re-skin, rename, wire in, de-duplicate (needs the user's call; 2–4 days)
- **Scope:** section 3.7, in two stages.
  1. **The theme layer only:**
     - tokens, type, header, and dropping the glass;
     - a copy pass on kickers and labels;
     - room chunk prefetch and a skeleton.
  2. **Integration:**
     - a "From *Song*" line on each exhibit;
     - links from song pages to their exhibits;
     - Atlas and Skeptic's Desk point to The Argument;
     - one guide.
- **Files:** `src/observatory/**` (its theme CSS first) and `explore/index.html`.
- **Done looks like:**
  - side by side with the homepage, it reads as the same production;
  - no room shows a bare status line for more than 1 s;
  - every exhibit says which song it belongs to.
- **Risk: high for coordination, not code.** Another agent is committing to these files today. Do nothing until the user picks (a), (b) or (c) in 3.7. If (b), this section is its brief and WP-A's kit is its token source.

### WP-G · Songs index (half a day)
- **Scope:** `#/songs`. The homepage's "Tonight's programme" as its own page, reusing `SongTile` and `ACT_COPY`:
  - a filter by the six ideas;
  - seen marks in amber, with a label.
- **Files:** `src/site/songs/SongsPage.tsx`.
- **Done looks like:** the header's "Songs" lands on a list, not on song No. 01.
- **Risk:** low.

### WP-H · Hardening and sharing (1 day; can run in parallel after WP-A)
- **Scope:**
  - document scrolling instead of inner containers, for every rebuilt page;
  - `:focus-visible` everywhere;
  - a reduced-motion audit;
  - delete the dead code from 3.8.
  - **Real paths with per-song OG cards:** Vercel rewrites `/song/<id>` to the SPA, plus static `og-<id>.jpg` from the lyric-free plates and a tiny per-song HTML head (generated at build).
- **Done looks like:**
  - sharing `/song/ice-cream` shows Ice Cream's still and title;
  - a Lighthouse accessibility score of 95 or more on every route;
  - no console errors.
- **Risk:** low to medium. Moving from hash routes to paths must keep the old hash links working.

**Order:** A → B → C → (D, E and G in parallel) → H. F starts whenever the user decides the Observatory question; its stage 1 needs only A.

---

## 5. Quick wins (under an hour each; do these now, before the rebuild)

1. **A poster on the song stage.**
   - Set `poster={preview(song.id, true).poster}` (`home/media.ts`) on `FilmPlayer`'s `<video>`.
   - Overlay a large centred play button with the title.
   - This removes the black rectangle from all 19 songs (`views.tsx`, `Player.tsx`).
2. **A lobby state for `#/show`.** Before the first play, render the overture `TitleCard` and a large centred "Take your seat" button instead of black (`Show.tsx`, `ShowCards.tsx`).
3. **Fix the overture's transport**, stuck at "0:00 / 0:06" while the bar runs.
   - The duration looks like it comes from `public/show/timing/book-00.json` (6.5 s) instead of the film.
   - Check `FilmSlot` in `ShowSlot.tsx` and the state throttle in `Show.tsx`'s `onState`.
4. **Phone nav.**
   - Hide "Explore" and "Research" below 600 px. Their links already live in the homepage footer.
   - Or wrap the nav to two rows, so Map and Act are reachable (`research-companion.css`, `.companion-site-nav`).
5. **Add a favicon** (`public/favicon.ico` or a `<link rel="icon">` in `index.html`). It ends the 404 on every page.
6. **Per-route `document.title`:** for example, "Ice Cream · If Anyone Builds It: The Musical" (`App.tsx`).
7. **Remove the noise:**
   - the "LIVE" badges;
   - the unexplained "○ / ●" seen markers, or label them "seen";
   - the duplicated "CH. 2 · GROWN, NOT CRAFTED". Show "From chapter 2 of the book" only where it isn't a repeat (`views.tsx`).
8. **Rename the cryptic labels:**
   - "Play along" → "Pause for questions";
   - "Where are you now?" → "Not convinced?";
   - "Talk back" → "Ask a question";
   - "examined / still dark" → "seen / not yet".
9. **Starter chips in Talk back:** show the song's three exit lines as tappable starters in the empty state, plus one line saying it's an AI guide (`Talk.tsx`).
10. **Backdrop:**
    - hide the lone blue "growth" stroke when nothing has been watched;
    - pause the canvas while a film plays;
    - stop it under reduced motion (`Backdrop.tsx`).
11. **Map:**
    - stop the rotation under reduced motion;
    - add a visually hidden `<ol>` of the 19 songs with links, so keyboard and screen-reader users can use it (`views.tsx`).
12. **Act:**
    - make "IfAnyoneBuildsIt.com" a real button;
    - add a "Copy a note to your representative" button with a three-sentence template;
    - add a Web Share / Copy link button to "Talk about it" (`views.tsx`).
13. **One credit line:** pick the homepage's "Inspired by the book…" or the fallback overture card's "Based on the book by…" and use it everywhere (`ShowCards.tsx`, `home/Home.tsx`).
14. **Drop the drawer's "film" labels** on every scene (`ShowChapters.tsx`).
15. **Delete the dead code:** `Curtain()`, `Plate`, `MainLanding.tsx`, `MusicalInvitation.tsx` and their CSS (check that `musical-preview-model.test.ts` goes with them).
