/**
 * PEDRO 3D STUDIO — Human Locomotion Engine 2.0
 * Universal Deterministic Human Locomotion & Body-Layer Solver
 *
 * Frame-rate independent evaluation at any timestamp `timeSec`.
 * Coordinates:
 *   - 7-phase human gait cycle (12 walk variants + 6 run/jog variants)
 *   - Exact zero-slip stance foot-locking synchronized with displacement velocity
 *   - Analytical 2-bone lower-limb IK + terrain height & normal alignment
 *   - 8 turn & directional maneuvers (stepping pivots, banked turns, sidestep, reverse)
 *   - 7 jump & landing maneuvers (7-phase choreography + configurable gravity)
 *   - 6 continuous acceleration / deceleration transitions (exact phase integral)
 *   - Per-character seeded secondary motion (breathing, sway, weight-shift, head stab)
 *   - Layered body blending (locomotion + torso + head/neck + arms + facial + secondary)
 *   - Legacy v1 comparator evaluator for A/B visual inspection
 */

import type {
  HumanProportions,
  JumpVariantId,
  LocomotionLabConfig,
  LocomotionLayerConfig,
  LocomotionMotionId,
  LocomotionParameters,
  RunVariantId,
  TestCourseId,
  TransitionVariantId,
  TurnVariantId,
  WalkVariantId,
} from './LocomotionConfig';
import {
  COURSE_CONSTANTS,
  sampleLocomotionCourse,
} from './LocomotionTestCourse';
import {
  clampAnkleAngles,
  computeFootSurfaceAlignment,
  solveTwoBoneLegIK,
  type Vec3,
} from './TwoBoneIK';

export type GaitContactPhase =
  | 'heel_strike'
  | 'loading'
  | 'mid_stance'
  | 'terminal_stance'
  | 'toe_off'
  | 'swing'
  | 'airborne';

export interface LegKinematicState {
  /** Hip joint position in character-local space (relative to root origin at ground y=0) */
  hipLocal: Vec3;
  /** Knee joint position in character-local space */
  kneeLocal: Vec3;
  /** Ankle joint position in character-local space */
  ankleLocal: Vec3;
  /** Foot ground contact point in character-local space */
  footContactLocal: Vec3;
  /** World-space contact point (for debug rings & verification) */
  footContactWorld: Vec3;
  /** Hip flexion/extension pitch (radians, negative = forward +Z) */
  hipPitch: number;
  /** Hip abduction/adduction roll (radians) */
  hipRoll: number;
  /** Hip internal/external yaw (radians) */
  hipYaw: number;
  /** Knee flexion (radians >= 0.035, bends shin backward naturally) */
  kneeFlex: number;
  /** Ankle pitch (radians, positive = toes angled down / plantarflexion) */
  anklePitch: number;
  /** Ankle roll (radians, adapts to lateral slope) */
  ankleRoll: number;
  /** Ankle yaw (radians, foot toe-out / pivot rotation) */
  ankleYaw: number;
  /** Grounded contact state */
  isGrounded: boolean;
  /** Current biomechanical contact phase */
  contactPhase: GaitContactPhase;
  /** Ground height sampled beneath this foot in world space */
  groundY: number;
}

export interface ArmKinematicState {
  claviclePitch: number;
  clavicleYaw: number;
  clavicleRoll: number;
  /** Shoulder swing pitch (radians, negative = arm swings forward +Z) */
  shoulderPitch: number;
  /** Shoulder lateral abduction (radians, outward from torso >= 0) */
  shoulderOut: number;
  /** Shoulder axial twist (radians) */
  shoulderYaw: number;
  /** Elbow flexion (radians >= 0, bends forearm forward +Z) */
  elbowFlex: number;
  /** Wrist pitch/tilt */
  wristPitch: number;
  wristRoll: number;
  /** Finger curl [0..1] */
  fingerCurl: number;
}

export interface LocomotionFacialLayerHint {
  expression: LocomotionLayerConfig['facialExpression'];
  /** Deterministic lip-sync jaw opening [0..1] when talking layer is enabled */
  talkJawOpen: number;
  talkLipRound: number;
  talkSmile: number;
  /** Periodic organic blink [0..1] */
  blink: number;
  /** Additive head gaze orientation (radians) */
  headLookYaw: number;
  headLookPitch: number;
}

export interface HumanLocomotionFrame {
  /** World root position (ground-referenced X, Y, Z) */
  rootPos: Vec3;
  /** World root heading yaw (radians, 0 = facing +Z) */
  rootYaw: number;
  /** Pelvis center position in character-local space (relative to rootPos) */
  pelvisLocalPos: Vec3;
  /** Pelvis Euler rotation (pitch X, yaw Y, roll Z) in radians */
  pelvisRot: Vec3;
  /** Upper torso / spine rotation relative to pelvis (pitch X, yaw Y, roll Z) */
  spineRot: Vec3;
  /** Breathing vertical chest lift in meters */
  breathLiftY: number;
  /** Head/neck rotation relative to spine (pitch X, yaw Y, roll Z) */
  headRot: Vec3;
  /** Left (+X) leg solved kinematics */
  leftLeg: LegKinematicState;
  /** Right (-X) leg solved kinematics */
  rightLeg: LegKinematicState;
  /** Left (+X) arm solved kinematics */
  leftArm: ArmKinematicState;
  /** Right (-X) arm solved kinematics */
  rightArm: ArmKinematicState;
  /** Facial & gaze layer hints (non-destructive for Facial Lab) */
  facial: LocomotionFacialLayerHint;
  /** Telemetry & diagnostics */
  phaseLabel: string;
  speedMs: number;
  cyclePhase: number;
  pelvisDropMeters: number;
  isAirborne: boolean;
  isLegacyV1: boolean;
}

interface GaitProfile {
  /** Base cadence in full cycles/sec (1 cycle = 2 steps) for a 1.72 m adult */
  baseFreqHz: number;
  /** Step length as a fraction of leg length (thigh + shin) */
  stepLengthRatio: number;
  /** Fraction of cycle spent in ground contact (>0.5 walk, <0.5 run) */
  dutyFactor: number;
  /** Swing foot clearance height as fraction of leg length */
  footLiftRatio: number;
  /** Base forward torso lean (radians) */
  torsoLeanRad: number;
  /** Pelvis vertical COM oscillation amplitude (fraction of leg length) */
  pelvisBobRatio: number;
  /** Lateral weight-shift sway amplitude (fraction of hipHalfWidth) */
  pelvisSwayRatio: number;
  /** Pelvis yaw counter-rotation (radians) */
  pelvisYawRad: number;
  /** Pelvis frontal hip drop on swing side (radians) */
  pelvisRollRad: number;
  /** Torso counter-yaw ratio relative to pelvis */
  spineCounterYaw: number;
  /** Base pelvis crouch drop (fraction of leg length) */
  crouchRatio: number;
  /** Arm forward/backward swing amplitude (radians) */
  armSwingRad: number;
  /** Base elbow flexion (radians) */
  baseElbowFlex: number;
  /** Dynamic elbow flexion increase on forward swing */
  swingElbowBoost: number;
  /** Arm lateral spread (radians) */
  armOutRad: number;
  /** Heel-strike ankle dorsiflexion (radians, toes up) */
  heelStrikeRad: number;
  /** Toe-off plantarflexion (radians, toes push down) */
  toeOffRad: number;
  /** Stance width multiplier relative to hipHalfWidth */
  stanceWidthScale: number;
  /** Optional limp asymmetry [0..1] (reduces right leg load & adds lateral drop) */
  limpAsymmetry?: number;
  /** Optional nervous head darting intensity [0..1] */
  nervousness?: number;
  /** Optional hunched upper-back stoop (radians) */
  slumpRad?: number;
  /** Optional fearful glance-back intensity [0..1] */
  scaredLook?: number;
  /** Optional stealth forefoot landing (0 = heel strike, 1 = soft toe-first) */
  toeFirstLand?: number;
}

const WALK_PROFILES: Record<WalkVariantId, GaitProfile> = {
  normal: {
    baseFreqHz: 0.94,
    stepLengthRatio: 0.74,
    dutyFactor: 0.61,
    footLiftRatio: 0.12,
    torsoLeanRad: 0.055,
    pelvisBobRatio: 0.036,
    pelvisSwayRatio: 0.34,
    pelvisYawRad: 0.115,
    pelvisRollRad: 0.068,
    spineCounterYaw: 1.25,
    crouchRatio: 0.018,
    armSwingRad: 0.44,
    baseElbowFlex: 0.22,
    swingElbowBoost: 0.24,
    armOutRad: 0.075,
    heelStrikeRad: 0.24,
    toeOffRad: 0.32,
    stanceWidthScale: 1.0,
  },
  lenta: {
    baseFreqHz: 0.64,
    stepLengthRatio: 0.56,
    dutyFactor: 0.66,
    footLiftRatio: 0.085,
    torsoLeanRad: 0.025,
    pelvisBobRatio: 0.022,
    pelvisSwayRatio: 0.42,
    pelvisYawRad: 0.078,
    pelvisRollRad: 0.052,
    spineCounterYaw: 1.15,
    crouchRatio: 0.012,
    armSwingRad: 0.24,
    baseElbowFlex: 0.16,
    swingElbowBoost: 0.12,
    armOutRad: 0.07,
    heelStrikeRad: 0.16,
    toeOffRad: 0.22,
    stanceWidthScale: 1.08,
  },
  rapida: {
    baseFreqHz: 1.18,
    stepLengthRatio: 0.92,
    dutyFactor: 0.55,
    footLiftRatio: 0.155,
    torsoLeanRad: 0.115,
    pelvisBobRatio: 0.046,
    pelvisSwayRatio: 0.26,
    pelvisYawRad: 0.155,
    pelvisRollRad: 0.082,
    spineCounterYaw: 1.32,
    crouchRatio: 0.03,
    armSwingRad: 0.66,
    baseElbowFlex: 0.44,
    swingElbowBoost: 0.38,
    armOutRad: 0.085,
    heelStrikeRad: 0.29,
    toeOffRad: 0.42,
    stanceWidthScale: 0.92,
  },
  relajada: {
    baseFreqHz: 0.84,
    stepLengthRatio: 0.68,
    dutyFactor: 0.62,
    footLiftRatio: 0.105,
    torsoLeanRad: 0.02,
    pelvisBobRatio: 0.03,
    pelvisSwayRatio: 0.44,
    pelvisYawRad: 0.125,
    pelvisRollRad: 0.085,
    spineCounterYaw: 1.18,
    crouchRatio: 0.015,
    armSwingRad: 0.48,
    baseElbowFlex: 0.14,
    swingElbowBoost: 0.18,
    armOutRad: 0.095,
    heelStrikeRad: 0.2,
    toeOffRad: 0.26,
    stanceWidthScale: 1.05,
  },
  cansada: {
    baseFreqHz: 0.68,
    stepLengthRatio: 0.48,
    dutyFactor: 0.68,
    footLiftRatio: 0.065,
    torsoLeanRad: 0.16,
    pelvisBobRatio: 0.026,
    pelvisSwayRatio: 0.52,
    pelvisYawRad: 0.065,
    pelvisRollRad: 0.092,
    spineCounterYaw: 0.85,
    crouchRatio: 0.052,
    armSwingRad: 0.18,
    baseElbowFlex: 0.14,
    swingElbowBoost: 0.08,
    armOutRad: 0.06,
    heelStrikeRad: 0.1,
    toeOffRad: 0.15,
    stanceWidthScale: 1.16,
    slumpRad: 0.14,
  },
  nerviosa: {
    baseFreqHz: 1.12,
    stepLengthRatio: 0.62,
    dutyFactor: 0.59,
    footLiftRatio: 0.115,
    torsoLeanRad: 0.08,
    pelvisBobRatio: 0.025,
    pelvisSwayRatio: 0.22,
    pelvisYawRad: 0.085,
    pelvisRollRad: 0.048,
    spineCounterYaw: 0.95,
    crouchRatio: 0.04,
    armSwingRad: 0.26,
    baseElbowFlex: 0.58,
    swingElbowBoost: 0.16,
    armOutRad: 0.05,
    heelStrikeRad: 0.15,
    toeOffRad: 0.26,
    stanceWidthScale: 0.96,
    nervousness: 0.85,
  },
  decidida: {
    baseFreqHz: 1.06,
    stepLengthRatio: 0.88,
    dutyFactor: 0.57,
    footLiftRatio: 0.145,
    torsoLeanRad: 0.085,
    pelvisBobRatio: 0.042,
    pelvisSwayRatio: 0.22,
    pelvisYawRad: 0.145,
    pelvisRollRad: 0.062,
    spineCounterYaw: 1.38,
    crouchRatio: 0.022,
    armSwingRad: 0.62,
    baseElbowFlex: 0.34,
    swingElbowBoost: 0.34,
    armOutRad: 0.11,
    heelStrikeRad: 0.3,
    toeOffRad: 0.38,
    stanceWidthScale: 0.96,
  },
  sigilosa: {
    baseFreqHz: 0.72,
    stepLengthRatio: 0.62,
    dutyFactor: 0.64,
    footLiftRatio: 0.175,
    torsoLeanRad: 0.22,
    pelvisBobRatio: 0.014,
    pelvisSwayRatio: 0.3,
    pelvisYawRad: 0.095,
    pelvisRollRad: 0.04,
    spineCounterYaw: 1.05,
    crouchRatio: 0.165,
    armSwingRad: 0.22,
    baseElbowFlex: 0.72,
    swingElbowBoost: 0.18,
    armOutRad: 0.18,
    heelStrikeRad: -0.18,
    toeOffRad: 0.34,
    stanceWidthScale: 1.12,
    toeFirstLand: 1.0,
  },
  encorvada: {
    baseFreqHz: 0.78,
    stepLengthRatio: 0.58,
    dutyFactor: 0.65,
    footLiftRatio: 0.09,
    torsoLeanRad: 0.31,
    pelvisBobRatio: 0.024,
    pelvisSwayRatio: 0.38,
    pelvisYawRad: 0.08,
    pelvisRollRad: 0.068,
    spineCounterYaw: 0.9,
    crouchRatio: 0.078,
    armSwingRad: 0.26,
    baseElbowFlex: 0.32,
    swingElbowBoost: 0.14,
    armOutRad: 0.08,
    heelStrikeRad: 0.14,
    toeOffRad: 0.22,
    stanceWidthScale: 1.12,
    slumpRad: 0.24,
  },
  cojeando: {
    baseFreqHz: 0.76,
    stepLengthRatio: 0.58,
    dutyFactor: 0.65,
    footLiftRatio: 0.105,
    torsoLeanRad: 0.095,
    pelvisBobRatio: 0.054,
    pelvisSwayRatio: 0.68,
    pelvisYawRad: 0.12,
    pelvisRollRad: 0.145,
    spineCounterYaw: 0.92,
    crouchRatio: 0.045,
    armSwingRad: 0.34,
    baseElbowFlex: 0.3,
    swingElbowBoost: 0.22,
    armOutRad: 0.14,
    heelStrikeRad: 0.18,
    toeOffRad: 0.24,
    stanceWidthScale: 1.15,
    limpAsymmetry: 0.72,
  },
  infantil: {
    baseFreqHz: 1.24,
    stepLengthRatio: 0.78,
    dutyFactor: 0.56,
    footLiftRatio: 0.175,
    torsoLeanRad: 0.06,
    pelvisBobRatio: 0.056,
    pelvisSwayRatio: 0.44,
    pelvisYawRad: 0.145,
    pelvisRollRad: 0.092,
    spineCounterYaw: 1.28,
    crouchRatio: 0.022,
    armSwingRad: 0.64,
    baseElbowFlex: 0.38,
    swingElbowBoost: 0.32,
    armOutRad: 0.16,
    heelStrikeRad: 0.2,
    toeOffRad: 0.36,
    stanceWidthScale: 1.12,
  },
  adulto_mayor: {
    baseFreqHz: 0.66,
    stepLengthRatio: 0.44,
    dutyFactor: 0.7,
    footLiftRatio: 0.068,
    torsoLeanRad: 0.17,
    pelvisBobRatio: 0.018,
    pelvisSwayRatio: 0.54,
    pelvisYawRad: 0.062,
    pelvisRollRad: 0.072,
    spineCounterYaw: 0.82,
    crouchRatio: 0.058,
    armSwingRad: 0.2,
    baseElbowFlex: 0.36,
    swingElbowBoost: 0.1,
    armOutRad: 0.11,
    heelStrikeRad: 0.11,
    toeOffRad: 0.16,
    stanceWidthScale: 1.28,
    slumpRad: 0.16,
  },
};

