import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

import {
  AQUATIC_CATEGORIES,
  AQUATIC_ENVIRONMENTS,
  AQUATIC_SPECIES_CATALOG,
  AQUATIC_CROSS_SPECIES_META,
  AQUATIC_FUNCTIONAL_DEMOS,
  WATER_VOLUME_PRESETS,
  buildAquaticDescriptor,
  createAquaticCharacterHandleFromConfig,
  createAquaticEnvironment,
  createAquaticRig,
  createCrossSpeciesAquaticRig,
  createDefaultAquaticConfig,
  createDefaultSwimmingSequence,
  evaluateAmphibiousTransition,
  evaluateAquaticPose,
  evaluateSwimmingStateAtTime,
  findAquaticSpecies,
  getWaterVolumeBounds,
  normalizeAquaticConfig,
  parseAquaticConfigJson,
  parseSwimmingSequenceJson,
  sampleSwimmingTrajectoryPoints,
  serializeAquaticConfig,
  serializeSwimmingSequenceConfig,
  type AquaticSpeciesId,
} from './index';
import { resolveAnimaActionLabel } from '../characters/animaCharactersData';
import { createDefaultReptileConfig } from '../herps/ReptileCatalog';
import { buildReptileDescriptor, createReptileCharacterHandleFromConfig } from '../herps/ReptileBuilder';
import { createDefaultAmphibianConfig } from '../herps/AmphibianCatalog';
import { buildAmphibianDescriptor, createAmphibianCharacterHandleFromConfig } from '../herps/AmphibianBuilder';

describe('Aquatic Life Engine 1.0 — Catalog & Anatomy', () => {
  it('defines all 20 required aquatic species across 5 categories with distinct silhouettes', () => {
    assert.equal(AQUATIC_SPECIES_CATALOG.length, 20);
    assert.equal(AQUATIC_CATEGORIES.length, 5);

    const expected: AquaticSpeciesId[] = [
      'pez_dorado',
      'betta',
      'guppy',
      'tilapia',
      'carpa_koi',
      'bagre',
      'pirana',
      'pez_payaso',
      'cirujano_azul',
      'atun',
      'caballito_mar',
      'morena',
      'tiburon_blanco',
      'tiburon_martillo',
      'manta_raya',
      'delfin',
      'orca',
      'ballena_azul',
      'pulpo',
      'medusa',
    ];
    for (const id of expected) {
      assert.equal(findAquaticSpecies(id).id, id, `Missing species ${id}`);
    }

    // Distinct archetypes (not a single cloned mesh recolored)
    const archetypes = new Set(AQUATIC_SPECIES_CATALOG.map((s) => s.archetype));
    assert.ok(archetypes.size >= 14, `Expected >= 14 distinct archetypes, got ${archetypes.size}`);
  });

  it('distinguishes vertical caudal fins for fish/sharks vs horizontal flukes for cetaceans', () => {
    const verticalSpecies: AquaticSpeciesId[] = [
      'pez_dorado',
      'pez_payaso',
      'atun',
      'tiburon_blanco',
      'tiburon_martillo',
      'morena',
    ];
    for (const id of verticalSpecies) {
      assert.equal(findAquaticSpecies(id).tailOrientation, 'vertical');
    }

    const horizontalSpecies: AquaticSpeciesId[] = ['delfin', 'orca', 'ballena_azul'];
    for (const id of horizontalSpecies) {
      const sp = findAquaticSpecies(id);
      assert.equal(sp.tailOrientation, 'horizontal');
      assert.equal(sp.locomotion, 'cola_vertical_cetaceo');
      assert.equal(sp.hasBlowhole, true);
      assert.equal(sp.canBreachSurface, true);
    }

    assert.equal(findAquaticSpecies('manta_raya').tailOrientation, 'latigo');
    assert.equal(findAquaticSpecies('caballito_mar').tailOrientation, 'prensil');
    assert.equal(findAquaticSpecies('pulpo').hasSuckers, true);
    assert.equal(findAquaticSpecies('medusa').supportsBioluminescence, true);
  });

  it('builds valid non-NaN 3D rigs for all 20 species and disposes cleanly', () => {
    const box = new THREE.Box3();
    const size = new THREE.Vector3();

    for (const sp of AQUATIC_SPECIES_CATALOG) {
      const cfg = createDefaultAquaticConfig(sp.id);
      const rig = createAquaticRig(cfg);
      rig.evaluateAtTime(1.25);
      rig.group.updateMatrixWorld(true);
      box.setFromObject(rig.group);
      box.getSize(size);

      assert.ok(
        Number.isFinite(size.x) && Number.isFinite(size.y) && Number.isFinite(size.z),
        `NaN bounds for ${sp.id}`
      );
      assert.ok(
        size.x > 0.05 && size.y > 0.05 && size.z > 0.05,
        `Degenerate mesh for ${sp.id}: ${size.toArray().join(',')}`
      );
      rig.dispose();
    }
  });
});

