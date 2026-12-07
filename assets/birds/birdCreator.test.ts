import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  BIRD_ANIMATION_META,
  BIRD_BEHAVIORS,
  BIRD_CATEGORIES,
  BIRD_CONFIG_FORMAT,
  BIRD_CONFIG_VERSION,
  BIRD_SCENARIO_ANCHORS,
  BIRD_SPECIES_CATALOG,
  buildBirdDescriptor,
  computeBirdCreatorCamera,
  computeBirdProportions,
  createBirdCharacterHandleFromConfig,
  createBirdRig,
  createDefaultBirdConfig,
  evaluateBirdBehaviorPose,
  evaluateBirdPose,
  findBirdSpecies,
  getBirdAnchorsForScenario,
  getBirdStructureKey,
  getCompatibleBirdAnimations,
  isBirdAnimationCompatible,
  mapAnimaActionToBirdAnimation,
  normalizeBirdConfig,
  parseBirdConfigJson,
  randomizeBirdConfig,
  resolveCompatibleBirdAnimation,
  serializeBirdConfig,
  type BirdBehaviorId,
  type BirdCameraViewId,
  type BirdCategoryId,
  type BirdPlumagePattern,
  type BirdSpeciesId,
  type BirdWingPoseId,
} from './index';

function assertFiniteTree(obj: THREE.Object3D, label: string) {
  obj.updateMatrixWorld(true);
  obj.traverse((child) => {
    assert.ok(
      Number.isFinite(child.position.x) &&
        Number.isFinite(child.position.y) &&
        Number.isFinite(child.position.z),
      `${label}: non-finite position on ${child.name}`
    );
    assert.ok(
      Number.isFinite(child.scale.x) &&
        Number.isFinite(child.scale.y) &&
        Number.isFinite(child.scale.z),
      `${label}: non-finite scale on ${child.name}`
    );
    assert.ok(
      Number.isFinite(child.rotation.x) &&
        Number.isFinite(child.rotation.y) &&
        Number.isFinite(child.rotation.z),
      `${label}: non-finite rotation on ${child.name}`
    );
  });
}

test('catalog defines all 15 required species across 4 categories with distinct anatomies', () => {
  assert.equal(BIRD_CATEGORIES.length, 4);
  const categoryIds: BirdCategoryId[] = ['domesticas', 'tropicales', 'rapaces', 'pequenas'];
  assert.deepEqual(
    BIRD_CATEGORIES.map((c) => c.id),
    categoryIds
  );

  const expectedSpecies: BirdSpeciesId[] = [
    'gallina',
    'gallo',
    'pollito',
    'pato',
    'pavo',
    'loro_amazonico',
    'guacamaya_roja',
    'guacamaya_azul_amarilla',
    'periquito',
    'aguila',
    'halcon',
    'buho',
    'gorrion',
    'paloma',
    'colibri',
  ];
  assert.equal(BIRD_SPECIES_CATALOG.length, 15);
  assert.deepEqual(
    BIRD_SPECIES_CATALOG.map((s) => s.id),
    expectedSpecies
  );

  // Verify species do NOT reuse a single body/beak/tail template
  const archetypes = new Set(BIRD_SPECIES_CATALOG.map((s) => s.archetype));
  const beaks = new Set(BIRD_SPECIES_CATALOG.map((s) => s.beakShape));
  const tails = new Set(BIRD_SPECIES_CATALOG.map((s) => s.tailStyle));
  const feet = new Set(BIRD_SPECIES_CATALOG.map((s) => s.footType));

  assert.ok(archetypes.size >= 10, `expected >= 10 body archetypes, got ${archetypes.size}`);
  assert.ok(beaks.size >= 8, `expected >= 8 beak shapes, got ${beaks.size}`);
  assert.ok(tails.size >= 10, `expected >= 10 tail styles, got ${tails.size}`);
  assert.equal(feet.size, 4, 'expected 4 anatomical foot types (anisodactyl, webbed, zygodactyl, talons)');

  // Specific anatomical checks
  assert.equal(findBirdSpecies('pato').beakShape, 'flat_duck');
  assert.equal(findBirdSpecies('pato').footType, 'webbed');
  assert.equal(findBirdSpecies('colibri').beakShape, 'needle_long');
  assert.equal(findBirdSpecies('guacamaya_roja').footType, 'zygodactyl');
  assert.equal(findBirdSpecies('loro_amazonico').canHoldFoodWithFoot, true);
  assert.equal(findBirdSpecies('aguila').footType, 'talons');
  assert.equal(findBirdSpecies('buho').eyePlacement, 'forward_binocular');
  assert.ok(findBirdSpecies('buho').maxHeadYawRad >= 2.0, 'owl should allow wide head rotation');
});

