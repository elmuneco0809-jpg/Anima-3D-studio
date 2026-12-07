import {
  BIRD_CONFIG_FORMAT,
  BIRD_CONFIG_VERSION,
  clampBirdNum,
  generateBirdId,
  sanitizeBirdHex,
  type BirdAgeStage,
  type BirdAnatomyConfig,
  type BirdAnimationId,
  type BirdBehaviorId,
  type BirdCameraViewId,
  type BirdCategoryId,
  type BirdComputedProportions,
  type BirdConfig,
  type BirdPerchSurface,
  type BirdPlumageConfig,
  type BirdPlumagePattern,
  type BirdSpeciesId,
  type BirdWingPoseId,
} from './BirdConfig';

export type BirdBodyArchetype =
  | 'galliform'
  | 'chick'
  | 'waterfowl'
  | 'turkey'
  | 'parrot'
  | 'macaw'
  | 'raptor'
  | 'owl'
  | 'songbird'
  | 'pigeon'
  | 'hummingbird';

export type BirdBeakShape =
  | 'short_curved'
  | 'tiny_cone'
  | 'flat_duck'
  | 'hooked_parrot'
  | 'raptor_hook'
  | 'owl_hook'
  | 'conical_seed'
  | 'pigeon_cere'
  | 'needle_long';

export type BirdFootType = 'anisodactyl' | 'webbed' | 'zygodactyl' | 'talons';

export type BirdCrestType =
  | 'none'
  | 'hen_comb'
  | 'rooster_comb_wattle'
  | 'turkey_snood_fan'
  | 'owl_ear_tufts'
  | 'macaw_face_patch'
  | 'raptor_brow_ridge'
  | 'pigeon_neck_band';

export type BirdTailStyle =
  | 'upright_plume'
  | 'rooster_sickle'
  | 'tiny_fluff'
  | 'duck_wedge'
  | 'turkey_fan'
  | 'macaw_long_lance'
  | 'parrot_wedge'
  | 'raptor_broad'
  | 'falcon_tapered'
  | 'owl_compact'
  | 'songbird_forked'
  | 'pigeon_fan'
  | 'hummingbird_swallow';

export type BirdEyePlacement = 'lateral' | 'forward_binocular' | 'angled_predator';

export interface BirdAnatomyLimits {
  overallSize: [number, number];
  build: [number, number];
  neckLength: [number, number];
  headSize: [number, number];
  beakLength: [number, number];
  beakThickness: [number, number];
  eyeSize: [number, number];
  wingLength: [number, number];
  tailLength: [number, number];
  legLength: [number, number];
  clawSize: [number, number];
}

export interface BirdSpeciesDefinition {
  id: BirdSpeciesId;
  name: string;
  category: BirdCategoryId;
  summary: string;
  archetype: BirdBodyArchetype;
  beakShape: BirdBeakShape;
  footType: BirdFootType;
  crestType: BirdCrestType;
  tailStyle: BirdTailStyle;
  eyePlacement: BirdEyePlacement;
  supportedAges: readonly BirdAgeStage[];
  defaultAge: BirdAgeStage;
  defaultPerch: BirdPerchSurface;
  canPerchOnBranch: boolean;
  canRunOnGround: boolean;
  canHoldFoodWithFoot: boolean;
  maxHeadYawRad: number;
  baseDimensions: {
    heightMeters: number;
    torsoLength: number;
    torsoWidth: number;
    torsoDepth: number;
    torsoTiltDeg: number;
    neckLength: number;
    neckRadius: number;
    headRadiusX: number;
    headRadiusY: number;
    headRadiusZ: number;
    beakLength: number;
    beakWidth: number;
    beakHeight: number;
    eyeRadius: number;
    wingSpanOneSide: number;
    wingChord: number;
    tailLength: number;
    tailWidth: number;
    thighLength: number;
    shinLength: number;
    footLength: number;
    clawLength: number;
    /** Display scale multiplier inside preview so tiny hummingbirds/chicks are clearly readable */
    previewScaleBoost: number;
  };
  limits: BirdAnatomyLimits;
  defaultPlumage: BirdPlumageConfig;
  defaultColors: {
    eyeColor: string;
    beakColor: string;
    legColor: string;
    combColor?: string;
  };
  compatibleAnimations: readonly BirdAnimationId[];
  specificAnimations: readonly BirdAnimationId[];
}

export const BIRD_CATEGORIES: readonly { id: BirdCategoryId; label: string }[] = [
  { id: 'domesticas', label: 'Domésticas' },
  { id: 'tropicales', label: 'Tropicales' },
  { id: 'rapaces', label: 'Rapaces' },
  { id: 'pequenas', label: 'Pequeñas' },
];

export const BIRD_AGE_STAGES: readonly { id: BirdAgeStage; label: string }[] = [
  { id: 'juvenil', label: 'Juvenil' },
  { id: 'adulto', label: 'Adulto' },
];

export const BIRD_PLUMAGE_PATTERNS: readonly {
  id: BirdPlumagePattern;
  label: string;
  description: string;
}[] = [
  { id: 'solido', label: 'Sólido', description: 'Tono uniforme con sombreado toon limpio.' },
  { id: 'bicolor', label: 'Bicolor', description: 'Contraste claro entre dorso y pecho.' },
  { id: 'tricolor', label: 'Tricolor', description: 'Tres bandas cromáticas armonizadas.' },
  { id: 'rayado', label: 'Rayado', description: 'Barras transversales de plumaje.' },
  { id: 'moteado', label: 'Moteado', description: 'Pintas y manchas suaves en el plumaje.' },
  { id: 'degradado', label: 'Degradado', description: 'Transición suave de color en plumas.' },
  { id: 'iridiscente', label: 'Iridiscente', description: 'Brillo estilizado esmeralda/turquesa.' },
];

export const BIRD_WING_POSES: readonly { id: BirdWingPoseId; label: string }[] = [
  { id: 'plegadas', label: 'Plegadas' },
  { id: 'semiabiertas', label: 'Semiabiertas' },
  { id: 'extendidas', label: 'Extendidas' },
  { id: 'aleteo', label: 'Aleteo estacionario' },
  { id: 'estiramiento', label: 'Estiramiento' },
];

export const BIRD_PERCH_SURFACES: readonly { id: BirdPerchSurface; label: string }[] = [
  { id: 'suelo', label: 'Suelo' },
  { id: 'rama', label: 'Rama' },
  { id: 'percha', label: 'Percha' },
  { id: 'mueble', label: 'Mueble' },
];

export const BIRD_CAMERA_VIEWS: readonly { id: BirdCameraViewId; label: string }[] = [
  { id: 'tres_cuartos', label: '3/4' },
  { id: 'frente', label: 'Frente' },
  { id: 'perfil', label: 'Perfil' },
  { id: 'espalda', label: 'Espalda' },
  { id: 'cabeza', label: 'Cabeza' },
  { id: 'alas', label: 'Alas' },
  { id: 'patas', label: 'Patas' },
];

export const BIRD_PLUMAGE_SWATCHES: readonly string[] = [
  '#f4efe6',
  '#d8b88c',
  '#b86b3a',
  '#8c3f2b',
  '#d93829',
  '#e89e24',
  '#f2cb30',
  '#3c8f4a',
  '#1f8a70',
  '#247ba0',
  '#2d4c8f',
  '#6c5a4b',
  '#423934',
  '#1e2024',
  '#96a1ab',
  '#c78f75',
];

export const BIRD_BEAK_SWATCHES: readonly string[] = [
  '#e8a832',
  '#d47b27',
  '#f2c94c',
  '#c9b38c',
  '#564b46',
  '#262426',
  '#a68a6d',
  '#d96b43',
];

export const BIRD_EYE_SWATCHES: readonly string[] = [
  '#1f1a18',
  '#c97d20',
  '#f0b429',
  '#d94f2a',
  '#4f773c',
  '#4e86a8',
  '#7c4d32',
];

export const BIRD_LEG_SWATCHES: readonly string[] = [
  '#d89c36',
  '#e07a2f',
  '#c77f6b',
  '#6b6461',
  '#353233',
  '#b8a384',
];

