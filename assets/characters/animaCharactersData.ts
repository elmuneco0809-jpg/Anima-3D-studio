import type { CharacterConfig } from './characterConfig';
import type { AnimalConfig } from '../animals/animalConfig';
import type { BirdConfig } from '../birds/BirdConfig';
import type { ReptileConfig } from '../herps/ReptileConfig';
import type { AmphibianConfig } from '../herps/AmphibianConfig';
import type { AquaticConfig } from '../aquatic/AquaticConfig';
import type { ArthropodConfig } from '../arthropods/ArthropodConfig';
import type { CreatureConfig } from '../creatures/CreatureConfig';

export type BuiltInAnimaCharacterId =
  | 'elena-adult-f'
  | 'daniel'
  | 'leo'
  | 'rosa'
  | 'gato'
  | 'perro';

export type AnimaCharacterId = BuiltInAnimaCharacterId | (string & {});

export type AnimaCharacterKind =
  | 'human'
  | 'cat'
  | 'dog'
  | 'animal'
  | 'bird'
  | 'reptile'
  | 'amphibian'
  | 'aquatic'
  | 'arthropod'
  | 'creature';

export type BuiltInAnimaActionId =
  | 'idle'
  | 'walk'
  | 'run'
  | 'sit'
  | 'stand'
  | 'look'
  | 'wave'
  | 'point'
  | 'pocket-check'
  | 'lie'
  | 'groom'
  | 'tail'
  | 'blink';

export type AnimaActionId = BuiltInAnimaActionId | (string & {});

export interface AnimaCharacterPalette {
  skin: string;
  hair: string;
  shirt: string;
  pants: string;
  shoes: string;
}

export interface AnimaCharacterDescriptor {
  id: AnimaCharacterId;
  name: string;
  shortName: string;
  role: string;
  sourceType: 'procedural';
  heightMeters: number;
  kind: AnimaCharacterKind;
  anatomy?: 'digestive-human';
  supportedAnimations: readonly AnimaActionId[];
  /** Specialized species animation labels (reptiles, amphibians, aquatic animals) */
  specializedAnimationLabels?: Record<string, string>;
  palette: AnimaCharacterPalette;
  isCustom?: boolean;
  config?: CharacterConfig;
  animalConfig?: AnimalConfig;
  birdConfig?: BirdConfig;
  reptileConfig?: ReptileConfig;
  amphibianConfig?: AmphibianConfig;
  aquaticConfig?: AquaticConfig;
  arthropodConfig?: ArthropodConfig;
  creatureConfig?: CreatureConfig;
}

export interface AnimaActionCue {
  animation: AnimaActionId;
  start: number;
}

export interface AnimaActionSample {
  action: AnimaActionId;
  previous: AnimaActionId;
  elapsed: number;
  blend: number;
}

export interface AnimaCharacterCameraPose {
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
  minDistance: number;
  maxDistance: number;
}

export const HUMAN_ANIMATIONS: readonly AnimaActionId[] = [
  'idle',
  'walk',
  'run',
  'sit',
  'stand',
  'look',
  'wave',
  'point',
  'pocket-check',
];

export const CAT_ANIMATIONS: readonly AnimaActionId[] = [
  'idle',
  'walk',
  'sit',
  'lie',
  'look',
  'groom',
  'tail',
  'blink',
];

export const DOG_ANIMATIONS: readonly AnimaActionId[] = [
  'idle',
  'walk',
  'sit',
  'lie',
  'look',
  'tail',
  'blink',
];

export const ANIMA_ACTION_LABELS: Record<string, string> = {
  idle: 'Reposo',
  walk: 'Caminar',
  run: 'Correr',
  sit: 'Sentarse',
  stand: 'Levantarse',
  look: 'Mirar',
  wave: 'Saludar',
  point: 'Señalar',
  'pocket-check': 'Revisar bolsillo',
  lie: 'Acostarse',
  groom: 'Acicalarse',
  tail: 'Mover la cola',
  blink: 'Parpadear',
};

export function resolveAnimaActionLabel(
  actionId: AnimaActionId,
  descriptor?: AnimaCharacterDescriptor | null
): string {
  const customLabel = descriptor?.specializedAnimationLabels?.[actionId];
  if (customLabel) return customLabel;
  const builtIn = ANIMA_ACTION_LABELS[actionId];
  if (builtIn) return builtIn;
  return actionId.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
}

