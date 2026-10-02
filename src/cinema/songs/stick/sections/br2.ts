import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, lerp, clamp01, hash, hit, shake, easeInOutCubic, easeOutBack } from '../../../kit/anim.ts';
import { setText as setText3d } from '../../../kit/text3d.ts';
import { Thread, Glints, Hands, Fans, SIG, cargoShip, clayStamp, signalsReady, AnatomyFigure, type Pulse, type PaperPiece } from '../../../heroes/ps-signals.ts';
import { codexReady, CODEX, type CodexCard } from '../../../heroes/ps-codex.ts';
import { StickSet, arriveAt, type StickSpec } from '../../../heroes/ps-stick.ts';
import { type LatticeLines, SegBuilder, LatticeLines as LL } from '../../../heroes/ps-lattice.ts';
import { slam, InkPrint, inkMotion } from '../../../heroes/hc-stamp.ts';
import { Silhouette } from '../../../heroes/hc-silhouette.ts';
import { artReady } from '../../../heroes/hc-art.ts';
import { VOICES, VOICES_ON_PAPER } from '../look.ts';
import { BR2 } from '../copy.ts';
import { PS } from '../palette.ts';
import { br2Times, type Br2Times } from './br2-time.ts';
import { DiagramStage, STAGE } from './br1-stage.ts';
import { envelopeCard, chainCard, postCard, botBrain, walletCard, docCard, tagCard, followerType, POST } from './br2-cards.ts';

/**
 * BRIDGE 2 · 181.3–204.9 · builder E. Storyboard: docs/storyboard-08.md (BRIDGE 2).
 * Book: Ch. 6, "no hands" (@Truth_Terminal, "that already happened", eager
 * helpers), "not stuck in a computer any more than you're stuck in a brain"
 * (the email that ships cargo, the phone call), "where it would hit" (biology,
 * the brain, "maybe, maybe not").
 *
 * The lookout's answer, drawn the codex way on the diagram stage (br1-stage.ts):
 * the signal that made the figure stand runs on out of his fingertip and
 * across the world, a warm thread of light (a HUMAN signal is fire-gold; the
 * AI's own reach is lattice blue).
 *
 * Shots (frame time; every hit keyed to a sung word, br2-time.ts):
 *   A  → ships      the standing figure points; the pulse runs down his arm and out of
 *                   his fingertip as a cable across the floor and onto the world map, to
 *                   the ENVELOPE at the Gulf coast, which inks itself on "email"   "An email"
 *   B  → a          the route lights from the Gulf across the Atlantic; the paper cargo
 *                   ship sails it from "cargo"                                    "ships the cargo."
 *   C  → An²        a phone line: CALL → ORDER → LAUNCH cards ink themselves on "phone",
 *                   "fires", "missile" (sober: a missile in its frame, nothing fired)
 *   D  → Official   the AI's POST pops up (a lattice-brain avatar, "I'd like money to rent
 *                   my own computer."); A RICH INVESTOR (a faceless black-paper silhouette)
 *                   on "rich"; coins arc into ITS WALLET, which counts to $50,000 on "fifty
 *                   thousand"
 *   E  → There      "Official.": the DOCUMENTED · 2024 card (@Truth_Terminal, small); the
 *                   clay stamp lands ALREADY HAPPENED on the choir's "happened"
 *   F  → And²       up over the world: paper hands pop up everywhere, each holding a coin,
 *                   a lattice line from the AI to each; then cheering fans round the post,
 *                   250,000 FOLLOWERS
 *   G  → end        the knowledge map: the figure lit in three bands (PHYSICS bright at
 *                   his feet, BIOLOGY dim, THE BRAIN dark); one ruled line of light goes
 *                   straight into the dark on "hits"; "maybe, maybe not (we don't know
 *                   these rules)"
 * Words: copy.ts BR2. Edit map: ../EDIT.md (E · BR1 + BR2).
 */

// ---------------------------------------------------------------- tweakables
/** A: the pulse leaves the fingertip this long before "email"; the cable takes CABLE_DUR to reach the envelope */
const CABLE_LEAD = 0.3;
const CABLE_DUR = 0.55;
/** B: the route draws from "ships" over ROUTE_DUR; the ship sails from "cargo" for SHIP_DUR */
const ROUTE_DUR = 1.25;
const SHIP_DUR = 2.6;
/** B: where along the route the ship starts and stops (0..1) */
const SHIP_FROM = 0.07;
const SHIP_TO = 0.6;
/** C: each chain card inks itself this long after the line reaches it (s) */
const CHAIN_INK = 0.22;
/** D: the post pops up this long before "AI"; the investor on "rich" + INVESTOR_LAG */
const POST_LEAD = 0.25;
const INVESTOR_LAG = 0.0;
/** D: coins leave the investor from "sent"; the counter rolls from "fifty" to the end of "thousand" */
const COINS = 14;
/** E: the stamp lands on "happened" + STAMP_LAG */
const STAMP_LAG = 0.0;
/** F: the hands pop up between "hands" and the end of "everywhere"; fans between "cheering" and "free" */
const HAND_N = 34;
/** F: how tall a hand stands (m) */
const HAND_SIZE = 0.3;
const FAN_N = 26;
/** G: the line arrives in the dark on "hits" + LINE_LAG, travelling LINE_DUR */
const LINE_LAG = 0.05;
const LINE_DUR = 0.5;
/** E: the document lies back this much (rad) so the stamp comes down onto it */
const DOC_TILT = -1.05;
/** G: region light (paper brightness) for the knowledge map */
const REGIONS = { body: 0.5, head: 0.14 };
/** the warm light that travels with the head of the signal (lights the paper it passes) */
const SIGNAL_LIGHT = 0.3;
/** G: tag size (× the tag's drawing) */
const K_TAG = 2.7;
/** grade */
const GRADE = { exposure: 1.0, vignette: 0.5, bloom: 0.4 };

