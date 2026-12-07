import * as THREE from 'three';
import type { HumanBodyProportions } from '../../assets/characters/characterConfig';
import {
  createWardrobeRigController,
  type OutfitConfig,
  type WardrobeCoverageState,
  type WardrobeRigController,
} from '../../assets/wardrobe';
import { buildPedroModel, type PedroCharacterRig } from '../character/PedroCharacter';
import { PEDRO_METRICS, PEDRO_PARTS, type PedroPartId } from '../character/pedroConfig';
import type { PedroFacialState } from '../character/pedroFaceRig';
import type { UniversalFacialState } from '../facial';
import { createPedroMaterials, type PedroMaterials } from '../character/pedroMaterials';
import type { UpperBodyPoseState } from '../character/pedroPose';
import type { HumanLocomotionFrame } from '../locomotion/HumanLocomotionSolver';
import {
  applyHistoricalPoseToPedro,
  evaluateHistoricalAnimationPose,
  type HistoricalAnimationId,
} from '../../assets/civilizations';

export interface PedroAsset {
  group: THREE.Group;
  rig: PedroCharacterRig;
  materials: PedroMaterials;
  wardrobe: WardrobeRigController;
  setPartVisibility: (visibility: Record<PedroPartId, boolean>) => void;
  applyOutfit: (outfit: OutfitConfig | null) => WardrobeCoverageState;
  applyPose: (pose: UpperBodyPoseState, applyEyelids?: boolean) => void;
  applyHistoricalAction: (actionId: HistoricalAnimationId, timeSec: number) => void;
  applyLocomotionFrame: (
    frame: HumanLocomotionFrame,
    options?: { applyRootTransform?: boolean; applyFacialLayer?: boolean }
  ) => void;
  resetLocomotionPose: () => void;
  applyFacialState: (state: PedroFacialState) => void;
  applyUniversalFacialState: (state: UniversalFacialState) => void;
  getHeadWorldPosition: (out: THREE.Vector3) => THREE.Vector3;
  dispose: () => void;
}

/**
 * Anatomical proportions matching Pedro's canonical 1.75 m mesh so every garment,
 * helmet, coat, backpack, belt, pant, boot, and hand tool fits cleanly without clipping.
 */
export const PEDRO_WARDROBE_PROPORTIONS: HumanBodyProportions = {
  totalHeight: PEDRO_METRICS.totalHeight,
  footHeight: 0.105,
  footHalfH: 0.052,
  legLength: 0.78,
  hipY: 0.85,
  torsoH: 0.45,
  torsoW: 0.34,
  torsoD: 0.225,
  chestW: 0.36,
  chestD: 0.23,
  waistW: 0.31,
  pelvisW: 0.34,
  pelvisD: 0.22,
  shoulderHalfW: 0.195,
  shoulderY: PEDRO_METRICS.shoulderY,
  neckH: 0.08,
  headY: PEDRO_METRICS.headCenterY,
  headW: 0.205,
  headH: 0.24,
  headD: 0.215,
  legColX: PEDRO_METRICS.stanceHalfWidth,
  thighW: 0.145,
  shinW: 0.112,
  upperArmLen: 0.31,
  forearmLen: 0.23,
  armThickness: 0.088,
  handRadius: 0.046,
  strideLength: 0.38,
  stepLift: 0.085,
  gaitFreq: 2.0,
  postureTilt: 0,
  sitDrop: 0.36,
  isChildScale: false,
  isOlderPosture: false,
};

/**
 * Standalone, self-contained Pedro 3D asset factory combining model geometry, articulated rig,
 * PBR materials, and modular WardrobeRigController (Vestidor Fase 3).
 */