describe('Aquatic Life Engine 1.0 — 7 Locomotion Patterns & Poses', () => {
  it('evaluates differentiated lateral vs vertical vs wing vs pulsation vs dorsal-flutter kinematics', () => {
    // 1. Fish lateral undulation
    const clown = createDefaultAquaticConfig('pez_payaso');
    const clownPose = evaluateAquaticPose(clown, 'nadar_lento', 0.45);
    assert.equal(clownPose.locomotion, 'ondulacion_pez');
    assert.ok(Math.abs(clownPose.tailYaw) > 0.02);
    assert.equal(clownPose.tailPitch, 0);

    // 2. Cetacean vertical fluke propulsion
    const dolphin = createDefaultAquaticConfig('delfin');
    const dolphinPose = evaluateAquaticPose(dolphin, 'nadar_lento', 0.55);
    assert.equal(dolphinPose.locomotion, 'cola_vertical_cetaceo');
    assert.ok(Math.abs(dolphinPose.tailPitch) > 0.02);
    assert.equal(dolphinPose.tailYaw, 0);

    // 3. Manta ray travelling wing wave
    const manta = createDefaultAquaticConfig('manta_raya');
    const mantaPose = evaluateAquaticPose(manta, 'nadar_lento', 0.7);
    assert.equal(mantaPose.locomotion, 'aleteo_manta');
    assert.ok(Math.abs(mantaPose.mantaWingOuter) > 0.02);

    // 4. Octopus 8 arms + dynamic color shift
    const octo = createDefaultAquaticConfig('pulpo');
    const octoPose = evaluateAquaticPose(octo, 'cambiar_color_pulpo', 0.9);
    assert.equal(octoPose.locomotion, 'propulsion_chorro_pulpo');
    assert.equal(octoPose.armAngles.length, 8);
    assert.ok(octoPose.octopusColorShift > 0.2);

    // 5. Jellyfish bell pulsation & bioluminescence
    const jelly = createDefaultAquaticConfig('medusa');
    const jellyPose = evaluateAquaticPose(jelly, 'pulsacion_medusa', 0.6);
    assert.equal(jellyPose.locomotion, 'pulsacion_medusa');
    assert.notEqual(jellyPose.bellScaleXZ, 1);
    assert.ok(jellyPose.biolumPulse >= 0.4);

    // 6. Seahorse rapid dorsal fin flutter
    const seahorse = createDefaultAquaticConfig('caballito_mar');
    const seahorsePose = evaluateAquaticPose(seahorse, 'mantener_posicion', 0.12);
    assert.equal(seahorsePose.locomotion, 'aleta_dorsal_caballito');
    assert.ok(Math.abs(seahorsePose.dorsalFlutter) > 0.01);

    // 7. Moray eel elongated undulation
    const moray = createDefaultAquaticConfig('morena');
    const morayPose = evaluateAquaticPose(moray, 'nadar_lento', 0.5);
    assert.equal(morayPose.locomotion, 'ondulacion_morena');
    assert.ok(Math.abs(morayPose.spineYaw[3]) > 0.02);
  });
});

