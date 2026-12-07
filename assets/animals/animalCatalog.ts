import {
  ANIMAL_CONFIG_SCHEMA_VERSION,
  clampNum,
  cloneAnimalConfig,
  generateCustomAnimalId,
  makeShortAnimalName,
  sanitizeHexColor,
  type AnimalAccessoriesConfig,
  type AnimalAgeStage,
  type AnimalAnatomyConfig,
  type AnimalAnimationId,
  type AnimalBehaviorId,
  type AnimalCategoryId,
  type AnimalCoatConfig,
  type AnimalCoatPattern,
  type AnimalCoatType,
  type AnimalComputedProportions,
  type AnimalConfig,
  type AnimalEarOrientation,
  type AnimalRigFamily,
  type AnimalSpeciesId,
  type AnimalSpeciesLimits,
} from './animalConfig';

export interface AnimalSpeciesDefinition {
  id: AnimalSpeciesId;
  name: string;
  shortName: string;
  category: AnimalCategoryId;
  rigFamily: AnimalRigFamily;
  summary: string;
  /** Standing shoulder height in meters at overallSize = 1, adult */
  baseShoulderHeight: number;
  baseBodyLength: number;
  baseBodyWidth: number;
  baseChestHeight: number;
  baseRumpRatio: number;
  baseNeckLength: number;
  baseNeckRadius: number;
  neckBasePitch: number;
  baseHeadW: number;
  baseHeadH: number;
  baseHeadD: number;
  baseSnoutW: number;
  baseSnoutH: number;
  baseSnoutL: number;
  snoutDropY: number;
  baseEarLen: number;
  baseEarWidth: number;
  baseEarDepth: number;
  defaultEarOrientation: AnimalEarOrientation;
  earShape: AnimalComputedProportions['earShape'];
  baseLegLength: number;
  frontLegSpreadRatio: number;
  hindLegSpreadRatio: number;
  baseUpperLegThick: number;
  baseLowerLegThick: number;
  basePawW: number;
  basePawH: number;
  basePawL: number;
  footType: AnimalComputedProportions['footType'];
  baseTailLength: number;
  baseTailRadius: number;
  tailSegments: number;
  tailStyle: AnimalComputedProportions['tailStyle'];
  eyeScale: number;
  eyeSideOffset: number;
  hasHorseMane?: boolean;
  hasLionMane?: boolean;
  hasHorns?: 'none' | 'cow' | 'goat';
  hasAntlers?: boolean;
  hasUdder?: boolean;
  hasPigSnout?: boolean;
  hasWoolFleece?: boolean;
  hasShoulderHump?: boolean;
  hasChinBeard?: boolean;
  hasCheekRuff?: boolean;
  supportsCollar: boolean;
  supportsHarness: boolean;
  supportsSaddle: boolean;
  supportsHalter: boolean;
  limits: AnimalSpeciesLimits;
  defaultCoat: AnimalCoatConfig;
  defaultEyeColor: string;
  defaultAnimation: AnimalAnimationId;
  palettePresets: readonly AnimalCoatConfig[];
}

export interface AnimalBreedPreset {
  id: string;
  species: AnimalSpeciesId;
  name: string;
  shortName: string;
  summary: string;
  anatomyPatch: Partial<AnimalAnatomyConfig>;
  coat: AnimalCoatConfig;
  earShapeOverride?: AnimalComputedProportions['earShape'];
  tailStyleOverride?: AnimalComputedProportions['tailStyle'];
  hasCheekRuffOverride?: boolean;
}

export const ANIMAL_CATEGORIES: readonly {
  id: AnimalCategoryId;
  label: string;
  shortLabel: string;
}[] = [
  { id: 'domesticos', label: 'Domésticos', shortLabel: 'Domésticos' },
  { id: 'granja', label: 'De granja', shortLabel: 'Granja' },
  { id: 'silvestres', label: 'Silvestres', shortLabel: 'Silvestres' },
];

const DEFAULT_LIMITS_SMALL: AnimalSpeciesLimits = {
  overallSize: [0.65, 1.38],
  build: [0.74, 1.36],
  bodyLength: [0.78, 1.28],
  torsoWidth: [0.76, 1.32],
  headSize: [0.8, 1.28],
  neckLength: [0.75, 1.3],
  limbLength: [0.72, 1.3],
  pawSize: [0.8, 1.3],
  snoutLength: [0.45, 1.4],
  earSize: [0.65, 1.5],
  tailLength: [0.3, 1.4],
  tailThickness: [0.6, 1.55],
};

const DEFAULT_LIMITS_LARGE: AnimalSpeciesLimits = {
  overallSize: [0.74, 1.28],
  build: [0.78, 1.34],
  bodyLength: [0.82, 1.24],
  torsoWidth: [0.8, 1.3],
  headSize: [0.82, 1.2],
  neckLength: [0.78, 1.28],
  limbLength: [0.8, 1.24],
  pawSize: [0.82, 1.26],
  snoutLength: [0.75, 1.3],
  earSize: [0.72, 1.4],
  tailLength: [0.4, 1.35],
  tailThickness: [0.68, 1.45],
};

