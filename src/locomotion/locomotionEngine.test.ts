import assert from 'node:assert/strict';
import test from 'node:test';
import {
  LOCOMOTION_MOTION_CATALOG,
  TEST_COURSES,
  computeCharacterSeedOffset,
  createDefaultLocomotionLabConfig,
  evaluateHumanLocomotionAt,
  evaluateLegacyV1Frame,
  getBuiltInHumanProportions,
  getMotionsByCategory,
  parseLocomotionConfigJson,
  sampleLocomotionCourse,
  serializeLocomotionConfig,
  solveTwoBoneLegIK,
  computeFootSurfaceAlignment,
  type LocomotionLabConfig,
} from './index';

function dist3(
  a: { x: number; y: number; z: number },
  b: { x: number; y: number; z: number }
): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

function makeConfig(patch: Partial<LocomotionLabConfig> = {}): LocomotionLabConfig {
  const base = createDefaultLocomotionLabConfig();
  return {
    ...base,
    ...patch,
    params: {
      ...base.params,
      ...(patch.params ?? {}),
    },
    layers: {
      ...base.layers,
      ...(patch.layers ?? {}),
    },
  };
}

test('Analytical 2-bone leg IK preserves exact bone lengths, forward knee pole, and pelvis drop', () => {
  const thigh = 0.405;
  const shin = 0.37;
  const hip = { x: 0.106, y: 0.875, z: 0 };

  const targets = [
    { x: 0.106, y: 0.11, z: 0.0 },
    { x: 0.106, y: 0.24, z: 0.28 }, // raised stair step
    { x: 0.106, y: 0.12, z: -0.25 }, // trailing push-off
    { x: 0.14, y: 0.35, z: 0.18 }, // deep squat / obstacle clear
  ];

  for (const target of targets) {
    const sol = solveTwoBoneLegIK({
      hip,
      targetAnkle: target,
      thighLength: thigh,
      shinLength: shin,
      poleDir: { x: 0, y: 0, z: 1 },
    });
    const dThigh = dist3(sol.hip, sol.knee);
    const dShin = dist3(sol.knee, sol.ankle);
    assert.ok(Math.abs(dThigh - thigh) < 1e-4, `thigh length mismatch: ${dThigh}`);
    assert.ok(Math.abs(dShin - shin) < 1e-4, `shin length mismatch: ${dShin}`);
    assert.ok(sol.kneeFlexRad >= 0.034 && sol.kneeFlexRad <= 2.4, `knee flex out of bounds: ${sol.kneeFlexRad}`);
    // Knee must bend forward (+Z relative to hip-ankle midpoint)
    const midZ = (sol.hip.z + sol.ankle.z) * 0.5;
    assert.ok(sol.knee.z >= midZ - 0.02, `knee inverted backward: kneeZ=${sol.knee.z}, midZ=${midZ}`);
  }

  // Over-extended target must report positive pelvis drop compensation
  const farTarget = { x: 0.106, y: -0.1, z: 0.45 };
  const farSol = solveTwoBoneLegIK({
    hip,
    targetAnkle: farTarget,
    thighLength: thigh,
    shinLength: shin,
    poleDir: { x: 0, y: 0, z: 1 },
  });
  assert.ok(farSol.pelvisDropNeeded > 0.05, `expected pelvis drop > 0.05, got ${farSol.pelvisDropNeeded}`);

  // Uphill slope normal tilts foot pitch
  const align = computeFootSurfaceAlignment(0, Math.cos(0.22), -Math.sin(0.22), 0);
  assert.ok(Math.abs(align.pitchRad) > 0.15, `expected foot pitch adaptation on slope, got ${align.pitchRad}`);
});