describe('SwimmingEngine — Water Volume Bounds, Breaching & Trajectories', () => {
  it('strictly prevents non-breaching fish/sharks from leaving the water volume above surfaceY', () => {
    const seq = createDefaultSwimmingSequence('tiburon_blanco', 'aquatic', 'oceano_abierto');
    // Force deliberately illegal waypoints high into the air above surfaceY!
    seq.waypoints = [
      { id: 'w1', x: -1, y: 3.5, z: 0, speedMultiplier: 1 },
      { id: 'w2', x: 1, y: 4.2, z: 0.5, speedMultiplier: 1 },
      { id: 'w3', x: 0, y: 3.9, z: -0.5, speedMultiplier: 1 },
    ];
    const bounds = getWaterVolumeBounds('oceano_abierto');

    for (let t = 0; t <= 10; t += 0.5) {
      const sample = evaluateSwimmingStateAtTime(seq, t, {
        animation: 'ascender',
        bodyRadiusY: 0.22,
      });
      assert.ok(
        sample.position.y < bounds.surfaceY,
        `Shark escaped water volume at t=${t}: y=${sample.position.y} >= surfaceY=${bounds.surfaceY}`
      );
      assert.ok(sample.position.y >= bounds.floorY + 0.1);
    }
  });

  it('allows cetaceans (dolphin) to breach surfaceY cleanly during respirar_superficie and saltar_agua', () => {
    const seq = createDefaultSwimmingSequence('delfin', 'aquatic', 'oceano_abierto');
    const bounds = getWaterVolumeBounds('oceano_abierto');

    let maxBreathY = -Infinity;
    let maxSpray = 0;
    for (let t = 0; t <= 6; t += 0.2) {
      const s = evaluateSwimmingStateAtTime(seq, t, { animation: 'respirar_superficie' });
      maxBreathY = Math.max(maxBreathY, s.position.y);
      maxSpray = Math.max(maxSpray, s.blowholeSprayIntensity);
    }
    assert.ok(maxBreathY >= bounds.surfaceY - 0.02, `Expected dolphin to reach surfaceY, got ${maxBreathY}`);
    assert.ok(maxSpray > 0.2, `Expected blowhole mist spray at surface, got ${maxSpray}`);

    let maxLeapY = -Infinity;
    for (let t = 0; t <= 5; t += 0.15) {
      const s = evaluateSwimmingStateAtTime(seq, t, { animation: 'saltar_agua' });
      maxLeapY = Math.max(maxLeapY, s.position.y);
    }
    assert.ok(maxLeapY > bounds.surfaceY + 0.25, `Expected dolphin jump above surface, got ${maxLeapY}`);
  });

  it('evaluates 3D trajectories deterministically across loop, pingpong, and once repeat modes', () => {
    const seq = createDefaultSwimmingSequence('pez_payaso', 'aquatic', 'arrecife_coral');
    const pts = sampleSwimmingTrajectoryPoints(seq, 32);
    assert.equal(pts.length, 33);

    // Deterministic reproducibility
    const a = evaluateSwimmingStateAtTime(seq, 4.35);
    const b = evaluateSwimmingStateAtTime(seq, 4.35);
    assert.deepEqual(a.position, b.position);
    assert.equal(a.yawRad, b.yawRad);

    // Once mode clamps progress at end
    seq.repeatMode = 'once';
    const endSample = evaluateSwimmingStateAtTime(seq, 999);
    assert.ok(endSample.progress >= 0.99);

    // Pingpong reverses cleanly
    seq.repeatMode = 'pingpong';
    const mid1 = evaluateSwimmingStateAtTime(seq, seq.durationSec * 0.5);
    const mid2 = evaluateSwimmingStateAtTime(seq, seq.durationSec * 1.5);
    assert.ok(Math.abs(mid1.progress - mid2.progress) < 0.08);
  });
});

describe('Aquatic Integration with Existing Animals & 5 Environments & 8 Demos', () => {
  it('integrates existing Axolotl, Aquatic Turtle, Crocodile, and Duck rigs smoothly', () => {
    assert.equal(AQUATIC_CROSS_SPECIES_META.length, 4);
    for (const meta of AQUATIC_CROSS_SPECIES_META) {
      const rig = createCrossSpeciesAquaticRig(meta.id);
      const seq = createDefaultSwimmingSequence(meta.id, 'cross', meta.defaultEnvironment);
      const sample = evaluateSwimmingStateAtTime(seq, 1.5, { bodyRadiusY: rig.bodyRadiusY });
      rig.evaluateAtTime(1.5, sample);

      const transition = evaluateAmphibiousTransition(
        meta.id,
        sample.position.y,
        WATER_VOLUME_PRESETS[meta.defaultEnvironment].surfaceY,
        0
      );
      assert.ok(transition.aquaticBlend > 0.5, `Expected aquatic blend for ${meta.id}`);
      rig.dispose();
    }
  });

  it('builds all 5 aquatic environments cleanly and verifies all 8 functional demos', () => {
    assert.equal(AQUATIC_ENVIRONMENTS.length, 5);
    for (const env of AQUATIC_ENVIRONMENTS) {
      const handle = createAquaticEnvironment(env.id, { causticsEnabled: true, showTrajectoryLine: true });
      handle.updateAtTime(2.0);
      assert.ok(handle.surfaceY > handle.floorY);
      handle.dispose();
    }

    assert.equal(AQUATIC_FUNCTIONAL_DEMOS.length, 8);
    for (const demo of AQUATIC_FUNCTIONAL_DEMOS) {
      const seq = createDefaultSwimmingSequence(demo.species, demo.subjectSource, demo.environment);
      seq.waypoints = demo.waypoints.map((w) => ({ ...w }));
      seq.followTrajectory = demo.followTrajectory;
      const sample = evaluateSwimmingStateAtTime(seq, 2.2, { animation: demo.animation, behavior: demo.behavior });
      assert.ok(Number.isFinite(sample.position.x) && Number.isFinite(sample.position.y));
    }
  });
});

