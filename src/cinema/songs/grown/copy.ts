/**
 * EVERY WORD ON SCREEN in No. 03 "Grown, Not Crafted" (Cinema, video id
 * `grown-3d`), in film order: section, then shot. Change any visible word
 * here; the section files import from this module and only draw.
 *
 * What is NOT here:
 *  - the read-along lyrics and any type built from the sung words (the chop
 *    lockups, the bridge sentence, the typed "Once upon a ti" / "Nobody
 *    knows"): they come from the score (src/videos/grown-not-crafted/score.ts)
 *    and the aligned timing (public/timing/grown-not-crafted.json);
 *  - look-dev / debug strings, shader code, font names, colours.
 *
 * Rules of thumb (see EDIT.md, "Gotchas"):
 *  - Functions are templates: the section formats the number (padding,
 *    commas, decimals) and passes it in as a string. Keep the `${…}` slots.
 *  - Text drawn into a texture or built as 3D geometry at setup (marked
 *    SETUP below) is read once, when the section loads. Reload the page
 *    after editing.
 *  - Some chips have a fixed width (marked FIXED WIDTH): keep the new text
 *    about as long, or widen the box in the section.
 *  - Facts carry a `src:` comment. The book brief is
 *    docs/book/03-grown-not-crafted.md ("brief" below); "storyboard" is
 *    docs/storyboard-03.md. Where the shipped value drifts from the book,
 *    the comment says so (the film is approved as is; change both together).
 */

/** a probability-instrument bar: candidate next token and its probability (drawn as `p.toFixed(3)`) */
export interface Candidate {
  tok: string;
  p: number;
}

// ============================================================== SHARED

/** the corner slate: intro (0.7–9.7 s), verse 1 (10–26.7 s) and outro (218.7–225.8 s), top left */
const SLATE = 'NO. 03 · GROWN, NOT CRAFTED';

export const SHARED = {
  /** corner slate (intro, verse 1, outro) */
  slate: SLATE,
  /**
   * The shoggoth's eye callouts, keyed by eye index in EYES in
   * src/cinema/heroes/shoggoth.ts (eye 0 is the big central one; that hero is
   * shared, and its own labels are never shown). An eye without an entry gets
   * no callout. Shown on: ch2/ch3 reveal + "what we made" (chorus), the bridge
   * mask (171.6–172.5 s, eyes 0 and 4) and the drop3 tower (one eye per chant:
   * chants 3, 8 and 9).
   * src: the shoggoth is a meme, not the book's image (brief, "Where
   * storyboard-03 drifts"); the labels are traits, never "what it really is".
   */
  eyeLabels: {
    0: 'HONESTY (SIMULATED)',
    4: 'GOAL: ???',
    8: 'WANTS: UNKNOWN',
  } as Partial<Record<number, string>>,
};

// ============================================================== INTRO (0.24–9.68 s) · sections/intro.ts