export const ANIMAL_SPECIES_CATALOG: readonly AnimalSpeciesDefinition[] = [
  // ── DOMÉSTICOS (3) ────────────────────────────────────────────────────────
  {
    id: 'gato',
    name: 'Gato',
    shortName: 'Gato',
    category: 'domesticos',
    rigFamily: 'felido',
    summary: 'Felino ágil, orejas triangulares, lomo flexible y cola larga',
    baseShoulderHeight: 0.30,
    baseBodyLength: 0.44,
    baseBodyWidth: 0.15,
    baseChestHeight: 0.155,
    baseRumpRatio: 0.98,
    baseNeckLength: 0.095,
    baseNeckRadius: 0.048,
    neckBasePitch: 0.58,
    baseHeadW: 0.145,
    baseHeadH: 0.125,
    baseHeadD: 0.132,
    baseSnoutW: 0.068,
    baseSnoutH: 0.048,
    baseSnoutL: 0.042,
    snoutDropY: -0.022,
    baseEarLen: 0.072,
    baseEarWidth: 0.056,
    baseEarDepth: 0.036,
    defaultEarOrientation: 'erguidas',
    earShape: 'pointed',
    baseLegLength: 0.215,
    frontLegSpreadRatio: 0.42,
    hindLegSpreadRatio: 0.44,
    baseUpperLegThick: 0.054,
    baseLowerLegThick: 0.036,
    basePawW: 0.044,
    basePawH: 0.026,
    basePawL: 0.058,
    footType: 'paw',
    baseTailLength: 0.34,
    baseTailRadius: 0.026,
    tailSegments: 5,
    tailStyle: 'sleek',
    eyeScale: 1.08,
    eyeSideOffset: 0.26,
    supportsCollar: true,
    supportsHarness: true,
    supportsSaddle: false,
    supportsHalter: false,
    limits: { ...DEFAULT_LIMITS_SMALL, overallSize: [0.72, 1.45], snoutLength: [0.42, 1.25] },
    defaultCoat: {
      coatType: 'pelo_corto',
      pattern: 'atigrado',
      primaryColor: '#c98548',
      secondaryColor: '#5c3b27',
      tertiaryColor: '#efe1cb',
    },
    defaultEyeColor: '#6f9446',
    defaultAnimation: 'reposo',
    palettePresets: [
      { coatType: 'pelo_corto', pattern: 'atigrado', primaryColor: '#c98548', secondaryColor: '#5c3b27', tertiaryColor: '#efe1cb' },
      { coatType: 'pelo_corto', pattern: 'bicolor', primaryColor: '#29292e', secondaryColor: '#f2eee7', tertiaryColor: '#e0cfc0' },
      { coatType: 'pelo_corto', pattern: 'tricolor', primaryColor: '#f4efe6', secondaryColor: '#cc7435', tertiaryColor: '#2c2725' },
    ],
  },
  {
    id: 'perro',
    name: 'Perro',
    shortName: 'Perro',
    category: 'domesticos',
    rigFamily: 'canido',
    summary: 'Cánido doméstico con razas de proporciones y hocicos diferenciados',
    baseShoulderHeight: 0.56,
    baseBodyLength: 0.68,
    baseBodyWidth: 0.24,
    baseChestHeight: 0.265,
    baseRumpRatio: 0.88,
    baseNeckLength: 0.16,
    baseNeckRadius: 0.082,
    neckBasePitch: 0.62,
    baseHeadW: 0.185,
    baseHeadH: 0.168,
    baseHeadD: 0.195,
    baseSnoutW: 0.098,
    baseSnoutH: 0.078,
    baseSnoutL: 0.125,
    snoutDropY: -0.022,
    baseEarLen: 0.11,
    baseEarWidth: 0.072,
    baseEarDepth: 0.038,
    defaultEarOrientation: 'semicaidas',
    earShape: 'floppy',
    baseLegLength: 0.365,
    frontLegSpreadRatio: 0.44,
    hindLegSpreadRatio: 0.46,
    baseUpperLegThick: 0.082,
    baseLowerLegThick: 0.052,
    basePawW: 0.068,
    basePawH: 0.036,
    basePawL: 0.088,
    footType: 'paw',
    baseTailLength: 0.34,
    baseTailRadius: 0.038,
    tailSegments: 4,
    tailStyle: 'bushy',
    eyeScale: 1.0,
    eyeSideOffset: 0.24,
    supportsCollar: true,
    supportsHarness: true,
    supportsSaddle: false,
    supportsHalter: false,
    limits: {
      ...DEFAULT_LIMITS_SMALL,
      overallSize: [0.42, 1.48],
      snoutLength: [0.32, 1.48],
      earSize: [0.6, 1.65],
      tailLength: [0.18, 1.4],
    },
    defaultCoat: {
      coatType: 'pelo_corto',
      pattern: 'bicolor',
      primaryColor: '#c38c52',
      secondaryColor: '#3a2d25',
      tertiaryColor: '#eadac3',
    },
    defaultEyeColor: '#563925',
    defaultAnimation: 'reposo',
    palettePresets: [
      { coatType: 'pelo_corto', pattern: 'bicolor', primaryColor: '#c38c52', secondaryColor: '#3a2d25', tertiaryColor: '#eadac3' },
      { coatType: 'pelo_corto', pattern: 'solido', primaryColor: '#dfba82', secondaryColor: '#b38951', tertiaryColor: '#f2e6d0' },
      { coatType: 'pelo_corto', pattern: 'manchado', primaryColor: '#f3f1ed', secondaryColor: '#252529', tertiaryColor: '#d9d4cb' },
    ],
  },
  {
    id: 'conejo',
    name: 'Conejo',
    shortName: 'Conejo',
    category: 'domesticos',
    rigFamily: 'lagomorfo',
    summary: 'Lagomorfo compacto de orejas muy largas, ancas fuertes y cola pompón',
    baseShoulderHeight: 0.24,
    baseBodyLength: 0.34,
    baseBodyWidth: 0.17,
    baseChestHeight: 0.16,
    baseRumpRatio: 1.24,
    baseNeckLength: 0.055,
    baseNeckRadius: 0.052,
    neckBasePitch: 0.45,
    baseHeadW: 0.118,
    baseHeadH: 0.105,
    baseHeadD: 0.125,
    baseSnoutW: 0.062,
    baseSnoutH: 0.048,
    baseSnoutL: 0.052,
    snoutDropY: -0.018,
    baseEarLen: 0.165,
    baseEarWidth: 0.048,
    baseEarDepth: 0.024,
    defaultEarOrientation: 'erguidas',
    earShape: 'long',
    baseLegLength: 0.155,
    frontLegSpreadRatio: 0.38,
    hindLegSpreadRatio: 0.52,
    baseUpperLegThick: 0.072,
    baseLowerLegThick: 0.038,
    basePawW: 0.046,
    basePawH: 0.025,
    basePawL: 0.095,
    footType: 'rabbit_paw',
    baseTailLength: 0.075,
    baseTailRadius: 0.046,
    tailSegments: 1,
    tailStyle: 'pom',
    eyeScale: 1.16,
    eyeSideOffset: 0.36,
    supportsCollar: true,
    supportsHarness: true,
    supportsSaddle: false,
    supportsHalter: false,
    limits: { ...DEFAULT_LIMITS_SMALL, earSize: [0.75, 1.55], tailLength: [0.65, 1.35] },
    defaultCoat: {
      coatType: 'pelo_abundante',
      pattern: 'bicolor',
      primaryColor: '#e5dacb',
      secondaryColor: '#9e7c61',
      tertiaryColor: '#f8f5ef',
    },
    defaultEyeColor: '#4e3528',
    defaultAnimation: 'reposo',
    palettePresets: [
      { coatType: 'pelo_abundante', pattern: 'bicolor', primaryColor: '#e5dacb', secondaryColor: '#9e7c61', tertiaryColor: '#f8f5ef' },
      { coatType: 'pelo_abundante', pattern: 'solido', primaryColor: '#f4f0e9', secondaryColor: '#d9cfc2', tertiaryColor: '#ffffff' },
      { coatType: 'pelo_corto', pattern: 'manchado', primaryColor: '#f2ede5', secondaryColor: '#3f352e', tertiaryColor: '#c9b7a2' },
    ],
  },

  // ── DE GRANJA (6) ─────────────────────────────────────────────────────────
  {
    id: 'caballo',
    name: 'Caballo',
    shortName: 'Caballo',
    category: 'granja',
    rigFamily: 'equido',
    summary: 'Équido esbelto de cuello arqueado con crin, patas largas, cascos y montura',
    baseShoulderHeight: 1.54,
    baseBodyLength: 1.62,
    baseBodyWidth: 0.54,
    baseChestHeight: 0.62,
    baseRumpRatio: 1.04,
    baseNeckLength: 0.72,
    baseNeckRadius: 0.175,
    neckBasePitch: 0.94,
    baseHeadW: 0.24,
    baseHeadH: 0.25,
    baseHeadD: 0.30,
    baseSnoutW: 0.155,
    baseSnoutH: 0.16,
    baseSnoutL: 0.34,
    snoutDropY: -0.045,
    baseEarLen: 0.145,
    baseEarWidth: 0.068,
    baseEarDepth: 0.045,
    defaultEarOrientation: 'erguidas',
    earShape: 'pointed',
    baseLegLength: 1.06,
    frontLegSpreadRatio: 0.42,
    hindLegSpreadRatio: 0.44,
    baseUpperLegThick: 0.165,
    baseLowerLegThick: 0.088,
    basePawW: 0.118,
    basePawH: 0.095,
    basePawL: 0.135,
    footType: 'hoof',
    baseTailLength: 0.86,
    baseTailRadius: 0.072,
    tailSegments: 4,
    tailStyle: 'horse',
    eyeScale: 0.95,
    eyeSideOffset: 0.44,
    hasHorseMane: true,
    supportsCollar: false,
    supportsHarness: true,
    supportsSaddle: true,
    supportsHalter: true,
    limits: DEFAULT_LIMITS_LARGE,
    defaultCoat: {
      coatType: 'pelo_corto',
      pattern: 'degradado',
      primaryColor: '#8d512e',
      secondaryColor: '#2c1e18',
      tertiaryColor: '#f2ece1',
    },
    defaultEyeColor: '#3c291e',
    defaultAnimation: 'reposo',
    palettePresets: [
      { coatType: 'pelo_corto', pattern: 'degradado', primaryColor: '#8d512e', secondaryColor: '#2c1e18', tertiaryColor: '#f2ece1' },
      { coatType: 'pelo_corto', pattern: 'manchado', primaryColor: '#efeae2', secondaryColor: '#6b4228', tertiaryColor: '#2d231c' },
      { coatType: 'pelo_corto', pattern: 'solido', primaryColor: '#2b282b', secondaryColor: '#19171a', tertiaryColor: '#ece7df' },
    ],
  },
  {
    id: 'burro',
    name: 'Burro',
    shortName: 'Burro',
    category: 'granja',
    rigFamily: 'equido',
    summary: 'Équido compacto de orejas muy largas, hocico claro y cola con mechón',
    baseShoulderHeight: 1.14,
    baseBodyLength: 1.24,
    baseBodyWidth: 0.44,
    baseChestHeight: 0.48,
    baseRumpRatio: 1.02,
    baseNeckLength: 0.48,
    baseNeckRadius: 0.145,
    neckBasePitch: 0.82,
    baseHeadW: 0.21,
    baseHeadH: 0.22,
    baseHeadD: 0.26,
    baseSnoutW: 0.145,
    baseSnoutH: 0.145,
    baseSnoutL: 0.28,
    snoutDropY: -0.04,
    baseEarLen: 0.29,
    baseEarWidth: 0.082,
    baseEarDepth: 0.042,
    defaultEarOrientation: 'erguidas',
    earShape: 'long',
    baseLegLength: 0.78,
    frontLegSpreadRatio: 0.42,
    hindLegSpreadRatio: 0.44,
    baseUpperLegThick: 0.13,
    baseLowerLegThick: 0.072,
    basePawW: 0.095,
    basePawH: 0.078,
    basePawL: 0.11,
    footType: 'hoof',
    baseTailLength: 0.62,
    baseTailRadius: 0.036,
    tailSegments: 4,
    tailStyle: 'tufted',
    eyeScale: 1.0,
    eyeSideOffset: 0.44,
    hasHorseMane: true,
    supportsCollar: false,
    supportsHarness: true,
    supportsSaddle: true,
    supportsHalter: true,
    limits: { ...DEFAULT_LIMITS_LARGE, earSize: [0.85, 1.45] },
    defaultCoat: {
      coatType: 'pelo_corto',
      pattern: 'bicolor',
      primaryColor: '#8d8780',
      secondaryColor: '#e9e1d4',
      tertiaryColor: '#3f3b38',
    },
    defaultEyeColor: '#3d2c20',
    defaultAnimation: 'reposo',
    palettePresets: [
      { coatType: 'pelo_corto', pattern: 'bicolor', primaryColor: '#8d8780', secondaryColor: '#e9e1d4', tertiaryColor: '#3f3b38' },
      { coatType: 'pelo_corto', pattern: 'bicolor', primaryColor: '#785a44', secondaryColor: '#e8dcc8', tertiaryColor: '#34261c' },
    ],
  },
  {
    id: 'vaca',
    name: 'Vaca',
    shortName: 'Vaca',
    category: 'granja',
    rigFamily: 'rumiante',
    summary: 'Rumiante robusto de cuerpo amplio, cuernos curvos, hocico ancho y ubre',
    baseShoulderHeight: 1.38,
    baseBodyLength: 1.72,
    baseBodyWidth: 0.68,
    baseChestHeight: 0.72,
    baseRumpRatio: 1.06,
    baseNeckLength: 0.42,
    baseNeckRadius: 0.21,
    neckBasePitch: 0.42,
    baseHeadW: 0.30,
    baseHeadH: 0.30,
    baseHeadD: 0.32,
    baseSnoutW: 0.24,
    baseSnoutH: 0.18,
    baseSnoutL: 0.24,
    snoutDropY: -0.055,
    baseEarLen: 0.18,
    baseEarWidth: 0.095,
    baseEarDepth: 0.044,
    defaultEarOrientation: 'laterales',
    earShape: 'lateral',
    baseLegLength: 0.84,
    frontLegSpreadRatio: 0.44,
    hindLegSpreadRatio: 0.46,
    baseUpperLegThick: 0.175,
    baseLowerLegThick: 0.098,
    basePawW: 0.125,
    basePawH: 0.088,
    basePawL: 0.145,
    footType: 'cloven',
    baseTailLength: 0.78,
    baseTailRadius: 0.036,
    tailSegments: 4,
    tailStyle: 'tufted',
    eyeScale: 0.94,
    eyeSideOffset: 0.45,
    hasHorns: 'cow',
    hasUdder: true,
    supportsCollar: true,
    supportsHarness: false,
    supportsSaddle: false,
    supportsHalter: true,
    limits: DEFAULT_LIMITS_LARGE,
    defaultCoat: {
      coatType: 'pelo_corto',
      pattern: 'manchado',
      primaryColor: '#f3f0e8',
      secondaryColor: '#282628',
      tertiaryColor: '#dfa7a0',
    },
    defaultEyeColor: '#35271e',
    defaultAnimation: 'reposo',
    palettePresets: [
      { coatType: 'pelo_corto', pattern: 'manchado', primaryColor: '#f3f0e8', secondaryColor: '#282628', tertiaryColor: '#dfa7a0' },
      { coatType: 'pelo_corto', pattern: 'manchado', primaryColor: '#f0e8dc', secondaryColor: '#8d4d2c', tertiaryColor: '#dfa7a0' },
      { coatType: 'pelo_corto', pattern: 'solido', primaryColor: '#9b6b42', secondaryColor: '#694426', tertiaryColor: '#dfa7a0' },
    ],
  },
  {
    id: 'cerdo',
    name: 'Cerdo',
    shortName: 'Cerdo',
    category: 'granja',
    rigFamily: 'suido',
    summary: 'Suido rollizo de trompa cilíndrica plana, orejas dobladas y cola rizada',
    baseShoulderHeight: 0.72,
    baseBodyLength: 1.06,
    baseBodyWidth: 0.48,
    baseChestHeight: 0.48,
    baseRumpRatio: 1.04,
    baseNeckLength: 0.14,
    baseNeckRadius: 0.18,
    neckBasePitch: 0.16,
    baseHeadW: 0.28,
    baseHeadH: 0.26,
    baseHeadD: 0.27,
    baseSnoutW: 0.155,
    baseSnoutH: 0.125,
    baseSnoutL: 0.145,
    snoutDropY: -0.025,
    baseEarLen: 0.155,
    baseEarWidth: 0.125,
    baseEarDepth: 0.036,
    defaultEarOrientation: 'semicaidas',
    earShape: 'floppy',
    baseLegLength: 0.36,
    frontLegSpreadRatio: 0.42,
    hindLegSpreadRatio: 0.44,
    baseUpperLegThick: 0.125,
    baseLowerLegThick: 0.072,
    basePawW: 0.082,
    basePawH: 0.056,
    basePawL: 0.092,
    footType: 'cloven',
    baseTailLength: 0.16,
    baseTailRadius: 0.024,
    tailSegments: 3,
    tailStyle: 'corkscrew',
    eyeScale: 0.9,
    eyeSideOffset: 0.36,
    hasPigSnout: true,
    supportsCollar: true,
    supportsHarness: true,
    supportsSaddle: false,
    supportsHalter: false,
    limits: DEFAULT_LIMITS_SMALL,
    defaultCoat: {
      coatType: 'sin_pelo',
      pattern: 'solido',
      primaryColor: '#e8a8a3',
      secondaryColor: '#c9807c',
      tertiaryColor: '#f3cbc6',
    },
    defaultEyeColor: '#342520',
    defaultAnimation: 'reposo',
    palettePresets: [
      { coatType: 'sin_pelo', pattern: 'solido', primaryColor: '#e8a8a3', secondaryColor: '#c9807c', tertiaryColor: '#f3cbc6' },
      { coatType: 'pelo_corto', pattern: 'manchado', primaryColor: '#e7b3ab', secondaryColor: '#483b36', tertiaryColor: '#f1cec8' },
    ],
  },
  {
    id: 'oveja',
    name: 'Oveja',
    shortName: 'Oveja',
    category: 'granja',
    rigFamily: 'rumiante',
    summary: 'Rumiante cubierto de vellón de lana mullida, rostro oscuro y patas delgadas',
    baseShoulderHeight: 0.78,
    baseBodyLength: 0.96,
    baseBodyWidth: 0.48,
    baseChestHeight: 0.46,
    baseRumpRatio: 1.06,
    baseNeckLength: 0.22,
    baseNeckRadius: 0.13,
    neckBasePitch: 0.56,
    baseHeadW: 0.18,
    baseHeadH: 0.185,
    baseHeadD: 0.22,
    baseSnoutW: 0.11,
    baseSnoutH: 0.095,
    baseSnoutL: 0.135,
    snoutDropY: -0.028,
    baseEarLen: 0.125,
    baseEarWidth: 0.066,
    baseEarDepth: 0.032,
    defaultEarOrientation: 'laterales',
    earShape: 'lateral',
    baseLegLength: 0.46,
    frontLegSpreadRatio: 0.38,
    hindLegSpreadRatio: 0.4,
    baseUpperLegThick: 0.095,
    baseLowerLegThick: 0.056,
    basePawW: 0.068,
    basePawH: 0.052,
    basePawL: 0.082,
    footType: 'cloven',
    baseTailLength: 0.16,
    baseTailRadius: 0.058,
    tailSegments: 2,
    tailStyle: 'stub',
    eyeScale: 0.96,
    eyeSideOffset: 0.42,
    hasWoolFleece: true,
    supportsCollar: true,
    supportsHarness: false,
    supportsSaddle: false,
    supportsHalter: true,
    limits: DEFAULT_LIMITS_SMALL,
    defaultCoat: {
      coatType: 'lana',
      pattern: 'bicolor',
      primaryColor: '#f1ece2',
      secondaryColor: '#3e3834',
      tertiaryColor: '#dcd4c6',
    },
    defaultEyeColor: '#5c4628',
    defaultAnimation: 'reposo',
    palettePresets: [
      { coatType: 'lana', pattern: 'bicolor', primaryColor: '#f1ece2', secondaryColor: '#3e3834', tertiaryColor: '#dcd4c6' },
      { coatType: 'lana', pattern: 'solido', primaryColor: '#3a3635', secondaryColor: '#252222', tertiaryColor: '#5c5552' },
    ],
  },
  {
    id: 'cabra',
    name: 'Cabra',
    shortName: 'Cabra',
    category: 'granja',
    rigFamily: 'rumiante',
    summary: 'Rumiante ágil con cuernos arqueados hacia atrás, barba y cola corta erguida',
    baseShoulderHeight: 0.74,
    baseBodyLength: 0.88,
    baseBodyWidth: 0.31,
    baseChestHeight: 0.36,
    baseRumpRatio: 0.98,
    baseNeckLength: 0.28,
    baseNeckRadius: 0.095,
    neckBasePitch: 0.78,
    baseHeadW: 0.165,
    baseHeadH: 0.17,
    baseHeadD: 0.20,
    baseSnoutW: 0.096,
    baseSnoutH: 0.088,
    baseSnoutL: 0.145,
    snoutDropY: -0.025,
    baseEarLen: 0.135,
    baseEarWidth: 0.056,
    baseEarDepth: 0.028,
    defaultEarOrientation: 'laterales',
    earShape: 'lateral',
    baseLegLength: 0.48,
    frontLegSpreadRatio: 0.4,
    hindLegSpreadRatio: 0.42,
    baseUpperLegThick: 0.088,
    baseLowerLegThick: 0.048,
    basePawW: 0.064,
    basePawH: 0.048,
    basePawL: 0.078,
    footType: 'cloven',
    baseTailLength: 0.16,
    baseTailRadius: 0.036,
    tailSegments: 2,
    tailStyle: 'stub',
    eyeScale: 0.98,
    eyeSideOffset: 0.42,
    hasHorns: 'goat',
    hasChinBeard: true,
    supportsCollar: true,
    supportsHarness: true,
    supportsSaddle: false,
    supportsHalter: true,
    limits: DEFAULT_LIMITS_SMALL,
    defaultCoat: {
      coatType: 'pelo_corto',
      pattern: 'bicolor',
      primaryColor: '#e7dfd1',
      secondaryColor: '#694e3a',
      tertiaryColor: '#362d27',
    },
    defaultEyeColor: '#b98d34',
    defaultAnimation: 'reposo',
    palettePresets: [
      { coatType: 'pelo_corto', pattern: 'bicolor', primaryColor: '#e7dfd1', secondaryColor: '#694e3a', tertiaryColor: '#362d27' },
      { coatType: 'pelo_largo', pattern: 'manchado', primaryColor: '#f2ece2', secondaryColor: '#3d3733', tertiaryColor: '#a6876a' },
    ],
  },

  // ── SILVESTRES (6) ────────────────────────────────────────────────────────
  {
    id: 'lobo',
    name: 'Lobo',
    shortName: 'Lobo',
    category: 'silvestres',
    rigFamily: 'canido',
    summary: 'Cánido silvestre de pecho fuerte, cuello peludo, hocico afilado y cola tupida',
    baseShoulderHeight: 0.80,
    baseBodyLength: 1.04,
    baseBodyWidth: 0.34,
    baseChestHeight: 0.38,
    baseRumpRatio: 0.84,
    baseNeckLength: 0.24,
    baseNeckRadius: 0.125,
    neckBasePitch: 0.56,
    baseHeadW: 0.22,
    baseHeadH: 0.20,
    baseHeadD: 0.24,
    baseSnoutW: 0.112,
    baseSnoutH: 0.09,
    baseSnoutL: 0.185,
    snoutDropY: -0.022,
    baseEarLen: 0.125,
    baseEarWidth: 0.082,
    baseEarDepth: 0.044,
    defaultEarOrientation: 'erguidas',
    earShape: 'pointed',
    baseLegLength: 0.54,
    frontLegSpreadRatio: 0.42,
    hindLegSpreadRatio: 0.44,
    baseUpperLegThick: 0.11,
    baseLowerLegThick: 0.062,
    basePawW: 0.088,
    basePawH: 0.044,
    basePawL: 0.112,
    footType: 'paw',
    baseTailLength: 0.46,
    baseTailRadius: 0.062,
    tailSegments: 4,
    tailStyle: 'bushy',
    eyeScale: 0.96,
    eyeSideOffset: 0.25,
    hasCheekRuff: true,
    supportsCollar: true,
    supportsHarness: true,
    supportsSaddle: false,
    supportsHalter: false,
    limits: DEFAULT_LIMITS_LARGE,
    defaultCoat: {
      coatType: 'pelo_abundante',
      pattern: 'degradado',
      primaryColor: '#7a7977',
      secondaryColor: '#39383a',
      tertiaryColor: '#dfd9ce',
    },
    defaultEyeColor: '#c79234',
    defaultAnimation: 'reposo',
    palettePresets: [
      { coatType: 'pelo_abundante', pattern: 'degradado', primaryColor: '#7a7977', secondaryColor: '#39383a', tertiaryColor: '#dfd9ce' },
      { coatType: 'pelo_abundante', pattern: 'solido', primaryColor: '#ece9e2', secondaryColor: '#c9c4bc', tertiaryColor: '#ffffff' },
      { coatType: 'pelo_abundante', pattern: 'bicolor', primaryColor: '#2d2d31', secondaryColor: '#5b5959', tertiaryColor: '#aba7a0' },
    ],
  },
  {
    id: 'zorro',
    name: 'Zorro',
    shortName: 'Zorro',
    category: 'silvestres',
    rigFamily: 'canido',
    summary: 'Cánido estilizado de hocico muy fino, orejas grandes y gran cola esponjosa',
    baseShoulderHeight: 0.42,
    baseBodyLength: 0.62,
    baseBodyWidth: 0.185,
    baseChestHeight: 0.20,
    baseRumpRatio: 0.9,
    baseNeckLength: 0.145,
    baseNeckRadius: 0.068,
    neckBasePitch: 0.6,
    baseHeadW: 0.155,
    baseHeadH: 0.132,
    baseHeadD: 0.165,
    baseSnoutW: 0.066,
    baseSnoutH: 0.056,
    baseSnoutL: 0.142,
    snoutDropY: -0.02,
    baseEarLen: 0.125,
    baseEarWidth: 0.078,
    baseEarDepth: 0.036,
    defaultEarOrientation: 'erguidas',
    earShape: 'pointed',
    baseLegLength: 0.295,
    frontLegSpreadRatio: 0.4,
    hindLegSpreadRatio: 0.42,
    baseUpperLegThick: 0.062,
    baseLowerLegThick: 0.036,
    basePawW: 0.048,
    basePawH: 0.026,
    basePawL: 0.068,
    footType: 'paw',
    baseTailLength: 0.48,
    baseTailRadius: 0.072,
    tailSegments: 4,
    tailStyle: 'plume',
    eyeScale: 1.02,
    eyeSideOffset: 0.25,
    hasCheekRuff: true,
    supportsCollar: true,
    supportsHarness: true,
    supportsSaddle: false,
    supportsHalter: false,
    limits: DEFAULT_LIMITS_SMALL,
    defaultCoat: {
      coatType: 'pelo_abundante',
      pattern: 'bicolor',
      primaryColor: '#d45a20',
      secondaryColor: '#f5efe4',
      tertiaryColor: '#26201d',
    },
    defaultEyeColor: '#c78529',
    defaultAnimation: 'reposo',
    palettePresets: [
      { coatType: 'pelo_abundante', pattern: 'bicolor', primaryColor: '#d45a20', secondaryColor: '#f5efe4', tertiaryColor: '#26201d' },
      { coatType: 'pelo_abundante', pattern: 'solido', primaryColor: '#eef0f2', secondaryColor: '#d0d7de', tertiaryColor: '#a2adb8' },
    ],
  },
  {
    id: 'venado',
    name: 'Venado',
    shortName: 'Venado',
    category: 'silvestres',
    rigFamily: 'rumiante',
    summary: 'Cérvido grácil de cuello largo, astas ramificadas y extremidades muy esbeltas',
    baseShoulderHeight: 1.08,
    baseBodyLength: 1.18,
    baseBodyWidth: 0.34,
    baseChestHeight: 0.38,
    baseRumpRatio: 0.96,
    baseNeckLength: 0.46,
    baseNeckRadius: 0.092,
    neckBasePitch: 0.96,
    baseHeadW: 0.165,
    baseHeadH: 0.165,
    baseHeadD: 0.20,
    baseSnoutW: 0.088,
    baseSnoutH: 0.085,
    baseSnoutL: 0.175,
    snoutDropY: -0.028,
    baseEarLen: 0.165,
    baseEarWidth: 0.078,
    baseEarDepth: 0.034,
    defaultEarOrientation: 'erguidas',
    earShape: 'pointed',
    baseLegLength: 0.78,
    frontLegSpreadRatio: 0.38,
    hindLegSpreadRatio: 0.4,
    baseUpperLegThick: 0.095,
    baseLowerLegThick: 0.048,
    basePawW: 0.068,
    basePawH: 0.06,
    basePawL: 0.086,
    footType: 'cloven',
    baseTailLength: 0.18,
    baseTailRadius: 0.042,
    tailSegments: 2,
    tailStyle: 'stub',
    eyeScale: 1.08,
    eyeSideOffset: 0.42,
    hasAntlers: true,
    supportsCollar: true,
    supportsHarness: false,
    supportsSaddle: false,
    supportsHalter: true,
    limits: DEFAULT_LIMITS_LARGE,
    defaultCoat: {
      coatType: 'pelo_corto',
      pattern: 'moteado',
      primaryColor: '#a97343',
      secondaryColor: '#f1e5cf',
      tertiaryColor: '#543925',
    },
    defaultEyeColor: '#3c281b',
    defaultAnimation: 'reposo',
    palettePresets: [
      { coatType: 'pelo_corto', pattern: 'moteado', primaryColor: '#a97343', secondaryColor: '#f1e5cf', tertiaryColor: '#543925' },
      { coatType: 'pelo_corto', pattern: 'bicolor', primaryColor: '#8d6644', secondaryColor: '#ede4d5', tertiaryColor: '#4a3525' },
    ],
  },
  {
    id: 'oso',
    name: 'Oso',
    shortName: 'Oso',
    category: 'silvestres',
    rigFamily: 'ursido',
    summary: 'Úrsido masivo con joroba escapular, orejas pequeñas redondas y patas anchas',
    baseShoulderHeight: 1.18,
    baseBodyLength: 1.64,
    baseBodyWidth: 0.72,
    baseChestHeight: 0.72,
    baseRumpRatio: 1.08,
    baseNeckLength: 0.24,
    baseNeckRadius: 0.25,
    neckBasePitch: 0.26,
    baseHeadW: 0.38,
    baseHeadH: 0.35,
    baseHeadD: 0.38,
    baseSnoutW: 0.20,
    baseSnoutH: 0.165,
    baseSnoutL: 0.22,
    snoutDropY: -0.04,
    baseEarLen: 0.105,
    baseEarWidth: 0.115,
    baseEarDepth: 0.056,
    defaultEarOrientation: 'erguidas',
    earShape: 'rounded',
    baseLegLength: 0.66,
    frontLegSpreadRatio: 0.44,
    hindLegSpreadRatio: 0.46,
    baseUpperLegThick: 0.23,
    baseLowerLegThick: 0.165,
    basePawW: 0.185,
    basePawH: 0.088,
    basePawL: 0.245,
    footType: 'bear_paw',
    baseTailLength: 0.13,
    baseTailRadius: 0.068,
    tailSegments: 1,
    tailStyle: 'stub',
    eyeScale: 0.78,
    eyeSideOffset: 0.28,
    hasShoulderHump: true,
    supportsCollar: true,
    supportsHarness: false,
    supportsSaddle: false,
    supportsHalter: false,
    limits: DEFAULT_LIMITS_LARGE,
    defaultCoat: {
      coatType: 'pelo_abundante',
      pattern: 'degradado',
      primaryColor: '#66432d',
      secondaryColor: '#452c1d',
      tertiaryColor: '#9c7555',
    },
    defaultEyeColor: '#2c1f18',
    defaultAnimation: 'reposo',
    palettePresets: [
      { coatType: 'pelo_abundante', pattern: 'degradado', primaryColor: '#66432d', secondaryColor: '#452c1d', tertiaryColor: '#9c7555' },
      { coatType: 'pelo_abundante', pattern: 'solido', primaryColor: '#f2efe9', secondaryColor: '#d9d4c7', tertiaryColor: '#363230' },
      { coatType: 'pelo_abundante', pattern: 'solido', primaryColor: '#262528', secondaryColor: '#423b36', tertiaryColor: '#7a634f' },
    ],
  },
  {
    id: 'leon',
    name: 'León',
    shortName: 'León',
    category: 'silvestres',
    rigFamily: 'felido',
    summary: 'Gran félido musculoso de melena voluminosa y cola larga con mechón oscuro',
    baseShoulderHeight: 1.06,
    baseBodyLength: 1.48,
    baseBodyWidth: 0.46,
    baseChestHeight: 0.50,
    baseRumpRatio: 0.9,
    baseNeckLength: 0.28,
    baseNeckRadius: 0.185,
    neckBasePitch: 0.48,
    baseHeadW: 0.34,
    baseHeadH: 0.31,
    baseHeadD: 0.33,
    baseSnoutW: 0.185,
    baseSnoutH: 0.15,
    baseSnoutL: 0.165,
    snoutDropY: -0.042,
    baseEarLen: 0.105,
    baseEarWidth: 0.105,
    baseEarDepth: 0.048,
    defaultEarOrientation: 'erguidas',
    earShape: 'rounded',
    baseLegLength: 0.68,
    frontLegSpreadRatio: 0.42,
    hindLegSpreadRatio: 0.44,
    baseUpperLegThick: 0.175,
    baseLowerLegThick: 0.115,
    basePawW: 0.145,
    basePawH: 0.072,
    basePawL: 0.185,
    footType: 'paw',
    baseTailLength: 0.88,
    baseTailRadius: 0.042,
    tailSegments: 5,
    tailStyle: 'tufted',
    eyeScale: 0.94,
    eyeSideOffset: 0.26,
    hasLionMane: true,
    supportsCollar: false,
    supportsHarness: false,
    supportsSaddle: false,
    supportsHalter: false,
    limits: DEFAULT_LIMITS_LARGE,
    defaultCoat: {
      coatType: 'pelo_corto',
      pattern: 'degradado',
      primaryColor: '#cfa15b',
      secondaryColor: '#6d4423',
      tertiaryColor: '#efe1c4',
    },
    defaultEyeColor: '#c2882b',
    defaultAnimation: 'reposo',
    palettePresets: [
      { coatType: 'pelo_corto', pattern: 'degradado', primaryColor: '#cfa15b', secondaryColor: '#6d4423', tertiaryColor: '#efe1c4' },
      { coatType: 'pelo_corto', pattern: 'degradado', primaryColor: '#dfd1b7', secondaryColor: '#9b7b56', tertiaryColor: '#f5efe2' },
    ],
  },
  {
    id: 'tigre',
    name: 'Tigre',
    shortName: 'Tigre',
    category: 'silvestres',
    rigFamily: 'felido',
    summary: 'Gran félido alargado de rayas negras definidas, patillas y potente cola anillada',
    baseShoulderHeight: 1.02,
    baseBodyLength: 1.56,
    baseBodyWidth: 0.46,
    baseChestHeight: 0.49,
    baseRumpRatio: 0.94,
    baseNeckLength: 0.25,
    baseNeckRadius: 0.175,
    neckBasePitch: 0.36,
    baseHeadW: 0.34,
    baseHeadH: 0.30,
    baseHeadD: 0.32,
    baseSnoutW: 0.185,
    baseSnoutH: 0.145,
    baseSnoutL: 0.155,
    snoutDropY: -0.04,
    baseEarLen: 0.098,
    baseEarWidth: 0.102,
    baseEarDepth: 0.046,
    defaultEarOrientation: 'erguidas',
    earShape: 'rounded',
    baseLegLength: 0.66,
    frontLegSpreadRatio: 0.42,
    hindLegSpreadRatio: 0.44,
    baseUpperLegThick: 0.178,
    baseLowerLegThick: 0.118,
    basePawW: 0.15,
    basePawH: 0.072,
    basePawL: 0.19,
    footType: 'paw',
    baseTailLength: 0.92,
    baseTailRadius: 0.052,
    tailSegments: 5,
    tailStyle: 'sleek',
    eyeScale: 0.96,
    eyeSideOffset: 0.26,
    hasCheekRuff: true,
    supportsCollar: false,
    supportsHarness: false,
    supportsSaddle: false,
    supportsHalter: false,
    limits: DEFAULT_LIMITS_LARGE,
    defaultCoat: {
      coatType: 'pelo_corto',
      pattern: 'rayado',
      primaryColor: '#d97626',
      secondaryColor: '#231f1e',
      tertiaryColor: '#f5efe6',
    },
    defaultEyeColor: '#c98e2b',
    defaultAnimation: 'reposo',
    palettePresets: [
      { coatType: 'pelo_corto', pattern: 'rayado', primaryColor: '#d97626', secondaryColor: '#231f1e', tertiaryColor: '#f5efe6' },
      { coatType: 'pelo_corto', pattern: 'rayado', primaryColor: '#f2f0ec', secondaryColor: '#363332', tertiaryColor: '#ffffff' },
    ],
  },
];