const RUN_PROFILES: Record<RunVariantId, GaitProfile> = {
  trote_ligero: {
    baseFreqHz: 1.38,
    stepLengthRatio: 1.02,
    dutyFactor: 0.4,
    footLiftRatio: 0.24,
    torsoLeanRad: 0.16,
    pelvisBobRatio: 0.074,
    pelvisSwayRatio: 0.22,
    pelvisYawRad: 0.16,
    pelvisRollRad: 0.095,
    spineCounterYaw: 1.38,
    crouchRatio: 0.055,
    armSwingRad: 0.68,
    baseElbowFlex: 1.28,
    swingElbowBoost: 0.34,
    armOutRad: 0.1,
    heelStrikeRad: 0.12,
    toeOffRad: 0.48,
    stanceWidthScale: 0.85,
  },
  carrera_normal: {
    baseFreqHz: 1.56,
    stepLengthRatio: 1.26,
    dutyFactor: 0.34,
    footLiftRatio: 0.32,
    torsoLeanRad: 0.23,
    pelvisBobRatio: 0.095,
    pelvisSwayRatio: 0.18,
    pelvisYawRad: 0.2,
    pelvisRollRad: 0.11,
    spineCounterYaw: 1.44,
    crouchRatio: 0.07,
    armSwingRad: 0.92,
    baseElbowFlex: 1.46,
    swingElbowBoost: 0.38,
    armOutRad: 0.11,
    heelStrikeRad: 0.06,
    toeOffRad: 0.56,
    stanceWidthScale: 0.78,
  },
  carrera_rapida: {
    baseFreqHz: 1.76,
    stepLengthRatio: 1.46,
    dutyFactor: 0.29,
    footLiftRatio: 0.38,
    torsoLeanRad: 0.29,
    pelvisBobRatio: 0.106,
    pelvisSwayRatio: 0.15,
    pelvisYawRad: 0.23,
    pelvisRollRad: 0.118,
    spineCounterYaw: 1.5,
    crouchRatio: 0.082,
    armSwingRad: 1.12,
    baseElbowFlex: 1.58,
    swingElbowBoost: 0.42,
    armOutRad: 0.12,
    heelStrikeRad: -0.02,
    toeOffRad: 0.62,
    stanceWidthScale: 0.72,
  },
  sprint: {
    baseFreqHz: 2.02,
    stepLengthRatio: 1.66,
    dutyFactor: 0.25,
    footLiftRatio: 0.44,
    torsoLeanRad: 0.36,
    pelvisBobRatio: 0.112,
    pelvisSwayRatio: 0.12,
    pelvisYawRad: 0.26,
    pelvisRollRad: 0.125,
    spineCounterYaw: 1.56,
    crouchRatio: 0.095,
    armSwingRad: 1.32,
    baseElbowFlex: 1.66,
    swingElbowBoost: 0.44,
    armOutRad: 0.135,
    heelStrikeRad: -0.08,
    toeOffRad: 0.66,
    stanceWidthScale: 0.68,
    toeFirstLand: 0.85,
  },
  carrera_cansada: {
    baseFreqHz: 1.32,
    stepLengthRatio: 0.92,
    dutyFactor: 0.42,
    footLiftRatio: 0.2,
    torsoLeanRad: 0.26,
    pelvisBobRatio: 0.065,
    pelvisSwayRatio: 0.36,
    pelvisYawRad: 0.14,
    pelvisRollRad: 0.125,
    spineCounterYaw: 1.05,
    crouchRatio: 0.085,
    armSwingRad: 0.56,
    baseElbowFlex: 1.04,
    swingElbowBoost: 0.24,
    armOutRad: 0.15,
    heelStrikeRad: 0.14,
    toeOffRad: 0.38,
    stanceWidthScale: 0.96,
    slumpRad: 0.14,
  },
  carrera_asustada: {
    baseFreqHz: 1.82,
    stepLengthRatio: 1.28,
    dutyFactor: 0.31,
    footLiftRatio: 0.34,
    torsoLeanRad: 0.2,
    pelvisBobRatio: 0.096,
    pelvisSwayRatio: 0.24,
    pelvisYawRad: 0.22,
    pelvisRollRad: 0.12,
    spineCounterYaw: 1.25,
    crouchRatio: 0.072,
    armSwingRad: 1.04,
    baseElbowFlex: 1.54,
    swingElbowBoost: 0.42,
    armOutRad: 0.24,
    heelStrikeRad: 0.04,
    toeOffRad: 0.56,
    stanceWidthScale: 0.88,
    nervousness: 0.9,
    scaredLook: 1.0,
  },
};

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge1 === edge0) return x >= edge1 ? 1 : 0;
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function lerpProfile(a: GaitProfile, b: GaitProfile, t: number): GaitProfile {
  const k = clamp(t, 0, 1);
  return {
    baseFreqHz: lerp(a.baseFreqHz, b.baseFreqHz, k),
    stepLengthRatio: lerp(a.stepLengthRatio, b.stepLengthRatio, k),
    dutyFactor: lerp(a.dutyFactor, b.dutyFactor, k),
    footLiftRatio: lerp(a.footLiftRatio, b.footLiftRatio, k),
    torsoLeanRad: lerp(a.torsoLeanRad, b.torsoLeanRad, k),
    pelvisBobRatio: lerp(a.pelvisBobRatio, b.pelvisBobRatio, k),
    pelvisSwayRatio: lerp(a.pelvisSwayRatio, b.pelvisSwayRatio, k),
    pelvisYawRad: lerp(a.pelvisYawRad, b.pelvisYawRad, k),
    pelvisRollRad: lerp(a.pelvisRollRad, b.pelvisRollRad, k),
    spineCounterYaw: lerp(a.spineCounterYaw, b.spineCounterYaw, k),
    crouchRatio: lerp(a.crouchRatio, b.crouchRatio, k),
    armSwingRad: lerp(a.armSwingRad, b.armSwingRad, k),
    baseElbowFlex: lerp(a.baseElbowFlex, b.baseElbowFlex, k),
    swingElbowBoost: lerp(a.swingElbowBoost, b.swingElbowBoost, k),
    armOutRad: lerp(a.armOutRad, b.armOutRad, k),
    heelStrikeRad: lerp(a.heelStrikeRad, b.heelStrikeRad, k),
    toeOffRad: lerp(a.toeOffRad, b.toeOffRad, k),
    stanceWidthScale: lerp(a.stanceWidthScale, b.stanceWidthScale, k),
    limpAsymmetry: lerp(a.limpAsymmetry ?? 0, b.limpAsymmetry ?? 0, k),
    nervousness: lerp(a.nervousness ?? 0, b.nervousness ?? 0, k),
    slumpRad: lerp(a.slumpRad ?? 0, b.slumpRad ?? 0, k),
    scaredLook: lerp(a.scaredLook ?? 0, b.scaredLook ?? 0, k),
    toeFirstLand: lerp(a.toeFirstLand ?? 0, b.toeFirstLand ?? 0, k),
  };
}

const IDLE_PROFILE: GaitProfile = {
  baseFreqHz: 0.0,
  stepLengthRatio: 0.0,
  dutyFactor: 1.0,
  footLiftRatio: 0.0,
  torsoLeanRad: 0.015,
  pelvisBobRatio: 0.0,
  pelvisSwayRatio: 0.0,
  pelvisYawRad: 0.0,
  pelvisRollRad: 0.0,
  spineCounterYaw: 1.0,
  crouchRatio: 0.012,
  armSwingRad: 0.0,
  baseElbowFlex: 0.24,
  swingElbowBoost: 0.0,
  armOutRad: 0.075,
  heelStrikeRad: 0.0,
  toeOffRad: 0.0,
  stanceWidthScale: 1.02,
};

function isWalkMotion(id: LocomotionMotionId): id is WalkVariantId {
  return id in WALK_PROFILES;
}

function isRunMotion(id: LocomotionMotionId): id is RunVariantId {
  return id in RUN_PROFILES;
}

function isTurnMotion(id: LocomotionMotionId): id is TurnVariantId {
  return (
    id === 'giro_45' ||
    id === 'giro_90' ||
    id === 'giro_180' ||
    id === 'giro_caminando' ||
    id === 'giro_corriendo' ||
    id === 'cambio_lateral' ||
    id === 'retroceso' ||
    id === 'desplazamiento_lateral'
  );
}

function isJumpMotion(id: LocomotionMotionId): id is JumpVariantId {
  return (
    id === 'salto_vertical' ||
    id === 'salto_adelante' ||
    id === 'salto_corto' ||
    id === 'salto_elevado' ||
    id === 'aterrizaje_suave' ||
    id === 'aterrizaje_intenso' ||
    id === 'recuperacion_equilibrio'
  );
}

