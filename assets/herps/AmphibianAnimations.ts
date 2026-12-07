import type {
  AmphibianAnimationId,
  AmphibianConfig,
} from './AmphibianConfig';
import { findAmphibianSpecies } from './AmphibianCatalog';
import type { HerpBehaviorId } from './ReptileConfig';

export interface AmphibianLimbPose {
  swing: number;
  lift: number;
  kneeBend: number;
  ankleExtend: number;
}

export interface AmphibianPoseSample {
  /** Forward offset along surface (+Z) */
  alongOffset: number;
  /** Lateral offset (+X) */
  lateralOffset: number;
  /** Parabolic vertical elevation above surface contact (>= 0, never penetrates surface) */
  verticalHeight: number;
  /** Landing crouch compression [0..1] */
  crouchCompression: number;
  /** Body orientation */
  bodyPitch: number;
  bodyYaw: number;
  bodyRoll: number;
  /** Lateral body undulation (salamander & axolotl) */
  spineFlexY: number;
  /** Throat/chest breathing pulse */
  breathPulse: number;
  /** Vocal sac inflation [0..1] for frogs & toads */
  vocalSacInflation: number;
  /** Head orientation */
  headPitch: number;
  headYaw: number;
  /** Jaw & tongue capture */
  jawOpenRad: number;
  tongueExtension: number;
  /** External gill wave angles [3 branches per side] for Axolotl */
  gillWave: [number, number, number];
  /** Tail undulation across 4 segments (salamander & axolotl) */
  tailYaw: [number, number, number, number];
  /** Limbs */
  limbs: {
    fl: AmphibianLimbPose;
    fr: AmphibianLimbPose;
    bl: AmphibianLimbPose;
    br: AmphibianLimbPose;
  };
}

const REST_LIMB: AmphibianLimbPose = { swing: 0, lift: 0, kneeBend: 0.45, ankleExtend: 0 };

function evalStep(phase: number, stride: number, lift: number): AmphibianLimbPose {
  const s = Math.sin(phase);
  const c = Math.cos(phase);
  return {
    swing: s * stride,
    lift: Math.max(0, c) * lift,
    kneeBend: 0.35 + Math.max(0, c) * 0.38,
    ankleExtend: Math.max(0, -s) * 0.24,
  };
}

/**
 * Pure deterministic evaluator for frog, toad, salamander, and Mexican axolotl animations at `timeSec`.
 * Frog/toad jumps use a true parabolic arc with full hind-leg extension in mid-air and cushioned landing compression.
 */
