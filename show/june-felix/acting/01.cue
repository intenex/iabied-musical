# Scene 01. A mood holds until that person's next one: time, who, mood, amount, ease (seconds).
# nod nods shake tilt toss shrug sigh brow press recoil chuckle land on the time given.
# The moods and actions are defined in ../intent.hpp.
   0.00 JUNE   plain
   0.00 FELIX  plain

# FELIX: Sis! Keep it down, Ada's asleep. I have news.
   0.60 FELIX  delighted .8     # hushed, happy to see her
   1.05 FELIX  press 1.0    # Sis!
   1.15 JUNE   dry .8
   2.38 FELIX  toss 0.9    # down,
   3.34 FELIX  brow 0.7    # asleep.
   4.04 FELIX  amused           # grinning
   4.11 JUNE   brow .5
   4.89 FELIX  brow 0.8    # news.

# JUNE: So do I. You first.
   5.46 JUNE   tired            # exhausted, a long sigh
   6.01 FELIX  concern .6
   6.78 JUNE   press 0.7    # do
   7.21 JUNE   nod 0.9    # I.
   7.60 FELIX  brow .5
   8.72 JUNE   nod 0.7    # first.

# FELIX: "Galvanic is pleased to offer you the position of Senior Infrastructure Engineer." I'd be building the computers for the smartest AI on Earth. Stock options. A fleece vest. They want an answer by nine a.m.
   9.35 FELIX  smug             # reading it out, pleased with himself
   9.69 FELIX  brow 0.7    # "Galvanic
   9.90 JUNE   dry
  12.79 FELIX  nod 0.7    # Infrastructure
  14.35 FELIX  delighted .9     # excited, talking normally
  15.37 FELIX  tilt -0.9    # computers
  16.54 JUNE   nod .5
  18.73 FELIX  brow 0.7    # options.
  19.96 FELIX  tilt 0.9    # vest.
  21.65 FELIX  toss 1.0    # nine

# JUNE: Congratulations.
  22.58 JUNE   deadpan .7       # flat, forcing it out, close to tears
  23.03 FELIX  thrown .4
  23.04 JUNE   nod 1.0    # Congratulations.

# FELIX: You're supposed to say, "A fleece vest!"
  24.39 FELIX  teasing          # teasing, grinning
  24.94 JUNE   dry
  24.95 FELIX  nod 0.7    # supposed
  25.92 FELIX  stunned          # gasps
  26.44 FELIX  delighted .8     # mock-amazed, over-the-top thrilled
  27.21 JUNE   brow .5
  27.62 FELIX  brow 0.7    # vest!"

# FELIX: Is that your desk?
  29.38 FELIX  uneasy           # noticing the box, the smile fading
  29.75 JUNE   concern .8
  30.06 FELIX  toss 0.8    # your
  30.46 FELIX  toss 0.9    # desk?

# JUNE: The contents. The desk stayed. It has a bright future.
  30.92 JUNE   rueful           # a sad little laugh
  31.47 FELIX  thrown .4
  31.90 JUNE   nod 1.0    # The
  32.48 JUNE   nod 0.9    # contents.
  33.31 JUNE   deadpan          # deadpan
  34.00 JUNE   nod 0.7    # stayed.
  35.03 FELIX  tilt .5
  35.48 JUNE   tilt -0.7    # bright
  36.13 JUNE   toss 1.0    # future.

# FELIX: You quit? You loved that job.
  36.61 FELIX  stunned          # stunned, concerned
  37.16 JUNE   listen
  37.19 FELIX  brow 0.8    # quit?
  38.33 JUNE   nod .5
  39.34 FELIX  nod 0.7    # job.

# JUNE: My job was making sure the AI we're building doesn't go wrong. Nobody knows how to do that yet. And nobody's waiting until they do.
  39.91 JUNE   sad .8           # quietly, voice tight, holding it together
  40.46 FELIX  concern
  41.69 JUNE   nod 0.9    # AI
  42.67 JUNE   shake 0.7    # doesn't
  44.63 JUNE   shake 1.0    # Nobody
  45.24 FELIX  tilt .5
  46.87 JUNE   scared           # frightened, almost angry
  47.34 JUNE   nod 0.9    # nobody's

# FELIX: Oh no. You've become one of those people. "If anyone builds it, everyone dies."
  49.09 FELIX  rueful .8        # nervous laugh, teasing to lighten the mood
  49.64 JUNE   dry .8
  50.13 FELIX  shake 0.7    # no.
  52.50 FELIX  nod 1.0    # people.
  52.79 FELIX  teasing          # spooky movie-trailer voice
  53.89 JUNE   brow .5
  53.94 FELIX  brow 0.6    # anyone
  56.27 FELIX  nod 0.6    # dies."

