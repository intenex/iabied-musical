# al-a (builder A): intro + v1, the film stock, the house — working note

Brief: `docs/progress/16-i-dont-want-to-be-alarmist-briefs.md` › Every builder + al-a. Node 22 first:
`export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH`. Snapshot port 5211.

## Done
- `src/cinema/heroes/al-film.ts` v0 (a6bf3b5): FilmStock overlay + grade, filmT, silver/ortho/silverMat, stencilDye, Intertitle, filmScreenMaterial. API relayed to the director.
- `src/cinema/heroes/al-house.ts` v0 (1346256): THE TRANQUIL, named framings, houseGrade. API relayed.
- `sections/a-time.ts`: intro + v1 word times.

## Plan (shot lists, aligned times)
INTRO: H0 0–0.45 dark house mid-aisle among the hats · H1 0.45 beam snaps on, the screen glows behind the tabs · H2 0.65–1.75 tabs part on the programme card · H3 1.6–2.94 push into the screen, the film overlay fades in · F1 2.94–7.42 the crooner's sound short before a painted drape (tip boater on "Folks,", wave on "alarmist,") · F2 7.42–12.7 the premise card · F3 12.7–13.95 crooner close, pinch on "teeny" · F4 13.95–15.15 the tiny card · F5 15.15–17.8 the calendar leaves fly back (reverse), reel cards flash on "history's"/"full", lands on 1921 on "ones" · F6 17.8–19.95 "Maestro!" snap, iris out, cue dot.
V1 (sepia): S1 19.95–21.9 REEL 1 card · S2 21.9–25.82 the lab (door lettering, the bottle up on "notion") · S3 25.82–27.6 pipette into the engine's GASOLINE cup on "lead" · S4 27.6–30.12 the ETHYL lantern slide with its fine print (cars ran fine without it) · S5 30.12–32.45 the lead gauge: red POISON on "poison", a gloved hand turns ALARM, black NOT PROVEN on "proven" · S6 32.45–34.45 the toll card · S7 34.45–36.55 the basin stunt, flash pans on "press", black hand to SAFE AS CAN BE on "safe" · S8 36.55–38.15 the front page spins in · S9 38.15–40.5 the calendar's 1923 VACATION stamp, AGAIN on "second" · S10 40.5–41.69 iris out on his smile.

## Next
Build intro + v1 for real (C's crooner/Midgley, B's lead gauge, D's slide/page/calendar), copy.ts block A, EDIT.md block A; 3+ review rounds both aspects; qa-fit; refine al-film and al-house.

## Commands
- frames: `npx tsx render/frames.ts --video alarm-3d --at 1,2.5 --out <scratch>/al-a/rN --sheet` (+ `--w 1080 --h 1920`)
- qa-fit: `npx tsx render/qa-fit.ts --video alarm-3d --from 0 --to 41.7` (+ portrait)
