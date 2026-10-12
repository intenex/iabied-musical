"""
Cue F · the-kettle: rising tension (the kettle on the stove; Chernobyl).
Scenes: 14 The Kettle (this fit); 16 Alarmist until the fight breaks.

Brief (docs/show-music.md §2 F): slow-building tension, a ticking clock and one low piano
note, string tremolo growing, airy flute like a kettle starting to whistle, cello swells, a
subtle sub pulse; starts almost silent, grows steadily, never explodes, drops suddenly to the
ticking alone.

CHANGED FROM THE BRIEF: F minor at 104.89 BPM, not E minor at 88. No. 14 "Prompt Critical",
which 14 hands off to, really runs at 104.96 BPM in F minor (its intro: an F pedal, then Db);
its vamp starts at 33.28 s in 14. So the cue's bars are the vamp's bars (bar 15 = the vamp's
bar 1) and its clock ticks the song's own beat: the score turns into the song without a seam.

THE IDEA: the pressure gauge. Over an F pedal, the tremolo violas climb one half step at a
time, C - Db - D - Eb - E - F (the fifth up to the octave), and a breathy flute doubles the top
of it two octaves up: the kettle, starting to whistle before the real one does. The solo
cello swells down against it (Ab - G - F). The piano's one note speeds up as the pressure
rises: half notes, then quarters, then eighths ("a machine that ran away faster than anyone
could react"). The line arrives on bare F octaves on "And this one can." (where the vamp,
an F/Db alternation, comes in), and when the real kettle begins to hiss (34.98 s) everything
drops at once to a single low piano F and the clock.

FIT TO 14 (`python -m tools.score.spot book-14 --bpm 104.89 --start 1.2424`): bar 1 at 1.24 s
(14 bars before the vamp's start at 33.276 s; the clock's pickup ticks at 0.10 and 0.67 s).
    bar 6  12.68 s  strings enter, in the pause before "So, tea."
    bar 11 24.12 s  flute, solo cello, eighths: the pause after "They broke the rules!"
    bar 13 28.70 s  the peak chord (the line on E), under "...than anyone could react."
    bar 15 33.28 s  bare F octaves, the vamp's bar 1, in the 0.8 s beat before "And this one can."
    34.98 s         the kettle hisses: the drop, and the low F one frame after the first frame
                    showing it (35.033 s)
The swells peak in the pauses: after "Partly." (25.4 s), "react." (30.5 s) and the beat (32.8 s).

Re-render: ~/.local/share/iabied-score/venv/bin/python -m tools.score.render the-kettle --form scene14
"""
from tools.score.notation import Cue

# ---------------------------------------------------------------- tempo, key, parts, fit

BPM = 104.89
cue = Cue('the-kettle', bpm=BPM, key='F minor', meter=4, seed=6)
#: 14's kettle starts to hiss (the picture event: @set kettle hiss)
KETTLE_HISS = 34.98
#: bar 1 in 14; the clock (alone after the drop) fades through the vamp's second bar; the cue's crescendo
#: peaks well above its average, so it sits 1.5 dB under the house level
cue.fit('book-14', start=1.2424, handoff_at=35.564, handoff=2.288, gain_db=-1.5)

cue.part('piano', 'felt-piano', timing=0.004, velocity=4)
cue.part('vc', 'vc-trem', timing=0.012, velocity=2)
cue.part('vla', 'vla-trem', timing=0.012, velocity=2)
cue.part('vln', 'vln-trem', timing=0.012, velocity=2)
cue.part('cello', 'cello', timing=0.010, velocity=2)
cue.part('flute', 'flute', timing=0.010, velocity=2)
cue.part('pulse', 'pulse', timing=0.002, velocity=2)
cue.part('clock', 'clock', timing=0.0005, velocity=1)

# ---------------------------------------------------------------- the mix

MIX = {
    'piano': {'gain': 0.0},
    'vc': {'gain': 7.0},
    'vla': {'gain': 0.0},
    'vln': {'gain': 10.0},
    'cello': {'gain': 2.5},
    'flute': {'gain': 6.0},
    'pulse': {'gain': -9.0},
    'clock': {'gain': 1.0},
}
ROOM_RETURN_DB = -2.0
CUE_LUFS = -20.0

# the piano's one note, by section: halves, quarters, eighths (accent on the beat, the off-beats lighter)
HALVES = 'F2:2 F2:2?'
QUARTERS = 'F2:4^ F2:4? F2:4 F2:4?'
EIGHTHS = 'F2:8^ F2:8? F2:8 F2:8? F2:8 F2:8? F2:8 F2:8?'


def bars(pattern: str, n: int) -> str:
    return ' | '.join([pattern] * n)


# ---------------------------------------------------------------- intro: the clock and one piano note, almost silent

intro = cue.section('intro', 'Fm | Fm | Fm | Fm | Fm')


@intro.write
def _(s):
    s.clock('clock', dyn='pp', start=-2, end=20)
    s.notes('piano', 'p ' + bars(HALVES, 5))
    s.pedal_off('piano', 1)


# ---------------------------------------------------------------- build 1: the tremolo strings enter; the line starts climbing

build1 = cue.section('build1', 'Fm | Fm | Db/F | Db/F | Fm6')


