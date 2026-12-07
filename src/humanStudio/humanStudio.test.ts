import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  applyOutfitPresetPreservingIdentity,
  bakeHumanRigAnimationClips,
  blendHumanPoseSnapshots,
  buildAnimaHumanSidecarPackage,
  buildEvolutionShowcaseActors,
  buildStylizedHumanRig,
  computeGroundedPelvisY,
  computeSeatedFurnitureKinematics,
  computeStairStepKinematics,
  computeStylizedHumanProportions,
  computeWardrobeBodyMask,
  createAgeVariationProfile,
  createDanielProfile,
  createElenaProfile,
  createFamilyResemblanceProfile,
  createHumanProfileFromBaseMesh,
  createPedroProfile,
  createReusableOutfitPresetFromEntry,
  createStarterReusableClips,
  duplicateAnimationClip,
  duplicateClipKeyframe,
  duplicateHumanProfile,
  evaluateBiomechanicalLocomotion,
  evaluateCustomClipAtTime,
  evaluateEverydayCinematicDemo,
  evaluatePhysicalInteractionAtTime,
  EVERYDAY_CINEMATIC_CHAPTERS,
  EVERYDAY_CINEMATIC_DURATION_SEC,
  generateRandomHumanProfile,
  GLB_ANIMATION_CAPABILITY_MATRIX,
  GLB_BAKE_PRESETS,
  HUMAN_BASE_MESHES,
  HUMAN_CLIP_FORMAT,
  HUMAN_CLIP_SCHEMA_VERSION,
  HUMAN_EVOLUTION_SHOWCASE_SCENES,
  HUMAN_EXPRESSIONS,
  HUMAN_HAIR_STYLES,
  HUMAN_HAND_POSES,
  HUMAN_INTERACTIONS_CATALOG,
  HUMAN_LOCOMOTION_MODES,
  HUMAN_OBJECT_GRASP_CATALOG,
  HUMAN_OUTFIT_FORMAT,
  HUMAN_OUTFIT_SCHEMA_VERSION,
  HUMAN_PERSONALITY_TRAITS,
  HUMAN_PHYSICAL_INTERACTIONS,
  HUMAN_POSE_PRESETS,
  HUMAN_QUALITY_PROFILES,
  HUMAN_SOCKET_SPECS,
  HUMAN_STUDIO_FORMAT,
  HUMAN_STUDIO_SCHEMA_VERSION,
  HUMAN_VISEMES,
  humanProfileToLegacyCharacterConfig,
  parseOutfitPresetJson,
  parsePedroCharacterJson,
  parseReusableClipJson,
  removeClipKeyframe,
  serializeOutfitPresetJson,
  serializePedroCharacterJson,
  serializeReusableClipJson,
  solveTwoBoneArmIK,
  solveTwoBoneLegIK,
  UNIVERSAL_OUTFIT_PRESETS,
  upsertClipKeyframe,
} from './index';
import {
  createCharacterConfigFromTemplate,
  serializeCharacterConfig,
} from '../../assets/characters/characterConfig';

function assertFiniteTree(root: THREE.Object3D): number {
  let meshes = 0;
  root.updateMatrixWorld(true);
  root.traverse((obj) => {
    for (const v of [
      obj.position.x,
      obj.position.y,
      obj.position.z,
      obj.rotation.x,
      obj.rotation.y,
      obj.rotation.z,
      obj.scale.x,
      obj.scale.y,
      obj.scale.z,
    ]) {
      assert.ok(Number.isFinite(v), `Non-finite transform on ${obj.name || obj.type}: ${v}`);
    }
    if ((obj as THREE.Mesh).isMesh) meshes += 1;
  });
  return meshes;
}

