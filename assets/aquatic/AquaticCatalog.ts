import {
  AQUATIC_ANIMATION_LABELS,
  AQUATIC_ENVIRONMENTS,
  AQUATIC_PATTERNS,
  AQUATIC_SKIN_FINISHES,
  aquaticConfigToDescriptor,
  generateAquaticId,
  generateSwimmingSequenceId,
  makeShortAquaticName,
  type AquaticAnatomyConfig,
  type AquaticAnimationId,
  type AquaticBehaviorId,
  type AquaticCategoryId,
  type AquaticConfig,
  type AquaticCrossSpeciesId,
  type AquaticEnvironmentId,
  type AquaticLocomotionPattern,
  type AquaticPatternId,
  type AquaticSkinConfig,
  type AquaticSkinFinish,
  type AquaticSpeciesId,
  type AquaticTailOrientation,
  type SwimmingRepeatMode,
  type SwimmingSequenceConfig,
  type SwimmingWaypoint,
} from './AquaticConfig';
import type { AnimaCharacterDescriptor } from '../characters/animaCharactersData';

export interface AquaticSpeciesLimits {
  overallSize: [number, number];
  bodyLength: [number, number];
  build: [number, number];
  headSize: [number, number];
  eyeSize: [number, number];
  finLength: [number, number];
  finWidth: [number, number];
  tailSize: [number, number];
  armTentacleLength: [number, number];
  transparency: [number, number];
}

export type AquaticArchetype =
  | 'fish_classic'
  | 'fish_fancy_veil'
  | 'fish_deep_disc'
  | 'fish_torpedo'
  | 'fish_catfish'
  | 'fish_piranha'
  | 'seahorse'
  | 'moray_eel'
  | 'shark_white'
  | 'shark_hammerhead'
  | 'manta_ray'
  | 'dolphin'
  | 'orca'
  | 'blue_whale'
  | 'octopus'
  | 'jellyfish';

export interface AquaticSpeciesDefinition {
  id: AquaticSpeciesId;
  name: string;
  shortName: string;
  category: AquaticCategoryId;
  archetype: AquaticArchetype;
  description: string;
  /** Biological real-world length in meters (shown in metadata) */
  biologicalLengthMeters: number;
  /** Normalized preview visual scale so tiny 4cm guppies and 24m whales both display heroically */
  previewScale: number;
  locomotion: AquaticLocomotionPattern;
  tailOrientation: AquaticTailOrientation;
  breathing: 'branquias' | 'espiraculo' | 'difusion';
  hasOperculum: boolean;
  hasGillSlits: boolean;
  hasBlowhole: boolean;
  hasArmsOrTentacles: boolean;
  hasSuckers: boolean;
  hasBarbels: boolean;
  hasTeeth: boolean;
  canBreachSurface: boolean;
  continuousSwimmer: boolean;
  supportsTransparency: boolean;
  supportsBioluminescence: boolean;
  supportsColorShift: boolean;
  defaultEnvironment: AquaticEnvironmentId;
  defaultBehavior: AquaticBehaviorId;
  defaultAnimation: AquaticAnimationId;
  defaultSpeed: number;
  compatibleAnimations: readonly AquaticAnimationId[];
  defaultAnatomy: AquaticAnatomyConfig;
  defaultSkin: AquaticSkinConfig;
  limits: AquaticSpeciesLimits;
}

const STANDARD_FISH_LIMITS: AquaticSpeciesLimits = {
  overallSize: [0.72, 1.38],
  bodyLength: [0.8, 1.28],
  build: [0.78, 1.28],
  headSize: [0.82, 1.24],
  eyeSize: [0.78, 1.32],
  finLength: [0.72, 1.5],
  finWidth: [0.75, 1.4],
  tailSize: [0.75, 1.55],
  armTentacleLength: [0.8, 1.2],
  transparency: [0, 0.35],
};

const SHARK_LIMITS: AquaticSpeciesLimits = {
  overallSize: [0.76, 1.32],
  bodyLength: [0.86, 1.22],
  build: [0.84, 1.24],
  headSize: [0.86, 1.22],
  eyeSize: [0.8, 1.2],
  finLength: [0.82, 1.32],
  finWidth: [0.82, 1.26],
  tailSize: [0.85, 1.3],
  armTentacleLength: [0.8, 1.2],
  transparency: [0, 0.08],
};

const CETACEAN_LIMITS: AquaticSpeciesLimits = {
  overallSize: [0.78, 1.32],
  bodyLength: [0.88, 1.22],
  build: [0.84, 1.24],
  headSize: [0.86, 1.18],
  eyeSize: [0.82, 1.18],
  finLength: [0.82, 1.28],
  finWidth: [0.82, 1.24],
  tailSize: [0.84, 1.32],
  armTentacleLength: [0.8, 1.2],
  transparency: [0, 0.05],
};

const CEPHALOPOD_LIMITS: AquaticSpeciesLimits = {
  overallSize: [0.74, 1.35],
  bodyLength: [0.84, 1.22],
  build: [0.8, 1.28],
  headSize: [0.82, 1.3],
  eyeSize: [0.8, 1.28],
  finLength: [0.75, 1.25],
  finWidth: [0.75, 1.25],
  tailSize: [0.8, 1.2],
  armTentacleLength: [0.72, 1.45],
  transparency: [0, 0.25],
};

const JELLYFISH_LIMITS: AquaticSpeciesLimits = {
  overallSize: [0.7, 1.4],
  bodyLength: [0.78, 1.28],
  build: [0.78, 1.32],
  headSize: [0.8, 1.25],
  eyeSize: [0.8, 1.2],
  finLength: [0.75, 1.35],
  finWidth: [0.75, 1.35],
  tailSize: [0.8, 1.3],
  armTentacleLength: [0.68, 1.55],
  transparency: [0.18, 0.78],
};

const BASE_FISH_ANIMS: readonly AquaticAnimationId[] = [
  'nadar_lento',
  'nadar_rapido',
  'explorar',
  'alimentarse',
  'girar',
  'ascender',
  'descender',
  'frenar',
  'mantener_posicion',
  'abrir_boca',
  'respirar_branquias',
  'esconderse',
  'huir',
  'reposo',
];

const CETACEAN_ANIMS: readonly AquaticAnimationId[] = [
  'nadar_lento',
  'nadar_rapido',
  'respirar_superficie',
  'saltar_agua',
  'sumergirse',
  'girar',
  'ascender',
  'descender',
  'explorar',
  'alimentarse',
  'abrir_boca',
  'reposo',
];

