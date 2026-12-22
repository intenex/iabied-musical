# Scene 06. A mood holds until that person's next one: time, who, mood, amount, ease (seconds).
# nod nods shake tilt toss shrug sigh brow press recoil chuckle land on the time given.
# The moods and actions are defined in ../intent.hpp.
   0.00 JUNE   plain
   0.00 FELIX  plain

# FELIX: Anything that smart would figure out what's right. Smarter means wiser. Wiser means kinder.
   0.60 FELIX  hopeful          # quiet, hopeful
   0.80 FELIX  brow 0.7    # Anything
   1.15 JUNE   tender .6
   3.94 FELIX  toss 0.6    # Smarter
   5.06 JUNE   brow .5
   6.82 FELIX  nod 1.0    # kinder.

# JUNE: Ada's homework. Primes: numbers you can't lay out in neat rows. Is ninety-one prime?
   8.25 JUNE   warm             # quietly, fond
   8.80 FELIX  wary
   8.95 JUNE   brow 1.0    # homework.
  10.03 JUNE   explaining       # explaining
  10.31 JUNE   nod 1.0    # Primes:
  11.79 JUNE   shake 0.7    # can't
  12.36 FELIX  brow .5
  13.87 JUNE   pointed .8       # testing him
  14.45 JUNE   toss 0.8    # ninety-one

# FELIX: ...Yes.
  15.63 FELIX  thinking         # thinking, then confident
  15.92 JUNE   listen
  15.99 FELIX  press 0.7    # ...Yes.

# JUNE: Seven rows of thirteen.
  16.89 JUNE   deadpan          # deadpan
  17.44 FELIX  thrown .4
  18.00 FELIX  recoil .7        # ninety-one
  18.21 JUNE   toss 0.9    # thirteen.

# FELIX: Okay. Ow.
  19.89 FELIX  amused .7        # wincing, a small laugh
  20.44 JUNE   dry .8
  20.82 FELIX  press 0.6    # Okay.
  21.20 JUNE   chuckle .6       # 
  21.91 FELIX  nod 0.7    # Ow.

# JUNE: Now you know. Do you care? Do you want to build your house out of a prime number of bricks?
  22.72 JUNE   serious .8       # gently
  23.27 FELIX  amused .45
  23.43 JUNE   tilt -0.6    # know.
  24.37 JUNE   pointed          # pointed
  24.82 JUNE   toss 0.8    # care?
  25.59 JUNE   dry              # dry
  26.29 FELIX  nod .5
  28.35 JUNE   brow 1.0    # bricks?

# FELIX: Why would I want that?
  29.07 FELIX  thrown .8        # baffled
  29.50 JUNE   calm
  29.98 FELIX  tilt -0.9    # want

# JUNE: Exactly. Knowing isn't caring.
  30.81 JUNE   serious          # quiet, serious
  31.19 JUNE   tilt -1.0    # Exactly.
  31.36 FELIX  uneasy .6
  32.94 FELIX  nod .5
  33.35 JUNE   press 0.7    # caring.

# FELIX: Nobody cares about prime numbers.
  33.98 FELIX  smug .6          # dismissive, light
  34.02 FELIX  shake 1.0    # Nobody
  34.53 JUNE   deadpan

# JUNE: Somebody might. Somewhere.
  36.83 JUNE   tender .8        # softly, wistful
  37.21 JUNE   nod 0.9    # Somebody
  37.38 FELIX  listen
  38.58 JUNE   uneasy           # faraway, uneasy
  38.88 FELIX  brow .5
  39.13 JUNE   nod 1.0    # Somewhere.
