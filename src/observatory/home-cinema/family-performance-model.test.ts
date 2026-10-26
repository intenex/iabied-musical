import assert from 'node:assert/strict';
import { test } from 'node:test';
import { familyPerformance, sampleFamilyDrawingMark, settledFamilyPerformanceTime, type FacePerformance, type FamilyPerformanceFrame } from './family-performance-model.ts';

function pose(chapter: number, elapsed: number, options: Partial<FamilyPerformanceFrame> = {}) {
  return familyPerformance({ chapter, elapsed, settle: 1, motion: true, stopRequested: false, requestElapsed: 0, ...options });
}
function values(value: unknown): number[] {
  if (typeof value === 'number') return [value];
  if (Array.isArray(value)) return value.flatMap(values);
  return value && typeof value === 'object' ? Object.values(value).flatMap(values) : [];
}
function difference(a: unknown, b: unknown) {
  const aa = values(a), bb = values(b);
  assert.equal(aa.length, bb.length);
  return Math.max(...aa.map((value, index) => Math.abs(value - bb[index])));
}
function deformation(face: FacePerformance) {
  const { jawOpen, cheekRaise, lipPress, mouthCorners, browInner, browOuter } = face;
  return { jawOpen, cheekRaise, lipPress, mouthCorners, browInner, browOuter };
}

test('drawing finishes before the child seeks the parent, with eyes leading the head', () => {
  const drawing = pose(0, .7), finishedStroke = pose(0, 1.65), glance = pose(0, 1.84), turn = pose(0, 2.45);
  assert.ok(Math.hypot(drawing.drawingX - finishedStroke.drawingX, drawing.drawingZ - finishedStroke.drawingZ) > .01);
  assert.equal(glance.drawingX, finishedStroke.drawingX);
  assert.equal(turn.drawingZ, finishedStroke.drawingZ);
  assert.deepEqual(glance.child.head, finishedStroke.child.head);
  assert.ok(glance.child.gaze[0] < finishedStroke.child.gaze[0] - .007);
  assert.ok(glance.child.gaze[1] > finishedStroke.child.gaze[1] + .012);
  assert.ok(turn.child.head[1] < glance.child.head[1] - .3);
  assert.ok(turn.child.smile > finishedStroke.child.smile + .3);
  // The parent notices before returning the look; a nod is one finite phrase.
  const parentLook = pose(0, 2.2), parentTurn = pose(0, 2.9), nod = pose(0, 3.22), quiet = pose(0, 4.4);
  assert.ok(parentLook.parent.gaze[1] > finishedStroke.parent.gaze[1]);
  assert.deepEqual(parentLook.parent.head, finishedStroke.parent.head);
  assert.ok(parentTurn.parent.head[1] > parentLook.parent.head[1]);
  assert.ok(nod.parent.head[0] > quiet.parent.head[0]);
  assert.ok(quiet.child.smile > .5 && quiet.parent.smile > .5);
});

test('drawing delight grows before the invitation and the parent answers after noticing', () => {
  const focused = pose(0, .45), pleased = pose(0, 1.65), invites = pose(0, 2.55);
  assert.deepEqual(pleased.child.head, focused.child.head);
  assert.deepEqual(pleased.child.gaze, focused.child.gaze);
  assert.ok(focused.child.lids < .9);
  assert.ok(pleased.child.smile > focused.child.smile + .15);
  assert.ok(pleased.child.aperture < .1);
  assert.deepEqual(pleased.parent, { ...focused.parent, blink: pleased.parent.blink });
  assert.ok(invites.child.aperture > pleased.child.aperture + .15);
  const notices = pose(0, 2.2), answers = pose(0, 3.22), listens = pose(0, 4.3);
  assert.ok(notices.parent.lids > pleased.parent.lids + .07);
  assert.ok(answers.parent.aperture > notices.parent.aperture + .1);
  assert.ok(listens.parent.aperture < answers.parent.aperture * .25);
  assert.ok(listens.child.aperture < invites.child.aperture * .5);
  assert.ok(listens.parent.smile > .5 && listens.child.smile > .5);
});

test('shared useful work changes delight into a finite curious look and listening pause', () => {
  const drawingInvitation = pose(0, 2.55), reading = pose(1, .94), discovers = pose(1, 1.95), listens = pose(1, 2.65);
  assert.ok(reading.child.smile < drawingInvitation.child.smile - .4);
  assert.ok(reading.child.aperture < .05);
  assert.ok(discovers.child.aperture > .2 && discovers.parent.aperture > .1);
  assert.ok(discovers.parent.smile < .5);
  assert.ok(listens.child.aperture < discovers.child.aperture * .5);
  assert.ok(listens.parent.aperture < discovers.parent.aperture * .5);
  assert.equal(discovers.child.worry, 0);
  assert.equal(discovers.parent.worry, 0);
});

test('warmth recruits cheeks and jaw while useful curiosity raises one outer brow', () => {
  const focused = pose(0, .45), pleased = pose(0, 1.65), invitation = pose(0, 2.55), answer = pose(0, 3.22), listening = pose(0, 4.4);
  assert.ok(pleased.child.cheekRaise > focused.child.cheekRaise + .25);
  assert.ok(pleased.child.lipPress < focused.child.lipPress * .5);
  assert.ok(invitation.child.jawOpen > pleased.child.jawOpen * 4);
  assert.ok(invitation.child.cheekRaise > .7 && invitation.child.mouthCorners.every(corner => corner > .7));
  assert.ok(answer.parent.cheekRaise > .75 && answer.parent.mouthCorners.every(corner => corner > .7));
  assert.ok(listening.parent.jawOpen < answer.parent.jawOpen * .2);
  assert.ok(listening.parent.cheekRaise > .6 && listening.child.cheekRaise > .6);
  // Curiosity shares the open attention but has its own brow silhouette and
  // restrained cheek. A scalar smile cannot produce both of these poses.
  const curiousParent = pose(1, 1).parent, curiousChild = pose(1, 1.22).child;
  for (const face of [curiousParent, curiousChild]) {
    assert.ok(Math.abs(face.browOuter[0] - face.browOuter[1]) > .12);
    assert.ok(Math.max(...face.browOuter) > .4);
    assert.ok(face.cheekRaise < invitation.child.cheekRaise * .4);
    assert.ok(face.jawOpen > .09 && face.lipPress < .04);
  }
  const discovery = pose(1, 1.95), listens = pose(1, 2.65);
  assert.ok(listens.child.lipPress > discovery.child.lipPress + .04);
  assert.ok(pose(1, 2.52).parent.lipPress > discovery.parent.lipPress + .04);
  assert.ok(listens.child.jawOpen < discovery.child.jawOpen * .5);
});