describe('Human Studio v1.0 — Stylized Low-Poly Character Engine', () => {
  it('builds canonical protagonists Daniel, Elena, and Pedro grounded at y=0 with target palettes and heights', () => {
    const daniel = createDanielProfile();
    const elena = createElenaProfile();
    const pedro = createPedroProfile();

    assert.equal(daniel.body.heightMeters, 1.78);
    assert.equal(elena.body.heightMeters, 1.7);
    assert.equal(pedro.body.heightMeters, 1.75);
    assert.equal(elena.hair.style, 'elena_high_ponytail');
    assert.equal(elena.outfits[0].topStyle, 'camisa_abierta_playera');
    assert.equal(elena.outfits[0].bottomStyle, 'pantalon_cargo');
    assert.equal(daniel.hair.style, 'daniel_tousled');
    assert.equal(pedro.outfits[0].topStyle, 'uniforme_intechnology');
    assert.equal(pedro.facialHair.style, 'bigote');

    for (const profile of [daniel, elena, pedro]) {
      const rig = buildStylizedHumanRig(profile);
      rig.updatePerformance(0.4, 0.3);
      const meshCount = assertFiniteTree(rig.root);
      assert.ok(meshCount >= 30, `${profile.identity.name} should have modular articulated meshes (${meshCount})`);
      assert.ok(rig.triangleCount > 500, `${profile.identity.name} triangleCount should be positive`);

      const box = new THREE.Box3().setFromObject(rig.root);
      assert.ok(
        Math.abs(box.min.y) < 0.035,
        `${profile.identity.name} must stand cleanly on floor y=0 (min.y=${box.min.y.toFixed(4)})`
      );
      assert.ok(
        box.max.y > profile.body.heightMeters * 0.92,
        `${profile.identity.name} height should match target ${profile.body.heightMeters}m (got ${box.max.y.toFixed(3)}m)`
      );

      rig.setDisplayMode('malla');
      rig.setDisplayMode('esqueleto');
      assert.equal(rig.skeletonOverlay.visible, true);
      rig.setDisplayMode('materiales');
      assert.equal(rig.skeletonOverlay.visible, false);
      rig.dispose();
    }
  });

  it('supports all 10 human base meshes with distinct realistic heights and proportions', () => {
    assert.equal(HUMAN_BASE_MESHES.length, 10);
    for (const base of HUMAN_BASE_MESHES) {
      const p = createHumanProfileFromBaseMesh(base.id);
      const props = computeStylizedHumanProportions(p);
      assert.equal(props.totalHeight, base.defaultHeight);
      const rig = buildStylizedHumanRig(p, { lod: 1 });
      rig.updatePerformance(0.2);
      assertFiniteTree(rig.root);
      const box = new THREE.Box3().setFromObject(rig.root);
      assert.ok(Math.abs(box.min.y) < 0.035, `${base.id} grounded check failed: min.y=${box.min.y}`);
      rig.dispose();
    }
  });

  it('articulates 5-finger hands across all 14 poses and custom Pro finger overrides', () => {
    assert.equal(HUMAN_HAND_POSES.length, 14);
    const elena = createElenaProfile();
    const rig = buildStylizedHumanRig(elena);
    assert.ok(rig.hands.left.graspAnchor, 'Left hand graspAnchor missing');
    assert.ok(rig.hands.right.graspAnchor, 'Right hand graspAnchor missing');

    for (const pose of HUMAN_HAND_POSES) {
      rig.hands.left.applyPose(pose.id);
      rig.hands.right.applyPose(pose.id, { thumb: 0.9, index: 0.1 });
      assertFiniteTree(rig.root);
    }
    rig.dispose();
  });

  it('evaluates all 32 combinable expressions (27 + 5 de HP2.1), 13 visemes, 26 locomotion modes, and 18 pose presets without NaN', () => {
    assert.equal(HUMAN_EXPRESSIONS.length, 32);
    assert.equal(HUMAN_VISEMES.length, 13);
    assert.equal(HUMAN_LOCOMOTION_MODES.length, 26);
    assert.equal(HUMAN_POSE_PRESETS.length, 18);
    assert.equal(HUMAN_PERSONALITY_TRAITS.length, 16);
    assert.equal(HUMAN_INTERACTIONS_CATALOG.length, 16);
    assert.equal(HUMAN_OBJECT_GRASP_CATALOG.length, 17);
    assert.equal(HUMAN_QUALITY_PROFILES.length, 4);
    assert.ok(HUMAN_HAIR_STYLES.length >= 26);
    assert.ok(HUMAN_EXPRESSIONS.some((e) => e.id === 'asco'), 'asco expression must exist');

    const daniel = createDanielProfile();
    const rig = buildStylizedHumanRig(daniel);

    // Combinable expression blend
    daniel.performance.expressions = { alegria: 0.65, sorpresa: 0.35 };
    rig.setPerformance(daniel.performance);
    rig.updatePerformance(0.8);
    assertFiniteTree(rig.root);

    for (const vis of HUMAN_VISEMES) {
      daniel.performance.viseme = vis.id;
      daniel.performance.visemeStrength = 0.85;
      rig.setPerformance(daniel.performance);
      rig.updatePerformance(0.5);
      assertFiniteTree(rig.root);
    }

    for (const loc of HUMAN_LOCOMOTION_MODES) {
      daniel.performance.locomotion = loc.id;
      rig.setPerformance(daniel.performance);
      rig.updatePerformance(1.1);
      assertFiniteTree(rig.root);
    }

    for (const pose of HUMAN_POSE_PRESETS) {
      daniel.performance.locomotion = 'reposo';
      daniel.performance.posePreset = pose.id;
      rig.setPerformance(daniel.performance);
      rig.updatePerformance(0.2);
      assertFiniteTree(rig.root);
    }

    rig.dispose();
  });

  it('supports deterministic seeded randomization with trait locks, artistic family resemblance, and 5 age stages', () => {
    const a = generateRandomHumanProfile(4242, { baseMesh: 'mujer_joven' });
    const b = generateRandomHumanProfile(4242, { baseMesh: 'mujer_joven' });
    assert.equal(a.hair.style, b.hair.style);
    assert.equal(a.skin.skinColor, b.skin.skinColor);
    assert.equal(a.body.heightMeters, b.body.heightMeters);

    const elena = createElenaProfile();
    const locked = generateRandomHumanProfile(999, {
      sourceProfile: elena,
      locks: { keepHair: true, keepSkin: true },
    });
    assert.equal(locked.hair.style, elena.hair.style);
    assert.equal(locked.skin.skinColor, elena.skin.skinColor);

    const family = createFamilyResemblanceProfile(createDanielProfile(), elena, {
      name: 'Sofía',
      baseMesh: 'adolescente_f',
      blendWeight: 0.5,
    });
    assert.equal(family.identity.name, 'Sofía');
    assert.equal(family.body.baseMesh, 'adolescente_f');

    const childVer = createAgeVariationProfile(elena, 'infancia');
    const seniorVer = createAgeVariationProfile(elena, 'vejez');
    assert.ok(childVer.body.heightMeters < elena.body.heightMeters);
    assert.ok(seniorVer.skin.wrinkles > 0.5);
    assert.equal(elena.body.heightMeters, 1.7); // Non-destructive!
  });

  it('serializes and imports .pedroCharacter.json v2, migrates legacy v1 JSON, and produces ANIMA 3D sidecar metadata', () => {
    const elena = createElenaProfile();
    const copy = duplicateHumanProfile(elena);
    assert.notEqual(copy.identity.id, elena.identity.id);
    assert.equal(copy.isBuiltInProtagonist, false);

    const v2Json = serializePedroCharacterJson(copy);
    const parsedV2 = parsePedroCharacterJson(v2Json);
    assert.equal(parsedV2.ok, true);
    if (parsedV2.ok) {
      assert.equal(parsedV2.migratedFromLegacy, false);
      assert.equal(parsedV2.profile.format, HUMAN_STUDIO_FORMAT);
      assert.equal(parsedV2.profile.schemaVersion, HUMAN_STUDIO_SCHEMA_VERSION);
      assert.equal(parsedV2.profile.identity.name, copy.identity.name);
    }

    // Legacy v1 migration test
    const legacy = createCharacterConfigFromTemplate('hombre_adulto', { name: 'Legacy Hero' });
    const legacyJson = serializeCharacterConfig(legacy);
    const migrated = parsePedroCharacterJson(legacyJson);
    assert.equal(migrated.ok, true);
    if (migrated.ok) {
      assert.equal(migrated.migratedFromLegacy, true);
      assert.equal(migrated.profile.identity.name, 'Legacy Hero');
    }

    // Bidirectional bridge back to CharacterConfig
    const bridged = humanProfileToLegacyCharacterConfig(copy);
    assert.equal(bridged.body.heightMeters, copy.body.heightMeters);

    // ANIMA 3D Studio sidecar metadata (Evolution 2.0)
    const sidecar = buildAnimaHumanSidecarPackage(elena) as Record<string, unknown>;
    assert.equal(sidecar.format, 'anima-3d-human-package');
    assert.equal(sidecar.schemaVersion, 2);
    assert.equal(sidecar.evolutionVersion, '2.0');
    assert.equal(sidecar.animaImportVerificationStatus, 'pending_real_anima_import_test');
    assert.ok(Array.isArray(sidecar.boneHierarchy) && sidecar.boneHierarchy.length >= 20);
    assert.ok(Array.isArray(sidecar.sockets) && sidecar.sockets.length === 6);
    assert.ok(sidecar.modularWardrobe && typeof sidecar.modularWardrobe === 'object');
    assert.ok(sidecar.modularHair && typeof sidecar.modularHair === 'object');
    assert.ok(sidecar.rigCapabilities && typeof sidecar.rigCapabilities === 'object');
    assert.ok(sidecar.dependencies && typeof sidecar.dependencies === 'object');
    assert.ok(Array.isArray(sidecar.glbAnimationTransferMatrix));
  });

  it('decouples wardrobe from identity: applying universal outfits across Elena, Daniel, and Pedro never alters face, body, skin, eyes, or hair', () => {
    assert.ok(UNIVERSAL_OUTFIT_PRESETS.length >= 8);
    const dressPreset = UNIVERSAL_OUTFIT_PRESETS.find((p) => p.id === 'outfit-preset-vestido')!;
    const formalPreset = UNIVERSAL_OUTFIT_PRESETS.find((p) => p.id === 'outfit-preset-formal')!;
    const basePreset = UNIVERSAL_OUTFIT_PRESETS.find((p) => p.id === 'outfit-preset-base-anatomica')!;
    assert.ok(dressPreset && formalPreset && basePreset);

    for (const [actor, preset] of [
      [createElenaProfile(), dressPreset],
      [createDanielProfile(), formalPreset],
      [createPedroProfile(), basePreset],
    ] as const) {
      const updated = applyOutfitPresetPreservingIdentity(actor, preset);
      assert.deepEqual(updated.identity, actor.identity);
      assert.deepEqual(updated.face, actor.face);
      assert.deepEqual(updated.eyes, actor.eyes);
      assert.deepEqual(updated.skin, actor.skin);
      assert.deepEqual(updated.hair, actor.hair);
      assert.deepEqual(updated.body, actor.body);

      const active = updated.outfits.find((o) => o.id === updated.activeOutfitId);
      assert.ok(active);
      assert.equal(active.topStyle, preset.outfit.topStyle);
      assert.equal(active.bottomStyle, preset.outfit.bottomStyle);

      // Verify clean build & grounding with dress / formal / base anatomical layers
      const rig = buildStylizedHumanRig(updated, { lod: 1 });
      rig.updatePerformance(0.3, 0.2);
      assertFiniteTree(rig.root);
      const box = new THREE.Box3().setFromObject(rig.root);
      assert.ok(Math.abs(box.min.y) < 0.035, `${actor.identity.name} + ${preset.name} must stay grounded`);
      rig.dispose();
    }
  });

  it('serializes and parses standalone reusable .pedroOutfit.json presets', () => {
    const elena = createElenaProfile();
    const reusable = createReusableOutfitPresetFromEntry(elena.outfits[0]!, 'Aventura Elena');
    assert.equal(reusable.format, HUMAN_OUTFIT_FORMAT);
    assert.equal(reusable.schemaVersion, HUMAN_OUTFIT_SCHEMA_VERSION);

    const json = serializeOutfitPresetJson(reusable);
    const parsed = parseOutfitPresetJson(json);
    assert.equal(parsed.ok, true);
    if (parsed.ok) {
      assert.equal(parsed.preset.name, 'Aventura Elena');
      assert.equal(parsed.preset.outfit.topStyle, 'camisa_abierta_playera');
      assert.equal(parsed.preset.outfit.bottomStyle, 'pantalon_cargo');
    }

    const bad = parseOutfitPresetJson('{invalid');
    assert.equal(bad.ok, false);
  });

  it('provides 6 reusable anchor sockets, finite analytical 2-bone arm IK, wardrobe masks, and grounded pelvis math', () => {
    assert.equal(HUMAN_SOCKET_SPECS.length, 6);

    // Analytical 2-bone arm IK across near, mid, far, and unreachable targets
    for (const target of [
      { x: -0.12, y: 1.32, z: 0.34 },
      { x: -0.18, y: 1.05, z: 0.45 },
      { x: -0.02, y: 1.48, z: 0.05 },
      { x: -2.5, y: 2.5, z: 2.5 },
    ]) {
      const sol = solveTwoBoneArmIK({
        side: -1,
        shoulderPos: { x: -0.21, y: 1.42, z: 0 },
        targetPos: target,
        upperLen: 0.28,
        lowerLen: 0.26,
      });
      assert.ok(Number.isFinite(sol.shoulderPitchX));
      assert.ok(Number.isFinite(sol.shoulderYawY));
      assert.ok(Number.isFinite(sol.shoulderRollZ));
      assert.ok(Number.isFinite(sol.elbowFlexX));
      assert.ok(sol.elbowFlexX <= 0 && sol.elbowFlexX >= -2.4);
    }

    // Wardrobe body mask across dress, underwear, and open layered shirt
    const elena = createElenaProfile();
    const maskOpen = computeWardrobeBodyMask(elena.outfits[0]!, elena.body);
    assert.equal(maskOpen.isOpenOuterLayer, true);
    assert.equal(maskOpen.sleeveMode, 'rolled');
    assert.ok(maskOpen.outerClearanceScale > 1.04);

    const maskDress = computeWardrobeBodyMask(
      { ...elena.outfits[0]!, topStyle: 'vestido', bottomStyle: 'vestido' },
      elena.body
    );
    assert.equal(maskDress.isDress, true);
    assert.equal(maskDress.hideThighsWithSkirt, true);

    // Grounded pelvis clamp never drops feet below floor y=0
    const grounded = computeGroundedPelvisY({
      thighLength: 0.42,
      shinLength: 0.40,
      footHeight: 0.08,
      footLength: 0.24,
      leftHipRx: 0,
      leftKneeRx: 0,
      leftAnkleRx: 0,
      rightHipRx: 0,
      rightKneeRx: 0,
      rightAnkleRx: 0,
      desiredPelvisY: 0.55,
    });
    assert.ok(grounded >= 0.9, `Expected grounded pelvis >= 0.90, got ${grounded}`);

    // All 6 sockets present on built rig + setArmIKTarget + asymmetric facial overrides + hair offsets
    elena.hair.positionOffsetY = 0.02;
    elena.hair.positionOffsetZ = -0.01;
    elena.hair.scale = 1.06;
    elena.performance.expressions = { asco: 0.75, determinacion: 0.35 };
    elena.performance.facialOverrides = {
      browAsymmetry: 0.55,
      mouthAsymmetry: -0.45,
      eyelidUpper: 0.2,
      eyelidLower: 0.35,
      cheekPuff: 0.1,
      jawOpenManual: 0.15,
    };

    const rig = buildStylizedHumanRig(elena);
    for (const spec of HUMAN_SOCKET_SPECS) {
      assert.ok(rig.sockets[spec.id], `Missing socket ${spec.id}`);
      assert.equal(rig.sockets[spec.id].name, spec.nodeName);
    }
    rig.setArmIKTarget('right', { x: -0.14, y: 1.32, z: 0.34 });
    rig.setArmIKTarget('left', { x: 0.16, y: 1.08, z: 0.30 });
    rig.updatePerformance(0.6, 0.3);
    assertFiniteTree(rig.root);
    rig.dispose();
  });

  it('builds all 4 Human Evolution 3-actor showcase scenes (Elena, Daniel, Pedro) cleanly grounded', () => {
    assert.equal(HUMAN_EVOLUTION_SHOWCASE_SCENES.length, 4);
    for (const sc of HUMAN_EVOLUTION_SHOWCASE_SCENES) {
      const actors = buildEvolutionShowcaseActors(sc.id);
      assert.equal(actors.length, 3);
      for (const act of actors) {
        const rig = buildStylizedHumanRig(act.profile, { lod: 1 });
        rig.updatePerformance(0.25, 0.2);
        assertFiniteTree(rig.root);
        const box = new THREE.Box3().setFromObject(rig.root);
        assert.ok(
          Math.abs(box.min.y) < 0.04,
          `Showcase ${sc.id} / ${act.label} not grounded (min.y=${box.min.y.toFixed(4)})`
        );
        rig.dispose();
      }
    }
  });
});

