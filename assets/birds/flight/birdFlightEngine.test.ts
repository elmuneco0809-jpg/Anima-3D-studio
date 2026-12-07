import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BIRD_FLIGHT_AUTONOMOUS_LIST,
  BIRD_FLIGHT_DEMOS,
  BIRD_FLIGHT_MANEUVERS,
  BIRD_FLIGHT_PROFILES,
  BIRD_SPECIES_CATALOG,
  applyManeuverTemplate,
  bakeFlightConfigForExport,
  buildEnvironmentPresetFlight,
  compileFlightTrajectory,
  computeBirdFlightPose,
  createAutonomousFlightRuntime,
  createBirdRig,
  createDefaultBirdConfig,
  createDemoFlightConfig,
  evaluateBirdFlightAtTime,
  getEffectiveFlightLimits,
  getFlightEnvironmentData,
  getFlightProfileForSpecies,
  getFlightProfileIdForSpecies,
  parseBirdFlightConfigJson,
  resolvePointObstacleAvoidance,
  serializeBirdFlightConfig,
  stepAutonomousFlight,
  validateLandingPoint,
  type BirdFlightAutonomousMode,
} from '../index';

function assertFiniteTuple3(v: readonly [number, number, number], label: string) {
  assert.equal(v.length, 3, `${label} must be 3-tuple`);
  for (let i = 0; i < 3; i++) {
    assert.ok(Number.isFinite(v[i]), `${label}[${i}] must be finite, got ${v[i]}`);
  }
}

test('all 15 bird species map cleanly to the 7 differentiated flight profiles', () => {
  assert.equal(Object.keys(BIRD_FLIGHT_PROFILES).length, 7);
  const usedProfiles = new Set<string>();
  for (const sp of BIRD_SPECIES_CATALOG) {
    const pid = getFlightProfileIdForSpecies(sp.id);
    const prof = getFlightProfileForSpecies(sp.id);
    assert.equal(prof.id, pid);
    usedProfiles.add(pid);
    assert.ok(prof.cruiseSpeed > 0 && prof.maxSpeed >= prof.cruiseSpeed);
    assert.ok(prof.flapFreqHz > 0 && prof.flapAmplitude > 0);
  }
  assert.equal(usedProfiles.size, 7, 'All 7 profiles must be used by the 15 species');

  // Verify species-specific differentiation
  const eagle = getFlightProfileForSpecies('aguila');
  const hummingbird = getFlightProfileForSpecies('colibri');
  const hen = getFlightProfileForSpecies('gallina');
  const duck = getFlightProfileForSpecies('pato');
  const owl = getFlightProfileForSpecies('buho');

  assert.ok(eagle.glidePreference > 0.65, 'Eagle must favor prolonged soaring/gliding');
  assert.ok(hummingbird.canHover && hummingbird.canFlyLateral && hummingbird.canFlyBackward);
  assert.ok(hummingbird.flapFreqHz > eagle.flapFreqHz * 4, 'Hummingbird wingbeat must be much faster than eagle');
  assert.ok(hen.isShortHopFlyer && hen.maxAltitude < 3.0, 'Hen must be restricted to short assisted flights');
  assert.ok(owl.glidePreference > 0.45 && owl.cruiseSpeed < eagle.cruiseSpeed);
  assert.ok(duck.aquaticAnchors && duck.aquaticAnchors.waterlineOffsetY > 0, 'Duck must define aquatic anchors for future extension');
});

test('age stage limits restrict pollito and juvenil flight performance', () => {
  const eagleAdult = getEffectiveFlightLimits('aguila', 'adulto');
  const eagleJuv = getEffectiveFlightLimits('aguila', 'juvenil');
  assert.ok(eagleJuv.maxAltitude < eagleAdult.maxAltitude);
  assert.ok(eagleJuv.maxSpeed < eagleAdult.maxSpeed);
  assert.ok(eagleJuv.maxFlightRange < eagleAdult.maxFlightRange);

  const chickLimits = getEffectiveFlightLimits('pollito', 'adulto');
  assert.ok(chickLimits.maxAltitude <= 0.6, 'Pollito must stay near ground flutter hops');
  assert.ok(chickLimits.maxSpeed <= 2.2);
});