// ── RAZA TEMPLATES: 8 DOG BREEDS + 6 CAT BREEDS ──────────────────────────────
export const ANIMAL_BREED_PRESETS: readonly AnimalBreedPreset[] = [
  // 8 Perros
  {
    id: 'perro_chihuahua',
    species: 'perro',
    name: 'Chihuahua',
    shortName: 'Chihuahua',
    summary: 'Talla diminuta, cabeza abombada, orejas enormes erguidas y ojos expresivos',
    anatomyPatch: {
      overallSize: 0.46,
      build: 0.84,
      bodyLength: 0.92,
      torsoWidth: 0.88,
      headSize: 1.26,
      neckLength: 0.94,
      limbLength: 0.88,
      pawSize: 0.86,
      snoutLength: 0.56,
      earSize: 1.56,
      earOrientation: 'erguidas',
      tailLength: 0.82,
      tailThickness: 0.68,
      eyeColor: '#3b281e',
    },
    earShapeOverride: 'pointed',
    tailStyleOverride: 'curled',
    coat: {
      coatType: 'pelo_corto',
      pattern: 'bicolor',
      primaryColor: '#d9a772',
      secondaryColor: '#f3e7d5',
      tertiaryColor: '#8d5b34',
    },
  },
  {
    id: 'perro_pastor_aleman',
    species: 'perro',
    name: 'Pastor alemán',
    shortName: 'Pastor alemán',
    summary: 'Fuerte y atlético, hocico largo oscuro, orejas altas erguidas y manto negro',
    anatomyPatch: {
      overallSize: 1.14,
      build: 1.06,
      bodyLength: 1.1,
      torsoWidth: 1.02,
      headSize: 1.0,
      neckLength: 1.08,
      limbLength: 1.1,
      pawSize: 1.08,
      snoutLength: 1.24,
      earSize: 1.24,
      earOrientation: 'erguidas',
      tailLength: 1.15,
      tailThickness: 1.12,
      eyeColor: '#4c3221',
    },
    earShapeOverride: 'pointed',
    tailStyleOverride: 'bushy',
    coat: {
      coatType: 'pelo_corto',
      pattern: 'bicolor',
      primaryColor: '#c48647',
      secondaryColor: '#282423',
      tertiaryColor: '#e4cca6',
    },
  },
  {
    id: 'perro_labrador',
    species: 'perro',
    name: 'Labrador',
    shortName: 'Labrador',
    summary: 'Cuerpo robusto y equilibrado, orejas caídas, hocico noble y cola gruesa',
    anatomyPatch: {
      overallSize: 1.06,
      build: 1.12,
      bodyLength: 1.04,
      torsoWidth: 1.1,
      headSize: 1.04,
      neckLength: 0.98,
      limbLength: 1.0,
      pawSize: 1.08,
      snoutLength: 1.02,
      earSize: 0.98,
      earOrientation: 'caidas',
      tailLength: 1.02,
      tailThickness: 1.2,
      eyeColor: '#563924',
    },
    earShapeOverride: 'floppy',
    tailStyleOverride: 'sleek',
    coat: {
      coatType: 'pelo_corto',
      pattern: 'solido',
      primaryColor: '#e2c288',
      secondaryColor: '#c7a266',
      tertiaryColor: '#f2e4c4',
    },
  },
  {
    id: 'perro_husky_siberiano',
    species: 'perro',
    name: 'Husky siberiano',
    shortName: 'Husky',
    summary: 'Pelaje abundante bicolor, orejas erguidas, ojos azul claro y cola en penacho',
    anatomyPatch: {
      overallSize: 1.05,
      build: 1.0,
      bodyLength: 1.06,
      torsoWidth: 1.0,
      headSize: 1.0,
      neckLength: 1.06,
      limbLength: 1.08,
      pawSize: 1.06,
      snoutLength: 1.12,
      earSize: 1.1,
      earOrientation: 'erguidas',
      tailLength: 1.12,
      tailThickness: 1.38,
      eyeColor: '#76bfe2',
    },
    earShapeOverride: 'pointed',
    tailStyleOverride: 'curled',
    hasCheekRuffOverride: true,
    coat: {
      coatType: 'pelo_abundante',
      pattern: 'bicolor',
      primaryColor: '#5c6068',
      secondaryColor: '#f4f2ee',
      tertiaryColor: '#25272b',
    },
  },
  {
    id: 'perro_dalmata',
    species: 'perro',
    name: 'Dálmata',
    shortName: 'Dálmata',
    summary: 'Silueta atlética y esbelta, manto blanco con manchas negras nítidas',
    anatomyPatch: {
      overallSize: 1.06,
      build: 0.92,
      bodyLength: 1.08,
      torsoWidth: 0.92,
      headSize: 0.98,
      neckLength: 1.12,
      limbLength: 1.14,
      pawSize: 0.96,
      snoutLength: 1.1,
      earSize: 1.06,
      earOrientation: 'caidas',
      tailLength: 1.1,
      tailThickness: 0.78,
      eyeColor: '#483121',
    },
    earShapeOverride: 'floppy',
    tailStyleOverride: 'sleek',
    coat: {
      coatType: 'pelo_corto',
      pattern: 'manchado',
      primaryColor: '#f5f4f0',
      secondaryColor: '#212126',
      tertiaryColor: '#dcd9d2',
    },
  },
  {
    id: 'perro_bulldog',
    species: 'perro',
    name: 'Bulldog',
    shortName: 'Bulldog',
    summary: 'Bajo, ancho y musculoso, cabeza grande, hocico muy corto y cola corta',
    anatomyPatch: {
      overallSize: 0.78,
      build: 1.34,
      bodyLength: 0.86,
      torsoWidth: 1.32,
      headSize: 1.22,
      neckLength: 0.76,
      limbLength: 0.72,
      pawSize: 1.18,
      snoutLength: 0.36,
      earSize: 0.74,
      earOrientation: 'semicaidas',
      tailLength: 0.24,
      tailThickness: 1.05,
      eyeColor: '#432c1d',
    },
    earShapeOverride: 'floppy',
    tailStyleOverride: 'stub',
    coat: {
      coatType: 'pelo_corto',
      pattern: 'bicolor',
      primaryColor: '#be834f',
      secondaryColor: '#f2ece2',
      tertiaryColor: '#423026',
    },
  },
  {
    id: 'perro_golden_retriever',
    species: 'perro',
    name: 'Golden retriever',
    shortName: 'Golden',
    summary: 'Pelaje dorado largo y suave, orejas caídas y cola frondosa en pluma',
    anatomyPatch: {
      overallSize: 1.08,
      build: 1.06,
      bodyLength: 1.08,
      torsoWidth: 1.04,
      headSize: 1.02,
      neckLength: 1.04,
      limbLength: 1.04,
      pawSize: 1.06,
      snoutLength: 1.08,
      earSize: 1.08,
      earOrientation: 'caidas',
      tailLength: 1.15,
      tailThickness: 1.34,
      eyeColor: '#52341e',
    },
    earShapeOverride: 'floppy',
    tailStyleOverride: 'plume',
    hasCheekRuffOverride: true,
    coat: {
      coatType: 'pelo_largo',
      pattern: 'degradado',
      primaryColor: '#d8a656',
      secondaryColor: '#f1d9a4',
      tertiaryColor: '#b88237',
    },
  },
  {
    id: 'perro_mestizo',
    species: 'perro',
    name: 'Mestizo',
    shortName: 'Mestizo',
    summary: 'Proporciones equilibradas, orejas semicaídas y pelaje tricolor cálido',
    anatomyPatch: {
      overallSize: 0.96,
      build: 0.98,
      bodyLength: 1.0,
      torsoWidth: 0.98,
      headSize: 1.0,
      neckLength: 1.0,
      limbLength: 1.02,
      pawSize: 1.0,
      snoutLength: 1.0,
      earSize: 1.06,
      earOrientation: 'semicaidas',
      tailLength: 1.04,
      tailThickness: 0.98,
      eyeColor: '#563924',
    },
    earShapeOverride: 'floppy',
    tailStyleOverride: 'bushy',
    coat: {
      coatType: 'pelo_corto',
      pattern: 'tricolor',
      primaryColor: '#b97e48',
      secondaryColor: '#3a2e28',
      tertiaryColor: '#efe2cc',
    },
  },

  // 6 Gatos
  {
    id: 'gato_atigrado',
    species: 'gato',
    name: 'Atigrado',
    shortName: 'Atigrado',
    summary: 'Gato clásico de rayas oscuras sobre pelaje cálido y ojos verdes',
    anatomyPatch: {
      overallSize: 1.0,
      build: 1.0,
      bodyLength: 1.0,
      torsoWidth: 1.0,
      headSize: 1.0,
      neckLength: 1.0,
      limbLength: 1.0,
      pawSize: 1.0,
      snoutLength: 1.0,
      earSize: 1.0,
      earOrientation: 'erguidas',
      tailLength: 1.04,
      tailThickness: 1.0,
      eyeColor: '#6f9446',
    },
    earShapeOverride: 'pointed',
    tailStyleOverride: 'sleek',
    coat: {
      coatType: 'pelo_corto',
      pattern: 'atigrado',
      primaryColor: '#c98548',
      secondaryColor: '#5c3b27',
      tertiaryColor: '#efe1cb',
    },
  },
  {
    id: 'gato_siames',
    species: 'gato',
    name: 'Siamés',
    shortName: 'Siamés',
    summary: 'Cuerpo esbelto, orejas grandes, ojos azul zafiro y puntas oscuras',
    anatomyPatch: {
      overallSize: 0.98,
      build: 0.82,
      bodyLength: 1.12,
      torsoWidth: 0.84,
      headSize: 0.94,
      neckLength: 1.16,
      limbLength: 1.14,
      pawSize: 0.88,
      snoutLength: 1.14,
      earSize: 1.28,
      earOrientation: 'erguidas',
      tailLength: 1.16,
      tailThickness: 0.74,
      eyeColor: '#4a90c2',
    },
    earShapeOverride: 'pointed',
    tailStyleOverride: 'sleek',
    coat: {
      coatType: 'pelo_corto',
      pattern: 'degradado',
      primaryColor: '#e8dcc7',
      secondaryColor: '#483529',
      tertiaryColor: '#f5efe4',
    },
  },
  {
    id: 'gato_persa',
    species: 'gato',
    name: 'Persa',
    shortName: 'Persa',
    summary: 'Pelaje muy abundante, rostro redondo chato, orejas pequeñas y cola frondosa',
    anatomyPatch: {
      overallSize: 1.04,
      build: 1.24,
      bodyLength: 0.92,
      torsoWidth: 1.24,
      headSize: 1.14,
      neckLength: 0.82,
      limbLength: 0.84,
      pawSize: 1.14,
      snoutLength: 0.45,
      earSize: 0.76,
      earOrientation: 'erguidas',
      tailLength: 0.92,
      tailThickness: 1.5,
      eyeColor: '#c98b2c',
    },
    earShapeOverride: 'rounded',
    tailStyleOverride: 'plume',
    hasCheekRuffOverride: true,
    coat: {
      coatType: 'pelo_abundante',
      pattern: 'solido',
      primaryColor: '#efeae2',
      secondaryColor: '#d9cfc0',
      tertiaryColor: '#ffffff',
    },
  },
  {
    id: 'gato_maine_coon',
    species: 'gato',
    name: 'Maine coon',
    shortName: 'Maine coon',
    summary: 'Felino de gran talla, orejas con pinceles, gola peluda y gran cola tupida',
    anatomyPatch: {
      overallSize: 1.32,
      build: 1.14,
      bodyLength: 1.18,
      torsoWidth: 1.12,
      headSize: 1.06,
      neckLength: 1.04,
      limbLength: 1.1,
      pawSize: 1.22,
      snoutLength: 1.1,
      earSize: 1.26,
      earOrientation: 'erguidas',
      tailLength: 1.22,
      tailThickness: 1.48,
      eyeColor: '#8ea846',
    },
    earShapeOverride: 'tufted',
    tailStyleOverride: 'plume',
    hasCheekRuffOverride: true,
    coat: {
      coatType: 'pelo_largo',
      pattern: 'atigrado',
      primaryColor: '#8d6f56',
      secondaryColor: '#3a2b22',
      tertiaryColor: '#e9dfd0',
    },
  },
  {
    id: 'gato_esfinge',
    species: 'gato',
    name: 'Esfinge',
    shortName: 'Esfinge',
    summary: 'Piel sin pelo, orejas muy grandes abiertas, cuerpo estilizado y cola fina',
    anatomyPatch: {
      overallSize: 0.96,
      build: 0.82,
      bodyLength: 1.08,
      torsoWidth: 0.86,
      headSize: 0.96,
      neckLength: 1.18,
      limbLength: 1.12,
      pawSize: 0.92,
      snoutLength: 1.06,
      earSize: 1.48,
      earOrientation: 'erguidas',
      tailLength: 1.14,
      tailThickness: 0.62,
      eyeColor: '#76b59a',
    },
    earShapeOverride: 'pointed',
    tailStyleOverride: 'sleek',
    coat: {
      coatType: 'sin_pelo',
      pattern: 'degradado',
      primaryColor: '#e2c0b2',
      secondaryColor: '#c3978a',
      tertiaryColor: '#f0d7cc',
    },
  },
  {
    id: 'gato_domestico_pelo_corto',
    species: 'gato',
    name: 'Gato doméstico de pelo corto',
    shortName: 'Doméstico',
    summary: 'Silueta felina versátil con pelaje corto bicolor blanco y negro',
    anatomyPatch: {
      overallSize: 1.0,
      build: 1.0,
      bodyLength: 1.0,
      torsoWidth: 1.0,
      headSize: 1.0,
      neckLength: 1.0,
      limbLength: 1.0,
      pawSize: 1.0,
      snoutLength: 0.98,
      earSize: 1.0,
      earOrientation: 'erguidas',
      tailLength: 1.0,
      tailThickness: 0.96,
      eyeColor: '#c99732',
    },
    earShapeOverride: 'pointed',
    tailStyleOverride: 'sleek',
    coat: {
      coatType: 'pelo_corto',
      pattern: 'bicolor',
      primaryColor: '#2d2d33',
      secondaryColor: '#f4f1ea',
      tertiaryColor: '#908d89',
    },
  },
];