function isTransitionMotion(id: LocomotionMotionId): id is TransitionVariantId {
  return (
    id === 'reposo_a_caminata' ||
    id === 'caminata_a_trote' ||
    id === 'trote_a_carrera' ||
    id === 'carrera_a_sprint' ||
    id === 'carrera_a_reposo' ||
    id === 'reposo_a_carrera_progresiva'
  );
}

function getTransitionBounds(
  id: TransitionVariantId
): { from: GaitProfile; to: GaitProfile; mid?: GaitProfile; durationSec: number } {
  switch (id) {
    case 'reposo_a_caminata':
      return { from: IDLE_PROFILE, to: WALK_PROFILES.normal, durationSec: 4.5 };
    case 'caminata_a_trote':
      return {
        from: WALK_PROFILES.normal,
        to: RUN_PROFILES.trote_ligero,
        durationSec: 4.5,
      };
    case 'trote_a_carrera':
      return {
        from: RUN_PROFILES.trote_ligero,
        to: RUN_PROFILES.carrera_normal,
        durationSec: 4.5,
      };
    case 'carrera_a_sprint':
      return {
        from: RUN_PROFILES.carrera_normal,
        to: RUN_PROFILES.sprint,
        durationSec: 4.5,
      };
    case 'carrera_a_reposo':
      return {
        from: RUN_PROFILES.carrera_normal,
        mid: WALK_PROFILES.normal,
        to: IDLE_PROFILE,
        durationSec: 4.8,
      };
    case 'reposo_a_carrera_progresiva':
      return {
        from: IDLE_PROFILE,
        mid: WALK_PROFILES.normal,
        to: RUN_PROFILES.carrera_normal,
        durationSec: 6.0,
      };
  }
}

function evaluateTransitionProfileAt(
  id: TransitionVariantId,
  localTime: number
): { profile: GaitProfile; progress: number; accelRatio: number } {
  const bounds = getTransitionBounds(id);
  const progress = clamp(localTime / bounds.durationSec, 0, 1);
  // Smooth S-curve acceleration/deceleration
  const s = smoothstep(0.06, 0.92, progress);
  const ds =
    progress > 0.06 && progress < 0.92
      ? 6 * ((progress - 0.06) / 0.86) * (1 - (progress - 0.06) / 0.86)
      : 0;
  let profile: GaitProfile;
  if (bounds.mid) {
    if (s < 0.5) {
      profile = lerpProfile(bounds.from, bounds.mid, s * 2);
    } else {
      profile = lerpProfile(bounds.mid, bounds.to, (s - 0.5) * 2);
    }
  } else {
    profile = lerpProfile(bounds.from, bounds.to, s);
  }
  const sign = id === 'carrera_a_reposo' ? -1 : 1;
  return { profile, progress, accelRatio: ds * sign };
}

/**
 * Computes age & height proportion adaptation factor (pendulum scaling:
 * shorter legs naturally step at slightly higher cadence and shorter metric stride).
 */
function computeProportionScale(props: HumanProportions): {
  legLength: number;
  freqAdapt: number;
  strideAdapt: number;
} {
  const legLength = Math.max(0.32, props.thighLength + props.shinLength);
  const refLeg = 0.84;
  // Inverted pendulum natural frequency scales with sqrt(refLeg / legLength)
  let freqAdapt = Math.sqrt(refLeg / legLength);
  let strideAdapt = 1.0;
  if (props.ageGroup === 'child') {
    freqAdapt *= 1.06;
    strideAdapt *= 0.96;
  } else if (props.ageGroup === 'elder') {
    freqAdapt *= 0.88;
    strideAdapt *= 0.86;
  }
  return { legLength, freqAdapt, strideAdapt };
}

/**
 * Evaluates a single leg's 7-phase gait trajectory at phase `u in [0, 1)`,
 * where `u = 0` is initial contact (heel strike).
 */
interface SingleLegGaitSample {
  localX: number;
  localZ: number;
  liftY: number;
  footPitch: number;
  footRoll: number;
  footYaw: number;
  isGrounded: boolean;
  contactPhase: GaitContactPhase;
  stanceProgress: number;
}

function evaluateGaitLegPhase(
  uRaw: number,
  sideSign: 1 | -1, // +1 = Left, -1 = Right
  profile: GaitProfile,
  stanceHalfSweep: number,
  liftHeight: number,
  baseFootX: number,
  directionSign: 1 | -1, // +1 = forward, -1 = backward (retroceso)
  lateralScale = 0
): SingleLegGaitSample {
  const u = ((uRaw % 1) + 1) % 1;
  const duty = clamp(profile.dutyFactor, 0.22, 0.95);
  const limp = profile.limpAsymmetry ?? 0;
  const isAffectedRight = sideSign === -1 && limp > 0.05;
  const effDuty = isAffectedRight ? clamp(duty - limp * 0.12, 0.38, 0.85) : duty;
  const effSweep = isAffectedRight
    ? stanceHalfSweep * (1 - limp * 0.24)
    : stanceHalfSweep;
  const toeFirst = profile.toeFirstLand ?? 0;

  if (u < effDuty) {
    // ── STANCE PHASE (LOCKED LINEAR PROGRESSION = ZERO FOOT SLIP) ───────────
    const s = u / effDuty; // 0 = initial contact, 1 = toe-off
    const localZ = directionSign * lerp(effSweep, -effSweep, s);
    const localX = baseFootX + lateralScale * lerp(-0.5, 0.5, s);

    let footPitch = 0;
    let liftY = 0;
    let contactPhase: GaitContactPhase = 'mid_stance';

    if (directionSign < 0) {
      // Backward walk: forefoot touches first, rolls to flat, lifts heel slightly
      if (s < 0.2) {
        contactPhase = 'heel_strike';
        footPitch = lerp(0.24, 0, s / 0.2);
      } else if (s < 0.78) {
        contactPhase = s < 0.4 ? 'loading' : 'mid_stance';
        footPitch = 0;
      } else {
        contactPhase = 'toe_off';
        footPitch = lerp(0, -0.22, (s - 0.78) / 0.22);
      }
    } else if (s < 0.12) {
      // Phase 1: Contacto inicial (heel strike -> foot flat)
      contactPhase = 'heel_strike';
      const t = s / 0.12;
      const strikeAngle = lerp(-profile.heelStrikeRad, 0.14, toeFirst);
      footPitch = lerp(strikeAngle, 0, smoothstep(0, 1, t));
    } else if (s < 0.28) {
      // Phase 2: Aceptación de peso (loading response)
      contactPhase = 'loading';
      footPitch = 0;
    } else if (s < 0.62) {
      // Phase 3: Apoyo medio (mid-stance flat & locked)
      contactPhase = 'mid_stance';
      footPitch = 0;
    } else if (s < 0.84) {
      // Phase 4: Apoyo terminal (heel begins rising)
      contactPhase = 'terminal_stance';
      const t = (s - 0.62) / 0.22;
      footPitch = lerp(0, profile.toeOffRad * 0.52, smoothstep(0, 1, t));
      liftY = Math.sin(t * Math.PI * 0.5) * 0.012;
    } else {
      // Phase 5: Despegue del pie (push-off toe roll)
      contactPhase = 'toe_off';
      const t = (s - 0.84) / 0.16;
      footPitch = lerp(
        profile.toeOffRad * 0.52,
        profile.toeOffRad,
        smoothstep(0, 1, t)
      );
      liftY = lerp(0.012, 0.032, t);
    }

    return {
      localX,
      localZ,
      liftY,
      footPitch,
      footRoll: 0,
      footYaw: sideSign * 0.055,
      isGrounded: true,
      contactPhase,
      stanceProgress: s,
    };
  }

  // ── SWING PHASE (Phase 6 Balanceo + Phase 7 Preparación siguiente contacto) ─
  const sw = (u - effDuty) / Math.max(0.05, 1 - effDuty); // 0..1
  // Smooth S-curve forward acceleration & deceleration before touchdown
  const advance = smoothstep(0, 1, sw);
  const localZ = directionSign * lerp(-effSweep, effSweep, advance);
  // Subtle outward clearance arc during mid-swing so knees/feet never clip
  const swingArcX = Math.sin(sw * Math.PI) * sideSign * 0.014;
  const localX = baseFootX + swingArcX + lateralScale * lerp(0.5, -0.5, advance);

  // Asymmetric swing height profile: rapid toe clearance after push-off, gentle descent
  const clearanceCurve = Math.pow(Math.sin(sw * Math.PI), 0.82);
  const liftY = clearanceCurve * liftHeight;

  let footPitch: number;
  if (sw < 0.28) {
    // Follow-through from toe-off plantarflexion into neutral dorsiflexion
    footPitch = lerp(profile.toeOffRad, -0.05, smoothstep(0, 0.28, sw));
  } else if (sw < 0.78) {
    // Mid-swing neutral clearance
    footPitch = -0.06;
  } else {
    // Phase 7: Preparation for next contact (cock toes up for heel-strike, or soft toe-first)
    const prepT = (sw - 0.78) / 0.22;
    const targetStrike =
      directionSign < 0
        ? 0.24
        : lerp(-profile.heelStrikeRad, 0.14, toeFirst);
    footPitch = lerp(-0.06, targetStrike, smoothstep(0, 1, prepT));
  }

  return {
    localX,
    localZ,
    liftY,
    footPitch,
    footRoll: 0,
    footYaw: sideSign * 0.055,
    isGrounded: false,
    contactPhase: duty < 0.49 && (sw < 0.22 || sw > 0.78) ? 'airborne' : 'swing',
    stanceProgress: -1,
  };
}

function getSpanishPhaseLabel(
  left: GaitContactPhase,
  right: GaitContactPhase,
  isRunning: boolean
): string {
  if (!isRunning) {
    if (left === 'heel_strike' || right === 'heel_strike') {
      return 'Contacto inicial';
    }
    if (left === 'loading' || right === 'loading') {
      return 'Aceptación de peso';
    }
    if (left === 'toe_off' || right === 'toe_off') {
      return 'Despegue del pie';
    }
    if (left === 'terminal_stance' || right === 'terminal_stance') {
      return 'Apoyo terminal';
    }
    if (left === 'swing' || right === 'swing') {
      return 'Apoyo medio / Balanceo';
    }
    return 'Preparación siguiente contacto';
  }
  if (
    (left === 'airborne' || left === 'swing') &&
    (right === 'airborne' || right === 'swing')
  ) {
    return 'Fase aérea (vuelo)';
  }
  if (left === 'toe_off' || right === 'toe_off') {
    return 'Impulso trasero';
  }
  if (left === 'heel_strike' || right === 'heel_strike' || left === 'loading' || right === 'loading') {
    return 'Contacto y amortiguación';
  }
  return 'Apoyo medio en carrera';
}

function evaluateFacialLayer(
  layers: LocomotionLayerConfig,
  timeSec: number,
  seedOffset: number,
  motionFearOverride = 0
): LocomotionFacialLayerHint {
  const t = timeSec + seedOffset * 0.73;
  // Deterministic organic blink every ~3.9 s
  const blinkPeriod = 3.9 + (seedOffset % 0.9);
  const blinkLocal = ((t % blinkPeriod) + blinkPeriod) % blinkPeriod;
  let blink = 0;
  if (blinkLocal > blinkPeriod - 0.19) {
    const bp = (blinkLocal - (blinkPeriod - 0.19)) / 0.19;
    blink = Math.sin(bp * Math.PI);
  }

  let talkJawOpen = 0;
  let talkLipRound = 0;
  let talkSmile = layers.facialExpression === 'sonrisa' ? 0.58 : 0.08;
  if (layers.talking) {
    // Natural multi-harmonic speech syllable envelope with micro-pauses between phrases
    const phraseGate = smoothstep(0.15, 0.45, Math.sin(timeSec * 1.15 + 0.6) * 0.5 + 0.65);
    const syl1 = Math.max(0, Math.sin(timeSec * 10.4 + seedOffset));
    const syl2 = Math.max(0, Math.sin(timeSec * 6.3 + seedOffset * 1.7 + 1.1));
    const syl3 = 0.5 + 0.5 * Math.sin(timeSec * 16.2);
    talkJawOpen = clamp((syl1 * 0.48 + syl2 * 0.38 + syl3 * 0.14) * 0.78 * phraseGate, 0, 0.82);
    talkLipRound = clamp(
      (0.5 + 0.5 * Math.sin(timeSec * 4.7 + 0.5)) * 0.55 * phraseGate,
      0,
      0.65
    );
    talkSmile = Math.max(talkSmile, 0.24 * phraseGate);
  }

  const effectiveExpression: LocomotionLayerConfig['facialExpression'] =
    motionFearOverride > 0.5 && layers.facialExpression === 'neutral'
      ? 'miedo'
      : layers.facialExpression;

  return {
    expression: effectiveExpression,
    talkJawOpen,
    talkLipRound,
    talkSmile,
    blink,
    headLookYaw: layers.headLookEnabled
      ? (layers.headLookYawDeg * Math.PI) / 180
      : 0,
    headLookPitch: layers.headLookEnabled
      ? (layers.headLookPitchDeg * Math.PI) / 180
      : 0,
  };
}