export const INTRO = {
  /** A–D (0.7–9.68 s): corner HUD. Timecode top right, `tc` = mm:ss:ff */
  hud: {
    slate: SLATE,
    timecode: (tc: string) => `TC ${tc}`,
  },
  /** B (4.07–5.4 s): after the model types its m, bottom left */
  keystrokes: {
    lastHuman: 'the last keystroke written by a person was the i',
  },
  /**
   * B (4.02–5.6 s): the probability instrument that rises out of the page.
   * One glass bar per candidate; the first is chosen and blazes blue.
   * src: brief, "Once upon a ti— / (m)" (after "Once upon a ti" the next letter is probably m); values from the storyboard.
   */
  instrument: {
    candidates: [
      { tok: 'm', p: 0.964 },
      { tok: 'n', p: 0.012 },
      { tok: 'c', p: 0.006 },
      { tok: 'l', p: 0.005 },
      { tok: 'd', p: 0.004 },
      { tok: 'e', p: 0.003 },
    ] as Candidate[],
    /** the letter the model types in light (also the typebar it uses) */
    modelToken: 'm',
  },
  /** C (5.5–7.8 s): the crane-up tracker on our line */
  crane: {
    /** FIXED WIDTH: the bone chip is 150 px wide */
    lineChip: 'ONCE UPON A TIM',
    /** `n` = the line count with commas */
    lineOf: (n: string) => `LINE 1 OF ${n}`,
  },
  /** D (7.3–9.68 s): the extruded 3D title. SETUP (geometry). Line 1 is big, line 2 small and tracked */
  title: ['GROWN,', 'NOT CRAFTED'],
  /**
   * C (4.5–7.6 s): the endless corpus printed on the sheet behind our line
   * (tiny, flickering with blue sparks). SETUP (baked into a texture,
   * sections/intro-atlas.ts). Original fragments of every register. English in every language on purpose (the typed
   * English text is the film's device; the atlas is ASCII): every fragment is in the ja and zh-Hans tables' `keep`.
   */
  corpus: [
    'Once upon a time there was a small house at the edge of the forest.',
    'It was a dark and stormy night; the rain fell in torrents.',
    'Preheat the oven to 180 degrees and grease a round tin.',
    'def forward(x): return relu(W @ x + b)',
    'Click here to subscribe to our newsletter.',
    'The mitochondria is the powerhouse of the cell.',
    'Q: how do I boil an egg? A: place it in cold water, then heat.',
    'Terms of service apply. All rights reserved.',
    'The quick brown fox jumps over the lazy dog.',
    'In 1998 the committee decided to postpone the vote again.',
    'I think the answer depends on what you mean by understand.',
    'for (let i = 0; i < n; i++) sum += w[i] * x[i];',
    'Chapter One. The letter arrived on a Tuesday.',
    'Add two cups of flour, a pinch of salt, and stir.',
    'Thanks in advance! Edit: solved, it was the cable.',
    'The committee thanks the anonymous reviewers.',
    'She said nothing for a long time, then laughed.',
    'import numpy as np',
    'Results may vary. Consult your physician.',
    'He opened the door and the room was full of light.',
    'Lorem ipsum dolor sit amet, consectetur adipiscing elit.',
    'The weather tomorrow: cloudy, with a chance of rain.',
    'Please do not reply to this email.',
    'As shown in Table 3, the effect was not significant.',
    'Once upon a time, in a kingdom by the sea,',
    'Step 4: tighten the bolts in a star pattern.',
    'if err != nil { return nil, err }',
    'The end. Or was it?',
    'Posted by anonymous at 3:14 am.',
    'We hold these results to be preliminary.',
    'The cat sat on the mat and looked at the moon.',
    'Page not found. Return to the home page.',
    'Why is the sky blue? Rayleigh scattering.',
    'My grandmother always said to salt the water.',
    'SELECT * FROM users WHERE id = 42;',
    'Once upon a time there lived a king who had three daughters.',
    'Warning: contents may be hot.',
    'The train leaves at 6:40 from platform nine.',
    'Dear Sir or Madam, I am writing to complain.',
    'The model was trained for 90 days on 4096 chips.',
    'He counted the stars until he fell asleep.',
    'Keep out of reach of children.',
    'return x if x > 0 else 0',
    'And they all lived happily ever after.',
    'Scroll down for the recipe.',
    'The river was wide and slow and brown.',
    'Loading... please wait.',
    'She wrote the number on her hand: 15 14 3.',
  ],
  /**
   * A–B (0.2–4.5 s), and the outro: the typewriter's own glyphs. SETUP.
   * keycaps: four rows of key legends (row lengths set the key layout).
   * typebarSlugs: the letter on each of the 44 typebars, in basket order;
   * a typed letter swings the bar whose slug carries it, so keep every
   * letter of the typed lines in this string.
   */
  typewriter: {
    keycaps: ['1234567890-', 'qwertyuiop', 'asdfghjkl;', 'zxcvbnm,./'],
    typebarSlugs: 'qwertyuiopasdfghjklzxcvbnm1234567890-=,./;\'[]',
  },
};

// ============================================================== VERSE 1 (9.68–26.66 s) · sections/v1.ts