export const AQUATIC_SPECIES_CATALOG: readonly AquaticSpeciesDefinition[] = [
  // ── PECES DE AGUA DULCE (7) ────────────────────────────────────────────────
  {
    id: 'pez_dorado',
    name: 'Pez dorado',
    shortName: 'Pez dorado',
    category: 'agua_dulce',
    archetype: 'fish_fancy_veil',
    description: 'Cuerpo redondeado naranja dorado con aleta caudal bifurcada fluida y opérculos marcados.',
    biologicalLengthMeters: 0.18,
    previewScale: 0.88,
    locomotion: 'ondulacion_pez',
    tailOrientation: 'vertical',
    breathing: 'branquias',
    hasOperculum: true,
    hasGillSlits: false,
    hasBlowhole: false,
    hasArmsOrTentacles: false,
    hasSuckers: false,
    hasBarbels: false,
    hasTeeth: false,
    canBreachSurface: false,
    continuousSwimmer: false,
    supportsTransparency: true,
    supportsBioluminescence: false,
    supportsColorShift: false,
    defaultEnvironment: 'acuario',
    defaultBehavior: 'relajado',
    defaultAnimation: 'nadar_lento',
    defaultSpeed: 0.48,
    compatibleAnimations: BASE_FISH_ANIMS,
    defaultAnatomy: {
      overallSize: 1.0,
      bodyLength: 0.94,
      build: 1.18,
      headSize: 1.04,
      eyeSize: 1.15,
      finLength: 1.24,
      finWidth: 1.14,
      tailSize: 1.36,
      armTentacleLength: 1.0,
    },
    defaultSkin: {
      finish: 'escamas',
      pattern: 'degradado',
      primaryColor: '#f57c20',
      secondaryColor: '#ffbe4f',
      bellyColor: '#fff1d0',
      finColor: '#ffba6b',
      eyeColor: '#26221e',
      scaleDensity: 0.55,
      transparency: 0.18,
      iridescence: 0.28,
      bioluminescence: 0,
      octopusShiftAmount: 0,
      octopusShiftColor: '#f57c20',
    },
    limits: STANDARD_FISH_LIMITS,
  },
  {
    id: 'betta',
    name: 'Pez Betta',
    shortName: 'Betta',
    category: 'agua_dulce',
    archetype: 'fish_fancy_veil',
    description: 'Aletas de velo semitransparentes iridiscentes de gran envergadura y postura elegante.',
    biologicalLengthMeters: 0.08,
    previewScale: 0.92,
    locomotion: 'ondulacion_pez',
    tailOrientation: 'vertical',
    breathing: 'branquias',
    hasOperculum: true,
    hasGillSlits: false,
    hasBlowhole: false,
    hasArmsOrTentacles: false,
    hasSuckers: false,
    hasBarbels: false,
    hasTeeth: false,
    canBreachSurface: false,
    continuousSwimmer: false,
    supportsTransparency: true,
    supportsBioluminescence: false,
    supportsColorShift: false,
    defaultEnvironment: 'acuario',
    defaultBehavior: 'explorando',
    defaultAnimation: 'mantener_posicion',
    defaultSpeed: 0.36,
    compatibleAnimations: BASE_FISH_ANIMS,
    defaultAnatomy: {
      overallSize: 1.0,
      bodyLength: 1.04,
      build: 0.86,
      headSize: 0.96,
      eyeSize: 1.06,
      finLength: 1.48,
      finWidth: 1.32,
      tailSize: 1.52,
      armTentacleLength: 1.0,
    },
    defaultSkin: {
      finish: 'iridiscente',
      pattern: 'degradado',
      primaryColor: '#1f4cd9',
      secondaryColor: '#c92a6a',
      bellyColor: '#2c2f7a',
      finColor: '#e03978',
      eyeColor: '#151822',
      scaleDensity: 0.62,
      transparency: 0.28,
      iridescence: 0.72,
      bioluminescence: 0,
      octopusShiftAmount: 0,
      octopusShiftColor: '#c92a6a',
    },
    limits: STANDARD_FISH_LIMITS,
  },
  {
    id: 'guppy',
    name: 'Guppy',
    shortName: 'Guppy',
    category: 'agua_dulce',
    archetype: 'fish_classic',
    description: 'Pez diminuto y veloz de cuerpo esbelto y cola en abanico multicolor.',
    biologicalLengthMeters: 0.05,
    previewScale: 0.78,
    locomotion: 'ondulacion_pez',
    tailOrientation: 'vertical',
    breathing: 'branquias',
    hasOperculum: true,
    hasGillSlits: false,
    hasBlowhole: false,
    hasArmsOrTentacles: false,
    hasSuckers: false,
    hasBarbels: false,
    hasTeeth: false,
    canBreachSurface: false,
    continuousSwimmer: false,
    supportsTransparency: true,
    supportsBioluminescence: false,
    supportsColorShift: false,
    defaultEnvironment: 'acuario',
    defaultBehavior: 'explorando',
    defaultAnimation: 'nadar_rapido',
    defaultSpeed: 0.72,
    compatibleAnimations: BASE_FISH_ANIMS,
    defaultAnatomy: {
      overallSize: 0.94,
      bodyLength: 1.02,
      build: 0.84,
      headSize: 0.95,
      eyeSize: 1.18,
      finLength: 1.08,
      finWidth: 1.0,
      tailSize: 1.42,
      armTentacleLength: 1.0,
    },
    defaultSkin: {
      finish: 'iridiscente',
      pattern: 'moteado',
      primaryColor: '#3ec7c2',
      secondaryColor: '#ff7043',
      bellyColor: '#d9f0ec',
      finColor: '#ff9642',
      eyeColor: '#141920',
      scaleDensity: 0.48,
      transparency: 0.22,
      iridescence: 0.56,
      bioluminescence: 0,
      octopusShiftAmount: 0,
      octopusShiftColor: '#ff7043',
    },
    limits: STANDARD_FISH_LIMITS,
  },
  {
    id: 'tilapia',
    name: 'Tilapia',
    shortName: 'Tilapia',
    category: 'agua_dulce',
    archetype: 'fish_classic',
    description: 'Cuerpo robusto ligeramente comprimido, aleta dorsal larga con radios y bandas tenues.',
    biologicalLengthMeters: 0.36,
    previewScale: 1.0,
    locomotion: 'ondulacion_pez',
    tailOrientation: 'vertical',
    breathing: 'branquias',
    hasOperculum: true,
    hasGillSlits: false,
    hasBlowhole: false,
    hasArmsOrTentacles: false,
    hasSuckers: false,
    hasBarbels: false,
    hasTeeth: false,
    canBreachSurface: false,
    continuousSwimmer: false,
    supportsTransparency: false,
    supportsBioluminescence: false,
    supportsColorShift: false,
    defaultEnvironment: 'rio_dulce',
    defaultBehavior: 'relajado',
    defaultAnimation: 'nadar_lento',
    defaultSpeed: 0.54,
    compatibleAnimations: [...BASE_FISH_ANIMS, 'descansar_fondo'],
    defaultAnatomy: {
      overallSize: 1.02,
      bodyLength: 1.0,
      build: 1.14,
      headSize: 1.04,
      eyeSize: 1.0,
      finLength: 1.02,
      finWidth: 1.04,
      tailSize: 0.96,
      armTentacleLength: 1.0,
    },
    defaultSkin: {
      finish: 'escamas',
      pattern: 'rayado',
      primaryColor: '#6f857b',
      secondaryColor: '#3f524c',
      bellyColor: '#d9dfd8',
      finColor: '#586d64',
      eyeColor: '#222624',
      scaleDensity: 0.68,
      transparency: 0.08,
      iridescence: 0.16,
      bioluminescence: 0,
      octopusShiftAmount: 0,
      octopusShiftColor: '#6f857b',
    },
    limits: STANDARD_FISH_LIMITS,
  },
  {
    id: 'carpa_koi',
    name: 'Carpa koi',
    shortName: 'Carpa koi',
    category: 'agua_dulce',
    archetype: 'fish_classic',
    description: 'Cuerpo alargado y sereno con manchas Kohaku blanco-naranja-negro y bigotes cortos.',
    biologicalLengthMeters: 0.68,
    previewScale: 1.12,
    locomotion: 'ondulacion_pez',
    tailOrientation: 'vertical',
    breathing: 'branquias',
    hasOperculum: true,
    hasGillSlits: false,
    hasBlowhole: false,
    hasArmsOrTentacles: false,
    hasSuckers: false,
    hasBarbels: true,
    hasTeeth: false,
    canBreachSurface: false,
    continuousSwimmer: false,
    supportsTransparency: true,
    supportsBioluminescence: false,
    supportsColorShift: false,
    defaultEnvironment: 'rio_dulce',
    defaultBehavior: 'relajado',
    defaultAnimation: 'nadar_lento',
    defaultSpeed: 0.46,
    compatibleAnimations: BASE_FISH_ANIMS,
    defaultAnatomy: {
      overallSize: 1.06,
      bodyLength: 1.16,
      build: 1.04,
      headSize: 0.98,
      eyeSize: 0.94,
      finLength: 1.12,
      finWidth: 1.16,
      tailSize: 1.14,
      armTentacleLength: 1.0,
    },
    defaultSkin: {
      finish: 'escamas',
      pattern: 'manchas',
      primaryColor: '#f7f4ec',
      secondaryColor: '#e64d25',
      bellyColor: '#ffffff',
      finColor: '#f6d6be',
      eyeColor: '#1f1c1a',
      scaleDensity: 0.52,
      transparency: 0.15,
      iridescence: 0.22,
      bioluminescence: 0,
      octopusShiftAmount: 0,
      octopusShiftColor: '#e64d25',
    },
    limits: STANDARD_FISH_LIMITS,
  },
  {
    id: 'bagre',
    name: 'Bagre',
    shortName: 'Bagre',
    category: 'agua_dulce',
    archetype: 'fish_catfish',
    description: 'Cabeza ancha y aplanada con cuatro largos bigotes sensoriales y piel lisa de río.',
    biologicalLengthMeters: 0.62,
    previewScale: 1.08,
    locomotion: 'ondulacion_pez',
    tailOrientation: 'vertical',
    breathing: 'branquias',
    hasOperculum: true,
    hasGillSlits: false,
    hasBlowhole: false,
    hasArmsOrTentacles: false,
    hasSuckers: false,
    hasBarbels: true,
    hasTeeth: false,
    canBreachSurface: false,
    continuousSwimmer: false,
    supportsTransparency: false,
    supportsBioluminescence: false,
    supportsColorShift: false,
    defaultEnvironment: 'rio_dulce',
    defaultBehavior: 'descansando',
    defaultAnimation: 'descansar_fondo',
    defaultSpeed: 0.42,
    compatibleAnimations: [...BASE_FISH_ANIMS, 'descansar_fondo'],
    defaultAnatomy: {
      overallSize: 1.04,
      bodyLength: 1.18,
      build: 1.08,
      headSize: 1.2,
      eyeSize: 0.84,
      finLength: 0.96,
      finWidth: 1.04,
      tailSize: 1.06,
      armTentacleLength: 1.12,
    },
    defaultSkin: {
      finish: 'piel_lisa',
      pattern: 'moteado',
      primaryColor: '#5c6055',
      secondaryColor: '#373b33',
      bellyColor: '#cfd1c3',
      finColor: '#4c5146',
      eyeColor: '#25261e',
      scaleDensity: 0.15,
      transparency: 0.04,
      iridescence: 0.08,
      bioluminescence: 0,
      octopusShiftAmount: 0,
      octopusShiftColor: '#5c6055',
    },
    limits: STANDARD_FISH_LIMITS,
  },
  {
    id: 'pirana',
    name: 'Piraña',
    shortName: 'Piraña',
    category: 'agua_dulce',
    archetype: 'fish_piranha',
    description: 'Perfil alto y comprimido con mandíbula inferior prominente, dientes afilados y vientre rojizo.',
    biologicalLengthMeters: 0.28,
    previewScale: 0.96,
    locomotion: 'ondulacion_pez',
    tailOrientation: 'vertical',
    breathing: 'branquias',
    hasOperculum: true,
    hasGillSlits: false,
    hasBlowhole: false,
    hasArmsOrTentacles: false,
    hasSuckers: false,
    hasBarbels: false,
    hasTeeth: true,
    canBreachSurface: false,
    continuousSwimmer: false,
    supportsTransparency: false,
    supportsBioluminescence: false,
    supportsColorShift: false,
    defaultEnvironment: 'rio_dulce',
    defaultBehavior: 'cazando',
    defaultAnimation: 'abrir_boca',
    defaultSpeed: 0.78,
    compatibleAnimations: BASE_FISH_ANIMS,
    defaultAnatomy: {
      overallSize: 1.0,
      bodyLength: 0.9,
      build: 1.24,
      headSize: 1.14,
      eyeSize: 1.06,
      finLength: 0.95,
      finWidth: 1.0,
      tailSize: 1.04,
      armTentacleLength: 1.0,
    },
    defaultSkin: {
      finish: 'escamas',
      pattern: 'degradado',
      primaryColor: '#5c6b78',
      secondaryColor: '#2f3b47',
      bellyColor: '#c9382b',
      finColor: '#9e332c',
      eyeColor: '#d9542b',
      scaleDensity: 0.65,
      transparency: 0.05,
      iridescence: 0.32,
      bioluminescence: 0,
      octopusShiftAmount: 0,
      octopusShiftColor: '#c9382b',
    },
    limits: STANDARD_FISH_LIMITS,
  },

  // ── PECES MARINOS (5) ──────────────────────────────────────────────────────
  {
    id: 'pez_payaso',
    name: 'Pez payaso',
    shortName: 'Pez payaso',
    category: 'marinos',
    archetype: 'fish_classic',
    description: 'Silueta redondeada de arrecife con tres franjas blancas bordeadas en negro sobre naranja vivo.',
    biologicalLengthMeters: 0.11,
    previewScale: 0.86,
    locomotion: 'ondulacion_pez',
    tailOrientation: 'vertical',
    breathing: 'branquias',
    hasOperculum: true,
    hasGillSlits: false,
    hasBlowhole: false,
    hasArmsOrTentacles: false,
    hasSuckers: false,
    hasBarbels: false,
    hasTeeth: false,
    canBreachSurface: false,
    continuousSwimmer: false,
    supportsTransparency: true,
    supportsBioluminescence: false,
    supportsColorShift: false,
    defaultEnvironment: 'arrecife_coral',
    defaultBehavior: 'explorando',
    defaultAnimation: 'nadar_lento',
    defaultSpeed: 0.56,
    compatibleAnimations: BASE_FISH_ANIMS,
    defaultAnatomy: {
      overallSize: 0.96,
      bodyLength: 0.96,
      build: 1.12,
      headSize: 1.06,
      eyeSize: 1.16,
      finLength: 1.02,
      finWidth: 1.12,
      tailSize: 1.04,
      armTentacleLength: 1.0,
    },
    defaultSkin: {
      finish: 'escamas',
      pattern: 'rayado',
      primaryColor: '#f26419',
      secondaryColor: '#ffffff',
      bellyColor: '#f26419',
      finColor: '#ff8a2b',
      eyeColor: '#1b1a18',
      scaleDensity: 0.45,
      transparency: 0.08,
      iridescence: 0.12,
      bioluminescence: 0,
      octopusShiftAmount: 0,
      octopusShiftColor: '#f26419',
    },
    limits: STANDARD_FISH_LIMITS,
  },
  {
    id: 'cirujano_azul',
    name: 'Pez cirujano azul',
    shortName: 'Cirujano azul',
    category: 'marinos',
    archetype: 'fish_deep_disc',
    description: 'Cuerpo ovalado y aplanado azul rey con banda dorsal negra y aleta caudal amarillo intenso.',
    biologicalLengthMeters: 0.26,
    previewScale: 0.94,
    locomotion: 'ondulacion_pez',
    tailOrientation: 'vertical',
    breathing: 'branquias',
    hasOperculum: true,
    hasGillSlits: false,
    hasBlowhole: false,
    hasArmsOrTentacles: false,
    hasSuckers: false,
    hasBarbels: false,
    hasTeeth: false,
    canBreachSurface: false,
    continuousSwimmer: false,
    supportsTransparency: true,
    supportsBioluminescence: false,
    supportsColorShift: false,
    defaultEnvironment: 'arrecife_coral',
    defaultBehavior: 'explorando',
    defaultAnimation: 'nadar_lento',
    defaultSpeed: 0.68,
    compatibleAnimations: BASE_FISH_ANIMS,
    defaultAnatomy: {
      overallSize: 1.0,
      bodyLength: 0.92,
      build: 1.24,
      headSize: 0.94,
      eyeSize: 1.1,
      finLength: 1.04,
      finWidth: 1.12,
      tailSize: 1.12,
      armTentacleLength: 1.0,
    },
    defaultSkin: {
      finish: 'escamas',
      pattern: 'manchas',
      primaryColor: '#1b56d6',
      secondaryColor: '#141926',
      bellyColor: '#2567eb',
      finColor: '#f6d32d',
      eyeColor: '#151822',
      scaleDensity: 0.46,
      transparency: 0.08,
      iridescence: 0.24,
      bioluminescence: 0,
      octopusShiftAmount: 0,
      octopusShiftColor: '#1b56d6',
    },
    limits: STANDARD_FISH_LIMITS,
  },
  {
    id: 'atun',
    name: 'Atún',
    shortName: 'Atún',
    category: 'marinos',
    archetype: 'fish_torpedo',
    description: 'Torpedo hidrodinámico pelágico con cola falciforme rígida, pínulas caudales y brillo metálico.',
    biologicalLengthMeters: 1.85,
    previewScale: 1.24,
    locomotion: 'ondulacion_pez',
    tailOrientation: 'vertical',
    breathing: 'branquias',
    hasOperculum: true,
    hasGillSlits: false,
    hasBlowhole: false,
    hasArmsOrTentacles: false,
    hasSuckers: false,
    hasBarbels: false,
    hasTeeth: false,
    canBreachSurface: false,
    continuousSwimmer: true,
    supportsTransparency: false,
    supportsBioluminescence: false,
    supportsColorShift: false,
    defaultEnvironment: 'oceano_abierto',
    defaultBehavior: 'cazando',
    defaultAnimation: 'nadar_rapido',
    defaultSpeed: 1.18,
    compatibleAnimations: BASE_FISH_ANIMS.filter((a) => a !== 'esconderse'),
    defaultAnatomy: {
      overallSize: 1.06,
      bodyLength: 1.2,
      build: 1.04,
      headSize: 0.96,
      eyeSize: 0.94,
      finLength: 1.08,
      finWidth: 0.9,
      tailSize: 1.22,
      armTentacleLength: 1.0,
    },
    defaultSkin: {
      finish: 'iridiscente',
      pattern: 'degradado',
      primaryColor: '#224778',
      secondaryColor: '#5c8ab8',
      bellyColor: '#e2eaf0',
      finColor: '#e0b83a',
      eyeColor: '#141920',
      scaleDensity: 0.4,
      transparency: 0.04,
      iridescence: 0.58,
      bioluminescence: 0,
      octopusShiftAmount: 0,
      octopusShiftColor: '#224778',
    },
    limits: STANDARD_FISH_LIMITS,
  },
  {
    id: 'caballito_mar',
    name: 'Caballito de mar',
    shortName: 'Caballito',
    category: 'marinos',
    archetype: 'seahorse',
    description: 'Postura vertical, hocico tubular, anillos óseos segmentados, cola prensil y aleta dorsal vibrante.',
    biologicalLengthMeters: 0.16,
    previewScale: 0.9,
    locomotion: 'aleta_dorsal_caballito',
    tailOrientation: 'prensil',
    breathing: 'branquias',
    hasOperculum: true,
    hasGillSlits: false,
    hasBlowhole: false,
    hasArmsOrTentacles: false,
    hasSuckers: false,
    hasBarbels: false,
    hasTeeth: false,
    canBreachSurface: false,
    continuousSwimmer: false,
    supportsTransparency: true,
    supportsBioluminescence: false,
    supportsColorShift: false,
    defaultEnvironment: 'arrecife_coral',
    defaultBehavior: 'relajado',
    defaultAnimation: 'mantener_posicion',
    defaultSpeed: 0.28,
    compatibleAnimations: [
      'mantener_posicion',
      'nadar_lento',
      'ascender',
      'descender',
      'explorar',
      'esconderse',
      'respirar_branquias',
      'reposo',
    ],
    defaultAnatomy: {
      overallSize: 1.0,
      bodyLength: 1.02,
      build: 1.0,
      headSize: 1.06,
      eyeSize: 1.12,
      finLength: 1.08,
      finWidth: 1.04,
      tailSize: 1.12,
      armTentacleLength: 1.0,
    },
    defaultSkin: {
      finish: 'piel_rugosa',
      pattern: 'moteado',
      primaryColor: '#e5a430',
      secondaryColor: '#b8681c',
      bellyColor: '#f7d88b',
      finColor: '#fae4a8',
      eyeColor: '#241b12',
      scaleDensity: 0.35,
      transparency: 0.25,
      iridescence: 0.12,
      bioluminescence: 0,
      octopusShiftAmount: 0,
      octopusShiftColor: '#e5a430',
    },
    limits: STANDARD_FISH_LIMITS,
  },
  {
    id: 'morena',
    name: 'Morena',
    shortName: 'Morena',
    category: 'marinos',
    archetype: 'moray_eel',
    description: 'Cuerpo serpentiforme alargado con cresta dorsal continua, mandíbula articulada y dientes agudos.',
    biologicalLengthMeters: 1.55,
    previewScale: 1.15,
    locomotion: 'ondulacion_morena',
    tailOrientation: 'vertical',
    breathing: 'branquias',
    hasOperculum: false,
    hasGillSlits: true,
    hasBlowhole: false,
    hasArmsOrTentacles: false,
    hasSuckers: false,
    hasBarbels: false,
    hasTeeth: true,
    canBreachSurface: false,
    continuousSwimmer: false,
    supportsTransparency: false,
    supportsBioluminescence: false,
    supportsColorShift: false,
    defaultEnvironment: 'arrecife_coral',
    defaultBehavior: 'alerta',
    defaultAnimation: 'nadar_lento',
    defaultSpeed: 0.62,
    compatibleAnimations: [
      'nadar_lento',
      'nadar_rapido',
      'explorar',
      'abrir_boca',
      'esconderse',
      'huir',
      'descansar_fondo',
      'girar',
      'reposo',
    ],
    defaultAnatomy: {
      overallSize: 1.04,
      bodyLength: 1.24,
      build: 0.96,
      headSize: 1.08,
      eyeSize: 0.96,
      finLength: 1.04,
      finWidth: 0.9,
      tailSize: 1.08,
      armTentacleLength: 1.0,
    },
    defaultSkin: {
      finish: 'piel_lisa',
      pattern: 'moteado',
      primaryColor: '#5a7a3a',
      secondaryColor: '#2c3d1e',
      bellyColor: '#98ad63',
      finColor: '#6f8f44',
      eyeColor: '#d9c53b',
      scaleDensity: 0.18,
      transparency: 0,
      iridescence: 0.1,
      bioluminescence: 0,
      octopusShiftAmount: 0,
      octopusShiftColor: '#5a7a3a',
    },
    limits: {
      ...STANDARD_FISH_LIMITS,
      bodyLength: [0.85, 1.42],
    },
  },

  // ── PECES CARTILAGINOSOS (3) ───────────────────────────────────────────────
  {
    id: 'tiburon_blanco',
    name: 'Tiburón blanco',
    shortName: 'Tiburón blanco',
    category: 'cartilaginosos',
    archetype: 'shark_white',
    description: 'Depredador fusiforme con aleta dorsal alta, cinco hendiduras branquiales, cola heterocerca vertical y mandíbula dentada.',
    biologicalLengthMeters: 4.8,
    previewScale: 1.52,
    locomotion: 'ondulacion_pez',
    tailOrientation: 'vertical',
    breathing: 'branquias',
    hasOperculum: false,
    hasGillSlits: true,
    hasBlowhole: false,
    hasArmsOrTentacles: false,
    hasSuckers: false,
    hasBarbels: false,
    hasTeeth: true,
    canBreachSurface: false,
    continuousSwimmer: true,
    supportsTransparency: false,
    supportsBioluminescence: false,
    supportsColorShift: false,
    defaultEnvironment: 'oceano_abierto',
    defaultBehavior: 'cazando',
    defaultAnimation: 'nadar_lento',
    defaultSpeed: 0.96,
    compatibleAnimations: [
      'nadar_lento',
      'nadar_rapido',
      'girar',
      'ascender',
      'descender',
      'explorar',
      'alimentarse',
      'abrir_boca',
      'respirar_branquias',
      'huir',
    ],
    defaultAnatomy: {
      overallSize: 1.06,
      bodyLength: 1.06,
      build: 1.08,
      headSize: 1.04,
      eyeSize: 0.94,
      finLength: 1.12,
      finWidth: 1.04,
      tailSize: 1.16,
      armTentacleLength: 1.0,
    },
    defaultSkin: {
      finish: 'piel_rugosa',
      pattern: 'degradado',
      primaryColor: '#596b7a',
      secondaryColor: '#394854',
      bellyColor: '#edf1f4',
      finColor: '#4c5d6b',
      eyeColor: '#11151a',
      scaleDensity: 0.35,
      transparency: 0,
      iridescence: 0.08,
      bioluminescence: 0,
      octopusShiftAmount: 0,
      octopusShiftColor: '#596b7a',
    },
    limits: SHARK_LIMITS,
  },
  {
    id: 'tiburon_martillo',
    name: 'Tiburón martillo',
    shortName: 'Martillo',
    category: 'cartilaginosos',
    archetype: 'shark_hammerhead',
    description: 'Cefalofoil lateral en forma de martillo con ojos en los extremos, aleta dorsal esbelta y cola vertical heterocerca.',
    biologicalLengthMeters: 4.1,
    previewScale: 1.46,
    locomotion: 'ondulacion_pez',
    tailOrientation: 'vertical',
    breathing: 'branquias',
    hasOperculum: false,
    hasGillSlits: true,
    hasBlowhole: false,
    hasArmsOrTentacles: false,
    hasSuckers: false,
    hasBarbels: false,
    hasTeeth: true,
    canBreachSurface: false,
    continuousSwimmer: true,
    supportsTransparency: false,
    supportsBioluminescence: false,
    supportsColorShift: false,
    defaultEnvironment: 'oceano_abierto',
    defaultBehavior: 'explorando',
    defaultAnimation: 'nadar_lento',
    defaultSpeed: 0.92,
    compatibleAnimations: [
      'nadar_lento',
      'nadar_rapido',
      'girar',
      'ascender',
      'descender',
      'explorar',
      'alimentarse',
      'abrir_boca',
      'respirar_branquias',
      'huir',
    ],
    defaultAnatomy: {
      overallSize: 1.04,
      bodyLength: 1.12,
      build: 0.96,
      headSize: 1.14,
      eyeSize: 1.0,
      finLength: 1.16,
      finWidth: 1.0,
      tailSize: 1.18,
      armTentacleLength: 1.0,
    },
    defaultSkin: {
      finish: 'piel_rugosa',
      pattern: 'degradado',
      primaryColor: '#66757d',
      secondaryColor: '#435057',
      bellyColor: '#eaeeef',
      finColor: '#54636b',
      eyeColor: '#14171a',
      scaleDensity: 0.32,
      transparency: 0,
      iridescence: 0.06,
      bioluminescence: 0,
      octopusShiftAmount: 0,
      octopusShiftColor: '#66757d',
    },
    limits: SHARK_LIMITS,
  },
  {
    id: 'manta_raya',
    name: 'Manta raya',
    shortName: 'Manta raya',
    category: 'cartilaginosos',
    archetype: 'manta_ray',
    description: 'Cuerpo romboidal ancho con aletas pectorales ondulantes en vuelo submarino, lóbulos cefálicos y cola en látigo.',
    biologicalLengthMeters: 4.5,
    previewScale: 1.44,
    locomotion: 'aleteo_manta',
    tailOrientation: 'latigo',
    breathing: 'branquias',
    hasOperculum: false,
    hasGillSlits: true,
    hasBlowhole: false,
    hasArmsOrTentacles: false,
    hasSuckers: false,
    hasBarbels: false,
    hasTeeth: false,
    canBreachSurface: false,
    continuousSwimmer: true,
    supportsTransparency: false,
    supportsBioluminescence: false,
    supportsColorShift: false,
    defaultEnvironment: 'fondo_marino',
    defaultBehavior: 'relajado',
    defaultAnimation: 'nadar_lento',
    defaultSpeed: 0.72,
    compatibleAnimations: [
      'nadar_lento',
      'nadar_rapido',
      'girar',
      'ascender',
      'descender',
      'explorar',
      'alimentarse',
      'descansar_fondo',
      'reposo',
    ],
    defaultAnatomy: {
      overallSize: 1.06,
      bodyLength: 0.96,
      build: 1.04,
      headSize: 1.0,
      eyeSize: 0.96,
      finLength: 1.24,
      finWidth: 1.28,
      tailSize: 1.18,
      armTentacleLength: 1.0,
    },
    defaultSkin: {
      finish: 'piel_lisa',
      pattern: 'manchas',
      primaryColor: '#253140',
      secondaryColor: '#b7c7d4',
      bellyColor: '#e9eff4',
      finColor: '#1f2b38',
      eyeColor: '#101418',
      scaleDensity: 0.14,
      transparency: 0,
      iridescence: 0.12,
      bioluminescence: 0,
      octopusShiftAmount: 0,
      octopusShiftColor: '#253140',
    },
    limits: SHARK_LIMITS,
  },

  // ── MAMÍFEROS MARINOS (3) ──────────────────────────────────────────────────
  {
    id: 'delfin',
    name: 'Delfín',
    shortName: 'Delfín',
    category: 'mamiferos_marinos',
    archetype: 'dolphin',
    description: 'Hocico alargado, melón frontal, espiráculo superior, aleta dorsal curva y cola horizontal de cetáceo.',
    biologicalLengthMeters: 2.7,
    previewScale: 1.4,
    locomotion: 'cola_vertical_cetaceo',
    tailOrientation: 'horizontal',
    breathing: 'espiraculo',
    hasOperculum: false,
    hasGillSlits: false,
    hasBlowhole: true,
    hasArmsOrTentacles: false,
    hasSuckers: false,
    hasBarbels: false,
    hasTeeth: true,
    canBreachSurface: true,
    continuousSwimmer: false,
    supportsTransparency: false,
    supportsBioluminescence: false,
    supportsColorShift: false,
    defaultEnvironment: 'oceano_abierto',
    defaultBehavior: 'explorando',
    defaultAnimation: 'respirar_superficie',
    defaultSpeed: 1.02,
    compatibleAnimations: CETACEAN_ANIMS,
    defaultAnatomy: {
      overallSize: 1.02,
      bodyLength: 1.06,
      build: 0.98,
      headSize: 1.0,
      eyeSize: 1.0,
      finLength: 1.02,
      finWidth: 1.0,
      tailSize: 1.12,
      armTentacleLength: 1.0,
    },
    defaultSkin: {
      finish: 'piel_lisa',
      pattern: 'degradado',
      primaryColor: '#5c7c96',
      secondaryColor: '#3f5a73',
      bellyColor: '#dce6ee',
      finColor: '#4e6c85',
      eyeColor: '#14181e',
      scaleDensity: 0,
      transparency: 0,
      iridescence: 0.14,
      bioluminescence: 0,
      octopusShiftAmount: 0,
      octopusShiftColor: '#5c7c96',
    },
    limits: CETACEAN_LIMITS,
  },
  {
    id: 'orca',
    name: 'Orca',
    shortName: 'Orca',
    category: 'mamiferos_marinos',
    archetype: 'orca',
    description: 'Cetáceo poderoso blanco y negro con alta aleta dorsal, mancha ocular blanca, espiráculo y aleta caudal horizontal.',
    biologicalLengthMeters: 7.5,
    previewScale: 1.56,
    locomotion: 'cola_vertical_cetaceo',
    tailOrientation: 'horizontal',
    breathing: 'espiraculo',
    hasOperculum: false,
    hasGillSlits: false,
    hasBlowhole: true,
    hasArmsOrTentacles: false,
    hasSuckers: false,
    hasBarbels: false,
    hasTeeth: true,
    canBreachSurface: true,
    continuousSwimmer: false,
    supportsTransparency: false,
    supportsBioluminescence: false,
    supportsColorShift: false,
    defaultEnvironment: 'oceano_abierto',
    defaultBehavior: 'cazando',
    defaultAnimation: 'nadar_lento',
    defaultSpeed: 0.98,
    compatibleAnimations: CETACEAN_ANIMS,
    defaultAnatomy: {
      overallSize: 1.06,
      bodyLength: 1.04,
      build: 1.12,
      headSize: 1.04,
      eyeSize: 0.94,
      finLength: 1.24,
      finWidth: 1.08,
      tailSize: 1.18,
      armTentacleLength: 1.0,
    },
    defaultSkin: {
      finish: 'piel_lisa',
      pattern: 'manchas',
      primaryColor: '#1a2028',
      secondaryColor: '#f4f7fa',
      bellyColor: '#f4f7fa',
      finColor: '#141920',
      eyeColor: '#0e1116',
      scaleDensity: 0,
      transparency: 0,
      iridescence: 0.1,
      bioluminescence: 0,
      octopusShiftAmount: 0,
      octopusShiftColor: '#1a2028',
    },
    limits: CETACEAN_LIMITS,
  },
  {
    id: 'ballena_azul',
    name: 'Ballena azul',
    shortName: 'Ballena azul',
    category: 'mamiferos_marinos',
    archetype: 'blue_whale',
    description: 'Coloso marino con pliegues gulares, espiráculo doble, aletas pectorales largas y poderosa cola horizontal.',
    biologicalLengthMeters: 24.0,
    previewScale: 1.66,
    locomotion: 'cola_vertical_cetaceo',
    tailOrientation: 'horizontal',
    breathing: 'espiraculo',
    hasOperculum: false,
    hasGillSlits: false,
    hasBlowhole: true,
    hasArmsOrTentacles: false,
    hasSuckers: false,
    hasBarbels: false,
    hasTeeth: false,
    canBreachSurface: true,
    continuousSwimmer: false,
    supportsTransparency: false,
    supportsBioluminescence: false,
    supportsColorShift: false,
    defaultEnvironment: 'oceano_abierto',
    defaultBehavior: 'relajado',
    defaultAnimation: 'sumergirse',
    defaultSpeed: 0.68,
    compatibleAnimations: CETACEAN_ANIMS.filter((a) => a !== 'saltar_agua'),
    defaultAnatomy: {
      overallSize: 1.08,
      bodyLength: 1.16,
      build: 1.12,
      headSize: 1.1,
      eyeSize: 0.88,
      finLength: 1.16,
      finWidth: 1.02,
      tailSize: 1.24,
      armTentacleLength: 1.0,
    },
    defaultSkin: {
      finish: 'piel_lisa',
      pattern: 'moteado',
      primaryColor: '#456b8c',
      secondaryColor: '#769cb8',
      bellyColor: '#b9cedd',
      finColor: '#3a5c7a',
      eyeColor: '#141a20',
      scaleDensity: 0,
      transparency: 0,
      iridescence: 0.08,
      bioluminescence: 0,
      octopusShiftAmount: 0,
      octopusShiftColor: '#456b8c',
    },
    limits: CETACEAN_LIMITS,
  },

  // ── OTROS ANIMALES MARINOS (2) ─────────────────────────────────────────────
  {
    id: 'pulpo',
    name: 'Pulpo',
    shortName: 'Pulpo',
    category: 'otros_marinos',
    archetype: 'octopus',
    description: 'Manto bulboso, ojos saltones con pupila horizontal, ocho brazos articulados con ventosas y cambio cromático.',
    biologicalLengthMeters: 1.1,
    previewScale: 1.04,
    locomotion: 'propulsion_chorro_pulpo',
    tailOrientation: 'ninguna',
    breathing: 'branquias',
    hasOperculum: false,
    hasGillSlits: false,
    hasBlowhole: false,
    hasArmsOrTentacles: true,
    hasSuckers: true,
    hasBarbels: false,
    hasTeeth: false,
    canBreachSurface: false,
    continuousSwimmer: false,
    supportsTransparency: false,
    supportsBioluminescence: false,
    supportsColorShift: true,
    defaultEnvironment: 'fondo_marino',
    defaultBehavior: 'explorando',
    defaultAnimation: 'caminar_fondo_pulpo',
    defaultSpeed: 0.56,
    compatibleAnimations: [
      'caminar_fondo_pulpo',
      'extender_brazos',
      'agarrarse_roca',
      'cambiar_color_pulpo',
      'nadar_rapido',
      'nadar_lento',
      'explorar',
      'esconderse',
      'huir',
      'descansar_fondo',
      'reposo',
    ],
    defaultAnatomy: {
      overallSize: 1.02,
      bodyLength: 1.0,
      build: 1.04,
      headSize: 1.12,
      eyeSize: 1.12,
      finLength: 1.0,
      finWidth: 1.0,
      tailSize: 1.0,
      armTentacleLength: 1.12,
    },
    defaultSkin: {
      finish: 'piel_rugosa',
      pattern: 'moteado',
      primaryColor: '#b54c3b',
      secondaryColor: '#7a2b22',
      bellyColor: '#e8b39e',
      finColor: '#cf6752',
      eyeColor: '#e8b938',
      scaleDensity: 0.25,
      transparency: 0,
      iridescence: 0.12,
      bioluminescence: 0,
      octopusShiftAmount: 0.18,
      octopusShiftColor: '#3a7c8c',
    },
    limits: CEPHALOPOD_LIMITS,
  },
  {
    id: 'medusa',
    name: 'Medusa',
    shortName: 'Medusa',
    category: 'otros_marinos',
    archetype: 'jellyfish',
    description: 'Campana gelatinosa semitransparente con bioluminiscencia estilizada, brazos orales y tentáculos flotantes.',
    biologicalLengthMeters: 0.65,
    previewScale: 0.96,
    locomotion: 'pulsacion_medusa',
    tailOrientation: 'ninguna',
    breathing: 'difusion',
    hasOperculum: false,
    hasGillSlits: false,
    hasBlowhole: false,
    hasArmsOrTentacles: true,
    hasSuckers: false,
    hasBarbels: false,
    hasTeeth: false,
    canBreachSurface: false,
    continuousSwimmer: false,
    supportsTransparency: true,
    supportsBioluminescence: true,
    supportsColorShift: false,
    defaultEnvironment: 'oceano_abierto',
    defaultBehavior: 'relajado',
    defaultAnimation: 'pulsacion_medusa',
    defaultSpeed: 0.3,
    compatibleAnimations: [
      'pulsacion_medusa',
      'deriva_corriente',
      'ascender',
      'descender',
      'nadar_lento',
      'reposo',
    ],
    defaultAnatomy: {
      overallSize: 1.0,
      bodyLength: 1.0,
      build: 1.04,
      headSize: 1.06,
      eyeSize: 1.0,
      finLength: 1.0,
      finWidth: 1.0,
      tailSize: 1.0,
      armTentacleLength: 1.18,
    },
    defaultSkin: {
      finish: 'bioluminiscente',
      pattern: 'degradado',
      primaryColor: '#7b6cf6',
      secondaryColor: '#38e8ff',
      bellyColor: '#e0d9ff',
      finColor: '#c978ff',
      eyeColor: '#ffffff',
      scaleDensity: 0,
      transparency: 0.46,
      iridescence: 0.48,
      bioluminescence: 0.68,
      octopusShiftAmount: 0,
      octopusShiftColor: '#38e8ff',
    },
    limits: JELLYFISH_LIMITS,
  },
];