export const ANIMA_CHARACTERS_CATALOG: readonly AnimaCharacterDescriptor[] = [
  {
    id: 'elena-adult-f',
    name: 'Elena',
    shortName: 'Elena',
    role: 'Mujer adulta · Anatomía y estudio',
    sourceType: 'procedural',
    heightMeters: 1.7,
    kind: 'human',
    anatomy: 'digestive-human',
    supportedAnimations: HUMAN_ANIMATIONS,
    palette: {
      skin: '#e8b08a',
      hair: '#4c3227',
      shirt: '#7b3e8f',
      pants: '#867557',
      shoes: '#7a523c',
    },
  },
  {
    id: 'daniel',
    name: 'Daniel',
    shortName: 'Daniel',
    role: 'Hombre adulto',
    sourceType: 'procedural',
    heightMeters: 1.78,
    kind: 'human',
    supportedAnimations: HUMAN_ANIMATIONS,
    palette: {
      skin: '#dfa074',
      hair: '#4e3529',
      shirt: '#5e7e53',
      pants: '#363d54',
      shoes: '#5d4236',
    },
  },
  {
    id: 'leo',
    name: 'Leo',
    shortName: 'Leo',
    role: 'Niño curioso',
    sourceType: 'procedural',
    heightMeters: 1.22,
    kind: 'human',
    supportedAnimations: HUMAN_ANIMATIONS,
    palette: {
      skin: '#ebc09b',
      hair: '#624532',
      shirt: '#c97b42',
      pants: '#455972',
      shoes: '#5b473d',
    },
  },
  {
    id: 'rosa',
    name: 'Rosa',
    shortName: 'Rosa',
    role: 'Persona mayor',
    sourceType: 'procedural',
    heightMeters: 1.62,
    kind: 'human',
    supportedAnimations: HUMAN_ANIMATIONS,
    palette: {
      skin: '#e0b08d',
      hair: '#b8b0a7',
      shirt: '#9c6776',
      pants: '#4a4757',
      shoes: '#584840',
    },
  },
  {
    id: 'gato',
    name: 'Gato atigrado',
    shortName: 'Gato',
    role: 'Mascota felina',
    sourceType: 'procedural',
    heightMeters: 0.62,
    kind: 'cat',
    supportedAnimations: CAT_ANIMATIONS,
    palette: {
      skin: '#c4834b',
      hair: '#6a442d',
      shirt: '#ead8be',
      pants: '#829558',
      shoes: '#e2cfb4',
    },
  },
  {
    id: 'perro',
    name: 'Perro',
    shortName: 'Perro',
    role: 'Mascota canina',
    sourceType: 'procedural',
    heightMeters: 0.68,
    kind: 'dog',
    supportedAnimations: DOG_ANIMATIONS,
    palette: {
      skin: '#bb8550',
      hair: '#6b4730',
      shirt: '#e6d3b6',
      pants: '#4e392c',
      shoes: '#d7be9b',
    },
  },
];

export const ANIMA_CHARACTER_ORDER: readonly BuiltInAnimaCharacterId[] =
  ANIMA_CHARACTERS_CATALOG.map((c) => c.id as BuiltInAnimaCharacterId);

const BUILT_IN_ID_SET = new Set<string>(ANIMA_CHARACTER_ORDER);
const customCharacterRegistry = new Map<string, AnimaCharacterDescriptor>();

export function isBuiltInAnimaCharacter(id: string): id is BuiltInAnimaCharacterId {
  return BUILT_IN_ID_SET.has(id);
}

export function registerCustomCharacter(descriptor: AnimaCharacterDescriptor): void {
  if (isBuiltInAnimaCharacter(descriptor.id)) {
    throw new Error(`No se puede sobrescribir el personaje original "${descriptor.id}".`);
  }
  customCharacterRegistry.set(descriptor.id, {
    ...descriptor,
    isCustom: true,
  });
}

export function unregisterCustomCharacter(id: string): boolean {
  if (isBuiltInAnimaCharacter(id)) return false;
  return customCharacterRegistry.delete(id);
}

export function syncCustomCharactersRegistry(
  descriptors: readonly AnimaCharacterDescriptor[]
): void {
  customCharacterRegistry.clear();
  for (const desc of descriptors) {
    if (!isBuiltInAnimaCharacter(desc.id)) {
      customCharacterRegistry.set(desc.id, { ...desc, isCustom: true });
    }
  }
}

export function getCustomCharactersList(): AnimaCharacterDescriptor[] {
  return Array.from(customCharacterRegistry.values());
}

export function getAllAnimaCharacters(): AnimaCharacterDescriptor[] {
  return [...ANIMA_CHARACTERS_CATALOG, ...customCharacterRegistry.values()];
}