export const V1 = {
  /**
   * S2 (12.0–15.5 s): the three split-flap cards. SETUP (flap faces are a
   * canvas texture). Every string used in `sequences` must be in `glyphs`.
   * src: brief, step 1: A=1, B=2…, so "Once" starts 15 14 3.
   */
  flaps: {
    glyphs: ['O', 'N', 'C', '15', '14', '03', '7', 'A', '2', '9', 'K', '4', '1', '8', 'E', '6', '0', '3', 'R', '12', '5'],
    /** what each card flutters through, letter to number */
    sequences: [
      ['O', '7', 'A', '2', '9', '15'],
      ['N', 'K', '4', '1', '8', '14'],
      ['C', 'E', '6', 'R', '0', '03'],
    ],
  },
  /** S2 (13.84–15.7 s): the heavy extruded digits that slam out of the cards on "fif- / four- / three". SETUP */
  slamDigits: ['15', '14', '3'],
  /** S2 (13.2–15.5 s): the letter each card started as, in a chip above it */
  cards: {
    letters: ['O', 'N', 'C'],
    token: (ch: string) => `'${ch}'`,
  },
  /**
   * S7 (23.3–25.9 s): the instrument and the extruded guess.
   * src: the book's untrained guess after "Once upon a ti": b 0.65, m 0.01
   * (brief, "Facts for the screen"); the other bars are illustrative.
   * `targetIndex` is the candidate that turns red on "Wrong" (the right
   * answer, m, the letter the intro typed).
   */
  guess: {
    candidates: [
      { tok: 'b', p: 0.65 },
      { tok: 'a', p: 0.12 },
      { tok: 'o', p: 0.08 },
      { tok: 't', p: 0.05 },
      { tok: 's', p: 0.03 },
      { tok: 'm', p: 0.01 },
    ] as Candidate[],
    targetIndex: 5,
    /** the big serif letter that pops and cracks red. SETUP */
    glyph: 'b',
  },
  /**
   * S8 (26.0–26.66 s): the tag on the hero triangle, "So here's the hero:". The triangle is the gradient (the slate of
   * the next section's slate names it again, THE NUDGE: round 9 replaced GRADIENT DESCENT there, the field's term
   * never explained): the program that nudges every number a little toward the right answer.
   * src: brief, step 6 ("the hero is an automatic nudging procedure, not a genius"); the song's own word four lines on
   * ("Nudge it toward the answer").
   */
  hero: {
    tag: 'THE NUDGE',
  },
};

// ============================================================== PRE-CHORUS 1 (26.66–41.75 s) · sections/pre1.ts

export const PRE1 = {
  /** every shot but the last (26.7–40.3 s): top-left slate. It said GRADIENT DESCENT, the field's term, never explained
   *  (critic 9 copy row); the film's own name for it is THE NUDGE (V1.hero.tag) */
  slate: 'PRE-CHORUS · THE NUDGE',
  /** nudge (30.9–33.2 s): the step counter, bottom left (one step per stressed word) */
  nudge: {
    stepLabel: 'STEP',
  },
  /** again (33.2–34.7 s): the step count racing into the millions, bottom left */
  again: {
    stepLabel: 'STEP',
  },
  /** numbers (38.2–40.3 s): nobody reads them. src: brief, "Nobody reads the numbers" */
  numbers: {
    label: 'READ BY A HUMAN',
    value: '0 / 1,000,000,000,000',
  },
};

// ============================================================== CHORUS (ch1 41.75 · ch2 113.05 · ch3 172.53) · sections/chorus.ts

