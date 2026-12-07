import { findBirdSpecies } from './BirdCatalog';
import type {
  BirdAnimationId,
  BirdPerchSurface,
  BirdSpeciesId,
  BirdWingPoseId,
} from './BirdConfig';
import type { BirdBehaviorPoseOffsets } from './BirdBehavior';

export interface BirdAnimationMeta {
  id: BirdAnimationId;
  label: string;
  group: 'terrestre' | 'especifica';
  description: string;
}

export const BIRD_ANIMATION_META: Record<BirdAnimationId, BirdAnimationMeta> = {
  reposo: { id: 'reposo', label: 'Reposo', group: 'terrestre', description: 'Postura natural equilibrada con respiración y parpadeo.' },
  respiracion: { id: 'respiracion', label: 'Respiración', group: 'terrestre', description: 'Expansión rítmica y tranquila del pecho.' },
  parpadeo: { id: 'parpadeo', label: 'Parpadeo', group: 'terrestre', description: 'Parpadeo frecuente y natural de párpados.' },
  caminar: { id: 'caminar', label: 'Caminar', group: 'terrestre', description: 'Paso bípedo alternado con balanceo corporal.' },
  correr: { id: 'correr', label: 'Correr', group: 'terrestre', description: 'Zancada rápida hacia adelante con alas estabilizadoras.' },
  picotear: { id: 'picotear', label: 'Picotear', group: 'terrestre', description: 'Descenso ágil del cuello y golpes precisos del pico.' },
  comer: { id: 'comer', label: 'Comer', group: 'terrestre', description: 'Picoteo de alimento seguido de levantamiento para tragar.' },
  beber: { id: 'beber', label: 'Beber agua', group: 'terrestre', description: 'Inclina el pico hacia el agua y eleva la cabeza al beber.' },
  dormir: { id: 'dormir', label: 'Dormir', group: 'terrestre', description: 'Cuerpo recogido, cabeza acurrucada y ojos cerrados.' },
  acicalar: { id: 'acicalar', label: 'Acicalar plumaje', group: 'terrestre', description: 'Gira el pico hacia el ala y pecho para ordenar plumas.' },
  sacudir: { id: 'sacudir', label: 'Sacudir cuerpo', group: 'terrestre', description: 'Sacudida enérgica de torso, alas y cola para esponjar plumas.' },
  estirar_alas: { id: 'estirar_alas', label: 'Estirar alas', group: 'terrestre', description: 'Despliegue amplio de alas y abanico de plumas primarias.' },
  girar_cabeza: { id: 'girar_cabeza', label: 'Girar cabeza', group: 'terrestre', description: 'Observación curiosa a ambos lados dentro de límites naturales.' },
  posarse_rama: { id: 'posarse_rama', label: 'Posarse en rama', group: 'terrestre', description: 'Agarre firme de dedos y garras sobre rama con balanceo suave.' },
  abrir_pico: { id: 'abrir_pico', label: 'Abrir y cerrar pico', group: 'terrestre', description: 'Articulación limpia de mandíbula superior e inferior.' },
  vocalizar: { id: 'vocalizar', label: 'Vocalizar', group: 'terrestre', description: 'Canto o llamado rítmico con pecho erguido y apertura del pico.' },
  // Gallinas y gallos
  escarbar: { id: 'escarbar', label: 'Escarbar suelo', group: 'especifica', description: 'Rascado alternado hacia atrás con las patas buscando semillas.' },
  buscar_alimento: { id: 'buscar_alimento', label: 'Buscar alimento', group: 'especifica', description: 'Avance pausado explorando el suelo con picoteos breves.' },
  cacarear_cantar: { id: 'cacarear_cantar', label: 'Cacarear / cantar', group: 'especifica', description: 'Estira el cuello al cielo, infla el pecho y canta con fuerza.' },
  acomodar_plumaje: { id: 'acomodar_plumaje', label: 'Acomodar plumaje', group: 'especifica', description: 'Esponja y acomoda suavemente las alas y plumas dorsales.' },
  // Loros y guacamayas
  inclinar_cabeza: { id: 'inclinar_cabeza', label: 'Inclinar cabeza', group: 'especifica', description: 'Gesto curioso inclinando la cabeza lateralmente.' },
  trepar: { id: 'trepar', label: 'Trepar', group: 'especifica', description: 'Movimiento alternado de pico y patas cigodáctilas trepadoras.' },
  sujetar_alimento: { id: 'sujetar_alimento', label: 'Sujetar alimento con pata', group: 'especifica', description: 'Equilibrio en una pata mientras lleva alimento al pico con la otra.' },
  // Búhos
  girar_cabeza_buho: { id: 'girar_cabeza_buho', label: 'Giro amplio de búho', group: 'especifica', description: 'Rotación amplia de la cabeza (~125°) manteniendo el torso inmóvil.' },
  postura_alerta_buho: { id: 'postura_alerta_buho', label: 'Postura alerta búho', group: 'especifica', description: 'Silueta estilizada vertical con penachos erguidos y mirada fija.' },
  cerrar_ojos_lento: { id: 'cerrar_ojos_lento', label: 'Cerrar ojos lento', group: 'especifica', description: 'Cierre y apertura pausada de los grandes párpados de búho.' },
  // Palomas
  caminar_paloma: { id: 'caminar_paloma', label: 'Caminar con cabeceo', group: 'especifica', description: 'Paso urbano característico con balanceo rítmico de cabeza.' },
};

