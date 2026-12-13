import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { LightPlayer } from '../../../heroes/lightplayer.ts';
import { RuledLight, AI_BOX, brackets, flashAt, pieceBox, tethers } from '../../../heroes/ay-aimove.ts';
import { Piece } from '../../../heroes/pieces.ts';
import { attachGodTable, getGodTable, GT, GODS, SEAT_ANGLE, TRACK, TRACK2, SQ, seatSurface, newChairAt, square2Pos, maskRest, type GodTable, type TableParams, type GodId, type MaskPose } from '../../../heroes/godtable.ts';
import { cardsReady, ObjectionCard, slapMotion, CARDS_LIGHT } from '../../../heroes/cards.ts';
import { clamp01, easeInOutCubic, hit, lerp, seg, shake, smooth } from '../../../kit/anim.ts';
import { bridgeTimes, type BT } from './bridge-time.ts';
import { Speed } from './bridge-speed.ts';
import { Statues, marbleSkin } from './bridge-statues.ts';
import { Einsteins } from './bridge-einstein.ts';
import { Vault, Mold, MOLD_LOOK } from './bridge-vault.ts';
import { Sketch, FIFTH_TIP } from './bridge-hands.ts';
import { drawCalls } from './bridge-calls.ts';
import { callout, HUD } from '../../../hud.ts';
import { setText } from '../../../kit/text3d.ts';
import { BRIDGE } from '../copy.ts';
import { SWAP_LYRIC, SWAP_ROW_ON } from './ch-three.ts';

/**
 * BRIDGE · 124.0–154.0 · builder E · "A new player pulls up a chair" (cold)
 *
 * The swagger is gone and the beat drops out. In the guttered dark of the
 * gods' hall a chair slides in and a new player grows in it: a faceless
 * figure of light (heroes/lightplayer.ts), a brain whose nerves sketch a body.
 * Then the book's machine-advantage list (Ch. 1), one image per line:
 *
 *  S1  124.0  "Now a new god pulls a chair up, and its piece is AI"
 *             a seed of light, the eighth chair slides in, the figure grows
 *             from its brain down. It has no hands to set a piece with: on
 *             "and" four ruled lines of light run from its BRAIN down onto
 *             NOW (heroes/ay-aimove.ts, No. 08's lattice) and print the AI
 *             piece there bottom-up, beside the little human, whole on "AI"
 *  S2  128.6  "No claws, no shell, no body, just a brain. Sound like mine?"
 *             the gods' inventory card slides in by the AI piece: CLAWS 0 ·
 *             SHELL 0 · BODY 0 · BRAIN ✓; beside the ape's own card from
 *             verse 1
 *  S3  133.7  "And a computer chip ticks billions of times a second"
 *             the chip's clock: its hand is a solid blur (bridge-speed.ts)
 *  S4  136.3  "Fast brain cell fires a hundred. Lowball the math, I reckon"
 *             the neuron's clock sweeps once a second; the division writes
 *             itself with the handicap step
 *  S5  139.3  "Still ten thousand times quicker. To a mind like that"
 *             = 10,000× FASTER slams; crane up toward the player's head
 *  S6  141.9  "We're statues talkin' one word an hour, flat"
 *  S7  144.0  "Copy-paste an Einstein, never gets old"
 *  S8  146.4  "Bigger memory, upgrades its own mind, breaks the mold"
 *  S9  149.2  "AI drew six-finger hands, you laughed, you felt so strong"
 *  S10 151.7  "That's as dumb as it's ever gonna be. It won't be long."
 *
 * Every word on screen: copy.ts (BRIDGE). Word times: bridge-time.ts (by
 * lyric text). Edit map: ../EDIT.md (## Bridge (builder E)).
 */

// ---------------------------------------------------------------- tuning
/** the light player's scale on A's table (forearms rest on the table top from the eighth chair) */
const PLAYER_SCALE = 1.93;
/** the pieces' scale on the board */
const PIECE_SCALE = 0.55;
/** the two pieces on the NOW medallion (offsets from its centre, metres, board plane) */
const APE_AT = new THREE.Vector3(-0.17, 0, 0.05);
const AI_AT = new THREE.Vector3(0.16, 0, -0.02);
/** S1: the seed of light ignites at "god" + SEED_LEAD; the chair slides in from "pulls" over CHAIR_DUR */
const SEED_LEAD = -0.1;
const CHAIR_DUR = 1.1;
/**
 * Sweep 10 round 8 (critic8 defect 6: on "chair" the drawing was a tall rectangle with a top rail, a door). The chair
 * used to cross its 6.5 m in a third of a second and stand square to the lens, its seat under the table's edge, before
 * the word: only its back was ever seen. Now it comes in from the dark at one even pace over CHAIR_DUR ("pulls" to just
 * after "up,"), turned `turn` rad from the table so its seat, legs and side show while it is still out past the rim, and
 * swings to face the table as it docks. `?chairin=0` shows the before.
 */
const CHAIR_IN_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('chairin') !== '0';
const CHAIR_IN = { turn: 1.05 };
/**
 * S1's opening (sweep 7, window 2): the dark before the seed of light on "god". The camera stood low, so the little
 * human on NOW sat in the foreground, far out of focus: a red and grey smudge right behind "AND YET!" and the lyric,
 * with the dead wicks' smoke as thin white squiggles (124.0-125.6). Now the opening camera rides `y` m over the board
 * (`yP` in 9:16, whose wider lens kept the piece at the bottom edge at `y`; both were 0.42), so the piece is below the
 * frame, and the wicks' smoke stays out until `smokeAfter` s after "god", then rises in over `smokeIn` (the hall's
 * smoke as before from S2 on).
 */
const S1_OPEN = { y: 0.7, yP: 0.95, smokeAfter: 1.2, smokeIn: 1.0 };
/** S1: the figure grows from its brain down from "chair" over GROW_DUR */
const GROW_DUR = 1.9;
/**
 * S1: the AI piece, printed by ruled light (it has no hands; heroes/ay-aimove.ts). Four tethers leave the brain on
 * "and" + TETHER_LEAD and reach the piece's footprint on NOW after TETHER_DUR (a flash at each corner). The piece
 * prints bottom-up at constant speed from "piece" + PRINT_FROM and is whole on "AI": the tether ends ride up its
 * corners like a printer's gantry, with a scan square between them. The tethers let go RELEASE after "AI" and run
 * back into the brain over RELEASE_BACK; the selection brackets go with them. Line weights in px at 1080.
 */
const TETHER_LEAD = 0.0;
const TETHER_DUR = 0.26;
const PRINT_FROM = 0.0;
const RELEASE = 0.12;
const RELEASE_BACK = 0.45;
const W_TETHER = 2.0;
const W_MARK = 1.8;
/** S1: the printing camera, low beside NOW (metres from the piece: back = away from the player, side = to its left,
 * y = height; aim = how far past the piece toward the player it looks, aimSide = sideways shift of the aim). Portrait
 * stands further back so the whole piece and the player's brain share the narrow frame. focus racks [from, to]
 * (metres) from the tethers to the piece's near face as it prints. */
const PRINT_CAM = { back: 0.95, side: 0.42, y: 0.26, aim: 0.5, aimY: 0.3, aimSide: 0, fov: 38, focus: [1.6, 0.98] };
const PRINT_CAM_P = { back: 1.25, side: 0.36, y: 0.3, aim: 0.5, aimY: 0.32, aimSide: -0.05, fov: 56, focus: [1.85, 1.24] };
/** S2: the inventory card's size (card units -> metres) and where it stands */
const CARD_SCALE = 0.4;
/** S7: the note, top left: its type size (× the hud's scale) and left margin */
const EINSTEIN_NOTE = { px: 19, x: 96 };
/** S8: the lens on the brain: small enough that the words on the far racks stay sharp (at 0.004 they were a soft glow) */
const VAULT_AP = 0.0015;
/** S3–S5: the instruments' frame (in front of the pieces, toward the camera on the -z side) */
const SPEED_AT = new THREE.Vector3(0, 0, -0.42);
/**
 * 16:9 (sweep 8): the instruments stand `shift` to screen right of that (m; world -x), and the wide's lens follows `follow`
 * of the way, so the division reads on the dark hall beside the player, not across its lit body (the first digits were lost).
 * 9:16's narrow stack only grazes the figure at the frame's edge and stays centred.
 */
