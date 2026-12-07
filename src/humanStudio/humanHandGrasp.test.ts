/**
 * HP2.2 — Manos: agarre por dedo. Verifica con cinemática directa (FK pura) que cada dedo se cierra hasta TOCAR el
 * objeto (sin atravesarlo) y que los que no lo alcanzan quedan en la curvatura natural de la pose.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  FINGER_NAMES,
  createHandChains,
  fingerJointPositions,
  fingerSegmentGaps,
  graspShapeSdf,
  poseAnglesFor,
  solveFingerGrasp,
  buildArticulatedHumanHand,
  type GraspShape,
} from './humanHandBuilder';

const side = -1 as const; // mano derecha: palma hacia +X
const chains = createHandChains(side, 1.05);

test('HP2.2 manos: geometría de la cadena — 3 falanges, dedo medio más largo, flexión hacia la palma', () => {
  const len = (n: keyof typeof chains) => chains[n].lengths.reduce((a, b) => a + b, 0);
  assert.ok(len('middle') > len('index') && len('middle') > len('ring') && len('ring') > len('pinky'));
  for (const n of FINGER_NAMES) assert.equal(chains[n].lengths.length, 3);
  // Abierto: la punta del medio queda debajo de la muñeca; flexionado: la punta avanza hacia la palma (+X).
  const open = fingerJointPositions(chains.middle, { spread: 0, flex: [0.04, 0.06, 0.04] });
  const curled = fingerJointPositions(chains.middle, { spread: 0, flex: [1.2, 1.4, 1.0] });
  assert.ok(open[3]!.y < -0.15, `punta abierta y=${open[3]!.y.toFixed(3)}`);
  assert.ok(curled[3]!.x > open[3]!.x + 0.03, 'al flexionar la punta va hacia la palma');
});

test('HP2.2 manos: agarre de manija cilíndrica — los 4 dedos tocan sin atravesar (cada dedo cierra hasta el contacto)', () => {
  // Manija horizontal (eje Z, a lo ancho de la palma) frente a la palma, a la altura de las falanges proximales.
  const shape: GraspShape = {
    kind: 'cylinder',
    center: new THREE.Vector3(0.026, -0.112, 0.0),
    axis: new THREE.Vector3(0, 0, 1),
    radius: 0.013,
    halfLength: 0.07,
  };
  for (const n of ['index', 'middle', 'ring', 'pinky'] as const) {
    const rest = poseAnglesFor(n, 0.4, 0.3, side);
    const r = solveFingerGrasp(chains[n], shape, rest.spread, rest.flex);
    assert.ok(r.contacts.some(Boolean), `${n}: debe tocar la manija (gap ${(r.minGap * 1000).toFixed(1)} mm)`);
    assert.ok(r.minGap > -0.003, `${n}: no debe atravesar (gap ${(r.minGap * 1000).toFixed(1)} mm)`);
    assert.ok(r.angles.flex[0] > 0.2, `${n}: el nudillo cierra`);
  }
});

test('HP2.2 manos: objetos distintos → curvaturas distintas (los dedos se adaptan a la forma)', () => {
  const thin: GraspShape = { kind: 'cylinder', center: new THREE.Vector3(0.024, -0.112, 0), axis: new THREE.Vector3(0, 0, 1), radius: 0.009, halfLength: 0.07 };
  const thick: GraspShape = { kind: 'cylinder', center: new THREE.Vector3(0.04, -0.112, 0), axis: new THREE.Vector3(0, 0, 1), radius: 0.026, halfLength: 0.07 };
  const rest = poseAnglesFor('middle', 0.4, 0.3, side);
  const a = solveFingerGrasp(chains.middle, thin, rest.spread, rest.flex);
  const b = solveFingerGrasp(chains.middle, thick, rest.spread, rest.flex);
  const total = (x: typeof a) => x.angles.flex.reduce((s, v) => s + v, 0);
  assert.ok(total(a) > total(b) + 0.15, `más delgado → más cerrado (${total(a).toFixed(2)} vs ${total(b).toFixed(2)})`);
});

test('HP2.2 manos: objeto fuera de alcance → el dedo queda en la pose natural; caja (teléfono) y cápsula (brazo) válidas', () => {
  const far: GraspShape = { kind: 'sphere', center: new THREE.Vector3(0.5, 0, 0), radius: 0.02 };
  const rest = poseAnglesFor('pinky', 0.3, 0.2, side);
  const r = solveFingerGrasp(chains.pinky, far, rest.spread, rest.flex);
  assert.deepEqual(r.angles.flex, rest.flex);
  assert.equal(r.contacts.some(Boolean), false);
  // SDF de caja y cápsula
  const box: GraspShape = { kind: 'box', center: new THREE.Vector3(), quaternion: new THREE.Quaternion(), halfExtents: new THREE.Vector3(0.034, 0.069, 0.0045) };
  assert.ok(Math.abs(graspShapeSdf(box, new THREE.Vector3(0, 0, 0.0145)) - 0.01) < 1e-9);
  assert.ok(graspShapeSdf(box, new THREE.Vector3(0, 0, 0)) < 0);
  const cap: GraspShape = { kind: 'capsule', a: new THREE.Vector3(0, -0.1, 0), b: new THREE.Vector3(0, 0.1, 0), radius: 0.04 };
  assert.ok(Math.abs(graspShapeSdf(cap, new THREE.Vector3(0.05, 0, 0)) - 0.01) < 1e-9);
  // Brazo (cápsula vertical frente a la palma): los dedos tocan su superficie
  const arm: GraspShape = { kind: 'capsule', a: new THREE.Vector3(0.05, -0.02, 0.0), b: new THREE.Vector3(0.05, -0.22, 0.0), radius: 0.04 };
  const g = solveFingerGrasp(chains.index, arm, 0, poseAnglesFor('index', 0.2, 0, side).flex);
  const gaps = fingerSegmentGaps(chains.index, g.angles, arm);
  assert.ok(Math.min(...gaps) > -0.003 && Math.min(...gaps) < 0.004, `índice apoyado en el brazo (gap ${(Math.min(...gaps) * 1000).toFixed(1)} mm)`);
});

test('HP2.2 manos: la malla aplica el agarre (pivotes = FK pura) y la API clásica sigue funcionando', () => {
  const skin = new THREE.MeshStandardMaterial();
  const hand = buildArticulatedHumanHand({ side, handScale: 1.05, skinMat: skin, castShadow: false, lod: 1 });
  hand.applyPose('puno');
  hand.applyPose('relajada', { index: 0.1 });
  const shape: GraspShape = { kind: 'cylinder', center: new THREE.Vector3(0.026, -0.112, 0), axis: new THREE.Vector3(0, 0, 1), radius: 0.013, halfLength: 0.07 };
  const res = hand.applyGrasp(shape, 'agarre_cilindrico');
  hand.root.updateMatrixWorld(true);
  const tip = new THREE.Vector3(0, -hand.chains.middle.lengths[2], 0);
  hand.middle.tipPivot.localToWorld(tip);
  const fk = fingerJointPositions(hand.chains.middle, res.middle.angles)[3]!;
  assert.ok(tip.distanceTo(fk) < 1e-6, `punta de la malla = FK (${tip.distanceTo(fk)})`);
  assert.ok(hand.lastGrasp !== null);
});

test('HP2.2 manos: si el dedo abierto ya atraviesa el objeto, sale por el lado en que la penetración disminuye', () => {
  const rest = poseAnglesFor('middle', 0.3, 0, side);
  const open = fingerJointPositions(chains.middle, { spread: 0, flex: [chains.middle.limits[0][0], chains.middle.limits[1][0], chains.middle.limits[2][0]] });
  const mid = open[1]!.clone().lerp(open[2]!, 0.5);
  // Objeto del lado de la palma (+X) que muerde la falange media: debe hiperextender (nudillo < 0) hasta apoyarse.
  const palmSide: GraspShape = { kind: 'sphere', center: mid.clone().add(new THREE.Vector3(0.02, 0, 0)), radius: 0.016 };
  const a = solveFingerGrasp(chains.middle, palmSide, 0, rest.flex);
  assert.ok(a.angles.flex[0] < 0, `hiperextiende (nudillo ${a.angles.flex[0].toFixed(3)})`);
  assert.ok(a.minGap > -0.0005 && a.minGap < 0.003, `apoyado sin atravesar (gap ${(a.minGap * 1000).toFixed(2)} mm)`);
  // Objeto del lado del dorso (−X): la salida es flexionando (nunca hundiéndose más).
  const backSide: GraspShape = { kind: 'sphere', center: mid.clone().add(new THREE.Vector3(-0.02, 0, 0)), radius: 0.016 };
  const b = solveFingerGrasp(chains.middle, backSide, 0, rest.flex);
  assert.ok(b.angles.flex[0] > chains.middle.limits[0][0], 'flexiona para salir');
  assert.ok(b.minGap > -0.0005, `sin atravesar (gap ${(b.minGap * 1000).toFixed(2)} mm)`);
});
