import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  AU_METERS,
  EARTH_AXIAL_TILT_DEG,
  EARTH_EQUATORIAL_RADIUS_M,
  EARTH_MASS_KG,
  EARTH_MEAN_RADIUS_M,
  SOLAR_MASS_KG,
  computeCircularOrbitalVelocityMs,
  computeEscapeVelocityMs,
  computeKeplerPeriodSeconds,
  computeLocalSolarState,
  computeMeanDensityKgM3,
  computeSurfaceGravityMs2,
  computeTangentialVelocityAtLatitude,
  evaluateKeplerOrbit,
  sampleGravityVector3D,
  sampleKeplerOrbitCurve,
  solveKeplerEquation,
} from '../physics';
import {
  ATMOSPHERE_PRESETS,
  EARTH_STATE_PRESETS,
  PLANETARY_CAMERA_PRESETS,
  PLANET_BASE_TEMPLATES,
  PLANET_STUDIO_DEMOS,
  RING_PRESETS,
  SOLAR_SYSTEM_CATALOG,
  WHAT_IF_SCENARIOS,
  applyEarthStatePreset,
  buildDemoBodyProfile,
  createPlanetFromTemplate,
  generateProceduralPlanetProfile,
  getPlanetDemoById,
  getSolarSystemBodyById,
  reconcilePhysicalParameters,
} from './solarSystemCatalog';
import { buildPlanetRig } from './planetMeshBuilder';
import {
  buildAnimaPlanetSidecar,
  createDefaultPlanetProject,
  parsePlanetProjectJson,
  serializePlanetProjectJson,
} from './planetStorage';

test('Solar System Library contains all 12 primary bodies + 9 representative satellites with NASA/JPL references', () => {
  assert.equal(SOLAR_SYSTEM_CATALOG.length, 21);

  const requiredIds = [
    'sol', 'mercurio', 'venus', 'tierra', 'luna', 'marte',
    'jupiter', 'saturno', 'urano', 'neptuno', 'pluton', 'ceres',
    'io', 'europa', 'ganimedes', 'calisto', 'titan', 'encelado',
    'triton', 'fobos', 'deimos',
  ];
  for (const id of requiredIds) {
    const found = SOLAR_SYSTEM_CATALOG.find((b) => b.id === id);
    assert.ok(found, `Missing required celestial body: ${id}`);
    assert.ok(found.scientificSource.length > 5, `Missing scientific source for ${id}`);
    assert.ok(found.radiusMeters > 0 && found.massKg > 0, `Invalid SI mass/radius for ${id}`);
  }

  assert.equal(getSolarSystemBodyById('sol').category, 'estrella');
  assert.equal(getSolarSystemBodyById('pluton').category, 'planeta_enano');
  assert.equal(getSolarSystemBodyById('ceres').category, 'planeta_enano');
  assert.equal(getSolarSystemBodyById('europa').category, 'satelite');
  assert.equal(getSolarSystemBodyById('tierra').category, 'planeta');
});

