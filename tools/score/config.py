"""Paths and constants shared by the score tools.

The sample libraries and the sampler live outside the repo (they are large and never
committed). They are found from environment variables, with defaults under
~/.local/share/iabied-score/:

    IABIED_SCORE_HOME   root of the toolchain           (default ~/.local/share/iabied-score)
    IABIED_SCORE_LIB    sample libraries                (default $IABIED_SCORE_HOME/lib)
    IABIED_SFIZZ        sfizz_render binary             (default $IABIED_SCORE_HOME/bin/sfizz_render)
    IABIED_SCORE_OUT    renders                         (default <repo>/out/score)

The SFZ mappings in tools/score/sfz/ name their samples as `$LIB/<library>/...`; the
renderer defines $LIB when it loads them, so no file in the repo holds a user path.
"""
from __future__ import annotations

import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
HOME = Path(os.environ.get('IABIED_SCORE_HOME', Path.home() / '.local' / 'share' / 'iabied-score'))
LIB = Path(os.environ.get('IABIED_SCORE_LIB', HOME / 'lib'))
SFIZZ = Path(os.environ.get('IABIED_SFIZZ', HOME / 'bin' / 'sfizz_render'))
OUT = Path(os.environ.get('IABIED_SCORE_OUT', ROOT / 'out' / 'score'))

SFZ_DIR = ROOT / 'tools' / 'score' / 'sfz'
CUES = ROOT / 'show' / 'score'
TIMING = ROOT / 'public' / 'show' / 'timing'
VOICE_MIX = ROOT / 'out' / 'voice-mix'

#: every render runs at the scene audio's rate (tools/voice/audio.ts SR)
SR = 44100
