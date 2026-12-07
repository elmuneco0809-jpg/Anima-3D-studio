/**
 * PEDRO 3D STUDIO — Human Locomotion Engine 2.0
 * Zero-allocation Joint & Foot Contact Debug Visualizer
 *
 * Displays articulated skeleton joint markers (pelvis, hips, knees, ankles,
 * spine, head) and color-coded foot ground-contact discs:
 *   - Emerald green: locked flat stance contact
 *   - Amber: heel-strike / toe-off roll transition
 *   - Sky cyan: airborne / swing phase
 */

import * as THREE from 'three';
import type { GaitContactPhase, HumanLocomotionFrame } from './HumanLocomotionSolver';

export interface LocomotionDebugVisualizerHandle {
  group: THREE.Group;
  update: (
    frame: HumanLocomotionFrame,
    showJoints: boolean,
    showContacts: boolean,
    worldOffsetX?: number
  ) => void;
  dispose: () => void;
}

const COLOR_STANCE = new THREE.Color('#10b981');
const COLOR_ROLL = new THREE.Color('#f59e0b');
const COLOR_SWING = new THREE.Color('#0ea5e9');

function pickContactColor(phase: GaitContactPhase, grounded: boolean): THREE.Color {
  if (!grounded || phase === 'swing' || phase === 'airborne') return COLOR_SWING;
  if (phase === 'heel_strike' || phase === 'toe_off' || phase === 'terminal_stance') {
    return COLOR_ROLL;
  }
  return COLOR_STANCE;
}

