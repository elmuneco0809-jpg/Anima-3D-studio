import type {
  AnimalAnimationId,
  AnimalGeneralAnimationId,
  AnimalRigFamily,
  AnimalSpeciesId,
  AnimalSpecificAnimationId,
} from './animalConfig';
import { findSpeciesDefinition } from './animalCatalog';

export interface AnimalAnimationMeta {
  id: AnimalAnimationId;
  label: string;
  shortLabel: string;
  category: 'general' | 'especifica';
}

export const GENERAL_ANIMAL_ANIMATIONS: readonly AnimalGeneralAnimationId[] = [
  'reposo',
  'respirar',
  'caminar',
  'trotar',
  'correr',
  'dormir',
  'acostarse',
  'levantarse',
  'comer',
  'beber',
  'mirar_alrededor',
  'olfatear',
  'rascarse',
  'sacudirse',
];

export const ANIMAL_ANIMATION_META: Record<AnimalAnimationId, AnimalAnimationMeta> = {
  // 14 generales
  reposo: { id: 'reposo', label: 'Reposo', shortLabel: 'Reposo', category: 'general' },
  respirar: { id: 'respirar', label: 'Respirar', shortLabel: 'Respirar', category: 'general' },
  caminar: { id: 'caminar', label: 'Caminar', shortLabel: 'Caminar', category: 'general' },
  trotar: { id: 'trotar', label: 'Trotar', shortLabel: 'Trotar', category: 'general' },
  correr: { id: 'correr', label: 'Correr', shortLabel: 'Correr', category: 'general' },
  dormir: { id: 'dormir', label: 'Dormir', shortLabel: 'Dormir', category: 'general' },
  acostarse: { id: 'acostarse', label: 'Acostarse', shortLabel: 'Acostarse', category: 'general' },
  levantarse: { id: 'levantarse', label: 'Levantarse', shortLabel: 'Levantarse', category: 'general' },
  comer: { id: 'comer', label: 'Comer', shortLabel: 'Comer', category: 'general' },
  beber: { id: 'beber', label: 'Beber agua', shortLabel: 'Beber', category: 'general' },
  mirar_alrededor: { id: 'mirar_alrededor', label: 'Mirar alrededor', shortLabel: 'Mirar', category: 'general' },
  olfatear: { id: 'olfatear', label: 'Olfatear', shortLabel: 'Olfatear', category: 'general' },
  rascarse: { id: 'rascarse', label: 'Rascarse', shortLabel: 'Rascarse', category: 'general' },
  sacudirse: { id: 'sacudirse', label: 'Sacudirse', shortLabel: 'Sacudirse', category: 'general' },
  // Específicas por especie / grupo anatómico
  acicalarse: { id: 'acicalarse', label: 'Acicalarse', shortLabel: 'Acicalarse', category: 'especifica' },
  arquear_lomo: { id: 'arquear_lomo', label: 'Arquear el lomo', shortLabel: 'Arquear lomo', category: 'especifica' },
  acechar: { id: 'acechar', label: 'Acechar', shortLabel: 'Acechar', category: 'especifica' },
  saltar: { id: 'saltar', label: 'Saltar', shortLabel: 'Saltar', category: 'especifica' },
  mover_cola: { id: 'mover_cola', label: 'Mover la cola', shortLabel: 'Mover cola', category: 'especifica' },
  sentarse: { id: 'sentarse', label: 'Sentarse', shortLabel: 'Sentarse', category: 'especifica' },
  jadear: { id: 'jadear', label: 'Jadear', shortLabel: 'Jadear', category: 'especifica' },
  ladrar: { id: 'ladrar', label: 'Ladrar', shortLabel: 'Ladrar', category: 'especifica' },
  excavar: { id: 'excavar', label: 'Excavar', shortLabel: 'Excavar', category: 'especifica' },
  galopar: { id: 'galopar', label: 'Galopar', shortLabel: 'Galopar', category: 'especifica' },
  pastar: { id: 'pastar', label: 'Pastar', shortLabel: 'Pastar', category: 'especifica' },
  sacudir_crin: { id: 'sacudir_crin', label: 'Sacudir la crin', shortLabel: 'Sacudir crin', category: 'especifica' },
  mover_orejas: { id: 'mover_orejas', label: 'Mover las orejas', shortLabel: 'Mover orejas', category: 'especifica' },
  rumiar: { id: 'rumiar', label: 'Rumiar', shortLabel: 'Rumiar', category: 'especifica' },
};