test('all 15 species build complete 3D rigs with articulated joints and finite transforms', () => {
  for (const sp of BIRD_SPECIES_CATALOG) {
    const cfg = createDefaultBirdConfig(sp.id);
    const rig = createBirdRig(cfg, { previewMode: true, showPreviewPerch: true });
    assert.ok(rig.jointNames.includes('head_pivot'), `${sp.id} missing head_pivot`);
    assert.ok(rig.jointNames.includes('upper_beak_pivot'), `${sp.id} missing upper_beak_pivot`);
    assert.ok(rig.jointNames.includes('lower_beak_pivot'), `${sp.id} missing lower_beak_pivot`);
    assert.ok(rig.jointNames.includes('wing_shoulder_L'), `${sp.id} missing wing_shoulder_L`);
    assert.ok(rig.jointNames.includes('wing_elbow_L'), `${sp.id} missing wing_elbow_L`);
    assert.ok(rig.jointNames.includes('wing_wrist_L'), `${sp.id} missing wing_wrist_L`);
    assert.ok(rig.jointNames.includes('tail_pivot'), `${sp.id} missing tail_pivot`);
    assert.ok(rig.jointNames.includes('foot_L'), `${sp.id} missing foot_L`);

    rig.update(0.75);
    assertFiniteTree(rig.group, sp.id);
    assert.ok(rig.proportions.totalHeight > 0.05 && rig.proportions.totalHeight < 2.0);
    rig.dispose();
  }
});

test('age stage (juvenil vs adulto) modifies real anatomical proportions', () => {
  const adult = createDefaultBirdConfig('aguila');
  adult.ageStage = 'adulto';
  const juvenile = createDefaultBirdConfig('aguila');
  juvenile.ageStage = 'juvenil';

  const pAdult = computeBirdProportions(adult);
  const pJuv = computeBirdProportions(juvenile);

  assert.ok(pJuv.totalHeight < pAdult.totalHeight, 'juvenile must be smaller overall');
  // Juvenile has proportionally larger head/eyes relative to torso
  const headRatioAdult = pAdult.headRadiusX / pAdult.torsoLength;
  const headRatioJuv = pJuv.headRadiusX / pJuv.torsoLength;
  assert.ok(headRatioJuv > headRatioAdult, 'juvenile must have proportionally larger head');
  assert.ok(pJuv.tailLength < pAdult.tailLength, 'juvenile must have shorter tail');
});

test('in-place updateAppearance preserves geometry key while updating colors/patterns/wingPose/behavior', () => {
  const base = createDefaultBirdConfig('guacamaya_roja');
  const modified = normalizeBirdConfig({
    ...base,
    plumage: {
      ...base.plumage,
      pattern: 'iridiscente',
      headColor: '#1e88e5',
      chestColor: '#ffb300',
      wingColor: '#2e7d32',
    },
    anatomy: {
      ...base.anatomy,
      eyeColor: '#ffca28',
      beakColor: '#263238',
      legColor: '#455a64',
    },
    wingPose: 'extendidas',
    behavior: 'curioso',
    defaultAnimation: 'inclinar_cabeza',
  });

  assert.ok(modified, 'modified bird config should normalize cleanly');
  // Color/pattern/pose/behavior changes MUST NOT trigger geometry rebuild
  assert.equal(getBirdStructureKey(base), getBirdStructureKey(modified));

  // Structural changes MUST change the geometry key
  const taller = normalizeBirdConfig({
    ...base,
    anatomy: { ...base.anatomy, overallSize: 1.25 },
  });
  assert.ok(taller, 'taller bird config should normalize cleanly');
  assert.notEqual(getBirdStructureKey(base), getBirdStructureKey(taller));

  const rig = createBirdRig(base, { previewMode: true });
  rig.updateAppearance(modified);
  rig.update(0.4);
  assertFiniteTree(rig.group, 'in-place-update');
  rig.dispose();
});