export function getCompatibleBirdAnimations(species: BirdSpeciesId): readonly BirdAnimationId[] {
  return findBirdSpecies(species).compatibleAnimations;
}

export function getSpecificBirdAnimations(species: BirdSpeciesId): readonly BirdAnimationId[] {
  return findBirdSpecies(species).specificAnimations;
}

export function getGeneralBirdAnimations(species: BirdSpeciesId): readonly BirdAnimationId[] {
  const sp = findBirdSpecies(species);
  return sp.compatibleAnimations.filter((id) => BIRD_ANIMATION_META[id].group === 'terrestre');
}

export function isBirdAnimationCompatible(species: BirdSpeciesId, anim: BirdAnimationId): boolean {
  return findBirdSpecies(species).compatibleAnimations.includes(anim);
}

export function resolveCompatibleBirdAnimation(
  species: BirdSpeciesId,
  anim: BirdAnimationId
): BirdAnimationId {
  return isBirdAnimationCompatible(species, anim) ? anim : 'reposo';
}

export interface BirdWingJointAngles {
  /** Folded = 0, Fully Extended = 1 */
  openness: number;
  shoulderYaw: number; // + sweeps back along torso when folded
  shoulderRoll: number; // + lifts wing up laterally
  shoulderPitch: number; // forward/back pitch during flap
  elbowBend: number; // bends forearm back when folded (0 = straight extended)
  wristBend: number; // folds hand/primaries cleanly against flank
  primaryFan: number; // 0 = tight blade, 1 = fanned primary flight feathers
}

export interface BirdLegPose {
  hipPitch: number;
  kneePitch: number;
  anklePitch: number;
  footLiftY: number;
  footForwardZ: number;
  toeGripCurl: number; // 0 = flat on ground, 1 = curled around branch/perch or holding food
  hipRoll: number;
}

export interface EvaluatedBirdPose {
  bodyOffsetY: number;
  bodyOffsetZ: number;
  bodyPitch: number;
  bodyRoll: number;
  bodyYaw: number;
  breathScale: number;
  plumagePuff: number;
  neckPitch: number;
  neckYaw: number;
  neckRoll: number;
  neckLengthScale: number;
  headPitch: number;
  headYaw: number;
  headRoll: number;
  upperBeakPitch: number; // negative tilts upper beak up slightly
  lowerBeakPitch: number; // positive opens lower beak down
  eyeOpenL: number; // 0 closed .. 1.25 wide
  eyeOpenR: number;
  earTuftPerk: number;
  tailPitch: number;
  tailYaw: number;
  tailFanScale: number;
  wingL: BirdWingJointAngles;
  wingR: BirdWingJointAngles;
  legL: BirdLegPose;
  legR: BirdLegPose;
  holdingFoodLeftFoot: boolean;
  isPerched: boolean;
}