# JUNE: If anyone builds a superintelligence, the way we build AI now. A mind smarter than every human alive, at everything. Not a chatbot. That.
  57.10 JUNE   grim .9          # dead serious, intense
  57.65 FELIX  concern
  58.71 JUNE   press 0.8    # superintelligence,
  61.20 JUNE   press 0.7    # now.
  61.90 JUNE   insistent .9     # urgent, leaning in
  65.33 JUNE   nod 1.0    # everything.
  65.67 FELIX  brow .5
  66.06 JUNE   firm             # firm
  66.19 JUNE   shake 0.9    # Not
  67.58 JUNE   scared           # quiet, scared
  67.76 JUNE   nod 1.0    # That.

# FELIX: And then everyone... dies.
  68.28 FELIX  amused .7        # half-laughing, unsettled
  68.83 JUNE   dry .8
  69.52 FELIX  nod 0.7    # everyone...
  70.22 FELIX  uneasy           # he hears himself say it, and the smile goes
  70.40 FELIX  nod 0.9    # dies.
  70.70 JUNE   tilt .5

# JUNE: Everyone. Including whoever built it.
  71.64 JUNE   firm .8          # quiet, certain, afraid
  71.89 JUNE   nod 0.8    # Everyone.
  72.19 FELIX  wary .8
  73.14 JUNE   nod 0.9    # Including
  73.92 FELIX  brow .5

# JUNE: Don't sign it.
  75.44 JUNE   pleading         # pleading, almost a whisper
  75.48 JUNE   shake 0.6    # Don't
  75.76 FELIX  listen

# FELIX: June. There's a vest.
  76.82 FELIX  rueful .8        # nervous laugh, deflecting
  77.37 JUNE   dry .8
  78.21 FELIX  press 0.8    # June.
  78.58 FELIX  teasing .7       # mock-serious
  78.86 JUNE   nod .5
  79.37 FELIX  nod 0.7    # vest.

# JUNE: Give me till nine.
  80.06 JUNE   pleading         # desperate, urgent
  80.37 FELIX  listen
  80.56 JUNE   nod 0.6    # till
  80.96 JUNE   nod 1.0    # nine.

# FELIX: Fine. Till nine. Talk me out of it. When does it happen? Give me a date.
  81.40 FELIX  earnest .7       # sighs, humouring her
  81.95 JUNE   deadpan
  82.56 FELIX  brow 0.6    # Fine.
  83.79 FELIX  nod 0.7    # nine.
  84.53 FELIX  teasing .8       # playful, challenging
  84.68 FELIX  brow 0.7    # Talk
  85.34 JUNE   nod .5
  86.44 FELIX  tilt 0.8    # happen?
  87.01 FELIX  smug             # smug
  87.58 FELIX  toss 0.8    # date.

# JUNE: I can't.
  88.14 JUNE   exasperated .8   # frustrated, hesitant
  88.39 JUNE   nod 0.7    # I
  88.44 FELIX  listen
  88.84 JUNE   nod 1.0    # can't.

# FELIX: Ha! Nobody can predict the future!
  89.44 FELIX  smug             # triumphant, laughing
  89.73 FELIX  nod 0.9    # Ha!
  89.99 JUNE   deadpan
  90.48 FELIX  shake 0.9    # Nobody
  91.35 JUNE   brow .5

# JUNE: Your ice cube. Will it melt?
  92.51 JUNE   calm             # calm, pointed
  93.06 FELIX  listen
  93.29 JUNE   brow 0.8    # cube.
  94.44 JUNE   tilt 0.8    # melt?

# FELIX: ...Obviously.
  94.98 FELIX  skeptical        # scoffs
  95.40 JUNE   calm
  95.79 FELIX  tilt -0.6    # ...Obviously.

# JUNE: Then tell me which corner goes first. And the exact second it's gone.
  96.67 JUNE   firm             # intense, quick
  97.22 FELIX  listen
  98.14 JUNE   nod 1.0    # first.
  98.68 JUNE   insistent .8     # pressing
  99.15 JUNE   nod 0.9    # exact
  99.58 FELIX  brow .5

# FELIX: Nobody could tell you that.
 100.99 FELIX  defensive        # defensive, faltering
 101.18 FELIX  shake 0.6    # Nobody
 101.45 JUNE   pointed .6

# JUNE: But you know how it ends.
 102.84 JUNE   dread            # softly, heavy with dread
 103.29 FELIX  dread
 104.08 JUNE   nod 1.0    # ends.

# JUNE: That's the thing about the future, Felix.
 105.53 JUNE   dread            # quiet, haunted, tender
 106.08 FELIX  dread
 107.45 JUNE   nod 0.8    # Felix.

# Quiet bodies while a hand does something exact: time, who, still, how much, for how long.
   6.80 JUNE   still .8 3.6     # her hand on the box
  27.90 FELIX  still .85 1.2    # he puts the letter down