export function evaluateAmphibianPose(
  config: AmphibianConfig,
  animation: AmphibianAnimationId,
  timeSec: number,
  behavior: HerpBehaviorId = config.behavior
): AmphibianPoseSample {
  const sp = findAmphibianSpecies(config.species);
  const isAnuran = !sp.hasTail; // Frog or Toad
  const isAxolotl = sp.id === 'ajolote';

  let crouchCompression = 0;
  let headPitch = 0;
  let headYaw = 0;
  let vocalSacInflation = 0;

  // Biological behavior modifiers (no human emotions)
  switch (behavior) {
    case 'curioso':
      headPitch = -0.14;
      headYaw = Math.sin(timeSec * 1.5) * 0.24;
      break;
    case 'alerta':
      headPitch = -0.18;
      crouchCompression = isAnuran ? 0.22 : 0;
      break;
    case 'defensivo':
      // Toad/frog puff-up defense; salamander/axolotl tense posture
      headPitch = 0.08;
      vocalSacInflation = sp.hasVocalSac ? 0.35 : 0;
      break;
    case 'asustado':
      crouchCompression = 0.42;
      headPitch = 0.16;
      break;
    case 'descansando':
      crouchCompression = 0.28;
      headPitch = 0.12;
      break;
    case 'buscando_alimento':
      headPitch = 0.12;
      headYaw = Math.sin(timeSec * 2.2) * 0.22;
      break;
    case 'tomando_sol':
      crouchCompression = 0.18;
      headPitch = -0.1;
      break;
    case 'relajado':
    default:
      break;
  }

  let alongOffset = 0;
  let lateralOffset = 0;
  let verticalHeight = 0;
  let bodyPitch = 0;
  let bodyYaw = 0;
  let bodyRoll = 0;
  let spineFlexY = 0;
  const breathPulse = 0.5 + 0.5 * Math.sin(timeSec * (behavior === 'alerta' ? 5.8 : 3.4));
  let jawOpenRad = 0;
  let tongueExtension = 0;

  // Gentle organic external gill flutter for axolotl (always alive, stronger in mover_branquias)
  const gillRate = animation === 'mover_branquias' ? 3.2 : 1.7;
  const gillAmp = animation === 'mover_branquias' ? 0.38 : 0.18;
  let gillWave: [number, number, number] = [
    Math.sin(timeSec * gillRate) * gillAmp,
    Math.sin(timeSec * gillRate - 0.55) * gillAmp * 1.12,
    Math.sin(timeSec * gillRate - 1.1) * gillAmp * 1.2,
  ];

  let tailYaw: [number, number, number, number] = [0, 0, 0, 0];
  let fl: AmphibianLimbPose = { ...REST_LIMB };
  let fr: AmphibianLimbPose = { ...REST_LIMB };
  let bl: AmphibianLimbPose = { ...REST_LIMB, kneeBend: isAnuran ? 0.82 : 0.4 };
  let br: AmphibianLimbPose = { ...REST_LIMB, kneeBend: isAnuran ? 0.82 : 0.4 };

  switch (animation) {
    case 'preparacion_salto': {
      const coil = 0.5 - 0.5 * Math.cos(timeSec * 2.6);
      crouchCompression = Math.max(crouchCompression, 0.25 + coil * 0.65);
      bodyPitch = -0.12 - coil * 0.22;
      headPitch -= 0.12 * coil;
      bl = { swing: -0.25 * coil, lift: 0, kneeBend: 0.92 + coil * 0.32, ankleExtend: 0 };
      br = { swing: -0.25 * coil, lift: 0, kneeBend: 0.92 + coil * 0.32, ankleExtend: 0 };
      fl = { swing: 0.15 * coil, lift: 0, kneeBend: 0.68 + coil * 0.25, ankleExtend: 0 };
      fr = { swing: 0.15 * coil, lift: 0, kneeBend: 0.68 + coil * 0.25, ankleExtend: 0 };
      break;
    }

    case 'salto': {
      // Complete 4-phase realistic parabolic jump cycle (2.4s):
      // 0.00..0.20: crouch & coil
      // 0.20..0.68: parabolic arc y(u) = 4 * H * u * (1 - u), hind legs extend fully behind!
      // 0.68..0.85: cushioned landing impact absorption
      // 0.85..1.00: recover upright posture
      const cycle = (timeSec % 2.4) / 2.4;
      const peakHeight = sp.id === 'sapo' ? 0.24 : 0.44;
      const jumpDist = sp.id === 'sapo' ? 0.36 : 0.62;

      if (cycle < 0.2) {
        const p = cycle / 0.2;
        crouchCompression = Math.sin(p * Math.PI * 0.5) * 0.72;
        bodyPitch = -0.16 * p;
        alongOffset = -jumpDist * 0.5;
        bl = { swing: -0.22 * p, lift: 0, kneeBend: 0.95 + 0.3 * p, ankleExtend: 0 };
        br = { swing: -0.22 * p, lift: 0, kneeBend: 0.95 + 0.3 * p, ankleExtend: 0 };
      } else if (cycle < 0.68) {
        const u = (cycle - 0.2) / 0.48; // 0..1 airborne
        verticalHeight = 4 * peakHeight * u * (1 - u);
        alongOffset = -jumpDist * 0.5 + jumpDist * u;
        // Pitch nose-up on launch, nose-down preparing front legs for landing
        bodyPitch = -0.58 * (1 - 2 * u);
        // Hind legs launch explosively into straight extension, then tuck before landing
        const hindExtend = Math.sin(Math.min(1, u * 1.25) * Math.PI);
        bl = {
          swing: -0.78 * hindExtend,
          lift: -0.35 * hindExtend,
          kneeBend: 0.9 - 0.85 * hindExtend,
          ankleExtend: 0.95 * hindExtend,
        };
        br = { ...bl };
        // Front legs tuck mid-air then reach forward for touchdown
        const reach = Math.max(0, (u - 0.45) / 0.55);
        fl = { swing: 0.55 * reach - 0.25 * (1 - reach), lift: 0.15, kneeBend: 0.5 - 0.3 * reach, ankleExtend: 0.3 * reach };
        fr = { ...fl };
      } else if (cycle < 0.85) {
        // Cushioned shock-absorbing landing!
        const impact = (cycle - 0.68) / 0.17;
        const cushion = Math.sin(impact * Math.PI);
        alongOffset = jumpDist * 0.5;
        verticalHeight = 0;
        crouchCompression = 0.78 * cushion;
        bodyPitch = 0.22 * cushion;
        fl = { swing: 0.25 * cushion, lift: 0, kneeBend: 0.5 + 0.55 * cushion, ankleExtend: 0 };
        fr = { ...fl };
        bl = { swing: 0.1 * cushion, lift: 0, kneeBend: 0.85 + 0.35 * cushion, ankleExtend: 0 };
        br = { ...bl };
      } else {
        // Smooth reset walk-back / settle for seamless loop
        const settle = (cycle - 0.85) / 0.15;
        alongOffset = jumpDist * 0.5 * (1 - 2 * settle);
        verticalHeight = 0;
        crouchCompression = 0.08 * (1 - settle);
      }
      break;
    }

    case 'aterrizaje': {
      const cycle = (timeSec % 2.2) / 2.2;
      if (cycle < 0.35) {
        const u = cycle / 0.35;
        verticalHeight = 0.24 * (1 - u) * (1 - u);
        bodyPitch = 0.32 * (1 - u);
        fl = { swing: 0.55, lift: 0.12 * (1 - u), kneeBend: 0.25, ankleExtend: 0.3 };
        fr = { ...fl };
        bl = { swing: -0.35 * (1 - u), lift: 0, kneeBend: 0.45 + 0.45 * u, ankleExtend: 0.4 * (1 - u) };
        br = { ...bl };
      } else {
        const cushion = Math.exp(-(cycle - 0.35) * 6.5) * Math.sin(((cycle - 0.35) / 0.65) * Math.PI * 1.4);
        crouchCompression = Math.max(0, 0.82 * cushion);
        bodyPitch = 0.16 * Math.max(0, cushion);
      }
      break;
    }

    case 'capturar_lengua': {
      const cycle = (timeSec % 2.6) / 2.6;
      if (cycle < 0.26) {
        const prep = cycle / 0.26;
        bodyPitch = -0.14 * prep;
        jawOpenRad = 0.44 * Math.max(0, (prep - 0.55) / 0.45);
      } else if (cycle < 0.48) {
        const u = (cycle - 0.26) / 0.22;
        tongueExtension = Math.sin(u * Math.PI);
        jawOpenRad = 0.52;
        bodyPitch = -0.16;
      } else if (cycle < 0.78) {
        const gulp = (cycle - 0.48) / 0.3;
        jawOpenRad = 0.12 * Math.abs(Math.sin(gulp * Math.PI * 3));
        crouchCompression = 0.12 * Math.sin(gulp * Math.PI);
      }
      break;
    }

    case 'saco_vocal': {
      const callCycle = (timeSec % 2.8) / 2.8;
      const swell =
        callCycle < 0.65 ? Math.pow(Math.sin((callCycle / 0.65) * Math.PI), 0.7) : 0;
      vocalSacInflation = Math.max(vocalSacInflation, swell);
      headPitch = -0.18 * swell;
      bodyPitch = -0.08 * swell;
      break;
    }

    case 'caminar':
    case 'caminar_fondo': {
      const freq = isAnuran ? 3.2 : isAxolotl ? 2.6 : 4.0;
      const phase = timeSec * freq;
      const stride = isAnuran ? 0.34 : isAxolotl ? 0.36 : 0.46;
      const lift = isAxolotl ? 0.16 : 0.24;
      fl = evalStep(phase, stride, lift);
      br = evalStep(phase, stride, lift);
      fr = evalStep(phase + Math.PI, stride, lift);
      bl = evalStep(phase + Math.PI, stride, lift);
      spineFlexY = isAnuran ? Math.sin(phase) * 0.06 : Math.sin(phase) * 0.2;
      bodyRoll = Math.sin(phase) * 0.05;
      alongOffset = Math.sin(timeSec * 0.72) * 0.2;
      tailYaw = [
        -spineFlexY,
        Math.sin(phase - 0.7) * 0.26,
        Math.sin(phase - 1.4) * 0.34,
        Math.sin(phase - 2.1) * 0.4,
      ];
      break;
    }

    case 'ondulacion_corporal':
    case 'explorar': {
      const phase = timeSec * (animation === 'explorar' ? 3.2 : 4.4);
      spineFlexY = Math.sin(phase) * 0.28;
      fl = evalStep(phase, 0.38, 0.2);
      br = evalStep(phase, 0.38, 0.2);
      fr = evalStep(phase + Math.PI, 0.38, 0.2);
      bl = evalStep(phase + Math.PI, 0.38, 0.2);
      headYaw += Math.sin(phase * 0.6) * (animation === 'explorar' ? 0.42 : 0.18);
      tailYaw = [
        Math.sin(phase - 0.4) * 0.32,
        Math.sin(phase - 1.1) * 0.42,
        Math.sin(phase - 1.8) * 0.5,
        Math.sin(phase - 2.5) * 0.56,
      ];
      alongOffset = Math.sin(timeSec * 0.65) * 0.16;
      break;
    }

    case 'nado_basico': {
      // Axolotl slow graceful swimming: gentle elevation in water column, tucked legs, sinuous tail fin propulsion, trailing feathery gills!
      const swimPhase = timeSec * 2.8;
      verticalHeight = 0.16 + Math.sin(timeSec * 1.15) * 0.032;
      alongOffset = Math.sin(timeSec * 0.58) * 0.24;
      lateralOffset = Math.cos(timeSec * 0.58) * 0.08;
      bodyYaw = Math.sin(timeSec * 0.58) * 0.22;
      bodyPitch = Math.cos(timeSec * 1.15) * 0.08;
      bodyRoll = Math.sin(swimPhase * 0.5) * 0.06;
      spineFlexY = Math.sin(swimPhase) * 0.24;
      // Limbs fold gently back while cruising with soft counter-balance paddles
      const paddle = Math.sin(swimPhase * 0.5) * 0.16;
      fl = { swing: -0.45 + paddle, lift: -0.1, kneeBend: 0.28, ankleExtend: 0.25 };
      fr = { swing: -0.45 - paddle, lift: -0.1, kneeBend: 0.28, ankleExtend: 0.25 };
      bl = { swing: -0.58 - paddle, lift: -0.08, kneeBend: 0.22, ankleExtend: 0.35 };
      br = { swing: -0.58 + paddle, lift: -0.08, kneeBend: 0.22, ankleExtend: 0.35 };
      tailYaw = [
        Math.sin(swimPhase - 0.5) * 0.34,
        Math.sin(swimPhase - 1.2) * 0.48,
        Math.sin(swimPhase - 1.9) * 0.6,
        Math.sin(swimPhase - 2.6) * 0.68,
      ];
      gillWave = [
        -0.2 + Math.sin(swimPhase) * 0.22,
        -0.22 + Math.sin(swimPhase - 0.5) * 0.26,
        -0.24 + Math.sin(swimPhase - 1.0) * 0.3,
      ];
      break;
    }

    case 'mover_cola': {
      const p = timeSec * 3.0;
      tailYaw = [
        Math.sin(p) * 0.3,
        Math.sin(p - 0.7) * 0.42,
        Math.sin(p - 1.4) * 0.52,
        Math.sin(p - 2.1) * 0.6,
      ];
      break;
    }

    case 'mover_extremidades': {
      const p = timeSec * 3.2;
      fl = evalStep(p, 0.44, 0.28);
      fr = evalStep(p + Math.PI * 0.5, 0.44, 0.28);
      bl = evalStep(p + Math.PI, 0.44, 0.28);
      br = evalStep(p + Math.PI * 1.5, 0.44, 0.28);
      break;
    }

    case 'mover_branquias':
    case 'respiracion':
    case 'reposo':
    default: {
      if (isAxolotl) {
        tailYaw = [
          Math.sin(timeSec * 1.4) * 0.14,
          Math.sin(timeSec * 1.4 - 0.7) * 0.2,
          Math.sin(timeSec * 1.4 - 1.4) * 0.26,
          Math.sin(timeSec * 1.4 - 2.1) * 0.3,
        ];
      }
      break;
    }
  }

  return {
    alongOffset,
    lateralOffset,
    verticalHeight,
    crouchCompression,
    bodyPitch,
    bodyYaw,
    bodyRoll,
    spineFlexY,
    breathPulse,
    vocalSacInflation: sp.hasVocalSac ? vocalSacInflation : 0,
    headPitch,
    headYaw,
    jawOpenRad,
    tongueExtension,
    gillWave,
    tailYaw,
    limbs: { fl, fr, bl, br },
  };
}
