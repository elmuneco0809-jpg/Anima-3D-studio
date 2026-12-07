import * as THREE from 'three';
import type {
  CreatureAnimationId,
  CreatureConfig,
} from './CreatureConfig';
import type { CreatureRigJoints } from './CreatureRig';
import type { CreatureBehaviorSample } from './CreatureBehavior';
import type { TransformationSample } from './TransformationEngine';
import {
  applyUniversalFacialStateToAnimaFace,
  createNeutralUniversalFacialState,
} from '../../src/facial';

export interface CreaturePoseEvaluation {
  pelvisYOffset: number;
  pelvisPitch: number;
  pelvisRoll: number;
  pelvisYaw: number;
  spineLowerPitch: number;
  spineLowerRoll: number;
  spineUpperPitch: number;
  spineUpperYaw: number;
  headPitch: number;
  headYaw: number;
  headRoll: number;
  jawOpen: number;
  leftArmPitch: number;
  leftArmRoll: number;
  leftElbowBend: number;
  rightArmPitch: number;
  rightArmRoll: number;
  rightElbowBend: number;
  leftLegPitch: number;
  leftKneeBend: number;
  rightLegPitch: number;
  rightKneeBend: number;
  wingFlap: number;
  tailWave: number;
  alphaMultiplier: number;
  disassembleProgress: number;
  distortScaleX: number;
  distortScaleY: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function smoothstep(v: number): number {
  const t = clamp(v, 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Pure deterministic pose evaluator for Creature Engine 1.0.
 * Evaluable at ANY timestamp `timeSec` independent of framerate (ANIMA 3D Studio ready).
 */
export function evaluateCreaturePoseAtTime(
  config: CreatureConfig,
  animId: CreatureAnimationId,
  timeSec: number,
  behavior?: CreatureBehaviorSample,
  transform?: TransformationSample
): CreaturePoseEvaluation {
  const speed = clamp(config.animation.speed * (behavior?.speedScale ?? 1), 0.2, 3.0);
  const amp = clamp(config.animation.intensity, 0.1, 1.5);
  const asym = clamp(
    config.animation.asymmetry +
      (config.zombification.enabled ? config.zombification.asymmetry * 0.55 : 0) +
      (transform?.asymmetryDelta ?? 0),
    0,
    1
  );
  const t = timeSec * speed;
  const hunchBase =
    clamp(config.anatomy.spineCurvature * 0.55, -0.25, 0.72) +
    (config.zombification.enabled ? config.zombification.hunch * 0.32 : 0) +
    (transform?.hunchDelta ?? 0) * 0.6 +
    (behavior?.crouchWeight ?? 0) * 0.4;
  const leanBase = clamp(config.anatomy.postureLean * 0.45, -0.2, 0.55);

  const pose: CreaturePoseEvaluation = {
    pelvisYOffset: -(behavior?.crouchWeight ?? 0) * config.anatomy.heightMeters * 0.16,
    pelvisPitch: leanBase * 0.45,
    pelvisRoll: asym * 0.08,
    pelvisYaw: 0,
    spineLowerPitch: hunchBase * 0.55,
    spineLowerRoll: asym * 0.09,
    spineUpperPitch: hunchBase * 0.55,
    spineUpperYaw: 0,
    headPitch: -hunchBase * 0.38 + (behavior?.headLookPitchRad ?? 0),
    headYaw: behavior?.headLookYawRad ?? 0,
    headRoll: asym * 0.14 + (transform?.headTiltRad ?? 0),
    jawOpen: config.face.jawOpen,
    leftArmPitch: 0.12,
    leftArmRoll: 0.12,
    leftElbowBend: -0.24,
    rightArmPitch: 0.12,
    rightArmRoll: -0.12,
    rightElbowBend: -0.24,
    leftLegPitch: 0,
    leftKneeBend: (behavior?.crouchWeight ?? 0) * 0.55,
    rightLegPitch: 0,
    rightKneeBend: (behavior?.crouchWeight ?? 0) * 0.55,
    wingFlap: Math.sin(t * 2.1) * 0.18 * amp,
    tailWave: Math.sin(t * 2.2) * 0.3 * amp,
    alphaMultiplier: behavior?.visibilityAlpha ?? 1,
    disassembleProgress: 0,
    distortScaleX: 1,
    distortScaleY: 1,
  };

  const breath = Math.sin(t * 2.1);

  switch (animId) {
    case 'inmovil': {
      pose.spineUpperPitch += breath * 0.015 * amp;
      break;
    }

    case 'respirar_agitado': {
      const heavy = Math.sin(t * 5.2);
      pose.pelvisYOffset += heavy * 0.022 * amp;
      pose.spineUpperPitch += heavy * 0.12 * amp + 0.12;
      pose.headPitch -= heavy * 0.09 * amp;
      pose.jawOpen = Math.max(pose.jawOpen, 0.25 + (heavy * 0.5 + 0.5) * 0.45 * amp);
      pose.leftArmRoll += (heavy * 0.5 + 0.5) * 0.14 * amp;
      pose.rightArmRoll -= (heavy * 0.5 + 0.5) * 0.14 * amp;
      break;
    }

    case 'temblar': {
      const jitter = Math.sin(t * 28) * 0.5 + Math.sin(t * 41) * 0.5;
      pose.spineUpperPitch += jitter * 0.09 * amp;
      pose.spineLowerRoll += Math.sin(t * 33) * 0.08 * amp;
      pose.headYaw += Math.sin(t * 37) * 0.12 * amp;
      pose.headRoll += Math.cos(t * 29) * 0.11 * amp;
      pose.leftArmPitch -= 0.45 + jitter * 0.14 * amp;
      pose.rightArmPitch -= 0.38 - jitter * 0.14 * amp;
      pose.leftElbowBend = -0.85;
      pose.rightElbowBend = -0.78;
      break;
    }

    case 'girar_cabeza': {
      const sweep = Math.sin(t * 0.95);
      pose.headYaw += sweep * 1.15 * amp;
      pose.headRoll += Math.cos(t * 0.95) * 0.32 * amp;
      pose.spineUpperYaw += sweep * 0.24 * amp;
      pose.spineUpperPitch += breath * 0.03;
      break;
    }

    case 'caminar_lento': {
      const c = t * 2.4;
      const s = Math.sin(c);
      pose.pelvisYOffset += Math.abs(Math.cos(c)) * 0.04 * amp;
      pose.pelvisRoll += s * 0.06 * amp;
      pose.leftLegPitch = s * 0.42 * amp;
      pose.rightLegPitch = -s * 0.42 * amp;
      pose.leftKneeBend += Math.max(0, -Math.cos(c)) * 0.48 * amp;
      pose.rightKneeBend += Math.max(0, Math.cos(c)) * 0.48 * amp;
      pose.leftArmPitch = -s * 0.34 * amp;
      pose.rightArmPitch = s * 0.34 * amp;
      pose.spineUpperYaw += s * 0.09 * amp;
      break;
    }

    case 'caminar_irregular':
    case 'tambalear': {
      const c = t * 2.55;
      const lurch = Math.sin(c) + Math.sin(c * 2) * 0.28;
      pose.pelvisYOffset += Math.sin(c * 2) * 0.045 * amp - 0.04;
      pose.pelvisRoll += Math.cos(c) * (0.16 + asym * 0.12) * amp;
      pose.spineLowerRoll += Math.sin(c + 0.6) * 0.18 * amp;
      pose.spineUpperPitch += 0.22 + Math.sin(c * 2) * 0.08 * amp;
      pose.headRoll += Math.sin(c * 0.5) * 0.28 * amp + 0.18;
      pose.headYaw += Math.cos(c * 0.7) * 0.2 * amp;
      pose.leftLegPitch = lurch * 0.48 * amp;
      pose.rightLegPitch = -Math.sin(c) * 0.34 * amp;
      pose.leftKneeBend += Math.max(0, -Math.cos(c)) * 0.52 * amp;
      pose.rightKneeBend += Math.max(0, Math.cos(c)) * 0.32 * amp;
      // Classic outstretched shambling zombie arms
      pose.leftArmPitch = -1.12 + Math.sin(c + 0.4) * 0.22 * amp;
      pose.rightArmPitch = -0.96 - Math.sin(c) * 0.26 * amp;
      pose.leftElbowBend = -0.32;
      pose.rightElbowBend = -0.46;
      pose.jawOpen = Math.max(pose.jawOpen, 0.24 + (Math.sin(c) * 0.5 + 0.5) * 0.24);
      break;
    }

    case 'arrastrar_pierna': {
      const c = t * 2.0;
      const step = Math.sin(c);
      pose.pelvisYOffset += -0.07 + Math.max(0, step) * 0.055 * amp;
      pose.pelvisRoll += -0.18 - step * 0.12 * amp;
      pose.spineLowerRoll += 0.22 * amp;
      pose.leftLegPitch = Math.max(-0.15, step * 0.52 * amp);
      pose.leftKneeBend += Math.max(0, -Math.cos(c)) * 0.58 * amp;
      // Right leg drags stiffly behind
      pose.rightLegPitch = -0.26 + Math.max(0, -step) * 0.22 * amp;
      pose.rightKneeBend = 0.08;
      pose.leftArmPitch = -0.82 + step * 0.24 * amp;
      pose.rightArmPitch = -0.35 - step * 0.12 * amp;
      pose.headRoll += 0.26 * amp;
      break;
    }

    case 'extender_brazos': {
      const reach = Math.sin(t * 2.2) * 0.18;
      pose.spineUpperPitch += 0.25;
      pose.leftArmPitch = -1.45 + reach * amp;
      pose.rightArmPitch = -1.42 - reach * amp;
      pose.leftArmRoll = 0.06;
      pose.rightArmRoll = -0.06;
      pose.leftElbowBend = -0.14;
      pose.rightElbowBend = -0.18;
      pose.jawOpen = Math.max(pose.jawOpen, 0.38);
      break;
    }

    case 'correr':
    case 'correr_irregular': {
      const irreg = animId === 'correr_irregular' ? 1 : 0;
      const c = t * (config.template === 'cuadrupedo' ? 7.2 : 6.2);
      const s = Math.sin(c);
      pose.pelvisYOffset += Math.abs(Math.sin(c)) * 0.11 * amp - 0.06;
      pose.pelvisPitch += 0.26 * amp;
      pose.pelvisRoll += irreg * Math.sin(c * 0.5) * 0.18 * amp;
      pose.spineUpperPitch += 0.22 * amp;
      pose.leftLegPitch = s * 0.85 * amp;
      pose.rightLegPitch = -s * 0.85 * amp;
      pose.leftKneeBend += Math.max(0, -Math.cos(c)) * 0.95 * amp;
      pose.rightKneeBend += Math.max(0, Math.cos(c)) * 0.95 * amp;
      pose.leftArmPitch = -s * 0.82 * amp - irreg * 0.35;
      pose.rightArmPitch = s * 0.82 * amp - irreg * 0.22;
      pose.leftElbowBend = -0.95;
      pose.rightElbowBend = -0.85;
      pose.headRoll += irreg * Math.sin(c * 0.5) * 0.25;
      pose.tailWave = Math.sin(c) * 0.52 * amp;
      pose.wingFlap = Math.sin(c * 0.7) * 0.65 * amp;
      break;
    }

    case 'caminar_cuatro_patas':
    case 'gatear': {
      const c = t * 4.2;
      const s = Math.sin(c);
      if (config.template === 'bipedo_humanoide') {
        pose.pelvisYOffset -= config.anatomy.heightMeters * 0.34;
        pose.pelvisPitch = 1.15;
        pose.spineUpperPitch = 0.22;
        pose.headPitch = -0.92;
      }
      pose.leftLegPitch = s * 0.55 * amp;
      pose.rightLegPitch = -s * 0.55 * amp;
      pose.leftArmPitch = -s * 0.55 * amp - (config.template === 'bipedo_humanoide' ? 1.15 : 0);
      pose.rightArmPitch = s * 0.55 * amp - (config.template === 'bipedo_humanoide' ? 1.15 : 0);
      pose.leftKneeBend = 0.45 + Math.max(0, -Math.cos(c)) * 0.5 * amp;
      pose.rightKneeBend = 0.45 + Math.max(0, Math.cos(c)) * 0.5 * amp;
      pose.leftElbowBend = -0.35;
      pose.rightElbowBend = -0.35;
      pose.tailWave = Math.sin(c) * 0.45 * amp;
      break;
    }

    case 'arrastrarse': {
      const c = t * 2.2;
      const pull = Math.sin(c);
      pose.pelvisYOffset -= config.anatomy.heightMeters * 0.46;
      pose.pelvisPitch = 1.42;
      pose.headPitch = -1.1;
      pose.leftArmPitch = -2.1 + pull * 0.55 * amp;
      pose.rightArmPitch = -2.1 - pull * 0.55 * amp;
      pose.leftElbowBend = -0.55 - Math.max(0, pull) * 0.5;
      pose.rightElbowBend = -0.55 - Math.max(0, -pull) * 0.5;
      pose.leftLegPitch = 0.15 + pull * 0.14;
      pose.rightLegPitch = 0.15 - pull * 0.14;
      break;
    }

    case 'agachado': {
      pose.pelvisYOffset -= config.anatomy.heightMeters * 0.24;
      pose.pelvisPitch += 0.32;
      pose.spineLowerPitch += 0.36;
      pose.spineUpperPitch += 0.28 + breath * 0.04;
      pose.headPitch -= 0.55;
      pose.leftKneeBend = 1.05;
      pose.rightKneeBend = 1.05;
      pose.leftLegPitch = -0.62;
      pose.rightLegPitch = -0.62;
      pose.leftArmPitch = -0.45;
      pose.rightArmPitch = -0.45;
      pose.leftElbowBend = -0.65;
      pose.rightElbowBend = -0.65;
      break;
    }

    case 'acechar': {
      const c = t * 1.85;
      const s = Math.sin(c);
      pose.pelvisYOffset -= config.anatomy.heightMeters * 0.14;
      pose.pelvisPitch += 0.22;
      pose.spineUpperPitch += 0.24;
      pose.headPitch -= 0.36;
      pose.headYaw += Math.sin(c * 0.5) * 0.26 * amp;
      pose.leftLegPitch = s * 0.34 * amp - 0.22;
      pose.rightLegPitch = -s * 0.34 * amp - 0.22;
      pose.leftKneeBend = 0.62 + Math.max(0, -Math.cos(c)) * 0.32;
      pose.rightKneeBend = 0.62 + Math.max(0, Math.cos(c)) * 0.32;
      pose.leftArmPitch = -0.65 - s * 0.2 * amp;
      pose.rightArmPitch = -0.65 + s * 0.2 * amp;
      pose.leftElbowBend = -0.75;
      pose.rightElbowBend = -0.75;
      pose.tailWave = Math.sin(c * 1.5) * 0.45 * amp;
      break;
    }

    case 'contorsionarse': {
      const c = t * 2.1;
      pose.pelvisRoll += Math.sin(c) * 0.24 * amp;
      pose.spineLowerPitch += Math.sin(c * 1.3) * 0.42 * amp;
      pose.spineLowerRoll += Math.cos(c) * 0.36 * amp;
      pose.spineUpperYaw += Math.sin(c * 0.9) * 0.52 * amp;
      pose.headRoll += Math.sin(c * 1.7) * 0.72 * amp;
      pose.headPitch += Math.cos(c * 1.4) * 0.42 * amp;
      pose.leftArmPitch = -0.8 + Math.sin(c * 1.5) * 0.75 * amp;
      pose.rightArmPitch = -0.5 + Math.cos(c * 1.3) * 0.75 * amp;
      pose.leftArmRoll = 0.55 + Math.sin(c) * 0.35;
      pose.rightArmRoll = -0.55 - Math.cos(c) * 0.35;
      pose.leftElbowBend = -0.95;
      pose.rightElbowBend = -0.35;
      break;
    }

    case 'caer': {
      const p = smoothstep(((t % 3.6) / 1.4));
      pose.pelvisYOffset -= p * config.anatomy.heightMeters * 0.44;
      pose.pelvisPitch = p * 1.45;
      pose.leftArmPitch = -0.4 - p * 1.2;
      pose.rightArmPitch = -0.3 - p * 1.1;
      pose.leftArmRoll = 0.2 + p * 0.55;
      pose.rightArmRoll = -0.2 - p * 0.55;
      pose.leftKneeBend = p * 0.45;
      pose.rightKneeBend = p * 0.25;
      break;
    }

    case 'levantarse':
    case 'levantarse_suelo': {
      const cycle = ((t % 4.6) + 4.6) % 4.6;
      const rise = smoothstep(cycle / 3.2);
      const down = 1 - rise;
      pose.pelvisYOffset -= down * config.anatomy.heightMeters * 0.44;
      pose.pelvisPitch = down * 1.35 + (1 - Math.abs(rise - 0.5) * 2) * 0.35;
      pose.spineLowerPitch += down * 0.45;
      pose.headPitch = -down * 0.85;
      pose.leftKneeBend = down * 1.25;
      pose.rightKneeBend = down * 1.05;
      pose.leftArmPitch = -down * 1.35 - 0.25;
      pose.rightArmPitch = -down * 1.25 - 0.2;
      pose.leftElbowBend = -down * 0.75 - 0.2;
      pose.rightElbowBend = -down * 0.75 - 0.2;
      break;
    }

    case 'postura_amenazante':
    case 'postura_defensiva': {
      const defensive = animId === 'postura_defensiva';
      const pulse = Math.sin(t * 2.8);
      pose.pelvisYOffset -= defensive ? 0.14 : 0.04;
      pose.spineUpperPitch += defensive ? 0.28 : -0.18 + pulse * 0.06;
      pose.leftArmPitch = defensive ? -1.15 : -1.55 + pulse * 0.14;
      pose.rightArmPitch = defensive ? -1.05 : -1.55 - pulse * 0.14;
      pose.leftArmRoll = defensive ? 0.42 : 0.72 + pulse * 0.12;
      pose.rightArmRoll = defensive ? -0.42 : -0.72 - pulse * 0.12;
      pose.leftElbowBend = defensive ? -1.15 : -0.58;
      pose.rightElbowBend = defensive ? -1.1 : -0.58;
      pose.jawOpen = Math.max(pose.jawOpen, defensive ? 0.42 : 0.72);
      pose.wingFlap = 0.55 + pulse * 0.16;
      break;
    }

    case 'rugir': {
      const roarCycle = Math.sin(t * 2.4) * 0.5 + 0.5;
      const peak = smoothstep(roarCycle);
      pose.spineUpperPitch -= peak * 0.36 * amp;
      pose.headPitch -= peak * 0.42 * amp;
      pose.headYaw += Math.sin(t * 14) * 0.05 * peak;
      pose.jawOpen = Math.max(pose.jawOpen, 0.2 + peak * 0.8);
      pose.leftArmPitch = -0.6 - peak * 0.75 * amp;
      pose.rightArmPitch = -0.6 - peak * 0.75 * amp;
      pose.leftArmRoll = 0.35 + peak * 0.55 * amp;
      pose.rightArmRoll = -0.35 - peak * 0.55 * amp;
      pose.leftElbowBend = -0.65;
      pose.rightElbowBend = -0.65;
      pose.wingFlap = 0.4 + peak * 0.5;
      break;
    }

    case 'saltar': {
      const p = (((t * 0.85) % 1) + 1) % 1;
      const airborne = p > 0.28 && p < 0.78 ? Math.sin(((p - 0.28) / 0.5) * Math.PI) : 0;
      const crouch = p <= 0.28 ? Math.sin((p / 0.28) * Math.PI) : p >= 0.78 ? Math.sin(((p - 0.78) / 0.22) * Math.PI) : 0;
      pose.pelvisYOffset += airborne * 0.55 * amp - crouch * 0.22 * amp;
      pose.pelvisPitch += airborne * 0.28 - crouch * 0.2;
      pose.leftLegPitch = airborne * 0.55 - crouch * 0.55;
      pose.rightLegPitch = airborne * 0.55 - crouch * 0.55;
      pose.leftKneeBend = crouch * 0.95 + airborne * 0.45;
      pose.rightKneeBend = crouch * 0.95 + airborne * 0.45;
      pose.leftArmPitch = -airborne * 1.15 - crouch * 0.4;
      pose.rightArmPitch = -airborne * 1.15 - crouch * 0.4;
      pose.wingFlap = airborne * 0.9;
      break;
    }

    case 'girar_articulaciones': {
      const c = t * 1.8;
      pose.headYaw += Math.sin(c) * 2.2 * amp;
      pose.headRoll += Math.cos(c * 1.4) * 0.45 * amp;
      pose.spineUpperYaw += Math.sin(c * 0.8) * 0.65 * amp;
      pose.leftArmPitch = -0.4 + Math.sin(c * 1.5) * 0.8 * amp;
      pose.rightArmPitch = -0.4 + Math.cos(c * 1.5) * 0.8 * amp;
      pose.leftElbowBend = -0.5 + Math.sin(c * 2.2) * 0.65 * amp;
      pose.rightElbowBend = -0.5 + Math.cos(c * 2.2) * 0.65 * amp;
      break;
    }

    case 'desmontarse': {
      const p = (((t % 4.5) + 4.5) % 4.5) / 4.5;
      pose.disassembleProgress = smoothstep(p / 0.55);
      pose.pelvisYOffset -= pose.disassembleProgress * config.anatomy.heightMeters * 0.36;
      break;
    }

    case 'reconstruirse': {
      const p = (((t % 4.5) + 4.5) % 4.5) / 4.5;
      pose.disassembleProgress = 1 - smoothstep(p / 0.65);
      pose.pelvisYOffset -= pose.disassembleProgress * config.anatomy.heightMeters * 0.36;
      break;
    }

    case 'flotar':
    case 'desplazar_silencio':
    case 'oscilar':
    case 'emitir_particulas': {
      const hover = Math.sin(t * 1.65) * 0.14 * amp;
      pose.pelvisYOffset += 0.22 + hover;
      pose.pelvisPitch += Math.sin(t * 1.1) * 0.08 * amp;
      pose.pelvisRoll += Math.cos(t * 0.9) * 0.1 * amp;
      pose.leftArmPitch = -0.48 + Math.sin(t * 1.4) * 0.24 * amp;
      pose.rightArmPitch = -0.48 + Math.cos(t * 1.4) * 0.24 * amp;
      pose.leftArmRoll = 0.28 + Math.sin(t * 1.2) * 0.14;
      pose.rightArmRoll = -0.28 - Math.sin(t * 1.2) * 0.14;
      pose.leftLegPitch = 0.18 + Math.sin(t * 1.3) * 0.12;
      pose.rightLegPitch = 0.12 - Math.sin(t * 1.3) * 0.12;
      if (animId === 'emitir_particulas') {
        pose.leftArmPitch = -1.1;
        pose.rightArmPitch = -1.1;
        pose.leftArmRoll = 0.65;
        pose.rightArmRoll = -0.65;
      }
      break;
    }

    case 'aparecer':
    case 'materializarse': {
      const cycle = (((t % 4.8) + 4.8) % 4.8) / 4.8;
      const matP = smoothstep(cycle / 0.68);
      pose.alphaMultiplier *= 0.05 + matP * 0.95;
      pose.pelvisYOffset += (1 - matP) * 0.28 + Math.sin(t * 1.8) * 0.06;
      pose.distortScaleX = 0.72 + matP * 0.28;
      pose.distortScaleY = 1.25 - matP * 0.25;
      pose.leftArmPitch = -0.65 * matP;
      pose.rightArmPitch = -0.65 * matP;
      break;
    }

    case 'desaparecer':
    case 'desvanecerse': {
      const cycle = (((t % 4.8) + 4.8) % 4.8) / 4.8;
      const fadeP = 1 - smoothstep(cycle / 0.72);
      pose.alphaMultiplier *= 0.05 + fadeP * 0.95;
      pose.pelvisYOffset += (1 - fadeP) * 0.25 + Math.sin(t * 1.6) * 0.05;
      pose.distortScaleX = 0.75 + fadeP * 0.25;
      pose.distortScaleY = 1.22 - fadeP * 0.22;
      break;
    }

    case 'observar_objetivo': {
      const scan = Math.sin(t * 0.9);
      pose.headYaw += scan * 0.42 * amp;
      pose.headRoll += Math.sin(t * 0.45) * 0.22 * amp;
      pose.headPitch += Math.cos(t * 0.7) * 0.1 * amp;
      pose.spineUpperPitch += breath * 0.03;
      pose.leftArmPitch = -0.22;
      pose.rightArmPitch = -0.28;
      pose.leftElbowBend = -0.35;
      pose.rightElbowBend = -0.45;
      break;
    }

    case 'extremidades_independientes': {
      const c = t * 2.6;
      pose.spineUpperYaw += Math.sin(c * 0.5) * 0.18 * amp;
      pose.leftArmPitch = -0.9 + Math.sin(c) * 0.52 * amp;
      pose.rightArmPitch = -0.85 + Math.cos(c * 1.25) * 0.52 * amp;
      pose.leftArmRoll = 0.32 + Math.sin(c * 0.8) * 0.28;
      pose.rightArmRoll = -0.32 - Math.cos(c * 0.9) * 0.28;
      pose.leftElbowBend = -0.55 - Math.sin(c * 1.4) * 0.35;
      pose.rightElbowBend = -0.55 - Math.cos(c * 1.3) * 0.35;
      pose.headYaw += Math.sin(c * 0.7) * 0.32 * amp;
      break;
    }

    case 'interactuar_objeto': {
      const c = t * 1.7;
      const reach = smoothstep(Math.sin(c) * 0.5 + 0.5);
      pose.spineUpperPitch += reach * 0.22;
      pose.rightArmPitch = -0.4 - reach * 1.05 * amp;
      pose.rightElbowBend = -0.85 + reach * 0.55;
      pose.leftArmPitch = -0.3 - reach * 0.35;
      pose.headPitch += reach * 0.18;
      break;
    }
  }

  // Add subtle shiver during active transformation
  if (transform && transform.shiverAmount > 0.01) {
    pose.headRoll += Math.sin(timeSec * 31) * 0.08 * transform.shiverAmount;
    pose.spineLowerRoll += Math.cos(timeSec * 27) * 0.06 * transform.shiverAmount;
  }

  // Add stylized distortion VFX if enabled
  const distCh = config.vfx.channels.distorsion_estilizada;
  if (distCh.enabled) {
    const wave = Math.sin(timeSec * 6.5) * 0.08 * distCh.intensity;
    pose.distortScaleX *= 1 + wave;
    pose.distortScaleY *= 1 - wave * 0.7;
  }

  // Add roar intensity from face controls
  if (config.face.roarIntensity > 0.02) {
    pose.jawOpen = Math.max(pose.jawOpen, config.face.roarIntensity * 0.95);
    pose.headPitch -= config.face.roarIntensity * 0.16;
  }
  if (config.face.lipSyncEnabled) {
    const synthVoice =
      config.face.lipSyncLevel > 0.01
        ? config.face.lipSyncLevel
        : Math.max(0, Math.sin(timeSec * 9.5) * 0.4 + Math.sin(timeSec * 16.3) * 0.3 + 0.25);
    pose.jawOpen = Math.max(pose.jawOpen, synthVoice * 0.62);
  }

  return pose;
}

/**
 * Applies an evaluated pose + behavior + transformation + facial controls directly onto a CreatureRigJoints.
 * Zero allocations in the hot animation loop!
 */
export function applyCreaturePoseToRig(
  rig: CreatureRigJoints,
  config: CreatureConfig,
  pose: CreaturePoseEvaluation,
  behavior: CreatureBehaviorSample,
  transform: TransformationSample,
  timeSec: number
): void {
  // Root position & orientation
  rig.root.position.set(
    behavior.offsetX,
    Math.max(-0.08, behavior.offsetY + transform.levitationOffset),
    behavior.offsetZ
  );
  rig.root.rotation.set(0, behavior.yawRad, 0);
  rig.root.scale.set(pose.distortScaleX, pose.distortScaleY, 1);

  // Pelvis
  rig.pelvis.position.y = Math.max(0.12, rig.pelvisRestY + pose.pelvisYOffset);
  rig.pelvis.rotation.set(pose.pelvisPitch, pose.pelvisYaw, pose.pelvisRoll);

  // Spine & Chest
  rig.spineLower.rotation.set(pose.spineLowerPitch, 0, pose.spineLowerRoll);
  rig.spineUpper.rotation.set(pose.spineUpperPitch, pose.spineUpperYaw, 0);

  // Head & Neck
  rig.neck.rotation.set(pose.headPitch * 0.35, pose.headYaw * 0.35, pose.headRoll * 0.35);
  rig.head.rotation.set(pose.headPitch * 0.65, pose.headYaw * 0.65, pose.headRoll * 0.65);

  // Jaw & Facial Rig (clean articulation — zero double chin!)
  const clampedJaw = clamp(pose.jawOpen, 0, 1);
  if (rig.humanFaceRig) {
    const faceState = createNeutralUniversalFacialState();
    faceState.jawOpen = clampedJaw;
    const smileVal =
      config.face.expression === 'ira' || config.face.expression === 'rugido'
        ? -0.45
        : clamp(config.face.lipSpread, -1, 1);
    faceState.smileL = smileVal;
    faceState.smileR = smileVal;
    faceState.mouthWidth = clamp(config.face.lipSpread * 0.6, -1, 1);
    faceState.lipRound = clamp(config.face.lipPucker, 0, 1);
    faceState.gazeX = clamp(config.face.eyeYaw, -1, 1);
    faceState.gazeY = clamp(config.face.eyePitch, -1, 1);
    const autoBlink =
      ((timeSec + 0.7) % 4.4) > 4.2
        ? Math.sin((((timeSec + 0.7) % 4.4) - 4.2) / 0.2 * Math.PI)
        : 0;
    const blinkVal = clamp(Math.max(config.face.blink, autoBlink * 0.85), 0, 1);
    faceState.eyeOpenL = clamp(1 - blinkVal, 0, 1.35);
    faceState.eyeOpenR = clamp(1 - blinkVal, 0, 1.35);
    if (config.face.expression === 'ira' || config.face.expression === 'acecho') {
      faceState.browRaiseL = -0.35;
      faceState.browRaiseR = -0.35;
      faceState.browTiltL = 0.72;
      faceState.browTiltR = 0.72;
      faceState.tension = 0.65;
    } else if (config.face.expression === 'terror') {
      faceState.browRaiseL = 0.75;
      faceState.browRaiseR = 0.75;
      faceState.browTiltL = -0.45;
      faceState.browTiltR = -0.45;
      faceState.eyeOpenL = Math.max(faceState.eyeOpenL, 1.25);
      faceState.eyeOpenR = Math.max(faceState.eyeOpenR, 1.25);
      faceState.jawOpen = Math.max(faceState.jawOpen, 0.55);
    } else if (config.face.expression === 'rugido') {
      faceState.browRaiseL = -0.4;
      faceState.browRaiseR = -0.4;
      faceState.browTiltL = 0.85;
      faceState.browTiltR = 0.85;
      faceState.jawOpen = Math.max(faceState.jawOpen, 0.75);
      faceState.tension = 0.85;
    } else if (config.face.expression === 'vacio') {
      faceState.eyeOpenL = Math.min(faceState.eyeOpenL, 0.68);
      faceState.eyeOpenR = Math.min(faceState.eyeOpenR, 0.68);
      faceState.smileL = -0.15;
      faceState.smileR = -0.15;
    }
    applyUniversalFacialStateToAnimaFace(rig.humanFaceRig, faceState);
    if (config.face.independentEyes) {
      rig.humanFaceRig.eyeBallR.rotation.y = clamp(config.face.eyeYawR, -1, 1) * 0.35;
      rig.humanFaceRig.eyeBallR.rotation.x = -clamp(config.face.eyePitchR, -1, 1) * 0.25;
    }
  } else {
    rig.jawPivot.rotation.x = clampedJaw * 0.58 + config.face.nonHumanoidMandibleFlare * 0.14;
    rig.leftEye.rotation.set(-config.face.eyePitch * 0.28, config.face.eyeYaw * 0.38, 0);
    const rYaw = config.face.independentEyes ? config.face.eyeYawR : config.face.eyeYaw;
    const rPitch = config.face.independentEyes ? config.face.eyePitchR : config.face.eyePitch;
    rig.rightEye.rotation.set(-rPitch * 0.28, rYaw * 0.38, 0);
    const blinkScale = Math.max(0.08, 1 - config.face.blink * 0.9);
    rig.leftEyelid.scale.y = blinkScale;
    rig.rightEyelid.scale.y = blinkScale;
  }

  // Primary Arms / Front Legs
  if (rig.leftArm) {
    rig.leftArm.hipOrShoulder.rotation.set(pose.leftArmPitch, 0, pose.leftArmRoll);
    rig.leftArm.kneeOrElbow.rotation.set(pose.leftElbowBend, 0, 0);
  }
  if (rig.rightArm) {
    rig.rightArm.hipOrShoulder.rotation.set(pose.rightArmPitch, 0, pose.rightArmRoll);
    rig.rightArm.kneeOrElbow.rotation.set(pose.rightElbowBend, 0, 0);
  }

  // Primary Legs / Hind Legs
  if (rig.leftLeg) {
    rig.leftLeg.hipOrShoulder.rotation.set(pose.leftLegPitch, 0, 0);
    rig.leftLeg.kneeOrElbow.rotation.set(pose.leftKneeBend, 0, 0);
  }
  if (rig.rightLeg) {
    rig.rightLeg.hipOrShoulder.rotation.set(pose.rightLegPitch, 0, 0);
    rig.rightLeg.kneeOrElbow.rotation.set(pose.rightKneeBend, 0, 0);
  }

  // Extra limbs (hexapods, multi-armed aliens) — independent sinusoidal coordination
  for (let i = 0; i < rig.extraLimbs.length; i++) {
    const limb = rig.extraLimbs[i];
    const phase = timeSec * config.animation.speed * 2.8 + i * 1.45;
    const swing = Math.sin(phase) * 0.42 * config.animation.intensity;
    limb.hipOrShoulder.rotation.set(
      pose.leftArmPitch * 0.45 + swing,
      limb.side * (0.25 + Math.cos(phase * 0.7) * 0.22),
      limb.side * (0.48 + Math.sin(phase * 0.9) * 0.16)
    );
    limb.kneeOrElbow.rotation.set(-0.55 - Math.cos(phase) * 0.32, 0, 0);
  }

  // Wings (winged template)
  if (rig.wingLeft && rig.wingRight) {
    rig.wingLeft.inner.rotation.set(0.12, -0.25, 0.22 + pose.wingFlap);
    rig.wingLeft.outer.rotation.set(0, 0, pose.wingFlap * 0.65);
    rig.wingRight.inner.rotation.set(0.12, 0.25, -0.22 - pose.wingFlap);
    rig.wingRight.outer.rotation.set(0, 0, -pose.wingFlap * 0.65);
  }

  // Tail / Serpentine chain
  for (let i = 0; i < rig.tailSegments.length; i++) {
    const seg = rig.tailSegments[i];
    const phase = timeSec * config.animation.speed * 3.1 - i * 0.55;
    seg.rotation.y = Math.sin(phase) * (0.22 + i * 0.04) * config.animation.intensity + pose.tailWave * 0.2;
    seg.rotation.x = Math.cos(phase * 0.7) * 0.08 * config.animation.intensity;
  }

  // Spectral cloak / floating tendrils
  for (let i = 0; i < rig.cloakSegments.length; i++) {
    const seg = rig.cloakSegments[i];
    const phase = timeSec * 2.0 + i * 0.9;
    seg.rotation.x = Math.sin(phase) * 0.18;
    seg.rotation.z = Math.cos(phase * 0.8) * 0.14;
  }

  // Orbiting rings (floating entity)
  for (let i = 0; i < rig.floatingRings.length; i++) {
    const ring = rig.floatingRings[i];
    ring.rotation.y = timeSec * (0.8 + i * 0.5) * (i % 2 === 0 ? 1 : -1);
    ring.rotation.x = Math.sin(timeSec * 1.1 + i) * 0.35;
  }

  // Attachment scale factor during transformations
  if (transform.active && Math.abs(transform.attachmentScaleFactor - 1) > 0.01) {
    for (const root of rig.attachmentRoots) {
      root.visible = transform.attachmentScaleFactor > 0.06;
    }
  }

  // Skeleton stylized disassembly & reconstruction
  if (rig.skeletonDetachables.length > 0) {
    const dp = pose.disassembleProgress;
    for (const part of rig.skeletonDetachables) {
      part.node.position.set(
        part.restPos.x + part.scatterOffset.x * dp,
        part.restPos.y + part.scatterOffset.y * dp,
        part.restPos.z + part.scatterOffset.z * dp
      );
      part.node.rotation.set(
        part.restRot.x + part.scatterRot.x * dp,
        part.restRot.y + part.scatterRot.y * dp,
        part.restRot.z + part.scatterRot.z * dp
      );
    }
  }
}
