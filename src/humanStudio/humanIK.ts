import { underwearKindFor, type UnderwearKind } from './humanGarmentLayers';
import type {
  HumanBodySculptConfig,
  HumanBottomStyleId,
  HumanOutfitEntry,
  HumanSocketId,
  HumanTopStyleId,
} from './humanTypes';

export interface Vec3Tuple {
  x: number;
  y: number;
  z: number;
}

export interface TwoBoneArmIKSolution {
  shoulderPitchX: number;
  shoulderYawY: number;
  shoulderRollZ: number;
  elbowFlexX: number;
  reached: boolean;
  clampedDistance: number;
}

export interface HumanSocketSpec {
  id: HumanSocketId;
  nodeName: string;
  label: string;
  parentJoint: 'wristR' | 'wristL' | 'head' | 'spine' | 'pelvis' | 'chest';
  localOffset: [number, number, number];
  localRotation: [number, number, number];
  typicalUses: readonly string[];
}

export const HUMAN_SOCKET_SPECS: readonly HumanSocketSpec[] = [
  {
    id: 'hand_r',
    nodeName: 'Socket_HandR',
    label: 'Mano derecha',
    parentJoint: 'wristR',
    localOffset: [0, -0.048, 0.022],
    localRotation: [0, 0, 0],
    typicalUses: ['telefono', 'taza', 'botella', 'herramientas', 'puerta'],
  },
  {
    id: 'hand_l',
    nodeName: 'Socket_HandL',
    label: 'Mano izquierda',
    parentJoint: 'wristL',
    localOffset: [0, -0.048, 0.022],
    localRotation: [0, 0, 0],
    typicalUses: ['libro', 'caja', 'taza'],
  },
  {
    id: 'head',
    nodeName: 'Socket_Head',
    label: 'Cabeza / coronilla',
    parentJoint: 'head',
    localOffset: [0, 0.11, 0],
    localRotation: [0, 0, 0],
    typicalUses: ['gorra', 'sombrero', 'casco', 'audifonos'],
  },
  {
    id: 'back',
    nodeName: 'Socket_Back',
    label: 'Espalda',
    parentJoint: 'spine',
    localOffset: [0, 0.24, -0.14],
    localRotation: [0, 0, 0],
    typicalUses: ['mochila', 'equipo', 'capa'],
  },
  {
    id: 'waist',
    nodeName: 'Socket_Waist',
    label: 'Cintura / cadera',
    parentJoint: 'pelvis',
    localOffset: [-0.14, 0.03, 0.02],
    localRotation: [0, 0, 0],
    typicalUses: ['cinturon', 'bolsa_herramientas', 'radio'],
  },
  {
    id: 'chest',
    nodeName: 'Socket_Chest',
    label: 'Pecho',
    parentJoint: 'chest',
    localOffset: [0, 0.04, 0.115],
    localRotation: [0, 0, 0],
    typicalUses: ['credencial', 'microfono', 'collar'],
  },
];

function clamp(v: number, lo: number, hi: number): number {
  if (!Number.isFinite(v)) return lo;
  return Math.max(lo, Math.min(hi, v));
}

/**
 * Analytical 2-bone arm IK solver in character local space (+Y up, +Z forward, +X left, -X right).
 * Neutral arm hangs along -Y; negative shoulder X pitches arm forward (+Z), negative elbow X flexes forearm forward/up.
 * Guarantees finite, anatomically clamped joint Euler angles (zero NaN, zero backward elbow snap).
 */