export const AQUATIC_CROSS_SPECIES_META: readonly {
  id: AquaticCrossSpeciesId;
  name: string;
  shortName: string;
  description: string;
  defaultEnvironment: AquaticEnvironmentId;
  canFloatSurface: boolean;
  canSubmerge: boolean;
  canWalkBottom: boolean;
}[] = [
  {
    id: 'ajolote',
    name: 'Ajolote mexicano (agua dulce)',
    shortName: 'Ajolote',
    description: 'Branquias plumosas en movimiento y nado ondulatorio suave en río de agua dulce.',
    defaultEnvironment: 'rio_dulce',
    canFloatSurface: false,
    canSubmerge: true,
    canWalkBottom: true,
  },
  {
    id: 'tortuga_acuatica',
    name: 'Tortuga acuática (submarina)',
    shortName: 'Tortuga acuática',
    description: 'Aleteo hidrodinámico sincronizado de aletas anteriores manteniendo el caparazón rígido.',
    defaultEnvironment: 'arrecife_coral',
    canFloatSurface: true,
    canSubmerge: true,
    canWalkBottom: false,
  },
  {
    id: 'cocodrilo',
    name: 'Cocodrilo (transición anfibia)',
    shortName: 'Cocodrilo',
    description: 'Nado semisumergido con propulsión caudal lateral y extremidades plegadas.',
    defaultEnvironment: 'rio_dulce',
    canFloatSurface: true,
    canSubmerge: true,
    canWalkBottom: true,
  },
  {
    id: 'pato',
    name: 'Pato (flotación en superficie)',
    shortName: 'Pato',
    description: 'Flotación estable sobre la superficie del agua con remo alterno de patas palmeadas.',
    defaultEnvironment: 'rio_dulce',
    canFloatSurface: true,
    canSubmerge: false,
    canWalkBottom: false,
  },
];

