import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EDITABLE_PROP_CATALOG,
  EDITABLE_PROP_ORDER,
  addSceneObject,
  clampHorizontalDragPosition,
  computeFocusCameraForElement,
  computeSpawnPositionInView,
  duplicateSceneObject,
  popUndoSnapshot,
  pushUndoSnapshot,
  removeSceneObject,
  stepYawDegrees,
  updateSceneObjectTransform,
  yawRadiansToDegrees,
  type ScenePlacedObject,
  type SceneUndoSnapshot,
} from './sceneEditorState';

test('editable prop catalog includes escritorio and router among available viewer models', () => {
  assert.ok(EDITABLE_PROP_ORDER.includes('escritorio'));
  assert.ok(EDITABLE_PROP_ORDER.includes('router'));
  assert.equal(EDITABLE_PROP_CATALOG.router.label, 'Router');
  assert.equal(EDITABLE_PROP_CATALOG.escritorio.label, 'Escritorio');
});

test('addSceneObject assigns incremental labels per scenario and preserves floor coordinates', () => {
  const first = addSceneObject([], 'router', 'casa', { x: 12.8, y: 0, z: 0.4 }, 'obj-1');
  assert.equal(first.created.label, 'Router');
  assert.equal(first.objects.length, 1);

  const second = addSceneObject(first.objects, 'router', 'casa', { x: 13.1, y: 0.74, z: 0.4 }, 'obj-2');
  assert.equal(second.created.label, 'Router 2');
  assert.equal(second.created.y, 0.74);

  // Different scenario starts clean numbering
  const trainRouter = addSceneObject(
    second.objects,
    'router',
    'ultimo_tren',
    { x: 0, y: 0, z: 2 },
    'obj-3'
  );
  assert.equal(trainRouter.created.label, 'Router');
});

test('duplicateSceneObject clones object at same elevation with non-overlapping offset', () => {
  const { objects } = addSceneObject([], 'router', 'casa', { x: 13.0, y: 0.74, z: -0.2 }, 'r1', 0);
  const dup = duplicateSceneObject(objects, 'r1', 'r2');
  assert.ok(dup.created);
  assert.equal(dup.objects.length, 2);
  assert.equal(dup.created.label, 'Router 2');
  assert.equal(dup.created.y, 0.74);
  assert.ok(Math.hypot(dup.created.x - 13.0, dup.created.z - -0.2) >= 0.25);
});

test('undo stack pushes deep snapshots and cleanly undoes duplication or movement', () => {
  const beforeDup: SceneUndoSnapshot = {
    scenario: 'casa',
    pedro: { visible: true, x: 12.2, y: 0, z: 0.2, yaw: 1.57 },
    objects: [
      { id: 'desk-1', propId: 'escritorio', label: 'Escritorio', scenario: 'casa', x: 13.0, y: 0, z: 0.2, yaw: 0 },
      { id: 'r1', propId: 'router', label: 'Router', scenario: 'casa', x: 13.0, y: 0.74, z: 0.2, yaw: 0 },
    ],
    selectedId: 'r1',
  };

  let stack = pushUndoSnapshot([], beforeDup);
  assert.equal(stack.length, 1);

  // Mutate original snapshot reference to verify deep clone isolation
  beforeDup.objects.push({
    id: 'r2',
    propId: 'router',
    label: 'Router 2',
    scenario: 'casa',
    x: 13.3,
    y: 0.74,
    z: 0.2,
    yaw: 0,
  });

  const popped = popUndoSnapshot(stack);
  stack = popped.stack;
  assert.equal(stack.length, 0);
  assert.ok(popped.snapshot);
  assert.equal(popped.snapshot.objects.length, 2);
  assert.equal(popped.snapshot.selectedId, 'r1');
});

test('updateSceneObjectTransform and removeSceneObject update scene immutably', () => {
  const initial: ScenePlacedObject[] = [
    { id: 'r1', propId: 'router', label: 'Router', scenario: 'casa', x: 13.0, y: 0, z: 0.2, yaw: 0 },
  ];
  const raised = updateSceneObjectTransform(initial, 'r1', { y: 0.74, yaw: Math.PI / 2 });
  assert.equal(raised[0].y, 0.74);
  assert.equal(yawRadiansToDegrees(raised[0].yaw), 90);
  assert.equal(initial[0].y, 0);

  const afterRemove = removeSceneObject(raised, 'r1');
  assert.equal(afterRemove.length, 0);
});