const STANDARD_LIMITS: BirdAnatomyLimits = {
  overallSize: [0.75, 1.35],
  build: [0.78, 1.30],
  neckLength: [0.72, 1.35],
  headSize: [0.80, 1.28],
  beakLength: [0.72, 1.38],
  beakThickness: [0.75, 1.35],
  eyeSize: [0.80, 1.30],
  wingLength: [0.78, 1.35],
  tailLength: [0.72, 1.40],
  legLength: [0.75, 1.32],
  clawSize: [0.72, 1.38],
};

const CORE_TERRESTRIAL: readonly BirdAnimationId[] = [
  'reposo',
  'respiracion',
  'parpadeo',
  'caminar',
  'correr',
  'picotear',
  'comer',
  'beber',
  'dormir',
  'acicalar',
  'sacudir',
  'estirar_alas',
  'girar_cabeza',
  'abrir_pico',
  'vocalizar',
];

const CORE_PERCHING: readonly BirdAnimationId[] = [
  ...CORE_TERRESTRIAL,
  'posarse_rama',
];

export const BIRD_SPECIES_CATALOG: readonly BirdSpeciesDefinition[] = [
  // ── 1. DOMÉSTICAS ────────────────────────────────────────────────────────
  {
    id: 'gallina',
    name: 'Gallina',
    category: 'domesticas',
    summary: 'Cuerpo redondeado de granja, cresta corta, cola erguida y patas escarbadoras.',
    archetype: 'galliform',
    beakShape: 'short_curved',
    footType: 'anisodactyl',
    crestType: 'hen_comb',
    tailStyle: 'upright_plume',
    eyePlacement: 'lateral',
    supportedAges: ['juvenil', 'adulto'],
    defaultAge: 'adulto',
    defaultPerch: 'suelo',
    canPerchOnBranch: true,
    canRunOnGround: true,
    canHoldFoodWithFoot: false,
    maxHeadYawRad: 1.05,
    baseDimensions: {
      heightMeters: 0.44,
      torsoLength: 0.30,
      torsoWidth: 0.21,
      torsoDepth: 0.23,
      torsoTiltDeg: 14,
      neckLength: 0.11,
      neckRadius: 0.044,
      headRadiusX: 0.046,
      headRadiusY: 0.048,
      headRadiusZ: 0.056,
      beakLength: 0.045,
      beakWidth: 0.024,
      beakHeight: 0.024,
      eyeRadius: 0.011,
      wingSpanOneSide: 0.26,
      wingChord: 0.145,
      tailLength: 0.16,
      tailWidth: 0.10,
      thighLength: 0.085,
      shinLength: 0.095,
      footLength: 0.068,
      clawLength: 0.016,
      previewScaleBoost: 1.35,
    },
    limits: STANDARD_LIMITS,
    defaultPlumage: {
      pattern: 'bicolor',
      headColor: '#c97b42',
      neckColor: '#d9965b',
      chestColor: '#d89b66',
      backColor: '#b36332',
      wingColor: '#9c5126',
      tailColor: '#69341d',
      accentColor: '#e6c298',
      patternIntensity: 0.55,
    },
    defaultColors: {
      eyeColor: '#d97b1e',
      beakColor: '#e2a93b',
      legColor: '#d99f38',
      combColor: '#c8342b',
    },
    compatibleAnimations: [
      ...CORE_PERCHING,
      'escarbar',
      'buscar_alimento',
      'cacarear_cantar',
      'acomodar_plumaje',
    ],
    specificAnimations: ['escarbar', 'buscar_alimento', 'cacarear_cantar', 'acomodar_plumaje'],
  },
  {
    id: 'gallo',
    name: 'Gallo',
    category: 'domesticas',
    summary: 'Postura erguida y orgullosa, gran cresta roja, barbillas y cola arqueada en hoz.',
    archetype: 'galliform',
    beakShape: 'short_curved',
    footType: 'anisodactyl',
    crestType: 'rooster_comb_wattle',
    tailStyle: 'rooster_sickle',
    eyePlacement: 'lateral',
    supportedAges: ['juvenil', 'adulto'],
    defaultAge: 'adulto',
    defaultPerch: 'suelo',
    canPerchOnBranch: true,
    canRunOnGround: true,
    canHoldFoodWithFoot: false,
    maxHeadYawRad: 1.05,
    baseDimensions: {
      heightMeters: 0.58,
      torsoLength: 0.34,
      torsoWidth: 0.22,
      torsoDepth: 0.24,
      torsoTiltDeg: 24,
      neckLength: 0.155,
      neckRadius: 0.048,
      headRadiusX: 0.048,
      headRadiusY: 0.050,
      headRadiusZ: 0.058,
      beakLength: 0.050,
      beakWidth: 0.026,
      beakHeight: 0.026,
      eyeRadius: 0.0115,
      wingSpanOneSide: 0.31,
      wingChord: 0.16,
      tailLength: 0.28,
      tailWidth: 0.12,
      thighLength: 0.105,
      shinLength: 0.125,
      footLength: 0.078,
      clawLength: 0.020,
      previewScaleBoost: 1.15,
    },
    limits: STANDARD_LIMITS,
    defaultPlumage: {
      pattern: 'iridiscente',
      headColor: '#c94c24',
      neckColor: '#e2882c',
      chestColor: '#243038',
      backColor: '#b53a1e',
      wingColor: '#8d2d1d',
      tailColor: '#1d4945',
      accentColor: '#e8b338',
      patternIntensity: 0.72,
    },
    defaultColors: {
      eyeColor: '#e07a1e',
      beakColor: '#e8b43c',
      legColor: '#cfa034',
      combColor: '#d92626',
    },
    compatibleAnimations: [
      ...CORE_PERCHING,
      'escarbar',
      'buscar_alimento',
      'cacarear_cantar',
      'acomodar_plumaje',
    ],
    specificAnimations: ['escarbar', 'buscar_alimento', 'cacarear_cantar', 'acomodar_plumaje'],
  },
  {
    id: 'pollito',
    name: 'Pollito',
    category: 'domesticas',
    summary: 'Cría esponjosa con cabeza proporcionalmente grande, alitas cortas y pico delicado.',
    archetype: 'chick',
    beakShape: 'tiny_cone',
    footType: 'anisodactyl',
    crestType: 'none',
    tailStyle: 'tiny_fluff',
    eyePlacement: 'lateral',
    supportedAges: ['juvenil'],
    defaultAge: 'juvenil',
    defaultPerch: 'suelo',
    canPerchOnBranch: false,
    canRunOnGround: true,
    canHoldFoodWithFoot: false,
    maxHeadYawRad: 1.0,
    baseDimensions: {
      heightMeters: 0.18,
      torsoLength: 0.125,
      torsoWidth: 0.11,
      torsoDepth: 0.115,
      torsoTiltDeg: 10,
      neckLength: 0.028,
      neckRadius: 0.030,
      headRadiusX: 0.044,
      headRadiusY: 0.044,
      headRadiusZ: 0.046,
      beakLength: 0.024,
      beakWidth: 0.017,
      beakHeight: 0.016,
      eyeRadius: 0.010,
      wingSpanOneSide: 0.095,
      wingChord: 0.062,
      tailLength: 0.036,
      tailWidth: 0.046,
      thighLength: 0.036,
      shinLength: 0.044,
      footLength: 0.034,
      clawLength: 0.008,
      previewScaleBoost: 2.35,
    },
    limits: {
      ...STANDARD_LIMITS,
      overallSize: [0.80, 1.30],
      wingLength: [0.75, 1.20],
      tailLength: [0.70, 1.20],
    },
    defaultPlumage: {
      pattern: 'solido',
      headColor: '#f5d24c',
      neckColor: '#f5d24c',
      chestColor: '#f9df72',
      backColor: '#efc438',
      wingColor: '#eab82d',
      tailColor: '#efc438',
      accentColor: '#fff0a6',
      patternIntensity: 0.35,
    },
    defaultColors: {
      eyeColor: '#1b1716',
      beakColor: '#ea9530',
      legColor: '#e59235',
    },
    compatibleAnimations: [
      'reposo',
      'respiracion',
      'parpadeo',
      'caminar',
      'correr',
      'picotear',
      'comer',
      'beber',
      'dormir',
      'sacudir',
      'estirar_alas',
      'girar_cabeza',
      'abrir_pico',
      'vocalizar',
      'buscar_alimento',
    ],
    specificAnimations: ['buscar_alimento'],
  },
  {
    id: 'pato',
    name: 'Pato',
    category: 'domesticas',
    summary: 'Cuerpo alargado horizontal, cuello esbelto, pico plano ancho y patas palmeadas.',
    archetype: 'waterfowl',
    beakShape: 'flat_duck',
    footType: 'webbed',
    crestType: 'none',
    tailStyle: 'duck_wedge',
    eyePlacement: 'lateral',
    supportedAges: ['juvenil', 'adulto'],
    defaultAge: 'adulto',
    defaultPerch: 'suelo',
    canPerchOnBranch: false,
    canRunOnGround: true,
    canHoldFoodWithFoot: false,
    maxHeadYawRad: 1.15,
    baseDimensions: {
      heightMeters: 0.44,
      torsoLength: 0.39,
      torsoWidth: 0.21,
      torsoDepth: 0.19,
      torsoTiltDeg: 6,
      neckLength: 0.165,
      neckRadius: 0.042,
      headRadiusX: 0.052,
      headRadiusY: 0.050,
      headRadiusZ: 0.064,
      beakLength: 0.082,
      beakWidth: 0.046,
      beakHeight: 0.022,
      eyeRadius: 0.011,
      wingSpanOneSide: 0.36,
      wingChord: 0.16,
      tailLength: 0.13,
      tailWidth: 0.095,
      thighLength: 0.070,
      shinLength: 0.088,
      footLength: 0.084,
      clawLength: 0.010,
      previewScaleBoost: 1.25,
    },
    limits: {
      ...STANDARD_LIMITS,
      beakLength: [0.80, 1.40],
      neckLength: [0.75, 1.45],
    },
    defaultPlumage: {
      pattern: 'iridiscente',
      headColor: '#1b6d4f',
      neckColor: '#1f7a58',
      chestColor: '#7a4531',
      backColor: '#8f887d',
      wingColor: '#6f6b67',
      tailColor: '#2d3035',
      accentColor: '#f2efe9',
      patternIntensity: 0.65,
    },
    defaultColors: {
      eyeColor: '#211b18',
      beakColor: '#ebb734',
      legColor: '#e57b24',
    },
    compatibleAnimations: CORE_TERRESTRIAL,
    specificAnimations: [],
  },
  {
    id: 'pavo',
    name: 'Pavo',
    category: 'domesticas',
    summary: 'Cuerpo robusto de pecho amplio, cuello con carúnculas y gran cola en abanico.',
    archetype: 'turkey',
    beakShape: 'short_curved',
    footType: 'anisodactyl',
    crestType: 'turkey_snood_fan',
    tailStyle: 'turkey_fan',
    eyePlacement: 'lateral',
    supportedAges: ['juvenil', 'adulto'],
    defaultAge: 'adulto',
    defaultPerch: 'suelo',
    canPerchOnBranch: true,
    canRunOnGround: true,
    canHoldFoodWithFoot: false,
    maxHeadYawRad: 1.0,
    baseDimensions: {
      heightMeters: 0.86,
      torsoLength: 0.50,
      torsoWidth: 0.36,
      torsoDepth: 0.38,
      torsoTiltDeg: 18,
      neckLength: 0.24,
      neckRadius: 0.050,
      headRadiusX: 0.056,
      headRadiusY: 0.058,
      headRadiusZ: 0.068,
      beakLength: 0.064,
      beakWidth: 0.032,
      beakHeight: 0.030,
      eyeRadius: 0.012,
      wingSpanOneSide: 0.56,
      wingChord: 0.25,
      tailLength: 0.44,
      tailWidth: 0.48,
      thighLength: 0.145,
      shinLength: 0.185,
      footLength: 0.115,
      clawLength: 0.024,
      previewScaleBoost: 0.88,
    },
    limits: {
      ...STANDARD_LIMITS,
      tailLength: [0.75, 1.45],
    },
    defaultPlumage: {
      pattern: 'rayado',
      headColor: '#6f8ea6',
      neckColor: '#b54242',
      chestColor: '#4c372b',
      backColor: '#5c412d',
      wingColor: '#6e503a',
      tailColor: '#7a4d2c',
      accentColor: '#e3c79e',
      patternIntensity: 0.72,
    },
    defaultColors: {
      eyeColor: '#2a1e18',
      beakColor: '#c9a675',
      legColor: '#b87664',
      combColor: '#c93838',
    },
    compatibleAnimations: [
      ...CORE_PERCHING,
      'escarbar',
      'buscar_alimento',
      'cacarear_cantar',
      'acomodar_plumaje',
    ],
    specificAnimations: ['escarbar', 'buscar_alimento', 'cacarear_cantar', 'acomodar_plumaje'],
  },

  // ── 2. TROPICALES ────────────────────────────────────────────────────────
  {
    id: 'loro_amazonico',
    name: 'Loro amazónico',
    category: 'tropicales',
    summary: 'Silueta erguida, cabeza redondeada, pico ganchudo fuerte y patas cigodáctilas trepadoras.',
    archetype: 'parrot',
    beakShape: 'hooked_parrot',
    footType: 'zygodactyl',
    crestType: 'none',
    tailStyle: 'parrot_wedge',
    eyePlacement: 'lateral',
    supportedAges: ['juvenil', 'adulto'],
    defaultAge: 'adulto',
    defaultPerch: 'rama',
    canPerchOnBranch: true,
    canRunOnGround: false,
    canHoldFoodWithFoot: true,
    maxHeadYawRad: 1.35,
    baseDimensions: {
      heightMeters: 0.36,
      torsoLength: 0.22,
      torsoWidth: 0.145,
      torsoDepth: 0.155,
      torsoTiltDeg: 44,
      neckLength: 0.055,
      neckRadius: 0.044,
      headRadiusX: 0.056,
      headRadiusY: 0.056,
      headRadiusZ: 0.060,
      beakLength: 0.054,
      beakWidth: 0.036,
      beakHeight: 0.048,
      eyeRadius: 0.0115,
      wingSpanOneSide: 0.31,
      wingChord: 0.135,
      tailLength: 0.16,
      tailWidth: 0.075,
      thighLength: 0.050,
      shinLength: 0.055,
      footLength: 0.054,
      clawLength: 0.016,
      previewScaleBoost: 1.50,
    },
    limits: STANDARD_LIMITS,
    defaultPlumage: {
      pattern: 'tricolor',
      headColor: '#f2c938',
      neckColor: '#3aa347',
      chestColor: '#44b550',
      backColor: '#2d8a3c',
      wingColor: '#257a34',
      tailColor: '#2c843c',
      accentColor: '#d93829',
      patternIntensity: 0.65,
    },
    defaultColors: {
      eyeColor: '#e87f1c',
      beakColor: '#bfb3a1',
      legColor: '#6f6965',
    },
    compatibleAnimations: [
      'reposo',
      'respiracion',
      'parpadeo',
      'caminar',
      'picotear',
      'comer',
      'beber',
      'dormir',
      'acicalar',
      'sacudir',
      'estirar_alas',
      'girar_cabeza',
      'posarse_rama',
      'abrir_pico',
      'vocalizar',
      'inclinar_cabeza',
      'trepar',
      'sujetar_alimento',
    ],
    specificAnimations: ['inclinar_cabeza', 'trepar', 'sujetar_alimento'],
  },
  {
    id: 'guacamaya_roja',
    name: 'Guacamaya roja',
    category: 'tropicales',
    summary: 'Gran ave tropical de pico curvo poderoso, parche facial claro y cola muy larga en lanza.',
    archetype: 'macaw',
    beakShape: 'hooked_parrot',
    footType: 'zygodactyl',
    crestType: 'macaw_face_patch',
    tailStyle: 'macaw_long_lance',
    eyePlacement: 'lateral',
    supportedAges: ['juvenil', 'adulto'],
    defaultAge: 'adulto',
    defaultPerch: 'rama',
    canPerchOnBranch: true,
    canRunOnGround: false,
    canHoldFoodWithFoot: true,
    maxHeadYawRad: 1.35,
    baseDimensions: {
      heightMeters: 0.78,
      torsoLength: 0.30,
      torsoWidth: 0.17,
      torsoDepth: 0.18,
      torsoTiltDeg: 48,
      neckLength: 0.08,
      neckRadius: 0.052,
      headRadiusX: 0.066,
      headRadiusY: 0.068,
      headRadiusZ: 0.074,
      beakLength: 0.084,
      beakWidth: 0.048,
      beakHeight: 0.068,
      eyeRadius: 0.0125,
      wingSpanOneSide: 0.52,
      wingChord: 0.19,
      tailLength: 0.50,
      tailWidth: 0.088,
      thighLength: 0.065,
      shinLength: 0.068,
      footLength: 0.068,
      clawLength: 0.022,
      previewScaleBoost: 0.96,
    },
    limits: {
      ...STANDARD_LIMITS,
      tailLength: [0.75, 1.50],
    },
    defaultPlumage: {
      pattern: 'tricolor',
      headColor: '#d92b24',
      neckColor: '#e0332b',
      chestColor: '#d62822',
      backColor: '#c9231d',
      wingColor: '#2562b8',
      tailColor: '#c92924',
      accentColor: '#f5cc2e',
      patternIntensity: 0.75,
    },
    defaultColors: {
      eyeColor: '#f0cb48',
      beakColor: '#ebe0cc',
      legColor: '#4a4648',
    },
    compatibleAnimations: [
      'reposo',
      'respiracion',
      'parpadeo',
      'caminar',
      'picotear',
      'comer',
      'beber',
      'dormir',
      'acicalar',
      'sacudir',
      'estirar_alas',
      'girar_cabeza',
      'posarse_rama',
      'abrir_pico',
      'vocalizar',
      'inclinar_cabeza',
      'trepar',
      'sujetar_alimento',
    ],
    specificAnimations: ['inclinar_cabeza', 'trepar', 'sujetar_alimento'],
  },
  {
    id: 'guacamaya_azul_amarilla',
    name: 'Guacamaya azul y amarilla',
    category: 'tropicales',
    summary: 'Dorso azul turquesa intenso, pecho dorado brillante y larga cola estilizada.',
    archetype: 'macaw',
    beakShape: 'hooked_parrot',
    footType: 'zygodactyl',
    crestType: 'macaw_face_patch',
    tailStyle: 'macaw_long_lance',
    eyePlacement: 'lateral',
    supportedAges: ['juvenil', 'adulto'],
    defaultAge: 'adulto',
    defaultPerch: 'rama',
    canPerchOnBranch: true,
    canRunOnGround: false,
    canHoldFoodWithFoot: true,
    maxHeadYawRad: 1.35,
    baseDimensions: {
      heightMeters: 0.76,
      torsoLength: 0.295,
      torsoWidth: 0.168,
      torsoDepth: 0.176,
      torsoTiltDeg: 48,
      neckLength: 0.08,
      neckRadius: 0.050,
      headRadiusX: 0.064,
      headRadiusY: 0.066,
      headRadiusZ: 0.072,
      beakLength: 0.082,
      beakWidth: 0.046,
      beakHeight: 0.066,
      eyeRadius: 0.0125,
      wingSpanOneSide: 0.51,
      wingChord: 0.185,
      tailLength: 0.48,
      tailWidth: 0.086,
      thighLength: 0.064,
      shinLength: 0.066,
      footLength: 0.066,
      clawLength: 0.022,
      previewScaleBoost: 0.96,
    },
    limits: {
      ...STANDARD_LIMITS,
      tailLength: [0.75, 1.50],
    },
    defaultPlumage: {
      pattern: 'bicolor',
      headColor: '#2ea86f',
      neckColor: '#f2b824',
      chestColor: '#f5bc22',
      backColor: '#1f88c9',
      wingColor: '#1a7bc0',
      tailColor: '#1d76b8',
      accentColor: '#212429',
      patternIntensity: 0.70,
    },
    defaultColors: {
      eyeColor: '#dfd8a4',
      beakColor: '#252428',
      legColor: '#4a4648',
    },
    compatibleAnimations: [
      'reposo',
      'respiracion',
      'parpadeo',
      'caminar',
      'picotear',
      'comer',
      'beber',
      'dormir',
      'acicalar',
      'sacudir',
      'estirar_alas',
      'girar_cabeza',
      'posarse_rama',
      'abrir_pico',
      'vocalizar',
      'inclinar_cabeza',
      'trepar',
      'sujetar_alimento',
    ],
    specificAnimations: ['inclinar_cabeza', 'trepar', 'sujetar_alimento'],
  },
  {
    id: 'periquito',
    name: 'Periquito',
    category: 'tropicales',
    summary: 'Pequeño loro ágil de pecho esbelto, patrón ondulado en espalda y cola afilada.',
    archetype: 'parrot',
    beakShape: 'hooked_parrot',
    footType: 'zygodactyl',
    crestType: 'none',
    tailStyle: 'macaw_long_lance',
    eyePlacement: 'lateral',
    supportedAges: ['juvenil', 'adulto'],
    defaultAge: 'adulto',
    defaultPerch: 'rama',
    canPerchOnBranch: true,
    canRunOnGround: false,
    canHoldFoodWithFoot: true,
    maxHeadYawRad: 1.35,
    baseDimensions: {
      heightMeters: 0.20,
      torsoLength: 0.115,
      torsoWidth: 0.072,
      torsoDepth: 0.076,
      torsoTiltDeg: 45,
      neckLength: 0.028,
      neckRadius: 0.025,
      headRadiusX: 0.032,
      headRadiusY: 0.033,
      headRadiusZ: 0.035,
      beakLength: 0.022,
      beakWidth: 0.018,
      beakHeight: 0.022,
      eyeRadius: 0.0085,
      wingSpanOneSide: 0.165,
      wingChord: 0.068,
      tailLength: 0.125,
      tailWidth: 0.034,
      thighLength: 0.026,
      shinLength: 0.030,
      footLength: 0.028,
      clawLength: 0.009,
      previewScaleBoost: 2.15,
    },
    limits: STANDARD_LIMITS,
    defaultPlumage: {
      pattern: 'rayado',
      headColor: '#f5dc4e',
      neckColor: '#f5dc4e',
      chestColor: '#56c44b',
      backColor: '#4db546',
      wingColor: '#3f9939',
      tailColor: '#256fa8',
      accentColor: '#222629',
      patternIntensity: 0.65,
    },
    defaultColors: {
      eyeColor: '#1a1818',
      beakColor: '#d9c598',
      legColor: '#8d8b96',
    },
    compatibleAnimations: [
      'reposo',
      'respiracion',
      'parpadeo',
      'caminar',
      'picotear',
      'comer',
      'beber',
      'dormir',
      'acicalar',
      'sacudir',
      'estirar_alas',
      'girar_cabeza',
      'posarse_rama',
      'abrir_pico',
      'vocalizar',
      'inclinar_cabeza',
      'trepar',
      'sujetar_alimento',
    ],
    specificAnimations: ['inclinar_cabeza', 'trepar', 'sujetar_alimento'],
  },

  // ── 3. RAPACES ───────────────────────────────────────────────────────────
  {
    id: 'aguila',
    name: 'Águila',
    category: 'rapaces',
    summary: 'Gran rapaz de hombros potentes, envergadura majestuosa, pico ganchudo y garras curvas.',
    archetype: 'raptor',
    beakShape: 'raptor_hook',
    footType: 'talons',
    crestType: 'raptor_brow_ridge',
    tailStyle: 'raptor_broad',
    eyePlacement: 'angled_predator',
    supportedAges: ['juvenil', 'adulto'],
    defaultAge: 'adulto',
    defaultPerch: 'rama',
    canPerchOnBranch: true,
    canRunOnGround: true,
    canHoldFoodWithFoot: false,
    maxHeadYawRad: 1.45,
    baseDimensions: {
      heightMeters: 0.84,
      torsoLength: 0.44,
      torsoWidth: 0.28,
      torsoDepth: 0.27,
      torsoTiltDeg: 38,
      neckLength: 0.135,
      neckRadius: 0.068,
      headRadiusX: 0.072,
      headRadiusY: 0.070,
      headRadiusZ: 0.088,
      beakLength: 0.088,
      beakWidth: 0.044,
      beakHeight: 0.056,
      eyeRadius: 0.015,
      wingSpanOneSide: 0.94,
      wingChord: 0.34,
      tailLength: 0.33,
      tailWidth: 0.24,
      thighLength: 0.14,
      shinLength: 0.145,
      footLength: 0.115,
      clawLength: 0.044,
      previewScaleBoost: 0.85,
    },
    limits: {
      ...STANDARD_LIMITS,
      wingLength: [0.80, 1.40],
      clawSize: [0.80, 1.45],
    },
    defaultPlumage: {
      pattern: 'bicolor',
      headColor: '#f4f0e8',
      neckColor: '#f0ece4',
      chestColor: '#4c3526',
      backColor: '#442f22',
      wingColor: '#3a271d',
      tailColor: '#f2eee6',
      accentColor: '#6d503c',
      patternIntensity: 0.55,
    },
    defaultColors: {
      eyeColor: '#f2be2e',
      beakColor: '#ebb52d',
      legColor: '#e8b22e',
    },
    compatibleAnimations: CORE_PERCHING,
    specificAnimations: [],
  },
  {
    id: 'halcon',
    name: 'Halcón',
    category: 'rapaces',
    summary: 'Cuerpo aerodinámico y estilizado, alas largas puntiagudas y cola estrecha veloz.',
    archetype: 'raptor',
    beakShape: 'raptor_hook',
    footType: 'talons',
    crestType: 'raptor_brow_ridge',
    tailStyle: 'falcon_tapered',
    eyePlacement: 'angled_predator',
    supportedAges: ['juvenil', 'adulto'],
    defaultAge: 'adulto',
    defaultPerch: 'rama',
    canPerchOnBranch: true,
    canRunOnGround: true,
    canHoldFoodWithFoot: false,
    maxHeadYawRad: 1.50,
    baseDimensions: {
      heightMeters: 0.46,
      torsoLength: 0.27,
      torsoWidth: 0.165,
      torsoDepth: 0.165,
      torsoTiltDeg: 42,
      neckLength: 0.075,
      neckRadius: 0.044,
      headRadiusX: 0.052,
      headRadiusY: 0.052,
      headRadiusZ: 0.060,
      beakLength: 0.048,
      beakWidth: 0.028,
      beakHeight: 0.034,
      eyeRadius: 0.0135,
      wingSpanOneSide: 0.54,
      wingChord: 0.185,
      tailLength: 0.21,
      tailWidth: 0.095,
      thighLength: 0.082,
      shinLength: 0.090,
      footLength: 0.070,
      clawLength: 0.028,
      previewScaleBoost: 1.25,
    },
    limits: {
      ...STANDARD_LIMITS,
      wingLength: [0.80, 1.40],
    },
    defaultPlumage: {
      pattern: 'rayado',
      headColor: '#3b424c',
      neckColor: '#e8e2d5',
      chestColor: '#ebe4d6',
      backColor: '#4c5766',
      wingColor: '#3f4857',
      tailColor: '#4a5360',
      accentColor: '#262b33',
      patternIntensity: 0.70,
    },
    defaultColors: {
      eyeColor: '#231b18',
      beakColor: '#7b808a',
      legColor: '#e6b735',
    },
    compatibleAnimations: CORE_PERCHING,
    specificAnimations: [],
  },
  {
    id: 'buho',
    name: 'Búho',
    category: 'rapaces',
    summary: 'Cabeza ancha con disco facial, grandes ojos frontales binoculares, penachos y cuello muy móvil.',
    archetype: 'owl',
    beakShape: 'owl_hook',
    footType: 'talons',
    crestType: 'owl_ear_tufts',
    tailStyle: 'owl_compact',
    eyePlacement: 'forward_binocular',
    supportedAges: ['juvenil', 'adulto'],
    defaultAge: 'adulto',
    defaultPerch: 'rama',
    canPerchOnBranch: true,
    canRunOnGround: false,
    canHoldFoodWithFoot: false,
    maxHeadYawRad: 2.25, // ~130° safe owl head rotation
    baseDimensions: {
      heightMeters: 0.54,
      torsoLength: 0.30,
      torsoWidth: 0.23,
      torsoDepth: 0.22,
      torsoTiltDeg: 58,
      neckLength: 0.055,
      neckRadius: 0.072,
      headRadiusX: 0.092,
      headRadiusY: 0.082,
      headRadiusZ: 0.084,
      beakLength: 0.044,
      beakWidth: 0.028,
      beakHeight: 0.036,
      eyeRadius: 0.024,
      wingSpanOneSide: 0.58,
      wingChord: 0.24,
      tailLength: 0.16,
      tailWidth: 0.135,
      thighLength: 0.085,
      shinLength: 0.088,
      footLength: 0.076,
      clawLength: 0.030,
      previewScaleBoost: 1.15,
    },
    limits: {
      ...STANDARD_LIMITS,
      eyeSize: [0.85, 1.35],
    },
    defaultPlumage: {
      pattern: 'moteado',
      headColor: '#7a5a42',
      neckColor: '#b59779',
      chestColor: '#d9c5ab',
      backColor: '#664a36',
      wingColor: '#5c412f',
      tailColor: '#6d4f39',
      accentColor: '#3a291f',
      patternIntensity: 0.78,
    },
    defaultColors: {
      eyeColor: '#f29f18',
      beakColor: '#4c4642',
      legColor: '#9c8b78',
    },
    compatibleAnimations: [
      'reposo',
      'respiracion',
      'parpadeo',
      'caminar',
      'picotear',
      'comer',
      'beber',
      'dormir',
      'acicalar',
      'sacudir',
      'estirar_alas',
      'girar_cabeza',
      'posarse_rama',
      'abrir_pico',
      'vocalizar',
      'girar_cabeza_buho',
      'postura_alerta_buho',
      'cerrar_ojos_lento',
    ],
    specificAnimations: ['girar_cabeza_buho', 'postura_alerta_buho', 'cerrar_ojos_lento'],
  },

  // ── 4. PEQUEÑAS ──────────────────────────────────────────────────────────
  {
    id: 'gorrion',
    name: 'Gorrión',
    category: 'pequenas',
    summary: 'Pájaro compacto y vivaz de pico cónico granívoro, patitas finas y cola ahorquillada.',
    archetype: 'songbird',
    beakShape: 'conical_seed',
    footType: 'anisodactyl',
    crestType: 'none',
    tailStyle: 'songbird_forked',
    eyePlacement: 'lateral',
    supportedAges: ['juvenil', 'adulto'],
    defaultAge: 'adulto',
    defaultPerch: 'rama',
    canPerchOnBranch: true,
    canRunOnGround: true,
    canHoldFoodWithFoot: false,
    maxHeadYawRad: 1.25,
    baseDimensions: {
      heightMeters: 0.15,
      torsoLength: 0.10,
      torsoWidth: 0.068,
      torsoDepth: 0.072,
      torsoTiltDeg: 28,
      neckLength: 0.022,
      neckRadius: 0.024,
      headRadiusX: 0.030,
      headRadiusY: 0.030,
      headRadiusZ: 0.033,
      beakLength: 0.022,
      beakWidth: 0.015,
      beakHeight: 0.016,
      eyeRadius: 0.0075,
      wingSpanOneSide: 0.12,
      wingChord: 0.056,
      tailLength: 0.072,
      tailWidth: 0.034,
      thighLength: 0.022,
      shinLength: 0.034,
      footLength: 0.026,
      clawLength: 0.008,
      previewScaleBoost: 2.65,
    },
    limits: STANDARD_LIMITS,
    defaultPlumage: {
      pattern: 'rayado',
      headColor: '#7a5844',
      neckColor: '#cfc5b8',
      chestColor: '#d9d0c5',
      backColor: '#8d6546',
      wingColor: '#785036',
      tailColor: '#694a36',
      accentColor: '#2e2624',
      patternIntensity: 0.62,
    },
    defaultColors: {
      eyeColor: '#1a1716',
      beakColor: '#564d47',
      legColor: '#b38973',
    },
    compatibleAnimations: CORE_PERCHING,
    specificAnimations: [],
  },
  {
    id: 'paloma',
    name: 'Paloma',
    category: 'pequenas',
    summary: 'Pecho lleno y redondeado, cuello con brillo iridiscente, pico con cera y caminar con cabeceo.',
    archetype: 'pigeon',
    beakShape: 'pigeon_cere',
    footType: 'anisodactyl',
    crestType: 'pigeon_neck_band',
    tailStyle: 'pigeon_fan',
    eyePlacement: 'lateral',
    supportedAges: ['juvenil', 'adulto'],
    defaultAge: 'adulto',
    defaultPerch: 'suelo',
    canPerchOnBranch: true,
    canRunOnGround: true,
    canHoldFoodWithFoot: false,
    maxHeadYawRad: 1.2,
    baseDimensions: {
      heightMeters: 0.30,
      torsoLength: 0.22,
      torsoWidth: 0.135,
      torsoDepth: 0.145,
      torsoTiltDeg: 20,
      neckLength: 0.078,
      neckRadius: 0.038,
      headRadiusX: 0.038,
      headRadiusY: 0.038,
      headRadiusZ: 0.044,
      beakLength: 0.034,
      beakWidth: 0.017,
      beakHeight: 0.017,
      eyeRadius: 0.009,
      wingSpanOneSide: 0.30,
      wingChord: 0.125,
      tailLength: 0.145,
      tailWidth: 0.088,
      thighLength: 0.046,
      shinLength: 0.056,
      footLength: 0.048,
      clawLength: 0.011,
      previewScaleBoost: 1.65,
    },
    limits: STANDARD_LIMITS,
    defaultPlumage: {
      pattern: 'iridiscente',
      headColor: '#6f7985',
      neckColor: '#3f7d6e',
      chestColor: '#98a1ac',
      backColor: '#8d96a1',
      wingColor: '#a6afb8',
      tailColor: '#565f6b',
      accentColor: '#343a42',
      patternIntensity: 0.65,
    },
    defaultColors: {
      eyeColor: '#e06c28',
      beakColor: '#4c4c52',
      legColor: '#c95c68',
    },
    compatibleAnimations: [...CORE_PERCHING, 'caminar_paloma'],
    specificAnimations: ['caminar_paloma'],
  },
  {
    id: 'colibri',
    name: 'Colibrí',
    category: 'pequenas',
    summary: 'Ave diminuta y estilizada de pico aguja largo, plumaje iridiscente y alas largas y esbeltas.',
    archetype: 'hummingbird',
    beakShape: 'needle_long',
    footType: 'anisodactyl',
    crestType: 'none',
    tailStyle: 'hummingbird_swallow',
    eyePlacement: 'lateral',
    supportedAges: ['juvenil', 'adulto'],
    defaultAge: 'adulto',
    defaultPerch: 'rama',
    canPerchOnBranch: true,
    canRunOnGround: false,
    canHoldFoodWithFoot: false,
    maxHeadYawRad: 1.3,
    baseDimensions: {
      heightMeters: 0.10,
      torsoLength: 0.072,
      torsoWidth: 0.040,
      torsoDepth: 0.042,
      torsoTiltDeg: 38,
      neckLength: 0.020,
      neckRadius: 0.016,
      headRadiusX: 0.022,
      headRadiusY: 0.021,
      headRadiusZ: 0.026,
      beakLength: 0.056,
      beakWidth: 0.008,
      beakHeight: 0.008,
      eyeRadius: 0.006,
      wingSpanOneSide: 0.108,
      wingChord: 0.032,
      tailLength: 0.056,
      tailWidth: 0.028,
      thighLength: 0.014,
      shinLength: 0.018,
      footLength: 0.016,
      clawLength: 0.006,
      previewScaleBoost: 3.35,
    },
    limits: {
      ...STANDARD_LIMITS,
      beakLength: [0.80, 1.50],
      beakThickness: [0.70, 1.15],
      wingLength: [0.85, 1.40],
      legLength: [0.75, 1.15],
    },
    defaultPlumage: {
      pattern: 'iridiscente',
      headColor: '#179b73',
      neckColor: '#d92b6b',
      chestColor: '#2db384',
      backColor: '#1b8f5c',
      wingColor: '#283d4a',
      tailColor: '#1f4d66',
      accentColor: '#3ee0b5',
      patternIntensity: 0.85,
    },
    defaultColors: {
      eyeColor: '#141416',
      beakColor: '#222226',
      legColor: '#363338',
    },
    compatibleAnimations: [
      'reposo',
      'respiracion',
      'parpadeo',
      'beber',
      'dormir',
      'acicalar',
      'sacudir',
      'estirar_alas',
      'girar_cabeza',
      'posarse_rama',
      'abrir_pico',
      'vocalizar',
    ],
    specificAnimations: [],
  },
];

