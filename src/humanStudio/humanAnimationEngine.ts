import {
  computeGroundedPelvisY,
  computeSeatedFurnitureKinematics,
  computeStairStepKinematics,
  type Vec3Tuple,
} from './humanIK';
import { evaluatePlantedGait, nominalWalkSpeed, plantedGaitFromTime } from './humanPlantedGait';
import {
  HUMAN_LOCOMOTION_MODES,
  HUMAN_POSE_PRESETS,
} from './humanPresets';
import type { HumanFaceChannels } from './humanFaceSolver';
import type {
  HumanAnimationKeyframe,
  HumanComputedProportions,
  HumanCustomAnimationClip,
  HumanExpressionId,
  HumanFingerPose,
  HumanFurnitureVariantId,
  HumanHandPoseId,
  HumanJointId,
  HumanKeyframeEasingId,
  HumanLocomotionModeId,
  HumanPhysicalInteractionId,
  HumanPosePresetId,
  HumanSocketId,
  HumanTransitionCurveId,
  HumanVisemeId,
} from './humanTypes';

export const CANONICAL_HUMAN_JOINTS: readonly {
  id: HumanJointId;
  label: string;
  group: 'torso' | 'brazo_izq' | 'brazo_der' | 'pierna_izq' | 'pierna_der';
}[] = [
  { id: 'pelvis', label: 'Pelvis', group: 'torso' },
  { id: 'spine', label: 'Columna', group: 'torso' },
  { id: 'chest', label: 'Pecho', group: 'torso' },
  { id: 'neck', label: 'Cuello', group: 'torso' },
  { id: 'head', label: 'Cabeza', group: 'torso' },
  { id: 'shoulderL', label: 'Hombro izq.', group: 'brazo_izq' },
  { id: 'elbowL', label: 'Codo izq.', group: 'brazo_izq' },
  { id: 'wristL', label: 'Muñeca izq.', group: 'brazo_izq' },
  { id: 'shoulderR', label: 'Hombro der.', group: 'brazo_der' },
  { id: 'elbowR', label: 'Codo der.', group: 'brazo_der' },
  { id: 'wristR', label: 'Muñeca der.', group: 'brazo_der' },
  { id: 'hipL', label: 'Cadera izq.', group: 'pierna_izq' },
  { id: 'kneeL', label: 'Rodilla izq.', group: 'pierna_izq' },
  { id: 'ankleL', label: 'Tobillo izq.', group: 'pierna_izq' },
  { id: 'hipR', label: 'Cadera der.', group: 'pierna_der' },
  { id: 'kneeR', label: 'Rodilla der.', group: 'pierna_der' },
  { id: 'ankleR', label: 'Tobillo der.', group: 'pierna_der' },
];

export interface HumanRigPoseSnapshot {
  pelvisPos: [number, number, number];
  joints: Record<HumanJointId, [number, number, number]>;
}

export function createNeutralPoseSnapshot(hipY: number): HumanRigPoseSnapshot {
  return {
    pelvisPos: [0, hipY, 0],
    joints: {
      pelvis: [0, 0, 0],
      spine: [0, 0, 0],
      chest: [0, 0, 0],
      neck: [0, 0, 0],
      head: [0, 0, 0],
      shoulderL: [0.02, 0, 0.16],
      elbowL: [-0.08, 0, -0.04],
      wristL: [0, 0, 0],
      shoulderR: [0.02, 0, -0.16],
      elbowR: [-0.08, 0, 0.04],
      wristR: [0, 0, 0],
      hipL: [0, 0, 0],
      kneeL: [0, 0, 0],
      ankleL: [0, 0, 0],
      hipR: [0, 0, 0],
      kneeR: [0, 0, 0],
      ankleR: [0, 0, 0],
    },
  };
}

export function clonePoseSnapshot(src: HumanRigPoseSnapshot): HumanRigPoseSnapshot {
  const joints = {} as Record<HumanJointId, [number, number, number]>;
  for (const item of CANONICAL_HUMAN_JOINTS) {
    const r = src.joints[item.id];
    joints[item.id] = [r[0], r[1], r[2]];
  }
  return {
    pelvisPos: [src.pelvisPos[0], src.pelvisPos[1], src.pelvisPos[2]],
    joints,
  };
}

export function evaluateEasingCurve(
  u: number,
  easing: HumanKeyframeEasingId | HumanTransitionCurveId
): number {
  const t = Math.max(0, Math.min(1, Number.isFinite(u) ? u : 0));
  switch (easing) {
    case 'linear':
      return t;
    case 'ease_in':
      return t * t * t;
    case 'ease_out':
      return 1 - Math.pow(1 - t, 3);
    case 'smoothstep':
      return t * t * (3 - 2 * t);
    case 'ease_in_out':
      return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    case 'spring':
    case 'spring_damped': {
      if (t <= 0) return 0;
      if (t >= 1) return 1;
      // Critically/underdamped smooth follow-through without runaway overshoot
      const s = 1 - Math.exp(-6.2 * t) * Math.cos(Math.PI * 1.65 * t);
      return Math.max(0, Math.min(1.06, s));
    }
    default:
      return t * t * (3 - 2 * t);
  }
}

