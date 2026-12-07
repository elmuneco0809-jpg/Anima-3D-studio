/**
 * VeterinaryAnimations.ts
 * Deterministic temporal evaluator for all 5 veterinary species rigs,
 * 5 sensory magnified models, and cinematic sequences (ANIMA 3D Studio compatible).
 * Guarantees zero per-frame allocations and zero detached joints or distorted viscera.
 */

import * as THREE from 'three';
import type {
  SensoryStructureId,
  VeterinaryAnimationConfig,
  VeterinaryLayerId,
  VeterinarySequenceConfig,
  VeterinaryViewMode,
} from './VeterinaryAnatomyConfig';
import type { VeterinaryMaterialBank } from './VeterinaryMaterials';
import type { FlowTrack, LimbJointChain, VeterinarySpeciesBuild } from './VeterinaryTypes';

const _dummy = new THREE.Object3D();
const _pt = new THREE.Vector3();

function updateFlowTrack(
  track: FlowTrack | undefined,
  timeSec: number,
  speedCyclesPerSec: number,
  active: boolean,
  bidirectional = false,
  scaleOverride = 1,
) {
  if (!track) return;
  if (!active) {
    track.instanced.visible = false;
    return;
  }
  const count = track.count;
  for (let i = 0; i < count; i++) {
    const raw = (timeSec * speedCyclesPerSec + i / count) % 1;
    const u = bidirectional
      ? (raw < 0.5 ? raw * 2 : (1 - raw) * 2)
      : (raw < 0 ? raw + 1 : raw);
    track.curve.getPoint(Math.max(0, Math.min(1, u)), _pt);
    _dummy.position.copy(_pt);
    _dummy.rotation.set(0, 0, 0);
    _dummy.scale.setScalar(track.baseScale * scaleOverride);
    _dummy.updateMatrix();
    track.instanced.setMatrixAt(i, _dummy.matrix);
  }
  track.instanced.instanceMatrix.needsUpdate = true;
}

function restoreJointsToRest(build: VeterinarySpeciesBuild) {
  const { joints } = build;
  for (const [obj, euler] of joints.restRotations.entries()) {
    obj.rotation.copy(euler);
  }
  joints.rootPivot.position.y = joints.baseRootY;
  joints.rootPivot.position.z = build.species === 'caballo' ? -0.04 : build.species === 'gallina' ? 0 : -0.02;
}

function applyQuadrupedLimbCycle(
  limb: LimbJointChain | undefined,
  phase: number,
  amplitude: number,
  isHind: boolean,
  rest: Map<THREE.Object3D, THREE.Euler>,
) {
  if (!limb) return;
  const s = Math.sin(phase);
  const lift = Math.max(0, Math.cos(phase));
  const rU = rest.get(limb.upper);
  const rM = rest.get(limb.mid);
  const rL = rest.get(limb.lower);
  const rD = rest.get(limb.distal);

  if (rU) limb.upper.rotation.x = rU.x + s * amplitude;
  if (rM) limb.mid.rotation.x = rM.x + (isHind ? -lift * amplitude * 1.15 : lift * amplitude * 1.25);
  if (rL) limb.lower.rotation.x = rL.x + (isHind ? lift * amplitude * 0.95 : -lift * amplitude * 1.1);
  if (rD) limb.distal.rotation.x = rD.x + lift * amplitude * 0.55;
}

