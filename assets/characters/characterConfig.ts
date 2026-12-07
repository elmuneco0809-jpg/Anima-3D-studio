import {
  HUMAN_ANIMATIONS,
  type AnimaActionId,
  type AnimaCharacterCameraPose,
  type AnimaCharacterDescriptor,
  type BuiltInAnimaCharacterId,
} from './animaCharactersData';
import {
  cloneOutfitConfig,
  validateOutfitConfig,
  type OutfitConfig,
} from '../wardrobe/outfitConfig';

/**
 * Versioned JSON schema for procedural ANIMA humanoid characters.
 * Designed so saved characters can be exported, validated on import,
 * and reconstructed identically in future versions of ANIMA 3D Studio.
 */
export const CHARACTER_CONFIG_FORMAT = 'anima-character-config' as const;
export const CHARACTER_CONFIG_SCHEMA_VERSION = 1 as const;
export const CUSTOM_CHARACTERS_STORAGE_KEY = 'pedro_visor_custom_characters_v1';

export type BodyTemplateId =
  | 'hombre_adulto'
  | 'mujer_adulta'
  | 'nino'
  | 'nina'
  | 'adulto_mayor';

export type BodyBuildId = 'delgada' | 'media' | 'robusta' | 'musculosa';

export type FaceShapeId = 'ovalado' | 'redondo' | 'cuadrado' | 'alargado';
export type EyebrowShapeId = 'recta' | 'arqueada' | 'gruesa' | 'suave';
export type BeardStyleId = 'ninguna' | 'corta' | 'completa' | 'candado';
export type MustacheStyleId = 'ninguno' | 'clasico' | 'fino';

export type HairStyleId =
  | 'calvo'
  | 'corto'
  | 'lateral'
  | 'medio'
  | 'largo_lacio'
  | 'largo_ondulado'
  | 'rizado'
  | 'coleta'
  | 'mono';

export type TorsoClothingId =
  | 'camiseta'
  | 'manga_larga'
  | 'polo'
  | 'camisa'
  | 'sudadera'
  | 'chaqueta'
  | 'blusa';

export type LegsClothingId =
  | 'pantalon_casual'
  | 'mezclilla'
  | 'pantalon_corto'
  | 'falda';

export type FootwearStyleId = 'tenis' | 'botas' | 'zapatos' | 'sandalias';

export type CreatorCameraViewId =
  | 'frontal'
  | 'lateral'
  | 'posterior'
  | 'primer_plano';

export interface CharacterBodyConfig {
  template: BodyTemplateId;
  /** Estatura total en metros (0.90 - 2.10 m). */
  heightMeters: number;
  build: BodyBuildId;
  /** Multiplicador relativo de anchura de hombros (0.75 - 1.35). */
  shoulderWidth: number;
  /** Multiplicador relativo de anchura de cadera (0.75 - 1.35). */
  hipWidth: number;
  /** Multiplicador relativo de tamaño de cabeza (0.80 - 1.25). */
  headScale: number;
  /** Multiplicador relativo de longitud de brazos (0.80 - 1.25). */
  armLength: number;
  /** Multiplicador relativo de longitud de piernas (0.80 - 1.25). */
  legLength: number;
  /** Multiplicador relativo de anchura del torso (0.75 - 1.35). */
  torsoWidth: number;
  skinColor: string;
}

export interface CharacterFaceConfig {
  faceShape: FaceShapeId;
  eyeSize: number;
  eyeSpacing: number;
  eyeColor: string;
  eyebrowShape: EyebrowShapeId;
  noseSize: number;
  jawWidth: number;
  mouthSize: number;
  beardStyle: BeardStyleId;
  mustacheStyle: MustacheStyleId;
  facialHairColor: string;
}

export interface CharacterHairConfig {
  style: HairStyleId;
  color: string;
}

export interface CharacterClothingConfig {
  torsoStyle: TorsoClothingId;
  torsoColor: string;
  torsoAccentColor: string;
  legsStyle: LegsClothingId;
  legsColor: string;
  footwearStyle: FootwearStyleId;
  footwearColor: string;
}

export interface CharacterAccessoriesConfig {
  glasses: boolean;
  glassesColor: string;
  cap: boolean;
  capColor: string;
  hat: boolean;
  hatColor: string;
  scarf: boolean;
  scarfColor: string;
  watch: boolean;
  watchColor: string;
}

export interface CharacterMaterialHints {
  shadingModel: 'anima-toon-3band';
  outlineDefault: boolean;
  outlineColor: string;
}

export interface CharacterConfig {
  format: typeof CHARACTER_CONFIG_FORMAT;
  schemaVersion: typeof CHARACTER_CONFIG_SCHEMA_VERSION;
  id: string;
  name: string;
  shortName: string;
  role: string;
  isCustom: boolean;
  sourceTemplateId?: string;
  createdAt: string;
  updatedAt: string;
  body: CharacterBodyConfig;
  face: CharacterFaceConfig;
  hair: CharacterHairConfig;
  clothing: CharacterClothingConfig;
  accessories: CharacterAccessoriesConfig;
  /** Optional Phase 3 modular OutfitConfig (backward-compatible with legacy v1 characters). */
  outfit?: OutfitConfig;
  defaultAction: AnimaActionId;
  materials: CharacterMaterialHints;
}

export interface HumanBodyProportions {
  totalHeight: number;
  footHeight: number;
  footHalfH: number;
  legLength: number;
  hipY: number;
  torsoH: number;
  torsoW: number;
  torsoD: number;
  chestW: number;
  chestD: number;
  waistW: number;
  pelvisW: number;
  pelvisD: number;
  shoulderHalfW: number;
  shoulderY: number;
  neckH: number;
  headY: number;
  headW: number;
  headH: number;
  headD: number;
  legColX: number;
  thighW: number;
  shinW: number;
  upperArmLen: number;
  forearmLen: number;
  armThickness: number;
  handRadius: number;
  strideLength: number;
  stepLift: number;
  gaitFreq: number;
  postureTilt: number;
  sitDrop: number;
  isChildScale: boolean;
  isOlderPosture: boolean;
}

export const BODY_LIMITS = {
  heightMeters: { min: 0.9, max: 2.1, step: 0.01 },
  shoulderWidth: { min: 0.75, max: 1.35, step: 0.02 },
  hipWidth: { min: 0.75, max: 1.35, step: 0.02 },
  headScale: { min: 0.8, max: 1.25, step: 0.02 },
  armLength: { min: 0.8, max: 1.25, step: 0.02 },
  legLength: { min: 0.8, max: 1.25, step: 0.02 },
  torsoWidth: { min: 0.75, max: 1.35, step: 0.02 },
} as const;