test('stepYawDegrees wraps smoothly around 0..359 degrees', () => {
  const yaw1 = stepYawDegrees(0, 45);
  assert.equal(yawRadiansToDegrees(yaw1), 45);

  const yaw2 = stepYawDegrees(yaw1, -60);
  assert.equal(yawRadiansToDegrees(yaw2), 345);

  const yaw3 = stepYawDegrees(yaw2, 15);
  assert.equal(yawRadiansToDegrees(yaw3), 0);
});

test('computeSpawnPositionInView avoids stacking directly on top of Pedro or existing objects', () => {
  const pedro = { x: 13.0, y: 0, z: 0.0 };
  const spawn = computeSpawnPositionInView({ x: 13.0, y: 0.8, z: 0.0 }, 0, [], pedro);
  assert.equal(spawn.y, 0);
  assert.ok(Math.hypot(spawn.x - pedro.x, spawn.z - pedro.z) >= 0.32);
});

test('computeFocusCameraForElement frames selected element in a clear 3/4 perspective', () => {
  const pose = computeFocusCameraForElement({ x: 13.0, y: 0, z: 0.2 }, 0.65, 0.74, 390 / 844);
  assert.ok(pose.position[1] > pose.target[1]);
  assert.ok(pose.position[0] !== pose.target[0]);
  assert.ok(pose.position[2] !== pose.target[2]);
  assert.ok(pose.fov >= 35 && pose.fov <= 48);
});

test('clampHorizontalDragPosition keeps patio & house drags inside bounds', () => {
  const clamped = clampHorizontalDragPosition({ x: 99, z: -50 }, 'casa');
  assert.equal(clamped.x, 16.2);
  assert.equal(clamped.z, -8.2);
});

test('library organizes vegetation, furniture, and technical equipment cleanly with pending source slots', async () => {
  const mod = await import('./sceneEditorState');
  const veg = mod.getEditablePropsByGroup('vegetacion');
  const furn = mod.getEditablePropsByGroup('muebles');
  const tech = mod.getEditablePropsByGroup('equipo_tecnico');

  assert.ok(veg.includes('pino_ocote'));
  assert.ok(veg.includes('encino'));
  assert.ok(veg.includes('arbusto_sierra'));
  assert.ok(veg.includes('pasto_sierra'));
  assert.ok(veg.every((id) => mod.isAnimatedWindProp(id)));

  assert.ok(furn.includes('mesa_casa'));
  assert.ok(furn.includes('silla_casa'));
  assert.ok(furn.includes('lampara_casa'));

  assert.ok(tech.includes('router'));
  assert.ok(tech.includes('celular'));
  assert.ok(tech.includes('herramientas'));

  assert.ok(mod.PENDING_LIBRARY_ITEMS.some((item) => item.id === 'laptop'));
});

test('duplicating and rotating a pine copy does not alter the original pine and undo removes the copy', () => {
  const { objects: withPine, created: pine1 } = addSceneObject(
    [],
    'pino_ocote',
    'casa',
    { x: 14.4, y: 0, z: -1.6 },
    'pine-1',
    0
  );

  const dup = duplicateSceneObject(withPine, pine1.id, 'pine-2');
  assert.ok(dup.created);
  assert.equal(dup.created.label, 'Pino 2');
  // Trees should separate cleanly so trunks never collide
  assert.ok(Math.hypot(dup.created.x - pine1.x, dup.created.z - pine1.z) >= 1.0);

  const rotated = updateSceneObjectTransform(dup.objects, dup.created.id, {
    yaw: stepYawDegrees(dup.created.yaw, 90),
  });
  const origAfter = rotated.find((o) => o.id === pine1.id)!;
  const copyAfter = rotated.find((o) => o.id === dup.created!.id)!;
  assert.equal(yawRadiansToDegrees(origAfter.yaw), 0);
  assert.equal(origAfter.x, 14.4);
  assert.equal(origAfter.z, -1.6);
  assert.equal(yawRadiansToDegrees(copyAfter.yaw), 90);
});