export function findAnimaCharacterOrNull(
  id: AnimaCharacterId
): AnimaCharacterDescriptor | null {
  const builtIn = ANIMA_CHARACTERS_CATALOG.find((character) => character.id === id);
  if (builtIn) return builtIn;
  return customCharacterRegistry.get(id) ?? null;
}

export function findAnimaCharacter(id: AnimaCharacterId): AnimaCharacterDescriptor {
  return findAnimaCharacterOrNull(id) ?? ANIMA_CHARACTERS_CATALOG[0];
}

export function isActionSupportedForCharacter(
  id: AnimaCharacterId,
  action: AnimaActionId
): boolean {
  return findAnimaCharacter(id).supportedAnimations.includes(action);
}

export function resolveCharacterAction(
  id: AnimaCharacterId,
  action: AnimaActionId
): AnimaActionId {
  const descriptor = findAnimaCharacter(id);
  if (descriptor.supportedAnimations.includes(action)) return action;
  if (descriptor.supportedAnimations.includes('idle')) return 'idle';
  return descriptor.supportedAnimations[0] ?? 'idle';
}

export function ease(v: number): number {
  const t = Math.max(0, Math.min(1, v));
  return t * t * (3 - 2 * t);
}

export function evaluatePocketCheckWeight(elapsed: number): number {
  return ease(elapsed / 0.3) * (1 - ease((elapsed - 0.65) / 0.57));
}

export function evaluateBlinkWeight(time: number): number {
  const period = 4.3;
  const local = (((time + 1.1) % period) + period) % period;
  const blinkStart = 3.95;
  const blinkDur = 0.18;
  if (local < blinkStart || local > blinkStart + blinkDur) return 0;
  const phase = (local - blinkStart) / blinkDur;
  return Math.sin(phase * Math.PI);
}

export function actionAt(
  cues: readonly AnimaActionCue[],
  time: number
): AnimaActionSample {
  const list: readonly AnimaActionCue[] = cues.length
    ? cues
    : [{ animation: 'idle', start: 0 }];
  let index = 0;
  for (let i = 0; i < list.length; i++) {
    if (list[i].start <= time) index = i;
  }
  const active = list[index];
  const previous = list[Math.max(0, index - 1)];
  const elapsed = Math.max(0, time - active.start);
  return {
    action: active.animation,
    previous: previous.animation,
    elapsed,
    blend: index === 0 ? 1 : ease(elapsed / 0.45),
  };
}

export function computeAnimaCharacterCamera(
  id: AnimaCharacterId,
  viewportAspect: number
): AnimaCharacterCameraPose {
  const descriptor = findAnimaCharacter(id);
  const aspect = Math.max(
    0.35,
    Math.min(3, Number.isFinite(viewportAspect) ? viewportAspect : 16 / 9)
  );
  const isPortrait = aspect < 0.85;
  const pet = descriptor.kind !== 'human';
  const heightRatio = pet ? 1 : descriptor.heightMeters / 1.72;
  const portraitScale = isPortrait ? 1.38 : 1.0;

  if (descriptor.kind === 'arthropod') {
    // True-scale macro framing for arthropods (preserves exact physical mm dimensions!)
    const span = Math.max(0.014, descriptor.heightMeters);
    const pScale = (isPortrait ? 1.38 : 1.0) * span;
    const dist = Math.max(0.055, pScale * 2.55);
    return {
      position: [
        Number((dist * 0.72).toFixed(4)),
        Number((dist * 0.56).toFixed(4)),
        Number((dist * 0.96).toFixed(4)),
      ],
      target: [0, Number((span * 0.14).toFixed(4)), 0],
      fov: 34,
      minDistance: Math.max(0.015, span * 0.6),
      maxDistance: Math.max(0.45, span * 14),
    };
  }

  if (descriptor.kind === 'aquatic') {
    const pScale = isPortrait ? 1.34 : 1.0;
    return {
      position: [
        Number((1.62 * pScale).toFixed(2)),
        Number((1.08 * pScale).toFixed(2)),
        Number((2.28 * pScale).toFixed(2)),
      ],
      target: [0, isPortrait ? 0.44 : 0.42, 0],
      fov: 36,
      minDistance: 0.72,
      maxDistance: 6.2,
    };
  }

  if (descriptor.kind === 'creature') {
    const h = Math.max(0.9, Math.min(3.4, descriptor.heightMeters || 1.85));
    const scale = (h / 1.78) * portraitScale;
    return {
      position: [
        Number((2.05 * scale).toFixed(2)),
        Number((1.58 * scale).toFixed(2)),
        Number((3.45 * scale).toFixed(2)),
      ],
      target: [0, Number((h * 0.48).toFixed(2)), 0],
      fov: 36,
      minDistance: 0.9,
      maxDistance: Math.max(7.2, h * 4.5),
    };
  }

  if (pet) {
    // Preserve built-in cat/dog exact framing; scale custom quadrupeds & birds cleanly
    const sizeScale = descriptor.kind === 'bird'
      ? Math.max(0.32, Math.min(1.65, descriptor.heightMeters / 0.58))
      : descriptor.isCustom
        ? Math.max(0.55, Math.min(2.6, descriptor.heightMeters / 0.65))
        : 1.0;
    const pScale = (isPortrait ? 1.24 : 1.0) * sizeScale;
    return {
      position: [
        Number((1.08 * pScale).toFixed(2)),
        Number((0.76 * pScale).toFixed(2)),
        Number((1.52 * pScale).toFixed(2)),
      ],
      target: [0, Number(((isPortrait ? 0.24 : 0.3) * sizeScale).toFixed(2)), 0],
      fov: 35,
      minDistance: Math.max(0.3, 0.65 * sizeScale),
      maxDistance: Math.max(3.6, 4.5 * sizeScale),
    };
  }

  const distScale = Math.max(0.76, heightRatio) * portraitScale;
  return {
    position: [
      Number((1.98 * distScale).toFixed(2)),
      Number((1.56 * distScale).toFixed(2)),
      Number((3.26 * distScale).toFixed(2)),
    ],
    target: [0, Number((descriptor.heightMeters * (isPortrait ? 0.43 : 0.44)).toFixed(2)), 0],
    fov: 35,
    minDistance: 1.0,
    maxDistance: 6.8,
  };
}

