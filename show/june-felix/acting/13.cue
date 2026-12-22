# Scene 13. A mood holds until that person's next one: time, who, mood, amount, ease (seconds).
# nod nods shake tilt toss shrug sigh brow press recoil chuckle land on the time given.
# The moods and actions are defined in ../intent.hpp.
   0.00 JUNE   plain
   0.00 FELIX  plain

# FELIX: No. I've listened all night. Now you listen to me.
   1.00 FELIX  resolved         # determined, fired up, keeping his voice down
   1.24 FELIX  shake 0.9    # No.
   1.55 JUNE   steady
   2.33 FELIX  brow 0.9    # listened
   3.22 JUNE   brow .5
   3.64 FELIX  firm             # firm
   4.28 FELIX  nod 0.9    # listen

# JUNE: Okay.
   5.31 JUNE   earnest .6       # a little surprised, open
   5.57 FELIX  listen
   5.60 JUNE   toss 0.8    # Okay.

# FELIX: That was one story. Every big technology was dangerous. Planes crashed. Bridges fell. And we learned. We tested. We fixed it. That's engineering.
   6.49 FELIX  steady           # steady, building
   7.04 JUNE   listen
   7.53 FELIX  nod 0.7    # story.
  10.35 FELIX  brow 0.9    # dangerous.
  11.63 FELIX  brow 0.8    # crashed.
  12.96 FELIX  brow 0.9    # fell.
  13.44 FELIX  insistent        # passionate
  14.11 FELIX  brow 0.6    # learned.
  14.28 JUNE   tilt .5
  14.94 FELIX  brow 1.0    # tested.
  15.80 FELIX  nod 0.7    # fixed
  16.55 FELIX  proud            # proud, certain
  17.28 FELIX  nod 0.7    # engineering.

# JUNE: You're right. That's exactly how engineering works.
  18.08 JUNE   earnest .8       # sincere, gentle
  18.56 JUNE   nod 0.9    # right.
  18.63 FELIX  listen
  20.08 FELIX  brow .5
  21.17 JUNE   nod 1.0    # works.

# FELIX: Thank you.
  21.90 FELIX  calm             # relieved, a little triumphant
  22.14 JUNE   listen
  22.16 FELIX  toss 0.9    # Thank

# JUNE: That's the problem.
  23.00 JUNE   grim .8          # quiet, heavy
  23.48 FELIX  dread .8
  23.88 JUNE   brow 0.7    # problem.

# FELIX: How is that a—
  24.90 FELIX  thrown           # thrown, exasperated
  25.21 JUNE   calm
  25.72 FELIX  nod 0.7    # a—

# JUNE: Every test you run, you run before. While it's too weak to hurt us. You fix what you can see. Then one day it's smart enough to win. That's after. Whatever you missed, you missed.
  25.78 JUNE   firm             # intense, quiet, quick
  26.33 FELIX  listen
  26.82 JUNE   brow 0.7    # run,
  27.54 JUNE   nod 1.0    # run
  27.94 JUNE   nod 0.9    # before.
  29.56 JUNE   nod 0.9    # hurt
  31.46 JUNE   nod 0.9    # see.
  32.11 JUNE   grim             # slower, grim
  33.58 FELIX  nod .5
  33.98 JUNE   brow 0.7    # win.
  34.92 JUNE   nod 0.8    # after.
  35.63 JUNE   steady           # hushed, final
  36.28 JUNE   tilt 0.6    # missed,
  37.19 JUNE   press 0.6    # missed.

# FELIX: We'll get warnings. Small disasters, before the big one.
  37.76 FELIX  hopeful          # quick, insisting, hopeful
  38.31 JUNE   tender .6
  38.39 FELIX  nod 1.0    # warnings.
  39.56 FELIX  nod 0.7    # disasters,
  40.10 JUNE   nod .5

# JUNE: Maybe. Honestly, that's the book's thinnest page. But the one you have to catch is the first one smart enough to hide.
  41.26 JUNE   earnest .7       # honest, conceding
  41.72 JUNE   tilt -0.8    # Maybe.
  41.81 FELIX  listen
  42.58 JUNE   brow 0.6    # Honestly,
  44.29 JUNE   press 1.0    # thinnest
  45.61 JUNE   uneasy           # quiet, uneasy
  46.66 FELIX  tilt .5
  46.79 JUNE   press 1.0    # catch
  49.32 JUNE   brow 0.8    # hide.

# FELIX: So it has to...
  49.68 FELIX  uneasy           # slowing down, uneasy
  50.20 JUNE   concern .8
  50.88 FELIX  nod 0.8    # to...

# JUNE: Work the first time. Hard things only work the first time when somebody understands them all the way down. Nobody understands this.
  51.71 JUNE   steady           # quiet, steady
  52.26 FELIX  concern
  52.72 JUNE   nod 0.9    # time.
  55.76 JUNE   nod 0.8    # time
  58.36 FELIX  brow .5
  59.34 JUNE   scared           # hushed, scared
  59.42 JUNE   shake 0.9    # Nobody

# FELIX: It melted.
  62.43 FELIX  earnest .7       # quietly, almost to himself
  62.81 JUNE   listen
  63.24 FELIX  nod 0.8    # melted.

# JUNE: Easy call.
  64.01 JUNE   sad .8           # softly, sad
  64.35 FELIX  concern
  64.66 JUNE   nod 1.0    # call.

# FELIX: One try.
  66.25 FELIX  sad              # hushed, defeated
  66.63 JUNE   tender
  66.99 FELIX  toss 0.7    # try.

# JUNE: One.
  67.82 JUNE   uneasy .5        # barely above a whisper
  68.08 FELIX  listen
  68.41 JUNE   press 0.8    # One.

# Quiet bodies while a hand does something exact: time, who, still, how much, for how long.
   3.70 JUNE   still 1 1.2      # the light switch