export function findBirdSpecies(id: BirdSpeciesId): BirdSpeciesDefinition {
  return BIRD_SPECIES_CATALOG.find((s) => s.id === id) ?? BIRD_SPECIES_CATALOG[0];
}

export function getBirdSpeciesByCategory(category: BirdCategoryId): readonly BirdSpeciesDefinition[] {
  return BIRD_SPECIES_CATALOG.filter((s) => s.category === category);
}

export function isBirdSpeciesId(value: unknown): value is BirdSpeciesId {
  return typeof value === 'string' && BIRD_SPECIES_CATALOG.some((s) => s.id === value);
}

export function clampBirdAnatomyToSpecies(
  speciesId: BirdSpeciesId,
  anatomy: Partial<BirdAnatomyConfig>
): BirdAnatomyConfig {
  const sp = findBirdSpecies(speciesId);
  const L = sp.limits;
  return {
    overallSize: clampBirdNum(anatomy.overallSize ?? 1.0, L.overallSize[0], L.overallSize[1], 1.0),
    build: clampBirdNum(anatomy.build ?? 1.0, L.build[0], L.build[1], 1.0),
    neckLength: clampBirdNum(anatomy.neckLength ?? 1.0, L.neckLength[0], L.neckLength[1], 1.0),
    headSize: clampBirdNum(anatomy.headSize ?? 1.0, L.headSize[0], L.headSize[1], 1.0),
    beakLength: clampBirdNum(anatomy.beakLength ?? 1.0, L.beakLength[0], L.beakLength[1], 1.0),
    beakThickness: clampBirdNum(
      anatomy.beakThickness ?? 1.0,
      L.beakThickness[0],
      L.beakThickness[1],
      1.0
    ),
    eyeSize: clampBirdNum(anatomy.eyeSize ?? 1.0, L.eyeSize[0], L.eyeSize[1], 1.0),
    wingLength: clampBirdNum(anatomy.wingLength ?? 1.0, L.wingLength[0], L.wingLength[1], 1.0),
    tailLength: clampBirdNum(anatomy.tailLength ?? 1.0, L.tailLength[0], L.tailLength[1], 1.0),
    legLength: clampBirdNum(anatomy.legLength ?? 1.0, L.legLength[0], L.legLength[1], 1.0),
    clawSize: clampBirdNum(anatomy.clawSize ?? 1.0, L.clawSize[0], L.clawSize[1], 1.0),
    eyeColor: sanitizeBirdHex(anatomy.eyeColor, sp.defaultColors.eyeColor),
    beakColor: sanitizeBirdHex(anatomy.beakColor, sp.defaultColors.beakColor),
    legColor: sanitizeBirdHex(anatomy.legColor, sp.defaultColors.legColor),
  };
}