/**
 * Applies optional arm override layer (waving, pointing, shielding)
 * without touching lower-body locomotion or pelvis/spine kinematics.
 */
function applyArmLayerOverride(
  leftArm: ArmKinematicState,
  rightArm: ArmKinematicState,
  override: LocomotionLayerConfig['armOverride'],
  timeSec: number
): void {
  if (override === 'ninguno') return;
  if (override === 'saludar') {
    rightArm.shoulderPitch = -2.25;
    rightArm.shoulderOut = 0.45 + Math.sin(timeSec * 7.2) * 0.24;
    rightArm.shoulderYaw = -0.18;
    rightArm.elbowFlex = 0.62 + Math.sin(timeSec * 7.2 - 0.4) * 0.18;
    rightArm.wristRoll = Math.sin(timeSec * 7.2) * 0.22;
    rightArm.fingerCurl = 0.08;
  } else if (override === 'senalar') {
    rightArm.shoulderPitch = -1.42;
    rightArm.shoulderOut = 0.14;
    rightArm.shoulderYaw = 0.05;
    rightArm.elbowFlex = 0.12;
    rightArm.wristPitch = 0;
    rightArm.fingerCurl = 0.25;
  } else if (override === 'proteger') {
    leftArm.shoulderPitch = -1.08;
    leftArm.shoulderOut = 0.22;
    leftArm.elbowFlex = 1.65;
    rightArm.shoulderPitch = -1.16;
    rightArm.shoulderOut = 0.24;
    rightArm.elbowFlex = 1.72;
  }
}

/**
 * Computes root world coordinates & terrain-aware 2-bone leg IK from local foot targets.
 */
function finalizeLegsWithIK(args: {
  props: HumanProportions;
  params: LocomotionParameters;
  courseId: TestCourseId;
  rootPos: Vec3;
  rootYaw: number;
  pelvisLocalX: number;
  pelvisLocalYBase: number;
  pelvisLocalZ: number;
  pelvisYaw: number;
  pelvisRoll: number;
  leftSample: SingleLegGaitSample;
  rightSample: SingleLegGaitSample;
  isAirborne?: boolean;
}): {
  pelvisLocalPos: Vec3;
  leftLeg: LegKinematicState;
  rightLeg: LegKinematicState;
  pelvisDropMeters: number;
} {
  const {
    props,
    params,
    courseId,
    rootPos,
    rootYaw,
    pelvisLocalX,
    pelvisLocalYBase,
    pelvisLocalZ,
    pelvisYaw,
    pelvisRoll,
    leftSample,
    rightSample,
    isAirborne = false,
  } = args;

  const cosY = Math.cos(rootYaw);
  const sinY = Math.sin(rootYaw);

  const localToWorldXZ = (lx: number, lz: number): { wx: number; wz: number } => ({
    wx: rootPos.x + lx * cosY + lz * sinY,
    wz: rootPos.z - lx * sinY + lz * cosY,
  });

  const leftW = localToWorldXZ(leftSample.localX, leftSample.localZ);
  const rightW = localToWorldXZ(rightSample.localX, rightSample.localZ);

  const leftSurf = params.ikEnabled
    ? sampleLocomotionCourse(courseId, leftW.wx, leftW.wz)
    : { height: 0, normalX: 0, normalY: 1, normalZ: 0, surfaceType: 'flat' as const };
  const rightSurf = params.ikEnabled
    ? sampleLocomotionCourse(courseId, rightW.wx, rightW.wz)
    : { height: 0, normalX: 0, normalY: 1, normalZ: 0, surfaceType: 'flat' as const };

  // During swing on stairs or obstacles, sample modestly ahead so the swinging foot clears risers naturally without exaggerated knee hiking
  let leftSwingClearance = leftSurf.height;
  let rightSwingClearance = rightSurf.height;
  if (params.ikEnabled && (courseId === 'escaleras' || courseId === 'obstaculos')) {
    if (!leftSample.isGrounded) {
      const ahead = localToWorldXZ(leftSample.localX, leftSample.localZ + 0.08);
      const aheadSurf = sampleLocomotionCourse(courseId, ahead.wx, ahead.wz);
      leftSwingClearance = Math.min(
        rootPos.y + 0.2,
        Math.max(leftSurf.height, aheadSurf.height)
      );
    }
    if (!rightSample.isGrounded) {
      const ahead = localToWorldXZ(rightSample.localX, rightSample.localZ + 0.08);
      const aheadSurf = sampleLocomotionCourse(courseId, ahead.wx, ahead.wz);
      rightSwingClearance = Math.min(
        rootPos.y + 0.2,
        Math.max(rightSurf.height, aheadSurf.height)
      );
    }
  }

  // Foot target height in character-local coordinates (relative to rootPos.y)
  const leftGroundLocalY = (params.ikEnabled ? leftSurf.height : rootPos.y) - rootPos.y;
  const rightGroundLocalY = (params.ikEnabled ? rightSurf.height : rootPos.y) - rootPos.y;
  const stairLiftScale = courseId === 'escaleras' ? 0.55 : 1.0;

  const leftTargetSoleY = isAirborne
    ? Math.max(leftGroundLocalY, leftSample.liftY)
    : leftSample.isGrounded
      ? leftGroundLocalY + leftSample.liftY
      : Math.max(leftGroundLocalY, leftSwingClearance - rootPos.y) +
        leftSample.liftY * stairLiftScale;

  const rightTargetSoleY = isAirborne
    ? Math.max(rightGroundLocalY, rightSample.liftY)
    : rightSample.isGrounded
      ? rightGroundLocalY + rightSample.liftY
      : Math.max(rightGroundLocalY, rightSwingClearance - rootPos.y) +
        rightSample.liftY * stairLiftScale;

  const leftAnkleTarget: Vec3 = {
    x: leftSample.localX,
    y: leftTargetSoleY + props.footHeight,
    z: leftSample.localZ,
  };
  const rightAnkleTarget: Vec3 = {
    x: rightSample.localX,
    y: rightTargetSoleY + props.footHeight,
    z: rightSample.localZ,
  };

  // Compute hip origins taking pelvic yaw & roll into account
  const computeHipLocal = (
    side: 1 | -1,
    pelvisY: number
  ): Vec3 => {
    const hw = props.hipHalfWidth * side;
    return {
      x: pelvisLocalX + hw * Math.cos(pelvisYaw),
      y: pelvisY + hw * Math.sin(pelvisRoll),
      z: pelvisLocalZ - hw * Math.sin(pelvisYaw),
    };
  };

  const poleL: Vec3 = { x: 0.08, y: 0, z: 1 };
  const poleR: Vec3 = { x: -0.08, y: 0, z: 1 };

  // First IK pass to compute required pelvis drop so grounded feet never detach or hyper-stretch
  const hipL0 = computeHipLocal(1, pelvisLocalYBase);
  const hipR0 = computeHipLocal(-1, pelvisLocalYBase);

  const ikL0 = solveTwoBoneLegIK({
    hip: hipL0,
    targetAnkle: leftAnkleTarget,
    thighLength: props.thighLength,
    shinLength: props.shinLength,
    poleDir: poleL,
  });
  const ikR0 = solveTwoBoneLegIK({
    hip: hipR0,
    targetAnkle: rightAnkleTarget,
    thighLength: props.thighLength,
    shinLength: props.shinLength,
    poleDir: poleR,
  });

  // Lower pelvis cleanly when IK is active so both grounded legs remain comfortably reachable
  let pelvisDropMeters = 0;
  if (params.ikEnabled && !isAirborne) {
    const neededL = leftSample.isGrounded ? ikL0.pelvisDropNeeded : ikL0.pelvisDropNeeded * 0.45;
    const neededR = rightSample.isGrounded ? ikR0.pelvisDropNeeded : ikR0.pelvisDropNeeded * 0.45;
    pelvisDropMeters = clamp(Math.max(neededL, neededR), 0, props.thighLength * 0.55);
  }

  const finalPelvisY = pelvisLocalYBase - pelvisDropMeters;
  const hipL = computeHipLocal(1, finalPelvisY);
  const hipR = computeHipLocal(-1, finalPelvisY);

  const ikL =
    pelvisDropMeters > 1e-4
      ? solveTwoBoneLegIK({
          hip: hipL,
          targetAnkle: leftAnkleTarget,
          thighLength: props.thighLength,
          shinLength: props.shinLength,
          poleDir: poleL,
        })
      : ikL0;
  const ikR =
    pelvisDropMeters > 1e-4
      ? solveTwoBoneLegIK({
          hip: hipR,
          targetAnkle: rightAnkleTarget,
          thighLength: props.thighLength,
          shinLength: props.shinLength,
          poleDir: poleR,
        })
      : ikR0;

  // Foot orientation: combine biomechanical heel/toe roll with ground surface normal alignment
  const surfAlignL =
    params.ikEnabled && leftSample.isGrounded
      ? computeFootSurfaceAlignment(
          leftSurf.normalX,
          leftSurf.normalY,
          leftSurf.normalZ,
          rootYaw
        )
      : { pitchRad: 0, rollRad: 0 };

  const surfAlignR =
    params.ikEnabled && rightSample.isGrounded
      ? computeFootSurfaceAlignment(
          rightSurf.normalX,
          rightSurf.normalY,
          rightSurf.normalZ,
          rootYaw
        )
      : { pitchRad: 0, rollRad: 0 };

  const ankleL = clampAnkleAngles(
    leftSample.footPitch + surfAlignL.pitchRad,
    leftSample.footRoll + surfAlignL.rollRad
  );
  const ankleR = clampAnkleAngles(
    rightSample.footPitch + surfAlignR.pitchRad,
    rightSample.footRoll + surfAlignR.rollRad
  );

  const leftContactLocalY = Math.max(leftGroundLocalY, ikL.ankle.y - props.footHeight);
  const rightContactLocalY = Math.max(rightGroundLocalY, ikR.ankle.y - props.footHeight);

  const leftLeg: LegKinematicState = {
    hipLocal: ikL.hip,
    kneeLocal: ikL.knee,
    ankleLocal: ikL.ankle,
    footContactLocal: { x: ikL.ankle.x, y: leftContactLocalY, z: ikL.ankle.z },
    footContactWorld: {
      x: rootPos.x + ikL.ankle.x * cosY + ikL.ankle.z * sinY,
      y: rootPos.y + leftContactLocalY,
      z: rootPos.z - ikL.ankle.x * sinY + ikL.ankle.z * cosY,
    },
    hipPitch: ikL.hipPitchRad,
    hipRoll: ikL.hipRollRad,
    hipYaw: 0,
    kneeFlex: ikL.kneeFlexRad,
    anklePitch: ankleL.pitchRad,
    ankleRoll: ankleL.rollRad,
    ankleYaw: leftSample.footYaw,
    isGrounded: !isAirborne && leftSample.isGrounded,
    contactPhase: isAirborne ? 'airborne' : leftSample.contactPhase,
    groundY: leftSurf.height,
  };

  const rightLeg: LegKinematicState = {
    hipLocal: ikR.hip,
    kneeLocal: ikR.knee,
    ankleLocal: ikR.ankle,
    footContactLocal: { x: ikR.ankle.x, y: rightContactLocalY, z: ikR.ankle.z },
    footContactWorld: {
      x: rootPos.x + ikR.ankle.x * cosY + ikR.ankle.z * sinY,
      y: rootPos.y + rightContactLocalY,
      z: rootPos.z - ikR.ankle.x * sinY + ikR.ankle.z * cosY,
    },
    hipPitch: ikR.hipPitchRad,
    hipRoll: ikR.hipRollRad,
    hipYaw: 0,
    kneeFlex: ikR.kneeFlexRad,
    anklePitch: ankleR.pitchRad,
    ankleRoll: ankleR.rollRad,
    ankleYaw: rightSample.footYaw,
    isGrounded: !isAirborne && rightSample.isGrounded,
    contactPhase: isAirborne ? 'airborne' : rightSample.contactPhase,
    groundY: rightSurf.height,
  };

  return {
    pelvisLocalPos: {
      x: pelvisLocalX,
      y: finalPelvisY,
      z: pelvisLocalZ,
    },
    leftLeg,
    rightLeg,
    pelvisDropMeters,
  };
}