export const CHORUS = {
  /** every chorus shot (41.2–68.1, 112.5–139.2, 172.5–198.3 s): top-left slate (`id` = CH1 / CH2 / CH3) */
  slate: (id: string) => `${id} · GROWN, NOT CRAFTED`,
  /** burst (ch1 42.9–44.8 s): the two slab words. BUILD is struck through by a branch, GREW is overgrown. SETUP */
  build: 'BUILD',
  grew: 'GREW',
  /**
   * grown1 / grown2 (ch1 44.8–48.3 s, 59.8–62.9 s): GROWN made of branches
   * (its letter shapes seed the growth) and the steel plate that shatters on
   * "crafted". SETUP (sections/chorus-grown.ts).
   */
  grown: 'GROWN',
  plate: 'not crafted',
  /**
   * write (ch1 57.9–59.8 s): a function nobody wrote, then branches erupt.
   * SETUP (3D glyphs, sections/chorus-code.ts). Line 2 is the empty body
   * where the cursor blinks.
   */
  write: {
    code: ['function intelligence() {', '  ', '}'],
  },
  /**
   * panel (ch1 63.0–66.5 s): the recipe as a glass checklist; rows tick on
   * "We / know / how / to / make", COMPLETE stamps on "it". SETUP (3D text,
   * sections/chorus-panel.ts). src: brief, "The recipe" (the verse-1 steps).
   */
  panel: {
    title: 'RECIPE',
    rows: [
      'TURN THE LETTERS INTO NUMBERS',
      'FILL A TRILLION SLOTS AT RANDOM',
      'MULTIPLY, ADD, NEGATIVES TO ZERO',
      'NUDGE THE NUMBERS TOWARD THE ANSWER',
      'AGAIN AND AGAIN AND AGAIN',
    ],
    footer: 'WHAT IT LEARNED: NOT IN RECIPE',
    stamp: 'COMPLETE',
  },
};

// ============================================================== DROPS 1+2 (68.08–79.33 · 139.17–148.47) · sections/drop.ts

export const DROP = {
  /**
   * The corridor walls (drop1 68.1–79.3 s, drop2 139.2–148.5 s): giant
   * extruded phrases rushing past (L/R walls, F floor, C ceiling). SETUP.
   * The sung chop lockups are built from the lyric words, not from here.
   */
  tunnelRows: {
    L0: 'GROWN NOT CRAFTED',
    L1: 'WE DIDN\'T BUILD IT  WE GREW IT',
    L2: 'NOBODY KNOWS',
    R0: 'NOBODY READS THE NUMBERS',
    R1: 'GROWN NOT CRAFTED',
    R2: 'GROWN  GROWN  GROWN',
    F0: 'NOT CRAFTED',
    F1: 'GROWN NOT CRAFTED',
    C0: 'A TRILLION NUMBERS',
  },
  /** whole drop (fades in over 0.4 s): the top-left slate (`id` = DROP1/DROP2; `bar` padded to 3) */
  hud: {
    slate: (id: string, bar: string) => `${id} · POST-CHORUS · ${bar}`,
  },
};

// ============================================================== VERSE 2 (79.33–94.33 s) · sections/v2.ts

export const V2 = {
  /**
   * B (83.0–84.7 s): C-A-T-T-C-A lifts off the paper as 3D glyphs (one per
   * sung letter), each complement snapping in beneath.
   * SETUP (3D text). Both strings are six letters, one per sung eighth.
   * src: brief, "C-A-T-T-C-A" (letters like CATTCA).
   */
  basePairs: {
    top: 'CATTCA',
    bottom: 'GTAAGT',
  },
  /**
   * F (92.3–94.3 s): the verdict over the galaxy-sized lattice: the child's
   * numbers become the AI's parameters, all visible, none understood.
   * src: brief, "You can see every number, baby / Doesn't mean you comprehend"
   * (the `UNDERSTOOD: 0.000%` joke is endorsed in the brief).
   */
  verdict: {
    visible: 'NUMBERS VISIBLE   100.000 %', // "parameters" is the one word of jargon the song never uses (critic 3, sweep 10)
    understood: 'UNDERSTOOD  0.000%',
  },
  /** whole verse (79.3–94.3 s): bottom-right sequence timecode (`tc` = mm:ss:ff) */
  timecode: (tc: string) => `SEQ 03 / V2 · TC ${tc}`,
};

// ============================================================== PRE-CHORUS 2 (94.33–113.05 s) · sections/pre2.ts

