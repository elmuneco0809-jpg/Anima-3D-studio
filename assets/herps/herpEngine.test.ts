import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  AMPHIBIAN_SPECIES_CATALOG,
  HERP_FUNCTIONAL_DEMOS,
  REPTILE_SPECIES_CATALOG,
  buildAmphibianDescriptor,
  buildReptileDescriptor,
  clampPointAboveSurface,
  createAmphibianCharacterHandleFromConfig,
  createAmphibianRig,
  createDefaultAmphibianConfig,
  createDefaultReptileConfig,
  createReptileCharacterHandleFromConfig,
  createReptileRig,
  evaluateAmphibianPose,
  evaluateReptilePose,
  evaluateSerpentinePose,
  evaluateSurfaceContact,
  findAmphibianSpecies,
  findReptileSpecies,
  parseAmphibianConfigJson,
  parseReptileConfigJson,
  resolveCompatibleReptileSurface,
  serializeAmphibianConfig,
  serializeReptileConfig,
} from './index';

test('catalogs contain all 11 required reptiles and 4 required amphibians with distinct anatomies', () => {
  assert.equal(REPTILE_SPECIES_CATALOG.length, 11);
  assert.equal(AMPHIBIAN_SPECIES_CATALOG.length, 4);

  const snakeIds = REPTILE_SPECIES_CATALOG.filter((s) => s.group === 'serpientes').map((s) => s.id);
  assert.deepEqual(snakeIds, ['serpiente_cascabel', 'cobra', 'boa_constrictora']);

  const lizardIds = REPTILE_SPECIES_CATALOG.filter((s) => s.group === 'lagartos').map((s) => s.id);
  assert.deepEqual(lizardIds, [
    'iguana_verde',
    'camaleon',
    'gecko',
    'lagartija',
    'dragon_komodo',
  ]);

  const otherIds = REPTILE_SPECIES_CATALOG.filter((s) => s.group === 'otros_reptiles').map(
    (s) => s.id
  );
  assert.deepEqual(otherIds, ['cocodrilo', 'tortuga_terrestre', 'tortuga_acuatica']);

  const ampIds = AMPHIBIAN_SPECIES_CATALOG.map((s) => s.id);
  assert.deepEqual(ampIds, ['rana', 'sapo', 'salamandra', 'ajolote']);

  // Distinct species traits
  assert.equal(findReptileSpecies('serpiente_cascabel').hasRattle, true);
  assert.equal(findReptileSpecies('cobra').hasHood, true);
  assert.equal(findReptileSpecies('camaleon').hasIndependentEyes, true);
  assert.equal(findReptileSpecies('gecko').hasStickyPads, true);
  assert.equal(findReptileSpecies('tortuga_terrestre').hasShell, true);
  assert.equal(findReptileSpecies('tortuga_acuatica').hasFlippers, true);
  assert.equal(findAmphibianSpecies('ajolote').hasExternalGills, true);
  assert.equal(findAmphibianSpecies('ajolote').hasLateralTailFin, true);
  assert.equal(findAmphibianSpecies('rana').hasVocalSac, true);
});

test('versioned ReptileConfig and AmphibianConfig serialize, parse, clamp limits, and reject invalid JSON', () => {
  const rep = createDefaultReptileConfig('camaleon', { name: 'Rango Verde' });
  rep.anatomy.overallSize = 1.25;
  rep.skin.colorShiftAmount = 0.6;
  const repJson = serializeReptileConfig(rep);
  const parsedRep = parseReptileConfigJson(repJson);
  assert.equal(parsedRep.error, undefined);
  assert.ok(parsedRep.config);
  assert.equal(parsedRep.config.format, 'anima-reptile-config');
  assert.equal(parsedRep.config.schemaVersion, 1);
  assert.equal(parsedRep.config.name, 'Rango Verde');
  assert.equal(parsedRep.config.skin.colorShiftAmount, 0.6);

  // Clamping out-of-range values
  const mutated = JSON.parse(repJson);
  mutated.anatomy.overallSize = 99;
  mutated.anatomy.pupilShape = 'vertical'; // invalid for chameleon (only redonda)
  mutated.surface = 'techo'; // invalid for chameleon
  const clampedRep = parseReptileConfigJson(JSON.stringify(mutated));
  assert.ok(clampedRep.config);
  assert.equal(clampedRep.config.anatomy.overallSize, findReptileSpecies('camaleon').limits.overallSize[1]);
  assert.equal(clampedRep.config.anatomy.pupilShape, 'redonda');
  assert.notEqual(clampedRep.config.surface, 'techo');

  // Amphibian round-trip
  const amp = createDefaultAmphibianConfig('ajolote', { name: 'Xochitl' });
  amp.skin.gillColor = '#ff3377';
  const parsedAmp = parseAmphibianConfigJson(serializeAmphibianConfig(amp));
  assert.equal(parsedAmp.error, undefined);
  assert.ok(parsedAmp.config);
  assert.equal(parsedAmp.config.format, 'anima-amphibian-config');
  assert.equal(parsedAmp.config.schemaVersion, 1);
  assert.equal(parsedAmp.config.skin.gillColor, '#ff3377');

  assert.ok(parseReptileConfigJson('{"format":"wrong"}').error);
  assert.ok(parseAmphibianConfigJson('not-json').error);
});

