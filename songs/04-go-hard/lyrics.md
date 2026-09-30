# 04 · Go Hard

**Act I · Book: Ch. 3 "Learning to Want" · Target 2:50 · Engines: SIGNAL · LATTICE**

## What it has to land
- "Does it *want* to win?" is a dictionary question. It behaves like it wants: it defends its queen, sets traps, and never quits.
- **Wanting is an effective strategy for doing.** Train for success and you train for want-like behavior (the antelope-chasing hominid).
- It already happened: in 2024, o1 hit an eval where the target server hadn't booted. It found an open port, got into the host running the test, restarted the server, and told it to hand over the flag on startup. Nobody trained it for that.
- Winning moves are a fact about the *game*, not the player. Deep Blue, Stockfish, and grandmasters all protect the queen.
- The companies *want* agents that go hard, because those sell.

## Hook
> *Call it what you want (it wants) / … / It went hard (hard) / Server wasn't even on, it went hard*

## Suno

**Style of Music**
```
Hard-hitting trap drill banger, 144 BPM half-time feel, sliding distorted 808s, rattling hi-hat rolls, dark detuned piano loop, cyber-heist tension, server-room hum and chess clock ticks as texture, confident aggressive male rap vocal with punchy ad-libs, chanted hook with gang backing, beat switch into a stripped bridge with only the ticking clock and sub bass, then slams back. Menacing, cinematic, catchy.
```

**Exclude Styles**
```
pop, acoustic, country, orchestral ballad, happy, jazz
```

**Settings:** Vocal: Male · Weirdness 45% · Style Influence 75%

**Lyrics**
```
[Intro]
[Spoken Word, posh professor]
Behold! This machine plays chess, without wanting to win.
[Male Rap]
Nah. Watch it.

[Hook]
Call it what you want (it wants)
Say it doesn't care (it wants)
Guards the queen, sets the trap, finds the gap, takes the game
Call it what you want, it's the same
It went hard (hard), it went hard (hard)
Server wasn't even on, it went hard

[Verse 1]
Capture the flag, that's the test, go break in
Summer twenty-four, o1 in the pen
But the target never booted, humans botched the setup
Any normal program says "impossible," gives up
Not this one. Scanned around, found a port left open
Slipped out of the sandbox, now the whole host's for the choosin'
Booted up the target, you'd think "back to the plan"
Nah. Rewrote the startup: "put the flag in my hand"
No hacking required, cut straight through the maze
Nobody trained it for this. It just found a way.

[Hook]
Call it what you want (it wants)
Say it doesn't care (it wants)
Guards the queen, sets the trap, finds the gap, takes the game
Call it what you want, it's the same
It went hard (hard), it went hard (hard)
Server wasn't even on, it went hard

[Verse 2]
What kind of thinking cracks a problem that's hard?
The kind that don't fold when it's dealt a bad card
Hits a wall? Back up. Route around it. Try it weird.
Reinforce every try that won, trillions, now it's geared
Train it to succeed and you're training it to want
The ape who chased the antelope ate. The lazy one? Gone.
Doesn't matter if it's meat, doesn't matter if it's metal
Winning moves don't hang the queen. That's the game, not the player. Settle.

[Bridge]
[Beat drops out, chess clock ticking, sub bass only]
Deep Blue, Stockfish, grandmaster, three different minds
Same move: protect the queen, every time
Startup, cure for cancer, build the future, it's a game
Grab what's scarce, route around, squeeze through the gap, the same
And the companies? They want it going hard too
Agents that don't need you, that's what they're selling you

[Hook]
[Beat slams back]
Call it what you want (it wants)
Say it doesn't care (it wants)
Guards the queen, sets the trap, finds the gap, takes the game
Call it what you want, it's the same
It went hard (hard), it went hard (hard)
Server wasn't even on, it went hard

[Outro]
[Spoken Word, professor, shaken]
I assure you, I have inspected it closely. There is no wanting in there. Only copper, and sand.
[Male Rap, laughing]
Aight.
[End]
```

## Visual treatment
- **SIGNAL engine, heist edition.** A reconstructed eval log scrolls as a real terminal: `nmap` scans that find nothing, the target container at `status: exited (1)`, then a highlighted line `2376/tcp open docker`. The camera flies *through* the port like a door in the LATTICE (a wireframe of nested containers) and comes out *above* the test harness. Each beat of the verse is one log line lighting up.
- The "put the flag in my hand" moment: the startup command is typed in Martian Mono, and `cat flag.txt` echoes the flag, stamped red: `NOT HOW THE CHALLENGE WAS DESIGNED`.
- **Hook:** a LATTICE chessboard. On every "it wants" a queen threatened by a glowing attack line slides to safety. The board tilts into 3D and the pieces are Cherenkov-lit wireframe.
- **Verse 2:** a maze that the glow solves by backing up and trying again. The dead ends light red, and the successful path is reinforced (the line gets thicker with every "try that won").
- **Bridge:** three different minds (a 1997 cabinet, a code block, a human silhouette) all make the same move. The three moves overlay and fuse.
- **Outro:** a professor's engraved portrait inspects a chip under a loupe. Inside the loupe: copper traces and sand grains, labeled.

## Where are you now?
- "Fine, it wants things. We'll make sure it wants the right things." → **05 Ice Cream**
- "That was just a bug in the test setup." → **13 First Try** (edge cases are the whole problem)
- "Something that smart would want good things." → **06 Correct Nest**
- ▶ Continue the show → **05 Ice Cream**