@build1.write
def _(s):
    s.clock('clock', dyn='pp')
    s.notes('piano', 'pp ' + bars(HALVES, 2) + ' | ' + bars(QUARTERS, 3))
    s.notes('vc', 'p F2:1~ | F2:1 | F2:1~ | F2:1 | F2:1')
    s.notes('vla', 'p [Ab3 C4]:1~ | [Ab3 C4]:1 | [Ab3 Db4]:1~ | [Ab3 Db4]:1 | [Ab3 D4]:1')
    for p in ('vc', 'vla'):
        s.cc(p, 11, [(0, 28), (8, 58), (16, 72), (19.9, 76)])
    s.mark('phrase', 1, 1, 'bar 6: the strings enter, before "So, tea."')


# ---------------------------------------------------------------- build 2: the flute (the kettle) and the solo cello's swells

build2 = cue.section('build2', 'Fm7 | Fm7')


@build2.write
def _(s):
    s.clock('clock', dyn='pp')
    s.notes('piano', 'p ' + bars(EIGHTHS, 2))
    s.notes('vc', 'p F2:1~ | F2:1')
    s.notes('vla', 'p [Ab3 Eb4]:1~ | [Ab3 Eb4]:1')
    s.notes('vln', 'pp [F4 Ab4]:1~ | [F4 Ab4]:1')
    s.notes('flute', 'pp Eb6:1~ | Eb6:1')
    s.melody('cello', 'mp Ab3:1 | Ab3:1', arch=0)
    s.notes('pulse', 'pp F2:4 r4 F2:4 r4 | F2:4 r4 F2:4 r4')
    for p in ('vc', 'vla'):
        s.cc(p, 11, [(0, 76), (2.3, 88), (7.9, 92)])
    s.cc('vln', 11, [(0, 25), (2.3, 52), (7.9, 62)])
    s.cc('flute', 11, [(0, 20), (2.3, 78), (5, 52), (7.9, 58)])
    s.cc('cello', 1, [(0, 50), (7.9, 50)])
    s.cc('cello', 11, [(0, 60), (2.3, 104), (3.9, 88), (4.0, 70), (6.3, 100), (7.9, 92)])
    s.mark('phrase', 1, 1, 'bar 11: the kettle starts, after "They broke the rules!"')
    s.mark('swell', 1, 3.3, 'the flute swells in the pause after "Partly."')


# ---------------------------------------------------------------- peak: full strings, held, tense; then bare F octaves; then the drop

peak = cue.section('peak', 'Fm(maj9) | Fm(maj9) | Fm')


@peak.write
def _(s):
    s.clock('clock', dyn='pp')
    s.notes('piano', 'p ' + bars(EIGHTHS, 2) + ' | F2:8^ F2:8? F2:8 F2:8? F2:8 F2:8? r4')
    s.notes('vc', 'mp F2:1~ | F2:1 | [F2 F3]:1')
    s.notes('vla', 'mf [Ab3 E4]:1~ | [Ab3 E4]:1 | F4:1')
    s.notes('vln', 'mp [C5 E5]:1~ | [C5 E5]:1 | [F4 F5]:1')
    s.notes('flute', 'p E6:1~ | E6:1 | F6:1')
    s.melody('cello', 'mf G3:1 | G3:1 | F3:1', arch=0)
    s.notes('pulse', 'p ' + bars('F2:4 r4 F2:4 r4', 3))
    for p in ('vc', 'vla'):
        s.cc(p, 11, [(0, 88), (2.6, 94), (6.4, 102), (8.4, 94), (11.9, 96)])
    s.cc('vln', 11, [(0, 60), (2.6, 76), (6.4, 90), (8.4, 82), (11.9, 86)])
    s.cc('flute', 11, [(0, 55), (2.8, 92), (4.6, 70), (6.6, 104), (8.8, 84), (11.9, 88)])
    s.cc('cello', 1, [(0, 95), (11.9, 95)])
    s.cc('cello', 11, [(0, 70), (2.6, 104), (3.9, 92), (4.0, 78), (6.4, 110), (7.9, 98), (8.0, 84), (11.9, 96)])
    # the kettle hisses: everything stops; one low F, a frame after the first frame that shows it
    s.hit('piano', KETTLE_HISS, 'F1 F2', dur=8, dyn='mp', text='the drop: a low piano F as the kettle starts to hiss')
    drop = [n for n in s.score.notes if n.tag == 'hit'][-1].t - s.start
    s.cut(['vc', 'vla', 'vln', 'cello', 'flute', 'pulse'], drop)
    s.pedal_on('piano', drop + 0.05)
    s.mark('note', 1, 1, 'bar 13: the peak chord, under "...than anyone could react."')
    s.mark('swell', 2, 3.3, 'the strings swell into the 0.8 s beat after "couldn\'t even think."')
    s.mark('phrase', 3, 1, 'bar 15: bare F octaves, the vamp\'s bar 1')


# ---------------------------------------------------------------- outro: the ticking alone (under the song's own vamp)

outro = cue.section('outro', 'Fm | Fm')


@outro.write
def _(s):
    s.clock('clock', dyn='pp')


cue.form('scene14', 'intro build1 build2 peak outro')
