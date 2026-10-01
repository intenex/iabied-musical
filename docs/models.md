# Real 3D models

Creatures, people and real objects in the films use real 3D models, restyled to each film's look, not hand-sculpted procedural stand-ins. This was the user's decision on 2026-10-01, after the hand-sculpted pieces in No. 02 read wrong.

## How it works
- **Files:** in `assets/models/`. The folder is gitignored, because some models are paid store files licensed for use, not redistribution.
  - A `.glb` works as is.
  - A `.gltf` must have its `.bin` and textures beside it, e.g. `assets/models/tiger/scene.gltf`.
- **Manifest:** `assets/models.json` (committed) maps an id to its file, author, source URL, licence and credit line.
- **Serving:** Vite serves `assets/models/` at `/models/` on the dev server (5178) and on `vite preview` (release renders) only. Nothing is copied into a build, so no model reaches the public site.
- **Loading:** `src/cinema/kit/models.ts`:
  - `loadModel(id)` throws if the file is missing.
  - `tryModel(id)` returns null and records the miss.
  - `.instance()` gives a clone that can be posed: `pose(clip, time)`, `blend()`, `bone()`.
  - `fitHeight()`, `eachMaterial()` (restyle; assign `cin.envMap`) and `credits()`.
- **Release safety:** a missing model recorded by `tryModel` is reported as a section error. The strict release render refuses to run (docs/11-editing.md).
- **Release from a worktree:** the worktree has no `assets/models/`, so symlink it in, next to `node_modules`:

  ```bash
  ln -s "$PWD/assets/models" out/wt-X/assets/models
  ```

## Adding a model
1. **Check the candidate through the public API** before anyone downloads:

   ```bash
   curl -s https://api.sketchfab.com/v3/models/<uid>
   ```

   - Check: `license`, `isDownloadable`, `price`, `animationCount`, `faceCount`.
   - Prefer CC0 or CC BY. A store "Standard" licence is fine for our films, but the file may never be shared.
   - Avoid NonCommercial and NoDerivs licences.
   - Check it against the facts as well. The whale-god's brag is the biggest brain, which is a sperm whale's. Smallpox is a brick-shaped poxvirus, not a spiky ball.
2. **The user downloads or buys it.** They sign in and download (GLB if offered, else glTF) to `~/Downloads`. We never create accounts, sign in or buy on their behalf.
3. **Move the file into `assets/models/`.** Add its entry to `assets/models.json`, including the credit line, and add a row below.
4. **CC BY models need their credit on the end card** of every film that uses them. Use `credits([...ids])` with the film's copy.ts end card.

## The models

| id | model | author | licence | used in | status |
|---|---|---|---|---|---|
| `tiger` | [Running Tiger](https://sketchfab.com/3d-models/running-tiger-fc2c7fd74dd04e39935803b884c77258) (rigged, run cycle) | Amil (francescolima74) | CC BY 4.0 | No. 05 v2 (the pounce); No. 02 (tiger-god) | waiting for download |
| `neanderthal` | [Neanderthal - Game character](https://sketchfab.com/3d-models/neanderthal-game-character-542358a7b7f446b99c044db2cc49028a) (rigged) | kobbart | CC BY 4.0 | No. 05 v1 (the campfire, posed from `campPoses()`); No. 02 (early human) | waiting for download |
| `ape` | [Ape](https://sketchfab.com/3d-models/ape-f4807cff90194ef5a17107cdf8a30641) (static, sitting) | SDPM Esare | CC BY 4.0 | No. 02 (the ape piece) | waiting for download |
| `redwood` | [Coastal redwood from Grove of Old Trees](https://sketchfab.com/3d-models/coastal-redwood-from-grove-of-old-trees-5c249b3973734f21a0a3e0bab97c182c) | kungphil | CC BY 4.0 | No. 02 (redwood-god) | waiting for download. It's a **point-cloud scan** (5M points, no faces): render as points, or thin it out |
| `sperm-whale` | [Sperm Whale](https://sketchfab.com/3d-models/sperm-whale-7ac6a7cdc74744739092df2a7f44833c) (animated) | ostapblendercg | CC BY 4.0 | No. 02 (whale-god: the biggest brain) | suggested in place of the paid blue whale |
| `stork` | [Stork](https://sketchfab.com/3d-models/stork-a491ae95884c472581c5b508ff7ca55f) (animated) | 3DRT.com | Sketchfab Standard ($19, purchased) | No. 05 v2 (the stork) | waiting for purchase |
| `scorpion` | [Giant Scorpion Animations](https://sketchfab.com/3d-models/giant-scorpion-animations-a2f5bd9f53ff447db3eaae331545d378) | PROTOFACTOR, INC. | Sketchfab Standard ($24.99, purchased) | No. 02 (scorpion-god) | waiting for purchase |

**Not used, and why:**
- *Blue Whale* (Etherion Designs, paid): the lyric's whale has the biggest brain, which is a sperm whale.
- *Spike Bacteria* (Andrej Grave, paid): a spiky sphere reads as a generic virus. Smallpox is brick-shaped and bacteria are rods, so No. 02 builds both procedurally (simple, accurate shapes).
