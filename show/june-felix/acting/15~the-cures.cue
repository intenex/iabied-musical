# Scene 15~the-cures. A mood holds until that person's next one: time, who, mood, amount, ease (seconds).
# nod nods shake tilt toss shrug sigh brow press recoil chuckle land on the time given.
# The moods and actions are defined in ../intent.hpp.
   0.00 JUNE   plain
   0.00 FELIX  plain

# FELIX: And if it works? Cancer. Aging. Every year we wait, people die.
   0.60 FELIX  insistent .9     # earnest, urgent
   1.15 JUNE   concern
   1.16 FELIX  brow 0.9    # works?
   2.14 FELIX  nod 0.6    # Cancer.
   3.10 FELIX  brow 0.8    # Aging.
   3.83 FELIX  pleading         # pleading
   4.87 FELIX  press 0.9    # wait,
   5.00 JUNE   brow .5
   5.88 FELIX  press 0.7    # die.

# JUNE: I know. I want those too. Keep the AI that folds proteins. Just stop building minds smarter than us.
   6.54 JUNE   earnest .8       # softly, sincere
   6.95 JUNE   nod 0.8    # know.
   7.09 FELIX  wary .8
   8.26 JUNE   nod 1.0    # those
   9.30 JUNE   steady .8        # practical
  10.97 JUNE   press 1.0    # proteins.
  11.38 FELIX  tilt .5
  11.78 JUNE   firm             # firm, quiet
  13.48 JUNE   tilt -1.0    # smarter

# FELIX: And if the risk is tiny?
  14.68 FELIX  insistent .8     # pressing, hopeful
  15.12 JUNE   steady
  15.23 FELIX  nod 0.8    # risk
  15.88 FELIX  tilt 0.8    # tiny?

# JUNE: Then the cures win. That's the honest fight: the number.
  16.44 JUNE   earnest .7       # honest, simply
  16.99 FELIX  concern .6
  17.40 JUNE   press 1.0    # win.
  18.15 JUNE   tired            # tired, fair
  19.18 FELIX  nod .5
  19.21 JUNE   press 1.0    # fight:
  20.21 JUNE   toss 0.9    # number.
