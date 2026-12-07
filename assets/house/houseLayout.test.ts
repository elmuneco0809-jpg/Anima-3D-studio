import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_HOUSE_BOWL_POSITION,
  HOUSE_DOORS,
  HOUSE_DOORWAYS,
  HOUSE_ROOMS,
  HOUSE_VIEWS,
  PEDRO_HOUSE_SPOTS,
  canPlaceInHouse,
  computeHouseExteriorCamera,
  computeHouseFullCamera,
  getHouseViewCamera,
  isHouseRoomVisible,
  isHouseWallVisible,
  nearestHouseRoom,
  snapToValidHousePoint,
} from './houseLayout';

test('house layout defines all 5 rooms and 7 selectable views', () => {
  assert.equal(HOUSE_ROOMS.length, 5);
  assert.deepEqual(
    HOUSE_ROOMS.map((r) => r.id),
    ['sala', 'pasillo', 'dormitorio', 'cocina', 'patio']
  );
  assert.equal(HOUSE_VIEWS.length, 7);
  assert.equal(HOUSE_VIEWS[0].id, 'exterior');
  assert.equal(HOUSE_VIEWS[1].id, 'full');
});

test('room connections preserve sala-pasillo-dormitorio and cocina-patio doorways & hinges', () => {
  const ids = HOUSE_DOORWAYS.map((d) => d.id);
  assert.ok(ids.includes('sala-pasillo'));
  assert.ok(ids.includes('pasillo-cocina'));
  assert.ok(ids.includes('pasillo-dormitorio'));
  assert.ok(ids.includes('cocina-patio'));

  assert.equal(HOUSE_DOORS.bedroom.isGlass, false);
  assert.deepEqual(HOUSE_DOORS.bedroom.hinge, [3.69, 0, -1.6]);
  assert.equal(HOUSE_DOORS.patio.isGlass, true);
  assert.deepEqual(HOUSE_DOORS.patio.hinge, [10.5, 0, -0.65]);
});

test('cocina room view keeps patio and patio-barda visible through the kitchen-to-patio doorway', () => {
  assert.equal(isHouseRoomVisible('patio', 'room', 'cocina'), true);
  assert.equal(isHouseRoomVisible('cocina', 'room', 'cocina'), true);
  assert.equal(isHouseRoomVisible('sala', 'room', 'cocina'), false);
  assert.equal(isHouseWallVisible('patio-barda', 'room', 'cocina', []), true);
  assert.equal(isHouseWallVisible('cocina-east', 'room', 'cocina', []), true);
  assert.equal(isHouseWallVisible('house-south-facade', 'room', 'cocina', []), false);
});

test('every curated Pedro placement spot is inside its room and free of furniture/wall collisions', () => {
  assert.equal(PEDRO_HOUSE_SPOTS.length, 5);
  for (const spot of PEDRO_HOUSE_SPOTS) {
    assert.equal(
      canPlaceInHouse(spot, 0.28),
      true,
      `Pedro spot "${spot.id}" at (${spot.x}, ${spot.z}) must be obstacle-free`
    );
    assert.equal(
      nearestHouseRoom(spot),
      spot.room,
      `Pedro spot "${spot.id}" must map to room "${spot.room}"`
    );
    // Also ensure Pedro is not standing directly on top of the kitchen pet bowl
    const distToBowl = Math.hypot(
      spot.x - DEFAULT_HOUSE_BOWL_POSITION.x,
      spot.z - DEFAULT_HOUSE_BOWL_POSITION.z
    );
    assert.ok(
      distToBowl >= 0.55,
      `Pedro spot "${spot.id}" should stay clear of the pet bowl (dist=${distToBowl.toFixed(2)})`
    );
  }
});

test('snapToValidHousePoint recovers cleanly from obstacle hits and out-of-bounds clicks', () => {
  // Click directly on top of the living room sofa
  const snappedFromSofa = snapToValidHousePoint({ x: -1.45, z: -1.62 }, 0.28);
  assert.equal(canPlaceInHouse(snappedFromSofa, 0.28), true);

  // Click inside the patio bench
  const snappedFromBench = snapToValidHousePoint({ x: 13.45, z: -1.85 }, 0.28);
  assert.equal(canPlaceInHouse(snappedFromBench, 0.28), true);
  assert.equal(nearestHouseRoom(snappedFromBench), 'patio');
});

test('house camera poses are finite and dormitorio adjusts below roof eave when roof is on', () => {
  const fullCam = computeHouseFullCamera(16 / 9);
  const extCam = computeHouseExteriorCamera(16 / 9);
  assert.ok(fullCam.position.every(Number.isFinite));
  assert.ok(extCam.position.every(Number.isFinite));
  assert.ok(fullCam.position[1] > 4);
  assert.ok(extCam.position[2] > 10);

  const dormOpen = getHouseViewCamera('dormitorio', 16 / 9, false);
  const dormRoof = getHouseViewCamera('dormitorio', 16 / 9, true);
  assert.equal(dormOpen.position[1], 2.92);
  assert.ok(dormRoof.position[1] < 2.8, 'Dormitorio camera with roof on stays below 2.86m eave');
});