/** places on the map (lon, lat) */
const PLACE = {
  veracruz: [-96.1, 19.2] as [number, number],
  route: [
    [-96.1, 19.2], [-92.5, 22.6], [-86, 24.0], [-81, 24.2], [-79.6, 26.2], [-72, 31.5], [-55, 38.5], [-35, 43.8], [-16, 47.2], [-6, 48.8], [0, 50.0], [2.6, 51.2], [4.1, 51.9],
  ] as [number, number][],
  chain: [[-38, -12], [-24, -12], [-10, -12]] as [number, number][],
  post: [62, -21] as [number, number],
  investor: [84, -21.5] as [number, number],
  wallet: [43, -34] as [number, number],
  doc: [64, -44] as [number, number],
};
/** cities where hands pop up ("everywhere"), lon/lat */
const CITIES: [number, number][] = [
  [-74, 40.7], [-87.6, 41.9], [-118.2, 34], [-99.1, 19.4], [-122.4, 37.8], [-79.4, 43.7], [-46.6, -23.5], [-58.4, -34.6], [-77, -12], [-74.1, 4.7], [-0.1, 51.5], [2.35, 48.85],
  [13.4, 52.5], [-3.7, 40.4], [12.5, 41.9], [37.6, 55.75], [31.2, 30], [3.4, 6.5], [36.8, -1.3], [28, -26.2], [18.4, -33.9], [46.7, 24.7], [55.3, 25.2], [72.9, 19.1],
  [77.2, 28.6], [88.4, 22.6], [90.4, 23.8], [100.5, 13.75], [106.8, -6.2], [103.8, 1.35], [116.4, 39.9], [121.5, 31.2], [139.7, 35.7], [126.98, 37.57], [151.2, -33.9], [144.96, -37.8],
];

// ---------------------------------------------------------------- state
type Shot = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G';
let T: Br2Times;
interface World {
  st: DiagramStage;
  fig: AnatomyFigure;
  cable: Thread;
  route: Thread;
  phone: Thread;
  ship: PaperPiece;
  envelope: CodexCard;
  chain: CodexCard[];
  post: CodexCard;
  brain: LatticeLines;
  investor: Silhouette;
  investorTag: CodexCard;
  wallet: { card: CodexCard; amount: ReturnType<typeof walletCard>['amount'] };
  followers: ReturnType<typeof followerType>;
  doc: CodexCard;
  stamp: THREE.Group;
  print: InkPrint;
  coins: THREE.InstancedMesh;
  hands: Hands;
  reach: LatticeLines;
  fans: Fans;
  glints: Glints;
  signal: THREE.PointLight;
  kTags: CodexCard[];
  kTitle: CodexCard;
  kCaption: CodexCard;
  sticks: StickSet;
  pointAt: THREE.Vector3;
  finger: THREE.Vector3;
  handPos: THREE.Vector3[];
  handT: number[];
  fanPos: THREE.Vector3[];
}
let W: World;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const ll = (p: [number, number], y = 0) => W.st.map.ll(p[0], p[1], y);

const shotAt = (t: number): Shot =>
  t < T.ships - 0.05 ? 'A' : t < T.a - 0.12 ? 'B' : t < T.an2 - 0.2 ? 'C' : t < T.official - 0.12 ? 'D' : t < T.there - 0.25 ? 'E' : t < T.and2 - 0.12 ? 'F' : 'G';

/** the arm pulse: it reaches the fingertip at cableT0() */
const cableT0 = () => T.email - CABLE_LEAD;
const armPulse = (): Pulse => ({ t0: cableT0() - (AnatomyFigure.fingerTime({ t0: 0, branches: 'arm' }) - 0), branches: 'arm' });
const cableHead = (t: number) => clamp01((t - cableT0()) / CABLE_DUR);
const envInkT = () => cableT0() + CABLE_DUR;
const routeHead = (t: number) => clamp01((t - T.ships) / ROUTE_DUR);
const shipU = (t: number) => SHIP_FROM + (1 - Math.pow(1 - clamp01((t - T.cargo + 0.15) / SHIP_DUR), 2)) * (SHIP_TO - SHIP_FROM);
/** the phone line reaches card k at these times (on its word) */
const chainT = (k: number) => [T.phone, T.fires, T.missile][k];
const phoneHead = (t: number) => {
  // the line reaches card 0 on "phone", card 1 on "fires", card 2 on "missile" (stops in between)
  const stops = [0.42, 0.71, 1.0];
  const t0 = T.a - 0.1;
  if (t < t0) return 0;
  if (t < chainT(0)) return lerp(0, stops[0], smooth((t - t0) / (chainT(0) - t0)));
  if (t < chainT(1)) return lerp(stops[0], stops[1], smooth((t - chainT(0)) / (chainT(1) - chainT(0))));
  if (t < chainT(2)) return lerp(stops[1], stops[2], smooth((t - chainT(1)) / (chainT(2) - chainT(1))));
  return 1;
};
const postUp = (t: number) => easeOutBack(clamp01((t - (T.ai - POST_LEAD)) / 0.45), 1.2);
const investorUp = (t: number) => easeOutBack(clamp01((t - (T.rich + INVESTOR_LAG - 0.15)) / 0.4), 1.4);
const walletUp = (t: number) => easeOutBack(clamp01((t - (T.he - 0.35)) / 0.4), 1.3);
const docUp = (t: number) => easeOutBack(clamp01((t - (T.official - 0.25)) / 0.4), 1.2);
const stampT = () => T.happened + STAMP_LAG;
const amountAt = (t: number) => {
  const u = smooth(clamp01((t - T.fifty) / (T.thousandEnd - T.fifty)));
  return Math.round((u * BR2.wallet.final) / 50) * 50;
};