export function findSpeciesDefinition(speciesId: AnimalSpeciesId): AnimalSpeciesDefinition {
  return ANIMAL_SPECIES_CATALOG.find((s) => s.id === speciesId) ?? ANIMAL_SPECIES_CATALOG[0];
}

export function getBreedsForSpecies(speciesId: AnimalSpeciesId): AnimalBreedPreset[] {
  return ANIMAL_BREED_PRESETS.filter((b) => b.species === speciesId);
}

export function findBreedPreset(breedId: string): AnimalBreedPreset | undefined {
  return ANIMAL_BREED_PRESETS.find((b) => b.id === breedId);
}

export function createDefaultAccessories(): AnimalAccessoriesConfig {
  return {
    collar: false,
    collarColor: '#c73b32',
    tag: false,
    tagColor: '#d4a534',
    harness: false,
    harnessColor: '#2563a8',
    leash: false,
    leashColor: '#6b4226',
    saddle: false,
    saddleColor: '#6b4226',
    halter: false,
    halterColor: '#6b4226',
  };
}

export function createDefaultAnatomyForSpecies(speciesId: AnimalSpeciesId): AnimalAnatomyConfig {
  const sp = findSpeciesDefinition(speciesId);
  return {
    overallSize: 1,
    build: 1,
    bodyLength: 1,
    torsoWidth: 1,
    headSize: 1,
    neckLength: 1,
    limbLength: 1,
    pawSize: 1,
    snoutLength: 1,
    earSize: 1,
    earOrientation: sp.defaultEarOrientation,
    tailLength: 1,
    tailThickness: 1,
    eyeColor: sp.defaultEyeColor,
  };
}