export const FACE_LIMITS = {
  eyeSize: { min: 0.75, max: 1.35, step: 0.02 },
  eyeSpacing: { min: 0.8, max: 1.25, step: 0.02 },
  noseSize: { min: 0.7, max: 1.4, step: 0.02 },
  jawWidth: { min: 0.8, max: 1.25, step: 0.02 },
  mouthSize: { min: 0.75, max: 1.35, step: 0.02 },
} as const;

export const BODY_TEMPLATES: readonly {
  id: BodyTemplateId;
  label: string;
  shortLabel: string;
  role: string;
}[] = [
  { id: 'hombre_adulto', label: 'Hombre adulto', shortLabel: 'Hombre', role: 'Personaje personalizado · Adulto' },
  { id: 'mujer_adulta', label: 'Mujer adulta', shortLabel: 'Mujer', role: 'Personaje personalizado · Adulta' },
  { id: 'nino', label: 'Niño', shortLabel: 'Niño', role: 'Personaje personalizado · Infantil' },
  { id: 'nina', label: 'Niña', shortLabel: 'Niña', role: 'Personaje personalizado · Infantil' },
  { id: 'adulto_mayor', label: 'Adulto mayor', shortLabel: 'Mayor', role: 'Personaje personalizado · Mayor' },
];

export const BODY_BUILDS: readonly { id: BodyBuildId; label: string }[] = [
  { id: 'delgada', label: 'Delgada' },
  { id: 'media', label: 'Media' },
  { id: 'robusta', label: 'Robusta' },
  { id: 'musculosa', label: 'Musculosa' },
];

export const FACE_SHAPES: readonly { id: FaceShapeId; label: string }[] = [
  { id: 'ovalado', label: 'Ovalado' },
  { id: 'redondo', label: 'Redondo' },
  { id: 'cuadrado', label: 'Cuadrado' },
  { id: 'alargado', label: 'Alargado' },
];

export const EYEBROW_SHAPES: readonly { id: EyebrowShapeId; label: string }[] = [
  { id: 'recta', label: 'Rectas' },
  { id: 'arqueada', label: 'Arqueadas' },
  { id: 'gruesa', label: 'Gruesas' },
  { id: 'suave', label: 'Suaves' },
];

export const BEARD_STYLES: readonly { id: BeardStyleId; label: string }[] = [
  { id: 'ninguna', label: 'Sin barba' },
  { id: 'corta', label: 'Corta' },
  { id: 'completa', label: 'Completa' },
  { id: 'candado', label: 'Candado' },
];

export const MUSTACHE_STYLES: readonly { id: MustacheStyleId; label: string }[] = [
  { id: 'ninguno', label: 'Sin bigote' },
  { id: 'clasico', label: 'Clásico' },
  { id: 'fino', label: 'Fino' },
];

export const HAIR_STYLES: readonly { id: HairStyleId; label: string }[] = [
  { id: 'calvo', label: 'Calvo' },
  { id: 'corto', label: 'Corto' },
  { id: 'lateral', label: 'Lateral' },
  { id: 'medio', label: 'Medio' },
  { id: 'largo_lacio', label: 'Largo lacio' },
  { id: 'largo_ondulado', label: 'Ondulado' },
  { id: 'rizado', label: 'Rizado' },
  { id: 'coleta', label: 'Coleta' },
  { id: 'mono', label: 'Moño' },
];

export const TORSO_CLOTHING_OPTIONS: readonly { id: TorsoClothingId; label: string }[] = [
  { id: 'camiseta', label: 'Camiseta' },
  { id: 'manga_larga', label: 'Manga larga' },
  { id: 'polo', label: 'Polo' },
  { id: 'camisa', label: 'Camisa' },
  { id: 'sudadera', label: 'Sudadera' },
  { id: 'chaqueta', label: 'Chaqueta' },
  { id: 'blusa', label: 'Blusa' },
];

export const LEGS_CLOTHING_OPTIONS: readonly { id: LegsClothingId; label: string }[] = [
  { id: 'pantalon_casual', label: 'Casual' },
  { id: 'mezclilla', label: 'Mezclilla' },
  { id: 'pantalon_corto', label: 'Corto' },
  { id: 'falda', label: 'Falda' },
];

export const FOOTWEAR_OPTIONS: readonly { id: FootwearStyleId; label: string }[] = [
  { id: 'tenis', label: 'Tenis' },
  { id: 'botas', label: 'Botas' },
  { id: 'zapatos', label: 'Zapatos' },
  { id: 'sandalias', label: 'Sandalias' },
];

export const CREATOR_CAMERA_VIEWS: readonly {
  id: CreatorCameraViewId;
  label: string;
  shortLabel: string;
}[] = [
  { id: 'frontal', label: 'Frontal', shortLabel: 'Frontal' },
  { id: 'lateral', label: 'Lateral', shortLabel: 'Lateral' },
  { id: 'posterior', label: 'Posterior', shortLabel: 'Atrás' },
  { id: 'primer_plano', label: 'Primer plano', shortLabel: 'Rostro' },
];

export const SKIN_TONE_SWATCHES = [
  '#f6d8c0',
  '#ecc29f',
  '#e8b691',
  '#dfa77e',
  '#c98d63',
  '#a96f49',
  '#815035',
  '#5c3825',
] as const;

export const HAIR_COLOR_SWATCHES = [
  '#231c18',
  '#3e2d26',
  '#563c33',
  '#7c5234',
  '#b4834b',
  '#d8b674',
  '#a5482f',
  '#b8b0a7',
  '#e4e2df',
  '#3c678b',
] as const;

export const EYE_COLOR_SWATCHES = [
  '#2e2320',
  '#4f3524',
  '#6e5030',
  '#3e6a47',
  '#3b6b94',
  '#5e6b77',
] as const;

export const WARDROBE_COLOR_SWATCHES = [
  '#2f3b4d',
  '#4f7a96',
  '#5e7f5a',
  '#c97b42',
  '#9c6776',
  '#c44b4b',
  '#d4a23f',
  '#6e5888',
  '#e7e3dc',
  '#3b3938',
] as const;

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function isValidHexColor(value: unknown): value is string {
  return typeof value === 'string' && HEX_COLOR_RE.test(value.trim());
}

export function normalizeHexColor(value: string, fallback: string): string {
  const trimmed = value.trim();
  return HEX_COLOR_RE.test(trimmed) ? trimmed.toLowerCase() : fallback;
}

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

export function makeShortCharacterName(name: string): string {
  const clean = name.trim();
  if (!clean) return 'Nuevo';
  const firstWord = clean.split(/\s+/)[0];
  return firstWord.length <= 12 ? firstWord : `${firstWord.slice(0, 11)}…`;
}