test('All 12 walk variants evaluate cleanly and exhibit genuine biomechanical differences', () => {
  const walks = getMotionsByCategory('caminata');
  assert.equal(walks.length, 12);

  const pedroProps = getBuiltInHumanProportions('pedro');
  const normal = evaluateHumanLocomotionAt(
    makeConfig({ motionId: 'normal', courseId: 'plano' }),
    pedroProps,
    0.42
  );
  const sigilosa = evaluateHumanLocomotionAt(
    makeConfig({ motionId: 'sigilosa', courseId: 'plano' }),
    pedroProps,
    0.42
  );
  const encorvada = evaluateHumanLocomotionAt(
    makeConfig({ motionId: 'encorvada', courseId: 'plano' }),
    pedroProps,
    0.42
  );

  // Stealth walk lowers pelvis significantly compared to normal walk
  assert.ok(
    sigilosa.pelvisLocalPos.y < normal.pelvisLocalPos.y - 0.04,
    `stealth crouch too shallow: normal=${normal.pelvisLocalPos.y}, stealth=${sigilosa.pelvisLocalPos.y}`
  );
  // Hunched walk leans torso further forward than normal walk
  assert.ok(
    encorvada.spineRot.x > normal.spineRot.x + 0.15,
    `hunched torso lean insufficient: normal=${normal.spineRot.x}, hunched=${encorvada.spineRot.x}`
  );

  // Limping walk exhibits genuine L/R asymmetry across a full cycle
  let maxKneeDiff = 0;
  let maxPelvisRoll = 0;
  for (let i = 0; i < 40; i++) {
    const t = i * 0.05;
    const f = evaluateHumanLocomotionAt(
      makeConfig({ motionId: 'cojeando', courseId: 'plano' }),
      pedroProps,
      t
    );
    maxKneeDiff = Math.max(maxKneeDiff, Math.abs(f.leftLeg.kneeFlex - f.rightLeg.kneeFlex));
    maxPelvisRoll = Math.max(maxPelvisRoll, Math.abs(f.pelvisRot.z));
  }
  assert.ok(maxKneeDiff > 0.2, `limping gait lacks knee asymmetry: ${maxKneeDiff}`);
  assert.ok(maxPelvisRoll > 0.04, `limping gait lacks pelvic roll: ${maxPelvisRoll}`);

  // All 12 walk variants produce finite values for Pedro, Leo (child), and Rosa (older adult)
  for (const w of walks) {
    const props =
      w.id === 'infantil'
        ? getBuiltInHumanProportions('leo')
        : w.id === 'adulto_mayor'
          ? getBuiltInHumanProportions('rosa')
          : pedroProps;
    const frame = evaluateHumanLocomotionAt(
      makeConfig({ motionId: w.id, courseId: 'plano' }),
      props,
      0.65
    );
    assert.ok(Number.isFinite(frame.pelvisLocalPos.y), `non-finite pelvis for ${w.id}`);
    assert.ok(Number.isFinite(frame.leftLeg.kneeFlex), `non-finite knee for ${w.id}`);
    assert.ok(frame.speedMs > 0.1, `expected positive speed for ${w.id}`);
  }
});

test('All 6 run/jog variants exhibit true double-airborne flight phase and speed-correlated lean', () => {
  const runs = getMotionsByCategory('carrera');
  assert.equal(runs.length, 6);

  const elenaProps = getBuiltInHumanProportions('elena-adult-f');
  for (const r of runs) {
    let sawAirborne = false;
    let maxElbow = 0;
    for (let i = 0; i < 60; i++) {
      const f = evaluateHumanLocomotionAt(
        makeConfig({ characterId: 'elena-adult-f', motionId: r.id, courseId: 'pasillo' }),
        elenaProps,
        i * 0.025
      );
      if (f.isAirborne && !f.leftLeg.isGrounded && !f.rightLeg.isGrounded) {
        sawAirborne = true;
      }
      maxElbow = Math.max(maxElbow, f.leftArm.elbowFlex, f.rightArm.elbowFlex);
    }
    assert.ok(sawAirborne, `run variant ${r.id} never reached true double-airborne phase`);
    assert.ok(maxElbow > 0.8, `run variant ${r.id} lacks athletic elbow flexion: ${maxElbow}`);
  }

  const jog = evaluateHumanLocomotionAt(
    makeConfig({ motionId: 'trote_ligero', courseId: 'pasillo' }),
    elenaProps,
    0.5
  );
  const sprint = evaluateHumanLocomotionAt(
    makeConfig({ motionId: 'sprint', courseId: 'pasillo' }),
    elenaProps,
    0.5
  );
  assert.ok(sprint.speedMs > jog.speedMs * 1.4, `sprint should be faster than jog`);
  assert.ok(sprint.spineRot.x > jog.spineRot.x, `sprint should lean forward more than jog`);
});

