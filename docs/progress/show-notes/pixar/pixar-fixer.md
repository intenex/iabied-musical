# pixar-fixer: the critic r8 MUST FIX defects (2026-10-18, 05:58-06:35 UTC)

Stills are under the session scratchpad, `<S>` = `/private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/694317f8-a327-4410-9ff1-8b6931ad5d40/scratchpad/pixar-fixer`.
Note: frames.ts output depends on the `--at` list (the follow-through/secondary state runs over the sampled times), so compare a before and an after rendered with the same list.

## Landed

1. `93cffaed` **Felix's jaw band** (materials.ts, sculpt-face.ts).
   - The dark part of the band was the head's baked occlusion under the jaw (the neck and chest bake it near black) plus the neck's own contact shade.
   - `SKIN_UNDER_AO`/`SKIN_UNDER_AO_AT` shed most of that occlusion where `JAW_UNDER` shades. `NECK_JOIN.ao/aoFade/shade/shadeFade` are softer. `JAW_UNDER` is softer and wider (0.5, ny -0.15..-0.85).
   - `STUBBLE_TURN` fades the stubble before the jaw turns under. `STUBBLE_LIP` widens the clear ring round the lips, so the corners are clean.
   - `SKIN_UNDER_HUE` puts a cool light on down-facing skin into the skin's hue and takes off its gloss. It never touches warm light or the mouth.
   - Before/after: `<S>/c01jaw.png` vs `<S>/after1/c01jaw.png` (01 at 89.6), `<S>/c16jaw.png` vs `<S>/after1/c16jaw.png` (16 at 24.0), and side by side in `<S>/cmpj.png`.
   - 01 now reads as a soft skin turn. In 16 the brown strap is gone.
2. `facf93f8` **June's neckline** (sculpt.ts `ROLL_NECK`).
   - The collar roll's side point was 6 cm off the neck's axis with a 2 cm radius, so it sank 1 cm into the 5 cm neck. The cut drew the stepped edge.
   - Before/after: `<S>/cmpcolz.png` (01 at 39.8, the critic's region), `<S>/cmp16col.png` (16 at 33.0), and portrait after `<S>/p.png`.
   - QA 01 36-44: two skin-through hand patches (39.70, 36.30, port) reproduce with the old roll too, so they predate this change.
3. `26244a87` **The 14 head snap** (perform.ts `LOOK_BACK`, look.ts, `PerformCtx.side`).
   - The cause: near straight behind, LOOK_BACK picked the shoulder by the shot's camera at t. At the 1.7 s cut that camera changed sides, and June's head and bun swung from one shoulder to the other in one frame.
   - The shoulder now comes from the scene's master wide (`cams.wide`), which doesn't change at a cut.
   - With the target's own shoulder alone (tried first), 19 at 59.70 whipped at 113 rad/s and jumped 32.6 cm. With the master wide, 19 58.5-60.5 is clean.
   - QA 14 0-18 (head-whip, jump, snap): clean.
   - Before/after with a fixed camera (`--q '&toycam=wide'`): `<S>/s14wz.png` vs `<S>/s14yz.png` (1.6, 1.68, 1.77, 1.85, 2.02).

## Left, and the next step

- **16's lavender sliver** at the very bottom of Felix's jaw (16 at 24.0, about x 1000-1100, y 625-635). Nothing in the skin shader changed it: AO, re-hue, gloss, glow and the neck's terms all left those pixels identical.
  - Next step: find which mesh draws it. Try `&toyhide=` on the mouth bag, the face and the head, or a debug colour per material.
  - The `toyGlowCol` path had no effect in 16, and neither did an exposure-key bounce.
  - Follow-up (06:33-06:43, reverted): the sliver is on the face mesh (face.ts `faceM`). It stays with `&toyhide=head,neck` and goes with the face material painted flat. Taking the indirect specular off down-facing skin changed nothing. Widening `SKIN_UNDER_HUE`'s range to a normal y of 0.15..-0.25 only greyed it. Next: the face mesh's own `ao` and `toyShade` there (its rest normals may face back, not down, so `JAW_UNDER` misses it).
- **The kettle beat's acting** (critic r8's "better still"): June doesn't react to "One try. Fine.", and her turns have no eye lead or blink.
  - The snap is fixed, but a turn led by the eyes with a blink, and June turning toward Felix on his line, are still to do (perform.ts GLANCE/look track, pure in t).
- The materials.ts change touches every skin in down-facing cool light (Ada, Okafor, June too). It was checked only on Felix in 01 and 16.
  - Next step: a look at 19 at 60.6 and 06 (cool light) on the next pack.
