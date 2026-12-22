# Scene 06~learn-values. A mood holds until that person's next one: time, who, mood, amount, ease (seconds).
# nod nods shake tilt toss shrug sigh brow press recoil chuckle land on the time given.
# The moods and actions are defined in ../intent.hpp.
   0.00 JUNE   plain
   0.00 FELIX  plain

# FELIX: It reads everything we've ever written. It'll learn our values.
   0.60 FELIX  hopeful          # hopeful, reasoning it out
   1.15 JUNE   tender .6
   1.45 FELIX  toss 0.9    # everything
   2.62 FELIX  press 0.8    # written.
   3.30 JUNE   nod .5
   4.08 FELIX  tilt 0.7    # values.

# JUNE: It'll learn them perfectly. It'll know exactly what we want.
   4.89 JUNE   calm             # calm, agreeing
   5.44 FELIX  listen
   5.96 JUNE   tilt 0.8    # perfectly.
   7.66 FELIX  tilt .5
   7.75 JUNE   nod 0.8    # exactly

# FELIX: Then—
   9.35 FELIX  calm             # relieved
   9.59 JUNE   listen
   9.67 FELIX  brow 1.0    # Then—

# JUNE: You know exactly what the ants under your sink want.
   9.91 JUNE   dry              # dry, cutting in
  10.46 FELIX  amused .45
  10.70 JUNE   nod 1.0    # exactly
  12.07 FELIX  tilt .5

# FELIX: Sugar.
  13.27 FELIX  wary             # warily
  13.59 JUNE   listen
  13.72 FELIX  nod 0.7    # Sugar.

# JUNE: And?
  14.63 JUNE   insistent .8     # pressing, deadpan
  14.83 FELIX  listen
  14.90 JUNE   tilt -1.0    # And?

# FELIX: ...I bought traps.
  16.19 FELIX  rueful .8        # sheepish, quietly
  16.63 JUNE   warm .6
  17.02 FELIX  tilt -0.8    # traps.
  17.40 JUNE   deadpan          # lets the traps sit