export function createDefaultBirdConfig(
  speciesId: BirdSpeciesId = 'gallina',
  overrides?: Partial<BirdConfig>
): BirdConfig {
  const sp = findBirdSpecies(speciesId);
  const now = new Date().toISOString();
  const base: BirdConfig = {
    format: BIRD_CONFIG_FORMAT,
    version: BIRD_CONFIG_VERSION,
    id: overrides?.id ?? generateBirdId(speciesId),
    name: overrides?.name ?? sp.name,
    species: sp.id,
    ageStage: overrides?.ageStage && sp.supportedAges.includes(overrides.ageStage)
      ? overrides.ageStage
      : sp.defaultAge,
    anatomy: clampBirdAnatomyToSpecies(sp.id, overrides?.anatomy ?? {}),
    plumage: {
      ...sp.defaultPlumage,
      ...(overrides?.plumage ?? {}),
    },
    wingPose: overrides?.wingPose ?? 'plegadas',
    perchSurface: overrides?.perchSurface ?? sp.defaultPerch,
    behavior: overrides?.behavior ?? 'relajado',
    defaultAnimation: overrides?.defaultAnimation ?? 'reposo',
    outlineDefault: overrides?.outlineDefault ?? true,
    createdAt: overrides?.createdAt ?? now,
    updatedAt: overrides?.updatedAt ?? now,
  };
  return base;
}