test('recognition is an intake before the brows gather and the lips close under concern', () => {
  const before = pose(2, 0), parentIntake = pose(2, .32), childIntake = pose(2, .51), gathered = pose(2, 1.55);
  for (const [initial, intake, concern] of [
    [before.parent, parentIntake.parent, gathered.parent],
    [before.child, childIntake.child, gathered.child],
  ]) {
    assert.ok(intake.jawOpen > initial.jawOpen + .05);
    assert.ok(intake.cheekRaise < initial.cheekRaise * .4);
    assert.ok(intake.browOuter.every(brow => brow > .2));
    assert.ok(concern.jawOpen < .01);
    assert.ok(concern.browInner.every(brow => brow > .65));
    assert.ok(concern.browOuter.every(brow => brow < -.2));
    assert.ok(concern.mouthCorners.every(corner => corner < -.1));
    assert.ok(concern.lipPress > intake.lipPress + .4);
  }
});

test('reassurance releases the parent mouth before the child and settles without a residual grin', () => {
  const checks = pose(2, 1.38), reassurance = pose(2, 2.36), contact = pose(2, 3.52), adultExhale = pose(2, 3.70), childExhale = pose(2, 4.30), held = pose(2, 5.2);
  assert.ok(reassurance.parent.cheekRaise > checks.parent.cheekRaise + .1);
  assert.ok(reassurance.parent.jawOpen > .08 && reassurance.parent.lipPress < .05);
  assert.ok(reassurance.parent.mouthCorners.every(corner => corner > 0 && corner < .15));
  assert.ok(reassurance.parent.browInner.every(brow => brow > .55));
  assert.ok(reassurance.parent.browOuter.every(brow => brow < 0));
  assert.ok(reassurance.child.lipPress > .65 && reassurance.child.jawOpen === 0);
  assert.ok(reassurance.child.mouthCorners.every(corner => corner < -.25));
  assert.deepEqual(deformation(contact.child), deformation(adultExhale.child));
  assert.ok(childExhale.child.lipPress < contact.child.lipPress - .1);
  assert.ok(childExhale.child.browInner.every((brow, index) => brow < contact.child.browInner[index] - .15));
  for (const face of [held.parent, held.child]) {
    assert.ok(face.mouthCorners.every(corner => corner < 0));
    assert.ok(face.cheekRaise < .15 && face.jawOpen < .01);
    assert.ok(face.browInner.every(brow => brow > .5));
    assert.ok(face.browOuter.every(brow => brow < -.1));
  }
  assert.ok(held.child.lipPress > held.parent.lipPress + .15);
});

test('the unanswered request renews concern then offers a finite sober reassurance', () => {
  const waiting = pose(3, 6), check = pose(3, 6.98, { stopRequested: true, requestElapsed: .98 });
  const reassure = pose(3, 8.66, { stopRequested: true, requestElapsed: 2.66 });
  const held = pose(3, 10, { stopRequested: true, requestElapsed: 4 });
  assert.ok(check.parent.jawOpen > waiting.parent.jawOpen + .08);
  assert.ok(check.parent.browInner.every((brow, index) => brow > waiting.parent.browInner[index] + .1));
  assert.ok(check.child.lipPress > waiting.child.lipPress + .05);
  assert.ok(reassure.parent.cheekRaise > check.parent.cheekRaise + .10);
  assert.ok(reassure.parent.mouthCorners.every((corner, index) => corner < 0 && corner > check.parent.mouthCorners[index] + .1), 'reassurance releases the mouth tension while retaining a sober downward contour');
  assert.ok(reassure.parent.jawOpen < check.parent.jawOpen * .5 && reassure.parent.lipPress < waiting.parent.lipPress * .5, 'the acknowledgement settles into soft closed listening');
  assert.ok(reassure.parent.worry > .6 && reassure.parent.browInner.every(brow => brow > .6) && reassure.parent.browOuter.every(brow => brow < -.15) && reassure.parent.lids < .9, 'raised inner brows and temporal lid pressure continue to carry concern');
  assert.ok(reassure.child.mouthCorners.every(corner => corner < 0));
  assert.ok(held.parent.mouthCorners.every(corner => corner < 0));
  assert.ok(held.child.lipPress > held.parent.lipPress + .1);
  assert.ok(held.parent.jawOpen < .01 && held.child.jawOpen === 0);
});

test('drawing curl unwinds into a connected meeting pose and the parent follows the child', () => {
  const curled = pose(0, .7), glance = pose(0, 1.84), childUnwinds = pose(0, 2.25), meet = pose(0, 3.9);
  const pitch = (body: typeof curled.childBody) => body.waist[0] + body.chest[0];
  const roll = (body: typeof curled.childBody) => body.waist[2] + body.chest[2];
  // The opening silhouette has a real seated forward fold, followed by an
  // upright transfer toward the parent; the existing eye lead remains intact.
  assert.ok(pitch(curled.childBody) > .27);
  assert.deepEqual(glance.childBody, curled.childBody);
  assert.ok(pitch(childUnwinds.childBody) < pitch(glance.childBody) - .04);
  assert.ok(pitch(meet.childBody) < .05);
  assert.ok(roll(meet.childBody) > roll(curled.childBody) + .16);
  assert.deepEqual(childUnwinds.parentBody, curled.parentBody);
  assert.ok(roll(meet.parentBody) < roll(curled.parentBody) - .09);
  assert.ok(meet.parentBody.chest[1] > curled.parentBody.chest[1] + .04);
});

