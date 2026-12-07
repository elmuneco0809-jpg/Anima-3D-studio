import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  HUMAN_GENERATOR_ARCHETYPES,
  computeStylizedHumanProportions,
  createDanielProfile,
  createElenaProfile,
  generateRandomHumanProfile,
} from '../../humanStudio/humanPresets';
import { buildStylizedHumanRig } from '../../humanStudio/StylizedHumanBuilder';
import {
  COMPLEX_ACTION_CATALOG,
  evaluateComplexActionPose,
} from '../../humanStudio/humanAnimationEngine';
import {
  SALTO_MIRADOR_ACTS,
  SALTO_MIRADOR_BEACON_IGNITE_SEC,
  SALTO_MIRADOR_CATCH_APEX_SEC,
  SALTO_MIRADOR_DURATION_SEC,
  SALTO_MIRADOR_SHOTS,
  SALTO_MIRADOR_THROW_RELEASE_SEC,
  buildSaltoMiradorSrt,
  createDefaultSaltoMiradorProject,
  evaluateSaltoMiradorScene,
  renderSaltoMiradorMasterAudio,
} from './saltoMiradorTimeline';

test('Redesigned Elena and Daniel match semirealistic ~6.7-head proportions (HP2.2) and reference palettes', () => {
  const elena = createElenaProfile();
  const daniel = createDanielProfile();
  const elenaProps = computeStylizedHumanProportions(elena);
  const danielProps = computeStylizedHumanProportions(daniel);

  const elenaRatio = elenaProps.totalHeight / elenaProps.headH;
  const danielRatio = danielProps.totalHeight / danielProps.headH;
  // HP2.2 (decisión del usuario): semirrealista ≈6.7 cabezas (antes caricatura ≈5.6).
  assert.ok(elenaRatio >= 6.2 && elenaRatio <= 7.4, `Expected Elena ~6.7 heads tall, got ${elenaRatio.toFixed(2)}`);
  assert.ok(danielRatio >= 6.2 && danielRatio <= 7.4, `Expected Daniel ~6.7 heads tall, got ${danielRatio.toFixed(2)}`);

  // Reference color palettes
  const elenaOutfit = elena.outfits[0]!;
  const danielOutfit = daniel.outfits[0]!;
  assert.equal(elenaOutfit.topStyle, 'camisa_abierta_playera');
  assert.equal(elenaOutfit.bottomStyle, 'pantalon_cargo');
  assert.equal(elenaOutfit.footwearStyle, 'botas');
  assert.equal(danielOutfit.topStyle, 'camiseta');
  assert.equal(danielOutfit.bottomStyle, 'pantalon_recto');
  assert.equal(danielOutfit.footwearStyle, 'zapatos');
});

test('HP2.1 facial rig: alegria squints with real lids + smile morphs, sorpresa opens the integrated mouth (no sticker meshes), feet grounded', () => {
  const elena = createElenaProfile();
  const rig = buildStylizedHumanRig(elena, { lod: 0 });

  // Grounding check
  rig.root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(rig.root);
  assert.ok(Math.abs(box.min.y) < 0.035, `Expected grounded feet near y=0, got min.y=${box.min.y}`);

  // Las piezas superpuestas antiguas (arcos de ojo feliz, anillo «O») ya no existen: todo es la malla facial.
  assert.equal(rig.root.getObjectByName('HappyEyeArchL'), undefined);
  assert.equal(rig.root.getObjectByName('SurpriseOMouth'), undefined);

  const head = rig.root.getObjectByName('HeadFaceMesh') as THREE.Mesh;
  const jaw = rig.root.getObjectByName('jaw_pivot')!;
  const upperLid = rig.root.getObjectByName('EyeUpperLid')!;
  const lowerLid = rig.root.getObjectByName('EyeLowerLid')!;
  assert.ok(head && head.morphTargetInfluences && head.morphTargetDictionary, 'integrated head with morphs');
  const morph = (n: string) => head.morphTargetInfluences![head.morphTargetDictionary![n]!]!;
  const sample = (expressions: Record<string, number>, t: number) => {
    rig.setPerformance({ ...elena.performance, microexpressionsEnabled: false, expressions }, { snapImmediate: true });
    rig.updatePerformance(t, 0.2);
    return { up: upperLid.rotation.x, low: lowerLid.rotation.x, jaw: jaw.rotation.x, smile: (morph('smileL') + morph('smileR')) / 2, jawMorph: morph('jawOpen') };
  };
  const neutral = sample({}, 0.3);
  const happy = sample({ alegria: 0.95 }, 0.5);
  // Ojos que sonríen: el párpado superior baja (rotación hacia cerrado = mayor) y el inferior sube (menor).
  assert.ok(happy.up > neutral.up + 0.05, `upper lid should lower on alegria (${neutral.up} → ${happy.up})`);
  assert.ok(happy.low < neutral.low - 0.03, `lower lid should rise on alegria (${neutral.low} → ${happy.low})`);
  assert.ok(happy.smile > 0.3, `smile morphs should engage on alegria, got ${happy.smile}`);

  const surprise = sample({ sorpresa: 0.95 }, 1.0);
  assert.ok(surprise.jaw > 0.04, `jaw should open on sorpresa, got ${surprise.jaw}`);
  assert.ok(surprise.jawMorph > 0.15, `skin jawOpen morph should follow the jaw, got ${surprise.jawMorph}`);
  assert.ok(surprise.up < neutral.up - 0.02, `upper lid should open wider on sorpresa (${neutral.up} → ${surprise.up})`);
  assert.ok(surprise.smile < 0.15, `no smile on sorpresa, got ${surprise.smile}`);

  rig.dispose();
});

