import type {
  HerpBehaviorId,
  ReptileAnimationId,
  ReptileConfig,
} from './ReptileConfig';
import { findReptileSpecies } from './ReptileCatalog';

export interface LimbJointPose {
  /** Hip/shoulder pitch (forward/back swing) */
  swing: number;
  /** Lift off surface */
  lift: number;
  /** Knee/elbow flex */
  kneeBend: number;
  /** Foot/pad pitch alignment to surface */
  footPitch: number;
}

export interface ReptilePoseSample {
  /** Offset along active surface forward axis (+Z in surface frame) */
  alongOffset: number;
  /** Offset along active surface lateral axis (+X in surface frame) */
  lateralOffset: number;
  /** Extra height above resting surface contact */
  bodyLift: number;
  /** Torso pitch, yaw, roll in radians */
  bodyPitch: number;
  bodyYaw: number;
  bodyRoll: number;
  /** Lateral spine bend (lizards/crocs) */
  spineFlexY: number;
  /** Breath expansion factor */
  breathScale: number;
  /** Neck extension factor (1 = normal, 0.12 = retracted inside turtle shell) */
  neckExtension: number;
  /** Head orientation */
  headPitch: number;
  headYaw: number;
  headRoll: number;
  /** Hinged lower jaw opening in radians */
  jawOpenRad: number;
  /** Ballistic or exploratory tongue extension [0..1] */
  tongueExtension: number;
  /** Independent eye turret angles (used by Chameleon!) */
  leftEyeYaw: number;
  leftEyePitch: number;
  rightEyeYaw: number;
  rightEyePitch: number;
  /** Tail articulation across 4 segments */
  tailYaw: [number, number, number, number];
  tailPitch: [number, number, number, number];
  /** Chameleon spiral prehensile tail curl [0..1] */
  tailCurl: number;
  /** 4 Limbs: front-left, front-right, back-left, back-right */
  limbs: {
    fl: LimbJointPose;
    fr: LimbJointPose;
    bl: LimbJointPose;
    br: LimbJointPose;
  };
  /** Dynamic chameleon color shift [0..1] */
  dynamicColorShift: number;
}

const ZERO_LIMB: LimbJointPose = { swing: 0, lift: 0, kneeBend: 0, footPitch: 0 };

function evalTrottingLimb(phase: number, strideAmp: number, liftAmp: number): LimbJointPose {
  const s = Math.sin(phase);
  const c = Math.cos(phase);
  const lift = Math.max(0, c) * liftAmp;
  return {
    swing: s * strideAmp,
    lift,
    kneeBend: 0.28 + Math.max(0, c) * 0.42,
    footPitch: -s * strideAmp * 0.35,
  };
}

/**
 * Pure deterministic evaluator for lizard, crocodile, and turtle poses at any `timeSec`.
 * Suitable for both interactive 60fps preview and ANIMA deterministic frame-by-frame rendering.
 */
