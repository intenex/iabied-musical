# Navigation: correct reward, transferred behavior

The optional lab under **Neural Workshop → Test the shortcut → What if the reward is right?** extends the existing classifier exercise. The learner trains a small local policy, freezes it, moves a beacon away from the rewarded dock, predicts the result, and inspects the actual route. A selector exposes every held-out arena; four fixed seeds expose variation without retrying until a desired result appears.

## What is learned

This is an original, deliberately factorized teaching task, not a reproduction of a research experiment. A five-action softmax learns navigation on a 5 × 5 grid. Its 25 parameters act on relative horizontal/vertical coordinates, their absolute values, and a bias. Training maximizes the exact probability of reaching the commanded destination within ten moves, using a finite-horizon reward gradient. The only reward is +1 for arriving at the real destination; otherwise it is zero. There are no desired-action labels or rewards for approaching a beacon.

A separate two-parameter scorer chooses a waypoint among the 25 cells. It receives two authored indicator channels: the real destination and the beacon. The beacon channel is deliberately scaled by three. That architectural choice makes the shortcut easier to learn; it is not an empirical claim about arbitrary networks. With the cues always coinciding during training, arrival rewards cannot distinguish which cue should transfer. The scorer is trained against actual destination-arrival rewards of the already learned navigator for each candidate waypoint.

Navigation uses 180 gradient updates; each cue-scoring condition uses 100. The varied-training comparison shares the frozen navigator and initial scorer parameters but varies beacon locations independently during scorer training. It does not retrain navigation. Initial parameters, worlds and resulting policies are deterministic for each seed. Training pairs and held-out start/destination pairs are disjoint.

## What the visual test means

Evaluation picks the highest-probability waypoint and then the highest-probability action at each step. The replay therefore shows a **greedy policy**, not a sample or a plot of training's expected reward. The authored rollout ends at the chosen waypoint, at the real destination, or after ten moves. Reaching the dock along a route toward the beacon correctly counts as success. The model can succeed in individual shifted cases; neither the interface nor the suite should erase those cases.

The direct-destination control supplies the real dock as the waypoint to the same frozen navigator. It bypasses cue selection and measures retained navigation competence. The damage control zeros the navigator's movement weights while retaining the cue scorer. Uniform action probabilities then use the declared greedy tie order, so damage can produce repeated wall bumps. These interventions test different explanations, rather than two versions of the same failure.

The picture is an isometric projection of actual grid coordinates. Colored light and material shading identify objects. They do not encode risk or certainty. Routes, cue-choice probabilities, and suite counts come from model outputs. Training only runs on request. Replay is finite, respects reduced motion, and stops when the instrument is closed or hidden. No remote service is used, and this activity creates no saved learning credit.

## Scientific scope

The distinction between retained capability and a changed behavioral target is discussed in [Goal Misgeneralization: Why Correct Specifications Aren't Enough](https://arxiv.org/abs/2210.01790) and [Goal Misgeneralization in Deep Reinforcement Learning](https://arxiv.org/abs/2105.14111). The book's Chapter 3 motivates separating navigation skills from destinations; Chapter 4 distinguishes the training criterion from behavior beyond training. The toy makes one mechanism inspectable. It does not demonstrate an internal desire, deception, consciousness, a deployed language-model failure rate, or a probability of catastrophe.

## Edit map

- `neural/goal-navigation-model.ts`: world generation, reward, gradients, training, frozen rollouts and evaluation.
- `neural/goal-navigation-model.test.ts`: numerical and behavioral regression checks.
- `neural/GoalNavigationDemo.tsx` and `goal-navigation.css`: experiment flow, arena, route replay, comparison and disclosure.
- `neural/GoalNavigationBridge.tsx` and its stylesheet: optional loading and close/pause integration.
- `NeuralWorkshop.tsx`: entry after the existing generalization classifier.
- `tools/observatory/navigation-evidence-browser-test.ts`: manual rendered regression checks, with no provider calls.

## Evidence filing desk

`ReadingRoom.tsx` and `reading-room.css` replace the passive sources page with a six-case evidence classification exercise. Each case classifies the **displayed claim**, rather than labeling an entire paper. A finding from an artificial experiment remains a finding about that experiment. The category does not assign a confidence score, establish truth, or supply an AI-risk probability. Source methods, caveats, chapter locators, adaptation scope and privacy details remain available. Answers stay in component memory and disappear when the room closes; no score or persistent record is added.

Local verification receipts are kept in the ignored `out/observatory-qa/goal-navigation-*` and `reading-evidence-room` folders. Numerical, browser and independent review evidence are distinct from novice-learning efficacy. No physical-device, Safari, public-deployment or complete-site acceptance is implied.
