/**
 * AnatomyAnimations.ts
 * Deterministic, frame-rate-independent evaluator for skeletal/muscular poses,
 * physiological organ animations (heart, lungs, digestive, nervous, urinary, magnified),
 * and documentary/cinematic timeline sequences at any timestamp `timeSec`.
 */

import * as THREE from 'three';
import type {
  AnatomyAnimationConfig,
  AnatomyCameraPresetId,
  AnatomyLayerId,
  AnatomySequenceConfig,
  AnatomyViewMode,
} from './AnatomyConfig';
import type { SkeletonJointRig } from './SkeletalSystem';
import type { MuscleDeformTargets } from './MuscularSystem';
import type { DigestiveSystemBuild } from './DigestiveSystem';
import type { RespiratorySystemBuild } from './RespiratorySystem';
import type { CirculatorySystemBuild } from './CirculatorySystem';
import type { NervousSystemBuild } from './NervousSystem';
import type { UrinarySystemBuild } from './UrinarySystem';

// Pre-allocated scratch objects (zero per-frame heap allocations)
const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3(1, 1, 1);

export interface AnatomyRigAnimationTargets {
  joints: SkeletonJointRig;
  muscles: MuscleDeformTargets;
  digestive: DigestiveSystemBuild;
  respiratory: RespiratorySystemBuild;
  circulatory: CirculatorySystemBuild;
  nervous: NervousSystemBuild;
  urinary: UrinarySystemBuild;
}

export interface EvaluatedAnatomySequenceFrame {
  timeSec: number;
  normalizedProgress: number;
  activeKeyframeLabel: string;
  cameraPreset: AnatomyCameraPresetId;
  cameraAzimuthDeg: number;
  cameraElevationDeg: number;
  cameraDistanceFactor: number;
  targetYNormalized: number;
  viewMode: AnatomyViewMode;
  explodeAmount: number;
  cutPlaneDepth: number;
  layerOpacities: Partial<Record<AnatomyLayerId, number>>;
  highlightOrganId: string | null;
}

function smoothstep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Evaluates a cinematic sequence at any exact timestamp `timeSec` deterministically.
 */
export function evaluateAnatomySequenceAt(
  sequence: AnatomySequenceConfig,
  rawTimeSec: number,
): EvaluatedAnatomySequenceFrame {
  const duration = Math.max(0.1, sequence.durationSec);
  const tWrapped = sequence.loop
    ? ((rawTimeSec % duration) + duration) % duration
    : Math.max(0, Math.min(duration, rawTimeSec));

  const kfs = sequence.keyframes;
  if (kfs.length === 1) {
    const only = kfs[0];
    return {
      timeSec: tWrapped,
      normalizedProgress: tWrapped / duration,
      activeKeyframeLabel: only.label,
      cameraPreset: only.cameraPreset,
      cameraAzimuthDeg: only.cameraAzimuthDeg,
      cameraElevationDeg: only.cameraElevationDeg,
      cameraDistanceFactor: only.cameraDistanceFactor,
      targetYNormalized: only.targetYNormalized,
      viewMode: only.viewMode,
      explodeAmount: only.explodeAmount,
      cutPlaneDepth: only.cutPlaneDepth,
      layerOpacities: { ...only.layerOpacities },
      highlightOrganId: only.highlightOrganId ?? null,
    };
  }

  let a = kfs[0];
  let b = kfs[kfs.length - 1];
  for (let i = 0; i < kfs.length - 1; i++) {
    if (tWrapped >= kfs[i].timeSec && tWrapped <= kfs[i + 1].timeSec) {
      a = kfs[i];
      b = kfs[i + 1];
      break;
    }
  }
  const span = Math.max(0.0001, b.timeSec - a.timeSec);
  const alpha = smoothstep((tWrapped - a.timeSec) / span);

  const layerKeys = new Set<AnatomyLayerId>([
    ...(Object.keys(a.layerOpacities) as AnatomyLayerId[]),
    ...(Object.keys(b.layerOpacities) as AnatomyLayerId[]),
  ]);
  const layerOpacities: Partial<Record<AnatomyLayerId, number>> = {};
  for (const key of layerKeys) {
    const oa = a.layerOpacities[key] ?? 0;
    const ob = b.layerOpacities[key] ?? oa;
    layerOpacities[key] = lerp(oa, ob, alpha);
  }

  return {
    timeSec: tWrapped,
    normalizedProgress: tWrapped / duration,
    activeKeyframeLabel: alpha < 0.5 ? a.label : b.label,
    cameraPreset: alpha < 0.5 ? a.cameraPreset : b.cameraPreset,
    cameraAzimuthDeg: lerp(a.cameraAzimuthDeg, b.cameraAzimuthDeg, alpha),
    cameraElevationDeg: lerp(a.cameraElevationDeg, b.cameraElevationDeg, alpha),
    cameraDistanceFactor: lerp(a.cameraDistanceFactor, b.cameraDistanceFactor, alpha),
    targetYNormalized: lerp(a.targetYNormalized, b.targetYNormalized, alpha),
    viewMode: alpha < 0.5 ? a.viewMode : b.viewMode,
    explodeAmount: lerp(a.explodeAmount, b.explodeAmount, alpha),
    cutPlaneDepth: lerp(a.cutPlaneDepth, b.cutPlaneDepth, alpha),
    layerOpacities,
    highlightOrganId: alpha < 0.5 ? (a.highlightOrganId ?? null) : (b.highlightOrganId ?? null),
  };
}