export const AQUATIC_COLOR_SWATCHES: readonly string[] = [
  '#f26419',
  '#f57c20',
  '#e5a430',
  '#f6d32d',
  '#1b56d6',
  '#224778',
  '#456b8c',
  '#5c7c96',
  '#3ec7c2',
  '#5a7a3a',
  '#b54c3b',
  '#c92a6a',
  '#7b6cf6',
  '#38e8ff',
  '#596b7a',
  '#1a2028',
  '#f7f4ec',
];

export function findAquaticSpecies(id: AquaticSpeciesId): AquaticSpeciesDefinition {
  return AQUATIC_SPECIES_CATALOG.find((s) => s.id === id) ?? AQUATIC_SPECIES_CATALOG[0];
}

export function getAquaticSpeciesByCategory(
  category: AquaticCategoryId
): readonly AquaticSpeciesDefinition[] {
  return AQUATIC_SPECIES_CATALOG.filter((s) => s.category === category);
}

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.max(min, Math.min(max, v));
}

function validHex(v: unknown, fallback: string): string {
  if (typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v.trim())) {
    return v.trim();
  }
  return fallback;
}

export function resolveCompatibleAquaticAnimation(
  species: AquaticSpeciesId,
  animation: AquaticAnimationId
): AquaticAnimationId {
  const sp = findAquaticSpecies(species);
  if (sp.compatibleAnimations.includes(animation)) return animation;
  return sp.defaultAnimation;
}