export function createAnimalConfigFromSpecies(
  speciesId: AnimalSpeciesId,
  options?: { breedId?: string; ageStage?: AnimalAgeStage; name?: string; id?: string }
): AnimalConfig {
  const sp = findSpeciesDefinition(speciesId);
  const breeds = getBreedsForSpecies(speciesId);
  const breed =
    (options?.breedId ? breeds.find((b) => b.id === options.breedId) : undefined) ?? breeds[0];

  const baseAnatomy = createDefaultAnatomyForSpecies(speciesId);
  const anatomy: AnimalAnatomyConfig = breed
    ? { ...baseAnatomy, ...breed.anatomyPatch }
    : baseAnatomy;
  const coat: AnimalCoatConfig = breed ? { ...breed.coat } : { ...sp.defaultCoat };

  const defaultName =
    options?.name ??
    (breed ? `${sp.name} ${breed.shortName.toLowerCase()}` : sp.name);
  const now = new Date().toISOString();

  return {
    schemaVersion: ANIMAL_CONFIG_SCHEMA_VERSION,
    id: options?.id ?? generateCustomAnimalId(speciesId),
    name: defaultName,
    shortName: makeShortAnimalName(defaultName),
    species: speciesId,
    breedId: breed?.id ?? `${speciesId}_estandar`,
    ageStage: options?.ageStage ?? 'adulto',
    anatomy: clampAnatomyToSpecies(speciesId, anatomy),
    coat,
    accessories: createDefaultAccessories(),
    defaultAnimation: sp.defaultAnimation,
    behavior: 'relajado',
    outlineDefault: true,
    createdAt: now,
    updatedAt: now,
  };
}

