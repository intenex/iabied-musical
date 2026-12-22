# Scene 18. A mood holds until that person's next one: time, who, mood, amount, ease (seconds).
# nod nods shake tilt toss shrug sigh brow press recoil chuckle land on the time given.
# The moods and actions are defined in ../intent.hpp.
   0.00 JUNE   plain
   0.00 FELIX  plain

# FELIX: Then what? You can't stop technology. You'd need every country on Earth to agree.
   0.60 FELIX  tired            # tired, frustrated
   1.15 JUNE   calm
   1.18 FELIX  tilt 0.8    # what?
   2.94 FELIX  nod 0.9    # technology.
   3.96 FELIX  exasperated      # exasperated
   4.70 JUNE   nod .5
   6.09 FELIX  nod 1.0    # agree.

# JUNE: Not stop technology. Stop the climb. And yes. Every country.
   6.66 JUNE   calm             # calm, clear
   6.77 JUNE   shake 1.0    # Not
   7.21 FELIX  concern .6
   9.43 JUNE   toss 0.8    # climb.
  10.05 FELIX  nod .5
  10.37 JUNE   tired            # tired, steady
  10.82 JUNE   nod 0.7    # yes.
  12.12 JUNE   tilt 0.8    # country.

# FELIX: That's impossible.
  12.87 FELIX  deadpan .7       # flat, skeptical
  13.28 JUNE   listen
  13.50 FELIX  nod 0.8    # impossible.

# JUNE: We've done it before. The treaty that stopped nuclear weapons spreading. The one that fixed the ozone layer. Not perfect. Good enough.
  14.53 JUNE   steady           # quiet, steady, a little hope
  15.08 FELIX  listen
  15.34 JUNE   press 1.0    # before.
  18.33 JUNE   nod 0.8    # spreading.
  20.54 JUNE   nod 0.8    # layer.
  21.32 JUNE   earnest .7       # honest
  21.40 JUNE   shake 0.7    # Not
  21.41 FELIX  brow .5
  21.93 JUNE   press 0.7    # perfect.
  22.87 JUNE   press 0.8    # enough.

# FELIX: You can hide a lab.
  23.49 FELIX  skeptical        # quick, skeptical
  23.85 JUNE   calm
  24.42 FELIX  nod 1.0    # lab.

# JUNE: You can't hide a data center the size of a stadium. It needs hundreds of thousands of special chips, from a handful of factories. So you count the chips. Everybody watches everybody's.
  24.99 JUNE   dry              # dry
  25.54 FELIX  listen
  27.60 JUNE   tilt 0.7    # stadium.
  28.18 JUNE   steady .8        # practical, explaining
  32.16 JUNE   nod 1.0    # factories.
  33.52 FELIX  nod .5
  34.00 JUNE   nod 0.6    # chips.
  34.51 JUNE   plain            # simply
  35.83 JUNE   nod 0.7    # everybody's.

# FELIX: The recipes get cheaper every year. Soon it's a basement.
  36.64 FELIX  uneasy           # worried, pressing
  37.00 FELIX  brow 1.0    # recipes
  37.19 JUNE   concern .8
  39.46 FELIX  nod 0.8    # Soon
  39.57 JUNE   brow .5
  40.26 FELIX  nod 0.9    # basement.

# JUNE: So you stop publishing new recipes, and you watch the chips while it's still a stadium. It's the most heavy-handed part of the book. I like it better than the alternative.
  40.89 JUNE   steady           # steady
  41.44 FELIX  wary .7
  42.56 JUNE   brow 1.0    # recipes,
  45.52 JUNE   nod 0.8    # stadium.
  46.42 JUNE   earnest .7       # honest, uneasy
  46.96 FELIX  tilt .5
  47.49 JUNE   nod 1.0    # heavy-handed
  49.29 JUNE   dry              # dry, quiet
  49.90 JUNE   nod 0.7    # better
  50.83 JUNE   nod 0.7    # alternative.

# FELIX: And what am I supposed to do? I'm one guy with a fleece vest.
  51.55 FELIX  sad .7           # turning to her, lost
  51.66 FELIX  nod 1.0    # And
  52.10 JUNE   listen
  52.64 FELIX  tilt -0.9    # supposed
  53.98 FELIX  tired            # a tired, rueful joke
  54.49 JUNE   tilt .5
  55.79 FELIX  press 1.0    # vest.

# JUNE: So is everybody in a stadium.
  56.42 JUNE   warm             # warm, a small smile
  56.97 FELIX  warm .6
  58.05 JUNE   nod 1.0    # stadium.

# Quiet bodies while a hand does something exact: time, who, still, how much, for how long.
  56.60 JUNE   still .95 1.5     # her arm at full stretch