export function computeAquaticDisplayDimensions(config: AquaticConfig): {
  biologicalLengthMeters: number;
  previewLengthMeters: number;
  heightMeters: number;
} {
  const sp = findAquaticSpecies(config.species);
  const biologicalLengthMeters = Number(
    (sp.biologicalLengthMeters * config.anatomy.overallSize * config.anatomy.bodyLength).toFixed(2)
  );
  const previewLengthMeters = Number(
    (sp.previewScale * config.anatomy.overallSize * config.anatomy.bodyLength).toFixed(2)
  );
  const heightMeters = Number(
    Math.max(0.2, sp.previewScale * 0.42 * config.anatomy.overallSize * config.anatomy.build).toFixed(2)
  );
  return { biologicalLengthMeters, previewLengthMeters, heightMeters };
}

export function buildAquaticDescriptor(config: AquaticConfig): AnimaCharacterDescriptor {
  const sp = findAquaticSpecies(config.species);
  const dims = computeAquaticDisplayDimensions(config);
  return aquaticConfigToDescriptor(config, sp.name, dims.heightMeters, sp.compatibleAnimations);
}

export function createDefaultAquaticConfig(
  species: AquaticSpeciesId = 'pez_payaso',
  overrides?: Partial<Pick<AquaticConfig, 'id' | 'name' | 'environment' | 'behavior'>>
): AquaticConfig {
  const sp = findAquaticSpecies(species);
  const now = Date.now();
  const name = overrides?.name ?? sp.name;
  return {
    format: 'anima-aquatic-config',
    schemaVersion: 1,
    id: overrides?.id ?? generateAquaticId(species),
    name,
    shortName: makeShortAquaticName(name),
    species,
    anatomy: { ...sp.defaultAnatomy },
    skin: { ...sp.defaultSkin },
    defaultAnimation: sp.defaultAnimation,
    behavior: overrides?.behavior ?? sp.defaultBehavior,
    environment: overrides?.environment ?? sp.defaultEnvironment,
    outlineDefault: true,
    createdAt: now,
    updatedAt: now,
  };
}

