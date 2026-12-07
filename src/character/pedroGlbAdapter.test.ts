import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  applyFacialStateToGlbBindings,
  classifyBoneName,
  classifyMorphTargetName,
  computeGlbNormalization,
  formatFileSize,
  type GlbFacialBindings,
} from './pedroGlbAdapter';
import {
  composeFacialState,
  createDefaultManualOverrides,
  createNeutralFacialState,
} from './pedroFaceRig';

test('classifyMorphTargetName maps ARKit, Oculus/RPM visemes, VRM, and Spanish blendshapes', () => {
  assert.equal(classifyMorphTargetName('jawOpen'), 'jawOpen');
  assert.equal(classifyMorphTargetName('Wolf3D_Head.jawOpen'), 'jawOpen');
  assert.equal(classifyMorphTargetName('mouthSmileLeft'), 'mouthSmileL');
  assert.equal(classifyMorphTargetName('mouthSmileRight'), 'mouthSmileR');
  assert.equal(classifyMorphTargetName('mouthFunnel'), 'mouthFunnel');
  assert.equal(classifyMorphTargetName('mouthPucker'), 'mouthPucker');
  assert.equal(classifyMorphTargetName('browInnerUp'), 'browInnerUp');
  assert.equal(classifyMorphTargetName('browDownLeft'), 'browDownL');
  assert.equal(classifyMorphTargetName('eyeBlinkLeft'), 'eyeBlinkL');
  assert.equal(classifyMorphTargetName('eyeBlinkRight'), 'eyeBlinkR');
  assert.equal(classifyMorphTargetName('viseme_aa'), 'visemeAA');
  assert.equal(classifyMorphTargetName('viseme_E'), 'visemeEE');
  assert.equal(classifyMorphTargetName('viseme_O'), 'visemeOH');
  assert.equal(classifyMorphTargetName('viseme_U'), 'visemeOU');
  assert.equal(classifyMorphTargetName('viseme_PP'), 'visemePP');
  assert.equal(classifyMorphTargetName('Fcl_MTH_A'), 'visemeAA');
  assert.equal(classifyMorphTargetName('bocaAbierta'), 'jawOpen');
  assert.equal(classifyMorphTargetName('sonrisa'), 'mouthSmile');
  assert.equal(classifyMorphTargetName('unrelatedShape'), null);
});

test('classifyBoneName identifies jaw, head, neck, and eyes while ignoring helper/end bones', () => {
  assert.equal(classifyBoneName('mixamorig:Head'), 'head');
  assert.equal(classifyBoneName('mixamorig:Neck'), 'neck');
  assert.equal(classifyBoneName('CC_Base_JawRoot'), 'jaw');
  assert.equal(classifyBoneName('LeftEye'), 'eyeL');
  assert.equal(classifyBoneName('RightEye'), 'eyeR');
  assert.equal(classifyBoneName('eye_l'), 'eyeL');
  assert.equal(classifyBoneName('eye_r'), 'eyeR');
  assert.equal(classifyBoneName('mixamorig:HeadTop_End'), null);
  assert.equal(classifyBoneName('UpperEyelid_L'), null);
  assert.equal(classifyBoneName('LeftEyebrow'), null);
});

test('computeGlbNormalization scales arbitrary GLB dimensions to exact 1.75 m resting at y = 0', () => {
  // Model exported in centimeters (175 units tall) with offset origin
  const cmModel = computeGlbNormalization({
    minX: 10,
    maxX: 90,
    minY: -50,
    maxY: 125,
    minZ: -20,
    maxZ: 20,
  });
  assert.ok(Math.abs(cmModel.scale - 0.01) < 1e-6);
  assert.ok(Math.abs(cmModel.calibratedHeight - 1.75) < 1e-6);
  // After applying scale + offset, minY becomes 0 and centerX/Z become 0
  assert.ok(Math.abs(-50 * cmModel.scale + cmModel.offset[1]) < 1e-6);
  assert.ok(Math.abs(50 * cmModel.scale + cmModel.offset[0]) < 1e-6);
  assert.ok(Math.abs(0 * cmModel.scale + cmModel.offset[2]) < 1e-6);

  // Small model (0.35 m tall) scaled up 5x
  const smallModel = computeGlbNormalization({
    minX: -0.1,
    maxX: 0.1,
    minY: 0.1,
    maxY: 0.45,
    minZ: -0.05,
    maxZ: 0.05,
  });
  assert.ok(Math.abs(smallModel.scale - 5.0) < 1e-6);
  assert.ok(Math.abs(smallModel.calibratedHeight - 1.75) < 1e-6);
  assert.ok(Math.abs(0.1 * smallModel.scale + smallModel.offset[1]) < 1e-6);
});

