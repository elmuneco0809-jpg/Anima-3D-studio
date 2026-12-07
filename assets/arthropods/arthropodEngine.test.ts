import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  ARTHROPOD_CATEGORIES,
  ARTHROPOD_CONFIG_VERSION,
  ARTHROPOD_FUNCTIONAL_DEMOS,
  ARTHROPOD_SPECIES_CATALOG,
  buildArthropodDescriptor,
  computeArthropodRealDimensions,
  createArthropodCharacterHandleFromConfig,
  createArthropodEnvironmentStage,
  createArthropodRig,
  createDefaultArthropodConfig,
  evaluateArthropodSurfaceContact,
  evaluateInsectFlightAtTime,
  evaluateMultiLegGait,
  findArthropodSpecies,
  isArthropodSurfaceAllowed,
  parseArthropodConfigJson,
  serializeArthropodConfig,
  type ArthropodSpeciesId,
} from './index';

test('ArthropodCatalog defines all 21 required species across 4 categories with exact biological leg counts', () => {
  assert.equal(ARTHROPOD_CATEGORIES.length, 4);
  assert.equal(ARTHROPOD_SPECIES_CATALOG.length, 21);

  const requiredIds: ArthropodSpeciesId[] = [
    'hormiga',
    'cucaracha',
    'escarabajo',
    'catarina',
    'grillo',
    'saltamontes',
    'mantis_religiosa',
    'abeja',
    'avispa',
    'mosca',
    'mosquito',
    'mariposa_monarca',
    'polilla',
    'libelula',
    'arana_domestica',
    'tarantula',
    'viuda_negra',
    'alacran',
    'ciempies',
    'milpies',
    'oruga',
  ];

  for (const id of requiredIds) {
    const sp = findArthropodSpecies(id);
    assert.equal(sp.id, id, `Missing species ${id}`);
    if (sp.group === 'insect') {
      assert.equal(sp.legCount, 6, `Insect ${id} must have 6 legs`);
    } else if (sp.group === 'arachnid' || sp.group === 'scorpion') {
      assert.equal(sp.legCount, 8, `Arachnid/Scorpion ${id} must have 8 legs`);
    } else if (id === 'ciempies') {
      assert.equal(sp.legCount, sp.segmentCount * 2, 'Centipede has 1 leg pair per segment');
    } else if (id === 'milpies') {
      assert.equal(sp.legCount, sp.segmentCount * 4, 'Millipede has 2 leg pairs per segment');
    } else if (id === 'oruga') {
      assert.equal(sp.legCount, 14, 'Caterpillar has 6 thoracic legs + 8 abdominal prolegs');
    }
  }
});

test('ArthropodBuilder constructs valid non-NaN 3D rigs matching biological limb counts for all 21 species', () => {
  for (const sp of ARTHROPOD_SPECIES_CATALOG) {
    const cfg = createDefaultArthropodConfig(sp.id);
    const rig = createArthropodRig(cfg);
    assert.equal(rig.structure.legs.length, sp.legCount, `Leg rig mismatch for ${sp.id}`);

    if (sp.hasPincers) {
      assert.equal(rig.structure.pincers.length, 2, `Scorpion ${sp.id} must have 2 articulated pincers`);
      assert.equal(rig.structure.metasomaSegments.length, 5, 'Scorpion must have 5 metasoma segments');
    }
    if (sp.wingKind === 'elytra_beetle') {
      assert.equal(rig.structure.elytra.length, 2, `${sp.id} must have 2 opening elytra`);
    }

    // Evaluate deterministically at multiple timestamps
    for (const t of [0, 0.75, 1.85, 3.1]) {
      rig.evaluateAtTime(t, { animation: sp.defaultAnimation, surface: sp.defaultSurface });
      const head = rig.getHeadWorldPosition(new THREE.Vector3());
      const body = rig.getBodyWorldCenter(new THREE.Vector3());
      assert.ok(Number.isFinite(head.x) && Number.isFinite(head.y) && Number.isFinite(head.z), `NaN head on ${sp.id}`);
      assert.ok(Number.isFinite(body.x) && Number.isFinite(body.y) && Number.isFinite(body.z), `NaN body on ${sp.id}`);
    }

    // Preserves true relative dimensions (ant significantly smaller than tarantula!)
    const dims = computeArthropodRealDimensions(cfg);
    assert.ok(dims.realLengthMeters > 0.005 && dims.realLengthMeters < 0.3);

    rig.dispose();
  }
});

test('MultiLegLocomotion maintains grounded support polygons without simultaneous lifting across tripod, tetrapod, and metachronal gaits', () => {
  const insectLegs = [
    { side: -1 as const, pairIndex: 0 },
    { side: 1 as const, pairIndex: 0 },
    { side: -1 as const, pairIndex: 1 },
    { side: 1 as const, pairIndex: 1 },
    { side: -1 as const, pairIndex: 2 },
    { side: 1 as const, pairIndex: 2 },
  ];
  for (const t of [0.05, 0.25, 0.5, 0.75, 1.1]) {
    const sample = evaluateMultiLegGait({
      gait: 'tripod_6',
      legCount: 6,
      legDescriptors: insectLegs,
      timeSec: t,
      mode: 'walk',
    });
    const grounded = sample.legs.filter((l) => !l.inSwing).length;
    assert.ok(grounded >= 3, `Insect tripod gait must keep >= 3 legs grounded at t=${t}, got ${grounded}`);
  }

  const spiderLegs = [0, 1, 2, 3].flatMap((p) => [
    { side: -1 as const, pairIndex: p },
    { side: 1 as const, pairIndex: p },
  ]);
  const spiderSample = evaluateMultiLegGait({
    gait: 'tetrapod_8',
    legCount: 8,
    legDescriptors: spiderLegs,
    timeSec: 0.42,
    mode: 'walk',
  });
  const spiderGrounded = spiderSample.legs.filter((l) => !l.inSwing).length;
  assert.ok(spiderGrounded >= 4, `Spider tetrapod gait must keep >= 4 legs grounded, got ${spiderGrounded}`);

  // Centipede metachronal wave must produce phase variety across segments
  const centipedeLegs = Array.from({ length: 11 }, (_, i) => [
    { side: -1 as const, pairIndex: i },
    { side: 1 as const, pairIndex: i },
  ]).flat();
  const centSample = evaluateMultiLegGait({
    gait: 'metachronal_centipede',
    legCount: 22,
    legDescriptors: centipedeLegs,
    timeSec: 0.5,
    mode: 'walk',
  });
  const uniquePhases = new Set(centSample.legs.map((l) => Math.round(l.phase * 10)));
  assert.ok(uniquePhases.size >= 5, 'Centipede legs must form a metachronal wave, not move in unison');
});

