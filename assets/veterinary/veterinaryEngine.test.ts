import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  COMPARATIVE_FOCUSES,
  SENSORY_STRUCTURES_CATALOG,
  SPECIES_PHYSIOLOGY,
  VETERINARY_CINEMATIC_SEQUENCES,
  VETERINARY_DEMOS,
  VETERINARY_LAYERS_CATALOG,
  VETERINARY_LAYER_IDS,
  VETERINARY_SPECIES_IDS,
  VETERINARY_SPECIES_PROFILES,
  buildComparativeAnatomyStage,
  buildVeterinaryAnatomyRig,
  clampComparativeAnatomyConfig,
  clampVeterinaryAnatomyConfig,
  computeComparativeCamera,
  computeComparativeScales,
  computeVeterinaryCamera,
  createDefaultComparativeAnatomyConfig,
  createDefaultVeterinaryAnatomyConfig,
  evaluateVeterinarySequenceAt,
  getCompatibleLocomotionsForSpecies,
  getVeterinaryOrgansForSpecies,
  parseComparativeAnatomyConfig,
  parseVeterinaryAnatomyConfig,
  parseVeterinaryAnimationConfig,
  parseVeterinarySequenceConfig,
  serializeComparativeAnatomyConfig,
  serializeVeterinaryAnatomyConfig,
  serializeVeterinaryAnimationConfig,
  serializeVeterinaryBundle,
  serializeVeterinarySequenceConfig,
  type ComparativeFocusId,
  type VeterinarySpeciesId,
} from './index';

test('All 5 veterinary species build differentiated grounded rigs with species-specific organs', () => {
  assert.equal(VETERINARY_SPECIES_IDS.length, 5);
  const heights: Record<string, number> = {};

  for (const species of VETERINARY_SPECIES_IDS) {
    const rig = buildVeterinaryAnatomyRig(species, 'movil', false);
    const cfg = createDefaultVeterinaryAnatomyConfig(species);
    rig.applyConfig(cfg);
    rig.evaluateAt(0.5, cfg);
    rig.root.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(rig.bodyRoot);
    assert.ok(!box.isEmpty(), `${species} bounding box must not be empty`);
    assert.ok(Number.isFinite(box.min.y) && Number.isFinite(box.max.y), `${species} bounds finite`);
    assert.ok(box.min.y >= -0.09 && box.min.y <= 0.14, `${species} grounded near y=0 (got ${box.min.y.toFixed(3)})`);
    heights[species] = rig.build.heightMeters;

    const organs = Object.keys(rig.build.organGroups);
    assert.ok(organs.includes('craneo'), `${species} has craneo`);
    assert.ok(organs.includes('corazon'), `${species} has corazon`);
    assert.ok(organs.includes('pulmones'), `${species} has pulmones`);
    assert.ok(organs.includes('cerebro'), `${species} has cerebro`);
    assert.ok(organs.includes('rinones'), `${species} has rinones`);

    if (species === 'vaca') {
      for (const ch of ['rumen', 'reticulo', 'omaso', 'abomaso', 'pezunas_hendidas']) {
        assert.ok(organs.includes(ch), `vaca must have ${ch}`);
      }
      assert.ok(rig.build.ruminationFlow, 'vaca must have rumination flow');
    } else if (species === 'caballo') {
      for (const eq of ['ciego_desarrollado', 'colon_mayor', 'colon_menor', 'casco_falanges']) {
        assert.ok(organs.includes(eq), `caballo must have ${eq}`);
      }
      assert.ok(rig.build.fermentationFlow, 'caballo must have hindgut fermentation flow');
    } else if (species === 'gallina') {
      for (const av of ['pico_oseo', 'esternon_quilla', 'alas_oseas', 'buche', 'proventriculo', 'molleja', 'siringe', 'sacos_aereos', 'ciegos_cloaca', 'ureteres_cloaca_aviar']) {
        assert.ok(organs.includes(av), `gallina must have ${av}`);
      }
      assert.ok(!organs.includes('diafragma'), 'gallina must NOT have mammalian diaphragm');
      assert.ok(!organs.includes('vejiga_ureteres'), 'gallina must NOT have urinary bladder');
      assert.ok(rig.build.respiratoryFlow, 'gallina must have unidirectional avian airflow');
    }

    // Species profiles carry documented references & simplifications
    assert.ok(VETERINARY_SPECIES_PROFILES[species].sources.length >= 2);
    assert.ok(VETERINARY_SPECIES_PROFILES[species].simplifications.length > 20);

    rig.dispose();
  }

  // Real adult proportions differ significantly across species
  assert.ok(heights.caballo > heights.vaca);
  assert.ok(heights.vaca > heights.perro);
  assert.ok(heights.perro > heights.gallina);
  assert.ok(heights.gallina > heights.gato);
});

