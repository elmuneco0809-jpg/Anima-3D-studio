/**
 * HP2.2 — Marcha con pie plantado: el pie de apoyo no patina, la IK llega al tobillo objetivo, los brazos van
 * opuestos a las piernas y la pelvis describe el péndulo invertido.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { computeStylizedHumanProportions, createElenaProfile } from './humanPresets';
import { evaluatePlantedGait, gaitCycleLength, gaitStanceFraction } from './humanPlantedGait';

const props = computeStylizedHumanProportions(createElenaProfile());
const v = 1.05;
const D = gaitCycleLength(props, v);

test('HP2.2 marcha: zancada humana (paso 0.5–0.8 m a ~1 m/s, 1.5–2.1 pasos/s) y apoyo ≈ 60 %', () => {
  const step = D / 2;
  assert.ok(step > 0.5 && step < 0.8, `paso ${step.toFixed(2)} m`);
  const cadence = v / step;
  assert.ok(cadence > 1.5 && cadence < 2.1, `cadencia ${cadence.toFixed(2)} pasos/s`);
  const b = gaitStanceFraction(v);
  assert.ok(b > 0.55 && b < 0.65);
});

test('HP2.2 marcha: con fase = distancia/ciclo, el pie apoyado queda QUIETO en el mundo (planta)', () => {
  const beta = gaitStanceFraction(v);
  let worst = 0;
  let prev: number | null = null;
  for (let s = 0; s <= D; s += D / 400) {
    const c = s / D;
    const u = c / beta;
    const g = evaluatePlantedGait({ phase: c, speed: v, props });
    if (u > 0.16 && u < 0.58) {
      const worldZ = s + g.ankleTargets.L[2]; // la raíz avanza s en +Z
      if (prev !== null) worst = Math.max(worst, Math.abs(worldZ - prev));
      prev = worldZ;
      assert.ok(g.stance.L);
    }
  }
  assert.ok(worst < 1e-6, `deriva del tobillo apoyado ${(worst * 1000).toFixed(4)} mm por muestra`);
});

test('HP2.2 marcha: la cinemática directa de los ángulos llega al tobillo objetivo (IK de dos huesos)', () => {
  let worst = 0;
  for (let c = 0; c < 1; c += 0.05) {
    const g = evaluatePlantedGait({ phase: c, speed: v, props });
    const pelvis = new THREE.Object3D();
    pelvis.position.set(...g.pelvisPos);
    pelvis.rotation.set(...g.pelvisRot);
    for (const [side, hipR, kneeR, target] of [
      [1, g.hipL, g.kneeL, g.ankleTargets.L],
      [-1, g.hipR, g.kneeR, g.ankleTargets.R],
    ] as const) {
      const hip = new THREE.Object3D();
      hip.position.set(side * props.legColX, 0, 0);
      hip.rotation.set(...hipR);
      const knee = new THREE.Object3D();
      knee.position.set(0, -props.thighLength, 0);
      knee.rotation.set(...kneeR);
      const ankle = new THREE.Object3D();
      ankle.position.set(0, -props.shinLength, 0);
      pelvis.add(hip);
      hip.add(knee);
      knee.add(ankle);
      pelvis.updateMatrixWorld(true);
      const p = new THREE.Vector3();
      ankle.getWorldPosition(p);
      worst = Math.max(worst, p.distanceTo(new THREE.Vector3(...target)));
      pelvis.remove(hip);
    }
  }
  assert.ok(worst < 0.012, `error máximo de IK ${(worst * 1000).toFixed(1)} mm`);
});

test('HP2.2 marcha: brazos opuestos a la pierna de su lado y pelvis más alta a media zancada', () => {
  const g0 = evaluatePlantedGait({ phase: 0, speed: v, props });
  assert.ok(g0.ankleTargets.L[2] > g0.ankleTargets.R[2], 'en fase 0 el pie izquierdo va adelante');
  assert.ok(g0.shoulderL[0] > 0.05 && g0.shoulderR[0] < -0.05, 'brazo izquierdo atrás, derecho adelante');
  const beta = gaitStanceFraction(v);
  const ys = Array.from({ length: 40 }, (_, i) => evaluatePlantedGait({ phase: i / 40, speed: v, props }).pelvisPos[1]);
  const yDouble = ys[1]!;
  const yMid = ys[Math.round((beta / 2) * 40)]!;
  assert.ok(yMid - yDouble > 0.01, `péndulo invertido: ${((yMid - yDouble) * 100).toFixed(1)} cm`);
  assert.ok(Math.max(...ys) - Math.min(...ys) < 0.07, 'oscilación vertical humana (< 7 cm)');
});
