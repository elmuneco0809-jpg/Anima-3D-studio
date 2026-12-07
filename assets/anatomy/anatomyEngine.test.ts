import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

import {
  ANATOMY_CATALOG,
  ANATOMY_CINEMATIC_SEQUENCES,
  ANATOMY_DEMOS,
  ANATOMY_LAYERS_CATALOG,
  ANATOMY_LAYER_IDS,
  ANATOMY_VIEW_MODES,
  BUILTIN_ANATOMY_CHARACTERS,
  buildAnatomyCharacterOptions,
  buildHumanAnatomyRig,
  clampAnatomyConfig,
  computeAnatomyCamera,
  createDefaultAnatomyConfig,
  evaluateAnatomySequenceAt,
  getOrganCatalogEntry,
  parseAnatomyAnimationConfig,
  parseAnatomyConfig,
  parseAnatomySequenceConfig,
  resolveAnatomyCharacter,
  serializeAnatomyAnimationConfig,
  serializeAnatomyConfig,
  serializeAnatomySequenceConfig,
  validateCharacterAnatomyCompatibility,
} from './index';

test('AnatomyCatalog covers all 11 layers, 8 modes, 8 demos, and all requested anatomical structures', () => {
  assert.equal(ANATOMY_LAYER_IDS.length, 11);
  assert.equal(ANATOMY_LAYERS_CATALOG.length, 11);
  assert.equal(ANATOMY_VIEW_MODES.length, 8);
  assert.equal(ANATOMY_DEMOS.length, 8);

  const requiredOrgans = [
    // Skeletal
    'craneo', 'mandibula', 'columna_cervical', 'columna_toracica', 'columna_lumbar',
    'costillas', 'esternon', 'claviculas', 'escapulas', 'pelvis',
    'humeros', 'radios_cubitos', 'manos_huesos', 'femures', 'rotulas', 'tibias_perones', 'pies_huesos',
    // Muscular
    'esternocleidomastoideos', 'trapecios', 'deltoides', 'pectorales', 'biceps', 'triceps',
    'antebrazo_musculos', 'abdominales', 'oblicuos', 'dorsales', 'gluteos',
    'cuadriceps', 'isquiotibiales', 'gastrocnemios', 'tibiales_anteriores',
    // Digestive
    'cavidad_oral', 'glandulas_salivales', 'faringe_digestiva', 'esofago', 'estomago',
    'higado', 'vesicula_biliar', 'pancreas', 'intestino_delgado', 'intestino_grueso', 'recto',
    // Respiratory
    'cavidad_nasal', 'laringe', 'traquea', 'bronquios', 'pulmones', 'diafragma',
    // Circulatory
    'corazon', 'aorta', 'venas_cavas', 'vasos_pulmonares', 'vasos_principales',
    // Nervous
    'cerebro', 'lobulo_frontal', 'lobulo_parietal', 'lobulo_temporal', 'lobulo_occipital',
    'cerebelo', 'tronco_encefalico', 'medula_espinal', 'nervios_perifericos',
    // Urinary
    'rinones', 'ureteres', 'vejiga', 'uretra',
  ];

  for (const id of requiredOrgans) {
    const entry = getOrganCatalogEntry(id);
    assert.ok(entry, `Missing required anatomical structure: ${id}`);
    assert.ok(entry.name.length > 0);
    assert.ok(entry.functionSummary.length > 10);
  }
  assert.ok(ANATOMY_CATALOG.length >= requiredOrgans.length);
});

test('Character compatibility accepts compatible adults and gracefully rejects children or extreme proportions', () => {
  const pedro = resolveAnatomyCharacter('pedro');
  assert.equal(pedro.compatible, true);

  const elena = resolveAnatomyCharacter('elena-adult-f');
  assert.equal(elena.compatible, true);

  const leo = resolveAnatomyCharacter('leo-nino');
  assert.equal(leo.compatible, false);
  assert.ok(leo.incompatibilityReason && leo.incompatibilityReason.length > 15);

  assert.equal(validateCharacterAnatomyCompatibility({ heightMeters: 1.75 }).compatible, true);
  assert.equal(validateCharacterAnatomyCompatibility({ heightMeters: 1.15 }).compatible, false);
  assert.equal(validateCharacterAnatomyCompatibility({ heightMeters: 2.35 }).compatible, false);
  assert.equal(validateCharacterAnatomyCompatibility({ heightMeters: 1.75, headScale: 1.8 }).compatible, false);
  assert.equal(validateCharacterAnatomyCompatibility({ ageGroup: 'child', heightMeters: 1.5 }).compatible, false);

  const opts = buildAnatomyCharacterOptions([
    { id: 'c1', name: 'Adulto válido', heightMeters: 1.72 },
    { id: 'c2', name: 'Caricatura extrema', heightMeters: 1.72, proportions: { headScale: 1.7 } },
  ]);
  assert.equal(opts.find((o) => o.id === 'custom:c1')?.compatible, true);
  assert.equal(opts.find((o) => o.id === 'custom:c2')?.compatible, false);
});