const SPEED_SIDE = { shift: 0.34, follow: 0.35 };
/** S3-S5's cuts: the wide opens this much further back (of its distance) and settles in over `wideSettle` s; the head's close likewise from `headBack` */
const SPEED_CUTS = { wideBack: 0.05, wideSettle: 1.0, headBack: 0.12 };
/** S6: the marble front climbs the statues from "We're" over FREEZE_DUR; the AI's hour runs "talkin'" → "flat" */
const FREEZE_DUR = 0.5;
/** S6: the two extra human pieces on the medallion (offsets from NOW) */
const HUMANS_AT = [new THREE.Vector3(-0.42, 0, -0.16), new THREE.Vector3(-0.36, 0, 0.3)];
/** S7: how many Einsteins, the first paste after "Copy-paste", and the doubling waves' spacing */
const N_EINSTEIN = 44;
const PASTE_LEAD = 0.32;
const PASTE_GAP = 0.36;
/** S8: the vault's scale on the board and where the brain stands (board rim, camera side) */
const VAULT_SCALE = 0.5;
const VAULT_AT = new THREE.Vector3(0.0, 0, -2.05);
/** S8: the first row of racks this far behind the brain */
const VAULT_GAP = 0.85;
/** S8: the skull opens from "upgrades", rewires to "mind", the cast cracks and bursts on "breaks" */
const OPEN_DUR = 0.32;
/** S8: how far the skull lattice lifts (0 = the core rewires in plain sight through the skin) */
const SKULL_OPEN = 0;
/** S9: the sketch's easel (radius from the centre toward the new seat, sideways offset) */
const EASEL_R = 2.2;
const EASEL_SIDE = 0.62;
/** S9b: the masks in the "you laughed" insert, and the warm local key that reads their laugh */
/**
 * S9b is OFF since sweep 10 round 4 (critic4 defect 5): the 12-frame cut-away to the laughing masks on "you laughed"
 * (150.57-151.0) was too short to read, a blink of near-black dome shapes in the middle of the six-finger gag. Off, the
 * easel shot holds through the line and eases back (EASEL_BACK) to the wider framing the cut used to jump to, in time for
 * the sign on "felt". `?laughcut=1` on the URL brings the insert back (INSERT_MASKS, INSERT_KEY still tune it).
 */
const LAUGH_INSERT = typeof location !== 'undefined' && new URLSearchParams(location.search).get('laughcut') === '1';
/** S9 without the insert: the ease back to the wide framing runs from this long before "laughed" to this long after "felt" (s) */
const EASEL_BACK = [0.3, 0.3] as const;
const INSERT_MASKS: GodId[] = ['whale', 'scorpion'];
const INSERT_KEY = { dist: 1.5, lift: -0.25, color: new THREE.Color(1.0, 0.7, 0.42), power: 4.5, range: 5.5 };
/** S9b: the insert's slow push (0.2 m) is this far along when it cuts in (round 3). From 0 its first frames sat inside
 *  the hall's blue shaft of light, which cleared over 0.1 s as the push began: read as a one-frame blend at 150.667 */
const INSERT_PUSH_FROM = 0.25;
/**
 * S10: the sign is lowered from "dumb" to "ever" (out through the bottom of the frame, across the read-along's row), and
 * it goes dark as it goes down: as painted until it starts down, SIGN_SHADE.floor of its light by SIGN_SHADE.by of the
 * way down, about where its board reaches the lyric row (round 3, review-c 152.0-153.5: its pale board passed behind
 * "...ever gonna be. It won't be long." in 16:9, and the unsung words and the sign's words both vanished)
 */
const SIGN_SHADE = { by: 0.3, floor: 0.06 };
/** S9–S10: the bad hand draws from "drew" over DRAW_DUR; the redraw runs from "dumb" over REDRAW_DUR */
const DRAW_DUR = 1.1;
const REDRAW_DUR = 0.95;
/** shot cuts (relative to the words that open them): a lead before the word */
const CUT_LEAD = 0.06;
/** the hall after chorus 2 has guttered: embers, a cold moon shaft, the board barely glowing */
const HALL = { hall: 0.42, moonShaft: 0.3, candles: 0.03, gutter: 1, board: 0.38, apeSeat: 0 };
/** the new chair's edge light (kept low: the figure is the light) */
const CHAIR_GLOW = 0.22;
/**
 * grade: cold, low, deep blacks. `film` 0..1 = how much of the film's tone curve (FILM_LOOK in video.ts) the bridge
 * takes. 0 = the old curve: with the film curve the bridge's big lit type ("10,000x FASTER" at 140) blooms wider and
 * its halo reaches the lyric row (sweep 10's gate); the bridge's bloom (0.3) was tuned for the old curve.
 */
const GRADE = { exposure: 1.0, bloom: 0.3, bloomRadius: 0.75, halation: 0.16, vignette: 0.55, aberration: 0.4, grain: 0.06, saturation: 0.8, contrast: 1.12, lift: [0.0, 0.002, 0.006] as [number, number, number], film: 0 };

/**
 * 16:9, the sum's wide (137.9-140.6, from "Lowball" to the head shot): the read-along's row under "= 10,000x FASTER" (sweep 10 round 4, critic4 defect 2:
 * at the kit's 'low', 0.86, the row sat inside the answer's glow and its unsung words were grey in the haze). `place` =
 * the row's height (fraction of the frame), `scale` = its size. The answer's own brightness: SUM_HOLD in bridge-speed.ts.
 */
const SUM_LYRIC = { place: 0.93, scale: 0.92 };
/** 9:16, the head shot that follows (140.6-141.9): the row's height, in the dark above the head (at 0.86 it lay across the
 *  figure's bright chest wires, "To a mind like that" grey-gold on blue-white: the 9:16 half of critic4 defect 2) */
const HEAD_LYRIC_P = 0.13;
/**
 * Sweep 10 round 8 (critic8 defects 1 and 3): the read-along off the bright things from the head shot to the mold
 * (140.6-148.2). `?rowshade=0` shows the before. Two tools, per shot and aspect:
 *  - ROW_TOP: the row goes to the black at the top of the frame, where the bridge keeps it from 128 to 137 (a fraction
 *    of the frame's height; the block's last row sits on it). The Einstein shot, both aspects (the row lay on the
 *    busts' scan lines; it now sits over the note); 9:16's mold shot (the row lay on the pale plaster fists).
 *  - FOOT_SHADE: where the top of the frame is taken (16:9's head shot: the head and the chair back; the statues: the
 *    speech bubble and the clock; 16:9's mold shot: the head), the row stays low and a soft graduated shade lies over
 *    the frame's foot under it, the grad filter chorus 1 lays under the Moon line (MOON_FOOT in ch-one.ts): none at
 *    `from`, `k` black by `to` (fractions of the frame's height), held to the bottom, constant for the shot.
 *    k 0 = the old picture. HEAD_ROW: 16:9's head shot keeps the sum's row (SUM_LYRIC), so the line "Still ten
 *    thousand times quicker. To a mind like that" does not move at the cut.
 */
/**
 * round 9 (critic9 blocker B1): after the cut to the swap (154.04) this section still draws its last line ("That's as
 * dumb... It won't be long.") while it leaves, and it rises out of the way of the swap's two-row block from this look's
 * anchor. From the 'low' anchor it rose by one block into the block's own second row, which `turnrow` had raised
 * (SWAP_LYRIC), and the two lines were printed on each other for a few frames (16:9 154.27-154.6). From the cut on, the
 * leaving line takes the swap's own anchor, so it rises clear above the new block (the old stacking). `?turnclear=0`
 * shows the before.
 */
const TURN_CLEAR_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('turnclear') !== '0';
/**
 * round 9 (the purity audit, out/review/mv10/critic9/purity.md): the cards' light (CARDS_LIGHT) here set the key but not
 * the rim's direction, so the bridge's cards (s2) were rimmed from wherever chorus 2's last frame drawn before had left it
 * (the module's default in a chunk that starts in the bridge). Now the rim's direction is set every frame: the rig's
 * default (the direction a chunk starting here always had). `?rimpure=0` shows the before.
 */