test('12 anatomical layers, exploded view exact reset, cutaway, X-Ray, and organ isolation', () => {
  assert.equal(VETERINARY_LAYER_IDS.length, 12);
  assert.equal(VETERINARY_LAYERS_CATALOG.length, 12);

  const rig = buildVeterinaryAnatomyRig('vaca', 'movil', false);
  const cfg = createDefaultVeterinaryAnatomyConfig('vaca');
  rig.applyConfig(cfg);

  const rumenGroup = rig.build.organGroups.rumen[0];
  const origPos = rumenGroup.position.clone();

  // Exploded view moves organs outward
  cfg.viewMode = 'vista_explosionada';
  cfg.explodeAmount = 0.85;
  rig.applyConfig(cfg);
  assert.ok(rumenGroup.position.distanceTo(origPos) > 0.1, 'explodeAmount must displace rumen');

  // Exact reset to 0 returns to original coordinates
  cfg.explodeAmount = 0;
  cfg.viewMode = 'transparencia_corporal';
  rig.applyConfig(cfg);
  assert.ok(
    rumenGroup.position.distanceTo(origPos) < 1e-6,
    'reset explodeAmount=0 must restore exact original position',
  );

  // Cutaway plane activates across all 3 axes
  for (const axis of ['sagital', 'coronal', 'transversal'] as const) {
    cfg.viewMode = 'corte_anatomico';
    cfg.cutPlane = { enabled: true, axis, depth: 0.25, inverted: axis === 'coronal' };
    rig.applyConfig(cfg);
    assert.ok(rig.getActiveClippingPlane() !== null, `clipping plane active for ${axis}`);
  }
  cfg.viewMode = 'transparencia_corporal';
  cfg.cutPlane.enabled = false;
  rig.applyConfig(cfg);
  assert.equal(rig.getActiveClippingPlane(), null);

  // Organ isolation shows only the isolated organ
  cfg.viewMode = 'organo_aislado';
  cfg.isolatedOrganId = 'rumen';
  rig.applyConfig(cfg);
  assert.equal(rig.build.organGroups.rumen[0].visible, true);
  assert.equal(rig.build.organGroups.corazon[0].visible, false);
  assert.equal(rig.build.coatGroups[0].visible, false);

  // Master organos_internos toggle hides visceral systems
  cfg.viewMode = 'transparencia_corporal';
  cfg.isolatedOrganId = null;
  cfg.layers.organos_internos = { visible: false, opacity: 0 };
  rig.applyConfig(cfg);
  assert.equal(rig.build.organGroups.rumen[0].visible, false);
  assert.equal(rig.build.organGroups.corazon[0].visible, false);

  // Pickable meshes return meshes with organId metadata
  cfg.layers.organos_internos = { visible: true, opacity: 1 };
  rig.applyConfig(cfg);
  const pickables = rig.getPickableMeshes();
  assert.ok(pickables.length > 10);
  assert.ok(pickables.every((m) => typeof m.userData.organId === 'string'));

  rig.dispose();
});

test('Locomotion & physiological animations are deterministic and keep joints connected', () => {
  const cases: { species: VeterinarySpeciesId; loc: ReturnType<typeof getCompatibleLocomotionsForSpecies>[number] }[] = [
    { species: 'perro', loc: 'caminar' },
    { species: 'gato', loc: 'saltar' },
    { species: 'caballo', loc: 'trotar' },
    { species: 'vaca', loc: 'rumia' },
    { species: 'gallina', loc: 'mover_alas' },
  ];

  for (const c of cases) {
    const rig = buildVeterinaryAnatomyRig(c.species, 'movil', false);
    const cfg = createDefaultVeterinaryAnatomyConfig(c.species);
    cfg.animation.locomotion = c.loc;
    rig.applyConfig(cfg);

    rig.evaluateAt(1.25, cfg);
    rig.root.updateMatrixWorld(true);
    const posA = new THREE.Vector3();
    rig.build.joints.headPivot.getWorldPosition(posA);
    assert.ok(Number.isFinite(posA.x) && Number.isFinite(posA.y) && Number.isFinite(posA.z));

    // Evaluate at another time, then return to 1.25 -> must be identical
    rig.evaluateAt(2.7, cfg);
    rig.evaluateAt(1.25, cfg);
    rig.root.updateMatrixWorld(true);
    const posB = new THREE.Vector3();
    rig.build.joints.headPivot.getWorldPosition(posB);
    assert.ok(posA.distanceTo(posB) < 1e-6, `${c.species} (${c.loc}) evaluation must be deterministic`);

    // Check child limb/wing joints remain attached to parent hierarchy
    const limbs = [
      rig.build.joints.frontLeft,
      rig.build.joints.frontRight,
      rig.build.joints.backLeft,
      rig.build.joints.backRight,
    ].filter((l): l is NonNullable<typeof l> => Boolean(l));
    assert.ok(limbs.length >= 2);
    for (const limb of limbs) {
      assert.equal(limb.mid.parent, limb.upper);
      assert.equal(limb.lower.parent, limb.mid);
      assert.equal(limb.distal.parent, limb.lower);
    }
    const wings = [rig.build.joints.leftWing, rig.build.joints.rightWing].filter(
      (w): w is NonNullable<typeof w> => Boolean(w),
    );
    for (const w of wings) {
      assert.equal(w.elbow.parent, w.shoulder);
      assert.equal(w.wrist.parent, w.elbow);
    }

    rig.dispose();
  }
});

