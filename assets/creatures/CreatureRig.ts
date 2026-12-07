import * as THREE from 'three';
import type { CreatureAttachmentAnchorId, CreatureTemplateId } from './CreatureConfig';
import type { AnimaUniversalFaceJoints } from '../../src/facial';

export interface LimbJointChain {
  hipOrShoulder: THREE.Group;
  kneeOrElbow: THREE.Group;
  endEffector: THREE.Group;
  side: -1 | 1;
  index: number;
  basePos: THREE.Vector3;
}

export interface WingJointPair {
  inner: THREE.Group;
  outer: THREE.Group;
  side: -1 | 1;
}

export interface SkeletonDetachablePart {
  node: THREE.Group;
  restPos: THREE.Vector3;
  restRot: THREE.Euler;
  scatterOffset: THREE.Vector3;
  scatterRot: THREE.Euler;
}

export interface CreatureRigJoints {
  template: CreatureTemplateId;
  root: THREE.Group;
  pelvis: THREE.Group;
  spineLower: THREE.Group;
  spineUpper: THREE.Group;
  chest: THREE.Group;
  neck: THREE.Group;
  head: THREE.Group;
  jawPivot: THREE.Group;
  leftEye: THREE.Group;
  rightEye: THREE.Group;
  leftEyelid: THREE.Group;
  rightEyelid: THREE.Group;
  leftArm: LimbJointChain | null;
  rightArm: LimbJointChain | null;
  leftLeg: LimbJointChain | null;
  rightLeg: LimbJointChain | null;
  extraLimbs: LimbJointChain[];
  wingLeft: WingJointPair | null;
  wingRight: WingJointPair | null;
  tailSegments: THREE.Group[];
  cloakSegments: THREE.Group[];
  floatingRings: THREE.Group[];
  skeletonDetachables: SkeletonDetachablePart[];
  anchors: Record<CreatureAttachmentAnchorId, THREE.Group>;
  attachmentRoots: THREE.Group[];
  humanFaceRig: AnimaUniversalFaceJoints | null;
  vfxRoot: THREE.Group;
  pelvisRestY: number;
  headWorldHeight: number;
}

export interface CreatureRigDiagnostics {
  template: CreatureTemplateId;
  anchorCount: number;
  limbCount: number;
  hasWings: boolean;
  tailSegmentCount: number;
  hasHumanFaceRig: boolean;
  allAnchorsConnectedToRoot: boolean;
}

export function createEmptyAnchorMap(): Record<CreatureAttachmentAnchorId, THREE.Group> {
  const mk = (name: string) => {
    const g = new THREE.Group();
    g.name = `Anchor_${name}`;
    return g;
  };
  return {
    cabeza: mk('cabeza'),
    mandibula: mk('mandibula'),
    torso_espalda: mk('torso_espalda'),
    torso_pecho: mk('torso_pecho'),
    hombros: mk('hombros'),
    brazos: mk('brazos'),
    manos: mk('manos'),
    cadera: mk('cadera'),
  };
}

export function isDescendantOf(node: THREE.Object3D, ancestor: THREE.Object3D): boolean {
  let cur: THREE.Object3D | null = node;
  while (cur) {
    if (cur === ancestor) return true;
    cur = cur.parent;
  }
  return false;
}

export function evaluateCreatureRigDiagnostics(
  rig: CreatureRigJoints
): CreatureRigDiagnostics {
  const anchors = Object.values(rig.anchors);
  const allConnected = anchors.every((a) => isDescendantOf(a, rig.root));
  const baseLimbs = [rig.leftArm, rig.rightArm, rig.leftLeg, rig.rightLeg].filter(Boolean).length;
  return {
    template: rig.template,
    anchorCount: anchors.length,
    limbCount: baseLimbs + rig.extraLimbs.length,
    hasWings: Boolean(rig.wingLeft && rig.wingRight),
    tailSegmentCount: rig.tailSegments.length,
    hasHumanFaceRig: Boolean(rig.humanFaceRig),
    allAnchorsConnectedToRoot: allConnected,
  };
}