function resetJoints(j: SkeletonJointRig) {
  j.pelvisPivot.position.set(0, 0.91, 0);
  j.pelvisPivot.rotation.set(0, 0, 0);
  j.lumbarPivot.rotation.set(0, 0, 0);
  j.thoraxPivot.rotation.set(0, 0, 0);
  j.ribCageGroup.scale.set(1, 1, 1);
  j.neckPivot.rotation.set(0, 0, 0);
  j.headPivot.rotation.set(0, 0, 0);
  j.jawPivot.rotation.set(0, 0, 0);

  j.leftShoulder.rotation.set(0, 0, 0);
  j.leftElbow.rotation.set(0, 0, 0);
  j.leftWrist.rotation.set(0, 0, 0);
  j.rightShoulder.rotation.set(0, 0, 0);
  j.rightElbow.rotation.set(0, 0, 0);
  j.rightWrist.rotation.set(0, 0, 0);

  j.leftHip.rotation.set(0, 0, 0);
  j.leftKnee.rotation.set(0, 0, 0);
  j.leftAnkle.rotation.set(0, 0, 0);
  j.rightHip.rotation.set(0, 0, 0);
  j.rightKnee.rotation.set(0, 0, 0);
  j.rightAnkle.rotation.set(0, 0, 0);
}

function resetMuscles(m: MuscleDeformTargets) {
  m.leftBiceps.scale.set(1, 1, 1);
  m.rightBiceps.scale.set(1, 1, 1);
  m.leftTriceps.scale.set(1, 1, 1);
  m.rightTriceps.scale.set(1, 1, 1);
  m.leftQuadriceps.scale.set(1, 1, 1);
  m.rightQuadriceps.scale.set(1, 1, 1);
  m.leftHamstrings.scale.set(1, 1, 1);
  m.rightHamstrings.scale.set(1, 1, 1);
  m.leftCalves.scale.set(1, 1, 1);
  m.rightCalves.scale.set(1, 1, 1);
  m.pectorals.scale.set(1, 1, 1);
  m.abdominals.scale.set(1, 1, 1);
}