export function clampAnatomyToSpecies(
  speciesId: AnimalSpeciesId,
  anatomy: AnimalAnatomyConfig
): AnimalAnatomyConfig {
  const lim = findSpeciesDefinition(speciesId).limits;
  const validOrientations: AnimalEarOrientation[] = ['erguidas', 'semicaidas', 'caidas', 'laterales'];
  const earOrientation = validOrientations.includes(anatomy.earOrientation)
    ? anatomy.earOrientation
    : findSpeciesDefinition(speciesId).defaultEarOrientation;

  return {
    overallSize: clampNum(anatomy.overallSize, lim.overallSize[0], lim.overallSize[1]),
    build: clampNum(anatomy.build, lim.build[0], lim.build[1]),
    bodyLength: clampNum(anatomy.bodyLength, lim.bodyLength[0], lim.bodyLength[1]),
    torsoWidth: clampNum(anatomy.torsoWidth, lim.torsoWidth[0], lim.torsoWidth[1]),
    headSize: clampNum(anatomy.headSize, lim.headSize[0], lim.headSize[1]),
    neckLength: clampNum(anatomy.neckLength, lim.neckLength[0], lim.neckLength[1]),
    limbLength: clampNum(anatomy.limbLength, lim.limbLength[0], lim.limbLength[1]),
    pawSize: clampNum(anatomy.pawSize, lim.pawSize[0], lim.pawSize[1]),
    snoutLength: clampNum(anatomy.snoutLength, lim.snoutLength[0], lim.snoutLength[1]),
    earSize: clampNum(anatomy.earSize, lim.earSize[0], lim.earSize[1]),
    earOrientation,
    tailLength: clampNum(anatomy.tailLength, lim.tailLength[0], lim.tailLength[1]),
    tailThickness: clampNum(anatomy.tailThickness, lim.tailThickness[0], lim.tailThickness[1]),
    eyeColor: sanitizeHexColor(anatomy.eyeColor, findSpeciesDefinition(speciesId).defaultEyeColor),
  };
}