test('recognition contracts the child before the embrace, and reaching transfers the parent weight', () => {
  const threatStarts = pose(2, 0), noticed = pose(2, 1.49), protectedChild = pose(2, 4.9);
  const roll = (body: typeof noticed.childBody) => body.waist[2] + body.chest[2];
  const pitch = (body: typeof noticed.childBody) => body.waist[0] + body.chest[0];
  assert.equal(noticed.closeness, 0);
  assert.ok(roll(noticed.childBody) > roll(threatStarts.childBody) + .08);
  assert.ok(roll(protectedChild.childBody) > .38);
  assert.ok(roll(protectedChild.parentBody) < -.26);
  const beforeReach = pose(3, .63), reaching = pose(3, 1.35), contact = pose(3, 2.45);
  assert.equal(beforeReach.reach, 0);
  assert.ok(pitch(reaching.parentBody) > pitch(beforeReach.parentBody) + .05);
  assert.ok(pitch(contact.parentBody) > pitch(beforeReach.parentBody) + .12);
  assert.equal(contact.reach, 1);
  const requestSent = pose(3, 6, { stopRequested: true, requestElapsed: 0 });
  assert.deepEqual(requestSent.parentBody, pose(3, 6).parentBody);
  const afterChecking = pose(3, 10, { stopRequested: true, requestElapsed: 4 });
  assert.ok(pitch(afterChecking.parentBody) < pitch(contact.parentBody) - .05);
  assert.equal(afterChecking.reach, 1);
});

test('comfort is an offered hand and a chosen response, with eyes leading each decision', () => {
  const outside = pose(2, 1.13), checksChild = pose(2, 1.38), offers = pose(2, 1.96);
  // The adult first leaves the distant event with the eyes. The head, spine
  // and hand stay on their previous beat until that check has been made.
  assert.deepEqual(checksChild.parent.head, outside.parent.head);
  assert.deepEqual(checksChild.parentBody, outside.parentBody);
  assert.ok(checksChild.parent.gaze[1] < outside.parent.gaze[1] - .01);
  assert.equal(checksChild.parentOffer, 0);
  assert.ok(offers.parentOffer > .2 && offers.parentOffer < .7);
  assert.equal(offers.childReceive, 0);
  assert.ok(offers.parent.head[2] < checksChild.parent.head[2] - .07);

  const uncertain = pose(2, 1.55), watchesParent = pose(2, 1.82), decides = pose(2, 2.24), receives = pose(2, 2.72);
  assert.deepEqual(watchesParent.child.head, uncertain.child.head);
  assert.ok(watchesParent.child.gaze[0] < uncertain.child.gaze[0] - .003);
  assert.ok(decides.child.head[1] < watchesParent.child.head[1] - .1);
  assert.deepEqual(decides.childBody, uncertain.childBody);
  assert.equal(decides.childReceive, 0);
  assert.equal(decides.pencilPut, 1);
  assert.ok(receives.childReceive > .3 && receives.childReceive < .7);
  assert.ok(receives.childBody.waist[2] > decides.childBody.waist[2] + .1);
  assert.ok(receives.parentOffer > receives.childReceive + .3);

  // The receiving surface may continue to settle, but both hands must have
  // arrived by the established contact fixture used by the actual rig tests.
  const contact = pose(2, 3.3);
  assert.equal(contact.parentOffer, 1);
  assert.equal(contact.childReceive, 1);
  assert.equal(contact.closeness, 1);
  assert.equal(contact.comfortSettle, 0);
});

test('the adult offers a sober reassurance before the child relaxes into it', () => {
  const recognition = pose(2, 1.13), checks = pose(2, 1.38), offers = pose(2, 1.92), answers = pose(2, 2.36), settles = pose(2, 4.3);
  assert.ok(recognition.child.lids < 1 && recognition.child.smile < .01);
  assert.ok(offers.parent.worry < checks.parent.worry - .05);
  assert.ok(offers.parent.smile > checks.parent.smile + .1);
  assert.ok(answers.parent.aperture > .07);
  assert.equal(answers.child.aperture, 0);
  assert.ok(answers.child.worry > answers.parent.worry + .1);
  assert.ok(settles.parent.aperture < .02 && settles.child.aperture === 0);
  assert.ok(settles.child.lids < recognition.child.lids - .1);
  const held = pose(2, 5.2);
  assert.ok(held.parent.lids < recognition.parent.lids - .15);
  assert.ok(held.parent.lids >= .8 && held.child.lids >= .8);
  assert.ok(held.parent.lids <= .85 && held.child.lids <= .85);
  assert.ok(settles.parent.worry > .6 && settles.child.worry > .6);
  assert.ok(settles.parent.smile < .2 && settles.child.smile < .2);
});

test('the shelter settles through separate exhales and carries continuously into the request', () => {
  const arrival = pose(2, 3.52), adultExhales = pose(2, 3.70), childExhales = pose(2, 4.3), held = pose(2, 5.2);
  const pitch = (body: typeof held.childBody) => body.waist[0] + body.chest[0];
  assert.ok(pitch(adultExhales.parentBody) > pitch(arrival.parentBody));
  assert.deepEqual(adultExhales.childBody, arrival.childBody);
  assert.ok(pitch(childExhales.childBody) > pitch(adultExhales.childBody) + .02);
  assert.ok(childExhales.child.lids < arrival.child.lids - .04);
  assert.ok(childExhales.child.worry < arrival.child.worry - .08);
  assert.ok(held.child.head[2] > .28 && held.parent.head[2] < -.16);
  assert.ok(held.child.head[0] > arrival.child.head[0] + .03);
  assert.ok(held.child.worry > .6 && held.parent.worry > .6);
  assert.ok(held.child.smile < .2 && held.parent.smile < .2);
  assert.equal(held.comfortSettle, 1);
  for (const current of [arrival, adultExhales, childExhales, held]) {
    assert.equal(current.parentOffer, 1);
    assert.equal(current.childReceive, 1);
    assert.equal(current.closeness, 1);
  }
  const requestStarts = pose(3, 0), chosenRest = pose(2, 10);
  assert.deepEqual(requestStarts.parent, chosenRest.parent);
  assert.deepEqual(requestStarts.child, chosenRest.child);
  assert.deepEqual(requestStarts.parentBody, chosenRest.parentBody);
  assert.deepEqual(requestStarts.childBody, chosenRest.childBody);
});