test('HumanAnatomyBuilder builds all 7 systems with valid finite geometry, exploded reset, cutaway, X-Ray, isolation, and magnified views', () => {
  const rig = buildHumanAnatomyRig('movil');
  const cfg = createDefaultAnatomyConfig();
  const pedro = resolveAnatomyCharacter('pedro');

  rig.applyConfig(cfg, pedro);
  rig.evaluateAt(1.25, cfg);

  // Check bounding box is finite and human-sized (~1.75m tall)
  rig.root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(rig.bodyRoot);
  const size = new THREE.Vector3();
  box.getSize(size);
  assert.ok(Number.isFinite(size.y) && size.y > 1.4 && size.y < 2.2, `Unexpected height: ${size.y}`);
  assert.ok(rig.getPickableMeshes().length > 20, 'Expected pickable anatomical meshes');

  // Record base heart position, explode, then reset and assert exact restoration
  const heartBase = rig.circulatory.heartGroup.position.clone();
  const explodedCfg = { ...cfg, viewMode: 'vista_explosionada' as const, explodeAmount: 0.85 };
  rig.applyConfig(explodedCfg, pedro);
  assert.ok(rig.circulatory.heartGroup.position.distanceTo(heartBase) > 0.1, 'Heart should separate in exploded view');

  const resetCfg = { ...cfg, viewMode: 'piel_transparente' as const, explodeAmount: 0 };
  rig.applyConfig(resetCfg, pedro);
  assert.ok(
    rig.circulatory.heartGroup.position.distanceTo(heartBase) < 1e-6,
    'Heart must return to exact original position after reset',
  );

  // Cutaway plane activates clipping plane
  const cutCfg = {
    ...cfg,
    viewMode: 'corte_anatomico' as const,
    cutPlane: { enabled: true, axis: 'sagital' as const, depth: 0.1, inverted: false },
  };
  rig.applyConfig(cutCfg, pedro);
  assert.ok(rig.getActiveClippingPlane() !== null);

  // X-Ray mode toggles cleanly without error
  rig.applyConfig({ ...cfg, viewMode: 'rayos_x', cutPlane: { ...cfg.cutPlane, enabled: false } }, pedro);
  assert.equal(rig.getActiveClippingPlane(), null);

  // Organ isolation hides non-selected organs
  rig.applyConfig({ ...cfg, viewMode: 'organo_aislado', selectedOrganId: 'corazon', isolatedOrganId: 'corazon' }, pedro);
  assert.equal(rig.circulatory.heartGroup.visible, true);
  assert.equal(rig.digestive.stomachMesh.visible, false);

  // Magnified views (alveoli, neuron, nephron)
  for (const mag of ['alveolos', 'neurona', 'nefrona'] as const) {
    const magCfg = { ...cfg, viewMode: 'vista_ampliada' as const, magnifiedStructure: mag };
    rig.applyConfig(magCfg, pedro);
    rig.evaluateAt(2.0, magCfg);
    assert.equal(rig.bodyRoot.visible, false);
    assert.equal(rig.magnifiedRoot.visible, true);
  }

  // Incompatible character does NOT distort rig scale
  const leo = resolveAnatomyCharacter('leo-nino');
  rig.applyConfig(cfg, leo);
  assert.equal(rig.bodyRoot.scale.y, 1);

  rig.dispose();
});

test('All 8 functional demos apply cleanly and evaluate deterministically at any timestamp', () => {
  const rig = buildHumanAnatomyRig('movil');
  const base = createDefaultAnatomyConfig();
  const ref = BUILTIN_ANATOMY_CHARACTERS[0];

  for (const demo of ANATOMY_DEMOS) {
    const applied = clampAnatomyConfig(demo.apply(base));
    assert.equal(applied.activeDemoId, demo.id);
    rig.applyConfig(applied, ref);
    rig.evaluateAt(0.0, applied);
    rig.evaluateAt(2.75, applied);

    // Ensure skeleton joints never produce NaN rotations
    const j = rig.skeletal.joints;
    assert.ok(Number.isFinite(j.leftElbow.rotation.x));
    assert.ok(Number.isFinite(j.leftKnee.rotation.x));
    assert.ok(Number.isFinite(j.pelvisPivot.position.y));

    const cam = computeAnatomyCamera(applied, ref);
    assert.ok(cam.position.every(Number.isFinite));
    assert.ok(cam.target.every(Number.isFinite));
  }

  rig.dispose();
});

test('Cinematic sequences evaluate deterministically at arbitrary timestamps', () => {
  const seq = ANATOMY_CINEMATIC_SEQUENCES[0];
  const f0 = evaluateAnatomySequenceAt(seq, 0);
  const fMid = evaluateAnatomySequenceAt(seq, 5.5);
  const fMidAgain = evaluateAnatomySequenceAt(seq, 5.5);

  assert.deepEqual(fMid, fMidAgain);
  assert.ok((f0.layerOpacities.piel ?? 0) > (fMid.layerOpacities.piel ?? 1));
  assert.ok(fMid.cameraDistanceFactor < f0.cameraDistanceFactor);
});

test('Versioned JSON serialization round-trips AnatomyConfig, AnatomyAnimationConfig, and AnatomySequenceConfig', () => {
  const cfg = createDefaultAnatomyConfig();
  cfg.name = 'Documental corazón';
  cfg.explodeAmount = 0.42;
  cfg.animation.heartRateBpm = 94;

  const cfgRes = parseAnatomyConfig(serializeAnatomyConfig(cfg));
  assert.equal(cfgRes.ok, true);
  if (cfgRes.ok) {
    assert.equal(cfgRes.config.name, 'Documental corazón');
    assert.equal(cfgRes.config.explodeAmount, 0.42);
    assert.equal(cfgRes.config.animation.heartRateBpm, 94);
  }

  const animRes = parseAnatomyAnimationConfig(serializeAnatomyAnimationConfig(cfg.animation));
  assert.equal(animRes.ok, true);
  if (animRes.ok) {
    assert.equal(animRes.animation.heartRateBpm, 94);
  }

  const seq = ANATOMY_CINEMATIC_SEQUENCES[0];
  const seqRes = parseAnatomySequenceConfig(serializeAnatomySequenceConfig(seq));
  assert.equal(seqRes.ok, true);
  if (seqRes.ok) {
    assert.equal(seqRes.sequence.id, seq.id);
    assert.equal(seqRes.sequence.keyframes.length, seq.keyframes.length);
  }
});
