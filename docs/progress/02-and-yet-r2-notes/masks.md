# ay3-masks: item 1, the six god masks (notes for whoever resumes)

**Job:** rebuild the six god masks (and the ch3/outro human mask) as true 3D sculpted heads at the shoggoth's level (`heroes/shoggoth.ts`). Keep every `poseMask` pose, the jaw, the eye glow and the API that sections call. Brief: `docs/progress/02-and-yet-r2-briefs.md` (## ay3-masks) and `docs/progress/02-and-yet-r2.md` item 1. The user's screenshot is `docs/img/feedback/02-and-yet/01-god-avatars.webp`.

## State (2026-10-05)
- **LIVE.** The 3D heads are the default. Deleted: the `?masks3d=1` flag, the old relief sculpts (`MASK_DEFS` and the height-field mesher), the relief `maskMaterial()`, and the mouth cavity card. `godtable.ts` builds every mask from `MASK3D`. The pose API is unchanged, so sections need no edits.
- Three director rounds are done (round 1 sculpts, round 2 one medium, round 3 fixes):
  - tiger: a Bengal tiger head with a true profile and painted stripes;
  - redwood: the tree itself (the trunk runs up into a narrow conical canopy of drooping foliage tiers, `REDWOOD_TIERS`, with gilt cones), with a green-man face of bark plates and burls;
    - Never return to a radiating frond fan or a strand beard. The director flagged that as a "war bonnet on a tiki mask" caricature.
  - scorpion: a threat display turned three-quarters (`SCORP_YAW`), with a plated body and the tail arched over its back;
  - whale: a SPERM whale (to match its piece, its card art and the brain brag), turned three-quarters (`WHALE_YAW`), tapering into flukes;
  - bacteria: a glassy bacillus with no drawn face. Its eyes are glowing inclusions inside the cell. It also has pili and a trailing flagella bundle;
  - smallpox: a brick virion covered in hard knotted drupelets with gilt crests, a carved crack grin (in frame at 52 s) and ember eyes bored deep;
  - human: a white gesso volto with calm half-lidded gilded eyes and closed lips.

## The medium (all seven: one commissioned set of carved temple masks)
- **Carving:** camphor wood with gouge marks (`tool`).
- **Lacquer:**
  - a black lacquer ground (`under`);
  - the god's colour lacquer (`base`);
  - white gesso for the pale parts (`base2`);
  - black inlay (`inlay`).
- **Gold leaf** (`gild`) goes on painted gilt and on the high points (`giltHi`, from the mesh convexity `aCv`).
- **Age** (`wear`):
  - the colour rubs through to the under-coat on the ridges;
  - the sharpest edges are worn to bare wood;
  - the leaf is worn to its red bole;
  - soot sits in the hollows.
- **Line work** is fine incised detail only (`ink`, `ink2`, `lineK`, `lineW`), gold-filled where `ink` is brighter than the lacquer.
- **Light:**
  - the mask's own key lamp (`key`, `keyK`, `keyCol`, with a soft shadow baked through the SDF `aSh`), pooled from above;
  - a bounce from below (`belly`);
  - the table rig kept tiny (`rigK` ≈ 0.02);
  - the god's colour only in a tight back rim (`rimK`) and the eyes.
- **Special cases:**
  - Scorpion keels: mother-of-pearl (KIND 2 `aux`).
  - Bacteria: translucent over its interior march; it is dark when unlit.
  - Smallpox sockets glow (KIND 5 `aux`).
  - The human's key comes from its cold fill (KIND 6), with less soot.

## Files
- `src/cinema/heroes/ay-masks.ts`:
  - the SDF kit: `ell`, `cap`, `rbox`, `torusZ`, `smin`/`smax`, `frame`/`local`, `Stroke`, `Marks2`, `march`;
  - the tube builder;
  - `buildMaskGeometry`: surface nets, paint, cavity AO, convexity, key shadow, tubes;
  - `maskMaterial3D`, the shader per `KIND` (0 tiger … 6 human);
  - the look-dev hooks `MASK_DEV` (`?maskdev=`) and `?maskclay=1` (clay) / `2` (convexity).
- `src/cinema/songs/andyet/sections/table-masks.ts`: one `Mask3D` per head (`tiger3` … `human3`) and `MASK3D` (keep it exported: godtable imports it).
  - Each `Mask3D` has: `sculpt()`, `eye`, `jaw` (`x`/`yaw` for turned heads), `mouth`, `top`, `chainX`, `look`, `wave` and `yaw`.
  - `turned(S, yaw)` turns a sculpt inside its mask; the eyes and jaw follow it.