export function normalizeBirdConfig(raw: unknown): BirdConfig | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const species: BirdSpeciesId = isBirdSpeciesId(obj.species) ? obj.species : 'gallina';
  const sp = findBirdSpecies(species);
  const validPatterns: readonly BirdPlumagePattern[] = [
    'solido',
    'bicolor',
    'tricolor',
    'rayado',
    'moteado',
    'degradado',
    'iridiscente',
  ];
  const validWingPoses: readonly BirdWingPoseId[] = [
    'plegadas',
    'semiabiertas',
    'extendidas',
    'aleteo',
    'estiramiento',
  ];
  const validPerches: readonly BirdPerchSurface[] = ['suelo', 'rama', 'percha', 'mueble'];
  const validBehaviors: readonly BirdBehaviorId[] = [
    'relajado',
    'curioso',
    'alerta',
    'asustado',
    'defensivo',
    'somnoliento',
  ];

  const rawPlum = (obj.plumage && typeof obj.plumage === 'object'
    ? obj.plumage
    : {}) as Record<string, unknown>;
  const rawAnat = (obj.anatomy && typeof obj.anatomy === 'object'
    ? obj.anatomy
    : {}) as Partial<BirdAnatomyConfig>;

  const pattern: BirdPlumagePattern = validPatterns.includes(rawPlum.pattern as BirdPlumagePattern)
    ? (rawPlum.pattern as BirdPlumagePattern)
    : sp.defaultPlumage.pattern;

  const ageStage: BirdAgeStage =
    obj.ageStage === 'juvenil' || obj.ageStage === 'adulto'
      ? sp.supportedAges.includes(obj.ageStage)
        ? obj.ageStage
        : sp.defaultAge
      : sp.defaultAge;

  const defaultAnimation: BirdAnimationId = sp.compatibleAnimations.includes(
    obj.defaultAnimation as BirdAnimationId
  )
    ? (obj.defaultAnimation as BirdAnimationId)
    : 'reposo';

  const now = new Date().toISOString();
  return {
    format: BIRD_CONFIG_FORMAT,
    version: BIRD_CONFIG_VERSION,
    id: typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : generateBirdId(species),
    name: typeof obj.name === 'string' && obj.name.trim() ? obj.name.trim().slice(0, 40) : sp.name,
    species,
    ageStage,
    anatomy: clampBirdAnatomyToSpecies(species, rawAnat),
    plumage: {
      pattern,
      headColor: sanitizeBirdHex(rawPlum.headColor, sp.defaultPlumage.headColor),
      neckColor: sanitizeBirdHex(rawPlum.neckColor, sp.defaultPlumage.neckColor),
      chestColor: sanitizeBirdHex(rawPlum.chestColor, sp.defaultPlumage.chestColor),
      backColor: sanitizeBirdHex(rawPlum.backColor, sp.defaultPlumage.backColor),
      wingColor: sanitizeBirdHex(rawPlum.wingColor, sp.defaultPlumage.wingColor),
      tailColor: sanitizeBirdHex(rawPlum.tailColor, sp.defaultPlumage.tailColor),
      accentColor: sanitizeBirdHex(rawPlum.accentColor, sp.defaultPlumage.accentColor),
      patternIntensity: clampBirdNum(
        Number(rawPlum.patternIntensity),
        0.1,
        1.0,
        sp.defaultPlumage.patternIntensity
      ),
    },
    wingPose: validWingPoses.includes(obj.wingPose as BirdWingPoseId)
      ? (obj.wingPose as BirdWingPoseId)
      : 'plegadas',
    perchSurface: validPerches.includes(obj.perchSurface as BirdPerchSurface)
      ? (obj.perchSurface as BirdPerchSurface)
      : sp.defaultPerch,
    behavior: validBehaviors.includes(obj.behavior as BirdBehaviorId)
      ? (obj.behavior as BirdBehaviorId)
      : 'relajado',
    defaultAnimation,
    outlineDefault: typeof obj.outlineDefault === 'boolean' ? obj.outlineDefault : true,
    createdAt: typeof obj.createdAt === 'string' ? obj.createdAt : now,
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : now,
  };
}