export function generateCustomCharacterId(name?: string): string {
  const slug = (name ?? 'personaje')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 20);
  const stamp = Date.now().toString(36);
  const rand = Math.floor(Math.random() * 1296)
    .toString(36)
    .padStart(2, '0');
  return `custom-${slug || 'personaje'}-${stamp}-${rand}`;
}

export function cloneCharacterConfig(config: CharacterConfig): CharacterConfig {
  return {
    ...config,
    body: { ...config.body },
    face: { ...config.face },
    hair: { ...config.hair },
    clothing: { ...config.clothing },
    accessories: { ...config.accessories },
    ...(config.outfit ? { outfit: cloneOutfitConfig(config.outfit) } : {}),
    materials: { ...config.materials },
  };
}

export function createCharacterConfigFromTemplate(
  template: BodyTemplateId,
  overrides?: { id?: string; name?: string }
): CharacterConfig {
  const now = new Date().toISOString();
  const baseId = overrides?.id ?? generateCustomCharacterId(template);

  switch (template) {
    case 'mujer_adulta': {
      const name = overrides?.name ?? 'Sofía';
      return {
        format: CHARACTER_CONFIG_FORMAT,
        schemaVersion: CHARACTER_CONFIG_SCHEMA_VERSION,
        id: baseId,
        name,
        shortName: makeShortCharacterName(name),
        role: 'Mujer adulta · Personalizado',
        isCustom: true,
        sourceTemplateId: 'mujer_adulta',
        createdAt: now,
        updatedAt: now,
        body: {
          template: 'mujer_adulta',
          heightMeters: 1.68,
          build: 'media',
          shoulderWidth: 0.94,
          hipWidth: 1.08,
          headScale: 0.98,
          armLength: 0.98,
          legLength: 1.02,
          torsoWidth: 0.92,
          skinColor: '#e8b691',
        },
        face: {
          faceShape: 'ovalado',
          eyeSize: 1.05,
          eyeSpacing: 1.0,
          eyeColor: '#4f3524',
          eyebrowShape: 'arqueada',
          noseSize: 0.92,
          jawWidth: 0.92,
          mouthSize: 1.0,
          beardStyle: 'ninguna',
          mustacheStyle: 'ninguno',
          facialHairColor: '#4a3228',
        },
        hair: {
          style: 'largo_ondulado',
          color: '#563c33',
        },
        clothing: {
          torsoStyle: 'blusa',
          torsoColor: '#4f7a96',
          torsoAccentColor: '#e7e3dc',
          legsStyle: 'pantalon_casual',
          legsColor: '#344156',
          footwearStyle: 'zapatos',
          footwearColor: '#543e34',
        },
        accessories: {
          glasses: false,
          glassesColor: '#2f3542',
          cap: false,
          capColor: '#4f7a96',
          hat: false,
          hatColor: '#7a5a42',
          scarf: false,
          scarfColor: '#c44b4b',
          watch: false,
          watchColor: '#3b3938',
        },
        defaultAction: 'idle',
        materials: {
          shadingModel: 'anima-toon-3band',
          outlineDefault: true,
          outlineColor: '#302622',
        },
      };
    }

    case 'nino': {
      const name = overrides?.name ?? 'Mateo';
      return {
        format: CHARACTER_CONFIG_FORMAT,
        schemaVersion: CHARACTER_CONFIG_SCHEMA_VERSION,
        id: baseId,
        name,
        shortName: makeShortCharacterName(name),
        role: 'Niño · Personalizado',
        isCustom: true,
        sourceTemplateId: 'nino',
        createdAt: now,
        updatedAt: now,
        body: {
          template: 'nino',
          heightMeters: 1.22,
          build: 'delgada',
          shoulderWidth: 0.94,
          hipWidth: 0.95,
          headScale: 1.12,
          armLength: 0.96,
          legLength: 0.96,
          torsoWidth: 0.95,
          skinColor: '#ebc09b',
        },
        face: {
          faceShape: 'redondo',
          eyeSize: 1.14,
          eyeSpacing: 1.02,
          eyeColor: '#4f3524',
          eyebrowShape: 'suave',
          noseSize: 0.82,
          jawWidth: 0.94,
          mouthSize: 1.04,
          beardStyle: 'ninguna',
          mustacheStyle: 'ninguno',
          facialHairColor: '#624532',
        },
        hair: {
          style: 'corto',
          color: '#624532',
        },
        clothing: {
          torsoStyle: 'camiseta',
          torsoColor: '#c97b42',
          torsoAccentColor: '#e7e3dc',
          legsStyle: 'pantalon_corto',
          legsColor: '#455972',
          footwearStyle: 'tenis',
          footwearColor: '#3b3938',
        },
        accessories: {
          glasses: false,
          glassesColor: '#2f3542',
          cap: false,
          capColor: '#c97b42',
          hat: false,
          hatColor: '#7a5a42',
          scarf: false,
          scarfColor: '#d4a23f',
          watch: false,
          watchColor: '#2f3b4d',
        },
        defaultAction: 'idle',
        materials: {
          shadingModel: 'anima-toon-3band',
          outlineDefault: true,
          outlineColor: '#302622',
        },
      };
    }

    case 'nina': {
      const name = overrides?.name ?? 'Lucía';
      return {
        format: CHARACTER_CONFIG_FORMAT,
        schemaVersion: CHARACTER_CONFIG_SCHEMA_VERSION,
        id: baseId,
        name,
        shortName: makeShortCharacterName(name),
        role: 'Niña · Personalizado',
        isCustom: true,
        sourceTemplateId: 'nina',
        createdAt: now,
        updatedAt: now,
        body: {
          template: 'nina',
          heightMeters: 1.18,
          build: 'delgada',
          shoulderWidth: 0.9,
          hipWidth: 0.96,
          headScale: 1.12,
          armLength: 0.96,
          legLength: 0.96,
          torsoWidth: 0.92,
          skinColor: '#ecc29f',
        },
        face: {
          faceShape: 'redondo',
          eyeSize: 1.16,
          eyeSpacing: 1.02,
          eyeColor: '#3e6a47',
          eyebrowShape: 'suave',
          noseSize: 0.8,
          jawWidth: 0.9,
          mouthSize: 1.02,
          beardStyle: 'ninguna',
          mustacheStyle: 'ninguno',
          facialHairColor: '#563c33',
        },
        hair: {
          style: 'coleta',
          color: '#7c5234',
        },
        clothing: {
          torsoStyle: 'manga_larga',
          torsoColor: '#9c6776',
          torsoAccentColor: '#e7e3dc',
          legsStyle: 'falda',
          legsColor: '#344156',
          footwearStyle: 'tenis',
          footwearColor: '#e7e3dc',
        },
        accessories: {
          glasses: false,
          glassesColor: '#2f3542',
          cap: false,
          capColor: '#9c6776',
          hat: false,
          hatColor: '#b4834b',
          scarf: false,
          scarfColor: '#d4a23f',
          watch: false,
          watchColor: '#9c6776',
        },
        defaultAction: 'idle',
        materials: {
          shadingModel: 'anima-toon-3band',
          outlineDefault: true,
          outlineColor: '#302622',
        },
      };
    }

    case 'adulto_mayor': {
      const name = overrides?.name ?? 'Carmen';
      return {
        format: CHARACTER_CONFIG_FORMAT,
        schemaVersion: CHARACTER_CONFIG_SCHEMA_VERSION,
        id: baseId,
        name,
        shortName: makeShortCharacterName(name),
        role: 'Adulto mayor · Personalizado',
        isCustom: true,
        sourceTemplateId: 'adulto_mayor',
        createdAt: now,
        updatedAt: now,
        body: {
          template: 'adulto_mayor',
          heightMeters: 1.62,
          build: 'media',
          shoulderWidth: 0.94,
          hipWidth: 1.04,
          headScale: 1.0,
          armLength: 0.98,
          legLength: 0.96,
          torsoWidth: 1.0,
          skinColor: '#e0b08d',
        },
        face: {
          faceShape: 'ovalado',
          eyeSize: 0.96,
          eyeSpacing: 1.0,
          eyeColor: '#4f3524',
          eyebrowShape: 'suave',
          noseSize: 1.02,
          jawWidth: 0.96,
          mouthSize: 0.96,
          beardStyle: 'ninguna',
          mustacheStyle: 'ninguno',
          facialHairColor: '#b8b0a7',
        },
        hair: {
          style: 'mono',
          color: '#b8b0a7',
        },
        clothing: {
          torsoStyle: 'chaqueta',
          torsoColor: '#9c6776',
          torsoAccentColor: '#e7e3dc',
          legsStyle: 'pantalon_casual',
          legsColor: '#4a4757',
          footwearStyle: 'zapatos',
          footwearColor: '#584840',
        },
        accessories: {
          glasses: true,
          glassesColor: '#3b3938',
          cap: false,
          capColor: '#5e7f5a',
          hat: false,
          hatColor: '#7a5a42',
          scarf: true,
          scarfColor: '#d4a23f',
          watch: false,
          watchColor: '#584840',
        },
        defaultAction: 'idle',
        materials: {
          shadingModel: 'anima-toon-3band',
          outlineDefault: true,
          outlineColor: '#302622',
        },
      };
    }

    case 'hombre_adulto':
    default: {
      const name = overrides?.name ?? 'Carlos';
      return {
        format: CHARACTER_CONFIG_FORMAT,
        schemaVersion: CHARACTER_CONFIG_SCHEMA_VERSION,
        id: baseId,
        name,
        shortName: makeShortCharacterName(name),
        role: 'Hombre adulto · Personalizado',
        isCustom: true,
        sourceTemplateId: 'hombre_adulto',
        createdAt: now,
        updatedAt: now,
        body: {
          template: 'hombre_adulto',
          heightMeters: 1.78,
          build: 'media',
          shoulderWidth: 1.08,
          hipWidth: 0.96,
          headScale: 1.0,
          armLength: 1.0,
          legLength: 1.0,
          torsoWidth: 1.04,
          skinColor: '#dfa77e',
        },
        face: {
          faceShape: 'cuadrado',
          eyeSize: 1.0,
          eyeSpacing: 1.0,
          eyeColor: '#2e2320',
          eyebrowShape: 'recta',
          noseSize: 1.04,
          jawWidth: 1.06,
          mouthSize: 1.0,
          beardStyle: 'ninguna',
          mustacheStyle: 'ninguno',
          facialHairColor: '#3e2d26',
        },
        hair: {
          style: 'lateral',
          color: '#3e2d26',
        },
        clothing: {
          torsoStyle: 'polo',
          torsoColor: '#5e7f5a',
          torsoAccentColor: '#e7e3dc',
          legsStyle: 'mezclilla',
          legsColor: '#3e4252',
          footwearStyle: 'tenis',
          footwearColor: '#4b3b32',
        },
        accessories: {
          glasses: false,
          glassesColor: '#2f3542',
          cap: false,
          capColor: '#2f3b4d',
          hat: false,
          hatColor: '#584840',
          scarf: false,
          scarfColor: '#4f7a96',
          watch: true,
          watchColor: '#2f3b4d',
        },
        defaultAction: 'idle',
        materials: {
          shadingModel: 'anima-toon-3band',
          outlineDefault: true,
          outlineColor: '#302622',
        },
      };
    }
  }
}