/**
 * Evaluates a cyclic gait (walk, run, curved turn, backward, sidestep, or transition)
 * with exact zero-slip stance locking, secondary motion, and 2-bone IK.
 */
function evaluateCyclicGaitFrame(args: {
  profile: GaitProfile;
  props: HumanProportions;
  params: LocomotionParameters;
  layers: LocomotionLayerConfig;
  courseId: TestCourseId;
  timeSec: number;
  phaseCycles: number;
  traveledDistance: number;
  directionSign?: 1 | -1;
  curvedTurn?: boolean;
  lateralSidestep?: boolean;
  lateralCut?: boolean;
  accelLeanOffset?: number;
  overridePhaseLabel?: string;
}): HumanLocomotionFrame {
  const {
    profile,
    props,
    params,
    layers,
    courseId,
    timeSec,
    phaseCycles,
    traveledDistance,
    directionSign = 1,
    curvedTurn = false,
    lateralSidestep = false,
    lateralCut = false,
    accelLeanOffset = 0,
    overridePhaseLabel,
  } = args;

  const { legLength, freqAdapt, strideAdapt } = computeProportionScale(props);
  const intensity = params.intensity;
  const effFreq =
    profile.baseFreqHz * freqAdapt * params.speedScale * params.cadenceScale;
  const effStepLen =
    legLength *
    profile.stepLengthRatio *
    strideAdapt *
    params.strideLengthScale *
    (0.55 + 0.45 * intensity);
  const cycleDist = 2 * effStepLen;
  const speedMs = cycleDist * effFreq;
  const isRunning = profile.dutyFactor < 0.49;

  // Exact zero-slip stance sweep: stanceSweep = cycleDist * dutyFactor
  const stanceHalfSweep = cycleDist * profile.dutyFactor * 0.5;
  const footLift =
    legLength * profile.footLiftRatio * (0.65 + 0.35 * intensity);
  const baseFootX = props.hipHalfWidth * profile.stanceWidthScale;

  // Determine root position & heading based on displacementMode (STRICTLY NO DOUBLE DISPLACEMENT!)
  let rootX = 0;
  let rootZ = 0;
  let rootYaw = 0;
  let bankRoll = 0;

  if (params.displacementMode !== 'fijo') {
    if (curvedTurn) {
      const R = COURSE_CONSTANTS.CIRCULAR_RADIUS;
      const theta = traveledDistance / R;
      rootX = Math.sin(theta) * R;
      rootZ = Math.cos(theta) * R;
      rootYaw = theta + Math.PI * 0.5;
      // Physical inward lean proportional to centripetal acceleration v^2 / (R * g)
      bankRoll = clamp(
        (speedMs * speedMs) / (R * Math.max(4, params.gravity)),
        0.04,
        0.26
      );
    } else if (lateralSidestep) {
      const span = 2.6;
      const ping = ((traveledDistance % (span * 2)) + span * 2) % (span * 2);
      rootX = ping <= span ? -span * 0.5 + ping : span * 1.5 - ping;
      rootZ = 0;
    } else if (lateralCut) {
      const cycle = ((timeSec % 3.2) + 3.2) % 3.2;
      const zTravel = -1.6 + cycle * 1.05;
      const cutShift = smoothstep(0.95, 2.05, cycle) * 1.15 - 0.55;
      rootX = cutShift;
      rootZ = zTravel;
      const dCut = cycle > 0.95 && cycle < 2.05 ? 0.52 : 0;
      rootYaw = Math.atan2(dCut, 1.0);
      bankRoll = -dCut * 0.28;
    } else {
      // Straight corridor / ramp / stairs / obstacles loop cleanly in [-2.4 .. +2.8]
      const loopStart =
        courseId === 'escaleras'
          ? -1.85
          : courseId === 'pendiente'
            ? -2.2
            : courseId === 'obstaculos'
              ? -2.2
              : -2.6;
      const loopSpan =
        courseId === 'escaleras'
          ? 5.0
          : courseId === 'pendiente'
            ? 5.2
            : 5.4;
      const rawDist = traveledDistance * directionSign;
      const wrapped =
        ((rawDist % loopSpan) + loopSpan) % loopSpan;
      rootZ =
        directionSign >= 0
          ? loopStart + wrapped
          : loopStart + loopSpan - wrapped;
    }
  } else if (curvedTurn) {
    bankRoll = isRunning ? 0.14 : 0.06;
  }

  // Sample root ground elevation (smooth continuous incline on stairs so COM rises organically)
  const rootSurf = params.ikEnabled
    ? sampleLocomotionCourse(courseId, rootX, rootZ)
    : { height: 0, normalX: 0, normalY: 1, normalZ: 0, surfaceType: 'flat' as const };
  let smoothRootY = rootSurf.height;
  if (params.ikEnabled && courseId === 'escaleras') {
    const stairEndZ =
      COURSE_CONSTANTS.STAIR_START_Z +
      COURSE_CONSTANTS.STAIR_STEP_COUNT * COURSE_CONSTANTS.STAIR_TREAD;
    const stairMaxH =
      COURSE_CONSTANTS.STAIR_STEP_COUNT * COURSE_CONSTANTS.STAIR_RISER;
    if (rootZ >= COURSE_CONSTANTS.STAIR_START_Z - 0.12 && rootZ <= stairEndZ) {
      const progress = clamp(
        (rootZ - COURSE_CONSTANTS.STAIR_START_Z) /
          (COURSE_CONSTANTS.STAIR_STEP_COUNT * COURSE_CONSTANTS.STAIR_TREAD),
        0,
        1
      );
      smoothRootY = progress * stairMaxH;
    }
  }
  const rootPos: Vec3 = { x: rootX, y: smoothRootY, z: rootZ };

  // Evaluate left (uL) and right (uR = uL + 0.5) legs in 7-phase gait
  const uL = ((phaseCycles % 1) + 1) % 1;
  const uR = (uL + 0.5) % 1;
  const phaseRad = uL * Math.PI * 2;

  const lateralScale = lateralSidestep ? effStepLen * 0.9 : 0;
  const effSweepForLeg = lateralSidestep ? effStepLen * 0.14 : stanceHalfSweep;

  const leftSample = evaluateGaitLegPhase(
    uL,
    1,
    profile,
    effSweepForLeg,
    footLift,
    baseFootX,
    directionSign,
    lateralScale
  );
  const rightSample = evaluateGaitLegPhase(
    uR,
    -1,
    profile,
    effSweepForLeg,
    footLift,
    -baseFootX,
    directionSign,
    lateralScale
  );

  const bothAirborne = !leftSample.isGrounded && !rightSample.isGrounded;

  // Secondary motion (seeded per character so two characters never sync identically!)
  const secT = timeSec + props.seedOffset;
  const secWeight = layers.secondaryEnabled ? 1.0 : 0.0;
  const breathWave = Math.sin(secT * 1.55) * secWeight;
  const idleWeightShift =
    effFreq < 0.05
      ? Math.sin(secT * 0.72) * props.hipHalfWidth * 0.22 * secWeight
      : 0;
  const microSway = Math.sin(secT * 1.08 + 0.7) * 0.009 * secWeight;

  // Pelvis coordinated biomechanics:
  // - Double-frequency vertical COM rise (highest at mid-stance, lowest at weight acceptance)
  // - Lateral weight transfer toward the stance leg
  // - Pelvic yaw forward on swinging leg, pelvic roll dropping slightly on swing side
  const limp = profile.limpAsymmetry ?? 0;
  const limpDrop = limp * Math.max(0, Math.sin(phaseRad - Math.PI * 0.5)) * legLength * 0.055;
  const bobPhase = isRunning
    ? -Math.cos(phaseRad * 2 - 0.55)
    : -Math.cos(phaseRad * 2 - 0.25);
  const flightBoost =
    bothAirborne && isRunning
      ? Math.max(0, Math.sin((phaseRad * 2) % Math.PI)) * legLength * 0.045
      : 0;

  const pelvisBob =
    bobPhase * legLength * profile.pelvisBobRatio * intensity + flightBoost;
  const pelvisCrouch = legLength * profile.crouchRatio + limpDrop;
  // Lateral shift: positive X (+left) when left leg is in mid-stance (uL ~ 0.25 -> sin(phaseRad) > 0)
  const pelvisSwayX =
    Math.sin(phaseRad) *
      props.hipHalfWidth *
      profile.pelvisSwayRatio *
      intensity +
    idleWeightShift +
    microSway;

  const pelvisYaw =
    -Math.cos(phaseRad) * profile.pelvisYawRad * intensity * directionSign;
  const pelvisRoll =
    -Math.sin(phaseRad) * profile.pelvisRollRad * intensity +
    limp * 0.075 * Math.sin(phaseRad - 0.4) +
    bankRoll * 0.45;
  const userLeanRad = (params.torsoLeanDeg * Math.PI) / 180;
  const pelvisPitch =
    (profile.torsoLeanRad * 0.35 + userLeanRad * 0.25 + accelLeanOffset * 0.3) *
      directionSign +
    Math.sin(phaseRad * 2) * 0.018 * intensity;

  // Slope/stairs forward posture adaptation
  const slopePitchAdjust =
    params.ikEnabled && courseId === 'pendiente' && rootSurf.surfaceType === 'ramp'
      ? 0.09
      : params.ikEnabled &&
          courseId === 'escaleras' &&
          rootSurf.surfaceType === 'stair_tread'
        ? 0.14
        : 0;

  const pelvisLocalYBase = props.hipY - pelvisCrouch + pelvisBob;

  const solvedLegs = finalizeLegsWithIK({
    props,
    params,
    courseId,
    rootPos,
    rootYaw,
    pelvisLocalX: pelvisSwayX,
    pelvisLocalYBase,
    pelvisLocalZ: 0,
    pelvisYaw,
    pelvisRoll,
    leftSample,
    rightSample,
    isAirborne: bothAirborne && isRunning,
  });

  // Upper Torso / Spine: counter-rotates cleanly against pelvis + carries forward lean & slump
  const spineYaw = -pelvisYaw * profile.spineCounterYaw;
  const spinePitch =
    (profile.torsoLeanRad * 0.65 +
      userLeanRad * 0.75 +
      (profile.slumpRad ?? 0) +
      slopePitchAdjust +
      accelLeanOffset * 0.7) *
      directionSign +
    breathWave * 0.014;
  const spineRoll =
    -pelvisRoll * 0.65 +
    bankRoll * 0.55 +
    Math.sin(secT * 0.85) * 0.012 * secWeight;

  // Head stabilization: counteracts pelvis + spine rotation so eyes remain naturally level!
  const nervous = profile.nervousness ?? 0;
  const scared = profile.scaredLook ?? 0;
  const nervousYaw =
    nervous > 0.05
      ? (Math.sin(timeSec * 3.8 + props.seedOffset) * 0.22 +
          Math.sin(timeSec * 7.1) * 0.08) *
        nervous
      : 0;
  const scaredYaw =
    scared > 0.05
      ? smoothstep(0.55, 0.92, Math.sin(timeSec * 2.1) * 0.5 + 0.5) * 0.72 * scared
      : 0;
  const retroLookYaw = directionSign < 0 ? 0.36 : 0;

  const facial = evaluateFacialLayer(layers, timeSec, props.seedOffset, scared);
  const headRot: Vec3 = {
    x:
      -(pelvisPitch + spinePitch) * 0.62 +
      breathWave * 0.01 +
      facial.headLookPitch,
    y:
      -(pelvisYaw + spineYaw) * 0.72 +
      nervousYaw +
      scaredYaw +
      retroLookYaw +
      facial.headLookYaw +
      Math.sin(secT * 0.65) * 0.025 * secWeight,
    z: -(pelvisRoll + spineRoll) * 0.68,
  };

  // Arms: phase-opposed to legs (when left leg swings forward, right arm swings forward!)
  // uL = 0 -> left leg is forward (+Z) -> left arm is BACK (+pitch), right arm is FORWARD (-pitch)
  const armWave = Math.cos(phaseRad) * params.armSwingScale * intensity;
  const armAmp = profile.armSwingRad;
  const buildArm = (side: 1 | -1): ArmKinematicState => {
    const swing = side * armWave * armAmp * directionSign; // positive = back, negative = forward
    const forwardAmount = Math.max(0, -swing / Math.max(0.2, armAmp));
    const elbowFlex = clamp(
      profile.baseElbowFlex +
        forwardAmount * profile.swingElbowBoost * params.armSwingScale +
        Math.sin(secT * 1.4 + side) * 0.02 * secWeight,
      0.08,
      2.05
    );
    return {
      claviclePitch: swing * 0.08,
      clavicleYaw: -swing * 0.14,
      clavicleRoll: side * (0.04 + breathWave * 0.012),
      shoulderPitch: swing - (profile.slumpRad ?? 0) * 0.35,
      shoulderOut: profile.armOutRad + (isRunning ? 0.04 : 0),
      shoulderYaw: -swing * 0.18,
      elbowFlex,
      wristPitch: -swing * 0.16,
      wristRoll: side * 0.05,
      fingerCurl: isRunning ? 0.78 : 0.38,
    };
  };

  const leftArm = buildArm(1);
  const rightArm = buildArm(-1);
  applyArmLayerOverride(leftArm, rightArm, layers.armOverride, timeSec);

  const phaseLabel =
    overridePhaseLabel ??
    getSpanishPhaseLabel(
      solvedLegs.leftLeg.contactPhase,
      solvedLegs.rightLeg.contactPhase,
      isRunning
    );

  return {
    rootPos,
    rootYaw,
    pelvisLocalPos: solvedLegs.pelvisLocalPos,
    pelvisRot: { x: pelvisPitch, y: pelvisYaw, z: pelvisRoll },
    spineRot: { x: spinePitch, y: spineYaw, z: spineRoll },
    breathLiftY: breathWave * 0.004,
    headRot,
    leftLeg: solvedLegs.leftLeg,
    rightLeg: solvedLegs.rightLeg,
    leftArm,
    rightArm,
    facial,
    phaseLabel,
    speedMs,
    cyclePhase: uL,
    pelvisDropMeters: solvedLegs.pelvisDropMeters,
    isAirborne: bothAirborne && isRunning,
    isLegacyV1: false,
  };
}

