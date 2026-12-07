import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PEDRO_POSES,
  computeBlinkAmount,
  easeInOutCubic,
  evaluatePedroPose,
  stepPoseBlend,
} from './pedroPose';

test('Pose T (blend = 0) produces strictly neutral zeroed upper-body angles and open eyes', () => {
  const pose = evaluatePedroPose(0, 1.7);
  assert.deepEqual(pose.clavicleL, [0, 0, 0]);
  assert.deepEqual(pose.clavicleR, [0, 0, 0]);
  assert.deepEqual(pose.shoulderL, [0, 0, 0]);
  assert.deepEqual(pose.shoulderR, [0, 0, 0]);
  assert.deepEqual(pose.elbowL, [0, 0, 0]);
  assert.deepEqual(pose.elbowR, [0, 0, 0]);
  assert.deepEqual(pose.head, [0, 0, 0]);
  assert.equal(pose.fingerCurl, 0);
  assert.equal(pose.blink, 0);
});

test('Relajado (blend = 1) drops clavicles and shoulders cleanly, flexes elbows forward, and turns head', () => {
  const pose = evaluatePedroPose(1, 0.2);

  // Clavicles drop symmetrically (L negative Z, R positive Z)
  assert.ok(pose.clavicleL[2] < -0.05);
  assert.ok(pose.clavicleR[2] > 0.05);

  // Shoulders lower arms cleanly to sides; left arm clears tool pouch slightly wider than right
  assert.ok(pose.shoulderL[2] < -1.0 && pose.shoulderL[2] > -1.35);
  assert.ok(pose.shoulderR[2] > 1.0 && pose.shoulderR[2] < 1.35);
  assert.ok(Math.abs(pose.shoulderL[2]) < Math.abs(pose.shoulderR[2]));

  // Elbows flex forward (+Z): negative Y on Left (+X), positive Y on Right (-X)
  assert.ok(pose.elbowL[1] < -0.2);
  assert.ok(pose.elbowR[1] > 0.2);

  // Head turns noticeably in relaxed pose
  assert.ok(Math.abs(pose.head[1]) > 0.12);
  assert.ok(pose.fingerCurl > 0.2);
});

test('blink curve stays 0 outside blink window, peaks at 1.0 mid-blink, and reopens smoothly', () => {
  assert.equal(computeBlinkAmount(0.5), 0);
  assert.equal(computeBlinkAmount(1.4), 0);
  // Peak closure occurs during hold window (~1.54 s)
  assert.equal(computeBlinkAmount(1.54), 1);
  // Reopened after blink completes (~1.72 s)
  assert.equal(computeBlinkAmount(1.75), 0);
  // Repeats cleanly on next cycle
  assert.equal(computeBlinkAmount(1.54 + 3.4), 1);
});

test('stepPoseBlend smoothly transitions Pose T -> Relajado and back to Pose T', () => {
  let blend = 0;
  for (let i = 0; i < 6; i++) {
    blend = stepPoseBlend(blend, 'relajado', 0.1);
  }
  assert.ok(blend > 0.8 && blend < 1);
  blend = stepPoseBlend(blend, 'relajado', 0.2);
  assert.equal(blend, 1);

  for (let i = 0; i < 6; i++) {
    blend = stepPoseBlend(blend, 'tpose', 0.1);
  }
  assert.ok(blend > 0 && blend < 0.2);
  blend = stepPoseBlend(blend, 'tpose', 0.2);
  assert.equal(blend, 0);

  assert.equal(easeInOutCubic(0), 0);
  assert.equal(easeInOutCubic(0.5), 0.5);
  assert.equal(easeInOutCubic(1), 1);
  assert.equal(PEDRO_POSES.length, 2);
});