test('Gravity Engine & Rotational Kinematics match NASA/JPL tolerances', () => {
  // Earth
  const gEarth = computeSurfaceGravityMs2(EARTH_MASS_KG, EARTH_MEAN_RADIUS_M);
  assert.ok(Math.abs(gEarth - 9.82) < 0.05, `Expected Earth g ≈ 9.82 m/s^2, got ${gEarth}`);

  const rhoEarth = computeMeanDensityKgM3(EARTH_MASS_KG, EARTH_MEAN_RADIUS_M);
  assert.ok(Math.abs(rhoEarth - 5514) < 20, `Expected Earth density ≈ 5514 kg/m^3, got ${rhoEarth}`);

  const vEscEarth = computeEscapeVelocityMs(EARTH_MASS_KG, EARTH_MEAN_RADIUS_M);
  assert.ok(Math.abs(vEscEarth - 11_186) < 60, `Expected Earth v_esc ≈ 11186 m/s, got ${vEscEarth}`);

  const earth = getSolarSystemBodyById('tierra');
  const eqVel = computeTangentialVelocityAtLatitude(
    earth.rotationPeriodHours,
    EARTH_EQUATORIAL_RADIUS_M,
    0,
    false
  );
  assert.ok(Math.abs(eqVel.speedMs - 465.1) < 1.5, `Expected Earth equatorial speed ≈ 465.1 m/s, got ${eqVel.speedMs}`);
  assert.ok(Math.abs(eqVel.speedKmh - 1674.4) < 5, `Expected Earth equatorial speed ≈ 1674 km/h, got ${eqVel.speedKmh}`);

  // Latitude cos(60°) = 0.5 scaling
  const lat60Vel = computeTangentialVelocityAtLatitude(
    earth.rotationPeriodHours,
    EARTH_EQUATORIAL_RADIUS_M,
    60,
    false
  );
  assert.ok(Math.abs(lat60Vel.speedMs - eqVel.speedMs * 0.5) < 0.5);

  // Poles = 0 m/s
  const poleVel = computeTangentialVelocityAtLatitude(
    earth.rotationPeriodHours,
    EARTH_EQUATORIAL_RADIUS_M,
    90,
    false
  );
  assert.ok(poleVel.speedMs < 1e-6);

  // Moon, Mars, Jupiter surface gravity
  const moon = getSolarSystemBodyById('luna');
  const mars = getSolarSystemBodyById('marte');
  const jupiter = getSolarSystemBodyById('jupiter');
  assert.ok(Math.abs(computeSurfaceGravityMs2(moon.massKg, moon.radiusMeters) - 1.62) < 0.05);
  assert.ok(Math.abs(computeSurfaceGravityMs2(mars.massKg, mars.radiusMeters) - 3.72) < 0.06);
  assert.ok(Math.abs(computeSurfaceGravityMs2(jupiter.massKg, jupiter.radiusMeters) - 25.9) < 1.5);

  // Earth orbital speed around Sun ≈ 29.78 km/s
  const vEarthOrbit = computeCircularOrbitalVelocityMs(SOLAR_MASS_KG, AU_METERS);
  assert.ok(Math.abs(vEarthOrbit - 29_785) < 60, `Expected Earth orbital speed ≈ 29785 m/s, got ${vEarthOrbit}`);

  // 3D gravity vector points toward planet center and obeys inverse-square falloff
  const sample2R = sampleGravityVector3D(
    { x: EARTH_MEAN_RADIUS_M * 2, y: 0, z: 0 },
    { x: 0, y: 0, z: 0 },
    EARTH_MASS_KG,
    EARTH_MEAN_RADIUS_M
  );
  assert.ok(sample2R.direction.x < -0.999);
  assert.ok(Math.abs(sample2R.magnitudeMs2 - gEarth / 4) < 0.02);
});

test('Keplerian orbital solver satisfies Kepler equation, periapsis/apoapsis bounds, and periodicity', () => {
  const e = 0.2056; // Mercury eccentricity
  const M = 1.25;
  const E = solveKeplerEquation(M, e);
  assert.ok(Math.abs(E - e * Math.sin(E) - M) < 1e-9);

  const earth = getSolarSystemBodyById('tierra');
  const periodT = computeKeplerPeriodSeconds(AU_METERS, SOLAR_MASS_KG);
  assert.ok(Math.abs(periodT / 86400 - 365.256) < 0.2);

  const orbitParams = {
    semiMajorAxisMeters: earth.orbit.semiMajorAxisMeters,
    eccentricity: earth.orbit.eccentricity,
    inclinationDeg: 0,
    longitudeOfAscendingNodeDeg: 0,
    argumentOfPeriapsisDeg: 0,
    orbitalPeriodSeconds: periodT,
    initialMeanAnomalyDeg: 0,
    centralMassKg: SOLAR_MASS_KG,
  };

  const atPeri = evaluateKeplerOrbit(orbitParams, 0);
  const atApo = evaluateKeplerOrbit(orbitParams, periodT / 2);
  const atFull = evaluateKeplerOrbit(orbitParams, periodT);

  assert.ok(Math.abs(atPeri.distanceMeters - atPeri.periapsisMeters) < 1_000);
  assert.ok(Math.abs(atApo.distanceMeters - atApo.apoapsisMeters) < 1_000);
  assert.ok(atPeri.orbitalSpeedMs > atApo.orbitalSpeedMs, 'Planet must move faster at periapsis than apoapsis');
  assert.ok(Math.abs(atFull.positionMeters.x - atPeri.positionMeters.x) < 10_000);

  const curve = sampleKeplerOrbitCurve(orbitParams, 64);
  assert.equal(curve.normalizedPoints.length, 65);
});