test('the later crown clearance fold follows the chosen tuck and survives late request, pause and replay seams', () => {
  const firstShelter = pose(2, 5.2), firstHeld = pose(2, 5.5), lookingUp = pose(2, 6.95), chosenRest = pose(2, 10);
  assert.deepEqual(firstHeld.childBody, firstShelter.childBody, 'the accepted first embrace stays held before the later thought');
  assert.ok(chosenRest.childBody.waist[0] > lookingUp.childBody.waist[0] + .06, 'the child makes crown room with a later forward waist fold');
  for (const boundary of [7.35, 9.30]) {
    assert.ok(difference(pose(2, boundary - .000001).childBody, pose(2, boundary + .000001).childBody) < .00001);
  }
  assert.deepEqual(pose(3, 0).childBody, chosenRest.childBody, 'the forward fold survives the chapter cut');
  for (const clickAt of [.05, 5.18, 42.8, 92.8, 201.3, 400.1]) {
    const before = pose(3, clickAt), clicked = pose(3, clickAt, { stopRequested: true });
    assert.deepEqual(clicked.childBody, before.childBody, 'even a late click starts from the currently moving body');
    for (const requestElapsed of [0, .000001, 5.7, 7.8, 9.3, 22.7, 37.4, 50]) {
      const elapsed = clickAt + requestElapsed, options = { stopRequested: true, requestElapsed };
      const current = pose(3, elapsed, options);
      assert.deepEqual(pose(3, elapsed, { ...options, motion: false }), current);
      pose(3, 0);
      assert.deepEqual(pose(3, elapsed, options), current, 'rewinding never changes the supplied-clock rest');
      for (const key of ['parentOffer', 'childReceive', 'closeness', 'comfortSettle', 'pencilPut', 'pencilRelease'] as const) assert.equal(current[key], 1);
    }
    for (const boundary of [7.30, 7.80, 8.80, 9.30]) {
      const left = pose(3, clickAt + boundary - .000001, { stopRequested: true, requestElapsed: boundary - .000001 });
      const right = pose(3, clickAt + boundary + .000001, { stopRequested: true, requestElapsed: boundary + .000001 });
      assert.ok(difference(left.childBody, right.childBody) < .00001, 'the supported response rest has no body-pose swap');
    }
  }
});

test('useful work gets shared attention while recognition precedes the protective move', () => {
  const tablet = pose(1, .9), eyesOutside = pose(1, 1), lookingOutside = pose(1, 2);
  assert.deepEqual(eyesOutside.parent.head, tablet.parent.head);
  assert.ok(eyesOutside.parent.gaze[0] > tablet.parent.gaze[0]);
  assert.ok(lookingOutside.parent.head[1] > eyesOutside.parent.head[1]);
  assert.ok(lookingOutside.child.aperture > .2 && lookingOutside.child.worry === 0);
  const noticed = pose(2, 1.1);
  assert.ok(noticed.parent.worry > .6 && noticed.child.worry > .7);
  assert.equal(noticed.closeness, 0);
  assert.equal(noticed.pencilPut, 0);
  const released = pose(2, 2.1), protectedChild = pose(2, 3.4);
  assert.equal(released.pencilPut, 1);
  assert.equal(released.pencilRelease, 0);
  assert.equal(protectedChild.pencilPut, 1);
  assert.equal(protectedChild.pencilRelease, 1);
  assert.equal(protectedChild.closeness, 1);
  assert.equal(protectedChild.child.aperture, 0);
  assert.ok(protectedChild.child.gaze[1] > 0 && protectedChild.parent.gaze[1] < 0);
});

test('the tablet look precedes contact and a late acknowledgement gets a new finite response', () => {
  const look = pose(3, .34), reaching = pose(3, 1.1), contact = pose(3, 1.85);
  assert.equal(look.reach, 0);
  assert.ok(look.parent.gaze[1] < -.008);
  assert.ok(reaching.reach > 0 && reaching.reach < 1);
  assert.equal(contact.reach, 1);
  const waiting = pose(3, 6), requestJustSent = pose(3, 6, { stopRequested: true });
  assert.deepEqual(requestJustSent.parent, waiting.parent);
  assert.deepEqual(requestJustSent.child, waiting.child);
  // Clicking during a blink must preserve its current closure as well.
  for (let step = 0; step <= 1400; step++) {
    const elapsed = step / 100;
    const before = pose(3, elapsed), sentNow = pose(3, elapsed, { stopRequested: true, requestElapsed: 0 });
    assert.deepEqual(sentNow.parent, before.parent);
    assert.deepEqual(sentNow.child, before.child);
  }
  const checkingWorld = pose(3, 6.9, { stopRequested: true, requestElapsed: .9 });
  const reassuringChild = pose(3, 10, { stopRequested: true, requestElapsed: 4 });
  assert.ok(checkingWorld.parent.gaze[1] > 0);
  assert.ok(reassuringChild.parent.gaze[1] < 0);
  assert.ok(reassuringChild.child.worry < checkingWorld.child.worry);
  assert.ok(reassuringChild.parent.worry > .6 && reassuringChild.child.worry > .6);
  assert.equal(reassuringChild.reach, 1);
  assert.equal(reassuringChild.closeness, 1);
  // An immediate request still waits for contact before the response phrase.
  assert.equal(pose(3, 1, { stopRequested: true, requestElapsed: 1 }).response, 0);
  assert.ok(pose(3, 2, { stopRequested: true, requestElapsed: 2 }).response > 0);
});

test('the unanswered request has a controlled reaction then returns attention to the child', () => {
  const sent = pose(3, 6, { stopRequested: true, requestElapsed: 0 });
  const checks = pose(3, 6.98, { stopRequested: true, requestElapsed: .98 });
  const reassures = pose(3, 8.66, { stopRequested: true, requestElapsed: 2.66 });
  const held = pose(3, 10, { stopRequested: true, requestElapsed: 4 });
  assert.ok(checks.parent.worry > sent.parent.worry);
  assert.ok(checks.parent.aperture > .05 && checks.parent.aperture < .1);
  assert.ok(checks.child.aperture === 0 && checks.child.lids < 1);
  assert.ok(reassures.parent.smile > .15 && reassures.parent.worry > .6);
  assert.ok(reassures.parent.worry < checks.parent.worry - .1);
  assert.ok(held.parent.aperture < .01 && held.child.aperture === 0);
  assert.ok(held.child.worry > held.parent.worry);
  assert.ok(held.child.lids < .9);
  assert.ok(held.parent.lids < checks.parent.lids - .1);
  assert.equal(held.reach, 1);
  assert.equal(held.closeness, 1);
});

