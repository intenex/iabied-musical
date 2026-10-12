"""
Cue A · midnight-kitchen: the main theme (June and Felix at the kitchen table).
Scenes: 01 Prologue, 02 A Fable (this fit), 05 Ice Cream, 09 The Game; the default cue.

Brief (docs/show-music.md §2 A): intimate late-night chamber jazz, D minor drifting to F major,
felt piano, upright bass, brushes, cello countermelody, celesta, a faint ticking clock.
Wry, warm, a little tired.

THE MOTIF (four notes): a rising sixth, then three steps down, a sigh.
    A3 -> F4 . E4 -> D4          (pickup on the "and" of 4; the long note on 1; home on 3)
It is the whole cue's material:
    - the intro states it twice, the second a step higher (D minor, then toward the dominant);
    - the theme climbs it up a step at a time, F-G-A-Bb, and lands in F major on the way;
    - the bridge gives it to the cello, in F major (C -> A . G -> F);
    - theme 2 puts it over a falling chromatic cello line (D C# C B Bb A: "a hundred thousand
      years ago"), the celesta answers between June's "No claws." "No venom." "Just a brain.",
      and on Felix's "And the brain won." it turns major (A -> F# . E -> D), a little smug;
    - the outro leaves it hanging on E (no D), over B-flat and then G minor: unresolved,
      under "See what's coming...", where No. 02's own vamp takes over.

FIT TO 02 (public/show/timing/book-02.json; `python -m tools.score.spot book-02 --bpm 82`):
82 BPM (the brief says 84; 82 puts the section changes in the dialogue's pauses), bar 1 at
0.00 s. Bar 5 (bass and brushes enter) lands at 11.71 s in the pause after "...gets shorter.";
bar 13 at 35.12 s in the pause after "...smartest thing there is."; bar 17 (the outro) at
46.83 s after "That's all intelligence is."; the celesta's motif sits in the 0.86 s pause
before "And the brain won." The scene version stops at bar 19 (52.7 s); 02's vamp of No. 02
fades in at 50.42 s and the score fades under it.

Forms:
    scene   intro theme bridge theme2 outro          18 bars, 52.7 s + ring
    loop    intro theme bridge theme2 theme3 turn    24 bars, 70.2 s, ends on A7 into bar 1

Edit: a note is a token in a melody string (D4:4 = D4, a quarter); a chord is a symbol in a
section's chart. `--form` picks the form. Re-render with
    ~/.local/share/iabied-score/venv/bin/python -m tools.score.render midnight-kitchen --form scene
"""
from tools.score.notation import Cue

# ---------------------------------------------------------------- tempo, key, parts

BPM = 82
cue = Cue('midnight-kitchen', bpm=BPM, key='D minor', meter=4, seed=2)
cue.part('piano', 'felt-piano', timing=0.005, velocity=3)
cue.part('bass', 'upright-pizz', timing=0.008, velocity=4)
cue.part('cello', 'cello', timing=0.010, velocity=2)
cue.part('celesta', 'celesta', timing=0.004, velocity=3)
cue.part('brushes', 'brushes', timing=0.006, velocity=5)
cue.part('clock', 'clock', timing=0.0005, velocity=1)

# ---------------------------------------------------------------- the mix (dB, pan -1..1, room send 0..1)

MIX = {
    'piano': {'gain': 0.0},
    'bass': {'gain': -4.5},
    'cello': {'gain': -1.0},
    'celesta': {'gain': -20.5},
    'brushes': {'gain': -13.5},
    'clock': {'gain': -14.5},
}
ROOM_RETURN_DB = -2.0
CUE_LUFS = -20.0

# the motif's three shapes, used across the sections (pickup, long note, step, home)
THEME_MELODY = 'A3:8 | F4:4. E4:8 D4:4. Bb3:8 | G4:4. F4:8 E4:4. C4:8 | A4:4. G4:8 F4:4. D4:8 | Bb4:4. A4:8 G4:2'

# ---------------------------------------------------------------- intro: solo felt piano, the motif, the clock

intro = cue.section('intro', 'Dm9 | Bbmaj7 | Gm9 | A7sus4 A7b9')


