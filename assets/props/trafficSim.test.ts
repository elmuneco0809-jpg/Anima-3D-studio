import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CAR_WIDTH,
  PICKUP_WIDTH,
  TRACK_BOTTLENECK_CENTER_Z,
  TRACK_JOIN_Z,
  TRACK_STRAIGHT_CENTER_Z,
  createTrafficSimState,
  evaluatePacketFlow,
  evaluateTrackPose,
  hasAnyVehicleOverlap,
  stepTrafficSim,
} from './trafficSim';
import {
  BOTTLENECK_ROAD_LENGTH,
  ROAD_LANE_WIDTH,
  STRAIGHT_ROAD_LENGTH,
} from './roadMaterials';

test('road segments connect flush end-to-end with zero gap and vehicles fit within 0.15 m limit', () => {
  const straightExitZ = TRACK_STRAIGHT_CENTER_Z + STRAIGHT_ROAD_LENGTH / 2;
  const bottleneckEntryZ = TRACK_BOTTLENECK_CENTER_Z - BOTTLENECK_ROAD_LENGTH / 2;
  assert.ok(Math.abs(straightExitZ - bottleneckEntryZ) < 1e-9);
  assert.ok(Math.abs(straightExitZ - TRACK_JOIN_Z) < 1e-9);

  assert.equal(ROAD_LANE_WIDTH, 0.2);
  assert.ok(CAR_WIDTH <= 0.15, `Car width ${CAR_WIDTH} must be <= 0.15 m`);
  assert.ok(PICKUP_WIDTH <= 0.15, `Pickup width ${PICKUP_WIDTH} must be <= 0.15 m`);

  // Verify both lanes start at ±0.10 m and converge to x = 0.0 m at exit with forward yaw
  const leftEntry = evaluateTrackPose('left', TRACK_JOIN_Z);
  const rightEntry = evaluateTrackPose('right', TRACK_JOIN_Z);
  const leftExit = evaluateTrackPose('left', 0.78);
  const rightExit = evaluateTrackPose('right', 0.78);
  assert.ok(Math.abs(leftEntry.x + 0.1) < 1e-4);
  assert.ok(Math.abs(rightEntry.x - 0.1) < 1e-4);
  assert.ok(Math.abs(leftExit.x) < 1e-4);
  assert.ok(Math.abs(rightExit.x) < 1e-4);
  assert.ok(Math.abs(leftExit.yaw) < 1e-4);
});

test('Fluido mode runs for 20 seconds with zero collisions and smooth forward travel', () => {
  const state = createTrafficSimState('fluido');
  assert.equal(hasAnyVehicleOverlap(state.vehicles), false);

  let forwardSteps = 0;
  for (let step = 0; step < 600; step++) {
    stepTrafficSim(state, 1 / 30);
    assert.equal(
      hasAnyVehicleOverlap(state.vehicles),
      false,
      `Collision detected in Fluido at step ${step}`
    );
    for (const v of state.vehicles) {
      if (!v.waitingToSpawn) {
        assert.ok(Math.abs(v.yaw) < 0.5, 'Vehicles must always point forward (+Z)');
        if (v.speed > 0.2) forwardSteps++;
      }
    }
  }
  assert.ok(forwardSteps > 1200, 'Vehicles should flow smoothly in Fluido mode');
});

test('Embotellamiento forms a braking queue before merge and clears without any vehicle collisions', () => {
  const state = createTrafficSimState('embotellamiento');
  assert.equal(hasAnyVehicleOverlap(state.vehicles), false);

  let maxQueuedBeforeMerge = 0;
  let clearedSingleLaneCount = 0;

  for (let step = 0; step < 750; step++) {
    stepTrafficSim(state, 1 / 30);
    assert.equal(
      hasAnyVehicleOverlap(state.vehicles),
      false,
      `Collision detected in Embotellamiento at step ${step}`
    );

    const queued = state.vehicles.filter(
      (v) => !v.waitingToSpawn && v.z < 0.15 && v.speed < 0.08
    ).length;
    if (queued > maxQueuedBeforeMerge) {
      maxQueuedBeforeMerge = queued;
    }

    const inExit = state.vehicles.filter(
      (v) => !v.waitingToSpawn && v.z > 0.55 && v.speed > 0.05
    ).length;
    clearedSingleLaneCount += inExit;
  }

  assert.ok(
    maxQueuedBeforeMerge >= 2,
    `Expected >= 2 slowed/stopped vehicles in queue before merge, got ${maxQueuedBeforeMerge}`
  );
  assert.ok(
    clearedSingleLaneCount > 20,
    'Vehicles must still feed smoothly through the single-lane exit'
  );
});

test('Data packet flow queues copies in line and drops one packet (visible = false)', () => {
  // Mid-queue pause phase (u ~ 0.40 -> t ~ 2.56 s)
  const queuedFrame = evaluatePacketFlow(2.56);
  assert.equal(queuedFrame.length, 6);
  const queuedCount = queuedFrame.filter((p) => p.status === 'queued' && p.visible).length;
  assert.ok(queuedCount >= 3, `Expected >= 3 queued visible packets, got ${queuedCount}`);

  // Packet-loss phase (u ~ 0.60 -> t ~ 3.84 s): packet #4 must disappear (lost)
  const lostFrame = evaluatePacketFlow(3.84);
  const lostPacket = lostFrame[4];
  assert.equal(lostPacket.status, 'lost');
  assert.equal(lostPacket.visible, false);
});
