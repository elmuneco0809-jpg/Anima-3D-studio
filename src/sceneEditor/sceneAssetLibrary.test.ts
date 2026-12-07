import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  TRAIN_VEGETATION_WORLD_SCALE,
  buildStandaloneTrainVegetationGeometry,
  type TrainVegetationKind,
} from '../../assets/train';
import {
  createHouseChairProp,
  createHouseLampProp,
  createHousePhoneProp,
  createHouseTableProp,
} from '../../assets/house';
import { createPedroToolsProp } from '../../assets/props';
import { createSceneAssetPool, findUpwardSurfaceHit } from './sceneEditorThree';

const TRAIN_VEG_SPECIES: TrainVegetationKind[] = [
  'pino_ocote',
  'encino',
  'oyamel',
  'arbusto_sierra',
  'pasto_sierra',
];

test('standalone El Ultimo Tren vegetation geometries are non-empty, grounded at y=0, and scaled realistically vs 1.75 m Pedro', () => {
  for (const kind of TRAIN_VEG_SPECIES) {
    const geo = buildStandaloneTrainVegetationGeometry(kind);
    const pos = geo.getAttribute('position');
    const spec = geo.getAttribute('aSpec');
    const col = geo.getAttribute('aColor');

    assert.ok(pos && pos.count > 24, `${kind} should have geometry vertices`);
    assert.ok(spec && spec.count === pos.count, `${kind} should preserve aSpec wind/material tags`);
    assert.ok(col && col.count === pos.count, `${kind} should preserve aColor vertex colors`);

    geo.computeBoundingBox();
    const box = geo.boundingBox!;
    assert.ok(box.min.y >= -0.001 && box.min.y <= 0.05, `${kind} base should sit flush at y=0 (got ${box.min.y})`);

    const worldHeight = (box.max.y - box.min.y) * TRAIN_VEGETATION_WORLD_SCALE[kind];
    if (kind === 'pino_ocote' || kind === 'encino' || kind === 'oyamel') {
      assert.ok(worldHeight >= 2.8 && worldHeight <= 5.5, `${kind} tree height (${worldHeight.toFixed(2)} m) should feel proportional to 1.75 m Pedro`);
    } else if (kind === 'arbusto_sierra') {
      assert.ok(worldHeight >= 0.55 && worldHeight <= 1.5, `${kind} shrub height (${worldHeight.toFixed(2)} m) should be waist-high`);
    } else {
      assert.ok(worldHeight >= 0.3 && worldHeight <= 1.0, `${kind} grass height (${worldHeight.toFixed(2)} m) should be knee-high`);
    }

    geo.dispose();
  }
});

test('house furniture, celular, and Pedro tools props have grounded bounding boxes at y=0', () => {
  const builders = [
    { name: 'mesa_casa', create: () => createHouseTableProp(), minH: 0.75, maxH: 0.92 },
    { name: 'silla_casa', create: () => createHouseChairProp(), minH: 0.72, maxH: 0.95 },
    { name: 'lampara_casa', create: () => createHouseLampProp(), minH: 0.35, maxH: 0.58 },
    { name: 'celular', create: () => createHousePhoneProp(), minH: 0.015, maxH: 0.06 },
    { name: 'herramientas', create: () => createPedroToolsProp(), minH: 0.16, maxH: 0.35 },
  ];

  for (const entry of builders) {
    const handle = entry.create();
    handle.group.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(handle.group);
    assert.ok(!box.isEmpty(), `${entry.name} should have non-empty bounds`);
    assert.ok(Math.abs(box.min.y) < 0.05, `${entry.name} base should be near y=0 (got ${box.min.y})`);
    const h = box.max.y - box.min.y;
    assert.ok(h >= entry.minH && h <= entry.maxH, `${entry.name} height (${h.toFixed(3)} m) out of expected range`);
    handle.dispose();
  }
});