function placeInstancedAlongCurves(
  mesh: THREE.InstancedMesh,
  curves: THREE.CatmullRomCurve3[],
  timeSec: number,
  speed: number,
  active: boolean,
  scaleFactor = 1,
  rangeStart = 0,
  rangeEnd = 1,
) {
  const count = mesh.count;
  if (!active || curves.length === 0) {
    mesh.visible = false;
    _scale.set(0.0001, 0.0001, 0.0001);
    _pos.set(0, 1.05, 0);
    _mat4.compose(_pos, _quat, _scale);
    for (let i = 0; i < count; i++) {
      mesh.setMatrixAt(i, _mat4);
    }
    mesh.instanceMatrix.needsUpdate = true;
    return;
  }
  mesh.visible = true;

  const span = Math.max(0.05, rangeEnd - rangeStart);
  for (let i = 0; i < count; i++) {
    const curve = curves[i % curves.length];
    const localIdx = Math.floor(i / curves.length);
    const perCurve = Math.max(1, Math.ceil(count / curves.length));
    const phase = ((timeSec * speed + localIdx / perCurve) % 1 + 1) % 1;
    const u = Math.max(0, Math.min(1, rangeStart + phase * span));
    curve.getPointAt(u, _pos);
    const pulse = scaleFactor * (0.85 + 0.25 * Math.sin(phase * Math.PI));
    _scale.set(pulse, pulse, pulse);
    _mat4.compose(_pos, _quat, _scale);
    mesh.setMatrixAt(i, _mat4);
  }
  mesh.instanceMatrix.needsUpdate = true;
}

/**
 * Evaluates all skeletal, muscular, and physiological organ animations deterministically at `timeSec`.
 */