export function parseBirdConfigJson(rawText: string): {
  config: BirdConfig | null;
  error?: string;
} {
  try {
    const parsed = JSON.parse(rawText) as unknown;
    if (!parsed || typeof parsed !== 'object') {
      return { config: null, error: 'El JSON no contiene un objeto válido.' };
    }
    const obj = parsed as Record<string, unknown>;
    if (obj.format && obj.format !== BIRD_CONFIG_FORMAT) {
      return {
        config: null,
        error: `Formato no compatible (${String(obj.format)}). Se esperaba ${BIRD_CONFIG_FORMAT}.`,
      };
    }
    if (!isBirdSpeciesId(obj.species)) {
      return { config: null, error: 'Especie de ave no reconocida en el archivo JSON.' };
    }
    const normalized = normalizeBirdConfig(obj);
    if (!normalized) return { config: null, error: 'No se pudo interpretar la configuración del ave.' };
    return { config: normalized };
  } catch (err) {
    return {
      config: null,
      error: err instanceof Error ? err.message : 'JSON mal formado.',
    };
  }
}

export function computeBirdProportions(config: BirdConfig): BirdComputedProportions {
  const sp = findBirdSpecies(config.species);
  const d = sp.baseDimensions;
  const a = config.anatomy;

  // Age alters real anatomical proportions, NOT just uniform scale!
  const isJuv = config.ageStage === 'juvenil' && config.species !== 'pollito';
  const ageOverall = isJuv ? 0.74 : 1.0;
  const ageHeadMult = isJuv ? 1.24 : 1.0;
  const ageEyeMult = isJuv ? 1.20 : 1.0;
  const ageNeckMult = isJuv ? 0.80 : 1.0;
  const ageWingMult = isJuv ? 0.78 : 1.0;
  const ageTailMult = isJuv ? 0.64 : 1.0;
  const ageBeakMult = isJuv ? 0.84 : 1.0;
  const ageLegMult = isJuv ? 0.90 : 1.0;

  const S = a.overallSize * ageOverall;
  const B = a.build;

  const torsoLength = d.torsoLength * S * (0.94 + B * 0.06);
  const torsoWidth = d.torsoWidth * S * B;
  const torsoDepth = d.torsoDepth * S * B;
  const neckLength = d.neckLength * S * a.neckLength * ageNeckMult;
  const neckRadius = d.neckRadius * S * (0.88 + B * 0.12);

  const headScale = S * a.headSize * ageHeadMult;
  const headRadiusX = d.headRadiusX * headScale;
  const headRadiusY = d.headRadiusY * headScale;
  const headRadiusZ = d.headRadiusZ * headScale;

  const beakLength = d.beakLength * S * a.beakLength * ageBeakMult;
  const beakWidth = d.beakWidth * S * a.beakThickness;
  const beakHeight = d.beakHeight * S * a.beakThickness;
  const eyeRadius = d.eyeRadius * headScale * a.eyeSize * ageEyeMult;

  const wingSpanOneSide = d.wingSpanOneSide * S * a.wingLength * ageWingMult;
  const wingChord = d.wingChord * S * (0.9 + a.wingLength * 0.1) * (isJuv ? 0.88 : 1.0);
  const wingThickness = Math.max(0.010, wingChord * 0.14);

  const tailLength = d.tailLength * S * a.tailLength * ageTailMult;
  const tailWidth = d.tailWidth * S * (0.85 + a.tailLength * 0.15) * (isJuv ? 0.8 : 1.0);

  const legMult = S * a.legLength * ageLegMult;
  const thighLength = d.thighLength * legMult;
  const shinLength = d.shinLength * legMult;
  const footLength = d.footLength * S * (0.85 + a.legLength * 0.15);
  const toeLength = footLength * 0.68;
  const clawLength = d.clawLength * S * a.clawSize;

  // Standing hip height derived from real folded-knee leg geometry
  const standingHipY = Math.max(0.032, thighLength * 0.68 + shinLength * 0.90 + footLength * 0.16);
  const torsoTiltRad = (d.torsoTiltDeg * Math.PI) / 180;
  const totalHeight =
    standingHipY +
    torsoDepth * 0.48 +
    Math.sin(torsoTiltRad) * torsoLength * 0.42 +
    neckLength * 0.82 +
    headRadiusY * 1.65;

  return {
    totalHeight,
    standingHipY,
    torsoLength,
    torsoWidth,
    torsoDepth,
    torsoTiltRad,
    neckLength,
    neckRadius,
    headRadiusX,
    headRadiusY,
    headRadiusZ,
    beakLength,
    beakWidth,
    beakHeight,
    eyeRadius,
    wingSpanOneSide,
    wingChord,
    wingThickness,
    tailLength,
    tailWidth,
    thighLength,
    shinLength,
    footLength,
    toeLength,
    clawLength,
    visualScaleFactor: d.previewScaleBoost,
  };
}

