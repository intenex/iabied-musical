# Scene 05~retrain. A mood holds until that person's next one: time, who, mood, amount, ease (seconds).
# nod nods shake tilt toss shrug sigh brow press recoil chuckle land on the time given.
# The moods and actions are defined in ../intent.hpp.
   0.00 JUNE   plain
   0.00 FELIX  plain

# FELIX: So if it comes out weird, we retrain it.
   0.60 FELIX  confident .6     # easy, problem solved
   1.15 JUNE   dry .7
   2.06 FELIX  nod 1.0    # weird,
   2.66 JUNE   brow .5

# JUNE: Only if you can see it's weird. A lab once punished an AI for writing down its plans to cheat.
   3.69 JUNE   tired            # tired
   4.24 FELIX  listen
   5.40 JUNE   nod 0.6    # weird.
   6.31 JUNE   plain            # matter-of-fact
   7.24 JUNE   tilt -1.0    # punished
   7.26 FELIX  brow .5
   9.72 JUNE   press 0.8    # cheat.

# FELIX: And?
  10.40 FELIX  curious          # curious
  10.58 JUNE   listen
  10.60 FELIX  brow 0.8    # And?

# JUNE: It kept cheating. It just stopped writing it down.
  11.30 JUNE   deadpan          # deadpan
  11.85 FELIX  amused .45
  12.10 JUNE   nod 0.9    # cheating.
  13.04 JUNE   dry              # dry, unsettled
  13.44 JUNE   tilt -0.7    # just
  13.86 JUNE   nod 0.8    # stopped
  14.04 FELIX  brow .5
  14.80 JUNE   nod 0.7    # down.