test('incompatible animations are blocked per species', () => {
  // Hummingbird does not run or scratch dirt
  assert.equal(isBirdAnimationCompatible('colibri', 'correr'), false);
  assert.equal(isBirdAnimationCompatible('colibri', 'escarbar'), false);
  assert.equal(resolveCompatibleBirdAnimation('colibri', 'escarbar'), 'reposo');

  // Hen cannot hold food with foot like a parrot, and cannot perform owl wide swivel
  assert.equal(isBirdAnimationCompatible('gallina', 'sujetar_alimento'), false);
  assert.equal(isBirdAnimationCompatible('gallina', 'girar_cabeza_buho'), false);

  // Duck has webbed feet and does not perch on thin tree branches
  assert.equal(isBirdAnimationCompatible('pato', 'posarse_rama'), false);

  // Owl supports owl-specific animations, pigeon supports head-bobbing walk
  assert.equal(isBirdAnimationCompatible('buho', 'girar_cabeza_buho'), true);
  assert.equal(isBirdAnimationCompatible('paloma', 'caminar_paloma'), true);
  assert.equal(isBirdAnimationCompatible('aguila', 'caminar_paloma'), false);

  // Every species has compatible animations that exist in BIRD_ANIMATION_META
  for (const sp of BIRD_SPECIES_CATALOG) {
    const compat = getCompatibleBirdAnimations(sp.id);
    assert.ok(compat.length >= 10, `${sp.id} should have >= 10 compatible animations`);
    for (const animId of compat) {
      assert.ok(BIRD_ANIMATION_META[animId], `missing meta for ${animId}`);
    }
  }
});

test('mandatory validation case 1: Gallina caminando y picoteando', () => {
  const neutral = evaluateBirdBehaviorPose('relajado', 0);
  const walkPose = evaluateBirdPose('gallina', 'caminar', 'plegadas', neutral, 'suelo', 0.4);
  assert.ok(
    Math.abs(walkPose.legL.footForwardZ - walkPose.legR.footForwardZ) > 0.25,
    'hen walking must alternate legs'
  );

  // At cycle = 0.12 -> peckPulse = sin(0.5 * PI) = 1.0
  const peckTime = 0.12 / 1.45;
  const peckPose = evaluateBirdPose('gallina', 'picotear', 'plegadas', neutral, 'suelo', peckTime);
  assert.ok(peckPose.neckPitch > 0.45, 'hen pecking must pitch neck downward');
  assert.ok(peckPose.headPitch > 0.3, 'hen pecking must pitch head downward');
  assert.ok(peckPose.lowerBeakPitch > 0.15, 'hen pecking must articulate beak');
});

test('mandatory validation case 2: Gallo vocalizando (cacarear / cantar)', () => {
  const neutral = evaluateBirdBehaviorPose('relajado', 0);
  // crowPhase = 0.36 -> peak crowIntensity = 1.0
  const crowTime = 0.36 / 0.45;
  const crowPose = evaluateBirdPose('gallo', 'cacarear_cantar', 'plegadas', neutral, 'suelo', crowTime);
  assert.ok(crowPose.neckLengthScale > 1.15, 'rooster crowing must stretch neck');
  assert.ok(crowPose.neckPitch < -0.25, 'rooster crowing must raise neck skyward');
  assert.ok(crowPose.lowerBeakPitch > 0.25, 'rooster crowing must open lower beak clearly');
});

test('mandatory validation case 3: Pollito desplazándose', () => {
  const cfg = createDefaultBirdConfig('pollito');
  const rig = createBirdRig(cfg, { previewMode: true });
  rig.setAnimation('correr', 0.25);
  assertFiniteTree(rig.group, 'pollito-correr');

  const neutral = evaluateBirdBehaviorPose('relajado', 0);
  const runPose = evaluateBirdPose('pollito', 'correr', 'plegadas', neutral, 'suelo', 0.25);
  assert.ok(runPose.wingL.openness > 0.35, 'running chick spreads wings for balance');
  assert.ok(Math.abs(runPose.legL.footForwardZ) > 0.1 || Math.abs(runPose.legR.footForwardZ) > 0.1);
  rig.dispose();
});