test('pausing, resizing and resuming preserve the exact performance, including at zero', () => {
  for (let chapter = 0; chapter < 5; chapter++) {
    for (const elapsed of [0, .45, 1.7, 3.2, 5.9, 6.9, 7.9, 9.2, 12.3, 20, 35, 60, 120.25]) {
      const current = pose(chapter, elapsed, { stopRequested: chapter === 3, requestElapsed: 1.2 });
      const paused = pose(chapter, elapsed, { motion: false, stopRequested: chapter === 3, requestElapsed: 1.2 });
      assert.deepEqual(paused, current);
      assert.deepEqual(pose(chapter, elapsed, { motion: true, stopRequested: chapter === 3, requestElapsed: 1.2 }), paused);
    }
    // This offset belongs to the selected chapter and stays fixed on resume.
    const offset = settledFamilyPerformanceTime(chapter);
    const selected = pose(chapter, offset, { motion: false });
    assert.deepEqual(pose(chapter, offset), selected);
    assert.ok(difference(pose(chapter, offset + .000001), selected) < .0001);
    if (chapter === 2 || chapter === 3) {
      assert.equal(selected.closeness, 1);
      assert.equal(selected.parentOffer, 1);
      assert.equal(selected.childReceive, 1);
      assert.equal(selected.comfortSettle, 1);
      assert.equal(selected.pencilPut, 1);
      assert.equal(selected.pencilRelease, 1);
    }
    if (chapter === 3) assert.equal(selected.reach, 1);
  }
});

test('coordinated face shapes cross chapter and arbitrarily timed request seams continuously', () => {
  for (let chapter = 0; chapter < 3; chapter++) {
    // The later shelter exchange now leaves lasting relief. Its first held
    // embrace is deliberately more braced than the default end of the chapter.
    const held = pose(chapter, chapter === 2 ? 10 : settledFamilyPerformanceTime(chapter));
    const next = pose(chapter + 1, 0);
    assert.deepEqual(deformation(next.parent), deformation(held.parent));
    assert.deepEqual(deformation(next.child), deformation(held.child));
  }
  // Includes requests during the reach, during a blink, and long after the
  // request gesture. A new clock cannot reset the current face at the click.
  for (const clickAt of [.05, .51, 1.25, 1.849, 1.85, 2.3, 5.18, 8.78, 40]) {
    const before = pose(3, clickAt), clicked = pose(3, clickAt, { stopRequested: true });
    assert.deepEqual(clicked.parent, before.parent);
    assert.deepEqual(clicked.child, before.child);
    const responseStartsAt = Math.max(1.85, clickAt);
    const left = pose(3, responseStartsAt - .000001, { stopRequested: true, requestElapsed: Math.max(0, responseStartsAt - clickAt - .000001) });
    const right = pose(3, responseStartsAt + .000001, { stopRequested: true, requestElapsed: responseStartsAt - clickAt + .000001 });
    assert.ok(difference(deformation(left.parent), deformation(right.parent)) < .00001);
    assert.ok(difference(deformation(left.child), deformation(right.child)) < .00001);
  }
});

test('primary gestures stay finite while bounded natural continuations remain continuous', () => {
  for (let chapter = 0; chapter < 5; chapter++) {
    for (const requested of [false, true]) {
      let previous = pose(chapter, 0, { stopRequested: requested });
      for (let step = 1; step <= 1400; step++) {
        const elapsed = step / 100;
        const current = pose(chapter, elapsed, { stopRequested: requested, requestElapsed: Math.max(0, elapsed - 2.7) });
        assert.ok(values(current).every(Number.isFinite));
        for (const face of [current.parent, current.child]) {
          assert.ok(face.worry >= 0 && face.worry <= 1);
          assert.ok(face.smile >= 0 && face.smile <= 1);
          assert.ok(face.aperture >= 0 && face.aperture <= 1);
          assert.ok(face.blink >= 0 && face.blink <= 1);
          for (const amount of [face.jawOpen, face.cheekRaise, face.lipPress]) assert.ok(amount >= 0 && amount <= 1);
          for (const amount of [...face.mouthCorners, ...face.browInner, ...face.browOuter]) assert.ok(amount >= -1 && amount <= 1);
          assert.ok(face.lids >= .8 && face.lids <= 1.1);
          assert.ok(Math.abs(face.gaze[0]) <= .018 && Math.abs(face.gaze[1]) <= .010);
        }
        for (const amount of [current.closeness, current.parentOffer, current.childReceive, current.comfortSettle, current.reach, current.pencilPut, current.pencilRelease]) assert.ok(amount >= 0 && amount <= 1);
        // Includes the fast, deliberately asymmetric blink, so a discontinuous
        // expression swap or a snap at a handoff would exceed this bound.
        assert.ok(difference(current, previous) < .19, `chapter ${chapter}, requested ${requested}, t=${elapsed}`);
        previous = current;
      }
      const a = pose(chapter, 14, { stopRequested: requested, requestElapsed: 8 });
      const b = pose(chapter, 1000, { stopRequested: requested, requestElapsed: 994 });
      for (const held of [a, b]) {
        assert.ok(Math.abs(held.breath) <= .0055 && Math.abs(held.childBreath) <= .0040);
        for (const face of [held.parent, held.child]) {
          assert.ok(Math.abs(face.head[0]) < .5 && Math.abs(face.head[1]) < 1.1 && Math.abs(face.head[2]) < .5);
        }
        for (const body of [held.parentBody, held.childBody]) assert.ok([...body.waist, ...body.chest].every(angle => Math.abs(angle) < .5));
      }
      assert.equal(a.drawingX, b.drawingX);
      assert.equal(a.drawingZ, b.drawingZ);
      assert.equal(a.closeness, b.closeness);
      assert.equal(a.parentOffer, b.parentOffer);
      assert.equal(a.childReceive, b.childReceive);
      assert.equal(a.comfortSettle, b.comfortSettle);
      assert.equal(a.pencilPut, b.pencilPut);
      assert.equal(a.pencilRelease, b.pencilRelease);
      assert.equal(a.reach, b.reach);
    }
  }
});