export interface BirdCameraPose {
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
  minDistance: number;
  maxDistance: number;
}

export function computeBirdCreatorCamera(
  config: BirdConfig,
  view: BirdCameraViewId,
  aspect: number
): BirdCameraPose {
  const p = computeBirdProportions(config);
  const scale = p.visualScaleFactor;
  const perchLift = config.perchSurface === 'rama' || config.perchSurface === 'percha' ? 0.28 : 0;
  const h = p.totalHeight * scale;
  const fullSpanH = h + perchLift * 0.65;
  const wingBoost =
    config.wingPose === 'extendidas' || config.wingPose === 'aleteo' || config.wingPose === 'estiramiento'
      ? Math.max(1.0, (p.wingSpanOneSide * 2.15 * scale) / Math.max(0.55, fullSpanH))
      : 1.0;

  const safeAspect = Number.isFinite(aspect) && aspect > 0.2 ? aspect : 16 / 9;
  const isPortrait = safeAspect < 0.85;
  const portraitBoost = isPortrait ? 1.30 / Math.max(0.55, safeAspect) : 1.0;
  const bodyExtent = Math.max(
    fullSpanH * 0.96,
    (p.torsoLength + p.tailLength * 0.68) * scale * 1.12
  );
  const radius = Math.max(0.52, bodyExtent * wingBoost);
  // Aim slightly lower on desktop so the entire bird + feet + branch sit comfortably ABOVE the expanded dock!
  const dockShiftY = isPortrait ? fullSpanH * 0.04 : fullSpanH * 0.24;
  const centerY = perchLift + h * 0.48 - dockShiftY;
  const headY = perchLift + h * 0.78 - (isPortrait ? 0 : h * 0.14);
  const headZ = p.torsoLength * scale * 0.34;
  const d = radius * (isPortrait ? 2.55 : 3.25) * portraitBoost;

  switch (view) {
    case 'frente':
      return {
        position: [0, centerY + h * 0.14, d],
        target: [0, centerY, 0],
        fov: 38,
        minDistance: radius * 0.55,
        maxDistance: radius * 6.8,
      };
    case 'perfil':
      return {
        position: [d * 1.04, centerY + h * 0.12, 0.06],
        target: [0, centerY, 0.02],
        fov: 38,
        minDistance: radius * 0.55,
        maxDistance: radius * 6.8,
      };
    case 'espalda':
      return {
        position: [0.12, centerY + h * 0.18, -d * 1.04],
        target: [0, centerY, 0],
        fov: 38,
        minDistance: radius * 0.55,
        maxDistance: radius * 6.8,
      };
    case 'cabeza': {
      const hd = Math.max(0.42, p.headRadiusX * scale * 9.5) * portraitBoost;
      return {
        position: [hd * 0.52, headY + p.headRadiusY * scale * 0.22, headZ + hd * 0.92],
        target: [0, headY - p.headRadiusY * scale * 0.08, headZ],
        fov: 35,
        minDistance: hd * 0.35,
        maxDistance: hd * 4.5,
      };
    }
    case 'alas': {
      const wd = Math.max(d * 1.08, p.wingSpanOneSide * scale * 3.35) * portraitBoost;
      return {
        position: [wd * 0.38, centerY + h * 0.65, wd * 0.90],
        target: [0, centerY + h * 0.06, 0],
        fov: 40,
        minDistance: radius * 0.6,
        maxDistance: radius * 7.5,
      };
    }
    case 'patas': {
      const fd = Math.max(0.50, (p.standingHipY * scale + 0.16) * 3.8) * portraitBoost;
      const footY = perchLift + p.standingHipY * scale * 0.42 - (isPortrait ? 0 : h * 0.14);
      return {
        position: [fd * 0.68, footY + 0.10, fd * 0.82],
        target: [0, footY - 0.02, 0],
        fov: 36,
        minDistance: fd * 0.35,
        maxDistance: fd * 4.5,
      };
    }
    case 'tres_cuartos':
    default:
      return {
        position: [d * 0.72, centerY + h * 0.20, d * 0.78],
        target: [0, centerY, 0],
        fov: 38,
        minDistance: radius * 0.55,
        maxDistance: radius * 6.8,
      };
  }
}

