export type PedroPoseId = 'tpose' | 'relajado';

export interface PoseMeta {
  id: PedroPoseId;
  label: string;
}

export const PEDRO_POSES: readonly PoseMeta[] = [
  { id: 'tpose', label: 'Pose T' },
  { id: 'relajado', label: 'Relajado' },
] as const;

export type Vec3Tuple = [number, number, number];

export interface UpperBodyPoseState {
  clavicleL: Vec3Tuple;
  clavicleR: Vec3Tuple;
  shoulderL: Vec3Tuple;
  shoulderR: Vec3Tuple;
  elbowL: Vec3Tuple;
  elbowR: Vec3Tuple;
  wristL: Vec3Tuple;
  wristR: Vec3Tuple;
  fingerCurl: number;
  head: Vec3Tuple;
  blink: number;
  breathOffsetY: number;
}

/** Smooth cubic easing for organic anatomical transitions between Pose T and Relajado */
export function easeInOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

/**
 * Computes natural eyelid closure [0..1] during Relaxed pose.
 * Period: every 3.4 seconds with a crisp 0.22 s close-and-open Pixar blink curve.
 */
export function computeBlinkAmount(elapsedSec: number): number {
  if (!Number.isFinite(elapsedSec) || elapsedSec <= 0) return 0;
  const period = 3.4;
  const blinkStart = 1.45;
  const closeDuration = 0.075;
  const holdDuration = 0.035;
  const openDuration = 0.11;

  const phase = elapsedSec % period;
  if (phase < blinkStart) return 0;

  const local = phase - blinkStart;
  if (local < closeDuration) {
    const t = local / closeDuration;
    return t * t * (3 - 2 * t);
  }
  if (local < closeDuration + holdDuration) {
    return 1;
  }
  const openStart = closeDuration + holdDuration;
  if (local < openStart + openDuration) {
    const t = (local - openStart) / openDuration;
    return 1 - t * t * (3 - 2 * t);
  }
  return 0;
}

/**
 * Advances the linear pose blend factor [0 = Pose T, 1 = Relajado] smoothly
 * over ~0.68 seconds in either direction.
 */
export function stepPoseBlend(
  currentBlend: number,
  targetPose: PedroPoseId,
  dtSec: number
): number {
  const target = targetPose === 'relajado' ? 1 : 0;
  if (Math.abs(currentBlend - target) < 1e-4) {
    return target;
  }
  const durationSec = 0.68;
  const step = Math.max(0, dtSec) / durationSec;
  if (target > currentBlend) {
    return Math.min(1, currentBlend + step);
  }
  return Math.max(0, currentBlend - step);
}

/**
 * Evaluates full upper-body rig rotations (radians) for a given pose blend [0..1]
 * and relaxed idle timer (seconds).
 *
 * Coordinate convention (Pedro facing +Z, Left arm along +X, Right arm along -X):
 * - Clavicle Z: negative on Left (+X) drops shoulder; positive on Right (-X) drops shoulder.
 * - Shoulder Z: negative on Left (+X) lowers arm to side; positive on Right (-X) lowers arm.
 * - Elbow Y: negative on Left (+X) flexes forearm forward (+Z); positive on Right (-X) flexes forward (+Z).
 * - Left arm stops slightly wider than right arm so the left hand clears Pedro's left-hip tool pouch cleanly.
 */
export function evaluatePedroPose(
  rawBlend: number,
  relaxedElapsedSec: number
): UpperBodyPoseState {
  const w = easeInOutCubic(rawBlend);
  if (w === 0) {
    return {
      clavicleL: [0, 0, 0],
      clavicleR: [0, 0, 0],
      shoulderL: [0, 0, 0],
      shoulderR: [0, 0, 0],
      elbowL: [0, 0, 0],
      elbowR: [0, 0, 0],
      wristL: [0, 0, 0],
      wristR: [0, 0, 0],
      fingerCurl: 0,
      head: [0, 0, 0],
      blink: 0,
      breathOffsetY: 0,
    };
  }

  // Subtle organic idle motion active only as Pedro settles into Relaxed pose
  const idleStrength = Math.max(0, (w - 0.5) * 2);
  const idleWave = Math.sin(relaxedElapsedSec * 1.45) * idleStrength;
  const breathWave = Math.sin(relaxedElapsedSec * 1.7) * idleStrength;
  const headMicroTurn = Math.sin(relaxedElapsedSec * 0.75) * 0.032 * idleStrength;

  // Clavicles drop softly to relax trapezius line and let sleeves drape naturally
  const clavDrop = 0.095 * w + 0.006 * breathWave;
  const clavForward = 0.045 * w;

  // Shoulders lower smoothly from horizontal T-pose to natural relaxed sides (~75-78 deg total with clavicle).
  // Left shoulder (+X) holds ~4° wider so forearm & hand clear Pedro's left-hip tool pouch cleanly.
  const shoulderDropL = -(1.20 * w) - 0.01 * idleWave;
  const shoulderDropR = -(1.26 * w) + 0.01 * idleWave;
  const shoulderBack = 0.045 * w;
  const shoulderTwist = 0.06 * w;

  // Elbows flex forward (+Z) cleanly (~20.5 degrees) for an unmistakable natural profile silhouette
  const elbowFlex = 0.36 * w + 0.018 * idleWave;

  // Subtle relaxed wrist hang & soft natural finger curl
  const wristTilt = 0.09 * w;
  const fingerCurl = 0.38 * w;

  // Friendly slight head turn + gentle tilt + periodic blinking in Relaxed pose
  const headTurnY = 0.21 * w + headMicroTurn;
  const headPitchX = 0.032 * w + 0.008 * breathWave;
  const headTiltZ = -0.042 * w;

  const blink = idleStrength > 0.05 ? computeBlinkAmount(relaxedElapsedSec) * idleStrength : 0;

  return {
    clavicleL: [0, clavForward, -clavDrop],
    clavicleR: [0, -clavForward, clavDrop],
    shoulderL: [shoulderTwist, -shoulderBack, shoulderDropL],
    shoulderR: [shoulderTwist, shoulderBack, -shoulderDropR],
    elbowL: [0, -elbowFlex, 0],
    elbowR: [0, elbowFlex, 0],
    wristL: [0, -0.04 * w, wristTilt],
    wristR: [0, 0.04 * w, -wristTilt],
    fingerCurl,
    head: [headPitchX, headTurnY, headTiltZ],
    blink,
    breathOffsetY: 0.0022 * breathWave,
  };
}