- `src/cinema/heroes/godtable.ts` (the mask parts only): `maskInfo()`, `mask3DGeometry()`, `makeMask`, `poseMask`, `devUniforms()`.
- `src/cinema/labs/masks-lab.ts`: the look-dev lab. The integer part of t picks the view:

  | t | view |
  |---|---|
  | 0 | wide |
  | 1–6 | CAM.mask |
  | 7–12 | three-quarter |
  | 13–18 | from below |
  | 19–24 | profile |
  | 25 | humans, wide |
  | 26–31 | human close-ups |

  A fraction of .75 opens the jaw (the laugh).

## Look-dev and review
- Lab: `npx tsx render/frames.ts --lab masks --video andyet-3d --at 1,2,3 --out <dir>`. Pass `--q` only with a value: an empty `--q` breaks the lab name.
- Stable renders: build a snapshot with `npx vite build --outDir <scratch>/dist`, serve it with `npx vite preview --outDir <scratch>/dist --port 5261 --strictPort --host 127.0.0.1`, and render with `--base http://127.0.0.1:5261`.
- Scratchpad: `/private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/3977edae-7df7-43dd-a0db-bbbc85ed4d10/scratchpad/ay3-masks/`. The rounds are in `r1/`, `r2/` and `r3/`, the look-dev in `colN/`, and `look.sh` makes a sheet from lab views.
- Use Node 22: `export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH`.
- Film times: 2.5, 5, 8, 10.5, 13, 16, 24, 27, 31, 36.2, 46.8, 52, 52.8, 81.6, 150.9, 154.8 and 170, plus the outro at 188, 192, 196, 200 and 205. Render each time in 16:9 and again with `--w 1080 --h 1920`.
- Setup cost is about 25 s to mesh all seven heads; the scorpion is the slowest at about 7 s.

## EDIT.md lines (sent to the director, who applies them)
- Line 67, "`sections/table-masks.ts`: the mask sculpts, as height fields.", becomes "the god masks, one sculpted 3D head per god plus the human mask (SDFs meshed once at setup; `MASK3D`). The kit, mesher and material are in `heroes/ay-masks.ts`."
- Line 91, "Change a mask's look …", becomes "each head is a `Mask3D` (`tiger3` … `human3`):
  - `sculpt()` is the form;
  - `eye`, `jaw` and `mouth` are the face;
  - `look` is the medium;
  - `yaw` turns the head;
  - the shader is `maskMaterial3D()`;
  - the heraldic colours are `GOD_HEX`;
  - look-dev is `labs/masks-lab.ts`."

## Next step
Done (director's last three fixes, 2026-10-05):
- human masks: cold, matte, blue-grey moonlit porcelain like r1 (`keyCol` 0xa9bde4, `keyK` 0.75, `gloss` 0.22, a side key, `rigK` 0.3 so the god key models it in ch3), no halo, closed quiet lips, the shell's back a black-lacquered concave interior with a gilt rolled rim (`rimD`);
- smallpox: the core blocks are gone. The crack shows a dark cave with a deep ember glow (KIND 5 mouth shading), the crack's lips are black lacquer, and the jaw's stretch band is painted mouth (no gilt);
- whale and scorpion lifted in their looks only (`belly`, `keyK`, `rimK`, the scorpion's base).
Check frames: scratchpad `fix5/` (154.8, 155.2, 188, 192, 205 in 16:9; 155.2, 192, 205 in 9:16) and `fix8/` (52, 52.8).

## Commits
- 7774a8c: the first pass of the 3D heads, behind the flag.
- 203607d: the look-dev lab.
- b578313: the material WIP and the tiger's 2D markings.
- 06202ed, 83104f4, ae10728, 41c4e21, e95c717: round 1 resculpts (tiger, scorpion, sperm whale, redwood, then smallpox, bacteria and human).
- ad0baa5: round 2, one medium for the set.
- 8838cc4: turned heads; the scorpion turned three-quarters.
- 95b3f99: LIVE. The flag and the relief code are deleted.
- 519e8e9: round 3, with the redwood as the tree plus a green man, the whale's flukes and value, the smallpox knots and raised grin, the scorpion's mass and belly light, and the calm gilded human face.
- 7fa955a: the human face calm from below.
- (this commit) human masks cold matte porcelain with a lacquered back and rim; smallpox crack without blocks; whale and scorpion lifted.