test('long holds carry distinct attention, natural blink cadence and independently phased visible breath without replaying contacts', () => {
  for (let chapter = 0; chapter < 4; chapter++) {
    const settled = pose(chapter, 7.5), parentHeads: number[][] = [], childHeads: number[][] = [], parentBodies: number[][] = [], childBodies: number[][] = [];
    let parentBlinks = 0, childBlinks = 0, lastParentBlink = false, lastChildBlink = false;
    let smallestBreath = 0, largestBreath = 0, smallestChildBreath = 0, largestChildBreath = 0;
    let correlation = 0, parentEnergy = 0, childEnergy = 0;
    for (let step = 750; step < 6750; step++) {
      const current = pose(chapter, step / 100);
      if (step % 25 === 0) {
        parentHeads.push(current.parent.head); childHeads.push(current.child.head);
        parentBodies.push([...current.parentBody.waist, ...current.parentBody.chest]); childBodies.push([...current.childBody.waist, ...current.childBody.chest]);
      }
      assert.equal(current.drawingX, settled.drawingX, 'a completed closed mark never replays its pencil action');
      assert.equal(current.drawingZ, settled.drawingZ);
      for (const key of ['closeness', 'parentOffer', 'childReceive', 'comfortSettle', 'reach'] as const) assert.equal(current[key], settled[key]);
      // A received child retains a soft quarter-closure. Count the farther
      // transient closures here, rather than mistaking resting lids for a blink.
      const parentBlink = current.parent.blink > .5, childBlink = current.child.blink > .5;
      assert.ok(!(parentBlink && childBlink), 'authored ongoing blinks remain staggered');
      if (parentBlink && !lastParentBlink) parentBlinks++;
      if (childBlink && !lastChildBlink) childBlinks++;
      lastParentBlink = parentBlink; lastChildBlink = childBlink;
      smallestBreath = Math.min(smallestBreath, current.breath); largestBreath = Math.max(largestBreath, current.breath);
      smallestChildBreath = Math.min(smallestChildBreath, current.childBreath); largestChildBreath = Math.max(largestChildBreath, current.childBreath);
      correlation += current.breath * current.childBreath; parentEnergy += current.breath ** 2; childEnergy += current.childBreath ** 2;
    }
    const span = (samples: number[][]) => Math.max(...samples[0].map((_, i) => Math.max(...samples.map(sample => sample[i])) - Math.min(...samples.map(sample => sample[i]))));
    assert.ok(span(parentHeads) > .06 && span(childHeads) > .06, 'both people have visible, distinct late head attention');
    assert.ok(span(parentBodies) > .012 && span(childBodies) > .012, 'attention recruits the torso instead of only blinking');
    assert.ok(parentBlinks >= 11 && parentBlinks <= 17 && childBlinks >= 11 && childBlinks <= 17);
    assert.ok(smallestBreath < -.0052 && largestBreath > .0052);
    assert.ok(smallestChildBreath < -.0038 && largestChildBreath > .0038);
    assert.ok(Math.abs(correlation / Math.sqrt(parentEnergy * childEnergy)) < .65, 'breaths are not synchronized scaled copies');
  }
});

test('default tour cuts return to the next chapter entry and the later drawing mark persists', () => {
  for (const [chapter, end] of [[0, 8], [1, 8], [2, 10]]) {
    const beforeCut = pose(chapter, end), next = pose(chapter + 1, 0);
    assert.deepEqual(beforeCut.parent, next.parent); assert.deepEqual(beforeCut.child, next.child);
    assert.deepEqual(beforeCut.parentBody, next.parentBody); assert.deepEqual(beforeCut.childBody, next.childBody);
    assert.ok(Math.abs(beforeCut.breath - next.breath) < 1e-10 && Math.abs(beforeCut.childBreath - next.childBreath) < 1e-10);
    assert.equal(beforeCut.drawingMark, 1); assert.equal(next.drawingMark, 1);
    assert.equal(beforeCut.drawingX, next.drawingX); assert.equal(beforeCut.drawingZ, next.drawingZ);
  }
  const beforeMark = pose(0, 6.59), during = pose(0, 7), finished = pose(0, 7.4);
  assert.equal(beforeMark.drawingMark, 0); assert.ok(during.drawingMark > .4 && during.drawingMark < .6); assert.equal(finished.drawingMark, 1);
  assert.ok(Math.hypot(during.drawingX - beforeMark.drawingX, during.drawingZ - beforeMark.drawingZ) > .018);
  assert.deepEqual(sampleFamilyDrawingMark(0), sampleFamilyDrawingMark(1));
  for (let chapter = 1; chapter < 5; chapter++) assert.equal(pose(chapter, 0).drawingMark, 1, 'the added mark survives later scenes and the absence cut');
});

test('later shelter and response thoughts change the head and torso in a causal look-up, answer and chosen rest', () => {
  const roll = (body: ReturnType<typeof pose>['childBody']) => body.waist[2] + body.chest[2];
  const held = pose(2, 5.5), parentMakesRoom = pose(2, 6.3), meetsParent = pose(2, 6.95), settles = pose(2, 9.05);
  assert.deepEqual(parentMakesRoom.child.head, held.child.head, 'the adult makes room before the child uncurls');
  assert.ok(roll(parentMakesRoom.parentBody) > roll(held.parentBody) + .035);
  assert.ok(meetsParent.child.head[0] < held.child.head[0] - .20 && meetsParent.child.head[1] < held.child.head[1] - .15);
  assert.ok(meetsParent.child.head[2] < held.child.head[2] - .10, 'looking up changes the whole head silhouette');
  assert.ok(settles.child.head[0] > meetsParent.child.head[0] + .25);
  assert.ok(roll(settles.childBody) > roll(meetsParent.childBody) + .06, 'the later tuck belongs to the child rather than a replayed arm gesture');
  for (const current of [held, parentMakesRoom, meetsParent, settles]) {
    assert.equal(current.parentOffer, 1); assert.equal(current.childReceive, 1); assert.equal(current.comfortSettle, 1);
  }
  const clickAt = 24, waiting = pose(3, clickAt + 3.8, { stopRequested: true, requestElapsed: 3.8 });
  const responseLooksUp = pose(3, clickAt + 5.7, { stopRequested: true, requestElapsed: 5.7 });
  const responseRests = pose(3, clickAt + 10, { stopRequested: true, requestElapsed: 10 });
  assert.ok(responseLooksUp.child.head[0] < waiting.child.head[0] - .20 && responseLooksUp.child.head[1] < waiting.child.head[1] - .15);
  assert.ok(responseRests.child.head[0] < waiting.child.head[0] - .10, 'the response leaves a higher supported rest than the unanswered pose');
  assert.ok(roll(responseRests.childBody) > roll(waiting.childBody) + .03);
  const manualOpening = pose(0, 10.3), beforeExplanation = pose(0, 8.9);
  assert.ok(manualOpening.child.head[1] < beforeExplanation.child.head[1] - .18);
  assert.ok(manualOpening.childBody.chest[1] < beforeExplanation.childBody.chest[1] - .04);
});