@intro.write
def _(s):
    s.notes('piano', 'pp [D2 A2]:1 | [Bb1 F2]:1 | [G2 D3]:1 | [A1 E2]:1', roll=0.03)
    s.notes('piano', 'pp [F3 C4 E4]:1 | [D3 A3]:1 | [Bb3 F4 A4]:1 | [G3 D4]:2 [G3 Bb3 C#4]:2?', roll=0.016)
    s.melody('piano', 'p r2. r8 A3:8 | F4:4. E4:8 D4:2 | r2. r8 Bb3:8 | G4:4. F4:8 E4:2', lead=0.008)
    s.pedal('piano', every=2)
    s.clock('clock', dyn='pp')
    s.mark('phrase', 5, 1, 'bar 5: bass and brushes enter')


# ---------------------------------------------------------------- theme: bass and brushes enter; the motif climbs to F major

theme = cue.section('theme', 'Dm9 | Gm9 C9 | Fmaj7 | Gm7 A7b9')


@theme.write
def _(s):
    s.melody('piano', 'p ' + THEME_MELODY, at=-0.5, lead=0.008)
    s.notes('piano', 'pp [F3 A3 C4]:2 [F3 A3 C4]:2? | [F3 Bb3]:2 [E3 Bb3]:2 | [E3 A3 C4]:2 [E3 A3 C4]:2? | [F3 Bb3]:2 [G3 Bb3 C#4]:2', roll=0.014)
    s.pedal('piano', every=2)
    s.notes('bass', 'p D2:2 A2:4 Ab2:4 | G2:2 C2:2 | F2:2 A2:4 F#2:4 | G2:2 A2:2')
    s.brushes('brushes', dyn='pp')


# ---------------------------------------------------------------- bridge: the cello enters on a held F, then takes the motif, in F major

bridge = cue.section('bridge', 'Bbmaj7 | F/A | Gm9 | C7sus4 C7b9')


@bridge.write
def _(s):
    s.melody('cello', 'mp F3:2. r8 C3:8 | A3:4. G3:8 F3:4. D3:8 | Bb3:4. A3:8 G3:2 | G3:2 E3:2', arch=4)
    s.cc('cello', 1, [(0, 50), (15.9, 50)])
    s.expression('cello', lo=82, hi=112)
    s.notes('piano', 'p [D4 F4 A4]:2 [D4 F4 A4]:2? | [C4 F4 A4]:2 [C4 F4 A4]:2? | [D4 F4 A4]:2 [D4 F4 A4]:2? | [Bb3 D4 F4]:2 [Bb3 Db4 E4]:2', roll=0.014)
    s.pedal('piano', every=2)
    s.notes('bass', 'p Bb2:2 F2:2 | A2:2 F2:2 | G2:2 D2:2 | C2:2 E2:4 C#2:4')
    s.brushes('brushes', dyn='ppp', taps='')
    s.mark('phrase', 1, 4.5, "the cello's pickup, in the pause before \"Maybe.\"")


# ---------------------------------------------------------------- theme 2: the motif over the falling line; the celesta answers; then major

theme2 = cue.section('theme2', 'Dm9 Dm(maj9) | Dm7 Dm6 | Bbmaj7 A7sus4 | D69')


@theme2.write
def _(s):
    s.melody('piano', 'p A3:8 | F4:4. E4:8 D4:2 | r1 | r2. r8 A3:8 | F#4:4. E4:8 D4:2', at=-0.5, lead=0.008)
    s.notes('piano', 'pp [F3 A3]:1 | [F3 A3 D4]:1 | [D3 F3 A3]:2 [D3 E3 G3]:2 | [F#3 A3 B3]:1', roll=0.014)
    s.pedal('piano', every=2)
    s.melody('cello', 'mp D3:2 C#3:2 | C3:2 B2:2 | Bb2:2 A2:2 | D3:1', arch=3)
    s.cc('cello', 1, [(0, 50), (15.9, 50)])
    s.expression('cello', lo=80, hi=110)
    s.notes('bass', 'p D2:2 A2:2 | D2:2 A2:2 | Bb1:2 A1:2 | D2:2 A2:2')
    s.brushes('brushes', dyn='pp', bars=(1, 1))
    s.brushes('brushes', dyn='ppp', bars=(2, 3), taps='')
    s.brushes('brushes', dyn='pp', bars=(4, 4))
    # in the pauses after "would you have bet on us?" and "No venom.", then the motif before "And the brain won."
    s.melody('celesta', 'p r4 E6:2 r4 | r16 D6:8. r4 A5:8 F6:16 E6:16~ E6:4', at=4, arch=0)
    s.mark('phrase', 1, 1, 'bar 13: the motif returns in the pause after "...thing there is."')
    s.mark('swell', 3, 3, 'the celesta motif in the pause before "And the brain won."')