export function solveTwoBoneArmIK(params: {
  side: -1 | 1; // -1 = Right (-X), +1 = Left (+X)
  shoulderPos: Vec3Tuple;
  targetPos: Vec3Tuple;
  upperLen: number;
  lowerLen: number;
  outwardBias?: number;
}): TwoBoneArmIKSolution {
  const { side, shoulderPos, targetPos, upperLen, lowerLen, outwardBias = 0.14 } = params;
  const L1 = Math.max(0.08, upperLen);
  const L2 = Math.max(0.08, lowerLen);

  const dx = targetPos.x - shoulderPos.x;
  const dy = targetPos.y - shoulderPos.y;
  const dz = targetPos.z - shoulderPos.z;
  const rawDist = Math.hypot(dx, dy, dz);

  const minReach = Math.abs(L1 - L2) + 0.035;
  const maxReach = (L1 + L2) * 0.985;
  const d = clamp(rawDist, minReach, maxReach);
  const reached = rawDist <= maxReach + 0.015;

  // Law of cosines for shoulder elevation offset & interior elbow bend
  const cosShoulderOffset = clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1);
  const shoulderOffset = Math.acos(cosShoulderOffset);

  const cosElbow = clamp((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1);
  const elbowBend = clamp(Math.PI - Math.acos(cosElbow), 0.08, 2.38);

  // Direction from shoulder to target relative to neutral -Y arm vector
  const downDist = -dy; // positive when target is below shoulder
  const forwardPitch = Math.atan2(dz, Math.max(0.02, Math.hypot(downDist, Math.abs(dx) * 0.35)));
  const directPitch = Math.atan2(dz, downDist); // 0 = straight down, +PI/2 = forward, +PI = straight up

  // Upper arm angles: shoulder swings slightly behind direct vector so forearm folds forward naturally
  const basePitch = Number.isFinite(directPitch) ? directPitch : forwardPitch;
  const shoulderPitchX = clamp(-(basePitch - shoulderOffset * 0.72), -2.55, 0.95);

  // Lateral abduction / adduction (note: for -Y arm, +Z roll abducts Left (+X), -Z roll abducts Right (-X))
  const lateralRatio = clamp((dx * side) / Math.max(0.12, d), -0.95, 0.95);
  const lateralAngle = Math.asin(lateralRatio);
  const shoulderRollZ = clamp(side * (outwardBias + lateralAngle * 0.85), -1.45, 1.45);

  // Gentle inward yaw when target crosses toward torso centerline
  const crossCenter = clamp((-dx * side) / Math.max(0.15, d), -0.75, 0.75);
  const shoulderYawY = clamp(side * crossCenter * 0.65, -0.85, 0.85);

  // Negative elbow X bends forearm forward/up toward chest/face
  const elbowFlexX = clamp(-elbowBend, -2.35, -0.06);

  return {
    shoulderPitchX,
    shoulderYawY,
    shoulderRollZ,
    elbowFlexX,
    reached,
    clampedDistance: d,
  };
}

export interface WardrobeBodyMask {
  isDress: boolean;
  isUnderwear: boolean;
  isOpenOuterLayer: boolean;
  hideLowerTorsoSkin: boolean;
  hideThighsWithSkirt: boolean;
  outerClearanceScale: number;
  waistClearanceScale: number;
  sleeveMode: 'none' | 'short' | 'rolled' | 'long' | 'inner_short';
  /** HP2.3: fracción del muslo (desde la cadera) cubierta por la prenda inferior (1 pantalón, 0.32 short de correr). */
  thighCover: number;
  /** HP2.3: fracción de la pierna (desde la rodilla) cubierta por la prenda inferior. */
  shinCover: number;
  /** HP2.3: la prenda inferior se ciñe a la anatomía (leggings): sigue cuádriceps, rodilla y gemelos. */
  hugLegs: boolean;
  /** HP2.3: bajo esta fracción de la altura del torso la piel queda al aire (top deportivo). 0 = cubierto. */
  torsoBareBelow: number;
  /** HP2.3: sobre esta fracción del torso, escote/hombros al aire (tirantes). 1 = cubierto hasta el cuello. */
  necklineBareAbove: number;
  /** HP2.3: tirantes sobre los hombros (camiseta de tirantes / top deportivo). */
  straps: boolean;
  /** HP2.3: capa base de ropa interior según edad/género (mujer: top + short; hombre: bóxer; niños: playera + short). */
  underwearKind: UnderwearKind;
  /** HP2.3: tronco sin prenda superior (hombre en ropa interior). */
  bareTorso: boolean;
}

/**
 * Computes deterministic wardrobe layering & clipping-prevention clearances based on
 * outfit slots and character body build (delgada / atletica / robusta).
 */