test('the later child asks with eyes, creates torso clearance, then lifts into a sustained reciprocal hold', () => {
  const pitch = (body: ReturnType<typeof pose>['childBody']) => body.waist[0] + body.chest[0];
  const roll = (body: ReturnType<typeof pose>['childBody']) => body.waist[2] + body.chest[2];
  const supported = pose(2, 6.05), eyesAsk = pose(2, 6.10), makesSpace = pose(2, 6.25), childLifts = pose(2, 6.55);
  assert.deepEqual(eyesAsk.child.head, supported.child.head);
  assert.deepEqual(eyesAsk.childBody, supported.childBody);
  assert.ok(eyesAsk.child.gaze[1] > supported.child.gaze[1], 'the eyes lead the physical preparation');
  assert.deepEqual(makesSpace.child.head, supported.child.head);
  assert.ok(pitch(makesSpace.childBody) < pitch(supported.childBody) - .02);
  assert.ok(roll(makesSpace.childBody) < roll(supported.childBody) - .02, 'the ribs move away before the crown turns upward');
  assert.ok(childLifts.child.head[0] < supported.child.head[0] - .08);
  assert.deepEqual(childLifts.parent.head, supported.parent.head, 'the parent receives the raised child after the child begins asking');
  for (let time = 7.10; time <= 7.95; time += .025) {
    const current = pose(2, time);
    assert.ok(current.child.head[0] < -.16 && current.child.head[1] < -.84 && current.child.head[2] < .31, 'the asking head keeps a readable three-quarter face');
    assert.ok(pitch(current.childBody) < .26 && roll(current.childBody) < .41, 'the complete unfolded silhouette survives the seeing hold');
    assert.ok(current.parent.head[0] > .45 && current.parent.head[2] < -.50, 'the adult has a distinct downward, inward receiving diagonal');
    for (const face of [current.parent, current.child]) {
      assert.equal(face.blink, 0);
      assert.ok(face.worry > .55 && face.browInner.every(brow => brow > .6) && face.mouthCorners.every(corner => corner < 0), 'mutual attention preserves the raised inner brows and sober mouth while the adult softens');
    }
    for (const key of ['closeness', 'parentOffer', 'childReceive', 'comfortSettle', 'pencilPut', 'pencilRelease'] as const) assert.equal(current[key], 1);
  }
  const asking = pose(2, 7.3), received = pose(2, 9.05);
  assert.ok(received.child.head[0] > asking.child.head[0] + .30);
  assert.ok(pitch(received.childBody) > pitch(asking.childBody) + .35);
  assert.ok(received.child.lipPress < supported.child.lipPress - .10);
  assert.ok(received.child.worry < asking.child.worry - .08 && received.child.worry > .5);
});

test('the same whole-body question and held answer survive arbitrary late response clocks', () => {
  const pitch = (body: ReturnType<typeof pose>['childBody']) => body.waist[0] + body.chest[0];
  const roll = (body: ReturnType<typeof pose>['childBody']) => body.waist[2] + body.chest[2];
  for (const clickAt of [1.85, 5.18, 44.3, 120.6, 201.3]) {
    const response = (time: number) => pose(3, clickAt + time, { stopRequested: true, requestElapsed: time });
    const supported = response(4.25), makesSpace = response(4.60), childLifts = response(4.95);
    assert.deepEqual(makesSpace.child.head, supported.child.head);
    assert.ok(pitch(makesSpace.childBody) < pitch(supported.childBody) - .03 && roll(makesSpace.childBody) < roll(supported.childBody) - .03);
    assert.ok(childLifts.child.head[0] < supported.child.head[0] - .08);
    assert.deepEqual(childLifts.parent.head, supported.parent.head);
    for (let time = 5.35; time <= 6.25; time += .025) {
      const current = response(time);
      assert.ok(current.child.head[0] < -.16 && current.child.head[1] < -.84);
      assert.ok(pitch(current.childBody) < .24 && roll(current.childBody) < .40);
      assert.ok(current.parent.head[0] > .45 && current.parent.head[2] < -.50);
      assert.equal(current.parent.blink, 0); assert.equal(current.child.blink, 0);
      assert.ok(current.child.worry > .6 && current.parent.worry > .6);
    }
    assert.ok(pitch(response(8.35).childBody) > pitch(response(5.7).childBody) + .40);
    assert.ok(response(9.3).child.lipPress < supported.child.lipPress - .15);
  }
});