export function createDefaultSwimmingSequence(
  species: AquaticSpeciesId | AquaticCrossSpeciesId = 'pez_payaso',
  source: 'aquatic' | 'cross' = 'aquatic',
  environment?: AquaticEnvironmentId
): SwimmingSequenceConfig {
  const now = Date.now();
  let env: AquaticEnvironmentId = environment ?? 'arrecife_coral';
  let baseSpeed = 0.62;
  let waypoints: SwimmingWaypoint[];

  if (source === 'aquatic') {
    const sp = findAquaticSpecies(species as AquaticSpeciesId);
    env = environment ?? sp.defaultEnvironment;
    baseSpeed = sp.defaultSpeed;

    if (sp.canBreachSurface) {
      // Cetacean smooth ascent-to-surface breathing/breaching loop
      waypoints = [
        { id: 'wp-1', x: -1.7, y: 0.45, z: 0.35, speedMultiplier: 1.0 },
        { id: 'wp-2', x: -0.65, y: 1.12, z: 0.6, speedMultiplier: 1.15 },
        { id: 'wp-3', x: 0.15, y: 1.72, z: 0.15, speedMultiplier: 1.25 },
        { id: 'wp-4', x: 1.15, y: 0.92, z: -0.5, speedMultiplier: 1.05 },
        { id: 'wp-5', x: 0.45, y: 0.48, z: -0.95, speedMultiplier: 0.95 },
      ];
    } else if (sp.id === 'manta_raya' || sp.id === 'pulpo') {
      // Low benthic glide/exploration curve above seabed
      waypoints = [
        { id: 'wp-1', x: -1.55, y: 0.36, z: 0.55, speedMultiplier: 0.9 },
        { id: 'wp-2', x: -0.35, y: 0.44, z: -0.65, speedMultiplier: 1.0 },
        { id: 'wp-3', x: 1.15, y: 0.4, z: -0.2, speedMultiplier: 1.0 },
        { id: 'wp-4', x: 0.4, y: 0.38, z: 0.95, speedMultiplier: 0.9 },
      ];
    } else if (sp.id === 'medusa') {
      // Gentle vertical pulsing drift
      waypoints = [
        { id: 'wp-1', x: -0.45, y: 0.72, z: 0.25, speedMultiplier: 0.7 },
        { id: 'wp-2', x: 0.25, y: 1.24, z: -0.25, speedMultiplier: 0.8 },
        { id: 'wp-3', x: 0.55, y: 0.88, z: 0.35, speedMultiplier: 0.75 },
        { id: 'wp-4', x: -0.15, y: 0.62, z: -0.2, speedMultiplier: 0.7 },
      ];
    } else {
      // Classic 3D figure-8 / patrol underwater route
      waypoints = [
        { id: 'wp-1', x: -1.5, y: 0.72, z: 0.55, speedMultiplier: 1.0 },
        { id: 'wp-2', x: -0.45, y: 0.98, z: -0.75, speedMultiplier: 1.08 },
        { id: 'wp-3', x: 1.25, y: 0.82, z: -0.35, speedMultiplier: 1.05 },
        { id: 'wp-4', x: 0.65, y: 0.62, z: 0.85, speedMultiplier: 0.94 },
      ];
    }
  } else {
    const cross =
      AQUATIC_CROSS_SPECIES_META.find((c) => c.id === species) ?? AQUATIC_CROSS_SPECIES_META[0];
    env = environment ?? cross.defaultEnvironment;
    baseSpeed = species === 'pato' ? 0.42 : species === 'ajolote' ? 0.34 : 0.54;
    const swimY = species === 'pato' ? 1.56 : species === 'ajolote' ? 0.32 : 0.68;
    waypoints = [
      { id: 'wp-1', x: -1.25, y: swimY, z: 0.42, speedMultiplier: 0.95 },
      { id: 'wp-2', x: -0.2, y: swimY + (species === 'pato' ? 0 : 0.14), z: -0.52, speedMultiplier: 1.0 },
      { id: 'wp-3', x: 1.05, y: swimY, z: -0.12, speedMultiplier: 1.0 },
      { id: 'wp-4', x: 0.25, y: swimY, z: 0.68, speedMultiplier: 0.95 },
    ];
  }

  return {
    format: 'anima-swimming-sequence',
    schemaVersion: 1,
    id: generateSwimmingSequenceId(species),
    name: `Ruta ${species}`,
    subjectSpecies: species,
    subjectSource: source,
    environment: env,
    durationSec: 12,
    baseSpeed,
    depthOffset: 0,
    undulationFreq: 1.0,
    undulationAmp: 1.0,
    bodyPitchBias: 0,
    orientationMode: 'tangente',
    repeatMode: 'loop',
    followTrajectory: true,
    showTrajectoryLine: false,
    causticsEnabled: true,
    waypoints,
    createdAt: now,
    updatedAt: now,
  };
}