export function computeWardrobeBodyMask(
  outfit: Pick<HumanOutfitEntry, 'topStyle' | 'bottomStyle' | 'topFit'>,
  body: Pick<HumanBodySculptConfig, 'complexion' | 'chestWidth' | 'waistWidth'> & { baseMesh?: string }
): WardrobeBodyMask {
  const top: HumanTopStyleId = outfit.topStyle;
  const bottom: HumanBottomStyleId = outfit.bottomStyle;

  const isDress = top === 'vestido' || bottom === 'vestido';
  const isUnderwear = top === 'ropa_interior' || bottom === 'ropa_interior';
  const isOpenOuterLayer =
    !isDress &&
    !isUnderwear &&
    (top === 'camisa_abierta_playera' ||
      top === 'chamarra' ||
      top === 'abrigo' ||
      top === 'chaleco');

  // Extra radial clearance on fuller builds so outer jackets/belts never Z-fight inner tees
  const buildFactor =
    body.complexion === 'robusta' || body.complexion === 'musculosa'
      ? 1.035
      : body.complexion === 'atletica'
        ? 1.015
        : 1.0;

  const baseFit = clamp(outfit.topFit || 1, 0.86, 1.2);
  const outerClearanceScale = Math.max(1.06, baseFit * 1.075 * buildFactor);
  const waistClearanceScale = Math.max(1.04, buildFactor * 1.055);

  const underwearKind = underwearKindFor(body.baseMesh);
  const underwearTop = top === 'ropa_interior';
  let sleeveMode: WardrobeBodyMask['sleeveMode'] = 'long';
  if (underwearTop) {
    sleeveMode = underwearKind === 'nino' ? 'short' : 'none';
  } else if (top === 'camisa_abierta_playera') {
    sleeveMode = 'rolled';
  } else if (
    top === 'camiseta' ||
    top === 'playera' ||
    top === 'polo' ||
    top === 'uniforme_intechnology' ||
    top === 'vestido'
  ) {
    sleeveMode = 'short';
  } else if (top === 'chaleco') {
    sleeveMode = 'inner_short';
  } else if (top === 'tirantes' || top === 'top_deportivo') {
    sleeveMode = 'none';
  }
  const athleticTop = top === 'tirantes' || top === 'top_deportivo';
  const thighCover =
    isDress || bottom === 'falda'
      ? 0
      : bottom === 'shorts_deportivo'
        ? 0.32
        : bottom === 'ropa_interior'
          ? underwearKind === 'nino'
            ? 0.5
            : underwearKind === 'hombre'
              ? 0.38
              : 0.24
          : bottom === 'shorts'
            ? 0.78
            : 1;
  const shinCover = thighCover < 1 ? 0 : bottom === 'leggings' ? 0.88 : 0.96;

  return {
    isDress,
    isUnderwear,
    isOpenOuterLayer,
    hideLowerTorsoSkin: !isUnderwear,
    hideThighsWithSkirt: isDress || bottom === 'falda',
    outerClearanceScale,
    waistClearanceScale,
    sleeveMode,
    thighCover,
    shinCover,
    hugLegs: bottom === 'leggings',
    torsoBareBelow: top === 'top_deportivo' ? 0.5 : underwearTop && underwearKind === 'mujer' ? 0.48 : 0,
    necklineBareAbove: athleticTop ? 0.78 : underwearTop && underwearKind === 'mujer' ? 0.74 : 1,
    straps: athleticTop || (underwearTop && underwearKind === 'mujer'),
    underwearKind,
    bareTorso: underwearTop && underwearKind === 'hombre',
  };
}

/**
 * Computes minimum pelvis Y so neither foot sinks below ground y = 0 given current leg angles.
 */
export function computeGroundedPelvisY(params: {
  thighLength: number;
  shinLength: number;
  footHeight: number;
  footLength: number;
  leftHipRx: number;
  leftKneeRx: number;
  leftAnkleRx: number;
  rightHipRx: number;
  rightKneeRx: number;
  rightAnkleRx: number;
  desiredPelvisY: number;
}): number {
  const {
    thighLength,
    shinLength,
    footHeight,
    footLength,
    leftHipRx,
    leftKneeRx,
    leftAnkleRx,
    rightHipRx,
    rightKneeRx,
    rightAnkleRx,
    desiredPelvisY,
  } = params;

  const legReach = (hipRx: number, kneeRx: number, ankleRx: number) =>
    thighLength * Math.cos(hipRx) +
    shinLength * Math.cos(hipRx + kneeRx) +
    footHeight +
    Math.abs(Math.sin(ankleRx)) * footLength * 0.42;

  const minFloorY = Math.max(
    legReach(leftHipRx, leftKneeRx, leftAnkleRx),
    legReach(rightHipRx, rightKneeRx, rightAnkleRx)
  );
  return Math.max(desiredPelvisY, minFloorY + 0.004);
}