export function sanitizeAccessoriesForSpecies(
  speciesId: AnimalSpeciesId,
  acc: AnimalAccessoriesConfig
): AnimalAccessoriesConfig {
  const sp = findSpeciesDefinition(speciesId);
  const collar = sp.supportsCollar && Boolean(acc.collar);
  const harness = sp.supportsHarness && Boolean(acc.harness);
  const halter = sp.supportsHalter && Boolean(acc.halter);
  return {
    collar,
    collarColor: sanitizeHexColor(acc.collarColor, '#c73b32'),
    tag: collar && Boolean(acc.tag),
    tagColor: sanitizeHexColor(acc.tagColor, '#d4a534'),
    harness,
    harnessColor: sanitizeHexColor(acc.harnessColor, '#2563a8'),
    leash: (collar || harness || halter) && Boolean(acc.leash),
    leashColor: sanitizeHexColor(acc.leashColor, '#6b4226'),
    saddle: sp.supportsSaddle && Boolean(acc.saddle),
    saddleColor: sanitizeHexColor(acc.saddleColor, '#6b4226'),
    halter,
    halterColor: sanitizeHexColor(acc.halterColor, '#6b4226'),
  };
}

/**
 * Computes true anatomical proportions in meters combining species base anatomy,
 * breed overrides, user sliders, and age-stage morphological shifts (not mere uniform scaling!).
 */
export function computeAnimalProportions(config: AnimalConfig): AnimalComputedProportions {
  const sp = findSpeciesDefinition(config.species);
  const breed = findBreedPreset(config.breedId);
  const a = clampAnatomyToSpecies(config.species, config.anatomy);

  // Age-stage proportional morphing (distinct baby/juvenile/adult/senior anatomy!)
  const ageProfile =
    config.ageStage === 'cria'
      ? {
          scale: 0.56,
          headBoost: 1.28,
          snoutBoost: 0.78,
          eyeBoost: 1.24,
          legBoost: 0.86,
          legThickBoost: 1.14,
          bodyLenBoost: 0.90,
          neckBoost: 0.82,
          hornFactor: 0.14,
          maneFactor: 0.18,
          postureDrop: 0,
          gaitSpeed: 1.18,
        }
      : config.ageStage === 'juvenil'
        ? {
            scale: 0.82,
            headBoost: 1.1,
            snoutBoost: 0.92,
            eyeBoost: 1.08,
            legBoost: 1.06,
            legThickBoost: 0.94,
            bodyLenBoost: 0.96,
            neckBoost: 0.98,
            hornFactor: 0.56,
            maneFactor: 0.54,
            postureDrop: 0,
            gaitSpeed: 1.08,
          }
        : config.ageStage === 'adulto_mayor'
          ? {
              scale: 0.98,
              headBoost: 0.99,
              snoutBoost: 1.02,
              eyeBoost: 0.95,
              legBoost: 0.96,
              legThickBoost: 1.04,
              bodyLenBoost: 1.02,
              neckBoost: 0.96,
              hornFactor: 1.08,
              maneFactor: 1.06,
              postureDrop: 0.04,
              gaitSpeed: 0.82,
            }
          : {
              scale: 1.0,
              headBoost: 1.0,
              snoutBoost: 1.0,
              eyeBoost: 1.0,
              legBoost: 1.0,
              legThickBoost: 1.0,
              bodyLenBoost: 1.0,
              neckBoost: 1.0,
              hornFactor: 1.0,
              maneFactor: 1.0,
              postureDrop: 0,
              gaitSpeed: 1.0,
            };

  const S = a.overallSize * ageProfile.scale;
  const coatFluffScale =
    config.coat.coatType === 'lana'
      ? 1.16
      : config.coat.coatType === 'pelo_abundante'
        ? 1.12
        : config.coat.coatType === 'pelo_largo'
          ? 1.06
          : config.coat.coatType === 'sin_pelo'
            ? 0.94
            : 1.0;

  const bodyLength = sp.baseBodyLength * S * a.bodyLength * ageProfile.bodyLenBoost;
  const bodyWidth = sp.baseBodyWidth * S * a.torsoWidth * Math.pow(a.build, 0.55) * coatFluffScale;
  const chestHeight = sp.baseChestHeight * S * Math.pow(a.build, 0.52) * coatFluffScale;
  const rumpWidth = bodyWidth * sp.baseRumpRatio;

  const legLength = sp.baseLegLength * S * a.limbLength * ageProfile.legBoost;
  const pawW = sp.basePawW * S * a.pawSize;
  const pawH = sp.basePawH * S * a.pawSize;
  const pawL = sp.basePawL * S * a.pawSize;
  const footHalfH = pawH * 0.5;

  const upperLegThick =
    sp.baseUpperLegThick * S * Math.pow(a.build, 0.42) * ageProfile.legThickBoost * (0.94 + (coatFluffScale - 0.94) * 0.45);
  const lowerLegThick =
    sp.baseLowerLegThick * S * Math.pow(a.build, 0.32) * ageProfile.legThickBoost;

  // Spine center sits cleanly at legLength + partial chest height minus slight overlap so legs never float!
  const bodyCenterY = legLength + chestHeight * 0.28;
  const shoulderHeight = bodyCenterY + chestHeight * 0.46;

  const neckLength = sp.baseNeckLength * S * a.neckLength * ageProfile.neckBoost;
  const neckRadius = sp.baseNeckRadius * S * Math.pow(a.build, 0.4) * coatFluffScale;

  const headScale = S * a.headSize * ageProfile.headBoost;
  const headW = sp.baseHeadW * headScale;
  const headH = sp.baseHeadH * headScale;
  const headD = sp.baseHeadD * headScale;

  const snoutW = sp.baseSnoutW * headScale * (0.92 + a.build * 0.08);
  const snoutH = sp.baseSnoutH * headScale;
  const snoutL = sp.baseSnoutL * headScale * a.snoutLength * ageProfile.snoutBoost;
  const snoutDropY = sp.snoutDropY * headScale;

  const earLen = sp.baseEarLen * headScale * a.earSize;
  const earWidth = sp.baseEarWidth * headScale * (0.86 + a.earSize * 0.14);
  const earDepth = sp.baseEarDepth * headScale;

  const tailLength = sp.baseTailLength * S * a.tailLength;
  const tailBaseRadius = sp.baseTailRadius * S * a.tailThickness * coatFluffScale;

  const neckTopY = bodyCenterY + chestHeight * 0.24 + Math.sin(sp.neckBasePitch) * neckLength;
  const earTopBoost = a.earOrientation === 'erguidas' ? earLen * 0.85 : earLen * 0.25;
  const totalHeight = Math.max(shoulderHeight + headH * 0.4, neckTopY + headH * 0.55 + earTopBoost);

  const frontLegSpreadX = Math.max(upperLegThick * 0.65, bodyWidth * sp.frontLegSpreadRatio);
  const hindLegSpreadX = Math.max(upperLegThick * 0.65, rumpWidth * sp.hindLegSpreadRatio);
  const frontHipZ = bodyLength * 0.34;
  const hindHipZ = -bodyLength * 0.35;

  return {
    species: sp.id,
    rigFamily: sp.rigFamily,
    totalHeight,
    shoulderHeight,
    bodyLength,
    bodyWidth,
    chestHeight,
    rumpWidth,
    bodyCenterY,
    neckLength,
    neckRadius,
    neckBasePitch: sp.neckBasePitch,
    headW,
    headH,
    headD,
    snoutW,
    snoutH,
    snoutL,
    snoutDropY,
    earLen,
    earWidth,
    earDepth,
    earOrientation: a.earOrientation,
    earShape: breed?.earShapeOverride ?? sp.earShape,
    legLength,
    frontLegSpreadX,
    hindLegSpreadX,
    frontHipZ,
    hindHipZ,
    upperLegThick,
    lowerLegThick,
    pawW,
    pawH,
    pawL,
    footHalfH,
    footType: sp.footType,
    tailLength,
    tailBaseRadius,
    tailSegments: sp.tailSegments,
    tailStyle: breed?.tailStyleOverride ?? sp.tailStyle,
    eyeScale: sp.eyeScale * ageProfile.eyeBoost,
    eyeSideOffset: sp.eyeSideOffset,
    maneScale: ageProfile.maneFactor,
    hasHorseMane: Boolean(sp.hasHorseMane),
    hasLionMane: Boolean(sp.hasLionMane),
    hasHorns: sp.hasHorns ?? 'none',
    hornScale: ageProfile.hornFactor,
    hasAntlers: Boolean(sp.hasAntlers),
    antlerScale: ageProfile.hornFactor,
    hasUdder: Boolean(sp.hasUdder) && config.ageStage !== 'cria',
    hasPigSnout: Boolean(sp.hasPigSnout),
    hasWoolFleece: Boolean(sp.hasWoolFleece) || config.coat.coatType === 'lana',
    hasShoulderHump: Boolean(sp.hasShoulderHump),
    hasChinBeard: Boolean(sp.hasChinBeard) && config.ageStage !== 'cria',
    hasCheekRuff:
      breed?.hasCheekRuffOverride ??
      (Boolean(sp.hasCheekRuff) || config.coat.coatType === 'pelo_abundante'),
    agePostureDrop: ageProfile.postureDrop,
    ageGaitSpeed: ageProfile.gaitSpeed,
    coatFluffScale,
  };
}