test('all 6 required demos compile, run without NaN, and exhibit characteristic flight states', () => {
  assert.equal(BIRD_FLIGHT_DEMOS.length, 6);

  const seenStatesByDemo = new Map<string, Set<string>>();

  for (const demo of BIRD_FLIGHT_DEMOS) {
    const cfg = createDemoFlightConfig(demo.id);
    const compiled = compileFlightTrajectory(cfg);
    assert.ok(compiled.totalDurationSec > 1.0, `${demo.id} must have positive duration`);
    assert.ok(compiled.samplePolyline.length >= 10, `${demo.id} must generate smooth curve polyline`);

    const states = new Set<string>();
    let maxGlide = 0;
    let maxHover = 0;
    let maxAlt = 0;
    const steps = 40;
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * compiled.totalDurationSec;
      const sample = evaluateBirdFlightAtTime(cfg, t, undefined, compiled);
      assertFiniteTuple3(sample.position, `${demo.id}.pos@${t.toFixed(2)}`);
      assertFiniteTuple3(sample.velocity, `${demo.id}.vel@${t.toFixed(2)}`);
      assert.ok(Number.isFinite(sample.yawRad) && Number.isFinite(sample.pitchRad) && Number.isFinite(sample.bankRad));
      assert.ok(sample.position[1] >= -0.05, `${demo.id} must not sink below ground`);
      states.add(sample.state);
      maxGlide = Math.max(maxGlide, sample.glideWeight);
      maxHover = Math.max(maxHover, sample.hoverWeight);
      maxAlt = Math.max(maxAlt, sample.altitudeM);

      const pose = computeBirdFlightPose(sample, cfg.species, t, 5);
      assert.ok(Number.isFinite(pose.wingL.shoulderRoll) && Number.isFinite(pose.wingR.shoulderRoll));
      assert.ok(Number.isFinite(pose.tailPitch) && Number.isFinite(pose.bodyPitch));
    }
    seenStatesByDemo.set(demo.id, states);

    if (demo.id === 'demo_aguila_bosque') {
      assert.ok(maxGlide > 0.5, 'Eagle demo must demonstrate soaring/gliding');
      assert.ok(maxAlt > 2.5, 'Eagle demo must soar above forest canopy');
    } else if (demo.id === 'demo_guacamaya_rama') {
      assert.ok(states.has('despegue') || states.has('ascenso'), 'Macaw must take off');
      assert.ok(states.has('aterrizaje') || states.has('posado') || states.has('recuperacion_equilibrio'), 'Macaw must land on branch');
    } else if (demo.id === 'demo_gallina_percha') {
      assert.ok(maxAlt >= 0.7 && maxAlt <= 2.6, 'Hen must hop onto elevated perch without soaring high');
    } else if (demo.id === 'demo_colibri_flor') {
      assert.ok(maxHover > 0.5, 'Hummingbird demo must hover steadily in front of flower');
    } else if (demo.id === 'demo_buho_descenso') {
      assert.ok(states.has('descenso') || states.has('aproximacion'), 'Owl demo must perform controlled descent');
    }
  }

  // Collectively across the 6 demos, major locomotion states are exercised
  const allStates = new Set<string>();
  for (const s of seenStatesByDemo.values()) {
    for (const st of s) allStates.add(st);
  }
  for (const expected of ['preparacion_despegue', 'despegue', 'vuelo_activo', 'planeo', 'descenso', 'aproximacion', 'aterrizaje', 'recuperacion_equilibrio']) {
    assert.ok(allStates.has(expected), `Expected locomotion state "${expected}" across demos`);
  }
});

