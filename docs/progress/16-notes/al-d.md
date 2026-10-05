# al-d working note (No. 16, builder D: v3 + today + bridge; the press)

Brief: `docs/progress/16-i-dont-want-to-be-alarmist-briefs.md` › Every builder + al-d. Edit map: `src/cinema/songs/alarm/EDIT.md` › D.

## Done
- **al-press (shared hero)** v0 4edcbe5, then polish fe40959 (the slide's condenser mottle, a lens fringe at the mask edge, stronger dye pooling). Used by al-b (chorus slides) and al-a (v1-art).
- **v3, today, bridge** built and reviewed in both aspects (rounds 1–3): every shot keyed to words (`d-time.ts`), every word in copy.ts (PRESS, D_V3, D_TODAY, D_BRIDGE), EDIT.md block with shot tables, recipes and commands.
- v3: town on a long lens (the wheel against the station's pillar of light), wedding window with the flash and the fallout, the desk (the stamp held in the official's fist, the backhand brush with friction, the ORDER revealed; qa-contact clean), REEL 4, the empty studio, the dialogue title, the radio (red to >50%, black up on "said", the transcript, back down on "down"), C's quartet iris inset on the aside, the respect title.
- today: the calendar (short shutter), the spun-in paper and its halftone photo, the tea table (doily card, today gauge, the ribbon bow on "sweet").
- bridge: the boiling white-line cartoon (engineer, PAY envelope, the dream, the Titanic and the lifeboat fleet, the AI ship), the freeze and gate burn, the dark house (booth fire, the beam guttering through smoke).
- 9:16 layouts: desk and tea stack their props; studio, transcript card and the cartoon reframed.
- qa-fit clean 116.3–174 in both aspects.

## Self-scores (round 3; 16:9 / 9:16)
| row | v3 | today | bridge |
|---|---|---|---|
| Form | 4/4 | 4/4 | 4/4 |
| Light & material | 4/4 | 4/4 | 4/4 |
| Depth & optics | 4/4 | 4/4 | 3/3 (a flat cartoon by design; the dark house 4) |
| Camera | 4/4 | 4/4 | 4/4 |
| Type | 4/4 | 5/5 | 4/4 |
| Sync | 5/5 | 5/5 | 5/5 |
| Idea | 5/5 | 5/5 | 5/5 |
| Lyrics | 4/4 | 4/4 | 4/4 |
| Clarity | 5/5 | 5/5 | 4/4 |
| Style | 4/4 | 5/5 | 4/4 |

## Next (if more time)
1. Wedding: a warmer pool of room light; more of the couple's tenderness (C's poses).
2. Bridge: more drawn detail in the dream (cities' windows, the rocket's flame), a richer burn edge if A extends the burn.
3. Town: a bench and a lamp in the near foreground for depth.

## Commands
```bash
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
SP=<scratchpad>/al-d
npx vite build --outDir $SP/dist --emptyOutDir && npx vite preview --outDir $SP/dist --port 5214 --strictPort --host 127.0.0.1 &
npx tsx render/frames.ts --video alarm-3d --base http://127.0.0.1:5214 --at <times> --out $SP/rN --sheet   # + --w 1080 --h 1920
```
