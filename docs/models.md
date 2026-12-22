# Real 3D models

**When to use them.** Strongly prefer a direction where everything is drawn and modelled in code (CLAUDE.md directive 5). Download a real model only when you strongly think it's the way to go: No. 02 And Yet needed realistic animals; No. 07 uses a set of antique props and living miniatures. Never hand-sculpt a realistic creature procedurally instead; the hand-sculpted No. 02 pieces read wrong (2026-10-01).

**Credits** live here and in `assets/models.json`, never inside the films. They're shown on the site's credits page, **/credits** (`src/site/credits/`), which reads `assets/models.json`: a model appears there once its entry lists where it `appears`. The audit behind it, and the rights checklist, are in [credits.md](credits.md).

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
4. **Record the credit** in `assets/models.json` and the table below. CC BY needs attribution, which the credits page (/credits) carries; don't put credits inside a film. Fill in the entry's page fields too:
   - `what` (plain words), `by` (the name the source page shows) and `profile` (its link);
   - `appears`: `[{ song: <catalog id>, where: <the shot, in plain words> }]`, one per film; an empty list keeps it off the page;
   - `changes`: how the film changed it (CC BY asks us to say so);
   - `basedOn`: `{ title, by, url, license }` when the model is itself built on someone else's (the upstream credit is kept);
   - `status`: anything a future editor must know (a removed page, a NoAI tag).
   - Then run `npx tsx --test src/site/credits/credits.test.ts`.