function evaluateWingPoseBase(
  wingPose: BirdWingPoseId,
  timeSec: number,
  extraSpread: number,
  extraLift: number,
  sideSign: 1 | -1
): BirdWingJointAngles {
  let openness = 0;
  let shoulderYaw = 0;
  let shoulderRoll = 0;
  let shoulderPitch = 0;
  let elbowBend = 0;
  let wristBend = 0;
  let primaryFan = 0;

  switch (wingPose) {
    case 'plegadas': {
      // Snug folded resting wing tucked neatly against torso flank
      openness = Math.min(0.8, extraSpread);
      shoulderRoll = -0.06 + extraSpread * 0.55 + extraLift * 0.4;
      shoulderYaw = -0.18 + extraSpread * 0.25;
      shoulderPitch = 0.04;
      elbowBend = (1 - openness) * 1.15;
      wristBend = (1 - openness) * 1.05;
      primaryFan = extraSpread * 0.55;
      break;
    }
    case 'semiabiertas': {
      openness = Math.min(1, 0.54 + extraSpread * 0.35);
      shoulderRoll = 0.42 + extraLift * 0.35 + Math.sin(timeSec * 2.0) * 0.04;
      shoulderYaw = 0.05;
      shoulderPitch = -0.06;
      elbowBend = 0.44 * (1 - extraSpread * 0.4);
      wristBend = 0.34 * (1 - extraSpread * 0.4);
      primaryFan = 0.58;
      break;
    }
    case 'extendidas': {
      openness = 1.0;
      shoulderRoll = 0.20 + extraLift * 0.25 + Math.sin(timeSec * 1.4) * 0.03;
      shoulderYaw = 0.14;
      shoulderPitch = -0.04;
      elbowBend = 0.05;
      wristBend = 0.03;
      primaryFan = 1.0;
      break;
    }
    case 'aleteo': {
      const phase = timeSec * 10.5;
      const stroke = Math.sin(phase);
      const wristLag = Math.sin(phase - 0.85);
      openness = 0.94;
      shoulderRoll = 0.18 + stroke * 0.68;
      shoulderYaw = 0.08 + Math.cos(phase) * 0.16;
      shoulderPitch = -0.10 + stroke * 0.14;
      elbowBend = Math.max(0.03, 0.14 - stroke * 0.11);
      wristBend = Math.max(0.02, 0.16 - wristLag * 0.14);
      primaryFan = 0.84 + Math.max(0, -stroke) * 0.16;
      break;
    }
    case 'estiramiento': {
      const stretchCycle = 0.5 + 0.5 * Math.sin(timeSec * 1.45 - Math.PI * 0.5);
      const isActiveWing = sideSign > 0 ? stretchCycle : stretchCycle * 0.32;
      openness = Math.max(extraSpread, isActiveWing);
      shoulderRoll = -0.04 + isActiveWing * 0.32;
      shoulderYaw = -0.18 - isActiveWing * 0.35;
      shoulderPitch = isActiveWing * 0.28;
      elbowBend = (1 - openness) * 1.1;
      wristBend = (1 - openness) * 1.0;
      primaryFan = openness * 0.95;
      break;
    }
  }

  return {
    openness,
    shoulderYaw,
    shoulderRoll,
    shoulderPitch,
    elbowBend,
    wristBend,
    primaryFan,
  };
}

function evaluateAutoBlink(timeSec: number, freqMult = 1): number {
  const period = 4.2 / Math.max(0.4, freqMult);
  const local = (((timeSec + 0.7) % period) + period) % period;
  const start = period - 0.19;
  if (local < start) return 0;
  return Math.sin(((local - start) / 0.19) * Math.PI);
}