export function createPedroAsset(maxAnisotropy = 4): PedroAsset {
  const materials = createPedroMaterials(maxAnisotropy);
  const rig = buildPedroModel(materials);

  // Create lightweight local anchor pivots aligned to Pedro's anatomical landmarks
  const headAnchor = new THREE.Group();
  headAnchor.name = 'Pedro_Wardrobe_HeadAnchor';
  headAnchor.position.set(0, PEDRO_METRICS.headCenterY - 1.482, 0.005);
  rig.joints.headPivot.add(headAnchor);

  const torsoAnchor = new THREE.Group();
  torsoAnchor.name = 'Pedro_Wardrobe_TorsoAnchor';
  // WardrobeBuilder builds torso garments upward from local y = 0 (waist) to y = torsoH (neck base).
  // Placing torsoAnchor at y = 0.940 aligns hems at Pedro's belt (0.945) and collars at neckBottomY (1.395).
  torsoAnchor.position.set(0, 0.94, 0);
  rig.joints.upperBodyBreath.add(torsoAnchor);

  const pelvisAnchor = new THREE.Group();
  pelvisAnchor.name = 'Pedro_Wardrobe_PelvisAnchor';
  pelvisAnchor.position.set(0, 0.01, 0);
  rig.joints.pelvisPivot.add(pelvisAnchor);

  const upperLegL = new THREE.Group();
  upperLegL.name = 'Pedro_Wardrobe_UpperLegL';
  upperLegL.position.set(PEDRO_METRICS.stanceHalfWidth - 0.106, -0.23, 0);
  rig.joints.hipL.add(upperLegL);

  const upperLegR = new THREE.Group();
  upperLegR.name = 'Pedro_Wardrobe_UpperLegR';
  upperLegR.position.set(-(PEDRO_METRICS.stanceHalfWidth - 0.106), -0.23, 0);
  rig.joints.hipR.add(upperLegR);

  const lowerLegL = new THREE.Group();
  lowerLegL.name = 'Pedro_Wardrobe_LowerLegL';
  lowerLegL.position.set(PEDRO_METRICS.stanceHalfWidth - 0.106, -0.18, 0);
  rig.joints.kneeL.add(lowerLegL);

  const lowerLegR = new THREE.Group();
  lowerLegR.name = 'Pedro_Wardrobe_LowerLegR';
  lowerLegR.position.set(-(PEDRO_METRICS.stanceHalfWidth - 0.106), -0.18, 0);
  rig.joints.kneeR.add(lowerLegR);

  const footL = new THREE.Group();
  footL.name = 'Pedro_Wardrobe_FootL';
  footL.position.set(PEDRO_METRICS.stanceHalfWidth - 0.106, -0.048, 0.015);
  rig.joints.ankleL.add(footL);

  const footR = new THREE.Group();
  footR.name = 'Pedro_Wardrobe_FootR';
  footR.position.set(-(PEDRO_METRICS.stanceHalfWidth - 0.106), -0.048, 0.015);
  rig.joints.ankleR.add(footR);

  const wardrobe = createWardrobeRigController({
    rigKind: 'pedro',
    proportions: PEDRO_WARDROBE_PROPORTIONS,
    anchors: {
      head: headAnchor,
      pelvis: pelvisAnchor,
      torso: torsoAnchor,
      armL: rig.joints.shoulderL,
      forearmL: rig.joints.elbowL,
      handL: rig.joints.wristL,
      armR: rig.joints.shoulderR,
      forearmR: rig.joints.elbowR,
      handR: rig.joints.wristR,
      upperLegL,
      lowerLegL,
      footL,
      upperLegR,
      lowerLegR,
      footR,
    },
    initialOutline: false,
    castShadow: true,
    offsets: {
      headY: 0,
      armAxis: 'side-x',
      legMode: 'world-height',
      footBottomY: -0.052,
      handOffsetX: 0.085,
      handOffsetY: -0.01,
    },
  });

  let userVisibility: Record<PedroPartId, boolean> = createDefaultPartVisibility();
  let wardrobeCoverage: WardrobeCoverageState = {
    coversTorsoInner: false,
    coversTorsoOuter: false,
    coversWaist: false,
    coversLegs: false,
    coversFeet: false,
    coversHands: false,
    coversHead: false,
    coversFace: false,
    coversNeck: false,
  };

  const syncPartVisibility = () => {
    for (const part of PEDRO_PARTS) {
      const targets = rig.partTargets[part.id];
      let isVisible = userVisibility[part.id] !== false;
      // When Pedro wears Vestidor pieces, cleanly hide overlapping native IntechNology layers
      // so coats/shirts/pants/boots/belts don't clip, and restore everything when outfit is cleared.
      if (part.id === 'torso_uniform' && wardrobeCoverage.coversTorsoInner) {
        isVisible = false;
      }
      if (
        part.id === 'waist_and_tools' &&
        (wardrobeCoverage.coversWaist || wardrobeCoverage.coversTorsoOuter || wardrobeCoverage.coversLegs)
      ) {
        isVisible = false;
      }
      if (part.id === 'legs_and_jeans' && wardrobeCoverage.coversLegs) {
        isVisible = false;
      }
      if (part.id === 'boots' && wardrobeCoverage.coversFeet) {
        isVisible = false;
      }
      if (targets) {
        for (const obj of targets) {
          obj.visible = isVisible;
        }
      }
    }
  };

  const setPartVisibility = (visibility: Record<PedroPartId, boolean>) => {
    userVisibility = { ...visibility };
    syncPartVisibility();
  };

  const applyOutfit = (outfit: OutfitConfig | null): WardrobeCoverageState => {
    wardrobeCoverage = wardrobe.applyOutfit(outfit);
    syncPartVisibility();
    return wardrobeCoverage;
  };

  const applyHistoricalAction = (actionId: HistoricalAnimationId, timeSec: number) => {
    const pose = evaluateHistoricalAnimationPose(actionId, timeSec, 0);
    applyHistoricalPoseToPedro(rig.joints, pose, timeSec);
    wardrobe.updateDynamicParts(pose.sitWeight, pose.walkAmplitude, 0, timeSec * pose.walkFreq);
  };

  return {
    group: rig.root,
    rig,
    materials,
    wardrobe,
    setPartVisibility,
    applyOutfit,
    applyPose: rig.applyPose,
    applyHistoricalAction,
    applyLocomotionFrame: rig.applyLocomotionFrame,
    resetLocomotionPose: rig.resetLocomotionPose,
    applyFacialState: rig.applyFacialState,
    applyUniversalFacialState: rig.applyUniversalFacialState,
    getHeadWorldPosition: rig.getHeadWorldPosition,
    dispose: () => {
      wardrobe.dispose();
      rig.disposeGeometries();
      materials.dispose();
    },
  };
}

export function createDefaultPartVisibility(): Record<PedroPartId, boolean> {
  return {
    head_and_face: true,
    hair: true,
    torso_uniform: true,
    arms_and_hands: true,
    waist_and_tools: true,
    legs_and_jeans: true,
    boots: true,
  };
}