test('Earth Studio presets preserve physical mass/gravity and label hypothetical variants honestly', () => {
  assert.equal(EARTH_STATE_PRESETS.length, 10);
  const baseEarth = getSolarSystemBodyById('tierra');

  // Stopping Earth rotation NEVER removes gravity or alters mass/radius
  const stopped = applyEarthStatePreset(baseEarth, 'tierra_sin_rotacion');
  assert.equal(stopped.rotationStopped, true);
  assert.equal(stopped.isHypothetical, true);
  assert.equal(stopped.massKg, baseEarth.massKg);
  assert.equal(stopped.radiusMeters, baseEarth.radiusMeters);
  assert.ok(computeSurfaceGravityMs2(stopped.massKg, stopped.radiusMeters) > 9.7);

  // Frozen Earth is clearly flagged as hypothetical & does not alter mass
  const frozen = applyEarthStatePreset(baseEarth, 'tierra_congelada_ficticia');
  assert.equal(frozen.isHypothetical, true);
  assert.equal(frozen.ocean.frozen, true);
  assert.equal(frozen.massKg, baseEarth.massKg);

  // Mantle description explicitly states solid rock (NOT liquid lava ocean)
  const mantle = baseEarth.interior.layers.find((l) => l.id === 'manto');
  assert.ok(mantle);
  assert.match(mantle.stateDescription, /sólida/i);
  assert.match(mantle.stateDescription, /NO es un océano de lava/i);
});

test('Scientific vs Cinematic reconciliation, seeded procedural generation, and trait locks work deterministically', () => {
  assert.equal(PLANET_BASE_TEMPLATES.length, 11);
  assert.equal(Object.keys(ATMOSPHERE_PRESETS).length, 8);
  assert.equal(Object.keys(RING_PRESETS).length, 5);
  assert.equal(PLANETARY_CAMERA_PRESETS.length, 13);
  assert.equal(WHAT_IF_SCENARIOS.length, 8);
  assert.equal(PLANET_STUDIO_DEMOS.length, 8);

  const tpl = createPlanetFromTemplate('habitable_ficticio', 1234, 'Kepler-Test');
  const locks = {
    colors: true,
    continents: false,
    oceans: false,
    craters: false,
    atmosphere: false,
    clouds: false,
    rings: true,
  };
  const genA = generateProceduralPlanetProfile(4242, tpl, locks);
  const genB = generateProceduralPlanetProfile(4242, tpl, locks);
  assert.deepEqual(genA, genB, 'Same seed + locks must produce byte-identical planet');
  assert.equal(genA.primaryColorHex, tpl.primaryColorHex, 'Locked colors must not change');
  assert.deepEqual(genA.rings, tpl.rings, 'Locked rings must not change');

  // Scientific mode couples gravity to mass
  const sci = reconcilePhysicalParameters(
    tpl,
    { field: 'surfaceGravityMs2', value: 19.62 },
    'cientifico'
  );
  assert.equal(sci.cinematicGravityOverrideMs2, null);
  assert.ok(Math.abs(computeSurfaceGravityMs2(sci.massKg, sci.radiusMeters) - 19.62) < 0.02);

  // Cinematic mode allows explicit artistic gravity override without silently rewriting mass
  const cine = reconcilePhysicalParameters(
    tpl,
    { field: 'surfaceGravityMs2', value: 3.5 },
    'cinematografico'
  );
  assert.equal(cine.cinematicGravityOverrideMs2, 3.5);
  assert.equal(cine.massKg, tpl.massKg);
});