test('time-independent deterministic evaluation produces identical samples for any time t', () => {
  const cfg = createDemoFlightConfig('demo_paloma_trayectoria');
  const a1 = evaluateBirdFlightAtTime(cfg, 2.75);
  // Evaluate other times first to prove zero hidden statefulness
  evaluateBirdFlightAtTime(cfg, 0.1);
  evaluateBirdFlightAtTime(cfg, 6.4);
  const a2 = evaluateBirdFlightAtTime(cfg, 2.75);

  assert.deepEqual(a1.position, a2.position);
  assert.equal(a1.yawRad, a2.yawRad);
  assert.equal(a1.pitchRad, a2.pitchRad);
  assert.equal(a1.bankRad, a2.bankRad);
  assert.equal(a1.state, a2.state);
  assert.equal(a1.flapPhase, a2.flapPhase);
});

test('collision avoidance and invalid landing fallback protect Bosque, Casa, and El Último Tren', () => {
  // 1. Bosque: landing right inside a pine tree trunk must trigger fallback
  const bosque = getFlightEnvironmentData('bosque');
  const treeObstacle = bosque.obstacles[0];
  const insideTree: [number, number, number] = [
    (treeObstacle.minX + treeObstacle.maxX) * 0.5,
    1.2,
    (treeObstacle.minZ + treeObstacle.maxZ) * 0.5,
  ];
  const avoided = resolvePointObstacleAvoidance(insideTree, bosque, 0.25);
  assert.ok(avoided.avoidedObstacleId !== null, 'Point inside tree AABB must be pushed clear');

  const landingCheck = validateLandingPoint(insideTree, 'rama', bosque);
  assert.equal(landingCheck.valid, false, 'Landing inside solid tree obstacle must be flagged invalid');
  assert.equal(landingCheck.usedFallback, true, 'Invalid landing must automatically resolve safe alternate point');
  assertFiniteTuple3(landingCheck.resolvedPoint, 'bosque fallback');

  // 2. Casa and El Último Tren environment presets compile cleanly
  const base = createDemoFlightConfig('demo_aguila_bosque');
  for (const envId of ['casa', 'ultimo_tren'] as const) {
    const envCfg = buildEnvironmentPresetFlight(base, envId);
    assert.equal(envCfg.environment, envId);
    const compiled = compileFlightTrajectory(envCfg);
    assert.ok(compiled.totalDurationSec > 2.0);
    const mid = evaluateBirdFlightAtTime(envCfg, compiled.totalDurationSec * 0.5, undefined, compiled);
    assertFiniteTuple3(mid.position, `${envId} mid position`);
  }
});

test('wing kinematics prevent clipping, tuck/extend legs properly, and apply distance LOD > 16m', () => {
  const cfg = createDemoFlightConfig('demo_guacamaya_rama');
  const compiled = compileFlightTrajectory(cfg);

  // Mid-flight sample -> legs tucked, wings extended
  const cruiseSample = evaluateBirdFlightAtTime(cfg, compiled.totalDurationSec * 0.45, undefined, compiled);
  const closePose = computeBirdFlightPose(cruiseSample, cfg.species, 2.0, 5.0);
  const farLodPose = computeBirdFlightPose(cruiseSample, cfg.species, 2.0, 22.0);

  assert.ok(closePose.wingL.shoulderRoll >= -1.25 && closePose.wingL.shoulderRoll <= 1.25);
  assert.ok(closePose.wingL.elbowBend >= -0.2 && closePose.wingL.elbowBend <= 1.8);
  assert.ok(closePose.wingL.primaryFan >= 0 && closePose.wingL.primaryFan <= 1.2);
  assert.equal(farLodPose.breathScale, 1, 'Far LOD (>16m) must skip micro breathing/blink work');

  // Landing approach sample -> tail flares to brake and legs extend forward
  const approachSample = evaluateBirdFlightAtTime(cfg, compiled.totalDurationSec * 0.86, undefined, compiled);
  const approachPose = computeBirdFlightPose(approachSample, cfg.species, 4.0, 4.0);
  assert.ok(
    approachSample.legExtension >= cruiseSample.legExtension || approachPose.tailFanScale >= 1,
    'Approach must prepare legs and tail braking'
  );
});