export function evaluateBirdPose(
  speciesId: BirdSpeciesId,
  animation: BirdAnimationId,
  wingPose: BirdWingPoseId,
  behaviorOffsets: BirdBehaviorPoseOffsets,
  perchSurface: BirdPerchSurface,
  timeSec: number
): EvaluatedBirdPose {
  const sp = findBirdSpecies(speciesId);
  const activeAnim = resolveCompatibleBirdAnimation(speciesId, animation);
  const isPerched =
    perchSurface === 'rama' || perchSurface === 'percha' || activeAnim === 'posarse_rama';

  const breathFreq = (sp.archetype === 'hummingbird' ? 5.2 : 2.3) * behaviorOffsets.breathRateMult;
  const breathWave = Math.sin(timeSec * breathFreq);
  const blink = evaluateAutoBlink(timeSec, activeAnim === 'parpadeo' ? 2.8 : 1.0);

  // Base wing state (can be overridden by animations like estirar_alas / sacudir / correr)
  const effectiveWingPose: BirdWingPoseId =
    activeAnim === 'estirar_alas'
      ? 'estiramiento'
      : wingPose;

  const wingL = evaluateWingPoseBase(
    effectiveWingPose,
    timeSec,
    behaviorOffsets.wingSpreadAdd,
    behaviorOffsets.wingLiftAdd,
    1
  );
  const wingR = evaluateWingPoseBase(
    effectiveWingPose,
    timeSec,
    behaviorOffsets.wingSpreadAdd,
    behaviorOffsets.wingLiftAdd,
    -1
  );

  const baseToeGrip = isPerched ? 0.92 : 0.0;

  const pose: EvaluatedBirdPose = {
    bodyOffsetY: -behaviorOffsets.crouchFrac * 0.08 + breathWave * 0.004,
    bodyOffsetZ: 0,
    bodyPitch: behaviorOffsets.torsoPitch + breathWave * 0.015,
    bodyRoll: 0,
    bodyYaw: 0,
    breathScale: 1 + breathWave * 0.022,
    plumagePuff: behaviorOffsets.plumagePuff,
    neckPitch: behaviorOffsets.neckPitch - breathWave * 0.014,
    neckYaw: Math.sin(timeSec * 0.85) * behaviorOffsets.headYawScan * 0.45,
    neckRoll: 0,
    neckLengthScale: 1 + behaviorOffsets.neckStretch,
    headPitch: behaviorOffsets.headPitch,
    headYaw: Math.sin(timeSec * 1.15 + 0.6) * behaviorOffsets.headYawScan * 0.55,
    headRoll: behaviorOffsets.headRoll,
    upperBeakPitch: -behaviorOffsets.beakOpenAdd * 0.10,
    lowerBeakPitch: behaviorOffsets.beakOpenAdd * 0.42,
    eyeOpenL: Math.max(0.02, behaviorOffsets.eyeOpenScale * (1 - blink)),
    eyeOpenR: Math.max(0.02, behaviorOffsets.eyeOpenScale * (1 - blink)),
    earTuftPerk: behaviorOffsets.earTuftPerk,
    tailPitch: behaviorOffsets.tailLift + breathWave * 0.025,
    tailYaw: 0,
    tailFanScale: behaviorOffsets.tailFanScale,
    wingL,
    wingR,
    legL: {
      hipPitch: 0,
      kneePitch: behaviorOffsets.crouchFrac * 0.35,
      anklePitch: -behaviorOffsets.crouchFrac * 0.35,
      footLiftY: 0,
      footForwardZ: 0,
      toeGripCurl: baseToeGrip,
      hipRoll: 0,
    },
    legR: {
      hipPitch: 0,
      kneePitch: behaviorOffsets.crouchFrac * 0.35,
      anklePitch: -behaviorOffsets.crouchFrac * 0.35,
      footLiftY: 0,
      footForwardZ: 0,
      toeGripCurl: baseToeGrip,
      hipRoll: 0,
    },
    holdingFoodLeftFoot: false,
    isPerched,
  };

  switch (activeAnim) {
    case 'reposo':
      break;

    case 'respiracion': {
      const deep = Math.sin(timeSec * 2.0);
      pose.breathScale = 1 + deep * 0.055;
      pose.bodyOffsetY += deep * 0.008;
      pose.tailPitch += deep * 0.05;
      pose.neckPitch -= deep * 0.04;
      break;
    }

    case 'parpadeo': {
      const freqBlink = evaluateAutoBlink(timeSec, 3.2);
      pose.eyeOpenL = Math.max(0.02, behaviorOffsets.eyeOpenScale * (1 - freqBlink));
      pose.eyeOpenR = pose.eyeOpenL;
      break;
    }

    case 'caminar':
    case 'caminar_paloma': {
      const isPigeonWalk = activeAnim === 'caminar_paloma';
      const w = timeSec * (sp.archetype === 'chick' ? 7.4 : sp.archetype === 'waterfowl' ? 4.8 : 5.4);
      const sL = Math.sin(w);
      const sR = Math.sin(w + Math.PI);
      const liftL = Math.max(0, Math.cos(w));
      const liftR = Math.max(0, Math.cos(w + Math.PI));

      pose.legL.footForwardZ = sL * 0.38;
      pose.legL.footLiftY = liftL * 0.24;
      pose.legL.hipPitch = -sL * 0.36;
      pose.legL.toeGripCurl = liftL * 0.35;

      pose.legR.footForwardZ = sR * 0.38;
      pose.legR.footLiftY = liftR * 0.24;
      pose.legR.hipPitch = -sR * 0.36;
      pose.legR.toeGripCurl = liftR * 0.35;

      pose.bodyOffsetY += Math.abs(Math.sin(w)) * 0.015;
      pose.bodyRoll = Math.sin(w) * (sp.archetype === 'waterfowl' ? 0.11 : 0.055);
      pose.bodyPitch += 0.05;
      pose.tailPitch += Math.sin(w * 2) * 0.05;

      // Iconic pigeon head-bobbing synchronized with every footstep!
      if (isPigeonWalk || sp.archetype === 'pigeon' || sp.archetype === 'galliform') {
        const bob = Math.sin(w * 2);
        const amp = isPigeonWalk ? 1.0 : 0.42;
        pose.neckPitch += bob * 0.26 * amp;
        pose.headPitch -= bob * 0.22 * amp;
        pose.bodyOffsetZ += bob * 0.012 * amp;
      }
      break;
    }

    case 'correr': {
      const w = timeSec * (sp.archetype === 'chick' ? 11.5 : 9.2);
      const sL = Math.sin(w);
      const sR = Math.sin(w + Math.PI);
      const liftL = Math.max(0, Math.cos(w));
      const liftR = Math.max(0, Math.cos(w + Math.PI));

      pose.legL.footForwardZ = sL * 0.62;
      pose.legL.footLiftY = liftL * 0.36;
      pose.legL.hipPitch = -sL * 0.56;
      pose.legL.toeGripCurl = liftL * 0.42;

      pose.legR.footForwardZ = sR * 0.62;
      pose.legR.footLiftY = liftR * 0.36;
      pose.legR.hipPitch = -sR * 0.56;
      pose.legR.toeGripCurl = liftR * 0.42;

      pose.bodyPitch += 0.26;
      pose.bodyOffsetY += Math.abs(Math.sin(w)) * 0.025 - 0.02;
      pose.bodyRoll = Math.sin(w) * 0.09;
      pose.neckPitch += 0.16;
      pose.headPitch -= 0.20;
      pose.tailPitch -= 0.12;
      // Stabilizing semi-open wings while sprinting
      pose.wingL.openness = Math.max(pose.wingL.openness, 0.42);
      pose.wingL.shoulderRoll = Math.max(pose.wingL.shoulderRoll, 0.36 + Math.sin(w) * 0.12);
      pose.wingL.elbowBend = Math.min(pose.wingL.elbowBend, 0.52);
      pose.wingR.openness = Math.max(pose.wingR.openness, 0.42);
      pose.wingR.shoulderRoll = Math.max(pose.wingR.shoulderRoll, 0.36 - Math.sin(w) * 0.12);
      pose.wingR.elbowBend = Math.min(pose.wingR.elbowBend, 0.52);
      break;
    }

    case 'picotear': {
      const cycle = (timeSec * 1.45) % 1;
      const peckPulse =
        cycle < 0.24
          ? Math.sin((cycle / 0.24) * Math.PI)
          : cycle > 0.32 && cycle < 0.52
            ? Math.sin(((cycle - 0.32) / 0.20) * Math.PI) * 0.92
            : 0;
      pose.bodyPitch += 0.46 * peckPulse;
      pose.bodyOffsetY -= 0.03 * peckPulse;
      pose.neckPitch += 0.62 * peckPulse;
      pose.headPitch += 0.45 * peckPulse;
      pose.tailPitch += 0.26 * peckPulse;
      pose.lowerBeakPitch += 0.24 * peckPulse;
      break;
    }

    case 'comer': {
      const cycle = (timeSec * 0.85) % 1;
      if (cycle < 0.55) {
        const sub = Math.sin((cycle / 0.55) * Math.PI * 2);
        const down = Math.max(0, sub);
        pose.bodyPitch += 0.42 * down;
        pose.neckPitch += 0.58 * down;
        pose.headPitch += 0.38 * down;
        pose.tailPitch += 0.22 * down;
        pose.lowerBeakPitch += 0.30 * down;
      } else {
        // Lift head slightly to swallow
        const swallow = Math.sin(((cycle - 0.55) / 0.45) * Math.PI);
        pose.neckPitch -= 0.20 * swallow;
        pose.headPitch -= 0.18 * swallow;
        pose.lowerBeakPitch += 0.14 * Math.abs(Math.sin(timeSec * 9));
      }
      break;
    }

    case 'beber': {
      const cycle = (timeSec * 0.62) % 1;
      if (cycle < 0.45) {
        const dip = Math.sin((cycle / 0.45) * Math.PI);
        pose.bodyPitch += 0.36 * dip;
        pose.neckPitch += 0.58 * dip;
        pose.headPitch += 0.34 * dip;
        pose.lowerBeakPitch += 0.18 * dip;
      } else {
        // Tilt head skyward to let water run down throat (real bird drinking!)
        const tiltUp = Math.sin(((cycle - 0.45) / 0.55) * Math.PI);
        pose.bodyPitch -= 0.10 * tiltUp;
        pose.neckPitch -= 0.34 * tiltUp;
        pose.headPitch -= 0.48 * tiltUp;
        pose.lowerBeakPitch += 0.16 * Math.abs(Math.sin(timeSec * 7.5)) * tiltUp;
      }
      break;
    }

    case 'dormir': {
      const slowBreath = Math.sin(timeSec * 1.2);
      pose.bodyOffsetY -= 0.08;
      pose.bodyPitch += 0.06;
      pose.legL.kneePitch += 0.45;
      pose.legR.kneePitch += 0.45;
      pose.neckLengthScale *= 0.72;
      pose.neckPitch += 0.24;
      pose.neckYaw = 0.52; // tucked neatly toward shoulder/back
      pose.headYaw = 0.56;
      pose.headPitch = 0.24;
      pose.eyeOpenL = 0.02;
      pose.eyeOpenR = 0.02;
      pose.plumagePuff = Math.max(pose.plumagePuff, 0.14);
      pose.breathScale = 1 + slowBreath * 0.032;
      pose.tailPitch -= 0.22;
      break;
    }

    case 'acicalar':
    case 'acomodar_plumaje': {
      const phase = timeSec * 2.2;
      const side = Math.sin(timeSec * 0.55) >= 0 ? 1 : -1;
      const nibble = Math.sin(phase * 2.2) * 0.5 + 0.5;
      pose.neckYaw = side * 0.72;
      pose.headYaw = side * 0.42;
      pose.neckPitch += 0.38;
      pose.headPitch += 0.28 + nibble * 0.12;
      pose.lowerBeakPitch += 0.24 * nibble;
      pose.plumagePuff = Math.max(pose.plumagePuff, 0.12);
      if (side > 0) {
        pose.wingL.shoulderRoll += 0.16 + nibble * 0.08;
        pose.wingL.openness = Math.max(pose.wingL.openness, 0.18);
      } else {
        pose.wingR.shoulderRoll += 0.16 + nibble * 0.08;
        pose.wingR.openness = Math.max(pose.wingR.openness, 0.18);
      }
      break;
    }

    case 'sacudir': {
      const cycle = (timeSec * 0.9) % 1;
      const burst = cycle < 0.55 ? Math.sin((cycle / 0.55) * Math.PI) : 0;
      const shake = Math.sin(timeSec * 28) * burst;
      pose.bodyRoll = shake * 0.24;
      pose.bodyYaw = shake * 0.12;
      pose.headRoll = -shake * 0.34;
      pose.tailYaw = shake * 0.35;
      pose.plumagePuff = Math.max(pose.plumagePuff, 0.18 * burst);
      pose.wingL.shoulderRoll += burst * 0.36 + shake * 0.15;
      pose.wingR.shoulderRoll += burst * 0.36 - shake * 0.15;
      pose.wingL.openness = Math.max(pose.wingL.openness, burst * 0.38);
      pose.wingR.openness = Math.max(pose.wingR.openness, burst * 0.38);
      break;
    }

    case 'estirar_alas': {
      const wave = 0.5 + 0.5 * Math.sin(timeSec * 1.45 - Math.PI * 0.5);
      pose.bodyPitch += 0.14 * wave;
      pose.tailPitch += 0.18 * wave;
      pose.tailFanScale = Math.max(pose.tailFanScale, 1 + 0.26 * wave);
      pose.legL.hipPitch += 0.22 * wave;
      pose.legL.footForwardZ -= 0.25 * wave;
      break;
    }

    case 'girar_cabeza': {
      const maxYaw = Math.min(1.05, sp.maxHeadYawRad);
      const sweep = Math.sin(timeSec * 1.25);
      pose.neckYaw = sweep * maxYaw * 0.42;
      pose.headYaw = sweep * maxYaw * 0.58;
      pose.headRoll = Math.sin(timeSec * 1.25 + 0.5) * 0.18;
      pose.headPitch = Math.sin(timeSec * 2.5) * 0.08;
      break;
    }

    case 'posarse_rama': {
      const sway = Math.sin(timeSec * 1.4);
      pose.bodyOffsetY -= 0.015;
      pose.bodyPitch += 0.04 + sway * 0.03;
      pose.tailPitch -= 0.14 + sway * 0.07;
      pose.legL.toeGripCurl = 0.96;
      pose.legR.toeGripCurl = 0.96;
      pose.legL.kneePitch += 0.14;
      pose.legR.kneePitch += 0.14;
      pose.headYaw = Math.sin(timeSec * 0.95) * 0.32;
      break;
    }

    case 'abrir_pico': {
      const open = 0.5 + 0.5 * Math.sin(timeSec * 3.4);
      pose.upperBeakPitch = -0.14 * open;
      pose.lowerBeakPitch = 0.56 * open;
      break;
    }

    case 'vocalizar': {
      const phrase = 0.5 + 0.5 * Math.sin(timeSec * 2.1);
      const syllable = 0.5 + 0.5 * Math.sin(timeSec * 11.5);
      const open = phrase * (0.38 + 0.62 * syllable);
      pose.bodyPitch -= 0.12 * phrase;
      pose.neckPitch -= 0.24 * phrase;
      pose.neckLengthScale *= 1 + 0.10 * phrase;
      pose.headPitch -= 0.20 * phrase;
      pose.upperBeakPitch = -0.15 * open;
      pose.lowerBeakPitch = 0.64 * open;
      pose.breathScale = 1 + 0.06 * phrase;
      pose.tailPitch += 0.14 * syllable * phrase;
      break;
    }

    // ── GALLINAS & GALLOS ──────────────────────────────────────────────────
    case 'escarbar': {
      const cycle = (timeSec * 1.25) % 1;
      const isLeft = Math.floor(timeSec * 1.25) % 2 === 0;
      const kick = Math.sin(cycle * Math.PI);
      const rake = Math.sin(cycle * Math.PI * 2);
      if (isLeft) {
        pose.legL.footLiftY = Math.max(0, kick) * 0.22;
        pose.legL.footForwardZ = -rake * 0.44;
        pose.legL.hipPitch = rake * 0.45;
        pose.bodyRoll = -0.10 * kick;
      } else {
        pose.legR.footLiftY = Math.max(0, kick) * 0.22;
        pose.legR.footForwardZ = -rake * 0.44;
        pose.legR.hipPitch = rake * 0.45;
        pose.bodyRoll = 0.10 * kick;
      }
      pose.bodyPitch += 0.28 * kick;
      pose.neckPitch += 0.36 * kick;
      pose.headPitch += 0.28 * kick;
      break;
    }

    case 'buscar_alimento': {
      const stepPhase = timeSec * 4.2;
      const peckCycle = (timeSec * 0.75) % 1;
      const isPecking = peckCycle > 0.62;
      if (!isPecking) {
        const sL = Math.sin(stepPhase);
        const sR = Math.sin(stepPhase + Math.PI);
        pose.legL.footForwardZ = sL * 0.30;
        pose.legL.footLiftY = Math.max(0, Math.cos(stepPhase)) * 0.18;
        pose.legR.footForwardZ = sR * 0.30;
        pose.legR.footLiftY = Math.max(0, Math.cos(stepPhase + Math.PI)) * 0.18;
        pose.neckYaw = Math.sin(timeSec * 3.2) * 0.34;
        pose.headPitch = 0.24;
      } else {
        const p = Math.sin(((peckCycle - 0.62) / 0.38) * Math.PI * 2);
        const down = Math.max(0, p);
        pose.bodyPitch += 0.42 * down;
        pose.neckPitch += 0.56 * down;
        pose.headPitch += 0.38 * down;
        pose.lowerBeakPitch += 0.26 * down;
      }
      break;
    }

    case 'cacarear_cantar': {
      // Proud rooster crowing / hen clucking!
      const crowPhase = (timeSec * 0.45) % 1;
      const crowIntensity =
        crowPhase < 0.72 ? Math.sin((crowPhase / 0.72) * Math.PI) : 0;
      const vibrato = 0.72 + 0.28 * Math.sin(timeSec * 14);
      pose.bodyPitch -= 0.12 * crowIntensity;
      pose.neckLengthScale *= 1 + 0.18 * crowIntensity;
      pose.neckPitch -= 0.26 * crowIntensity;
      pose.headPitch -= 0.14 * crowIntensity;
      pose.upperBeakPitch = -0.18 * crowIntensity;
      pose.lowerBeakPitch = 0.72 * crowIntensity * vibrato;
      pose.breathScale = 1 + 0.09 * crowIntensity;
      pose.tailPitch += 0.24 * crowIntensity;
      pose.tailFanScale = Math.max(pose.tailFanScale, 1 + 0.20 * crowIntensity);
      // Slight proud wing flap at start of crow
      const flapBurst = crowPhase < 0.26 ? Math.sin((crowPhase / 0.26) * Math.PI) : 0;
      pose.wingL.openness = Math.max(pose.wingL.openness, flapBurst * 0.48);
      pose.wingL.shoulderRoll += flapBurst * 0.46;
      pose.wingR.openness = Math.max(pose.wingR.openness, flapBurst * 0.48);
      pose.wingR.shoulderRoll += flapBurst * 0.46;
      break;
    }

    // ── LOROS Y GUACAMAYAS ─────────────────────────────────────────────────
    case 'inclinar_cabeza': {
      const tilt = Math.sin(timeSec * 1.15);
      pose.headRoll = tilt * 0.58;
      pose.headYaw = Math.sin(timeSec * 0.75) * 0.38;
      pose.neckPitch += 0.10;
      pose.eyeOpenL = 1.15;
      pose.eyeOpenR = 1.15;
      break;
    }

    case 'trepar': {
      const w = timeSec * 3.8;
      const step = Math.sin(w);
      const biteReach = 0.5 + 0.5 * Math.cos(w);
      pose.bodyPitch -= 0.28;
      pose.bodyOffsetY += Math.sin(w * 2) * 0.025;
      pose.neckPitch += 0.28 * biteReach;
      pose.headPitch += 0.22 * biteReach;
      pose.lowerBeakPitch = 0.32 * biteReach;
      pose.legL.footLiftY = Math.max(0, step) * 0.42;
      pose.legL.footForwardZ = Math.max(0, step) * 0.24;
      pose.legL.toeGripCurl = 0.85;
      pose.legR.footLiftY = Math.max(0, -step) * 0.42;
      pose.legR.footForwardZ = Math.max(0, -step) * 0.24;
      pose.legR.toeGripCurl = 0.85;
      pose.tailPitch -= 0.20; // tail acts as climbing prop
      break;
    }

    case 'sujetar_alimento': {
      // Parrot balances firmly on right foot while lifting left zygodactyl foot holding a seed/fruit to beak!
      const nibble = 0.5 + 0.5 * Math.sin(timeSec * 5.2);
      pose.holdingFoodLeftFoot = true;
      pose.bodyRoll = -0.10; // shift balance slightly over right standing foot
      pose.bodyPitch += 0.14;
      pose.neckPitch += 0.34;
      pose.neckYaw = 0.14;
      pose.headPitch += 0.30 + nibble * 0.09;
      pose.headRoll = -0.14;
      pose.lowerBeakPitch = 0.14 + nibble * 0.34;
      pose.upperBeakPitch = -0.05 * nibble;

      // Left leg raised cleanly toward beak with toes gripping the food prop
      pose.legL.footLiftY = 0.78;
      pose.legL.footForwardZ = 0.48;
      pose.legL.hipPitch = -0.85;
      pose.legL.hipRoll = -0.18;
      pose.legL.toeGripCurl = 1.0;

      // Right leg plants firmly
      pose.legR.toeGripCurl = isPerched ? 0.98 : 0.15;
      break;
    }

    // ── BÚHOS ──────────────────────────────────────────────────────────────
    case 'girar_cabeza_buho': {
      // Smooth wide anatomical owl head swivel (~125° each direction) while torso remains rock-steady!
      const wave = Math.sin(timeSec * 0.85);
      const shaped = Math.sign(wave) * Math.pow(Math.abs(wave), 0.78);
      const totalYaw = shaped * Math.min(2.2, sp.maxHeadYawRad);
      pose.neckYaw = totalYaw * 0.38;
      pose.headYaw = totalYaw * 0.62;
      pose.headRoll = -shaped * 0.14;
      pose.eyeOpenL = 1.15;
      pose.eyeOpenR = 1.15;
      pose.earTuftPerk = 0.35;
      break;
    }

    case 'postura_alerta_buho': {
      pose.bodyOffsetY += 0.03;
      pose.bodyPitch -= 0.18;
      pose.neckLengthScale *= 1.18;
      pose.plumagePuff = -0.08; // sleek vertical camouflage silhouette
      pose.earTuftPerk = 0.85;
      pose.eyeOpenL = 1.25;
      pose.eyeOpenR = 1.25;
      pose.headYaw = Math.sin(timeSec * 1.1) * 0.48;
      break;
    }

    case 'cerrar_ojos_lento': {
      const slowLid = 0.5 + 0.5 * Math.cos(timeSec * 1.1);
      const smooth = slowLid * slowLid * (3 - 2 * slowLid);
      pose.eyeOpenL = 0.04 + smooth * 0.96;
      pose.eyeOpenR = pose.eyeOpenL;
      pose.breathScale = 1 + Math.sin(timeSec * 1.4) * 0.03;
      pose.earTuftPerk = -0.15 + smooth * 0.25;
      break;
    }
  }

  // Clamp head+neck yaw safely within species anatomical limits
  const totalYaw = pose.neckYaw + pose.headYaw;
  if (Math.abs(totalYaw) > sp.maxHeadYawRad) {
    const scale = sp.maxHeadYawRad / Math.abs(totalYaw);
    pose.neckYaw *= scale;
    pose.headYaw *= scale;
  }

  return pose;
}
