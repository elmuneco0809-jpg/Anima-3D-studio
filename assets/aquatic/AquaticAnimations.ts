import type {
  AquaticAnimationId,
  AquaticBehaviorId,
  AquaticConfig,
  AquaticCrossSpeciesId,
  AquaticLocomotionPattern,
} from './AquaticConfig';
import { findAquaticSpecies } from './AquaticCatalog';
import { findAquaticBehavior } from './AquaticBehavior';
import type { SwimmingStateSample } from './SwimmingEngine';

export interface AquaticPoseSample {
  locomotion: AquaticLocomotionPattern;
  /** Lateral spine wave angles from anterior (0) to tail peduncle (3) */
  spineYaw: [number, number, number, number];
  /** Vertical spine wave angles (active for cetaceans!) */
  spinePitch: [number, number, number, number];
  /** Caudal fin lateral swing (fish, sharks, moray) */
  tailYaw: number;
  /** Caudal fluke vertical propulsion (dolphin, orca, blue whale) */
  tailPitch: number;
  /** Pectoral fin flapping & feathering */
  pectoralLeftFlap: number;
  pectoralRightFlap: number;
  pectoralSweep: number;
  /** Dorsal fin wave & seahorse rapid dorsal propulsion flutter */
  dorsalWave: number;
  dorsalFlutter: number;
  /** Manta ray travelling wing undulation (inner, mid, tip) */
  mantaWingInner: number;
  mantaWingMid: number;
  mantaWingOuter: number;
  /** Jaw aperture (radians) & gill/operculum breathing flare (0..1) */
  jawOpenRad: number;
  operculumFlare: number;
  /** Head orientation accents */
  headYaw: number;
  headPitch: number;
  /** Subtle local body roll & buoyant bob */
  bodyRoll: number;
  bodyBobY: number;
  /** Octopus 8 articulated arms (wave angle + curl + radial spread) */
  armAngles: [number, number, number, number, number, number, number, number];
  armCurl: [number, number, number, number, number, number, number, number];
  armSpread: number;
  /** Octopus dynamic color camouflage shift [0..1] */
  octopusColorShift: number;
  /** Jellyfish bell pulsation & trailing tentacles */
  bellPulse: number;
  bellScaleXZ: number;
  bellScaleY: number;
  tentacleSway: number;
  biolumPulse: number;
  /** Cetacean blowhole mist spray intensity [0..1] */
  blowholeSpray: number;
}

