import type { CreatureBehaviorConfig, CreatureBehaviorId } from './CreatureConfig';

export interface CreatureBehaviorSample {
  mode: CreatureBehaviorId;
  offsetX: number;
  offsetY: number;
  offsetZ: number;
  yawRad: number;
  headLookYawRad: number;
  headLookPitchRad: number;
  visibilityAlpha: number;
  crouchWeight: number;
  alertWeight: number;
  speedScale: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function smoothstep(v: number): number {
  const t = clamp(v, 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Deterministic frame-rate-independent cinematic behavior evaluator.
 * Can be scrubbed manually from ANIMA 3D Studio timeline or driven by elapsed time.
 */
export function evaluateCreatureBehaviorAtTime(
  behavior: CreatureBehaviorConfig,
  timeSec: number,
  creatureHeight = 1.75
): CreatureBehaviorSample {
  const base: CreatureBehaviorSample = {
    mode: behavior.mode,
    offsetX: 0,
    offsetY: 0,
    offsetZ: 0,
    yawRad: 0,
    headLookYawRad: 0,
    headLookPitchRad: 0,
    visibilityAlpha: 1,
    crouchWeight: 0,
    alertWeight: 0,
    speedScale: behavior.speedFactor,
  };

  if (behavior.mode === 'ninguno') {
    return base;
  }

  const speed = clamp(behavior.speedFactor, 0.2, 2.5);
  const cycleSec = 8.0 / speed;
  const p = behavior.manualControl
    ? clamp(behavior.manualProgress, 0, 1)
    : (((timeSec % cycleSec) + cycleSec) % cycleSec) / cycleSec;
  const pingPong = p <= 0.5 ? p * 2 : (1 - p) * 2;
  const smoothP = smoothstep(p);
  const smoothPing = smoothstep(pingPong);

  switch (behavior.mode) {
    case 'oculto': {
      const peek = Math.sin(timeSec * 0.9 * speed) * 0.5 + 0.5;
      return {
        ...base,
        offsetX: -0.75,
        offsetY: -creatureHeight * 0.14,
        offsetZ: -1.15,
        yawRad: 0.32,
        headLookYawRad: -0.25 + peek * 0.35,
        headLookPitchRad: 0.08,
        visibilityAlpha: 0.48 + peek * 0.24,
        crouchWeight: 0.78,
        alertWeight: 0.35,
      };
    }

    case 'observar_objetivo': {
      const dx = behavior.targetX;
      const dz = Math.max(0.4, behavior.targetZ);
      const aimYaw = Math.atan2(dx, dz);
      const scan = Math.sin(timeSec * 0.85 * speed) * 0.12;
      return {
        ...base,
        offsetX: Math.sin(timeSec * 0.45 * speed) * 0.12,
        yawRad: clamp(aimYaw * 0.45, -0.7, 0.7),
        headLookYawRad: clamp(aimYaw * 0.55 + scan, -0.85, 0.85),
        headLookPitchRad: Math.sin(timeSec * 0.6 * speed) * 0.06,
        alertWeight: 0.75,
      };
    }

    case 'seguir_trayectoria': {
      const pts =
        behavior.waypoints.length >= 2
          ? behavior.waypoints
          : [
              { id: 'a', x: -1.3, z: -1.2 },
              { id: 'b', x: 0, z: 0.1 },
              { id: 'c', x: 1.2, z: 1.3 },
            ];
      const segCount = pts.length - 1;
      const scaled = smoothPing * segCount;
      const segIdx = Math.min(segCount - 1, Math.floor(scaled));
      const localT = scaled - segIdx;
      const a = pts[segIdx];
      const b = pts[segIdx + 1];
      const x = a.x + (b.x - a.x) * localT;
      const z = a.z + (b.z - a.z) * localT;
      const dirSign = p <= 0.5 ? 1 : -1;
      const dx = (b.x - a.x) * dirSign;
      const dz = (b.z - a.z) * dirSign;
      const tClock = behavior.manualControl ? p * 8.0 : timeSec;
      return {
        ...base,
        offsetX: x,
        offsetZ: z,
        yawRad: Math.hypot(dx, dz) > 1e-4 ? Math.atan2(dx, dz) : 0,
        headLookYawRad: Math.sin(tClock * 1.4) * 0.16,
      };
    }

    case 'acechar_personaje': {
      const tClock = behavior.manualControl ? p * 8.0 : timeSec;
      const angle = (p * Math.PI * 1.3 - Math.PI * 0.65);
      const radius = 1.55;
      const x = Math.sin(angle) * radius;
      const z = -0.35 - Math.cos(angle) * 0.85;
      const toTargetYaw = Math.atan2(behavior.targetX - x, behavior.targetZ - z);
      return {
        ...base,
        offsetX: x,
        offsetZ: z,
        yawRad: toTargetYaw,
        headLookYawRad: clamp(Math.sin(tClock * 1.1) * 0.14, -0.35, 0.35),
        crouchWeight: 0.42,
        alertWeight: 0.85,
      };
    }

    case 'aproximarse': {
      const z = -1.9 + smoothP * 2.35;
      const x = Math.sin(smoothP * Math.PI * 2) * 0.18;
      return {
        ...base,
        offsetX: x,
        offsetZ: z,
        yawRad: Math.atan2(behavior.targetX - x, Math.max(0.5, behavior.targetZ - z)) * 0.5,
        alertWeight: 0.4 + smoothP * 0.5,
      };
    }

    case 'retroceder': {
      const tClock = behavior.manualControl ? p * 8.0 : timeSec;
      const z = 0.65 - smoothP * 2.15;
      return {
        ...base,
        offsetZ: z,
        yawRad: Math.sin(tClock * 1.2) * 0.08,
        headLookYawRad: -Math.sin(tClock * 1.2) * 0.12,
        crouchWeight: 0.22 + smoothP * 0.2,
      };
    }

    case 'patrullar': {
      const tClock = behavior.manualControl ? p * 8.0 : timeSec;
      const x = -1.55 + smoothPing * 3.1;
      const heading = p <= 0.5 ? Math.PI * 0.5 : -Math.PI * 0.5;
      return {
        ...base,
        offsetX: x,
        offsetZ: -0.25 + Math.sin(p * Math.PI * 2) * 0.22,
        yawRad: heading,
        headLookYawRad: Math.sin(tClock * 1.6) * 0.25,
      };
    }

    case 'reaccionar_sonido': {
      const pulsePhase = behavior.manualControl
        ? p
        : (((timeSec - behavior.soundPulseTime) % 4.5) + 4.5) % 4.5 / 4.5;
      const snapped = pulsePhase < 0.55 ? smoothstep(pulsePhase / 0.18) : 1 - smoothstep((pulsePhase - 0.55) / 0.45);
      const soundYaw = Math.atan2(behavior.soundX, Math.max(0.2, behavior.soundZ));
      return {
        ...base,
        yawRad: soundYaw * 0.35 * snapped,
        headLookYawRad: clamp(soundYaw * 0.78 * snapped, -1.1, 1.1),
        headLookPitchRad: -0.1 * snapped,
        alertWeight: snapped,
        crouchWeight: 0.18 * snapped,
      };
    }

    case 'aparecer_oscuridad': {
      const z = -2.35 + smoothP * 2.35;
      const alpha = smoothstep((smoothP - 0.08) / 0.62);
      return {
        ...base,
        offsetZ: z,
        visibilityAlpha: clamp(0.06 + alpha * 0.94, 0.06, 1),
        alertWeight: alpha,
        crouchWeight: (1 - alpha) * 0.25,
      };
    }

    case 'perseguir_objetivo': {
      const tClock = behavior.manualControl ? p * 8.0 : timeSec;
      const z = -2.1 + smoothP * 2.8;
      const x = (behavior.targetX * 0.45) * smoothP + Math.sin(tClock * 4.5) * 0.08;
      return {
        ...base,
        offsetX: x,
        offsetZ: z,
        yawRad: Math.atan2(behavior.targetX - x, Math.max(0.4, behavior.targetZ - z)) * 0.65,
        crouchWeight: 0.26,
        alertWeight: 1.0,
        speedScale: speed * 1.45,
      };
    }
  }
}
