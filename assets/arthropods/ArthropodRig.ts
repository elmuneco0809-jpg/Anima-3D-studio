import * as THREE from 'three';
import type {
  ArthropodAnimationId,
  ArthropodBehaviorId,
  ArthropodConfig,
  ArthropodEnvironmentPropId,
  ArthropodSurfaceId,
} from './ArthropodConfig';
import type { ArthropodSpeciesDefinition } from './ArthropodCatalog';
import type { ArthropodMaterialSet } from './ArthropodMaterials';

export interface ArthropodLegJoints {
  side: -1 | 1;
  index: number;
  isForeleg?: boolean;
  isHindJumping?: boolean;
  isProleg?: boolean;
  coxaPivot: THREE.Group;
  femurPivot: THREE.Group;
  tibiaPivot: THREE.Group;
  restCoxaYaw: number;
  restFemurPitch: number;
  restTibiaPitch: number;
  /** Segment index for myriapods/caterpillars */
  segmentIndex?: number;
}

export interface ArthropodWingJoint {
  side: -1 | 1;
  pair: 'fore' | 'hind';
  pivot: THREE.Group;
  blurMesh?: THREE.Mesh;
  restRoll: number;
  restYaw: number;
}

export interface ArthropodElytronJoint {
  side: -1 | 1;
  pivot: THREE.Group;
  restYaw: number;
  restPitch: number;
}

export interface ArthropodPincerJoint {
  side: -1 | 1;
  armPivot: THREE.Group;
  clawUpper: THREE.Group;
  clawLower: THREE.Group;
}

export interface ArthropodSegmentJoint {
  index: number;
  pivot: THREE.Group;
  restPos: THREE.Vector3;
}

export interface ArthropodRigStructure {
  root: THREE.Group;
  surfaceAnchor: THREE.Group;
  bodyRoot: THREE.Group;
  thoraxGroup: THREE.Group;
  headPivot: THREE.Group;
  abdomenPivot: THREE.Group;
  leftAntenna?: THREE.Group;
  rightAntenna?: THREE.Group;
  leftMandible?: THREE.Group;
  rightMandible?: THREE.Group;
  legs: ArthropodLegJoints[];
  wings: ArthropodWingJoint[];
  elytra: ArthropodElytronJoint[];
  pincers: ArthropodPincerJoint[];
  metasomaSegments: THREE.Group[];
  bodySegments: ArthropodSegmentJoint[];
  carriedLeafProp?: THREE.Group;
  silkThreadMesh?: THREE.Mesh;
  outlineMeshes: THREE.Mesh[];
  jointMarkers: THREE.Mesh[];
  detailMeshes: THREE.Object3D[];
  /** Visual bounding radius in rig-local space (before real-scale multiplier) */
  previewRadius: number;
  /** Natural standing clearance from ventral feet to bodyRoot origin in rig-local space */
  standingHeight: number;
  /** Scale factor converting local rig units (~0.55m comfortable modeling space) into real relative meters */
  realScaleFactor: number;
}

export interface ArthropodEvaluationOptions {
  animation?: ArthropodAnimationId;
  behavior?: ArthropodBehaviorId;
  surface?: ArthropodSurfaceId;
  environmentProp?: ArthropodEnvironmentPropId;
  applySurfaceTransform?: boolean;
  /** Optional world-space prey target for mantis strike demo */
  preyLocalTarget?: THREE.Vector3 | null;
  /** Whether a cinematic demo is driving the rig (prevents autonomous behavior from interfering) */
  cinematicOverride?: boolean;
}

export interface ArthropodRigHandle {
  group: THREE.Group;
  config: ArthropodConfig;
  speciesDef: ArthropodSpeciesDefinition;
  structure: ArthropodRigStructure;
  materials: ArthropodMaterialSet;
  evaluateAtTime: (timeSec: number, opts?: ArthropodEvaluationOptions) => void;
  setOutline: (enabled: boolean) => void;
  setJointMarkersVisible: (visible: boolean) => void;
  applyCameraDistanceLod: (cameraDistance: number) => void;
  getHeadWorldPosition: (out: THREE.Vector3) => THREE.Vector3;
  getBodyWorldCenter: (out: THREE.Vector3) => THREE.Vector3;
  dispose: () => void;
}

const SHARED_JOINT_MARKER_GEO = new THREE.SphereGeometry(0.018, 6, 5);
const SHARED_JOINT_MARKER_MAT = new THREE.MeshBasicMaterial({
  color: 0xff6600,
  depthTest: false,
  transparent: true,
  opacity: 0.9,
});

export function addToonMeshWithOutline(
  parent: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  inkMaterial: THREE.Material,
  outlineMeshes: THREE.Mesh[],
  options?: {
    position?: [number, number, number];
    rotation?: [number, number, number];
    scale?: [number, number, number];
    outlineScale?: number;
    skipOutline?: boolean;
    castShadow?: boolean;
    isDetail?: boolean;
    detailMeshes?: THREE.Object3D[];
  }
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  if (options?.position) mesh.position.set(...options.position);
  if (options?.rotation) mesh.rotation.set(...options.rotation);
  if (options?.scale) mesh.scale.set(...options.scale);
  if (options?.castShadow) mesh.castShadow = true;
  parent.add(mesh);

  if (options?.isDetail && options?.detailMeshes) {
    options.detailMeshes.push(mesh);
  }

  if (!options?.skipOutline) {
    const out = new THREE.Mesh(geometry, inkMaterial);
    const s = options?.outlineScale ?? 1.055;
    out.scale.setScalar(s);
    mesh.add(out);
    outlineMeshes.push(out);
  }
  return mesh;
}

export function attachJointMarker(
  pivot: THREE.Object3D,
  jointMarkers: THREE.Mesh[],
  scale = 1
): THREE.Mesh {
  const m = new THREE.Mesh(SHARED_JOINT_MARKER_GEO, SHARED_JOINT_MARKER_MAT);
  m.scale.setScalar(scale);
  m.visible = false;
  m.renderOrder = 10;
  pivot.add(m);
  jointMarkers.push(m);
  return m;
}
