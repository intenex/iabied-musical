# The site

**Status:** working first draft in `src/site/`. Run `npm run dev` and open http://127.0.0.1:5178.

## Structure

```
#/            Curtain: title typesets itself; two doors (the first: Watch the whole show)
#/show        The whole show as one film: book scenes and songs back to back (docs/16-the-show.md)
#/show/:item  …from one item (book-03, easy-call…); add /play for Play along
#/doubt       Intake form: "Which part don't you buy?" (17 doubts + your own words)
#/song/:id    Theater: live video (or lyric plate), transport, "Where are you now?", rail
#/map         Constellation: the argument as a spiral of stars and threads
#/act         What you can do (calm, lawful, specific)
```

## Look and feel

- **The backdrop is the engine.** Every page sits on a live canvas from the same CHERENKOV engine as the videos: night stock with paper grain, a hairline specimen grid whose crosshairs wake up near the cursor, drifting embers, and **the growth**. It starts as a seed at the bottom of the page and spreads across the site as you watch more of the show. Progress is felt, not scored.
- **Paper cards on night stock.** Forms (the doubt intake, the act page) are bone-white sheets with print grain and rubber-stamp buttons. Chrome is hairline mono.
- **Type.** Fraunces (variable) for the human voice, Martian Mono for the machine and instruments, Inter Tight for UI. Headlines typeset letter by letter via the variable weight axis, so they swell into place instead of fading in.

## The theater

- **Live video.** Songs with a code video render in real time at the container's shape. On a phone held upright, the video is *recomposed* for 9:16 rather than letterboxed. Transport shows section ticks from the score.
- **Plates for songs in production.** Title, hook, claim, genre and engines, plus the full lyric sheet (loaded from `songs/*/lyrics.md`), so every song is explorable from day one.
- **"Where are you now?"** appears when a song ends, or anytime from the button: three preset exits, free text, and **Continue the show**.
- **The rail** (desktop right, mobile bottom sheet) has two tabs:
  - **The program:** all 19 songs by act, with a LIVE badge and watched markers.
  - **Talk back:** the conversation.

## Talk back (the Guide)

- `POST /api/talk` streams text; the reply ends with structured metadata (`next`, `why`, `followups`).
- **Kinetic typesetting.** Words mount as they arrive and grow in (blur to sharp, weight swelling then settling). `*Key phrases*` light up in Cherenkov blue with an underline that draws itself. Reveal is paced to a steady reading rhythm regardless of network bursts.
- When the reply settles, a **next-song card** and **follow-up chips** appear.
- Providers: OpenAI-compatible, Anthropic, or an **offline mock** (default) written in the Guide's voice.

## Planned next

1. **The page gets eaten.** During the Sable songs the growth creeps over UI elements. After No. 12 the page is briefly "optimized" (DOM nodes converted into the machine's favorite things), then restored with: *"That's what 'atoms for something else' looks like."*
2. **Personalized frames.** The viewer's own objection appears inside the next video; for example, No. 03's probability panel predicts the next word of *their* sentence. The `VideoContext.personal` hook already exists in the engine.
3. **Voice mode.** TTS with word timestamps, highlighted with the same karaoke engine as the lyrics.
4. **Personal verse.** A 30-second generated song answering the viewer's specific objection, sung by the show's Personas (budget permitting).
5. **Share cards.** Any frame can become a still or a 9:16 clip with the lyric burned in: "the song that changed my mind".
6. **Playbill view.** A printed-program layout of the whole show, with notes from the book per song.
7. **Performance tiers.** Auto-lower the resolution and bloom levels on weak GPUs, and fall back to pre-rendered MP4s when WebGL2 is missing.
8. **Deploy.** Vercel or Cloudflare with `/api/talk` as an edge function (the Vercel connector needs authorizing first).
