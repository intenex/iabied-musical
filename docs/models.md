# Real 3D models

**When to use them.** Strongly prefer a direction where everything is drawn and modelled in code (CLAUDE.md directive 5). Download a real model only when you strongly think it's the way to go: No. 02 And Yet needed realistic animals; No. 07 uses a set of antique props and living miniatures. Never hand-sculpt a realistic creature procedurally instead; the hand-sculpted No. 02 pieces read wrong (2026-10-01).

**Credits** live here and in `assets/models.json`, never inside the films. The user will add a separate credit screen later.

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
4. **Record the credit** in `assets/models.json` and the table below. CC BY needs attribution, which the separate credit screen will carry; don't put credits inside a film.

## The models
All of these are CC BY 4.0: credit the author on the credit screen. They were downloaded on 2026-10-01 as glTF, which keeps the original textures (GLB downloads are cut down to 1k), and unzipped to `assets/models/<id>/`. Each folder keeps Sketchfab's `license.txt`.

| id | model | author | files and contents | used in |
|---|---|---|---|---|
| `tiger` | [Running Tiger](https://sketchfab.com/3d-models/running-tiger-fc2c7fd74dd04e39935803b884c77258) | Amil (francescolima74) | `tiger/scene.gltf`. 47 bones; clip `Run` (0.53 s loop); about 2.4 m long at native scale | No. 05 v2 (the pounce); No. 02 (tiger-god) |
| `neanderthal` | [Neanderthal - Game character](https://sketchfab.com/3d-models/neanderthal-game-character-542358a7b7f446b99c044db2cc49028a) | kobbart | `neanderthal/scene.gltf`. 45 bones, no animation (bind pose only), so pose the bones in code. **After downloading, run `python3 tools/models/fix-specgloss.py assets/models/neanderthal/scene.gltf`.** The file requires a material extension three.js dropped. | No. 05 v1 (the campfire, posed from `campPoses()`); No. 02 (early human) |
| `ape` | [Ape](https://sketchfab.com/3d-models/ape-f4807cff90194ef5a17107cdf8a30641) | SDPM Esare | `ape/scene.gltf`. Static, a sitting chimp | No. 02 (the ape piece) |
| `redwood` | [Coastal redwood from Grove of Old Trees](https://sketchfab.com/3d-models/coastal-redwood-from-grove-of-old-trees-5c249b3973734f21a0a3e0bab97c182c) | kungphil (Phil Wilkes) | `redwood/source/175_T0.ply`: a **point-cloud scan**, 5M coloured points (unzip `source/175_T0.zip` from the download). Load with `loadPoints('redwood', every)` | No. 02 (redwood-god) |
| `sperm-whale` | [Sperm Whale](https://sketchfab.com/3d-models/sperm-whale-7ac6a7cdc74744739092df2a7f44833c) | Bohdan Lvov (ostapblendercg) | `sperm-whale/scene.gltf`. 27 bones; a 12.1 s swim | No. 02 (whale-god: the biggest brain) |
| `stork` | [stork](https://sketchfab.com/3d-models/stork-224ec84e92424611a1ba9178b663be0b) | chernyi.r | `stork/scene.gltf`. 7 bones; `Take 001` (8.3 s flight) | No. 05 v2 (the stork) |
| `scorpion` | [Scorpion](https://sketchfab.com/3d-models/scorpion-4c0fd62d33ab4d2592ee0a1d985a480d) | anthonyvanoo | `scorpion/scene.gltf`. 123 bones; clips `Area Attack`, `Death`, `Defend`, `Idle`, `Walk` | No. 02 (scorpion-god; the strike) |
| `scorpion-detail` | [Scorpion](https://sketchfab.com/3d-models/scorpion-32836c44c370455da53d489d55a508ea) | gozdemrl | `scorpion-detail/scene.gltf`. Static, high detail (437k triangles) | No. 02 (close-ups, the mask) |
| `bird` | [Animated Sparrow – 3D Animal Model](https://sketchfab.com/3d-models/animated-sparrow-3d-animal-model-026d23b0c0954f328694cb339ade4045) | AnimalMesh 3D | `sparrow/scene.gltf`. 41 bones; clips `Fly` (1.29 s), `Bite`, `Jump`, `JumpSpeed`, `Look` (3.1 s), `Shake`. **After downloading, run `python3 tools/models/fix-specgloss.py assets/models/sparrow/scene.gltf`.** ⚠️ The model page is marked CC BY 4.0, but its description adds "personal use only; commercial use only for versions purchased on Fab or Patreon". The user confirmed (2026-10-01) the musical is always free and non-commercial, so the free version is fine. | No. 06 (the bird-aliens) |
| `dove` | [Dove Bird Rigged](https://sketchfab.com/3d-models/dove-bird-rigged-6b91be2a28fb4404a2d57d5ca98bd4dc) | FourthGreen | `dove/scene.gltf`. 75 bones; `Take 001` (0.77 s flight loop). A bullfinch-like songbird | No. 06 (backup, or the flock) |

**Not used, and why:**
- **Paid store models:** the user chose free ones instead:
  - *Stork* (3DRT.com) and *Giant Scorpion Animations* (PROTOFACTOR): replaced by free CC BY models above.
  - *Blue Whale* (Etherion Designs): the lyric's whale has the biggest brain, which is a sperm whale.
- *Spike Bacteria* (Andrej Grave): a spiky sphere reads as a generic virus. Smallpox is brick-shaped and bacteria are rods, so No. 02 builds both procedurally, with accurate shapes.