/**
 * Evaluates stationary stepping turns (45°, 90°, 180°) where feet pivot and
 * re-plant cleanly instead of spinning a rigid mannequin.
 */
function evaluateStationaryTurnFrame(args: {
  motionId: 'giro_45' | 'giro_90' | 'giro_180';
  props: HumanProportions;
  params: LocomotionParameters;
  layers: LocomotionLayerConfig;
  courseId: TestCourseId;
  timeSec: number;
}): HumanLocomotionFrame {
  const { motionId, props, params, layers, courseId, timeSec } = args;
  const targetDeg = motionId === 'giro_45' ? 45 : motionId === 'giro_90' ? 90 : 180;
  const targetRad = (targetDeg * Math.PI) / 180;
  const cycleDur =
    (motionId === 'giro_45' ? 2.6 : motionId === 'giro_90' ? 3.0 : 3.4) /
    Math.max(0.4, params.speedScale);
  const t = ((timeSec % cycleDur) + cycleDur) % cycleDur;
  const u = t / cycleDur; // 0..1

  const { legLength } = computeProportionScale(props);
  const baseFootX = props.hipHalfWidth * 1.04;

  // Timeline:
  // 0.00–0.14: Anticipation (head & shoulders lead turn, knees soften)
  // 0.14–0.44: Pivot step 1 (right foot steps & turns toward target, pelvis rotates 60%)
  // 0.44–0.74: Follow step 2 (left foot lifts & squares up, pelvis completes 100%)
  // 0.74–0.90: Hold balanced stance
  // 0.90–1.00: Smooth return (for continuous preview looping)
  let rootYaw = 0;
  let headLeadYaw = 0;
  let spineLeadYaw = 0;
  let crouch = 0.018;
  let phaseLabel = 'Anticipación de giro';

  let leftLift = 0;
  let rightLift = 0;
  let leftZ = 0;
  let rightZ = 0;
  let leftFootYaw = 0.05;
  let rightFootYaw = -0.05;
  let leftGrounded = true;
  let rightGrounded = true;
  let swayX = 0;

  if (u < 0.14) {
    const p = smoothstep(0, 0.14, u);
    headLeadYaw = targetRad * 0.28 * p;
    spineLeadYaw = targetRad * 0.14 * p;
    crouch = lerp(0.015, 0.05, p);
    swayX = props.hipHalfWidth * 0.35 * p; // Shift weight onto left (+X) support leg
    phaseLabel = 'Anticipación y transferencia';
  } else if (u < 0.44) {
    const p = (u - 0.14) / 0.3;
    const sp = smoothstep(0, 1, p);
    rootYaw = targetRad * 0.56 * sp;
    headLeadYaw = targetRad * lerp(0.28, 0.2, sp);
    spineLeadYaw = targetRad * lerp(0.14, 0.12, sp);
    crouch = 0.052 - Math.sin(p * Math.PI) * 0.012;
    swayX = props.hipHalfWidth * lerp(0.35, -0.25, sp);
    // Right foot (-X) lifts and steps into turn
    rightLift = Math.sin(p * Math.PI) * legLength * 0.11;
    rightZ = Math.sin(p * Math.PI) * 0.12;
    rightFootYaw = -0.05 + targetRad * 0.22 * sp;
    rightGrounded = p < 0.08 || p > 0.92;
    leftFootYaw = 0.05 - targetRad * 0.18 * sp;
    phaseLabel = 'Paso pivote (pie derecho)';
  } else if (u < 0.74) {
    const p = (u - 0.44) / 0.3;
    const sp = smoothstep(0, 1, p);
    rootYaw = targetRad * lerp(0.56, 1.0, sp);
    headLeadYaw = targetRad * lerp(0.2, 0.0, sp);
    spineLeadYaw = targetRad * lerp(0.12, 0.0, sp);
    crouch = lerp(0.048, 0.018, sp);
    swayX = props.hipHalfWidth * lerp(-0.25, 0.0, sp);
    // Left foot (+X) lifts and aligns to new facing direction
    leftLift = Math.sin(p * Math.PI) * legLength * 0.115;
    leftZ = Math.sin(p * Math.PI) * 0.09;
    leftFootYaw = lerp(0.05 - targetRad * 0.18, 0.05, sp);
    rightFootYaw = lerp(-0.05 + targetRad * 0.22, -0.05, sp);
    leftGrounded = p < 0.08 || p > 0.92;
    phaseLabel = 'Acompañamiento (pie izquierdo)';
  } else if (u < 0.88) {
    rootYaw = targetRad;
    phaseLabel = `Estabilización (${targetDeg}°)`;
  } else {
    const p = smoothstep(0.88, 1.0, u);
    rootYaw = lerp(targetRad, 0, p);
    leftLift = Math.sin(p * Math.PI) * legLength * 0.06;
    rightLift = Math.sin(p * Math.PI) * legLength * 0.06;
    phaseLabel = 'Reinicio de ciclo';
  }

  const rootSurf = params.ikEnabled
    ? sampleLocomotionCourse(courseId, 0, 0)
    : { height: 0, normalX: 0, normalY: 1, normalZ: 0, surfaceType: 'flat' as const };
  const rootPos: Vec3 = { x: 0, y: rootSurf.height, z: 0 };

  const leftSample: SingleLegGaitSample = {
    localX: baseFootX,
    localZ: leftZ,
    liftY: leftLift,
    footPitch: leftGrounded ? 0 : 0.12,
    footRoll: 0,
    footYaw: leftFootYaw,
    isGrounded: leftGrounded,
    contactPhase: leftGrounded ? 'mid_stance' : 'swing',
    stanceProgress: leftGrounded ? 0.5 : -1,
  };
  const rightSample: SingleLegGaitSample = {
    localX: -baseFootX,
    localZ: rightZ,
    liftY: rightLift,
    footPitch: rightGrounded ? 0 : 0.12,
    footRoll: 0,
    footYaw: rightFootYaw,
    isGrounded: rightGrounded,
    contactPhase: rightGrounded ? 'mid_stance' : 'swing',
    stanceProgress: rightGrounded ? 0.5 : -1,
  };

  const solvedLegs = finalizeLegsWithIK({
    props,
    params,
    courseId,
    rootPos,
    rootYaw,
    pelvisLocalX: swayX,
    pelvisLocalYBase: props.hipY - legLength * crouch,
    pelvisLocalZ: 0,
    pelvisYaw: spineLeadYaw * 0.3,
    pelvisRoll: -swayX * 0.4,
    leftSample,
    rightSample,
  });

  const secT = timeSec + props.seedOffset;
  const breath = layers.secondaryEnabled ? Math.sin(secT * 1.55) : 0;
  const facial = evaluateFacialLayer(layers, timeSec, props.seedOffset);

  const armCounter = spineLeadYaw * 0.65;
  const leftArm: ArmKinematicState = {
    claviclePitch: 0,
    clavicleYaw: 0,
    clavicleRoll: 0.04,
    shoulderPitch: -armCounter * 0.6,
    shoulderOut: 0.11 + (leftGrounded && rightGrounded ? 0 : 0.06),
    shoulderYaw: 0,
    elbowFlex: 0.34,
    wristPitch: 0,
    wristRoll: 0.05,
    fingerCurl: 0.38,
  };
  const rightArm: ArmKinematicState = {
    claviclePitch: 0,
    clavicleYaw: 0,
    clavicleRoll: -0.04,
    shoulderPitch: armCounter * 0.6,
    shoulderOut: 0.11 + (leftGrounded && rightGrounded ? 0 : 0.06),
    shoulderYaw: 0,
    elbowFlex: 0.34,
    wristPitch: 0,
    wristRoll: -0.05,
    fingerCurl: 0.38,
  };
  applyArmLayerOverride(leftArm, rightArm, layers.armOverride, timeSec);

  return {
    rootPos,
    rootYaw,
    pelvisLocalPos: solvedLegs.pelvisLocalPos,
    pelvisRot: { x: 0.04, y: spineLeadYaw * 0.3, z: -swayX * 0.4 },
    spineRot: { x: 0.05, y: spineLeadYaw * 0.7, z: 0 },
    breathLiftY: breath * 0.004,
    headRot: {
      x: facial.headLookPitch,
      y: clamp(headLeadYaw + facial.headLookYaw, -0.9, 0.9),
      z: 0,
    },
    leftLeg: solvedLegs.leftLeg,
    rightLeg: solvedLegs.rightLeg,
    leftArm,
    rightArm,
    facial,
    phaseLabel,
    speedMs: (targetRad / cycleDur) * 0.45,
    cyclePhase: u,
    pelvisDropMeters: solvedLegs.pelvisDropMeters,
    isAirborne: false,
    isLegacyV1: false,
  };
}

/**
 * Evaluates all 7 Jump & Landing maneuvers decomposed into the 7 canonical phases:
 *   1. Preparación
 *   2. Flexión de piernas
 *   3. Impulso
 *   4. Fase aérea (ballistic parabola driven by configurable gravity)
 *   5. Contacto
 *   6. Amortiguación
 *   7. Recuperación
 */