test('mandatory validation case 4: Guacamaya posada sobre una rama', () => {
  const cfg = createDefaultBirdConfig('guacamaya_roja');
  cfg.perchSurface = 'rama';
  cfg.defaultAnimation = 'posarse_rama';

  const neutral = evaluateBirdBehaviorPose('relajado', 0);
  const pose = evaluateBirdPose('guacamaya_roja', 'posarse_rama', 'plegadas', neutral, 'rama', 0.6);
  assert.equal(pose.isPerched, true);
  assert.ok(pose.legL.toeGripCurl > 0.85, 'perched macaw must grip branch firmly with left toes');
  assert.ok(pose.legR.toeGripCurl > 0.85, 'perched macaw must grip branch firmly with right toes');

  const rig = createBirdRig(cfg, { previewMode: true, showPreviewPerch: true });
  rig.update(0.6);
  const branchProp = rig.group.getObjectByName('bird_preview_perch');
  assert.ok(branchProp && branchProp.visible, 'branch preview perch should be visible');
  rig.dispose();
});

test('mandatory validation case 5: Loro sujetando alimento con una pata', () => {
  const cfg = createDefaultBirdConfig('loro_amazonico');
  cfg.defaultAnimation = 'sujetar_alimento';
  const neutral = evaluateBirdBehaviorPose('curioso', 0);
  const pose = evaluateBirdPose('loro_amazonico', 'sujetar_alimento', 'plegadas', neutral, 'rama', 0.5);

  assert.equal(pose.holdingFoodLeftFoot, true);
  assert.ok(pose.legL.footLiftY > 0.6, 'left foot must lift toward beak');
  assert.ok(pose.legL.toeGripCurl >= 0.95, 'left toes must close around food');

  const rig = createBirdRig(cfg, { previewMode: true, showPreviewPerch: true });
  rig.setAnimation('sujetar_alimento', 0.5);
  const foodProp = rig.group.getObjectByName('held_food_prop');
  assert.ok(foodProp && foodProp.visible, 'held_food_prop must be visible when holding food');
  assertFiniteTree(rig.group, 'loro-sujetar-alimento');
  rig.dispose();
});

test('mandatory validation case 6: Búho girando la cabeza', () => {
  const neutral = evaluateBirdBehaviorPose('relajado', 0);
  // sin(t * 0.85) = 1 at t = PI / (2 * 0.85)
  const peakTime = Math.PI / (2 * 0.85);
  const pose = evaluateBirdPose('buho', 'girar_cabeza_buho', 'plegadas', neutral, 'rama', peakTime);
  const totalYaw = Math.abs(pose.neckYaw + pose.headYaw);
  assert.ok(totalYaw > 1.8, `owl must rotate head broadly (>1.8 rad), got ${totalYaw.toFixed(2)}`);
  assert.ok(Math.abs(pose.bodyYaw) < 0.05, 'owl torso must remain steady during head swivel');
});

test('mandatory validation case 7: Águila extendiendo sus alas', () => {
  const neutral = evaluateBirdBehaviorPose('relajado', 0);
  const pose = evaluateBirdPose('aguila', 'reposo', 'extendidas', neutral, 'rama', 0.5);
  assert.ok(pose.wingL.openness >= 0.98, 'eagle extended left wing openness must be ~1.0');
  assert.ok(pose.wingR.openness >= 0.98, 'eagle extended right wing openness must be ~1.0');
  assert.ok(pose.wingL.primaryFan >= 0.95, 'eagle extended primary feathers must fan out');
  assert.ok(pose.wingL.elbowBend < 0.1, 'eagle extended elbow must be straight');

  const cfg = createDefaultBirdConfig('aguila');
  cfg.wingPose = 'extendidas';
  const rig = createBirdRig(cfg, { previewMode: true });
  rig.update(0.5);
  assertFiniteTree(rig.group, 'aguila-extendidas');
  rig.dispose();
});

