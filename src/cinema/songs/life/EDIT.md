# Edit map · No. 19 "Where There's Life" (video id `life-3d`)

Storyboard: `docs/storyboard-19.md` · brief: `docs/book/19-where-theres-life.md` · every on-screen word: `copy.ts` · colours: `palette.ts` · lyric voices: `look.ts` · sections: `sections/` · shared heroes: `src/cinema/heroes/wl-*.ts` · live progress: `docs/progress/19-where-theres-life.md`.

Builders fill in their blocks (shot table rows, shared hero API summaries, recipes); the director completes the release section. Renders and tsc need Node 22: `export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH`.

## Song order
| time | section | builder | file |
|---|---|---|---|
| 0–16.73 | intro (the hall before sunrise; the title board; the glide along the hanging) | A | `sections/intro.ts` |
| 16.73–44.62 | v1 (Panel 4, 1972: the plane parts, the fall, EASY CALL: SHE'LL DIE, SHE LIVED in gold; the dawn's first step) | A | `sections/v1.ts` |
| 44.62–71.67 | v2 (Panels 1–2: two bombs, the second sun; the nuclear war stitched in advance: the fire, the fallout, the dead; the first stitch lifted) | B | `sections/v2.ts` |
| 71.67–86.94 | ai (the last panel on its frame: the race in ink, the inked IT and thesis; nobody's built it yet; the gold needle beside the IF) | E | `sections/ai.ts` |
| 86.94–121.54 | ch1 (the war unpicked; the work stitched in its place; AND THERE WAS NO NUCLEAR WAR; the dawn's second step) | B | `sections/ch1.ts` |
| 121.54–135.12 | v3 (Panel 3, 1962: B-59, three officers must agree; LAUNCH, LAUNCH, NO; the dawn's third step) | C | `sections/v3.ts` |
| 135.12–163.04 | alone (Panel 5: each thinks they're the only one; the back of the cloth, one thread; the signatures; "You're not alone!": the sun through the linen) | C | `sections/alone.ts` |
| 163.04–190.88 | ch2 (Panel 6: the procession of everyone; they lift up their voice) | C | `sections/ch2.ts` |
| 190.88–216.72 | bridge (Panel 7: speak up, write and vote; then live well: bath time, reading, tennis, teaching, singing, a pint and darts; the frightened sheep) | D | `sections/bridge.ts` |
| 216.72–240.10 | prayer (the sampler: may we be wrong; it fades in the sun; then the needle pierces the last panel: "But we will not…") | D | `sections/prayer.ts` |
| 240.10–280.75 | final (full morning: the gold IF, the thesis stitched and never struck, every hand raised, the sun rising behind the frame) | E | `sections/final.ts` |
| 280.75–291.57 | outro ("And win.": the sun clears the sill; the needle in the cloth; the end card) | E | `sections/outro.ts` |

Section boundaries are decided by `sectionAt` in `video.ts` (pull-in for sung pickups, hold-back for lines that run past a downbeat); the times above are what it gives for this take.

## Shared words (director)
`copy.ts` › `SHARED`:
- the slate and the museum's title board;
- every panel's stitched captions in the Bayeux idiom and its museum label (heading, lines, and the line that maps it to AI): `bombs`, `war` (the fate stitched in advance, its three tags, the work that replaced it), `b59` (the votes), `fall` (the verdict tag, SHE LIVED, the border's Ecclesiastes), `alone` (the lonely scroll, the reveal, the signatures), `voices` (the procession's banderoles), `life` (the vignettes), `sampler` (the verse, WROUGHT BY), `last` (the inked race, IT, the thesis, the IF, THE REST IS NOT STITCHED YET);
- the checked `facts` and the end card.

## Lyric looks (director)
`look.ts` › `LIFE`:
- the narrator in madder-red italic on a parchment banderole (`serif` on `bandRed`);
- the skeptic in black upright (`roman` on `bandInk`);
- both and the choir in gold (`serif` on `bandGold`);
- the narrator's spoken line and whisper on a printed slip (`roman` on `print`).

`stitch`, `goldwork`, `sampler` and `label` grounds are proposed for the kit (storyboard › The voices on screen); `look.ts` switches to them when they land, and no section changes.

## The dawn (A's wl-hall)
`dawn(t)` lights every shot; its steps are keyed to sung words (v1 "lived.", ch1 "Rise", v3 "here", alone "alone!", the final chorus, outro "And win."). To move a step, change its word key in wl-hall's header table, never a bare time.

## A · INTRO + V1 (builder A)

## B · V2 + CH1 (builder B)

## C · V3 + ALONE + CH2 (builder C)

## D · BRIDGE + PRAYER (builder D)

## E · AI + FINAL + OUTRO (builder E)

## Release (director)
- Video id `life-3d`, catalog slug `where-theres-life`, audio `public/audio/where-theres-life.m4a`, timing `public/timing/where-theres-life.json`, length 291.57 s.
- Phone highlight start: (the director picks it at release; the final chorus's key change at ≈240.10 is the candidate).
- Re-render one moment (both aspects): `npx tsx render/frames.ts --video life-3d --at <t> --out <dir>` and the same with `--w 1080 --h 1920`.
- Release r1: as Nos. 14–17 (`docs/11-editing.md` › Re-release; chunked renders from an isolated worktree, `render/phone.sh`, `render/hls.sh` into `out/films-site/where-theres-life/r1`, 720p fallbacks, wrangler, the catalog `film` entry, the Vercel deploy from a clean worktree). Commands filled in at release.
