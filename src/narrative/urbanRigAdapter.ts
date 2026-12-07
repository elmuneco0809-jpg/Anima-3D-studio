import * as THREE from 'three';
import type { FatigueProfile, UrbanRigPose } from './humanPerformance';
import type { UniversalFacialState } from '../facial/facialTypes';

export interface UrbanPerformanceInput {
  pose: UrbanRigPose;
  fatigue: FatigueProfile;
  facialState?: UniversalFacialState | null;
}

export interface UrbanRigBones {
  rigGroup: THREE.Group;
  pelvis: THREE.Group;
  spine: THREE.Group;
  head: THREE.Group;
  arms: readonly THREE.Group[];
  forearms: readonly THREE.Group[];
  upperLegs: readonly THREE.Group[];
  lowerLegs: readonly THREE.Group[];
  feet: readonly THREE.Group[];
  hipY: number;
  legLength: number;
  footHalfH: number;
  legColX: number;
  footZOffset: number;
  pointSegment3D: (
    segment: THREE.Object3D,
    fromX: number,
    fromY: number,
    fromZ: number,
    toX: number,
    toY: number,
    toZ: number
  ) => void;
}

const EYE_FATIGUE_GROUP_NAME = 'UrbanEyeFatigueDarkCircles';

export function updateEyeFatigueVisual(head: THREE.Group, darkCircles: number): void {
  let grp = head.getObjectByName(EYE_FATIGUE_GROUP_NAME) as THREE.Group | undefined;
  if (!grp) {
    grp = new THREE.Group();
    grp.name = EYE_FATIGUE_GROUP_NAME;
    const geo = new THREE.SphereGeometry(0.024, 10, 8);
    geo.scale(1.35, 0.45, 0.55);
    const mat = new THREE.MeshStandardMaterial({
      color: '#463850',
      roughness: 0.92,
      metalness: 0.0,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const left = new THREE.Mesh(geo, mat);
    left.position.set(-0.044, -0.008, 0.116);
    const right = new THREE.Mesh(geo, mat);
    right.position.set(0.044, -0.008, 0.116);
    grp.add(left, right);
    head.add(grp);
  }
  const visible = darkCircles > 0.05;
  grp.visible = visible;
  const first = grp.children[0] as THREE.Mesh | undefined;
  if (first && first.material instanceof THREE.MeshStandardMaterial) {
    first.material.opacity = Math.min(0.62, darkCircles * 0.62);
  }
}

export function applyUrbanPoseToHumanRig(
  bones: UrbanRigBones,
  input: UrbanPerformanceInput,
  timeSec: number
): void {
  const { pose, fatigue } = input;
  const sit = THREE.MathUtils.clamp(pose.sitWeight, 0, 1);
  const lie = THREE.MathUtils.clamp(pose.lieWeight, 0, 1);

  const sitDrop = Math.min(bones.legLength * 0.42, 0.34);
  const pelvisY =
    bones.hipY +
    pose.pelvisOffsetY -
    sit * sitDrop * (1 - lie * 0.7) -
    lie * (bones.hipY - 0.32);

  bones.rigGroup.position.set(0, 0, pose.rootOffsetZ);
  bones.rigGroup.rotation.set(0, pose.rootYawOffset, 0);

  bones.pelvis.position.set(0, pelvisY, -sit * Math.min(0.14, bones.legLength * 0.16));
  bones.pelvis.rotation.set(
    pose.pelvisPitch - lie * 1.46,
    0,
    pose.pelvisRoll
  );

  bones.spine.rotation.set(pose.spinePitch, pose.spineYaw, pose.spineRoll);
  bones.head.rotation.set(pose.headPitch, pose.headYaw, pose.headRoll);

  // Arms & elbows (index 0 = left (-1), index 1 = right (+1) in Anima human rigs)
  const leftArm = bones.arms[0];
  const rightArm = bones.arms[1];
  const leftForearm = bones.forearms[0];
  const rightForearm = bones.forearms[1];
  if (leftArm) {
    leftArm.rotation.set(pose.leftArm.pitch, pose.leftArm.yaw, -pose.leftArm.out);
  }
  if (rightArm) {
    rightArm.rotation.set(pose.rightArm.pitch, pose.rightArm.yaw, pose.rightArm.out);
  }
  if (leftForearm) {
    leftForearm.rotation.set(-pose.leftArm.elbowFlex, 0, 0);
  }
  if (rightForearm) {
    rightForearm.rotation.set(-pose.rightArm.elbowFlex, 0, 0);
  }

  // Articulated legs using pointSegment3D (matching AnimaCharacterBuilder & CustomHumanBuilder)
  const stridePhase = timeSec * pose.walkFreq;
  const walkAmp = pose.walkAmplitude * (1 - sit) * (1 - lie);
  const thighLen = bones.legLength * 0.5;
  const calfLen = bones.legLength * 0.5;

  for (let i = 0; i < 2; i++) {
    const upper = bones.upperLegs[i];
    const lower = bones.lowerLegs[i];
    const foot = bones.feet[i];
    if (!upper || !lower || !foot) continue;

    const side = i === 0 ? -1 : 1;
    const phase = stridePhase + (i === 0 ? 0 : Math.PI);
    const hipY = pelvisY - 0.025;
    const hipZ = bones.pelvis.position.z;

    if (lie > 0.4) {
      // Lying down on bed: body rests supine atop mattress, legs extend gently toward +Z
      const kneeY = hipY + 0.02;
      const kneeZ = hipZ + thighLen * 0.94;
      const ankleY = hipY - 0.01;
      const ankleZ = kneeZ + calfLen * 0.92;
      bones.pointSegment3D(upper, 0, hipY, hipZ, 0, kneeY, kneeZ);
      bones.pointSegment3D(lower, 0, kneeY, kneeZ, 0, ankleY, ankleZ);
      foot.position.set(0, ankleY, ankleZ + bones.footZOffset);
      foot.rotation.set(0.35, side * 0.1, 0);
    } else if (sit > 0.15) {
      const kneeForward = Math.min(0.44, thighLen * 0.92) * sit;
      const kneeY = THREE.MathUtils.lerp(
        (hipY + bones.footHalfH) * 0.5,
        hipY - thighLen * 0.16,
        sit
      );
      const ankleY = bones.footHalfH;
      const ankleZ = kneeForward * 0.95;
      bones.pointSegment3D(upper, 0, hipY, hipZ, 0, kneeY, hipZ + kneeForward);
      bones.pointSegment3D(lower, 0, kneeY, hipZ + kneeForward, 0, ankleY, hipZ + ankleZ);
      foot.position.set(0, ankleY, hipZ + ankleZ + bones.footZOffset);
      foot.rotation.set(0, side * 0.06, 0);
    } else {
      const stepZ = Math.sin(phase) * walkAmp * 0.42;
      const liftY = Math.max(0, Math.cos(phase)) * walkAmp * 0.11;
      const kneeZ = stepZ * 0.55 + 0.04 + liftY * 0.45;
      const kneeY = (hipY + bones.footHalfH + liftY) * 0.5 + 0.02;
      const ankleY = bones.footHalfH + liftY;
      bones.pointSegment3D(upper, 0, hipY, hipZ, 0, kneeY, kneeZ);
      bones.pointSegment3D(lower, 0, kneeY, kneeZ, 0, ankleY, stepZ);
      foot.position.set(0, ankleY, stepZ + bones.footZOffset);
      foot.rotation.set(-liftY * 0.85, side * 0.04, 0);
    }
  }

  updateEyeFatigueVisual(bones.head, fatigue.darkCircles);
}
