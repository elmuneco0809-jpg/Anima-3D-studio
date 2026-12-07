/**
 * VeterinaryTypes.ts
 * Shared anatomical rig interfaces and reusable procedural geometry helpers
 * used across Canine, Feline, Equine, Ruminant, and Avian builders.
 */

import * as THREE from 'three';
import type { VeterinarySpeciesId } from './VeterinaryAnatomyConfig';

export interface LimbJointChain {
  upper: THREE.Group; // Shoulder or Hip
  mid: THREE.Group; // Elbow or Stifle/Knee
  lower: THREE.Group; // Carpus or Tarsus/Hock
  distal: THREE.Group; // Fetlock/Paw/Hoof/Ankle
}

export interface WingJointChain {
  shoulder: THREE.Group;
  elbow: THREE.Group;
  wrist: THREE.Group;
}

export interface VeterinaryJointHierarchy {
  rootPivot: THREE.Group; // Pelvis/center-of-mass anchor
  spineFrontPivot: THREE.Group; // Thoracic spine
  neckPivot: THREE.Group;
  headPivot: THREE.Group;
  jawPivot: THREE.Group;
  tailSegments: THREE.Group[];
  frontLeft?: LimbJointChain;
  frontRight?: LimbJointChain;
  backLeft: LimbJointChain;
  backRight: LimbJointChain;
  leftWing?: WingJointChain;
  rightWing?: WingJointChain;
  /** Base Y height of rootPivot for locomotion bounce / jump offsets */
  baseRootY: number;
  /** Rest local rotations to preserve exact neutral poses */
  restRotations: Map<THREE.Object3D, THREE.Euler>;
}

export interface FlowTrack {
  curve: THREE.CatmullRomCurve3;
  instanced: THREE.InstancedMesh;
  count: number;
  baseScale: number;
}

export interface VeterinarySpeciesBuild {
  species: VeterinarySpeciesId;
  bodyRoot: THREE.Group;
  joints: VeterinaryJointHierarchy;
  /** Organ groups indexed by catalog organId for instant O(1) visibility, isolation, highlight & exploded offset */
  organGroups: Record<string, THREE.Group[]>;
  /** Outer shell groups for skin, coat/plumage, and adipose layers */
  skinGroups: THREE.Group[];
  coatGroups: THREE.Group[];
  adiposeGroups: THREE.Group[];
  /** Animatable physiological targets */
  heartGroup: THREE.Group;
  lungsGroup: THREE.Group;
  diaphragmGroup?: THREE.Group;
  airSacsGroups?: THREE.Group[];
  gizzardGroup?: THREE.Group;
  rumenGroup?: THREE.Group;
  activeMuscleMeshes: THREE.Mesh[];
  /** Instanced educational particle flows */
  arterialFlow: FlowTrack;
  venousFlow: FlowTrack;
  digestiveFlow: FlowTrack;
  fermentationFlow?: FlowTrack;
  ruminationFlow?: FlowTrack;
  respiratoryFlow?: FlowTrack;
  nervousFlow: FlowTrack;
  urinaryFlow: FlowTrack;
  /** Physical bounds for camera framing & cutaway calibration */
  heightMeters: number;
  bodyLengthMeters: number;
  bodyWidthMeters: number;
  disposables: THREE.BufferGeometry[];
}

export function registerOrganGroup(
  map: Record<string, THREE.Group[]>,
  organId: string,
  group: THREE.Group,
) {
  group.userData.organId = organId;
  group.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      obj.userData.organId = organId;
    }
  });
  if (!map[organId]) map[organId] = [];
  map[organId].push(group);
}

