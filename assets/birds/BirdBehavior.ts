import type { BirdBehaviorId } from './BirdConfig';

export interface BirdBehaviorMeta {
  id: BirdBehaviorId;
  label: string;
  description: string;
}

export const BIRD_BEHAVIORS: readonly BirdBehaviorMeta[] = [
  {
    id: 'relajado',
    label: 'Relajado',
    description: 'Postura equilibrada, alas reposadas y respiración serena.',
  },
  {
    id: 'curioso',
    label: 'Curioso',
    description: 'Cabeza ladeada, cuello ligeramente adelantado y mirada atenta.',
  },
  {
    id: 'alerta',
    label: 'Alerta',
    description: 'Cuerpo erguido, cuello estirado, ojos bien abiertos y vigilancia activa.',
  },
  {
    id: 'asustado',
    label: 'Asustado',
    description: 'Cuerpo agachado, plumaje erizado, alas entreabiertas y respiración agitada.',
  },
  {
    id: 'defensivo',
    label: 'Defensivo',
    description: 'Postura baja hacia adelante, alas desplegadas, cola abierta y pico amenazante.',
  },
  {
    id: 'somnoliento',
    label: 'Somnoliento',
    description: 'Cuerpo recogido, cuello retraído, párpados semicerrados y cola caída.',
  },
];

export interface BirdBehaviorPoseOffsets {
  crouchFrac: number; // + bends legs / lowers body; - stands taller
  torsoPitch: number; // + pitches breast forward/down; - stands more upright
  neckPitch: number;
  neckStretch: number; // + elongates neck, - tucks neck
  headPitch: number;
  headRoll: number;
  headYawScan: number; // amplitude of scanning look
  wingSpreadAdd: number; // 0..1 additive wing opening
  wingLiftAdd: number; // shoulder elevation
  tailLift: number; // + raises tail, - droops tail
  tailFanScale: number; // 1 = normal, >1 fanned out
  plumagePuff: number; // 0..0.22 puffed feathers scale
  beakOpenAdd: number; // 0..1 defensive hiss/warning beak opening
  eyeOpenScale: number; // 0.25..1.25 eyelid opening
  breathRateMult: number;
  earTuftPerk: number; // for owl ear tufts / comb perk
}

export function createNeutralBirdBehaviorOffsets(): BirdBehaviorPoseOffsets {
  return {
    crouchFrac: 0,
    torsoPitch: 0,
    neckPitch: 0,
    neckStretch: 0,
    headPitch: 0,
    headRoll: 0,
    headYawScan: 0.08,
    wingSpreadAdd: 0,
    wingLiftAdd: 0,
    tailLift: 0,
    tailFanScale: 1,
    plumagePuff: 0,
    beakOpenAdd: 0,
    eyeOpenScale: 1,
    breathRateMult: 1,
    earTuftPerk: 0,
  };
}