test('Seasons adapter explains axial tilt (23.44 deg) and shifts solstice declination correctly', () => {
  const juneSolstice = computeLocalSolarState({
    latitudeDeg: 40,
    longitudeDeg: 0,
    localSolarHour: 12,
    axialTiltDeg: EARTH_AXIAL_TILT_DEG,
    orbitalDayOfYear: 172,
  });
  const decSolstice = computeLocalSolarState({
    latitudeDeg: 40,
    longitudeDeg: 0,
    localSolarHour: 12,
    axialTiltDeg: EARTH_AXIAL_TILT_DEG,
    orbitalDayOfYear: 355,
  });
  assert.ok(juneSolstice.solarDeclinationDeg > 20);
  assert.ok(decSolstice.solarDeclinationDeg < -20);
  assert.match(juneSolstice.seasonLabel, /Verano/i);
  assert.match(decSolstice.seasonLabel, /Invierno/i);
  assert.match(juneSolstice.seasonExplanation, /inclinación axial/i);
});

test('3D buildPlanetRig builds Earth, Interior Cutaway, Saturn Rings, and Demo 08 cleanly in Node with clean dispose()', () => {
  const demosToBuild = [
    'demo_01_tierra_cinematografica',
    'demo_04_interior_terrestre',
    'demo_06_saturno_anillos',
    'demo_08_tierra_deja_de_girar',
  ] as const;

  for (const id of demosToBuild) {
    const demo = getPlanetDemoById(id);
    const body = buildDemoBodyProfile(demo);
    const rig = buildPlanetRig(body, 2.2, 'mobile', new THREE.Vector3(1, 0.2, 0.5).normalize());

    assert.ok(rig.root.children.length > 0);
    assert.ok(rig.surfaceMesh.geometry.attributes.position.count > 100);
    if (id === 'demo_04_interior_terrestre') {
      assert.ok(rig.interiorGroup, 'Demo 04 must build planetary interior layers');
    }
    if (id === 'demo_06_saturno_anillos') {
      assert.ok(rig.ringGroup, 'Demo 06 must build Saturn rings');
    }
    if (id === 'demo_08_tierra_deja_de_girar') {
      assert.ok(rig.inertiaParticles, 'Demo 08 must build inertia visualization particles');
    }
    rig.dispose();
  }
});

test('.pedroPlanet.json and ANIMA 3D Studio sidecar round-trip cleanly without data loss', () => {
  const earth = getSolarSystemBodyById('tierra');
  const project = createDefaultPlanetProject(earth, 'Prueba Tierra Orbital');
  const json = serializePlanetProjectJson(project);
  const parsed = parsePlanetProjectJson(json);

  assert.ok(parsed);
  assert.equal(parsed.name, 'Prueba Tierra Orbital');
  assert.equal(parsed.activeBody.id, 'tierra');
  assert.equal(parsed.activeBody.massKg, EARTH_MASS_KG);

  const sidecar = buildAnimaPlanetSidecar(project);
  assert.equal(sidecar.format, 'anima-planet-studio-package');
  assert.ok(sidecar.glbPreservedElements.length >= 3);
  assert.ok(sidecar.proceduralCodeProperties.length >= 4);

  const parsedFromSidecar = parsePlanetProjectJson(JSON.stringify(sidecar));
  assert.ok(parsedFromSidecar);
  assert.equal(parsedFromSidecar.activeBody.id, 'tierra');
});
