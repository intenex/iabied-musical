#!/usr/bin/env bash
# Rebuild the scene score's toolchain outside the repo, in ~/.local/share/iabied-score/
# (docs/progress/show-notes/show-score.md). Only needed if that folder didn't come across to a new machine.
#   bash tools/score/setup.sh
# What it makes:
#   venv/  numpy, scipy, soundfile, mido, pyloudnorm, matplotlib
#   lib/   the sample libraries (3.4 GB, all CC0 / CC-BY 3.0 / royalty-free; credits in docs/models.md)
#   src/sfizz at f5c6e29, patched with tools/score/sfizz-f32.patch, built; bin/sfizz_render links to it
# Needs: git, git-lfs, cmake, ninja, a C++ compiler (Xcode command line tools), python3. Safe to re-run;
# finished steps are skipped. The library downloads are the ones the user approved on 2026-10-11.
set -uo pipefail
REPO=$(cd "$(dirname "$0")/../.." && pwd)
S=~/.local/share/iabied-score
mkdir -p "$S/lib" "$S/src" "$S/bin"

[ -x "$S/venv/bin/python" ] || { python3 -m venv "$S/venv" && "$S/venv/bin/pip" install -q numpy scipy soundfile mido pyloudnorm matplotlib; }

cd "$S/lib"
clone() { [ -d "$2" ] && { echo "have $2"; return; }; git clone --depth 1 "https://github.com/$1.git" "$2" && (cd "$2" && git lfs pull 2>/dev/null; true); echo "DONE $2"; }
clone sfzinstruments/karoryfer.sneakybass sneakybass
clone sfzinstruments/karoryfer-bigcat.cello bigcat-cello
clone sfzinstruments/SalamanderGrandPiano salamander
clone sfzinstruments/dsmolken.double-bass smolken-bass
if [ ! -d vsco2ce ]; then
  git clone --depth 1 --filter=blob:none --sparse https://github.com/sgossner/VSCO-2-CE.git vsco2ce && (cd vsco2ce && git sparse-checkout set --no-cone '/Strings/' '/Percussion/Glock/' '/Percussion/Marimba/' '/Woodwinds/Clarinet/' '/Woodwinds/Flute/' '/Brass/F Horn/' '/Keys/Upright Piano/' '/LICENSE*' '/README*')
fi
if [ ! -d vcsl ]; then
  git clone --depth 1 --filter=blob:none --sparse https://github.com/sgossner/VCSL.git vcsl && (cd vcsl && git sparse-checkout set --no-cone '/Idiophones/Struck Idiophones/Vibraphone/' '/Idiophones/Struck Idiophones/Glockenspiel/' '/Idiophones/Plucked Idiophones/Kalimba, Kenya/' '/Idiophones/Friction Idiophones/Wine Glasses/' '/Chordophones/Zithers/Upright Piano, Knight/' '/Chordophones/Composite Chordophones/Concert Harp/' '/Idiophones/Struck Idiophones/Hand Chimes/' '/LICENSE*' '/README*')
fi

cd "$S/src"
if [ ! -x sfizz/build/library/bin/sfizz_render ]; then
  [ -d sfizz ] || { git clone --recursive https://github.com/sfztools/sfizz.git sfizz && (cd sfizz && git checkout -q f5c6e29 && git submodule update --init --recursive); }
  cd sfizz
  [ -f clients/sfizz_render.cpp.orig ] || { cp clients/sfizz_render.cpp clients/sfizz_render.cpp.orig; patch -p1 < "$REPO/tools/score/sfizz-f32.patch"; }
  # clang rejects atomic_queue's template keyword use as an error; these flags downgrade it (2026-10-11).
  cmake -S . -B build -G Ninja -DCMAKE_BUILD_TYPE=Release -DSFIZZ_JACK=OFF -DSFIZZ_RENDER=ON \
    -DCMAKE_CXX_FLAGS="-Wno-error=missing-template-arg-list-after-template-kw -Wno-missing-template-arg-list-after-template-kw" &&
  ninja -C build sfizz_render
fi
ln -sf "$S/src/sfizz/build/library/bin/sfizz_render" "$S/bin/sfizz_render"
"$S/bin/sfizz_render" --help 2>&1 | grep -q f32 && echo "ok sfizz_render with --f32" || echo "FAIL sfizz_render lacks --f32"
