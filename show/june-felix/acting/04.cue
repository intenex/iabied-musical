# Scene 04. A mood holds until that person's next one: time, who, mood, amount, ease (seconds).
# nod nods shake tilt toss shrug sigh brow press recoil chuckle land on the time given.
# The moods and actions are defined in ../intent.hpp.
   0.00 JUNE   plain
   0.00 FELIX  plain

# FELIX: So it's grown. But it doesn't want anything. A calculator doesn't want to calculate.
   0.60 FELIX  calm             # settling in, reasonable
   0.85 FELIX  nod 0.9    # So
   1.15 JUNE   dry .8
   1.41 FELIX  brow 0.9    # it's
   1.89 FELIX  nod 0.6    # grown.
   2.61 FELIX  confident        # confident
   2.97 FELIX  shake 0.9    # doesn't
   3.94 FELIX  nod 1.0    # anything.
   4.53 FELIX  amused           # amused
   4.72 FELIX  nod 0.9    # A
   4.94 JUNE   tilt .5
   6.49 FELIX  tilt -0.9    # calculate.

# JUNE: Does your thermostat want the room at seventy?
   7.23 JUNE   dry              # dry, curious
   7.78 FELIX  amused .45
   7.94 JUNE   brow 0.8    # thermostat
   9.25 FELIX  tilt .5

# FELIX: In a sense.
  10.23 FELIX  uneasy .6        # hesitant, wary of a trap
  10.58 JUNE   concern .8
  11.02 FELIX  brow 0.8    # sense.

# JUNE: Make it smarter. The landlord turns the heat down, so it finds the landlord's password.
  11.70 JUNE   calm             # calm, deadpan
  12.25 FELIX  listen
  12.42 JUNE   brow 1.0    # smarter.
  13.83 JUNE   press 0.7    # landlord
  15.61 JUNE   plain            # matter-of-fact
  15.81 FELIX  nod .5
  17.14 JUNE   press 1.0    # password.

# FELIX: Is the password "password"?
  17.90 FELIX  amused           # laughing under his breath
  18.45 JUNE   dry .8
  18.59 FELIX  brow 1.0    # the
  19.12 FELIX  tilt 0.6    # password
  19.86 FELIX  tilt 0.8    # "password"?

# JUNE: It's always "password." That's what wanting looks like from the outside. You steer toward something, and you get past whatever's in the way.
  20.51 JUNE   deadpan          # deadpan
  21.10 FELIX  amused .8        # it is always "password"
  21.70 FELIX  chuckle .8       # 
  21.71 JUNE   tilt -0.7    # "password."
  22.82 JUNE   serious          # quieter, serious
  23.40 FELIX  wary             # it stops being funny
  23.72 JUNE   toss 0.8    # wanting
  25.16 JUNE   press 0.9    # outside.
  25.96 FELIX  nod .5
  26.07 JUNE   steady           # steady
  27.26 JUNE   nod 0.7    # something,
  29.65 JUNE   toss 0.7    # way.

# JUNE: And the new ones aren't chatbots. They're agents. Give them a job, they do it on a computer, alone, for hours. And we reward them for getting it done.
  30.49 JUNE   uneasy           # quiet, uneasy
  31.04 FELIX  wary
  32.13 JUNE   nod 1.0    # chatbots.
  33.57 JUNE   press 0.8    # agents.
  34.51 JUNE   steady           # low, steady
  35.12 JUNE   press 0.8    # job,
  36.61 JUNE   nod 0.7    # computer,
  37.24 FELIX  nod .5
  37.76 JUNE   nod 1.0    # alone,
  38.77 JUNE   nod 0.7    # hours.
  39.55 JUNE   pointed          # pointed
  39.82 JUNE   press 0.6    # we
  41.34 JUNE   toss 0.8    # done.

# FELIX: It's still a machine that solves problems. Without wanting anything at all.
  41.93 FELIX  skeptical        # unconvinced, stubborn
  42.29 FELIX  press 0.8    # still
  42.48 JUNE   steady
  44.01 FELIX  press 1.0    # problems.
  44.77 FELIX  firm             # firmly
  45.03 JUNE   tilt .5
  45.38 FELIX  nod 0.9    # wanting

# JUNE: Say that again. Louder.
  46.83 JUNE   dry              # dry, a tired half-smile
  47.38 FELIX  thrown .4
  48.15 JUNE   brow 1.0    # again.
  49.38 JUNE   deadpan          # deadpan
  49.52 FELIX  brow .5
  49.65 JUNE   nod 0.9    # Louder.

# Quiet bodies while a hand does something exact: time, who, still, how much, for how long.
  40.90 FELIX  still .7 1.1     # his arm folds tight