test('SerpentineRig preserves constant body length across slithering, coiling, sidewinding, and cobra hood', () => {
  const cascabel = createDefaultReptileConfig('serpiente_cascabel');
  const cobra = createDefaultReptileConfig('cobra');

  const snakeAnims = [
    'ondulacion_lateral',
    'desplazamiento_rectilineo',
    'movimiento_lateral',
    'enrollamiento',
    'postura_defensiva',
    'vibracion_cascabel',
  ] as const;

  for (const anim of snakeAnims) {
    for (const t of [0, 0.85, 1.9, 3.1]) {
      const sample = evaluateSerpentinePose(cascabel, anim, t, 'defensivo');
      const drift = Math.abs(sample.measuredLength - sample.targetLength) / sample.targetLength;
      assert.ok(
        drift < 0.005,
        `Snake length drifted ${(drift * 100).toFixed(3)}% during ${anim} at t=${t}`
      );
      for (const pt of sample.spinePoints) {
        assert.ok(Number.isFinite(pt.x) && Number.isFinite(pt.y) && Number.isFinite(pt.z));
      }
    }
  }

  const rattleSample = evaluateSerpentinePose(cascabel, 'vibracion_cascabel', 1.2, 'defensivo');
  assert.ok(rattleSample.rattleShake > 0.8);
  assert.equal(rattleSample.hoodFlare, 0);

  const cobraSample = evaluateSerpentinePose(cobra, 'despliegue_capucha', 1.2, 'defensivo');
  assert.ok(cobraSample.hoodFlare > 0.9);
  assert.equal(cobraSample.rattleShake, 0);
});

test('Chameleon independent eyes, tongue capture, and configurable color shift work deterministically', () => {
  const cham = createDefaultReptileConfig('camaleon');
  cham.skin.colorShiftAmount = 0.4;
  const idlePose = evaluateReptilePose(cham, 'reposo', 1.2, 'curioso');
  assert.notEqual(
    Number(idlePose.leftEyeYaw.toFixed(3)),
    Number(idlePose.rightEyeYaw.toFixed(3)),
    'Chameleon eyes should track independently when idle'
  );
  assert.ok(idlePose.dynamicColorShift >= 0.4);

  const strikePose = evaluateReptilePose(cham, 'capturar_insecto', 1.6, 'buscando_alimento');
  assert.ok(strikePose.tongueExtension > 0.7, 'Chameleon tongue should extend during strike phase');

  const settlePose = evaluateReptilePose(cham, 'capturar_insecto', 2.8, 'buscando_alimento');
  assert.equal(settlePose.tongueExtension, 0);
});

test('Surface locomotion aligns normals properly and restricts ceiling walking exclusively to gecko', () => {
  assert.equal(resolveCompatibleReptileSurface('gecko', 'techo'), 'techo');
  assert.equal(resolveCompatibleReptileSurface('gecko', 'pared'), 'pared');
  assert.notEqual(resolveCompatibleReptileSurface('iguana_verde', 'techo'), 'techo');
  assert.notEqual(resolveCompatibleReptileSurface('cocodrilo', 'pared'), 'pared');

  const wallPose = evaluateSurfaceContact('pared', 0.2, 0);
  assert.ok(wallPose.isVertical);
  assert.ok(Math.abs(wallPose.normal.z - 1) < 1e-4);

  const ceilPose = evaluateSurfaceContact('techo', 0, 0);
  assert.ok(ceilPose.isInverted);
  assert.ok(Math.abs(ceilPose.normal.y + 1) < 1e-4);

  // Solid clamping keeps point above ground
  const groundPose = evaluateSurfaceContact('suelo', 0, 0);
  const clamped = clampPointAboveSurface(new THREE.Vector3(0, -0.5, 0), groundPose, 0.02);
  assert.ok(clamped.y >= 0.019);
});

test('Turtle maintains rigid carapace during walking and head retraction', () => {
  const turtle = createDefaultReptileConfig('tortuga_terrestre');
  const walkPose = evaluateReptilePose(turtle, 'caminar', 1.1, 'relajado');
  assert.equal(walkPose.spineFlexY, 0, 'Turtle carapace must remain strictly rigid');

  const extended = evaluateReptilePose(turtle, 'retraer_cabeza', 0.0, 'relajado');
  const retracted = evaluateReptilePose(turtle, 'retraer_cabeza', Math.PI / 1.85, 'relajado');
  assert.ok(extended.neckExtension > 0.9);
  assert.ok(retracted.neckExtension < 0.3);
});