export function randomizeBirdConfig(base: BirdConfig): BirdConfig {
  const sp = findBirdSpecies(base.species);
  const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)];
  const randRange = (min: number, max: number) =>
    Number((min + Math.random() * (max - min)).toFixed(2));
  const L = sp.limits;

  return {
    ...base,
    ageStage: pick(sp.supportedAges),
    anatomy: {
      overallSize: randRange(Math.max(0.85, L.overallSize[0]), Math.min(1.22, L.overallSize[1])),
      build: randRange(Math.max(0.85, L.build[0]), Math.min(1.20, L.build[1])),
      neckLength: randRange(Math.max(0.82, L.neckLength[0]), Math.min(1.22, L.neckLength[1])),
      headSize: randRange(Math.max(0.86, L.headSize[0]), Math.min(1.18, L.headSize[1])),
      beakLength: randRange(Math.max(0.82, L.beakLength[0]), Math.min(1.25, L.beakLength[1])),
      beakThickness: randRange(Math.max(0.82, L.beakThickness[0]), Math.min(1.22, L.beakThickness[1])),
      eyeSize: randRange(Math.max(0.86, L.eyeSize[0]), Math.min(1.22, L.eyeSize[1])),
      wingLength: randRange(Math.max(0.85, L.wingLength[0]), Math.min(1.25, L.wingLength[1])),
      tailLength: randRange(Math.max(0.80, L.tailLength[0]), Math.min(1.28, L.tailLength[1])),
      legLength: randRange(Math.max(0.85, L.legLength[0]), Math.min(1.20, L.legLength[1])),
      clawSize: randRange(Math.max(0.80, L.clawSize[0]), Math.min(1.25, L.clawSize[1])),
      eyeColor: pick(BIRD_EYE_SWATCHES),
      beakColor: pick(BIRD_BEAK_SWATCHES),
      legColor: pick(BIRD_LEG_SWATCHES),
    },
    plumage: {
      pattern: pick(BIRD_PLUMAGE_PATTERNS).id,
      headColor: pick(BIRD_PLUMAGE_SWATCHES),
      neckColor: pick(BIRD_PLUMAGE_SWATCHES),
      chestColor: pick(BIRD_PLUMAGE_SWATCHES),
      backColor: pick(BIRD_PLUMAGE_SWATCHES),
      wingColor: pick(BIRD_PLUMAGE_SWATCHES),
      tailColor: pick(BIRD_PLUMAGE_SWATCHES),
      accentColor: pick(BIRD_PLUMAGE_SWATCHES),
      patternIntensity: randRange(0.45, 0.90),
    },
    updatedAt: new Date().toISOString(),
  };
}