export function evaluateAnatomyRigAt(
  targets: AnatomyRigAnimationTargets,
  anim: AnatomyAnimationConfig,
  timeSec: number,
  magnifiedVisible: boolean,
): void {
  const { joints, muscles, digestive, respiratory, circulatory, nervous, urinary } = targets;
  resetJoints(joints);
  resetMuscles(muscles);

  // ---------------- 1. BREATHING CYCLE ----------------
  const effectiveRpm =
    anim.posture === 'respiracion_acelerada'
      ? Math.max(22, anim.breathingRateRpm)
      : anim.posture === 'respiracion_lenta'
        ? Math.min(16, anim.breathingRateRpm)
        : anim.breathingRateRpm;
  const breathFreqHz = effectiveRpm / 60;
  const breathCycle = 0.5 - 0.5 * Math.cos(timeSec * Math.PI * 2 * breathFreqHz); // 0 exhaled -> 1 inhaled
  const breathAmp = anim.posture === 'respiracion_acelerada' ? 1.35 : 1.0;

  // Rib cage subtle expansion
  joints.ribCageGroup.scale.set(
    1 + breathCycle * 0.045 * breathAmp,
    1 + breathCycle * 0.025 * breathAmp,
    1 + breathCycle * 0.055 * breathAmp,
  );
  // Lungs expand on inspiration, diaphragm descends smoothly
  const lungXZ = 1 + breathCycle * 0.11 * breathAmp;
  const lungY = 1 + breathCycle * 0.08 * breathAmp;
  respiratory.leftLung.scale.set(lungXZ, lungY, lungXZ);
  respiratory.rightLung.scale.set(lungXZ, lungY, lungXZ);
  respiratory.diaphragm.position.y = 1.192 - breathCycle * 0.022 * breathAmp;
  respiratory.diaphragm.scale.y = 1 - breathCycle * 0.24 * breathAmp;

  // ---------------- 2. POSTURE & MUSCLE DEFORMATION ----------------
  if (anim.posture === 'reposo' || anim.posture === 'respiracion_lenta' || anim.posture === 'respiracion_acelerada') {
    const subtleSway = Math.sin(timeSec * 1.1) * 0.015;
    joints.thoraxPivot.rotation.x = -breathCycle * 0.025 * breathAmp;
    joints.headPivot.rotation.y = subtleSway;
    joints.leftShoulder.rotation.z = 0.06;
    joints.rightShoulder.rotation.z = -0.06;
    muscles.pectorals.scale.set(1 + breathCycle * 0.03, 1, 1 + breathCycle * 0.04);
  } else if (anim.posture === 'flexion_brazo') {
    // Classic educational biceps curl (left & right alternating or synchronized right/left showcase)
    const curl = 0.5 - 0.5 * Math.cos(timeSec * 2.2); // 0 extended -> 1 fully flexed
    joints.leftShoulder.rotation.set(-0.18 * curl, 0, 0.08);
    joints.leftElbow.rotation.x = -2.05 * curl;
    joints.leftWrist.rotation.x = -0.15 * curl;

    joints.rightShoulder.rotation.set(-0.12 * (1 - curl * 0.5), 0, -0.08);
    joints.rightElbow.rotation.x = -0.35 - 0.65 * (1 - curl);

    // Stylized educational biceps contraction (shortens in Y, bulges in X/Z) and antagonist triceps stretch
    muscles.leftBiceps.scale.set(1 + 0.34 * curl, 1 - 0.16 * curl, 1 + 0.38 * curl);
    muscles.leftTriceps.scale.set(1 - 0.1 * curl, 1 + 0.06 * curl, 1 - 0.1 * curl);
    const rFlex = 0.25 + 0.35 * (1 - curl);
    muscles.rightBiceps.scale.set(1 + 0.2 * rFlex, 1 - 0.1 * rFlex, 1 + 0.22 * rFlex);
  } else if (anim.posture === 'caminar') {
    // Articulated human walk cycle keeping all joints connected
    const phase = timeSec * 4.4;
    const s = Math.sin(phase);
    const c = Math.cos(phase);
    const bob = Math.abs(Math.sin(phase)) * 0.028;

    joints.pelvisPivot.position.y = 0.895 + bob;
    joints.pelvisPivot.rotation.y = s * 0.09;
    joints.pelvisPivot.rotation.z = c * 0.035;
    joints.thoraxPivot.rotation.y = -s * 0.11;
    joints.thoraxPivot.rotation.x = 0.04;
    joints.headPivot.rotation.y = s * 0.04;

    // Legs
    const leftHipX = -s * 0.44;
    const rightHipX = s * 0.44;
    const leftKneeX = Math.max(0, c) * 0.68 + 0.06;
    const rightKneeX = Math.max(0, -c) * 0.68 + 0.06;
    joints.leftHip.rotation.x = leftHipX;
    joints.rightHip.rotation.x = rightHipX;
    joints.leftKnee.rotation.x = leftKneeX;
    joints.rightKnee.rotation.x = rightKneeX;
    joints.leftAnkle.rotation.x = -leftHipX * 0.35 - leftKneeX * 0.25;
    joints.rightAnkle.rotation.x = -rightHipX * 0.35 - rightKneeX * 0.25;

    // Counter-swinging arms
    joints.leftShoulder.rotation.set(s * 0.38, 0, 0.06);
    joints.rightShoulder.rotation.set(-s * 0.38, 0, -0.06);
    joints.leftElbow.rotation.x = -0.22 - Math.max(0, -s) * 0.32;
    joints.rightElbow.rotation.x = -0.22 - Math.max(0, s) * 0.32;

    // Simplified muscle activation during gait
    const lQuadAct = Math.max(0, -s);
    const rQuadAct = Math.max(0, s);
    muscles.leftQuadriceps.scale.set(1 + 0.12 * lQuadAct, 1 - 0.04 * lQuadAct, 1 + 0.14 * lQuadAct);
    muscles.rightQuadriceps.scale.set(1 + 0.12 * rQuadAct, 1 - 0.04 * rQuadAct, 1 + 0.14 * rQuadAct);
    muscles.leftCalves.scale.set(1 + 0.14 * rQuadAct, 1 - 0.05 * rQuadAct, 1 + 0.16 * rQuadAct);
    muscles.rightCalves.scale.set(1 + 0.14 * lQuadAct, 1 - 0.05 * lQuadAct, 1 + 0.16 * lQuadAct);
  } else if (anim.posture === 'sentadilla') {
    const squat = 0.5 - 0.5 * Math.cos(timeSec * 1.9); // 0 standing -> 1 deep squat
    joints.pelvisPivot.position.y = 0.91 - squat * 0.28;
    joints.pelvisPivot.position.z = -squat * 0.08;
    joints.lumbarPivot.rotation.x = squat * 0.36;
    joints.thoraxPivot.rotation.x = squat * 0.14;
    joints.headPivot.rotation.x = -squat * 0.32;

    joints.leftHip.rotation.x = -squat * 1.25;
    joints.rightHip.rotation.x = -squat * 1.25;
    joints.leftKnee.rotation.x = squat * 1.62;
    joints.rightKnee.rotation.x = squat * 1.62;
    joints.leftAnkle.rotation.x = -squat * 0.42;
    joints.rightAnkle.rotation.x = -squat * 0.42;

    // Arms raise forward for balance
    joints.leftShoulder.rotation.set(-squat * 1.25, 0, 0.08);
    joints.rightShoulder.rotation.set(-squat * 1.25, 0, -0.08);

    muscles.leftQuadriceps.scale.set(1 + 0.22 * squat, 1 - 0.08 * squat, 1 + 0.24 * squat);
    muscles.rightQuadriceps.scale.set(1 + 0.22 * squat, 1 - 0.08 * squat, 1 + 0.24 * squat);
    muscles.leftHamstrings.scale.set(1 + 0.14 * squat, 1 - 0.05 * squat, 1 + 0.16 * squat);
    muscles.rightHamstrings.scale.set(1 + 0.14 * squat, 1 - 0.05 * squat, 1 + 0.16 * squat);
  }

  // ---------------- 3. HEARTBEAT & CIRCULATION ----------------
  const beatsPerSec = anim.heartRateBpm / 60;
  const beatPhase = ((timeSec * beatsPerSec) % 1 + 1) % 1;
  // Two-phase lub-dub waveform: atrial kick (0..0.18) then ventricular systole (0.18..0.44)
  const atrialPulse = beatPhase < 0.2 ? Math.sin((beatPhase / 0.2) * Math.PI) : 0;
  const ventPulse = beatPhase >= 0.16 && beatPhase < 0.46 ? Math.sin(((beatPhase - 0.16) / 0.3) * Math.PI) : 0;

  circulatory.atriaGroup.scale.set(1 - atrialPulse * 0.09, 1 - atrialPulse * 0.07, 1 - atrialPulse * 0.09);
  circulatory.ventriclesGroup.scale.set(1 - ventPulse * 0.14, 1 - ventPulse * 0.1, 1 - ventPulse * 0.14);
  circulatory.heartGroup.scale.setScalar(1 + ventPulse * 0.04);

  const flowSpeed = 0.28 * (anim.heartRateBpm / 72);
  placeInstancedAlongCurves(
    circulatory.arterialParticles,
    circulatory.arterialPaths,
    timeSec,
    flowSpeed,
    anim.circulationFlowActive,
    1.0,
  );
  placeInstancedAlongCurves(
    circulatory.venousParticles,
    circulatory.venousPaths,
    timeSec,
    flowSpeed * 0.85,
    anim.circulationFlowActive,
    1.0,
  );

  // ---------------- 4. DIGESTIVE TRANSIT & BILE ----------------
  const digActive = anim.digestiveMode !== 'inactivo';
  let digStart = 0;
  let digEnd = 1;
  let digSpeed = 0.12;
  if (anim.digestiveMode === 'deglucion') {
    digStart = 0.0;
    digEnd = 0.28;
    digSpeed = 0.35;
    joints.jawPivot.rotation.x = Math.max(0, Math.sin(timeSec * 4.5)) * 0.12;
  } else if (anim.digestiveMode === 'peristaltismo') {
    digStart = 0.08;
    digEnd = 0.65;
    digSpeed = 0.18;
  } else if (anim.digestiveMode === 'transito_completo') {
    digStart = 0.0;
    digEnd = 1.0;
    digSpeed = 0.11;
  }
  const stomachPulse = digActive ? 1 + Math.sin(timeSec * 3.2) * 0.045 : 1;
  digestive.stomachMesh.scale.set(stomachPulse, 1 / Math.sqrt(stomachPulse), stomachPulse);
  placeInstancedAlongCurves(
    digestive.bolusInstanced,
    [digestive.bolusPath],
    timeSec,
    digSpeed,
    digActive && anim.digestiveMode !== 'secrecion_biliar',
    1.0,
    digStart,
    digEnd,
  );
  placeInstancedAlongCurves(
    digestive.bileInstanced,
    [digestive.bilePath],
    timeSec,
    0.42,
    anim.digestiveMode === 'secrecion_biliar' || anim.digestiveMode === 'transito_completo',
    1.0,
  );

  // ---------------- 5. NERVOUS SYSTEM SIGNALS ----------------
  const nervActive = anim.nervousMode !== 'inactivo';
  let nervCurves = nervous.motorPaths;
  let nervSpeed = 0.65;
  if (anim.nervousMode === 'procesamiento_sensorial') {
    nervCurves = nervous.sensoryPaths;
    nervSpeed = 0.72;
  } else if (anim.nervousMode === 'reflejo') {
    nervCurves = nervous.reflexPaths;
    nervSpeed = 1.15;
  } else if (anim.nervousMode === 'cerebro_musculos' || anim.nervousMode === 'movimiento_voluntario') {
    nervCurves = nervous.motorPaths;
    nervSpeed = 0.78;
  }
  placeInstancedAlongCurves(
    nervous.signalParticles,
    nervCurves,
    timeSec,
    nervSpeed,
    nervActive,
    1.05,
  );

  // ---------------- 6. URINARY FLOW ----------------
  const bladderCycle = anim.urinaryFlowActive ? 0.5 - 0.5 * Math.cos(timeSec * 0.65) : 0;
  urinary.bladderMesh.scale.set(
    1 + bladderCycle * 0.14,
    1 + bladderCycle * 0.12,
    1 + bladderCycle * 0.14,
  );
  placeInstancedAlongCurves(
    urinary.urineParticles,
    [urinary.leftUreterPath, urinary.rightUreterPath],
    timeSec,
    0.34,
    anim.urinaryFlowActive,
    1.0,
  );

  // ---------------- 7. MAGNIFIED MICRO-STRUCTURES (ONLY WHEN VISIBLE) ----------------
  if (magnifiedVisible) {
    // Alveoli O2/CO2 gas exchange
    if (respiratory.magnifiedAlveoliGroup.visible) {
      const o2Count = respiratory.o2Instanced.count;
      for (let i = 0; i < o2Count; i++) {
        const p = ((timeSec * 0.42 + i / o2Count) % 1 + 1) % 1;
        const angle = (i * 2.39996) % (Math.PI * 2);
        const r = 0.08 + p * 0.34;
        _pos.set(Math.cos(angle) * r, -0.18 + Math.sin(angle * 2) * 0.18 + (1 - p) * 0.14, Math.sin(angle) * r + 0.16 * p);
        const sc = anim.gasExchangeActive ? 0.75 + 0.45 * Math.sin(p * Math.PI) : 0.0001;
        _scale.setScalar(sc);
        _mat4.compose(_pos, _quat, _scale);
        respiratory.o2Instanced.setMatrixAt(i, _mat4);
      }
      respiratory.o2Instanced.instanceMatrix.needsUpdate = true;

      const co2Count = respiratory.co2Instanced.count;
      for (let i = 0; i < co2Count; i++) {
        const p = ((timeSec * 0.38 + i / co2Count) % 1 + 1) % 1;
        const angle = (i * 2.39996 + 1.1) % (Math.PI * 2);
        const r = 0.42 - p * 0.34;
        _pos.set(Math.cos(angle) * r, -0.15 + p * 0.56, Math.sin(angle) * r);
        const sc = anim.gasExchangeActive ? 0.75 + 0.45 * Math.sin(p * Math.PI) : 0.0001;
        _scale.setScalar(sc);
        _mat4.compose(_pos, _quat, _scale);
        respiratory.co2Instanced.setMatrixAt(i, _mat4);
      }
      respiratory.co2Instanced.instanceMatrix.needsUpdate = true;
    }

    // Magnified Neuron impulses
    if (nervous.magnifiedNeuronGroup.visible) {
      placeInstancedAlongCurves(
        nervous.neuronPulseInstanced,
        [nervous.neuronAxonPath],
        timeSec,
        0.75,
        true,
        1.1,
      );
    }

    // Magnified Nephron filtration
    if (urinary.magnifiedNephronGroup.visible) {
      placeInstancedAlongCurves(
        urinary.nephronParticles,
        [urinary.nephronPath],
        timeSec,
        0.24,
        true,
        1.0,
      );
    }
  }
}