export function normalizeAquaticConfig(raw: unknown): AquaticConfig | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (obj.format !== 'anima-aquatic-config' || obj.schemaVersion !== 1) return null;

  const speciesId = obj.species as AquaticSpeciesId;
  const sp = AQUATIC_SPECIES_CATALOG.find((s) => s.id === speciesId);
  if (!sp) return null;

  const an = (obj.anatomy ?? {}) as Partial<AquaticAnatomyConfig>;
  const sk = (obj.skin ?? {}) as Partial<AquaticSkinConfig>;
  const lim = sp.limits;

  const validFinishes = new Set<AquaticSkinFinish>(AQUATIC_SKIN_FINISHES.map((f) => f.id));
  const validPatterns = new Set<AquaticPatternId>(AQUATIC_PATTERNS.map((p) => p.id));
  const validEnvs = new Set<AquaticEnvironmentId>(AQUATIC_ENVIRONMENTS.map((e) => e.id));

  const name =
    typeof obj.name === 'string' && obj.name.trim().length > 0
      ? obj.name.trim().slice(0, 48)
      : sp.name;

  const finish: AquaticSkinFinish =
    typeof sk.finish === 'string' && validFinishes.has(sk.finish as AquaticSkinFinish)
      ? (sk.finish as AquaticSkinFinish)
      : sp.defaultSkin.finish;

  const pattern: AquaticPatternId =
    typeof sk.pattern === 'string' && validPatterns.has(sk.pattern as AquaticPatternId)
      ? (sk.pattern as AquaticPatternId)
      : sp.defaultSkin.pattern;

  const environment: AquaticEnvironmentId =
    typeof obj.environment === 'string' && validEnvs.has(obj.environment as AquaticEnvironmentId)
      ? (obj.environment as AquaticEnvironmentId)
      : sp.defaultEnvironment;

  const behavior = (
    typeof obj.behavior === 'string' ? obj.behavior : sp.defaultBehavior
  ) as AquaticBehaviorId;

  const defaultAnimation = resolveCompatibleAquaticAnimation(
    sp.id,
    (typeof obj.defaultAnimation === 'string'
      ? obj.defaultAnimation
      : sp.defaultAnimation) as AquaticAnimationId
  );

  return {
    format: 'anima-aquatic-config',
    schemaVersion: 1,
    id:
      typeof obj.id === 'string' && obj.id.trim().length > 0
        ? obj.id.trim()
        : generateAquaticId(sp.id),
    name,
    shortName: makeShortAquaticName(name),
    species: sp.id,
    anatomy: {
      overallSize: clamp(Number(an.overallSize ?? sp.defaultAnatomy.overallSize), ...lim.overallSize),
      bodyLength: clamp(Number(an.bodyLength ?? sp.defaultAnatomy.bodyLength), ...lim.bodyLength),
      build: clamp(Number(an.build ?? sp.defaultAnatomy.build), ...lim.build),
      headSize: clamp(Number(an.headSize ?? sp.defaultAnatomy.headSize), ...lim.headSize),
      eyeSize: clamp(Number(an.eyeSize ?? sp.defaultAnatomy.eyeSize), ...lim.eyeSize),
      finLength: clamp(Number(an.finLength ?? sp.defaultAnatomy.finLength), ...lim.finLength),
      finWidth: clamp(Number(an.finWidth ?? sp.defaultAnatomy.finWidth), ...lim.finWidth),
      tailSize: clamp(Number(an.tailSize ?? sp.defaultAnatomy.tailSize), ...lim.tailSize),
      armTentacleLength: clamp(
        Number(an.armTentacleLength ?? sp.defaultAnatomy.armTentacleLength),
        ...lim.armTentacleLength
      ),
    },
    skin: {
      finish,
      pattern,
      primaryColor: validHex(sk.primaryColor, sp.defaultSkin.primaryColor),
      secondaryColor: validHex(sk.secondaryColor, sp.defaultSkin.secondaryColor),
      bellyColor: validHex(sk.bellyColor, sp.defaultSkin.bellyColor),
      finColor: validHex(sk.finColor, sp.defaultSkin.finColor),
      eyeColor: validHex(sk.eyeColor, sp.defaultSkin.eyeColor),
      scaleDensity: clamp(Number(sk.scaleDensity ?? sp.defaultSkin.scaleDensity), 0, 1),
      transparency: clamp(
        Number(sk.transparency ?? sp.defaultSkin.transparency),
        ...lim.transparency
      ),
      iridescence: clamp(Number(sk.iridescence ?? sp.defaultSkin.iridescence), 0, 1),
      bioluminescence: sp.supportsBioluminescence
        ? clamp(Number(sk.bioluminescence ?? sp.defaultSkin.bioluminescence), 0, 1)
        : clamp(Number(sk.bioluminescence ?? 0), 0, 0.45),
      octopusShiftAmount: sp.supportsColorShift
        ? clamp(Number(sk.octopusShiftAmount ?? sp.defaultSkin.octopusShiftAmount), 0, 1)
        : 0,
      octopusShiftColor: validHex(sk.octopusShiftColor, sp.defaultSkin.octopusShiftColor),
    },
    defaultAnimation,
    behavior,
    environment,
    outlineDefault: typeof obj.outlineDefault === 'boolean' ? obj.outlineDefault : true,
    createdAt: typeof obj.createdAt === 'number' ? obj.createdAt : Date.now(),
    updatedAt: typeof obj.updatedAt === 'number' ? obj.updatedAt : Date.now(),
  };
}