# ---------------------------------------------------------------- outro (scene form): piano alone, the motif left unresolved

outro = cue.section('outro', 'Bbmaj7 | Gm9')


@outro.write
def _(s):
    s.melody('piano', 'p A3:8 | F4:4. E4:8~ E4:2~ | E4:1', at=-0.5, lead=0.008, arch=3)
    s.notes('piano', 'pp [Bb1 F2]:1 | [G2 D3]:1', roll=0.03)
    s.notes('piano', 'pp [D3 A3]:1 | [Bb3 D4 A4]:1', roll=0.018)
    s.pedal('piano')
    s.clock('clock', dyn='pp')
    s.mark('phrase', 1, 1, 'bar 17: the outro, after "That\'s all intelligence is."')


# ---------------------------------------------------------------- theme 3 (loop form): everyone, the long even middle

theme3 = cue.section('theme3', 'Dm9 | Gm9 C9 | Fmaj7 | Gm7 A7b9')


@theme3.write
def _(s):
    s.melody('piano', 'mp ' + THEME_MELODY, at=-0.5, lead=0.008)
    s.notes('piano', 'pp [F3 A3 C4]:2 [F3 A3 C4]:2? | [F3 Bb3]:2 [E3 Bb3]:2 | [E3 A3 C4]:2 [E3 A3 C4]:2? | [F3 Bb3]:2 [G3 Bb3 C#4]:2', roll=0.014)
    s.pedal('piano', every=2)
    s.melody('cello', 'mp F3:2 A3:4 G3:4 | F3:2 E3:2 | A3:2 G3:4 F3:4 | D3:2 C#3:2', arch=3)
    s.cc('cello', 1, [(0, 50), (15.9, 50)])
    s.expression('cello', lo=80, hi=106)
    s.notes('bass', 'p D2:2 A2:4 Ab2:4 | G2:2 C2:2 | F2:2 A2:4 F#2:4 | G2:2 A2:2')
    s.brushes('brushes', dyn='pp', fills=True)
    s.melody('celesta', 'pp r1 | r2 E6:2 | r1 | r2 G6:4 E6:4', arch=0)


# ---------------------------------------------------------------- turn (loop form): thinning, the motif unresolved, A7 back to bar 1

turn = cue.section('turn', 'Bbmaj7 | Gm9 | Em7b5 | A7sus4 A7b9')


@turn.write
def _(s):
    s.melody('piano', 'p A3:8 | F4:4. E4:8~ E4:2 | r1 | r2. r8 Bb3:8 | G4:4. F4:8 E4:2', at=-0.5, lead=0.008)
    s.notes('piano', 'pp [Bb1 F2]:1 | r1 | r1 | [A1 E2]:1', roll=0.03)
    s.notes('piano', 'pp [D3 A3]:1 | [D4 F4 A4]:1 | [G3 Bb3 D4]:1 | [G3 D4]:2 [G3 Bb3 C#4]:2?', roll=0.016)
    s.pedal('piano', every=2)
    s.melody('cello', 'p r2. r8 D3:8 | Bb3:4. A3:8 G3:2 | G3:1 | G3:2 A3:2', arch=3)
    s.cc('cello', 1, [(0, 40), (15.9, 40)])
    s.expression('cello', lo=76, hi=100, end=60)
    s.notes('bass', 'pp Bb2:1 | G2:1 | E2:1 | A2:2 A1:2')
    s.brushes('brushes', dyn='ppp', bars=(1, 2), taps='')
    s.clock('clock', dyn='pp', bars=(3, 4))


cue.form('scene', 'intro theme bridge theme2 outro')
cue.form('loop', 'intro theme bridge theme2 theme3 turn')
