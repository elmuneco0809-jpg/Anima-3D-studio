import type { AquaticBehaviorId, AquaticCrossSpeciesId } from './AquaticConfig';

export interface AquaticBehaviorProfile {
  id: AquaticBehaviorId;
  label: string;
  description: string;
  speedMultiplier: number;
  undulationFreqMultiplier: number;
  undulationAmpMultiplier: number;
  gillRateMultiplier: number;
  jawActivity: number;
  depthBias: number;
  octopusColorShiftBias: number;
}

export const AQUATIC_BEHAVIORS: readonly AquaticBehaviorProfile[] = [
  {
    id: 'relajado',
    label: 'Relajado',
    description: 'Desplazamiento sereno con aleteo pausado y respiración branquial regular.',
    speedMultiplier: 0.78,
    undulationFreqMultiplier: 0.82,
    undulationAmpMultiplier: 0.85,
    gillRateMultiplier: 0.85,
    jawActivity: 0.12,
    depthBias: 0,
    octopusColorShiftBias: 0.05,
  },
  {
    id: 'explorando',
    label: 'Explorando',
    description: 'Recorrido curioso alrededor de corales, rocas y vegetación sumergida.',
    speedMultiplier: 1.0,
    undulationFreqMultiplier: 1.0,
    undulationAmpMultiplier: 1.0,
    gillRateMultiplier: 1.0,
    jawActivity: 0.25,
    depthBias: -0.04,
    octopusColorShiftBias: 0.28,
  },
  {
    id: 'cazando',
    label: 'Cazando',
    description: 'Aceleración firme, foco direccional y mayor apertura mandibular.',
    speedMultiplier: 1.38,
    undulationFreqMultiplier: 1.35,
    undulationAmpMultiplier: 1.18,
    gillRateMultiplier: 1.3,
    jawActivity: 0.78,
    depthBias: 0.04,
    octopusColorShiftBias: 0.45,
  },
  {
    id: 'alerta',
    label: 'Alerta',
    description: 'Cuerpo tenso, movimientos cortos de vigilancia y respiración acelerada.',
    speedMultiplier: 0.92,
    undulationFreqMultiplier: 1.24,
    undulationAmpMultiplier: 0.9,
    gillRateMultiplier: 1.35,
    jawActivity: 0.42,
    depthBias: 0.08,
    octopusColorShiftBias: 0.65,
  },
  {
    id: 'escondido',
    label: 'Escondido',
    description: 'Perfil bajo cercano al fondo o refugio con camuflaje activo en pulpos.',
    speedMultiplier: 0.28,
    undulationFreqMultiplier: 0.6,
    undulationAmpMultiplier: 0.45,
    gillRateMultiplier: 0.75,
    jawActivity: 0.05,
    depthBias: -0.35,
    octopusColorShiftBias: 0.92,
  },
  {
    id: 'huyendo',
    label: 'Huyendo',
    description: 'Impulso rápido de escape con alta frecuencia caudal o propulsión a chorro.',
    speedMultiplier: 1.65,
    undulationFreqMultiplier: 1.72,
    undulationAmpMultiplier: 1.38,
    gillRateMultiplier: 1.55,
    jawActivity: 0.18,
    depthBias: 0.12,
    octopusColorShiftBias: 0.75,
  },
  {
    id: 'descansando',
    label: 'Descansando',
    description: 'Pausa próxima al lecho marino o flujo suave sin esfuerzo activo.',
    speedMultiplier: 0.15,
    undulationFreqMultiplier: 0.45,
    undulationAmpMultiplier: 0.38,
    gillRateMultiplier: 0.62,
    jawActivity: 0.06,
    depthBias: -0.42,
    octopusColorShiftBias: 0.22,
  },
  {
    id: 'respirando',
    label: 'Respirando',
    description: 'Ascenso controlado hacia la superficie para cetáceos o respiración branquial profunda.',
    speedMultiplier: 0.95,
    undulationFreqMultiplier: 0.98,
    undulationAmpMultiplier: 1.05,
    gillRateMultiplier: 1.4,
    jawActivity: 0.22,
    depthBias: 0.36,
    octopusColorShiftBias: 0.12,
  },
];

export function findAquaticBehavior(id: AquaticBehaviorId): AquaticBehaviorProfile {
  return AQUATIC_BEHAVIORS.find((b) => b.id === id) ?? AQUATIC_BEHAVIORS[0];
}

export interface AmphibiousTransitionState {
  species: AquaticCrossSpeciesId;
  /** 0 = fully terrestrial, 1 = fully aquatic swimming */
  aquaticBlend: number;
  mode: 'terrestre' | 'transicion' | 'acuatico' | 'flotando';
  recommendedY: number;
  bodyPitchRad: number;
}

/**
 * Pure transition helper allowing existing Axolotl, Aquatic Turtle, Crocodile, and Duck rigs
 * to transition smoothly between terrestrial ground locomotion and aquatic locomotion without
 * altering or removing their original terrestrial animations.
 */
export function evaluateAmphibiousTransition(
  species: AquaticCrossSpeciesId,
  altitudeY: number,
  surfaceY: number,
  floorY: number
): AmphibiousTransitionState {
  if (species === 'pato') {
    const distToWater = Math.abs(altitudeY - surfaceY);
    const inWater = altitudeY <= surfaceY + 0.18;
    return {
      species,
      aquaticBlend: inWater ? 1 : Math.max(0, 1 - distToWater / 0.5),
      mode: inWater ? 'flotando' : 'terrestre',
      recommendedY: inWater ? surfaceY - 0.03 : altitudeY,
      bodyPitchRad: 0,
    };
  }

  const depth = surfaceY - altitudeY;
  if (depth <= 0.02) {
    return {
      species,
      aquaticBlend: 0,
      mode: 'terrestre',
      recommendedY: Math.max(floorY, altitudeY),
      bodyPitchRad: 0,
    };
  }

  const submergeSpan = species === 'ajolote' ? 0.12 : 0.25;
  const blend = Math.max(0, Math.min(1, depth / submergeSpan));
  return {
    species,
    aquaticBlend: blend,
    mode: blend > 0.78 ? 'acuatico' : 'transicion',
    recommendedY: Math.max(floorY + 0.06, Math.min(surfaceY - 0.05, altitudeY)),
    bodyPitchRad: blend > 0.2 && blend < 0.8 ? -0.14 : 0,
  };
}