## The models
All of these are CC BY 4.0: credit the author on the credit screen. **Audit (2026-10-30, Sketchfab API and each download's `license.txt`):** 20 of them are in the released films (Nos. 05, 06 and 07). The five No. 02 downloads (`ape`, `redwood`, `sperm-whale`, `scorpion`, `scorpion-detail`) were never loaded by any film: No. 02 builds its animals in code. Corrections from the audit are marked in the table. They were downloaded on 2026-10-01 as glTF, which keeps the original textures (GLB downloads are cut down to 1k), and unzipped to `assets/models/<id>/`. Each folder keeps Sketchfab's `license.txt`.

| id | model | author | files and contents | used in |
|---|---|---|---|---|
| `tiger` | [Running Tiger](https://sketchfab.com/3d-models/running-tiger-fc2c7fd74dd04e39935803b884c77258) | Amil (francescolima74) | `tiger/scene.gltf`. 47 bones; clip `Run` (0.53 s loop); about 2.4 m long at native scale | No. 05 v2 (the pounce); No. 02 (tiger-god) |
| `neanderthal` | [Neanderthal - Game character](https://sketchfab.com/3d-models/neanderthal-game-character-542358a7b7f446b99c044db2cc49028a) | kobbart | `neanderthal/scene.gltf`. 45 bones, no animation (bind pose only), so pose the bones in code. **After downloading, run `python3 tools/models/fix-specgloss.py assets/models/neanderthal/scene.gltf`.** The file requires a material extension three.js dropped. | No. 05 v1 (the campfire, posed from `campPoses()`); No. 02 (early human) |
| `ape` | [Ape](https://sketchfab.com/3d-models/ape-f4807cff90194ef5a17107cdf8a30641) | SDPM Esare | `ape/scene.gltf`. Static, a sitting chimp | **Not used** (planned for No. 02, never loaded; no credit needed) |
| `redwood` | [Coastal redwood from Grove of Old Trees](https://sketchfab.com/3d-models/coastal-redwood-from-grove-of-old-trees-5c249b3973734f21a0a3e0bab97c182c) | kungphil (Phil Wilkes) | `redwood/source/175_T0.ply`: a **point-cloud scan**, 5M coloured points (unzip `source/175_T0.zip` from the download). Load with `loadPoints('redwood', every)` | **Not used** (planned for No. 02, never loaded; no credit needed) |
| `sperm-whale` | [Sperm Whale](https://sketchfab.com/3d-models/sperm-whale-7ac6a7cdc74744739092df2a7f44833c) | Bohdan Lvov (ostapblendercg) | `sperm-whale/scene.gltf`. 27 bones; a 12.1 s swim | **Not used** (planned for No. 02, never loaded; no credit needed) |
| `stork` | [stork](https://sketchfab.com/3d-models/stork-224ec84e92424611a1ba9178b663be0b) | chernyi.r | `stork/scene.gltf`. 7 bones; `Take 001` (8.3 s flight) | No. 05 v2 (the stork) |
| `scorpion` | [Scorpion](https://sketchfab.com/3d-models/scorpion-4c0fd62d33ab4d2592ee0a1d985a480d) | anthonyvanoo | `scorpion/scene.gltf`. 123 bones; clips `Area Attack`, `Death`, `Defend`, `Idle`, `Walk` | **Not used** (planned for No. 02, never loaded; no credit needed) |
| `scorpion-detail` | [Scorpion](https://sketchfab.com/3d-models/scorpion-32836c44c370455da53d489d55a508ea) | gozdemrl | `scorpion-detail/scene.gltf`. Static, high detail (437k triangles) | **Not used** (planned for No. 02, never loaded; no credit needed) |
| `bird` | [Animated Sparrow – 3D Animal Model](https://sketchfab.com/3d-models/animated-sparrow-3d-animal-model-026d23b0c0954f328694cb339ade4045) | AnimalMesh 3D | `sparrow/scene.gltf`. 41 bones; clips `Fly` (1.29 s), `Bite`, `Jump`, `JumpSpeed`, `Look` (3.1 s), `Shake`. **After downloading, run `python3 tools/models/fix-specgloss.py assets/models/sparrow/scene.gltf`.** ⚠️ The model page is marked CC BY 4.0, but its description adds "personal use only; commercial use only for versions purchased on Fab or Patreon". The user confirmed (2026-10-01) the musical is always free and non-commercial, so the free version is fine. **2026-10-30: the model page and the author's Sketchfab account are gone (API 404)**; the licence now rests on the download's `license.txt` (CC BY 4.0). A replacement is proposed in [credits.md](credits.md). | No. 06: only the flock crossing the moon in the intro (shot B, about 8.8–11.4 s; `intro.ts` `new Flock(FLOCK_N, { env, model: 'bird' })`), and so the homepage hero's `moon` shot; every other bird is the `dove` |
| `dove` | [Dove Bird Rigged](https://sketchfab.com/3d-models/dove-bird-rigged-6b91be2a28fb4404a2d57d5ca98bd4dc) | FourthGreen | `dove/scene.gltf`. 75 bones; `Take 001` (0.77 s flight loop). A bullfinch-like songbird | No. 06: the two bird-people (him, her), the elder and every flock except the intro's (`cn-birds.ts` defaults to it) |
| `draft-horses` | [Draft Horse Walk](https://sketchfab.com/3d-models/draft-horse-walk-0541f4f11cb44383bf32b906aac5288e) | Bazsi1986 (the download's `license.txt` says honved444: the same account, renamed) | `draft-horses/scene.gltf`. Two draft horses in harness, 49 bones; clip `draft_Walk` | No. 07 v1 (the carriage) |
| `carriage` | [19th Century Carriage](https://sketchfab.com/3d-models/19th-century-carriage-db4460e67e164cdcb33b0c3ba31c641d) | Digital Goblin | `carriage/scene.gltf`. Static, one PBR material | No. 07 v1 |
| `model-t` | [Ford Model T by Rob Mikelsons](https://sketchfab.com/3d-models/ford-model-t-by-rob-mikelsons-9a98f2b8b71246b7bdd903e187bee20f) | Libau Media | `model-t/scene.gltf`. Static touring car, 73 parts (spin the wheels by name) | No. 07 v1 (the motorcar arrives) |
| `wolf` | [Grey Wolf Rebuilt](https://sketchfab.com/3d-models/grey-wolf-rebuilt-c0fd1738fa31413b906e2914f5a332b9) | kenchoo | `wolf/scene.gltf`. 52 bones; clip `Animation`. **Built on "Grey Wolf" by all of life (CC BY 4.0, https://sketchfab.com/3d-models/grey-wolf-6a9f281a9fb344f3a7b8bcab3c6f4c9a): credit both** | No. 07 v3 |
| `labrador` | [Labrador Dog](https://sketchfab.com/3d-models/labrador-dog-1f56cfbab07e4fe49b5d9e521c82073a) | kenchoo | `labrador/scene.glb` (the original upload). 52 bones; clip `Animation` (idle). **Built on "Dog" by all of life (CC BY 4.0, https://sketchfab.com/3d-models/dog-06d4813d176e4beb99d2f051d61fd865): credit both** | No. 07 v3 |
| `cat` | [Bicolor Cat](https://sketchfab.com/3d-models/bicolor-cat-e623a618ca344a8393d7ba4d63ec23cf) | kenchoo | `cat/scene.glb`. 39 bones; clip `Animation`. **Built on "3d modelling my cat: Fripouille" by guillaume bolis (CC BY 4.0, https://sketchfab.com/3d-models/3d-modelling-my-cat-fripouille-0ab14bf98e754f8d90fe1bf1c84ca66c): credit both** | No. 07 v3 (the chorus's cat) |
| `ant` | [ANT](https://sketchfab.com/3d-models/ant-dab7080251674ef98fc83b7604be2ffc) | MAXDESIGN-3D | `ant/scene.gltf`. 41 bones; clip `Take 001` | No. 07 v4 (the ants' palace) |
| `gentleman` | [Victorian gentleman 3d model](https://sketchfab.com/3d-models/victorian-gentleman-3d-model-d3fd1c10b9cb4113bb1ee7a4ef1fa37f) | abauerenator | `gentleman/scene.glb`. Static, one mesh (a generic AI-generated figure, no real likeness) | No. 07 (the fifty-billionaire) |
| `top-hat` | [Top Hat](https://sketchfab.com/3d-models/top-hat-free-download-4fdf3ad3c88d4bb58ea7aabb9bfcffae) | Robin Butler | `top-hat/scene.gltf`. **After downloading, run `fix-specgloss.py` on it.** | No. 07 |
| `desk` | [Antique Desk](https://sketchfab.com/3d-models/antique-desk-c491f647da5947978ba8113951ee2efc) | Matthew Collings | `desk/scene.gltf`, 4k PBR. **The download names its buffer `.bin`; rename it `scene.bin` and fix the uri** | No. 07 (the office) |
| `globe` | [Antique Globe](https://sketchfab.com/3d-models/antique-globe-78b47132c6be42bcb664545a69b380d9) | Matthew Collings | `globe/scene.gltf`, 4k PBR; the ball and the stand are separate meshes | No. 07 (Earth on the desk; the interlude) |
| `lamp` | [vintage desk lamp](https://sketchfab.com/3d-models/vintage-desk-lamp-b8e13a49528e4231a0512bb5f18f07e5) | Noah | `lamp/scene.gltf`. A green-shade banker's lamp, 41 parts | No. 07 (the key light) |
| `stamp` | [Old Victorian Rubber Stamp](https://sketchfab.com/3d-models/old-victorian-rubber-stamp-be402a8d73c74fd6b9ca5acc057a208d) | Lux87 | `stamp/scene.gltf`. Two meshes (frame, plunger) | No. 07 (the debunker's stamp) |
| `orrery` | [Solar System Model (Orrery)](https://sketchfab.com/3d-models/solar-system-model-orrery-ca0a6f6971a94fcc8d47421342dc6f40) | Smoggybeard | `orrery/scene.gltf`. 21 bones; clips `Neptune 1 Min Orbit`, `Earth 1 Min Orbit`. **Tagged NoAI on Sketchfab** (its terms bar NoAI uploads "in datasets for, in the development of, or as inputs to generative AI programs"): keep its shots out of any generated-video work | No. 07 v4 (0.2 percent) |
| `barometer` | [1800s Clock Barometer Desk Sets Type B](https://sketchfab.com/3d-models/1800s-clock-barometer-desk-sets-type-b-cfc3f74c62df47a980b0ffc5f5a5d664) | Mad_Lobster_Workshop | `barometer/scene.glb`, the 1k-texture GLB (the 4k glTF is 130 MB). Clock, thermometer, barometer | No. 07 (the thermometer) |

**Not used, and why:**
- **Paid store models:** the user chose free ones instead:
  - *Stork* (3DRT.com) and *Giant Scorpion Animations* (PROTOFACTOR): replaced by free CC BY models above.
  - *Blue Whale* (Etherion Designs): the lyric's whale has the biggest brain, which is a sperm whale.
- *Spike Bacteria* (Andrej Grave): a spiky sphere reads as a generic virus. Smallpox is brick-shaped and bacteria are rods, so No. 02 builds both procedurally, with accurate shapes.

## The performers' bodies

June, Felix, Mr. Okafor and Ada start from [GNM Body](https://github.com/google/GNM) (Google, Apache 2.0), an average human body whose proportions can be changed. `show/figure/body.py` fits it to each of them; everything seen on top (faces, hair, hands, clothes, movement) is ours. The model file isn't in the repo: [characters.md](characters.md) says how to fetch it. Its entry in `assets/models.json` is `gnm-body`. Fill in its `appears` when a film with the new performers is released.

## Data: the pronouncing dictionary (the lip-sync)

The lip-sync reads each word's sounds and stress from the [CMU Pronouncing Dictionary](https://github.com/cmusphinx/cmudict) (Carnegie Mellon University, BSD 2-clause licence). The user approved the download on 2026-10-29.
- The full dictionary (`cmudict.dict`, its `LICENSE` and `README`) lives outside the repo, in `out/cache/cmudict/` (gitignored). Fetch it again from `https://raw.githubusercontent.com/cmusphinx/cmudict/master/` (those three files).
- Only the show's own words are committed: `src/show/cmu-lexicon.ts`, about 830 entries, generated by `npx tsx tools/toyface/cmulex.mts`. Its header carries the dictionary's copyright notice, conditions and disclaimer, as the licence requires.
- The few words the dictionary lacks (the show's names and coinages) are ours, in `tools/toyface/cmu-extra.txt`.
- Credit it on the credit screen: "Pronunciations: the CMU Pronouncing Dictionary, Carnegie Mellon University."

## Sample libraries (the scene score)

The scene score ([show-music.md](show-music.md) §2) is composed in code (`show/score/`) and rendered with free sample libraries through the sfizz sampler (`tools/score/`). The libraries live outside the repo, in `~/.local/share/iabied-score/lib/` (`IABIED_SCORE_LIB`), and are never committed; the SFZ mappings in `tools/score/sfz/` name their samples as `$LIB/...`. Celesta, brushes, the clock and the felt piano's key noises are synthesized in code (`tools/score/synth.py`) and need no credit. Credit these on the credit screen once a cue that uses them is released (2026-10-30: none is; cues A and F are tests sent to the user, so their `appears` lists are empty and the page leaves them off):

| id | library | author | licence | used for |
|---|---|---|---|---|
| `salamander-grand` | [Salamander Grand Piano V3](https://archive.org/details/SalamanderGrandPianoV3) (SFZ remap by kinwie, [sfzinstruments](https://github.com/sfzinstruments/SalamanderGrandPiano)) | Alexander Holm | CC BY 3.0: **attribution required** | the felt piano (`felt-piano.sfz`: its 9 softest layers, filtered) |
| `sneakybass` | [Karoryfer Sneakybass](https://github.com/sfzinstruments/karoryfer.sneakybass) | D. Smolken (Karoryfer Lecolds) | CC0 | the upright bass, pizzicato (`upright-pizz.sfz`) |
| `bigcat-cello` | [Karoryfer x bigcat cello](https://github.com/sfzinstruments/karoryfer-bigcat.cello) | Kamila Borowiak (Karoryfer Lecolds, bigcat instruments) | CC0 | the solo cello (`cello.sfz`) |

Also downloaded, mapped for comparison but not in any cue yet: VSCO 2 Community Edition (Versilian Studios, CC0: `felt-upright-vsco.sfz`), VCSL (Versilian, CC0: `felt-upright-vcsl.sfz`, `glock-low.sfz`) and the D. Smolken double bass (royalty-free). Add a row here when a cue uses one.