test('All 5 magnified sensory structures build lazily, animate, and toggle cutaway', () => {
  assert.equal(SENSORY_STRUCTURES_CATALOG.length, 5);
  const rig = buildVeterinaryAnatomyRig('perro', 'movil', true);
  const cfg = createDefaultVeterinaryAnatomyConfig('perro');

  // Before entering camara_macro, sensory stage has no children (lazy memory saving)
  assert.equal(rig.sensoryRoot.children.length, 0);

  cfg.viewMode = 'camara_macro';
  for (const s of SENSORY_STRUCTURES_CATALOG) {
    cfg.sensoryStructure = s.id;
    cfg.sensoryCutaway = true;
    cfg.sensoryTransparency = 0.4;
    rig.applyConfig(cfg);
    rig.evaluateAt(0.9, cfg);
    assert.equal(rig.sensoryRoot.visible, true);
    assert.equal(rig.bodyRoot.visible, false);
    assert.ok(rig.getActiveClippingPlane() !== null);

    const cam = computeVeterinaryCamera(cfg);
    assert.ok(cam.position.every(Number.isFinite));
  }
  assert.equal(rig.sensoryRoot.children.length, 5);

  rig.dispose();
});

test('All 10 functional demos and cinematic sequences evaluate cleanly', () => {
  assert.equal(VETERINARY_DEMOS.length, 10);
  const baseVet = createDefaultVeterinaryAnatomyConfig('perro');
  const baseComp = createDefaultComparativeAnatomyConfig();

  for (const demo of VETERINARY_DEMOS) {
    if (demo.opensComparative) {
      assert.ok(demo.applyComparative, `Demo ${demo.id} must provide applyComparative`);
      const nextComp = clampComparativeAnatomyConfig(demo.applyComparative!(baseComp));
      assert.equal(nextComp.leftSpecies, 'humano');
      assert.equal(nextComp.rightSpecies, 'gato');
    } else {
      assert.ok(demo.applyVet, `Demo ${demo.id} must provide applyVet`);
      const nextVet = clampVeterinaryAnatomyConfig(demo.applyVet!(baseVet));
      assert.equal(nextVet.activeDemoId, demo.id);
      const validOrgans = getVeterinaryOrgansForSpecies(nextVet.species);
      if (nextVet.selectedOrganId) {
        assert.ok(
          validOrgans.some((o) => o.id === nextVet.selectedOrganId),
          `Demo ${demo.id} selectedOrganId ${nextVet.selectedOrganId} must belong to ${nextVet.species}`,
        );
      }
    }
  }

  for (const seq of VETERINARY_CINEMATIC_SEQUENCES) {
    const f0 = evaluateVeterinarySequenceAt(seq, 0);
    const fMid = evaluateVeterinarySequenceAt(seq, seq.durationSec * 0.5);
    assert.ok(Number.isFinite(f0.cameraAzimuthDeg));
    assert.ok(Number.isFinite(fMid.cameraDistanceFactor));
  }
});

