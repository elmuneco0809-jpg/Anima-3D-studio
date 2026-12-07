import type { AnimalBehaviorId, AnimalRigFamily } from './animalConfig';

export interface AnimalBehaviorDefinition {
  id: AnimalBehaviorId;
  label: string;
  shortLabel: string;
  description: string;
}

/**
 * Naturalistic body-language offsets applied additively onto the animal's skeleton.
 * Zero exaggerated human facial expressions — purely species-authentic ears, tail,
 * head, spine arch/crouch, jaw tension, and eyelid/eye aperture.
 */
export interface AnimalBehaviorPoseOffsets {
  /** Additive body height offset fraction of legLength */
  crouchFrac: number;
  /** Additive spine pitch (positive tilts front down / play bow, negative raises chest) */
  spinePitch: number;
  /** Back arch amount (especially prominent on defensive felines) */
  spineArch: number;
  /** Neck pitch offset (rad) */
  neckPitch: number;
  /** Head pitch & curious roll (rad) */
  headPitch: number;
  headRoll: number;
  /** Ear pitch (negative = pinned back, positive = alert forward) and splay roll */
  earPitch: number;
  earSpread: number;
  /** Tail base lift (positive = raised high, negative = tucked low) */
  tailLift: number;
  /** Tail curl / puff multiplier */
  tailWagBoost: number;
  /** Jaw aperture (0 closed .. 0.35 slight defensive snarl/pant) */
  jawOpen: number;
  /** Eye vertical scale multiplier (1 normal, >1 wide alert/scared, <1 sleepy) */
  eyeOpenScale: number;
  /** Breath rate multiplier */
  breathRateMult: number;
}

export const ANIMAL_BEHAVIORS: readonly AnimalBehaviorDefinition[] = [
  {
    id: 'relajado',
    label: 'Relajado',
    shortLabel: 'Relajado',
    description: 'Postura natural, orejas suaves y cola en reposo',
  },
  {
    id: 'alerta',
    label: 'Alerta',
    shortLabel: 'Alerta',
    description: 'Cabeza erguida, orejas orientadas al frente y mirada atenta',
  },
  {
    id: 'curioso',
    label: 'Curioso',
    shortLabel: 'Curioso',
    description: 'Cabeza inclinada de lado, orejas atentas e inclinación hacia delante',
  },
  {
    id: 'asustado',
    label: 'Asustado',
    shortLabel: 'Asustado',
    description: 'Cuerpo agachado, orejas pegadas atrás y cola retraída',
  },
  {
    id: 'defensivo',
    label: 'Defensivo',
    shortLabel: 'Defensivo',
    description: 'Lomo tenso o arqueado, orejas hacia atrás y postura firme',
  },
  {
    id: 'jugueton',
    label: 'Juguetón',
    shortLabel: 'Juguetón',
    description: 'Hombros bajos en invitación al juego y cola alta en movimiento',
  },
  {
    id: 'cansado',
    label: 'Cansado',
    shortLabel: 'Cansado',
    description: 'Cabeza baja, párpados entrecerrados, orejas caídas y respiración lenta',
  },
];

export function evaluateBehaviorPose(
  behavior: AnimalBehaviorId,
  rigFamily: AnimalRigFamily
): AnimalBehaviorPoseOffsets {
  const isFeline = rigFamily === 'felido';
  const isCanid = rigFamily === 'canido';
  const isEquid = rigFamily === 'equido';
  const isRuminant = rigFamily === 'rumiante';
  const isLagomorph = rigFamily === 'lagomorfo';

  switch (behavior) {
    case 'alerta':
      return {
        crouchFrac: -0.02,
        spinePitch: -0.03,
        spineArch: 0,
        neckPitch: 0.18,
        headPitch: -0.1,
        headRoll: 0,
        earPitch: isLagomorph ? 0.25 : 0.22,
        earSpread: -0.12,
        tailLift: isCanid ? 0.35 : isFeline ? 0.28 : 0.14,
        tailWagBoost: 0.3,
        jawOpen: 0,
        eyeOpenScale: 1.12,
        breathRateMult: 1.18,
      };
    case 'curioso':
      return {
        crouchFrac: 0.01,
        spinePitch: 0.04,
        spineArch: 0,
        neckPitch: 0.08,
        headPitch: -0.04,
        headRoll: isCanid || isFeline ? 0.26 : 0.16,
        earPitch: 0.26,
        earSpread: -0.08,
        tailLift: 0.24,
        tailWagBoost: 0.8,
        jawOpen: 0,
        eyeOpenScale: 1.08,
        breathRateMult: 1.08,
      };
    case 'asustado':
      return {
        crouchFrac: isEquid || isRuminant ? 0.06 : 0.18,
        spinePitch: 0.06,
        spineArch: isFeline ? 0.12 : 0,
        neckPitch: -0.18,
        headPitch: 0.14,
        headRoll: 0,
        earPitch: -0.58,
        earSpread: 0.36,
        tailLift: -0.82,
        tailWagBoost: 0.15,
        jawOpen: 0,
        eyeOpenScale: 1.22,
        breathRateMult: 1.55,
      };
    case 'defensivo':
      return {
        crouchFrac: isFeline ? -0.03 : isCanid ? 0.12 : 0.05,
        spinePitch: isRuminant ? 0.14 : isCanid ? 0.1 : -0.05,
        spineArch: isFeline ? 0.42 : 0.08,
        neckPitch: isRuminant ? -0.28 : isEquid ? 0.16 : -0.12,
        headPitch: isRuminant ? 0.26 : 0.08,
        headRoll: 0,
        earPitch: -0.68,
        earSpread: 0.42,
        tailLift: isFeline ? 0.65 : isCanid ? 0.52 : -0.18,
        tailWagBoost: isFeline ? 1.4 : 0.4,
        jawOpen: isFeline || isCanid || rigFamily === 'ursido' ? 0.26 : 0.04,
        eyeOpenScale: 0.88,
        breathRateMult: 1.45,
      };
    case 'jugueton':
      return {
        crouchFrac: isCanid || isFeline ? 0.14 : 0.04,
        spinePitch: isCanid ? 0.34 : isFeline ? 0.2 : 0.08,
        spineArch: 0,
        neckPitch: isCanid ? 0.16 : 0.12,
        headPitch: -0.16,
        headRoll: 0.12,
        earPitch: 0.24,
        earSpread: -0.06,
        tailLift: isCanid || isFeline ? 0.72 : 0.36,
        tailWagBoost: 2.2,
        jawOpen: isCanid ? 0.18 : 0,
        eyeOpenScale: 1.1,
        breathRateMult: 1.35,
      };
    case 'cansado':
      return {
        crouchFrac: 0.08,
        spinePitch: 0.05,
        spineArch: 0,
        neckPitch: -0.34,
        headPitch: 0.22,
        headRoll: 0,
        earPitch: -0.28,
        earSpread: 0.3,
        tailLift: -0.42,
        tailWagBoost: 0.2,
        jawOpen: 0,
        eyeOpenScale: 0.62,
        breathRateMult: 0.7,
      };
    case 'relajado':
    default:
      return {
        crouchFrac: 0,
        spinePitch: 0,
        spineArch: 0,
        neckPitch: 0,
        headPitch: 0,
        headRoll: 0,
        earPitch: 0,
        earSpread: 0,
        tailLift: 0,
        tailWagBoost: 1,
        jawOpen: 0,
        eyeOpenScale: 1,
        breathRateMult: 1,
      };
  }
}