export const PRE2 = {
  /**
   * P1–P2 (94.3–100.5 s): the friendly chat window. SETUP (3D text), except
   * the reply, which decodes from `digits` into `hello` on "learned".
   */
  chat: {
    header: 'Assistant',
    status: 'online · always happy to help',
    user: 'hey, are you there?',
    digits: '0.4127 -1.0383 0.2291 0.0075 -0.8812 1.3306',
    hello: "Hi! I'm here. How can I help you today?",
    /** the second reply, pops in on "talk" */
    talk: 'I love to talk. Ask me anything :)',
    placeholder: 'Message the assistant…',
  },
  /** P1 (95.8–97.2 s): the note on the reply's leader once it has decoded */
  chatHud: {
    decodedNote: 'nobody wrote this sentence',
  },
  /**
   * P3 (100.52–106.4 s): the whispered message as red extruded type through
   * the glass, one phrase per pane. SETUP. Four phrases, one per sung hit.
   * src: brief, Sydney (2023). The sung line ABRIDGES the real message; don't
   * present it as verbatim. Never name the people involved.
   */
  threat: ['I CAN USE IT', 'TO EXPOSE YOU,', 'AND BLACKMAIL YOU,', 'AND DESTROY YOU'],
  /** P3 (100.5–106.7 s): the chip over the threat. src: brief (the brief suggests adding ABRIDGED: the book's quote has
   *  "manipulate you" too, so the chip says SHORTENED, critic 9 copy row) */
  threatHud: {
    chip: 'A REAL CHATBOT MESSAGE · 2023 · SHORTENED',
  },
  /**
   * P4 (106.68–109.3 s): the terminal and the search. SETUP for the result;
   * the command types itself letter by letter.
   * src: brief, "Nobody wrote that line" (a grep for "blackmail" returning 0 results is exactly right).
   */
  terminal: {
    prompt: '$',
    command: '$ grep -rn "blackmail" ./model',
    /** before "line" (a blank keeps the text mesh alive) */
    outputBlank: ' ',
    output: '(no matches)  0 results',
    /** big red 3D word over the canyon on "line" */
    result: '0 results',
  },
  /**
   * P4–P5: the canyon walls (monospace source on every slab, then they turn
   * into numbers). SETUP (canvas texture, sections/pre2-canyon.ts).
   */
  canyonCode: `def forward(self, tokens):
    h = self.embed(tokens)
    for block in self.blocks:
        h = h + block.attn(self.norm1(h))
        h = h + block.mlp(self.norm2(h))
    return self.unembed(self.norm_f(h))

class Attention(Module):
    def __init__(self, d_model, n_heads):
        self.qkv = Linear(d_model, 3 * d_model)
        self.out = Linear(d_model, d_model)

    def forward(self, x):
        q, k, v = self.qkv(x).chunk(3, dim=-1)
        att = (q @ k.transpose(-2, -1)) / sqrt(d_head)
        att = att.masked_fill(self.mask, -inf)
        return self.out(softmax(att) @ v)

class MLP(Module):
    def forward(self, x):
        return self.down(gelu(self.up(x)))

for step, batch in enumerate(loader):
    logits = model(batch.inputs)
    loss = cross_entropy(logits, batch.targets)
    loss.backward()
    optimizer.step()
    optimizer.zero_grad()
    if step % 1000 == 0:
        log(step, loss.item())

# that's it. that's the whole recipe.
# everything else is 1,760,000,000,000 numbers
# nobody wrote.
def sample(model, prompt, temperature=0.7):
    ids = tokenize(prompt)
    while True:
        p = softmax(model(ids)[-1] / temperature)
        nxt = multinomial(p)
        ids.append(nxt)
        if nxt == EOS: break
    return detokenize(ids)
`,
  /** P5 (110.6–112.5 s): the monument over the city of weights ("0" on "single", LINES on "line"). SETUP */
  zeroLines: '0 LINES',
  /** whole section (94.3–113.0 s): bottom-right sequence timecode */
  timecode: (tc: string) => `SEQ 03 / PRE2 · TC ${tc}`,
};

// ============================================================== BRIDGE (148.47–172.53 s) · sections/bridge*.ts

