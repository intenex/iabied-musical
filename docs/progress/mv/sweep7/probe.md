# Sweep 7: the collision probe (mv7-probe)

## RESUME HERE (2026-11-01, wrapped at the coordinator's WRAP UP)

**Done.** `tools/mvqa/collide.mts` (+ `collide-page.ts`, `collideall.sh`, `collide_md.py`) is on `origin/mv7-base`. It's validated on No. 15 (`gold-3d`, 38–43 s, both aspects): it flags the pop-up figures vs the town plate's flap (`GdBook.flap gd-book.ts:2003` ⟂ figures added at `v1.ts:425`):
- 38.60–38.93 s: the figures rise through the flap while it's still flat (worst 38.80; depth about 104 px in 16:9, 115 px in 9:16).
- 38.53–42.67 s: the bowing heads stay pushed into the upright flap (10–13 px deep, cut 50–70 px).

I checked 42.67 by eye: the right-hand figure's head is in the page. Other partial runs:
- No. 02 (whole film, 16:9): the noise sources are fixed (see Tuning).
- No. 10 (0–60 s): its hall contacts now classify as static.

**Not done.**
- The all-films sweep: no `collide/NN.md` lists yet.
- No. 02's 78.0 s hits are unverified. Marked frames are in the scratchpad, gone after the session; redo them with `--png`. The two hits:
  - the saturn piece's Lathe ⟂ the godtable's "1,700" type, 59 px;
  - `ch-rig.ts:94` ⟂ `ch-rig.ts:88`, 20 px ≈.

**Next step, exactly.**
```
cd ~/code/iabied-musical && git fetch -q && git worktree add --detach out/wt-mv7-probe2 origin/mv7-base
bash tools/dev/filmtree.sh mv7-probe2 5312     # deps are already in out/cache/collide-deps
cd out/wt-mv7-probe2 && nohup bash tools/mvqa/collideall.sh 5312 > ../collide/run.log 2>&1 &   # 2 at a time
# as each film's two .json land in out/collide/:
python3 tools/mvqa/collide_md.py <id> > docs/progress/mv/sweep7/collide/NN.md
```
Then:
1. Look at the top rows with `--png` (crop, ≤960x540) and fill the verdict column with `--verdicts`.
2. Push each list to `origin mv7-base` as it lands.

A whole film takes about 5–10 min per aspect on the loaded Mac. No. 02 took 559 s; its 100k-vertex skinned pieces are the slow part.

## How to run it

The header of `tools/mvqa/collide.mts` has the full usage.
```
npx tsx tools/mvqa/collide.mts --video gold-3d --base http://127.0.0.1:<port> --from 38 --to 43 [--w 1080 --h 1920] [--png <dir>] [--json f]
```
It needs:
- a dev server;
- `three-mesh-bvh@0.9.17` in `out/cache/collide-deps`, installed with `npm install --prefix … --legacy-peer-deps`. Never install into the checkout's `node_modules`.

How it works:
- It patches `Cinema.prototype.frame` (as campath does) and poses each frame without rendering.
- It bundles `collide-page.ts` and three-mesh-bvh with esbuild, against the page's own three.
- It tags every object with the code that added it: the page's `song.ts` is served with an `Object3D.add` patch. Reports therefore read `@GdBook.flap gd-book.ts:2003`; line numbers are near the source line, not exact.

**What it reports:** one interval per object pair, with:
- depth: a lower bound on the penetration, in release px at the contact;
- cut;
- vis: whether the crossing isn't hidden behind something else;
- the worst frame and where it is on screen;
- `≈` when a side's vertices are moved by a shader;
- the camera crossing a surface or clipping its near plane.

**What it keeps out of the main list** (`--all` and `--static` show them):
- grazes: less than 2 px, or less than 1% of the smaller object's size;
- static modelling contacts: the same relative pose and shapes for the whole interval;
- self-contacts inside one rigged character (`--rig-self` to include);
- crossings that are off-screen or fully hidden.

"Persistent" crossings, which last a whole section (assemblies, joints), get their own list.

**What it misses.** It lists these per film as UNSEEN:
- raymarched or fragment-shader shapes;
- points, sprites and lines;
- transparent effects that don't write depth;
- overlays with depthTest off;
- the HUD;
- BatchedMesh;
- instances past `--maxinst`;
- floating (gaps).

Meshes whose vertices are GPU-posed (custom vertex shaders such as No. 02's bending cards) are tested with their CPU shape and marked ≈.

## Tuning so far
- A geometry's first BVH build counted as a deformation, which made every static contact "moving". Fixed.
- Skinned meshes count as deforming only if their baked vertices moved.
- A rig is the outermost common ancestor of a skinned mesh and its bones. No. 02's bones hang under the first SkinnedMesh.
- `onBeforeCompile` is judged by running it on a stub of the material's ShaderLib shader and testing only the added lines. Passing a varying through `begin_vertex` is fine.
- Twins (the front and back faces of a page) print once, as ×n.

## Candidate lists
`docs/progress/mv/sweep7/collide/NN.md` (none yet).