/**
 * Creates an editable custom CharacterConfig cloned from one of the original
 * human ANIMA characters without ever mutating the built-in original.
 */
export function createCharacterConfigFromBuiltIn(
  builtInId: Extract<BuiltInAnimaCharacterId, 'elena-adult-f' | 'daniel' | 'leo' | 'rosa'>
): CharacterConfig {
  switch (builtInId) {
    case 'elena-adult-f': {
      const cfg = createCharacterConfigFromTemplate('mujer_adulta', {
        name: 'Elena (Copia)',
      });
      cfg.sourceTemplateId = 'elena-adult-f';
      cfg.body.heightMeters = 1.7;
      cfg.body.skinColor = '#e8b691';
      cfg.hair = { style: 'largo_lacio', color: '#563c33' };
      cfg.clothing = {
        torsoStyle: 'manga_larga',
        torsoColor: '#4f7a96',
        torsoAccentColor: '#e7e3dc',
        legsStyle: 'pantalon_casual',
        legsColor: '#344156',
        footwearStyle: 'zapatos',
        footwearColor: '#543e34',
      };
      return cfg;
    }
    case 'daniel': {
      const cfg = createCharacterConfigFromTemplate('hombre_adulto', {
        name: 'Daniel (Copia)',
      });
      cfg.sourceTemplateId = 'daniel';
      cfg.body.heightMeters = 1.78;
      cfg.body.skinColor = '#dfa77e';
      cfg.hair = { style: 'corto', color: '#3e2d26' };
      cfg.clothing = {
        torsoStyle: 'camiseta',
        torsoColor: '#5e7f5a',
        torsoAccentColor: '#e7e3dc',
        legsStyle: 'pantalon_casual',
        legsColor: '#3e4252',
        footwearStyle: 'tenis',
        footwearColor: '#4b3b32',
      };
      cfg.accessories.watch = false;
      return cfg;
    }
    case 'leo': {
      const cfg = createCharacterConfigFromTemplate('nino', {
        name: 'Leo (Copia)',
      });
      cfg.sourceTemplateId = 'leo';
      cfg.body.heightMeters = 1.22;
      cfg.body.skinColor = '#ebc09b';
      cfg.hair = { style: 'corto', color: '#624532' };
      cfg.clothing = {
        torsoStyle: 'camiseta',
        torsoColor: '#c97b42',
        torsoAccentColor: '#e7e3dc',
        legsStyle: 'pantalon_casual',
        legsColor: '#455972',
        footwearStyle: 'tenis',
        footwearColor: '#5b473d',
      };
      return cfg;
    }
    case 'rosa': {
      const cfg = createCharacterConfigFromTemplate('adulto_mayor', {
        name: 'Rosa (Copia)',
      });
      cfg.sourceTemplateId = 'rosa';
      cfg.body.heightMeters = 1.62;
      cfg.body.skinColor = '#e0b08d';
      cfg.hair = { style: 'mono', color: '#b8b0a7' };
      cfg.clothing = {
        torsoStyle: 'blusa',
        torsoColor: '#9c6776',
        torsoAccentColor: '#e7e3dc',
        legsStyle: 'pantalon_casual',
        legsColor: '#4a4757',
        footwearStyle: 'zapatos',
        footwearColor: '#584840',
      };
      cfg.accessories.glasses = false;
      cfg.accessories.scarf = false;
      return cfg;
    }
  }
}

