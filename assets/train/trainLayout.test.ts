import test from 'node:test';
import assert from 'node:assert/strict';
import type * as THREE from 'three';
import {
  LOCO_INTERIOR_BOUNDS,
  PEDRO_TRAIN_SPOTS,
  TRAIN_BASE_GROUND_Y,
  TRAIN_PART_GROUPS,
  TRAIN_SCENE_SCALE,
  TRAIN_VIEWS,
  WAGON_INTERIOR_BOUNDS,
  createDefaultTrainGroupVisibility,
  createTrainWindState,
  getPedroTrainSpot,
  getTrainViewCamera,
  isTrainViewInterior,
  stepTrainWind,
} from './trainLayout';
import {
  buildLocomotiveExteriorGeometry,
  buildLocoInteriorGeometry,
  buildSeatedMechanicGeometry,
  buildWagonExteriorGeometry,
  buildWagonInteriorGeometry,
  buildWheelSetGeometry,
} from './trainConvoyBuilder';
import {
  buildRailChunkGeometry,
  buildSceneryTileGeometry,
  getTerrainVariant,
} from './trainForestBuilder';

function assertValidBufferGeometry(geo: THREE.BufferGeometry, name: string) {
  const pos = geo.getAttribute('position');
  const norm = geo.getAttribute('normal');
  const col = geo.getAttribute('aColor');
  const spec = geo.getAttribute('aSpec');

  assert.ok(pos && pos.count > 0, `${name}: expected non-empty position attribute`);
  assert.ok(norm && norm.count === pos.count, `${name}: normal count must match position`);
  assert.ok(col && col.count === pos.count, `${name}: aColor count must match position`);
  assert.ok(spec && spec.count === pos.count, `${name}: aSpec count must match position`);
  assert.equal(pos.count % 3, 0, `${name}: triangles must be multiples of 3 vertices`);

  for (let i = 0; i < Math.min(pos.array.length, 3000); i++) {
    assert.ok(Number.isFinite(pos.array[i]), `${name}: position[${i}] must be finite`);
    assert.ok(Number.isFinite(norm.array[i]), `${name}: normal[${i}] must be finite`);
    assert.ok(Number.isFinite(col.array[i]), `${name}: aColor[${i}] must be finite`);
  }
  geo.dispose();
}

test('El Último Tren defines 4 camera views with interior cameras strictly inside cab and wagon bounds', () => {
  assert.equal(TRAIN_VIEWS.length, 4);
  assert.deepEqual(
    TRAIN_VIEWS.map((v) => v.id),
    ['exterior', 'cabina', 'vagon', 'lateral']
  );
  assert.equal(isTrainViewInterior('exterior'), false);
  assert.equal(isTrainViewInterior('lateral'), false);
  assert.equal(isTrainViewInterior('cabina'), true);
  assert.equal(isTrainViewInterior('vagon'), true);

  for (const aspect of [16 / 9, 9 / 16]) {
    const cabPose = getTrainViewCamera('cabina', aspect);
    const [cx, cy, cz] = cabPose.position.map((v) => v / TRAIN_SCENE_SCALE);
    assert.ok(cx > LOCO_INTERIOR_BOUNDS.minX && cx < LOCO_INTERIOR_BOUNDS.maxX);
    assert.ok(cy > LOCO_INTERIOR_BOUNDS.minY && cy < LOCO_INTERIOR_BOUNDS.maxY);
    assert.ok(cz > LOCO_INTERIOR_BOUNDS.minZ && cz < LOCO_INTERIOR_BOUNDS.maxZ);

    const wagPose = getTrainViewCamera('vagon', aspect);
    const [wx, wy, wz] = wagPose.position.map((v) => v / TRAIN_SCENE_SCALE);
    assert.ok(wx > WAGON_INTERIOR_BOUNDS.minX && wx < WAGON_INTERIOR_BOUNDS.maxX);
    assert.ok(wy > WAGON_INTERIOR_BOUNDS.minY && wy < WAGON_INTERIOR_BOUNDS.maxY);
    assert.ok(wz > WAGON_INTERIOR_BOUNDS.minZ && wz < WAGON_INTERIOR_BOUNDS.maxZ);

    const extPose = getTrainViewCamera('exterior', aspect);
    const latPose = getTrainViewCamera('lateral', aspect);
    assert.ok(extPose.position[2] > 10);
    assert.ok(latPose.position[2] > 12);
  }
});

test('Pedro standing spots fit 1.75 m headroom inside wagon and cab and sit on trackside ground', () => {
  assert.equal(PEDRO_TRAIN_SPOTS.length, 3);
  const vias = getPedroTrainSpot('vias');
  const vagon = getPedroTrainSpot('vagon');
  const cabina = getPedroTrainSpot('cabina');

  assert.equal(vias.localY, TRAIN_BASE_GROUND_Y);
  assert.ok(vias.localZ > 1.8, 'vias spot must stand clear outside rail tracks');

  const wagonCeilingHeadroom = (WAGON_INTERIOR_BOUNDS.maxY - vagon.localY) * TRAIN_SCENE_SCALE;
  const cabCeilingHeadroom = (LOCO_INTERIOR_BOUNDS.maxY - cabina.localY) * TRAIN_SCENE_SCALE;
  assert.ok(wagonCeilingHeadroom >= 1.95, `expected wagon headroom >= 1.95 m, got ${wagonCeilingHeadroom}`);
  assert.ok(cabCeilingHeadroom >= 1.95, `expected cab headroom >= 1.95 m, got ${cabCeilingHeadroom}`);
  assert.ok(vagon.localX > WAGON_INTERIOR_BOUNDS.minX && vagon.localX < WAGON_INTERIOR_BOUNDS.maxX);
  assert.ok(cabina.localX > LOCO_INTERIOR_BOUNDS.minX && cabina.localX < LOCO_INTERIOR_BOUNDS.maxX);
});

test('Modular train part groups default to all visible', () => {
  const vis = createDefaultTrainGroupVisibility();
  assert.equal(TRAIN_PART_GROUPS.length, 5);
  for (const grp of TRAIN_PART_GROUPS) {
    assert.equal(vis[grp.id], true);
  }
});

test('Sierra wind simulation steps deterministically within safe bounds', () => {
  const wind = createTrainWindState();
  for (let i = 0; i < 600; i++) {
    stepTrainWind(wind, 0.05);
    assert.ok(wind.intensity >= 0.05 && wind.intensity <= 1.0);
    assert.ok(Number.isFinite(wind.dirX) && Number.isFinite(wind.dirZ));
  }
  assert.ok(wind.time > 25);
});

test('Procedural builders generate valid geometries for locomotive, wagon, skeleton, rails, and forest', () => {
  assertValidBufferGeometry(buildLocomotiveExteriorGeometry(), 'LocomotiveExterior');
  assertValidBufferGeometry(buildLocoInteriorGeometry(), 'LocomotiveInterior');
  assertValidBufferGeometry(buildWagonExteriorGeometry(), 'WagonExterior');
  assertValidBufferGeometry(buildWagonInteriorGeometry(), 'WagonInterior');
  assertValidBufferGeometry(buildWheelSetGeometry(), 'WheelSet');
  assertValidBufferGeometry(buildSeatedMechanicGeometry(), 'SeatedMechanic');
  assertValidBufferGeometry(buildRailChunkGeometry(true), 'RailChunkDetailed');
  assertValidBufferGeometry(
    buildSceneryTileGeometry(getTerrainVariant(0, 0), true, 1),
    'SceneryTileTrackside'
  );
});