test('all 6 behavior states, 5 wing poses, 7 patterns, and 7 camera views evaluate cleanly', () => {
  assert.equal(BIRD_BEHAVIORS.length, 6);
  const behaviors: BirdBehaviorId[] = [
    'relajado',
    'curioso',
    'alerta',
    'asustado',
    'defensivo',
    'somnoliento',
  ];
  for (const b of behaviors) {
    const offsets = evaluateBirdBehaviorPose(b, 1.0);
    assert.ok(Number.isFinite(offsets.eyeOpenScale));
    assert.ok(Number.isFinite(offsets.torsoPitch));
  }
  assert.ok(
    evaluateBirdBehaviorPose('somnoliento', 0).eyeOpenScale <
      evaluateBirdBehaviorPose('alerta', 0).eyeOpenScale
  );
  assert.ok(evaluateBirdBehaviorPose('defensivo', 0).wingSpreadAdd > 0.3);

  const wingPoses: BirdWingPoseId[] = ['plegadas', 'semiabiertas', 'extendidas', 'aleteo', 'estiramiento'];
  const neutral = evaluateBirdBehaviorPose('relajado', 0);
  for (const wp of wingPoses) {
    const p = evaluateBirdPose('halcon', 'reposo', wp, neutral, 'rama', 0.9);
    assert.ok(Number.isFinite(p.wingL.shoulderRoll));
  }

  const patterns: BirdPlumagePattern[] = [
    'solido',
    'bicolor',
    'tricolor',
    'rayado',
    'moteado',
    'degradado',
    'iridiscente',
  ];
  const cfg = createDefaultBirdConfig('colibri');
  const rig = createBirdRig(cfg, { previewMode: true });
  for (const pat of patterns) {
    rig.updateAppearance({ ...cfg, plumage: { ...cfg.plumage, pattern: pat } });
  }
  rig.dispose();

  const views: BirdCameraViewId[] = [
    'tres_cuartos',
    'frente',
    'perfil',
    'espalda',
    'cabeza',
    'alas',
    'patas',
  ];
  for (const v of views) {
    const cam = computeBirdCreatorCamera(cfg, v, 16 / 9);
    assert.ok(cam.position.every(Number.isFinite));
    assert.ok(cam.target.every(Number.isFinite));
  }
});

test('BirdConfig JSON export/import round-trip, randomization, and scenario integration', () => {
  const original = randomizeBirdConfig(createDefaultBirdConfig('pavo'));
  original.name = 'Pavo Realista';
  const json = serializeBirdConfig(original);
  const parsed = parseBirdConfigJson(json);

  assert.ok(parsed.config && !parsed.error);
  assert.equal(parsed.config.format, BIRD_CONFIG_FORMAT);
  assert.equal(parsed.config.version, BIRD_CONFIG_VERSION);
  assert.equal(parsed.config.species, 'pavo');
  assert.equal(parsed.config.name, 'Pavo Realista');
  assert.equal(parsed.config.plumage.pattern, original.plumage.pattern);

  // Invalid JSON returns clean error
  const bad = parseBirdConfigJson('{ not valid json');
  assert.equal(bad.config, null);
  assert.ok(bad.error);

  // Descriptor & AnimaCharacterHandle integration
  const desc = buildBirdDescriptor(parsed.config);
  assert.equal(desc.kind, 'bird');
  assert.equal(desc.isCustom, true);
  assert.ok(desc.birdConfig);

  const handle = createBirdCharacterHandleFromConfig(parsed.config);
  assert.equal(typeof handle.setPerchSurface, 'function');
  handle.setPerchSurface?.('rama');
  handle.setAction('walk', 0.3);
  handle.update(0.6);
  const headPos = new THREE.Vector3();
  assert.ok(handle.getHeadWorldPosition);
  handle.getHeadWorldPosition(headPos);
  assert.ok(Number.isFinite(headPos.y) && headPos.y > 0);
  assert.equal(mapAnimaActionToBirdAnimation('walk'), 'caminar');
  handle.dispose();

  // Scenario anchors exist for both Casa and El Último Tren
  assert.ok(BIRD_SCENARIO_ANCHORS.length >= 8);
  assert.ok(getBirdAnchorsForScenario('casa').length >= 4);
  assert.ok(getBirdAnchorsForScenario('ultimo_tren').length >= 3);
});