function evaluateJumpAndLandingFrame(args: {
  motionId: JumpVariantId;
  props: HumanProportions;
  params: LocomotionParameters;
  layers: LocomotionLayerConfig;
  courseId: TestCourseId;
  timeSec: number;
}): HumanLocomotionFrame {
  const { motionId, props, params, layers, courseId, timeSec } = args;
  const { legLength } = computeProportionScale(props);
  const g = clamp(params.gravity, 4.0, 18.0);
  const intensity = params.intensity;

  // Configure physical jump impulse & forward displacement by variant
  let v0 = 3.15 * Math.sqrt(legLength / 0.84) * (0.7 + 0.3 * intensity);
  let forwardDist = 0;
  let startZ = 0;
  let startHeightBonus = 0;
  let deepLandFactor = 1.0;
  let correctiveStep = false;

  switch (motionId) {
    case 'salto_vertical':
      v0 *= 1.05;
      break;
    case 'salto_adelante':
      v0 *= 0.95;
      forwardDist = 1.15 * (legLength / 0.84);
      startZ = -0.6;
      break;
    case 'salto_corto':
      v0 *= 0.7;
      forwardDist = 0.55;
      startZ = -0.3;
      deepLandFactor = 0.72;
      break;
    case 'salto_elevado':
      v0 *= 0.62;
      forwardDist = 1.05;
      startZ = -0.58; // Starts on elevated platform edge (-0.15)
      if (courseId !== 'plataforma') {
        startHeightBonus = 0.55;
      }
      deepLandFactor = 1.38;
      break;
    case 'aterrizaje_suave':
      v0 *= 0.72;
      deepLandFactor = 0.75;
      break;
    case 'aterrizaje_intenso':
      v0 *= 1.18;
      deepLandFactor = 1.48;
      break;
    case 'recuperacion_equilibrio':
      v0 *= 0.96;
      forwardDist = 0.65;
      startZ = -0.35;
      deepLandFactor = 1.15;
      correctiveStep = true;
      break;
  }

  const endZ = params.displacementMode === 'fijo' ? 0 : startZ + forwardDist;
  const effStartZ = params.displacementMode === 'fijo' ? 0 : startZ;

  const startSurf = params.ikEnabled
    ? sampleLocomotionCourse(courseId, 0, effStartZ)
    : { height: 0, normalX: 0, normalY: 1, normalZ: 0, surfaceType: 'flat' as const };
  const endSurf = params.ikEnabled
    ? sampleLocomotionCourse(courseId, 0, endZ)
    : { height: 0, normalX: 0, normalY: 1, normalZ: 0, surfaceType: 'flat' as const };

  const yTakeoff = startSurf.height + startHeightBonus;
  const yLanding = endSurf.height;
  // Solve exact flight time from yTakeoff + v0*t - 0.5*g*t^2 = yLanding
  const disc = Math.max(0.04, v0 * v0 + 2 * g * Math.max(0, yTakeoff - yLanding));
  const flightDur = clamp((v0 + Math.sqrt(disc)) / g, 0.28, 1.35);

  const prepDur = 0.28;
  const flexDur = 0.34;
  const pushDur = 0.18;
  const contactDur = 0.1;
  const absorbDur = 0.34 * Math.sqrt(deepLandFactor);
  const recoverDur = 0.52;
  const totalDur =
    (prepDur + flexDur + pushDur + flightDur + contactDur + absorbDur + recoverDur) /
    Math.max(0.4, params.speedScale);

  const localT = (((timeSec % totalDur) + totalDur) % totalDur) * Math.max(0.4, params.speedScale);

  const t1 = prepDur;
  const t2 = t1 + flexDur;
  const t3 = t2 + pushDur;
  const t4 = t3 + flightDur;
  const t5 = t4 + contactDur;
  const t6 = t5 + absorbDur;

  let phaseLabel = '1. Preparación';
  let rootZ = effStartZ;
  let rootY = yTakeoff;
  let crouch = 0.02;
  let torsoLean = 0.04;
  let armPitch = 0.05;
  let armOut = 0.1;
  let elbowFlex = 0.28;
  let footLiftL = 0;
  let footLiftR = 0;
  let footZOffsetL = 0;
  let footZOffsetR = 0;
  let footPitchL = 0;
  let footPitchR = 0;
  let isAirborne = false;
  let leftGrounded = true;
  let rightGrounded = true;

  if (localT < t1) {
    // 1. Preparación
    const p = smoothstep(0, 1, localT / prepDur);
    phaseLabel = '1. Preparación';
    crouch = lerp(0.02, 0.06, p);
    torsoLean = lerp(0.03, 0.12, p);
    armPitch = lerp(0.04, 0.25, p);
    elbowFlex = lerp(0.26, 0.42, p);
  } else if (localT < t2) {
    // 2. Flexión de piernas (counter-movement crouch + arms backswing)
    const p = smoothstep(0, 1, (localT - t1) / flexDur);
    phaseLabel = '2. Flexión de piernas';
    crouch = lerp(0.06, 0.28, p);
    torsoLean = lerp(0.12, 0.38, p);
    armPitch = lerp(0.25, 0.98, p); // Arms swing back cleanly
    armOut = lerp(0.1, 0.2, p);
    elbowFlex = lerp(0.42, 0.68, p);
  } else if (localT < t3) {
    // 3. Impulso (explosive triple extension + upward arm swing)
    const p = smoothstep(0, 1, (localT - t2) / pushDur);
    phaseLabel = '3. Impulso';
    crouch = lerp(0.28, -0.02, p);
    torsoLean = lerp(0.38, 0.12, p);
    armPitch = lerp(0.98, -1.55, p); // Arms whip upward
    armOut = lerp(0.2, 0.26, p);
    elbowFlex = lerp(0.68, 0.82, p);
    footPitchL = lerp(0, 0.42, p);
    footPitchR = lerp(0, 0.42, p);
    footLiftL = lerp(0, 0.03, p);
    footLiftR = lerp(0, 0.03, p);
  } else if (localT < t4) {
    // 4. Fase aérea (ballistic parabola driven by gravity g)
    const dt = localT - t3;
    const p = dt / flightDur;
    phaseLabel = '4. Fase aérea';
    isAirborne = true;
    leftGrounded = false;
    rightGrounded = false;
    rootZ = lerp(effStartZ, endZ, p);
    const ballisticY = yTakeoff + v0 * dt - 0.5 * g * dt * dt;
    rootY = Math.max(yLanding, ballisticY);

    // Mid-air knee tuck around apex, extending downward in final 25% to meet ground
    const tuck = Math.sin(clamp(p / 0.78, 0, 1) * Math.PI);
    crouch = lerp(0.02, 0.09, tuck);
    footLiftL = tuck * legLength * 0.24;
    footLiftR = tuck * legLength * 0.21;
    footZOffsetL = lerp(-0.08, 0.1, p);
    footZOffsetR = lerp(-0.12, 0.06, p);
    footPitchL = lerp(0.44, 0.18, p);
    footPitchR = lerp(0.44, 0.18, p);
    torsoLean = lerp(0.12, 0.24, p);
    armPitch = lerp(-1.55, -0.78, p);
    armOut = lerp(0.26, 0.42, Math.sin(p * Math.PI));
    elbowFlex = lerp(0.82, 0.96, tuck);
  } else if (localT < t5) {
    // 5. Contacto (forefoot initial touchdown)
    const p = smoothstep(0, 1, (localT - t4) / contactDur);
    phaseLabel = '5. Contacto';
    rootZ = endZ;
    rootY = yLanding;
    crouch = lerp(0.04, 0.18 * deepLandFactor, p);
    torsoLean = lerp(0.24, 0.34, p);
    footPitchL = lerp(0.22, 0, p);
    footPitchR = lerp(0.22, 0, p);
    armPitch = lerp(-0.78, -0.32, p);
    armOut = lerp(0.32, 0.36, p);
    elbowFlex = lerp(0.85, 0.7, p);
  } else if (localT < t6) {
    // 6. Amortiguación (deep shock-absorption knee & hip flexion)
    const p = (localT - t5) / absorbDur;
    const peak = Math.sin(p * Math.PI * 0.5);
    phaseLabel = '6. Amortiguación';
    rootZ = endZ;
    rootY = yLanding;
    crouch = lerp(0.18 * deepLandFactor, 0.31 * deepLandFactor, peak);
    torsoLean = lerp(0.34, 0.42 * Math.min(1.25, deepLandFactor), peak);
    armPitch = lerp(-0.32, -0.62, peak); // Arms counter-balance forward
    armOut = lerp(0.36, 0.44, peak);
    elbowFlex = lerp(0.7, 0.88, peak);
    if (correctiveStep) {
      const sp = smoothstep(0.2, 0.95, p);
      footZOffsetL = lerp(0, 0.24, sp);
      footLiftL = Math.sin(sp * Math.PI) * 0.08;
      leftGrounded = sp < 0.1 || sp > 0.9;
    }
  } else {
    // 7. Recuperación (rise back to balanced standing posture)
    const p = smoothstep(0, 1, (localT - t6) / recoverDur);
    phaseLabel = '7. Recuperación';
    rootZ = endZ;
    rootY = yLanding;
    crouch = lerp(0.31 * deepLandFactor, 0.02, p);
    torsoLean = lerp(0.42 * Math.min(1.25, deepLandFactor), 0.04, p);
    armPitch = lerp(-0.62, 0.04, p);
    armOut = lerp(0.44, 0.09, p);
    elbowFlex = lerp(0.88, 0.26, p);
    if (correctiveStep) {
      footZOffsetL = lerp(0.24, 0, p);
      footLiftL = Math.sin(p * Math.PI) * 0.05;
      leftGrounded = p < 0.1 || p > 0.9;
    }
  }

  const rootPos: Vec3 = { x: 0, y: rootY, z: rootZ };
  const baseFootX = props.hipHalfWidth * 1.1;

  const leftSample: SingleLegGaitSample = {
    localX: baseFootX,
    localZ: footZOffsetL,
    liftY: footLiftL,
    footPitch: footPitchL,
    footRoll: 0,
    footYaw: 0.06,
    isGrounded: leftGrounded,
    contactPhase: isAirborne ? 'airborne' : leftGrounded ? 'mid_stance' : 'swing',
    stanceProgress: leftGrounded ? 0.5 : -1,
  };
  const rightSample: SingleLegGaitSample = {
    localX: -baseFootX,
    localZ: footZOffsetR,
    liftY: footLiftR,
    footPitch: footPitchR,
    footRoll: 0,
    footYaw: -0.06,
    isGrounded: rightGrounded,
    contactPhase: isAirborne ? 'airborne' : rightGrounded ? 'mid_stance' : 'swing',
    stanceProgress: rightGrounded ? 0.5 : -1,
  };

  const solvedLegs = finalizeLegsWithIK({
    props,
    params,
    courseId,
    rootPos,
    rootYaw: 0,
    pelvisLocalX: 0,
    pelvisLocalYBase: props.hipY - legLength * clamp(crouch, -0.03, 0.44),
    pelvisLocalZ: -legLength * clamp(crouch, 0, 0.35) * 0.25,
    pelvisYaw: 0,
    pelvisRoll: 0,
    leftSample,
    rightSample,
    isAirborne,
  });

  const userLeanRad = (params.torsoLeanDeg * Math.PI) / 180;
  const pelvisPitch = (torsoLean + userLeanRad) * 0.32;
  const spinePitch = (torsoLean + userLeanRad) * 0.68;
  const facial = evaluateFacialLayer(layers, timeSec, props.seedOffset);

  const leftArm: ArmKinematicState = {
    claviclePitch: armPitch * 0.12,
    clavicleYaw: 0,
    clavicleRoll: 0.05,
    shoulderPitch: armPitch * params.armSwingScale,
    shoulderOut: armOut,
    shoulderYaw: 0,
    elbowFlex,
    wristPitch: 0,
    wristRoll: 0.05,
    fingerCurl: isAirborne ? 0.28 : 0.48,
  };
  const rightArm: ArmKinematicState = {
    claviclePitch: armPitch * 0.12,
    clavicleYaw: 0,
    clavicleRoll: -0.05,
    shoulderPitch: armPitch * params.armSwingScale,
    shoulderOut: armOut,
    shoulderYaw: 0,
    elbowFlex,
    wristPitch: 0,
    wristRoll: -0.05,
    fingerCurl: isAirborne ? 0.28 : 0.48,
  };
  applyArmLayerOverride(leftArm, rightArm, layers.armOverride, timeSec);

  return {
    rootPos,
    rootYaw: 0,
    pelvisLocalPos: solvedLegs.pelvisLocalPos,
    pelvisRot: { x: pelvisPitch, y: 0, z: 0 },
    spineRot: { x: spinePitch, y: 0, z: 0 },
    breathLiftY: 0,
    headRot: {
      x: -(pelvisPitch + spinePitch) * 0.62 + facial.headLookPitch,
      y: facial.headLookYaw,
      z: 0,
    },
    leftLeg: solvedLegs.leftLeg,
    rightLeg: solvedLegs.rightLeg,
    leftArm,
    rightArm,
    facial,
    phaseLabel,
    speedMs: isAirborne ? forwardDist / flightDur : 0,
    cyclePhase: localT / (totalDur * Math.max(0.4, params.speedScale)),
    pelvisDropMeters: solvedLegs.pelvisDropMeters,
    isAirborne,
    isLegacyV1: false,
  };
}

/**
 * Evaluates the exact Legacy v1 single-sine animation (used ONLY in Comparative
 * v1 vs v2 mode so users can inspect every improvement side-by-side).
 */