test('applyFacialStateToGlbBindings drives morph targets & bones deterministically without drift', () => {
  const influences = [0, 0, 0, 0, 0, 0];
  const jawBone = new THREE.Bone();
  jawBone.rotation.set(0.1, 0, 0);
  const eyeLBone = new THREE.Bone();
  eyeLBone.rotation.set(0, 0, 0);

  const bindings: GlbFacialBindings = {
    morphs: {
      jawOpen: [{ influences, index: 0 }],
      mouthSmileL: [{ influences, index: 1 }],
      mouthFunnel: [{ influences, index: 2 }],
      browInnerUp: [{ influences, index: 3 }],
      eyeBlinkL: [{ influences, index: 4 }],
      visemeAA: [{ influences, index: 5 }],
    },
    bones: {
      jaw: { role: 'jaw', bone: jawBone, baseRotation: jawBone.rotation.clone() },
      eyeL: { role: 'eyeL', bone: eyeLBone, baseRotation: eyeLBone.rotation.clone() },
    },
    capabilities: {
      hasMorphLipSync: true,
      hasMorphExpressions: true,
      hasJawBone: true,
      hasEyeBones: true,
      hasHeadBone: false,
      matchedMorphCount: 6,
      matchedBoneCount: 2,
    },
  };

  // 1. Open A viseme
  const openA = composeFacialState('neutral', {
    ...createDefaultManualOverrides(),
    viseme: 'open_a',
    jawOpen: 0.92,
  });
  applyFacialStateToGlbBindings(bindings, openA);
  assert.ok(influences[0] > 0.75, 'jawOpen morph should open clearly for viseme A');
  assert.ok(influences[5] > 0.65, 'visemeAA morph should activate for viseme A');
  const firstJawRotX = jawBone.rotation.x;
  assert.ok(firstJawRotX > 0.1, 'jaw bone should rotate subtly from base rest rotation');

  // Calling again with identical state produces exact same rotation (zero cumulative drift)
  applyFacialStateToGlbBindings(bindings, openA);
  assert.equal(jawBone.rotation.x, firstJawRotX);

  // 2. Round O/U viseme activates mouthFunnel
  const roundOU = composeFacialState('neutral', {
    ...createDefaultManualOverrides(),
    viseme: 'round_ou',
    jawOpen: 0.48,
  });
  applyFacialStateToGlbBindings(bindings, roundOU);
  assert.ok(influences[2] > 0.7, 'mouthFunnel should activate for rounded O/U');

  // 3. Smile + Preocupación expressions
  const smileState = composeFacialState('sonrisa', createDefaultManualOverrides());
  applyFacialStateToGlbBindings(bindings, smileState);
  assert.ok(influences[1] > 0.9, 'mouthSmileL should activate on Sonrisa amable');

  const worryState = composeFacialState('preocupacion', createDefaultManualOverrides());
  applyFacialStateToGlbBindings(bindings, worryState);
  assert.ok(influences[3] > 0.7, 'browInnerUp should activate on Preocupación');

  // 4. Neutral rest returns jaw bone exactly to base rest angle
  applyFacialStateToGlbBindings(bindings, createNeutralFacialState());
  assert.equal(jawBone.rotation.x, 0.1);
  assert.equal(influences[0], 0);
});

test('formatFileSize formats bytes, kilobytes, and megabytes cleanly', () => {
  assert.equal(formatFileSize(512), '512 B');
  assert.equal(formatFileSize(450 * 1024), '450 KB');
  assert.equal(formatFileSize(3.25 * 1024 * 1024), '3.3 MB');
});