test('All 8 complex biomechanical actions produce finite grounded/airborne poses across progress 0..1', () => {
  const props = computeStylizedHumanProportions(createDanielProfile());
  assert.equal(COMPLEX_ACTION_CATALOG.length, 8);

  for (const meta of COMPLEX_ACTION_CATALOG) {
    let maxPelvisY = -Infinity;
    let minPelvisY = Infinity;
    for (const u of [0, 0.2, 0.45, 0.7, 0.95]) {
      const f = evaluateComplexActionPose({
        action: meta.id,
        progress: u,
        timeSec: u * meta.defaultDurationSec,
        props,
      });
      assert.ok(Number.isFinite(f.pelvisPos[1]), `${meta.id} pelvisY must be finite`);
      maxPelvisY = Math.max(maxPelvisY, f.pelvisPos[1]);
      minPelvisY = Math.min(minPelvisY, f.pelvisPos[1]);
    }
    if (meta.id === 'salto_obstaculo' || meta.id === 'atrapar_en_salto' || meta.id === 'salto_celebracion_choca_cinco') {
      assert.ok(maxPelvisY > props.hipY + 0.18, `${meta.id} must have real upward jump arc`);
    }
    if (meta.id === 'arrodillarse_inspeccionar') {
      assert.ok(minPelvisY < props.hipY - 0.15, 'arrodillarse_inspeccionar must lower pelvis on one knee');
    }
  }
});

test('Stylized New Human Generator supports all 6 curated archetypes deterministically', () => {
  assert.equal(HUMAN_GENERATOR_ARCHETYPES.length, 6);
  for (let i = 0; i < HUMAN_GENERATOR_ARCHETYPES.length; i++) {
    const arch = HUMAN_GENERATOR_ARCHETYPES[i]!;
    const a = generateRandomHumanProfile(500 + i, { archetype: arch.id, baseMesh: 'mujer_joven' });
    const b = generateRandomHumanProfile(500 + i, { archetype: arch.id, baseMesh: 'mujer_joven' });
    assert.equal(a.identity.name, b.identity.name);
    assert.equal(a.outfits[0]!.topColor, b.outfits[0]!.topColor);
    assert.ok(a.identity.name.includes(arch.label));
  }
});

test('Salto en el Mirador 60s episode has zero dialogue overlaps, valid master WAV, and full complex choreography', () => {
  const project = createDefaultSaltoMiradorProject();
  assert.equal(project.durationSec, SALTO_MIRADOR_DURATION_SEC);
  assert.equal(SALTO_MIRADOR_ACTS.length, 4);
  assert.equal(SALTO_MIRADOR_SHOTS.length, 10);

  const rendered = renderSaltoMiradorMasterAudio(project);
  assert.equal(rendered.turns.length, 8);
  const accidentalOverlaps = rendered.schedulePlan.overlaps.filter((o) => !o.intentional);
  assert.equal(accidentalOverlaps.length, 0, 'Dialogue schedule must have zero accidental overlaps');
  assert.equal(rendered.validation.canExport, true, `Production must pass export readiness validation: ${rendered.validation.summary}`);
  assert.ok(rendered.masterMix.wavBlob.size > 100_000, 'Master WAV must contain non-trivial stereo PCM');

  const srt = buildSaltoMiradorSrt(rendered.subtitles);
  assert.ok(srt.includes('Elena:') && srt.includes('Daniel:'));

  const elenaProps = computeStylizedHumanProportions(createElenaProfile());
  const danielProps = computeStylizedHumanProportions(createDanielProfile());

  // Verify key choreography milestones across all 60 seconds
  const atVault = evaluateSaltoMiradorScene({ timeSec: 6.9, project, elenaProps, danielProps });
  assert.equal(atVault.daniel.activeAction, 'salto_obstaculo');

  const atClimb = evaluateSaltoMiradorScene({ timeSec: 18.2, project, elenaProps, danielProps });
  assert.equal(atClimb.elena.activeAction, 'escalar_bloque');

  const atKneel = evaluateSaltoMiradorScene({ timeSec: 24.0, project, elenaProps, danielProps });
  assert.equal(atKneel.daniel.activeAction, 'arrodillarse_inspeccionar');

  const atPush = evaluateSaltoMiradorScene({ timeSec: 32.5, project, elenaProps, danielProps });
  assert.equal(atPush.elena.activeAction, 'empujar_cooperativo');
  assert.equal(atPush.daniel.activeAction, 'empujar_cooperativo');
  assert.ok(atPush.relayConsoleX > 1.0 && atPush.relayConsoleX < 1.9);

  const atFlight = evaluateSaltoMiradorScene({
    timeSec: (SALTO_MIRADOR_THROW_RELEASE_SEC + SALTO_MIRADOR_CATCH_APEX_SEC) * 0.5,
    project,
    elenaProps,
    danielProps,
  });
  assert.equal(atFlight.powerCore.mode, 'flying');
  if (atFlight.powerCore.mode === 'flying') {
    assert.ok(atFlight.powerCore.worldPos[1] > 2.2, 'Flying solar core must follow high parabolic arc');
  }

  const atBeacon = evaluateSaltoMiradorScene({
    timeSec: SALTO_MIRADOR_BEACON_IGNITE_SEC + 2.0,
    project,
    elenaProps,
    danielProps,
  });
  assert.equal(atBeacon.powerCore.mode, 'beacon_socket');
  assert.ok(atBeacon.beaconIgnition > 0.9);

  const atHighFive = evaluateSaltoMiradorScene({ timeSec: 52.6, project, elenaProps, danielProps });
  assert.equal(atHighFive.elena.activeAction, 'salto_celebracion_choca_cinco');
  assert.equal(atHighFive.daniel.activeAction, 'salto_celebracion_choca_cinco');
});