const RIM_PURE_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('rimpure') !== '0';
const BRIDGE_RIM_DIR = { x: 0.55, y: 0.35, z: -0.75 };
/**
 * round 9, second run (the purity bug the first run left: 130.0 drawn after 140.0 differed from 130.0 drawn fresh):
 * the table's cold light rides the player's head (`table()`, `lights[0]`), but `table()` read `lp.head()` before the
 * shot posed the player, so it got the head of whatever frame (or sub-frame) was posed before: the bridge's floor,
 * pieces and props were lit from the last drawn pose's head, not this frame's. Now the table is updated once more
 * after the shot, with this frame's head. In a straight run that moves the light by one sub-frame's head motion (no
 * visible change); in a fresh chunk it fixes the first frame. `?headpure=0` shows the before.
 */
const HEAD_PURE_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('headpure') !== '0';
const ROW_SHADE_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('rowshade') !== '0';
const ROW_TOP = { einstein: 0.115, einsteinP: 0.115, moldP: 0.14 };
const FOOT_SHADE = {
  head: { from: 0.62, to: 0.84, k: 0.8 },
  statues: { from: 0.8, to: 0.9, k: 0.62 },
  statuesP: { from: 0.8, to: 0.88, k: 0.62 },
  mold: { from: 0.6, to: 0.8, k: 0.72 },
};
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
interface Cam {
  pos: THREE.Vector3;
  tgt: THREE.Vector3;
  fov: number;
  ap: number;
  focus?: number;
  roll?: number;
}
const mixCam = (a: Cam, b: Cam, u: number): Cam => ({
  pos: a.pos.clone().lerp(b.pos, u),
  tgt: a.tgt.clone().lerp(b.tgt, u),
  fov: lerp(a.fov, b.fov, u),
  ap: lerp(a.ap, b.ap, u),
  focus: a.focus !== undefined && b.focus !== undefined ? lerp(a.focus, b.focus, u) : undefined,
  roll: lerp(a.roll ?? 0, b.roll ?? 0, u),
});

/**
 * S3's chip close in 16:9, 133.6 to the cut on "Fast" (sweep 10 round 8, critic8 defect 14): "And a computer chip ticks billions of times a
 * second" ran across the chip's gold pins. The chip, its pins and its COMPUTER CHIP label fill the frame's height, so a nudge can't clear the
 * row: a wider lens (`fov`, degrees; the shot's own is 30) with the frame raised `lift` m (camera and aim together). `?chiplens=0` shows the before.
 */
const CHIP_LENS_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('chiplens') !== '0';
const CHIP_LENS = { fov: 36, lift: 0.075 };
type ShotId = 's1' | 's2' | 's3' | 's6' | 's7' | 's8' | 's8b' | 's9';

class Bridge {
  gt!: GodTable;
  lp!: LightPlayer;
  /** the AI's ruled light (S1: it prints its piece onto NOW) */
  rl!: RuledLight;
  ai!: Piece;
  ape!: Piece;
  T!: BT;
  key!: THREE.PointLight;
  fill!: THREE.PointLight;
  moon!: THREE.DirectionalLight;
  card!: ObjectionCard;
  apeCard!: ObjectionCard;
  speed!: Speed;
  statues!: Statues;
  humans: Piece[] = [];
  marble: ReturnType<typeof marbleSkin>[] = [];
  einsteins!: Einsteins;
  vault!: Vault;
  mold!: Mold;
  sketch!: Sketch;
  seatA = SEAT_ANGLE.new;
  now = TRACK[SQ.now].p.clone().setY(0);
  /** per-frame state the HUD reads (from the frame's centre sub-frame) */
  hudState = { shot: 's1' as ShotId };
  /** the output frame's time (cut decisions use it; motion uses the sub-frame time) */
  ft = 0;
  /** this sub-frame's table params (HEAD_PURE_ON: the table is updated again once the shot has posed the player) */
  tableP: TableParams | null = null;

  async setup(ctx: SectionCtx) {
    const t0 = performance.now();
    this.T = bridgeTimes(ctx.clock);
    this.gt = await getGodTable(ctx);
    await cardsReady();
    this.lp = new LightPlayer(ctx.cin.lensUniforms);
    this.lp.group.scale.setScalar(PLAYER_SCALE);
    ctx.group.add(this.lp.group);
    this.rl = new RuledLight(ctx.cin.lensUniforms);
    ctx.group.add(this.rl.group);
    this.ai = new Piece('ai');
    this.ai.setTag(BRIDGE.pieceTag);
    this.ape = new Piece('ape');
    for (const p of [this.ai, this.ape]) {
      p.group.scale.setScalar(PIECE_SCALE);
      ctx.group.add(p.group);
    }
    // S2: the inventory cards (words: copy.ts BRIDGE.card / apeCard)
    const C = BRIDGE.card;
    this.card = new ObjectionCard({ god: 'ai', title: C.title, lines: [], rows: C.rows, accent: [3], foot: C.foot }, { art: 'blank', label: '' });
    const A = BRIDGE.apeCard;
    this.apeCard = new ObjectionCard({ god: 'ape', title: A.title, lines: [], rows: A.rows, foot: A.foot }, { art: 'blank', label: '' });
    ctx.group.add(this.card.group, this.apeCard.group);
    // S3–S5: the chip, the neuron and the division
    this.speed = new Speed();
    this.speed.group.position.copy(this.now).add(SPEED_AT);
    this.speed.group.rotation.y = Math.PI;
    ctx.group.add(this.speed.group);
    // S6: the statues (B's human pieces under a marble skin), the bubble and the AI's clock
    for (const at of HUMANS_AT) {
      const h = new Piece('ape');
      h.group.scale.setScalar(PIECE_SCALE);
      h.group.position.copy(this.now).add(at).setY(GT.tileY);
      ctx.group.add(h.group);
      this.humans.push(h);
    }
    for (const p of [this.ape, ...this.humans]) this.marble.push(marbleSkin(p.group));
    this.statues = new Statues();
    ctx.group.add(this.statues.group);
    // S7: Einstein, pasted down the bright spiral into the dark
    this.einsteins = new Einsteins(N_EINSTEIN);
    ctx.group.add(this.einsteins.group);
    this.layoutEinsteins();
    // S8: the memory vault on the board, and the plaster cast around the player
    this.vault = new Vault();
    this.vault.group.scale.setScalar(VAULT_SCALE);
    // the racks fill the board behind the brain (their rows run away from the camera, toward the player)
    this.vault.group.position.copy(this.now).add(VAULT_AT).add(V(0, 0, VAULT_GAP));
    this.vault.group.rotation.y = Math.PI;
    this.vault.layout(this.now.clone().add(VAULT_AT).setY(GT.topY), Math.PI, ctx.cin.portrait);
    ctx.group.add(this.vault.group, this.vault.brainGroup);
    this.mold = new Mold();
    this.lp.group.add(this.mold.mesh);
    // S9–S10: the sketch on its easel and the sign
    this.sketch = new Sketch();
    ctx.group.add(this.sketch.group);
    // three r186: scene.environment would give every Standard/Physical material a milky fill at
    // intensity 1; give ours the env map explicitly so a low envMapIntensity holds (dark, cold)
    const tame = (root: THREE.Object3D, k: number) =>
      root.traverse((o) => {
        const ms = (o as THREE.Mesh).material;
        for (const m of Array.isArray(ms) ? ms : ms ? [ms] : []) {
          const sm = m as THREE.MeshStandardMaterial;
          if (sm.isMeshStandardMaterial && !sm.envMap) {
            sm.envMap = ctx.cin.envMap;
            sm.envMapIntensity = k;
            sm.needsUpdate = true;
          }
        }
      });
    tame(this.speed.group, 0.25);
    tame(this.statues.group, 0.2);
    tame(this.einsteins.group, 0.2);
    tame(this.vault.brainGroup, 0.15);
    tame(this.sketch.group, 0.12);
    for (const m of this.marble) m.mat.envMap = ctx.cin.envMap, (m.mat.envMapIntensity = 0.2);
    // the only light left: the new player's cold glow, a faint cold fill, the moon through the oculus
    this.key = new THREE.PointLight(0x5b8cff, 0, 10, 1.6);
    this.fill = new THREE.PointLight(0x8fa8ff, 0, 6, 1.5);
    this.moon = new THREE.DirectionalLight(0x9fb6ff, 0.25);
    this.moon.position.set(0.6, 6, 1.2);
    ctx.group.add(this.key, this.fill, this.moon, new THREE.HemisphereLight(0x223355, 0x020203, 0.12));
    console.warn(`[bridge] setup ${(performance.now() - t0).toFixed(0)} ms`);
  }

