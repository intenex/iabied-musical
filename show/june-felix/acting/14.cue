# Scene 14. A mood holds until that person's next one: time, who, mood, amount, ease (seconds).
# nod nods shake tilt toss shrug sigh brow press recoil chuckle land on the time given.
# The moods and actions are defined in ../intent.hpp.
   0.00 JUNE   plain
   0.00 FELIX  plain

# FELIX: One try. Fine. Then we go slow. We watch every gauge, and the second it gets weird, we stop.
   0.60 FELIX  tired            # tired, bargaining
   1.15 JUNE   listen
   1.15 FELIX  tilt 0.9    # try.
   2.19 FELIX  tilt -1.0    # Fine.
   3.08 FELIX  resolved         # rallying, careful
   3.85 FELIX  nod 0.6    # slow.
   5.42 JUNE   nod .5
   5.61 FELIX  tilt 0.8    # gauge,
   7.26 FELIX  nod 0.6    # weird,
   8.07 FELIX  press 0.9    # stop.

# JUNE: Tea?
   8.69 JUNE   tired            # tired, lightly
   8.99 FELIX  concern .6
   9.04 JUNE   tilt 0.9    # Tea?

# FELIX: It's five in the morning.
   9.99 FELIX  thrown           # incredulous, a tired laugh
  10.54 JUNE   calm
  11.46 JUNE   nod .5
  12.24 FELIX  nod 1.0    # morning.

# JUNE: So, tea.
  12.91 JUNE   deadpan          # deadpan
  13.22 JUNE   tilt 0.8    # So,
  13.42 FELIX  thrown .4
  13.70 FELIX  rueful           # tea, then
  13.90 FELIX  chuckle .4       # 
  14.14 JUNE   nod 0.9    # tea.

# JUNE: There was a power plant where everybody wanted to be careful. Everybody.
  14.79 JUNE   explaining       # quiet, storytelling
  15.34 FELIX  wary
  17.92 JUNE   tilt 0.9    # careful.
  18.31 FELIX  nod .5
  18.81 JUNE   pointed          # pointed, soft
  19.14 JUNE   brow 0.6    # Everybody.

# FELIX: Chernobyl? That was bad operators. They broke the rules!
  19.99 FELIX  defensive        # quick, defensive
  20.25 FELIX  tilt -1.0    # Chernobyl?
  20.54 JUNE   steady
  20.95 FELIX  insistent        # insistent, hushed
  22.11 FELIX  nod 0.9    # operators.
  22.81 JUNE   tilt .5
  23.05 FELIX  nod 1.0    # broke
  23.82 FELIX  brow 0.8    # rules!

# JUNE: Partly. Under pressure, on a machine that ran away faster than anyone could react. And it couldn't even think.
  24.40 JUNE   calm .8          # fair, tired
  24.68 JUNE   nod 1.0    # Partly.
  24.95 FELIX  wary
  25.83 JUNE   nod 0.8    # Under
  26.26 JUNE   toss 1.0    # pressure,
  29.85 JUNE   nod 1.0    # react.
  30.51 FELIX  brow .5
  30.76 JUNE   pointed          # quiet, pointed
  31.14 JUNE   shake 0.7    # couldn't

# FELIX: And this one can.
  33.13 FELIX  dread            # quietly, dread sinking in
  33.59 JUNE   listen
  33.76 FELIX  press 1.0    # one

# JUNE: April. Nineteen eighty-six.
  36.18 JUNE   serious .8       # hushed, slow
  36.42 JUNE   nod 0.7    # April.
  36.73 FELIX  uneasy .6
  37.94 FELIX  brow .5
  38.36 JUNE   nod 0.8    # eighty-six.