test('being seen leaves a lasting sober release through the shelter-to-request join', () => {
  const firstContact = pose(2, 5.2), received = pose(2, 10), requestEntry = pose(3, 0);
  assert.deepEqual(received.parent, requestEntry.parent); assert.deepEqual(received.child, requestEntry.child);
  assert.deepEqual(received.parentBody, requestEntry.parentBody); assert.deepEqual(received.childBody, requestEntry.childBody);
  assert.ok(received.child.lipPress < firstContact.child.lipPress - .20);
  assert.ok(received.child.mouthCorners.every((corner, i) => corner > .05 && corner < .15 && corner > firstContact.child.mouthCorners[i] + .25), 'the frown releases into a small warm corner lift');
  assert.ok(received.child.smile < .2 && received.child.jawOpen === 0 && received.child.aperture === 0, 'the quiet closed mouth stays far below the opening grin');
  assert.ok(received.child.browInner.every((brow, i) => brow > 0 && brow < .25 && brow < firstContact.child.browInner[i] - .44));
  assert.ok(received.child.lipPress < .08 && received.child.cheekRaise > .25 && received.child.cheekRaise < .35);
  assert.ok(received.child.blink >= .24 && received.child.blink < .30 && received.child.lids === .8, 'the exhale leaves visible calm upper lids after the brief full closure ends');
  assert.ok(received.child.worry > .55 && received.child.worry < firstContact.child.worry - .07);
  assert.ok(received.parent.worry > .55 && received.child.worry > received.parent.worry);
  for (const time of [8.05, 8.35, 8.75, 9.30, 10]) {
    const before = pose(2, time - .000001), after = pose(2, time + .000001);
    assert.ok(difference(deformation(before.child), deformation(after.child)) < .00001);
    assert.ok(difference(before.childBody, after.childBody) < .00001);
  }
  for (const clickAt of [5.18, 44.3, 120.6]) {
    const response = pose(3, clickAt + 10, { stopRequested: true, requestElapsed: 10 });
    assert.ok(response.child.mouthCorners.every(corner => corner > .05 && corner < .15));
    assert.ok(response.child.lipPress < .08 && response.child.worry > .55 && response.child.blink >= .24);
  }
});

test('late clicks retire the current moving performance continuously and the response gives a later chosen release', () => {
  for (const clickAt of [20.1, 22.8, 31.7, 44.3, 59.8, 120.6]) {
    const before = pose(3, clickAt), clicked = pose(3, clickAt, { stopRequested: true });
    assert.deepEqual(clicked, { ...before, response: 0 });
    const after = pose(3, clickAt + .000001, { stopRequested: true, requestElapsed: .000001 });
    for (const key of ['parent', 'child', 'parentBody', 'childBody', 'breath', 'childBreath'] as const) assert.ok(difference(after[key], clicked[key]) < .0001, 'a late reaction cannot jump back to static STOP');
    const replayed = pose(3, clickAt + 12.75, { stopRequested: true, requestElapsed: 12.75 });
    pose(3, .2); assert.deepEqual(pose(3, clickAt + 12.75, { stopRequested: true, requestElapsed: 12.75 }), replayed);
  }
  const clickAt = 24, reaction = pose(3, clickAt + 1, { stopRequested: true, requestElapsed: 1 });
  const adultHeld = pose(3, clickAt + 3.8, { stopRequested: true, requestElapsed: 3.8 });
  const asking = pose(3, clickAt + 5.7, { stopRequested: true, requestElapsed: 5.7 });
  const adultRelease = pose(3, clickAt + 8.35, { stopRequested: true, requestElapsed: 8.35 });
  const childRelease = pose(3, clickAt + 9.3, { stopRequested: true, requestElapsed: 9.3 });
  assert.ok(asking.child.browInner.every((brow, index) => brow > adultHeld.child.browInner[index] + .06) && asking.child.jawOpen > 0 && asking.child.aperture > 0, 'the raised child asks with uncertain brows and a tiny lip release before relief');
  assert.ok(asking.parent.worry > .6 && asking.parent.mouthCorners.every(corner => corner < 0), 'the parent receives the asking child with concern rather than a grin');
  assert.ok(adultRelease.parent.lipPress < adultHeld.parent.lipPress - .15);
  assert.ok(childRelease.child.lipPress < reaction.child.lipPress - .25);
  assert.ok(childRelease.child.worry > .5 && childRelease.child.worry < reaction.child.worry - .15);
  assert.ok(childRelease.child.worry > childRelease.parent.worry);
});

test('response-time blinks preserve a late click then leave both seeing holds available at arbitrary chapter offsets', () => {
  for (const clickAt of [1.85, 5.18, 6.24, 7.21, 11.01, 20.1, 22.8, 31.7, 44.3, 59.8, 120.6]) {
    const clicked = pose(3, clickAt), responseStart = pose(3, clickAt, { stopRequested: true });
    for (const person of ['parent', 'child'] as const) assert.equal(responseStart[person].blink, clicked[person].blink, 'an already closing eye remains continuous at the click');
    for (const seam of [0, .55, .75]) {
      const before = pose(3, clickAt + Math.max(0, seam - .000001), { stopRequested: true, requestElapsed: Math.max(0, seam - .000001) });
      const after = pose(3, clickAt + seam + .000001, { stopRequested: true, requestElapsed: seam + .000001 });
      for (const person of ['parent', 'child'] as const) assert.ok(Math.abs(before[person].blink - after[person].blink) < .0001, 'the supplied-clock blink handoff has no closure jump');
    }
    for (const [start, end] of [[1.65, 3.15], [5.15, 6.25]]) for (let i = 0; i <= 20; i++) {
      const response = start + (end - start) * i / 20;
      const current = pose(3, clickAt + response, { stopRequested: true, requestElapsed: response });
      for (const person of ['parent', 'child'] as const) assert.equal(current[person].blink, 0, 'the mutual seeing holds never inherit a detached chapter-clock blink');
    }
  }
  for (let time = 6.45; time <= 7.95; time += .025) {
    const shelter = pose(2, time);
    assert.equal(shelter.parent.blink, 0); assert.equal(shelter.child.blink, 0);
  }
});

test('very long finite clocks remain bounded without overflowing periodic phases', () => {
  for (const elapsed of [1e12, 1e308, Number.MAX_VALUE]) for (let chapter = 0; chapter < 5; chapter++) {
    const current = pose(chapter, elapsed, { stopRequested: chapter === 3, requestElapsed: elapsed });
    assert.ok(values(current).every(Number.isFinite));
    assert.deepEqual(pose(chapter, elapsed, { stopRequested: chapter === 3, requestElapsed: elapsed, motion: false }), current);
  }
});

test('invalid inputs resolve to finite poses and the last chapter retains the absence cut', () => {
  for (const invalid of [NaN, Infinity, -Infinity, -100]) {
    assert.ok(values(pose(invalid, invalid, { requestElapsed: invalid, settle: invalid })).every(Number.isFinite));
    assert.ok(Number.isFinite(settledFamilyPerformanceTime(invalid)));
  }
  assert.equal(pose(3, 9).present, true);
  assert.equal(pose(4, 0).present, false);
  assert.equal(pose(900, 0).present, false);
});