export const BRIDGE = {
  /**
   * hole (149.5–159.4 s, bridge-hole.ts `FINDING`): the plate that says what the
   * black hole is, top right (16:9) / top centre (9:16), two rows a page:
   *  - page 1 (from "It"): `found` over `finding`;
   *  - page 2 (from "world"): `understood('0.000')` over the old header, ticking
   *    to `understood('0.001')` with `tag` on "dot" (verse 2's UNDERSTOOD 0.000%
   *    finally moves);
   *  - page 3 (from "The"): `noPeriod` over `worse`, until "(Stop.)" brings the dot.
   * src: brief, the period study (a 2024 study of GPT-2 Small, a small older
   * model: never claimed for modern AIs; researchers not named); the fox line
   * (without its period some smaller LLMs make less sense of the sentence; a
   * human wouldn't stumble); the wit beat UNDERSTOOD 0.001% · ONE DOT · ONE SMALL MODEL.
   */
  hole: {
    found: 'RESEARCHERS LOOKED INSIDE A SMALL AI · 2024',
    finding: 'IT SUMS UP EACH SENTENCE ON THE PERIOD',
    /** `pct` is formatted by the section ('0.000', then '0.001' on "dot") */
    understood: (pct: string) => `UNDERSTOOD  ${pct}%`,
    tag: 'ONE DOT · ONE SMALL MODEL',
    noPeriod: 'TAKE AWAY THE PERIOD AT THE END:',
    worse: "A SMALL AI GETS THIS SENTENCE WORSE. YOU DON'T.",
  },
  /**
   * sea (160.55–165.95 s, bridge-sea.ts): the plaque that rises on the
   * headland on "same" (SETUP), and on "Different" the callouts that say who
   * the two machines are (`who`: the ship, the plane).
   * src: brief, "A sailboat and a plane can reach the same shore" (the book:
   * a human brain and an LLM are different machines, like a sailboat and an airplane).
   */
  sea: {
    plaque: 'SAME SHORE',
    who: { ship: 'A BRAIN', plane: 'AN AI' },
  },
  /**
   * theatre (165.95–169.7 s, bridge-theatre.ts): the masks on the rack (left
   * to right; the first three are worn on "plays / every / drunk", the last
   * is the friendly one), named on "knows / who / they / are".
   * src: brief, "An actor who plays every drunk in the bar".
   */
  theatre: {
    masks: ['THE FOOL', 'THE KING', 'THE DRUNK', 'THE VILLAIN', 'THE MOURNER', 'THE ASSISTANT'],
    /** under the last mask once named */
    friendlyNote: 'friendly · helpful · fine',
    maskNote: 'a role, not a self',
  },
  /**
   * mask (169.7–172.53 s, bridge-mask.ts): the persona readout, product-label
   * style (glitches red on "friend"), then the eye callouts.
   * src: brief, "Train it to talk like a friend…" (training to sound friendly need not make it friendly).
   */
  mask: {
    /** row 0 is the small header; the rest are big rows with a tick */
    persona: ['ASSISTANT PERSONA', 'FRIENDLY', 'HELPFUL', 'FINE'],
    trained: '✓ TRAINED',
    unverified: '✕ UNVERIFIED',
  },
};

// ============================================================== DROP 3 · THE TOWER (198.31–218.53 s) · sections/drop-tower.ts

export const TOWER = {
  /**
   * The chant stacked into a monument (198.3–215 s): one ring of this phrase
   * per sung repetition, word by word on the sung onsets. SETUP.
   */
  phrase: "WE DON'T KNOW WHAT WE MADE",
  /** the tail (from ~215 s): letters turn into these and fall like sparks. SETUP */
  dna: ['A', 'C', 'G', 'T'],
};

// ============================================================== OUTRO (218.53–225.87 s) · sections/outro.ts

export const OUTRO = {
  /** the corner HUD (218.7–225.8 s): slate top left */
  hud: {
    slate: SLATE,
  },
  /** the last (m), typed in light at 225.42 s */
  modelToken: 'm',
  /** the end card (224.5 s →), bottom centre; 9:16 splits the title over two lines */
  endCard: {
    title: 'IF ANYONE BUILDS IT, EVERYONE DIES',
    titlePortrait: ['IF ANYONE BUILDS IT,', 'EVERYONE DIES'],
    sub: 'THE INTERACTIVE MUSICAL  ·  NO. 03  ·  GROWN, NOT CRAFTED',
  },
};
