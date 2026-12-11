# Retiring the Dropbox copy

OLD = `~/Dropbox/code/iabied-musical` (stale since 2026-10-19). NEW = `~/code/iabied-musical` (the live clone, `main`, pushed).
Audit by r7-retire, 2026-12-09, while the round-6 releases were still running. Nothing in OLD was moved or deleted.
Sizes are `du -sk` (KiB-based, so "GB" here means GiB) unless they say bytes. Comparisons: by path, and by git blob
hash where git could say; big folders by file count and total bytes only.

**Done 2026-12-11 06:15 UTC:** `bash tools/dev/retire-dropbox.sh --go` printed READY with the queue idle and the daemon stopped. Every count matched before and after (films-archive 141,397 files, lang-archive 67,397, films-site 15,009, clean-archive 22,567, models 165, book 19, styles 22, 19 songs' stems). Files only OLD had were cloned to NEW (`songs`, `ref`, `.env.observatory.local`) or to `out/dropbox-leftovers` (31 GB). No link in NEW points into OLD. Deleting OLD is the user's step. The rest of this page is the audit as written on 2026-12-09.

**When the queue is idle (as it was written):** `bash tools/dev/retire-dropbox.sh` (dry run), then `bash tools/dev/retire-dropbox.sh --go`.
It prints `READY: ~/Dropbox/code/iabied-musical can be deleted` or what is wrong. Deleting OLD stays the user's step.

## 1. OLD's git state (read-only, `git --no-optional-locks`)

- Branch `main`, HEAD `21f0db2d7eb` (2026-10-18). That commit is in NEW and an ancestor of `origin/main`.
- Local branches: only `main`. Commits on a local branch that no remote has: **0**. The count command prints one line, but it is
  an error: OLD's `.git` holds a broken ref `refs/remotes/origin/main (MacBook Pro's conflicted copy 2026-10-19)` and a pack whose
  index is missing (`pack-a231d79e….pack index unavailable`). The `.git` is damaged; nothing in it is needed.
- Stashes: none.
- OLD's own worktrees: `out/wt-props`, `out/wt-rel`, `out/wtba-5193`, `out/wtba-5194`, `out/wtpack-5195/5196/5197/5199`,
  `out/wtshow`, `out/wtshow2` (all inside OLD, 352–553 MB each), plus two outside OLD that use OLD's `.git`:
  `~/.codex/worktrees/observatory/iabied-musical` (750 MB, HEAD b6254712ad1, 3 modified + 13 untracked paths) and a
  prunable `/private/tmp/claude-501/…/pixar-face/wt`. Every HEAD is in NEW's history. Every modified or untracked file
  in `wt-props` (182 listed), `wt-rel`, `wtshow2` and the codex worktree hashes to a blob NEW's history already has.
  **The codex worktree stops working when OLD goes** (its `.git` file points into OLD's `.git`); nothing in it would be lost.
- Modified tracked files: each one's current content is a blob in NEW's history (NEW committed the same change):

| file | OLD vs HEAD | that exact content in NEW |
|---|---|---|
| scripts/build-vercel.sh | +6 | yes (9c3b20cc0) |
| src/cinema/look/toy/look-approved.ts | +2 −26 | yes (540eb5a05) |
| src/site/App.tsx | +10 −4 | yes (86aafce65) |
| tools/toycam/finaldiff.sh | +3 −6 | yes (945f3657c) |
| tools/toyqa/finalqa5.sh | +9 −16 | yes (82a3bebd2) |
| tools/toyqa/regsweep.sh | +10 −12 | yes (945f3657c) |
| vite.config.ts | +5 | yes (d6d0f63c0) |

NEW's `main` has moved on past all of them, so none needs carrying.

## 2. Untracked files in OLD (1,239, `--untracked-files=all`)

| group | verdict |
|---|---|
| `src/observatory/**`, `tools/observatory/**`, `server/observatory/**`, `docs/observatory*.md`, `tsconfig/vite.observatory.*` (the observatory site) | in NEW: 706 files same path and same hash, the rest blobs in NEW's history |
| `docs/*-evidence.md`, `docs/homepage-*.md` | same path, same hash in NEW |
| "conflicted copy" files under `src`, `docs`, `tools`, `show`, `render`, `public/show` (Dropbox sync debris, Oct 18–19) | every one is a blob in NEW's history |
| `src/site/*` (MainLanding, MusicalInvitation, Backdrop, views, musical-preview-model), `public/landing/*` | blobs in NEW's history |
| `.gitattributes` | same path, same hash |
| `dir/routing-final.png` (124 KB, a diagram image, 2026-10-21) | **unique**: the script keeps it |

So 1,238 of 1,239 are in NEW already; the one left is kept.

## 3. Ignored and large content

OLD is about 400 GB: `out` 373, `.git` 17.7, `songs` 4.7, `public` 2.9, `dist` 1.2, `.vercel` 1.2, `assets` 0.49
(`assets/models`, linked from NEW), `ref` 0.37, `node_modules` 0.17, the rest under 50 MB. Files that exist only in OLD:

- **`out/films-site`** 19.5 GB, 14,913 files; **`out/films-archive`** 202 GB, 138,388; **`out/lang-archive`** 69 GB, 53,973;
  **`out/clean-archive`** 36 GB, 22,567. NEW reaches them through links; the script moves them.
- **`assets/models`** (165 files: the downloaded 3D models and their licences), **`ref/book`** (19 files: the book's epub and
  chapter text), **`ref/styles`** (22 files), **`.env.local`**: linked from NEW, moved by the script.
- **`songs/*/work/stems`**: htdemucs vocal/instrument stems, 69 files, 3.7 GB, used by `tools/trailer/build.py`,
  `onset-audit.py` and `syncsheet.py`. Linked from NEW now (job 2), moved by the script. They can be rebuilt with
  `tools/align/separate.py`, but the trailer's cuts were made against these.
- **`songs/*/audio/take1.wav`** (19 × 31–54 MB, 0.8 GB): decodes of the tracked `take1.m4a` (the m4a is the original and is
  in git). `songs/*/work/*` besides stems (aligner output: lyrics.json, report.txt, syncsheet.png, `03/work/test`): 0.3 GB.
  The script clones them to the same paths in NEW (gitignored). Regenerable, but the stems' `meta.json` names these wavs.
- **`ref/`** besides book and styles: four downloaded reference clips with their `.info.json` (118 MB), `ref/study` (18
  frames), `ref/frames` (16), `ref/fx_*.json`, `ref/PDoomVideo` (a clone of a public GitHub repo, 8 MB): 102 files, 135 MB.
  The script clones them into NEW's `ref/` (gitignored).
- **`.env.observatory.local`** (385 bytes, the observatory's local keys; not read): only in OLD. The script clones it to
  NEW's root with mode 600 (gitignored).
- **`out/` items NEW does not have** (cloned by the script to `out/dropbox-leftovers/out/`, 2,949 files, 31.1 GB):
  - the round-1 masters `out/*-3d_final_{1920x1080,1080x1920}.mp4`, `grown-*`, `Grown-Not-Crafted_test-video*`, test renders: 51 files, 20.1 GB;
  - the phone cuts sent to the user (`*_540p.mp4`, `*_highlight.mp4`, `GNC_*`): 88 files, 2.0 GB;
  - `out/r1-finals` (1.0 GB), `out/r1-finals-andyet` (0.9 GB);
  - `out/scenes`: 195 of its 303 files (book scene renders, 5.1 GB) are not in NEW's `out/scenes`;
  - `out/voice-mix`: 188 of 198 files (2.15 GB of show voice/ambience/fx mixes) not in NEW; `out/voice-scratch` (136 MB),
    `voice-sample` (21 MB, before/after voice auditions), `voice-audition`, `voice-orphans`, `voice-takes`;
  - `out/suno-upload` (the overture and curtain-call medley m4a uploads, 3.4 MB), `out/score-work` (258 MB), `out/score-test`;
  - `out/held` (461 files, 0.76 GB), `out/superseded`, `out/review19`, `out/futuristic-*`, `out/entrance-critic-*`,
    `out/lookdev`, small `observatory-*` QA folders, `site-*.png`, `models-07-shortlist.jpg`, 125 logs and old render scripts.
- `public/audio/grown-not-crafted.scratch.wav` (40 MB) and the 720p "conflicted copy" films in `public/films` (8 files,
  298 MB) if they differ from the file beside them: cloned to `out/dropbox-leftovers/public/`.
- `render/.scratch` (5 files, 0.7 MB) and `.claude/launch.json` (older dev-server list, differs from NEW's): to leftovers.
- `node_modules`, `dist`, `.vercel` (build output; `.vercel/project.json` exists in NEW), `__pycache__`, `.DS_Store`,
  `*.mbtree` (x264 pass stats): caches, safe to lose.
- 28 empty folders at OLD's root (`12.87`, `120`, … `book-15~the-cures`, `content`): empty, safe to lose.

## 4. Real bytes or online-only placeholders

No placeholders. `ls -lO` showed no `dataless` flag on 3,000 sampled files each in the three archives, `out/films-site`
and OLD's root, and on every file in `out/scenes`, `assets/models`, `ref/book` and `songs/03-…/audio`. Both copies are
on `/dev/disk3s5`, so the moves are renames and the clones (`cp -c`) share blocks until OLD is deleted.

## Job 2: tools no longer name OLD

Commit 3d5f3f20b. Each edit resolves to the same real path today:

| tool | was | now | proof |
|---|---|---|---|
| tools/mvqa/filmroom.py | `DROP = …/Dropbox/…/out` | `DROP = Path(R, 'out')` (R = main checkout) | realpath of `out/films-archive`, `out/lang-archive`, `out/lang-archive/ja` equal through NEW and OLD |
| tools/mvqa/repack.sh | ARCH under OLD | `$R/out/films-archive`, `$R/out/lang-archive/$LANG_CUT` | same |
| tools/trailer/queue13–16-trailer.sh | `DROPOUT=…/Dropbox/…/out` | `DROPOUT=$R/out` | same |
| tools/trailer/build.py | stems searched in (ROOT, CODE, DROP) | (ROOT, CODE) | a replica of its rule picks the identical `vocals.wav` realpath for all 19 songs before and after |
| tools/align/onset-audit.py | roots ROOT, CODE, OLD | ROOT, CODE | same replica check, all 19 songs identical |
| render/siteshots.ts | screenshots to OLD/out | NEW/out | output-only path (it writes `site-*.png`); not a resolution change that matters |

`bash -n` passes on repack.sh and the four queues; `python3 -m py_compile` on the three Python files. No tool was run.
They follow the neighbouring convention (`R=/Users/intenex/code/iabied-musical`), which works from any worktree.

Links created in NEW's main tree today (all gitignored by `out/` and `songs/*/work/`):
- `out/films-archive -> OLD/out/films-archive`, `out/lang-archive -> OLD/out/lang-archive`, `out/clean-archive -> OLD/out/clean-archive`
- `songs/NN-*/work/stems -> OLD/songs/NN-*/work/stems` for 02–19 (01's existed).

Scripts that create links in worktrees (`tools/dev/filmtree.sh`, `tools/mvqa/patchrelease.sh`) link to `$R/...`, never to
OLD, so their links follow the move. Worktree links pointing straight into OLD: `out/wt-props/assets/models` and
`out/wtshow2/assets/models` (the script re-points them). 84 more reach OLD only through NEW's links (fine after the move).

`docs/13-handoff.md`: the archive instructions now name the main checkout's `out/`, and "The machine and the checkout"
lists every link and the retire command. Old briefs and logs that mention OLD were left as history.

**The main checkout is 5 commits behind origin/main**, so its own `tools/` still name OLD until it is fast-forwarded. The
script does that first (`git merge --ff-only`, only if the tree is clean), because a pre-fix `filmroom.py` run from the
main tree after the move would recreate `OLD/out/films-archive`.

## Job 3: tools/dev/retire-dropbox.sh

Steps: 0 refuse unless idle (live `rolling.state/*.pid`, a live daemon, a queue line without `.done`/`.failed` for each
language, the after-queue pid, any live lock in `out/locks`, any process with a file open under OLD, different volumes);
fast-forward the main checkout. 1 for every link in NEW's main tree (depth 4) into OLD: record it in
`out/retire-dropbox.plan`, remove the link, `mv` the real thing into place (`.env.local` chmod 600), record file counts.
2 re-point `out/wt*` links into OLD. 3 rsync the memory notes. 4 clone (`cp -c`, never overwriting) every OLD-only file
listed above. 5 verify: no link under NEW (depth 4) resolves into OLD, `git grep` of tools/scripts/src is clean, file
counts not lower, then READY. Rerunning after a partial run picks up from the plan file.

Dry run, 2026-12-09 ~12:00 UTC (exit 0; `would: rm`/`mkdir` lines dropped, paths shortened):

```
== 0. checks
main checkout's tools still name OLD (tools/align/onset-audit.py tools/mvqa/filmroom.py tools/mvqa/repack.sh tools/trailer/build.py tools/trailer/queue13-trailer.sh tools/trailer/queue14-trailer.sh tools/trailer/queue15-trailer.sh tools/trailer/queue16-trailer.sh ): fast-forward to origin/main
BLOCKED:
  - release job running: 476-zh-Hans (18:zh-Hans), pid 41054
  - release job running: 477-ja (17:ja), pid 47675
  - release daemon alive, pid 58938 (stop it when the queue is done: touch NEW/out/queue/rolling.stop)
  - queue line 476 (18 zh-Hans) has no .done/.failed yet
  - queue line 477 (17 ja) has no .done/.failed yet
  - queue line 477 (17 zh-Hans) has no .done/.failed yet
  - queue line 478 (16 ja) has no .done/.failed yet
  - queue line 478 (16 zh-Hans) has no .done/.failed yet
  - queue line 479 (15 ja) has no .done/.failed yet
  - queue line 479 (15 zh-Hans) has no .done/.failed yet
  - queue line 480 (14 ja) has no .done/.failed yet
  - queue line 480 (14 zh-Hans) has no .done/.failed yet
  - queue line 481 (13 ja) has no .done/.failed yet
  - queue line 481 (13 zh-Hans) has no .done/.failed yet
  - queue line 482 (12 ja) has no .done/.failed yet
  - queue line 482 (12 zh-Hans) has no .done/.failed yet
  - queue line 483 (11 ja) has no .done/.failed yet
  - queue line 483 (11 zh-Hans) has no .done/.failed yet
  - queue line 484 (10 ja) has no .done/.failed yet
  - queue line 484 (10 zh-Hans) has no .done/.failed yet
  - queue line 485 (08 ja) has no .done/.failed yet
  - queue line 485 (08 zh-Hans) has no .done/.failed yet
  - queue line 486 (05 ja) has no .done/.failed yet
  - queue line 486 (05 zh-Hans) has no .done/.failed yet
  - queue line 487 (04 ja) has no .done/.failed yet
  - queue line 487 (04 zh-Hans) has no .done/.failed yet
  - queue line 488 (02 ja) has no .done/.failed yet
  - queue line 488 (02 zh-Hans) has no .done/.failed yet
  - after-queue script alive, pid 60118
  - processes with files open under OLD: 1405 Dropbox 23371 git 23416 git 65644 node 65793 node
(dry run: showing the plan anyway)
== 1. move what NEW borrows from OLD
NEW/songs/19-where-theres-life/work/stems <- OLD/songs/19-where-theres-life/work/stems (3 files)
  would: mv OLD/songs/19-where-theres-life/work/stems NEW/songs/19-where-theres-life/work/stems
NEW/songs/18-shut-it-down/work/stems <- OLD/songs/18-shut-it-down/work/stems (3 files)
  would: mv OLD/songs/18-shut-it-down/work/stems NEW/songs/18-shut-it-down/work/stems
NEW/songs/15-lead-into-gold/work/stems <- OLD/songs/15-lead-into-gold/work/stems (3 files)
  would: mv OLD/songs/15-lead-into-gold/work/stems NEW/songs/15-lead-into-gold/work/stems
NEW/songs/11-sable-mini/work/stems <- OLD/songs/11-sable-mini/work/stems (3 files)
  would: mv OLD/songs/11-sable-mini/work/stems NEW/songs/11-sable-mini/work/stems
NEW/songs/16-i-dont-want-to-be-alarmist/work/stems <- OLD/songs/16-i-dont-want-to-be-alarmist/work/stems (6 files)
  would: mv OLD/songs/16-i-dont-want-to-be-alarmist/work/stems NEW/songs/16-i-dont-want-to-be-alarmist/work/stems
NEW/songs/10-sixteen-hours/work/stems <- OLD/songs/10-sixteen-hours/work/stems (3 files)
  would: mv OLD/songs/10-sixteen-hours/work/stems NEW/songs/10-sixteen-hours/work/stems
NEW/songs/04-go-hard/work/stems <- OLD/songs/04-go-hard/work/stems (3 files)
  would: mv OLD/songs/04-go-hard/work/stems NEW/songs/04-go-hard/work/stems
NEW/songs/02-and-yet/work/stems <- OLD/songs/02-and-yet/work/stems (3 files)
  would: mv OLD/songs/02-and-yet/work/stems NEW/songs/02-and-yet/work/stems
NEW/songs/07-hopes-and-copes/work/stems <- OLD/songs/07-hopes-and-copes/work/stems (3 files)
  would: mv OLD/songs/07-hopes-and-copes/work/stems NEW/songs/07-hopes-and-copes/work/stems
NEW/songs/09-could-a-superintelligence-do-that/work/stems <- OLD/songs/09-could-a-superintelligence-do-that/work/stems (3 files)
  would: mv OLD/songs/09-could-a-superintelligence-do-that/work/stems NEW/songs/09-could-a-superintelligence-do-that/work/stems
NEW/songs/05-ice-cream/work/stems <- OLD/songs/05-ice-cream/work/stems (3 files)
  would: mv OLD/songs/05-ice-cream/work/stems NEW/songs/05-ice-cream/work/stems
NEW/songs/13-first-try/work/stems <- OLD/songs/13-first-try/work/stems (3 files)
  would: mv OLD/songs/13-first-try/work/stems NEW/songs/13-first-try/work/stems
NEW/songs/01-easy-call/work/stems <- OLD/songs/01-easy-call/work/stems (3 files)
  would: mv OLD/songs/01-easy-call/work/stems NEW/songs/01-easy-call/work/stems
NEW/songs/12-the-world-doesnt-end-when-you-die/work/stems <- OLD/songs/12-the-world-doesnt-end-when-you-die/work/stems (3 files)
  would: mv OLD/songs/12-the-world-doesnt-end-when-you-die/work/stems NEW/songs/12-the-world-doesnt-end-when-you-die/work/stems
NEW/songs/17-ladder-in-the-dark/work/stems <- OLD/songs/17-ladder-in-the-dark/work/stems (3 files)
  would: mv OLD/songs/17-ladder-in-the-dark/work/stems NEW/songs/17-ladder-in-the-dark/work/stems
NEW/songs/06-correct-nest/work/stems <- OLD/songs/06-correct-nest/work/stems (3 files)
  would: mv OLD/songs/06-correct-nest/work/stems NEW/songs/06-correct-nest/work/stems
NEW/songs/14-prompt-critical/work/stems <- OLD/songs/14-prompt-critical/work/stems (3 files)
  would: mv OLD/songs/14-prompt-critical/work/stems NEW/songs/14-prompt-critical/work/stems
NEW/songs/08-point-a-stick/work/stems <- OLD/songs/08-point-a-stick/work/stems (3 files)
  would: mv OLD/songs/08-point-a-stick/work/stems NEW/songs/08-point-a-stick/work/stems
NEW/songs/03-grown-not-crafted/work/stems <- OLD/songs/03-grown-not-crafted/work/stems (15 files)
  would: mv OLD/songs/03-grown-not-crafted/work/stems NEW/songs/03-grown-not-crafted/work/stems
NEW/ref/styles <- OLD/ref/styles (22 files)
  would: mv OLD/ref/styles NEW/ref/styles
NEW/ref/book <- OLD/ref/book (19 files)
  would: mv OLD/ref/book NEW/ref/book
NEW/.env.local <- OLD/.env.local (1 files)
  would: mv OLD/.env.local NEW/.env.local
  would: chmod 600 NEW/.env.local
NEW/out/films-archive <- OLD/out/films-archive (138388 files)
  would: mv OLD/out/films-archive NEW/out/films-archive
NEW/out/lang-archive <- OLD/out/lang-archive (53973 files)
  would: mv OLD/out/lang-archive NEW/out/lang-archive
NEW/out/films-site <- OLD/out/films-site (14913 files)
  would: mv OLD/out/films-site NEW/out/films-site
NEW/out/clean-archive <- OLD/out/clean-archive (22567 files)
  would: mv OLD/out/clean-archive NEW/out/clean-archive
NEW/assets/models <- OLD/assets/models (165 files)
  would: mv OLD/assets/models NEW/assets/models
== 2. re-point worktree links
NEW/out/wt-props/assets/models: OLD/assets/models -> NEW/assets/models
  would: ln -sfn NEW/assets/models NEW/out/wt-props/assets/models
NEW/out/wtshow2/assets/models: OLD/assets/models -> NEW/assets/models
  would: ln -sfn NEW/assets/models NEW/out/wtshow2/assets/models
== 3. memory notes
  would: rsync -a --update ~/.claude/projects/-Users-intenex-Dropbox-code-iabied-musical/memory/ ~/.claude/projects/-Users-intenex-code-iabied-musical/memory/
== 4. keep what only OLD has
  songs -> NEW: 544 files, 1135 MB
  ref -> NEW: 102 files, 135 MB
  .env.observatory.local -> NEW: 1 files, 0 MB
  out -> out/dropbox-leftovers: 2949 files, 31856 MB
  public -> out/dropbox-leftovers: 8 files, 82 MB
  dir -> out/dropbox-leftovers: 1 files, 0 MB
  render/.scratch -> out/dropbox-leftovers: 5 files, 0 MB
  .claude/launch.json -> out/dropbox-leftovers (differs from NEW's)
== 5. verify
links still resolving into OLD:
  (113 links: the 27 in the main tree listed in step 1, plus worktree links that reach OLD through them)
tracked tools still naming OLD:
  tools/align/onset-audit.py:157:    roots = [ROOT, Path.home() / 'code/iabied-musical', Path.home() / 'Dropbox/code/iabied-musical']
  tools/mvqa/filmroom.py:15:DROP = pathlib.Path('OLD/out')
  tools/mvqa/repack.sh:38:ARCH=OLD/out/films-archive; [ -n "$LANG_CUT" ] && ARCH=OLD/out/lang-archive/$LANG_CUT
  tools/trailer/build.py:38:DROP = Path.home() / 'Dropbox/code/iabied-musical'
  tools/trailer/queue13-trailer.sh:41:DROPOUT=OLD/out
  tools/trailer/queue14-trailer.sh:19:DROPOUT=OLD/out
  tools/trailer/queue15-trailer.sh:18:DROPOUT=OLD/out
  tools/trailer/queue16-trailer.sh:18:DROPOUT=OLD/out
note: worktrees outside OLD that use OLD's .git (they stop working when OLD goes; their changes are all in NEW's history, docs/progress/retire-dropbox.md):
  /private/tmp/claude-501/-Users-intenex-Dropbox-code-iabied-musical/694317f8-a327-4410-9ff1-8b6931ad5d40/scratchpad/pixar-face/wt
  ~/.codex/worktrees/observatory/iabied-musical
dry run: nothing changed
```

**Check a films deploy without publishing (after the move):** `python3 tools/mvqa/filmroom.py --dry` (English; `--lang ja --dry`
and `--lang zh-Hans --dry` for the languages). It reads the live revs from origin/main, counts `out/films-site` and prints
what it would archive and `<count> files`, exit 1 if over the 19,900 cap. `tools/mvqa/deploy-staged.py` has no dry mode
(it always runs `wrangler pages deploy`), so do not use it as a check. `find -L out/films-site -type f | wc -l` should match
the count step 5 prints.

## The three lists

**Moves with the script** (renames, same volume): `out/films-site` (19.5 GB), `out/films-archive` (202 GB),
`out/lang-archive` (69 GB), `out/clean-archive` (36 GB), `assets/models` (0.49 GB), `ref/book`, `ref/styles`,
`songs/*/work/stems` (3.7 GB), `.env.local`. Also copied: the 24 memory notes.

**Unique and worth keeping, cloned by the script (step 4)**:
- to their natural places in NEW: `songs/*/audio/take1.wav` + `songs/*/work/*` (544 files, 1.1 GB), `ref/` extras (102 files, 135 MB), `.env.observatory.local`;
- to `out/dropbox-leftovers/`: OLD's `out/` items NEW lacks (2,949 files, 31.1 GB: round-1 masters 20.1 GB, phone cuts 2.0 GB,
  scenes 5.1 GB, voice mixes 2.15 GB, r1-finals 1.9 GB, held 0.76 GB, the rest small), `public/` extras (8 files, 82 MB),
  `dir/routing-final.png`, `render/.scratch`, `.claude/launch.json`.
- Nothing unique was found that the script does not carry.

**Safe to lose**: OLD's `.git` (17.7 GB, damaged; HEAD is in origin/main, no unpushed commits, no stash); its modified and
untracked source files (all in NEW's history, section 1 and 2); OLD's worktrees under `out/wt*` (3.7 GB; checked out
commits and their changes are all in NEW's history); `out/observatory-qa` (2.7 GB, 19,990 QA screenshots, regenerable);
conflicted copies byte-identical to their originals (the script checks with `cmp` and keeps any that differ);
`node_modules`, `dist`, `.vercel`, `__pycache__`, `.DS_Store`, `*.mbtree`; 28 empty folders.

**Not verified**: files present at the same path in both copies were compared by path only for ignored folders
(e.g. `out/scenes`, `public/films`), not by content; the gitignored contents of OLD's own worktrees beyond their changed
files; the codex worktree outside OLD keeps working only while OLD's `.git` exists.