  shotAt(t: number): ShotId {
    const T = this.T;
    if (t < T.no1 - CUT_LEAD) return 's1';
    if (t < T.and - CUT_LEAD) return 's2';
    if (t < T.were - CUT_LEAD) return 's3';
    if (t < T.copy - CUT_LEAD) return 's6';
    if (t < T.bigger - CUT_LEAD) return 's7';
    if (t < T.upgrades - CUT_LEAD) return 's8';
    if (t < T.aiDrew - CUT_LEAD) return 's8b';
    return 's9';
  }

  // ---------------------------------------------------------------- the table and the player's chair
  table(t: number, o: Partial<TableParams> = {}, extra: NonNullable<TableParams['lights']> = []) {
    const T = this.T;
    // (round 8, CHAIR_IN: the slide itself is one smooth ease; godtable's newChairAt cubes its input, so it is un-cubed here)
    const slide = smooth(seg(t, T.pulls, T.pulls + CHAIR_DUR));
    const chair = CHAIR_IN_ON ? 1 - Math.cbrt(1 - slide) : easeInOutCubic(seg(t, T.pulls, T.pulls + CHAIR_DUR));
    const flare = CHAIR_IN_ON ? slide : chair;
    const turn = CHAIR_IN_ON ? CHAIR_IN.turn : undefined;
    const head = this.lp.head();
    const p: TableParams = {
      t,
      ...HALL,
      newChair: chair,
      newChairTurn: turn,
      // the chair's edge light flares while it slides in from the dark, then settles low
      newChairGlow: flare * CHAIR_GLOW + 0.5 * Math.sin(Math.PI * Math.min(1, flare)),
      plates: { new: smooth(seg(t, T.ai, T.ai + 0.6)) },
      // the wicks' smoke: out through S1's dark opening until after the seed (S1_OPEN), then as before
      smoke: (1 - 0.7 * seg(t, T.start, T.no1)) * smooth(seg(t, T.god + S1_OPEN.smokeAfter, T.god + S1_OPEN.smokeAfter + S1_OPEN.smokeIn)),
      boardCold: 0.35 + 0.65 * smooth(seg(t, T.chair, T.ai)),
      track2: 0.12 * seg(t, T.ai, T.ai + 0.8),
      lights: [{ pos: head, color: new THREE.Color(0.25, 0.45, 1.0), power: 2.0 * smooth(seg(t, T.chair, T.chair + GROW_DUR)), range: 7 }, ...extra],
      shadows: [
        { x: this.now.x + APE_AT.x, z: this.now.z + APE_AT.z, r: 0.15 },
        { x: this.now.x + AI_AT.x, z: this.now.z + AI_AT.z, r: 0.15 * seg(t, T.ai - 0.1, T.ai + 0.1) },
      ],
      ...o,
    };
    this.gt.update(p);
    this.tableP = p;
    // sit the player on the chair (it rides the chair while it slides in)
    const s = chair >= 1 ? seatSurface('new') : newChairAt(chair, turn);
    this.lp.group.position.copy(s.pos);
    this.lp.group.rotation.y = s.yaw;
  }

  /** the two pieces at rest on NOW (the AI one only after it lands) */
  pieces(t: number, aiGlow = 0.35) {
    const T = this.T;
    this.ape.group.position.copy(this.now).add(APE_AT).setY(GT.tileY);
    this.ape.group.rotation.y = Math.PI * 0.85;
    this.ape.update({ evolve: 1, time: t, glow: 0 });
    if (t >= T.ai) {
      this.ai.group.position.copy(this.now).add(AI_AT).setY(GT.tileY);
      this.ai.group.rotation.y = this.seatA + Math.PI;
      this.ai.group.visible = true;
      this.ai.update({ grow: 1, glow: aiGlow + 0.6 * hit(t, T.ai, 0.4), time: t });
    }
  }

  /** the player at rest at the table (watching the board) */
  idle(t: number, o: Partial<Parameters<LightPlayer['update']>[0]> = {}) {
    this.lp.update({ t, reveal: 1, glow: 1, lean: 0.1, headPitch: 0.42, ...o });
  }

  // ---------------------------------------------------------------- S1: the new player arrives
  s1(ctx: SectionCtx, t: number): Cam {
    const T = this.T;
    const P = ctx.cin.portrait;
    const seed = seg(t, T.god + SEED_LEAD, T.god + SEED_LEAD + 0.25);
    const grow = smooth(seg(t, T.chair, T.chair + GROW_DUR));
    const reveal = Math.max(0.035 * seed, grow);
    const land = this.now.clone().add(AI_AT);
    const t0 = T.andPiece + TETHER_LEAD;
    const arrive = t0 + TETHER_DUR;
    // the print: bottom-up at constant speed (a machine), whole on "AI"
    const print = seg(t, T.piece + PRINT_FROM, T.ai);
    const letGo = seg(t, T.ai + RELEASE, T.ai + RELEASE + RELEASE_BACK);
    // no arm: it sits still, looks at the spot, and its brain lights as the lines go out and as the piece completes
    this.lp.update({
      t,
      reveal,
      glow: 0.55 + 0.45 * grow,
      pulse: 0.5 * hit(t, t0, 0.3) + 0.8 * hit(t, T.ai, 0.25),
      lean: 0.08 + 0.06 * smooth(seg(t, t0, arrive)) * (1 - letGo),
      headPitch: 0.4,
      look: land,
      lookAmt: 0.7 * smooth(seg(t, t0 - 0.3, t0)),
      armR: { amt: 0 },
    });
    // the AI piece: it appears with the tethers' arrival and prints up inside them
    const pz = this.ai.group;
    if (t < T.ai) {
      pz.position.copy(land).setY(GT.tileY);
      pz.rotation.y = this.seatA + Math.PI;
      pz.visible = t >= arrive;
      this.ai.update({ grow: print, glow: 0.5, time: t });
    }
    this.pieces(t, 0.4);
    // its ruled light: brackets round the piece's footprint, tethers from the brain to their top corners (which rise
    // with the print), a scan square at the print head, a flash at each corner on arrival and on the top on "AI"
    const rl = this.rl.begin();
    if (t >= t0 && letGo < 1) {
      const top = lerp(0.15, AI_BOX.top, print);
      const box = pieceBox(pz, { top });
      brackets(rl, box, { draw: seg(t, arrive - 0.05, arrive + 0.12), alpha: 0.95 * (1 - letGo), width: W_MARK });
      tethers(rl, this.lp.head(), box.top, { t, t0, dur: TETHER_DUR, release: T.ai + RELEASE, back: RELEASE_BACK, width: W_TETHER, signal: T.piece - 0.28 });
      const scan = print > 0 && print < 1 ? 1 : 0;
      if (scan) box.top.forEach((c, i) => rl.line(c, box.top[(i + 1) % 4], { alpha: 0.85, width: W_MARK, tip: 0 }));
      for (const c of box.top) rl.flash(c, 0.45 * flashAt(t, arrive) + 0.35 * flashAt(t, T.ai), t < T.ai ? t - arrive : t - T.ai);
    }
    rl.end();
    // camera: low across the board at the empty place; push in as it grows; then low on NOW for the printing
    const seat = seatSurface('new').pos;
    const look = seat.clone().add(V(0, 1.0, 0));
    const toSeat = seat.clone().setY(0).normalize();
    const side = new THREE.Vector3().crossVectors(toSeat, V(0, 1, 0)).normalize();
    const a: Cam = { pos: this.now.clone().addScaledVector(toSeat, -0.9).addScaledVector(side, 0.3).add(V(0, P ? S1_OPEN.yP : S1_OPEN.y, 0)), tgt: look.clone().add(V(0, -0.15, 0)), fov: P ? 50 : 32, ap: 0.02 };
    const b: Cam = { pos: this.now.clone().addScaledVector(toSeat, -0.2).addScaledVector(side, 0.15).add(V(0, 0.55, 0)), tgt: look.clone().add(V(0, 0.05, 0)), fov: P ? 48 : 30, ap: 0.025 };
    let cam = mixCam(a, b, easeInOutCubic(seg(t, T.start, T.andPiece)));
    if (this.ft >= T.andPiece - CUT_LEAD) {
      // the printing: low beside NOW, the ruled light comes at us down the board from the player's brain
      const C = P ? PRINT_CAM_P : PRINT_CAM;
      const c: Cam = { pos: land.clone().addScaledVector(toSeat, -C.back).addScaledVector(side, -C.side).add(V(0, C.y, 0)), tgt: land.clone().addScaledVector(toSeat, C.aim).addScaledVector(side, C.aimSide).add(V(0, C.aimY, 0)), fov: C.fov, ap: 0.012 };
      const focusOn = lerp(C.focus[0], C.focus[1], smooth(seg(t, T.piece, T.ai)));
      cam = mixCam({ ...c, focus: focusOn }, { ...c, pos: c.pos.clone().addScaledVector(toSeat, 0.12), focus: focusOn }, easeInOutCubic(seg(t, T.andPiece, T.ai + 0.8)));
    }
    return cam;
  }