export function addPartMesh(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  pos: [number, number, number],
  rot?: [number, number, number],
  scale?: [number, number, number],
  disposables?: THREE.BufferGeometry[],
): THREE.Mesh {
  if (disposables) disposables.push(geo);
  const m = new THREE.Mesh(geo, mat);
  m.position.set(pos[0], pos[1], pos[2]);
  if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
  if (scale) m.scale.set(scale[0], scale[1], scale[2]);
  m.castShadow = false;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

export function createTubeAlongPoints(
  points: [number, number, number][],
  radius: number,
  tubularSegments: number,
  radialSegments: number,
  mat: THREE.Material,
  disposables: THREE.BufferGeometry[],
): { mesh: THREE.Mesh; curve: THREE.CatmullRomCurve3 } {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
  const geo = new THREE.TubeGeometry(curve, tubularSegments, radius, radialSegments, false);
  disposables.push(geo);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return { mesh, curve };
}

export function createFlowTrack(
  points: [number, number, number][],
  count: number,
  particleRadius: number,
  mat: THREE.Material,
  parent: THREE.Object3D,
  disposables: THREE.BufferGeometry[],
): FlowTrack {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
  const geo = new THREE.SphereGeometry(particleRadius, 8, 6);
  disposables.push(geo);
  const instanced = new THREE.InstancedMesh(geo, mat, Math.max(1, count));
  instanced.frustumCulled = false;
  // Initialize safely at curve start so Box3 stays tight
  const p0 = curve.getPoint(0);
  const dummy = new THREE.Object3D();
  dummy.position.copy(p0);
  dummy.updateMatrix();
  for (let i = 0; i < Math.max(1, count); i++) {
    instanced.setMatrixAt(i, dummy.matrix);
  }
  instanced.instanceMatrix.needsUpdate = true;
  parent.add(instanced);
  return {
    curve,
    instanced,
    count: Math.max(1, count),
    baseScale: 1,
  };
}

/**
 * Builds a smooth sculpted organic four-chamber heart scaled to `size` (meters).
 * Placed with cranial base up/forward and apex pointing ventro-caudally/left.
 */
export function buildSculptedAnimalHeart(
  size: number,
  heartMat: THREE.Material,
  arteryMat: THREE.Material,
  veinMat: THREE.Material,
  disposables: THREE.BufferGeometry[],
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'animal_heart';

  // Smooth sculpted left & right ventricles via LatheGeometry
  const pts = [
    new THREE.Vector2(0.001, -size * 0.62),
    new THREE.Vector2(size * 0.24, -size * 0.45),
    new THREE.Vector2(size * 0.44, -size * 0.14),
    new THREE.Vector2(size * 0.5, size * 0.22),
    new THREE.Vector2(size * 0.36, size * 0.44),
    new THREE.Vector2(0.001, size * 0.48),
  ];
  const ventGeo = new THREE.LatheGeometry(pts, 18);
  disposables.push(ventGeo);
  const vent = new THREE.Mesh(ventGeo, heartMat);
  vent.scale.set(0.92, 1.0, 1.08);
  vent.rotation.set(0.28, 0, 0.12);
  group.add(vent);

  // Left & Right Atria
  const atriumGeo = new THREE.SphereGeometry(size * 0.28, 14, 10);
  disposables.push(atriumGeo);
  const leftAtrium = new THREE.Mesh(atriumGeo, heartMat);
  leftAtrium.position.set(size * 0.18, size * 0.34, -size * 0.1);
  group.add(leftAtrium);

  const rightAtrium = new THREE.Mesh(atriumGeo, veinMat);
  rightAtrium.scale.set(0.92, 0.85, 0.92);
  rightAtrium.position.set(-size * 0.22, size * 0.34, size * 0.12);
  group.add(rightAtrium);

  // Aortic arch stub
  const arch = createTubeAlongPoints(
    [
      [0, size * 0.3, 0],
      [0, size * 0.68, size * 0.08],
      [0, size * 0.72, -size * 0.35],
    ],
    size * 0.11,
    12,
    8,
    arteryMat,
    disposables,
  );
  group.add(arch.mesh);

  // Pulmonary trunk stub
  const pulm = createTubeAlongPoints(
    [
      [-size * 0.12, size * 0.26, size * 0.12],
      [-size * 0.04, size * 0.56, size * 0.16],
      [size * 0.14, size * 0.54, -size * 0.12],
    ],
    size * 0.095,
    10,
    8,
    veinMat,
    disposables,
  );
  group.add(pulm.mesh);

  return group;
}

/**
 * Records initial rest Euler rotations for all joint groups so deterministic
 * animation evaluation always starts cleanly from the neutral anatomical pose.
 */
export function snapshotRestRotations(joints: VeterinaryJointHierarchy) {
  const all: (THREE.Object3D | undefined)[] = [
    joints.rootPivot,
    joints.spineFrontPivot,
    joints.neckPivot,
    joints.headPivot,
    joints.jawPivot,
    ...joints.tailSegments,
  ];
  const pushLimb = (limb?: LimbJointChain) => {
    if (!limb) return;
    all.push(limb.upper, limb.mid, limb.lower, limb.distal);
  };
  pushLimb(joints.frontLeft);
  pushLimb(joints.frontRight);
  pushLimb(joints.backLeft);
  pushLimb(joints.backRight);
  if (joints.leftWing) all.push(joints.leftWing.shoulder, joints.leftWing.elbow, joints.leftWing.wrist);
  if (joints.rightWing) all.push(joints.rightWing.shoulder, joints.rightWing.elbow, joints.rightWing.wrist);

  for (const obj of all) {
    if (obj) {
      joints.restRotations.set(obj, obj.rotation.clone());
    }
  }
}