export interface TwoBoneLegIKSolution {
  hipPitchX: number;
  hipRollZ: number;
  kneeFlexX: number;
  anklePitchX: number;
  reached: boolean;
}

/**
 * Analytical 2-bone leg IK solver (+Y up, +Z forward).
 * Guarantees knees ALWAYS flex forward/anatomically (kneeFlexX >= 0, never inverted backward).
 */
export function solveTwoBoneLegIK(params: {
  hipPos: Vec3Tuple;
  ankleTarget: Vec3Tuple;
  thighLength: number;
  shinLength: number;
  keepFootLevel?: boolean;
}): TwoBoneLegIKSolution {
  const { hipPos, ankleTarget, thighLength, shinLength, keepFootLevel = true } = params;
  const L1 = Math.max(0.12, thighLength);
  const L2 = Math.max(0.12, shinLength);

  const dx = ankleTarget.x - hipPos.x;
  const dy = ankleTarget.y - hipPos.y;
  const dz = ankleTarget.z - hipPos.z;
  const rawDist = Math.hypot(dx, dy, dz);

  const minReach = Math.abs(L1 - L2) + 0.04;
  const maxReach = (L1 + L2) * 0.992;
  const d = clamp(rawDist, minReach, maxReach);
  const reached = rawDist <= maxReach + 0.02;

  const cosHipOffset = clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1);
  const hipOffset = Math.acos(cosHipOffset);

  const cosKnee = clamp((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1);
  const kneeFlexX = clamp(Math.PI - Math.acos(cosKnee), 0, 2.28);

  const downDist = Math.max(0.02, -dy);
  const directPitch = Math.atan2(dz, downDist); // positive when foot is forward (+Z)
  // Negative hip X swings thigh forward (+Z); knee bends backward relative to thigh (+X)
  const hipPitchX = clamp(-(directPitch + hipOffset), -2.05, 0.85);
  const hipRollZ = clamp(Math.atan2(dx, downDist) * 0.55, -0.35, 0.35);
  const anklePitchX = keepFootLevel ? clamp(-(hipPitchX + kneeFlexX), -0.68, 0.68) : 0;

  return {
    hipPitchX,
    hipRollZ,
    kneeFlexX,
    anklePitchX,
    reached,
  };
}

export interface SeatedKinematicsResult {
  pelvisY: number;
  pelvisZ: number;
  hipRx: number;
  kneeRx: number;
  ankleRx: number;
  spineRx: number;
}

/**
 * Computes exact hip/knee/ankle angles and pelvis height so the character sits cleanly on
 * chairs, sofas, or benches of different heights while keeping BOTH feet planted flat at y = 0.
 */
export function computeSeatedFurnitureKinematics(params: {
  seatHeightMeters: number;
  seatBackOffsetZ?: number;
  reclineRad?: number;
  thighLength: number;
  shinLength: number;
  footHeight: number;
  pelvisHalfDepth: number;
}): SeatedKinematicsResult {
  const {
    seatHeightMeters,
    seatBackOffsetZ = -0.04,
    reclineRad = -0.06,
    thighLength,
    shinLength,
    footHeight,
    pelvisHalfDepth,
  } = params;

  const pelvisY = Math.max(footHeight + 0.14, seatHeightMeters + pelvisHalfDepth * 0.42);
  // Desired ankle target sits comfortably in front of knees on the floor (y = footHeight)
  const kneeForwardZ = Math.min(thighLength * 0.92, Math.max(0.24, thighLength * 0.86));
  const sol = solveTwoBoneLegIK({
    hipPos: { x: 0, y: pelvisY, z: seatBackOffsetZ },
    ankleTarget: { x: 0, y: footHeight, z: seatBackOffsetZ + kneeForwardZ + 0.04 },
    thighLength,
    shinLength,
    keepFootLevel: true,
  });

  return {
    pelvisY,
    pelvisZ: seatBackOffsetZ,
    hipRx: sol.hipPitchX,
    kneeRx: sol.kneeFlexX,
    ankleRx: sol.anklePitchX,
    spineRx: reclineRad,
  };
}

