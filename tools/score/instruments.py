"""
The house palette: every instrument a cue can name, how it is rendered, and its default
place in the mix (a cue's MIX overrides any of it per part).

    gain   dB on the stem                 pan   -1 left .. 1 right
    send   to the shared room (0..1)      eq    a filter chain (dsp.eq)
"""
from __future__ import annotations

INSTRUMENTS: dict[str, dict] = {
    # sampled (tools/score/sfz/)
    'felt-piano': {'sfz': 'felt-piano.sfz', 'mechanics': True, 'gain': 0.0, 'pan': -0.05, 'send': 0.30,
                   'eq': [('hp', 45), ('peak', 250, 1.5, 0.8), ('highshelf', 3500, -4.0)]},
    'felt-upright-vsco': {'sfz': 'felt-upright-vsco.sfz', 'mechanics': True, 'gain': 0.0, 'pan': -0.05, 'send': 0.30,
                          'eq': [('hp', 45), ('peak', 250, 1.5, 0.8), ('highshelf', 3500, -4.0)]},
    'felt-upright-vcsl': {'sfz': 'felt-upright-vcsl.sfz', 'mechanics': True, 'gain': 0.0, 'pan': -0.05, 'send': 0.30,
                          'eq': [('hp', 45), ('peak', 250, 1.5, 0.8), ('highshelf', 3500, -4.0)]},
    'upright-pizz': {'sfz': 'upright-pizz.sfz', 'gain': 0.0, 'pan': 0.1, 'send': 0.12,
                     'eq': [('hp', 42, 0.6), ('peak', 110, 1.0, 1.0), ('lowshelf', 70, -2.0)]},
    'cello': {'sfz': 'cello.sfz', 'init_cc': {1: 30, 11: 100}, 'gain': 0.0, 'pan': 0.25, 'send': 0.38,
              'eq': [('hp', 60), ('peak', 2600, -2.0, 1.2)]},
    'glock-low': {'sfz': 'glock-low.sfz', 'gain': 0.0, 'pan': 0.2, 'send': 0.45, 'eq': [('hp', 300)]},
    # the tremolo sections: their bow noise is bright, so their highs are lowered (the speech band is the dialogue's)
    'vln-trem': {'sfz': 'vln-trem.sfz', 'init_cc': {11: 100}, 'gain': 0.0, 'pan': -0.3, 'send': 0.4,
                 'eq': [('hp', 150), ('peak', 2800, -3.0, 1.0), ('highshelf', 4000, -4.0)]},
    'vla-trem': {'sfz': 'vla-trem.sfz', 'init_cc': {11: 100}, 'gain': 0.0, 'pan': 0.15, 'send': 0.4,
                 'eq': [('hp', 110), ('peak', 2500, -3.0, 1.0), ('highshelf', 3500, -4.0)]},
    'vc-trem': {'sfz': 'vc-trem.sfz', 'init_cc': {11: 100}, 'gain': 0.0, 'pan': 0.3, 'send': 0.35, 'eq': [('hp', 50), ('highshelf', 3000, -3.0)]},
    'flute': {'sfz': 'flute.sfz', 'init_cc': {11: 100}, 'gain': 0.0, 'pan': -0.15, 'send': 0.5, 'eq': [('hp', 400)]},
    # synthesized (tools/score/synth.py)
    'celesta': {'synth': 'celesta', 'gain': 0.0, 'pan': 0.2, 'send': 0.45, 'eq': [('hp', 300)]},
    'brushes': {'synth': 'brushes', 'gain': 0.0, 'pan': 0.0, 'send': 0.25, 'eq': [('hp', 150), ('lp', 7500), ('highshelf', 5000, -3.0)]},
    'clock': {'synth': 'clock', 'gain': 0.0, 'pan': 0.0, 'send': 0.15, 'eq': [('hp', 400), ('lp', 5500)]},
    'pulse': {'synth': 'pulse', 'gain': 0.0, 'pan': 0.0, 'send': 0.08, 'eq': [('hp', 35)]},
}

#: the felt piano's key mechanics, mixed into its stem at this level (dB)
MECHANICS_DB = 0.0