  // ---------------------------------------------------------------- S2: the inventory card, and the ape-god's own
  s2(ctx: SectionCtx, t: number): Cam {
    const T = this.T;
    const P = ctx.cin.portrait;
    this.idle(t, { headPitch: 0.5 });
    this.pieces(t, 0.45 + 0.4 * hit(t, T.brain, 0.4));
    // the AI's card slides in on "No", one row per word
    const P2 = ctx.cin.portrait;
    const aiRest = { pos: this.now.clone().add(AI_AT).add(V(P2 ? 0.22 : 0.3, 0, -0.26)), yaw: Math.PI + 0.32 };
    const rows = seg(t, T.claws - 0.05, T.claws + 0.15) + seg(t, T.shell - 0.05, T.shell + 0.15) + seg(t, T.body - 0.05, T.body + 0.15) + seg(t, T.brain - 0.05, T.brain + 0.15);
    const stand = smooth(seg(t, T.no1 - 0.1, T.no1 + 0.35));
        // (cards.ts: pos is world; lift and the slide-in offset are card units inside the scaled group)
    this.card.group.scale.setScalar(CARD_SCALE);
    this.card.set({
      ...slapMotion(t, T.no1 + 0.2, aiRest, { from: { x: 2.4, y: 0.05, z: -0.5 }, dur: 0.32, spin: 0.4 }),
      tiltX: Math.PI / 2 * 0.9 * stand,
      lift: 0.75 * stand,
      rows,
      frontGlow: 0.3 * hit(t, T.brain, 0.5),
    });
    this.card.group.visible = t > T.no1 - 0.5;
    // "Sound like mine?": the ape's own card from verse 1 beside its piece (sweep 8: no gold-ringed hand here: from across the
    // table its sleeve ended in mid-air, a severed red tube, and the card hid the hand)
    const apeRest = { pos: this.now.clone().add(APE_AT).add(V(P2 ? -0.22 : -0.3, 0, -0.26)), yaw: Math.PI - 0.32 };
    const ar = smooth(seg(t, T.sound - 0.35, T.sound + 0.1));
    this.apeCard.group.scale.setScalar(CARD_SCALE);
    this.apeCard.set({ pos: apeRest.pos, yaw: apeRest.yaw, tiltX: Math.PI / 2 * 0.9 * ar, lift: 0.75 * ar, rows: 4, dim: 0.15 });
    this.apeCard.group.visible = ar > 0.001;
    // camera: from across the board (the player looming behind the pieces); it widens for the second card
    const c = this.now.clone().add(V(0.0, 0.36, 0));
    const a: Cam = { pos: c.clone().add(V(0.36, 0.1, P ? -1.9 : -1.3)), tgt: c.clone().add(V(0.26, 0.0, 0)), fov: P ? 44 : 32, ap: 0.01 };
    const b: Cam = { pos: c.clone().add(V(0.02, 0.16, P ? -2.3 : -1.55)), tgt: c.clone().add(V(0.0, 0.06, 0)), fov: P ? 50 : 36, ap: 0.01 };
    return mixCam(a, b, easeInOutCubic(seg(t, T.just - 0.2, T.sound + 0.2)));
  }

  // ---------------------------------------------------------------- S3–S5: the speed math
  s3(ctx: SectionCtx, t: number): Cam {
    const T = this.T;
    const P = ctx.cin.portrait;
    this.idle(t, { headPitch: 0.45, glow: 0.9 + 0.3 * hit(t, T.ten, 0.5), pulse: 0.5 * hit(t, T.ten, 0.3) });
    this.pieces(t, 0.3);
    this.speed.update(t, T, P);
    // the three moves between the chip, the neuron, the wide and the head are cuts on their words with a slow drift after each
    // (sweep 8: they were whips, 192-311 px a frame, across the math): `SPEED_CUTS`
    const ft = this.ft;
    const side = P ? 0 : SPEED_SIDE.shift;
    const onHead = ft >= T.to - CUT_LEAD;
    this.speed.group.scale.setScalar(1);
    this.speed.group.position.copy(this.now).add(SPEED_AT).add(V(-side, 0, 0));
    this.speed.group.visible = !onHead;
    const an = this.speed.anchors();
    const close = (p: THREE.Vector3, dx: number): Cam => ({ pos: p.clone().add(V(dx, 0.02, P ? -1.3 : -0.95)), tgt: p.clone().add(V(0, -0.07, 0)), fov: P ? 44 : 30, ap: 0.007 });
    const eqC = this.now.clone().add(SPEED_AT).add(V(-side * SPEED_SIDE.follow, 0.78, 0));
    const wide: Cam = { pos: eqC.clone().add(V(0, 0.04, P ? -2.9 : -2.25)), tgt: eqC.clone().add(V(0, P ? 0.0 : -0.04, 0)), fov: P ? 46 : 34, ap: 0.005 };
    const head = this.lp.head();
    const toward = head.clone().sub(wide.pos).normalize();
    const up: Cam = { pos: head.clone().addScaledVector(toward, -1.15).add(V(0, 0.1, 0)), tgt: head.clone().add(V(0, -0.08, 0)), fov: P ? 44 : 30, ap: 0.012, focus: 1.15 };
    const nearer = (c: Cam, k: number): Cam => ({ ...c, pos: c.pos.clone().lerp(c.tgt, k), focus: c.focus === undefined ? undefined : c.focus * (1 - k) });
    if (onHead) {
      // "To a mind like that": on the player's head, drifting in
      const u = smooth(seg(t, T.to - CUT_LEAD, T.were));
      return mixCam(nearer(up, -SPEED_CUTS.headBack), up, u);
    }
    if (ft >= T.lowball - CUT_LEAD) {
      // the whole sum: the wide settles in as it types
      const u = smooth(seg(t, T.lowball - CUT_LEAD, T.lowball + SPEED_CUTS.wideSettle));
      return mixCam(nearer(wide, -SPEED_CUTS.wideBack), wide, u);
    }
    if (ft >= T.fast - CUT_LEAD) return mixCam(close(an.neuron, 0.03), close(an.neuron, 0.0), seg(t, T.fast, T.lowball));
    if (!P && CHIP_LENS_ON) {
      // (16:9, CHIP_LENS: a wider lens with the frame raised, so the chip, its pins and its label sit under the read-along row at the top)
      const lens = (c: Cam): Cam => ({ ...c, pos: c.pos.clone().add(V(0, CHIP_LENS.lift, 0)), tgt: c.tgt.clone().add(V(0, CHIP_LENS.lift, 0)), fov: CHIP_LENS.fov });
      return mixCam(lens(close(an.chip, 0.04)), lens(close(an.chip, -0.02)), seg(t, T.and, T.fast));
    }
    return mixCam(close(an.chip, 0.04), close(an.chip, -0.02), seg(t, T.and, T.fast));
  }