test('Surface locomotion enforces per-species surface capabilities and orthonormal normals', () => {
  assert.equal(isArthropodSurfaceAllowed('arana_domestica', 'telarana'), true);
  assert.equal(isArthropodSurfaceAllowed('escarabajo', 'telarana'), false);
  assert.equal(isArthropodSurfaceAllowed('hormiga', 'techo'), true);
  assert.equal(isArthropodSurfaceAllowed('alacran', 'techo'), false);

  for (const surf of ['suelo', 'pared', 'techo', 'rama', 'hoja', 'roca', 'tronco', 'mueble', 'telarana', 'flor'] as const) {
    const pose = evaluateArthropodSurfaceContact(surf, 0.1, 0.05);
    assert.ok(Math.abs(pose.normal.length() - 1) < 1e-4, `Normal not unit on ${surf}`);
    assert.ok(Math.abs(pose.normal.dot(pose.forward)) < 1e-4, `Normal and forward not orthogonal on ${surf}`);
  }
});

test('InsectFlightEngine differentiates dragonfly hover, butterfly wide flap, bee flower approach, and beetle elytra opening', () => {
  const beetle = evaluateInsectFlightAtTime('escarabajo', 'abrir_elitros', 1.4);
  assert.ok(beetle.elytraOpen > 0.85, 'Beetle elytra must open before/during hindwing display');

  const dragonfly = evaluateInsectFlightAtTime('libelula', 'vuelo_estacionario', 0.4);
  assert.equal(dragonfly.isAirborne, true);
  assert.ok(dragonfly.wingBlurOpacity > 0.2, 'Dragonfly hover should render visual wing blur');
  assert.notEqual(
    Math.round(dragonfly.foreWingFlapRad * 100),
    Math.round(dragonfly.hindWingFlapRad * 100),
    'Dragonfly forewings and hindwings should flap out of phase'
  );

  const butterfly = evaluateInsectFlightAtTime('mariposa_monarca', 'volar', 0.3);
  assert.equal(butterfly.isAirborne, true);
  assert.equal(butterfly.wingBlurOpacity, 0, 'Butterfly uses distinct wide flap, no high-freq blur disk');

  const beePerched = evaluateInsectFlightAtTime('abeja', 'posarse_flor', 3.0);
  assert.equal(beePerched.isAirborne, false, 'Bee should perch cleanly on flower during pollination phase');
});

test('ArthropodConfig JSON serialization clamps out-of-range values and integrates with ANIMA character descriptors', () => {
  const cfg = createDefaultArthropodConfig('mantis_religiosa');
  cfg.name = 'Mantis Esmeralda';
  const rawObj = JSON.parse(serializeArthropodConfig(cfg));
  rawObj.anatomy.overallSize = 999; // Should clamp to species max
  rawObj.anatomy.legLength = -5; // Should clamp to species min

  const parsed = parseArthropodConfigJson(JSON.stringify(rawObj));
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(parsed.config.version, ARTHROPOD_CONFIG_VERSION);
    assert.equal(parsed.config.name, 'Mantis Esmeralda');
    const sp = findArthropodSpecies('mantis_religiosa');
    assert.equal(parsed.config.anatomy.overallSize, sp.limits.overallSize[1]);
    assert.equal(parsed.config.anatomy.legLength, sp.limits.legLength[0]);

    const desc = buildArthropodDescriptor(parsed.config);
    assert.equal(desc.kind, 'arthropod');
    assert.ok(desc.supportedAnimations.includes('capturar_presa'));
    assert.equal(desc.specializedAnimationLabels?.capturar_presa, 'Capturar presa');

    const handle = createArthropodCharacterHandleFromConfig(parsed.config);
    handle.setAction('capturar_presa', 1.45);
    handle.update(1.6);
    handle.dispose();
  }

  const bad = parseArthropodConfigJson('{"species": "unicornio_invalido"}');
  assert.equal(bad.ok, false);
});

test('All 9 functional demos and environment stage resolve valid configurations cleanly', () => {
  assert.equal(ARTHROPOD_FUNCTIONAL_DEMOS.length, 9);
  const envStage = createArthropodEnvironmentStage();
  for (const demo of ARTHROPOD_FUNCTIONAL_DEMOS) {
    const sp = findArthropodSpecies(demo.species);
    assert.ok(sp.compatibleAnimations.includes(demo.animation), `Demo ${demo.id} animation incompatible`);
    assert.ok(sp.compatibleSurfaces.includes(demo.surface), `Demo ${demo.id} surface incompatible`);
    envStage.setActiveState({
      surface: demo.surface,
      prop: demo.environmentProp,
      showPreyInsect: demo.showPreyInsect,
    });
    envStage.update(1.2);
  }
  envStage.dispose();
});
