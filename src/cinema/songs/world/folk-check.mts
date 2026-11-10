// Measures the road folk's walk and spacing over the film, without rendering (wd-gait, wd-folk are pure functions of t):
//   npx tsx src/cinema/songs/world/folk-check.mts
// Foot slide: how far a planted heel or ball moves on the ground while it is planted (must be 0). Reach: how far a leg is
// asked to stretch past straight (must be 0: the foot would leave the ankle). Ground: how far a foot's heel or toe goes
// below the ground. Spacing: the closest any two walkers' bodies come on the road, sampled at 15 fps from 0 to 230 s.
import * as THREE from 'three';
import { ANDROID_BUILD, ANDROID_GAIT, ANDROID_H, COLUMN, androidSpeed, PEOPLE, personGait, peopleRigBuild, personLane, personS } from '../../heroes/wd-folk.ts';
import { DOOR, LANE, Lane, ROAD_MAIN, SONG, newPose, walkPose, type Build, type Gait } from '../../heroes/wd-gait.ts';

const toDoor = new Lane(ROAD_MAIN, LANE.android);

function checkWalker(name: string, lane: Lane, b: Build, g: Gait, phase0: number, s0: number, s1: number) {
  const pose = newPose();
  const heel = [new THREE.Vector3(), new THREE.Vector3()];
  const ball = [new THREE.Vector3(), new THREE.Vector3()];
  const was = [false, false];
  let slide = 0;
  let over = 0;
  let below = 0;
  let maxKnee = 0;
  let minKnee = Math.PI;
  let lastPelvisY = 0;
  let pelvisJump = 0;
  const ds = g.stride / 300;
  for (let s = s0; s < s1; s += ds) {
    walkPose(lane, b, g, s, phase0, pose);
    over = Math.max(over, pose.overreach);
    below = Math.max(below, -Math.min(pose.heelL.y, pose.heelR.y, pose.toeL.y, pose.toeR.y));
    const thighL = pose.hipL.distanceTo(pose.kneeL);
    const shinL = pose.kneeL.distanceTo(pose.ankleL);
    const bend = Math.PI - new THREE.Vector3().subVectors(pose.hipL, pose.kneeL).angleTo(new THREE.Vector3().subVectors(pose.ankleL, pose.kneeL));
    maxKnee = Math.max(maxKnee, bend);
    minKnee = Math.min(minKnee, bend);
    void thighL;
    void shinL;
    if (s > s0) pelvisJump = Math.max(pelvisJump, Math.abs(pose.pelvis.y - lastPelvisY));
    lastPelvisY = pose.pelvis.y;
    for (const side of [0, 1]) {
      const planted = pose.planted[side];
      const ankle = side ? pose.ankleR : pose.ankleL;
      const toe = side ? pose.toeR : pose.toeL;
      const h = side ? pose.heelR : pose.heelL;
      // the point that stays put: the heel until it lifts, then the toe's tip (which turns about the ball) by the ball
      if (planted && was[side]) {
        const dHeel = Math.hypot(h.x - heel[side].x, h.z - heel[side].z);
        const dToe = Math.hypot(toe.x - ball[side].x, toe.z - ball[side].z);
        slide = Math.max(slide, Math.min(dHeel, dToe));
      }
      heel[side].copy(h);
      ball[side].copy(toe);
      was[side] = planted;
      void ankle;
    }
  }
  console.log(`${name.padEnd(26)} slide ${(slide * 1000).toFixed(2)} mm/step-sample  reach-over ${over.toFixed(4)}  below-ground ${below.toFixed(4)}  knee ${(minKnee * 57.3).toFixed(0)}-${(maxKnee * 57.3).toFixed(0)} deg  hip-step ${pelvisJump.toFixed(5)}`);
}

console.log(`android speed ${androidSpeed().toFixed(3)} u/s, ${COLUMN.perBeat} steps a beat (${(COLUMN.perBeat * SONG.bpm).toFixed(0)} a minute)`);
checkWalker('android', toDoor, ANDROID_BUILD, ANDROID_GAIT, 0, 46, toDoor.length - 2);
PEOPLE.forEach((p, i) => checkWalker(p.who.slice(0, 26), personLane(p), peopleRigBuild(i), personGait(p), i * 0.17, 0.2, personLane(p).length - 46));

// ── spacing over the film
const D = COLUMN.every * COLUMN.stride;
const span = D * COLUMN.count;
const V = androidSpeed();
const pts = {
  androids: Array.from({ length: COLUMN.count }, () => new THREE.Vector3()),
  people: PEOPLE.map(() => new THREE.Vector3()),
};
let closestAA = 1e9;
let closestAP = 1e9;
let closestPP = 1e9;
let whenAP = 0;
let whenPP = 0;
const endS = toDoor.length - 0.1;
for (let t = 0; t < 230; t += 1 / 15) {
  const head = V * (t - SONG.beat0);
  const vis: THREE.Vector3[] = [];
  pts.androids.forEach((v, i) => {
    const s = COLUMN.first + (((head - i * D - COLUMN.first) % span) + span) % span;
    if (s < endS) {
      toDoor.at(s, v);
      vis.push(v);
    }
  });
  const pv: { v: THREE.Vector3; i: number }[] = [];
  PEOPLE.forEach((p, i) => {
    const s = personS(p, t);
    if (s === null) return;
    personLane(p).at(s, pts.people[i]);
    pv.push({ v: pts.people[i], i });
  });
  for (let a = 0; a < vis.length; a++) for (let b = a + 1; b < vis.length; b++) closestAA = Math.min(closestAA, vis[a].distanceTo(vis[b]));
  for (const q of pv) {
    for (const v of vis) {
      const d = q.v.distanceTo(v);
      if (d < closestAP) {
        closestAP = d;
        whenAP = t;
      }
    }
    for (const r of pv) {
      if (r.i <= q.i) continue;
      const d = q.v.distanceTo(r.v);
      if (d < closestPP) {
        closestPP = d;
        whenPP = t;
      }
    }
  }
}
console.log(`closest android-android ${closestAA.toFixed(3)} u; android-person ${closestAP.toFixed(3)} u at ${whenAP.toFixed(1)} s; person-person ${closestPP.toFixed(3)} u at ${whenPP.toFixed(1)} s`);
console.log(`bodies are about ${(ANDROID_H * 0.3).toFixed(2)} u across at the arms; the door is ${DOOR.w} wide`);
