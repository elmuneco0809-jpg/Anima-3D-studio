import * as THREE from 'three';
import type {
  ArthropodBehaviorId,
  ArthropodTrajectoryRef,
} from './ArthropodConfig';

export interface ArthropodBehaviorModifiers {
  cadenceMultiplier: number;
  headYawRad: number;
  headPitchRad: number;
  antennaWaveAmp: number;
  antennaWaveSpeed: number;
  abdomenBreathAmp: number;
  defensiveAlertWeight: number;
  mandibleChewSpeed: number;
}

export interface ArthropodTrajectorySample {
  active: boolean;
  position: THREE.Vector3;
  yawRad: number;
  pitchRad: number;
  progress: number;
}

/**
 * Evaluates subtle autonomous behavior modifiers.
 * When `cinematicOverride` is true (e.g. during programmed demos or ANIMA timeline clips),
 * autonomous overrides step back so scripted choreography is never corrupted.
 */
export function evaluateArthropodBehavior(
  behavior: ArthropodBehaviorId,
  timeSec: number,
  cinematicOverride = false
): ArthropodBehaviorModifiers {
  if (cinematicOverride) {
    return {
      cadenceMultiplier: 1.0,
      headYawRad: 0,
      headPitchRad: 0,
      antennaWaveAmp: 0.14,
      antennaWaveSpeed: 3.4,
      abdomenBreathAmp: 0.03,
      defensiveAlertWeight: 0,
      mandibleChewSpeed: 0,
    };
  }

  switch (behavior) {
    case 'reposo':
      return {
        cadenceMultiplier: 0.72,
        headYawRad: Math.sin(timeSec * 0.7) * 0.08,
        headPitchRad: Math.sin(timeSec * 1.1) * 0.04,
        antennaWaveAmp: 0.12,
        antennaWaveSpeed: 1.8,
        abdomenBreathAmp: 0.055,
        defensiveAlertWeight: 0,
        mandibleChewSpeed: 0,
      };
    case 'exploracion':
      return {
        cadenceMultiplier: 1.05,
        headYawRad: Math.sin(timeSec * 2.1) * 0.24,
        headPitchRad: -0.05 + Math.cos(timeSec * 2.7) * 0.08,
        antennaWaveAmp: 0.38,
        antennaWaveSpeed: 5.2,
        abdomenBreathAmp: 0.035,
        defensiveAlertWeight: 0,
        mandibleChewSpeed: 1.2,
      };
    case 'alimentacion':
      return {
        cadenceMultiplier: 0.65,
        headYawRad: Math.sin(timeSec * 3.1) * 0.1,
        headPitchRad: 0.26 + Math.sin(timeSec * 6.2) * 0.08,
        antennaWaveAmp: 0.22,
        antennaWaveSpeed: 4.5,
        abdomenBreathAmp: 0.04,
        defensiveAlertWeight: 0,
        mandibleChewSpeed: 8.5,
      };
    case 'alerta':
      return {
        cadenceMultiplier: 1.15,
        headYawRad: Math.sin(timeSec * 1.6) * 0.34,
        headPitchRad: -0.14,
        antennaWaveAmp: 0.28,
        antennaWaveSpeed: 6.4,
        abdomenBreathAmp: 0.045,
        defensiveAlertWeight: 0.35,
        mandibleChewSpeed: 1.8,
      };
    case 'defensa':
      return {
        cadenceMultiplier: 1.0,
        headYawRad: Math.sin(timeSec * 3.4) * 0.12,
        headPitchRad: -0.22,
        antennaWaveAmp: 0.42,
        antennaWaveSpeed: 7.2,
        abdomenBreathAmp: 0.06,
        defensiveAlertWeight: 1.0,
        mandibleChewSpeed: 4.5,
      };
    case 'huida':
      return {
        cadenceMultiplier: 1.65,
        headYawRad: Math.sin(timeSec * 5.2) * 0.14,
        headPitchRad: -0.06,
        antennaWaveAmp: 0.45,
        antennaWaveSpeed: 9.0,
        abdomenBreathAmp: 0.03,
        defensiveAlertWeight: 0.2,
        mandibleChewSpeed: 0,
      };
    case 'busqueda_alimento':
    default:
      return {
        cadenceMultiplier: 1.12,
        headYawRad: Math.sin(timeSec * 2.8) * 0.3,
        headPitchRad: 0.12 + Math.sin(timeSec * 3.5) * 0.08,
        antennaWaveAmp: 0.48,
        antennaWaveSpeed: 6.8,
        abdomenBreathAmp: 0.035,
        defensiveAlertWeight: 0,
        mandibleChewSpeed: 2.6,
      };
  }
}

/**
 * Deterministically evaluates a manual waypoint trajectory at `timeSec`.
 */
export function evaluateArthropodTrajectoryAtTime(
  trajectory: ArthropodTrajectoryRef,
  timeSec: number
): ArthropodTrajectorySample {
  if (!trajectory.enabled || trajectory.points.length < 2) {
    return {
      active: false,
      position: new THREE.Vector3(),
      yawRad: 0,
      pitchRad: 0,
      progress: 0,
    };
  }

  const pts = trajectory.points;
  const segCount = trajectory.repeatMode === 'loop' ? pts.length : pts.length - 1;
  const totalDuration = Math.max(1.2, (segCount * 1.45) / Math.max(0.2, trajectory.speed));

  let u = 0;
  if (trajectory.repeatMode === 'once') {
    u = Math.max(0, Math.min(1, timeSec / totalDuration));
  } else if (trajectory.repeatMode === 'pingpong') {
    const cycle = ((timeSec / totalDuration) % 2 + 2) % 2;
    u = cycle <= 1 ? cycle : 2 - cycle;
  } else {
    u = ((timeSec / totalDuration) % 1 + 1) % 1;
  }

  const scaled = u * segCount;
  const segIndex = Math.min(segCount - 1, Math.floor(scaled));
  const localT = scaled - segIndex;
  const p0 = pts[segIndex];
  const p1 = pts[(segIndex + 1) % pts.length];

  const x = p0.x + (p1.x - p0.x) * localT;
  const y = p0.y + (p1.y - p0.y) * localT;
  const z = p0.z + (p1.z - p0.z) * localT;

  const dx = p1.x - p0.x;
  const dy = p1.y - p0.y;
  const dz = p1.z - p0.z;
  const horiz = Math.hypot(dx, dz);

  return {
    active: true,
    position: new THREE.Vector3(x, y, z),
    yawRad: horiz > 1e-4 ? Math.atan2(dx, dz) : 0,
    pitchRad: horiz > 1e-4 ? -Math.atan2(dy, horiz) * 0.65 : 0,
    progress: u,
  };
}