const SPECIFIC_BY_RIG_FAMILY: Record<AnimalRigFamily, readonly AnimalSpecificAnimationId[]> = {
  felido: ['acicalarse', 'arquear_lomo', 'acechar', 'saltar', 'mover_cola'],
  canido: ['sentarse', 'mover_cola', 'jadear', 'ladrar', 'excavar'],
  equido: ['galopar', 'pastar', 'sacudir_crin', 'mover_orejas'],
  rumiante: ['pastar', 'rumiar'],
  suido: ['excavar', 'mover_cola'],
  ursido: ['sentarse'],
  lagomorfo: ['saltar', 'mover_orejas', 'acicalarse'],
};

/**
 * Returns ONLY anatomically compatible animations for a given species.
 * Prevents incompatible animations (e.g., horses will never bark/sit like dogs;
 * dogs will never chew cud/shake a mane; cats will never bark/graze).
 */
export function getSpecificAnimationsForSpecies(
  speciesId: AnimalSpeciesId
): readonly AnimalSpecificAnimationId[] {
  const sp = findSpeciesDefinition(speciesId);
  return SPECIFIC_BY_RIG_FAMILY[sp.rigFamily];
}

export function getSupportedAnimationsForSpecies(
  speciesId: AnimalSpeciesId
): readonly AnimalAnimationId[] {
  return [...GENERAL_ANIMAL_ANIMATIONS, ...getSpecificAnimationsForSpecies(speciesId)];
}

export function isAnimationCompatibleWithSpecies(
  speciesId: AnimalSpeciesId,
  animationId: AnimalAnimationId
): boolean {
  return getSupportedAnimationsForSpecies(speciesId).includes(animationId);
}

export function resolveCompatibleAnimalAnimation(
  speciesId: AnimalSpeciesId,
  animationId: AnimalAnimationId
): AnimalAnimationId {
  return isAnimationCompatibleWithSpecies(speciesId, animationId) ? animationId : 'reposo';
}

export interface AnimalAnimCue {
  animation: AnimalAnimationId;
  start: number;
}

export interface AnimalAnimSample {
  action: AnimalAnimationId;
  previous: AnimalAnimationId;
  elapsed: number;
  blend: number;
}

export function smoothstep01(v: number): number {
  const t = Math.max(0, Math.min(1, v));
  return t * t * (3 - 2 * t);
}

export function sampleAnimalAnimCue(
  cues: readonly AnimalAnimCue[],
  time: number
): AnimalAnimSample {
  const list = cues.length > 0 ? cues : [{ animation: 'reposo' as AnimalAnimationId, start: 0 }];
  let idx = 0;
  for (let i = 0; i < list.length; i++) {
    if (list[i].start <= time) idx = i;
  }
  const active = list[idx];
  const prev = list[Math.max(0, idx - 1)];
  const elapsed = Math.max(0, time - active.start);
  return {
    action: active.animation,
    previous: prev.animation,
    elapsed,
    blend: idx === 0 ? 1 : smoothstep01(elapsed / 0.42),
  };
}

export function animWeight(sample: AnimalAnimSample, id: AnimalAnimationId): number {
  let w = 0;
  if (sample.action === id) w += sample.blend;
  if (sample.previous === id) w += 1 - sample.blend;
  return Math.max(0, Math.min(1, w));
}