// ---------------------------------------------------------------- cameras
interface Cam {
  pos: THREE.Vector3;
  tgt: THREE.Vector3;
  fov: number;
  ap: number;
  focus?: number;
}
function camFor(ctx: SectionCtx, s: Shot, t: number): Cam {
  const P = ctx.cin.portrait;
  if (s === 'A') {
    // from br1's last framing (the standing figure) along the cable to the envelope
    const u = easeInOutCubic(seg(t, T.t0 + 0.1, envInkT() + 0.15));
    const env = ll(PLACE.veracruz, 0.06);
    const p0 = P ? V(1.25, 1.1, 3.6) : V(1.5, 1.15, 2.7);
    const t0 = P ? V(0.25, 0.9, 0) : V(0.55, 0.85, 0);
    const p1 = env.clone().add(P ? V(-0.32, 0.22, 0.62) : V(-0.42, 0.2, 0.5));
    const tgt = t0.clone().lerp(env, u);
    const pos = p0.clone().lerp(p1, u);
    pos.y += Math.sin(Math.PI * u) * 0.25;
    return { pos, tgt, fov: lerp(P ? 42 : 32, P ? 44 : 34, u), ap: lerp(0.012, 0.006, u) };
  }
  if (s === 'B') {
    // over the envelope as the route lights, then chasing the ship east, low over the Atlantic
    const u = smooth(seg(t, T.ships - 0.05, T.cargo + 0.6));
    const env = ll(PLACE.veracruz, 0.0);
    const su = Math.max(0.01, shipU(t));
    const ship = W.route.at(su);
    const ahead = W.route.at(Math.min(1, su + 0.3));
    const dir = ahead.clone().sub(ship).setY(0).normalize();
    const chase = ship.clone().addScaledVector(dir, P ? -0.55 : -0.48).add(V(0.14, P ? 0.3 : 0.22, 0.22));
    const pos = env.clone().add(P ? V(-0.4, 0.5, 0.75) : V(-0.38, 0.42, 0.6)).lerp(chase, u);
    const tgt = env.clone().add(V(0.25, 0, -0.1)).lerp(ship.clone().lerp(ahead, 0.35), u);
    return { pos, tgt, fov: P ? 50 : 36, ap: 0.0035, focus: pos.distanceTo(ship) };
  }
  if (s === 'C') {
    // a lateral track along CALL → ORDER → LAUNCH (front, a little low)
    const u = smooth(seg(t, T.a - 0.2, T.missileEnd + 0.2));
    const a = ll(PLACE.chain[0], 0.09);
    const b = ll(PLACE.chain[2], 0.09);
    const tgt = a.clone().lerp(b, lerp(0.15, 0.85, u));
    const pos = tgt.clone().add(P ? V(-0.05, 0.08, 0.7) : V(-0.1, 0.05, 0.5));
    return { pos, tgt, fov: P ? 50 : 38, ap: 0.006 };
  }
  if (s === 'D') {
    // close on the post's avatar as it rises, pulling back to post + investor + wallet
    const u = easeInOutCubic(seg(t, T.an2 - 0.2, T.rich + 0.5));
    const v = easeInOutCubic(seg(t, T.he - 0.4, T.fifty + 0.2));
    const post = ll(PLACE.post, 0.25);
    const pos0 = post.clone().add(P ? V(-0.1, 0.03, 0.85) : V(-0.14, 0.03, 0.62));
    const pos1 = post.clone().add(P ? V(0.1, 0.1, 1.9) : V(0.12, 0.08, 1.25));
    const pos2 = post.clone().add(P ? V(0.0, 0.18, 2.1) : V(0.02, 0.14, 1.4));
    const tgt0 = post.clone().add(V(-0.06, 0.02, 0));
    const tgt1 = post.clone().add(V(P ? 0.1 : 0.12, -0.02, 0));
    const tgt2 = post.clone().add(V(P ? 0.02 : 0.03, -0.07, 0.1));
    return { pos: pos0.lerp(pos1, u).lerp(pos2, v), tgt: tgt0.lerp(tgt1, u).lerp(tgt2, v), fov: P ? 48 : 34, ap: 0.006 };
  }
  if (s === 'E') {
    // looking down onto the document as it lies back; the stamp lands; a small kick
    const doc = W.doc.world(0, 18);
    const nrm = new THREE.Vector3(0, 0, 1).applyQuaternion(W.doc.root.quaternion).normalize();
    const u = smooth(seg(t, T.official - 0.15, T.there));
    const pos = doc.clone().addScaledVector(nrm, P ? 0.72 : 0.5).add(V(0, 0.05, 0.12)).addScaledVector(nrm, -0.06 * u);
    const k = hit(t, stampT(), 0.12);
    pos.add(shake(t, 0.006 * k, 3));
    return { pos, tgt: doc.clone().add(V(0, P ? -0.06 : -0.045, 0)), fov: P ? 46 : 36, ap: 0.005 };
  }
  if (s === 'F') {
    // up over the world for "everywhere", then down onto the post and its fans
    const up = easeInOutCubic(seg(t, T.there - 0.25, T.hire + 0.2));
    const down = easeInOutCubic(seg(t, T.everywhereEnd - 0.3, T.fans));
    const centre = W.st.map.centre.clone().add(V(0.2, 0, 0.1));
    const high = P ? V(centre.x + 0.1, 3.4, centre.z + 3.0) : V(centre.x - 0.2, 2.1, centre.z + 2.35);
    const doc = W.doc.world(0, 18);
    const start = camFor(ctx, 'E', T.there - 0.26).pos;
    const post = ll(PLACE.post, 0.18);
    const fansCam = post.clone().add(P ? V(0.05, 0.5, 1.5) : V(0.05, 0.36, 1.1));
    let pos = start.clone().lerp(high, up);
    let tgt = doc.clone().lerp(centre, up);
    pos = pos.lerp(fansCam, down);
    tgt = tgt.lerp(post, down);
    return { pos, tgt, fov: lerp(P ? 46 : 36, P ? 52 : 40, up * (1 - down)), ap: lerp(0.005, 0.003, up * (1 - down)) };
  }
  // G: the knowledge map: the figure and its tags from the front, the page behind; a slow push
  const u = smooth(seg(t, T.and2 - 0.12, T.t1));
  const pos = P ? V(0.55, 1.05, 4.4).lerp(V(0.45, 1.15, 3.9), u) : V(0.75, 1.0, 3.5).lerp(V(0.65, 1.1, 3.0), u);
  const tgt = P ? V(0.1, 1.0, 0).lerp(V(0.1, 1.08, 0), u) : V(0.2, 0.98, 0).lerp(V(0.25, 1.05, 0), u);
  return { pos, tgt, fov: P ? 46 : 34, ap: 0.008 };
}