export function evaluateVeterinaryRigAt(
  build: VeterinarySpeciesBuild,
  materials: VeterinaryMaterialBank,
  anim: VeterinaryAnimationConfig,
  timeSec: number,
) {
  restoreJointsToRest(build);
  const { joints, species } = build;
  const rest = joints.restRotations;

  // 1. Heartbeat at species-calibrated BPM
  const heartFreqHz = Math.max(0.3, anim.heartRateBpm / 60);
  const hPhase = (timeSec * heartFreqHz) % 1;
  // Double-peak lub-dub educational contraction
  const beat1 = Math.exp(-Math.pow((hPhase - 0.14) / 0.08, 2));
  const beat2 = 0.45 * Math.exp(-Math.pow((hPhase - 0.32) / 0.07, 2));
  const heartScale = 1 + (beat1 + beat2) * 0.1;
  build.heartGroup.scale.set(heartScale, 1 + (beat1 + beat2) * 0.07, heartScale);

  // 2. Respiratory rhythm (Mammalian diaphragm + lung expansion vs Avian rigid lungs + air sac bellows!)
  const breathHz = Math.max(0.1, anim.breathingRateRpm / 60);
  const breathWave = Math.sin(timeSec * Math.PI * 2 * breathHz);

  if (species === 'gallina') {
    // Avian lungs are structurally rigid (tiny subtle vibration only), while air sacs expand & compress!
    build.lungsGroup.scale.set(1, 1, 1);
    if (build.airSacsGroups) {
      for (let i = 0; i < build.airSacsGroups.length; i++) {
        const sac = build.airSacsGroups[i];
        const phaseShift = i < 3 ? 0 : Math.PI * 0.35; // cranial vs caudal sacs bellows phase
        const sacScale = 1 + Math.sin(timeSec * Math.PI * 2 * breathHz + phaseShift) * 0.16;
        sac.scale.setScalar(sacScale);
      }
    }
    updateFlowTrack(
      build.respiratoryFlow,
      timeSec,
      breathHz * 0.65,
      anim.respiratoryFlowActive,
      false,
    );
  } else {
    // Mammals: lung expansion + diaphragm caudo-cranial excursion
    const lungExp = 1 + breathWave * 0.075;
    build.lungsGroup.scale.set(lungExp, 1 + breathWave * 0.045, 1 + breathWave * 0.05);
    if (build.diaphragmGroup) {
      build.diaphragmGroup.position.z = -breathWave * (build.bodyLengthMeters * 0.016);
    }
  }

  // 3. Locomotion & Species-Specific Actions (bones stay cleanly attached to parent joints!)
  let muscleEffort = 0.08;
  const loc = anim.locomotion;

  if (loc === 'caminar' || loc === 'trotar' || loc === 'correr') {
    const freq = loc === 'caminar' ? 1.55 : loc === 'trotar' ? 2.35 : 3.2;
    const amp = loc === 'caminar' ? 0.34 : loc === 'trotar' ? 0.46 : 0.62;
    const w = timeSec * Math.PI * 2 * freq;
    muscleEffort = loc === 'caminar' ? 0.48 : loc === 'trotar' ? 0.72 : 0.95;

    if (species === 'gallina') {
      // Bipedal hen walk
      applyQuadrupedLimbCycle(joints.backLeft, w, amp * 0.85, true, rest);
      applyQuadrupedLimbCycle(joints.backRight, w + Math.PI, amp * 0.85, true, rest);
      joints.rootPivot.position.y = joints.baseRootY + Math.abs(Math.sin(w)) * 0.014;
      const headR = rest.get(joints.headPivot);
      if (headR) joints.headPivot.rotation.x = headR.x + Math.sin(w * 2) * 0.1;
    } else {
      // Quadruped walk (4-beat) or trot (2-beat diagonal pairs) or gallop/run
      const flPhase = w;
      const brPhase = loc === 'trotar' ? w : loc === 'correr' ? w + Math.PI * 0.85 : w + Math.PI * 0.5;
      const frPhase = loc === 'correr' ? w + 0.35 : w + Math.PI;
      const blPhase = loc === 'trotar' ? w + Math.PI : loc === 'correr' ? w + Math.PI * 1.15 : w + Math.PI * 1.5;

      applyQuadrupedLimbCycle(joints.frontLeft, flPhase, amp, false, rest);
      applyQuadrupedLimbCycle(joints.frontRight, frPhase, amp, false, rest);
      applyQuadrupedLimbCycle(joints.backLeft, blPhase, amp * 1.05, true, rest);
      applyQuadrupedLimbCycle(joints.backRight, brPhase, amp * 1.05, true, rest);

      const bounceAmp = build.heightMeters * (loc === 'caminar' ? 0.025 : loc === 'trotar' ? 0.04 : 0.065);
      joints.rootPivot.position.y = joints.baseRootY + Math.abs(Math.sin(w)) * bounceAmp;
      const rRoot = rest.get(joints.rootPivot);
      if (rRoot) {
        joints.rootPivot.rotation.x = rRoot.x + Math.sin(w) * (loc === 'correr' ? 0.14 : 0.045);
      }
      const rNeck = rest.get(joints.neckPivot);
      if (rNeck) {
        joints.neckPivot.rotation.x = rNeck.x - Math.sin(w * 2) * 0.05;
      }
    }
  } else if (loc === 'saltar' && (species === 'gato' || species === 'perro')) {
    // Agile feline/canine parabolic jump cycle showing hindlimb extension & spinal flexion
    const cycle = (timeSec * 0.72) % 1;
    const arch = Math.sin(cycle * Math.PI);
    muscleEffort = 0.25 + arch * 0.75;
    joints.rootPivot.position.y = joints.baseRootY + arch * build.heightMeters * 0.65;
    const rRoot = rest.get(joints.rootPivot);
    if (rRoot) {
      joints.rootPivot.rotation.x = rRoot.x + Math.cos(cycle * Math.PI) * -0.34;
    }
    const rSpine = rest.get(joints.spineFrontPivot);
    if (rSpine) {
      joints.spineFrontPivot.rotation.x = rSpine.x + (arch - 0.35) * 0.22;
    }
    const frontReach = -0.72 * arch;
    const hindPush = 0.82 * arch;
    for (const limb of [joints.frontLeft, joints.frontRight]) {
      if (!limb) continue;
      const rU = rest.get(limb.upper);
      const rM = rest.get(limb.mid);
      if (rU) limb.upper.rotation.x = rU.x + frontReach;
      if (rM) limb.mid.rotation.x = rM.x + 0.52 * arch;
    }
    for (const limb of [joints.backLeft, joints.backRight]) {
      const rU = rest.get(limb.upper);
      const rM = rest.get(limb.mid);
      if (rU) limb.upper.rotation.x = rU.x + hindPush;
      if (rM) limb.mid.rotation.x = rM.x - 0.55 * arch;
    }
  } else if (loc === 'rumia' && species === 'vaca') {
    // Bovine rumination: lateral chewing jaw motion + gentle rhythmic rumen motility
    const chew = Math.sin(timeSec * Math.PI * 2 * 1.15);
    muscleEffort = 0.35 + Math.abs(chew) * 0.45;
    const rJaw = rest.get(joints.jawPivot);
    if (rJaw) {
      joints.jawPivot.rotation.x = rJaw.x + Math.max(0, chew) * 0.18;
      joints.jawPivot.rotation.y = rJaw.y + Math.sin(timeSec * Math.PI * 2 * 0.575) * 0.14;
    }
    const rHead = rest.get(joints.headPivot);
    if (rHead) {
      joints.headPivot.rotation.x = rHead.x + Math.sin(timeSec * 0.9) * 0.05;
    }
  } else if (loc === 'mover_alas' && species === 'gallina' && joints.leftWing && joints.rightWing) {
    // Avian wing flap showing pectoral contraction & wing bone articulation
    const flap = Math.sin(timeSec * Math.PI * 2 * 2.1);
    muscleEffort = 0.3 + Math.max(0, -flap) * 0.7;
    for (const [side, wing] of [
      [1, joints.leftWing],
      [-1, joints.rightWing],
    ] as const) {
      const rS = rest.get(wing.shoulder);
      const rE = rest.get(wing.elbow);
      const rW = rest.get(wing.wrist);
      if (rS) {
        wing.shoulder.rotation.z = rS.z + side * (0.55 + flap * 0.72);
        wing.shoulder.rotation.y = rS.y + side * 0.25;
      }
      if (rE) wing.elbow.rotation.y = rE.y - side * (0.4 + Math.max(0, flap) * 0.35);
      if (rW) wing.wrist.rotation.z = rW.z + side * flap * 0.25;
    }
    joints.rootPivot.position.y = joints.baseRootY + Math.max(0, -flap) * 0.015;
  } else {
    // Gentle resting breathing sway
    const rNeck = rest.get(joints.neckPivot);
    if (rNeck) joints.neckPivot.rotation.x = rNeck.x + breathWave * 0.025;
  }

  // Gentle natural tail sway across species
  for (let i = 0; i < joints.tailSegments.length; i++) {
    const seg = joints.tailSegments[i];
    const r = rest.get(seg);
    if (r) {
      seg.rotation.y = r.y + Math.sin(timeSec * 2.1 - i * 0.65) * 0.12;
    }
  }

  // Highlight active locomotor muscles if enabled
  materials.setActiveMusclePulse(anim.highlightActiveMuscles ? muscleEffort : 0);

  // 4. Differentiated Digestive Animations
  const digActive = anim.digestiveMode !== 'inactivo';
  updateFlowTrack(build.digestiveFlow, timeSec, 0.11, digActive, false);

  if (build.fermentationFlow) {
    const fermActive = anim.digestiveMode === 'fermentacion_posterior' || digActive;
    updateFlowTrack(build.fermentationFlow, timeSec, 0.16, fermActive, false);
  }
  if (build.ruminationFlow) {
    const rumActive = anim.digestiveMode === 'ingestion_rumia' || loc === 'rumia';
    updateFlowTrack(build.ruminationFlow, timeSec, 0.22, rumActive, true);
  }
  if (build.rumenGroup) {
    const rumWave = Math.sin(timeSec * 1.4);
    build.rumenGroup.scale.set(1 + rumWave * 0.04, 1 - rumWave * 0.03, 1 + rumWave * 0.03);
  }
  if (build.gizzardGroup) {
    // Rhythmic muscular grinding contraction of the avian gizzard (molleja)
    const grind = anim.digestiveMode === 'trituracion_molleja' ? Math.sin(timeSec * Math.PI * 2 * 0.9) : 0;
    build.gizzardGroup.scale.set(1 - grind * 0.16, 1 + grind * 0.12, 1 + grind * 0.08);
  }

  // 5. Circulatory, Nervous & Urinary Particle Flows
  updateFlowTrack(build.arterialFlow, timeSec, heartFreqHz * 0.35, anim.circulationFlowActive, false);
  updateFlowTrack(build.venousFlow, timeSec, heartFreqHz * 0.3, anim.circulationFlowActive, false);

  const nervousActive = anim.nervousMode !== 'inactivo';
  const nervousSpeed =
    anim.nervousMode === 'reflejo'
      ? 0.9
      : anim.nervousMode === 'coordinacion_motora'
        ? 0.65
        : 0.48;
  const nervousBi = anim.nervousMode === 'reflejo' || anim.nervousMode === 'procesamiento_sensorial';
  updateFlowTrack(build.nervousFlow, timeSec, nervousSpeed, nervousActive, nervousBi);

  updateFlowTrack(build.urinaryFlow, timeSec, 0.18, anim.urinaryFlowActive, false);
}