export interface StairKinematicsResult {
  rootY: number;
  rootZ: number;
  pelvisY: number;
  pelvisShiftX: number;
  spineRx: number;
  leftLeg: TwoBoneLegIKSolution;
  rightLeg: TwoBoneLegIKSolution;
}

/**
 * Evaluates alternating stair climbing or descending kinematics on steps of fixed riser/tread
 * so feet step cleanly onto each tread without clipping through risers.
 */
export function computeStairStepKinematics(params: {
  timeSec: number;
  direction: 'up' | 'down';
  stepCount?: number;
  stepHeight?: number;
  stepDepth?: number;
  thighLength: number;
  shinLength: number;
  footHeight: number;
  hipY: number;
  legColX: number;
}): StairKinematicsResult {
  const {
    timeSec,
    direction,
    stepCount = 4,
    stepHeight = 0.175,
    stepDepth = 0.28,
    thighLength,
    shinLength,
    footHeight,
    hipY,
    legColX,
  } = params;

  const stepsPerSec = 1.45;
  const totalCycle = stepCount;
  const rawProgress = ((timeSec * stepsPerSec) % totalCycle + totalCycle) % totalCycle;
  const progress = direction === 'up' ? rawProgress : totalCycle - rawProgress;

  // Determine active step index & swing phase for left/right feet
  const stepIndex = Math.floor(progress);
  const frac = progress - stepIndex; // 0..1 within current step
  const smoothFrac = frac * frac * (3 - 2 * frac);
  const swingArcY = Math.sin(frac * Math.PI) * (stepHeight * 0.65);

  const isLeftSwing = stepIndex % 2 === 0;
  const stanceStep = stepIndex;
  const prevStep = Math.max(0, stepIndex - 1);
  const nextStep = Math.min(stepCount, stepIndex + 1);

  const swingFromY = (direction === 'up' ? prevStep : nextStep) * stepHeight;
  const swingToY = (direction === 'up' ? nextStep : prevStep) * stepHeight;
  const swingFromZ = (direction === 'up' ? prevStep : nextStep) * stepDepth;
  const swingToZ = (direction === 'up' ? nextStep : prevStep) * stepDepth;

  const stanceY = stanceStep * stepHeight;
  const stanceZ = stanceStep * stepDepth;
  const swingY = swingFromY + (swingToY - swingFromY) * smoothFrac + swingArcY;
  const swingZ = swingFromZ + (swingToZ - swingFromZ) * smoothFrac;

  const leftFootY = isLeftSwing ? swingY : stanceY;
  const leftFootZ = isLeftSwing ? swingZ : stanceZ;
  const rightFootY = isLeftSwing ? stanceY : swingY;
  const rightFootZ = isLeftSwing ? stanceZ : swingZ;

  // Pelvis tracks average progression smoothly over the supporting foot
  const rootY = progress * stepHeight;
  const rootZ = progress * stepDepth - (stepCount * stepDepth) * 0.5;
  const pelvisShiftX = (isLeftSwing ? -1 : 1) * 0.028 * Math.sin(frac * Math.PI);
  const pelvisLocalY = hipY - 0.045 + Math.sin(frac * Math.PI) * 0.02;

  const leftLeg = solveTwoBoneLegIK({
    hipPos: { x: legColX + pelvisShiftX, y: rootY + pelvisLocalY, z: rootZ },
    ankleTarget: { x: legColX, y: leftFootY + footHeight, z: leftFootZ - (stepCount * stepDepth) * 0.5 },
    thighLength,
    shinLength,
    keepFootLevel: true,
  });
  const rightLeg = solveTwoBoneLegIK({
    hipPos: { x: -legColX + pelvisShiftX, y: rootY + pelvisLocalY, z: rootZ },
    ankleTarget: { x: -legColX, y: rightFootY + footHeight, z: rightFootZ - (stepCount * stepDepth) * 0.5 },
    thighLength,
    shinLength,
    keepFootLevel: true,
  });

  return {
    rootY,
    rootZ,
    pelvisY: pelvisLocalY,
    pelvisShiftX,
    spineRx: direction === 'up' ? 0.16 : -0.07,
    leftLeg,
    rightLeg,
  };
}

