# Edit map · No. 09 "Could a Superintelligence Do That?" (video id `quiz-3d`)

Storyboard: `docs/storyboard-09.md` · brief: `docs/book/09-could-a-superintelligence-do-that.md` · every on-screen word: `copy.ts` · colours: `palette.ts` · lyric voices: `look.ts` · sections: `sections/` · shared heroes: `src/cinema/heroes/qz-*.ts` · live progress: `docs/progress/09-could-a-superintelligence-do-that.md`.

Builders fill in their blocks (shot table rows, shared hero API summaries, recipes); the director completes the release section.

## Song order
| time | section | builder | file |
|---|---|---|---|
| 0–21.0 | intro | A | `sections/intro.ts` |
| 21.0–31.9 | ch1 | A | `sections/ch1.ts` |
| 31.9–54.9 | v1 | B | `sections/v1.ts` |
| 54.9–74.9 | v2 | C | `sections/v2.ts` |
| 74.9–85.9 | ch2 | E | `sections/ch2.ts` |
| 85.9–106.2 | v3 | C | `sections/v3.ts` |
| 106.2–122.1 | bonus | D | `sections/bonus.ts` |
| 122.1–138.2 | br1 | D | `sections/br1.ts` |
| 138.2–151.9 | br2 | D | `sections/br2.ts` |
| 151.9–170.9 | final | E | `sections/final.ts` |
| 170.9–191.6 | outro | E | `sections/outro.ts` |

Section boundaries are decided by `sectionAt` in `video.ts` (pull-in for sung pickups, hold-back for lines that run past a downbeat); the times above are approximate.

## A · INTRO + CH1 (builder A)

Files: `sections/intro.ts` (+ `intro-time.ts` word times, `intro-card.ts` the test-card monitor, `intro-rule.ts` the house-rule card, `intro-hud.ts` the cast supers), `sections/ch1.ts` (+ `ch1-time.ts`). Shared heroes: `heroes/qz-studio.ts` (STUDIO NINE; parts in `qz-rig.ts` light rig, bulbs, beams and house materials · `qz-fx.ts` mirror deck, tinsel curtain, scrim singers · `qz-house.ts` audience and TV cameras · `qz-board.ts` the tote board) and `heroes/qz-chorus.ts` (the chorus kit). Words: copy.ts `STUDIO_WORDS`, `CHORUS_WORDS`, `INTRO`, plus `SHARED` (show name, rule, cast, ceiling sign).

### STUDIO NINE API (`heroes/qz-studio.ts`; the full reference is the file header)
- `const S = await QzStudio.create(cin, { reflect?, audience?, words?, panel? })`, then `ctx.group.add(S.group)`.
- Layout (metres, +z toward the audience): deck top y = 0, x −8.2…8.2, z −6.4…+3.4 (apron edge); house floor y = −1.0. `STUDIO.slots`: `lectern` (−3.5, 0, 1.5) yaw 0.3 · `podium` (3.5, 0, 1.5) yaw −0.3 · `mark` (0, 0, −0.6) · `curtain` z −3.15 · `plinth` (0, 0, 0.9), top at y 1.0 when risen · `floor` { pos (0, 0, 2.87), yaw 0, width 7.8 } · `board` · `scrim` · `logo` · `signs` · `portal` · `door` · `cams` · `audience` · `tower`. Named framings `STUDIO.cams` (house, wide, hostess, podium, lectern, plinth, board, floor, tower) via `studioCam(cin, name, o?)`.
- Groups: `S.stage` rides up with `rise` (parent anything standing on the set to it) · `S.house` (audience, cameras, bridge) · `S.plinthTop` (exhibits; turns and rises) · `S.outside` (beyond the back door; builder C).
- Every sub-frame after `cin.shot`: `S.update(cin, { t, ...studioBeat(ctx.clock, t), rise, lights: { foh, down, mid, up, back, follow, exhibit, spill, work }, follow: { target, radius }, special, haze, bulbs, chase, logo: { lit, words[5], letters, flare }, signs: { yes, yesFlare, applause, oooh, onAir, ceiling }, curtain, curtainV, board: { lit, ding, would }, plinth: { rise, turn, dome, glow }, singers: { lit, punch, snap, sway }, audience: { lean, hands, clap, house }, cams: [{ tally, turret, pan, tilt, pos, screen }], door, tower, deck: { reflect, blur } })`, then `gradeStudio(cin)`.
- Tote board (setup): `S.board.land(row, T, text).set(row, t, text).riffle(row, t0).lamp(row, t, 'yes'|'no'|'off').compile()`; row 0 = headline (14 cells), rows 1–3 = body (18 cells + a ✓/✕ lamp).
- `S.anchor(name)` world points for callouts; `S.cams[i]` TvCam (`lensWorld()`, `tallyWorld()`, `viewfinder`); `S.env` the studio reflection map (or `qz-rig.ts` `qzLacquer/qzBrass/qzGold/qzChrome/qzSatin/qzGlass`).

### Chorus kit API (`heroes/qz-chorus.ts`)
- `const T = chorusTimes(ctx, 'ch2')` (every word by lyric text) · `chorusProgram(S.board, T, words?)` in setup · `const c = chorusState(T, t)` then `S.update(cin, { t, ...beat, ...c, ... })`; `c.cue` holds impulses for camera kicks (doThat, ding, yes, would, physics, smart).

### Shot table
(first pass; filled in as the shots are refined)

## B · V1 (builder B)

## C · V2 + V3 (builder C)

## D · BONUS + BR1 + BR2 (builder D)

## E · CH2 + FINAL + OUTRO (builder E)

## Release (director)