export interface HouseCompanionPlacement {
  characterId: AnimaCharacterId;
  room: 'sala' | 'pasillo' | 'dormitorio' | 'cocina' | 'patio';
  x: number;
  z: number;
  yaw: number;
  action: AnimaActionId;
}

/**
 * Default non-overlapping spots inside the ANIMA Connected House so any
 * character from the catalog can join Pedro in the house or patio cleanly.
 */
export const DEFAULT_HOUSE_COMPANION_SPOTS: Record<
  BuiltInAnimaCharacterId,
  HouseCompanionPlacement
> = {
  'elena-adult-f': {
    characterId: 'elena-adult-f',
    room: 'sala',
    x: 1.25,
    z: 0.35,
    yaw: -0.35,
    action: 'idle',
  },
  daniel: {
    characterId: 'daniel',
    room: 'cocina',
    x: 7.05,
    z: 0.55,
    yaw: 0.45,
    action: 'idle',
  },
  leo: {
    characterId: 'leo',
    room: 'pasillo',
    x: 3.9,
    z: 0.45,
    yaw: -0.1,
    action: 'wave',
  },
  rosa: {
    characterId: 'rosa',
    room: 'dormitorio',
    x: 4.25,
    z: -2.85,
    yaw: 0.85,
    action: 'idle',
  },
  gato: {
    characterId: 'gato',
    room: 'sala',
    x: -1.45,
    z: 0.95,
    yaw: 0.42,
    action: 'sit',
  },
  perro: {
    characterId: 'perro',
    room: 'patio',
    x: 13.35,
    z: 0.55,
    yaw: -0.35,
    action: 'tail',
  },
};

const CUSTOM_HOUSE_SPOT_SLOTS: readonly Omit<HouseCompanionPlacement, 'characterId'>[] = [
  { room: 'sala', x: -0.95, z: -0.65, yaw: 0.3, action: 'idle' },
  { room: 'patio', x: 12.15, z: -0.55, yaw: -0.45, action: 'idle' },
  { room: 'cocina', x: 6.35, z: -0.55, yaw: 0.15, action: 'idle' },
  { room: 'pasillo', x: 4.55, z: -0.35, yaw: -0.25, action: 'idle' },
  { room: 'dormitorio', x: 3.15, z: -2.35, yaw: 0.5, action: 'idle' },
];

export function getDefaultHouseCompanionSpot(
  id: AnimaCharacterId,
  customIndex = 0
): HouseCompanionPlacement {
  if (isBuiltInAnimaCharacter(id)) {
    return DEFAULT_HOUSE_COMPANION_SPOTS[id];
  }
  const slot =
    CUSTOM_HOUSE_SPOT_SLOTS[
      ((customIndex % CUSTOM_HOUSE_SPOT_SLOTS.length) + CUSTOM_HOUSE_SPOT_SLOTS.length) %
        CUSTOM_HOUSE_SPOT_SLOTS.length
    ];
  return {
    characterId: id,
    ...slot,
  };
}