export function duplicateCharacterConfig(source: CharacterConfig): CharacterConfig {
  const now = new Date().toISOString();
  const baseName = source.name.replace(/\s*\(Copia(?:\s+\d+)?\)\s*$/i, '').trim() || 'Personaje';
  const nextName = `${baseName} (Copia)`;
  const copy = cloneCharacterConfig(source);
  copy.id = generateCustomCharacterId(nextName);
  copy.name = nextName;
  copy.shortName = makeShortCharacterName(nextName);
  copy.isCustom = true;
  copy.sourceTemplateId = source.id;
  copy.createdAt = now;
  copy.updatedAt = now;
  return copy;
}

/**
 * Pure parametric proportion solver for the modular procedural humanoid rig.
 * Guarantees:
 * - Feet soles always sit precisely on y = 0 regardless of height (0.90m - 2.10m) or legLength.
 * - Head, torso, pelvis, shoulders, arms and legs remain seamlessly connected with zero floating parts.
 * - Animation stride, sit drop, and posture tilt adapt cleanly to body dimensions.
 */
export function computeHumanProportions(config: CharacterConfig): HumanBodyProportions {
  const height = clampNumber(
    config.body.heightMeters,
    BODY_LIMITS.heightMeters.min,
    BODY_LIMITS.heightMeters.max
  );
  const shoulderMul = clampNumber(
    config.body.shoulderWidth,
    BODY_LIMITS.shoulderWidth.min,
    BODY_LIMITS.shoulderWidth.max
  );
  const hipMul = clampNumber(
    config.body.hipWidth,
    BODY_LIMITS.hipWidth.min,
    BODY_LIMITS.hipWidth.max
  );
  const headMul = clampNumber(
    config.body.headScale,
    BODY_LIMITS.headScale.min,
    BODY_LIMITS.headScale.max
  );
  const armMul = clampNumber(
    config.body.armLength,
    BODY_LIMITS.armLength.min,
    BODY_LIMITS.armLength.max
  );
  const legMul = clampNumber(
    config.body.legLength,
    BODY_LIMITS.legLength.min,
    BODY_LIMITS.legLength.max
  );
  const torsoMul = clampNumber(
    config.body.torsoWidth,
    BODY_LIMITS.torsoWidth.min,
    BODY_LIMITS.torsoWidth.max
  );

  // Build modifiers
  let widthFactor = 1.0;
  let depthFactor = 1.0;
  let chestBoost = 1.0;
  let limbFactor = 1.0;
  switch (config.body.build) {
    case 'delgada':
      widthFactor = 0.84;
      depthFactor = 0.84;
      chestBoost = 0.94;
      limbFactor = 0.85;
      break;
    case 'robusta':
      widthFactor = 1.22;
      depthFactor = 1.24;
      chestBoost = 1.06;
      limbFactor = 1.18;
      break;
    case 'musculosa':
      widthFactor = 1.16;
      depthFactor = 1.14;
      chestBoost = 1.22;
      limbFactor = 1.18;
      break;
    case 'media':
    default:
      break;
  }

  const isChildScale =
    config.body.template === 'nino' || config.body.template === 'nina' || height < 1.32;
  const isOlderPosture = config.body.template === 'adulto_mayor';
  const scaleRef = height / 1.72;

  // Footwear height scales slightly with stature and shoe type (boots slightly taller, sandals flatter)
  const footwearFactor =
    config.clothing.footwearStyle === 'botas'
      ? 1.08
      : config.clothing.footwearStyle === 'sandalias'
        ? 0.72
        : 1.0;
  const footHeight = clampNumber(0.092 * Math.pow(scaleRef, 0.75) * footwearFactor, 0.052, 0.125);
  const footHalfH = footHeight * 0.5;

  // Head height proportion (children have proportionally slightly larger heads in ANIMA style)
  const baseHeadRatio = isChildScale ? 0.175 : 0.145;
  const headH = clampNumber(height * baseHeadRatio * headMul, 0.175, 0.34);
  const headW = headH * 0.91;
  const headD = headH * 0.87;
  const neckH = headH * 0.16;

  // Remaining body height below head+neck is split between legs and torso, honoring legLength slider
  // while always preserving exact totalHeight from y=0 to crown!
  const remaining = Math.max(0.45, height - headH - neckH * 0.65 - footHeight);
  const baseLegFraction = isChildScale ? 0.5 : 0.535;
  const legFraction = clampNumber(baseLegFraction * (0.72 + 0.28 * legMul), 0.42, 0.62);
  const legLength = remaining * legFraction;
  const torsoH = remaining - legLength;
  const hipY = footHeight + legLength;

  // Torso, chest, waist, pelvis volumes
  const baseTorsoW = height * 0.195;
  const torsoW = baseTorsoW * widthFactor * torsoMul;
  const torsoD = height * 0.128 * depthFactor * (0.85 + 0.15 * torsoMul);
  const chestW = torsoW * chestBoost * (0.76 + 0.24 * shoulderMul);
  const chestD = torsoD * (config.body.build === 'musculosa' ? 1.12 : 1.02);
  const waistW =
    torsoW *
    (config.body.build === 'robusta'
      ? 1.06
      : config.body.build === 'musculosa'
        ? 0.88
        : config.body.template === 'mujer_adulta'
          ? 0.86
          : 0.94);
  const pelvisW = baseTorsoW * 0.96 * widthFactor * hipMul;
  const pelvisD = torsoD * (0.94 + 0.12 * hipMul);

  // Shoulders anchored tightly to upper chest sides so arms never float
  const shoulderHalfW = Math.max(chestW * 0.52, baseTorsoW * 0.54 * widthFactor * shoulderMul);
  const shoulderY = hipY + torsoH * 0.86;
  const headY = hipY + torsoH + neckH * 0.45 + headH * 0.48;

  // Legs spacing derived from pelvis width
  const legColX = clampNumber(pelvisW * 0.27, 0.055, 0.165);
  const thighW = clampNumber(height * 0.072 * limbFactor * (0.85 + 0.15 * hipMul), 0.068, 0.195);
  const shinW = thighW * 0.82;

  // Arms anchored at shoulderY with length controlled by armLength slider
  const baseArmTotal = torsoH * 0.92 + legLength * 0.18;
  const totalArmLen = clampNumber(baseArmTotal * armMul, 0.28, 0.92);
  const upperArmLen = totalArmLen * 0.49;
  const forearmLen = totalArmLen * 0.47;
  const armThickness = clampNumber(height * 0.052 * limbFactor, 0.048, 0.145);
  const handRadius = armThickness * 0.84;

  // Proportion-aware animation parameters
  const strideLength = clampNumber(legLength * 0.28, 0.1, 0.3);
  const stepLift = clampNumber(legLength * 0.125, 0.045, 0.13);
  const gaitFreq = isChildScale ? 5.2 : isOlderPosture ? 3.9 : 4.55;
  const postureTilt = isOlderPosture ? 0.08 : 0.015;
  const sitDrop = clampNumber(legLength * 0.34, 0.14, 0.36);

  return {
    totalHeight: height,
    footHeight,
    footHalfH,
    legLength,
    hipY,
    torsoH,
    torsoW,
    torsoD,
    chestW,
    chestD,
    waistW,
    pelvisW,
    pelvisD,
    shoulderHalfW,
    shoulderY,
    neckH,
    headY,
    headW,
    headH,
    headD,
    legColX,
    thighW,
    shinW,
    upperArmLen,
    forearmLen,
    armThickness,
    handRadius,
    strideLength,
    stepLift,
    gaitFreq,
    postureTilt,
    sitDrop,
    isChildScale,
    isOlderPosture,
  };
}