export function normalizeSwimmingSequenceConfig(raw: unknown): SwimmingSequenceConfig | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (obj.format !== 'anima-swimming-sequence' || obj.schemaVersion !== 1) return null;

  const source: 'aquatic' | 'cross' = obj.subjectSource === 'cross' ? 'cross' : 'aquatic';
  const species =
    typeof obj.subjectSpecies === 'string' ? obj.subjectSpecies : 'pez_payaso';
  const fallback = createDefaultSwimmingSequence(
    species as AquaticSpeciesId,
    source
  );

  const rawWps = Array.isArray(obj.waypoints) ? obj.waypoints : [];
  const waypoints: SwimmingWaypoint[] = rawWps
    .filter((w): w is Record<string, unknown> => Boolean(w && typeof w === 'object'))
    .slice(0, 12)
    .map((w, i) => ({
      id: typeof w.id === 'string' && w.id.trim() ? w.id : `wp-${i + 1}`,
      x: clamp(Number(w.x ?? 0), -4.5, 4.5),
      y: clamp(Number(w.y ?? 0.8), 0.12, 2.4),
      z: clamp(Number(w.z ?? 0), -4.5, 4.5),
      speedMultiplier: clamp(Number(w.speedMultiplier ?? 1), 0.3, 2.2),
    }));

  const repeat: SwimmingRepeatMode =
    obj.repeatMode === 'pingpong' || obj.repeatMode === 'once' ? obj.repeatMode : 'loop';

  return {
    ...fallback,
    id: typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : fallback.id,
    name:
      typeof obj.name === 'string' && obj.name.trim()
        ? obj.name.trim().slice(0, 48)
        : fallback.name,
    environment: AQUATIC_ENVIRONMENTS.some((e) => e.id === obj.environment)
      ? (obj.environment as AquaticEnvironmentId)
      : fallback.environment,
    durationSec: clamp(Number(obj.durationSec ?? fallback.durationSec), 3, 45),
    baseSpeed: clamp(Number(obj.baseSpeed ?? fallback.baseSpeed), 0.15, 2.2),
    depthOffset: clamp(Number(obj.depthOffset ?? 0), -0.8, 0.8),
    undulationFreq: clamp(Number(obj.undulationFreq ?? 1), 0.4, 2.2),
    undulationAmp: clamp(Number(obj.undulationAmp ?? 1), 0.35, 1.8),
    bodyPitchBias: clamp(Number(obj.bodyPitchBias ?? 0), -0.45, 0.45),
    orientationMode:
      obj.orientationMode === 'nivelado' || obj.orientationMode === 'superficie'
        ? obj.orientationMode
        : 'tangente',
    repeatMode: repeat,
    followTrajectory:
      typeof obj.followTrajectory === 'boolean' ? obj.followTrajectory : fallback.followTrajectory,
    showTrajectoryLine:
      typeof obj.showTrajectoryLine === 'boolean' ? obj.showTrajectoryLine : false,
    causticsEnabled:
      typeof obj.causticsEnabled === 'boolean' ? obj.causticsEnabled : true,
    waypoints: waypoints.length >= 2 ? waypoints : fallback.waypoints,
  };
}

export function parseAquaticConfigJson(
  jsonText: string
): { config: AquaticConfig | null; error?: string } {
  try {
    const parsed = JSON.parse(jsonText);
    const normalized = normalizeAquaticConfig(parsed);
    if (!normalized) {
      return {
        config: null,
        error: 'Formato JSON inválido. Se requiere anima-aquatic-config v1.',
      };
    }
    return { config: normalized };
  } catch {
    return { config: null, error: 'El archivo no contiene un JSON válido.' };
  }
}

export function parseSwimmingSequenceJson(
  jsonText: string
): { sequence: SwimmingSequenceConfig | null; error?: string } {
  try {
    const parsed = JSON.parse(jsonText);
    const normalized = normalizeSwimmingSequenceConfig(parsed);
    if (!normalized) {
      return {
        sequence: null,
        error: 'Formato JSON inválido. Se requiere anima-swimming-sequence v1.',
      };
    }
    return { sequence: normalized };
  } catch {
    return { sequence: null, error: 'El archivo de trayectoria no contiene JSON válido.' };
  }
}

export function randomizeAquaticConfig(current: AquaticConfig): AquaticConfig {
  const sp = findAquaticSpecies(current.species);
  const lim = sp.limits;
  const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)];
  const randIn = (pair: [number, number]): number =>
    Number((pair[0] + Math.random() * (pair[1] - pair[0])).toFixed(2));

  const primary = pick(AQUATIC_COLOR_SWATCHES);
  const secondary = pick(AQUATIC_COLOR_SWATCHES);
  const finColor = pick(AQUATIC_COLOR_SWATCHES);

  return {
    ...current,
    anatomy: {
      overallSize: randIn(lim.overallSize),
      bodyLength: randIn(lim.bodyLength),
      build: randIn(lim.build),
      headSize: randIn(lim.headSize),
      eyeSize: randIn(lim.eyeSize),
      finLength: randIn(lim.finLength),
      finWidth: randIn(lim.finWidth),
      tailSize: randIn(lim.tailSize),
      armTentacleLength: randIn(lim.armTentacleLength),
    },
    skin: {
      ...current.skin,
      pattern: pick(AQUATIC_PATTERNS).id,
      primaryColor: primary,
      secondaryColor: secondary,
      finColor,
      transparency: sp.supportsTransparency ? randIn(lim.transparency) : current.skin.transparency,
      iridescence: Number((0.1 + Math.random() * 0.65).toFixed(2)),
      bioluminescence: sp.supportsBioluminescence
        ? Number((0.3 + Math.random() * 0.65).toFixed(2))
        : current.skin.bioluminescence,
    },
    updatedAt: Date.now(),
  };
}

export { AQUATIC_ANIMATION_LABELS };