export function evaluateLegacyV1Frame(
  motionId: LocomotionMotionId,
  props: HumanProportions,
  params: LocomotionParameters,
  timeSec: number
): HumanLocomotionFrame {
  const isRun = isRunMotion(motionId) || motionId === 'giro_corriendo';
  const rate = (isRun ? 9.8 : 6.1) * params.speedScale;
  const gait = Math.sin(timeSec * rate) * (isRun ? 1.45 : 1.0);
  const { legLength } = computeProportionScale(props);

  const pelvisY = props.hipY + Math.abs(gait) * (isRun ? 0.045 : 0.0);
  const strideZ = legLength * (isRun ? 0.42 : 0.28) * params.strideLengthScale;
  const liftAmp = legLength * (isRun ? 0.16 : 0.085);
  const baseFootX = props.hipHalfWidth;

  const buildLegacyLeg = (side: 1 | -1): LegKinematicState => {
    const sign = side === 1 ? -1 : 1;
    const pawZ = gait * strideZ * sign;
    const pawY = props.footHeight + Math.max(0, gait * sign) * liftAmp;
    const hip: Vec3 = { x: side * baseFootX, y: pelvisY - 0.02, z: 0 };
    const ankle: Vec3 = { x: side * baseFootX, y: pawY, z: pawZ };
    const knee: Vec3 = {
      x: side * baseFootX,
      y: (hip.y + ankle.y) * 0.5 + Math.max(0, gait * sign) * 0.03,
      z: pawZ * 0.55 + 0.032,
    };
    const tx = knee.x - hip.x;
    const ty = knee.y - hip.y;
    const tz = knee.z - hip.z;
    const hipPitch = clamp(-Math.atan2(tz, -ty), -1.5, 1.0);
    // Rigid legacy approximation: nearly straight knee, flat unrotated foot!
    const kneeFlex = clamp(0.14 + Math.max(0, gait * sign) * (isRun ? 0.72 : 0.28), 0.05, 1.4);

    return {
      hipLocal: hip,
      kneeLocal: knee,
      ankleLocal: ankle,
      footContactLocal: { x: ankle.x, y: Math.max(0, pawY - props.footHeight), z: ankle.z },
      footContactWorld: { x: ankle.x, y: Math.max(0, pawY - props.footHeight), z: ankle.z },
      hipPitch,
      hipRoll: clamp(Math.atan2(tx, Math.hypot(-ty, tz) || 1), -0.3, 0.3),
      hipYaw: 0,
      kneeFlex,
      anklePitch: 0, // Legacy v1 had flat horizontal feet!
      ankleRoll: 0,
      ankleYaw: 0,
      isGrounded: pawY <= props.footHeight + 0.015,
      contactPhase: pawY <= props.footHeight + 0.015 ? 'mid_stance' : 'swing',
      groundY: 0,
    };
  };

  const armSwing = gait * 0.52 * params.armSwingScale;
  const legacyArm = (side: 1 | -1): ArmKinematicState => ({
    claviclePitch: 0,
    clavicleYaw: 0,
    clavicleRoll: 0,
    shoulderPitch: -armSwing * side,
    shoulderOut: 0.09,
    shoulderYaw: 0,
    elbowFlex: isRun ? 0.85 : 0.14, // Static rigid elbow
    wristPitch: 0,
    wristRoll: 0,
    fingerCurl: 0.2,
  });

  return {
    rootPos: { x: 0, y: 0, z: 0 },
    rootYaw: 0,
    pelvisLocalPos: { x: 0, y: pelvisY, z: 0 },
    pelvisRot: { x: isRun ? 0.12 : 0.02, y: 0, z: 0 }, // No pelvis yaw/roll sway!
    spineRot: { x: 0, y: 0, z: 0 }, // No counter-rotation!
    breathLiftY: 0,
    headRot: { x: 0, y: 0, z: 0 },
    leftLeg: buildLegacyLeg(1),
    rightLeg: buildLegacyLeg(-1),
    leftArm: legacyArm(1),
    rightArm: legacyArm(-1),
    facial: {
      expression: 'neutral',
      talkJawOpen: 0,
      talkLipRound: 0,
      talkSmile: 0,
      blink: 0,
      headLookYaw: 0,
      headLookPitch: 0,
    },
    phaseLabel: 'Motor anterior (v1)',
    speedMs: 0,
    cyclePhase: ((timeSec * rate) / (Math.PI * 2)) % 1,
    pelvisDropMeters: 0,
    isAirborne: false,
    isLegacyV1: true,
  };
}

/**
 * Main Universal Deterministic Evaluator for Human Locomotion Engine 2.0.
 * Can be called at any timestamp `timeSec` (forward, reverse, scrub, or export)
 * with 100% frame-rate-independent reproducibility.
 */
export function evaluateHumanLocomotionAt(
  config: Pick<
    LocomotionLabConfig,
    'motionId' | 'params' | 'layers' | 'courseId'
  >,
  props: HumanProportions,
  timeSec: number
): HumanLocomotionFrame {
  const t = Math.max(0, Number.isFinite(timeSec) ? timeSec : 0);
  const { motionId, params, layers, courseId } = config;
  const { legLength, freqAdapt, strideAdapt } = computeProportionScale(props);

  // 1. Walk variants (12)
  if (isWalkMotion(motionId)) {
    const profile = WALK_PROFILES[motionId];
    const effFreq =
      profile.baseFreqHz * freqAdapt * params.speedScale * params.cadenceScale;
    const effStep =
      legLength *
      profile.stepLengthRatio *
      strideAdapt *
      params.strideLengthScale *
      (0.55 + 0.45 * params.intensity);
    return evaluateCyclicGaitFrame({
      profile,
      props,
      params,
      layers,
      courseId,
      timeSec: t,
      phaseCycles: t * effFreq,
      traveledDistance: t * effFreq * 2 * effStep,
    });
  }

  // 2. Run & Jog variants (6)
  if (isRunMotion(motionId)) {
    const profile = RUN_PROFILES[motionId];
    const effFreq =
      profile.baseFreqHz * freqAdapt * params.speedScale * params.cadenceScale;
    const effStep =
      legLength *
      profile.stepLengthRatio *
      strideAdapt *
      params.strideLengthScale *
      (0.55 + 0.45 * params.intensity);
    return evaluateCyclicGaitFrame({
      profile,
      props,
      params,
      layers,
      courseId,
      timeSec: t,
      phaseCycles: t * effFreq,
      traveledDistance: t * effFreq * 2 * effStep,
    });
  }

  // 3. Turns & Directional maneuvers (8)
  if (isTurnMotion(motionId)) {
    if (
      motionId === 'giro_45' ||
      motionId === 'giro_90' ||
      motionId === 'giro_180'
    ) {
      return evaluateStationaryTurnFrame({
        motionId,
        props,
        params,
        layers,
        courseId,
        timeSec: t,
      });
    }
    if (motionId === 'giro_caminando' || motionId === 'giro_corriendo') {
      const profile =
        motionId === 'giro_corriendo'
          ? RUN_PROFILES.carrera_normal
          : WALK_PROFILES.normal;
      const effFreq =
        profile.baseFreqHz * freqAdapt * params.speedScale * params.cadenceScale;
      const effStep =
        legLength *
        profile.stepLengthRatio *
        strideAdapt *
        params.strideLengthScale *
        (0.55 + 0.45 * params.intensity);
      return evaluateCyclicGaitFrame({
        profile,
        props,
        params,
        layers,
        courseId,
        timeSec: t,
        phaseCycles: t * effFreq,
        traveledDistance: t * effFreq * 2 * effStep,
        curvedTurn: true,
        overridePhaseLabel:
          motionId === 'giro_corriendo'
            ? 'Curva progresiva (carrera)'
            : 'Curva progresiva (caminata)',
      });
    }
    if (motionId === 'retroceso') {
      const profile: GaitProfile = {
        ...WALK_PROFILES.lenta,
        baseFreqHz: 0.84,
        stepLengthRatio: 0.56,
        torsoLeanRad: -0.05,
      };
      const effFreq =
        profile.baseFreqHz * freqAdapt * params.speedScale * params.cadenceScale;
      const effStep =
        legLength *
        profile.stepLengthRatio *
        strideAdapt *
        params.strideLengthScale;
      return evaluateCyclicGaitFrame({
        profile,
        props,
        params,
        layers,
        courseId,
        timeSec: t,
        phaseCycles: t * effFreq,
        traveledDistance: t * effFreq * 2 * effStep,
        directionSign: -1,
        overridePhaseLabel: 'Retroceso controlado',
      });
    }
    if (motionId === 'desplazamiento_lateral') {
      const profile: GaitProfile = {
        ...WALK_PROFILES.decidida,
        baseFreqHz: 0.96,
        stepLengthRatio: 0.54,
        crouchRatio: 0.068,
        stanceWidthScale: 1.24,
      };
      const effFreq =
        profile.baseFreqHz * freqAdapt * params.speedScale * params.cadenceScale;
      const effStep =
        legLength *
        profile.stepLengthRatio *
        strideAdapt *
        params.strideLengthScale;
      return evaluateCyclicGaitFrame({
        profile,
        props,
        params,
        layers,
        courseId,
        timeSec: t,
        phaseCycles: t * effFreq,
        traveledDistance: t * effFreq * 2 * effStep,
        lateralSidestep: true,
        overridePhaseLabel: 'Desplazamiento lateral',
      });
    }
    // cambio_lateral
    const profile = WALK_PROFILES.rapida;
    const effFreq =
      profile.baseFreqHz * freqAdapt * params.speedScale * params.cadenceScale;
    const effStep =
      legLength *
      profile.stepLengthRatio *
      strideAdapt *
      params.strideLengthScale;
    return evaluateCyclicGaitFrame({
      profile,
      props,
      params,
      layers,
      courseId,
      timeSec: t,
      phaseCycles: t * effFreq,
      traveledDistance: t * effFreq * 2 * effStep,
      lateralCut: true,
      overridePhaseLabel: 'Cambio de dirección lateral',
    });
  }

  // 4. Jumps & Landings (7)
  if (isJumpMotion(motionId)) {
    return evaluateJumpAndLandingFrame({
      motionId,
      props,
      params,
      layers,
      courseId,
      timeSec: t,
    });
  }

  // 5. Acceleration & Deceleration Transitions (6) — deterministic phase quadrature!
  if (isTransitionMotion(motionId)) {
    const bounds = getTransitionBounds(motionId);
    const cycleT = ((t % bounds.durationSec) + bounds.durationSec) % bounds.durationSec;

    // Integrate instantaneous frequency & velocity over [0, cycleT] via 32 midpoint steps
    // so phase and world distance are 100% continuous and deterministic!
    const steps = 32;
    const dt = cycleT / steps;
    let phaseIntegral = 0;
    let distIntegral = 0;
    for (let i = 0; i < steps; i++) {
      const sampleT = (i + 0.5) * dt;
      const ev = evaluateTransitionProfileAt(motionId, sampleT);
      const f =
        ev.profile.baseFreqHz *
        freqAdapt *
        params.speedScale *
        params.cadenceScale;
      const st =
        legLength *
        ev.profile.stepLengthRatio *
        strideAdapt *
        params.strideLengthScale *
        (0.55 + 0.45 * params.intensity);
      phaseIntegral += f * dt;
      distIntegral += f * 2 * st * dt;
    }

    const now = evaluateTransitionProfileAt(motionId, cycleT);
    const pct = Math.round(now.progress * 100);
    const stateTag =
      now.profile.baseFreqHz < 0.12
        ? 'Reposo'
        : now.profile.dutyFactor >= 0.49
          ? 'Caminata'
          : now.profile.baseFreqHz > 1.85
            ? 'Sprint'
            : 'Carrera';

    return evaluateCyclicGaitFrame({
      profile: now.profile,
      props,
      params,
      layers,
      courseId,
      timeSec: t,
      phaseCycles: phaseIntegral,
      traveledDistance: distIntegral,
      accelLeanOffset: now.accelRatio * 0.085,
      overridePhaseLabel: `${stateTag} · Transición ${pct}%`,
    });
  }

  // Fallback to normal walk
  return evaluateCyclicGaitFrame({
    profile: WALK_PROFILES.normal,
    props,
    params,
    layers,
    courseId,
    timeSec: t,
    phaseCycles: t * WALK_PROFILES.normal.baseFreqHz,
    traveledDistance: t * 1.2,
  });
}

/**
 * Lightweight shortcut for existing studio sections (Elenco, Casa, Tren, Video)
 * to drive default 'walk' or 'run' actions through Human Locomotion Engine 2.0
 * while keeping stationary in-place evaluation fast on Safari iPhone 11.
 */
export function evaluateQuickStudioLocomotion(
  action: 'walk' | 'run',
  props: HumanProportions,
  timeSec: number
): HumanLocomotionFrame {
  const motionId: LocomotionMotionId =
    action === 'run'
      ? 'carrera_normal'
      : props.ageGroup === 'child'
        ? 'infantil'
        : props.ageGroup === 'elder'
          ? 'adulto_mayor'
          : 'normal';

  return evaluateHumanLocomotionAt(
    {
      motionId,
      courseId: 'plano',
      params: {
        speedScale: 1.0,
        strideLengthScale: 1.0,
        cadenceScale: 1.0,
        armSwingScale: 1.0,
        torsoLeanDeg: 0,
        intensity: 1.0,
        gravity: 9.81,
        ikEnabled: true,
        displacementMode: 'fijo',
      },
      layers: {
        talking: false,
        facialExpression: 'neutral',
        headLookEnabled: false,
        headLookYawDeg: 0,
        headLookPitchDeg: 0,
        armOverride: 'ninguno',
        secondaryEnabled: true,
      },
    },
    props,
    timeSec
  );
}