export function characterConfigToDescriptor(config: CharacterConfig): AnimaCharacterDescriptor {
  return {
    id: config.id,
    name: config.name,
    shortName: config.shortName || makeShortCharacterName(config.name),
    role: config.role || 'Personaje personalizado',
    sourceType: 'procedural',
    heightMeters: config.body.heightMeters,
    kind: 'human',
    supportedAnimations: HUMAN_ANIMATIONS,
    palette: {
      skin: config.body.skinColor,
      hair: config.hair.color,
      shirt: config.clothing.torsoColor,
      pants: config.clothing.legsColor,
      shoes: config.clothing.footwearColor,
    },
    isCustom: config.isCustom,
    config,
  };
}

export function computeCreatorCameraPose(
  config: CharacterConfig,
  view: CreatorCameraViewId,
  viewportAspect: number
): AnimaCharacterCameraPose {
  const props = computeHumanProportions(config);
  const aspect = Math.max(
    0.35,
    Math.min(3, Number.isFinite(viewportAspect) ? viewportAspect : 16 / 9)
  );
  const isPortrait = aspect < 0.85;
  const heightRatio = Math.max(0.68, props.totalHeight / 1.72);
  const portraitScale = isPortrait ? 1.32 : 1.0;

  if (view === 'primer_plano') {
    const faceDist = Math.max(0.85, props.headH * 3.85) * (isPortrait ? 1.18 : 1.0);
    const faceY = props.headY + props.headH * 0.04;
    return {
      position: [
        Number((faceDist * 0.22).toFixed(2)),
        Number((faceY + 0.04).toFixed(2)),
        Number(faceDist.toFixed(2)),
      ],
      target: [0, Number((faceY - (isPortrait ? 0.04 : 0)).toFixed(2)), 0],
      fov: 32,
      minDistance: 0.45,
      maxDistance: 4.0,
    };
  }

  const dist = 3.35 * heightRatio * portraitScale;
  const targetY = props.totalHeight * (isPortrait ? 0.43 : 0.47);
  const camY = props.totalHeight * 0.62 * (isPortrait ? 1.04 : 1.0);

  if (view === 'lateral') {
    return {
      position: [Number(dist.toFixed(2)), Number(camY.toFixed(2)), Number((dist * 0.16).toFixed(2))],
      target: [0, Number(targetY.toFixed(2)), 0],
      fov: 34,
      minDistance: 0.85,
      maxDistance: 7.2,
    };
  }

  if (view === 'posterior') {
    return {
      position: [
        Number((-dist * 0.26).toFixed(2)),
        Number(camY.toFixed(2)),
        Number((-dist * 0.96).toFixed(2)),
      ],
      target: [0, Number(targetY.toFixed(2)), 0],
      fov: 34,
      minDistance: 0.85,
      maxDistance: 7.2,
    };
  }

  // Frontal (slight 3/4 warmth so silhouette reads with depth)
  return {
    position: [
      Number((dist * 0.24).toFixed(2)),
      Number(camY.toFixed(2)),
      Number((dist * 0.97).toFixed(2)),
    ],
    target: [0, Number(targetY.toFixed(2)), 0],
    fov: 34,
    minDistance: 0.85,
    maxDistance: 7.2,
  };
}

// ── Strict Schema Validation & Versioned JSON Export / Import ────────────────

const VALID_TEMPLATES = new Set<string>(BODY_TEMPLATES.map((t) => t.id));
const VALID_BUILDS = new Set<string>(BODY_BUILDS.map((b) => b.id));
const VALID_FACE_SHAPES = new Set<string>(FACE_SHAPES.map((f) => f.id));
const VALID_EYEBROWS = new Set<string>(EYEBROW_SHAPES.map((e) => e.id));
const VALID_BEARDS = new Set<string>(BEARD_STYLES.map((b) => b.id));
const VALID_MUSTACHES = new Set<string>(MUSTACHE_STYLES.map((m) => m.id));
const VALID_HAIRS = new Set<string>(HAIR_STYLES.map((h) => h.id));
const VALID_TORSOS = new Set<string>(TORSO_CLOTHING_OPTIONS.map((t) => t.id));
const VALID_LEGS = new Set<string>(LEGS_CLOTHING_OPTIONS.map((l) => l.id));
const VALID_FOOTWEAR = new Set<string>(FOOTWEAR_OPTIONS.map((f) => f.id));
const VALID_HUMAN_ACTIONS = new Set<string>(HUMAN_ANIMATIONS);