  // ---------------------------------------------------------------- S6: statues, one word an hour
  s6(ctx: SectionCtx, t: number): Cam {
    const T = this.T;
    const P = ctx.cin.portrait;
    this.idle(t, { headPitch: 0.55, lean: 0.14 });
    this.pieces(t, 0.35);
    // the humans turn to marble from the base up
    const fr = smooth(seg(t, T.were - 0.05, T.were + FREEZE_DUR));
    const front = GT.tileY - 0.02 + fr * 0.5;
    for (const m of this.marble) m.set(front, true);
    this.humans.forEach((h, i) => {
      h.group.visible = true;
      h.group.rotation.y = i === 0 ? 0.9 : -2.4;
      h.update({ evolve: 1, time: Math.min(t, T.were), holding: i === 0 ? 'tools' : 'none' });
    });
    this.ape.group.rotation.y = -0.6;
    // the talking one's bubble and the AI's clock: one turn of its hour, one word out
    const u = seg(t, T.talkin, T.flat + 0.2);
    // the bubble hangs over the talking human (from the piece's own height, not a bone anchor)
    const head = this.ape.group.position.clone().add(V(0, this.ape.height * PIECE_SCALE + 0.02, 0));
    const cam0 = this.s6cam(P);
    const push = easeInOutCubic(seg(t, T.were - 0.1, T.copy));
    const cam: Cam = { ...cam0, pos: cam0.pos.clone().lerp(cam0.tgt, 0.08 * push), focus: (cam0.focus ?? 2) * (1 - 0.08 * push) };
    const toCam = cam.pos.clone().sub(head).setY(0).normalize();
    this.statues.group.position.copy(head).add(V(0, 0.16, 0)).addScaledVector(toCam, 0.05);
    this.statues.group.rotation.y = Math.atan2(toCam.x, toCam.z);
    const side = new THREE.Vector3().crossVectors(V(0, 1, 0), toCam).normalize();
    // landscape: the clock beside the bubble; portrait: above it
    this.statues.bubble.position.set(P ? 0.05 : 0.12, 0.02, 0);
    if (P) this.statues.clock.position.set(0.12, 0.25, 0);
    else this.statues.clock.position.set(0.12 + this.statues.W / 2 + 0.17, 0.0, 0);
    void side;
    this.statues.update(t, u, smooth(seg(t, T.were, T.statues + 0.2)));
    return cam;
  }
  s6cam(P: boolean): Cam {
    // over the new player's shoulder, down at the frozen humans: what a mind 10,000× faster sees
    const head = this.lp.head();
    const tgt = this.now.clone().add(APE_AT).add(V(-0.02, P ? 0.4 : 0.27, -0.05));
    const d = tgt.clone().sub(head).normalize();
    const side = new THREE.Vector3().crossVectors(d, V(0, 1, 0)).normalize();
    const pos = tgt.clone().addScaledVector(d, -2.15).addScaledVector(side, 0.25).add(V(0, 0.16, 0));
    // a small aperture: the bubble and clock sit nearer than the statues and must stay crisp (8 lens samples ghost)
    return { pos, tgt, fov: P ? 34 : 24, ap: 0.0035, focus: pos.distanceTo(tgt) * 0.95 };
  }

  // ---------------------------------------------------------------- S7: Einstein, copied on demand
  layoutEinsteins() {
    const T = this.T;
    const E = this.einsteins;
    // doubling waves: 1, 2, 4, 8, 16, 32 ... the rest
    const t0 = T.copy + PASTE_LEAD;
    for (let i = 0; i < E.N; i++) {
      const wave = i === 0 ? 0 : Math.floor(Math.log2(i + 1));
      const inWave = i - (Math.pow(2, wave) - 1);
      const ti = t0 + wave * PASTE_GAP * Math.pow(0.86, wave) * 1.6 + inWave * 0.012;
      const k = Math.min(TRACK2.length - 1.01, 1 + i * 0.92);
      const p = square2Pos(k);
      // every copy faces the camera's first vantage, so the line reads as faces
      const look = this.e7cam(false).pos;
      const yaw = Math.atan2(look.x - p.x, look.z - p.z);
      E.place(i, p, yaw, ti, 0.88);
    }
    E.commit();
  }

  s7(ctx: SectionCtx, t: number): Cam {
    const T = this.T;
    const P = ctx.cin.portrait;
    this.idle(t, { headPitch: 0.3, lean: 0.06 });
    this.pieces(t, 0.3);
    this.einsteins.update(t, 1);
    const c0 = this.e7cam(P);
    const a = square2Pos(1.0);
    const dir = square2Pos(6.0).sub(a).setY(0).normalize();
    const c1: Cam = { ...c0, pos: c0.pos.clone().addScaledVector(dir, -0.22).add(V(0, 0.08, 0)), tgt: a.clone().addScaledVector(dir, 1.2).add(V(0, 0.38, 0)), fov: c0.fov + 6, focus: 0.85 };
    return mixCam(c0, c1, easeInOutCubic(seg(t, T.copy, T.bigger)));
  }
  /** S7's first vantage: low beside the first copy, looking down the line as it climbs away into the dark */
  e7cam(P: boolean): Cam {
    const a = square2Pos(1.0);
    const dir = square2Pos(6.0).sub(a).setY(0).normalize();
    const side = new THREE.Vector3().crossVectors(dir, V(0, 1, 0)).normalize();
    return { pos: a.clone().addScaledVector(dir, -0.58).addScaledVector(side, 0.2).add(V(0, 0.33, 0)), tgt: a.clone().addScaledVector(dir, 0.35).addScaledVector(side, P ? -0.02 : -0.12).add(V(0, 0.25, 0)), fov: P ? 50 : 34, ap: 0.01, focus: 0.62 };
  }
  // ---------------------------------------------------------------- S8: the vault, then the mold
  s8(ctx: SectionCtx, t: number): Cam {
    const T = this.T;
    const P = ctx.cin.portrait;
    this.idle(t);
    this.vault.update(t, T.bigger, 1);
    const brain = this.vault.brain.getWorldPosition(new THREE.Vector3());
    // the brain sharp in the foreground (left of centre), the racks rising behind it to the far side
    const c0: Cam = { pos: brain.clone().add(V(-0.16, 0.2, P ? -0.9 : -0.62)), tgt: brain.clone().add(V(0.1, -0.05, 0.5)), fov: P ? 50 : 34, ap: VAULT_AP, focus: P ? 0.92 : 0.66 };
    const c1: Cam = { pos: brain.clone().add(V(-0.2, 0.28, P ? -1.15 : -0.84)), tgt: brain.clone().add(V(0.18, 0.03, 1.2)), fov: P ? 50 : 34, ap: VAULT_AP, focus: P ? 1.15 : 0.86 };
    return mixCam(c0, c1, easeInOutCubic(seg(t, T.bigger - 0.1, T.upgrades)));
  }

  s8b(ctx: SectionCtx, t: number): Cam {
    const T = this.T;
    const P = ctx.cin.portrait;
    const open = SKULL_OPEN * smooth(seg(t, T.upgrades, T.upgrades + OPEN_DUR)) * (1 - smooth(seg(t, T.breaks + 0.15, T.mold + 0.3)));
    const rewire = smooth(seg(t, T.upgrades + 0.15, T.mindW + 0.2));
    const crack = smooth(seg(t, T.own, T.breaks));
    const brk = t - T.breaks;
    this.lp.update({ t, reveal: 1, glow: 1 + 0.3 * rewire, lean: 0.06, headPitch: 0.2, open, rewire, pulse: 0.7 * hit(t, T.breaks, 0.25) });
    this.mold.update(crack, brk, true);
    this.pieces(t, 0.3);
    const head = this.lp.head();
    const seat = seatSurface('new').pos;
    const toC = seat.clone().setY(0).normalize().multiplyScalar(-1);
    const side = new THREE.Vector3().crossVectors(toC, V(0, 1, 0)).normalize();
    // the plaster's light (MOLD_LOOK, bridge-vault.ts): the hall's warm key from the camera's left (+side), the core's
    // blue from the head; the pre-scored hairlines show from the cut and deepen as the core rewires
    const kf = MOLD_LOOK.keyFrom;
    const keyDir = side.clone().multiplyScalar(kf[0]).addScaledVector(toC, kf[1]).add(V(0, kf[2], 0));
    this.mold.light(keyDir, head, lerp(MOLD_LOOK.score[0], MOLD_LOOK.score[1], smooth(seg(t, T.upgrades, T.own))));
    const c0: Cam = { pos: head.clone().addScaledVector(toC, P ? 2.4 : 1.8).addScaledVector(side, 0.5).add(V(0, 0.05, 0)), tgt: head.clone().add(V(0, -0.3, 0)), fov: P ? 44 : 30, ap: 0.01 };
    const c1: Cam = { pos: head.clone().addScaledVector(toC, P ? 3.6 : 2.9).addScaledVector(side, 0.85).add(V(0, 0.25, 0)), tgt: head.clone().add(V(0, -0.5, 0)), fov: P ? 46 : 32, ap: 0.01 };
    return mixCam(c0, c1, easeInOutCubic(seg(t, T.breaks - 0.1, T.mold + 0.5)));
  }

