# Scene 10. A mood holds until that person's next one: time, who, mood, amount, ease (seconds).
# nod nods shake tilt toss shrug sigh brow press recoil chuckle land on the time given.
# The moods and actions are defined in ../intent.hpp.
   0.00 JUNE   plain
   0.00 FELIX  plain
   0.00 OKAFOR plain

# OKAFOR: It's three in the morning. Somebody up here is hosting a game show.
   0.60 OKAFOR tired            # sleepy, grumpy, a gravelly yawn
   1.15 JUNE   listen
   3.02 OKAFOR brow 0.9    # morning.
   3.96 OKAFOR dry              # dry
   4.10 JUNE   nod .5
   6.17 OKAFOR nod 0.6    # show.

# FELIX: That was... my sister.
   6.88 FELIX  thrown .7        # caught, sheepish, hushed
   7.43 JUNE   calm
   7.71 FELIX  brow 0.8    # was...
   8.37 FELIX  nod 1.0    # sister.

# OKAFOR: What's all this?
   9.72 OKAFOR plain            # squinting, gruff
   9.90 OKAFOR tilt 0.9    # What's
  10.08 JUNE   listen

# FELIX: A job offer. Building an AI smarter than people.
  11.22 FELIX  proud            # awkward, still a bit proud
  11.77 JUNE   listen
  11.82 FELIX  nod 0.7    # offer.
  13.75 JUNE   nod .5
  14.33 FELIX  tilt 0.8    # people.

# OKAFOR: Smarter than you?
  14.98 OKAFOR dry              # dry, unimpressed
  15.35 OKAFOR tilt 0.7    # Smarter
  15.37 JUNE   listen
  15.90 JUNE   amused .8        # behind his back
  16.10 JUNE   chuckle .6       # 

# FELIX: That's the idea.
  16.57 FELIX  rueful .7        # weak smile, unsure
  17.05 JUNE   warm .6
  17.90 FELIX  toss 1.0    # idea.

# OKAFOR: I had a boss smarter than me once. Didn't love it. But he needed me to show up.
  18.47 OKAFOR thinking         # considering, slow
  19.02 JUNE   listen
  20.63 OKAFOR nod 0.7    # once.
  21.54 OKAFOR dry              # dry
  21.91 JUNE   nod .5
  22.05 OKAFOR brow 1.0    # love
  22.90 OKAFOR plain            # plain
  24.38 OKAFOR nod 0.6    # up.

# OKAFOR: This thing gonna need you to show up?
  25.54 OKAFOR plain            # plain, quiet, sincere
  26.09 JUNE   listen
  26.29 OKAFOR brow 0.9    # gonna

# FELIX: ...Goodnight, Mr. Okafor.
  28.71 FELIX  scared .7        # quietly, shaken
  28.89 FELIX  nod 1.0    # ...Goodnight,
  29.18 JUNE   concern
  29.69 FELIX  nod 0.9    # Okafor.

# OKAFOR: Keep it down.
  30.58 OKAFOR plain            # grumbling, walking away
  31.02 JUNE   listen
  31.50 OKAFOR nod 1.0    # down.

# FELIX: How would it actually go? Not a fable.
  33.35 FELIX  scared           # quietly, scared
  33.90 JUNE   listen
  34.25 FELIX  brow 0.9    # actually
  34.92 FELIX  serious          # serious
  35.27 JUNE   brow .5
  35.88 FELIX  shake 0.9    # Not

# JUNE: I can make one up. The path's invented. The ending isn't.
  37.05 JUNE   steady .7        # softly, careful
  37.60 FELIX  wary .8
  38.10 JUNE   press 0.7    # up.
  39.61 JUNE   nod 0.8    # invented.
  40.53 JUNE   firm .8          # hushed, certain
  40.60 FELIX  nod .5
  41.33 JUNE   shake 0.9    # isn't.

# JUNE: A lab. Let's call it Galvanic.
  42.80 JUNE   dry .8           # hushed, a dry edge
  43.17 JUNE   tilt -0.9    # lab.
  43.35 FELIX  wary .7
  44.14 JUNE   press 0.6    # Let's
  44.97 FELIX  brow .5
  45.17 JUNE   nod 0.7    # Galvanic.

# FELIX: Let's not.
  45.96 FELIX  dry              # dry, weary
  46.29 JUNE   listen
  46.30 FELIX  tilt -1.0    # Let's
  46.64 FELIX  shake 0.9    # not.

# JUNE: They've grown a new AI. Sable. One night, they switch it on across two hundred thousand computer chips, to see if it can crack the most famous unsolved problem in math.
  47.37 JUNE   explaining       # quiet, storytelling
  47.92 FELIX  listen
  48.52 JUNE   nod 0.7    # AI.
  49.69 JUNE   toss 0.8    # Sable.
  50.66 JUNE   steady           # slow, steady
  51.14 JUNE   nod 0.9    # night,
  54.39 JUNE   tilt 0.6    # computer
  55.35 FELIX  tilt .5
  57.93 JUNE   press 0.9    # unsolved

# FELIX: We'd be watching its thoughts. They think out loud, in English.
  59.65 FELIX  hopeful .7       # quickly, reassuring himself
  60.20 JUNE   tender .6
  60.74 FELIX  press 1.0    # thoughts.
  62.07 JUNE   nod .5
  62.07 FELIX  press 0.7    # loud,
  62.85 FELIX  toss 0.8    # English.

# JUNE: For now. Remember training? Whatever thinking got the right answer gets stronger. Whatever thinking.
  63.31 JUNE   pointed          # quiet, pointed
  63.80 JUNE   brow 1.0    # now.
  63.86 FELIX  listen
  65.16 JUNE   brow 0.9    # training?
  66.31 JUNE   uneasy           # uneasy
  68.20 FELIX  nod .5
  68.62 JUNE   tilt 0.9    # stronger.
  70.00 JUNE   nod 0.8    # Whatever
  70.36 JUNE   nod 0.8    # thinking.

# FELIX: So?
  71.01 FELIX  uneasy           # uneasy, quiet
  71.31 JUNE   concern .8
  71.47 FELIX  toss 0.9    # So?

# JUNE: So listen.
  72.31 JUNE   firm .8          # hushed, intent
  72.63 FELIX  wary .8
  72.87 JUNE   nod 1.0    # listen.