export interface EvaluateAquaticPoseOptions {
  undulationFreqMult?: number;
  undulationAmpMult?: number;
  swimState?: SwimmingStateSample;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Pure deterministic evaluator of stylized procedural aquatic animations covering all
 * 7 locomotion patterns and 24 animations without per-frame allocations.
 */
export function evaluateAquaticPose(
  config: AquaticConfig,
  animation: AquaticAnimationId,
  timeSec: number,
  behaviorId: AquaticBehaviorId = config.behavior,
  options?: EvaluateAquaticPoseOptions
): AquaticPoseSample {
  const sp = findAquaticSpecies(config.species);
  const beh = findAquaticBehavior(behaviorId);
  const t = Number.isFinite(timeSec) ? Math.max(0, timeSec) : 0;

  const freqMult = (options?.undulationFreqMult ?? 1.0) * beh.undulationFreqMultiplier;
  const ampMult = (options?.undulationAmpMult ?? 1.0) * beh.undulationAmpMultiplier;

  // Animation energy intensity multiplier
  let speedEnergy = 1.0;
  if (animation === 'nadar_rapido' || animation === 'huir') {
    speedEnergy = 1.65;
  } else if (animation === 'reposo' || animation === 'mantener_posicion') {
    speedEnergy = sp.continuousSwimmer ? 0.72 : 0.34;
  } else if (animation === 'frenar') {
    speedEnergy = 0.25;
  } else if (animation === 'descansar_fondo' || animation === 'esconderse' || animation === 'agarrarse_roca') {
    speedEnergy = sp.continuousSwimmer ? 0.55 : 0.16;
  } else if (animation === 'explorar' || animation === 'alimentarse') {
    speedEnergy = 0.92;
  } else if (animation === 'saltar_agua') {
    speedEnergy = 1.55;
  }

  const baseFreq =
    sp.locomotion === 'cola_vertical_cetaceo'
      ? 2.8
      : sp.locomotion === 'aleteo_manta'
        ? 2.0
        : sp.locomotion === 'ondulacion_morena'
          ? 3.8
          : sp.locomotion === 'pulsacion_medusa'
            ? 2.1
            : sp.locomotion === 'aleta_dorsal_caballito'
              ? 18.0
              : sp.locomotion === 'propulsion_chorro_pulpo'
                ? 2.6
                : sp.archetype === 'shark_white' || sp.archetype === 'shark_hammerhead'
                  ? 3.2
                  : 4.8;

  const omega = baseFreq * freqMult * (0.65 + 0.45 * speedEnergy);
  const amp = ampMult * (0.45 + 0.55 * speedEnergy);

  const spineYaw: [number, number, number, number] = [0, 0, 0, 0];
  const spinePitch: [number, number, number, number] = [0, 0, 0, 0];
  let tailYaw = 0;
  let tailPitch = 0;
  let pectoralLeftFlap = 0;
  let pectoralRightFlap = 0;
  let pectoralSweep = 0;
  let dorsalWave = 0;
  let dorsalFlutter = 0;
  let mantaWingInner = 0;
  let mantaWingMid = 0;
  let mantaWingOuter = 0;

  let jawOpenRad = 0.03 + 0.03 * Math.sin(t * 2.2 * beh.gillRateMultiplier);
  let operculumFlare = 0.3 + 0.35 * (0.5 + 0.5 * Math.sin(t * 3.1 * beh.gillRateMultiplier));
  let headYaw = 0;
  let headPitch = 0;
  let bodyRoll = 0;
  let bodyBobY = Math.sin(t * 1.8) * 0.016;

  const armAngles: [number, number, number, number, number, number, number, number] = [
    0, 0, 0, 0, 0, 0, 0, 0,
  ];
  const armCurl: [number, number, number, number, number, number, number, number] = [
    0.25, 0.25, 0.25, 0.25, 0.25, 0.25, 0.25, 0.25,
  ];
  let armSpread = 0.45;
  let octopusColorShift = config.skin.octopusShiftAmount;

  let bellPulse = 0;
  let bellScaleXZ = 1;
  let bellScaleY = 1;
  let tentacleSway = 0;
  let biolumPulse = 1;
  let blowholeSpray = options?.swimState?.blowholeSprayIntensity ?? 0;

  // 1. Differentiated locomotion pattern kinematics
  switch (sp.locomotion) {
    case 'ondulacion_pez': {
      // Travelling lateral wave from head toward vertical caudal fin (increasing amplitude posteriorly)
      const isShark = sp.archetype === 'shark_white' || sp.archetype === 'shark_hammerhead';
      const headDamp = isShark ? 0.05 : 0.08;
      const bodyAmp = (isShark ? 0.14 : 0.19) * amp;
      spineYaw[0] = Math.sin(t * omega) * headDamp * amp;
      spineYaw[1] = Math.sin(t * omega - 0.85) * bodyAmp * 0.72;
      spineYaw[2] = Math.sin(t * omega - 1.7) * bodyAmp * 1.05;
      spineYaw[3] = Math.sin(t * omega - 2.55) * bodyAmp * 1.38;
      tailYaw = Math.sin(t * omega - 3.3) * (isShark ? 0.34 : 0.44) * amp;
      dorsalWave = Math.sin(t * omega - 1.1) * 0.14 * amp;

      // Pectoral fins stabilize & brake smoothly
      const pecFreq = animation === 'mantener_posicion' || animation === 'reposo' ? 3.2 : omega * 0.7;
      pectoralLeftFlap = Math.sin(t * pecFreq) * 0.26;
      pectoralRightFlap = Math.sin(t * pecFreq + 0.35) * 0.26;
      pectoralSweep = animation === 'frenar' ? 0.68 : 0.18 + Math.cos(t * pecFreq) * 0.14;
      headYaw = -spineYaw[0] * 0.7;
      break;
    }

    case 'ondulacion_morena': {
      // Continuous elongated sinusoidal wave along entire moray eel body
      const eelAmp = 0.32 * amp;
      spineYaw[0] = Math.sin(t * omega) * eelAmp * 0.55;
      spineYaw[1] = Math.sin(t * omega - 1.1) * eelAmp * 0.88;
      spineYaw[2] = Math.sin(t * omega - 2.2) * eelAmp * 1.18;
      spineYaw[3] = Math.sin(t * omega - 3.3) * eelAmp * 1.35;
      tailYaw = Math.sin(t * omega - 4.2) * eelAmp * 1.45;
      dorsalWave = Math.sin(t * omega - 1.4) * 0.24 * amp;
      // Morays rhythmically open/close mouth to pump water over gills!
      jawOpenRad = 0.12 + 0.16 * (0.5 + 0.5 * Math.sin(t * 2.4 * beh.gillRateMultiplier));
      break;
    }

    case 'aleteo_manta': {
      // Majestic underwater flight: travelling vertical wave across wide pectoral wings + trailing whip tail
      const wingAmp = 0.38 * amp;
      mantaWingInner = Math.sin(t * omega) * wingAmp * 0.75;
      mantaWingMid = Math.sin(t * omega - 0.85) * wingAmp * 1.08;
      mantaWingOuter = Math.sin(t * omega - 1.7) * wingAmp * 1.35;
      bodyBobY = Math.sin(t * omega - 0.5) * 0.055 * amp;
      tailPitch = Math.sin(t * omega - 2.4) * 0.22 * amp;
      tailYaw = Math.sin(t * omega * 0.5) * 0.12;
      spinePitch[2] = Math.sin(t * omega - 1.2) * 0.08 * amp;
      spinePitch[3] = Math.sin(t * omega - 2.0) * 0.14 * amp;
      break;
    }

    case 'cola_vertical_cetaceo': {
      // Mammalian dorso-ventral (UP-DOWN!) spine + horizontal fluke propulsion!
      const cetAmp = (sp.id === 'ballena_azul' ? 0.16 : 0.24) * amp;
      spinePitch[0] = Math.sin(t * omega) * cetAmp * 0.32;
      spinePitch[1] = Math.sin(t * omega - 0.75) * cetAmp * 0.65;
      spinePitch[2] = Math.sin(t * omega - 1.5) * cetAmp * 1.05;
      spinePitch[3] = Math.sin(t * omega - 2.25) * cetAmp * 1.32;
      tailPitch = Math.sin(t * omega - 2.95) * (sp.id === 'ballena_azul' ? 0.34 : 0.48) * amp;
      // Horizontal flippers steer gently without rapid fish flutter
      pectoralLeftFlap = Math.sin(t * omega * 0.5) * 0.12;
      pectoralRightFlap = Math.sin(t * omega * 0.5 + 0.2) * 0.12;
      pectoralSweep = 0.14;
      bodyBobY = Math.sin(t * omega - 0.6) * 0.032 * amp;
      if (animation === 'respirar_superficie' && blowholeSpray < 0.05) {
        const breathCycle = Math.max(0, Math.sin((t % 5.6) / 5.6 * Math.PI));
        if (breathCycle > 0.78) {
          blowholeSpray = clamp((breathCycle - 0.78) / 0.22, 0, 1);
        }
      }
      break;
    }

    case 'propulsion_chorro_pulpo': {
      // Octopus: jet-propulsion swimming OR 8-arm crawling / rock gripping / dynamic camouflage
      const isJetSwim = animation === 'nadar_rapido' || animation === 'huir' || animation === 'nadar_lento';
      const isCrawl = animation === 'caminar_fondo_pulpo' || animation === 'explorar';
      const isGrip = animation === 'agarrarse_roca' || animation === 'esconderse';
      const isExtend = animation === 'extender_brazos';

      const jetPulse = 0.5 + 0.5 * Math.sin(t * omega * 1.15);
      bellScaleXZ = isJetSwim ? 0.88 + jetPulse * 0.2 : 0.96 + Math.sin(t * 2.0) * 0.05;
      bellScaleY = isJetSwim ? 1.14 - jetPulse * 0.18 : 1.02 - Math.sin(t * 2.0) * 0.04;

      armSpread = isJetSwim ? 0.14 : isExtend ? 0.95 : isGrip ? 0.68 : 0.56;
      for (let i = 0; i < 8; i++) {
        const phase = t * (isJetSwim ? omega * 1.4 : 2.6) + i * (Math.PI * 0.35);
        if (isJetSwim) {
          armAngles[i] = Math.sin(phase) * 0.24;
          armCurl[i] = 0.12 + 0.1 * Math.sin(phase - 0.8);
        } else if (isCrawl) {
          armAngles[i] = Math.sin(phase) * 0.44;
          armCurl[i] = 0.36 + 0.24 * Math.cos(phase);
        } else if (isGrip) {
          armAngles[i] = Math.sin(t * 1.4 + i) * 0.12;
          armCurl[i] = 0.72 + 0.1 * Math.sin(t * 1.8 + i);
        } else if (isExtend) {
          armAngles[i] = Math.sin(phase * 0.85) * 0.32;
          armCurl[i] = 0.08 + 0.08 * Math.sin(phase);
        } else {
          armAngles[i] = Math.sin(phase * 0.7) * 0.26;
          armCurl[i] = 0.3 + 0.14 * Math.cos(phase * 0.7);
        }
      }

      if (animation === 'cambiar_color_pulpo') {
        octopusColorShift = 0.1 + 0.88 * (0.5 + 0.5 * Math.sin(t * 1.85));
      } else {
        octopusColorShift = clamp(
          Math.max(config.skin.octopusShiftAmount, beh.octopusColorShiftBias * 0.85),
          0,
          1
        );
      }
      bodyBobY = isJetSwim ? Math.sin(t * omega * 1.15) * 0.04 : Math.sin(t * 2.2) * 0.012;
      break;
    }

    case 'pulsacion_medusa': {
      // Rhythmic gelatinous bell contraction + trailing undulating oral arms & tentacles
      const isDrift = animation === 'deriva_corriente' || animation === 'reposo';
      const pulseRate = isDrift ? 1.35 : 2.35 * freqMult;
      const rawWave = Math.sin(t * pulseRate);
      // Asymmetric biological stroke: crisp contraction, graceful slow expansion
      bellPulse = rawWave > 0 ? Math.pow(rawWave, 0.75) : -Math.pow(-rawWave, 1.25);
      bellScaleXZ = 1.0 - bellPulse * (isDrift ? 0.12 : 0.22);
      bellScaleY = 1.0 + bellPulse * (isDrift ? 0.1 : 0.2);
      tentacleSway = Math.sin(t * pulseRate * 0.65 - 0.7) * (isDrift ? 0.36 : 0.26);
      bodyBobY = Math.sin(t * pulseRate - 0.65) * (isDrift ? 0.04 : 0.085);
      biolumPulse = 0.72 + 0.56 * (0.5 + 0.5 * Math.sin(t * pulseRate * 0.9));
      for (let i = 0; i < 8; i++) {
        armAngles[i] = Math.sin(t * pulseRate * 0.85 - i * 0.55) * 0.34;
        armCurl[i] = 0.22 + 0.16 * Math.cos(t * pulseRate * 0.7 + i * 0.7);
      }
      break;
    }

    case 'aleta_dorsal_caballito': {
      // Seahorse: upright posture propelled by high-frequency dorsal fin flutter + prehensile tail curl
      dorsalFlutter = Math.sin(t * omega) * 0.42 * amp;
      dorsalWave = dorsalFlutter;
      pectoralLeftFlap = Math.sin(t * omega * 0.85) * 0.28;
      pectoralRightFlap = Math.sin(t * omega * 0.85 + 0.4) * 0.28;
      tailPitch = 0.18 + Math.sin(t * 1.4) * 0.12;
      headPitch = Math.sin(t * 1.6) * 0.08;
      headYaw = Math.sin(t * 1.1) * 0.15;
      bodyBobY = Math.sin(t * 2.1) * 0.032;
      break;
    }
  }

  // 2. Animation-specific behavioral overlays (jaw, gills, turns, ascent/descent, feeding)
  if (animation === 'abrir_boca') {
    jawOpenRad = 0.12 + 0.52 * (0.5 - 0.5 * Math.cos(t * 2.6));
    operculumFlare = 0.65 + 0.3 * Math.sin(t * 2.6);
  } else if (animation === 'alimentarse') {
    const bite = Math.pow(Math.max(0, Math.sin(t * 3.4)), 2);
    jawOpenRad = 0.08 + bite * 0.46;
    headPitch = -0.14 * bite;
    operculumFlare = 0.45 + 0.45 * bite;
  } else if (animation === 'respirar_branquias') {
    const breath = 0.5 + 0.5 * Math.sin(t * 2.6);
    operculumFlare = 0.25 + 0.75 * breath;
    jawOpenRad = 0.04 + 0.18 * breath;
  } else if (animation === 'girar') {
    spineYaw[1] += 0.22;
    spineYaw[2] += 0.26;
    tailYaw += 0.24;
    bodyRoll += 0.24;
  } else if (animation === 'ascender') {
    headPitch -= 0.22;
  } else if (animation === 'descender' || animation === 'sumergirse') {
    headPitch += 0.24;
  } else if (animation === 'explorar') {
    headYaw += Math.sin(t * 1.55) * 0.22;
    headPitch += Math.sin(t * 1.15) * 0.09;
  } else if (animation === 'esconderse') {
    headPitch += 0.08;
    operculumFlare *= 0.65;
  }

  // Behavior jaw accent (e.g. hunting shark/piranha)
  if (sp.hasTeeth && behaviorId === 'cazando' && animation !== 'abrir_boca') {
    jawOpenRad = Math.max(jawOpenRad, 0.16 + 0.14 * (0.5 + 0.5 * Math.sin(t * 3.2)));
  }

  return {
    locomotion: sp.locomotion,
    spineYaw,
    spinePitch,
    tailYaw,
    tailPitch,
    pectoralLeftFlap,
    pectoralRightFlap,
    pectoralSweep,
    dorsalWave,
    dorsalFlutter,
    mantaWingInner,
    mantaWingMid,
    mantaWingOuter,
    jawOpenRad: clamp(jawOpenRad, 0, 0.78),
    operculumFlare: clamp(operculumFlare, 0, 1),
    headYaw,
    headPitch,
    bodyRoll,
    bodyBobY,
    armAngles,
    armCurl,
    armSpread,
    octopusColorShift: clamp(octopusColorShift, 0, 1),
    bellPulse,
    bellScaleXZ,
    bellScaleY,
    tentacleSway,
    biolumPulse,
    blowholeSpray: clamp(blowholeSpray, 0, 1),
  };
}

/**
 * Returns the ideal native animation + subtle pitch/roll adjustments for existing
 * cross-species rigs (Axolotl, Aquatic Turtle, Crocodile, Duck) when driven by SwimmingEngine.
 */
export function evaluateCrossSpeciesAquaticDrive(
  species: AquaticCrossSpeciesId,
  timeSec: number,
  swimState: SwimmingStateSample
): {
  nativeAnimation: string;
  bodyPitchRad: number;
  bodyRollRad: number;
  bobY: number;
} {
  if (species === 'ajolote') {
    return {
      nativeAnimation: swimState.speed > 0.1 ? 'nado_basico' : 'mover_branquias',
      bodyPitchRad: clamp(swimState.pitchRad * 0.75, -0.35, 0.35),
      bodyRollRad: clamp(swimState.rollRad * 0.6, -0.25, 0.25),
      bobY: Math.sin(timeSec * 2.2) * 0.02,
    };
  }
  if (species === 'tortuga_acuatica') {
    return {
      nativeAnimation: 'nadar_basico',
      bodyPitchRad: clamp(swimState.pitchRad * 0.85, -0.45, 0.45),
      bodyRollRad: clamp(swimState.rollRad * 0.85, -0.35, 0.35),
      bobY: Math.sin(timeSec * 1.9) * 0.025,
    };
  }
  if (species === 'cocodrilo') {
    return {
      nativeAnimation: swimState.zone === 'fondo' ? 'caminar' : 'ondulacion_cola',
      bodyPitchRad: clamp(swimState.pitchRad * 0.55, -0.3, 0.3),
      bodyRollRad: clamp(swimState.rollRad * 0.4, -0.18, 0.18),
      bobY: Math.sin(timeSec * 1.6) * 0.015,
    };
  }
  // Pato floating on water surface
  return {
    nativeAnimation: 'flotar',
    bodyPitchRad: Math.sin(timeSec * 2.1) * 0.04,
    bodyRollRad: Math.cos(timeSec * 1.7) * 0.045,
    bobY: Math.sin(timeSec * 2.4) * 0.015,
  };
}
