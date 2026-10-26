import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { LightPlayer } from '../../../heroes/lightplayer.ts';
import { RuledLight, AI_BOX, brackets, flashAt, pieceBox, tethers } from '../../../heroes/ay-aimove.ts';
import { Piece } from '../../../heroes/pieces.ts';
import { attachGodTable, getGodTable, GT, GODS, SEAT_ANGLE, TRACK, TRACK2, SQ, seatSurface, newChairAt, square2Pos, maskRest, type GodTable, type TableParams, type GodId, type MaskPose } from '../../../heroes/godtable.ts';
import { cardsReady, ObjectionCard, Hand, HAND_POSES, mixPose, slapMotion, CARDS_LIGHT } from '../../../heroes/cards.ts';
import { clamp01, easeInOutCubic, hit, lerp, seg, shake, smooth } from '../../../kit/anim.ts';
import { bridgeTimes, type BT } from './bridge-time.ts';
import { Speed } from './bridge-speed.ts';
import { Statues, marbleSkin } from './bridge-statues.ts';
import { Einsteins } from './bridge-einstein.ts';
import { Vault, Mold } from './bridge-vault.ts';
import { Sketch, SIXTH_TIP, FIFTH_TIP } from './bridge-hands.ts';
import { drawCalls } from './bridge-calls.ts';
import { callout, HUD } from '../../../hud.ts';
import { setText, text3d, type Text3D } from '../../../kit/text3d.ts';
import { BRIDGE } from '../copy.ts';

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
 *             verse 1, the gold-ringed ape-god hand freezes mid-point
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
/** S2: the ape-god's hand size, and how long before "Sound" it wags before it freezes */
const HAND_SCALE = 0.27;
const HAND_IN = 0.55;
/** S2/S6: where the ape-god's hand hangs, frozen mid-point over the new piece (offset from NOW) */
const HAND_AT = new THREE.Vector3(-0.3, 0.44, 0.22);
/** S6: the same hand seen from the new player's side hangs beyond the humans (offset from NOW) */
const HAND_S6 = new THREE.Vector3(-0.3, 0.52, -0.5);
/** S3–S5: the instruments' frame (in front of the pieces, toward the camera on the -z side) */
const SPEED_AT = new THREE.Vector3(0, 0, -0.42);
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
/** grade: cold, low, deep blacks */
const GRADE = { exposure: 1.0, bloom: 0.3, bloomRadius: 0.75, halation: 0.16, vignette: 0.55, aberration: 0.4, grain: 0.06, saturation: 0.8, contrast: 1.12, lift: [0.0, 0.002, 0.006] as [number, number, number] };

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
  apeHand!: Hand;
  speed!: Speed;
  statues!: Statues;
  humans: Piece[] = [];
  marble: ReturnType<typeof marbleSkin>[] = [];
  marbleHand!: Hand;
  einsteins!: Einsteins;
  plinthLabel!: Text3D;
  vault!: Vault;
  mold!: Mold;
  sketch!: Sketch;
  seatA = SEAT_ANGLE.new;
  now = TRACK[SQ.now].p.clone().setY(0);
  /** per-frame state the HUD reads (from the frame's centre sub-frame) */
  hudState = { shot: 's1' as ShotId };
  /** the output frame's time (cut decisions use it; motion uses the sub-frame time) */
  ft = 0;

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
    this.apeHand = new Hand('ape');
    ctx.group.add(this.card.group, this.apeCard.group, this.apeHand.group);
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
    this.marbleHand = new Hand('god', { tint: [0.92, 0.9, 0.86] });
    ctx.group.add(this.marbleHand.group);
    this.statues = new Statues();
    ctx.group.add(this.statues.group);
    // S7: Einstein, pasted down the bright spiral into the dark
    this.einsteins = new Einsteins(N_EINSTEIN);
    ctx.group.add(this.einsteins.group);
    this.layoutEinsteins();
    this.plinthLabel = text3d(BRIDGE.einstein.plinth, { font: 'monoMed', size: 0.022, color: new THREE.Color(0.75, 0.86, 1.3), intensity: 1.3, letterSpacing: 0.2 });
    ctx.group.add(this.plinthLabel);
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
    const chair = easeInOutCubic(seg(t, T.pulls, T.pulls + CHAIR_DUR));
    const head = this.lp.head();
    const p: TableParams = {
      t,
      ...HALL,
      newChair: chair,
      // the chair's edge light flares while it slides in from the dark, then settles low
      newChairGlow: chair * CHAIR_GLOW + 0.5 * Math.sin(Math.PI * Math.min(1, chair)),
      plates: { new: smooth(seg(t, T.ai, T.ai + 0.6)) },
      smoke: 1 - 0.7 * seg(t, T.start, T.no1),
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
    // sit the player on the chair (it rides the chair while it slides in)
    const s = chair >= 1 ? seatSurface('new') : newChairAt(chair);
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
    const a: Cam = { pos: this.now.clone().addScaledVector(toSeat, -0.9).addScaledVector(side, 0.3).add(V(0, 0.42, 0)), tgt: look.clone().add(V(0, -0.15, 0)), fov: P ? 50 : 32, ap: 0.02 };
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

  // ---------------------------------------------------------------- S2: the inventory card, and the ape-god's hand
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
    // "Sound like mine?": the ape's own card from verse 1 beside its piece; the gold-ringed hand freezes
    const apeRest = { pos: this.now.clone().add(APE_AT).add(V(P2 ? -0.22 : -0.3, 0, -0.26)), yaw: Math.PI - 0.32 };
    const ar = smooth(seg(t, T.sound - 0.35, T.sound + 0.1));
    this.apeCard.group.scale.setScalar(CARD_SCALE);
    this.apeCard.set({ pos: apeRest.pos, yaw: apeRest.yaw, tiltX: Math.PI / 2 * 0.9 * ar, lift: 0.75 * ar, rows: 4, dim: 0.15 });
    this.apeCard.group.visible = ar > 0.001;
    // the hand: reaches in pointing at the new piece, wagging ... and stops dead on "Sound"
    const freeze = T.sound;
    const tt = Math.min(t, freeze);
    const inA = smooth(seg(t, T.sound - HAND_IN - 0.5, T.sound - HAND_IN + 0.1));
    const wag = Math.sin(tt * 13) * 0.12 * (t < freeze ? 1 : 0) + Math.sin(freeze * 13) * 0.12 * (t >= freeze ? 1 : 0);
    const hp = this.now.clone().add(V(-0.75, 0.6, 0.55)).lerp(HAND_AT.clone().add(this.now), inA);
    this.apeHand.group.position.copy(hp);
    this.apeHand.group.rotation.set(-0.42, Math.PI + 0.95 + wag, 0);
    this.apeHand.group.scale.setScalar(HAND_SCALE);
    this.apeHand.set({ pose: mixPose(HAND_POSES.rest, HAND_POSES.point, 0.85), time: tt });
    this.apeHand.group.visible = inA > 0.001;
    // camera: from across the board (the player looming behind the pieces); widen a touch for the hand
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
    // "To a mind like that": the instruments fold away into the board and we push toward the player's head
    const away = easeInOutCubic(seg(t, T.to - 0.05, T.to + 0.45));
    this.speed.group.scale.setScalar(Math.max(0.001, 1 - away));
    this.speed.group.position.copy(this.now).add(SPEED_AT).add(V(0, -0.3 * away, 0));
    this.speed.group.visible = away < 0.999;
    const an = this.speed.anchors();
    const close = (p: THREE.Vector3, dx: number): Cam => ({ pos: p.clone().add(V(dx, 0.02, P ? -1.3 : -0.95)), tgt: p.clone().add(V(0, -0.07, 0)), fov: P ? 44 : 30, ap: 0.007 });
    const eqC = this.now.clone().add(SPEED_AT).add(V(0, 0.78, 0));
    const wide: Cam = { pos: eqC.clone().add(V(0, 0.04, P ? -2.9 : -2.25)), tgt: eqC.clone().add(V(0, P ? 0.0 : -0.04, 0)), fov: P ? 46 : 34, ap: 0.005 };
    const head = this.lp.head();
    const toward = head.clone().sub(wide.pos).normalize();
    const up: Cam = { pos: head.clone().addScaledVector(toward, -1.15).add(V(0, 0.1, 0)), tgt: head.clone().add(V(0, -0.08, 0)), fov: P ? 44 : 30, ap: 0.012, focus: 1.15 };
    let cam = mixCam(close(an.chip, 0.04), close(an.chip, -0.02), seg(t, T.and, T.fast));
    if (t > T.fast - 0.15) cam = mixCam(cam, close(an.neuron, 0.02), easeInOutCubic(seg(t, T.fast - 0.15, T.fast + 0.45)));
    if (t > T.lowball - 0.1) cam = mixCam(cam, wide, easeInOutCubic(seg(t, T.lowball - 0.1, T.lowball + 0.55)));
    if (t > T.to - 0.05) cam = mixCam({ ...cam, focus: cam.pos.distanceTo(cam.tgt) }, up, easeInOutCubic(seg(t, T.to - 0.05, T.were - 0.06)));
    return cam;
  }

  // ---------------------------------------------------------------- S6: statues, one word an hour
  /** the gold-ringed hand as S2 left it: frozen mid-point over the board */
  frozenHand(h: Hand, t: number, opacity: number, s6 = false) {
    const T = this.T;
    h.group.position.copy(this.now).add(s6 ? HAND_S6 : HAND_AT);
    if (s6) h.group.rotation.set(-0.55, 0.45, 0);
    else h.group.rotation.set(-0.42, Math.PI + 0.95 + Math.sin(T.sound * 13) * 0.12, 0);
    h.group.scale.setScalar(HAND_SCALE);
    h.set({ pose: mixPose(HAND_POSES.rest, HAND_POSES.point, 0.85), time: Math.min(t, T.sound), opacity });
    h.group.visible = opacity > 0.001;
  }

  s6(ctx: SectionCtx, t: number): Cam {
    const T = this.T;
    const P = ctx.cin.portrait;
    this.idle(t, { headPitch: 0.55, lean: 0.14 });
    this.pieces(t, 0.35);
    // the humans and the hand turn to marble from the base up
    const fr = smooth(seg(t, T.were - 0.05, T.were + FREEZE_DUR));
    const front = GT.tileY - 0.02 + fr * 0.5;
    for (const m of this.marble) m.set(front, true);
    this.humans.forEach((h, i) => {
      h.group.visible = true;
      h.group.rotation.y = i === 0 ? 0.9 : -2.4;
      h.update({ evolve: 1, time: Math.min(t, T.were), holding: i === 0 ? 'tools' : 'none' });
    });
    this.ape.group.rotation.y = -0.6;
    const hm = smooth(seg(t, T.were + 0.1, T.were + FREEZE_DUR + 0.15));
    this.frozenHand(this.apeHand, t, 1 - hm, true);
    this.frozenHand(this.marbleHand, t, hm, true);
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
    const shown = this.einsteins.update(t, 1);
    this.hudCount = shown;
    // the first bust's plinth carries the name
    const s0 = this.einsteins.spots[0];
    this.plinthLabel.position.copy(s0.pos).add(V(0, 0.07, 0)).add(V(Math.sin(s0.yaw), 0, Math.cos(s0.yaw)).multiplyScalar(0.085));
    this.plinthLabel.rotation.y = s0.yaw;
    this.plinthLabel.visible = t >= s0.t0;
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
  hudCount = 0;

  // ---------------------------------------------------------------- S8: the vault, then the mold
  s8(ctx: SectionCtx, t: number): Cam {
    const T = this.T;
    const P = ctx.cin.portrait;
    this.idle(t);
    this.vault.update(t, T.bigger, 1);
    const brain = this.vault.brain.getWorldPosition(new THREE.Vector3());
    // the brain sharp in the foreground (left of centre), the racks rising behind it to the far side
    const c0: Cam = { pos: brain.clone().add(V(-0.16, 0.2, P ? -0.9 : -0.62)), tgt: brain.clone().add(V(0.1, -0.05, 0.5)), fov: P ? 50 : 34, ap: 0.004, focus: P ? 0.92 : 0.66 };
    const c1: Cam = { pos: brain.clone().add(V(-0.2, 0.28, P ? -1.15 : -0.84)), tgt: brain.clone().add(V(0.18, 0.03, 1.2)), fov: P ? 50 : 34, ap: 0.004, focus: P ? 1.15 : 0.86 };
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
    if (this.ft > T.laughed - CUT_LEAD && this.ft < T.felt - CUT_LEAD) cam = mixCam(cM, { ...cM, pos: cM.pos.clone().addScaledVector(away, 0.2), fov: cM.fov - 3 }, lerp(INSERT_PUSH_FROM, 1, smooth(seg(t, T.laughed, T.felt))));
    else if (this.ft >= T.felt - CUT_LEAD) cam = mixCam({ ...c0, pos: c0.pos.clone().addScaledVector(away, 0.25), fov: c0.fov + 4 }, { ...c0, pos: c0.pos.clone().addScaledVector(away, 0.12).add(V(0, 0.02, 0)) }, easeInOutCubic(seg(t, T.felt, T.dumb)));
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
    const insert = shot === 's9' && this.ft > T.laughed - CUT_LEAD && this.ft < T.felt - CUT_LEAD;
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
    on(shot === 's2' || shot === 's6', this.apeHand.group);
    on(shot === 's6', this.marbleHand.group, this.statues.group, ...this.humans.map((h) => h.group));
    on(shot === 's3', this.speed.group);
    on(shot === 's7', this.einsteins.group, this.plinthLabel);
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
    // the cards and hands: a cold key from the camera side (the candles are out)
    const kd = cam.pos.clone().sub(cam.tgt).normalize().add(V(-0.3, 0.9, 0)).normalize();
    CARDS_LIGHT.set({ candleAmt: 0.05, keyDir: kd, keyCol: [1.1, 1.25, 1.8], rimCol: [0.35, 0.65, 1.6], time: t });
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
    if (shot === 's1') {
      const a = smooth(seg(t, T.up, T.up + 0.3)) * (1 - smooth(seg(t, T.andPiece - 0.25, T.andPiece - CUT_LEAD)));
      if (a > 0.01) {
        const h = cin.project(this.lp.head());
        const B2 = BRIDGE.player;
        // portrait: the label hangs up and to the left (the frame is narrow); landscape: up and right
        callout(c, h.x, h.y, 70 * k, h.x + (P ? -120 : 230) * k, h.y - (P ? 150 : 110) * k, B2.label, B2.value, a, HUD.blue, k * (P ? 1.25 : 1.55));
      }
    }
    if (shot === 's8b') {
      const M = BRIDGE.memory;
      const a = smooth(seg(t, T.upgrades + 0.1, T.upgrades + 0.35)) * (1 - smooth(seg(t, T.breaks - 0.15, T.breaks)));
      if (a > 0.01) {
        const h = cin.project(this.lp.head());
        callout(c, h.x, h.y, 64 * k, h.x + (P ? -110 : 260) * k, h.y - (P ? 150 : 120) * k, M.edit, M.editValue, a, HUD.blue, k * (P ? 1.15 : 1.3));
      }
      const b = smooth(seg(t, T.own - 0.1, T.own + 0.15)) * (1 - smooth(seg(t, T.breaks + 0.05, T.breaks + 0.25)));
      if (b > 0.01) {
        const chest = this.lp.group.localToWorld(new THREE.Vector3(0.12, 0.38, 0.12));
        const m = cin.project(chest);
        callout(c, m.x, m.y, 40 * k, m.x - (P ? 150 : 260) * k, m.y + 70 * k, M.mold, M.moldValue, b, HUD.bone, k * 1.3);
      }
    }
    if (shot === 's7') {
      // the counter and the caption, top left
      const E = BRIDGE.einstein;
      const a = smooth(seg(t, T.copy + PASTE_LEAD - 0.05, T.copy + PASTE_LEAD + 0.15));
      c.save();
      c.globalAlpha = a;
      c.textAlign = 'left';
      c.textBaseline = 'alphabetic';
      c.fillStyle = HUD.blue;
      c.font = `500 ${Math.round(14 * k)}px "Martian Mono"`;
      c.fillText(E.caption, 96, P ? 220 : 120);
      c.fillStyle = HUD.bone;
      c.font = `500 ${Math.round(30 * k)}px "Martian Mono"`;
      c.fillText(E.count(this.hudCount), 96, (P ? 220 : 120) + 44 * k);
      c.fillStyle = HUD.dim;
      c.font = `400 ${Math.round(11 * k)}px "Martian Mono"`;
      c.globalAlpha = a * smooth(seg(t, T.never - 0.1, T.never + 0.3));
      c.fillText(E.note, 96, (P ? 220 : 120) + 74 * k);
      c.restore();
    }
    if (shot === 's9') {
      const H = BRIDGE.hands;
      const bad = smooth(seg(t, T.six, T.six + 0.25)) * (1 - smooth(seg(t, T.dumb, T.dumb + 0.3)));
      const good = smooth(seg(t, T.dumb + REDRAW_DUR * 0.7, T.dumb + REDRAW_DUR + 0.15));
      const tip = (pt: [number, number]) => cin.project(this.sketch.canvasToWorld(pt[0], pt[1]));
      const onSheet = !(t > T.laughed - CUT_LEAD && t < T.felt - CUT_LEAD);
      if (bad > 0.01 && onSheet) {
        const p = tip(SIXTH_TIP);
        callout(c, p.x, p.y, 24 * k, p.x + 110 * k, p.y - 80 * k, H.fingers(6), '', bad, HUD.red, k * 1.45);
      }
      if (good > 0.01) {
        const p = tip(FIFTH_TIP);
        callout(c, p.x, p.y, 24 * k, p.x + 110 * k, p.y - 80 * k, H.fingers(5), '', good, HUD.blue, k * 1.45);
      }
      // No. 01's call chips: HOW SOON: HARD CALL on "ever", WHERE IT ENDS: EASY CALL on "be."
      drawCalls(cin, t, T.ever, T.be);
    }
  }

  lyrics(ctx: SectionCtx, t: number): LyricLook {
    const P = ctx.cin.portrait;
    const shot = this.shotAt(t);
    // the rap sits low in cold night serif; above the equation when it is up
    if (shot === 's3' && t < this.T.lowball - 0.1) return { theme: 'night', place: 'high' };
    if (shot === 's2') return { theme: 'night', place: 'high' };
    if (shot === 's6') return { theme: 'night', place: P ? 0.9 : 0.93, scale: 0.92 };
    if (shot === 's8') return { theme: 'night', place: 'high' };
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