describe('Human Studio Evolution 2.0 — Animation & Interaction Engine', () => {
  it('evaluates biomechanical locomotion with weight transfer, pelvic counter-yaw, and non-inverted knees', () => {
    const elena = createElenaProfile();
    const props = computeStylizedHumanProportions(elena);
    const lateralShifts: number[] = [];
    const spineYaws: number[] = [];

    for (let i = 0; i < 16; i++) {
      const t = i * 0.15;
      const gait = evaluateBiomechanicalLocomotion({
        mode: 'caminar_normal',
        timeSec: t,
        props,
        speedMul: 1,
        strideScale: 1,
        armSwing: 1,
        fatigue: 0,
        locomotionWeight: 1,
        armsWeight: 1,
        torsoWeight: 1,
        seedOffset: 0,
      });
      assert.ok(Number.isFinite(gait.pelvisPos[1]) && gait.pelvisPos[1] > props.hipY * 0.72);
      assert.ok(gait.kneeL[0] >= 0, `Left knee must never hyperextend (got ${gait.kneeL[0]})`);
      assert.ok(gait.kneeR[0] >= 0, `Right knee must never hyperextend (got ${gait.kneeR[0]})`);
      lateralShifts.push(gait.pelvisPos[0]);
      spineYaws.push(gait.spineRot[1]);
    }
    const maxLat = Math.max(...lateralShifts.map(Math.abs));
    const maxYaw = Math.max(...spineYaws.map(Math.abs));
    assert.ok(maxLat > 0.008, `Expected lateral weight transfer > 8mm, got ${maxLat}`);
    assert.ok(maxYaw > 0.02, `Expected spine counter-rotation > 0.02 rad, got ${maxYaw}`);

    // Leg IK + seated furniture + stair kinematics math checks
    const legSol = solveTwoBoneLegIK({
      hipPos: { x: 0.1, y: props.hipY, z: 0 },
      ankleTarget: { x: 0.1, y: 0.25, z: 0.22 },
      thighLength: props.thighLength,
      shinLength: props.shinLength,
    });
    assert.ok(legSol.kneeFlexX >= 0 && legSol.kneeFlexX <= 2.35);

    const seatedChair = computeSeatedFurnitureKinematics({
      seatHeightMeters: 0.45,
      seatBackOffsetZ: -0.06,
      reclineRad: -0.05,
      thighLength: props.thighLength,
      shinLength: props.shinLength,
      footHeight: props.footHeight,
      pelvisHalfDepth: props.pelvisD * 0.5,
    });
    assert.ok(seatedChair.pelvisY > 0.44 && seatedChair.kneeRx > 1.0);

    const stair = computeStairStepKinematics({
      timeSec: 1.1,
      direction: 'up',
      stepCount: 4,
      stepHeight: 0.175,
      stepDepth: 0.28,
      thighLength: props.thighLength,
      shinLength: props.shinLength,
      footHeight: props.footHeight,
      hipY: props.hipY,
      legColX: props.legColX,
    });
    assert.ok(stair.rootY >= 0 && stair.leftLeg.kneeFlexX >= 0 && stair.rightLeg.kneeFlexX >= 0);
  });

  it('evaluates all 12 physical interactions (including furniture variants, stairs, and object handoff) without NaN', () => {
    assert.equal(HUMAN_PHYSICAL_INTERACTIONS.length, 12);
    const elenaRig = buildStylizedHumanRig(createElenaProfile(), { lod: 1 });
    const danielRig = buildStylizedHumanRig(createDanielProfile(), { lod: 1 });

    for (const meta of HUMAN_PHYSICAL_INTERACTIONS) {
      for (const t of [0.3, 1.8, 3.1]) {
        const res = evaluatePhysicalInteractionAtTime({
          id: meta.id,
          timeSec: t,
          primaryProps: elenaRig.proportions,
          partnerProps: danielRig.proportions,
          furnitureVariant: t > 2.5 ? 'sofa' : t > 1.0 ? 'banco' : 'silla',
          stairDirection: t > 2.0 ? 'down' : 'up',
        });
        assert.equal(res.id, meta.id);
        assert.ok(res.phaseLabel.length > 0);
        if (meta.requiresPartner) {
          assert.ok(res.partner !== null, `${meta.id} must provide partner actor frame`);
        }

        elenaRig.applyPhysicalActorFrame(res.primary, t, 0.2);
        assertFiniteTree(elenaRig.root);
        if (res.partner) {
          danielRig.applyPhysicalActorFrame(res.partner, t, 0.2);
          assertFiniteTree(danielRig.root);
        }
      }
    }

    // Verify real ownership handoff in entregar_objeto (primary -> partner)
    const beforeHandoff = evaluatePhysicalInteractionAtTime({
      id: 'entregar_objeto',
      timeSec: 1.0,
      primaryProps: elenaRig.proportions,
      partnerProps: danielRig.proportions,
    });
    const afterHandoff = evaluatePhysicalInteractionAtTime({
      id: 'entregar_objeto',
      timeSec: 2.5,
      primaryProps: elenaRig.proportions,
      partnerProps: danielRig.proportions,
    });
    assert.equal(beforeHandoff.propState.attachTo, 'primary_hand_r');
    assert.equal(afterHandoff.propState.attachTo, 'partner_hand_r');

    // Verify hinged door angle changes over cycle
    const doorStart = evaluatePhysicalInteractionAtTime({
      id: 'abrir_cerrar_puerta',
      timeSec: 0.4,
      primaryProps: elenaRig.proportions,
    });
    const doorMid = evaluatePhysicalInteractionAtTime({
      id: 'abrir_cerrar_puerta',
      timeSec: 2.6,
      primaryProps: elenaRig.proportions,
    });
    assert.ok((doorMid.propState.doorOpenRad ?? 0) > (doorStart.propState.doorOpenRad ?? 0) + 0.5);

    elenaRig.dispose();
    danielRig.dispose();
  });

  it('combines simultaneous acting layers without overwriting IK arms and performs smooth configurable pose transitions', () => {
    const profile = createElenaProfile();
    const rig = buildStylizedHumanRig(profile, { lod: 1 });

    // Layer combination: walk + talk + smile + gaze + right arm IK target
    profile.performance.locomotion = 'caminar_normal';
    profile.performance.posePreset = 'hablar';
    profile.performance.expressions = { alegria: 0.85 };
    profile.performance.viseme = 'A';
    profile.performance.visemeStrength = 0.65;
    profile.performance.gazeYawDeg = 18;
    rig.setPerformance(profile.performance, { snapImmediate: true });
    rig.setArmIKTarget('right', { x: -0.14, y: 1.24, z: 0.34 });
    rig.updatePerformance(0.5, 0.25);

    const shoulderPitchWithIK = rig.joints.shoulderR.rotation.x;
    rig.updatePerformance(1.1, 0.25);
    // Walking swing must NOT wipe out right arm IK!
    assert.ok(
      Math.abs(rig.joints.shoulderR.rotation.x - shoulderPitchWithIK) < 0.08,
      'Right arm IK should remain stable while legs walk'
    );
    assert.ok(Math.abs(rig.joints.head.rotation.y) > 0.08, 'Gaze yaw layer must remain active');
    assertFiniteTree(rig.root);

    // Smooth configurable transition test: neutral -> saludar over 0.4s
    rig.setArmIKTarget('right', null);
    const neutralPerf = structuredClone(profile.performance);
    neutralPerf.locomotion = 'reposo';
    neutralPerf.posePreset = 'neutral';
    neutralPerf.transition = { durationSec: 0.4, curve: 'ease_in_out' };
    rig.setPerformance(neutralPerf, { snapImmediate: true });
    rig.updatePerformance(0.0, 0.2);
    const snapStart = rig.capturePoseSnapshot();

    const wavePerf = structuredClone(neutralPerf);
    wavePerf.posePreset = 'saludar';
    rig.setPerformance(wavePerf); // triggers smooth transition from t=0..0.4s
    rig.updatePerformance(0.2, 0.2);
    const midShoulderZ = rig.joints.shoulderR.rotation.z;
    rig.updatePerformance(0.45, 0.2);
    const endShoulderZ = rig.joints.shoulderR.rotation.z;

    assert.ok(
      Math.abs(endShoulderZ - snapStart.joints.shoulderR[2]) > 0.8,
      'Saludar pose should move right shoulder significantly'
    );
    assert.ok(
      Math.abs(midShoulderZ - snapStart.joints.shoulderR[2]) > 0.1 &&
        Math.abs(midShoulderZ - endShoulderZ) > 0.1,
      `Mid-transition should blend smoothly between start (${snapStart.joints.shoulderR[2]}) and end (${endShoulderZ}), got ${midShoulderZ}`
    );

    // Direct blend helper sanity
    const directMid = blendHumanPoseSnapshots(snapStart, rig.capturePoseSnapshot(), 0.5, 'smoothstep');
    assert.ok(Number.isFinite(directMid.joints.shoulderR[2]));

    rig.dispose();
  });

  it('edits, interpolates, serializes (.pedroClip.json), and retargets real multi-keyframe clips across Elena, Daniel, and Pedro', () => {
    const starters = createStarterReusableClips();
    assert.ok(starters.length >= 2);
    let clip = starters[0]!;

    // Upsert, duplicate, remove keyframes & duplicate clip
    clip = upsertClipKeyframe(clip, {
      id: 'kf-custom-mid',
      timeSec: 1.5,
      posePreset: 'senalar',
      expression: 'determinacion',
      expressionWeight: 0.9,
      handPose: 'senalar',
      leftHandPose: 'relajada',
      rightHandPose: 'senalar',
      rootPosition: [0.25, 0, 0.15],
      rootRotationY: 0.4,
      rightArmIK: [-0.14, 1.32, 0.42],
      jointOffsets: { head: [0.1, 0.2, 0] },
      easing: 'spring',
    });
    assert.ok(clip.keyframes.some((k) => k.id === 'kf-custom-mid'));

    const withDupKf = duplicateClipKeyframe(clip, 1);
    assert.ok(withDupKf.keyframes.length >= clip.keyframes.length);
    const trimmed = removeClipKeyframe(withDupKf, withDupKf.keyframes.length - 1);
    assert.equal(trimmed.keyframes.length, withDupKf.keyframes.length - 1);

    const dupClip = duplicateAnimationClip(clip);
    assert.notEqual(dupClip.id, clip.id);

    // JSON round-trip (.pedroClip.json)
    const clipJson = serializeReusableClipJson(clip);
    const rawObj = JSON.parse(clipJson) as { format?: string; schemaVersion?: number };
    assert.equal(rawObj.format, HUMAN_CLIP_FORMAT);
    assert.equal(rawObj.schemaVersion, HUMAN_CLIP_SCHEMA_VERSION);
    const parsed = parseReusableClipJson(clipJson);
    assert.equal(parsed.ok, true);
    if (parsed.ok) {
      assert.equal(parsed.clip.name, clip.name);
      assert.equal(parsed.clip.keyframes.length, clip.keyframes.length);
    }

    // Retarget & evaluate cleanly on Elena, Daniel, and Pedro!
    for (const actor of [createElenaProfile(), createDanielProfile(), createPedroProfile()]) {
      const rig = buildStylizedHumanRig(actor, { lod: 1 });
      const ev = evaluateCustomClipAtTime(clip, 1.5, rig.proportions);
      assert.ok(Math.abs(ev.rootPosition[0] - 0.25) < 0.05);
      rig.applyPoseSnapshotOverride(ev.poseSnapshot, 1.5, 0.2);
      assertFiniteTree(rig.root);
      rig.dispose();
    }
  });

  it('bakes genuine THREE.AnimationClip tracks for GLB export and restores rig state cleanly', () => {
    assert.ok(GLB_BAKE_PRESETS.length >= 7);
    assert.ok(GLB_ANIMATION_CAPABILITY_MATRIX.length >= 5);

    const elena = createElenaProfile();
    const rig = buildStylizedHumanRig(elena, { lod: 1 });
    const starterClip = createStarterReusableClips()[0]!;

    const baked = bakeHumanRigAnimationClips({
      rig,
      presetIds: ['reposo_vivo', 'caminar_natural', 'sentarse', 'clip_activo'],
      activeCustomClip: starterClip,
      fps: 15,
    });

    assert.equal(baked.length, 4);
    for (const animClip of baked) {
      assert.ok(animClip instanceof THREE.AnimationClip);
      assert.ok(animClip.duration > 0.5);
      assert.ok(animClip.tracks.length >= 10, `${animClip.name} should have baked joint tracks`);
      assert.ok(
        animClip.tracks.some((tr) => tr.name === 'Pelvis.position'),
        `${animClip.name} should bake Pelvis.position`
      );
      assert.ok(
        animClip.tracks.some((tr) => tr.name.endsWith('.quaternion')),
        `${animClip.name} should bake quaternion tracks`
      );
    }
    assertFiniteTree(rig.root);
    rig.dispose();
  });

  it('evaluates the 18-second Everyday Cinematic Demo 2.0 across all 4 chapters with Elena, Daniel, and Pedro', () => {
    assert.equal(EVERYDAY_CINEMATIC_DURATION_SEC, 18.0);
    assert.equal(EVERYDAY_CINEMATIC_CHAPTERS.length, 4);

    const elenaRig = buildStylizedHumanRig(createElenaProfile(), { lod: 1 });
    const danielRig = buildStylizedHumanRig(createDanielProfile(), { lod: 1 });
    const pedroRig = buildStylizedHumanRig(createPedroProfile(), { lod: 1 });

    const actorProps = {
      elena: elenaRig.proportions,
      daniel: danielRig.proportions,
      pedro: pedroRig.proportions,
    };

    const fAct1 = evaluateEverydayCinematicDemo(1.0, actorProps);
    const fAct2 = evaluateEverydayCinematicDemo(5.4, actorProps);
    const fAct3 = evaluateEverydayCinematicDemo(12.8, actorProps);
    const fAct4 = evaluateEverydayCinematicDemo(15.8, actorProps);

    assert.equal(fAct1.chapter.id, 'entrada');
    assert.ok(fAct1.props.doorOpenRad > 0.6, 'Door should swing open in Acto 1');
    assert.equal(fAct1.props.mugAttachment, 'pedro_hand_r');

    assert.equal(fAct2.chapter.id, 'saludo_charla');
    assert.ok(fAct2.elena.rightArmIK !== null && fAct2.daniel.rightArmIK !== null, 'Handshake IK active in Acto 2');

    assert.equal(fAct3.chapter.id, 'taza_asiento');
    assert.equal(fAct3.props.mugAttachment, 'elena_hand_r', 'Mug must transfer to Elena in Acto 3');
    assert.ok(fAct3.elena.pelvisOffsetPos[1] < -0.15, 'Elena must be seated on chair in Acto 3');

    assert.equal(fAct4.chapter.id, 'telefono_reaccion');
    assert.equal(fAct4.props.phoneAttachment, 'daniel_hand_r', 'Daniel must hold phone in Acto 4');
    assert.ok(fAct4.elena.statusTag.length > 0 && fAct4.daniel.statusTag.length > 0 && fAct4.pedro.statusTag.length > 0);

    elenaRig.dispose();
    danielRig.dispose();
    pedroRig.dispose();
  });
});