test('createSceneAssetPool shares BufferGeometry and Material references across multiple copies and updates wind uniforms', () => {
  const pool = createSceneAssetPool({
    maxAnisotropy: 1,
    monitorMode: 'videocall',
    routerLeds: {
      power: { on: true, color: '#22c55e' },
      internet: { on: true, color: '#22c55e' },
      wifi: { on: true, color: '#38bdf8' },
    },
    carColor: '#2563eb',
    pickupColor: '#0f766e',
    packetColor: '#f97316',
  });

  const pineA = pool.spawnInstance('p-1', 'pino_ocote');
  const pineB = pool.spawnInstance('p-2', 'pino_ocote');
  const oakA = pool.spawnInstance('o-1', 'encino');

  const getFirstMesh = (root: THREE.Group): THREE.Mesh => {
    let found: THREE.Mesh | null = null;
    root.traverse((obj) => {
      if (!found && (obj as THREE.Mesh).isMesh) found = obj as THREE.Mesh;
    });
    assert.ok(found, 'Expected mesh inside spawned instance');
    return found!;
  };

  const meshA = getFirstMesh(pineA.root);
  const meshB = getFirstMesh(pineB.root);
  const meshOak = getFirstMesh(oakA.root);

  // Two pine instances must share the exact same BufferGeometry AND ShaderMaterial
  assert.strictEqual(meshA.geometry, meshB.geometry);
  assert.strictEqual(meshA.material, meshB.material);
  // Pine and Oak must share the exact same standalone wind ShaderMaterial & textures
  assert.strictEqual(meshA.material, meshOak.material);

  // Independent transforms on copies
  pineA.root.position.set(14, 0, -1);
  pineB.root.position.set(12.5, 0, -1);
  pineB.root.rotation.y = Math.PI / 2;
  assert.equal(pineA.root.rotation.y, 0);
  assert.equal(pineA.root.position.x, 14);

  // Disposing one copy must keep the remaining copy's shared geometry/material intact
  pineB.dispose();
  assert.ok((meshA.geometry as THREE.BufferGeometry).getAttribute('position').count > 24);

  // Stepping wind advances uWindTime on the shared ShaderMaterial
  const shaderMat = meshA.material as THREE.ShaderMaterial;
  const t0 = shaderMat.uniforms.uWindTime.value as number;
  pool.stepWind(0.05, new THREE.Vector3(12, 2, 5));
  const t1 = shaderMat.uniforms.uWindTime.value as number;
  assert.ok(t1 > t0, 'stepWind should advance uWindTime uniform for placed vegetation');
  assert.equal(shaderMat.uniforms.uFogMode.value, 3.0);

  // Also verify house table shares geometries across copies
  const tableA = pool.spawnInstance('t-1', 'mesa_casa');
  const tableB = pool.spawnInstance('t-2', 'mesa_casa');
  assert.strictEqual(getFirstMesh(tableA.root).geometry, getFirstMesh(tableB.root).geometry);
  assert.strictEqual(getFirstMesh(tableA.root).material, getFirstMesh(tableB.root).material);

  // Verify Colocar sobre superficie raycast lands cleanly on top of Mesa (~0.84 m)
  // even when a pine tree stands nearby
  const stage = new THREE.Group();
  tableA.root.position.set(12.3, 0, 0.9);
  stage.add(tableA.root);
  stage.updateMatrixWorld(true);

  const raycaster = new THREE.Raycaster(
    new THREE.Vector3(12.3, 3.0, 2.2),
    new THREE.Vector3(0, -2.16, -1.3).normalize()
  );
  const hit = findUpwardSurfaceHit(raycaster, [stage], null);
  assert.ok(hit, 'Expected upward surface hit on Mesa tabletop');
  assert.ok(
    hit.point.y >= 0.82 && hit.point.y <= 0.87,
    `Expected tabletop hit near y=0.84 m (got ${hit.point.y.toFixed(3)} m)`
  );

  pool.dispose();
});