/**
 * Generates a realistic randomized animal respecting the anatomical bounds and
 * natural palettes of the currently selected species.
 */
export function generateRandomAnimalConfig(
  speciesId: AnimalSpeciesId,
  existingId?: string
): AnimalConfig {
  const sp = findSpeciesDefinition(speciesId);
  const breeds = getBreedsForSpecies(speciesId);
  const pickBreed = breeds.length > 0 ? breeds[Math.floor(Math.random() * breeds.length)] : undefined;
  const ageStages: AnimalAgeStage[] = ['cria', 'juvenil', 'adulto', 'adulto', 'adulto_mayor'];
  const ageStage = ageStages[Math.floor(Math.random() * ageStages.length)];

  const base = createAnimalConfigFromSpecies(speciesId, {
    breedId: pickBreed?.id,
    ageStage,
    id: existingId,
  });

  const jitter = (val: number, span: number) => val + (Math.random() * 2 - 1) * span;
  const palettePool = sp.palettePresets;
  const chosenCoat =
    pickBreed && Math.random() < 0.6
      ? { ...pickBreed.coat }
      : { ...palettePool[Math.floor(Math.random() * palettePool.length)] };

  const patterns: AnimalCoatPattern[] =
    speciesId === 'tigre'
      ? ['rayado']
      : speciesId === 'vaca'
        ? ['manchado', 'solido', 'bicolor']
        : ['solido', 'bicolor', 'manchado', 'atigrado', 'degradado', 'moteado'];
  if (Math.random() < 0.35) {
    chosenCoat.pattern = patterns[Math.floor(Math.random() * patterns.length)];
  }

  const nextAnatomy = clampAnatomyToSpecies(speciesId, {
    ...base.anatomy,
    overallSize: jitter(base.anatomy.overallSize, 0.1),
    build: jitter(base.anatomy.build, 0.12),
    bodyLength: jitter(base.anatomy.bodyLength, 0.08),
    torsoWidth: jitter(base.anatomy.torsoWidth, 0.08),
    headSize: jitter(base.anatomy.headSize, 0.06),
    neckLength: jitter(base.anatomy.neckLength, 0.08),
    limbLength: jitter(base.anatomy.limbLength, 0.08),
    snoutLength: jitter(base.anatomy.snoutLength, 0.08),
    earSize: jitter(base.anatomy.earSize, 0.1),
    tailLength: jitter(base.anatomy.tailLength, 0.12),
    tailThickness: jitter(base.anatomy.tailThickness, 0.12),
  });

  const behaviors: AnimalBehaviorId[] = [
    'relajado',
    'alerta',
    'curioso',
    'jugueton',
  ];

  return {
    ...cloneAnimalConfig(base),
    anatomy: nextAnatomy,
    coat: chosenCoat,
    behavior: behaviors[Math.floor(Math.random() * behaviors.length)],
  };
}

const VALID_SPECIES = new Set<string>(ANIMAL_SPECIES_CATALOG.map((s) => s.id));
const VALID_AGE_STAGES = new Set<string>(['cria', 'juvenil', 'adulto', 'adulto_mayor']);
const VALID_COAT_TYPES = new Set<string>(['pelo_corto', 'pelo_largo', 'pelo_abundante', 'sin_pelo', 'lana']);
const VALID_PATTERNS = new Set<string>([
  'solido',
  'atigrado',
  'manchado',
  'bicolor',
  'tricolor',
  'rayado',
  'moteado',
  'degradado',
]);
const VALID_BEHAVIORS = new Set<string>([
  'relajado',
  'alerta',
  'curioso',
  'asustado',
  'defensivo',
  'jugueton',
  'cansado',
]);

export function normalizeAnimalConfig(raw: unknown): AnimalConfig | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const species =
    typeof obj.species === 'string' && VALID_SPECIES.has(obj.species)
      ? (obj.species as AnimalSpeciesId)
      : null;
  if (!species) return null;

  const base = createAnimalConfigFromSpecies(species, {
    breedId: typeof obj.breedId === 'string' ? obj.breedId : undefined,
    ageStage:
      typeof obj.ageStage === 'string' && VALID_AGE_STAGES.has(obj.ageStage)
        ? (obj.ageStage as AnimalAgeStage)
        : 'adulto',
    id:
      typeof obj.id === 'string' && obj.id.trim().length > 0
        ? obj.id.trim()
        : generateCustomAnimalId(species),
    name:
      typeof obj.name === 'string' && obj.name.trim().length > 0
        ? obj.name.trim().slice(0, 40)
        : undefined,
  });

  const rawAnat = (obj.anatomy && typeof obj.anatomy === 'object' ? obj.anatomy : {}) as Record<string, unknown>;
  const anatomy = clampAnatomyToSpecies(species, {
    overallSize: typeof rawAnat.overallSize === 'number' ? rawAnat.overallSize : base.anatomy.overallSize,
    build: typeof rawAnat.build === 'number' ? rawAnat.build : base.anatomy.build,
    bodyLength: typeof rawAnat.bodyLength === 'number' ? rawAnat.bodyLength : base.anatomy.bodyLength,
    torsoWidth: typeof rawAnat.torsoWidth === 'number' ? rawAnat.torsoWidth : base.anatomy.torsoWidth,
    headSize: typeof rawAnat.headSize === 'number' ? rawAnat.headSize : base.anatomy.headSize,
    neckLength: typeof rawAnat.neckLength === 'number' ? rawAnat.neckLength : base.anatomy.neckLength,
    limbLength: typeof rawAnat.limbLength === 'number' ? rawAnat.limbLength : base.anatomy.limbLength,
    pawSize: typeof rawAnat.pawSize === 'number' ? rawAnat.pawSize : base.anatomy.pawSize,
    snoutLength: typeof rawAnat.snoutLength === 'number' ? rawAnat.snoutLength : base.anatomy.snoutLength,
    earSize: typeof rawAnat.earSize === 'number' ? rawAnat.earSize : base.anatomy.earSize,
    earOrientation:
      typeof rawAnat.earOrientation === 'string'
        ? (rawAnat.earOrientation as AnimalEarOrientation)
        : base.anatomy.earOrientation,
    tailLength: typeof rawAnat.tailLength === 'number' ? rawAnat.tailLength : base.anatomy.tailLength,
    tailThickness: typeof rawAnat.tailThickness === 'number' ? rawAnat.tailThickness : base.anatomy.tailThickness,
    eyeColor: sanitizeHexColor(rawAnat.eyeColor, base.anatomy.eyeColor),
  });

  const rawCoat = (obj.coat && typeof obj.coat === 'object' ? obj.coat : {}) as Record<string, unknown>;
  const coat: AnimalCoatConfig = {
    coatType:
      typeof rawCoat.coatType === 'string' && VALID_COAT_TYPES.has(rawCoat.coatType)
        ? (rawCoat.coatType as AnimalCoatType)
        : base.coat.coatType,
    pattern:
      typeof rawCoat.pattern === 'string' && VALID_PATTERNS.has(rawCoat.pattern)
        ? (rawCoat.pattern as AnimalCoatPattern)
        : base.coat.pattern,
    primaryColor: sanitizeHexColor(rawCoat.primaryColor, base.coat.primaryColor),
    secondaryColor: sanitizeHexColor(rawCoat.secondaryColor, base.coat.secondaryColor),
    tertiaryColor: sanitizeHexColor(rawCoat.tertiaryColor, base.coat.tertiaryColor),
  };

  const rawAcc = (obj.accessories && typeof obj.accessories === 'object' ? obj.accessories : {}) as Record<string, unknown>;
  const accessories = sanitizeAccessoriesForSpecies(species, {
    collar: Boolean(rawAcc.collar),
    collarColor: sanitizeHexColor(rawAcc.collarColor, base.accessories.collarColor),
    tag: Boolean(rawAcc.tag),
    tagColor: sanitizeHexColor(rawAcc.tagColor, base.accessories.tagColor),
    harness: Boolean(rawAcc.harness),
    harnessColor: sanitizeHexColor(rawAcc.harnessColor, base.accessories.harnessColor),
    leash: Boolean(rawAcc.leash),
    leashColor: sanitizeHexColor(rawAcc.leashColor, base.accessories.leashColor),
    saddle: Boolean(rawAcc.saddle),
    saddleColor: sanitizeHexColor(rawAcc.saddleColor, base.accessories.saddleColor),
    halter: Boolean(rawAcc.halter),
    halterColor: sanitizeHexColor(rawAcc.halterColor, base.accessories.halterColor),
  });

  return {
    ...base,
    anatomy,
    coat,
    accessories,
    defaultAnimation:
      typeof obj.defaultAnimation === 'string'
        ? (obj.defaultAnimation as AnimalAnimationId)
        : base.defaultAnimation,
    behavior:
      typeof obj.behavior === 'string' && VALID_BEHAVIORS.has(obj.behavior)
        ? (obj.behavior as AnimalBehaviorId)
        : 'relajado',
    outlineDefault: typeof obj.outlineDefault === 'boolean' ? obj.outlineDefault : true,
    createdAt: typeof obj.createdAt === 'string' ? obj.createdAt : base.createdAt,
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : base.updatedAt,
  };
}

export function parseAnimalConfigJson(
  jsonText: string
): { ok: true; config: AnimalConfig } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(jsonText);
    const normalized = normalizeAnimalConfig(parsed);
    if (!normalized) {
      return {
        ok: false,
        error: 'El archivo JSON no contiene un AnimalConfig válido con una especie compatible.',
      };
    }
    return { ok: true, config: normalized };
  } catch {
    return { ok: false, error: 'El archivo no tiene un formato JSON válido.' };
  }
}
