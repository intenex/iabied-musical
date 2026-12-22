# A trailer that invites people into the musical

The homepage now sells the experience of the musical itself. Its central invitation is the actual story: a dream job building powerful AI, and a sister with one night to change her brother’s mind. Watch the musical remains the primary action, before the footage on a phone. Research and experiments sit in an optional companion below the invitation.

The trailer contains no character shots. It uses excerpts from the existing programmatically rendered Easy Call, Grown, Not Crafted, Ice Cream, First Try, Prompt Critical and Where There’s Life films. Glass and growing branches lead into unexpected rewards, a cassette with no rewind, an escalating reaction, and a warm embroidered city. Two short text beats frame the question and the possibility of changing the ending; the final title invites the viewer into the show. These are excerpts from an artistic adaptation, not footage of real AI incidents.

The 44.137-second soundtrack is the musical’s existing instrumental overture, `public/show/audio/book-00.m4a`. Its AAC packets are copied unchanged. Cuts follow its musical changes to within one video frame. No AI-generated video, external generation request, new voice, or paid API call is involved. Original cinema code, songs, audio and film renders remain unchanged.

## Media and operation

- Full trailer: 1920 × 1080, 30 fps, H.264/AAC. Requested only by the explicit Watch trailer with sound action.
- Automatic preview: 16-second 1280 × 720 local reel with no audio stream, approximately 4.8 MB. It pauses outside the viewport or when the document is hidden. A deliberate Pause survives returning.
- Reduced motion: poster first, with no video source attached until explicit playback. A later OS motion-preference change resets the preview override.
- Sound trailer: native controls, no loop, retained final frame and Replay. Leaving the screen pauses it; returning never resumes audible playback automatically. Back restores the silent preview and its earlier pause preference.
- Keyboard: Watch, Retry and Replay hand focus to the native video; Back returns focus to the restored trailer button. The existing musical player remains independent.

`tools/observatory/build-musical-preview.py` is a manual local authoring command requiring FFmpeg, Pillow and the original renders. It creates only landing-owned derivatives, uses task-owned temporary intermediates, and removes those intermediates on exit. `public/landing/musical-preview.json` records every source interval, crop, frame count, soundtrack hash and final output hash. The cassette has a slight 1.125 time expansion to stop before the next shot; its crop removes the original karaoke and explanatory overlays. The city crop excludes the original animal border.

## Verification and limits

Candidate 5’s seven UI source files passed independent review. Ten lifecycle/race tests cover preview eligibility, explicit pause, source handoff, audible visibility boundaries, stale play requests and disposal. The final combined regression run passes 180 tests across the homepage and the accompanying learning/scene work. Full isolated TypeScript checking and production build pass; existing unrelated bundle-size and mixed-import warnings remain.

Native browser checks at 320, 390 and 1440 pixels show no horizontal overflow and put the Watch action before the preview on phones. Actual checks verify explicit sound playback, 1080p decode, keyboard focus, offscreen pause without audible autoresume, Back focus, persistent preview pause, full 44.137-second completion and Replay. The Watch link opens the existing overture with the trailer unmounted. Captured warning/error logs are empty. The homepage no longer mounts its hidden WebGL backdrop.

Independent art review accepts the selected final output frames after three passes removing clipped original lyric/HUD fragments. Final frames show no characters. This is finite visual review, not an automated certificate for every frame. Native OS reduced-motion switching, comprehensive screen-reader behavior, physical devices, network-throttled performance, speaker listening and audience conversion are not claimed. The soundtrack’s provenance and unchanged audio data are verified separately from listening quality.

Exact source manifests, original native captures, output-frame witnesses and review reports are retained locally under `out/observatory-qa/one-hundred-thirty-third/`.
