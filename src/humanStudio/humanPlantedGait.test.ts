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

// ── HP2.3: carrera en el mismo modelo ────────────────────────────────────────────────────────────────────────────
import { gaitRunness } from './humanPlantedGait';

const ikError = (g: ReturnType<typeof evaluatePlantedGait>) => {
  let worst = 0;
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
  return worst;
};

test('HP2.3 carrera: zancada y cadencia de corredor, fase de vuelo y transición continua', () => {
  const vr = 3.2;
  assert.equal(gaitRunness(1.3, props.legLength), 0);
  assert.ok(gaitRunness(vr, props.legLength) > 0.99);
  const Dr = gaitCycleLength(props, vr);
  const cadence = (2 * vr) / Dr; // pasos/s
  assert.ok(cadence > 2.4 && cadence < 3.2, `cadencia ${cadence.toFixed(2)} pasos/s`);
  // Monótona (la fase por distancia no salta en la transición)
  let prev = 0;
  for (let s = 0.3; s <= 5; s += 0.05) {
    const d = gaitCycleLength(props, s);
    assert.ok(d >= prev - 1e-9, `zancada no monótona en ${s.toFixed(2)} m/s`);
    prev = d;
  }
  let flight = 0;
  const N = 200;
  for (let i = 0; i < N; i++) {
    const g = evaluatePlantedGait({ phase: i / N, speed: vr, props });
    if (!g.stance.L && !g.stance.R) flight++;
  }
  assert.ok(flight / N > 0.2 && flight / N < 0.45, `fase de vuelo ${((flight / N) * 100).toFixed(0)} %`);
});

test('HP2.3 carrera: pie apoyado quieto, IK llega, talón alto en el balanceo, codos doblados', () => {
  const vr = 3.2;
  const Dr = gaitCycleLength(props, vr);
  const beta = gaitStanceFraction(vr, props.legLength);
  let worstSlide = 0;
  let prev: number | null = null;
  let worstIk = 0;
  let maxHeel = 0;
  for (let i = 0; i <= 200; i++) {
    const c = i / 200;
    const g = evaluatePlantedGait({ phase: c, speed: vr, props });
    worstIk = Math.max(worstIk, ikError(g));
    const u = c / beta;
    if (u > 0.12 && u < 0.42) {
      const worldZ = c * Dr + g.ankleTargets.L[2];
      if (prev !== null) worstSlide = Math.max(worstSlide, Math.abs(worldZ - prev));
      prev = worldZ;
    }
    if (!g.stance.L) maxHeel = Math.max(maxHeel, g.ankleTargets.L[1]);
    assert.ok(g.elbowL[0] < -1.0 && g.elbowR[0] < -1.0, 'codos ≈ 90° al correr');
  }
  assert.ok(worstSlide < 1e-6, `deriva del pie apoyado ${(worstSlide * 1000).toFixed(3)} mm`);
  assert.ok(worstIk < 0.015, `error de IK ${(worstIk * 1000).toFixed(1)} mm`);
  const L = props.thighLength + props.shinLength;
  assert.ok(maxHeel > 0.2 * L, `el talón sube ${(maxHeel / L).toFixed(2)}·pierna`);
});