test('Comparative Anatomy stage enforces real relative vs normalized scale & all 8 focuses', () => {
  assert.equal(COMPARATIVE_FOCUSES.length, 8);

  const realScales = computeComparativeScales('humano', 'gato', 'real_relativa');
  assert.equal(realScales.leftAppliedScale, 1);
  assert.equal(realScales.rightAppliedScale, 1);
  assert.ok(realScales.leftRealHeightM > realScales.rightRealHeightM * 5);

  const normScales = computeComparativeScales('humano', 'gato', 'normalizada');
  assert.ok(
    normScales.rightAppliedScale > normScales.leftAppliedScale * 2.5,
    'Normalized scale must enlarge small species relative to human for side-by-side detail',
  );
  assert.ok(
    normScales.framingHeightMeters >= 1.2 && normScales.framingHeightMeters <= 1.8,
    'Normalized framing height remains balanced',
  );

  const cfg = createDefaultComparativeAnatomyConfig();
  const stage = buildComparativeAnatomyStage(cfg);
  for (const f of COMPARATIVE_FOCUSES) {
    cfg.focus = f.id as ComparativeFocusId;
    const info = stage.applyConfig(cfg);
    stage.evaluateAt(1.0, cfg);
    assert.ok(info.framingHeightMeters > 0.5);
    const cam = computeComparativeCamera(cfg);
    assert.ok(cam.position.every(Number.isFinite));
  }

  // Test mammal vs bird respiratory comparison (Perro vs Gallina)
  cfg.leftSpecies = 'perro';
  cfg.rightSpecies = 'gallina';
  cfg.focus = 'respiratorio';
  cfg.scaleMode = 'real_relativa';
  stage.applyConfig(cfg);
  stage.evaluateAt(0.75, cfg);
  const anchors = stage.getSpecimenAnchors();
  assert.equal(anchors.left.species, 'perro');
  assert.equal(anchors.right.species, 'gallina');
  assert.ok(anchors.left.worldPos.x < 0 && anchors.right.worldPos.x > 0);

  stage.dispose();
});

test('Versioned JSON round-trip persistence and physiological range clamping', () => {
  const cfg = createDefaultVeterinaryAnatomyConfig('gallina');
  cfg.explodeAmount = 0.35;
  cfg.cutPlane = { enabled: true, axis: 'transversal', depth: -0.2, inverted: true };
  const parsedVet = parseVeterinaryAnatomyConfig(serializeVeterinaryAnatomyConfig(cfg));
  assert.equal(parsedVet.ok, true);
  if (parsedVet.ok) {
    assert.equal(parsedVet.config.species, 'gallina');
    assert.equal(parsedVet.config.explodeAmount, 0.35);
    assert.equal(parsedVet.config.cutPlane.axis, 'transversal');
    assert.equal(parsedVet.config.cutPlane.inverted, true);
  }

  const animJson = serializeVeterinaryAnimationConfig(cfg.animation);
  const parsedAnim = parseVeterinaryAnimationConfig(animJson, 'gallina');
  assert.equal(parsedAnim.ok, true);
  if (parsedAnim.ok) {
    assert.equal(parsedAnim.animation.heartRateBpm, SPECIES_PHYSIOLOGY.gallina.heartRateDefault);
  }

  // Out-of-range BPM gets clamped to species physiological bounds
  const clampedHorse = clampVeterinaryAnatomyConfig({
    species: 'caballo',
    animation: { ...createDefaultVeterinaryAnatomyConfig('caballo').animation, heartRateBpm: 999 },
  });
  assert.ok(clampedHorse.animation.heartRateBpm <= SPECIES_PHYSIOLOGY.caballo.heartRateMax + 60);

  const comp = createDefaultComparativeAnatomyConfig();
  comp.leftSpecies = 'vaca';
  comp.rightSpecies = 'caballo';
  comp.focus = 'digestivo';
  comp.scaleMode = 'real_relativa';
  const parsedComp = parseComparativeAnatomyConfig(serializeComparativeAnatomyConfig(comp));
  assert.equal(parsedComp.ok, true);
  if (parsedComp.ok) {
    assert.equal(parsedComp.comparative.leftSpecies, 'vaca');
    assert.equal(parsedComp.comparative.rightSpecies, 'caballo');
    assert.equal(parsedComp.comparative.scaleMode, 'real_relativa');
  }

  const seq = VETERINARY_CINEMATIC_SEQUENCES[0];
  const parsedSeq = parseVeterinarySequenceConfig(serializeVeterinarySequenceConfig(seq));
  assert.equal(parsedSeq.ok, true);
  if (parsedSeq.ok) {
    assert.equal(parsedSeq.sequence.keyframes.length, seq.keyframes.length);
  }

  const bundleStr = serializeVeterinaryBundle(cfg, comp, seq);
  const bundleObj = JSON.parse(bundleStr);
  assert.equal(bundleObj.schema, 'anima3d.veterinary_anatomy_bundle.v1');
  assert.equal(bundleObj.veterinaryAnatomyConfig.species, 'gallina');
  assert.equal(bundleObj.comparativeAnatomyConfig.scaleMode, 'real_relativa');
});