  // ---------------------------------------------------------------- S9–S10: the six-finger hand
  easel() {
    const seat = seatSurface('new').pos;
    const toSeat = seat.clone().setY(0).normalize();
    const side = new THREE.Vector3().crossVectors(toSeat, V(0, 1, 0)).normalize();
    return { pos: toSeat.clone().multiplyScalar(EASEL_R).addScaledVector(side, EASEL_SIDE).setY(GT.topY), toSeat, side };
  }

  s9(ctx: SectionCtx, t: number): Cam {
    const T = this.T;
    const P = ctx.cin.portrait;
    const E = this.easel();
    // the easel stands on the table, turned toward the board's centre, leaning back
    this.sketch.group.position.copy(E.pos).add(V(0, this.sketch.H * 0.62, 0));
    this.sketch.group.rotation.set(0, Math.atan2(-E.toSeat.x, -E.toSeat.z) + 0.35, 0);
    this.sketch.group.rotateX(-0.22);
    // the sign pops up on "laughed" and is quietly lowered on "dumb"
    const up = smooth(seg(t, T.felt - 0.08, T.felt + 0.14));
    const down = smooth(seg(t, T.dumb, T.ever));
    this.sketch.sign.position.set(this.sketch.W * 0.5 + 0.28, -this.sketch.H * 0.62 - 0.32 * down + 0.05 * Math.sin(Math.PI * seg(t, T.felt, T.felt + 0.3)), 0.12);
    this.sketch.sign.rotation.set(0.22 - 0.5 * down, -0.2, (1 - up) * 1.4 + 0.08 * Math.sin(t * 9) * up * (1 - down));
    this.sketch.sign.visible = up > 0.001 && down < 0.999;
    this.sketch.shadeSign(lerp(1, SIGN_SHADE.floor, smooth(clamp01(down / SIGN_SHADE.by))));
    this.idle(t, { headPitch: 0.45, lean: 0.1, look: this.sketch.group.position, lookAmt: 0.6 });
    this.pieces(t, 0.3);
    const tgt = this.sketch.group.position.clone();
    const away = E.toSeat.clone().multiplyScalar(-1);
    // close on the sheet, set left of centre (the right third stays dark for the call chips)
    const c0: Cam = { pos: tgt.clone().addScaledVector(away, P ? 1.3 : 1.0).addScaledVector(E.side, P ? 0.1 : 0.3).add(V(0, 0.06, 0)), tgt: tgt.clone().addScaledVector(E.side, P ? 0.0 : 0.3).add(V(0, -0.01, 0)), fov: P ? 46 : 32, ap: 0.006 };
    // "you laughed": the reverse, from behind the sign across the table to the far masks, laughing
    const far = maskRest(INSERT_MASKS[0]).pos.clone().lerp(maskRest(INSERT_MASKS[1]).pos, 0.5);
    const signW = this.sketch.sign.getWorldPosition(new THREE.Vector3());
    // (low over the table, in front of the eighth chair so its back stays out of shot)
    const mpos = signW.clone().addScaledVector(E.toSeat, 0.2).addScaledVector(E.side, -0.35).add(V(0, 0.5, 0));
    // portrait is too narrow for the pair: hold on the whale-god's laugh alone
    const mTgt = P ? maskRest(INSERT_MASKS[0]).pos.clone().add(V(0, -0.1, 0)) : far.clone().add(V(0, -0.35, 0));
    const cM: Cam = { pos: mpos, tgt: mTgt, fov: P ? 44 : 38, ap: 0.006, focus: mpos.distanceTo(mTgt) * 0.85 };
    let cam = c0;
    if (LAUGH_INSERT && this.ft > T.laughed - CUT_LEAD && this.ft < T.felt - CUT_LEAD) cam = mixCam(cM, { ...cM, pos: cM.pos.clone().addScaledVector(away, 0.2), fov: cM.fov - 3 }, lerp(INSERT_PUSH_FROM, 1, smooth(seg(t, T.laughed, T.felt))));
    else if (LAUGH_INSERT && this.ft >= T.felt - CUT_LEAD) cam = mixCam({ ...c0, pos: c0.pos.clone().addScaledVector(away, 0.25), fov: c0.fov + 4 }, { ...c0, pos: c0.pos.clone().addScaledVector(away, 0.12).add(V(0, 0.02, 0)) }, easeInOutCubic(seg(t, T.felt, T.dumb)));
    else if (!LAUGH_INSERT) {
      // one take: ease back to the wide framing over "you laughed", then the old slow settle in to "dumb"
      const wide = mixCam({ ...c0, pos: c0.pos.clone().addScaledVector(away, 0.25), fov: c0.fov + 4 }, { ...c0, pos: c0.pos.clone().addScaledVector(away, 0.12).add(V(0, 0.02, 0)) }, easeInOutCubic(seg(t, T.felt, T.dumb)));
      cam = mixCam(c0, wide, smooth(seg(t, T.laughed - EASEL_BACK[0], T.felt + EASEL_BACK[1])));
    }
    return cam;
  }

  /** the warm key for the masks insert: in front of the laughing pair, toward the table, a little low */
  insertKey() {
    const a = maskRest(INSERT_MASKS[0]);
    const b = maskRest(INSERT_MASKS[1]);
    const mid = a.pos.clone().lerp(b.pos, 0.5);
    const fwd = a.fwd.clone().add(b.fwd).normalize();
    return { pos: mid.addScaledVector(fwd, INSERT_KEY.dist).add(V(0, INSERT_KEY.lift, 0)), color: INSERT_KEY.color, power: INSERT_KEY.power, range: INSERT_KEY.range };
  }

  masks(t: number): Partial<Record<GodId, MaskPose>> {
    const T = this.T;
    const laugh = smooth(seg(t, T.laughed - 0.1, T.laughed + 0.15)) * (1 - smooth(seg(t, T.dumb, T.ever + 0.2)));
    const out: Partial<Record<GodId, MaskPose>> = {};
    GODS.forEach((g, i) => {
      const lead = INSERT_MASKS.includes(g) ? 1 : 0.8;
      out[g] = { light: 0.2 + lead * laugh, glow: (0.3 + 0.7 * lead) * laugh, laugh: laugh * (0.85 + 0.15 * Math.sin(t * 7 + i)), shake: laugh * 0.7, peer: smooth(seg(t, T.be, T.long)) * 0.6 };
    });
    return out;
  }