test('Zero-slip foot-lock in root_motion and no double-displacement in fijo mode', () => {
  const pedroProps = getBuiltInHumanProportions('pedro');
  const rootCfg = makeConfig({
    motionId: 'normal',
    courseId: 'plano',
    params: { ...createDefaultLocomotionLabConfig().params, displacementMode: 'root_motion' },
  });

  // Sample consecutive frames and inspect left foot drift whenever locked in mid_stance
  let checkedSamples = 0;
  let maxDriftZ = 0;
  let prevFrame = evaluateHumanLocomotionAt(rootCfg, pedroProps, 0.2);
  for (let i = 1; i <= 120; i++) {
    const t = 0.2 + i * 0.01;
    const curr = evaluateHumanLocomotionAt(rootCfg, pedroProps, t);
    if (
      prevFrame.leftLeg.contactPhase === 'mid_stance' &&
      curr.leftLeg.contactPhase === 'mid_stance' &&
      Math.abs(curr.rootPos.z - prevFrame.rootPos.z) < 0.2
    ) {
      const driftZ = Math.abs(curr.leftLeg.footContactWorld.z - prevFrame.leftLeg.footContactWorld.z);
      maxDriftZ = Math.max(maxDriftZ, driftZ);
      checkedSamples++;
    }
    prevFrame = curr;
  }
  assert.ok(checkedSamples > 10, `expected >10 mid_stance samples, got ${checkedSamples}`);
  assert.ok(maxDriftZ < 0.01, `foot slipped during locked mid_stance: maxDriftZ=${maxDriftZ}`);

  // In 'fijo' mode root position stays strictly fixed at origin
  const fijoCfg = makeConfig({
    motionId: 'normal',
    courseId: 'plano',
    params: { ...createDefaultLocomotionLabConfig().params, displacementMode: 'fijo' },
  });
  const fA = evaluateHumanLocomotionAt(fijoCfg, pedroProps, 0.5);
  const fB = evaluateHumanLocomotionAt(fijoCfg, pedroProps, 2.3);
  assert.equal(fA.rootPos.z, 0);
  assert.equal(fB.rootPos.z, 0);
});

test('Turns pivot with active stepping feet and reach target heading', () => {
  const danielProps = getBuiltInHumanProportions('daniel');
  const turns = getMotionsByCategory('giros');
  assert.equal(turns.length, 8);

  const cfg90 = makeConfig({ characterId: 'daniel', motionId: 'giro_90', courseId: 'plano' });
  const start = evaluateHumanLocomotionAt(cfg90, danielProps, 0.02);
  let sawSteppingFoot = false;
  let maxYaw = 0;
  for (let i = 0; i <= 50; i++) {
    const f = evaluateHumanLocomotionAt(cfg90, danielProps, i * 0.04);
    maxYaw = Math.max(maxYaw, Math.abs(f.rootYaw));
    if (!f.leftLeg.isGrounded || !f.rightLeg.isGrounded) {
      sawSteppingFoot = true;
    }
  }
  assert.ok(Math.abs(start.rootYaw) < 0.15, `turn should start near 0 yaw`);
  assert.ok(maxYaw > Math.PI * 0.45, `90-degree turn should reach ~pi/2, got ${maxYaw}`);
  assert.ok(sawSteppingFoot, `90-degree turn must lift feet to step instead of rigid spinning`);
});

test('Jumps follow 7-phase choreography and respond to configurable gravity', () => {
  const pedroProps = getBuiltInHumanProportions('pedro');
  const jumps = getMotionsByCategory('saltos');
  assert.equal(jumps.length, 7);

  const lowG = makeConfig({
    motionId: 'salto_vertical',
    courseId: 'plano',
    params: { ...createDefaultLocomotionLabConfig().params, gravity: 5.5 },
  });
  const highG = makeConfig({
    motionId: 'salto_vertical',
    courseId: 'plano',
    params: { ...createDefaultLocomotionLabConfig().params, gravity: 15.0 },
  });

  let peakLowG = 0;
  let peakHighG = 0;
  const phasesSeen = new Set<string>();
  for (let i = 0; i <= 100; i++) {
    const t = i * 0.026;
    const fLow = evaluateHumanLocomotionAt(lowG, pedroProps, t);
    const fHigh = evaluateHumanLocomotionAt(highG, pedroProps, t);
    peakLowG = Math.max(peakLowG, fLow.rootPos.y);
    peakHighG = Math.max(peakHighG, fHigh.rootPos.y);
    phasesSeen.add(fLow.phaseLabel);
  }
  assert.ok(peakLowG > peakHighG * 1.4, `lower gravity must jump higher: lowG=${peakLowG}, highG=${peakHighG}`);
  assert.ok(phasesSeen.size >= 5, `jump should traverse distinct phases, saw: ${[...phasesSeen].join(', ')}`);
});