test('all 7 autonomous flight behaviors run smoothly without NaN and respond to threats', () => {
  const modes = BIRD_FLIGHT_AUTONOMOUS_LIST.map((m) => m.id).filter(
    (m): m is Exclude<BirdFlightAutonomousMode, 'ninguno'> => m !== 'ninguno'
  );
  assert.equal(modes.length, 7);

  for (const mode of modes) {
    const cfg = {
      ...createDemoFlightConfig('demo_aguila_bosque'),
      autonomousMode: mode,
    };
    const rt = createAutonomousFlightRuntime(cfg);
    if (mode === 'alejarse_amenaza') {
      rt.threatPos = [rt.position[0] + 0.5, rt.position[1], rt.position[2] + 0.5];
    }
    const startDistToThreat =
      rt.threatPos
        ? Math.hypot(rt.position[0] - rt.threatPos[0], rt.position[2] - rt.threatPos[2])
        : 0;

    let lastSample = stepAutonomousFlight(rt, cfg, 0.03);
    for (let i = 0; i < 40; i++) {
      lastSample = stepAutonomousFlight(rt, cfg, 0.04);
      assertFiniteTuple3(lastSample.position, `auto:${mode}.pos`);
      assertFiniteTuple3(lastSample.velocity, `auto:${mode}.vel`);
    }

    if (mode === 'posado') {
      assert.equal(lastSample.state, 'posado');
      assert.equal(lastSample.speedMps, 0);
    } else if (mode === 'alejarse_amenaza' && rt.threatPos) {
      const endDistToThreat = Math.hypot(
        lastSample.position[0] - rt.threatPos[0],
        lastSample.position[2] - rt.threatPos[2]
      );
      assert.ok(endDistToThreat > startDistToThreat + 0.5, 'Bird must flee away from threat');
    }
  }
});

test('existing BirdRigHandle applies external flight poses and joint markers without geometry rebuild', () => {
  const birdCfg = createDefaultBirdConfig('aguila');
  const rig = createBirdRig(birdCfg, { outline: true, previewMode: false });
  const initialChildCount = rig.rigGroup.children.length;

  const demoCfg = createDemoFlightConfig('demo_aguila_bosque');
  const sample = evaluateBirdFlightAtTime(demoCfg, 2.0);
  const pose = computeBirdFlightPose(sample, 'aguila', 2.0, 5.0);

  rig.applyExternalPose(pose);
  rig.setJointMarkersVisible(true);
  assert.equal(rig.rigGroup.children.length, initialChildCount, 'Rig geometry must not be rebuilt');
  assert.ok(rig.jointNames.includes('wing_shoulder_L'));
  rig.setJointMarkersVisible(false);
  rig.dispose();
});

test('BirdFlightConfig v1 ANIMA serialization and maneuver templates round-trip cleanly', () => {
  const base = createDemoFlightConfig('demo_guacamaya_rama');
  for (const m of BIRD_FLIGHT_MANEUVERS) {
    const applied = applyManeuverTemplate(base, m.id);
    assert.ok(applied.waypoints.length >= 2, `Maneuver ${m.id} must have >= 2 waypoints`);
    const c = compileFlightTrajectory(applied);
    assert.ok(c.totalDurationSec > 0.5);
  }

  const baked = bakeFlightConfigForExport(base, 6);
  assert.equal(baked.format, 'anima-bird-flight-config');
  assert.equal(baked.version, 1);
  assert.ok(baked.keyframes.length >= 10, 'Baked export must contain keyframes');
  assert.ok(baked.transitions.length >= 1, 'Baked export must record state transitions');

  const json = serializeBirdFlightConfig(baked);
  const parsed = parseBirdFlightConfigJson(json);
  assert.equal(parsed.error, undefined);
  assert.ok(parsed.config !== null);
  assert.equal(parsed.config?.species, baked.species);
  assert.equal(parsed.config?.profileId, baked.profileId);
  assert.equal(parsed.config?.waypoints.length, baked.waypoints.length);
  assert.equal(parsed.config?.keyframes.length, baked.keyframes.length);

  // Reject malformed JSON honestly
  const invalid = parseBirdFlightConfigJson('{not valid json');
  assert.equal(invalid.config, null);
  assert.ok(typeof invalid.error === 'string' && invalid.error.length > 0);
});