  update(ctx: SectionCtx, sub: SubFrame) {
    const { cin } = ctx;
    const t = sub.t;
    const T = this.T;
    attachGodTable(this.gt, ctx);
    // cuts are decided on the frame's time, so no frame's shutter straddles a cut (no double images)
    this.ft = sub.frameT;
    const shot = this.shotAt(sub.frameT);
    if (sub.k === Math.floor(sub.n / 2)) this.hudState.shot = shot;
    // the table first (it seats the player), then the shot poses everything
    // the masks insert ("you laughed,"): a warm local key on the laughing pair so their open mouths read
    const insert = LAUGH_INSERT && shot === 's9' && this.ft > T.laughed - CUT_LEAD && this.ft < T.felt - CUT_LEAD;
    this.table(
      t,
      {
        track2: shot === 's7' ? 1 : 0.12 * seg(t, T.ai, T.ai + 0.8),
        masks: shot === 's9' ? this.masks(t) : undefined,
      },
      insert ? [this.insertKey()] : [],
    );
    const on = (k: boolean, ...objs: THREE.Object3D[]) => objs.forEach((o) => (o.visible = k));
    on(shot === 's2', this.card.group, this.apeCard.group);
    on(shot === 's6', this.statues.group, ...this.humans.map((h) => h.group));
    on(shot === 's3', this.speed.group);
    on(shot === 's7', this.einsteins.group);
    on(shot === 's8', this.vault.group, this.vault.brainGroup);
    on(shot === 's8b', this.mold.mesh);
    on(shot === 's9', this.sketch.group);
    if (shot !== 's6') for (const m of this.marble) m.set(-10, false);
    on(t >= T.andPiece && shot !== 's8', this.ai.group);
    on(shot !== 's8', this.ape.group);
    if (shot !== 's8b') this.mold.update(0, 0, false);
    if (shot !== 's1') this.rl.begin().end();
    const cam =
      shot === 's1' ? this.s1(ctx, t)
      : shot === 's2' ? this.s2(ctx, t)
      : shot === 's3' ? this.s3(ctx, t)
      : shot === 's6' ? this.s6(ctx, t)
      : shot === 's7' ? this.s7(ctx, t)
      : shot === 's8' ? this.s8(ctx, t)
      : shot === 's8b' ? this.s8b(ctx, t)
      : this.s9(ctx, t);
    // (HEAD_PURE_ON: the table's head light from this frame's pose, not the last one drawn)
    if (HEAD_PURE_ON && this.tableP?.lights?.length) {
      this.tableP.lights[0].pos = this.lp.head();
      this.gt.update(this.tableP);
    }
    // the cards and hands: a cold key from the camera side (the candles are out)
    const kd = cam.pos.clone().sub(cam.tgt).normalize().add(V(-0.3, 0.9, 0)).normalize();
    CARDS_LIGHT.set({ candleAmt: 0.05, keyDir: kd, keyCol: [1.1, 1.25, 1.8], rimCol: [0.35, 0.65, 1.6], time: t });
    // (round 9, the purity audit: the rim's direction too, the rig's default, so no frame inherits chorus 2's last one: RIM_PURE_ON)
    if (RIM_PURE_ON) CARDS_LIGHT.set({ rimDir: BRIDGE_RIM_DIR });
    const head = this.lp.head();
    this.key.position.copy(head).addScaledVector(seatSurface('new').pos.setY(0).normalize(), -0.55);
    this.key.intensity = 5 * smooth(seg(t, T.chair, T.chair + GROW_DUR));
    this.fill.position.copy(cam.pos).add(V(0, 0.6, 0));
    this.fill.intensity = shot === 's1' ? 0.4 : shot === 's9' ? 0.9 : shot === 's2' || shot === 's6' ? 0.6 : shot === 's8' ? 1.6 : 1.0;
    const sh = shake(t, 0.004, 5).add(shake(t, 0.03, 9).multiplyScalar(hit(t, T.ten, 0.18) + hit(t, T.breaks, 0.15)));
    cin.shot(cam.pos.clone().add(sh), cam.tgt, { fov: cam.fov, aperture: cam.ap, focus: cam.focus, roll: cam.roll });
    Object.assign(cin.grade, GRADE);
    cin.grade.flash = 0.08 * hit(t, T.ten, 0.12) + 0.1 * hit(t, T.breaks, 0.1);
    cin.scene.background = new THREE.Color(0x020306);
    void clamp01;
  }

  prepare(ctx: SectionCtx, t: number) {
    const T = this.T;
    this.statues.type(seg(t, T.talkin, T.flat + 0.2));
    if (this.shotAt(t) === 's9') this.sketch.paint(seg(t, T.drew, T.drew + DRAW_DUR), seg(t, T.dumb, T.dumb + REDRAW_DUR));
    void setText;
  }

  hud(ctx: SectionCtx, t: number) {
    const { cin } = ctx;
    const T = this.T;
    const c = cin.hud;
    const shot = this.shotAt(t);
    const P = cin.portrait;
    const k = P ? 1.5 : 1.25;
    // the shade over the frame's foot under the read-along's row (FOOT_SHADE), drawn first: the row is drawn over it
    const fs = this.footShade(shot, P, t);
    if (fs && fs.k > 0) {
      const g = c.createLinearGradient(0, cin.H * fs.from, 0, cin.H * fs.to);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, `rgba(0,0,0,${fs.k})`);
      c.save();
      c.fillStyle = g;
      c.fillRect(0, cin.H * fs.from, cin.W, cin.H * (1 - fs.from));
      c.restore();
    }
    if (shot === 's7') {
      // the note, top left: the original's genius died with him
      const E = BRIDGE.einstein;
      // (sweep 8: it was 14 px of dim grey for 0.7 s, and it's why the copy matters: bone, larger, from "Einstein"; it fits any language)
      c.save();
      c.textAlign = 'left';
      c.textBaseline = 'alphabetic';
      c.fillStyle = HUD.bone;
      let px = Math.round(EINSTEIN_NOTE.px * k);
      c.font = `500 ${px}px "Martian Mono"`;
      const room = cin.W - 2 * EINSTEIN_NOTE.x;
      const tw = c.measureText(E.note).width;
      if (tw > room) {
        px = Math.floor((px * room) / tw);
        c.font = `500 ${px}px "Martian Mono"`;
      }
      c.globalAlpha = smooth(seg(t, T.einstein - 0.05, T.einstein + 0.25));
      c.fillText(E.note, EINSTEIN_NOTE.x, (P ? 220 : 120) + 74 * k);
      c.restore();
    }
    if (shot === 's9') {
      const H = BRIDGE.hands;
      const good = smooth(seg(t, T.dumb + REDRAW_DUR * 0.7, T.dumb + REDRAW_DUR + 0.15));
      const tip = (pt: [number, number]) => cin.project(this.sketch.canvasToWorld(pt[0], pt[1]));
      if (good > 0.01) {
        const p = tip(FIFTH_TIP);
        callout(c, p.x, p.y, 24 * k, p.x + 110 * k, p.y - 80 * k, H.fingers(5), '', good, HUD.blue, k * 1.45);
      }
      // No. 01's call chips: HOW SOON: HARD CALL on "ever", WHERE IT ENDS: EASY CALL on "be."
      drawCalls(cin, t, T.ever, T.be);
    }
  }

  /** which FOOT_SHADE the shot at `t` takes, if any (cuts in and out with the shot) */
  footShade(shot: ShotId, P: boolean, t: number): { from: number; to: number; k: number } | null {
    if (!ROW_SHADE_ON) return null;
    if (shot === 's3' && !P && t >= this.T.to - CUT_LEAD) return FOOT_SHADE.head;
    if (shot === 's6') return P ? FOOT_SHADE.statuesP : FOOT_SHADE.statues;
    if (shot === 's8b' && !P) return FOOT_SHADE.mold;
    return null;
  }

  lyrics(ctx: SectionCtx, t: number): LyricLook {
    const P = ctx.cin.portrait;
    const shot = this.shotAt(t);
    // (round 9: the leaving line after the cut to the swap stands on the swap's anchor and rises above its block: TURN_CLEAR_ON)
    if (TURN_CLEAR_ON && SWAP_ROW_ON && t >= this.T.end) return { theme: 'night', place: P ? SWAP_LYRIC.p : SWAP_LYRIC.l };
    if (ROW_SHADE_ON) {
      // round 8: the row off the bright things (ROW_TOP, FOOT_SHADE)
      if (shot === 's7') return { theme: 'night', place: P ? ROW_TOP.einsteinP : ROW_TOP.einstein };
      if (shot === 's8b' && P) return { theme: 'night', place: ROW_TOP.moldP };
      if (shot === 's3' && !P && t >= this.T.to - CUT_LEAD) return { theme: 'night', place: SUM_LYRIC.place, scale: SUM_LYRIC.scale };
    }
    // the rap sits low in cold night serif; above the equation when it is up
    if (shot === 's3' && t < this.T.lowball - CUT_LEAD) return { theme: 'night', place: 'high' };
    if (shot === 's2') return { theme: 'night', place: 'high' };
    if (shot === 's6') return { theme: 'night', place: P ? 0.9 : 0.93, scale: 0.92 };
    if (shot === 's8') return { theme: 'night', place: 'high' };
    // (round 4: under "= 10,000x FASTER" the 16:9 row sits lower, on the dark board clear of the answer's glow: SUM_LYRIC)
    // (9:16, the head shot after the sum, "To a mind like that": the row goes to the dark over the head, HEAD_LYRIC_P)
    if (shot === 's3' && P && t >= this.T.to - CUT_LEAD) return { theme: 'night', place: HEAD_LYRIC_P };
    // (the wide only: 16:9's head shot after it keeps the row where it was)
    if (shot === 's3' && !P && t < this.T.to - CUT_LEAD) return { theme: 'night', place: SUM_LYRIC.place, scale: SUM_LYRIC.scale };
    return { theme: 'night', place: P ? 0.86 : 'low' };
  }
}

const B = new Bridge();
const section: CinemaSection = {
  setup: (ctx) => B.setup(ctx),
  prepare: (ctx, t) => B.prepare(ctx, t),
  update: (ctx, sub) => B.update(ctx, sub),
  hud: (ctx, t) => B.hud(ctx, t),
  lyrics: (ctx, t) => B.lyrics(ctx, t),
  samples: 8,
};
export default section;