test('Transitions smoothly accelerate/decelerate and terrain courses adapt IK foot heights', () => {
  const pedroProps = getBuiltInHumanProportions('pedro');
  const transCfg = makeConfig({
    motionId: 'reposo_a_carrera_progresiva',
    courseId: 'pasillo',
  });
  const f0 = evaluateHumanLocomotionAt(transCfg, pedroProps, 0.05);
  const fMid = evaluateHumanLocomotionAt(transCfg, pedroProps, 3.0);
  const fFast = evaluateHumanLocomotionAt(transCfg, pedroProps, 5.4);
  assert.ok(f0.speedMs < 0.25, `idle-to-run should start near rest, got ${f0.speedMs}`);
  assert.ok(fMid.speedMs > f0.speedMs + 0.5, `mid transition should be walking faster: f0=${f0.speedMs}, fMid=${fMid.speedMs}`);
  assert.ok(fFast.speedMs > 2.2, `end of idle-to-run should reach running speed, got ${fFast.speedMs}`);

  // All 7 test courses evaluate cleanly
  assert.equal(TEST_COURSES.length, 7);
  const rampSample = sampleLocomotionCourse('pendiente', 0, 1.5);
  assert.ok(rampSample.height > 0.1 && rampSample.normalZ < -0.1, `ramp height/normal invalid`);
  const platSample = sampleLocomotionCourse('plataforma', 0, -1.0);
  assert.ok(platSample.height > 0.55, `platform height expected >0.55m, got ${platSample.height}`);

  // Climbing stairs produces distinct left/right ground heights with valid IK (zero world floor penetration)
  const stairsCfg = makeConfig({ motionId: 'decidida', courseId: 'escaleras' });
  let sawSplitStepHeights = false;
  for (let i = 0; i < 80; i++) {
    const f = evaluateHumanLocomotionAt(stairsCfg, pedroProps, i * 0.05);
    if (Math.abs(f.leftLeg.groundY - f.rightLeg.groundY) > 0.06) {
      sawSplitStepHeights = true;
      assert.ok(
        f.leftLeg.footContactWorld.y >= f.leftLeg.groundY - 0.015 &&
          f.rightLeg.footContactWorld.y >= f.rightLeg.groundY - 0.015,
        `foot sank below stair tread: L=${f.leftLeg.footContactWorld.y} (g=${f.leftLeg.groundY}), R=${f.rightLeg.footContactWorld.y} (g=${f.rightLeg.groundY})`
      );
    }
  }
  assert.ok(sawSplitStepHeights, `stairs course should place L/R feet on different step heights`);
});

test('Secondary motion seed differentiation, body layer blending, legacy v1 comparator, and JSON export', () => {
  assert.notEqual(
    computeCharacterSeedOffset('pedro'),
    computeCharacterSeedOffset('elena-adult-f'),
    'different characters must receive distinct secondary motion phase seeds'
  );

  // Layered walk + talk + head gaze + expression preserves both locomotion and facial hints
  const pedroProps = getBuiltInHumanProportions('pedro');
  const layerCfg = makeConfig({
    motionId: 'normal',
    courseId: 'plano',
    layers: {
      headLookEnabled: true,
      headLookYawDeg: 28,
      headLookPitchDeg: -6,
      armOverride: 'ninguno',
      facialExpression: 'sonrisa',
      talking: true,
      secondaryEnabled: true,
    },
  });
  let maxTalkJaw = 0;
  for (let i = 0; i < 20; i++) {
    const f = evaluateHumanLocomotionAt(layerCfg, pedroProps, i * 0.07);
    maxTalkJaw = Math.max(maxTalkJaw, f.facial.talkJawOpen);
    assert.equal(f.facial.expression, 'sonrisa');
    assert.ok(f.facial.headLookYaw > 0.35, `head look yaw not applied`);
  }
  assert.ok(maxTalkJaw > 0.25, `talking layer should animate jaw`);

  // Legacy v1 comparator vs v2 produces clearly different pelvic/ankle articulation
  const v2 = evaluateHumanLocomotionAt(layerCfg, pedroProps, 0.72);
  const v1 = evaluateLegacyV1Frame(layerCfg.motionId, pedroProps, layerCfg.params, 0.72);
  assert.equal(v1.isLegacyV1, true);
  assert.equal(v2.isLegacyV1, false);
  assert.equal(v1.leftLeg.anklePitch, 0, 'legacy v1 had rigid zero ankle pitch');

  // Strict timestamp determinism (frame-rate independent)
  const detA = evaluateHumanLocomotionAt(layerCfg, pedroProps, 1.375);
  const detB = evaluateHumanLocomotionAt(layerCfg, pedroProps, 1.375);
  assert.deepEqual(detA, detB);

  // Versioned JSON export & import round-trip
  const json = serializeLocomotionConfig(layerCfg);
  const parsed = parseLocomotionConfigJson(json);
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(parsed.config.motionId, layerCfg.motionId);
    assert.equal(parsed.config.layers.talking, true);
    assert.equal(parsed.config.layers.headLookYawDeg, 28);
  }
  const bad = parseLocomotionConfigJson('{"format":"wrong-format"}');
  assert.equal(bad.ok, false);

  // Sanity check catalog size (12 walks + 6 runs + 8 turns + 7 jumps + 6 transitions = 39)
  assert.equal(LOCOMOTION_MOTION_CATALOG.length, 39);
});