export type CharacterConfigValidationResult =
  | { ok: true; config: CharacterConfig }
  | { ok: false; errors: string[] };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function checkRange(
  val: unknown,
  min: number,
  max: number,
  label: string,
  errors: string[]
): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) {
    errors.push(`El campo "${label}" debe ser un número válido.`);
    return min;
  }
  if (val < min - 1e-6 || val > max + 1e-6) {
    errors.push(`"${label}" está fuera de rango (${min} a ${max}).`);
    return clampNumber(val, min, max);
  }
  return clampNumber(val, min, max);
}

function checkEnum<T extends string>(
  val: unknown,
  allowed: Set<string>,
  label: string,
  fallback: T,
  errors: string[]
): T {
  if (typeof val !== 'string' || !allowed.has(val)) {
    errors.push(`Valor no válido en "${label}".`);
    return fallback;
  }
  return val as T;
}

function checkHex(
  val: unknown,
  label: string,
  fallback: string,
  errors: string[]
): string {
  if (!isValidHexColor(val)) {
    errors.push(`Color hexadecimal inválido en "${label}".`);
    return fallback;
  }
  return val.trim().toLowerCase();
}

function checkBool(val: unknown, label: string, errors: string[]): boolean {
  if (typeof val !== 'boolean') {
    errors.push(`"${label}" debe ser verdadero o falso.`);
    return false;
  }
  return val;
}

export function validateCharacterConfig(input: unknown): CharacterConfigValidationResult {
  const errors: string[] = [];
  if (!isRecord(input)) {
    return { ok: false, errors: ['El archivo no contiene un objeto JSON de personaje válido.'] };
  }

  if (input.format !== CHARACTER_CONFIG_FORMAT) {
    errors.push(`Formato no reconocido (se esperaba "${CHARACTER_CONFIG_FORMAT}").`);
  }
  if (input.schemaVersion !== CHARACTER_CONFIG_SCHEMA_VERSION) {
    errors.push(`Versión de esquema no compatible (se esperaba v${CHARACTER_CONFIG_SCHEMA_VERSION}).`);
  }

  const rawName = typeof input.name === 'string' ? input.name.trim() : '';
  if (!rawName || rawName.length > 48) {
    errors.push('El nombre del personaje debe tener entre 1 y 48 caracteres.');
  }

  const rawId = typeof input.id === 'string' && input.id.trim().length > 0
    ? input.id.trim()
    : generateCustomCharacterId(rawName || 'importado');

  if (!isRecord(input.body)) errors.push('Falta la sección "body".');
  if (!isRecord(input.face)) errors.push('Falta la sección "face".');
  if (!isRecord(input.hair)) errors.push('Falta la sección "hair".');
  if (!isRecord(input.clothing)) errors.push('Falta la sección "clothing".');
  if (!isRecord(input.accessories)) errors.push('Falta la sección "accessories".');

  if (errors.length > 0 && (!isRecord(input.body) || !isRecord(input.face) || !isRecord(input.hair) || !isRecord(input.clothing) || !isRecord(input.accessories))) {
    return { ok: false, errors };
  }

  const b = input.body as Record<string, unknown>;
  const f = input.face as Record<string, unknown>;
  const h = input.hair as Record<string, unknown>;
  const c = input.clothing as Record<string, unknown>;
  const a = input.accessories as Record<string, unknown>;
  const m = isRecord(input.materials) ? input.materials : null;

  const body: CharacterBodyConfig = {
    template: checkEnum(b.template, VALID_TEMPLATES, 'body.template', 'hombre_adulto', errors),
    heightMeters: checkRange(
      b.heightMeters,
      BODY_LIMITS.heightMeters.min,
      BODY_LIMITS.heightMeters.max,
      'body.heightMeters',
      errors
    ),
    build: checkEnum(b.build, VALID_BUILDS, 'body.build', 'media', errors),
    shoulderWidth: checkRange(
      b.shoulderWidth,
      BODY_LIMITS.shoulderWidth.min,
      BODY_LIMITS.shoulderWidth.max,
      'body.shoulderWidth',
      errors
    ),
    hipWidth: checkRange(
      b.hipWidth,
      BODY_LIMITS.hipWidth.min,
      BODY_LIMITS.hipWidth.max,
      'body.hipWidth',
      errors
    ),
    headScale: checkRange(
      b.headScale,
      BODY_LIMITS.headScale.min,
      BODY_LIMITS.headScale.max,
      'body.headScale',
      errors
    ),
    armLength: checkRange(
      b.armLength,
      BODY_LIMITS.armLength.min,
      BODY_LIMITS.armLength.max,
      'body.armLength',
      errors
    ),
    legLength: checkRange(
      b.legLength,
      BODY_LIMITS.legLength.min,
      BODY_LIMITS.legLength.max,
      'body.legLength',
      errors
    ),
    torsoWidth: checkRange(
      b.torsoWidth,
      BODY_LIMITS.torsoWidth.min,
      BODY_LIMITS.torsoWidth.max,
      'body.torsoWidth',
      errors
    ),
    skinColor: checkHex(b.skinColor, 'body.skinColor', '#e8b691', errors),
  };

  const face: CharacterFaceConfig = {
    faceShape: checkEnum(f.faceShape, VALID_FACE_SHAPES, 'face.faceShape', 'ovalado', errors),
    eyeSize: checkRange(
      f.eyeSize,
      FACE_LIMITS.eyeSize.min,
      FACE_LIMITS.eyeSize.max,
      'face.eyeSize',
      errors
    ),
    eyeSpacing: checkRange(
      f.eyeSpacing,
      FACE_LIMITS.eyeSpacing.min,
      FACE_LIMITS.eyeSpacing.max,
      'face.eyeSpacing',
      errors
    ),
    eyeColor: checkHex(f.eyeColor, 'face.eyeColor', '#2e2320', errors),
    eyebrowShape: checkEnum(f.eyebrowShape, VALID_EYEBROWS, 'face.eyebrowShape', 'recta', errors),
    noseSize: checkRange(
      f.noseSize,
      FACE_LIMITS.noseSize.min,
      FACE_LIMITS.noseSize.max,
      'face.noseSize',
      errors
    ),
    jawWidth: checkRange(
      f.jawWidth,
      FACE_LIMITS.jawWidth.min,
      FACE_LIMITS.jawWidth.max,
      'face.jawWidth',
      errors
    ),
    mouthSize: checkRange(
      f.mouthSize,
      FACE_LIMITS.mouthSize.min,
      FACE_LIMITS.mouthSize.max,
      'face.mouthSize',
      errors
    ),
    beardStyle: checkEnum(f.beardStyle, VALID_BEARDS, 'face.beardStyle', 'ninguna', errors),
    mustacheStyle: checkEnum(f.mustacheStyle, VALID_MUSTACHES, 'face.mustacheStyle', 'ninguno', errors),
    facialHairColor: checkHex(f.facialHairColor, 'face.facialHairColor', '#3e2d26', errors),
  };

  const hair: CharacterHairConfig = {
    style: checkEnum(h.style, VALID_HAIRS, 'hair.style', 'corto', errors),
    color: checkHex(h.color, 'hair.color', '#3e2d26', errors),
  };

  const clothing: CharacterClothingConfig = {
    torsoStyle: checkEnum(c.torsoStyle, VALID_TORSOS, 'clothing.torsoStyle', 'camiseta', errors),
    torsoColor: checkHex(c.torsoColor, 'clothing.torsoColor', '#4f7a96', errors),
    torsoAccentColor: checkHex(c.torsoAccentColor, 'clothing.torsoAccentColor', '#e7e3dc', errors),
    legsStyle: checkEnum(c.legsStyle, VALID_LEGS, 'clothing.legsStyle', 'pantalon_casual', errors),
    legsColor: checkHex(c.legsColor, 'clothing.legsColor', '#344156', errors),
    footwearStyle: checkEnum(c.footwearStyle, VALID_FOOTWEAR, 'clothing.footwearStyle', 'tenis', errors),
    footwearColor: checkHex(c.footwearColor, 'clothing.footwearColor', '#4b3b32', errors),
  };

  const accessories: CharacterAccessoriesConfig = {
    glasses: checkBool(a.glasses, 'accessories.glasses', errors),
    glassesColor: checkHex(a.glassesColor, 'accessories.glassesColor', '#2f3542', errors),
    cap: checkBool(a.cap, 'accessories.cap', errors),
    capColor: checkHex(a.capColor, 'accessories.capColor', '#2f3b4d', errors),
    hat: checkBool(a.hat, 'accessories.hat', errors),
    hatColor: checkHex(a.hatColor, 'accessories.hatColor', '#7a5a42', errors),
    scarf: checkBool(a.scarf, 'accessories.scarf', errors),
    scarfColor: checkHex(a.scarfColor, 'accessories.scarfColor', '#c44b4b', errors),
    watch: checkBool(a.watch, 'accessories.watch', errors),
    watchColor: checkHex(a.watchColor, 'accessories.watchColor', '#2f3b4d', errors),
  };

  const defaultAction =
    input.defaultAction === undefined
      ? ('idle' as AnimaActionId)
      : checkEnum<AnimaActionId>(
          input.defaultAction,
          VALID_HUMAN_ACTIONS,
          'defaultAction',
          'idle',
          errors
        );

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  let validatedOutfit: OutfitConfig | undefined;
  if (input.outfit !== undefined && input.outfit !== null) {
    const outfitRes = validateOutfitConfig(input.outfit);
    if (outfitRes.ok && outfitRes.outfit) {
      validatedOutfit = outfitRes.outfit;
    }
  }

  const now = new Date().toISOString();
  const safeId = rawId.startsWith('custom-') ? rawId : `custom-${rawId}`;
  const config: CharacterConfig = {
    format: CHARACTER_CONFIG_FORMAT,
    schemaVersion: CHARACTER_CONFIG_SCHEMA_VERSION,
    id: safeId,
    name: rawName,
    shortName:
      typeof input.shortName === 'string' && input.shortName.trim().length > 0
        ? input.shortName.trim().slice(0, 14)
        : makeShortCharacterName(rawName),
    role:
      typeof input.role === 'string' && input.role.trim().length > 0
        ? input.role.trim().slice(0, 64)
        : 'Personaje personalizado',
    isCustom: true,
    sourceTemplateId:
      typeof input.sourceTemplateId === 'string' ? input.sourceTemplateId : undefined,
    createdAt: typeof input.createdAt === 'string' ? input.createdAt : now,
    updatedAt: typeof input.updatedAt === 'string' ? input.updatedAt : now,
    body,
    face,
    hair,
    clothing,
    accessories,
    ...(validatedOutfit ? { outfit: validatedOutfit } : {}),
    defaultAction,
    materials: {
      shadingModel: 'anima-toon-3band',
      outlineDefault: m && typeof m.outlineDefault === 'boolean' ? m.outlineDefault : true,
      outlineColor:
        m && isValidHexColor(m.outlineColor) ? m.outlineColor.toLowerCase() : '#302622',
    },
  };

  return { ok: true, config };
}