describe('Persistence, Clamping & ANIMA Universal Specialized Animations (Req 13)', () => {
  it('serializes, parses, and strictly clamps AquaticConfig and SwimmingSequenceConfig JSON', () => {
    const cfg = createDefaultAquaticConfig('orca', { name: 'Orca del Norte' });
    const rawJson = serializeAquaticConfig(cfg);
    const parsed = parseAquaticConfigJson(rawJson);
    assert.ok(parsed.config);
    assert.equal(parsed.config?.name, 'Orca del Norte');

    // Out-of-range anatomy values are strictly clamped
    const extreme = normalizeAquaticConfig({
      ...cfg,
      anatomy: { ...cfg.anatomy, overallSize: 99, tailSize: -5 },
    });
    assert.ok(extreme);
    assert.ok(extreme.anatomy.overallSize <= 1.32);
    assert.ok(extreme.anatomy.tailSize >= 0.84);

    // Swimming sequence JSON round-trip
    const seq = createDefaultSwimmingSequence('delfin', 'aquatic', 'oceano_abierto');
    const seqParsed = parseSwimmingSequenceJson(serializeSwimmingSequenceConfig(seq));
    assert.ok(seqParsed.sequence);
    assert.equal(seqParsed.sequence?.subjectSpecies, 'delfin');
  });

  it('exposes and executes specialized animations on Reptile, Amphibian, and Aquatic ANIMA descriptors', () => {
    // 1. Aquatic descriptor (Dolphin)
    const dolphinCfg = createDefaultAquaticConfig('delfin');
    const dolphinDesc = buildAquaticDescriptor(dolphinCfg);
    assert.equal(dolphinDesc.kind, 'aquatic');
    assert.ok(dolphinDesc.supportedAnimations.includes('respirar_superficie'));
    assert.equal(resolveAnimaActionLabel('respirar_superficie', dolphinDesc), 'Subir a respirar');
    const dolphinHandle = createAquaticCharacterHandleFromConfig(dolphinCfg);
    dolphinHandle.setAction('respirar_superficie', 1.0);
    dolphinHandle.setAction('walk', 1.5); // backward-compatible generic action
    dolphinHandle.update(1.5);
    dolphinHandle.dispose();

    // 2. Reptile descriptor (Cobra) exposes specialized hood & slither animations
    const cobraCfg = createDefaultReptileConfig('cobra');
    const cobraDesc = buildReptileDescriptor(cobraCfg);
    assert.ok(cobraDesc.supportedAnimations.includes('ondulacion_lateral'));
    assert.ok(cobraDesc.specializedAnimationLabels?.despliegue_capucha);
    assert.equal(resolveAnimaActionLabel('despliegue_capucha', cobraDesc), 'Despliegue de capucha');
    const cobraHandle = createReptileCharacterHandleFromConfig(cobraCfg);
    cobraHandle.setAction('despliegue_capucha', 1.0);
    cobraHandle.setAction('walk', 1.2); // backward-compatible fallback
    cobraHandle.update(1.2);
    cobraHandle.dispose();

    // 3. Amphibian descriptor (Axolotl) exposes specialized gill & swim animations
    const axoCfg = createDefaultAmphibianConfig('ajolote');
    const axoDesc = buildAmphibianDescriptor(axoCfg);
    assert.ok(axoDesc.supportedAnimations.includes('mover_branquias'));
    assert.equal(resolveAnimaActionLabel('mover_branquias', axoDesc), 'Branquias externas');
    const axoHandle = createAmphibianCharacterHandleFromConfig(axoCfg);
    axoHandle.setAction('mover_branquias', 1.0);
    axoHandle.setAction('run', 1.4); // backward-compatible fallback
    axoHandle.update(1.4);
    axoHandle.dispose();
  });
});