export function evaluateBirdBehaviorPose(
  behavior: BirdBehaviorId,
  timeSec: number
): BirdBehaviorPoseOffsets {
  switch (behavior) {
    case 'curioso':
      return {
        crouchFrac: 0.02,
        torsoPitch: 0.08,
        neckPitch: 0.14,
        neckStretch: 0.08,
        headPitch: -0.06,
        headRoll: 0.28 * Math.sin(timeSec * 0.9 + 0.4),
        headYawScan: 0.34,
        wingSpreadAdd: 0.04,
        wingLiftAdd: 0.03,
        tailLift: 0.10,
        tailFanScale: 1.05,
        plumagePuff: 0.02,
        beakOpenAdd: 0,
        eyeOpenScale: 1.12,
        breathRateMult: 1.15,
        earTuftPerk: 0.25,
      };
    case 'alerta':
      return {
        crouchFrac: -0.10,
        torsoPitch: -0.16,
        neckPitch: -0.18,
        neckStretch: 0.20,
        headPitch: -0.04,
        headRoll: 0.05 * Math.sin(timeSec * 2.1),
        headYawScan: 0.52,
        wingSpreadAdd: 0.08,
        wingLiftAdd: 0.08,
        tailLift: 0.16,
        tailFanScale: 1.08,
        plumagePuff: -0.04, // sleek tight feathers when alert
        beakOpenAdd: 0.04,
        eyeOpenScale: 1.24,
        breathRateMult: 1.35,
        earTuftPerk: 0.55,
      };
    case 'asustado':
      return {
        crouchFrac: 0.22,
        torsoPitch: 0.16,
        neckPitch: -0.08,
        neckStretch: -0.10,
        headPitch: 0.08,
        headRoll: 0.10 * Math.sin(timeSec * 5.2),
        headYawScan: 0.45,
        wingSpreadAdd: 0.34,
        wingLiftAdd: 0.24,
        tailLift: -0.16,
        tailFanScale: 1.25,
        plumagePuff: 0.12,
        beakOpenAdd: 0.22,
        eyeOpenScale: 1.28,
        breathRateMult: 2.1,
        earTuftPerk: -0.35,
      };
    case 'defensivo':
      return {
        crouchFrac: 0.16,
        torsoPitch: 0.28,
        neckPitch: 0.22,
        neckStretch: 0.12,
        headPitch: -0.18,
        headRoll: 0,
        headYawScan: 0.16,
        wingSpreadAdd: 0.68,
        wingLiftAdd: 0.45,
        tailLift: 0.30,
        tailFanScale: 1.42,
        plumagePuff: 0.16,
        beakOpenAdd: 0.58 + 0.12 * Math.sin(timeSec * 6.0),
        eyeOpenScale: 0.78, // intense narrowed stare
        breathRateMult: 1.75,
        earTuftPerk: -0.45,
      };
    case 'somnoliento':
      return {
        crouchFrac: 0.24,
        torsoPitch: 0.06,
        neckPitch: 0.14,
        neckStretch: -0.22,
        headPitch: 0.18,
        headRoll: 0.08 * Math.sin(timeSec * 0.5),
        headYawScan: 0.03,
        wingSpreadAdd: 0,
        wingLiftAdd: -0.04,
        tailLift: -0.18,
        tailFanScale: 0.92,
        plumagePuff: 0.10, // cozy fluffed sleeping plumage
        beakOpenAdd: 0,
        eyeOpenScale: 0.32,
        breathRateMult: 0.62,
        earTuftPerk: -0.25,
      };
    case 'relajado':
    default:
      return createNeutralBirdBehaviorOffsets();
  }
}

export function lerpBirdBehaviorOffsets(
  target: BirdBehaviorPoseOffsets,
  desired: BirdBehaviorPoseOffsets,
  alpha: number
): void {
  target.crouchFrac += (desired.crouchFrac - target.crouchFrac) * alpha;
  target.torsoPitch += (desired.torsoPitch - target.torsoPitch) * alpha;
  target.neckPitch += (desired.neckPitch - target.neckPitch) * alpha;
  target.neckStretch += (desired.neckStretch - target.neckStretch) * alpha;
  target.headPitch += (desired.headPitch - target.headPitch) * alpha;
  target.headRoll += (desired.headRoll - target.headRoll) * alpha;
  target.headYawScan += (desired.headYawScan - target.headYawScan) * alpha;
  target.wingSpreadAdd += (desired.wingSpreadAdd - target.wingSpreadAdd) * alpha;
  target.wingLiftAdd += (desired.wingLiftAdd - target.wingLiftAdd) * alpha;
  target.tailLift += (desired.tailLift - target.tailLift) * alpha;
  target.tailFanScale += (desired.tailFanScale - target.tailFanScale) * alpha;
  target.plumagePuff += (desired.plumagePuff - target.plumagePuff) * alpha;
  target.beakOpenAdd += (desired.beakOpenAdd - target.beakOpenAdd) * alpha;
  target.eyeOpenScale += (desired.eyeOpenScale - target.eyeOpenScale) * alpha;
  target.breathRateMult += (desired.breathRateMult - target.breathRateMult) * alpha;
  target.earTuftPerk += (desired.earTuftPerk - target.earTuftPerk) * alpha;
}