function lerpNum(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Shortest-angle interpolation so joints never spin 360 degrees across wrap boundaries.
 */
function lerpAngleRad(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

/**
 * Deterministic smooth transition blender between two complete rig pose snapshots.
 * Prevents abrupt cuts, posture resets, or instantaneous snapping.
 */
export function blendHumanPoseSnapshots(
  from: HumanRigPoseSnapshot,
  to: HumanRigPoseSnapshot,
  alpha: number,
  curve: HumanTransitionCurveId = 'ease_in_out'
): HumanRigPoseSnapshot {
  const w = evaluateEasingCurve(alpha, curve);
  const joints = {} as Record<HumanJointId, [number, number, number]>;
  for (const item of CANONICAL_HUMAN_JOINTS) {
    const a = from.joints[item.id];
    const b = to.joints[item.id];
    joints[item.id] = [
      lerpAngleRad(a[0], b[0], w),
      lerpAngleRad(a[1], b[1], w),
      lerpAngleRad(a[2], b[2], w),
    ];
  }
  return {
    pelvisPos: [
      lerpNum(from.pelvisPos[0], to.pelvisPos[0], w),
      lerpNum(from.pelvisPos[1], to.pelvisPos[1], w),
      lerpNum(from.pelvisPos[2], to.pelvisPos[2], w),
    ],
    joints,
  };
}

export interface BiomechanicalGaitResult {
  pelvisPos: [number, number, number];
  pelvisRot: [number, number, number];
  spineRot: [number, number, number];
  chestRot: [number, number, number];
  headRot: [number, number, number];
  hipL: [number, number, number];
  kneeL: [number, number, number];
  ankleL: [number, number, number];
  hipR: [number, number, number];
  kneeR: [number, number, number];
  ankleR: [number, number, number];
  shoulderL: [number, number, number];
  elbowL: [number, number, number];
  wristL?: [number, number, number];
  shoulderR: [number, number, number];
  elbowR: [number, number, number];
  wristR?: [number, number, number];
  velocityMag: number;
  garmentSwayRad: number;
  rootOffsetY: number;
}

/**
 * Biomechanical human locomotion solver with weight transfer, pelvic shift/roll/counter-yaw,
 * asymmetric stance/swing timing, heel-strike to toe-off ankle roll, and grounded foot discipline.
 */
export function evaluateBiomechanicalLocomotion(params: {
  mode: HumanLocomotionModeId;
  timeSec: number;
  props: HumanComputedProportions;
  speedMul: number;
  strideScale: number;
  armSwing: number;
  fatigue: number;
  locomotionWeight: number;
  armsWeight: number;
  torsoWeight: number;
  seedOffset: number;
  /** HP2.2: fase (ciclos) guiada por distancia + velocidad sobre el suelo → marcha con pie plantado. */
  phaseCycles?: number;
  groundSpeed?: number;
  gaitBlend?: number;
}): BiomechanicalGaitResult {
  const {
    mode,
    timeSec,
    props,
    speedMul,
    strideScale,
    armSwing,
    fatigue,
    locomotionWeight,
    armsWeight,
    torsoWeight,
    seedOffset,
  } = params;

  const meta = HUMAN_LOCOMOTION_MODES.find((m) => m.id === mode) ?? HUMAN_LOCOMOTION_MODES[0]!;
  // HP2.2: TODA marcha (`caminar*`) usa el pie plantado — Human Studio, fábrica de humanos y cualquier producción.
  // Con fase/velocidad del llamador (trayectoria real: plantedGaitFromRootPath / plantedGaitSegmentFields) el pie
  // queda fijo en el mundo; sin ellas, fase por tiempo a la velocidad nominal del modo (marcha en el sitio = cinta).
  // HP2.3: trotar/correr también usan el pie plantado (fase de vuelo, talón al glúteo, codos a 90°).
  if (mode.startsWith('caminar') || mode === 'trotar' || mode === 'correr' || mode === 'correr_rapido') {
    const fields =
      params.phaseCycles !== undefined && params.groundSpeed !== undefined
        ? { locomotionPhase: params.phaseCycles, locomotionSpeed: params.groundSpeed }
        : plantedGaitFromTime(
            props,
            timeSec,
            params.groundSpeed ?? nominalWalkSpeed(mode, props, speedMul),
            (seedOffset * 0.2) / (Math.PI * 2)
          );
    const g = evaluatePlantedGait({
      phase: fields.locomotionPhase,
      speed: fields.locomotionSpeed,
      props,
      weight: Math.max(0, Math.min(1, locomotionWeight)) * (params.gaitBlend ?? 1),
      armSwing,
      armsWeight,
      torsoWeight,
      lean: meta.leanRad + fatigue * 0.12,
    });
    return g;
  }
  const wLoco = Math.max(0, Math.min(1, locomotionWeight));
  const wArms = Math.max(0, Math.min(1, armsWeight));
  const wTorso = Math.max(0, Math.min(1, torsoWeight));

  // Real stair ascent/descent uses 2-bone leg IK onto step treads
  if ((mode === 'subir_escaleras' || mode === 'bajar_escaleras') && wLoco > 0.01) {
    const dir = mode === 'subir_escaleras' ? 'up' : 'down';
    const stair = computeStairStepKinematics({
      timeSec: timeSec * speedMul,
      direction: dir,
      thighLength: props.thighLength,
      shinLength: props.shinLength,
      footHeight: props.footHeight,
      hipY: props.hipY,
      legColX: props.legColX,
    });
    const phase = timeSec * meta.cadenceHz * Math.PI * 2 * speedMul;
    const sw = Math.sin(phase);
    return {
      pelvisPos: [stair.pelvisShiftX * wLoco, lerpNum(props.hipY, stair.pelvisY, wLoco), 0],
      pelvisRot: [0, -sw * 0.07 * wLoco, -stair.pelvisShiftX * 1.4 * wLoco],
      spineRot: [stair.spineRx * wLoco * wTorso, sw * 0.08 * wLoco * wTorso, 0],
      chestRot: [0.03 * wLoco, sw * 0.06 * wLoco, 0],
      headRot: [-stair.spineRx * 0.55 * wLoco, 0, 0],
      hipL: [stair.leftLeg.hipPitchX * wLoco, 0, stair.leftLeg.hipRollZ * wLoco],
      kneeL: [stair.leftLeg.kneeFlexX * wLoco, 0, 0],
      ankleL: [stair.leftLeg.anklePitchX * wLoco, 0, 0],
      hipR: [stair.rightLeg.hipPitchX * wLoco, 0, stair.rightLeg.hipRollZ * wLoco],
      kneeR: [stair.rightLeg.kneeFlexX * wLoco, 0, 0],
      ankleR: [stair.rightLeg.anklePitchX * wLoco, 0, 0],
      shoulderL: [-sw * 0.34 * armSwing * wArms, 0, 0.18],
      elbowL: [-0.36 - Math.max(0, sw) * 0.32 * wArms, 0, -0.04],
      shoulderR: [sw * 0.34 * armSwing * wArms, 0, -0.18],
      elbowR: [-0.36 - Math.max(0, -sw) * 0.32 * wArms, 0, 0.04],
      velocityMag: 0.72 * speedMul,
      garmentSwayRad: sw * 0.07,
      rootOffsetY: 0,
    };
  }

  const cadence = meta.cadenceHz * speedMul;
  const phase = timeSec * cadence * Math.PI * 2 + seedOffset * 0.2;
  const stride = meta.strideFactor * strideScale * wLoco;
  const absStride = Math.abs(stride);
  // HP2.3: trotar/correr/correr_rapido ya van por el pie plantado (arriba); aquí solo queda el arranque «acelerar».
  const isRun = mode === 'acelerar';

  // Asymmetric biomechanical cycle: stance slightly slower & weighted, swing crisp with knee drive
  const legCycle = (p: number) => {
    const norm = (((p / (Math.PI * 2)) % 1) + 1) % 1; // 0..1
    // 0..0.55 stance (foot moves back under hip), 0.55..1.0 swing (leg swings forward with knee lift)
    const dir = stride >= 0 ? 1 : -1;
    let hipRx: number;
    let kneeRx: number;
    let ankleRx: number;
    if (norm < 0.55) {
      const u = norm / 0.55; // 0 = heel strike, 0.5 = mid-stance, 1 = toe-off
      const smoothU = u * u * (3 - 2 * u);
      // Thigh sweeps from forward (-amp) to back (+amp*0.88)
      hipRx = dir * lerpNum(-0.44 * absStride, 0.36 * absStride, smoothU);
      // Subtle shock-absorption knee bend right after heel strike, straightens through mid-stance, bends for push-off
      const impactBend = Math.sin(Math.min(1, u * 2.4) * Math.PI) * (isRun ? 0.28 : 0.14);
      const pushOffBend = Math.pow(Math.max(0, (u - 0.65) / 0.35), 1.6) * (0.28 + absStride * 0.14);
      kneeRx = Math.max(0.03, (impactBend + pushOffBend) * Math.min(1.4, absStride));
      // Heel strike dorsiflexion → flat mid-stance → plantarflexion push-off (prevents foot clipping floor!)
      const flatCompensation = -(hipRx + kneeRx) * 0.78;
      const pushOffPlantar = Math.pow(Math.max(0, (u - 0.72) / 0.28), 1.5) * 0.26 * absStride;
      ankleRx = Math.max(-0.42, Math.min(0.42, flatCompensation + pushOffPlantar));
    } else {
      const u = (norm - 0.55) / 0.45; // 0 = toe-off, 0.5 = mid-swing clearance, 1 = next heel-strike
      const smoothU = u * u * (3 - 2 * u);
      hipRx = dir * lerpNum(0.36 * absStride, -0.44 * absStride, smoothU);
      // Clear ground during swing with natural parabolic knee flexion
      const swingKneePeak = (isRun ? 1.18 : 0.68) * Math.min(1.35, 0.55 + absStride * 0.52);
      kneeRx = Math.max(0.05, Math.sin(u * Math.PI) * swingKneePeak);
      // Slight dorsiflexion during swing so toes never drag!
      ankleRx = -0.14 * Math.sin(u * Math.PI) * Math.min(1.2, absStride);
    }
    return { hipRx, kneeRx, ankleRx };
  };

  const left = legCycle(phase);
  const right = legCycle(phase + Math.PI);

  // Lateral weight shift over stance foot + natural Trendelenburg pelvic drop & counter-yaw
  const weightShiftSign = Math.cos(phase); // +1 over left stance, -1 over right stance
  const lateralShiftX = weightShiftSign * (isRun ? 0.018 : 0.026) * Math.min(1.2, absStride);
  const pelvicRollZ = -weightShiftSign * 0.048 * Math.min(1.3, absStride);
  const pelvicYawY = -Math.sin(phase) * (isRun ? 0.12 : 0.085) * Math.min(1.35, absStride);

  // Double-frequency vertical center-of-mass arc (highest at mid-stance, lowest at double-support)
  const doubleFreq = -Math.cos(phase * 2); // -1 at contact, +1 at mid-stance
  const bobAmp = (isRun ? 0.042 : 0.024) * Math.min(1.4, absStride);
  const crouchOffset =
    mode === 'agacharse'
      ? -props.legLength * 0.26
      : mode === 'arrastrarse'
        ? -props.legLength * 0.34
        : mode === 'aterrizar'
          ? -props.legLength * 0.16 * (0.5 + 0.5 * Math.sin(phase))
          : 0;
  const jumpLift = mode === 'saltar' ? Math.max(0, Math.sin(phase)) * 0.24 : 0;

  // Ground-anchored pelvis height: neither foot ever penetrates y = 0
  const groundedY = computeGroundedPelvisY({
    thighLength: props.thighLength,
    shinLength: props.shinLength,
    footHeight: props.footHeight,
    footLength: props.footLength,
    leftHipRx: left.hipRx,
    leftKneeRx: left.kneeRx,
    leftAnkleRx: left.ankleRx,
    rightHipRx: right.hipRx,
    rightKneeRx: right.kneeRx,
    rightAnkleRx: right.ankleRx,
    desiredPelvisY: props.hipY + doubleFreq * bobAmp + crouchOffset + jumpLift,
  });

  // Lateral step mode adds side abduction
  const lateralHipZ = mode === 'lateral' ? Math.sin(phase) * 0.22 * wLoco : 0;

  // Upper body counter-rotation with realistic thoracic-pelvic phase lag (~0.14 rad trail)
  const laggedPelvicYaw = -Math.sin(phase - 0.14) * (isRun ? 0.12 : 0.085) * Math.min(1.35, absStride);
  const spineYaw = -laggedPelvicYaw * 0.72 * wTorso;
  const chestYaw = -laggedPelvicYaw * 0.62 * wTorso;
  const spinePitch = (meta.leanRad + fatigue * 0.12 + doubleFreq * 0.016) * wLoco * wTorso;
  const spineRoll = -pelvicRollZ * 0.70 * wTorso;

  // Head stabilizes visually toward horizon (counter-rotates gently against spine yaw, pitch & roll)
  const headPitch = -spinePitch * 0.48;
  const headYaw = -(spineYaw + chestYaw) * 0.34;
  const headRoll = -spineRoll * 0.55;

  // Natural double-pendulum arm counter-swing with elbow lag & wrist follow-through!
  const armPhase = phase - 0.20;
  const wristPhase = phase - 0.48;
  const armSwingAmp = (isRun ? 0.64 : 0.40) * Math.min(1.5, absStride) * armSwing * wArms;
  // HP2.2: brazo OPUESTO a la pierna de su lado (en fase 0 la pierna izquierda está adelante → brazo izquierdo atrás;
  // Rx > 0 lleva el brazo atrás). Antes iban en fase con la pierna del mismo lado (paso «de camello»).
  const leftSwing = Math.cos(armPhase) * armSwingAmp;
  const rightSwing = -Math.cos(armPhase) * armSwingAmp;
  const baseElbowBend = isRun ? -1.16 : -0.19 - fatigue * 0.08;
  const leftElbow = baseElbowBend - Math.max(0, -leftSwing) * (isRun ? 0.44 : 0.52);
  const rightElbow = baseElbowBend - Math.max(0, -rightSwing) * (isRun ? 0.44 : 0.52);
  const leftWristX = Math.cos(wristPhase) * 0.14 * Math.min(1.3, absStride) * wArms;
  const rightWristX = -Math.cos(wristPhase) * 0.14 * Math.min(1.3, absStride) * wArms;

  const velocityMag = absStride * speedMul;
  const garmentSwayRad = Math.sin(phase - 0.35) * 0.09 * Math.min(1.4, velocityMag);

  return {
    pelvisPos: [lateralShiftX, groundedY, 0],
    pelvisRot: [0, pelvicYawY, pelvicRollZ],
    spineRot: [spinePitch, spineYaw, spineRoll],
    chestRot: [doubleFreq * 0.014 * wTorso, chestYaw, 0],
    headRot: [headPitch, headYaw, headRoll],
    hipL: [left.hipRx, 0, lateralHipZ],
    kneeL: [left.kneeRx, 0, 0],
    ankleL: [left.ankleRx, 0, 0],
    hipR: [right.hipRx, 0, -lateralHipZ],
    kneeR: [right.kneeRx, 0, 0],
    ankleR: [right.ankleRx, 0, 0],
    shoulderL: [leftSwing, Math.max(0, -leftSwing) * 0.14, 0.14 + Math.abs(leftSwing) * 0.07],
    elbowL: [leftElbow, 0, -0.04],
    wristL: [leftWristX, 0, -0.03],
    shoulderR: [rightSwing, -Math.max(0, -rightSwing) * 0.14, -0.14 - Math.abs(rightSwing) * 0.07],
    elbowR: [rightElbow, 0, 0.04],
    wristR: [rightWristX, 0, 0.03],
    velocityMag,
    garmentSwayRad,
    rootOffsetY: jumpLift,
  };
}

// ── PHYSICAL INTERACTIONS 2.0 (12 Full Contact Solvers) ────────────────────

export interface PhysicalInteractionCatalogEntry {
  id: HumanPhysicalInteractionId;
  label: string;
  category: 'social' | 'mobiliario' | 'objetos' | 'entorno';
  requiresPartner: boolean;
  cycleDurationSec: number;
  summary: string;
}

export const HUMAN_PHYSICAL_INTERACTIONS: readonly PhysicalInteractionCatalogEntry[] = [
  { id: 'abrazar', label: 'Abrazar', category: 'social', requiresPartner: true, cycleDurationSec: 4.0, summary: 'Acercamiento suave, brazos rodeando torso con IK y reacción cálida.' },
  { id: 'estrechar_manos', label: 'Estrechar manos', category: 'social', requiresPartner: true, cycleDurationSec: 3.4, summary: 'Mano derecha de ambos conectada por IK con apretón sincronizado.' },
  { id: 'sentarse_muebles', label: 'Sentarse en muebles', category: 'mobiliario', requiresPartner: false, cycleDurationSec: 4.6, summary: 'Ajuste exacto de cadera y pies al suelo en silla, sofá o banco.' },
  { id: 'acostarse_levantarse', label: 'Acostarse y levantarse', category: 'mobiliario', requiresPartner: false, cycleDurationSec: 6.4, summary: 'Transición completa de pie → cama → descanso → incorporarse.' },
  { id: 'recoger_suelo', label: 'Recoger del suelo', category: 'objetos', requiresPartner: false, cycleDurationSec: 4.2, summary: 'Flexión equilibrada, agarre IK a ras del suelo y elevación en Socket_HandR.' },
  { id: 'entregar_objeto', label: 'Entregar objeto', category: 'social', requiresPartner: true, cycleDurationSec: 4.4, summary: 'Transferencia real de taza/paquete entre Socket_HandR de dos personajes.' },
  { id: 'abrir_cerrar_puerta', label: 'Abrir y cerrar puerta', category: 'entorno', requiresPartner: false, cycleDurationSec: 4.8, summary: 'Agarre de manija con IK siguiendo el arco real de la hoja con bisagra.' },
  { id: 'comer_beber', label: 'Comer y beber', category: 'objetos', requiresPartner: false, cycleDurationSec: 4.2, summary: 'Taza en Socket_HandR elevada con curva suave, sorbo y articulación labial.' },
  { id: 'usar_telefono', label: 'Usar teléfono', category: 'objetos', requiresPartner: false, cycleDurationSec: 4.5, summary: 'Alterna revisar pantalla y atender llamada con IK, mirada y habla.' },
  { id: 'cargar_caja', label: 'Cargar caja (2 manos)', category: 'objetos', requiresPartner: false, cycleDurationSec: 4.0, summary: 'Sujeción bilateral con IK en ambas manos y compensación lumbar de peso.' },
  { id: 'empujar_arrastrar', label: 'Empujar y arrastrar', category: 'objetos', requiresPartner: false, cycleDurationSec: 4.8, summary: 'Palmas apoyadas en caja pesada con transferencia de peso al empujar/jalar.' },
  { id: 'subir_bajar_escaleras', label: 'Subir y bajar escaleras', category: 'entorno', requiresPartner: false, cycleDurationSec: 5.5, summary: 'Pies con IK sobre escalones reales sin deslizamiento ni intersecciones.' },
];

export interface PhysicalActorFrame {
  rootPos: [number, number, number];
  rootRotY: number;
  pelvisPos: [number, number, number];
  jointOverrides: Partial<Record<HumanJointId, [number, number, number]>>;
  /**
   * HP2.2: peso 0..1 por articulación de su override (por defecto 1 = reemplaza). Con peso < 1 el constructor mezcla
   * por cuaternión desde la rotación que ya tenía (p. ej. el balanceo de la marcha) hacia el override: así un gesto o
   * una acción que entra caminando no salta de la pose de la marcha a la del cuerpo.
   */
  jointOverrideWeights?: Partial<Record<HumanJointId, number>>;
  leftArmIK: Vec3Tuple | null;
  rightArmIK: Vec3Tuple | null;
  leftHandPose: HumanHandPoseId;
  rightHandPose: HumanHandPoseId;
  expression: HumanExpressionId;
  expressionWeight: number;
  viseme?: HumanVisemeId;
  visemeStrength?: number;
  gazeYawDeg?: number;
  gazePitchDeg?: number;
  locomotionOverride?: HumanLocomotionModeId;
  /** HP2.1: peso del balanceo de brazos de la marcha (0 = sin balanceo, como antes). */
  locomotionArmsWeight?: number;
  /**
   * HP2.2 — marcha con pie plantado: fase en CICLOS guiada por la distancia recorrida (distancia / gaitCycleLength),
   * velocidad sobre el suelo (m/s) y mezcla 0..1 con la postura de pie (arranque/frenado). Sin ellos, marcha clásica.
   */
  locomotionPhase?: number;
  locomotionSpeed?: number;
  locomotionBlend?: number;
  /** HP2.1: mezcla de varias expresiones (si se da, sustituye a expression/expressionWeight). */
  expressionBlend?: Partial<Record<HumanExpressionId, number>>;
  /** HP2.1: visemas coarticulados (si se da, sustituye a viseme/visemeStrength). */
  visemeBlend?: readonly { id: HumanVisemeId; weight: number }[];
  /** HP2.1: canales faciales directos (parpadeo, microexpresiones, escucha activa, risa…). */
  face?: HumanFaceChannels;
  /** HP2.1: punto del mundo al que miran los ojos (cada ojo converge sobre él). */
  gazeTargetWorld?: Vec3Tuple;
  /** HP2.1: 0..1 cuánto giran cuello/cabeza hacia gazeTargetWorld (se suma a jointOverrides). */
  headFollowTarget?: number;
  /** HP2.1: dedos personalizados (mezcla de poses y micro-movimiento; se aplican sobre la pose base). */
  leftHandFingers?: Partial<HumanFingerPose>;
  rightHandFingers?: Partial<HumanFingerPose>;
  /** HP2.2: agarre por dedo — cada dedo se cierra hasta tocar el objeto (se aplica tras la pose y la IK). */
  leftGrasp?: HandGraspTarget | null;
  rightGrasp?: HandGraspTarget | null;
}

/** HP2.2: objeto a agarrar, en coordenadas de mundo o de un socket del propio rig (p. ej. teléfono en `hand_r`). */
export interface HandGraspTarget {
  space: 'world' | 'socket';
  socket?: HumanSocketId;
  shape:
    | { kind: 'sphere'; center: Vec3Tuple; radius: number }
    | { kind: 'cylinder'; center: Vec3Tuple; axis: Vec3Tuple; radius: number; halfLength: number }
    | { kind: 'capsule'; a: Vec3Tuple; b: Vec3Tuple; radius: number }
    | { kind: 'box'; center: Vec3Tuple; quaternion?: [number, number, number, number]; halfExtents: Vec3Tuple };
  /** 0..1 mezcla pose → agarre (1 = dedos en contacto). */
  weight?: number;
  /** Pose base para dedos que no alcanzan el objeto (por defecto la pose de mano del frame). */
  restPose?: HumanHandPoseId;
}

export interface PhysicalInteractionEvaluation {
  id: HumanPhysicalInteractionId;
  phaseLabel: string;
  primary: PhysicalActorFrame;
  partner: PhysicalActorFrame | null;
  propState: {
    kind:
      | 'none'
      | 'furniture_silla'
      | 'furniture_sofa'
      | 'furniture_banco'
      | 'bed'
      | 'ground_box'
      | 'handoff_mug'
      | 'door'
      | 'mug'
      | 'phone'
      | 'carry_box'
      | 'heavy_crate'
      | 'stairs';
    position: [number, number, number];
    rotationY: number;
    doorOpenRad?: number;
    attachTo?: 'world' | 'primary_hand_r' | 'primary_both_hands' | 'partner_hand_r';
  };
}

export type PhysicalInteractionPropState = PhysicalInteractionEvaluation['propState'];

export function evaluatePhysicalInteractionAtTime(params: {
  id: HumanPhysicalInteractionId;
  timeSec: number;
  primaryProps: HumanComputedProportions;
  partnerProps?: HumanComputedProportions;
  furnitureVariant?: HumanFurnitureVariantId;
  stairDirection?: 'up' | 'down';
}): PhysicalInteractionEvaluation {
  const {
    id,
    timeSec,
    primaryProps: p,
    partnerProps: q = p,
    furnitureVariant = 'silla',
    stairDirection = 'up',
  } = params;

  const baseActor = (hipY: number): PhysicalActorFrame => ({
    rootPos: [0, 0, 0],
    rootRotY: 0,
    pelvisPos: [0, hipY, 0],
    jointOverrides: {},
    leftArmIK: null,
    rightArmIK: null,
    leftHandPose: 'relajada',
    rightHandPose: 'relajada',
    expression: 'sonrisa',
    expressionWeight: 0.65,
  });

  switch (id) {
    case 'abrazar': {
      const cycle = ((timeSec % 4.0) + 4.0) % 4.0;
      const w =
        cycle < 0.9
          ? evaluateEasingCurve(cycle / 0.9, 'ease_in_out')
          : cycle < 3.0
            ? 1
            : 1 - evaluateEasingCurve((cycle - 3.0) / 1.0, 'ease_in_out');
      const halfDist = lerpNum(0.46, 0.21, w);
      const sway = Math.sin(timeSec * 2.2) * 0.035 * w;
      const primary = baseActor(p.hipY);
      primary.rootPos = [-halfDist, 0, 0];
      primary.rootRotY = Math.PI * 0.5;
      primary.jointOverrides = {
        spine: [0.11 * w, 0.04 * w, sway],
        head: [0.04 * w, 0.24 * w, -0.14 * w],
      };
      primary.leftArmIK = w > 0.1 ? { x: 0.12, y: p.shoulderY - 0.02, z: lerpNum(0.24, 0.34, w) } : null;
      primary.rightArmIK = w > 0.1 ? { x: -0.14, y: p.shoulderY - 0.1, z: lerpNum(0.24, 0.36, w) } : null;
      primary.leftHandPose = 'apoyar_palma';
      primary.rightHandPose = 'apoyar_palma';
      primary.expression = 'alivio';
      primary.expressionWeight = 0.85;

      const partner = baseActor(q.hipY);
      partner.rootPos = [halfDist, 0, 0];
      partner.rootRotY = -Math.PI * 0.5;
      partner.jointOverrides = {
        spine: [0.1 * w, -0.04 * w, -sway],
        head: [0.04 * w, 0.24 * w, -0.12 * w],
      };
      partner.leftArmIK = w > 0.1 ? { x: 0.14, y: q.shoulderY - 0.1, z: lerpNum(0.24, 0.36, w) } : null;
      partner.rightArmIK = w > 0.1 ? { x: -0.12, y: q.shoulderY - 0.02, z: lerpNum(0.24, 0.34, w) } : null;
      partner.leftHandPose = 'apoyar_palma';
      partner.rightHandPose = 'apoyar_palma';
      partner.expression = 'alegria';
      partner.expressionWeight = 0.88;

      return {
        id,
        phaseLabel: w > 0.85 ? 'Abrazo sostenido' : cycle < 1 ? 'Acercándose' : 'Soltando suavemente',
        primary,
        partner,
        propState: { kind: 'none', position: [0, 0, 0], rotationY: 0 },
      };
    }

    case 'estrechar_manos': {
      const cycle = ((timeSec % 3.4) + 3.4) % 3.4;
      const reach =
        cycle < 0.7
          ? evaluateEasingCurve(cycle / 0.7, 'ease_in_out')
          : cycle < 2.6
            ? 1
            : 1 - evaluateEasingCurve((cycle - 2.6) / 0.8, 'ease_in_out');
      const pump = cycle >= 0.7 && cycle <= 2.6 ? Math.sin((cycle - 0.7) * Math.PI * 3.1) * 0.055 : 0;
      const contactY = Math.min(p.hipY, q.hipY) + 0.19 + pump;
      const halfDist = 0.46;

      const primary = baseActor(p.hipY);
      primary.rootPos = [-halfDist, 0, 0];
      primary.rootRotY = Math.PI * 0.5;
      primary.jointOverrides = {
        spine: [0.06 * reach, -0.12 * reach, 0],
        head: [0.02 * reach, 0.1 * reach, 0],
      };
      primary.rightArmIK =
        reach > 0.05
          ? { x: -0.04, y: lerpNum(p.hipY + 0.05, contactY, reach), z: lerpNum(0.16, halfDist, reach) }
          : null;
      primary.rightHandPose = reach > 0.4 ? 'agarre_cilindrico' : 'abierta';
      primary.expression = 'sonrisa';
      primary.expressionWeight = 0.82;

      const partner = baseActor(q.hipY);
      partner.rootPos = [halfDist, 0, 0];
      partner.rootRotY = -Math.PI * 0.5;
      partner.jointOverrides = {
        spine: [0.06 * reach, -0.12 * reach, 0],
        head: [0.02 * reach, 0.1 * reach, 0],
      };
      partner.rightArmIK =
        reach > 0.05
          ? { x: -0.04, y: lerpNum(q.hipY + 0.05, contactY, reach), z: lerpNum(0.16, halfDist, reach) }
          : null;
      partner.rightHandPose = reach > 0.4 ? 'agarre_cilindrico' : 'abierta';
      partner.expression = 'sonrisa';
      partner.expressionWeight = 0.85;

      return {
        id,
        phaseLabel: cycle < 0.7 ? 'Extendiendo mano' : cycle <= 2.6 ? 'Apretón sincronizado' : 'Regreso a postura',
        primary,
        partner,
        propState: { kind: 'none', position: [0, 0, 0], rotationY: 0 },
      };
    }

    case 'sentarse_muebles': {
      const seatHeight =
        furnitureVariant === 'sofa' ? 0.41 : furnitureVariant === 'banco' ? 0.48 : 0.45;
      const recline = furnitureVariant === 'sofa' ? -0.14 : furnitureVariant === 'banco' ? 0.04 : -0.05;
      const cycle = ((timeSec % 4.6) + 4.6) % 4.6;
      // 0..1.0 sit down, 1.0..3.6 seated comfortably, 3.6..4.6 stand up cleanly
      const sitAlpha =
        cycle < 1.0
          ? evaluateEasingCurve(cycle / 1.0, 'ease_in_out')
          : cycle < 3.6
            ? 1
            : 1 - evaluateEasingCurve((cycle - 3.6) / 1.0, 'ease_in_out');
      const forwardLeanAnticipation = Math.sin(sitAlpha * Math.PI) * 0.24;

      const seated = computeSeatedFurnitureKinematics({
        seatHeightMeters: seatHeight,
        seatBackOffsetZ: -0.08,
        reclineRad: recline,
        thighLength: p.thighLength,
        shinLength: p.shinLength,
        footHeight: p.footHeight,
        pelvisHalfDepth: p.pelvisD * 0.5,
      });

      const primary = baseActor(p.hipY);
      primary.pelvisPos = [
        0,
        lerpNum(p.hipY, seated.pelvisY, sitAlpha),
        lerpNum(0.18, seated.pelvisZ, sitAlpha),
      ];
      primary.jointOverrides = {
        spine: [lerpNum(0, seated.spineRx, sitAlpha) + forwardLeanAnticipation, 0, 0],
        hipL: [lerpNum(0, seated.hipRx, sitAlpha), 0, 0.05 * sitAlpha],
        kneeL: [lerpNum(0.03, seated.kneeRx, sitAlpha), 0, 0],
        ankleL: [lerpNum(0, seated.ankleRx, sitAlpha), 0, 0],
        hipR: [lerpNum(0, seated.hipRx, sitAlpha), 0, -0.05 * sitAlpha],
        kneeR: [lerpNum(0.03, seated.kneeRx, sitAlpha), 0, 0],
        ankleR: [lerpNum(0, seated.ankleRx, sitAlpha), 0, 0],
        shoulderL: [lerpNum(0.02, -0.34, sitAlpha), 0.1 * sitAlpha, 0.16],
        elbowL: [lerpNum(-0.08, -0.78, sitAlpha), 0, -0.04],
        shoulderR: [lerpNum(0.02, -0.34, sitAlpha), -0.1 * sitAlpha, -0.16],
        elbowR: [lerpNum(-0.08, -0.78, sitAlpha), 0, 0.04],
      };
      primary.expression = sitAlpha > 0.8 ? 'alivio' : 'neutral';
      primary.expressionWeight = 0.6;

      return {
        id,
        phaseLabel:
          sitAlpha > 0.92
            ? `Sentado en ${furnitureVariant} (${seatHeight.toFixed(2)} m)`
            : cycle < 1.0
              ? 'Sentándose con transferencia de peso'
              : 'Incorporándose',
        primary,
        partner: null,
        propState: {
          kind:
            furnitureVariant === 'sofa'
              ? 'furniture_sofa'
              : furnitureVariant === 'banco'
                ? 'furniture_banco'
                : 'furniture_silla',
          position: [0, 0, -0.14],
          rotationY: 0,
        },
      };
    }

    case 'acostarse_levantarse': {
      const cycle = ((timeSec % 6.4) + 6.4) % 6.4;
      // 0..1.2 sit on edge, 1.2..2.4 lie back onto mattress, 2.4..4.4 rest breathing, 4.4..5.4 sit up, 5.4..6.4 stand
      const bedH = 0.46;
      const sitEdge =
        cycle < 1.2
          ? evaluateEasingCurve(cycle / 1.2, 'ease_in_out')
          : cycle < 5.4
            ? 1
            : 1 - evaluateEasingCurve((cycle - 5.4) / 1.0, 'ease_in_out');
      const lieDown =
        cycle < 1.2
          ? 0
          : cycle < 2.4
            ? evaluateEasingCurve((cycle - 1.2) / 1.2, 'ease_in_out')
            : cycle < 4.4
              ? 1
              : cycle < 5.4
                ? 1 - evaluateEasingCurve((cycle - 4.4) / 1.0, 'ease_in_out')
                : 0;

      const seated = computeSeatedFurnitureKinematics({
        seatHeightMeters: bedH,
        seatBackOffsetZ: 0.0,
        reclineRad: 0,
        thighLength: p.thighLength,
        shinLength: p.shinLength,
        footHeight: p.footHeight,
        pelvisHalfDepth: p.pelvisD * 0.5,
      });

      const primary = baseActor(p.hipY);
      // When lying down, rotate pelvis -PI/2 around X (supine along -Z head-to-pillow) and lift legs onto mattress
      const pelvisY = lerpNum(p.hipY, seated.pelvisY, sitEdge) + lieDown * 0.03;
      const pelvisZ = lerpNum(0.32, 0.04, sitEdge) + lieDown * 0.06;
      primary.pelvisPos = [0, pelvisY, pelvisZ];
      primary.jointOverrides = {
        pelvis: [-Math.PI * 0.48 * lieDown, 0, 0],
        spine: [0.06 * sitEdge * (1 - lieDown), 0, 0],
        head: [0.16 * lieDown, Math.sin(timeSec * 0.9) * 0.08 * lieDown, 0],
        hipL: [lerpNum(lerpNum(0, seated.hipRx, sitEdge), 0.08, lieDown), 0, 0.04 * lieDown],
        kneeL: [lerpNum(lerpNum(0.02, seated.kneeRx, sitEdge), 0.14, lieDown), 0, 0],
        ankleL: [lerpNum(lerpNum(0, seated.ankleRx, sitEdge), 0.18, lieDown), 0, 0],
        hipR: [lerpNum(lerpNum(0, seated.hipRx, sitEdge), 0.08, lieDown), 0, -0.04 * lieDown],
        kneeR: [lerpNum(lerpNum(0.02, seated.kneeRx, sitEdge), 0.14, lieDown), 0, 0],
        ankleR: [lerpNum(lerpNum(0, seated.ankleRx, sitEdge), 0.18, lieDown), 0, 0],
        shoulderL: [lerpNum(0.02, -0.18, sitEdge), 0, 0.22 + 0.14 * lieDown],
        elbowL: [-0.28 - 0.22 * lieDown, 0, -0.06],
        shoulderR: [lerpNum(0.02, -0.18, sitEdge), 0, -0.22 - 0.14 * lieDown],
        elbowR: [-0.28 - 0.22 * lieDown, 0, 0.06],
      };
      primary.expression = lieDown > 0.7 ? 'alivio' : 'cansancio';
      primary.expressionWeight = 0.65;

      return {
        id,
        phaseLabel:
          lieDown > 0.85
            ? 'Acostado en cama'
            : cycle < 2.4
              ? 'Acostándose'
              : 'Levantándose de la cama',
        primary,
        partner: null,
        propState: { kind: 'bed', position: [0, 0, -0.26], rotationY: 0 },
      };
    }

    case 'recoger_suelo': {
      const cycle = ((timeSec % 4.2) + 4.2) % 4.2;
      // 0..1.2 crouch & reach floor, 1.2..1.7 grasp, 1.7..3.2 stand holding prop, 3.2..4.2 set down
      const crouch =
        cycle < 1.2
          ? evaluateEasingCurve(cycle / 1.2, 'ease_in_out')
          : cycle < 1.65
            ? 1
            : cycle < 2.9
              ? 1 - evaluateEasingCurve((cycle - 1.65) / 1.25, 'ease_in_out')
              : cycle < 3.5
                ? evaluateEasingCurve((cycle - 2.9) / 0.6, 'ease_in_out')
                : 1 - evaluateEasingCurve((cycle - 3.5) / 0.7, 'ease_in_out');
      const carrying = cycle >= 1.45 && cycle <= 3.55;

      const hipL = -0.82 * crouch;
      const kneeL = 1.18 * crouch;
      const hipR = -0.96 * crouch;
      const kneeR = 1.32 * crouch;
      const ankleL = -(hipL + kneeL) * 0.72;
      const ankleR = -(hipR + kneeR) * 0.72;
      const pelvisY = computeGroundedPelvisY({
        thighLength: p.thighLength,
        shinLength: p.shinLength,
        footHeight: p.footHeight,
        footLength: p.footLength,
        leftHipRx: hipL,
        leftKneeRx: kneeL,
        leftAnkleRx: ankleL,
        rightHipRx: hipR,
        rightKneeRx: kneeR,
        rightAnkleRx: ankleR,
        desiredPelvisY: p.hipY - p.thighLength * 0.56 * crouch,
      });

      const primary = baseActor(p.hipY);
      primary.pelvisPos = [0, pelvisY, -0.05 * crouch];
      primary.jointOverrides = {
        spine: [0.68 * crouch, -0.08 * crouch, 0],
        head: [0.32 * crouch, 0, 0],
        hipL: [hipL, 0, 0.08 * crouch],
        kneeL: [kneeL, 0, 0],
        ankleL: [ankleL, 0, 0],
        hipR: [hipR, 0, -0.08 * crouch],
        kneeR: [kneeR, 0, 0],
        ankleR: [ankleR, 0, 0],
        shoulderL: [0.18 * crouch, 0, 0.28 + 0.14 * crouch],
        elbowL: [-0.24, 0, -0.05],
      };
      // Right arm IK tracks floor parcel during crouch, then holds comfortably at waist when standing
      primary.rightArmIK = carrying
        ? { x: -0.15, y: lerpNum(0.16, p.hipY + 0.18, 1 - crouch), z: lerpNum(0.36, 0.28, 1 - crouch) }
        : crouch > 0.15
          ? { x: -0.14, y: lerpNum(p.hipY, 0.14, crouch), z: lerpNum(0.2, 0.36, crouch) }
          : null;
      primary.rightHandPose = carrying ? 'agarre_cilindrico' : 'abierta';
      primary.expression = carrying && crouch < 0.2 ? 'sonrisa' : 'concentracion';
      primary.expressionWeight = 0.75;

      return {
        id,
        phaseLabel: carrying ? 'Objeto recogido en Socket_HandR' : 'Agachándose hacia el objeto',
        primary,
        partner: null,
        propState: {
          kind: 'ground_box',
          position: [-0.14, 0.08, 0.36],
          rotationY: 0,
          attachTo: carrying ? 'primary_hand_r' : 'world',
        },
      };
    }

    case 'entregar_objeto': {
      const cycle = ((timeSec % 4.4) + 4.4) % 4.4;
      const halfDist = 0.5;
      // 0..1.4 primary extends mug to center, 1.4..2.4 partner reaches and takes ownership at t=1.9, 2.4..4.4 partner brings close
      const extendA =
        cycle < 1.3
          ? evaluateEasingCurve(cycle / 1.3, 'ease_in_out')
          : cycle < 2.2
            ? 1
            : 1 - evaluateEasingCurve(Math.min(1, (cycle - 2.2) / 1.0), 'ease_in_out');
      const extendB =
        cycle < 0.8
          ? 0
          : cycle < 1.85
            ? evaluateEasingCurve((cycle - 0.8) / 1.05, 'ease_in_out')
            : cycle < 2.5
              ? 1
              : 1 - evaluateEasingCurve(Math.min(1, (cycle - 2.5) / 1.1), 'ease_in_out');
      const transferred = cycle >= 1.9;
      const midY = Math.min(p.hipY, q.hipY) + 0.26;

      const primary = baseActor(p.hipY);
      primary.rootPos = [-halfDist, 0, 0];
      primary.rootRotY = Math.PI * 0.5;
      primary.jointOverrides = {
        spine: [0.08 * extendA, -0.1 * extendA, 0],
        head: [0.04 * extendA, 0.06, 0],
      };
      primary.rightArmIK =
        !transferred || extendA > 0.1
          ? {
              x: -0.08,
              y: lerpNum(p.hipY + 0.22, midY, extendA),
              z: lerpNum(0.24, halfDist - 0.02, extendA),
            }
          : null;
      primary.rightHandPose = transferred ? 'abierta' : 'sujetar_taza';
      primary.expression = transferred ? 'alegria' : 'sonrisa';
      primary.expressionWeight = 0.8;

      const partner = baseActor(q.hipY);
      partner.rootPos = [halfDist, 0, 0];
      partner.rootRotY = -Math.PI * 0.5;
      partner.jointOverrides = {
        spine: [0.07 * extendB, -0.08 * extendB, 0],
        head: [0.03 * extendB, 0.06, 0],
      };
      partner.rightArmIK =
        transferred || extendB > 0.05
          ? {
              x: -0.08,
              y: lerpNum(q.hipY + 0.22, midY, extendB),
              z: lerpNum(0.25, halfDist - 0.02, extendB),
            }
          : null;
      partner.rightHandPose = transferred ? 'sujetar_taza' : 'abierta';
      partner.expression = transferred ? 'alegria' : 'curiosidad';
      partner.expressionWeight = 0.85;

      return {
        id,
        phaseLabel: transferred ? 'Objeto transferido al receptor' : 'Extendiendo objeto para entrega',
        primary,
        partner,
        propState: {
          kind: 'handoff_mug',
          position: [0, midY, 0],
          rotationY: 0,
          attachTo: transferred ? 'partner_hand_r' : 'primary_hand_r',
        },
      };
    }

    case 'abrir_cerrar_puerta': {
      const cycle = ((timeSec % 4.8) + 4.8) % 4.8;
      // 0..0.9 reach handle, 0.9..2.5 swing door open, 2.5..3.9 swing closed, 3.9..4.8 release
      const reach =
        cycle < 0.85
          ? evaluateEasingCurve(cycle / 0.85, 'ease_in_out')
          : cycle < 4.0
            ? 1
            : 1 - evaluateEasingCurve((cycle - 4.0) / 0.8, 'ease_in_out');
      const openAlpha =
        cycle < 0.9
          ? 0
          : cycle < 2.4
            ? evaluateEasingCurve((cycle - 0.9) / 1.5, 'ease_in_out')
            : cycle < 2.9
              ? 1
              : cycle < 4.0
                ? 1 - evaluateEasingCurve((cycle - 2.9) / 1.1, 'ease_in_out')
                : 0;
      const doorOpenRad = 0.1 + openAlpha * 0.95; // hinges at x=+0.40, z=+0.58; handle at radius 0.68 along leaf
      const hingeX = 0.44;
      const hingeZ = 0.56;
      const handleRadius = 0.64;
      const handleX = hingeX - Math.cos(doorOpenRad) * handleRadius;
      const handleZ = hingeZ + Math.sin(doorOpenRad) * handleRadius;

      const primary = baseActor(p.hipY);
      primary.jointOverrides = {
        spine: [0.06 * reach, -0.18 * openAlpha, 0],
        head: [0, -0.14 * openAlpha, 0],
        wristR: [0, 0, -0.35 * Math.sin(Math.min(1, openAlpha * 3) * Math.PI)],
      };
      primary.rightArmIK =
        reach > 0.05
          ? {
              x: lerpNum(-0.22, handleX, reach),
              y: lerpNum(p.hipY + 0.06, 0.98, reach),
              z: lerpNum(0.22, handleZ, reach),
            }
          : null;
      primary.rightHandPose = reach > 0.45 ? 'agarre_cilindrico' : 'abierta';
      primary.expression = 'concentracion';
      primary.expressionWeight = 0.55;

      return {
        id,
        phaseLabel: openAlpha > 0.5 ? 'Puerta abierta siguiendo arco IK' : 'Accionando manija de puerta',
        primary,
        partner: null,
        propState: {
          kind: 'door',
          position: [0.04, 0, hingeZ],
          rotationY: 0,
          doorOpenRad,
        },
      };
    }

    case 'comer_beber': {
      const cycle = ((timeSec % 4.2) + 4.2) % 4.2;
      const sip =
        cycle < 1.1
          ? evaluateEasingCurve(cycle / 1.1, 'ease_in_out')
          : cycle < 2.2
            ? 1
            : cycle < 3.3
              ? 1 - evaluateEasingCurve((cycle - 2.2) / 1.1, 'ease_in_out')
              : 0;
      const primary = baseActor(p.hipY);
      primary.jointOverrides = {
        head: [-0.14 * sip, -0.04 * sip, 0],
        wristR: [-0.42 * sip, 0, 0.12 * sip],
      };
      primary.rightArmIK = {
        x: lerpNum(-0.18, -0.05, sip),
        y: lerpNum(p.hipY + 0.24, p.headY - 0.06, sip),
        z: lerpNum(0.32, 0.2, sip),
      };
      primary.rightHandPose = 'sujetar_taza';
      primary.expression = sip > 0.7 ? 'alivio' : 'sonrisa';
      primary.expressionWeight = 0.75;
      primary.viseme = sip > 0.75 ? 'O' : 'silencio';
      primary.visemeStrength = sip > 0.75 ? 0.45 : 0;

      return {
        id,
        phaseLabel: sip > 0.75 ? 'Bebiendo con inclinación natural' : 'Sujetando taza en Socket_HandR',
        primary,
        partner: null,
        propState: { kind: 'mug', position: [0, 0, 0], rotationY: 0, attachTo: 'primary_hand_r' },
      };
    }

    case 'usar_telefono': {
      const cycle = ((timeSec % 4.5) + 4.5) % 4.5;
      // 0..2.2 looking at screen, 2.2..4.5 raising phone to ear & talking!
      const toEar =
        cycle < 1.9
          ? 0
          : cycle < 2.7
            ? evaluateEasingCurve((cycle - 1.9) / 0.8, 'ease_in_out')
            : cycle < 3.9
              ? 1
              : 1 - evaluateEasingCurve((cycle - 3.9) / 0.6, 'ease_in_out');
      const talking = toEar > 0.7;
      const talkOsc = (Math.sin(timeSec * 11.5) + 1) * 0.5;
      const primary = baseActor(p.hipY);
      primary.jointOverrides = {
        head: [lerpNum(0.24, -0.02, toEar), lerpNum(-0.04, -0.1, toEar), -0.08 * toEar],
        wristR: [-0.28 + 0.14 * toEar, -0.18 * toEar, 0.06],
      };
      primary.rightArmIK = {
        x: lerpNum(-0.11, -0.15, toEar),
        y: lerpNum(p.shoulderY - 0.16, p.headY - 0.01, toEar),
        z: lerpNum(0.34, 0.11, toEar),
      };
      primary.rightHandPose = 'sujetar_telefono';
      primary.expression = talking ? 'alegria' : 'curiosidad';
      primary.expressionWeight = 0.78;
      primary.viseme = talking ? (talkOsc > 0.65 ? 'A' : talkOsc > 0.35 ? 'E' : 'O') : 'silencio';
      primary.visemeStrength = talking ? 0.55 : 0;
      primary.gazePitchDeg = lerpNum(-16, 0, toEar);

      return {
        id,
        phaseLabel: talking ? 'Llamada telefónica con labios sincronizados' : 'Consultando pantalla del teléfono',
        primary,
        partner: null,
        propState: { kind: 'phone', position: [0, 0, 0], rotationY: 0, attachTo: 'primary_hand_r' },
      };
    }

    case 'cargar_caja': {
      const stepBob = Math.sin(timeSec * 3.8) * 0.016;
      const carryY = p.hipY + 0.22 + stepBob;
      const primary = baseActor(p.hipY);
      primary.locomotionOverride = 'caminar_lento';
      primary.jointOverrides = {
        spine: [-0.09, 0, 0], // Weight counterbalance lean-back!
        head: [0.06, 0, 0],
      };
      primary.leftArmIK = { x: 0.165, y: carryY, z: 0.31 };
      primary.rightArmIK = { x: -0.165, y: carryY, z: 0.31 };
      primary.leftHandPose = 'agarre_dos_manos';
      primary.rightHandPose = 'agarre_dos_manos';
      primary.expression = 'concentracion';
      primary.expressionWeight = 0.72;

      return {
        id,
        phaseLabel: 'Cargando caja con ambas manos + locomoción compensada',
        primary,
        partner: null,
        propState: {
          kind: 'carry_box',
          position: [0, carryY, 0.31],
          rotationY: 0,
          attachTo: 'primary_both_hands',
        },
      };
    }

    case 'empujar_arrastrar': {
      const cycle = ((timeSec % 4.8) + 4.8) % 4.8;
      // 0..2.4 pushing forward, 2.4..4.8 dragging backward
      const isPulling = cycle >= 2.4;
      const localPhase = isPulling ? (cycle - 2.4) / 2.4 : cycle / 2.4;
      const effort = Math.sin(localPhase * Math.PI);
      const slideZ = isPulling ? lerpNum(0.22, -0.18, evaluateEasingCurve(localPhase, 'ease_in_out')) : lerpNum(-0.18, 0.22, evaluateEasingCurve(localPhase, 'ease_in_out'));
      const stepPhase = timeSec * 5.2;
      const stride = Math.sin(stepPhase) * 0.28 * effort;

      const primary = baseActor(p.hipY);
      primary.rootPos = [0, 0, slideZ];
      primary.pelvisPos = [0, p.hipY - 0.07 * effort, 0];
      primary.jointOverrides = {
        spine: [isPulling ? -0.24 * effort : 0.34 * effort, 0, 0],
        head: [isPulling ? 0.18 * effort : -0.16 * effort, 0, 0],
        hipL: [stride - 0.14 * effort, 0, 0],
        kneeL: [0.24 + Math.max(0, -stride) * 0.65, 0, 0],
        hipR: [-stride - 0.14 * effort, 0, 0],
        kneeR: [0.24 + Math.max(0, stride) * 0.65, 0, 0],
      };
      const crateLocalZ = 0.44;
      const handY = p.hipY + 0.18;
      primary.leftArmIK = { x: 0.19, y: handY, z: crateLocalZ };
      primary.rightArmIK = { x: -0.19, y: handY, z: crateLocalZ };
      primary.leftHandPose = isPulling ? 'agarre_dos_manos' : 'apoyar_palma';
      primary.rightHandPose = isPulling ? 'agarre_dos_manos' : 'apoyar_palma';
      primary.expression = 'determinacion';
      primary.expressionWeight = 0.85;

      return {
        id,
        phaseLabel: isPulling ? 'Arrastrando carga hacia atrás' : 'Empujando carga con transferencia de peso',
        primary,
        partner: null,
        propState: {
          kind: 'heavy_crate',
          position: [0, 0, slideZ + crateLocalZ + 0.22],
          rotationY: 0,
        },
      };
    }

    case 'subir_bajar_escaleras':
    default: {
      const stair = computeStairStepKinematics({
        timeSec,
        direction: stairDirection,
        stepCount: 4,
        stepHeight: 0.175,
        stepDepth: 0.28,
        thighLength: p.thighLength,
        shinLength: p.shinLength,
        footHeight: p.footHeight,
        hipY: p.hipY,
        legColX: p.legColX,
      });
      const sw = Math.sin(timeSec * 4.5);
      const primary = baseActor(p.hipY);
      primary.rootPos = [0, stair.rootY, stair.rootZ];
      primary.pelvisPos = [stair.pelvisShiftX, stair.pelvisY, 0];
      primary.jointOverrides = {
        pelvis: [0, -sw * 0.06, -stair.pelvisShiftX * 1.2],
        spine: [stair.spineRx, sw * 0.07, 0],
        head: [-stair.spineRx * 0.4, 0, 0],
        hipL: [stair.leftLeg.hipPitchX, 0, stair.leftLeg.hipRollZ],
        kneeL: [stair.leftLeg.kneeFlexX, 0, 0],
        ankleL: [stair.leftLeg.anklePitchX, 0, 0],
        hipR: [stair.rightLeg.hipPitchX, 0, stair.rightLeg.hipRollZ],
        kneeR: [stair.rightLeg.kneeFlexX, 0, 0],
        ankleR: [stair.rightLeg.anklePitchX, 0, 0],
        shoulderL: [-sw * 0.34, 0, 0.18],
        elbowL: [-0.38 - Math.max(0, sw) * 0.28, 0, -0.04],
        shoulderR: [sw * 0.34, 0, -0.18],
        elbowR: [-0.38 - Math.max(0, -sw) * 0.28, 0, 0.04],
      };
      primary.expression = 'concentracion';
      primary.expressionWeight = 0.55;

      return {
        id: 'subir_bajar_escaleras',
        phaseLabel: stairDirection === 'up' ? 'Subiendo escalones con IK' : 'Bajando escalones con control',
        primary,
        partner: null,
        propState: { kind: 'stairs', position: [0, 0, 0], rotationY: 0 },
      };
    }
  }
}

// ── REAL MULTI-KEYFRAME CUSTOM CLIP EVALUATOR & EDITOR HELPERS (Point 3) ───

export interface EvaluatedCustomClipFrame {
  normalizedTimeSec: number;
  rootPosition: [number, number, number];
  rootRotationY: number;
  poseSnapshot: HumanRigPoseSnapshot;
  locomotion: HumanLocomotionModeId;
  expressions: Partial<Record<HumanExpressionId, number>>;
  viseme: HumanVisemeId;
  visemeStrength: number;
  gazeYawDeg: number;
  gazePitchDeg: number;
  leftHandPose: HumanHandPoseId;
  rightHandPose: HumanHandPoseId;
  leftArmIK: Vec3Tuple | null;
  rightArmIK: Vec3Tuple | null;
}

function keyframeToPoseSnapshot(
  kf: HumanAnimationKeyframe,
  props: HumanComputedProportions
): HumanRigPoseSnapshot {
  const snap = createNeutralPoseSnapshot(props.hipY);
  const preset = HUMAN_POSE_PRESETS.find((p) => p.id === kf.posePreset);
  if (preset) {
    for (const [k, rot] of Object.entries(preset.joints)) {
      const id = k as HumanJointId;
      if (snap.joints[id]) {
        snap.joints[id] = [rot[0], rot[1], rot[2]];
      }
    }
    if (preset.id === 'sentado') {
      snap.pelvisPos[1] = props.hipY - props.thighLength * 0.72;
    }
  }
  if (kf.jointOffsets) {
    for (const [k, delta] of Object.entries(kf.jointOffsets)) {
      const id = k as HumanJointId;
      if (snap.joints[id] && delta) {
        snap.joints[id] = [
          snap.joints[id][0] + delta[0],
          snap.joints[id][1] + delta[1],
          snap.joints[id][2] + delta[2],
        ];
      }
    }
  }
  return snap;
}

/**
 * Evaluates a multi-keyframe HumanCustomAnimationClip deterministically at any timeSec,
 * interpolating joints, root position/rotation, expressions, visemes, gaze, hand poses, and arm IK targets.
 * Retargets automatically across any compatible human character (Elena, Daniel, Pedro, custom) via `props`!
 */
export function evaluateCustomClipAtTime(
  clip: HumanCustomAnimationClip,
  timeSec: number,
  props: HumanComputedProportions
): EvaluatedCustomClipFrame {
  const dur = Math.max(0.1, clip.durationSec || 2.0);
  const speed = Number.isFinite(clip.speed) ? Math.max(0.1, clip.speed) : 1;
  let localT = timeSec * speed;
  if (clip.loop) {
    localT = ((localT % dur) + dur) % dur;
  } else {
    localT = Math.max(0, Math.min(dur, localT));
  }
  if (clip.reversed) {
    localT = dur - localT;
  }

  const sorted = [...clip.keyframes].sort((a, b) => a.timeSec - b.timeSec);
  if (sorted.length === 0) {
    return {
      normalizedTimeSec: localT,
      rootPosition: [0, 0, 0],
      rootRotationY: 0,
      poseSnapshot: createNeutralPoseSnapshot(props.hipY),
      locomotion: 'reposo',
      expressions: { neutral: 0.2 },
      viseme: 'silencio',
      visemeStrength: 0,
      gazeYawDeg: 0,
      gazePitchDeg: 0,
      leftHandPose: 'relajada',
      rightHandPose: 'relajada',
      leftArmIK: null,
      rightArmIK: null,
    };
  }

  let kfA = sorted[0]!;
  let kfB = sorted[sorted.length - 1]!;
  let rawAlpha = 0;

  if (localT <= sorted[0]!.timeSec) {
    kfA = sorted[0]!;
    kfB = sorted[0]!;
    rawAlpha = 0;
  } else if (localT >= sorted[sorted.length - 1]!.timeSec) {
    kfA = sorted[sorted.length - 1]!;
    kfB = sorted[sorted.length - 1]!;
    rawAlpha = 0;
  } else {
    for (let i = 0; i < sorted.length - 1; i++) {
      const a = sorted[i]!;
      const b = sorted[i + 1]!;
      if (localT >= a.timeSec && localT <= b.timeSec) {
        kfA = a;
        kfB = b;
        const span = Math.max(0.0001, b.timeSec - a.timeSec);
        rawAlpha = (localT - a.timeSec) / span;
        break;
      }
    }
  }

  const w = evaluateEasingCurve(rawAlpha, kfB.easing || kfA.easing || 'ease_in_out');
  const snapA = keyframeToPoseSnapshot(kfA, props);
  const snapB = keyframeToPoseSnapshot(kfB, props);
  const poseSnapshot = blendHumanPoseSnapshots(snapA, snapB, w, 'linear');

  const posA = kfA.rootPosition ?? [0, 0, 0];
  const posB = kfB.rootPosition ?? [0, 0, 0];
  const rootPosition: [number, number, number] = [
    lerpNum(posA[0], posB[0], w),
    lerpNum(posA[1], posB[1], w),
    lerpNum(posA[2], posB[2], w),
  ];
  const rootRotationY = lerpAngleRad(kfA.rootRotationY ?? 0, kfB.rootRotationY ?? 0, w);

  // Blend expressions seamlessly across keyframes
  const expressions: Partial<Record<HumanExpressionId, number>> = {};
  if (kfA.expression === kfB.expression) {
    expressions[kfA.expression] = lerpNum(kfA.expressionWeight, kfB.expressionWeight, w);
  } else {
    if (kfA.expressionWeight * (1 - w) > 0.01) {
      expressions[kfA.expression] = kfA.expressionWeight * (1 - w);
    }
    if (kfB.expressionWeight * w > 0.01) {
      expressions[kfB.expression] = kfB.expressionWeight * w;
    }
  }

  // Blend IK targets smoothly if present on either keyframe
  const blendIK = (
    a?: [number, number, number] | null,
    b?: [number, number, number] | null
  ): Vec3Tuple | null => {
    if (!a && !b) return null;
    if (a && b) {
      return {
        x: lerpNum(a[0], b[0], w),
        y: lerpNum(a[1], b[1], w),
        z: lerpNum(a[2], b[2], w),
      };
    }
    const chosen = w < 0.5 ? a : b;
    return chosen ? { x: chosen[0], y: chosen[1], z: chosen[2] } : null;
  };

  const activeStep = w < 0.5 ? kfA : kfB;
  return {
    normalizedTimeSec: localT,
    rootPosition,
    rootRotationY,
    poseSnapshot,
    locomotion: activeStep.locomotion ?? 'reposo',
    expressions,
    viseme: activeStep.viseme ?? 'silencio',
    visemeStrength: lerpNum(kfA.visemeStrength ?? 0, kfB.visemeStrength ?? 0, w),
    gazeYawDeg: lerpNum(kfA.gazeYawDeg ?? 0, kfB.gazeYawDeg ?? 0, w),
    gazePitchDeg: lerpNum(kfA.gazePitchDeg ?? 0, kfB.gazePitchDeg ?? 0, w),
    leftHandPose: activeStep.leftHandPose ?? activeStep.handPose ?? 'relajada',
    rightHandPose: activeStep.rightHandPose ?? activeStep.handPose ?? 'relajada',
    leftArmIK: blendIK(kfA.leftArmIK, kfB.leftArmIK),
    rightArmIK: blendIK(kfA.rightArmIK, kfB.rightArmIK),
  };
}

export function createStarterReusableClips(): HumanCustomAnimationClip[] {
  return [
    {
      id: 'starter-saludo-expresivo',
      name: 'Saludo expresivo',
      description: 'Mirada curiosa, saludo alegre con mano derecha y regreso relajado.',
      durationSec: 3.0,
      speed: 1.0,
      loop: true,
      reversed: false,
      transitionInSec: 0.35,
      keyframes: [
        {
          id: 'kf-saludo-1',
          timeSec: 0,
          posePreset: 'neutral',
          locomotion: 'reposo',
          expression: 'curiosidad',
          expressionWeight: 0.5,
          gazeYawDeg: -14,
          gazePitchDeg: 0,
          handPose: 'relajada',
          leftHandPose: 'relajada',
          rightHandPose: 'relajada',
          easing: 'ease_in_out',
        },
        {
          id: 'kf-saludo-2',
          timeSec: 0.9,
          posePreset: 'saludar',
          locomotion: 'reposo',
          expression: 'alegria',
          expressionWeight: 0.92,
          viseme: 'A',
          visemeStrength: 0.55,
          gazeYawDeg: 4,
          gazePitchDeg: 4,
          handPose: 'saludar',
          leftHandPose: 'relajada',
          rightHandPose: 'saludar',
          jointOffsets: { head: [-0.04, 0.08, -0.08], spine: [-0.03, 0.05, 0] },
          easing: 'spring',
        },
        {
          id: 'kf-saludo-3',
          timeSec: 2.0,
          posePreset: 'hablar',
          locomotion: 'reposo',
          expression: 'sonrisa',
          expressionWeight: 0.8,
          viseme: 'O',
          visemeStrength: 0.45,
          gazeYawDeg: 0,
          gazePitchDeg: 0,
          handPose: 'abierta',
          leftHandPose: 'abierta',
          rightHandPose: 'abierta',
          easing: 'ease_in_out',
        },
        {
          id: 'kf-saludo-4',
          timeSec: 3.0,
          posePreset: 'neutral',
          locomotion: 'reposo',
          expression: 'sonrisa',
          expressionWeight: 0.4,
          gazeYawDeg: 0,
          gazePitchDeg: 0,
          handPose: 'relajada',
          leftHandPose: 'relajada',
          rightHandPose: 'relajada',
          easing: 'ease_in_out',
        },
      ],
    },
    {
      id: 'starter-revisar-y-senalar',
      name: 'Revisar teléfono y señalar',
      description: 'Baja la vista al teléfono con IK derecho, se sorprende y señala al frente.',
      durationSec: 3.6,
      speed: 1.0,
      loop: true,
      reversed: false,
      transitionInSec: 0.3,
      keyframes: [
        {
          id: 'kf-tel-1',
          timeSec: 0,
          posePreset: 'usar_telefono',
          expression: 'concentracion',
          expressionWeight: 0.7,
          gazeYawDeg: -4,
          gazePitchDeg: -16,
          handPose: 'sujetar_telefono',
          rightArmIK: [-0.12, 1.24, 0.34],
          easing: 'ease_in_out',
        },
        {
          id: 'kf-tel-2',
          timeSec: 1.3,
          posePreset: 'sorprendido',
          expression: 'sorpresa',
          expressionWeight: 0.9,
          gazeYawDeg: 0,
          gazePitchDeg: 2,
          handPose: 'abierta',
          rightArmIK: [-0.18, 1.38, 0.28],
          easing: 'spring',
        },
        {
          id: 'kf-tel-3',
          timeSec: 2.5,
          posePreset: 'senalar',
          expression: 'determinacion',
          expressionWeight: 0.85,
          gazeYawDeg: 10,
          gazePitchDeg: 4,
          handPose: 'senalar',
          rightArmIK: [-0.12, 1.34, 0.5],
          easing: 'ease_in_out',
        },
        {
          id: 'kf-tel-4',
          timeSec: 3.6,
          posePreset: 'usar_telefono',
          expression: 'sonrisa',
          expressionWeight: 0.6,
          gazeYawDeg: -4,
          gazePitchDeg: -12,
          handPose: 'sujetar_telefono',
          rightArmIK: [-0.12, 1.24, 0.34],
          easing: 'ease_in_out',
        },
      ],
    },
  ];
}

export function upsertClipKeyframe(
  clip: HumanCustomAnimationClip,
  keyframe: HumanAnimationKeyframe
): HumanCustomAnimationClip {
  const next = structuredClone(clip);
  const clampedTime = Math.max(0, Math.min(next.durationSec, Number(keyframe.timeSec.toFixed(2))));
  const cleanKf: HumanAnimationKeyframe = {
    ...structuredClone(keyframe),
    id: keyframe.id || `kf-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
    timeSec: clampedTime,
  };
  const existingIdx = next.keyframes.findIndex(
    (k) => (keyframe.id && k.id === keyframe.id) || Math.abs(k.timeSec - clampedTime) < 0.04
  );
  if (existingIdx >= 0) {
    next.keyframes[existingIdx] = cleanKf;
  } else {
    next.keyframes.push(cleanKf);
  }
  next.keyframes.sort((a, b) => a.timeSec - b.timeSec);
  return next;
}

export function removeClipKeyframe(
  clip: HumanCustomAnimationClip,
  index: number
): HumanCustomAnimationClip {
  if (clip.keyframes.length <= 1) return clip;
  const next = structuredClone(clip);
  next.keyframes.splice(index, 1);
  return next;
}

export function duplicateClipKeyframe(
  clip: HumanCustomAnimationClip,
  index: number
): HumanCustomAnimationClip {
  const source = clip.keyframes[index];
  if (!source) return clip;
  const targetTime = Math.min(clip.durationSec, Number((source.timeSec + 0.45).toFixed(2)));
  return upsertClipKeyframe(clip, {
    ...structuredClone(source),
    id: `kf-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
    timeSec: targetTime,
  });
}

export function duplicateAnimationClip(
  source: HumanCustomAnimationClip
): HumanCustomAnimationClip {
  const copy = structuredClone(source);
  copy.id = `clip-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
  copy.name = `${source.name.replace(/\s*\(Copia\)\s*$/i, '')} (Copia)`;
  copy.keyframes = copy.keyframes.map((k, idx) => ({
    ...k,
    id: `${copy.id}-kf-${idx}`,
  }));
  return copy;
}

// ── COMPLEX BIOMECHANICAL ACTION KINEMATICS ENGINE (Parkour, Climb, Kneel, Push, Throw/Catch, Celebration) ──

export type ComplexActionId =
  | 'salto_obstaculo'
  | 'escalar_bloque'
  | 'arrodillarse_inspeccionar'
  | 'empujar_cooperativo'
  | 'lanzar_objeto'
  | 'atrapar_en_salto'
  | 'giro_senalar'
  | 'salto_celebracion_choca_cinco';

export interface ComplexActionMeta {
  id: ComplexActionId;
  label: string;
  description: string;
  defaultDurationSec: number;
}

export const COMPLEX_ACTION_CATALOG: readonly ComplexActionMeta[] = [
  {
    id: 'salto_obstaculo',
    label: 'Salto de obstáculo (Vault)',
    description: 'Anticipación, despegue explosivo, apoyo lateral de mano en el aire, piernas recogidas y aterrizaje amortiguado.',
    defaultDurationSec: 2.2,
  },
  {
    id: 'escalar_bloque',
    label: 'Escalar bloque / plataforma',
    description: 'Agarre con IK bilateral, elevación de rodilla alta, tracción de torso y estabilización en altura.',
    defaultDurationSec: 2.6,
  },
  {
    id: 'arrodillarse_inspeccionar',
    label: 'Arrodillarse e inspeccionar',
    description: 'Descenso controlado a una rodilla, inspección precisa con mano IK y empuje sobre rodilla para levantarse.',
    defaultDurationSec: 4.0,
  },
  {
    id: 'empujar_cooperativo',
    label: 'Empuje pesado cooperativo',
    description: 'Postura anclada de fuerza, inclinación profunda, palmas con IK y pulsos biomecánicos de esfuerzo.',
    defaultDurationSec: 4.5,
  },
  {
    id: 'lanzar_objeto',
    label: 'Lanzamiento atlético',
    description: 'Torsión preparatoria de cadera y hombro, latigazo coordinado de brazo y seguimiento natural.',
    defaultDurationSec: 2.0,
  },
  {
    id: 'atrapar_en_salto',
    label: 'Atrapar en salto con IK',
    description: 'Impulso vertical, extensión bilateral hacia el objeto en vuelo, amortiguación al pecho y caída controlada.',
    defaultDurationSec: 2.2,
  },
  {
    id: 'giro_senalar',
    label: 'Giro rápido y señalar',
    description: 'Pivote dinámico de torso y cabeza con brazo extendido y gesto preciso de dirección.',
    defaultDurationSec: 2.0,
  },
  {
    id: 'salto_celebracion_choca_cinco',
    label: 'Salto y choca esos cinco',
    description: 'Salto alegre con ojos felices (^ ^), choque de palma sincronizado con IK y rebote de celebración.',
    defaultDurationSec: 2.4,
  },
];

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smooth01(t: number): number {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
}

/**
 * Evaluates a complex multi-phase biomechanical action pose deterministically at normalized progress `u` (0..1).
 * Outputs a full PhysicalActorFrame with pelvis vertical arc, multi-joint coordination, IK targets, hand poses & expressions!
 */
export function evaluateComplexActionPose(params: {
  action: ComplexActionId;
  progress: number; // 0..1
  timeSec: number;
  props: HumanComputedProportions;
  handSide?: 'left' | 'right';
  targetLocal?: Vec3Tuple | null;
  expressionOverride?: HumanExpressionId;
  expressionWeight?: number;
}): PhysicalActorFrame {
  const { action, timeSec, props } = params;
  const u = clamp01(params.progress);
  const p = props;
  const sideSign = params.handSide === 'left' ? 1 : -1;

  const frame: PhysicalActorFrame = {
    rootPos: [0, 0, 0],
    rootRotY: 0,
    pelvisPos: [0, p.hipY, 0],
    jointOverrides: {},
    leftArmIK: null,
    rightArmIK: null,
    leftHandPose: 'relajada',
    rightHandPose: 'relajada',
    expression: params.expressionOverride ?? 'determinacion',
    expressionWeight: params.expressionWeight ?? 0.82,
    gazeYawDeg: 0,
    gazePitchDeg: 0,
  };

  switch (action) {
    case 'salto_obstaculo': {
      // Phase 1 (0..0.22): Anticipation crouch
      // Phase 2 (0.22..0.74): Explosive hurdle/vault airborne arc with one-hand plant & tucked legs
      // Phase 3 (0.74..1.0): Cushioned knee-bend landing & athletic recovery
      if (u < 0.22) {
        const c = smooth01(u / 0.22);
        frame.pelvisPos = [0, p.hipY - 0.16 * c, 0];
        frame.jointOverrides = {
          spine: [0.34 * c, 0, 0],
          head: [-0.22 * c, 0, 0],
          hipL: [-0.62 * c, 0, 0.04],
          kneeL: [1.12 * c, 0, 0],
          ankleL: [-0.46 * c, 0, 0],
          hipR: [-0.48 * c, 0, -0.04],
          kneeR: [0.95 * c, 0, 0],
          ankleR: [-0.42 * c, 0, 0],
          shoulderL: [0.58 * c, 0, 0.24],
          elbowL: [-0.65 * c, 0, 0],
          shoulderR: [0.58 * c, 0, -0.24],
          elbowR: [-0.65 * c, 0, 0],
        };
        frame.expression = params.expressionOverride ?? 'concentracion';
        frame.leftHandPose = 'puno';
        frame.rightHandPose = 'puno';
      } else if (u < 0.74) {
        const airU = (u - 0.22) / 0.52;
        const arc = Math.sin(airU * Math.PI); // 0 -> 1 -> 0
        const vaultTilt = Math.sin(airU * Math.PI) * 0.28 * sideSign;
        frame.pelvisPos = [0, p.hipY + arc * 0.62, 0];
        frame.jointOverrides = {
          pelvis: [-0.16 * arc, -0.24 * arc * sideSign, vaultTilt],
          spine: [0.38 * arc, 0.22 * arc * sideSign, -vaultTilt * 0.5],
          chest: [0.14 * arc, 0, 0],
          head: [-0.24 * arc, 0, -vaultTilt * 0.3],
          // Lead leg tucked tightly forward, trail leg folded athletically!
          hipL: [-1.18 * arc - 0.25 * (1 - airU), 0, 0.08 * arc],
          kneeL: [1.65 * arc + 0.3, 0, 0],
          ankleL: [0.32 * arc, 0, 0],
          hipR: [-0.72 * arc + 0.35 * (1 - airU), 0, -0.14 * arc],
          kneeR: [1.45 * arc + 0.25, 0, 0],
          ankleR: [0.38 * arc, 0, 0],
          // Free arm counter-balances upward while vaulting hand plants downward on rail
          shoulderL: [-1.05 * arc, 0, 0.55 * arc + 0.16],
          elbowL: [-0.45 * arc, 0, 0],
          shoulderR: [-0.85 * arc, 0, -0.45 * arc - 0.16],
          elbowR: [-0.22 * arc, 0, 0],
        };
        // Vault support hand plants on barrier during apex!
        if (airU > 0.15 && airU < 0.78) {
          const plantTarget: Vec3Tuple = { x: sideSign * 0.18, y: p.hipY - 0.16, z: 0.26 };
          if (sideSign > 0) {
            frame.leftArmIK = plantTarget;
            frame.leftHandPose = 'apoyar_palma';
          } else {
            frame.rightArmIK = plantTarget;
            frame.rightHandPose = 'apoyar_palma';
          }
        }
        frame.expression = params.expressionOverride ?? 'determinacion';
        frame.expressionWeight = 0.9;
      } else {
        // Cushioned landing compression -> smooth upright recovery
        const landU = (u - 0.74) / 0.26;
        const impact = Math.sin(Math.min(1, landU * 1.35) * Math.PI);
        const rec = smooth01(landU);
        const bend = impact * (1 - rec * 0.65);
        frame.pelvisPos = [0, p.hipY - 0.22 * bend, 0];
        frame.jointOverrides = {
          spine: [0.32 * bend, 0, 0],
          head: [-0.18 * bend, 0, 0],
          hipL: [-0.72 * bend, 0, 0.05],
          kneeL: [1.32 * bend, 0, 0],
          ankleL: [-0.52 * bend, 0, 0],
          hipR: [-0.66 * bend, 0, -0.05],
          kneeR: [1.24 * bend, 0, 0],
          ankleR: [-0.48 * bend, 0, 0],
          shoulderL: [-0.36 * bend, 0, 0.28 * bend + 0.16],
          elbowL: [-0.42 * bend, 0, 0],
          shoulderR: [-0.36 * bend, 0, -0.28 * bend - 0.16],
          elbowR: [-0.42 * bend, 0, 0],
        };
        frame.expression = params.expressionOverride ?? (landU > 0.55 ? 'alegria' : 'concentracion');
        frame.expressionWeight = landU > 0.55 ? 0.78 : 0.7;
      }
      break;
    }

    case 'escalar_bloque': {
      // Phase 1 (0..0.38): Reach up & plant both hands on ledge + lift right knee high onto step
      // Phase 2 (0.38..0.78): Pull body weight smoothly up onto block
      // Phase 3 (0.78..1.0): Stand tall on top of block
      const climbHeight = 0.56;
      if (u < 0.38) {
        const t1 = smooth01(u / 0.38);
        frame.pelvisPos = [0, p.hipY - 0.06 * t1, 0];
        frame.jointOverrides = {
          spine: [0.32 * t1, 0, 0],
          head: [-0.26 * t1, 0, 0],
          hipR: [-1.22 * t1, 0, -0.08 * t1],
          kneeR: [1.58 * t1, 0, 0],
          ankleR: [-0.32 * t1, 0, 0],
          hipL: [0.14 * t1, 0, 0.04],
          kneeL: [0.22 * t1, 0, 0],
          ankleL: [-0.18 * t1, 0, 0],
        };
        frame.leftArmIK = { x: 0.22, y: p.shoulderY + 0.12 * t1, z: 0.34 };
        frame.rightArmIK = { x: -0.22, y: p.shoulderY + 0.12 * t1, z: 0.34 };
        frame.leftHandPose = 'agarre_cilindrico';
        frame.rightHandPose = 'agarre_cilindrico';
      } else if (u < 0.78) {
        const t2 = smooth01((u - 0.38) / 0.40);
        const pullArch = Math.sin(t2 * Math.PI);
        frame.pelvisPos = [0, p.hipY + climbHeight * t2 - 0.05 * pullArch, 0];
        frame.jointOverrides = {
          spine: [0.36 * (1 - t2 * 0.65), 0.10 * pullArch, 0],
          head: [-0.20 * (1 - t2 * 0.6), 0, 0],
          hipR: [-1.22 * (1 - t2), 0, 0],
          kneeR: [1.58 * (1 - t2), 0, 0],
          ankleR: [-0.26 * (1 - t2), 0, 0],
          hipL: [-0.95 * pullArch, 0, 0.06 * pullArch],
          kneeL: [1.35 * pullArch, 0, 0],
          ankleL: [0.22 * pullArch, 0, 0],
        };
        frame.leftArmIK = { x: 0.22, y: p.hipY + 0.35 - 0.22 * t2, z: 0.28 * (1 - t2 * 0.4) };
        frame.rightArmIK = { x: -0.22, y: p.hipY + 0.35 - 0.22 * t2, z: 0.28 * (1 - t2 * 0.4) };
        frame.leftHandPose = 'apoyar_palma';
        frame.rightHandPose = 'apoyar_palma';
      } else {
        const t3 = smooth01((u - 0.78) / 0.22);
        const rem = 1 - t3;
        frame.pelvisPos = [0, p.hipY + climbHeight, 0];
        frame.jointOverrides = {
          spine: [0.12 * rem, 0, 0],
          hipL: [-0.14 * rem, 0, 0],
          kneeL: [0.28 * rem, 0, 0],
          shoulderL: [-0.20 * rem, 0, 0.16],
          shoulderR: [-0.20 * rem, 0, -0.16],
        };
      }
      frame.expression = params.expressionOverride ?? 'determinacion';
      frame.expressionWeight = 0.85;
      break;
    }

    case 'arrodillarse_inspeccionar': {
      // 0..0.22 descend to one knee, 0.22..0.78 inspect with precision IK hand, 0.78..1.0 push off knee & stand
      const downW = u < 0.22 ? smooth01(u / 0.22) : u > 0.78 ? 1 - smooth01((u - 0.78) / 0.22) : 1;
      const inspectScan = u >= 0.22 && u <= 0.78 ? Math.sin(timeSec * 2.4) : 0;
      const kneelDrop = p.thighLength * 0.76 * downW;
      frame.pelvisPos = [0, p.hipY - kneelDrop, 0];
      frame.jointOverrides = {
        spine: [0.34 * downW, 0.08 * inspectScan * downW, 0],
        head: [0.16 * downW, 0.18 * inspectScan * downW, 0.06 * inspectScan * downW],
        // Front left leg bent 90 deg planted, back right knee lowered close to floor
        hipL: [-1.42 * downW, 0, 0.08 * downW],
        kneeL: [1.46 * downW, 0, 0],
        ankleL: [-0.04 * downW, 0, 0],
        hipR: [0.18 * downW, 0, -0.06 * downW],
        kneeR: [1.52 * downW, 0, 0],
        ankleR: [-0.95 * downW, 0, 0],
        // Left palm rests naturally on left thigh/knee for realistic balance & stand-up push!
        shoulderL: [-0.52 * downW, 0, 0.22],
        elbowL: [-0.55 * downW, 0, 0],
      };
      if (downW > 0.45) {
        const inspectTarget = params.targetLocal ?? {
          x: -0.14 + inspectScan * 0.09,
          y: p.hipY - kneelDrop + 0.12 + Math.cos(timeSec * 2.4) * 0.04,
          z: 0.44,
        };
        frame.rightArmIK = inspectTarget;
        frame.rightHandPose = 'senalar';
        frame.leftHandPose = 'apoyar_palma';
      }
      frame.expression = params.expressionOverride ?? 'curiosidad';
      frame.expressionWeight = 0.84;
      frame.gazePitchDeg = -14 * downW;
      break;
    }

    case 'empujar_cooperativo': {
      // Deep athletic braced stance with rhythmic heavy heave pulse!
      const engage = u < 0.15 ? smooth01(u / 0.15) : u > 0.88 ? 1 - smooth01((u - 0.88) / 0.12) : 1;
      const heave = Math.sin(timeSec * 4.4) * 0.5 + 0.5;
      const strain = (0.75 + heave * 0.25) * engage;
      frame.pelvisPos = [0, p.hipY - 0.13 * strain, 0.05 * heave * engage];
      frame.jointOverrides = {
        pelvis: [0.12 * strain, 0, 0],
        spine: [0.46 * strain, Math.sin(timeSec * 2.2) * 0.04 * engage, 0],
        chest: [0.14 * strain, 0, 0],
        head: [-0.28 * strain, 0, 0],
        // Staggered wide power stance: front leg braced, rear leg driving forward
        hipL: [-0.66 * strain, 0, 0.06],
        kneeL: [0.92 * strain, 0, 0],
        ankleL: [-0.26 * strain, 0, 0],
        hipR: [0.44 * strain, 0, -0.06],
        kneeR: [0.34 * strain, 0, 0],
        ankleR: [-0.52 * strain, 0, 0],
      };
      const pushZ = 0.48 + heave * 0.04;
      const pushY = p.hipY + 0.16;
      frame.leftArmIK = { x: 0.21, y: pushY, z: pushZ };
      frame.rightArmIK = { x: -0.21, y: pushY, z: pushZ };
      frame.leftHandPose = 'apoyar_palma';
      frame.rightHandPose = 'apoyar_palma';
      frame.expression = params.expressionOverride ?? 'determinacion';
      frame.expressionWeight = 0.92;
      break;
    }

    case 'lanzar_objeto': {
      // 0..0.42 wind-up coil back, 0.42..0.68 explosive whip release, 0.68..1.0 athletic follow-through!
      let torsoYaw = 0;
      let armPitch = 0;
      let armRoll = -0.18;
      let elbowFlex = -0.25;
      let stepShift = 0;
      let released = false;

      if (u < 0.42) {
        const w = smooth01(u / 0.42);
        torsoYaw = -0.68 * w;
        armPitch = -1.95 * w;
        armRoll = -0.78 * w - 0.16;
        elbowFlex = -1.18 * w;
        stepShift = -0.08 * w;
      } else if (u < 0.68) {
        const r = smooth01((u - 0.42) / 0.26);
        torsoYaw = -0.68 + 1.24 * r;
        armPitch = -1.95 + 0.55 * r;
        armRoll = -0.94 + 0.86 * r;
        elbowFlex = -1.18 + 1.04 * r;
        stepShift = -0.08 + 0.22 * r;
        released = r > 0.52;
      } else {
        const f = smooth01((u - 0.68) / 0.32);
        torsoYaw = 0.56 * (1 - f * 0.55);
        armPitch = -1.40 + 0.95 * f;
        armRoll = -0.08 - 0.12 * f;
        elbowFlex = -0.14 - 0.22 * f;
        stepShift = 0.14 * (1 - f * 0.5);
        released = true;
      }

      frame.pelvisPos = [0, p.hipY - 0.08 * Math.abs(torsoYaw), stepShift];
      frame.jointOverrides = {
        pelvis: [0.06, torsoYaw * 0.42, 0],
        spine: [0.16, torsoYaw * 0.62, 0],
        head: [-0.08, -torsoYaw * 0.75, 0],
        hipL: [-0.36, 0, 0.05],
        kneeL: [0.54, 0, 0],
        ankleL: [-0.18, 0, 0],
        hipR: [0.28, 0, -0.05],
        kneeR: [0.32, 0, 0],
        ankleR: [-0.34, 0, 0],
        shoulderR: [armPitch, 0, armRoll],
        elbowR: [elbowFlex, 0, 0],
        shoulderL: [-0.52 - torsoYaw * 0.35, 0, 0.34],
        elbowL: [-0.65, 0, 0],
      };
      frame.rightHandPose = released ? 'abierta' : 'agarre_cilindrico';
      frame.leftHandPose = 'abierta';
      frame.expression = params.expressionOverride ?? (released ? 'alegria' : 'determinacion');
      frame.expressionWeight = 0.88;
      break;
    }

    case 'atrapar_en_salto': {
      // 0..0.24 crouch anticipation, 0.24..0.68 leaping mid-air reach & catch, 0.68..1.0 tuck-to-chest landing
      if (u < 0.24) {
        const c = smooth01(u / 0.24);
        frame.pelvisPos = [0, p.hipY - 0.14 * c, 0];
        frame.jointOverrides = {
          spine: [0.24 * c, 0, 0],
          head: [-0.28 * c, 0, 0],
          hipL: [-0.54 * c, 0, 0.06],
          kneeL: [0.98 * c, 0, 0],
          ankleL: [-0.42 * c, 0, 0],
          hipR: [-0.54 * c, 0, -0.06],
          kneeR: [0.98 * c, 0, 0],
          ankleR: [-0.42 * c, 0, 0],
        };
        frame.leftArmIK = { x: 0.24, y: p.shoulderY + 0.12 * c, z: 0.36 };
        frame.rightArmIK = { x: -0.24, y: p.shoulderY + 0.12 * c, z: 0.36 };
        frame.leftHandPose = 'abierta';
        frame.rightHandPose = 'abierta';
        frame.expression = params.expressionOverride ?? 'sorpresa';
        frame.expressionWeight = 0.72;
      } else if (u < 0.68) {
        const airU = (u - 0.24) / 0.44;
        const arc = Math.sin(airU * Math.PI);
        const caught = airU > 0.48;
        frame.pelvisPos = [0, p.hipY + arc * 0.46, 0];
        frame.jointOverrides = {
          pelvis: [-0.08 * arc, 0, 0],
          spine: [-0.14 * arc, 0, 0],
          head: [-0.26 * arc, 0, 0],
          hipL: [-0.52 * arc, 0, 0.08 * arc],
          kneeL: [0.96 * arc, 0, 0],
          ankleL: [0.24 * arc, 0, 0],
          hipR: [-0.34 * arc, 0, -0.08 * arc],
          kneeR: [0.84 * arc, 0, 0],
          ankleR: [0.24 * arc, 0, 0],
        };
        const reachTarget = params.targetLocal ?? {
          x: 0,
          y: p.shoulderY + 0.32 * arc + (caught ? -0.12 : 0.08),
          z: caught ? 0.30 : 0.44,
        };
        frame.leftArmIK = { x: reachTarget.x + 0.11, y: reachTarget.y, z: reachTarget.z };
        frame.rightArmIK = { x: reachTarget.x - 0.11, y: reachTarget.y, z: reachTarget.z };
        frame.leftHandPose = caught ? 'agarre_dos_manos' : 'abierta';
        frame.rightHandPose = caught ? 'agarre_dos_manos' : 'abierta';
        frame.expression = params.expressionOverride ?? (caught ? 'alegria' : 'asombro');
        frame.expressionWeight = 0.9;
      } else {
        const landU = (u - 0.68) / 0.32;
        const bend = Math.sin(Math.min(1, landU * 1.4) * Math.PI) * (1 - landU * 0.65);
        frame.pelvisPos = [0, p.hipY - 0.16 * bend, 0];
        frame.jointOverrides = {
          spine: [0.20 * bend, 0, 0],
          hipL: [-0.52 * bend, 0, 0.05],
          kneeL: [0.98 * bend, 0, 0],
          ankleL: [-0.42 * bend, 0, 0],
          hipR: [-0.52 * bend, 0, -0.05],
          kneeR: [0.98 * bend, 0, 0],
          ankleR: [-0.42 * bend, 0, 0],
        };
        // Hold caught object securely close to chest!
        frame.leftArmIK = { x: 0.11, y: p.hipY + 0.24, z: 0.28 };
        frame.rightArmIK = { x: -0.11, y: p.hipY + 0.24, z: 0.28 };
        frame.leftHandPose = 'agarre_dos_manos';
        frame.rightHandPose = 'agarre_dos_manos';
        frame.expression = params.expressionOverride ?? 'alegria';
        frame.expressionWeight = 0.92;
      }
      break;
    }

    case 'giro_senalar': {
      const turn = smooth01(u / 0.45);
      const hold = Math.sin(timeSec * 3.0) * 0.04;
      frame.pelvisPos = [0, p.hipY - 0.03 * Math.sin(turn * Math.PI), 0];
      frame.jointOverrides = {
        pelvis: [0, 0.22 * turn, 0],
        spine: [0.08 * turn, 0.26 * turn, 0],
        head: [-0.06 * turn, 0.18 * turn, 0],
        hipL: [-0.12 * turn, 0, 0.04],
        kneeL: [0.18 * turn, 0, 0],
        hipR: [0.10 * turn, 0, -0.04],
        kneeR: [0.14 * turn, 0, 0],
        shoulderL: [-0.18 * turn, 0, 0.24],
        elbowL: [-0.48 * turn, 0, 0],
        shoulderR: [-1.42 * turn + hold, -0.22 * turn, -0.18],
        elbowR: [-0.10, 0, 0],
      };
      frame.rightHandPose = 'senalar';
      frame.leftHandPose = 'relajada';
      frame.expression = params.expressionOverride ?? 'determinacion';
      frame.expressionWeight = 0.85;
      break;
    }

    case 'salto_celebracion_choca_cinco':
    default: {
      // 0..0.20 joyful crouch -> 0.20..0.72 upbeat jump + high-five slap apex -> 0.72..1.0 happy bounce
      if (u < 0.20) {
        const c = smooth01(u / 0.20);
        frame.pelvisPos = [0, p.hipY - 0.12 * c, 0];
        frame.jointOverrides = {
          spine: [0.16 * c, 0, 0],
          hipL: [-0.46 * c, 0, 0.05],
          kneeL: [0.88 * c, 0, 0],
          ankleL: [-0.38 * c, 0, 0],
          hipR: [-0.46 * c, 0, -0.05],
          kneeR: [0.88 * c, 0, 0],
          ankleR: [-0.38 * c, 0, 0],
        };
      } else if (u < 0.72) {
        const airU = (u - 0.20) / 0.52;
        const arc = Math.sin(airU * Math.PI);
        frame.pelvisPos = [0, p.hipY + arc * 0.34, 0];
        frame.jointOverrides = {
          spine: [-0.08 * arc, sideSign * 0.16 * arc, 0],
          head: [-0.08 * arc, 0, sideSign * 0.08 * arc],
          hipL: [0.12 * arc, 0, 0.08 * arc],
          kneeL: [0.64 * arc, 0, 0],
          hipR: [0.12 * arc, 0, -0.08 * arc],
          kneeR: [0.64 * arc, 0, 0],
          shoulderL: sideSign < 0 ? [-0.45 * arc, 0, 0.65 * arc + 0.16] : [-2.35 * arc, 0, 0.28],
          elbowL: sideSign < 0 ? [-0.35 * arc, 0, 0] : [-0.25 * arc, 0, 0],
          shoulderR: sideSign > 0 ? [-0.45 * arc, 0, -0.65 * arc - 0.16] : [-2.35 * arc, 0, -0.28],
          elbowR: sideSign > 0 ? [-0.35 * arc, 0, 0] : [-0.25 * arc, 0, 0],
        };
        const slapTarget = params.targetLocal ?? {
          x: sideSign * 0.16,
          y: p.shoulderY + 0.42 * arc,
          z: 0.34,
        };
        if (sideSign > 0) {
          frame.leftArmIK = slapTarget;
          frame.leftHandPose = 'saludar';
        } else {
          frame.rightArmIK = slapTarget;
          frame.rightHandPose = 'saludar';
        }
      } else {
        const bU = (u - 0.72) / 0.28;
        const bounce = Math.sin(bU * Math.PI) * (1 - bU * 0.5);
        frame.pelvisPos = [0, p.hipY - 0.09 * bounce, 0];
        frame.jointOverrides = {
          hipL: [-0.30 * bounce, 0, 0.04],
          kneeL: [0.58 * bounce, 0, 0],
          hipR: [-0.30 * bounce, 0, -0.04],
          kneeR: [0.58 * bounce, 0, 0],
          shoulderL: [-0.22 * bounce, 0, 0.24],
          shoulderR: [-0.22 * bounce, 0, -0.24],
        };
      }
      frame.expression = params.expressionOverride ?? 'alegria';
      frame.expressionWeight = 0.96;
      break;
    }
  }

  return frame;
}