export function serializeCharacterConfig(config: CharacterConfig): string {
  const clean: CharacterConfig = {
    ...cloneCharacterConfig(config),
    format: CHARACTER_CONFIG_FORMAT,
    schemaVersion: CHARACTER_CONFIG_SCHEMA_VERSION,
    isCustom: true,
    shortName: makeShortCharacterName(config.name),
  };
  return JSON.stringify(clean, null, 2);
}

export function parseCharacterConfigJson(jsonText: string): CharacterConfigValidationResult {
  if (typeof jsonText !== 'string' || !jsonText.trim()) {
    return { ok: false, errors: ['El archivo JSON está vacío.'] };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return { ok: false, errors: ['El archivo no tiene sintaxis JSON válida.'] };
  }
  return validateCharacterConfig(parsed);
}

// ── Persistent Browser Storage ───────────────────────────────────────────────

export interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}

function getDefaultStorage(): StorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function loadCustomCharacters(storage?: StorageLike | null): CharacterConfig[] {
  const store = storage !== undefined ? storage : getDefaultStorage();
  if (!store) return [];
  try {
    const raw = store.getItem(CUSTOM_CHARACTERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const valid: CharacterConfig[] = [];
    const seen = new Set<string>();
    for (const item of parsed) {
      const res = validateCharacterConfig(item);
      if (res.ok && !seen.has(res.config.id)) {
        seen.add(res.config.id);
        valid.push(res.config);
      }
    }
    return valid;
  } catch {
    return [];
  }
}

export function saveCustomCharacters(
  characters: readonly CharacterConfig[],
  storage?: StorageLike | null
): boolean {
  const store = storage !== undefined ? storage : getDefaultStorage();
  if (!store) return false;
  try {
    const payload = characters.map((c) => ({
      ...cloneCharacterConfig(c),
      format: CHARACTER_CONFIG_FORMAT,
      schemaVersion: CHARACTER_CONFIG_SCHEMA_VERSION,
      isCustom: true,
    }));
    store.setItem(CUSTOM_CHARACTERS_STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}