export function createLocomotionDebugVisualizer(): LocomotionDebugVisualizerHandle {
  const group = new THREE.Group();
  group.name = 'locomotion_debug_visualizer';

  const jointsGroup = new THREE.Group();
  jointsGroup.name = 'debug_joints';
  const contactsGroup = new THREE.Group();
  contactsGroup.name = 'debug_contacts';
  group.add(jointsGroup, contactsGroup);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // Joint spheres (pelvis, hipL, kneeL, ankleL, hipR, kneeR, ankleR, spineTop)
  const jointGeo = trackGeo(new THREE.SphereGeometry(0.028, 12, 10));
  const pelvisMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#ea580c',
      depthTest: false,
      transparent: true,
      opacity: 0.92,
    })
  );
  const legJointMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#0284c7',
      depthTest: false,
      transparent: true,
      opacity: 0.92,
    })
  );

  const makeMarker = (mat: THREE.Material, scale = 1): THREE.Mesh => {
    const m = new THREE.Mesh(jointGeo, mat);
    m.scale.setScalar(scale);
    m.renderOrder = 15;
    jointsGroup.add(m);
    return m;
  };

  const mPelvis = makeMarker(pelvisMat, 1.25);
  const mHipL = makeMarker(legJointMat, 1.0);
  const mKneeL = makeMarker(legJointMat, 1.05);
  const mAnkleL = makeMarker(legJointMat, 0.92);
  const mHipR = makeMarker(legJointMat, 1.0);
  const mKneeR = makeMarker(legJointMat, 1.05);
  const mAnkleR = makeMarker(legJointMat, 0.92);

  // Skeleton stick lines (7 segments = 14 vertices, updated in place with zero allocations)
  const linePositions = new Float32Array(14 * 3);
  const lineGeo = trackGeo(new THREE.BufferGeometry());
  lineGeo.setAttribute('position', new THREE.BufferAttribute(linePositions, 3));
  const lineMat = trackMat(
    new THREE.LineBasicMaterial({
      color: '#0369a1',
      depthTest: false,
      transparent: true,
      opacity: 0.88,
    })
  );
  const boneLines = new THREE.LineSegments(lineGeo, lineMat);
  boneLines.renderOrder = 14;
  jointsGroup.add(boneLines);

  // Foot contact rings (left & right)
  const ringGeo = trackGeo(new THREE.RingGeometry(0.055, 0.095, 24));
  ringGeo.rotateX(-Math.PI / 2);
  const discGeo = trackGeo(new THREE.CircleGeometry(0.048, 20));
  discGeo.rotateX(-Math.PI / 2);

  const matRingL = trackMat(
    new THREE.MeshBasicMaterial({
      color: COLOR_STANCE.clone(),
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    })
  );
  const matRingR = trackMat(
    new THREE.MeshBasicMaterial({
      color: COLOR_STANCE.clone(),
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    })
  );

  const contactL = new THREE.Group();
  contactL.add(new THREE.Mesh(ringGeo, matRingL), new THREE.Mesh(discGeo, matRingL));
  const contactR = new THREE.Group();
  contactR.add(new THREE.Mesh(ringGeo, matRingR), new THREE.Mesh(discGeo, matRingR));
  contactsGroup.add(contactL, contactR);

  // Scratch vectors
  const pPelvis = new THREE.Vector3();
  const pHipL = new THREE.Vector3();
  const pKneeL = new THREE.Vector3();
  const pAnkleL = new THREE.Vector3();
  const pHipR = new THREE.Vector3();
  const pKneeR = new THREE.Vector3();
  const pAnkleR = new THREE.Vector3();

  const toWorld = (
    out: THREE.Vector3,
    local: { x: number; y: number; z: number },
    rootPos: { x: number; y: number; z: number },
    cosY: number,
    sinY: number,
    offsetX: number
  ) => {
    out.set(
      rootPos.x + offsetX + local.x * cosY + local.z * sinY,
      rootPos.y + local.y,
      rootPos.z - local.x * sinY + local.z * cosY
    );
  };

  const writeSeg = (idx: number, a: THREE.Vector3, b: THREE.Vector3) => {
    const o = idx * 6;
    linePositions[o] = a.x;
    linePositions[o + 1] = a.y;
    linePositions[o + 2] = a.z;
    linePositions[o + 3] = b.x;
    linePositions[o + 4] = b.y;
    linePositions[o + 5] = b.z;
  };

  const update = (
    frame: HumanLocomotionFrame,
    showJoints: boolean,
    showContacts: boolean,
    worldOffsetX = 0
  ) => {
    jointsGroup.visible = showJoints;
    contactsGroup.visible = showContacts;
    if (!showJoints && !showContacts) return;

    const cosY = Math.cos(frame.rootYaw);
    const sinY = Math.sin(frame.rootYaw);

    if (showJoints) {
      toWorld(pPelvis, frame.pelvisLocalPos, frame.rootPos, cosY, sinY, worldOffsetX);
      toWorld(pHipL, frame.leftLeg.hipLocal, frame.rootPos, cosY, sinY, worldOffsetX);
      toWorld(pKneeL, frame.leftLeg.kneeLocal, frame.rootPos, cosY, sinY, worldOffsetX);
      toWorld(pAnkleL, frame.leftLeg.ankleLocal, frame.rootPos, cosY, sinY, worldOffsetX);
      toWorld(pHipR, frame.rightLeg.hipLocal, frame.rootPos, cosY, sinY, worldOffsetX);
      toWorld(pKneeR, frame.rightLeg.kneeLocal, frame.rootPos, cosY, sinY, worldOffsetX);
      toWorld(pAnkleR, frame.rightLeg.ankleLocal, frame.rootPos, cosY, sinY, worldOffsetX);

      mPelvis.position.copy(pPelvis);
      mHipL.position.copy(pHipL);
      mKneeL.position.copy(pKneeL);
      mAnkleL.position.copy(pAnkleL);
      mHipR.position.copy(pHipR);
      mKneeR.position.copy(pKneeR);
      mAnkleR.position.copy(pAnkleR);

      writeSeg(0, pPelvis, pHipL);
      writeSeg(1, pHipL, pKneeL);
      writeSeg(2, pKneeL, pAnkleL);
      writeSeg(3, pPelvis, pHipR);
      writeSeg(4, pHipR, pKneeR);
      writeSeg(5, pKneeR, pAnkleR);
      writeSeg(6, pHipL, pHipR);

      (lineGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }

    if (showContacts) {
      const l = frame.leftLeg;
      const r = frame.rightLeg;

      contactL.position.set(
        l.footContactWorld.x + worldOffsetX,
        l.groundY + 0.012,
        l.footContactWorld.z
      );
      matRingL.color.copy(pickContactColor(l.contactPhase, l.isGrounded));
      matRingL.opacity = l.isGrounded ? 0.92 : 0.45;
      contactL.scale.setScalar(l.isGrounded ? 1.08 : 0.72);

      contactR.position.set(
        r.footContactWorld.x + worldOffsetX,
        r.groundY + 0.012,
        r.footContactWorld.z
      );
      matRingR.color.copy(pickContactColor(r.contactPhase, r.isGrounded));
      matRingR.opacity = r.isGrounded ? 0.92 : 0.45;
      contactR.scale.setScalar(r.isGrounded ? 1.08 : 0.72);
    }
  };

  return {
    group,
    update,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