export function evaluateReptilePose(
  config: ReptileConfig,
  animation: ReptileAnimationId,
  timeSec: number,
  behavior: HerpBehaviorId = config.behavior
): ReptilePoseSample {
  const sp = findReptileSpecies(config.species);
  const isChameleon = sp.id === 'camaleon';
  const isGecko = sp.id === 'gecko';
  const isCroc = sp.id === 'cocodrilo';
  const isTurtle = sp.hasShell;
  const isAquaticTurtle = sp.id === 'tortuga_acuatica';

  // Biological behavior posture modifiers (strictly non-human!)
  let behBodyLift = 0;
  let behHeadPitch = 0;
  let behHeadYaw = 0;
  let behJaw = 0;
  let behNeckRetract = 0;
  let behColorBonus = 0;

  switch (behavior) {
    case 'curioso':
      behBodyLift = 0.012;
      behHeadPitch = -0.14;
      behHeadYaw = Math.sin(timeSec * 1.4) * 0.22;
      break;
    case 'alerta':
      behBodyLift = isTurtle ? 0.005 : 0.024;
      behHeadPitch = -0.22;
      behHeadYaw = Math.sin(timeSec * 2.2) * 0.14;
      behColorBonus = isChameleon ? 0.2 : 0;
      break;
    case 'defensivo':
      behBodyLift = isTurtle ? -0.025 : 0.032;
      behHeadPitch = isCroc ? -0.18 : -0.1;
      behJaw = isCroc ? 0.36 : 0.26;
      behNeckRetract = isTurtle ? 0.52 : 0;
      behColorBonus = isChameleon ? 0.45 : 0;
      break;
    case 'asustado':
      behBodyLift = -0.032;
      behHeadPitch = 0.12;
      behNeckRetract = isTurtle ? 0.85 : 0;
      break;
    case 'descansando':
      behBodyLift = -0.038;
      behHeadPitch = 0.18;
      behNeckRetract = isTurtle ? 0.25 : 0;
      break;
    case 'buscando_alimento':
      behBodyLift = -0.008;
      behHeadPitch = 0.2;
      behHeadYaw = Math.sin(timeSec * 2.6) * 0.28;
      break;
    case 'tomando_sol':
      behBodyLift = -0.028;
      behHeadPitch = -0.16;
      break;
    case 'relajado':
    default:
      break;
  }

  let alongOffset = 0;
  let lateralOffset = 0;
  let bodyLift = behBodyLift;
  let bodyPitch = 0;
  let bodyYaw = 0;
  let bodyRoll = 0;
  let spineFlexY = 0;
  const breathScale = 1 + Math.sin(timeSec * (behavior === 'alerta' ? 3.8 : 1.9)) * 0.024;
  let neckExtension = Math.max(0.12, 1 - behNeckRetract);
  let headPitch = behHeadPitch;
  let headYaw = behHeadYaw;
  let headRoll = 0;
  let jawOpenRad = behJaw;
  let tongueExtension = 0;
  let tailCurl = isChameleon ? 0.85 : 0;

  // Chameleon independent turret eye tracking (left and right eyes scan asynchronously!)
  let leftEyeYaw = isChameleon ? Math.sin(timeSec * 1.7 + 0.3) * 0.58 : 0;
  let leftEyePitch = isChameleon ? Math.cos(timeSec * 1.15) * 0.32 : 0;
  let rightEyeYaw = isChameleon ? Math.cos(timeSec * 2.15 + 1.4) * 0.58 : 0;
  let rightEyePitch = isChameleon ? Math.sin(timeSec * 1.55 + 0.9) * 0.32 : 0;

  let tailYaw: [number, number, number, number] = [0, 0, 0, 0];
  let tailPitch: [number, number, number, number] = [0, 0, 0, 0];

  let fl: LimbJointPose = { ...ZERO_LIMB };
  let fr: LimbJointPose = { ...ZERO_LIMB };
  let bl: LimbJointPose = { ...ZERO_LIMB };
  let br: LimbJointPose = { ...ZERO_LIMB };

  const gaitSpeed = isTurtle ? 2.4 : isChameleon ? 2.1 : isCroc ? 3.2 : 5.2;

  switch (animation) {
    case 'caminar':
    case 'arrastre_bajo':
    case 'trepar':
    case 'trepar_pared':
    case 'caminar_techo': {
      const isSlowCrawl = animation === 'arrastre_bajo';
      const isClimb =
        animation === 'trepar' || animation === 'trepar_pared' || animation === 'caminar_techo';
      const freq = isSlowCrawl ? 2.4 : isClimb ? (isGecko ? 5.8 : 2.8) : gaitSpeed;
      const phase = timeSec * freq;
      const stride = isTurtle ? 0.34 : isChameleon ? 0.32 : isCroc ? 0.42 : 0.56;
      const lift = isTurtle ? 0.14 : isClimb ? 0.24 : 0.28;

      // Diagonal quadrupedal sprawling gait (FL + BR together, FR + BL opposite)
      fl = evalTrottingLimb(phase, stride, lift);
      br = evalTrottingLimb(phase, stride, lift);
      fr = evalTrottingLimb(phase + Math.PI, stride, lift);
      bl = evalTrottingLimb(phase + Math.PI, stride, lift);

      if (isTurtle) {
        // Rigid shell stays straight; subtle pitch/roll weight transfer only
        spineFlexY = 0;
        bodyRoll = Math.sin(phase) * 0.045;
        bodyLift += Math.abs(Math.sin(phase)) * 0.008;
        alongOffset = Math.sin(timeSec * 0.72) * 0.22;
        headYaw = Math.sin(phase * 0.5) * 0.08;
      } else if (isChameleon) {
        // Signature slow chameleon leaf-sway walk on branches!
        const leafSway = Math.sin(timeSec * 3.8) * 0.09;
        bodyRoll = leafSway;
        spineFlexY = Math.sin(phase) * 0.12;
        alongOffset = Math.sin(timeSec * 0.45) * 0.16;
        tailCurl = 0.72 + Math.sin(phase) * 0.12;
      } else {
        // Lateral sinusoidal spine wave typical of lizards & crocodilians
        spineFlexY = Math.sin(phase) * (isCroc ? 0.16 : 0.24);
        bodyRoll = Math.sin(phase) * 0.06;
        if (isSlowCrawl) {
          bodyLift -= 0.036;
          alongOffset = Math.sin(timeSec * 0.55) * 0.18;
        } else if (animation === 'trepar_pared') {
          alongOffset = Math.sin(timeSec * 0.95) * 0.26;
          lateralOffset = Math.sin(phase) * 0.025;
        } else if (animation === 'caminar_techo') {
          alongOffset = Math.sin(timeSec * 0.85) * 0.24;
          lateralOffset = Math.sin(phase) * 0.02;
        } else {
          alongOffset = Math.sin(timeSec * 0.85) * 0.22;
        }
      }

      tailYaw = [
        -spineFlexY * 0.9,
        Math.sin(phase - 0.8) * 0.24,
        Math.sin(phase - 1.5) * 0.32,
        Math.sin(phase - 2.2) * 0.36,
      ];
      break;
    }

    case 'correr': {
      const phase = timeSec * 10.5;
      fl = evalTrottingLimb(phase, 0.74, 0.42);
      br = evalTrottingLimb(phase, 0.74, 0.42);
      fr = evalTrottingLimb(phase + Math.PI, 0.74, 0.42);
      bl = evalTrottingLimb(phase + Math.PI, 0.74, 0.42);
      spineFlexY = Math.sin(phase) * 0.34;
      bodyLift += 0.024 + Math.abs(Math.sin(phase)) * 0.018;
      alongOffset = Math.sin(timeSec * 1.45) * 0.28;
      tailYaw = [
        -spineFlexY,
        Math.sin(phase - 0.7) * 0.36,
        Math.sin(phase - 1.4) * 0.44,
        Math.sin(phase - 2.1) * 0.52,
      ];
      tailPitch = [0.08, 0.06, 0.04, 0.02];
      break;
    }

    case 'girar': {
      const turn = Math.sin(timeSec * 1.5);
      bodyYaw = turn * 0.62;
      spineFlexY = isTurtle ? 0 : turn * 0.35;
      const phase = timeSec * 4.2;
      fl = evalTrottingLimb(phase, 0.35, 0.22);
      fr = evalTrottingLimb(phase + Math.PI, 0.35, 0.22);
      bl = evalTrottingLimb(phase + Math.PI, 0.35, 0.22);
      br = evalTrottingLimb(phase, 0.35, 0.22);
      headYaw += turn * 0.25;
      tailYaw = [-turn * 0.28, -turn * 0.32, -turn * 0.26, -turn * 0.2];
      break;
    }

    case 'mover_cabeza': {
      headYaw += Math.sin(timeSec * 1.9) * 0.48;
      headPitch += Math.sin(timeSec * 1.3) * 0.22;
      headRoll = Math.sin(timeSec * 0.95) * 0.16;
      break;
    }

    case 'mover_cola':
    case 'ondulacion_cola': {
      const freq = isCroc ? 2.8 : 3.6;
      const amp = isCroc ? 0.38 : 0.42;
      tailYaw = [
        Math.sin(timeSec * freq) * amp * 0.65,
        Math.sin(timeSec * freq - 0.7) * amp * 0.9,
        Math.sin(timeSec * freq - 1.4) * amp * 1.15,
        Math.sin(timeSec * freq - 2.1) * amp * 1.3,
      ];
      tailCurl = isChameleon ? 0.45 + 0.45 * (0.5 + 0.5 * Math.sin(timeSec * 1.8)) : 0;
      if (isCroc) {
        spineFlexY = Math.sin(timeSec * freq) * 0.08;
      }
      break;
    }

    case 'explorar': {
      const phase = timeSec * 3.0;
      fl = evalTrottingLimb(phase, 0.32, 0.2);
      br = evalTrottingLimb(phase, 0.32, 0.2);
      fr = evalTrottingLimb(phase + Math.PI, 0.32, 0.2);
      bl = evalTrottingLimb(phase + Math.PI, 0.32, 0.2);
      alongOffset = Math.sin(timeSec * 0.55) * 0.14;
      headYaw += Math.sin(timeSec * 2.3) * 0.45;
      headPitch += 0.14 + Math.sin(timeSec * 3.1) * 0.1;
      const flick = timeSec % 2.1;
      if (flick < 0.45) {
        tongueExtension = Math.sin((flick / 0.45) * Math.PI) * 0.45;
      }
      tailYaw = [
        Math.sin(phase) * 0.18,
        Math.sin(phase - 0.8) * 0.24,
        Math.sin(phase - 1.6) * 0.28,
        Math.sin(phase - 2.4) * 0.32,
      ];
      break;
    }

    case 'comer': {
      const chewCycle = (timeSec % 2.4) / 2.4;
      const lunge = chewCycle < 0.35 ? Math.sin((chewCycle / 0.35) * Math.PI) : 0;
      headPitch += 0.32 * (1 - lunge * 0.4) + lunge * 0.18;
      jawOpenRad =
        chewCycle < 0.35
          ? 0.48 * lunge
          : 0.18 * Math.max(0, Math.sin((chewCycle - 0.35) * Math.PI * 6));
      neckExtension = isTurtle ? 1.08 + lunge * 0.12 : 1.0;
      break;
    }

    case 'beber': {
      const sip = 0.5 - 0.5 * Math.cos(timeSec * 2.2);
      headPitch += 0.38 * sip;
      bodyPitch = 0.08 * sip;
      jawOpenRad = 0.14 * Math.max(0, Math.sin(timeSec * 6.5)) * sip;
      tongueExtension = sip > 0.65 ? Math.max(0, Math.sin(timeSec * 9.0)) * 0.35 : 0;
      break;
    }

    case 'dormir': {
      bodyLift = -0.044;
      headPitch = 0.24;
      headYaw = 0.18;
      neckExtension = isTurtle ? 0.38 : 1.0;
      tailYaw = [0.22, 0.3, 0.34, 0.36];
      break;
    }

    case 'postura_defensiva': {
      bodyLift += isTurtle ? -0.025 : 0.042;
      bodyPitch = isCroc ? -0.08 : -0.14;
      jawOpenRad = (isCroc ? 0.68 : 0.46) * (0.65 + 0.35 * Math.sin(timeSec * 2.8));
      headPitch = -0.14;
      tailYaw = [
        Math.sin(timeSec * 5.2) * 0.32,
        Math.sin(timeSec * 5.2 - 0.6) * 0.44,
        Math.sin(timeSec * 5.2 - 1.2) * 0.52,
        Math.sin(timeSec * 5.2 - 1.8) * 0.56,
      ];
      break;
    }

    case 'apertura_mandibula': {
      // Iconic Crocodile jaw display + subtle head elevation & tail counterbalance
      const openWave = 0.5 - 0.5 * Math.cos(timeSec * 2.1);
      const wideOpen = Math.pow(openWave, 0.72);
      jawOpenRad = 0.06 + wideOpen * 0.78;
      headPitch = -0.16 * wideOpen;
      bodyLift += 0.015 * wideOpen;
      tailYaw = [
        Math.sin(timeSec * 1.8) * 0.14,
        Math.sin(timeSec * 1.8 - 0.7) * 0.2,
        Math.sin(timeSec * 1.8 - 1.4) * 0.26,
        Math.sin(timeSec * 1.8 - 2.1) * 0.3,
      ];
      break;
    }

    case 'capturar_insecto': {
      // Chameleon insect-capture sequence:
      // 0.00..0.38: independent eyes lock onto prey, slow forward lean
      // 0.38..0.52: ballistic tongue shoots out rapidly
      // 0.52..0.72: tongue retracts with insect
      // 0.72..1.00: chew & settle on branch
      const cycle = (timeSec % 3.2) / 3.2;
      if (cycle < 0.38) {
        const aim = cycle / 0.38;
        // Eyes converge from independent scanning toward front target!
        leftEyeYaw = (1 - aim) * 0.48 - aim * 0.22;
        rightEyeYaw = -(1 - aim) * 0.42 + aim * 0.22;
        leftEyePitch = -0.08 * aim;
        rightEyePitch = -0.08 * aim;
        bodyPitch = -0.05 * aim;
        headPitch = -0.1 * aim;
        jawOpenRad = Math.max(0, (aim - 0.7) / 0.3) * 0.34;
        alongOffset = aim * 0.05;
      } else if (cycle < 0.52) {
        const strike = (cycle - 0.38) / 0.14;
        const shot = Math.sin(strike * Math.PI * 0.5);
        leftEyeYaw = -0.24;
        rightEyeYaw = 0.24;
        jawOpenRad = 0.42;
        tongueExtension = shot;
        bodyPitch = -0.06;
        headPitch = -0.1;
        alongOffset = 0.05 + shot * 0.025;
      } else if (cycle < 0.72) {
        const ret = (cycle - 0.52) / 0.2;
        tongueExtension = Math.cos(ret * Math.PI * 0.5);
        jawOpenRad = 0.42 * (1 - ret * 0.5);
        leftEyeYaw = -0.2;
        rightEyeYaw = 0.2;
        alongOffset = 0.075 - ret * 0.045;
      } else {
        const chew = (cycle - 0.72) / 0.28;
        jawOpenRad = 0.2 * Math.abs(Math.sin(chew * Math.PI * 4));
        alongOffset = 0.03 * (1 - chew);
      }
      tailCurl = 0.92;
      break;
    }

    case 'retraer_cabeza': {
      // Turtle smoothly retracts head & limbs toward rigid shell, then extends curiously
      const retractWave = 0.5 - 0.5 * Math.cos(timeSec * 1.85);
      neckExtension = 1.05 - retractWave * 0.88;
      headPitch = retractWave * 0.12;
      const tuck = retractWave * 0.48;
      fl = { swing: -tuck, lift: 0.05 * retractWave, kneeBend: 0.55 * retractWave, footPitch: 0 };
      fr = { swing: -tuck, lift: 0.05 * retractWave, kneeBend: 0.55 * retractWave, footPitch: 0 };
      bl = { swing: tuck, lift: 0.05 * retractWave, kneeBend: 0.55 * retractWave, footPitch: 0 };
      br = { swing: tuck, lift: 0.05 * retractWave, kneeBend: 0.55 * retractWave, footPitch: 0 };
      bodyLift -= retractWave * 0.018;
      break;
    }

    case 'mover_extremidades': {
      const p = timeSec * 3.4;
      fl = evalTrottingLimb(p, 0.52, 0.28);
      fr = evalTrottingLimb(p + Math.PI * 0.6, 0.52, 0.28);
      bl = evalTrottingLimb(p + Math.PI, 0.44, 0.22);
      br = evalTrottingLimb(p + Math.PI * 1.6, 0.44, 0.22);
      break;
    }

    case 'nadar_basico': {
      // Aquatic turtle synchronized front-flipper wing stroke + hind rudder kick
      const p = timeSec * 2.6;
      const stroke = Math.sin(p);
      const flap = Math.cos(p);
      bodyLift += (isAquaticTurtle ? 0.14 : 0.06) + Math.sin(p) * 0.025;
      bodyPitch = -0.06 + flap * 0.08;
      fl = { swing: stroke * 0.72, lift: flap * 0.54, kneeBend: 0.18, footPitch: flap * 0.4 };
      fr = { swing: stroke * 0.72, lift: flap * 0.54, kneeBend: 0.18, footPitch: flap * 0.4 };
      bl = { swing: -stroke * 0.35, lift: -flap * 0.18, kneeBend: 0.22, footPitch: 0.25 };
      br = { swing: -stroke * 0.35, lift: -flap * 0.18, kneeBend: 0.22, footPitch: 0.25 };
      alongOffset = Math.sin(timeSec * 0.7) * 0.18;
      break;
    }

    case 'reposo':
    default: {
      const gentle = Math.sin(timeSec * 1.3);
      headYaw += gentle * 0.1;
      tailYaw = [
        gentle * 0.08,
        Math.sin(timeSec * 1.3 - 0.6) * 0.12,
        Math.sin(timeSec * 1.3 - 1.2) * 0.16,
        Math.sin(timeSec * 1.3 - 1.8) * 0.18,
      ];
      break;
    }
  }

  const dynamicColorShift = isChameleon
    ? Math.max(0, Math.min(1, config.skin.colorShiftAmount + behColorBonus))
    : 0;

  return {
    alongOffset,
    lateralOffset,
    bodyLift,
    bodyPitch,
    bodyYaw,
    bodyRoll,
    spineFlexY,
    breathScale,
    neckExtension,
    headPitch,
    headYaw,
    headRoll,
    jawOpenRad,
    tongueExtension,
    leftEyeYaw,
    leftEyePitch,
    rightEyeYaw,
    rightEyePitch,
    tailYaw,
    tailPitch,
    tailCurl,
    limbs: { fl, fr, bl, br },
    dynamicColorShift,
  };
}
