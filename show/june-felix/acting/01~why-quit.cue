# Scene 01~why-quit. A mood holds until that person's next one: time, who, mood, amount, ease (seconds).
# nod nods shake tilt toss shrug sigh brow press recoil chuckle land on the time given.
# The moods and actions are defined in ../intent.hpp.
   0.00 JUNE   plain
   0.00 FELIX  plain

# FELIX: Why not stay and fix it from the inside?
   0.60 FELIX  curious          # gently, trying to understand
   0.96 FELIX  shake 0.9    # not
   1.15 JUNE   listen

# JUNE: I tried. Three years. Friends of mine stayed, and they do real work. But at a lab racing to be first, the safety team is the people saying "careful" while everyone else says "faster."
   3.34 JUNE   tired            # tired, a little hurt
   3.89 FELIX  concern .6
   3.99 JUNE   nod 0.8    # tried.
   5.57 JUNE   nod 0.9    # years.
   6.23 JUNE   calm .8          # softer, being fair
   7.30 JUNE   press 0.9    # stayed,
   9.59 JUNE   tired            # wearily, a dry edge
  10.59 JUNE   nod 0.9    # racing
  11.34 FELIX  brow .5
  16.17 JUNE   press 0.8    # "faster."

# FELIX: Somebody has to say, "careful."
  17.16 FELIX  hopeful .7       # earnest, trying to help
  17.55 FELIX  nod 0.7    # Somebody
  17.71 JUNE   tender .6
  18.98 FELIX  toss 0.9    # "careful."

# JUNE: Saying careful isn't a plan.
  19.66 JUNE   deadpan          # quiet, deadpan, worn out
  20.21 FELIX  thrown .4
  20.47 JUNE   brow 0.9    # careful