// ---------------------------------------------------------------- the section
const section: CinemaSection = {
  async setup(ctx) {
    T = br2Times(ctx);
    const cin = ctx.cin;
    await Promise.all([signalsReady(), codexReady(), artReady()]);
    const st = new DiagramStage(cin);
    ctx.group.add(st.group);
    W = { st } as World;
    const fig = st.fig;
    W.fig = fig;
    // where he points (the floor just short of the map) and his fingertip there
    W.pointAt = V(1.15, 0.0, 0.32);
    fig.update({ t: T.email, stand: 1, point: W.pointAt, pointAmt: 1 });
    W.finger = fig.finger();
    // ---- A: the cable: fingertip → floor → across the map's Pacific edge → the envelope
    const env = ll(PLACE.veracruz, 0.0);
    const f = W.finger;
    const cablePts = [
      f.clone(),
      f.clone().lerp(W.pointAt, 0.55).add(V(0, -0.05, 0)),
      W.pointAt.clone().setY(0.004),
      V(STAGE.map.centre.x - STAGE.map.w / 2 - 0.1, 0.004, 0.36),
      ll([-120, 22], 0.004),
      env.clone().add(V(-0.06, 0.004, 0.03)),
      env.clone().add(V(-0.012, 0.03, 0.005)),
    ];
    W.cable = new Thread(cin, cablePts, { radius: 0.0028, color: SIG.gold, intensity: 1.2 });
    ctx.group.add(W.cable.mesh);
    W.envelope = envelopeCard(cin);
    ctx.group.add(W.envelope.root);
    // ---- B: the sea route and the ship
    W.route = new Thread(cin, W.st.map.route(PLACE.route, 0.0035), { radius: 0.0022, color: SIG.gold, intensity: 1.0, dash: 0.02 });
    ctx.group.add(W.route.mesh);
    W.ship = cargoShip(cin, 0.17);
    ctx.group.add(W.ship.root);
    // ---- C: the phone line and its cards
    const c0 = ll(PLACE.chain[0], 0.0035);
    const c1 = ll(PLACE.chain[1], 0.0035);
    const c2 = ll(PLACE.chain[2], 0.0035);
    W.phone = new Thread(cin, [env.clone().add(V(0.02, 0.0035, 0.02)), ll([-70, 6], 0.0035), ll([-52, -8], 0.0035), c0, c1, c2], { radius: 0.0022, color: SIG.gold, intensity: 1.1, straight: false });
    ctx.group.add(W.phone.mesh);
    W.chain = [0, 1, 2].map((k) => {
      const c = chainCard(cin, k);
      ctx.group.add(c.root);
      return c;
    });
    // ---- D: the post, its lattice avatar, the investor, the wallet, the coins
    W.post = postCard(cin);
    ctx.group.add(W.post.root);
    W.brain = botBrain(cin, POST.avatarR * 0.01 * 0.78);
    W.post.piece.parts.card.add(W.brain.mesh);
    W.brain.mesh.position.set(POST.avatar[0] * 0.01, POST.avatar[1] * 0.01, 0.006);
    W.followers = followerType();
    W.followers.position.set(-0.12, 0.31, 0.004);
    W.post.piece.parts.card.add(W.followers);
    W.investor = new Silhouette({ kind: 'man', figure: 'full', mode: 'standee', height: 0.34, hat: true, facing: -1, env: cin.envMap, seed: 8 });
    ctx.group.add(W.investor.root);
    W.investorTag = tagCard(cin, BR2.investor, { band: CODEX.white, size: 4.6, seed: 261 });
    ctx.group.add(W.investorTag.root);
    W.wallet = walletCard(cin);
    ctx.group.add(W.wallet.card.root);
    const coinMat = new THREE.MeshStandardMaterial({ color: PS.maize, metalness: 0.6, roughness: 0.35 });
    coinMat.envMap = cin.envMap;
    coinMat.envMapIntensity = 0.6;
    W.coins = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.012, 0.012, 0.0025, 24), coinMat, COINS);
    W.coins.castShadow = true;
    W.coins.frustumCulled = false;
    ctx.group.add(W.coins);
    // ---- E: the document and the stamp
    W.doc = docCard(cin);
    ctx.group.add(W.doc.root);
    W.stamp = clayStamp(cin, 0.27, 0.1);
    ctx.group.add(W.stamp);
    W.print = new InkPrint(cin as never, BR2.stamp, { w: 0.27, h: 0.1, seed: 5, color: 0xb01e14 });
    W.doc.piece.parts.card.add(W.print.mesh);
    W.print.mesh.position.set(0, 0.17, 0.0045);
    W.print.mesh.rotation.z = 0.06;
    // ---- F: hands everywhere, the AI's reach to each, the fans
    W.hands = new Hands(cin, HAND_N, HAND_SIZE);
    ctx.group.add(W.hands.group);
    W.handPos = CITIES.slice(0, HAND_N).map((c) => ll(c, 0.002));
    W.handT = W.handPos.map((_, i) => lerp(T.hands - 0.1, T.everywhereEnd - 0.25, Math.pow(hash(i * 3.7 + 1), 0.8)));
    const reachB = new SegBuilder();
    const avatar = () => ll(PLACE.post, 0).add(V(POST.avatar[0] * 0.01 * 0.9, POST.avatar[1] * 0.01 * 0.9, 0.01));
    const t0r = T.hands - 0.2;
    const t1r = T.everywhereEnd;
    W.handPos.forEach((p, i) => {
      const a = avatar();
      const b = p.clone().add(V(0, W.hands.size * 0.95, 0));
      const mid = a.clone().lerp(b, 0.5).add(V(0, 0.35 + 0.25 * hash(i * 1.3), 0));
      const pts: THREE.Vector3[] = [];
      for (let k = 0; k <= 12; k++) {
        const u = k / 12;
        pts.push(a.clone().multiplyScalar((1 - u) * (1 - u)).add(mid.clone().multiplyScalar(2 * u * (1 - u))).add(b.clone().multiplyScalar(u * u)));
      }
      reachB.poly(pts, { kind: 1, order: clamp01((W.handT[i] - 0.35 - t0r) / (t1r - t0r)), dur: 0.08, bright: 0.7 });
    });
    W.reach = new LL(cin, reachB, { width: 1.2, intensity: 1.6 });
    ctx.group.add(W.reach.mesh);
    W.fans = new Fans(cin, FAN_N);
    ctx.group.add(W.fans.group);
    const postP = ll(PLACE.post, 0);
    W.fanPos = Array.from({ length: FAN_N }, (_, i) => {
      const a = lerp(-1.25, 1.25, i / (FAN_N - 1)) + (hash(i * 5.1) - 0.5) * 0.08;
      const r = 0.42 + 0.14 * (i % 3) + 0.05 * hash(i * 2.2);
      return postP.clone().add(V(Math.sin(a) * r, 0.002, Math.cos(a) * r * 0.55 + 0.12));
    });
    // ---- glints at the heads of the threads, and the travelling signal light
    W.glints = new Glints(cin, 8, { color: SIG.goldHot, size: 0.02 });
    ctx.group.add(W.glints.points);
    W.signal = new THREE.PointLight(0xffb45a, 0, 0.9, 1.6);
    ctx.group.add(W.signal);
    // ---- G: the knowledge map's tags (on the page beside the figure), the line, the caption
    const K = BR2.knowledge;
    W.kTags = [
      tagCard(cin, K.physics.name, { band: CODEX.yellow, size: 5.2, seed: 271, sub: K.physics.note }),
      tagCard(cin, K.biology.name, { band: CODEX.white, size: 5.2, seed: 272, sub: K.biology.note }),
      tagCard(cin, K.brain.name, { band: CODEX.obs, size: 5.2, seed: 273, sub: K.brain.note, text: CODEX.white }),
    ];
    W.kTags.forEach((c) => ctx.group.add(c.root));
    W.kTitle = tagCard(cin, K.title, { band: CODEX.white, size: 4.2, seed: 274 });
    ctx.group.add(W.kTitle.root);
    const cap = K.caption.split(' (');
    W.kCaption = tagCard(cin, cap[0], { band: CODEX.white, size: 5.6, seed: 275, sub: `(${cap[1] ?? ''}` });
    ctx.group.add(W.kCaption.root);
    W.sticks = new StickSet(cin, 2);
    ctx.group.add(W.sticks.group);
  },

  prepare(ctx, t) {
    setText3d(W.wallet.amount, BR2.wallet.amount(amountAt(t).toLocaleString('en-US')));
    const fu = smooth(clamp01((t - T.cheering) / (T.freeEnd - T.cheering)));
    const n = Math.round((fu * 250000) / 1000) * 1000;
    setText3d(W.followers, BR2.post.followers(n.toLocaleString('en-US')));
  },

  update(ctx, sub: SubFrame) {
    const t = sub.t;
    const cin = ctx.cin;
    const s = shotAt(sub.frameT);
    const P = cin.portrait;
    const st = W.st;
    // ---- the figure: standing, pointing at the map; the arm pulse; the knowledge map's regions
    const pointAmt = s === 'G' ? 1 - smooth(seg(t, T.and2 - 0.3, T.and2 + 0.4)) : smooth(seg(t, T.t0, T.t0 + 0.45));
    const knowledge = s === 'G' ? smooth(seg(t, T.and2 - 0.1, T.smarter + 0.3)) : 0;
    W.fig.update({
      t,
      stand: 1,
      point: W.pointAt,
      pointAmt,
      pulses: [armPulse(), { t0: armPulse().t0 + 0.35, branches: 'arm' }],
      brain: s === 'A' ? 0.6 : 0.2 * (1 - knowledge),
      nerves: s === 'A' ? 0.5 : 0,
      skullBox: 1 - knowledge,
      seat: false,
      regions: { body: lerp(1, REGIONS.body, knowledge), head: lerp(1, REGIONS.head, knowledge) },
    });
    // ---- A: the cable and the envelope
    const ch = cableHead(t);
    W.cable.set({ draw: ch, base: lerp(0.9, 0.35, smooth(seg(t, envInkT(), envInkT() + 1.2))), head: 3, pulses: [], show: s === 'G' ? 0 : 1 });
    const env = ll(PLACE.veracruz, 0);
    W.envelope.set({ pos: env, scale: 0.36, draw: smooth(seg(t, envInkT() - 0.05, envInkT() + 0.35)), lift2: 0.04 + 0.22 * hit(t, envInkT(), 0.4), yaw: -0.15, show: s === 'G' ? 0 : 1 });
    // ---- B: the route lights; the ship sails
    W.route.set({ draw: routeHead(t), base: 0.7, head: 3, show: s === 'G' ? 0 : 1 });
    const su = shipU(t);
    const sp = W.route.at(Math.max(0.0, su));
    const sp2 = W.route.at(Math.min(1, su + 0.01));
    W.ship.root.position.copy(sp).setY(0.002);
    W.ship.root.rotation.set(0, -Math.atan2(sp2.z - sp.z, sp2.x - sp.x), Math.sin(t * 2.2) * 0.03);
    W.ship.root.visible = t > T.ships - 0.2 && s !== 'G';
    // ---- C: the phone line and the chain
    const ph = phoneHead(t);
    W.phone.set({ draw: ph, base: 0.8, head: 3.5, show: t > T.a - 0.15 && s !== 'G' ? 1 : 0 });
    W.chain.forEach((c, k) => {
      const tk = chainT(k);
      const up = easeOutBack(clamp01((t - (T.a - 0.25 + k * 0.08)) / 0.4), 1.3);
      c.set({ pos: ll(PLACE.chain[k], 0), scale: 0.42 * Math.max(0.001, up), tilt: -(1 - up) * 1.4, draw: smooth(seg(t, tk - 0.08, tk + CHAIN_INK)), lift2: 0.04 + 0.3 * hit(t, tk, 0.5), show: up > 0.001 && s !== 'G' ? 1 : 0 });
    });
    // ---- D: the post, the investor, the wallet, the coins
    const pu = postUp(t);
    const postP = ll(PLACE.post, 0);
    W.post.set({ pos: postP, scale: 0.92 * Math.max(0.001, pu), tilt: -(1 - Math.min(1, pu)) * 1.5, draw: smooth(seg(t, T.ai, T.computer + 0.4)), lift2: 0.12, show: pu > 0.001 && s !== 'G' ? 1 : 0 });
    W.brain.set({ draw: smooth(seg(t, T.ai - 0.1, T.ai + 0.5)), glow: 1 + 0.6 * hit(t, T.ai, 0.4) });
    const iu = investorUp(t);
    const invP = ll(PLACE.investor, 0);
    W.investor.root.position.copy(invP);
    W.investor.root.rotation.set(-(1 - Math.min(1, iu)) * 1.5, -0.25, 0);
    W.investor.root.scale.setScalar(Math.max(0.001, iu));
    W.investor.root.visible = iu > 0.001 && s !== 'G';
    W.investor.update({ t, glow: 0.7 });
    W.investorTag.set({ pos: invP.clone().add(V(0.0, 0.36, 0.05)), scale: 0.5 * Math.max(0.001, smooth(seg(t, T.rich + 0.1, T.rich + 0.45))), draw: smooth(seg(t, T.rich + 0.1, T.man + 0.4)), show: iu > 0.5 && s !== 'G' ? 1 : 0, roll: 0.04 });
    const wu = walletUp(t);
    const walP = ll(PLACE.wallet, 0);
    W.wallet.card.set({ pos: walP, scale: 0.6 * Math.max(0.001, wu), tilt: -(1 - Math.min(1, wu)) * 1.5, yaw: 0.2, draw: smooth(seg(t, T.he - 0.2, T.sent + 0.3)), lift2: 0.15 + 0.6 * hit(t, T.thousandEnd, 0.5), show: wu > 0.001 && s !== 'G' ? 1 : 0 });
    W.wallet.amount.visible = wu > 0.6;
    W.followers.visible = t > T.cheering - 0.2;
    // coins: from the investor's raised hand, arcing into the wallet
    const from = invP.clone().add(V(-0.08, 0.2, 0.03));
    const to = walP.clone().add(V(0.0, 0.16, 0.02));
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    for (let i = 0; i < COINS; i++) {
      const t0 = lerp(T.sent, T.thousand, i / COINS);
      const u = clamp01((t - t0) / 0.55);
      const vis = u > 0 && u < 1 && s === 'D';
      const p = from.clone().lerp(to, u);
      p.y += Math.sin(Math.PI * u) * 0.22;
      q.setFromEuler(new THREE.Euler(Math.PI / 2 + u * 9 + i, u * 4, 0));
      m4.compose(p, q, new THREE.Vector3().setScalar(vis ? 1 : 0.0001));
      W.coins.setMatrixAt(i, m4);
    }
    W.coins.instanceMatrix.needsUpdate = true;
    // ---- E: the document and the stamp
    const du = docUp(t);
    const docP = ll(PLACE.doc, 0);
    W.doc.set({ pos: docP, scale: 0.62 * Math.max(0.001, du), tilt: lerp(-1.5, DOC_TILT, Math.min(1, du)), draw: smooth(seg(t, T.official - 0.1, T.official + 0.5)), lift2: 0.08, show: du > 0.001 && (s === 'D' || s === 'E' || s === 'F') ? 1 : 0 });
    W.doc.root.updateMatrixWorld(true);
    const sl = slam(t, stampT(), { hover: 0.5, drop: 0.09, hold: 0.35, lift: 0.45, liftTo: 0.6 });
    const contact = W.doc.world(0, 17).clone();
    const nrm = new THREE.Vector3(0, 0, 1).applyQuaternion(W.doc.root.quaternion).normalize();
    W.stamp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), nrm);
    W.stamp.rotateY(0.06);
    W.stamp.rotateX(sl.tilt);
    W.stamp.position.copy(contact).addScaledVector(nrm, sl.height + 0.003);
    W.stamp.scale.set(1 + sl.squash * 0.05, 1 - sl.squash * 0.08, 1 + sl.squash * 0.05);
    W.stamp.visible = sl.show > 0 && s === 'E';
    W.print.set({ ...inkMotion(t, stampT()), show: 1 });
    // ---- F: hands, the reach, the fans
    for (let i = 0; i < HAND_N; i++) {
      const up = easeOutBack(clamp01((t - W.handT[i]) / 0.35), 1.6);
      W.hands.set(i, { pos: W.handPos[i], yaw: 0.1 * (hash(i) - 0.5), up: s === 'F' ? up : 0, scale: 1, sway: 0.06 * Math.sin(t * 3 + i) * clamp01(up) });
    }
    const t0r = T.hands - 0.2;
    const t1r = T.everywhereEnd;
    W.reach.set({ draw: clamp01((t - t0r) / (t1r - t0r)) + (t > t1r ? 1 : 0), glow: s === 'F' ? 1 - 0.6 * smooth(seg(t, T.cheering, T.free)) : 0 });
    for (let i = 0; i < FAN_N; i++) {
      const tu = lerp(T.cheering - 0.15, T.free - 0.2, hash(i * 7.3 + 2));
      const up = easeOutBack(clamp01((t - tu) / 0.3), 1.8);
      const cheer = smooth(seg(t, tu + 0.15, tu + 0.5));
      const p = W.fanPos[i];
      W.fans.set(i, { pos: p, yaw: Math.atan2(postP.x - p.x, postP.z - p.z) * 0.0 + (hash(i) - 0.5) * 0.3, up: s === 'F' ? up : 0, cheer, t, scale: 1.25 });
    }
    // ---- glints and the travelling light at whichever thread is drawing
    W.glints.clear();
    let lightAt: THREE.Vector3 | null = null;
    if (ch > 0 && ch < 1) lightAt = W.cable.at(ch);
    else if (routeHead(t) > 0 && routeHead(t) < 1) lightAt = W.route.at(routeHead(t));
    else if (s === 'C' && ph > 0 && ph < 1) lightAt = W.phone.at(ph);
    if (lightAt) W.glints.set(0, lightAt.clone().add(V(0, 0.004, 0)), 1.4, 0.025);
    W.glints.commit();
    W.signal.intensity = lightAt ? SIGNAL_LIGHT : 0;
    if (lightAt) W.signal.position.copy(lightAt).add(V(0, 0.05, 0));
    // ---- G: the knowledge map: tags on the page, the line, the caption
    const kIn = (k: number) => smooth(seg(t, T.and2 + 0.1 + k * 0.3, T.and2 + 0.5 + k * 0.3));
    // tags on the page left of the figure, at the height of what they name: ground, body, head
    const tagX = P ? -0.5 : -0.75;
    const tagY = [0.2, 0.95, 1.45];
    W.kTags.forEach((c, k) => {
      const a = kIn(k);
      c.set({ pos: V(tagX, tagY[k], STAGE.page.z + 0.02), scale: (P ? 0.85 : 1) * K_TAG * Math.max(0.001, a), draw: smooth(seg(t, T.and2 + 0.15 + k * 0.3, T.and2 + 0.75 + k * 0.3)), lift2: [0.45, 0.35, 0.3][k], show: s === 'G' && a > 0.001 ? 1 : 0, roll: (k - 1) * 0.025 });
    });
    const ti = smooth(seg(t, T.and2 - 0.05, T.and2 + 0.35));
    W.kTitle.set({ pos: V(P ? -0.25 : -0.45, 1.9, STAGE.page.z + 0.02), scale: (P ? 0.8 : 0.95) * K_TAG * Math.max(0.001, ti), draw: smooth(seg(t, T.and2, T.smarter + 0.3)), lift2: 0.35, show: s === 'G' && ti > 0.001 ? 1 : 0 });
    const ci = smooth(seg(t, T.where - 0.1, T.where + 0.35));
    W.kCaption.set({ pos: P ? V(0.5, 1.62, -0.3) : V(0.95, 1.55, -0.3), scale: (P ? 0.7 : 0.85) * K_TAG * Math.max(0.001, ci), draw: smooth(seg(t, T.where, T.see)), lift2: 0.4, show: s === 'G' && ci > 0.001 ? 1 : 0, roll: -0.03 });
    const brainP = W.fig.brainWorld();
    const lineSpec: StickSpec = arriveAt({ from: V(2.8, 2.6, 1.4), to: brainP, at: T.hits + LINE_LAG, dur: LINE_DUR, hold: 3, fade: 0.4, glow: 1.2 });
    W.sticks.update(t, s === 'G' ? [lineSpec] : []);
    // ---- lights
    if (s === 'G') {
      // the knowledge map: a pool at his feet (physics), a dim band on the body, the head in the dark
      st.aimKey(V(1.4, 1.2, 1.8), V(0.15, 0.1, 0), lerp(22, 30, knowledge), lerp(0.36, 0.24, knowledge), 0.6);
      st.rim.intensity = lerp(0.9, 0.25, knowledge);
      st.fill.intensity = 0.25;
    } else if (s === 'A') {
      const u = smooth(seg(t, T.t0, envInkT()));
      st.aimKey(STAGE_KEY.clone().lerp(ll(PLACE.veracruz, 1.6).add(V(-0.5, 0, 1.2)), u), V(0, 0.8, 0).lerp(ll(PLACE.veracruz, 0.05), u), lerp(22, 5, u), lerp(0.36, 0.42, u), 0.85);
      st.rim.intensity = 0.9;
      st.fill.intensity = 0.25;
    } else {
      // over the map: a warm key over the station the camera looks at
      const focus = camFor(ctx, s, t).tgt;
      st.aimKey(focus.clone().add(V(-0.6, 1.7, 1.3)), focus, 7, 0.32, 0.85);
      st.rim.intensity = 0.7;
      st.fill.intensity = 0.3;
    }
    // ---- camera
    const cam = camFor(ctx, s, t);
    cin.shot(cam.pos, cam.tgt, { fov: cam.fov, aperture: cam.ap, focus: cam.focus });
    cin.scene.background = new THREE.Color(0x05060a);
    cin.grade.exposure = GRADE.exposure;
    cin.grade.vignette = GRADE.vignette;
    cin.grade.bloom = GRADE.bloom;
    cin.grade.flash = 0.1 * hit(t, stampT(), 0.1);
    cin.grade.flashColor = [1, 0.4, 0.3];
  },

  shutter: (ctx, t) => (shotAt(t) === 'A' && t > T.email - 0.2 && t < envInkT() + 0.1 ? 0.25 : 0.5),

  hud(ctx, t) {
    const cin = ctx.cin;
    W.reach.drawGlow(cin, shotAt(t) === 'F' ? 0.6 : 0);
    W.brain.drawGlow(cin, shotAt(t) === 'D' ? 0.8 : 0);
    if (shotAt(t) === 'G') {
      const brainP = W.fig.brainWorld();
      const lineSpec: StickSpec = arriveAt({ from: V(2.8, 2.6, 1.4), to: brainP, at: T.hits + LINE_LAG, dur: LINE_DUR, hold: 3, fade: 0.4, glow: 1.2 });
      W.sticks.drawGlow(cin, t, [lineSpec]);
    }
  },

  lyrics(ctx, t): LyricLook {
    const P = ctx.cin.portrait;
    const s = shotAt(t);
    if (s === 'G') return P ? { ...VOICES, place: 0.86 } : { ...VOICES, place: 0.62, x: 0.76, width: 0.4 };
    return { ...VOICES, place: P ? 0.84 : 'low', pulse: 0.4 };
  },
};

const STAGE_KEY = STAGE.key.pos;
export default section;