test('Frog parabolic jump lifts cleanly above ground with hind-leg extension and landing cushion', () => {
  const frog = createDefaultAmphibianConfig('rana');
  const crouch = evaluateAmphibianPose(frog, 'salto', 0.35, 'alerta');
  const apex = evaluateAmphibianPose(frog, 'salto', 1.05, 'alerta');
  const land = evaluateAmphibianPose(frog, 'salto', 1.82, 'alerta');

  assert.equal(crouch.verticalHeight, 0);
  assert.ok(crouch.crouchCompression > 0.3);
  assert.ok(apex.verticalHeight > 0.35, 'Frog jump should reach parabolic apex');
  assert.ok(apex.limbs.bl.ankleExtend > 0.5, 'Hind legs should extend in mid-air');
  assert.equal(land.verticalHeight, 0);
  assert.ok(land.crouchCompression > 0.3, 'Landing should absorb impact');

  const callPose = evaluateAmphibianPose(frog, 'saco_vocal', 0.9, 'relajado');
  assert.ok(callPose.vocalSacInflation > 0.5);
});

test('Axolotl animates external gills and slow swimming without NaN', () => {
  const axo = createDefaultAmphibianConfig('ajolote');
  const t1 = evaluateAmphibianPose(axo, 'nado_basico', 0.5, 'relajado');
  const t2 = evaluateAmphibianPose(axo, 'nado_basico', 1.7, 'relajado');
  assert.ok(t1.verticalHeight > 0.1);
  assert.notEqual(t1.gillWave[0], t2.gillWave[0]);
  assert.notEqual(t1.tailYaw[3], t2.tailYaw[3]);
});

test('All 15 reptile and amphibian 3D rigs build valid geometry and ANIMA descriptors without NaN', () => {
  for (const sp of REPTILE_SPECIES_CATALOG) {
    const cfg = createDefaultReptileConfig(sp.id);
    const rig = createReptileRig(cfg, { applySurfaceTransform: true });
    rig.evaluateAtTime(1.25);
    rig.group.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(rig.group);
    assert.ok(!box.isEmpty(), `Reptile ${sp.id} produced empty bounding box`);
    assert.ok(
      Number.isFinite(box.min.y) && Number.isFinite(box.max.y),
      `Reptile ${sp.id} produced non-finite bounds`
    );
    const desc = buildReptileDescriptor(cfg);
    assert.equal(desc.kind, 'reptile');
    const handle = createReptileCharacterHandleFromConfig(cfg);
    handle.setAction('walk', 0.5);
    handle.update(0.8);
    handle.dispose();
    rig.dispose();
  }

  for (const sp of AMPHIBIAN_SPECIES_CATALOG) {
    const cfg = createDefaultAmphibianConfig(sp.id);
    const rig = createAmphibianRig(cfg, { applySurfaceTransform: true });
    rig.evaluateAtTime(1.25);
    rig.group.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(rig.group);
    assert.ok(!box.isEmpty(), `Amphibian ${sp.id} produced empty bounding box`);
    assert.ok(
      Number.isFinite(box.min.y) && Number.isFinite(box.max.y),
      `Amphibian ${sp.id} produced non-finite bounds`
    );
    const desc = buildAmphibianDescriptor(cfg);
    assert.equal(desc.kind, 'amphibian');
    const handle = createAmphibianCharacterHandleFromConfig(cfg);
    handle.setAction('run', 0.5);
    handle.update(0.8);
    handle.dispose();
    rig.dispose();
  }
});

test('All 8 required functional demos target valid species, animations, and compatible surfaces', () => {
  assert.equal(HERP_FUNCTIONAL_DEMOS.length, 8);
  for (const demo of HERP_FUNCTIONAL_DEMOS) {
    if (demo.kind === 'reptile') {
      const sp = findReptileSpecies(demo.species as never);
      assert.equal(sp.id, demo.species);
      assert.ok(
        sp.compatibleAnimations.includes(demo.animation as never),
        `Demo ${demo.id} animation ${demo.animation} incompatible with ${sp.id}`
      );
      assert.ok(
        sp.compatibleSurfaces.includes(demo.surface),
        `Demo ${demo.id} surface ${demo.surface} incompatible with ${sp.id}`
      );
    } else {
      const sp = findAmphibianSpecies(demo.species as never);
      assert.equal(sp.id, demo.species);
      assert.ok(
        sp.compatibleAnimations.includes(demo.animation as never),
        `Demo ${demo.id} animation ${demo.animation} incompatible with ${sp.id}`
      );
      assert.ok(
        sp.compatibleSurfaces.includes(demo.surface),
        `Demo ${demo.id} surface ${demo.surface} incompatible with ${sp.id}`
      );
    }
  }
});