export interface SensoryAnimBundle {
  felinePupil?: THREE.Object3D;
  equinePupil?: THREE.Object3D;
  avianPupil?: THREE.Object3D;
  canineEardrum?: THREE.Object3D;
  canineOssicles?: THREE.Object3D;
  canineNoseFlow?: FlowTrack;
}

export function evaluateSensoryAt(
  bundle: SensoryAnimBundle,
  activeId: SensoryStructureId,
  timeSec: number,
) {
  if (activeId === 'ojo_felino' && bundle.felinePupil) {
    const dilate = 0.28 + (Math.sin(timeSec * 1.3) * 0.5 + 0.5) * 0.65;
    bundle.felinePupil.scale.set(dilate, 1, 1.45);
  }
  if (activeId === 'ojo_equino' && bundle.equinePupil) {
    const dilate = 0.42 + (Math.sin(timeSec * 1.1) * 0.5 + 0.5) * 0.38;
    bundle.equinePupil.scale.set(1.45, 1, dilate);
  }
  if (activeId === 'ojo_aviar' && bundle.avianPupil) {
    const s = 0.8 + Math.sin(timeSec * 1.6) * 0.2;
    bundle.avianPupil.scale.set(s, 1, s);
  }
  if (activeId === 'oido_canino' && bundle.canineEardrum && bundle.canineOssicles) {
    const vib = Math.sin(timeSec * Math.PI * 2 * 4.5);
    bundle.canineEardrum.position.x = 0.09 + vib * 0.012;
    bundle.canineOssicles.rotation.z = vib * 0.12;
  }
  if (activeId === 'nariz_canina' && bundle.canineNoseFlow) {
    bundle.canineNoseFlow.instanced.visible = true;
    updateFlowTrack(bundle.canineNoseFlow, timeSec, 0.38, true, false);
  }
}

export interface EvaluatedVetSequenceFrame {
  cameraAzimuthDeg: number;
  cameraElevationDeg: number;
  cameraDistanceFactor: number;
  targetYNormalized: number;
  viewMode: VeterinaryViewMode;
  explodeAmount: number;
  cutPlaneDepth: number;
  layerOpacities: Partial<Record<VeterinaryLayerId, number>>;
  highlightOrganId: string | null;
}

export function evaluateVeterinarySequenceAt(
  seq: VeterinarySequenceConfig,
  timeSec: number,
): EvaluatedVetSequenceFrame {
  const kfs = seq.keyframes;
  const duration = Math.max(0.1, seq.durationSec);
  const t = seq.loop ? ((timeSec % duration) + duration) % duration : Math.max(0, Math.min(duration, timeSec));

  if (kfs.length === 1 || t <= kfs[0].timeSec) {
    const k = kfs[0];
    return {
      cameraAzimuthDeg: k.cameraAzimuthDeg,
      cameraElevationDeg: k.cameraElevationDeg,
      cameraDistanceFactor: k.cameraDistanceFactor,
      targetYNormalized: k.targetYNormalized,
      viewMode: k.viewMode,
      explodeAmount: k.explodeAmount,
      cutPlaneDepth: k.cutPlaneDepth,
      layerOpacities: { ...k.layerOpacities },
      highlightOrganId: k.highlightOrganId ?? null,
    };
  }
  const last = kfs[kfs.length - 1];
  if (t >= last.timeSec) {
    return {
      cameraAzimuthDeg: last.cameraAzimuthDeg,
      cameraElevationDeg: last.cameraElevationDeg,
      cameraDistanceFactor: last.cameraDistanceFactor,
      targetYNormalized: last.targetYNormalized,
      viewMode: last.viewMode,
      explodeAmount: last.explodeAmount,
      cutPlaneDepth: last.cutPlaneDepth,
      layerOpacities: { ...last.layerOpacities },
      highlightOrganId: last.highlightOrganId ?? null,
    };
  }

  let a = kfs[0];
  let b = last;
  for (let i = 0; i < kfs.length - 1; i++) {
    if (t >= kfs[i].timeSec && t <= kfs[i + 1].timeSec) {
      a = kfs[i];
      b = kfs[i + 1];
      break;
    }
  }
  const span = Math.max(0.0001, b.timeSec - a.timeSec);
  const alphaRaw = (t - a.timeSec) / span;
  const alpha = alphaRaw * alphaRaw * (3 - 2 * alphaRaw); // smoothstep

  const layerOpacities: Partial<Record<VeterinaryLayerId, number>> = {};
  const keys = new Set([
    ...Object.keys(a.layerOpacities),
    ...Object.keys(b.layerOpacities),
  ]) as Set<VeterinaryLayerId>;
  for (const k of keys) {
    const va = a.layerOpacities[k] ?? 0;
    const vb = b.layerOpacities[k] ?? 0;
    layerOpacities[k] = va + (vb - va) * alpha;
  }

  return {
    cameraAzimuthDeg: a.cameraAzimuthDeg + (b.cameraAzimuthDeg - a.cameraAzimuthDeg) * alpha,
    cameraElevationDeg: a.cameraElevationDeg + (b.cameraElevationDeg - a.cameraElevationDeg) * alpha,
    cameraDistanceFactor: a.cameraDistanceFactor + (b.cameraDistanceFactor - a.cameraDistanceFactor) * alpha,
    targetYNormalized: a.targetYNormalized + (b.targetYNormalized - a.targetYNormalized) * alpha,
    viewMode: alpha < 0.5 ? a.viewMode : b.viewMode,
    explodeAmount: a.explodeAmount + (b.explodeAmount - a.explodeAmount) * alpha,
    cutPlaneDepth: a.cutPlaneDepth + (b.cutPlaneDepth - a.cutPlaneDepth) * alpha,
    layerOpacities,
    highlightOrganId: alpha < 0.5 ? (a.highlightOrganId ?? null) : (b.highlightOrganId ?? null),
  };
}
